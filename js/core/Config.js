const tables = require('../data/index.js');

const PROP = {
  GOLD: 1001,
  DIAMOND: 1002,
  STAMINA: 1003,
  AD_SKIP: 1004,
};

const DIFF = { NORMAL: 0, HARD: 1, HELL: 2 };
const DIFF_HP_KEY = ['dragonhp', 'dragonhpkunnan', 'dragonhpdiyu'];
const DIFF_AWARD_KEY = ['levelaward', 'levelaward2', 'levelaward3'];

let inited = false;
const configMap = {};
const levelById = {};
const dragonInfoById = {};
const skillById = {};
const weaponLevelsByWeapon = {};
const upgradeByTypeLevel = {};
const propById = {};
const collectiblesById = {};
const collectLevelRows = {};
const words = [];

function num(v, def) {
  if (v === undefined || v === null || v === '') return def;
  const n = parseFloat(v);
  return Number.isFinite(n) ? n : def;
}

function parseAwards(str) {
  if (!str || typeof str !== 'string') return [];
  return str
    .split(';')
    .map((s) => s.trim())
    .filter(Boolean)
    .map((pair) => {
      const [pid, cnt] = pair.split(',');
      return { propId: parseInt(pid, 10), count: parseInt(cnt, 10) || 0 };
    });
}

function parseCsvNums(str) {
  if (!str) return [];
  return String(str)
    .split(',')
    .map((s) => parseFloat(s.trim()))
    .filter((n) => Number.isFinite(n));
}

function init() {
  if (inited) return;
  inited = true;

  (tables.dragonconfig || []).forEach((row) => {
    configMap[row.configkey] = row.value !== '' ? row.value : row.stringvalue || row.arrayvalue;
  });

  (tables.dragonlevel || []).forEach((row) => {
    levelById[row.id] = row;
  });

  (tables.dragoninfo || []).forEach((row) => {
    dragonInfoById[row.id] = row;
  });

  (tables.dragonskill || []).forEach((row) => {
    skillById[row.id] = row;
  });

  (tables.gameProp || []).forEach((row) => {
    propById[row.id] = row;
  });

  (tables.weaponlevel || []).forEach((row) => {
    const wid = row.weaponId;
    if (!weaponLevelsByWeapon[wid]) weaponLevelsByWeapon[wid] = [];
    weaponLevelsByWeapon[wid].push(row);
  });
  Object.keys(weaponLevelsByWeapon).forEach((wid) => {
    weaponLevelsByWeapon[wid].sort((a, b) => num(a.id, 0) - num(b.id, 0));
  });

  (tables.player_Uplevel || []).forEach((row) => {
    const t = row.type;
    if (!upgradeByTypeLevel[t]) upgradeByTypeLevel[t] = [];
    upgradeByTypeLevel[t].push(row);
  });
  Object.keys(upgradeByTypeLevel).forEach((t) => {
    upgradeByTypeLevel[t].sort((a, b) => num(a.id, 0) - num(b.id, 0));
  });

  (tables.collectibles || []).forEach((row) => {
    collectiblesById[row.id] = row;
  });

  (tables.collectibleslevel || []).forEach((row) => {
    const cid = row.collectiblesId;
    if (!collectLevelRows[cid]) collectLevelRows[cid] = [];
    collectLevelRows[cid].push(row);
  });
  Object.keys(collectLevelRows).forEach((cid) => {
    collectLevelRows[cid].sort((a, b) => num(a.id, 0) - num(b.id, 0));
  });

  words.push(...(tables.dragonword || []));
}

function getConfig(key, def) {
  init();
  if (configMap[key] === undefined) return def;
  return configMap[key];
}

function getLevel(chapterId) {
  init();
  return levelById[String(chapterId)];
}

function getDragonInfo(jsonId) {
  init();
  return dragonInfoById[String(jsonId)];
}

function getSkill(skillId) {
  init();
  return skillById[String(skillId)];
}

function getWeaponLevels(weaponId) {
  init();
  return weaponLevelsByWeapon[String(weaponId)] || [];
}

function getWeaponLevelRow(weaponId, level) {
  const rows = getWeaponLevels(weaponId);
  if (level <= 0) return null;
  return rows[level - 1] || rows[rows.length - 1] || null;
}

function getUpgradeRow(type, level) {
  init();
  const rows = upgradeByTypeLevel[String(type)] || [];
  if (level <= 0) return null;
  return rows[level - 1] || null;
}

function getMaxUpgradeLevel(type) {
  init();
  return (upgradeByTypeLevel[String(type)] || []).length;
}

function getAttributeBase(attrId) {
  init();
  const row = (tables.attributeBase || []).find((r) => r.id === String(attrId));
  return row ? num(row.value, 0) : 0;
}

function getPropName(propId) {
  init();
  const p = propById[String(propId)];
  return p ? p.name : '道具' + propId;
}

function getChapterCount() {
  init();
  // 主线章：id < 1001（万圣节副本），与 Module_Fighting 一致
  let max = 0;
  Object.keys(levelById).forEach((id) => {
    const n = parseInt(id, 10);
    if (n < 1001 && n > max) max = n;
  });
  return max || Object.keys(levelById).length;
}

function getDifficultyHpMult(levelRow, diff) {
  const key = DIFF_HP_KEY[diff] || 'dragonhp';
  return num(levelRow[key], 1);
}

function getLevelAwards(levelRow, diff) {
  const key = DIFF_AWARD_KEY[diff] || 'levelaward';
  return parseAwards(levelRow[key]);
}

function getModuleUnlockChapter(viewKey) {
  init();
  const row = (tables.module_unlock || []).find((r) => r.viewName === viewKey);
  return row ? parseInt(row.unlock, 10) : 999;
}

function getTodayShopTable() {
  init();
  return tables.todayShop || [];
}

/**
 * 对齐 Logic_BuffControl.getRandomWords：按难度权重抽 count 个不重复词条。
 * highQuality>0 时提高高品质权重（刷新后）。
 */
function getRandomWords(count, difficulty, highQuality) {
  init();
  const weightKey = difficulty === 1 ? 'weigthkunnan' : difficulty === 2 ? 'weigthdiyu' : 'weigth';
  const pool = words.filter((w) => num(w[weightKey], 0) > 0).slice();
  const hq = highQuality || 0;
  const picks = [];
  const n = count || 3;
  for (let i = 0; i < n && pool.length; i++) {
    let total = 0;
    const weights = pool.map((w) => {
      let wt = num(w[weightKey], 1);
      const q = num(w.quality, 1);
      if (hq > 0 && q >= 3) wt *= 1 + hq * 0.35;
      if (hq > 1 && q >= 4) wt *= 1.25;
      total += wt;
      return wt;
    });
    let r = Math.random() * total;
    let idx = 0;
    for (let j = 0; j < pool.length; j++) {
      r -= weights[j];
      if (r <= 0) {
        idx = j;
        break;
      }
    }
    picks.push(pool[idx]);
    pool.splice(idx, 1);
  }
  return picks;
}

module.exports = {
  PROP,
  DIFF,
  init,
  parseAwards,
  parseCsvNums,
  getConfig,
  getLevel,
  getDragonInfo,
  getSkill,
  getWeaponLevels,
  getWeaponLevelRow,
  getUpgradeRow,
  getMaxUpgradeLevel,
  getAttributeBase,
  getPropName,
  getChapterCount,
  getDifficultyHpMult,
  getLevelAwards,
  getModuleUnlockChapter,
  getTodayShopTable,
  getRandomWords,
  getCollectible(id) {
    init();
    return collectiblesById[String(id)];
  },
  getCollectibleLevels(id) {
    init();
    return collectLevelRows[String(id)] || [];
  },
  tables,
};