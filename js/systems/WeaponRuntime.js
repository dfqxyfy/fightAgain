/**
 * 局内武器开火：按 dragonskill.skilllogic + dragonbullet 表驱动。
 * 未注册的 skilllogic 走通用直线弹，仍使用各自 bullet 数值。
 */
const Config = require('../core/Config.js');
const PlayerData = require('../core/PlayerData.js');

const DESIGN_H = 1334;

function parseBulletIds(skill) {
  if (!skill) return ['1'];
  const raw = skill.attackstate || skill.attackState || '1';
  const ids = String(raw)
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  return ids.length ? ids : ['1'];
}

function buildBulletMeta(bulletId) {
  const bullet = Config.getBullet(bulletId) || {};
  return {
    bulletId: String(bulletId),
    magnify: parseFloat(bullet.attackmagnifictaion) || 1,
    speed: parseFloat(bullet.attackspeed) || 25,
    delay: parseFloat(bullet.attackdealy) || 0,
    scope: parseFloat(bullet.attackscope) || 1300,
    scale: parseFloat(bullet.attackscale) || 0.5,
    wear: Math.max(1, parseInt(bullet.attackwear, 10) || 1),
    attackres: bullet.attackres || '',
    other: String(bullet.ohtervalue || ''),
  };
}

function buildSlot(wid, wi, total, PlayerData) {
  const skill = Config.getSkill(wid);
  let addAtk = 0;
  const wpn = PlayerData.getWeapon(wid);
  for (let lv = 1; lv <= (wpn.level || 0); lv++) {
    const row = Config.getWeaponLevelRow(wid, lv);
    if (row) addAtk += parseFloat(row.addAtk) || 0;
  }
  const bulletIds = parseBulletIds(skill);
  const bullets = bulletIds.map(buildBulletMeta);
  const primary = bullets[0] || buildBulletMeta('1');
  const n = Math.max(1, total || 1);
  const skillCd = Math.max(0.1, parseFloat(skill && skill.skillcd) || 0.75);
  return {
    weaponId: String(wid),
    skill,
    skilllogic: (skill && skill.skilllogic) || '',
    addAtk,
    cd: skillCd,
    fireAcc: 0,
    skillAttack: parseFloat(skill && skill.skillAttack) || 100,
    skillCritChance: parseFloat(skill && skill.skillcriticalchance) || 0,
    skillCritHarm: parseFloat(skill && skill.skillcriticalharm) || 0,
    bulletId: primary.bulletId,
    bulletMagnify: primary.magnify,
    bulletSpeed: primary.speed,
    bulletDelay: primary.delay,
    bullets,
    offsetX: (wi - (n - 1) / 2) * 54,
    isPrimary: wi === 0,
  };
}

function muzzlePos(state, side) {
  const bearHalf = (state.bearSize || 88) / 2;
  return {
    x: state.playerX + (side || 0),
    y: state.muzzleY != null ? state.muzzleY : state.playerY - bearHalf - 4,
  };
}

function rollDamage(state, w, magnify) {
  let dmg = PlayerData.weaponStrikeAttack(state.attrs, w.skillAttack, w.addAtk);
  dmg *= state.buffs.dmgMul || 1;
  if (state.weaponBuffUntil && state.time < state.weaponBuffUntil) {
    dmg *= state.weaponBuffMul || 1;
  }

  let critChance = (w.skillCritChance || 0) + (state.attrs.critChance || 0);
  critChance += state.buffs.crit || 0;

  let isCrit = false;
  if (Math.random() <= critChance) {
    isCrit = true;
    let n = 1;
    n += (state.buffs.critDmg || 0) / 100;
    dmg *= 1 + n;
  }

  dmg *= magnify != null ? magnify : w.bulletMagnify || 1;
  if (!Number.isFinite(dmg) || dmg < 0) dmg = 0;
  return { dmg, isCrit };
}

function pushBullet(state, opts) {
  state.bullets.push(opts);
}

function nearestTarget(state) {
  const alive = (state.segments || []).filter((s) => s.alive && (s.visible || s.y > 0));
  if (!alive.length) return null;
  alive.sort((a, b) => Math.hypot(a.x - state.playerX, a.y - state.playerY) - Math.hypot(b.x - state.playerX, b.y - state.playerY));
  return alive[0];
}

function shotSpeed(state, meta, fallback) {
  const speedMul = state.buffs.bulletSpeedMul || 1;
  const raw = meta.speed > 0.2 ? meta.speed : fallback || 12;
  return 50 * raw * speedMul * (state.height / DESIGN_H);
}

function spawnLinear(state, w, meta, spreadIndex, spreadTotal, extra) {
  const rolled = rollDamage(state, w, meta.magnify);
  const speed = shotSpeed(state, meta, 12);
  const side = spreadTotal <= 1 ? 0 : (spreadIndex - (spreadTotal - 1) / 2) * 14;
  const m = muzzlePos(state, side);
  const angle = (extra && extra.angle) != null ? extra.angle : -Math.PI / 2;
  const pierce =
    (state.buffs.pierce || 0) + Math.max(0, (meta.wear || 1) - 1);
  const bullet = {
    x: extra && extra.x != null ? extra.x : m.x,
    y: extra && extra.y != null ? extra.y : m.y,
    vx: Math.cos(angle) * speed * ((extra && extra.speedMul) || 1),
    vy: Math.sin(angle) * speed * ((extra && extra.speedMul) || 1),
    weaponId: w.weaponId,
    bulletId: meta.bulletId,
    attackres: (extra && extra.attackres) || meta.attackres,
    skilllogic: w.skilllogic,
    speed,
    dmg: rolled.dmg * ((extra && extra.dmgMul) || 1),
    isCrit: rolled.isCrit,
    life: extra && extra.life != null ? extra.life : 2.6,
    angle,
    pierce: extra && extra.pierce != null ? extra.pierce : pierce,
    scale: (extra && extra.scale) || meta.scale || 0.5,
    kind: (extra && extra.kind) || 'linear',
    anim: (extra && extra.anim) || 'fly',
    aoeR: (extra && extra.aoeR) || 0,
    burn: !!(extra && extra.burn),
    poison: !!(extra && extra.poison),
    slow: !!(extra && extra.slow),
    stun: !!(extra && extra.stun),
    vuln: !!(extra && extra.vuln),
    execute: !!(extra && extra.execute),
    atkBuff: !!(extra && extra.atkBuff),
    bounce: !!(extra && extra.bounce),
    spin: 0,
    spinSpeed: (extra && extra.spinSpeed) || 0,
    age: 0,
    hitR: (extra && extra.hitR) || 0,
    hitIds: {},
    hitCd: {},
    fragments: (extra && extra.fragments) || 0,
    beamLen: (extra && extra.beamLen) || 0,
    beamW: (extra && extra.beamW) || 0,
    orbitR: (extra && extra.orbitR) || 0,
    orbitA: (extra && extra.orbitA) || 0,
    orbitSpeed: (extra && extra.orbitSpeed) || 0,
    targetX: extra && extra.targetX,
    targetY: extra && extra.targetY,
    explodeOnHit: !!(extra && extra.explodeOnHit),
    tint: (extra && extra.tint) || '',
  };
  pushBullet(state, bullet);
  return bullet;
}

function metaOf(w, fallbackId) {
  return (w.bullets && w.bullets[0]) || buildBulletMeta(w.bulletId || fallbackId || '1');
}

function shotCount(state, extra) {
  return Math.max(1, (state.buffs.projectiles | 0) + (extra || 0));
}

function fireGeneric(state, w) {
  const n = Math.max(1, state.buffs.projectiles | 0);
  const meta = metaOf(w, '1');
  for (let i = 0; i < n; i++) spawnLinear(state, w, meta, i, n, { tint: '#8ED8FF' });
}

/** 药丸：多弹直线（弹数受词条 projectiles） */
function fireAiXin(state, w) {
  fireGeneric(state, w);
}

/** 特效药片：来回弹射，命中后燃烧 */
function fireJiuJin(state, w) {
  const n = shotCount(state, 0);
  const meta = metaOf(w, '5');
  for (let i = 0; i < n; i++) {
    const side = n <= 1 ? 0 : (i - (n - 1) / 2) * 0.28;
    spawnLinear(state, w, meta, i, n, {
      burn: true,
      kind: 'bounce',
      anim: 'spin',
      bounce: true,
      angle: -Math.PI / 2 + side,
      life: 3.4,
      spinSpeed: 9,
      tint: '#FF9A4A',
    });
  }
}

/** 消毒泡泡：上浮并脉动，命中后中毒 */
function fireZhongDu(state, w) {
  const n = shotCount(state, 0);
  const meta = metaOf(w, '24');
  for (let i = 0; i < n; i++) {
    spawnLinear(state, w, meta, i, n, {
      poison: true,
      kind: 'poison',
      anim: 'pulse',
      life: 3.2,
      scale: Math.max(0.9, meta.scale || 1),
      tint: '#B7F0E0',
    });
  }
}

function dropAtTarget(state, w, meta, extra) {
  const target = nearestTarget(state);
  const n = shotCount(state, 0);
  for (let i = 0; i < n; i++) {
    const side = n <= 1 ? 0 : (i - (n - 1) / 2) * 26;
    const tx = (target ? target.x : state.playerX) + side;
    const ty = target ? target.y : Math.max(80, (state.muzzleY || state.playerY) - 220);
    spawnLinear(state, w, meta, 0, 1, Object.assign({
      kind: 'aoe',
      anim: extra.anim || 'grow',
      x: tx,
      y: ty,
      life: extra.life || 0.55,
      aoeR: extra.aoeR || 62,
      scale: extra.scale || Math.max(0.9, meta.scale || 1),
      tint: extra.tint || '#e8c37a',
      fragments: extra.fragments || 0,
    }, extra.more || {}));
    const b = state.bullets[state.bullets.length - 1];
    if (b) {
      b.vx = 0;
      b.vy = 0;
      b.targetX = tx;
      b.targetY = ty;
    }
  }
}

/** 骨质增生：在目标处长出骨刺并范围伤害 */
function fireDiLei(state, w) {
  dropAtTarget(state, w, metaOf(w, '40'), {
    anim: 'grow',
    life: 0.48,
    aoeR: 58 + (metaOf(w, '40').scale || 1) * 18,
    tint: '#7ED36A',
  });
}

/** 陨天之星：落到目标后爆炸，并溅出碎片 */
function fireLiuXing(state, w) {
  const meta = metaOf(w, '60');
  const target = nearestTarget(state);
  const n = shotCount(state, 1);
  for (let i = 0; i < n; i++) {
    const side = (i - (n - 1) / 2) * 34;
    const tx = (target ? target.x : state.playerX) + side;
    const ty = target ? target.y : state.height * 0.28;
    const b = spawnLinear(state, w, meta, 0, 1, {
      kind: 'meteor',
      anim: 'fall',
      x: tx + 36,
      y: ty - 190,
      life: 1.6,
      aoeR: 70,
      scale: Math.max(1.1, meta.scale || 1.2),
      fragments: 3,
      tint: '#FFB347',
      atkBuff: true,
      spinSpeed: 6,
    });
    if (b) {
      b.vx = -70;
      b.vy = 260 * (state.height / DESIGN_H) * 2.2;
      b.targetX = tx;
      b.targetY = ty;
    }
  }
}

function fireBeam(state, w, tint, width) {
  const meta = metaOf(w, '7');
  const scope = meta.scope || 500;
  const beamLen = Math.max(90, scope * (state.height / DESIGN_H) * 0.72);
  const n = shotCount(state, 0);
  for (let i = 0; i < n; i++) {
    const side = n <= 1 ? 0 : (i - (n - 1) / 2) * 16;
    const b = spawnLinear(state, w, meta, 0, 1, {
      kind: 'beam',
      anim: 'beam',
      life: 0.34,
      beamLen,
      beamW: width || 16,
      scale: Math.max(0.8, meta.scale || 1),
      tint: tint || '#7fe7ff',
    });
    if (b) {
      b.x += side;
      b.vx = 0;
      b.vy = 0;
    }
  }
}

function fireSlash(state, w, tint, radius, extra) {
  const meta = metaOf(w, '9');
  const n = shotCount(state, 0);
  for (let i = 0; i < n; i++) {
    const b = spawnLinear(state, w, meta, 0, 1, Object.assign({
      kind: 'slash',
      anim: 'slash',
      life: 0.38,
      aoeR: radius || 78,
      scale: Math.max(1, meta.scale || 1),
      tint: tint || '#f4f0e6',
      spinSpeed: 14,
      x: state.playerX + (i - (n - 1) / 2) * 18,
      y: (state.muzzleY || state.playerY) - 36,
    }, extra || {}));
    if (b) {
      b.vx = 0;
      b.vy = -40;
    }
  }
}

function fireSpinShot(state, w, extra) {
  const meta = metaOf(w, '17');
  const n = shotCount(state, extra && extra.more ? extra.more : 0);
  for (let i = 0; i < n; i++) {
    const side = n <= 1 ? 0 : (i - (n - 1) / 2) * ((extra && extra.spread) || 0.18);
    spawnLinear(state, w, meta, i, n, Object.assign({
      kind: 'spin',
      anim: 'spin',
      spinSpeed: 10,
      angle: -Math.PI / 2 + side,
      life: 2.8,
      scale: Math.max(0.7, meta.scale || 0.6),
    }, extra || {}));
  }
}

function fireOrbit(state, w, tint) {
  const meta = metaOf(w, '38');
  const n = Math.max(2, shotCount(state, 1));
  for (let i = 0; i < n; i++) {
    const b = spawnLinear(state, w, meta, 0, 1, {
      kind: 'orbit',
      anim: 'spin',
      life: 2.6,
      orbitR: 52,
      orbitA: (Math.PI * 2 * i) / n,
      orbitSpeed: 3.4,
      hitR: 22,
      scale: Math.max(0.8, meta.scale || 1),
      spinSpeed: 12,
      tint: tint || '#dfe7ff',
    });
    if (b) {
      b.vx = 0;
      b.vy = 0;
    }
  }
}

function fireTornado(state, w) {
  const meta = metaOf(w, '49');
  const n = shotCount(state, 0);
  for (let i = 0; i < n; i++) {
    const b = spawnLinear(state, w, meta, i, n, {
      kind: 'tornado',
      anim: 'spin',
      life: 2.8,
      hitR: 34,
      scale: Math.max(1, meta.scale || 0.7),
      spinSpeed: 11,
      speedMul: 0.45,
      tint: '#c9b48a',
    });
    if (b) b.vx += (i - (n - 1) / 2) * 18;
  }
}

function fireWave(state, w, tint, extra) {
  const meta = metaOf(w, '53');
  const n = shotCount(state, 0);
  for (let i = 0; i < n; i++) {
    spawnLinear(state, w, meta, i, n, Object.assign({
      kind: 'wave',
      anim: 'pulse',
      life: 1.5,
      hitR: 22,
      pierce: 8,
      scale: Math.max(1, meta.scale || 1),
      speedMul: 0.7,
      tint: tint || '#8fd0ff',
    }, extra || {}));
  }
}

function fireChain(state, w) {
  const meta = metaOf(w, '8');
  const b = spawnLinear(state, w, meta, 0, 1, {
    kind: 'chain',
    anim: 'beam',
    life: 0.28,
    scale: 0.8,
    tint: '#9AD7FF',
    vuln: true,
  });
  if (b) {
    b.vx = 0;
    b.vy = 0;
  }
}

function fireBurst(state, w, extra) {
  const meta = metaOf(w, '10');
  const n = shotCount(state, 0);
  for (let i = 0; i < n; i++) {
    spawnLinear(state, w, meta, i, n, Object.assign({
      kind: 'burst',
      anim: 'pulse',
      explodeOnHit: true,
      aoeR: 64,
      life: 2.6,
      scale: Math.max(0.9, meta.scale || 1),
      tint: '#c9a0ff',
    }, extra || {}));
  }
}

function fireToward(state, w, extra) {
  const meta = metaOf(w, extra && extra.fallback ? extra.fallback : '59');
  const target = nearestTarget(state);
  const n = shotCount(state, 0);
  for (let i = 0; i < n; i++) {
    const tx = target ? target.x : state.playerX;
    const ty = target ? target.y : (state.muzzleY || state.playerY) - 180;
    const m = muzzlePos(state, (i - (n - 1) / 2) * 16);
    const ang = Math.atan2(ty - m.y, tx - m.x);
    spawnLinear(state, w, meta, 0, 1, Object.assign({
      kind: extra && extra.kind ? extra.kind : 'burst',
      anim: extra && extra.anim ? extra.anim : 'spin',
      angle: ang,
      explodeOnHit: true,
      aoeR: (extra && extra.aoeR) || 58,
      life: 2.2,
      scale: (extra && extra.scale) || Math.max(1, meta.scale || 1),
      spinSpeed: 8,
      tint: (extra && extra.tint) || '#ffd27a',
    }, extra || {}));
  }
}

const HANDLERS = {
  SkillAiXin: fireAiXin,
  SkillJiuJin: fireJiuJin,
  SkillZhongDu: fireZhongDu,
  SkillDiLei: fireDiLei,
  SkillLiuXing: fireLiuXing,
  SkillYiLiao: function (state, w) { fireBeam(state, w, '#C6F27A', 14); },
  SkillJiGuang: function (state, w) { fireBeam(state, w, '#F0D27A', 22); },
  SkillDaShouShuDao: function (state, w) { fireSlash(state, w, '#5EDC8A', 86); },
  SkillMinXiaoDao: function (state, w) { fireSpinShot(state, w, { tint: '#E8F2FF', pierce: 2 }); },
  SkillZhuaZhi: function (state, w) { fireSlash(state, w, '#7ED36A', 74); },
  SkillDianWenPai: function (state, w) { fireSlash(state, w, '#9AD7FF', 92, { vuln: true }); },
  SkillLiangMao: function (state, w) {
    dropAtTarget(state, w, metaOf(w, '35'), { anim: 'slam', life: 0.42, aoeR: 72, tint: '#F3E2B8' });
  },
  SkillMoGuYun: function (state, w) {
    dropAtTarget(state, w, metaOf(w, '10'), { anim: 'grow', life: 0.7, aoeR: 88, scale: 1.4, tint: '#D7C07A' });
  },
  SkillBingHua: function (state, w) { fireBurst(state, w, { tint: '#B9ECFF', aoeR: 70 }); },
  SkillXuWu: function (state, w) { fireSpinShot(state, w, { more: 2, spread: 0.22, tint: '#7BC47A' }); },
  SkillBangZhi: function (state, w) { fireSpinShot(state, w, { tint: '#F4F0D8', spinSpeed: 14 }); },
  SkillKeDou: function (state, w) { fireSpinShot(state, w, { pierce: 3, tint: '#C8E07A', anim: 'fly' }); },
  SkillLongTong: function (state, w) { fireSpinShot(state, w, { more: 2, spread: 0.32, tint: '#E0B15A', scale: 1, slow: true }); },
  SkillJiaZhi: function (state, w) {
    fireSpinShot(state, w, { bounce: true, kind: 'bounce', life: 3.2, tint: '#e8c8a0' });
  },
  SkillChuChangQi: fireChain,
  SkillAnMoBang: function (state, w) { fireSpinShot(state, w, { tint: '#C99562', scale: 1.1, stun: true }); },
  SkillBandage: function (state, w) {
    fireSpinShot(state, w, { bounce: true, kind: 'bounce', life: 3.1, tint: '#E0A15A' });
  },
  SkillRotionDao: function (state, w) { fireOrbit(state, w, '#8FCB6E'); },
  SkillLunPan: function (state, w) {
    fireOrbit(state, w, '#FFD27A');
    if (Math.random() < 0.4) {
      state.weaponBuffMul = 1.18;
      state.weaponBuffUntil = (state.time || 0) + 4;
    }
  },
  SkillLongJuanFeng: fireTornado,
  SkillChongJiBo: function (state, w) { fireWave(state, w, '#B9ECFF', { slow: true }); },
  SkillHaiLang: function (state, w) { fireWave(state, w, '#6ec6ff'); },
  SkillChaoXi: function (state, w) { fireWave(state, w, '#4aa3d8'); },
  SkillMiXue: function (state, w) { fireBurst(state, w, { tint: '#f4f7ff', aoeR: 60 }); },
  SkillReWen: function (state, w) { fireBurst(state, w, { tint: '#ff8aa8', aoeR: 66 }); },
  SkillDaZui: function (state, w) { fireToward(state, w, { kind: 'burst', scale: 1.5, aoeR: 78, tint: '#FFD24A', fallback: '59', execute: true }); },
  SkillJiXie: function (state, w) { fireToward(state, w, { kind: 'burst', scale: 1.3, aoeR: 74, tint: '#C4B48A', fallback: '65' }); },
};

function fireSecondary(state, w) {
  fireSpinShot(state, w, { tint: '#ffe08a' });
}

function fireWeapon(state, w) {
  const fn = HANDLERS[w.skilllogic];
  if (fn) fn(state, w);
  else if (String(w.weaponId) === '1' || w.skilllogic === 'SkillAiXin') fireGeneric(state, w);
  else fireSecondary(state, w);
  // 开火后叠加 attackdealy（秒）
  const delay = Math.max(0, w.bulletDelay || 0);
  if (delay > 0) w.fireAcc = -(delay);
}

/**
 * CD 间隔：skillcd / fireRate，下限 0.1（对齐原作）
 */
function fireInterval(state, w) {
  const rate = Math.max(0.01, state.buffs.fireRate || 1);
  const cdBoost = Math.max(0.01, (state.attrs && state.attrs.cd) || 1);
  return Math.max(0.1, (w.cd || 0.75) / rate / cdBoost);
}

function applyDot(state, segment, kind, baseDmg) {
  if (!segment.dots) segment.dots = [];
  const dmg = Math.max(1, baseDmg * 0.2);
  segment.dots.push({
    kind,
    dmg,
    life: kind === 'burn' ? 2.0 : 2.5,
    tick: 0.4,
    acc: 0,
  });
}

function tickDots(state, dt, applySegmentDamage, pushFloat) {
  (state.segments || []).forEach((s) => {
    if (!s.alive || !s.dots || !s.dots.length) return;
    s.dots.forEach((d) => {
      d.life -= dt;
      d.acc += dt;
      while (d.acc >= d.tick && d.life > 0) {
        d.acc -= d.tick;
        const dealt = applySegmentDamage(s, d.dmg);
        pushFloat(state, s.x, s.y - 8, '-' + Math.floor(dealt), d.kind === 'poison' ? '#9b59b6' : '#e67e22');
      }
    });
    s.dots = s.dots.filter((d) => d.life > 0);
  });
}

module.exports = {
  buildSlot,
  fireWeapon,
  fireInterval,
  rollDamage,
  applyDot,
  tickDots,
  DESIGN_H,
};
