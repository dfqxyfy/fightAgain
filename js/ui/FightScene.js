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
const TAB_H = 58;
const TOP_H = 54;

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
    playerBob: 0,
    guajiSec: 2 * 60 + 19,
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

function fmtTime(sec) {
  const s = Math.max(0, Math.floor(sec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = s % 60;
  const p = (n) => (n < 10 ? '0' + n : '' + n);
  return `${p(h)}:${p(m)}:${p(r)}`;
}

function drawImgBtn(ctx, key, rect, label, labelSize) {
  if (Assets.hasKey(key)) {
    Assets.drawImage(ctx, key, rect.x, rect.y, rect.w, rect.h);
  } else {
    UI.drawButton(ctx, rect, label || '', { size: labelSize || 14 });
    return;
  }
  if (label) {
    UI.drawOutlinedText(ctx, label, rect.x + rect.w / 2, rect.y + rect.h / 2 - 2, labelSize || 15, '#fff', 'center');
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
  const slide = scene.slideX;
  const caveKey = `dong_1_${scene.diff + 1}`;
  const bgKey = Assets.hasKey('fight_bg_6') ? 'fight_bg_6' : 'fight_bg_2';

  ctx.fillStyle = '#6ec8e8';
  ctx.fillRect(0, mapTop, w, mapH);

  for (let i = -1; i <= 1; i++) {
    const ch = scene.chapter + i;
    if (ch < 1 || ch > mainChapterCount()) continue;
    const x = i * w + slide;
    if (Assets.hasKey(bgKey)) {
      Assets.drawImage(ctx, bgKey, x - 2, mapTop, w + 4, mapH);
    }
    if (Assets.hasKey(caveKey)) {
      const cw = Math.min(240, w * 0.62);
      const chh = cw * 0.78;
      Assets.drawImage(ctx, caveKey, x + (w - cw) / 2, mapTop + mapH * 0.2, cw, chh);
    }
  }

  if (Assets.hasKey('fight_guang')) {
    const gw = w * 0.5;
    Assets.drawImage(ctx, 'fight_guang', (w - gw) / 2 + slide * 0.2, mapTop + mapH * 0.15, gw, gw);
  }
}

function drawBoss(ctx, scene, mapTop, mapH, canPlay, lv) {
  const w = scene.w;
  const slide = scene.slideX;
  const bossSize = Math.min(220, w * 0.58);
  const bossX = (w - bossSize) / 2 + slide;
  const bossY = mapTop + mapH * 0.18;

  if (lv) {
    const headKey = Assets.getMonsterIcon(lv.bossSpineName || lv.bossIcon);
    Assets.getImage(headKey);
    ctx.save();
    if (!canPlay) ctx.globalAlpha = 0.42;
    Assets.drawImage(ctx, headKey, bossX, bossY, bossSize, bossSize);
    ctx.restore();
  }

  if (!canPlay) {
    const suo = 44;
    Assets.drawImage(ctx, 'nandu_suo', w / 2 - suo / 2 + slide, bossY + bossSize * 0.42, suo, suo);
    UI.drawOutlinedText(
      ctx,
      `通关关卡${Math.max(1, scene.chapter - 1)}后解锁`,
      w / 2 + slide,
      bossY + bossSize - 2,
      13,
      '#fff',
      'center'
    );
  }

  // 主角（Boss 脚下）
  const bob = Math.sin(scene.playerBob) * 2.5;
  const pSize = 52;
  const pk = Assets.hasKey('zhujue_01') ? 'zhujue_01' : 'role_1';
  Assets.drawImage(ctx, pk, w / 2 - pSize / 2 + slide, mapTop + mapH - pSize - 8 + bob, pSize, pSize);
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

  // 地图占顶栏下到进度条上的大块区域（对齐截图：Boss 居中草地）
  const mapTop = TOP_H;
  const bottomBlock = 150; // 进度+按钮区
  const mapH = scene.h - TAB_H - bottomBlock - mapTop;

  drawMap(ctx, scene, mapTop, mapH);
  drawBoss(ctx, scene, mapTop, mapH, canPlay && !higherDiffLocked, lv);

  // —— 叠在地图上部的章节/难度/战力（截图布局）——
  const bannerW = Math.min(260, scene.w - 80);
  const bannerH = 34;
  const bannerX = (scene.w - bannerW) / 2;
  const bannerY = mapTop + 4;
  Assets.drawImage(ctx, 'fight_banner', bannerX, bannerY, bannerW, bannerH);
  if (lv) {
    UI.drawOutlinedText(
      ctx,
      `第${lv.id}章  ${lv.levelname || ''}`,
      scene.w / 2,
      bannerY + bannerH / 2 + 1,
      14,
      '#5d3a00',
      'center',
      '#fff3c4'
    );
  }

  // 绿难度胶囊 anniu_4 + 刷新图标
  scene.nanduBtn = { x: scene.w / 2 - 48, y: bannerY + bannerH + 4, w: 96, h: 32 };
  Assets.drawImage(ctx, 'fight_btn_green', scene.nanduBtn.x, scene.nanduBtn.y, scene.nanduBtn.w, scene.nanduBtn.h);
  UI.drawOutlinedText(
    ctx,
    NANDU_NAME[scene.diff],
    scene.nanduBtn.x + scene.nanduBtn.w / 2 - 6,
    scene.nanduBtn.y + 16,
    13,
    NANDU_COLOR[scene.diff],
    'center'
  );
  if (Assets.hasKey('chongzhi_0')) {
    Assets.drawImage(ctx, 'chongzhi_0', scene.nanduBtn.x + scene.nanduBtn.w - 22, scene.nanduBtn.y + 4, 18, 20);
  }

  // 红气泡 推荐战斗力 denji_3
  const tipW = 160;
  const tipH = 36;
  const tipX = (scene.w - tipW) / 2;
  const tipY = scene.nanduBtn.y + 34;
  if (Assets.hasKey('denji_3')) {
    Assets.drawImage(ctx, 'denji_3', tipX, tipY, tipW, tipH);
  } else {
    ctx.fillStyle = '#e74c5a';
    UI.drawRoundRect(ctx, tipX, tipY, tipW, tipH, 16);
    ctx.fill();
  }
  UI.drawOutlinedText(ctx, `推荐战斗力: ${needP}`, scene.w / 2, tipY + tipH / 2, 12, '#fff', 'center');

  // 左右箭头
  const arrowH = 58;
  const arrowW = 40;
  const arrowY = mapTop + mapH * 0.4;
  scene.leftBtn = null;
  scene.rightBtn = null;
  if (scene.chapter > 1) {
    scene.leftBtn = { x: 4, y: arrowY, w: arrowW, h: arrowH };
    Assets.drawImage(ctx, 'fight_jiantou', scene.leftBtn.x, scene.leftBtn.y, arrowW, arrowH);
  }
  if (scene.chapter < maxBrowseChapter()) {
    scene.rightBtn = { x: scene.w - 4 - arrowW, y: arrowY, w: arrowW, h: arrowH };
    ctx.save();
    ctx.translate(scene.rightBtn.x + arrowW, scene.rightBtn.y);
    ctx.scale(-1, 1);
    Assets.drawImage(ctx, 'fight_jiantou', 0, 0, arrowW, arrowH);
    ctx.restore();
  }

  // —— 底部进度区 ——
  const progTop = mapTop + mapH + 4;
  UI.drawOutlinedText(
    ctx,
    `最高生存进度: ${Math.floor(progress)}%`,
    scene.w / 2,
    progTop + 10,
    12,
    '#fff',
    'center'
  );

  const th = lv ? parseProgressThresholds(lv, scene.diff) : [25, 50, 100];
  const maxTh = th[2] || 100;
  const fill = Math.min(1, progress / maxTh);
  const barX = 56;
  const barW = scene.w - 112;
  const barY = progTop + 28;
  const barH = 12;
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
  th.forEach((t, i) => {
    const px = barX + (barW * t) / maxTh - 18;
    const rect = { x: px, y: barY - 18, w: 36, h: 36, boxIndex: i };
    scene.boxBtns.push(rect);
    const claimed = PlayerData.getChapterBoxClaimed(scene.chapter, scene.diff)[i];
    Assets.drawImage(ctx, claimed ? xiang2 : xiang1, rect.x, rect.y, 36, 36);
    UI.drawOutlinedText(ctx, `${t}%`, rect.x + 18, rect.y + 40, 10, '#ffe082', 'center');
  });

  // —— 挂机 | 开始 | 副本 ——
  const btnY = scene.h - TAB_H - 88;

  // 挂机宝箱 + 倒计时
  scene.guajiBtn = { x: 18, y: btnY - 8, w: 58, h: 70 };
  if (Assets.hasKey('guaji_box')) {
    Assets.drawImage(ctx, 'guaji_box', scene.guajiBtn.x, scene.guajiBtn.y, 52, 64);
  }
  UI.drawOutlinedText(ctx, fmtTime(scene.guajiSec), scene.guajiBtn.x + 26, scene.guajiBtn.y + 72, 10, '#fff', 'center');
  // 小红点数字
  ctx.fillStyle = '#e74c3c';
  ctx.beginPath();
  ctx.arc(scene.guajiBtn.x + 48, scene.guajiBtn.y + 8, 9, 0, Math.PI * 2);
  ctx.fill();
  UI.drawOutlinedText(ctx, '0', scene.guajiBtn.x + 48, scene.guajiBtn.y + 8, 10, '#fff', 'center');

  // 副本
  scene.fubenBtn = { x: scene.w - 72, y: btnY + 4, w: 56, h: 64 };
  if (Assets.hasKey('icon_fuben')) {
    Assets.drawImage(ctx, 'icon_fuben', scene.fubenBtn.x + 4, scene.fubenBtn.y, 48, 48);
  } else {
    UI.fillPanel(ctx, scene.fubenBtn.x, scene.fubenBtn.y, 48, 48, 'di_2');
  }
  UI.drawOutlinedText(ctx, '副本', scene.fubenBtn.x + 28, scene.fubenBtn.y + 56, 12, '#fff', 'center');

  // 开始 / 扫荡 —— 截图主按钮是黄色 anniu_1
  const btnW = 168;
  const btnH = 58;
  const canStart = canPlay && !higherDiffLocked;

  if (higherDiffLocked) {
    scene.startBtn = null;
    scene.sweepBtn = null;
    UI.drawOutlinedText(
      ctx,
      `请通关${NANDU_NAME[scene.diff - 1]}关卡后解锁`,
      scene.w / 2,
      btnY + 28,
      13,
      '#fff',
      'center'
    );
  } else if (showSweep) {
    const mid = scene.w / 2;
    const sw = 120;
    scene.sweepBtn = { x: mid - sw - 8, y: btnY + 4, w: sw, h: 50 };
    scene.startBtn = { x: mid + 8, y: btnY, w: btnW - 20, h: btnH };
    drawImgBtn(ctx, 'fight_btn_green', scene.sweepBtn, '扫荡', 15);
    UI.drawOutlinedText(
      ctx,
      `剩${PlayerData.getSaoDangLeft()}`,
      scene.sweepBtn.x + sw / 2,
      scene.sweepBtn.y - 8,
      10,
      '#fff',
      'center'
    );
    drawImgBtn(ctx, 'fight_btn_yellow', scene.startBtn, '开始战斗', 17);
    Assets.drawImage(ctx, 'prop_1003', scene.startBtn.x + btnW / 2 - 40, scene.startBtn.y + btnH - 16, 14, 14);
    UI.drawOutlinedText(ctx, `x${needTili}`, scene.startBtn.x + btnW / 2 - 22, scene.startBtn.y + btnH - 8, 12, '#fff');
  } else {
    scene.sweepBtn = null;
    scene.startBtn = canStart
      ? { x: (scene.w - btnW) / 2, y: btnY, w: btnW, h: btnH }
      : null;
    if (scene.startBtn) {
      drawImgBtn(ctx, 'fight_btn_yellow', scene.startBtn, '开始战斗', 17);
      Assets.drawImage(
        ctx,
        'prop_1003',
        scene.startBtn.x + scene.startBtn.w / 2 - 22,
        scene.startBtn.y + btnH - 16,
        14,
        14
      );
      UI.drawOutlinedText(
        ctx,
        `x${needTili}`,
        scene.startBtn.x + scene.startBtn.w / 2 - 4,
        scene.startBtn.y + btnH - 8,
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
  scene.playerBob = (scene.playerBob || 0) + dt * 3.2;
  // 挂机倒计时（循环）
  scene.guajiSec = (scene.guajiSec || 139) - dt;
  if (scene.guajiSec < 0) scene.guajiSec += 3 * 60;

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
    toast(scene, '挂机宝箱（下一项还原）');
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
