const UI = require('./UI.js');
const Assets = require('../core/Assets.js');
const Config = require('../core/Config.js');
const PlayerData = require('../core/PlayerData.js');
const Audio = require('../core/Audio.js');

function create(w, h) {
  return { w, h, contentY: Math.round((96 * w) / 750), scroll: 0, selected: '1', toast: '', toastT: 0 };
}

function getCollectibleIds() {
  const ids = [];
  const table = Config.tables.collectibles || [];
  table.forEach((r) => ids.push(r.id));
  return ids;
}

function render(ctx, scene) {
  UI.drawTitle(ctx, scene.w, scene.contentY + 20, '藏品');
  const ids = getCollectibleIds();
  const rowH = 56;
  let y = scene.contentY + 44 - scene.scroll;
  scene.itemBtns = [];
  ids.forEach((cid) => {
    const meta = Config.getCollectible(cid);
    const lv = PlayerData.getRaw().collectibles[cid] || 0;
    const quality = (meta && meta.quality) || 1;
    UI.fillPanel(ctx, 12, y, scene.w - 24, rowH - 4, 'diban_0');
    const iconKey = Assets.getCollectibleIcon(cid);
    UI.drawItemSlot(ctx, 16, y + 6, 44, iconKey, null, quality);
    UI.drawOutlinedText(ctx, (meta && meta.goodsname) || '藏品' + cid, 68, y + 18, 14, '#fff');
    UI.drawOutlinedText(ctx, `Lv.${lv}`, 68, y + 38, 12, UI.COLORS.muted);
    scene.itemBtns.push({ x: 12, y, w: scene.w - 24, h: rowH - 4, cid });
    if (scene.selected === cid) {
      ctx.strokeStyle = UI.qualityColor(quality);
      ctx.lineWidth = 2;
      ctx.strokeRect(12, y, scene.w - 24, rowH - 4);
    }
    y += rowH;
  });

  const rows = Config.getCollectibleLevels(scene.selected);
  const cur = PlayerData.getRaw().collectibles[scene.selected] || 0;
  const row = rows[cur];
  const meta = Config.getCollectible(scene.selected);
  const detY = Math.min(y + 8, scene.h - 188);
  UI.fillPanel(ctx, 12, detY, scene.w - 24, 108, 'diban_1');
  UI.drawItemSlot(ctx, 20, detY + 12, 52, Assets.getCollectibleIcon(scene.selected), null, (meta && meta.quality) || 1);
  UI.drawOutlinedText(ctx, row ? row.des.replace(/<[^>]+>/g, '') : '已满级', 82, detY + 34, 12, UI.COLORS.muted);
  if (row) {
    const needProp = parseInt(row.needPropId, 10);
    const need = parseInt(row.shengjixiaohao, 10);
    UI.drawOutlinedText(
      ctx,
      `钥匙道具${needProp}: ${PlayerData.getProp(needProp)}/${need}`,
      82,
      detY + 58,
      12,
      UI.COLORS.gold
    );
  }
  const giftCfg = Config.getSecretGiftConfig();
  const oneP = giftCfg ? Config.parseItemData(giftCfg.miCangOnePrice || '') : null;
  const tenP = giftCfg ? Config.parseItemData(giftCfg.miCangTenPrice || '') : null;
  const keyId = oneP ? Math.floor(oneP.key) : 1005;
  const oneCost = oneP ? Math.floor(oneP.value) : 1;
  const tenCost = tenP ? Math.floor(tenP.value) : 9;
  scene.upBtn = { x: 20, y: detY + 70, w: 96, h: 34 };
  scene.gacha1Btn = { x: scene.w / 2 - 48, y: detY + 70, w: 96, h: 34 };
  scene.gacha10Btn = { x: scene.w - 116, y: detY + 70, w: 96, h: 34 };
  UI.drawButton(ctx, scene.upBtn, '升级', { size: 12 });
  UI.drawButton(ctx, scene.gacha1Btn, `抽${oneCost}`, { size: 12, variant: 'blue' });
  UI.drawButton(ctx, scene.gacha10Btn, `十连${tenCost}`, { size: 11 });
  UI.drawOutlinedText(ctx, `钥匙 ${PlayerData.getProp(keyId)}`, scene.w - 20, detY + 22, 11, UI.COLORS.gold, 'right');

  if (scene.toastT > 0) UI.drawToast(ctx, scene.w, scene.h, scene.toast);
}

function update(scene, dt) {
  if (scene.toastT > 0) scene.toastT -= dt;
}

function onTouch(scene, x, y) {
  for (const b of scene.itemBtns || []) {
    if (UI.hitTest(b, x, y)) {
      Audio.playClick();
      scene.selected = b.cid;
      return true;
    }
  }
  if (scene.upBtn && UI.hitTest(scene.upBtn, x, y)) {
    Audio.playClick();
    const r = PlayerData.tryCollectibleUpgrade(scene.selected);
    scene.toast = r.msg || (r.ok ? '升级成功' : '');
    scene.toastT = 1.5;
    if (r.ok) Audio.playUpgrade();
    return true;
  }
  if (scene.gacha1Btn && UI.hitTest(scene.gacha1Btn, x, y)) {
    Audio.playClick();
    const r = PlayerData.drawCollectGacha(1);
    scene.toast = r.msg || '';
    scene.toastT = 1.5;
    if (r.ok) Audio.playUpgrade();
    return true;
  }
  if (scene.gacha10Btn && UI.hitTest(scene.gacha10Btn, x, y)) {
    Audio.playClick();
    const r = PlayerData.drawCollectGacha(10);
    scene.toast = r.msg || '';
    scene.toastT = 1.5;
    if (r.ok) Audio.playUpgrade();
    return true;
  }
  return false;
}

module.exports = { create, render, update, onTouch };