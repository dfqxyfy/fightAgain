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

/** 只画已加载原作图，未加载时拉图且不画彩色占位块 */
function drawHallSprite(ctx, key, x, y, w, h) {
  if (!key || !Assets.hasKey(key)) return false;
  if (!Assets.isLoaded(key)) {
    Assets.getImage(key);
    return false;
  }
  return Assets.drawImage(ctx, key, x, y, w, h);
}

function hallCurrencyBarKey() {
  // 短键 d_3 误指转盘图；大厅货币槽必须用 ui_hall 的 d_3
  if (Assets.hasKey('res_ui_hall_icon_d_3')) return 'res_ui_hall_icon_d_3';
  if (Assets.hasKey('res/ui/hall/icon/d_3')) return 'res/ui/hall/icon/d_3';
  return 'd_3';
}

/**
 * 对齐原作 UI_Hall.top（设计宽 750）：
 * - biaotiDiNode：通栏切片 d_4（无纯色 fillRect）
 * - 左 d_touxiang 头像 + d_denjidi 战力
 * - 货币槽统一 icon_d_3 + d_2/d_1 加号（不是 d_5）
 */
function drawTopBar(ctx, w, props, cap) {
  const s = w / 750;
  const barH = Math.round(100 * s);

  // 原作顶栏无纯色底：只有切片 biaotiDi（d_4 拉成通栏）
  const diH = Math.round(86 * s);
  const diY = Math.round(14 * s);
  drawHallSprite(ctx, 'd_4', Math.round(-8 * s), diY, w + Math.round(16 * s), diH);

  // 头像（自带木框，不再叠 d_4 色块）
  const av = Math.round(90 * s);
  const avX = Math.round(8 * s);
  const avY = Math.round(4 * s);
  drawHallSprite(ctx, 'd_touxiang', avX, avY, av, av);

  // 头像侧铭牌 d_5 + 战力（原作 headDiNode / levelLabel）
  const plateW = Math.round(200 * s);
  const plateH = Math.round(56 * s);
  const plateX = avX + Math.round(48 * s);
  const plateY = avY + av - plateH + Math.round(6 * s);
  drawHallSprite(ctx, 'd_5', plateX, plateY, plateW, plateH);
  const zlW = Math.round(110 * s);
  const zlH = Math.round(28 * s);
  const zlX = plateX + Math.round(10 * s);
  const zlY = plateY + Math.round(12 * s);
  drawHallSprite(ctx, 'd_denjidi', zlX, zlY, zlW, zlH);
  drawHallSprite(ctx, 'd_denji', zlX + Math.round(3 * s), zlY + Math.round(3 * s), Math.round(22 * s), Math.round(22 * s));
  drawOutlinedText(
    ctx,
    String(props.zhanLi != null ? props.zhanLi : 0),
    zlX + Math.round(28 * s),
    zlY + zlH / 2,
    Math.max(11, Math.round(15 * s)),
    '#fff566',
    'left',
    '#000'
  );

  // 货币：原作 power/gold/zuan/mianGuang，底板均为 icon_d_3
  const barKey = hallCurrencyBarKey();
  const items = [
    { icon: 'prop_1003', val: `${props.stamina}/${cap}`, w: 120 },
    { icon: 'prop_1001', val: props.gold, w: 160 },
    { icon: 'prop_1002', val: props.diamond, w: 120 },
    { icon: Assets.hasKey('mianGuangIcon') ? 'mianGuangIcon' : 'prop_1004', val: props.ticket != null ? props.ticket : 0, w: 120 },
  ];
  // 设计坐标：power 175、gold 345、zuan 515、mian 665（相对左侧）
  const centers = [175, 345, 515, 665];
  items.forEach((it, i) => {
    const slotW = Math.round(it.w * s);
    const slotH = Math.round(37 * s);
    const cx = Math.round(centers[i] * s);
    const bx = cx - slotW / 2;
    const slotY = Math.round((100 * s - slotH) / 2);
    drawHallSprite(ctx, barKey, bx, slotY, slotW, slotH);
    const ik = Math.round(28 * s);
    if (Assets.hasKey(it.icon) && Assets.isLoaded(it.icon)) {
      Assets.drawImageFit(ctx, it.icon, bx + Math.round(6 * s), slotY + (slotH - ik) / 2, ik, ik);
    } else if (Assets.hasKey(it.icon)) {
      Assets.getImage(it.icon);
    }
    drawOutlinedText(
      ctx,
      String(it.val),
      bx + Math.round(36 * s),
      slotY + slotH / 2,
      Math.max(11, Math.round(15 * s)),
      '#ffffff',
      'left',
      '#000'
    );
    // 加号按钮 d_2 + d_1
    const addW = Math.round(28 * s);
    const addH = Math.round(30 * s);
    const ax = bx + slotW - addW - Math.round(4 * s);
    const ay = slotY + (slotH - addH) / 2;
    drawHallSprite(ctx, 'd_2', ax, ay, addW, addH);
    drawHallSprite(ctx, 'd_1', ax + Math.round(4 * s), ay + Math.round(5 * s), Math.round(20 * s), Math.round(20 * s));
  });

  return barH;
}

function drawTabs(ctx, w, h, tabs, active, icons) {
  const s = w / 750;
  const tabH = Math.round(110 * s);
  const y = h - tabH;
  const tw = w / tabs.length;

  // 原作底栏用 Toolbar_0 通栏，不用独立色块托底
  if (!drawHallSprite(ctx, 'Toolbar_0', 0, y, w, tabH)) {
    // 图未就绪时用接近原作的深色，避免蓝灰色块
    ctx.fillStyle = '#1a1216';
    ctx.fillRect(0, y, w, tabH);
  }

  tabs.forEach((name, i) => {
    const cx = i * tw + tw / 2;
    const plateW = Math.round((i === active ? 118 : 96) * s);
    const plateH = Math.round(86 * s);
    const ix = cx - plateW / 2;
    const iy = y + Math.round(4 * s);
    if (i === active) {
      drawHallSprite(ctx, 'Toolbar_select', ix, iy, plateW, plateH);
    } else {
      drawHallSprite(
        ctx,
        'Toolbar_1',
        ix + Math.round(6 * s),
        iy + Math.round(6 * s),
        plateW - Math.round(12 * s),
        plateH - Math.round(8 * s)
      );
    }
    const iconKey = icons && icons[i];
    if (iconKey && Assets.hasKey(iconKey) && Assets.isLoaded(iconKey)) {
      const iw = Math.round(48 * s);
      Assets.drawImageFit(ctx, iconKey, cx - iw / 2, iy + Math.round(10 * s), iw, iw);
    } else if (iconKey && Assets.hasKey(iconKey)) {
      Assets.getImage(iconKey);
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