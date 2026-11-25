const UI = require('./UI.js');
const Assets = require('../core/Assets.js');
const Config = require('../core/Config.js');
const Audio = require('../core/Audio.js');

function create(w, h, result, host) {
  return { w, h, result, host };
}

function render(ctx, scene) {
  const r = scene.result;
  if (Assets.isLoaded('bg')) {
    Assets.drawImage(ctx, 'bg', 0, 0, scene.w, scene.h);
  } else {
    ctx.fillStyle = UI.COLORS.bg;
    ctx.fillRect(0, 0, scene.w, scene.h);
  }

  const win = r.win;
  const panelH = win && r.awards && r.awards.length ? 280 + r.awards.length * 8 : 220;
  const panelY = scene.h * 0.18;
  UI.fillPanel(ctx, 16, panelY, scene.w - 32, Math.min(panelH, scene.h * 0.62), win ? 'diban_0' : 'diban_1');

  UI.drawOutlinedText(
    ctx,
    win ? '战斗胜利' : '战斗失败',
    scene.w / 2,
    panelY + 42,
    24,
    win ? '#2ecc71' : '#e74c3c',
    'center'
  );
  UI.drawOutlinedText(
    ctx,
    `第${r.chapter}章  ${['普通', '困难', '地狱'][r.diff] || ''}`,
    scene.w / 2,
    panelY + 72,
    14,
    UI.COLORS.muted,
    'center'
  );

  if (win && r.awards) {
    UI.drawOutlinedText(ctx, '获得奖励', scene.w / 2, panelY + 98, 16, UI.COLORS.gold, 'center');
    let y = panelY + 128;
    r.awards.forEach((a) => {
      const iconKey = Assets.getPropIcon(a.propId);
      UI.drawItemSlot(ctx, scene.w / 2 - 90, y - 18, 40, iconKey, a.count, 1);
      UI.drawOutlinedText(ctx, Config.getPropName(a.propId), scene.w / 2 + 4, y + 2, 14, '#fff', 'left');
      y += 52;
    });
  }

  scene.okBtn = { x: scene.w / 2 - 72, y: scene.h * 0.74, w: 144, h: 46 };
  UI.drawButton(ctx, scene.okBtn, '返回大厅', { size: 16 });
}

function update() {}

function onTouch(scene, x, y) {
  if (UI.hitTest(scene.okBtn, x, y)) {
    Audio.playClick();
    Audio.playBgmHall();
    if (scene.host && scene.host.backToHall) {
      scene.host.backToHall();
      return true;
    }
  }
  return false;
}

module.exports = { create, render, update, onTouch };