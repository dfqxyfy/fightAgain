const Config = require('../core/Config.js');
const PlayerData = require('../core/PlayerData.js');

const SEGMENT_RADIUS = 16;
const PLAYER_Y_RATIO = 0.88;

/**
 * 原作伤害（BaseSkill）：
 *   dmg = playerBaseAttribute.attack * skillAttack / 100
 *       * (1 + GetWaiBuJiaCheng(weaponId) / 100)
 * GetWaiBuJiaCheng = 武器各等级 addAtk 之和（百分比加成）
 */
function createBattle(chapter, difficulty, width, height) {
  const level = Config.getLevel(chapter);
  const info = Config.getDragonInfo(level.dragonJsonId);
  const hpCsv = Config.parseCsvNums(info.hp);
  const mult = Config.getDifficultyHpMult(level, difficulty);
  const segments = hpCsv.map((hp, i) => ({
    index: i,
    maxHp: Math.max(1, Math.floor(hp * mult)),
    hp: Math.max(1, Math.floor(hp * mult)),
    alive: true,
    x: width * 0.5,
    y: 0,
    color: i % 3 === 0 ? '#e74c3c' : i % 3 === 1 ? '#9b59b6' : '#3498db',
  }));

  const attrs = PlayerData.computeAttributes();
  const equipped = (PlayerData.getRaw().equipped || ['1']).map((id) => String(id));

  const weapons = equipped.map((wid) => {
    const skill = Config.getSkill(wid);
    let addAtk = 0;
    const w = PlayerData.getWeapon(wid);
    for (let lv = 1; lv <= (w.level || 0); lv++) {
      const row = Config.getWeaponLevelRow(wid, lv);
      if (row) addAtk += parseFloat(row.addAtk) || 0;
    }
    return {
      weaponId: wid,
      skill,
      addAtk,
      cd: parseFloat(skill && skill.skillcd) || 1,
      timer: 0,
      skillAttack: parseFloat(skill && skill.skillAttack) || 100,
    };
  });

  const bodySpeed = parseFloat(info.bodyspeed) || 1.6;
  const back = parseFloat(level.dragonbackdis) || 3800;
  // 用 back 距离换算屏幕推进，保证有足够输出时间
  const startOffset = -Math.min(420, back * 0.08);

  const state = {
    chapter,
    difficulty,
    level,
    info,
    width,
    height,
    segments,
    speed: bodySpeed * 0.55,
    moveY: startOffset,
    playerX: width * 0.5,
    playerY: height * PLAYER_Y_RATIO,
    bullets: [],
    attrs,
    weapons,
    buffs: {
      dmgMul: 1,
      crit: 0,
      critDmg: 0,
      fireRate: 1,
      projectiles: 1,
    },
    kills: 0,
    killsSinceBuff: 0,
    wordPicksDone: 0,
    buffPick: null,
    revivesLeft: 3,
    won: false,
    lost: false,
    paused: false,
    time: 0,
    pathPhase: 0,
    wordRefreshLeft: parseInt(Config.getConfig('wordshuaxincount', '3'), 10) || 3,
    wordGetAllLeft: parseInt(Config.getConfig('wordhuodecount', '2'), 10) || 2,
    wordHighQuality: 0,
    floatTexts: [],
    timeScale: 1,
    pausedByUser: false,
  };
  layoutSegments(state);
  return state;
}

function layoutSegments(state) {
  let slot = 0;
  state.segments.forEach((s) => {
    if (!s.alive) return;
    s.slot = slot++;
  });
}

function rollDamage(state, w) {
  // 与原作一致
  let dmg = state.attrs.attack * (w.skillAttack / 100);
  dmg *= 1 + (w.addAtk || 0) / 100;
  dmg *= state.buffs.dmgMul;
  const critChance = (state.attrs.critChance || 0) + state.buffs.crit;
  const critDmg = (state.attrs.critDamage || 200) + state.buffs.critDmg;
  if (Math.random() < critChance) dmg *= critDmg / 100;
  return Math.max(1, Math.floor(dmg));
}

function findTarget(state) {
  const alive = state.segments.filter((s) => s.alive);
  if (!alive.length) return null;
  alive.sort((a, b) => b.y - a.y);
  return alive[0];
}

function spawnBullet(state, w, target, spreadIndex, spreadTotal) {
  const dmg = rollDamage(state, w);
  const angle = spreadTotal <= 1 ? -Math.PI / 2 : -Math.PI / 2 + ((spreadIndex - (spreadTotal - 1) / 2) * 0.12);
  const speed = 620;
  state.bullets.push({
    x: state.playerX + (spreadIndex - (spreadTotal - 1) / 2) * 10,
    y: state.playerY - 20,
    vx: Math.cos(angle) * speed,
    vy: Math.sin(angle) * speed,
    targetIndex: target.index,
    weaponId: w.weaponId,
    speed,
    dmg,
    life: 2.5,
  });
}

function fireWeapon(state, w) {
  const target = findTarget(state);
  if (!target) return;
  const n = Math.max(1, state.buffs.projectiles | 0);
  for (let i = 0; i < n; i++) spawnBullet(state, w, target, i, n);
}

function stripHtml(s) {
  return String(s || '').replace(/<[^>]+>/g, '');
}

function applyWordEffect(state, word) {
  const title = word.citiaobiaoti || '';
  const desc = stripHtml(word.citiaomiaoshu || '');
  const type = parseInt(word.citiaoshuzhitype, 10) || 0;

  if (/数量/.test(title) || /数量/.test(desc)) {
    const m = desc.match(/\+(\d+)/);
    state.buffs.projectiles += m ? parseInt(m[1], 10) : Math.max(1, type || 1);
  } else if (/伤害|攻击/.test(title) || /伤害|攻击/.test(desc)) {
    const m = desc.match(/\+(\d+)/);
    const pct = m ? parseInt(m[1], 10) : 10;
    state.buffs.dmgMul *= 1 + pct / 100;
  } else if (/暴击伤害/.test(title) || /暴击伤害/.test(desc)) {
    const m = desc.match(/\+(\d+)/);
    state.buffs.critDmg += m ? parseInt(m[1], 10) : 20;
  } else if (/暴击/.test(title) || /暴击/.test(desc)) {
    const m = desc.match(/\+(\d+(\.\d+)?)/);
    state.buffs.crit += m ? parseFloat(m[1]) / 100 : 0.05;
  } else if (/冷却|攻速|速度|射速/.test(title) || /冷却|攻速|射速/.test(desc)) {
    const m = desc.match(/\+(\d+)/);
    const pct = m ? parseInt(m[1], 10) : 15;
    state.buffs.fireRate *= 1 + pct / 100;
  } else if (/穿透/.test(title) || /穿透/.test(desc)) {
    state.buffs.dmgMul *= 1.08;
  } else if (type >= 1 && type <= 5) {
    state.buffs.projectiles += type;
  } else {
    state.buffs.dmgMul *= 1.12;
  }
  state.wordPicksDone++;
}

function applyWordBuff(state, word) {
  applyWordEffect(state, word);
  state.buffPick = null;
  state.paused = false;
}

function applyAllWordBuffs(state) {
  if (!state.buffPick || (state.wordGetAllLeft || 0) <= 0) return false;
  state.buffPick.forEach((w) => applyWordEffect(state, w));
  state.buffPick = null;
  state.paused = false;
  state.wordGetAllLeft -= 1;
  return true;
}

function refreshWordPick(state) {
  if (!state.buffPick) return false;
  if ((state.wordRefreshLeft || 0) <= 0) return false;
  state.wordRefreshLeft -= 1;
  state.wordHighQuality = (state.wordHighQuality || 0) + 1;
  state.buffPick = Config.getRandomWords(3, state.difficulty, state.wordHighQuality);
  return true;
}

function maybeOfferWords(state) {
  const every = 4;
  if (state.killsSinceBuff < every) return;
  state.killsSinceBuff = 0;
  state.buffPick = Config.getRandomWords(3, state.difficulty, state.wordHighQuality || 0);
  state.paused = true;
}

function pushFloat(state, x, y, text, color) {
  state.floatTexts.push({ x, y, text, color: color || '#fff566', life: 0.7, vy: -40 });
}

function getProgress(state) {
  const total = state.segments.length || 1;
  const dead = state.segments.filter((s) => !s.alive).length;
  return Math.floor((dead / total) * 100);
}

function update(state, dt) {
  if (state.won || state.lost || state.paused || state.pausedByUser) return;
  const ts = state.timeScale || 1;
  dt *= ts;
  state.time += dt;

  // 飘字
  state.floatTexts.forEach((f) => {
    f.life -= dt;
    f.y += f.vy * dt;
  });
  state.floatTexts = state.floatTexts.filter((f) => f.life > 0);

  state.weapons.forEach((w) => {
    w.timer -= dt * state.buffs.fireRate;
    if (w.timer <= 0) {
      fireWeapon(state, w);
      w.timer = Math.max(0.12, w.cd);
    }
  });

  state.bullets.forEach((b) => {
    const tgt = state.segments[b.targetIndex];
    if (tgt && tgt.alive) {
      const dx = tgt.x - b.x;
      const dy = tgt.y - b.y;
      const len = Math.sqrt(dx * dx + dy * dy) || 1;
      // 追踪 + 初速度混合
      b.vx = b.vx * 0.7 + (dx / len) * b.speed * 0.3;
      b.vy = b.vy * 0.7 + (dy / len) * b.speed * 0.3;
    }
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.life -= dt;
  });
  state.bullets = state.bullets.filter((b) => b.life > 0 && b.y > -60 && b.y < state.height + 40);

  state.bullets.forEach((b) => {
    for (let i = 0; i < state.segments.length; i++) {
      const s = state.segments[i];
      if (!s.alive) continue;
      if (Math.hypot(b.x - s.x, b.y - s.y) < SEGMENT_RADIUS + 12) {
        s.hp -= b.dmg;
        pushFloat(state, s.x, s.y - 10, '-' + b.dmg, '#fff566');
        b.life = 0;
        if (s.hp <= 0) {
          s.alive = false;
          state.kills++;
          state.killsSinceBuff++;
          layoutSegments(state);
          maybeOfferWords(state);
        }
        break;
      }
    }
  });

  state.pathPhase += dt * state.speed * 30;
  const cx = state.width * 0.5;
  const amp = state.width * 0.26;
  const gap = SEGMENT_RADIUS * 2.05;
  state.segments.forEach((s) => {
    if (!s.alive) return;
    const i = s.slot || 0;
    s.y = state.moveY - i * gap;
    s.x = cx + Math.sin(state.pathPhase * 0.02 + i * 0.22) * amp;
  });

  // 仅当龙头进入屏幕后才推进威胁；屏幕外加速靠近
  const head = state.segments.find((s) => s.alive);
  if (head) {
    const approach = head.y < 40 ? state.speed * 70 : state.speed * 28;
    state.moveY += dt * approach;
  }

  if (state.segments.every((s) => !s.alive)) {
    state.won = true;
    return;
  }

  if (head && head.y >= state.playerY - SEGMENT_RADIUS * 2) {
    state.lost = true;
  }
}

function revive(state) {
  if (state.revivesLeft <= 0) return false;
  state.revivesLeft--;
  state.lost = false;
  state.moveY -= Math.min(parseFloat(state.level.dragonbackdis) || 800, 900);
  return true;
}

function finishRewards(state) {
  return Config.getLevelAwards(state.level, state.difficulty);
}

module.exports = {
  createBattle,
  update,
  revive,
  applyWordBuff,
  applyAllWordBuffs,
  refreshWordPick,
  getProgress,
  finishRewards,
  SEGMENT_RADIUS,
};
