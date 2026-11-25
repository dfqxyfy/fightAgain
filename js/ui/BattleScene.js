const UI = require('./UI.js');
const Assets = require('../core/Assets.js');
const Combat = require('../systems/Combat.js');
const Audio = require('../core/Audio.js');

const NANDU_BATTLE = ['简单', '困难', '地狱'];
const BIAO_NAME = ['红色', '黄色', '紫色', '蓝色', '绿色'];

function stripHtml(s) {
  return String(s || '').replace(/<[^>]+>/g, '');
}

function create(w, h, chapter, diff, host) {
  const battle = Combat.createBattle(chapter, diff, w, h);
  if (!battle.bgmStarted) {
    Audio.playBgmFight();
    battle.bgmStarted = true;
  }
  const lv = battle.level;
  battle.headIconKey = Assets.getMonsterIcon(lv && (lv.bossSpineName || lv.bossIcon));
  battle.bodyIconKey = Assets.getMonsterIcon(lv && (lv.bossIcon || lv.bossSpineName));
  [
    battle.headIconKey,
    battle.bodyIconKey,
    'zhujue_01',
    'role_1',
    'bg_1',
    'wuqi_1',
    'res/word/di_1',
    'res/word/di_2',
    'res/word/biao_1',
    'fight_btn_blue',
    'fight_btn_yellow',
  ].forEach((k) => Assets.getImage(k));

  return {
    w,
    h,
    host,
    battle,
    buffBtns: [],
    refreshBtn: null,
    getAllBtn: null,
    pauseBtn: null,
    speedBtn: null,
  };
}

function drawHpBar(ctx, cx, cy, pct, w) {
  const bw = w || 36;
  const bh = 5;
  ctx.fillStyle = '#1a1a1a';
  ctx.fillRect(cx - bw / 2, cy - 30, bw, bh);
  ctx.fillStyle = pct > 0.5 ? '#2ecc71' : '#e74c3c';
  ctx.fillRect(cx - bw / 2, cy - 30, bw * Math.max(0, Math.min(1, pct)), bh);
}

function wordDiKey(quality) {
  const q = Math.max(0, Math.min(5, parseInt(quality, 10) || 1));
  const k = `res/word/di_${q}`;
  return Assets.hasKey(k) ? k : 'res/word/di_1';
}

function drawBattleHud(ctx, scene) {
  const b = scene.battle;
  const lv = b.level;
  const name = lv ? lv.levelname || '' : '';
  const prog = Combat.getProgress(b);

  // 暂停
  scene.pauseBtn = { x: 8, y: 8, w: 36, h: 36 };
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  UI.drawRoundRect(ctx, scene.pauseBtn.x, scene.pauseBtn.y, 36, 36, 8);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.fillRect(18, 16, 5, 20);
  ctx.fillRect(28, 16, 5, 20);

  // 关卡信息
  UI.drawOutlinedText(ctx, `第${b.chapter}关:${name}`, scene.w / 2, 18, 13, '#fff', 'center');
  UI.drawOutlinedText(ctx, NANDU_BATTLE[b.difficulty] || '简单', scene.w / 2 - 40, 38, 12, '#ffe566', 'center');
  UI.drawOutlinedText(ctx, `进度:${prog}%`, scene.w / 2 + 50, 38, 12, '#ff6b6b', 'center');

  // 倍速
  scene.speedBtn = { x: scene.w - 70, y: 8, w: 62, h: 36 };
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  UI.drawRoundRect(ctx, scene.speedBtn.x, scene.speedBtn.y, 62, 36, 8);
  ctx.fill();
  const speedLabel = (b.timeScale || 1) >= 1.9 ? '2倍速' : '原速';
  UI.drawOutlinedText(ctx, speedLabel, scene.speedBtn.x + 31, scene.speedBtn.y + 18, 11, '#7CFC00', 'center');
}

function drawWordPick(ctx, scene) {
  const b = scene.battle;
  const words = b.buffPick || [];

  ctx.fillStyle = 'rgba(0,0,0,0.72)';
  ctx.fillRect(0, 0, scene.w, scene.h);

  // 标题「强化属性」
  const titleW = 200;
  const titleH = 40;
  const titleX = (scene.w - titleW) / 2;
  const titleY = scene.h * 0.08;
  ctx.fillStyle = '#b7e87a';
  UI.drawRoundRect(ctx, titleX, titleY, titleW, titleH, 12);
  ctx.fill();
  ctx.strokeStyle = '#5a8f2e';
  ctx.lineWidth = 3;
  UI.drawRoundRect(ctx, titleX, titleY, titleW, titleH, 12);
  ctx.stroke();
  UI.drawOutlinedText(ctx, '强化属性', scene.w / 2, titleY + titleH / 2, 18, '#1b5e20', 'center', '#e8ffc8');

  // 五色品质彩带
  const biaoY = titleY + titleH + 10;
  const biaoW = 56;
  const biaoH = 24;
  const gap = 6;
  const totalW = 5 * biaoW + 4 * gap;
  let bx = (scene.w - totalW) / 2;
  for (let i = 1; i <= 5; i++) {
    const key = `res/word/biao_${i}`;
    if (Assets.hasKey(key)) {
      Assets.drawImage(ctx, key, bx, biaoY, biaoW, biaoH);
    } else {
      ctx.fillStyle = ['#e74c3c', '#f1c40f', '#9b59b6', '#3498db', '#2ecc71'][i - 1];
      UI.drawRoundRect(ctx, bx, biaoY, biaoW, biaoH, 6);
      ctx.fill();
    }
    UI.drawOutlinedText(ctx, BIAO_NAME[i - 1], bx + biaoW / 2, biaoY + biaoH / 2, 10, '#fff', 'center');
    bx += biaoW + gap;
  }

  // 三张竖卡
  scene.buffBtns = [];
  const cardW = Math.min(110, (scene.w - 40) / 3 - 6);
  const cardH = cardW * (491 / 237);
  const cardY = biaoY + 36;
  const startX = (scene.w - (cardW * 3 + 16)) / 2;

  words.forEach((word, i) => {
    const x = startX + i * (cardW + 8);
    const rect = { x, y: cardY, w: cardW, h: cardH, word };
    scene.buffBtns.push(rect);

    const di = wordDiKey(word.quality);
    Assets.drawImage(ctx, di, x, cardY, cardW, cardH);

    // 圆形图标区（卡面上部）
    const iconKey = Assets.getWordIcon(word);
    const iconSize = cardW * 0.42;
    const iconX = x + (cardW - iconSize) / 2;
    const iconY = cardY + cardH * 0.18;
    if (iconKey) {
      Assets.drawImage(ctx, iconKey, iconX, iconY, iconSize, iconSize);
    }

    const title = stripHtml(word.citiaobiaoti || '词条');
    const desc = stripHtml(word.citiaomiaoshu || word.citiaomiaoshu2 || '');
    UI.drawOutlinedText(ctx, title, x + cardW / 2, cardY + cardH * 0.58, 12, '#fff', 'center');
    // 描述折行
    const short = desc.length > 14 ? desc.slice(0, 14) : desc;
    UI.drawOutlinedText(ctx, short, x + cardW / 2, cardY + cardH * 0.68, 10, '#e0f7fa', 'center');
    if (desc.length > 14) {
      UI.drawOutlinedText(ctx, desc.slice(14, 28), x + cardW / 2, cardY + cardH * 0.74, 10, '#e0f7fa', 'center');
    }
  });

  // 底部：免费刷新 + 获得全部
  const btnY = Math.min(cardY + cardH + 16, scene.h - 110);
  UI.drawOutlinedText(ctx, '更高概率出', scene.w * 0.28, btnY - 14, 11, '#fff', 'center');
  UI.drawOutlinedText(ctx, '高级词条', scene.w * 0.28 + 52, btnY - 14, 11, '#ffe566', 'left');

  scene.refreshBtn = { x: scene.w * 0.08, y: btnY, w: 140, h: 48 };
  Assets.drawImage(ctx, 'fight_btn_blue', scene.refreshBtn.x, scene.refreshBtn.y, scene.refreshBtn.w, scene.refreshBtn.h);
  const freeLeft = b.wordRefreshLeft || 0;
  UI.drawOutlinedText(
    ctx,
    freeLeft > 0 ? '免费刷新' : '刷新',
    scene.refreshBtn.x + 70,
    scene.refreshBtn.y + 20,
    15,
    '#fff',
    'center'
  );
  UI.drawOutlinedText(
    ctx,
    `剩余次数: ${freeLeft}次`,
    scene.refreshBtn.x + 70,
    scene.refreshBtn.y + 58,
    11,
    '#fff',
    'center'
  );

  scene.getAllBtn = { x: scene.w * 0.52, y: btnY, w: 150, h: 48 };
  Assets.drawImage(ctx, 'fight_btn_yellow', scene.getAllBtn.x, scene.getAllBtn.y, scene.getAllBtn.w, scene.getAllBtn.h);
  UI.drawOutlinedText(ctx, '获得全部', scene.getAllBtn.x + 75, scene.getAllBtn.y + 20, 15, '#fff', 'center');
  const allLeft = b.wordGetAllLeft || 0;
  const allMax = parseInt(require('../core/Config.js').getConfig('wordhuodecount', '2'), 10) || 2;
  UI.drawOutlinedText(
    ctx,
    `剩余次数: ${allLeft}/${allMax}`,
    scene.getAllBtn.x + 75,
    scene.getAllBtn.y + 58,
    11,
    '#fff',
    'center'
  );
}

function render(ctx, scene) {
  const b = scene.battle;
  if (Assets.isLoaded('bg_1')) {
    Assets.drawImage(ctx, 'bg_1', 0, 0, scene.w, scene.h);
  } else {
    const grd = ctx.createLinearGradient(0, 0, 0, scene.h);
    grd.addColorStop(0, '#1a237e');
    grd.addColorStop(0.55, '#3949ab');
    grd.addColorStop(1, '#1b5e20');
    ctx.fillStyle = grd;
    ctx.fillRect(0, 0, scene.w, scene.h);
  }

  ctx.fillStyle = 'rgba(0,80,40,0.35)';
  ctx.fillRect(0, b.playerY, scene.w, scene.h - b.playerY);

  const headSeg = b.segments.find((s) => s.alive);
  b.segments.forEach((s) => {
    if (!s.alive) return;
    const isHead = headSeg && s.index === headSeg.index;
    const r = isHead ? Combat.SEGMENT_RADIUS + 8 : Combat.SEGMENT_RADIUS;
    if (isHead && b.headIconKey) {
      Assets.drawImage(ctx, b.headIconKey, s.x - r, s.y - r, r * 2, r * 2);
    } else if (b.bodyIconKey && Assets.isLoaded(b.bodyIconKey)) {
      ctx.save();
      ctx.globalAlpha = 0.9;
      Assets.drawImage(ctx, b.bodyIconKey, s.x - r, s.y - r, r * 2, r * 2);
      ctx.restore();
    } else {
      ctx.beginPath();
      ctx.fillStyle = s.color;
      ctx.arc(s.x, s.y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    // 身段血量数字（对齐截图飘字 50）
    if (!isHead && (s.slot || 0) % 2 === 0) {
      UI.drawOutlinedText(ctx, String(Math.ceil(s.hp)), s.x, s.y, 11, '#fff', 'center');
    } else if (isHead) {
      drawHpBar(ctx, s.x, s.y, s.hp / s.maxHp, 48);
    }
  });

  // 玩家：心形+针筒风格用主角图
  const playerKey = Assets.isLoaded('zhujue_01') ? 'zhujue_01' : 'role_1';
  Assets.drawImage(ctx, playerKey, b.playerX - 28, b.playerY - 28, 56, 56);

  b.bullets.forEach((bul) => {
    const wKey = bul.weaponId ? Assets.getWeaponIcon(bul.weaponId) : null;
    if (wKey && Assets.isLoaded(wKey)) {
      Assets.drawImage(ctx, wKey, bul.x - 8, bul.y - 8, 16, 16);
    } else {
      ctx.fillStyle = '#ffd54a';
      ctx.beginPath();
      ctx.arc(bul.x, bul.y, 5, 0, Math.PI * 2);
      ctx.fill();
    }
  });

  // 飘字
  (b.floatTexts || []).forEach((f) => {
    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, f.life * 1.4));
    UI.drawOutlinedText(ctx, f.text, f.x, f.y, 13, f.color, 'center');
    ctx.restore();
  });

  drawBattleHud(ctx, scene);

  if (b.pausedByUser && !b.buffPick) {
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.fillRect(0, 0, scene.w, scene.h);
    UI.drawOutlinedText(ctx, '已暂停', scene.w / 2, scene.h * 0.4, 22, '#fff', 'center');
    UI.drawOutlinedText(ctx, '点击暂停键继续', scene.w / 2, scene.h * 0.46, 13, '#ccc', 'center');
  }

  if (b.buffPick) {
    drawWordPick(ctx, scene);
  }

  if (b.lost && !b.buffPick) {
    UI.fillPanel(ctx, scene.w * 0.08, scene.h * 0.34, scene.w * 0.84, 124, 'diban_0');
    UI.drawOutlinedText(ctx, '病毒逼近！', scene.w / 2, scene.h * 0.39, 18, '#e74c3c', 'center');
    scene.reviveBtn = { x: scene.w / 2 - 112, y: scene.h * 0.44, w: 104, h: 40 };
    scene.endBtn = { x: scene.w / 2 + 8, y: scene.h * 0.44, w: 104, h: 40 };
    UI.drawButton(ctx, scene.reviveBtn, '复活', { size: 14 });
    UI.drawButton(ctx, scene.endBtn, '认输', { variant: 'blue', size: 14 });
  }
}

function update(scene, dt) {
  const b = scene.battle;
  if (scene.ended) return;
  if (!b.won && !b.lost && !b.buffPick) {
    Combat.update(b, dt);
    if (b.won) {
      scene.ended = true;
      Audio.playWin();
      if (scene.host) scene.host.onBattleWin(b);
    } else if (b.lost && b.revivesLeft <= 0) {
      scene.ended = true;
      Audio.playLose();
      if (scene.host) scene.host.onBattleLose(b);
    }
  } else if (b.buffPick) {
    // 飘字仍可更新
    (b.floatTexts || []).forEach((f) => {
      f.life -= dt;
      f.y += (f.vy || -40) * dt;
    });
    b.floatTexts = (b.floatTexts || []).filter((f) => f.life > 0);
  }
}

function onTouch(scene, x, y) {
  const b = scene.battle;

  if (b.buffPick) {
    if (scene.refreshBtn && UI.hitTest(scene.refreshBtn, x, y)) {
      Audio.playClick();
      if ((b.wordRefreshLeft || 0) > 0) {
        Combat.refreshWordPick(b);
      } else {
        // 无免费次数时仍允许刷新一次（模拟看广告）
        b.wordRefreshLeft = 1;
        Combat.refreshWordPick(b);
      }
      return true;
    }
    if (scene.getAllBtn && UI.hitTest(scene.getAllBtn, x, y)) {
      Audio.playClick();
      if ((b.wordGetAllLeft || 0) > 0) {
        Combat.applyAllWordBuffs(b);
      }
      return true;
    }
    for (const btn of scene.buffBtns || []) {
      if (UI.hitTest(btn, x, y)) {
        Audio.playClick();
        Combat.applyWordBuff(b, btn.word);
        return true;
      }
    }
    return true;
  }

  if (scene.pauseBtn && UI.hitTest(scene.pauseBtn, x, y)) {
    Audio.playClick();
    b.pausedByUser = !b.pausedByUser;
    return true;
  }
  if (scene.speedBtn && UI.hitTest(scene.speedBtn, x, y)) {
    Audio.playClick();
    b.timeScale = (b.timeScale || 1) >= 1.9 ? 1 : 2;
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

  if (b.pausedByUser) return true;

  b.playerX = Math.max(40, Math.min(scene.w - 40, x));
  return true;
}

module.exports = { create, render, update, onTouch };
