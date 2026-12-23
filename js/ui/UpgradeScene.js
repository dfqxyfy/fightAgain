const UI = require('./UI.js');
const Assets = require('../core/Assets.js');
const Config = require('../core/Config.js');
const PlayerData = require('../core/PlayerData.js');
const Audio = require('../core/Audio.js');

const TRACKS = [
  { type: 1, label: '命令光环', icon: 'zhanLiIcon', fallback: 'icon_dazao', color: '#ffd54a' },
  { type: 2, label: '强击光环', icon: 'word_target', fallback: 'shenji_1', color: '#ff8a80' },
  { type: 3, label: '耐久光环', icon: 'icon_shield', fallback: 'icon_shield', color: '#80d8ff' },
];

const ARMOR_NAMES = [
  '旅人便装',
  '皮腰带',
  '左肩甲',
  '双肩甲',
  '皮胸甲',
  '皮盔',
  '皮护腕',
  '铁甲套装',
  '铁盔',
  '铁护胫',
  '战袍披风',
  '鎏金描边',
  '金肩刺',
  '王冠',
  '传说金甲',
  '传说辉光',
];

function sOf(w) {
  return w / 750;
}

function tabH(w) {
  return Math.round(110 * sOf(w));
}

function trackIcon(tr) {
  if (Assets.hasKey(tr.icon)) return tr.icon;
  if (Assets.hasKey(tr.fallback)) return tr.fallback;
  return 'icon_dazao';
}

function armorLevel() {
  return Math.max(0, Math.min(15, PlayerData.getRaw().jinJie || 0));
}

function armorKey(lv) {
  return 'hall_bear_armor_' + lv;
}

function preloadArmor() {
  for (let i = 0; i <= 15; i++) {
    const k = armorKey(i);
    if (Assets.hasKey(k)) Assets.getImage(k);
  }
}

function heroKey() {
  const lv = armorLevel();
  const keyed = armorKey(lv);
  if (Assets.hasKey(keyed)) {
    if (!Assets.isLoaded(keyed)) Assets.getImage(keyed);
    if (Assets.isLoaded(keyed)) return keyed;
  }
  for (let i = lv - 1; i >= 0; i--) {
    const prev = armorKey(i);
    if (Assets.isLoaded(prev)) return prev;
  }
  if (Assets.hasKey('hall_bear') && Assets.isLoaded('hall_bear')) return 'hall_bear';
  if (Assets.hasKey('hall_bear')) return 'hall_bear';
  if (Assets.hasKey('jinJieView_role')) return 'jinJieView_role';
  return 'role_1';
}

function currentValue(type, attrs) {
  if (type === 1) return `+${Math.floor(attrs.attack || 0)}`;
  if (type === 2) return `+${(attrs.trueshotPct || 0).toFixed(1)}%`;
  return `${((attrs.cd || 1) * 100).toFixed(1)}%`;
}

function nextGain(type, nextRow) {
  if (!nextRow) return '已满级';
  const v = parseFloat(nextRow.addValue) || 0;
  if (type === 1) return `+${v}`;
  if (type === 2) return `+${(v * 100).toFixed(1)}%`;
  return `+${(v * 100).toFixed(1)}%`;
}

function drawResonanceBar(ctx, scene, attrs, x, y, w, h) {
  const setCount = attrs.auraSetCount || 0;
  const setBonus = attrs.auraSetBonus || 0;
  const step = PlayerData.AURA_SET_STEP || 5;
  const add = PlayerData.AURA_SET_ATK || 5;
  const nextNeed = (setCount + 1) * step;
  const active = setBonus > 0;
  const lvs = [1, 2, 3].map((t) => PlayerData.getUpgradeLevel(t));

  UI.fillPanel(ctx, x, y, w, h, active ? 'diban_1' : 'diban_0');
  ctx.save();
  ctx.strokeStyle = active ? '#ffd54a' : '#7aa0b8';
  ctx.lineWidth = active ? 3 : 2;
  UI.drawRoundRect(ctx, x + 1, y + 1, w - 2, h - 2, 10);
  ctx.stroke();
  ctx.restore();

  const iconSz = h - 12;
  ctx.save();
  ctx.globalAlpha = active ? 1 : 0.55;
  if (Assets.hasKey('aura_resonance')) {
    Assets.drawImageFit(ctx, 'aura_resonance', x + 8, y + 6, iconSz, iconSz);
  }
  ctx.restore();

  const tx = x + iconSz + 16;
  UI.drawOutlinedText(ctx, active ? '三环共鸣 · 已激活' : '三环共鸣', tx, y + 18, 14, active ? '#fff566' : '#ffffff');
  UI.drawOutlinedText(
    ctx,
    active ? `攻击 +${setBonus}   下一档 ${nextNeed} 级` : `三环都升满 ${step} 级，攻击 +${add}`,
    tx,
    y + 38,
    12,
    active ? '#ffe082' : '#c5d6e8'
  );

  const remain = x + w - tx - 8;
  const slot = Math.floor(remain / 3);
  TRACKS.forEach((tr, i) => {
    const px = tx + i * slot;
    const py = y + 56;
    const ready = lvs[i] >= nextNeed;
    ctx.beginPath();
    ctx.fillStyle = ready ? tr.color : '#5b6b7a';
    ctx.arc(px + 6, py, 5, 0, Math.PI * 2);
    ctx.fill();
    UI.drawOutlinedText(
      ctx,
      `${tr.label.slice(0, 2)} ${Math.min(lvs[i], nextNeed)}/${nextNeed}`,
      px + 16,
      py,
      10,
      ready ? '#fff' : UI.COLORS.muted
    );
  });
}

function create(w, h) {
  preloadArmor();
  return {
    w,
    h,
    contentY: Math.round((96 * w) / 750),
    toast: '',
    toastT: 0,
    armorFlash: 0,
  };
}

function render(ctx, scene) {
  const attrs = PlayerData.computeAttributes();
  const s = sOf(scene.w);
  const bottom = scene.h - tabH(scene.w) - 8;
  const top = scene.contentY + 8;

  const pad = 12;
  const gap = 8;
  const jinH = 64;
  const btnH = 34;
  const cardH = 196;
  const resoH = 72;
  const cardY = bottom - jinH - 8 - cardH;
  const resoY = cardY - 8 - resoH;
  const heroY = top;
  const heroPanelH = Math.max(120, resoY - heroY - 8);

  // —— 上方：卡通形象 + 整体加成 ——
  const jinLvNow = armorLevel();
  UI.fillPanel(ctx, pad, heroY, scene.w - pad * 2, heroPanelH, 'diban_1');
  UI.drawOutlinedText(ctx, '角色加成总览', scene.w / 2, heroY + 20, 16, '#fff566', 'center');
  UI.drawOutlinedText(
    ctx,
    ARMOR_NAMES[jinLvNow] || '旅人便装',
    pad + 10,
    heroY + 20,
    12,
    jinLvNow >= 13 ? '#ffe082' : '#d7e6f5'
  );

  const badgeH = 32;
  const badgeW = Math.min(200, scene.w - 80);
  const titleBottom = heroY + 36;
  const bearMax = heroY + heroPanelH - titleBottom - badgeH - 16;
  const bearSz = Math.max(88, Math.min(Math.round(200 * s), bearMax, scene.w - 80));
  const bearX = (scene.w - bearSz) / 2;
  const groupH = bearSz + 6 + badgeH;
  const groupTop = titleBottom + Math.max(0, (heroY + heroPanelH - 8 - titleBottom - groupH) / 2);
  const bearY = groupTop;
  if (scene.armorFlash > 0) {
    const pulse = 0.35 + 0.45 * Math.sin(scene.armorFlash * 14);
    ctx.save();
    ctx.globalAlpha = Math.max(0.18, pulse);
    ctx.fillStyle = jinLvNow >= 13 ? '#ffe082' : jinLvNow >= 7 ? '#d7e6f5' : '#e0b070';
    ctx.beginPath();
    ctx.arc(scene.w / 2, bearY + bearSz * 0.52, bearSz * 0.42, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  const hk = heroKey();
  if (Assets.hasKey(hk)) {
    Assets.drawImageFit(ctx, hk, bearX, bearY, bearSz, bearSz);
  } else {
    UI.fillPanel(ctx, bearX, bearY, bearSz, bearSz, 'di_2');
  }

  const zl = PlayerData.getZhanLi();
  const badgeX = (scene.w - badgeW) / 2;
  const badgeY = Math.min(bearY + bearSz + 6, heroY + heroPanelH - badgeH - 8);
  UI.fillPanel(ctx, badgeX, badgeY, badgeW, badgeH, 'diban_0');
  if (Assets.hasKey('zhanLiIcon')) {
    Assets.drawImageFit(ctx, 'zhanLiIcon', badgeX + 8, badgeY + 4, badgeH - 8, badgeH - 8);
  }
  UI.drawOutlinedText(ctx, `战力 ${zl}`, badgeX + badgeW / 2 + 8, badgeY + badgeH / 2, 14, '#fff566', 'center');

  drawResonanceBar(ctx, scene, attrs, pad, resoY, scene.w - pad * 2, resoH);

  // —— 下方：三道光环横向平铺，行距按字号排，避免叠字 ——
  const cardW = Math.floor((scene.w - pad * 2 - gap * 2) / 3);
  TRACKS.forEach((tr, i) => {
    const x = pad + i * (cardW + gap);
    const y = cardY;
    UI.fillPanel(ctx, x, y, cardW, cardH, 'diban_0');

    const lv = PlayerData.getUpgradeLevel(tr.type);
    const jinJie = PlayerData.getRaw().jinJie || 0;
    const max = Config.getMaxUpgradeLevel(tr.type, jinJie);
    const next = lv < max ? Config.getUpgradeRow(tr.type, lv + 1) : null;
    const cost = next ? parseInt(next.richNum, 10) : 0;

    const icon = trackIcon(tr);
    const iconSz = Math.min(40, cardW - 24);
    const iconY = y + 10;
    Assets.drawImageFit(ctx, icon, x + (cardW - iconSz) / 2, iconY, iconSz, iconSz);

    const cx = x + cardW / 2;
    let ty = iconY + iconSz + 12;
    UI.drawOutlinedText(ctx, tr.label, cx, ty, 12, tr.color, 'center');
    ty += 18;
    UI.drawOutlinedText(ctx, currentValue(tr.type, attrs), cx, ty, 16, '#fff', 'center');
    ty += 18;
    UI.drawOutlinedText(ctx, `Lv.${lv}/${max}`, cx, ty, 11, UI.COLORS.muted, 'center');
    ty += 16;
    UI.drawOutlinedText(ctx, next ? `下级 ${nextGain(tr.type, next)}` : '已满级', cx, ty, 11, '#c5d6e8', 'center');
    ty += 16;
    UI.drawOutlinedText(ctx, next ? `金币 ${cost}` : '', cx, ty, 11, UI.COLORS.gold, 'center');

    const btnW = Math.min(88, cardW - 12);
    const btn = {
      x: x + (cardW - btnW) / 2,
      y: y + cardH - btnH - 8,
      w: btnW,
      h: btnH,
      type: tr.type,
    };
    scene['btn' + tr.type] = btn;
    UI.drawButton(ctx, btn, '升级', { disabled: !next, size: 12 });
  });

  const jinY = cardY + cardH + 8;
  UI.fillPanel(ctx, pad, jinY, scene.w - pad * 2, jinH, 'diban_1');
  UI.drawOutlinedText(ctx, '角色进阶', 24, jinY + 22, 15, '#fff566');
  const jinLv = PlayerData.getRaw().jinJie || 0;
  const needLv = Config.countUplevelRowsThroughDengjie(jinLv + 1);
  const pLv = PlayerData.getPlayerLevel();
  const nameRow = (Config.tables.attributeUplevel || [])[jinLv];
  UI.drawOutlinedText(
    ctx,
    `${nameRow ? nameRow.name : jinLv + '阶'}  等级 ${pLv}/${needLv}`,
    24,
    jinY + 44,
    12,
    UI.COLORS.muted
  );
  scene.jinBtn = { x: scene.w - 112, y: jinY + 12, w: 96, h: 40 };
  UI.drawButton(ctx, scene.jinBtn, '进阶', { size: 13, disabled: pLv < needLv });

  if (scene.toastT > 0) UI.drawToast(ctx, scene.w, scene.h, scene.toast);
}

function update(scene, dt) {
  if (scene.toastT > 0) scene.toastT -= dt;
  if (scene.armorFlash > 0) scene.armorFlash -= dt;
}

function onTouch(scene, x, y) {
  for (const tr of TRACKS) {
    const btn = scene['btn' + tr.type];
    if (btn && UI.hitTest(btn, x, y)) {
      Audio.playClick();
      const r = PlayerData.tryUpgrade(tr.type);
      scene.toast = r.msg || (r.ok ? '升级成功' : '失败');
      scene.toastT = 1.5;
      if (r.ok) Audio.playUpgrade();
      return true;
    }
  }
  if (scene.jinBtn && UI.hitTest(scene.jinBtn, x, y)) {
    Audio.playClick();
    const r = PlayerData.tryJinJie();
    const armorName = ARMOR_NAMES[armorLevel()] || '';
    scene.toast = r.ok ? `${r.msg || '进阶成功'} · ${armorName}` : r.msg || '失败';
    scene.toastT = 1.5;
    if (r.ok) {
      scene.armorFlash = 0.9;
      Audio.playUpgrade();
    }
    return true;
  }
  return false;
}

module.exports = { create, render, update, onTouch };
