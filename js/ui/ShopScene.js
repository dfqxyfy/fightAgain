const UI = require('./UI.js');
const Assets = require('../core/Assets.js');
const Shop = require('../systems/Shop.js');
const Config = require('../core/Config.js');
const PlayerData = require('../core/PlayerData.js');
const Audio = require('../core/Audio.js');

function create(w, h) {
  const top = 56;
  const bottom = 58;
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
  scene.listH = shop.slots.length * rowH + 80;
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