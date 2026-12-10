const Config = require('../core/Config.js');
const PlayerData = require('../core/PlayerData.js');

function todayKey() {
  const d = new Date();
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
}

function pickDiscount(csv) {
  const opts = Config.parseCsvNums(csv || '1');
  if (!opts.length) return 1;
  return opts[Math.floor(Math.random() * opts.length)];
}

function weightedPick(items) {
  let total = 0;
  items.forEach((it) => {
    total += it.weight || 1;
  });
  let r = Math.random() * total;
  for (const it of items) {
    r -= it.weight || 1;
    if (r <= 0) return it;
  }
  return items[items.length - 1];
}

function buildDailyShop() {
  const table = Config.getTodayShopTable();
  const fixed = table.filter((r) => String(r.fixed) === '1' || String(r.fixed) === 'true');
  const pool = table.filter((r) => String(r.refresh) === '1' && String(r.fixed) !== '1');
  const slots = [];

  fixed.forEach((row) => {
    slots.push(makeSlot(row));
  });

  const randomCount = Math.max(0, 6 - slots.length);
  for (let i = 0; i < randomCount && pool.length; i++) {
    const row = weightedPick(
      pool.map((r) => ({
        row: r,
        weight: parseFloat(r.weight) || 1,
      }))
    ).row;
    slots.push(makeSlot(row));
  }

  return {
    date: todayKey(),
    slots,
    adClaims: {},
    buys: {},
  };
}

function makeSlot(row) {
  const discount = pickDiscount(row.discount);
  const cost = Config.parseAwards(row.cost || '');
  return {
    shopId: row.id,
    row,
    discount,
    cost,
    propId: parseInt(row.propId, 10),
    count: parseInt(row.count, 10) || 1,
    type: parseInt(row.type, 10) || 1,
    adCount: parseInt(row.adCount, 10) || 0,
    buyLimit: parseInt(row.buyCount, 10) || 1,
  };
}

function ensureShop() {
  let shop = PlayerData.getShopState();
  if (!shop || shop.date !== todayKey()) {
    shop = buildDailyShop();
    PlayerData.setShopState(shop);
  }
  return shop;
}

function refreshShop(useFree) {
  if (useFree) {
    const raw = PlayerData.getRaw();
    raw.freeShopRefresh = (raw.freeShopRefresh || 0) + 1;
  }
  const shop = buildDailyShop();
  PlayerData.setShopState(shop);
  return shop;
}

function slotCost(slot) {
  if (!slot.cost.length) return [];
  return slot.cost.map((c) => ({
    propId: c.propId,
    count: Math.max(1, Math.floor(c.count * slot.discount)),
  }));
}

function resolveGrantCount(slot) {
  let count = slot.count;
  // 动态金币：todayShop.goldxiyoudu + dragonconfig.baseGoldNum
  if (
    slot.propId === Config.PROP.GOLD &&
    Config.isOpenGoldChange() &&
    slot.row &&
    slot.row.goldxiyoudu
  ) {
    count = Config.getDynamicGold(PlayerData.getPlayerLevel(), slot.row.goldxiyoudu);
  }
  return count;
}

function buySlot(index) {
  const shop = ensureShop();
  const slot = shop.slots[index];
  if (!slot) return { ok: false, msg: '无效商品' };
  const bought = shop.buys[index] || 0;
  if (slot.buyLimit > 0 && bought >= slot.buyLimit) return { ok: false, msg: '已达限购' };

  if (slot.type === 3) {
    const cost = slotCost(slot);
    if (cost.length && !PlayerData.pay(cost)) return { ok: false, msg: '钻石不足' };
    PlayerData.addProp(slot.propId, resolveGrantCount(slot));
    shop.buys[index] = bought + 1;
    PlayerData.setShopState(shop);
    return { ok: true };
  }

  const cost = slotCost(slot);
  if (cost.length) {
    if (!PlayerData.pay(cost)) return { ok: false, msg: '货币不足' };
  }
  PlayerData.addProp(slot.propId, resolveGrantCount(slot));
  shop.buys[index] = bought + 1;
  PlayerData.setShopState(shop);
  return { ok: true };
}

function adClaimSlot(index) {
  const shop = ensureShop();
  const slot = shop.slots[index];
  if (!slot || !slot.adCount) return { ok: false, msg: '不支持广告' };
  const claims = shop.adClaims[index] || 0;
  if (claims >= slot.adCount) return { ok: false, msg: '次数用尽' };
  shop.adClaims[index] = claims + 1;
  PlayerData.addProp(slot.propId, resolveGrantCount(slot));
  PlayerData.setShopState(shop);
  return { ok: true, msg: '观看广告成功(模拟)' };
}

function getGoldPacks() {
  return Config.getTodayShopTable().filter((r) => String(r.type) === '3');
}

module.exports = {
  ensureShop,
  refreshShop,
  buySlot,
  adClaimSlot,
  slotCost,
  getGoldPacks,
};