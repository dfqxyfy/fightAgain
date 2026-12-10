const UI = require('./UI.js');
const Assets = require('../core/Assets.js');
const Config = require('../core/Config.js');
const PlayerData = require('../core/PlayerData.js');
const Audio = require('../core/Audio.js');

/**
 * 按原作主页截图对齐 Module_Fighting：
 * 地图全屏中段 + 顶 Banner/绿难度胶囊/红推荐战力
 * 左右翻页箭头 · 底「最高生存进度」+三箱 · 挂机 | 黄开始 | 副本
 */

const NANDU_NAME = ['普通', '困难', '地狱'];
const NANDU_COLOR = ['#71f158', '#d954ff', '#ff5468'];
const SLIDE_DUR = 0.45;
/** 与 HallScene 壳层一致：设计宽 750 */
function topH(w) {
  return Math.round((96 * w) / 750);
}
function tabH(w) {
  return Math.round((110 * w) / 750);
}
function S(w, v) {
  return (v * w) / 750;
}

function mainChapterCount() {
  return Config.getChapterCount();
}

function create(w, h, host) {
  const unlock = PlayerData.getRaw().chapterMax || 1;
  return {
    w,
    h,
    host,
    chapter: Math.min(unlock, mainChapterCount()),
    diff: 0,
    toast: '',
    toastT: 0,
    showNanduPick: false,
    slideX: 0,
    slideDir: 0,
    slideT: 0,
  };
}

function maxBrowseChapter() {
  const unlock = PlayerData.getRaw().chapterMax || 1;
  return Math.min(mainChapterCount(), unlock + 2);
}

function hardUnlocked() {
  return (PlayerData.getRaw().chapterMax || 1) >= Config.getModuleUnlockChapter('KunNanGame');
}
function hellUnlocked() {
  return (PlayerData.getRaw().chapterMax || 1) >= Config.getModuleUnlockChapter('DiYuGame');
}

function parseProgressThresholds(lv, diff) {
  const groups = String((lv && lv.awardboshuid) || '25,50,100').split(';');
  const g = groups[diff] || groups[0] || '25,50,100';
  return Config.parseCsvNums(g);
}

function boxAwards(lv, diff, boxIndex) {
  const keys = [
    ['awardbox1', 'awardbox2', 'awardbox3'],
    ['awardbox4', 'awardbox5', 'awardbox6'],
    ['awardbox7', 'awardbox8', 'awardbox9'],
  ];
  return Config.parseAwards(lv[keys[diff][boxIndex]] || '');
}

function toast(scene, msg) {
  scene.toast = msg;
  scene.toastT = 2.2;
}

function drawImgBtn(ctx, key, rect, label, labelSize) {
  if (Assets.hasKey(key)) {
    Assets.drawImage(ctx, key, rect.x, rect.y, rect.w, rect.h);
  } else {
    UI.drawButton(ctx, rect, label || '', { size: labelSize || 14 });
    return;
  }
  if (label) {
    UI.drawOutlinedText(
      ctx,
      label,
      rect.x + rect.w / 2,
      rect.y + rect.h / 2 - 2,
      labelSize || 15,
      '#ffffff',
      'center',
      '#000'
    );
  }
}

function goChapter(scene, next) {
  const maxB = maxBrowseChapter();
  if (next < 1 || next > maxB || next === scene.chapter) return false;
  const enterFrom = next > scene.chapter ? 1 : -1;
  scene.chapter = next;
  scene.slideDir = enterFrom;
  scene.slideT = SLIDE_DUR;
  scene.slideX = enterFrom * scene.w;
  return true;
}

function drawMap(ctx, scene, mapTop, mapH) {
  const w = scene.w;
  ctx.fillStyle = '#4eb6f0';
  ctx.fillRect(0, mapTop, w, mapH);
  const skyKey = Assets.hasKey('fight_bg_1') ? 'fight_bg_1' : 'bg_1';
  if (Assets.hasKey(skyKey)) {
    if (Assets.isLoaded(skyKey)) Assets.drawImage(ctx, skyKey, 0, mapTop, w, mapH);
    else Assets.getImage(skyKey);
  }
  if (Assets.hasKey('fight_bg_3')) {
    if (Assets.isLoaded('fight_bg_3')) {
      const th = Math.min(mapH * 0.28, w * 0.22);
      Assets.drawImage(ctx, 'fight_bg_3', 0, mapTop + mapH - th, w, th);
    } else Assets.getImage('fight_bg_3');
  }
  if (Assets.hasKey('fight_bg_2') || Assets.hasKey('bg_2')) {
    const hill = Assets.hasKey('fight_bg_2') ? 'fight_bg_2' : 'bg_2';
    if (Assets.isLoaded(hill)) {
      const hh = Math.min(mapH * 0.22, w * 0.18);
      Assets.drawImage(ctx, hill, 0, mapTop + mapH - hh, w, hh);
    } else Assets.getImage(hill);
  }
  const cave = scene.diff === 2 ? 'res/bg/chaoxue/dong/1/3' : scene.diff === 1 ? 'res/bg/chaoxue/dong/1/2' : 'res/bg/chaoxue/dong/1/1';
  const caveKey = Assets.hasKey(cave) ? cave : 'res/bg/chaoxue/dong/1_1';
  if (Assets.hasKey(caveKey)) {
    if (Assets.isLoaded(caveKey)) {
      const cw = Math.min(w * 0.62, 280);
      const ch = cw * 0.8;
      Assets.drawImage(ctx, caveKey, (w - cw) / 2 + scene.slideX * 0.15, mapTop + mapH * 0.28, cw, ch);
    } else Assets.getImage(caveKey);
  }
}

/** 选关怪物：原作大厅 Boss 图叠在洞穴前 */
function drawMonsterCard(ctx, chapter, cx, cy, size, active, locked) {
  const lv = Config.getLevel(chapter);
  if (!lv) return;
  const pad = Math.round(size * 0.06);
  const x = cx - size / 2;
  const y = cy - size / 2;

  ctx.save();
  ctx.globalAlpha = active ? 1 : 0.62;
  const icon =
    lv.bossIcon && Assets.hasKey(lv.bossIcon)
      ? lv.bossIcon
      : Assets.getMonsterIcon(lv.bossSpineName || lv.bossIcon);
  Assets.getImage(icon);
  const iw = size - pad * 2;
  ctx.save();
  if (locked) ctx.globalAlpha *= 0.45;
  Assets.drawImageFit(ctx, icon, x + pad, y + pad, iw, iw);
  ctx.restore();

  if (locked) {
    const suo = Math.round(size * 0.28);
    Assets.drawImage(ctx, 'nandu_suo', cx - suo / 2, cy - suo / 2, suo, suo);
  }
  ctx.restore();

  UI.drawOutlinedText(ctx, `第${chapter}章`, cx, y + size + 16, active ? 13 : 11, '#fff', 'center');
}

function drawBoss(ctx, scene, mapTop, mapH, canPlay) {
  const w = scene.w;
  const slide = scene.slideX;
  const unlock = PlayerData.getRaw().chapterMax || 1;
  // 当前关大一点，左右邻关小怪缩略，切换更简洁
  const mainSize = Math.min(168, w * 0.4);
  const sideSize = Math.min(92, w * 0.22);
  const cy = mapTop + mapH * 0.42;
  const gap = Math.max(24, w * 0.06);

  const cards = [
    { ch: scene.chapter - 1, size: sideSize, ox: -mainSize / 2 - gap - sideSize / 2 },
    { ch: scene.chapter, size: mainSize, ox: 0 },
    { ch: scene.chapter + 1, size: sideSize, ox: mainSize / 2 + gap + sideSize / 2 },
  ];
  cards.forEach((c) => {
    if (c.ch < 1 || c.ch > mainChapterCount()) return;
    if (c.ch > maxBrowseChapter()) return;
    drawMonsterCard(
      ctx,
      c.ch,
      w / 2 + c.ox + slide,
      cy,
      c.size,
      c.ch === scene.chapter,
      c.ch > unlock
    );
  });

  if (!canPlay) {
    UI.drawOutlinedText(
      ctx,
      `通关关卡${Math.max(1, scene.chapter - 1)}后解锁`,
      w / 2 + slide,
      cy + mainSize / 2 + 36,
      13,
      '#fff',
      'center'
    );
  }
}

function render(ctx, scene) {
  const lv = Config.getLevel(scene.chapter);
  const unlock = PlayerData.getRaw().chapterMax || 1;
  const canPlay = scene.chapter <= unlock;
  const needTili = lv ? parseInt(lv.needtili, 10) || 3 : 3;
  const needs = lv ? Config.parseCsvNums(lv.needpower || '0,0,0') : [0, 0, 0];
  const needP = (needs[scene.diff] || 0) * 10;
  const progress = lv ? PlayerData.getLevelProForHall(scene.chapter, scene.diff) : 0;
  const showSweep = canPlay && progress >= 100;
  const higherDiffLocked =
    canPlay &&
    ((scene.diff === 1 && !PlayerData.isChapterCleared(scene.chapter, 0)) ||
      (scene.diff === 2 && !PlayerData.isChapterCleared(scene.chapter, 1)));

  // 地图：顶栏下到进度条上
  const mapTop = topH(scene.w);
  const bottomBlock = S(scene.w, 210);
  const mapH = scene.h - tabH(scene.w) - bottomBlock - mapTop;

  drawMap(ctx, scene, mapTop, mapH);
  drawBoss(ctx, scene, mapTop, mapH, canPlay && !higherDiffLocked);

  // —— 章节 Banner（原图 303×98，勿压扁）——
  const bannerW = S(scene.w, 303);
  const bannerH = S(scene.w, 98);
  const bannerX = (scene.w - bannerW) / 2;
  const bannerY = mapTop + S(scene.w, 4);
  Assets.drawImage(ctx, 'fight_banner', bannerX, bannerY, bannerW, bannerH);
  if (lv) {
    UI.drawOutlinedText(
      ctx,
      `第${lv.id}章  ${lv.levelname || ''}`,
      scene.w / 2,
      bannerY + bannerH * 0.52,
      Math.max(13, S(scene.w, 26)),
      '#5d3a00',
      'center',
      '#fff3c4'
    );
  }

  // 切关箭头稍后绘制（避开侧栏遮挡，叠在章节区最上）
  const chapterCy = mapTop + mapH * 0.42;

  // 绿难度胶囊 anniu_4（215×132）
  const nanduW = S(scene.w, 168);
  const nanduH = S(scene.w, 64);
  scene.nanduBtn = {
    x: (scene.w - nanduW) / 2,
    y: bannerY + bannerH - S(scene.w, 8),
    w: nanduW,
    h: nanduH,
  };
  Assets.drawImage(ctx, 'fight_btn_green', scene.nanduBtn.x, scene.nanduBtn.y, scene.nanduBtn.w, scene.nanduBtn.h);
  UI.drawOutlinedText(
    ctx,
    NANDU_NAME[scene.diff],
    scene.nanduBtn.x + scene.nanduBtn.w / 2 - S(scene.w, 8),
    scene.nanduBtn.y + scene.nanduBtn.h / 2,
    Math.max(13, S(scene.w, 24)),
    '#ffffff',
    'center',
    '#000'
  );
  if (Assets.hasKey('chongzhi_0')) {
    Assets.drawImage(
      ctx,
      'chongzhi_0',
      scene.nanduBtn.x + scene.nanduBtn.w - S(scene.w, 36),
      scene.nanduBtn.y + S(scene.w, 14),
      S(scene.w, 28),
      S(scene.w, 32)
    );
  }

  // 红气泡推荐战力：优先 fighting/denji_3（197×54）
  const tipKey = Assets.hasKey('res/fighting/denji_3')
    ? 'res/fighting/denji_3'
    : Assets.hasKey('denji_3')
      ? 'denji_3'
      : null;
  const tipW = S(scene.w, 220);
  const tipH = S(scene.w, 54);
  const tipX = (scene.w - tipW) / 2;
  const tipY = scene.nanduBtn.y + scene.nanduBtn.h + S(scene.w, 4);
  if (tipKey) {
    Assets.drawImage(ctx, tipKey, tipX, tipY, tipW, tipH);
  } else {
    ctx.fillStyle = '#e74c5a';
    UI.drawRoundRect(ctx, tipX, tipY, tipW, tipH, 16);
    ctx.fill();
  }
  UI.drawOutlinedText(
    ctx,
    `推荐战斗力: ${needP}`,
    scene.w / 2,
    tipY + tipH / 2,
    Math.max(12, S(scene.w, 22)),
    '#ffffff',
    'center',
    '#000'
  );

  // —— 切关箭头：章节区偏下，内缩避开左右侧栏，高亮描边 ——
  const arrowSize = S(scene.w, 80);
  const cblClear = S(scene.w, 10) + S(scene.w, 68) + S(scene.w, 18);
  const chapterMainSize = Math.min(140, scene.w * 0.34);
  // 相对章节小怪中心再下移到卡面下方
  const arrowY = chapterCy + chapterMainSize * 0.55 - arrowSize / 2;
  const pulse = 0.5 + 0.5 * Math.sin(Date.now() / 220);
  const leftKey = Assets.hasKey('res/fighting/jiantou_1')
    ? 'res/fighting/jiantou_1'
    : Assets.hasKey('res_fighting_jiantou_1')
      ? 'res_fighting_jiantou_1'
      : 'fight_jiantou';
  const rightKey = Assets.hasKey('res/fighting/jiantou_2')
    ? 'res/fighting/jiantou_2'
    : Assets.hasKey('res_fighting_jiantou_2')
      ? 'res_fighting_jiantou_2'
      : 'fight_jiantou';
  scene.leftBtn = null;
  scene.rightBtn = null;

  function drawChapterArrow(rect, key, pointLeft, enabled) {
    const cx = rect.x + rect.w / 2;
    const cy = rect.y + rect.h / 2;
    const R = rect.w * 0.5;
    ctx.save();
    // 外圈高亮光晕
    ctx.globalAlpha = enabled ? 0.25 + 0.45 * pulse : 0.15;
    ctx.fillStyle = '#fff566';
    ctx.beginPath();
    ctx.arc(cx, cy, R + 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = enabled ? 1 : 0.4;
    // 实心黄底 + 橙白描边
    ctx.fillStyle = '#ffe566';
    ctx.beginPath();
    ctx.arc(cx, cy, R, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ff6f00';
    ctx.lineWidth = 5;
    ctx.stroke();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(cx, cy, R - 4, 0, Math.PI * 2);
    ctx.stroke();
    // 资源箭头
    const pad = rect.w * 0.2;
    ctx.save();
    if (pointLeft && key === 'fight_jiantou') {
      ctx.translate(rect.x + rect.w - pad, rect.y + pad);
      ctx.scale(-1, 1);
      Assets.drawImage(ctx, key, 0, 0, rect.w - pad * 2, rect.h - pad * 2);
    } else if (pointLeft) {
      Assets.drawImage(ctx, key, rect.x + pad, rect.y + pad, rect.w - pad * 2, rect.h - pad * 2);
    } else if (key === 'fight_jiantou') {
      Assets.drawImage(ctx, key, rect.x + pad, rect.y + pad, rect.w - pad * 2, rect.h - pad * 2);
    } else {
      Assets.drawImage(ctx, key, rect.x + pad, rect.y + pad, rect.w - pad * 2, rect.h - pad * 2);
    }
    ctx.restore();
    // 大号三角兜底，保证一定看得见
    ctx.fillStyle = '#e65100';
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    if (pointLeft) {
      ctx.moveTo(cx - R * 0.28, cy);
      ctx.lineTo(cx + R * 0.22, cy - R * 0.32);
      ctx.lineTo(cx + R * 0.22, cy + R * 0.32);
    } else {
      ctx.moveTo(cx + R * 0.28, cy);
      ctx.lineTo(cx - R * 0.22, cy - R * 0.32);
      ctx.lineTo(cx - R * 0.22, cy + R * 0.32);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // 始终画出左右两键（首尾章禁用但仍可见）
  scene.leftBtn = {
    x: cblClear,
    y: arrowY,
    w: arrowSize,
    h: arrowSize,
  };
  scene.rightBtn = {
    x: scene.w - cblClear - arrowSize,
    y: arrowY,
    w: arrowSize,
    h: arrowSize,
  };
  const canLeft = scene.chapter > 1;
  const canRight = scene.chapter < maxBrowseChapter();
  drawChapterArrow(scene.leftBtn, leftKey, true, canLeft);
  drawChapterArrow(scene.rightBtn, rightKey, false, canRight);
  if (!canLeft) scene.leftBtn = null;
  if (!canRight) scene.rightBtn = null;

  // —— 底部进度区 ——
  const progTop = mapTop + mapH + S(scene.w, 4);
  UI.drawLightBgText(
    ctx,
    `最高生存进度: ${Math.floor(progress)}%`,
    scene.w / 2,
    progTop + S(scene.w, 14),
    Math.max(12, S(scene.w, 22)),
    'center'
  );

  const th = lv ? parseProgressThresholds(lv, scene.diff) : [25, 50, 100];
  const maxTh = th[2] || 100;
  const fill = Math.min(1, progress / maxTh);
  const barX = S(scene.w, 70);
  const barW = scene.w - S(scene.w, 140);
  const barY = progTop + S(scene.w, 36);
  const barH = S(scene.w, 16);
  const jinduBg = Assets.hasKey('fight_jindu_1') ? 'fight_jindu_1' : 'jindu_1';
  const jinduFg = Assets.hasKey('fight_jindu_2') ? 'fight_jindu_2' : 'jindu_2';
  Assets.drawImage(ctx, jinduBg, barX, barY, barW, barH);
  if (fill > 0) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(barX, barY, barW * fill, barH);
    ctx.clip();
    Assets.drawImage(ctx, jinduFg, barX, barY, barW, barH);
    ctx.restore();
  }

  scene.boxBtns = [];
  const xiang1 = Assets.hasKey('fight_xiang_1') ? 'fight_xiang_1' : 'jindu_xiang_1';
  const xiang2 = Assets.hasKey('fight_xiang_2') ? 'fight_xiang_2' : 'jindu_xiang_2';
  const boxSz = S(scene.w, 44);
  th.forEach((t, i) => {
    const px = barX + (barW * t) / maxTh - boxSz / 2;
    const rect = { x: px, y: barY - boxSz * 0.55, w: boxSz, h: boxSz, boxIndex: i };
    scene.boxBtns.push(rect);
    const claimed = PlayerData.getChapterBoxClaimed(scene.chapter, scene.diff)[i];
    Assets.drawImage(ctx, claimed ? xiang2 : xiang1, rect.x, rect.y, boxSz, boxSz);
    UI.drawLightBgText(ctx, `${t}%`, rect.x + boxSz / 2, rect.y + boxSz + S(scene.w, 10), 11, 'center');
  });

  // —— 挂机 | 开始 | 副本 ——
  const btnY = scene.h - tabH(scene.w) - S(scene.w, 118);

  const hang = PlayerData.tickHangBox();
  const hangLeft = PlayerData.hangBoxCountdownSec();
  const guajiW = S(scene.w, 64);
  const guajiH = S(scene.w, 72);
  scene.guajiBtn = { x: S(scene.w, 28), y: btnY, w: guajiW, h: guajiH };
  if (Assets.hasKey('guaji_box')) {
    // 竖向帧条 76×216 → 取首帧
    Assets.drawImageFrame(ctx, 'guaji_box', 0, 1, 3, scene.guajiBtn.x, scene.guajiBtn.y, guajiW, guajiH);
  } else if (Assets.hasKey('fight_guaji')) {
    Assets.drawImage(ctx, 'fight_guaji', scene.guajiBtn.x, scene.guajiBtn.y, guajiW, guajiH);
  }
  const hh = Math.floor(hangLeft / 3600);
  const mm = Math.floor((hangLeft % 3600) / 60);
  const ss = hangLeft % 60;
  const pad = (n) => (n < 10 ? '0' + n : '' + n);
  UI.drawLightBgText(
    ctx,
    `${pad(hh)}:${pad(mm)}:${pad(ss)}`,
    scene.guajiBtn.x + guajiW / 2,
    scene.guajiBtn.y + guajiH + S(scene.w, 12),
    11,
    'center'
  );
  const ready = hang.ready || 0;
  ctx.fillStyle = '#e74c3c';
  ctx.beginPath();
  ctx.arc(scene.guajiBtn.x + guajiW - 2, scene.guajiBtn.y + 6, 9, 0, Math.PI * 2);
  ctx.fill();
  UI.drawOutlinedText(ctx, String(ready), scene.guajiBtn.x + guajiW - 2, scene.guajiBtn.y + 6, 10, '#fff', 'center');

  // 副本
  const fuW = S(scene.w, 72);
  scene.fubenBtn = { x: scene.w - S(scene.w, 28) - fuW, y: btnY + S(scene.w, 4), w: fuW, h: fuW + S(scene.w, 18) };
  if (Assets.hasKey('icon_fuben')) {
    Assets.drawImage(ctx, 'icon_fuben', scene.fubenBtn.x, scene.fubenBtn.y, fuW, fuW);
  } else {
    UI.fillPanel(ctx, scene.fubenBtn.x, scene.fubenBtn.y, fuW, fuW, 'di_2');
  }
  UI.drawLightBgText(ctx, '副本', scene.fubenBtn.x + fuW / 2, scene.fubenBtn.y + fuW + S(scene.w, 12), 13, 'center');

  // 开始 / 扫荡 —— anniu_1 291×131
  const btnW = S(scene.w, 260);
  const btnH = S(scene.w, 100);
  const canStart = canPlay && !higherDiffLocked;

  if (higherDiffLocked) {
    scene.startBtn = null;
    scene.sweepBtn = null;
    UI.drawLightBgText(
      ctx,
      `请通关${NANDU_NAME[scene.diff - 1]}关卡后解锁`,
      scene.w / 2,
      btnY + btnH / 2,
      14,
      'center'
    );
  } else if (showSweep) {
    const mid = scene.w / 2;
    const sw = S(scene.w, 150);
    const sh = S(scene.w, 72);
    scene.sweepBtn = { x: mid - sw - S(scene.w, 8), y: btnY + S(scene.w, 12), w: sw, h: sh };
    scene.startBtn = { x: mid + S(scene.w, 8), y: btnY, w: btnW * 0.72, h: btnH };
    drawImgBtn(ctx, 'fight_btn_green', scene.sweepBtn, '扫荡', Math.max(13, S(scene.w, 26)));
    UI.drawOutlinedText(
      ctx,
      `剩${PlayerData.getSaoDangLeft()}`,
      scene.sweepBtn.x + sw / 2,
      scene.sweepBtn.y - S(scene.w, 10),
      10,
      '#fff',
      'center'
    );
    drawImgBtn(ctx, 'fight_btn_yellow', scene.startBtn, '开始战斗', Math.max(14, S(scene.w, 28)));
    Assets.drawImage(
      ctx,
      'prop_1003',
      scene.startBtn.x + scene.startBtn.w / 2 - S(scene.w, 28),
      scene.startBtn.y + scene.startBtn.h - S(scene.w, 28),
      S(scene.w, 22),
      S(scene.w, 22)
    );
    UI.drawOutlinedText(
      ctx,
      `x${needTili}`,
      scene.startBtn.x + scene.startBtn.w / 2,
      scene.startBtn.y + scene.startBtn.h - S(scene.w, 16),
      12,
      '#fff'
    );
  } else {
    scene.sweepBtn = null;
    scene.startBtn = canStart ? { x: (scene.w - btnW) / 2, y: btnY, w: btnW, h: btnH } : null;
    if (scene.startBtn) {
      drawImgBtn(ctx, 'fight_btn_yellow', scene.startBtn, '开始战斗', Math.max(15, S(scene.w, 30)));
      Assets.drawImage(
        ctx,
        'prop_1003',
        scene.startBtn.x + scene.startBtn.w / 2 - S(scene.w, 28),
        scene.startBtn.y + scene.startBtn.h - S(scene.w, 28),
        S(scene.w, 22),
        S(scene.w, 22)
      );
      UI.drawOutlinedText(
        ctx,
        `x${needTili}`,
        scene.startBtn.x + scene.startBtn.w / 2,
        scene.startBtn.y + scene.startBtn.h - S(scene.w, 16),
        12,
        '#fff'
      );
    }
  }

  // 难度弹层
  if (scene.showNanduPick) {
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(0, 0, scene.w, scene.h);
    const pw = scene.w - 48;
    const ph = 300;
    const px = 24;
    const py = (scene.h - ph) / 2;
    UI.fillPanel(ctx, px, py, pw, ph, 'diban_1');
    UI.drawOutlinedText(ctx, '选择难度', scene.w / 2, py + 32, 18, '#fff566', 'center');
    scene.nanduPickBtns = [0, 1, 2].map((d, i) => {
      const locked = (d === 1 && !hardUnlocked()) || (d === 2 && !hellUnlocked());
      const rect = { x: px + 24, y: py + 58 + i * 66, w: pw - 48, h: 56, diff: d, locked };
      const di = `nandu_di_${d + 1}`;
      if (Assets.hasKey(di)) Assets.drawImage(ctx, di, rect.x, rect.y, rect.w, rect.h);
      else Assets.drawImage(ctx, 'fight_btn_purple', rect.x, rect.y, rect.w, rect.h);
      const kk = `kulou_${d + 1}`;
      if (Assets.hasKey(kk)) Assets.drawImage(ctx, kk, rect.x + 16, rect.y + 10, 36, 34);
      UI.drawOutlinedText(ctx, NANDU_NAME[d], rect.x + 70, rect.y + 28, 16, NANDU_COLOR[d]);
      if (locked) {
        Assets.drawImage(ctx, 'nandu_suo', rect.x + rect.w - 48, rect.y + 12, 32, 32);
      }
      if (scene.diff === d) {
        ctx.strokeStyle = '#fff566';
        ctx.lineWidth = 3;
        ctx.strokeRect(rect.x + 2, rect.y + 2, rect.w - 4, rect.h - 4);
      }
      return rect;
    });
    scene.nanduClose = { x: px + pw / 2 - 50, y: py + ph - 48, w: 100, h: 34 };
    drawImgBtn(ctx, 'fight_btn_blue', scene.nanduClose, '关闭', 13);
  }

  if (scene.toastT > 0) UI.drawToast(ctx, scene.w, scene.h, scene.toast);
}

function update(scene, dt) {
  if (scene.toastT > 0) scene.toastT -= dt;

  if (scene.slideT > 0) {
    scene.slideT -= dt;
    const p = 1 - Math.max(0, scene.slideT) / SLIDE_DUR;
    const ease = 1 - Math.pow(1 - Math.min(1, p), 2);
    scene.slideX = scene.slideDir * scene.w * (1 - ease);
    if (scene.slideT <= 0) {
      scene.slideX = 0;
      scene.slideDir = 0;
    }
  }
}

function onTouch(scene, x, y) {
  if (scene.showNanduPick) {
    for (const b of scene.nanduPickBtns || []) {
      if (UI.hitTest(b, x, y)) {
        Audio.playClick();
        if (b.locked) {
          const need =
            b.diff === 1
              ? Config.getModuleUnlockChapter('KunNanGame')
              : Config.getModuleUnlockChapter('DiYuGame');
          toast(scene, `通关第${need}章解锁${NANDU_NAME[b.diff]}`);
        } else {
          scene.diff = b.diff;
          scene.showNanduPick = false;
        }
        return true;
      }
    }
    if (scene.nanduClose && UI.hitTest(scene.nanduClose, x, y)) {
      Audio.playClick();
      scene.showNanduPick = false;
      return true;
    }
    return true;
  }

  if (scene.slideT > 0) return true;

  if (scene.leftBtn && UI.hitTest(scene.leftBtn, x, y)) {
    Audio.playClick();
    if (!goChapter(scene, scene.chapter - 1)) toast(scene, '已经是第一章了');
    return true;
  }
  if (scene.rightBtn && UI.hitTest(scene.rightBtn, x, y)) {
    Audio.playClick();
    if (!goChapter(scene, scene.chapter + 1)) toast(scene, '已经是最后一章了');
    return true;
  }

  if (scene.nanduBtn && UI.hitTest(scene.nanduBtn, x, y)) {
    Audio.playClick();
    scene.showNanduPick = true;
    return true;
  }

  if (scene.guajiBtn && UI.hitTest(scene.guajiBtn, x, y)) {
    Audio.playClick();
    const r = PlayerData.claimHangBox();
    toast(scene, r.msg || (r.ok ? '领取成功' : '失败'));
    return true;
  }

  if (scene.fubenBtn && UI.hitTest(scene.fubenBtn, x, y)) {
    Audio.playClick();
    toast(scene, '副本（下一项还原）');
    return true;
  }

  for (const b of scene.boxBtns || []) {
    if (UI.hitTest(b, x, y)) {
      Audio.playClick();
      const lv = Config.getLevel(scene.chapter);
      if (!lv) return true;
      const th = parseProgressThresholds(lv, scene.diff);
      const progress = PlayerData.getLevelProForHall(scene.chapter, scene.diff);
      const claimed = PlayerData.getChapterBoxClaimed(scene.chapter, scene.diff);
      if (claimed[b.boxIndex]) {
        toast(scene, '已领取');
        return true;
      }
      if (progress < th[b.boxIndex]) {
        toast(scene, `进度${th[b.boxIndex]}%可领`);
        return true;
      }
      PlayerData.claimChapterBox(scene.chapter, scene.diff, b.boxIndex, boxAwards(lv, scene.diff, b.boxIndex));
      toast(scene, '领取成功');
      return true;
    }
  }

  if (scene.sweepBtn && UI.hitTest(scene.sweepBtn, x, y)) {
    Audio.playClick();
    const r = PlayerData.sweepChapter(scene.chapter, scene.diff);
    toast(scene, r.msg || (r.ok ? '扫荡完成' : '失败'));
    return true;
  }

  if (scene.startBtn && UI.hitTest(scene.startBtn, x, y)) {
    Audio.playClick();
    const r = PlayerData.tryStartFight(scene.chapter, scene.diff);
    if (!r.ok) toast(scene, r.msg);
    else if (scene.host && scene.host.startBattle) scene.host.startBattle(scene.chapter, scene.diff);
    return true;
  }
  return false;
}

module.exports = { create, render, update, onTouch, mainChapterCount };
