const UI = require('./UI.js');
const Assets = require('../core/Assets.js');
const Shop = require('../systems/Shop.js');
const Config = require('../core/Config.js');
const PlayerData = require('../core/PlayerData.js');
const Audio = require('../core/Audio.js');

const SHOP_KEYS = [
  'res/shop/diban_1',
  'res/shop/diban_2',
  'res/shop/diban_3',
  'res/shop/diban_4',
  'res/shop/geban',
  'res/shop/dangban_1',
  'res/shop/button/yellow',
  'res/shop/shiping',
  'res/shop/jinbi_1',
  'res/shop/jinbi_2',
  'res/shop/jinbi_3',
  'res/shop/zuan_1',
  'res/shop/zuan_2',
  'res/shop/zuan_3',
  'res/shopBox/banner/blue',
  'res/shopBox/banner/purple',
  'res/shopBox/baoxiang_1',
  'res/shopBox/baoxiang_2',
  'res/shopBox/jindu_0',
  'res/shopBox/jindu_1',
  'res/shopBox/jindu_2',
  'res/shopBox/control/help',
  'res/shop/diban/zhuangshi_1',
];

function preloadShop() {
  SHOP_KEYS.forEach((k) => {
    if (Assets.hasKey(k)) Assets.getImage(k);
  });
}

function create(w, h) {
  const top = Math.round((96 * w) / 750);
  const bottom = Math.round((110 * w) / 750);
  preloadShop();
  return {
    w,
    h,
    contentY: top,
    contentH: h - top - bottom,
    scroll: 0,
    toast: '',
    toastT: 0,
    buttons: [],
    refreshBtn: null,
    boxSmallBtn: null,
    boxBigBtn: null,
    listH: 0,
  };
}

function drawKey(ctx, key, x, y, w, h) {
  if (!key || !Assets.hasKey(key)) return false;
  if (!Assets.isLoaded(key)) {
    Assets.getImage(key);
    return false;
  }
  Assets.drawImage(ctx, key, x, y, w, h);
  return true;
}

function shopBoard(slot, index) {
  const q = parseInt(slot.quality, 10);
  if (q >= 1) return 'res/shop/diban_' + (((q - 1) % 4) + 1);
  const t = parseInt(slot.type, 10) || 1;
  if (t > 1) return 'res/shop/diban_' + (((t - 1) % 4) + 1);
  return 'res/shop/diban_' + ((index % 4) + 1);
}

function costText(slot) {
  const cost = Shop.slotCost(slot);
  let costStr = cost.length
    ? cost.map((c) => `${c.count}`).join(' ')
    : '免费';
  if (slot.discount < 1) costStr += ` ${Math.round(slot.discount * 10)}折`;
  return costStr;
}

function layout(scene) {
  const shop = Shop.ensureShop();
  scene.buttons = [];
  const cols = 3;
  const gap = 8;
  const cardW = Math.floor((scene.w - 24 - gap * (cols - 1)) / cols);
  const cardH = Math.round(cardW * 1.42);
  let y = scene.contentY + 52 - scene.scroll;

  shop.slots.forEach((slot, i) => {
    const col = i % cols;
    const row = Math.floor(i / cols);
    const x = 12 + col * (cardW + gap);
    const cy = y + row * (cardH + gap);
    const card = { x, y: cy, w: cardW, h: cardH, index: i, kind: 'buy', slot };
    scene.buttons.push(card);
    const btnW = slot.adCount ? Math.floor((cardW - 18) / 2) : Math.floor(cardW * 0.62);
    if (slot.adCount) {
      scene.buttons.push({
        x: x + 6,
        y: cy + cardH - 34,
        w: btnW,
        h: 26,
        index: i,
        kind: 'ad',
      });
    }
    scene.buttons.push({
      x: slot.adCount ? x + 12 + btnW : x + cardW - btnW - 6,
      y: cy + cardH - 34,
      w: btnW,
      h: 26,
      index: i,
      kind: 'buyBtn',
    });
  });

  const rows = Math.ceil(shop.slots.length / cols) || 1;
  y += rows * (cardH + gap) + 8;

  const boxH = 168;
  scene.boxPanel = { x: 12, y: y, w: scene.w - 24, h: boxH };
  scene.boxSmallBtn = { x: 28, y: y + boxH - 46, w: Math.floor((scene.w - 72) / 2), h: 34, kind: 'boxSmall' };
  scene.boxBigBtn = {
    x: 28 + scene.boxSmallBtn.w + 12,
    y: y + boxH - 46,
    w: scene.boxSmallBtn.w,
    h: 34,
    kind: 'boxBig',
  };
  y += boxH + 12;

  const packs = Shop.getGoldPacks();
  const packH = Math.round(cardW * 1.28);
  packs.forEach((p, i) => {
    const col = i % cols;
    const row = Math.floor(i / cols);
    const x = 12 + col * (cardW + gap);
    const py = y + 28 + row * (packH + gap);
    scene.buttons.push({ x, y: py, w: cardW, h: packH, kind: 'gold', index: 100 + i, row: p });
  });
  const packRows = Math.ceil(packs.length / cols) || 0;
  y += 28 + packRows * (packH + gap) + 16;

  scene.refreshBtn = { x: scene.w - 108, y: scene.contentY + 8, w: 92, h: 32, kind: 'refresh' };
  scene.listH = y + scene.scroll - scene.contentY;
  scene.cardW = cardW;
  scene.cardH = cardH;
}

function showToast(scene, msg) {
  scene.toast = msg;
  scene.toastT = 2;
}

function drawSection(ctx, scene, y, title) {
  drawKey(ctx, 'res/shop/geban', 16, y, scene.w - 32, 22);
  drawKey(ctx, 'res/shop/dangban_1', 18, y - 2, 54, 26);
  UI.drawOutlinedText(ctx, title, scene.w / 2, y + 11, 13, '#fff566', 'center');
}

function render(ctx, scene) {
  layout(scene);
  const shop = Shop.ensureShop();

  ctx.save();
  ctx.beginPath();
  ctx.rect(0, scene.contentY, scene.w, scene.contentH);
  ctx.clip();

  drawSection(ctx, scene, scene.contentY + 10 - scene.scroll, '特惠商城');
  if (!drawKey(ctx, 'res/shop/button/yellow', scene.refreshBtn.x, scene.refreshBtn.y, scene.refreshBtn.w, scene.refreshBtn.h)) {
    UI.drawButton(ctx, scene.refreshBtn, '刷新', { size: 12 });
  } else {
    UI.drawOutlinedText(ctx, '刷新', scene.refreshBtn.x + scene.refreshBtn.w / 2, scene.refreshBtn.y + 16, 12, '#5a3208', 'center', '#ffe7a0');
  }
  drawKey(ctx, 'res/shop/shiping', scene.refreshBtn.x - 22, scene.refreshBtn.y + 6, 18, 18);

  shop.slots.forEach((slot, i) => {
    const card = scene.buttons.find((b) => b.kind === 'buy' && b.index === i);
    if (!card) return;
    if (card.y + card.h < scene.contentY || card.y > scene.contentY + scene.contentH) return;
    if (!drawKey(ctx, shopBoard(slot, i), card.x, card.y, card.w, card.h)) {
      UI.fillPanel(ctx, card.x, card.y, card.w, card.h, 'diban_0');
    }
    drawKey(ctx, 'res/shop/diban/zhuangshi_1', card.x + card.w - 28, card.y + 6, 22, 22);
    const iconKey = Assets.getPropIcon(slot.propId);
    const icon = Math.floor(card.w * 0.46);
    if (Assets.hasKey(iconKey)) {
      if (Assets.isLoaded(iconKey)) Assets.drawImageFit(ctx, iconKey, card.x + (card.w - icon) / 2, card.y + 16, icon, icon);
      else Assets.getImage(iconKey);
    }
    const name = slot.row.showName || Config.getPropName(slot.propId);
    UI.drawOutlinedText(ctx, UI.clipText(ctx, name, card.w - 10, 12), card.x + card.w / 2, card.y + card.h * 0.52, 12, '#fff', 'center');
    UI.drawOutlinedText(ctx, 'x' + (slot.count || 1), card.x + card.w / 2, card.y + card.h * 0.64, 11, '#fff566', 'center');
    const cost = Shop.slotCost(slot);
    const priceIcon = cost.length && cost[0].propId === Config.PROP.GOLD ? 'res/shop/jinbi_1' : 'res/shop/zuan_1';
    drawKey(ctx, cost.length ? priceIcon : 'res/shop/jinbi_1', card.x + 8, card.y + card.h * 0.68, 16, 16);
    UI.drawOutlinedText(ctx, costText(slot), card.x + card.w / 2 + 6, card.y + card.h * 0.74, 11, '#ffe566', 'center');
    if (slot.discount < 1) {
      UI.drawOutlinedText(ctx, '折', card.x + card.w - 14, card.y + 14, 11, '#fff566', 'center');
    }
    if (slot.adCount) {
      const ad = scene.buttons.find((b) => b.kind === 'ad' && b.index === i);
      drawKey(ctx, 'res/shop/shiping', ad.x, ad.y + 4, 16, 16);
      UI.drawOutlinedText(ctx, '广告', ad.x + ad.w / 2 + 4, ad.y + 13, 11, '#fff', 'center');
    }
    const buy = scene.buttons.find((b) => b.kind === 'buyBtn' && b.index === i);
    if (!drawKey(ctx, 'res/shop/button/yellow', buy.x, buy.y, buy.w, buy.h)) {
      UI.drawButton(ctx, buy, '购买', { size: 11 });
    } else {
      UI.drawOutlinedText(ctx, '购买', buy.x + buy.w / 2, buy.y + buy.h / 2, 11, '#5a3208', 'center', '#ffe7a0');
    }
  });

  const box = PlayerData.getShopBoxState();
  const panel = scene.boxPanel;
  drawSection(ctx, scene, panel.y - 24, '宝箱');
  if (!drawKey(ctx, 'res/shopBox/banner/blue', panel.x, panel.y, panel.w, 36)) {
    UI.fillPanel(ctx, panel.x, panel.y, panel.w, panel.h, 'diban_1');
  }
  drawKey(ctx, 'res/shopBox/banner/purple', panel.x, panel.y, panel.w, 36);
  UI.drawOutlinedText(ctx, `宝箱 Lv.${box.level}`, panel.x + panel.w / 2, panel.y + 18, 14, '#fff', 'center');
  drawKey(ctx, 'res/shopBox/control/help', panel.x + panel.w - 28, panel.y + 8, 20, 20);
  drawKey(ctx, 'res/shopBox/baoxiang_1', panel.x + 16, panel.y + 44, 58, 58);
  drawKey(ctx, 'res/shopBox/baoxiang_2', panel.x + 82, panel.y + 44, 58, 58);

  const needExp = box.row ? parseInt(box.row.exp, 10) || 300 : 300;
  const ratio = Math.max(0, Math.min(1, (box.exp || 0) / needExp));
  const barX = panel.x + 150;
  const barW = panel.w - 166;
  drawKey(ctx, 'res/shopBox/jindu_0', barX, panel.y + 52, barW, 16);
  if (Assets.hasKey('res/shopBox/jindu_1') && Assets.isLoaded('res/shopBox/jindu_1')) {
    Assets.drawImage(ctx, 'res/shopBox/jindu_1', barX, panel.y + 52, Math.max(4, barW * ratio), 16);
  } else {
    Assets.getImage('res/shopBox/jindu_1');
  }
  drawKey(ctx, 'res/shopBox/jindu_2', barX, panel.y + 52, barW, 16);
  UI.drawOutlinedText(ctx, `经验 ${box.exp}/${needExp}`, barX, panel.y + 82, 12, '#fff', 'left');
  const prices = Config.getShopBoxPrices();
  if (!drawKey(ctx, 'res/shop/button/yellow', scene.boxSmallBtn.x, scene.boxSmallBtn.y, scene.boxSmallBtn.w, scene.boxSmallBtn.h)) {
    UI.drawButton(ctx, scene.boxSmallBtn, `开箱 ${prices.pt}`, { size: 11 });
  } else {
    UI.drawOutlinedText(ctx, `开箱 ${prices.pt}`, scene.boxSmallBtn.x + scene.boxSmallBtn.w / 2, scene.boxSmallBtn.y + 17, 12, '#5a3208', 'center', '#ffe7a0');
  }
  UI.drawButton(ctx, scene.boxBigBtn, `高级 ${prices.gj}`, { size: 11, variant: 'blue' });

  const packs = Shop.getGoldPacks();
  const firstPack = scene.buttons.find((b) => b.kind === 'gold');
  if (firstPack) drawSection(ctx, scene, firstPack.y - 26, '金币礼包');
  packs.forEach((p, i) => {
    const card = scene.buttons.find((b) => b.kind === 'gold' && b.index === 100 + i);
    if (!card) return;
    if (!drawKey(ctx, 'res/shop/diban_' + ((i % 4) + 1), card.x, card.y, card.w, card.h)) {
      UI.fillPanel(ctx, card.x, card.y, card.w, card.h, 'diban_0');
    }
    const coin = 'res/shop/jinbi_' + ((i % 3) + 1);
    drawKey(ctx, coin, card.x + card.w * 0.22, card.y + 14, card.w * 0.56, card.w * 0.42);
    UI.drawOutlinedText(ctx, UI.clipText(ctx, p.showName || '金币', card.w - 8, 12), card.x + card.w / 2, card.y + card.h * 0.62, 12, '#fff', 'center');
    const cost = Config.parseAwards(p.cost || '');
    drawKey(ctx, 'res/shop/zuan_' + ((i % 6) + 1), card.x + 10, card.y + card.h - 28, 16, 16);
    const price = cost.length ? String(cost[0].count) : '免费';
    UI.drawOutlinedText(ctx, price, card.x + card.w / 2 + 4, card.y + card.h - 20, 12, '#e0f4ff', 'center');
  });

  ctx.restore();
  if (scene.toastT > 0) UI.drawToast(ctx, scene.w, scene.h, scene.toast);
}

function update(scene, dt) {
  if (scene.toastT > 0) scene.toastT -= dt;
}

function maxScrollOf(scene) {
  return Math.max(0, (scene.listH || 0) - scene.contentH + 8);
}

function clampScroll(scene) {
  scene.scroll = Math.max(0, Math.min(maxScrollOf(scene), scene.scroll || 0));
}

function scrollByTap(scene, y) {
  const maxScroll = maxScrollOf(scene);
  if (maxScroll <= 0) return;
  const mid = scene.contentY + scene.contentH / 2;
  if (y < mid) scene.scroll = Math.max(0, scene.scroll - 120);
  else scene.scroll = Math.min(maxScroll, scene.scroll + 120);
}

function onWheel(scene, dy) {
  layout(scene);
  scene.scroll = (scene.scroll || 0) + dy;
  clampScroll(scene);
  return true;
}

function onTouch(scene, x, y, phase) {
  phase = phase || 'end';
  if (phase === 'cancel') {
    scene.drag = null;
    return true;
  }
  if (phase === 'start') {
    scene.drag = {
      x,
      y,
      scroll: scene.scroll || 0,
      moved: false,
      active: y >= scene.contentY && y <= scene.contentY + scene.contentH,
    };
    return true;
  }
  if (phase === 'move') {
    if (!scene.drag || !scene.drag.active) return false;
    const dy = y - scene.drag.y;
    if (Math.abs(dy) > 8 || Math.abs(x - scene.drag.x) > 8) scene.drag.moved = true;
    if (scene.drag.moved) {
      layout(scene);
      scene.scroll = scene.drag.scroll - dy;
      clampScroll(scene);
    }
    return true;
  }
  if (scene.drag && scene.drag.active) {
    const dy = y - scene.drag.y;
    if (scene.drag.moved || Math.abs(dy) > 8) {
      layout(scene);
      scene.scroll = scene.drag.scroll - dy;
      clampScroll(scene);
      scene.drag.moved = false;
      scene.drag = null;
      return true;
    }
  }
  scene.drag = null;
  layout(scene);
  if (scene.refreshBtn && UI.hitTest(scene.refreshBtn, x, y)) {
    Audio.playClick();
    Shop.refreshShop(true);
    showToast(scene, '商店已刷新');
    return true;
  }
  if (scene.boxSmallBtn && UI.hitTest(scene.boxSmallBtn, x, y)) {
    Audio.playClick();
    const r = PlayerData.openShopBox(false);
    showToast(scene, r.msg || (r.ok ? '开箱成功' : '失败'));
    if (r.ok) Audio.playUpgrade();
    return true;
  }
  if (scene.boxBigBtn && UI.hitTest(scene.boxBigBtn, x, y)) {
    Audio.playClick();
    const r = PlayerData.openShopBox(true);
    showToast(scene, r.msg || (r.ok ? '开箱成功' : '失败'));
    if (r.ok) Audio.playUpgrade();
    return true;
  }
  for (const b of scene.buttons) {
    if (b.kind === 'ad' && UI.hitTest(b, x, y)) {
      Audio.playClick();
      const r = Shop.adClaimSlot(b.index);
      showToast(scene, r.msg || (r.ok ? '领取成功' : '失败'));
      return true;
    }
  }
  for (const b of scene.buttons) {
    if ((b.kind === 'buyBtn' || b.kind === 'buy') && UI.hitTest(b, x, y)) {
      Audio.playClick();
      const r = Shop.buySlot(b.index);
      showToast(scene, r.msg || (r.ok ? '购买成功' : '失败'));
      if (r.ok) Audio.playUpgrade();
      return true;
    }
  }
  for (const b of scene.buttons) {
    if (b.kind === 'gold' && UI.hitTest(b, x, y)) {
      Audio.playClick();
      const row = b.row;
      const cost = Config.parseAwards(row.cost || '');
      if (cost.length && !PlayerData.canAfford(cost)) {
        showToast(scene, '钻石不足');
      } else {
        if (cost.length) PlayerData.pay(cost);
        PlayerData.addProp(parseInt(row.propId, 10), parseInt(row.count, 10));
        showToast(scene, '购买成功');
        Audio.playUpgrade();
      }
      return true;
    }
  }
  if (y >= scene.contentY && y <= scene.contentY + scene.contentH) {
    scrollByTap(scene, y);
  }
  return false;
}

module.exports = { create, render, update, onTouch, onWheel, layout };
