const UI = require('./UI.js');
const Assets = require('../core/Assets.js');
const Audio = require('../core/Audio.js');

/**
 * 简易弹窗：用于大厅侧栏入口占位，后续各系统可替换为独立 Scene。
 */
function create(w, h, opts) {
  return {
    w,
    h,
    title: (opts && opts.title) || '提示',
    body: (opts && opts.body) || '',
    onClose: opts && opts.onClose,
  };
}

function render(ctx, pop) {
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillRect(0, 0, pop.w, pop.h);

  const pw = Math.min(320, pop.w - 40);
  const ph = 220;
  const px = (pop.w - pw) / 2;
  const py = (pop.h - ph) / 2;
  pop.panel = { x: px, y: py, w: pw, h: ph };

  UI.fillPanel(ctx, px, py, pw, ph, 'diban_1');
  UI.drawOutlinedText(ctx, pop.title, pop.w / 2, py + 36, 18, '#fff566', 'center');

  const lines = String(pop.body).split('\n');
  lines.forEach((line, i) => {
    UI.drawOutlinedText(ctx, line, pop.w / 2, py + 80 + i * 22, 13, '#ffffff', 'center');
  });

  pop.closeBtn = { x: px + pw / 2 - 50, y: py + ph - 52, w: 100, h: 36 };
  UI.drawButton(ctx, pop.closeBtn, '关闭', { size: 14, variant: 'blue' });
}

function onTouch(pop, x, y) {
  if (pop.closeBtn && UI.hitTest(pop.closeBtn, x, y)) {
    Audio.playClick();
    if (pop.onClose) pop.onClose();
    return true;
  }
  // 吃掉弹窗外点击
  return true;
}

module.exports = { create, render, onTouch };
