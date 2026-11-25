const Config = require('./Config.js');

const SAVE_KEY = 'fightAgain_save';

const defaultSave = () => ({
  props: {
    1001: 2000,
    1002: 100,
    1003: 30,
    1004: 0,
    1: 50,
    1005: 5,
    3001: 20,
  },
  upgradeLevels: { 1: 0, 2: 0, 3: 0 },
  weapons: {
    1: { level: 5, unlocked: true },
  },
  equipped: ['1'],
  // level 5 药丸：addAtk 累加 20*5=100% → 与 weaponlevel 前 5 级一致
  chapterMax: 1,
  clears: {},
  // 章节进度宝箱领取：`${chapter}_${diff}` -> [0/1,0/1,0/1]
  chapterBoxes: {},
  // 关卡砍段进度 levelInfo[chapter].levelpro[diff] = 已砍段数（对齐 GetLevelPro）
  levelInfo: {},
  // 每日扫荡：免费3 + 广告10（对齐 Module_Fighting）
  dayKey: '',
  saoDangCount: 0,
  adSaoDangCount: 0,
  staminaUpdatedAt: Date.now(),
  collectibles: {},
  shop: null,
  freeShopRefresh: 0,
});

const FREE_SAO = 3;
const AD_SAO = 10;

function todayKey() {
  const d = new Date();
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
}

function ensureDayReset() {
  const k = todayKey();
  if (data.dayKey !== k) {
    data.dayKey = k;
    data.saoDangCount = 0;
    data.adSaoDangCount = 0;
    save();
  }
}

let data = defaultSave();
let wxRef = null;

function getWx() {
  if (wxRef) return wxRef;
  if (typeof wx !== 'undefined') return wx;
  return null;
}

function init(wx) {
  wxRef = wx || getWx();
  load();
  if (!data.chapterBoxes) data.chapterBoxes = {};
  if (!data.levelInfo) data.levelInfo = {};
  ensureDayReset();
  tickStamina();
}

function load() {
  const wxApi = getWx();
  try {
    if (wxApi && wxApi.getStorageSync) {
      const raw = wxApi.getStorageSync(SAVE_KEY);
      if (raw && typeof raw === 'object') {
        data = Object.assign(defaultSave(), raw);
        data.props = Object.assign(defaultSave().props, raw.props || {});
        data.weapons = Object.assign(defaultSave().weapons, raw.weapons || {});
        data.upgradeLevels = Object.assign(defaultSave().upgradeLevels, raw.upgradeLevels || {});
      }
    }
  } catch (e) {
    data = defaultSave();
  }
}

function save() {
  const wxApi = getWx();
  data.staminaUpdatedAt = data.staminaUpdatedAt || Date.now();
  try {
    if (wxApi && wxApi.setStorageSync) {
      wxApi.setStorageSync(SAVE_KEY, data);
    }
  } catch (e) {
    /* memory fallback */
  }
}

function getProp(propId) {
  return data.props[propId] || 0;
}

function addProp(propId, delta) {
  data.props[propId] = Math.max(0, (data.props[propId] || 0) + delta);
  save();
}

function canAfford(costPairs) {
  return costPairs.every((c) => getProp(c.propId) >= c.count);
}

function pay(costPairs) {
  if (!canAfford(costPairs)) return false;
  costPairs.forEach((c) => addProp(c.propId, -c.count));
  return true;
}

function grantAwards(awards) {
  awards.forEach((a) => addProp(a.propId, a.count));
}

function getStaminaCap() {
  let cap = 30;
  const attrs = computeAttributes();
  cap += attrs.staminaCapBonus || 0;
  return cap;
}

function tickStamina() {
  const minutes = parseFloat(Config.getConfig('addPowerTime', '20')) || 20;
  const msPer = minutes * 60 * 1000;
  const now = Date.now();
  const last = data.staminaUpdatedAt || now;
  const cap = getStaminaCap();
  let cur = getProp(Config.PROP.STAMINA);
  if (cur >= cap) {
    data.staminaUpdatedAt = now;
    save();
    return;
  }
  const gained = Math.floor((now - last) / msPer);
  if (gained > 0) {
    cur = Math.min(cap, cur + gained);
    data.props[Config.PROP.STAMINA] = cur;
    data.staminaUpdatedAt = last + gained * msPer;
    save();
  }
}

function computeAttributes() {
  const atkBase = Config.getAttributeBase('1');
  const critDmgBase = Config.getAttributeBase('3');

  let atkBonus = 0;
  let critBonus = 0;
  let critDmgBonus = 0;
  let staminaCapBonus = 0;

  const lv1 = data.upgradeLevels[1] || 0;
  const lv2 = data.upgradeLevels[2] || 0;
  const lv3 = data.upgradeLevels[3] || 0;

  for (let i = 1; i <= lv1; i++) {
    const row = Config.getUpgradeRow(1, i);
    if (row) atkBonus += parseFloat(row.addValue) || 0;
  }
  for (let i = 1; i <= lv2; i++) {
    const row = Config.getUpgradeRow(2, i);
    if (row) critBonus += parseFloat(row.addValue) || 0;
  }
  for (let i = 1; i <= lv3; i++) {
    const row = Config.getUpgradeRow(3, i);
    if (row) critDmgBonus += parseFloat(row.addValue) || 0;
  }

  Object.keys(data.collectibles || {}).forEach((cid) => {
    const clv = data.collectibles[cid] || 0;
    const rows = Config.getCollectibleLevels(cid);
    for (let i = 0; i < clv && i < rows.length; i++) {
      const row = rows[i];
      const ids = (row.attributeIds || '').split(',').map((s) => s.trim());
      const vals = (row.attributeValues || '').split(',').map((s) => parseFloat(s.trim()) || 0);
      ids.forEach((aid, idx) => {
        const v = vals[idx] || 0;
        if (aid === '1') atkBonus += v;
        if (aid === '3') critBonus += v;
        if (aid === '4') critDmgBonus += v;
        if (aid === '10') staminaCapBonus += v;
      });
    }
  });

  let weaponAtk = 0;
  (data.equipped || []).forEach((wid) => {
    const w = data.weapons[wid];
    if (!w) return;
    for (let lv = 1; lv <= (w.level || 0); lv++) {
      const row = Config.getWeaponLevelRow(wid, lv);
      if (row) weaponAtk += parseFloat(row.addAtk) || 0;
    }
  });

  return {
    attack: atkBase + atkBonus,
    critChance: critBonus,
    critDamage: critDmgBase + critDmgBonus * 100,
    weaponAtk,
    staminaCapBonus,
    playerAtkTotal: atkBase + atkBonus + weaponAtk,
  };
}

function getUpgradeLevel(type) {
  return data.upgradeLevels[type] || 0;
}

function tryUpgrade(type) {
  const cur = getUpgradeLevel(type);
  const next = cur + 1;
  const row = Config.getUpgradeRow(type, next);
  if (!row) return { ok: false, msg: '已满级' };
  const cost = [{ propId: parseInt(row.richType, 10), count: parseInt(row.richNum, 10) }];
  if (!pay(cost)) return { ok: false, msg: '金币不足' };
  data.upgradeLevels[type] = next;
  save();
  return { ok: true };
}

function getWeapon(weaponId) {
  return data.weapons[String(weaponId)] || { level: 0, unlocked: false };
}

function tryWeaponLevel(weaponId) {
  const wid = String(weaponId);
  let w = getWeapon(wid);
  // 拥有对应碎片即可解锁并升级（与原作仓库逻辑一致）
  if (!w.unlocked && w.level <= 0) {
    const fragId = parseInt(wid, 10);
    if (getProp(fragId) <= 0 && !data.weapons[wid]) {
      return { ok: false, msg: '未解锁' };
    }
    data.weapons[wid] = { level: 0, unlocked: true };
    w = data.weapons[wid];
  }
  const next = (w.level || 0) + 1;
  const row = Config.getWeaponLevelRow(wid, next);
  if (!row) return { ok: false, msg: '已满级' };
  const needProp = parseInt(row.needPropId, 10);
  const need = parseInt(row.shengjixiaohao, 10);
  if (getProp(needProp) < need) return { ok: false, msg: '碎片不足' };
  addProp(needProp, -need);
  data.weapons[wid].level = next;
  data.weapons[wid].unlocked = true;
  save();
  return { ok: true };
}

function unlockWeaponWithFragments(weaponId) {
  const needProp = parseInt(weaponId, 10);
  if (getProp(needProp) > 0) {
    if (!data.weapons[String(weaponId)]) {
      data.weapons[String(weaponId)] = { level: 0, unlocked: true };
      save();
    }
  }
}

function toggleEquip(weaponId) {
  const wid = String(weaponId);
  const w = getWeapon(wid);
  if (!w.unlocked && w.level <= 0) return;
  let eq = data.equipped || [];
  const idx = eq.indexOf(wid);
  if (idx >= 0) {
    eq.splice(idx, 1);
  } else {
    if (eq.length >= 6) eq.shift();
    eq.push(wid);
  }
  data.equipped = eq;
  save();
}

function isChapterCleared(chapter, diff) {
  return !!data.clears[`${chapter}_${diff}`];
}

function getLevelTotalCuts(chapter) {
  const lv = Config.getLevel(chapter);
  if (!lv) return 0;
  const ids = String(lv.dragonId || '')
    .split(',')
    .map((s) => parseInt(s, 10))
    .filter((n) => n > 0);
  let total = 0;
  ids.forEach((id) => {
    const info = Config.getDragonInfo(id);
    if (!info) return;
    const all = parseFloat(info.allbody) || 0;
    const cut = parseFloat(info.cutbody) || 1;
    total += all / cut;
  });
  return total;
}

/** 原作 getLevelPro：已砍段数 */
function getLevelPro(chapter, diff) {
  const info = data.levelInfo[String(chapter)];
  if (!info || !info.levelpro) return 0;
  return info.levelpro[diff] || 0;
}

/**
 * 原作 GetLevelProForHall：
 * raw==total ? 100 : (raw/total)*100
 */
function getLevelProForHall(chapter, diff) {
  if (isChapterCleared(chapter, diff)) return 100;
  const total = getLevelTotalCuts(chapter);
  if (!total) return 0;
  const raw = getLevelPro(chapter, diff);
  if (raw >= total) return 100;
  return (raw / total) * 100;
}

function setLevelPro(chapter, diff, cuts) {
  const key = String(chapter);
  if (!data.levelInfo[key]) data.levelInfo[key] = { levelpro: [0, 0, 0] };
  if (!data.levelInfo[key].levelpro) data.levelInfo[key].levelpro = [0, 0, 0];
  data.levelInfo[key].levelpro[diff] = Math.max(0, cuts | 0);
  save();
}

function markChapterClear(chapter, diff) {
  const key = `${chapter}_${diff}`;
  data.clears[key] = true;
  // 通关时进度拉满
  const total = getLevelTotalCuts(chapter);
  if (total > 0) setLevelPro(chapter, diff, total);
  else {
    const k = String(chapter);
    if (!data.levelInfo[k]) data.levelInfo[k] = { levelpro: [0, 0, 0] };
    data.levelInfo[k].levelpro[diff] = data.levelInfo[k].levelpro[diff] || 1;
  }
  if (chapter >= data.chapterMax) {
    data.chapterMax = chapter + 1;
  }
  save();
}

function canPlayChapter(chapter) {
  return chapter <= data.chapterMax;
}

function getZhanLi() {
  // 原作 GetZhanLi：以角色攻击与武器加成为主；此处用 playerAtkTotal 对齐展示量级
  const a = computeAttributes();
  return Math.floor((a.playerAtkTotal || 0) * 10);
}

function tryStartFight(chapter, diff) {
  tickStamina();
  const lv = Config.getLevel(chapter);
  if (!lv) return { ok: false, msg: '关卡不存在' };
  if (!canPlayChapter(chapter)) return { ok: false, msg: '章节未解锁' };
  const hardUnlock = Config.getModuleUnlockChapter('KunNanGame');
  const hellUnlock = Config.getModuleUnlockChapter('DiYuGame');
  // 难度按账号进度解锁，解锁后可打任意已通关章节的对应难度
  if (diff === 1 && (data.chapterMax || 1) < hardUnlock) {
    return { ok: false, msg: '通关第' + hardUnlock + '章解锁困难' };
  }
  if (diff === 2 && (data.chapterMax || 1) < hellUnlock) {
    return { ok: false, msg: '通关第' + hellUnlock + '章解锁地狱' };
  }
  const need = parseInt(lv.needtili, 10) || 3;
  if (getProp(Config.PROP.STAMINA) < need) return { ok: false, msg: '体力不足' };
  addProp(Config.PROP.STAMINA, -need);
  return { ok: true, level: lv };
}

function getSaoDangLeft() {
  ensureDayReset();
  const used = (data.saoDangCount || 0) + (data.adSaoDangCount || 0);
  return Math.max(0, FREE_SAO + AD_SAO - used);
}

function sweepChapter(chapter, diff) {
  ensureDayReset();
  if (!isChapterCleared(chapter, diff)) return { ok: false, msg: '通关关卡后可扫荡' };
  const lv = Config.getLevel(chapter);
  if (!lv) return { ok: false, msg: '关卡不存在' };
  if (getSaoDangLeft() <= 0) return { ok: false, msg: '今日已达上限' };
  const need = parseInt(lv.needtili, 10) || 3;
  tickStamina();
  if (getProp(Config.PROP.STAMINA) < need) return { ok: false, msg: '体力不足' };
  addProp(Config.PROP.STAMINA, -need);
  if ((data.saoDangCount || 0) < FREE_SAO) data.saoDangCount = (data.saoDangCount || 0) + 1;
  else data.adSaoDangCount = (data.adSaoDangCount || 0) + 1;
  grantAwards(Config.getLevelAwards(lv, diff));
  save();
  return { ok: true, msg: '扫荡完成' };
}

function getChapterBoxClaimed(chapter, diff) {
  const key = `${chapter}_${diff}`;
  const arr = data.chapterBoxes[key];
  return arr && arr.length === 3 ? arr.slice() : [0, 0, 0];
}

function claimChapterBox(chapter, diff, boxIndex, awards) {
  const key = `${chapter}_${diff}`;
  if (!data.chapterBoxes[key]) data.chapterBoxes[key] = [0, 0, 0];
  if (data.chapterBoxes[key][boxIndex]) return { ok: false, msg: '已领取' };
  data.chapterBoxes[key][boxIndex] = 1;
  if (awards && awards.length) grantAwards(awards);
  save();
  return { ok: true };
}

function tryCollectibleUpgrade(collectId) {
  const cur = data.collectibles[String(collectId)] || 0;
  const rows = Config.getCollectibleLevels(collectId);
  const row = rows[cur];
  if (!row) return { ok: false, msg: '已满级' };
  const needProp = parseInt(row.needPropId, 10);
  const need = parseInt(row.shengjixiaohao, 10);
  if (getProp(needProp) < need) return { ok: false, msg: '钥匙不足' };
  addProp(needProp, -need);
  data.collectibles[String(collectId)] = cur + 1;
  save();
  return { ok: true };
}

function getShopState() {
  return data.shop;
}

function setShopState(shop) {
  data.shop = shop;
  save();
}

function getRaw() {
  return data;
}

module.exports = {
  SAVE_KEY,
  init,
  load,
  save,
  getProp,
  addProp,
  canAfford,
  pay,
  grantAwards,
  getStaminaCap,
  tickStamina,
  computeAttributes,
  getUpgradeLevel,
  tryUpgrade,
  getWeapon,
  tryWeaponLevel,
  unlockWeaponWithFragments,
  toggleEquip,
  isChapterCleared,
  markChapterClear,
  canPlayChapter,
  tryStartFight,
  sweepChapter,
  tryCollectibleUpgrade,
  getShopState,
  setShopState,
  getRaw,
  getZhanLi,
  getSaoDangLeft,
  getChapterBoxClaimed,
  claimChapterBox,
  getLevelPro,
  getLevelProForHall,
  getLevelTotalCuts,
  setLevelPro,
  FREE_SAO,
  AD_SAO,
};