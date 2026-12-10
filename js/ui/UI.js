const Assets = require('../core/Assets.js');

const COLORS = {
  bg: '#e8f4fc',
  panel: '#f0f8fd',
  accent: '#5a9ec4',
  gold: '#ffd54a',
  diamond: '#6ec6ff',
  stamina: '#7bed9f',
  btn: '#27ae60',
  btn2: '#3498db',
  text: '#102033',
  muted: '#334155',
  outline: '#000000',
  /** 浅色底上的高对比正文 */
  onLight: '#0b1a2a',
  onLightStroke: '#ffffff',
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
  const strokeCol = stroke || COLORS.outline;
  // 加粗描边，提高浅底上的可读性
  ctx.strokeStyle = strokeCol;
  ctx.lineWidth = Math.max(3, Math.floor(sz / 4.5));
  ctx.lineJoin = 'round';
  ctx.miterLimit = 2;
  ctx.strokeText(s, x, y);
  ctx.fillStyle = fill || '#ffffff';
  ctx.fillText(s, x, y);
}

/** 浅色背景用：深字 + 白边 */
function drawLightBgText(ctx, text, x, y, size, align) {
  drawOutlinedText(ctx, text, x, y, size, COLORS.onLight, align || 'left', COLORS.onLightStroke);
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
 * 对齐原作大厅顶栏（设计宽 750）：
 * 左 d_touxiang 头像 + d_denjidi 战力条；右 d_5 货币底板 × 体力/金/钻/点券
 */
function drawTopBar(ctx, w, props, cap) {
  const s = w / 750;
  const barH = Math.round(96 * s);

  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  ctx.fillRect(0, 0, w, barH);

  // 头像框
  const av = Math.round(78 * s);
  const avX = Math.round(10 * s);
  const avY = Math.round(8 * s);
  if (Assets.hasKey('d_4')) {
    Assets.drawImage(ctx, 'd_4', avX - 2, avY - 2, av + 4, av + 4);
  }
  const face = Assets.hasKey('d_touxiang') ? 'd_touxiang' : 'role_1';
  Assets.drawImage(ctx, face, avX, avY, av, av);

  // 战力条（头像下方偏右）
  const zlW = Math.round(160 * s);
  const zlH = Math.round(28 * s);
  const zlX = avX + Math.round(4 * s);
  const zlY = avY + av - Math.round(6 * s);
  if (Assets.hasKey('d_denjidi')) {
    Assets.drawImage(ctx, 'd_denjidi', zlX, zlY, zlW, zlH);
  }
  if (Assets.hasKey('d_denji')) {
    Assets.drawImage(ctx, 'd_denji', zlX + Math.round(4 * s), zlY + Math.round(2 * s), Math.round(22 * s), Math.round(22 * s));
  }
  drawOutlinedText(
    ctx,
    String(props.zhanLi != null ? props.zhanLi : 0),
    zlX + Math.round(30 * s),
    zlY + zlH / 2,
    Math.max(11, Math.round(18 * s)),
    '#fff566',
    'left',
    '#000'
  );

  // 货币槽：设计上约 4 格靠右
  const items = [
    { key: Assets.hasKey('tili_1') ? 'tili_1' : Assets.getPropIcon(1003), val: `${props.stamina}/${cap}`, color: '#e8ffe8' },
    { key: Assets.getPropIcon(1001), val: props.gold, color: '#ffe566' },
    { key: Assets.hasKey('icon_dyZuanShi') ? 'icon_dyZuanShi' : Assets.getPropIcon(1002), val: props.diamond, color: '#e0f4ff' },
    { key: Assets.getPropIcon(1004), val: props.ticket != null ? props.ticket : 0, color: '#fff0b0' },
  ];
  const slotW = Math.round(118 * s);
  const slotH = Math.round(44 * s);
  const slotY = Math.round(12 * s);
  items.forEach((it, i) => {
    const bx = w - Math.round(12 * s) - (4 - i) * (slotW + Math.round(6 * s));
    if (Assets.hasKey('d_5')) {
      Assets.drawImage(ctx, 'd_5', bx, slotY, slotW, slotH);
    } else {
      ctx.fillStyle = 'rgba(0,0,0,0.35)';
      drawRoundRect(ctx, bx, slotY, slotW, slotH, 12);
      ctx.fill();
    }
    const ik = Math.round(28 * s);
    Assets.drawImageFit(ctx, it.key, bx + Math.round(6 * s), slotY + (slotH - ik) / 2, ik, ik);
    drawOutlinedText(
      ctx,
      String(it.val),
      bx + Math.round(38 * s),
      slotY + slotH / 2,
      Math.max(11, Math.round(16 * s)),
      it.color,
      'left',
      '#000'
    );
    drawOutlinedText(
      ctx,
      '+',
      bx + slotW - Math.round(14 * s),
      slotY + slotH / 2,
      Math.max(12, Math.round(18 * s)),
      '#fff',
      'left',
      '#000'
    );
  });

  return barH;
}

function drawTabs(ctx, w, h, tabs, active, icons) {
  const s = w / 750;
  const tabH = Math.round(110 * s);
  const y = h - tabH;
  const tw = w / tabs.length;

  // 底栏浅色托底
  ctx.fillStyle = 'rgba(90, 130, 160, 0.92)';
  ctx.fillRect(0, y, w, tabH);
  if (Assets.hasKey('Toolbar_0')) {
    for (let i = 0; i < tabs.length; i++) {
      Assets.drawImage(ctx, 'Toolbar_0', i * tw, y, tw, tabH);
    }
  }

  tabs.forEach((name, i) => {
    const cx = i * tw + tw / 2;
    const plateW = Math.round((i === active ? 118 : 96) * s);
    const plateH = Math.round(86 * s);
    const ix = cx - plateW / 2;
    const iy = y + Math.round(4 * s);
    if (i === active && Assets.hasKey('Toolbar_select')) {
      Assets.drawImage(ctx, 'Toolbar_select', ix, iy, plateW, plateH);
    } else if (Assets.hasKey('Toolbar_1')) {
      Assets.drawImage(ctx, 'Toolbar_1', ix + Math.round(6 * s), iy + Math.round(6 * s), plateW - Math.round(12 * s), plateH - Math.round(8 * s));
    }
    const iconKey = icons && icons[i];
    if (iconKey) {
      const iw = Math.round(48 * s);
      Assets.drawImageFit(ctx, iconKey, cx - iw / 2, iy + Math.round(10 * s), iw, iw);
    }
    drawOutlinedText(
      ctx,
      name,
      cx,
      y + tabH - Math.round(16 * s),
      Math.max(12, Math.round(18 * s)),
      i === active ? '#fff566' : '#ffffff',
      'center',
      '#000'
    );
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
  drawLightBgText,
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