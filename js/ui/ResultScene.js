const UI = require('./UI.js');
const Assets = require('../core/Assets.js');
const Config = require('../core/Config.js');
const Audio = require('../core/Audio.js');

function create(w, h, result, host) {
  ['bg', 'res_gameWin_胜利图', 'res_gameWin_胜利字', 'res_gameWin_banner_red', 'res_gameWin_banner_hui', 'res_gameWin_wenzi_1', 'res_gameWin_wenzi_2', 'res_gameWin_guang_1', 'res_gameWin_chatu_1', 'button_green', 'diban_0', 'diban_1'].forEach(
    (k) => Assets.getImage(k)
  );
  return { w, h, result, host };
}

function drawIf(ctx, key, x, y, w, h) {
  if (!Assets.hasKey(key)) return false;
  if (!Assets.isLoaded(key)) {
    Assets.getImage(key);
    return false;
  }
  Assets.drawImage(ctx, key, x, y, w, h);
  return true;
}

function render(ctx, scene) {
  const r = scene.result;
  if (Assets.isLoaded('bg')) {
    Assets.drawImage(ctx, 'bg', 0, 0, scene.w, scene.h);
  } else {
    ctx.fillStyle = '#1b2433';
    ctx.fillRect(0, 0, scene.w, scene.h);
    Assets.getImage('bg');
  }

  const win = r.win;
  const panelY = scene.h * 0.16;
  if (win) {
    drawIf(ctx, 'res_gameWin_guang_1', scene.w * 0.12, panelY - 10, scene.w * 0.76, scene.w * 0.5);
    drawIf(ctx, 'res_gameWin_胜利图', scene.w * 0.16, panelY, scene.w * 0.68, scene.w * 0.42);
    drawIf(ctx, 'res_gameWin_banner_red', scene.w * 0.18, panelY + scene.w * 0.28, scene.w * 0.64, 54);
    if (!drawIf(ctx, 'res_gameWin_胜利字', scene.w * 0.28, panelY + scene.w * 0.3, scene.w * 0.44, 48)) {
      UI.drawOutlinedText(ctx, '战斗胜利', scene.w / 2, panelY + scene.w * 0.34, 24, '#ffe566', 'center');
    }
  } else {
    drawIf(ctx, 'res_gameWin_banner_hui', scene.w * 0.18, panelY + 24, scene.w * 0.64, 54);
    if (!drawIf(ctx, 'res_gameWin_wenzi_2', scene.w * 0.22, panelY + 28, scene.w * 0.56, 52)) {
      UI.drawOutlinedText(ctx, '战斗失败', scene.w / 2, panelY + 52, 24, '#e74c3c', 'center');
    }
  }

  const infoY = win ? panelY + scene.w * 0.46 : panelY + 110;
  UI.fillPanel(ctx, 16, infoY, scene.w - 32, win && r.awards && r.awards.length ? 150 + r.awards.length * 10 : 90, win ? 'diban_0' : 'diban_1');
  UI.drawOutlinedText(
    ctx,
    `第${r.chapter}章  ${['普通', '困难', '地狱'][r.diff] || ''}`,
    scene.w / 2,
    infoY + 24,
    14,
    '#fff',
    'center'
  );

  if (win && r.awards) {
    UI.drawOutlinedText(ctx, '获得奖励', scene.w / 2, infoY + 48, 16, '#ffe566', 'center');
    let y = infoY + 78;
    r.awards.forEach((a) => {
      const iconKey = Assets.getPropIcon(a.propId);
      UI.drawItemSlot(ctx, scene.w / 2 - 90, y - 18, 40, iconKey, a.count, 1);
      UI.drawOutlinedText(ctx, Config.getPropName(a.propId), scene.w / 2 + 4, y + 2, 14, '#fff', 'left');
      y += 52;
    });
  }

  scene.okBtn = { x: scene.w / 2 - 72, y: scene.h * 0.78, w: 144, h: 46 };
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
