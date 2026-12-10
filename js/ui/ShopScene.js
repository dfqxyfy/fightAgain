const UI = require('./UI.js');
const Assets = require('../core/Assets.js');
const Shop = require('../systems/Shop.js');
const Config = require('../core/Config.js');
const PlayerData = require('../core/PlayerData.js');
const Audio = require('../core/Audio.js');

function create(w, h) {
  const top = Math.round((96 * w) / 750);
  const bottom = Math.round((110 * w) / 750);
  const scene = {
    w,
    h,
    contentY: top,
    contentH: h - top - bottom,
    scroll: 0,
    toast: '',
    toastT: 0,
    buttons: [],
    refreshBtn: null,
  };
  return scene;
}

function layout(scene) {
  const shop = Shop.ensureShop();
  scene.buttons = [];
  const rowH = 76;
  let y = scene.contentY + 48 - scene.scroll;
  shop.slots.forEach((slot, i) => {
    const rect = { x: 12, y, w: scene.w - 24, h: rowH - 8, index: i, kind: 'buy' };
    scene.buttons.push(rect);
    y += rowH;
  });
  scene.refreshBtn = { x: scene.w - 118, y: scene.contentY + 6, w: 104, h: 36, kind: 'refresh' };
  scene.listH = shop.slots.length * rowH + 280;
}

function showToast(scene, msg) {
  scene.toast = msg;
  scene.toastT = 2;
}

function render(ctx, scene) {
  layout(scene);
  const shop = Shop.ensureShop();
  UI.drawTitle(ctx, scene.w, scene.contentY + 20, '特惠商城');
  UI.drawButton(ctx, scene.refreshBtn, '刷新', { variant: 'blue', size: 13 });

  const rowH = 76;
  let y = scene.contentY + 48 - scene.scroll;
  shop.slots.forEach((slot) => {
    UI.fillPanel(ctx, 12, y, scene.w - 24, rowH - 8, 'diban_0');
    const iconKey = Assets.getPropIcon(slot.propId);
    UI.drawItemSlot(ctx, 20, y + 8, 52, iconKey, slot.count, slot.quality || 1);
    const name = slot.row.showName || Config.getPropName(slot.propId);
    UI.drawOutlinedText(ctx, UI.clipText(ctx, name, scene.w - 200, 15), 82, y + 28, 15, '#fff');
    const cost = Shop.slotCost(slot);
    let costStr = cost.length
      ? cost.map((c) => `${Config.getPropName(c.propId)}${c.count}`).join(' ')
      : '免费';
    if (slot.discount < 1) costStr += ` ${Math.round(slot.discount * 10)}折`;
    UI.drawOutlinedText(ctx, costStr, 120, y + 52, 12, UI.COLORS.gold);
    if (slot.discount < 1) {
      UI.fillPanel(ctx, scene.w - 200, y + 10, 42, 22, 'di_2');
      UI.drawOutlinedText(ctx, '折', scene.w - 179, y + 21, 11, '#fff566', 'center');
    }
    const isBox = String(slot.propId).length > 4;
    if (isBox) Assets.drawImage(ctx, 'baoxiang_2', 140, y + 8, 36, 36);
    if (slot.adCount) {
      UI.drawButton(ctx, { x: scene.w - 214, y: y + 20, w: 92, h: 36 }, '看广告', { variant: 'blue', size: 12 });
    }
    UI.drawButton(ctx, { x: scene.w - 108, y: y + 20, w: 92, h: 36 }, '购买', { size: 12 });
    y += rowH;
  });

  // 开箱区（对齐 shopBoxLevel / UI_OpenBox）
  const box = PlayerData.getShopBoxState();
  const boxY = y + 12;
  UI.fillPanel(ctx, 12, boxY, scene.w - 24, 120, 'diban_1');
  Assets.drawImage(ctx, 'baoxiang_1', 24, boxY + 20, 56, 56);
  UI.drawOutlinedText(ctx, `宝箱 Lv.${box.level}`, 96, boxY + 24, 15, '#fff566');
  const needExp = box.row ? parseInt(box.row.exp, 10) || 300 : 300;
  UI.drawOutlinedText(ctx, `经验 ${box.exp}/${needExp}`, 96, boxY + 46, 12, UI.COLORS.muted);
  const prices = Config.getShopBoxPrices();
  const goldHint = box.row ? parseInt(box.row.moneyCount, 10) || 0 : 0;
  const bigGold = box.row ? parseInt(box.row.bigMoneyCount, 10) || 0 : 0;
  UI.drawOutlinedText(ctx, `金币 ${goldHint}/${bigGold}`, 96, boxY + 66, 11, UI.COLORS.gold);
  scene.boxSmallBtn = { x: scene.w - 220, y: boxY + 78, w: 96, h: 34, kind: 'boxSmall' };
  scene.boxBigBtn = { x: scene.w - 112, y: boxY + 78, w: 96, h: 34, kind: 'boxBig' };
  UI.drawButton(ctx, scene.boxSmallBtn, `开箱 ${prices.pt}`, { size: 11 });
  UI.drawButton(ctx, scene.boxBigBtn, `高级 ${prices.gj}`, { size: 11, variant: 'blue' });
  y = boxY + 132;

  const packs = Shop.getGoldPacks();
  UI.drawOutlinedText(ctx, '— 金币礼包 —', scene.w / 2, y + 18, 14, UI.COLORS.muted, 'center');
  packs.forEach((p, i) => {
    const py = y + 36 + i * 58;
    UI.fillPanel(ctx, 12, py, scene.w - 24, 52, 'diban_0');
    Assets.drawImage(ctx, 'baoxiang_1', 18, py + 8, 36, 36);
    UI.drawOutlinedText(ctx, p.showName, 62, py + 26, 14, '#fff');
    const idx = 100 + i;
    scene.buttons.push({ x: scene.w - 108, y: py + 8, w: 92, h: 36, kind: 'gold', index: idx, row: p });
    UI.drawButton(ctx, { x: scene.w - 108, y: py + 8, w: 92, h: 36 }, '购买', { size: 12 });
  });

  if (scene.toastT > 0) UI.drawToast(ctx, scene.w, scene.h, scene.toast);
}

function update(scene, dt) {
  if (scene.toastT > 0) scene.toastT -= dt;
}

function onTouch(scene, x, y) {
  layout(scene);
  if (UI.hitTest(scene.refreshBtn, x, y)) {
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
  const shop = Shop.ensureShop();
  const rowH = 76;
  let baseY = scene.contentY + 48 - scene.scroll;
  for (let i = 0; i < shop.slots.length; i++) {
    const rowY = baseY + i * rowH;
    const adRect = { x: scene.w - 214, y: rowY + 20, w: 92, h: 36 };
    const buyRect = { x: scene.w - 108, y: rowY + 20, w: 92, h: 36 };
    if (shop.slots[i].adCount && UI.hitTest(adRect, x, y)) {
      Audio.playClick();
      const r = Shop.adClaimSlot(i);
      showToast(scene, r.msg || (r.ok ? '领取成功' : '失败'));
      return true;
    }
    if (UI.hitTest(buyRect, x, y)) {
      Audio.playClick();
      const r = Shop.buySlot(i);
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
  return false;
}

module.exports = { create, render, update, onTouch, layout };
