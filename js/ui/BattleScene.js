const UI = require('./UI.js');
const Assets = require('../core/Assets.js');
const Combat = require('../systems/Combat.js');
const Audio = require('../core/Audio.js');

const NANDU_BATTLE = ['简单', '困难', '地狱'];
const BIAO_NAME = ['红色', '黄色', '紫色', '蓝色', '绿色'];
const FLOOR_COLOR = {
  1: '#6f8f4e',
  2: '#8a6a4a',
  3: '#7d9a55',
  4: '#c2a56a',
  5: '#8eb4c8',
};

function stripHtml(s) {
  return String(s || '').replace(/<[^>]+>/g, '');
}

function skinOf(battle) {
  const wave = battle.waves && battle.waves[battle.waveIndex || 0];
  return (wave && wave.skin) || (battle.waves[0] && battle.waves[0].skin) || '40';
}

function create(w, h, chapter, diff, host) {
  const battle = Combat.createBattle(chapter, diff, w, h);
  if (!battle.bgmStarted) {
    Audio.playBgmFight();
    battle.bgmStarted = true;
  }
  const preload = [
    battle.headIconKey,
    battle.wallKey,
    battle.wallKey2,
    battle.wallStripKey,
    battle.floorKey,
    battle.groundArtKey,
    'wall_1',
    'wall_2',
    'wall_3',
    'wall_4',
    'wall_5',
    'zhujue_01',
    'hall_bear',
    'xiaoxiong',
    'wuqi_1',
    'baoxiang_1',
    'baoxiang_2',
    'bulletImg_zidan',
    'zidan',
    'res/word/di_0',
    'res/word/di_1',
    'res/word/di_2',
    'res/word/di_3',
    'res/word/biao_1',
    'fight_btn_blue',
    'fight_btn_yellow',
    'button_green',
    'button_blue',
    'diban_0',
    'diban_1',
    'fight_bg_2',
    'bg_2',
    'res/bg/bg/14/2000-2000_10',
    'battle_floor_sand',
  ];
  if (battle.overlayKey) preload.push(battle.overlayKey);
  (battle.waves || []).forEach((wave) => {
    const skin = wave.skin || '40';
    preload.push(`ani_body_st_${skin}`, `ani_head_bd_${skin}`);
    preload.push(Assets.poseKey('head', skin), Assets.poseKey('body', skin));
  });
  (battle.weapons || []).forEach((wp) => {
    preload.push(Assets.getWeaponIcon(wp.weaponId));
    (wp.bullets || []).forEach((meta) => preload.push(Assets.resolveBulletKey(meta.attackres)));
  });
  // 关卡武器箱候选与常见副武器道具图，避免三选一弹窗先显示占位字
  String((battle.level && battle.level.weaponChoose) || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
    .forEach((id) => preload.push(Assets.getWeaponIcon(id)));
  for (let i = 1; i <= 34; i++) preload.push(Assets.getWeaponIcon(i));
  for (let i = 1; i <= 3; i++) {
    preload.push(`wall${battle.bgStyle}_${i}`);
    preload.push(`wall_wall${chapter}_${i}`);
    preload.push(`wall${chapter}_${i}`);
  }
  preload.forEach((k) => k && Assets.getImage(k));

  battle.debris = makeDebris(w, h, chapter);

  return {
    w,
    h,
    host,
    battle,
    buffBtns: [],
    refreshBtn: null,
    getAllBtn: null,
    pauseBtn: null,
    resumeBtn: null,
    quitBtn: null,
    speedBtn: null,
    bearDir: 1,
  };
}

function setPaused(battle, paused) {
  battle.pausedByUser = !!paused;
}

function drawPauseIcon(ctx, btn, paused) {
  const cx = btn.x + btn.w / 2;
  const cy = btn.y + btn.h / 2;
  ctx.fillStyle = '#fff';
  if (paused) {
    ctx.beginPath();
    ctx.moveTo(cx - 6, cy - 10);
    ctx.lineTo(cx - 6, cy + 10);
    ctx.lineTo(cx + 10, cy);
    ctx.closePath();
    ctx.fill();
  } else {
    ctx.fillRect(cx - 8, cy - 11, 5, 22);
    ctx.fillRect(cx + 3, cy - 11, 5, 22);
  }
}

function drawPausePanel(ctx, scene) {
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillRect(0, 0, scene.w, scene.h);

  const pw = Math.min(300, scene.w * 0.78);
  const ph = 168;
  const px = (scene.w - pw) / 2;
  const py = scene.h * 0.36;
  UI.fillPanel(ctx, px, py, pw, ph, 'diban_0');
  UI.drawOutlinedText(ctx, '游戏暂停', scene.w / 2, py + 36, 20, '#fff', 'center');
  UI.drawOutlinedText(ctx, '战斗已冻结，可随时恢复', scene.w / 2, py + 62, 12, '#ccc', 'center');

  const btnW = Math.min(118, (pw - 36) / 2);
  const btnH = 42;
  const gap = 16;
  const totalW = btnW * 2 + gap;
  const bx = scene.w / 2 - totalW / 2;
  const by = py + ph - btnH - 22;
  scene.resumeBtn = { x: bx, y: by, w: btnW, h: btnH };
  scene.quitBtn = { x: bx + btnW + gap, y: by, w: btnW, h: btnH };
  UI.drawButton(ctx, scene.resumeBtn, '继续', { size: 15 });
  UI.drawButton(ctx, scene.quitBtn, '退出', { variant: 'blue', size: 15 });
}

function makeDebris(w, h, seed) {
  const list = [];
  let s = (seed * 9301 + 49297) % 233280;
  const rand = () => {
    s = (s * 9301 + 49297) % 233280;
    return s / 233280;
  };
  for (let i = 0; i < 22; i++) {
    list.push({
      x: rand() * w,
      y: 50 + rand() * (h * 0.75),
      r: 4 + rand() * 14,
      kind: i % 5,
      rot: rand() * Math.PI,
    });
  }
  return list;
}

function pickFloorKey(b) {
  const style = b.bgStyle || 1;
  const candidates = [
    'battle_floor_sand',
    `res/bg/bg/${style}/2000-2000_10`,
    `res/bg/bg/${b.chapter}/2000-2000_10`,
    b.floorKey,
    b.floorSourceKey,
    'res/bg/bg/14/2000-2000_10',
    b.groundArtKey,
    'fight_bg_6',
  ];
  for (let i = 0; i < candidates.length; i++) {
    if (candidates[i] && Assets.hasKey(candidates[i])) return candidates[i];
  }
  return null;
}

/** 局内主画面：原作战场地面，按 Levelbg 铺底 */
function drawBattlefield(ctx, scene) {
  const b = scene.battle;
  const style = b.bgStyle || 1;
  ctx.fillStyle = FLOOR_COLOR[style] || '#7a8f52';
  ctx.fillRect(0, 0, scene.w, scene.h);

  const floor = pickFloorKey(b);
  if (floor === 'battle_floor_sand' && Assets.isLoaded(floor)) {
    const tile = Math.max(140, scene.w * 0.62);
    for (let y = 0; y < scene.h; y += tile) {
      for (let x = 0; x < scene.w; x += tile) {
        Assets.drawImage(ctx, floor, x, y, tile, tile);
      }
    }
  } else if (floor) {
    if (Assets.isLoaded(floor)) Assets.drawImage(ctx, floor, 0, 0, scene.w, scene.h);
    else Assets.getImage(floor);
  } else {
    Assets.getImage('battle_floor_sand');
  }

  // 缺专属地面时，用该 Levelbg 墙体贴图压出地面纹理
  if (!floor || !Assets.isLoaded(floor)) {
    const tile = Assets.hasKey(`wall_${style}`) ? `wall_${style}` : 'wall_1';
    if (Assets.hasKey(tile)) {
      if (!Assets.isLoaded(tile)) Assets.getImage(tile);
      else {
        const tw = Math.max(80, scene.w * 0.42);
        const th = Math.max(28, tw * 0.18);
        ctx.save();
        ctx.globalAlpha = 0.28;
        for (let y = 0; y < scene.h; y += th) {
          for (let x = 0; x < scene.w; x += tw) {
            Assets.drawImage(ctx, tile, x, y, tw, th);
          }
        }
        ctx.restore();
      }
    }
  }

  if (b.overlayKey && Assets.hasKey(b.overlayKey)) {
    if (Assets.isLoaded(b.overlayKey)) {
      ctx.save();
      ctx.globalAlpha = 0.35;
      Assets.drawImage(ctx, b.overlayKey, 0, 0, scene.w, scene.h * 0.4);
      ctx.restore();
    } else Assets.getImage(b.overlayKey);
  }
}

function drawBodySegment(ctx, s, r) {
  ctx.beginPath();
  ctx.fillStyle = '#5a4030';
  ctx.arc(s.x, s.y, r + 1.5, 0, Math.PI * 2);
  ctx.fill();
  const g = ctx.createRadialGradient(s.x - r * 0.25, s.y - r * 0.3, r * 0.1, s.x, s.y, r);
  g.addColorStop(0, '#e8c89a');
  g.addColorStop(1, '#c4985c');
  ctx.beginPath();
  ctx.fillStyle = g;
  ctx.arc(s.x, s.y, r, 0, Math.PI * 2);
  ctx.fill();
}

function drawSpriteFit(ctx, key, cx, cy, size) {
  if (!key || !Assets.hasKey(key)) return false;
  if (!Assets.isLoaded(key)) {
    Assets.getImage(key);
    return false;
  }
  Assets.drawImageFit(ctx, key, cx - size / 2, cy - size / 2, size, size);
  return true;
}

function drawBattleHud(ctx, scene) {
  const b = scene.battle;
  const lv = b.level;
  const name = lv ? lv.levelname || '' : '';
  const prog = Combat.getProgress(b);

  scene.pauseBtn = { x: 10, y: 10, w: 44, h: 44 };
  if (Assets.hasKey('button_blue') && Assets.isLoaded('button_blue')) {
    Assets.drawImage(ctx, 'button_blue', scene.pauseBtn.x, scene.pauseBtn.y, 44, 44);
  } else {
    if (Assets.hasKey('button_blue')) Assets.getImage('button_blue');
    ctx.fillStyle = 'rgba(40,70,110,0.85)';
    UI.drawRoundRect(ctx, scene.pauseBtn.x, scene.pauseBtn.y, 44, 44, 8);
    ctx.fill();
  }
  drawPauseIcon(ctx, scene.pauseBtn, !!b.pausedByUser);

  scene.speedBtn = { x: 8, y: 60, w: 56, h: 52 };
  if (Assets.hasKey('button_green') && Assets.isLoaded('button_green')) {
    Assets.drawImage(ctx, 'button_green', scene.speedBtn.x, scene.speedBtn.y, 56, 36);
  } else {
    if (Assets.hasKey('button_green')) Assets.getImage('button_green');
    ctx.fillStyle = '#6ecf5a';
    UI.drawRoundRect(ctx, scene.speedBtn.x, scene.speedBtn.y, 56, 36, 8);
    ctx.fill();
  }
  const ts = Math.round(b.timeScale || 1);
  const speedLabel = ts >= 3 ? '3倍速' : ts >= 2 ? '2倍速' : '原速';
  UI.drawOutlinedText(ctx, speedLabel, 36, 104, 11, '#ffe566', 'center');

  UI.drawOutlinedText(ctx, `第${b.chapter}关:${name}`, scene.w / 2, 22, 14, '#fff', 'center');
  UI.drawOutlinedText(ctx, NANDU_BATTLE[b.difficulty] || '简单', scene.w / 2, 42, 13, '#ffe566', 'center');
  UI.drawOutlinedText(ctx, `进度:${prog}%`, scene.w / 2, 60, 13, '#ff4d4d', 'center');
}

function wordDiKey(quality) {
  const q = Math.max(0, Math.min(5, parseInt(quality, 10) || 1));
  const k = `res/word/di_${q}`;
  return Assets.hasKey(k) ? k : 'res/word/di_1';
}

function preloadPickIcons(list, kind) {
  (list || []).forEach((item) => {
    const key =
      kind === 'weapon'
        ? Assets.getWeaponIcon(item && item.id)
        : Assets.getWordIcon(item);
    if (key && Assets.hasKey(key) && !Assets.isLoaded(key)) Assets.getImage(key);
  });
}

function layoutWeaponPickButtons(scene) {
  const skills = (scene.battle && scene.battle.weaponPick) || [];
  const titleY = scene.h * 0.14;
  const titleH = 40;
  const cardW = Math.min(120, (scene.w - 40) / 3 - 6);
  const cardH = cardW * 1.45;
  const cardY = titleY + titleH + 36;
  const startX = (scene.w - (cardW * Math.max(1, skills.length) + 8 * Math.max(0, skills.length - 1))) / 2;
  scene.weaponBtns = skills.map((skill, i) => ({
    x: startX + i * (cardW + 8),
    y: cardY,
    w: cardW,
    h: cardH,
    skill,
  }));
  return scene.weaponBtns;
}

function layoutWordPickButtons(scene) {
  const words = (scene.battle && scene.battle.buffPick) || [];
  const titleY = scene.h * 0.08;
  const titleH = 40;
  const biaoY = titleY + titleH + 10;
  const cardW = Math.min(110, (scene.w - 40) / 3 - 6);
  const cardH = cardW * (491 / 237);
  const cardY = biaoY + 36;
  const startX = (scene.w - (cardW * 3 + 16)) / 2;
  scene.buffBtns = words.map((word, i) => ({
    x: startX + i * (cardW + 8),
    y: cardY,
    w: cardW,
    h: cardH,
    word,
  }));
  const btnY = Math.min(cardY + cardH + 16, scene.h - 110);
  scene.refreshBtn = { x: scene.w * 0.08, y: btnY, w: 140, h: 48 };
  scene.getAllBtn = { x: scene.w * 0.52, y: btnY, w: 150, h: 48 };
  return scene.buffBtns;
}

function ensurePickButtons(scene) {
  const b = scene.battle;
  if (b.weaponPick && b.weaponPick.length) layoutWeaponPickButtons(scene);
  if (b.buffPick && b.buffPick.length) layoutWordPickButtons(scene);
}

function drawWeaponPick(ctx, scene) {
  const b = scene.battle;
  const skills = b.weaponPick || [];
  preloadPickIcons(skills, 'weapon');
  ctx.fillStyle = 'rgba(0,0,0,0.72)';
  ctx.fillRect(0, 0, scene.w, scene.h);

  const titleW = 220;
  const titleH = 40;
  const titleX = (scene.w - titleW) / 2;
  const titleY = scene.h * 0.14;
  if (Assets.hasKey('diban_0') && Assets.isLoaded('diban_0')) {
    Assets.drawImage(ctx, 'diban_0', titleX, titleY, titleW, titleH);
  } else {
    ctx.fillStyle = '#ffe082';
    UI.drawRoundRect(ctx, titleX, titleY, titleW, titleH, 12);
    ctx.fill();
  }
  UI.drawOutlinedText(ctx, '宝箱·选择副武器', scene.w / 2, titleY + titleH / 2, 18, '#fff566', 'center');

  layoutWeaponPickButtons(scene);
  scene.weaponBtns.forEach((rect) => {
    const skill = rect.skill;
    const x = rect.x;
    const cardY = rect.y;
    const cardW = rect.w;
    const cardH = rect.h;
    const di = wordDiKey((skill && skill.quality) || 1);
    if (Assets.hasKey(di) && Assets.isLoaded(di)) Assets.drawImage(ctx, di, x, cardY, cardW, cardH);
    else if (Assets.hasKey('diban_1') && Assets.isLoaded('diban_1')) Assets.drawImage(ctx, 'diban_1', x, cardY, cardW, cardH);
    else if (Assets.hasKey(di)) Assets.getImage(di);
    const icon = Assets.getWeaponIcon(skill.id);
    const iconSize = cardW * 0.52;
    const ix = x + (cardW - iconSize) / 2;
    const iy = cardY + cardH * 0.16;
    if (icon && Assets.hasKey(icon) && Assets.isLoaded(icon)) {
      Assets.drawImageFit(ctx, icon, ix, iy, iconSize, iconSize);
    } else if (icon && Assets.hasKey(icon)) {
      Assets.getImage(icon);
      ctx.fillStyle = 'rgba(255,255,255,0.12)';
      UI.drawRoundRect(ctx, ix, iy, iconSize, iconSize, 10);
      ctx.fill();
    }
    UI.drawOutlinedText(ctx, skill.skillname || ('武器' + skill.id), x + cardW / 2, cardY + cardH * 0.62, 13, '#fff', 'center');
    // 对齐原作 UI_GameWeapon：描述用 skilldescitiao（局内道具卡文案）
    const desc = stripHtml(skill.skilldescitiao || skill.skilldesc || '');
    const line1 = desc.slice(0, 12);
    const line2 = desc.slice(12, 24);
    UI.drawOutlinedText(ctx, line1 || `伤害 ${skill.skillAttack || '-'}`, x + cardW / 2, cardY + cardH * 0.74, 10, '#e0f7fa', 'center');
    if (line2) {
      UI.drawOutlinedText(ctx, line2, x + cardW / 2, cardY + cardH * 0.84, 10, '#e0f7fa', 'center');
    }
  });
}

function drawWordPick(ctx, scene) {
  const b = scene.battle;
  const words = b.buffPick || [];
  preloadPickIcons(words, 'word');

  ctx.fillStyle = 'rgba(0,0,0,0.72)';
  ctx.fillRect(0, 0, scene.w, scene.h);

  const titleW = 200;
  const titleH = 40;
  const titleX = (scene.w - titleW) / 2;
  const titleY = scene.h * 0.08;
  if (Assets.hasKey('diban_0') && Assets.isLoaded('diban_0')) {
    Assets.drawImage(ctx, 'diban_0', titleX, titleY, titleW, titleH);
  } else {
    ctx.fillStyle = '#b7e87a';
    UI.drawRoundRect(ctx, titleX, titleY, titleW, titleH, 12);
    ctx.fill();
  }
  const pickTitle = b.boxRewardKind === 'premium' ? '宝箱·高级词条' : '强化属性';
  UI.drawOutlinedText(ctx, pickTitle, scene.w / 2, titleY + titleH / 2, 18, '#fff566', 'center');

  const biaoY = titleY + titleH + 10;
  const biaoW = 56;
  const biaoH = 24;
  const gap = 6;
  const totalW = 5 * biaoW + 4 * gap;
  let bx = (scene.w - totalW) / 2;
  for (let i = 1; i <= 5; i++) {
    const key = `res/word/biao_${i}`;
    if (Assets.hasKey(key)) Assets.drawImage(ctx, key, bx, biaoY, biaoW, biaoH);
    else {
      ctx.fillStyle = ['#e74c3c', '#f1c40f', '#9b59b6', '#3498db', '#2ecc71'][i - 1];
      UI.drawRoundRect(ctx, bx, biaoY, biaoW, biaoH, 6);
      ctx.fill();
    }
    UI.drawOutlinedText(ctx, BIAO_NAME[i - 1], bx + biaoW / 2, biaoY + biaoH / 2, 10, '#fff', 'center');
    bx += biaoW + gap;
  }

  layoutWordPickButtons(scene);
  scene.buffBtns.forEach((rect) => {
    const word = rect.word;
    const x = rect.x;
    const cardY = rect.y;
    const cardW = rect.w;
    const cardH = rect.h;
    const di = wordDiKey(word.quality);
    if (Assets.hasKey(di) && Assets.isLoaded(di)) Assets.drawImage(ctx, di, x, cardY, cardW, cardH);
    else if (Assets.hasKey(di)) Assets.getImage(di);
    const iconKey = Assets.getWordIcon(word);
    const iconSize = cardW * 0.42;
    const ix = x + (cardW - iconSize) / 2;
    const iy = cardY + cardH * 0.18;
    if (iconKey && Assets.hasKey(iconKey) && Assets.isLoaded(iconKey)) {
      Assets.drawImageFit(ctx, iconKey, ix, iy, iconSize, iconSize);
    } else if (iconKey && Assets.hasKey(iconKey)) {
      Assets.getImage(iconKey);
      ctx.fillStyle = 'rgba(255,255,255,0.12)';
      UI.drawRoundRect(ctx, ix, iy, iconSize, iconSize, 10);
      ctx.fill();
    }
    const title = stripHtml(word.citiaobiaoti || '词条');
    const desc = stripHtml(word.citiaomiaoshu || word.citiaomiaoshu2 || '');
    UI.drawOutlinedText(ctx, title, x + cardW / 2, cardY + cardH * 0.58, 12, '#fff', 'center');
    UI.drawOutlinedText(ctx, desc.slice(0, 14), x + cardW / 2, cardY + cardH * 0.68, 10, '#e0f7fa', 'center');
    if (desc.length > 14) {
      UI.drawOutlinedText(ctx, desc.slice(14, 28), x + cardW / 2, cardY + cardH * 0.74, 10, '#e0f7fa', 'center');
    }
  });

  const btnY = scene.refreshBtn.y;
  UI.drawOutlinedText(ctx, '更高概率出', scene.w * 0.28, btnY - 14, 11, '#fff', 'center');
  UI.drawOutlinedText(ctx, '高级词条', scene.w * 0.28 + 52, btnY - 14, 11, '#ffe566', 'left');

  Assets.drawImage(ctx, 'fight_btn_blue', scene.refreshBtn.x, scene.refreshBtn.y, scene.refreshBtn.w, scene.refreshBtn.h);
  const freeLeft = b.wordRefreshLeft || 0;
  UI.drawOutlinedText(ctx, freeLeft > 0 ? '免费刷新' : '刷新', scene.refreshBtn.x + 70, scene.refreshBtn.y + 20, 15, '#fff', 'center');
  UI.drawOutlinedText(ctx, `剩余次数: ${freeLeft}次`, scene.refreshBtn.x + 70, scene.refreshBtn.y + 58, 11, '#fff', 'center');

  Assets.drawImage(ctx, 'fight_btn_yellow', scene.getAllBtn.x, scene.getAllBtn.y, scene.getAllBtn.w, scene.getAllBtn.h);
  UI.drawOutlinedText(ctx, '获得全部', scene.getAllBtn.x + 75, scene.getAllBtn.y + 20, 15, '#fff', 'center');
  const allLeft = b.wordGetAllLeft || 0;
  UI.drawOutlinedText(ctx, `剩余次数: ${allLeft}/2`, scene.getAllBtn.x + 75, scene.getAllBtn.y + 58, 11, '#fff', 'center');
}

function pickWallStrip(b) {
  const style = b.bgStyle || 1;
  const candidates = [
    b.wallStripKey,
    `wall_${style}`,
    `wall${style}_1`,
    `wall_wall${b.chapter}_1`,
    b.wallKey,
    'wall_1',
  ];
  for (let i = 0; i < candidates.length; i++) {
    const k = candidates[i];
    if (k && Assets.hasKey(k) && String(k).indexOf('wall_') === 0) return k;
  }
  for (let i = 0; i < candidates.length; i++) {
    if (candidates[i] && Assets.hasKey(candidates[i])) return candidates[i];
  }
  return Assets.hasKey('wall_1') ? 'wall_1' : null;
}

function pickWallKey(b) {
  return pickWallStrip(b);
}

function drawFence(ctx, scene) {
  const b = scene.battle;
  const style = b.bgStyle || 1;
  const lineY = b.fenceY;
  const strip = pickWallStrip(b);
  const wallH = Math.max(46, scene.w * (132 / 750));
  if (strip && Assets.isLoaded(strip)) {
    Assets.drawImage(ctx, strip, 0, lineY - wallH * 0.62, scene.w, wallH);
  } else if (strip) {
    Assets.getImage(strip);
  }

  const seg = [`wall${style}_1`, `wall_wall${b.chapter}_1`, b.wallKey, 'wall1_1'].find(
    (k) => k && Assets.hasKey(k)
  );
  if (seg && Assets.isLoaded(seg) && strip !== seg) {
    const sw = Math.max(28, scene.w * 0.08);
    const sh = sw * 1.05;
    for (let x = 0; x < scene.w; x += sw) {
      Assets.drawImage(ctx, seg, x, lineY - sh * 0.35, sw, sh);
    }
  } else if (seg && !Assets.isLoaded(seg)) {
    Assets.getImage(seg);
  }

  const cap = [`wall${style}_2`, `wall_wall${b.chapter}_2`, b.wallKey2].find((k) => k && Assets.hasKey(k));
  if (cap && Assets.isLoaded(cap)) {
    const cw = Math.max(18, scene.w * 0.05);
    const ch = cw * 2.4;
    Assets.drawImage(ctx, cap, 0, lineY - ch * 0.7, cw, ch);
    Assets.drawImage(ctx, cap, scene.w - cw, lineY - ch * 0.7, cw, ch);
  } else if (cap) {
    Assets.getImage(cap);
  }
}

function pickPlayerKey() {
  const keys = ['hall_bear', 'xiaoxiong', 'zhujue_01', 'ani_player_zhujue_01', 'ani_player_zhujue14', 'player_zhujue14'];
  for (const k of keys) {
    if (Assets.hasKey(k) && Assets.isLoaded(k)) return k;
  }
  for (const k of keys) {
    if (Assets.hasKey(k)) return k;
  }
  return null;
}

function drawBear(ctx, x, y, size) {
  const s = size / 72;
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = '#c47a3a';
  ctx.beginPath();
  ctx.arc(-18 * s, -22 * s, 10 * s, 0, Math.PI * 2);
  ctx.arc(18 * s, -22 * s, 10 * s, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f0c9a0';
  ctx.beginPath();
  ctx.arc(-18 * s, -22 * s, 5 * s, 0, Math.PI * 2);
  ctx.arc(18 * s, -22 * s, 5 * s, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#d0894a';
  ctx.beginPath();
  ctx.ellipse(0, 2 * s, 26 * s, 28 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f5d7b8';
  ctx.beginPath();
  ctx.ellipse(0, 8 * s, 14 * s, 12 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#2b1a10';
  ctx.beginPath();
  ctx.arc(-8 * s, 0, 3 * s, 0, Math.PI * 2);
  ctx.arc(8 * s, 0, 3 * s, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(0, 8 * s, 4 * s, 3 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#2b1a10';
  ctx.lineWidth = Math.max(1, 2 * s);
  ctx.beginPath();
  ctx.arc(0, 12 * s, 5 * s, 0.15 * Math.PI, 0.85 * Math.PI);
  ctx.stroke();
  ctx.restore();
}

function pickBulletKey(bul) {
  const mapped = Assets.resolveBulletKey(bul && bul.attackres);
  if (mapped) return mapped;
  if (bul && bul.bulletId && Assets.hasKey(`bullet_${bul.bulletId}`)) return `bullet_${bul.bulletId}`;
  return Assets.hasKey('bulletImg_zidan') ? 'bulletImg_zidan' : null;
}

function drawChest(ctx, s) {
  const weaponBox = s.boxType === 3;
  const key = weaponBox ? 'baoxiang_2' : 'baoxiang_1';
  const src = weaponBox ? [332, 140, 105, 130] : [337, 171, 130, 105];
  if (Assets.hasKey(key)) {
    if (Assets.isLoaded(key)) {
      Assets.drawImageRegion(ctx, key, src[0], src[1], src[2], src[3], s.x - 18, s.y - 22, 36, 34);
      return;
    }
    Assets.getImage(key);
  }
}

function bodyKeyFor(s, battle) {
  const skin = (s && s.bodyKey && String(s.bodyKey).replace('ani_body_st_', '')) || skinOf(battle);
  return Assets.poseKey('body', skin);
}

function headKeyFor(seg, battle) {
  const skin = (seg && seg.headKey && String(seg.headKey).replace('ani_head_bd_', '')) || skinOf(battle);
  return Assets.poseKey('head', skin);
}

function drawStatusMarks(ctx, s, radius) {
  if (!s) return;
  ctx.save();
  if ((s.stunT || 0) > 0) {
    ctx.strokeStyle = 'rgba(255, 226, 90, 0.95)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(s.x, s.y, radius + 6, 0, Math.PI * 2);
    ctx.stroke();
  } else if ((s.slowT || 0) > 0) {
    ctx.strokeStyle = 'rgba(120, 210, 255, 0.95)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(s.x, s.y, radius + 6, 0, Math.PI * 2);
    ctx.stroke();
  }
  if ((s.vulnT || 0) > 0) {
    ctx.strokeStyle = 'rgba(214, 120, 255, 0.9)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(s.x, s.y, radius + 11, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

function render(ctx, scene) {
  const b = scene.battle;
  drawBattlefield(ctx, scene);

  const r = Combat.SEGMENT_RADIUS;
  const headSeg = b.segments.find((s) => s.alive);
  const alive = b.segments.filter((s) => s.alive && s.visible).slice().reverse();

  alive.forEach((s) => {
    const isHead = headSeg && s.index === headSeg.index;
    if (isHead) return;
    const pose = bodyKeyFor(s, b);
    const drawn = drawSpriteFit(ctx, pose, s.x, s.y, r * 2.35);
    if (!drawn) {
      const bodyKey = s.bodyKey && Assets.hasKey(s.bodyKey) ? s.bodyKey : null;
      if (bodyKey && Assets.isLoaded(bodyKey)) {
        Assets.drawImageFit(ctx, bodyKey, s.x - r, s.y - r, r * 2, r * 2);
      } else {
        if (bodyKey) Assets.getImage(bodyKey);
        drawBodySegment(ctx, s, r);
      }
    }
    drawStatusMarks(ctx, s, r);
    UI.drawOutlinedText(ctx, String(Math.floor(s.hp)), s.x, s.y - 1, 11, '#fff', 'center');
    if (s.boxType) drawChest(ctx, s);
  });

  if (headSeg && headSeg.visible) {
    const hr = r + 18;
    const pose = headKeyFor(headSeg, b);
    const drawn = drawSpriteFit(ctx, pose, headSeg.x, headSeg.y, hr * 2.35);
    if (!drawn) {
      const hk = headSeg.headKey || b.headIconKey;
      if (hk && Assets.hasKey(hk)) {
        if (Assets.isLoaded(hk)) Assets.drawImageFit(ctx, hk, headSeg.x - hr, headSeg.y - hr, hr * 2, hr * 2);
        else Assets.getImage(hk);
      }
    }
    drawStatusMarks(ctx, headSeg, hr);
    UI.drawOutlinedText(
      ctx,
      String(Math.floor(Combat.getAliveHp(b))),
      headSeg.x,
      headSeg.y - hr - 10,
      12,
      '#fff566',
      'center'
    );
  }

  b.bullets.forEach((bul) => {
    const ik = pickBulletKey(bul);
    const secondary = bul.kind && bul.kind !== 'linear';
    const sc = Math.max(secondary ? 0.95 : 0.7, bul.scale || 0.5) * (secondary ? 1.55 : 1.35);
    const pulse = bul.anim === 'pulse' || bul.anim === 'grow' ? 1 + Math.sin((bul.age || 0) * 12) * 0.16 : 1;
    const grow = bul.anim === 'grow' || bul.anim === 'slam' ? Math.min(1, 0.35 + (bul.age || 0) * 2.2) : 1;
    const bw = 10 * sc * pulse * grow;
    const bh = 16 * sc * pulse * grow;
    ctx.save();
    if (bul.kind === 'beam') {
      const len = bul.beamLen || 160;
      const wid = Math.max(10, bul.beamW || 16);
      ctx.globalAlpha = 0.9;
      ctx.strokeStyle = bul.tint || '#7fe7ff';
      ctx.lineWidth = wid;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(bul.x, bul.y);
      ctx.lineTo(bul.x, bul.y - len);
      ctx.stroke();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = Math.max(2, wid * 0.28);
      ctx.beginPath();
      ctx.moveTo(bul.x, bul.y);
      ctx.lineTo(bul.x, bul.y - len);
      ctx.stroke();
      ctx.translate(bul.x, bul.y - len * 0.5);
      if (ik && Assets.isLoaded(ik)) Assets.drawBulletImage(ctx, ik, -wid, -len * 0.45, wid * 2, len * 0.9);
      else if (ik) Assets.getImage(ik);
      ctx.restore();
      return;
    }
    if (bul.kind === 'chain') {
      const links = bul.links || [];
      ctx.strokeStyle = bul.tint || '#9ad7ff';
      ctx.lineWidth = 3;
      ctx.beginPath();
      links.forEach((p, i) => {
        if (i === 0) ctx.moveTo(p.x, p.y);
        else ctx.lineTo(p.x, p.y);
      });
      if (links.length < 2) {
        ctx.moveTo(bul.x, bul.y);
        ctx.lineTo(bul.x, bul.y - 70);
      }
      ctx.stroke();
      ctx.restore();
      return;
    }
    if (bul.kind === 'slash') {
      ctx.translate(bul.x, bul.y);
      ctx.rotate(bul.spin || 0);
      ctx.strokeStyle = bul.tint || '#ffffff';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(0, 0, (bul.aoeR || 78) * 0.72, -0.9, 0.9);
      ctx.stroke();
      if (ik && Assets.isLoaded(ik)) Assets.drawBulletImage(ctx, ik, -bw * 1.4, -bh * 1.4, bw * 2.8, bh * 2.8);
      else if (ik) Assets.getImage(ik);
      ctx.restore();
      return;
    }
    if (bul.kind === 'meteor' || bul.kind === 'tornado') {
      ctx.globalAlpha = 0.35;
      ctx.fillStyle = bul.tint || '#ffb347';
      ctx.beginPath();
      ctx.ellipse(bul.x - bul.vx * 0.04, bul.y - bul.vy * 0.04, bw * 0.7, bh * 1.1, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }
    ctx.translate(bul.x, bul.y);
    const face = (bul.angle || -Math.PI / 2) + Math.PI / 2;
    ctx.rotate(face + (bul.spin || 0));
    if (bul.tint && secondary) {
      ctx.globalAlpha = 0.28;
      ctx.fillStyle = bul.tint;
      ctx.beginPath();
      ctx.arc(0, 0, Math.max(bw, bh) * 0.85, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }
    if (ik && Assets.isLoaded(ik)) {
      Assets.drawBulletImage(ctx, ik, -bw, -bh, bw * 2, bh * 2);
    } else {
      if (ik) Assets.getImage(ik);
      else if (Assets.hasKey('bulletImg_zidan')) Assets.getImage('bulletImg_zidan');
      if (Assets.isLoaded('bulletImg_zidan')) {
        Assets.drawBulletImage(ctx, 'bulletImg_zidan', -bw, -bh, bw * 2, bh * 2);
      } else {
        ctx.fillStyle = bul.tint || '#ffe566';
        ctx.beginPath();
        ctx.arc(0, 0, Math.max(6, bw), 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  });

  (b.hitFx || []).forEach((fx) => {
    ctx.save();
    ctx.globalAlpha = Math.max(0, fx.life / 0.28);
    ctx.strokeStyle = fx.color || '#e67e22';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(fx.x, fx.y, fx.r, 0, Math.PI * 2);
    ctx.stroke();
    if (fx.links && fx.links.length > 1) {
      ctx.lineWidth = 3;
      ctx.beginPath();
      fx.links.forEach((p, i) => {
        if (i === 0) ctx.moveTo(p.x, p.y);
        else ctx.lineTo(p.x, p.y);
      });
      ctx.stroke();
    }
    ctx.restore();
  });

  drawFence(ctx, scene);

  scene.skillBtn = null;
  const pKey = pickPlayerKey();
  const pSize = 88;
  const lineY = b.fenceY;
  const bearTop = lineY + Math.max(6, scene.h * 0.008);
  const py = bearTop;
  const cy = py + pSize / 2;
  b.playerY = cy;
  b.bearSize = pSize;
  b.muzzleY = Math.min(lineY - 2, bearTop - 2);
  const face = scene.bearDir || 1;
  if (pKey && Assets.isLoaded(pKey)) {
    const px = b.playerX - pSize / 2;
    ctx.save();
    if (face < 0) {
      ctx.translate(px + pSize, py);
      ctx.scale(-1, 1);
      if (pKey === 'hall_bear' || pKey === 'xiaoxiong') {
        ctx.beginPath();
        ctx.ellipse(pSize / 2, pSize * 0.55, pSize * 0.46, pSize * 0.48, 0, 0, Math.PI * 2);
        ctx.clip();
      }
      Assets.drawImage(ctx, pKey, 0, 0, pSize, pSize);
    } else {
      if (pKey === 'hall_bear' || pKey === 'xiaoxiong') {
        ctx.beginPath();
        ctx.ellipse(b.playerX, cy + pSize * 0.05, pSize * 0.46, pSize * 0.48, 0, 0, Math.PI * 2);
        ctx.clip();
      }
      Assets.drawImage(ctx, pKey, px, py, pSize, pSize);
    }
    ctx.restore();
  } else {
    if (pKey) Assets.getImage(pKey);
    drawBear(ctx, b.playerX, cy, pSize);
  }
  if (b.weaponBuffUntil && b.time < b.weaponBuffUntil) {
    const pct = Math.round(((b.weaponBuffMul || 1) - 1) * 100);
    UI.drawOutlinedText(ctx, '攻击+' + pct + '%', b.playerX, py - 8, 12, '#ffe566', 'center');
  }

  (b.floatTexts || []).forEach((f) => {
    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, f.life * 1.4));
    UI.drawOutlinedText(ctx, f.text, f.x, f.y, 13, f.color, 'center');
    ctx.restore();
  });

  drawBattleHud(ctx, scene);

  if (b.bossComingT > 0) {
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(0, 0, scene.w, scene.h);
    const pulse = 0.75 + Math.sin(b.bossComingT * 10) * 0.25;
    ctx.save();
    ctx.globalAlpha = pulse;
    UI.drawOutlinedText(ctx, '病毒来袭！', scene.w / 2, scene.h * 0.42, 28, '#ff4d4d', 'center');
    UI.drawOutlinedText(ctx, '拖动角色左右移动', scene.w / 2, scene.h * 0.48, 14, '#ffe566', 'center');
    ctx.restore();
  }

  if (b.pausedByUser && !b.buffPick && !b.weaponPick) {
    drawPausePanel(ctx, scene);
    if (Assets.hasKey('button_blue') && Assets.isLoaded('button_blue')) {
      Assets.drawImage(ctx, 'button_blue', scene.pauseBtn.x, scene.pauseBtn.y, 44, 44);
    }
    drawPauseIcon(ctx, scene.pauseBtn, true);
  } else {
    scene.resumeBtn = null;
    scene.quitBtn = null;
  }

  if (b.weaponPick) drawWeaponPick(ctx, scene);
  else if (b.buffPick) drawWordPick(ctx, scene);

  if (b.lost && !b.buffPick && !b.weaponPick) {
    UI.fillPanel(ctx, scene.w * 0.08, scene.h * 0.34, scene.w * 0.84, 124, 'diban_0');
    UI.drawOutlinedText(ctx, '病毒突破防线！', scene.w / 2, scene.h * 0.39, 18, '#e74c3c', 'center');
    scene.reviveBtn = { x: scene.w / 2 - 112, y: scene.h * 0.44, w: 104, h: 40 };
    scene.endBtn = { x: scene.w / 2 + 8, y: scene.h * 0.44, w: 104, h: 40 };
    UI.drawButton(ctx, scene.reviveBtn, '复活', { size: 14 });
    UI.drawButton(ctx, scene.endBtn, '认输', { variant: 'blue', size: 14 });
  }
}

function settleBattleEnd(scene) {
  const b = scene.battle;
  if (scene.ended) return false;
  if (Combat.sanitizePickState) Combat.sanitizePickState(b);
  if (b.buffPick || b.weaponPick) return false;
  if (b.won) {
    scene.ended = true;
    Audio.playWin();
    if (scene.host) scene.host.onBattleWin(b);
    return true;
  }
  if (b.lost && b.revivesLeft <= 0) {
    scene.ended = true;
    Audio.playLose();
    if (scene.host) scene.host.onBattleLose(b);
    return true;
  }
  return false;
}

function pickNearestBtn(btns, x, y, force) {
  if (!btns || !btns.length) return null;
  let best = null;
  let bestD = Infinity;
  btns.forEach((btn) => {
    const cx = btn.x + btn.w / 2;
    const cy = btn.y + btn.h / 2;
    const d = Math.hypot(x - cx, y - cy);
    if (d < bestD) {
      bestD = d;
      best = btn;
    }
  });
  if (!best) return null;
  if (force) return best;
  // 点在选卡纵带附近才兜底，避免误触底栏
  const top = best.y - 24;
  const bottom = best.y + best.h + 24;
  if (y < top || y > bottom) return null;
  return best;
}

function autoResolvePick(scene) {
  const b = scene.battle;
  if (!b || scene.ended) return false;
  if (!b.weaponPick && !b.buffPick) return false;
  ensurePickButtons(scene);
  // 临时：优先拿碎片/道具数最多的武器或对应词条
  if (!Combat.autoPickBest(b)) return false;
  settleBattleEnd(scene);
  return true;
}

function update(scene, dt) {
  const b = scene.battle;
  if (scene.ended) return;
  if (b.bossComingT > 0) {
    Combat.update(b, dt);
    settleBattleEnd(scene);
    return;
  }
  if (!b.won && !b.lost && !b.buffPick && !b.weaponPick) {
    Combat.update(b, dt);
  } else if (b.buffPick || b.weaponPick) {
    (b.floatTexts || []).forEach((f) => {
      f.life -= dt;
      f.y += (f.vy || -40) * dt;
    });
    b.floatTexts = (b.floatTexts || []).filter((f) => f.life > 0);
    // 临时：选卡暂停 2s 后自动获取（优先道具数多的武器/词条）
    b.endPickTimer = (b.endPickTimer || 0) + dt;
    if (b.endPickTimer >= 2) autoResolvePick(scene);
  }
  // 最后一节怪开箱/词条时会先 pendingWin 再选卡；选完后必须在这里结算
  settleBattleEnd(scene);
}

function onTouch(scene, x, y) {
  const b = scene.battle;

  if (b.weaponPick || b.buffPick) ensurePickButtons(scene);

  if (b.weaponPick) {
    let hit = null;
    for (const btn of scene.weaponBtns || []) {
      if (UI.hitTest(btn, x, y)) {
        hit = btn;
        break;
      }
    }
    // 通关待结算时，任意点击都选中最近卡，避免点到遮罩空白处卡死
    if (!hit) hit = pickNearestBtn(scene.weaponBtns, x, y, !!b.pendingWin);
    if (!hit && b.pendingWin && scene.weaponBtns && scene.weaponBtns[0]) hit = scene.weaponBtns[0];
    if (hit) {
      Audio.playClick();
      Combat.applyWeaponPick(b, hit.skill);
      settleBattleEnd(scene);
    }
    return true;
  }

  if (b.buffPick) {
    if (scene.refreshBtn && UI.hitTest(scene.refreshBtn, x, y)) {
      Audio.playClick();
      if ((b.wordRefreshLeft || 0) <= 0) b.wordRefreshLeft = 1;
      Combat.refreshWordPick(b);
      return true;
    }
    if (scene.getAllBtn && UI.hitTest(scene.getAllBtn, x, y)) {
      Audio.playClick();
      if ((b.wordGetAllLeft || 0) > 0) Combat.applyAllWordBuffs(b);
      else if (b.buffPick && b.buffPick[0]) Combat.applyWordBuff(b, b.buffPick[0]);
      settleBattleEnd(scene);
      return true;
    }
    let hit = null;
    for (const btn of scene.buffBtns || []) {
      if (UI.hitTest(btn, x, y)) {
        hit = btn;
        break;
      }
    }
    if (!hit) hit = pickNearestBtn(scene.buffBtns, x, y, !!b.pendingWin);
    if (!hit && b.pendingWin && scene.buffBtns && scene.buffBtns[0]) hit = scene.buffBtns[0];
    if (hit) {
      Audio.playClick();
      Combat.applyWordBuff(b, hit.word);
      settleBattleEnd(scene);
    }
    return true;
  }

  if (b.pausedByUser && !b.buffPick && !b.weaponPick) {
    if (scene.resumeBtn && UI.hitTest(scene.resumeBtn, x, y)) {
      Audio.playClick();
      setPaused(b, false);
      return true;
    }
    if (scene.quitBtn && UI.hitTest(scene.quitBtn, x, y)) {
      Audio.playClick();
      setPaused(b, false);
      if (scene.host) scene.host.onBattleLose(b);
      return true;
    }
    if (scene.pauseBtn && UI.hitTest(scene.pauseBtn, x, y)) {
      Audio.playClick();
      setPaused(b, false);
      return true;
    }
    return true;
  }

  if (scene.pauseBtn && UI.hitTest(scene.pauseBtn, x, y)) {
    Audio.playClick();
    setPaused(b, true);
    return true;
  }
  if (scene.speedBtn && UI.hitTest(scene.speedBtn, x, y)) {
    Audio.playClick();
    const cur = Math.round(b.timeScale || 1);
    b.timeScale = cur >= 3 ? 1 : cur + 1;
    return true;
  }

  if (b.lost) {
    if (scene.reviveBtn && UI.hitTest(scene.reviveBtn, x, y)) {
      Audio.playClick();
      Combat.revive(b);
      return true;
    }
    if (scene.endBtn && UI.hitTest(scene.endBtn, x, y)) {
      Audio.playClick();
      if (scene.host) scene.host.onBattleLose(b);
      return true;
    }
    return true;
  }

  const nextX = Math.max(40, Math.min(scene.w - 40, x));
  if (nextX !== b.playerX) {
    scene.bearDir = nextX > b.playerX ? 1 : -1;
  }
  b.playerX = nextX;
  return true;
}

module.exports = { create, render, update, onTouch, pickBulletKey, pickWallKey, pickFloorKey };
