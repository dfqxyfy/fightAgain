const Assets = require('../core/Assets.js');

const COLORS = {
  bg: '#87ceeb',
  panel: '#d4eef8',
  accent: '#2e86ab',
  gold: '#ffd54a',
  diamond: '#6ec6ff',
  stamina: '#7bed9f',
  btn: '#27ae60',
  btn2: '#3498db',
  text: '#2c3e50',
  muted: '#5d6d7e',
  outline: '#1a252f',
};

const QUALITY_BORDER = {
  1: '#ffffff',
  2: '#2ecc71',
  3: '#3498db',
  4: '#9b59b6',
  5: '#e67e22',
};

let fontFamily = 'sans-serif';

function setFontFamily(name) {
  if (name) fontFamily = name;
}

function fontSize(size) {
  return `${size || 14}px ${fontFamily}`;
}

function drawRoundRect(ctx, x, y, w, h, r) {
  r = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function fillPanel(ctx, x, y, w, h, panelKey) {
  const key = panelKey || 'diban_0';
  if (Assets.isLoaded(key)) {
    Assets.drawImage(ctx, key, x, y, w, h);
    return;
  }
  ctx.fillStyle = COLORS.panel;
  drawRoundRect(ctx, x, y, w, h, 12);
  ctx.fill();
  ctx.strokeStyle = '#7fb3d5';
  ctx.lineWidth = 2;
  ctx.stroke();
}

function strokePanel(ctx, x, y, w, h, color) {
  ctx.strokeStyle = color || '#2980b9';
  ctx.lineWidth = 2;
  drawRoundRect(ctx, x, y, w, h, 12);
  ctx.stroke();
}

function drawText(ctx, text, x, y, size, color, align) {
  drawOutlinedText(ctx, text, x, y, size, color || COLORS.text, align);
}

function drawOutlinedText(ctx, text, x, y, size, fill, align, stroke) {
  const s = String(text);
  const sz = size || 14;
  ctx.font = fontSize(sz);
  ctx.textAlign = align || 'left';
  ctx.textBaseline = 'middle';
  ctx.strokeStyle = stroke || COLORS.outline;
  ctx.lineWidth = Math.max(2, Math.floor(sz / 7));
  ctx.lineJoin = 'round';
  ctx.strokeText(s, x, y);
  ctx.fillStyle = fill || '#ffffff';
  ctx.fillText(s, x, y);
}

function measureBtn(text, size) {
  return { w: Math.max(80, text.length * (size || 14) * 0.62 + 28), h: 40 };
}

function drawButton(ctx, rect, label, opts) {
  const disabled = opts && opts.disabled;
  const variant = opts && opts.variant;
  let imgKey = 'button_green';
  if (variant === 'blue' || (opts && opts.color === COLORS.btn2)) imgKey = 'button_blue';
  if (disabled) imgKey = null;

  if (imgKey && Assets.isLoaded(imgKey)) {
    ctx.save();
    ctx.globalAlpha = disabled ? 0.45 : 1;
    Assets.drawImage(ctx, imgKey, rect.x, rect.y, rect.w, rect.h);
    ctx.restore();
  } else {
    ctx.fillStyle = disabled ? '#95a5a6' : opts && opts.color ? opts.color : COLORS.btn;
    drawRoundRect(ctx, rect.x, rect.y, rect.w, rect.h, 10);
    ctx.fill();
  }
  const fs = (opts && opts.size) || 14;
  drawOutlinedText(ctx, label, rect.x + rect.w / 2, rect.y + rect.h / 2, fs, '#ffffff', 'center');
}

function hitTest(rect, x, y) {
  return x >= rect.x && x <= rect.x + rect.w && y >= rect.y && y <= rect.y + rect.h;
}

/**
 * 对齐原作大厅顶栏：左头像+战斗力，右体力/金币/钻石/点券
 * props: { gold, diamond, stamina, ticket, zhanLi }
 */
function drawTopBar(ctx, w, props, cap) {
  const barH = 54;
  // 半透明顶条，不挡地图
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.fillRect(0, 0, w, barH);

  // 头像
  const av = 42;
  if (Assets.hasKey('icon_d_touxiang')) {
    Assets.drawImage(ctx, 'icon_d_touxiang', 8, 6, av, av);
  } else {
    fillPanel(ctx, 8, 6, av, av, 'di_2');
  }
  // 战斗力
  const zlY = 48;
  if (Assets.hasKey('icon_d_denji')) {
    Assets.drawImage(ctx, 'icon_d_denji', 6, zlY - 10, 18, 18);
  }
  drawOutlinedText(ctx, `战斗力: ${props.zhanLi != null ? props.zhanLi : 0}`, 26, zlY, 11, '#ffe566');

  // 货币：体力 / 金 / 钻 / 点券
  const items = [
    { key: Assets.hasKey('tili_1') ? 'tili_1' : Assets.getPropIcon(1003), val: `${props.stamina}/${cap}`, color: COLORS.stamina },
    { key: Assets.getPropIcon(1001), val: props.gold, color: COLORS.gold },
    { key: Assets.getPropIcon(1002), val: props.diamond, color: COLORS.diamond },
    { key: Assets.getPropIcon(1004), val: props.ticket != null ? props.ticket : 0, color: '#ffe082' },
  ];
  const slotW = Math.min(78, (w - 70) / 4);
  items.forEach((it, i) => {
    const bx = w - 8 - (4 - i) * slotW;
    Assets.drawImage(ctx, it.key, bx, 8, 22, 22);
    drawOutlinedText(ctx, String(it.val), bx + 24, 19, 11, it.color);
    // + 号
    drawOutlinedText(ctx, '+', bx + slotW - 12, 19, 12, '#fff');
  });
}

function drawTabs(ctx, w, h, tabs, active, icons) {
  const tabH = 58;
  const y = h - tabH;
  const tw = w / tabs.length;
  Assets.drawImage(ctx, 'Toolbar_0', 0, y, w, tabH);
  tabs.forEach((name, i) => {
    const cx = i * tw + tw / 2;
    const ix = cx - 20;
    const iy = y + 2;
    if (i === active) {
      Assets.drawImage(ctx, 'Toolbar_select', ix - 6, iy, 52, 40);
    } else {
      Assets.drawImage(ctx, 'Toolbar_1', ix - 2, iy + 2, 44, 34);
    }
    const iconKey = icons && icons[i];
    if (iconKey) {
      Assets.drawImage(ctx, iconKey, cx - 16, iy + 4, 32, 28);
    }
    drawOutlinedText(ctx, name, cx, y + tabH - 12, 11, i === active ? '#fff566' : '#ecf0f1', 'center');
  });
  return { y, h: tabH, tw };
}

function qualityColor(q) {
  const n = parseInt(q, 10) || 1;
  return QUALITY_BORDER[n] || QUALITY_BORDER[1];
}

function drawItemSlot(ctx, x, y, size, iconKey, count, quality) {
  const q = parseInt(quality, 10) || 1;
  const frame = q >= 4 ? 'diban_1' : 'di_2';
  fillPanel(ctx, x, y, size, size, frame);
  ctx.strokeStyle = qualityColor(q);
  ctx.lineWidth = 3;
  drawRoundRect(ctx, x + 1, y + 1, size - 2, size - 2, 8);
  ctx.stroke();
  const pad = 6;
  if (iconKey) Assets.drawImage(ctx, iconKey, x + pad, y + pad, size - pad * 2, size - pad * 2);
  if (count != null && count !== '') {
    drawOutlinedText(ctx, 'x' + count, x + size - 6, y + size - 10, 11, '#fff566', 'right');
  }
}

function clipText(ctx, text, maxW, size) {
  ctx.font = fontSize(size || 14);
  if (ctx.measureText(text).width <= maxW) return text;
  let s = text;
  while (s.length > 1 && ctx.measureText(s + '…').width > maxW) s = s.slice(0, -1);
  return s + '…';
}

function drawScrollList(ctx, items, layout, scrollY) {
  const { x, y, w, h, rowH, drawRow } = layout;
  ctx.save();
  drawRoundRect(ctx, x, y, w, h, 8);
  ctx.clip();
  let ry = y + 8 - scrollY;
  items.forEach((item, i) => {
    if (ry + rowH >= y && ry < y + h) {
      drawRow(ctx, item, i, x + 8, ry, w - 16, rowH);
    }
    ry += rowH;
  });
  ctx.restore();
  return items.length * rowH + 16;
}

function drawTitle(ctx, w, y, title) {
  drawOutlinedText(ctx, title, w / 2, y, 20, '#ffffff', 'center', '#1565c0');
}

function drawToast(ctx, w, h, text, alpha) {
  if (!text) return;
  const th = 44;
  const tw = w * 0.72;
  const tx = (w - tw) / 2;
  const ty = h * 0.42;
  ctx.save();
  ctx.globalAlpha = alpha != null ? alpha : 0.92;
  fillPanel(ctx, tx, ty, tw, th, 'diban_0');
  drawOutlinedText(ctx, text, w / 2, ty + th / 2, 14, '#fff', 'center');
  ctx.restore();
}

module.exports = {
  COLORS,
  QUALITY_BORDER,
  setFontFamily,
  drawRoundRect,
  fillPanel,
  strokePanel,
  drawText,
  drawOutlinedText,
  measureBtn,
  drawButton,
  hitTest,
  drawTopBar,
  drawTabs,
  qualityColor,
  drawItemSlot,
  clipText,
  drawScrollList,
  drawTitle,
  drawToast,
};