const tables = require('../data/index.js');

const PROP = {
  GOLD: 1001,
  DIAMOND: 1002,
  STAMINA: 1003,
  AD_SKIP: 1004,
  BLUE_KEY: 1005,
  RED_KEY: 1006,
  GREEN_BOX: 2006,
  BLUE_BOX: 2007,
  PURPLE_BOX: 2008,
  ORANGE_BOX: 2009,
  RED_BOX: 2010,
};

/** 对齐 Const_Common 默认值；dragonconfig 有同名 key 时覆盖 */
const CONST = {
  maxPower: 30,
  ptBoxPrice: 30,
  gjBoxPrice: 200,
  freeSaoDangCount: 3,
  videoSaoDangTime: 10,
  baseGoldNum: 100,
  goldLevelNum: 5,
  addBoxTimes: [3, 3, 3, 5, 5, 5, 10, 10, 10, 15, 15, 15, 30],
  addBoxWeight: [10, 0, 0, 0, 0],
  maxBoxTime: 12,
  hangBoxProps: [2006, 2007, 2008, 2009, 2010],
};

const DIFF = { NORMAL: 0, HARD: 1, HELL: 2 };
const DIFF_HP_KEY = ['dragonhp', 'dragonhpkunnan', 'dragonhpdiyu'];
const DIFF_AWARD_KEY = ['levelaward', 'levelaward2', 'levelaward3'];

let inited = false;
const configMap = {};
const levelById = {};
const dragonInfoById = {};
const skillById = {};
const bulletById = {};
const buffById = {};
const weaponLevelsByWeapon = {};
/** 仓库/开战装备槽上限（对齐原作 dressUp 约 6） */
const MAX_EQUIP_SLOTS = 6;
const upgradeByTypeLevel = {};
const propById = {};
const collectiblesById = {};
const collectLevelRows = {};
const words = [];
const attributeBaseById = {};
const attributeBaseByType = {};
const propsByTypeQuality = {};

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

/** 对齐 ExcelUtil.stringToItem：key,value[,weight] */
function parseItemData(str) {
  if (!str || typeof str !== 'string') return null;
  const parts = String(str)
    .split(',')
    .map((s) => s.trim())
    .filter((s) => s !== '');
  if (parts.length < 2) return null;
  const item = { key: parseFloat(parts[0]), value: parseFloat(parts[1]) };
  if (parts.length > 2) item.weight = parseFloat(parts[2]);
  return item;
}

function parseItemDataArr(str) {
  if (!str || typeof str !== 'string') return [];
  return String(str)
    .split(';')
    .map((s) => s.trim())
    .filter(Boolean)
    .map(parseItemData)
    .filter(Boolean);
}

function parseCsvNums(str) {
  if (!str) return [];
  return String(str)
    .split(',')
    .map((s) => parseFloat(s.trim()))
    .filter((n) => Number.isFinite(n));
}

function weightedIndex(weights) {
  let total = 0;
  weights.forEach((w) => {
    total += w || 0;
  });
  if (total <= 0) return 0;
  let r = Math.random() * total;
  for (let i = 0; i < weights.length; i++) {
    r -= weights[i] || 0;
    if (r <= 0) return i;
  }
  return weights.length - 1;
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

  (tables.dragonbullet || []).forEach((row) => {
    bulletById[row.id] = row;
  });

  (tables.dragonbuff || []).forEach((row) => {
    buffById[row.id] = row;
  });

  (tables.attributeBase || []).forEach((row) => {
    attributeBaseById[row.id] = row;
    const t = String(row.type);
    if (!attributeBaseByType[t]) attributeBaseByType[t] = [];
    attributeBaseByType[t].push(row);
  });

  (tables.gameProp || []).forEach((row) => {
    propById[row.id] = row;
    const t = String(row.type || '');
    const q = String(row.quality || '1');
    if (!propsByTypeQuality[t]) propsByTypeQuality[t] = {};
    if (!propsByTypeQuality[t][q]) propsByTypeQuality[t][q] = [];
    propsByTypeQuality[t][q].push(row);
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

  // 藏品页签原作数据源是 dragonchangpin（非旧表 collectibles）
  (tables.dragonchangpin || []).forEach((row) => {
    const item = Object.assign({}, row);
    if (!item.goodsname) item.goodsname = item.name || '';
    collectiblesById[String(item.id)] = item;
  });
  // 旧表仅作缺省兜底，不覆盖 changpin
  (tables.collectibles || []).forEach((row) => {
    const id = String(row.id);
    if (!collectiblesById[id]) collectiblesById[id] = row;
  });

  (tables.collectibleslevel || []).forEach((row) => {
    const cid = String(row.collectiblesId);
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
  if (configMap[key] !== undefined && configMap[key] !== '') return configMap[key];
  if (CONST[key] !== undefined) return CONST[key];
  return def;
}

function getConfigNum(key, def) {
  return num(getConfig(key, def), def);
}

function getConfigCsvNums(key, fallbackArr) {
  const raw = getConfig(key, null);
  if (raw === null || raw === undefined || raw === '') return fallbackArr.slice();
  if (Array.isArray(raw)) return raw.map((n) => num(n, 0));
  const parsed = parseCsvNums(raw);
  return parsed.length ? parsed : fallbackArr.slice();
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

/** 仓库可展示的副武器（isshow != -1），按 id 排序 */
function getAllWeapons() {
  init();
  return Object.keys(skillById)
    .map((id) => skillById[id])
    .filter((sk) => sk && String(sk.isshow) !== '-1')
    .sort((a, b) => num(a.id, 0) - num(b.id, 0));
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

/**
 * 仓库详情用武器专属词条（对齐 UI_EquipInfo.ShowCiTiao）：
 * weaponId 匹配且 jiesuo > 0，按解锁等级排序。
 */
function getWeaponCitiao(weaponId) {
  init();
  const wid = String(weaponId);
  return words
    .filter((w) => String(w.weaponId) === wid && num(w.jiesuo, 0) > 0)
    .sort((a, b) => num(a.jiesuo, 0) - num(b.jiesuo, 0));
}

function getUpgradeRows(type) {
  init();
  return upgradeByTypeLevel[String(type)] || [];
}

function getUpgradeRow(type, level) {
  const rows = getUpgradeRows(type);
  if (level <= 0) return null;
  return rows[level - 1] || null;
}

/** 当前进阶解锁到 dengjie <= jieJi+1 的可升级级数 */
function getMaxUpgradeLevel(type, jieJi) {
  init();
  const jie = jieJi === undefined || jieJi === null ? 99 : jieJi;
  const maxDeng = jie + 1;
  const rows = getUpgradeRows(type);
  let n = 0;
  for (let i = 0; i < rows.length; i++) {
    if (num(rows[i].dengjie, 1) <= maxDeng) n++;
    else break;
  }
  return n;
}

/** 对齐 Module_UpLevel.GetMaxLevelByJieDuan：所有轨道 dengjie<=jieJi+1 的行数之和 */
function countUplevelRowsThroughDengjie(maxDengjie) {
  init();
  let n = 0;
  Object.keys(upgradeByTypeLevel).forEach((t) => {
    (upgradeByTypeLevel[t] || []).forEach((row) => {
      if (num(row.dengjie, 1) <= maxDengjie) n++;
    });
  });
  return n;
}

/** 动态金币：floor((baseGoldNum + floor(lv/goldLevelNum)*goldLevelNum) * goldxiyoudu) */
function getDynamicGold(playerLevel, goldxiyoudu) {
  const base = getConfigNum('baseGoldNum', CONST.baseGoldNum);
  const step = getConfigNum('goldLevelNum', CONST.goldLevelNum);
  const lv = Math.max(0, playerLevel | 0);
  let bonus = Math.floor(lv / step) * step;
  const mul = num(goldxiyoudu, 1);
  return Math.floor((base + bonus) * mul);
}

function isOpenGoldChange() {
  return getConfigNum('isOpenGoldChange', 0) === 1;
}

function getShopBoxPrices() {
  return {
    pt: getConfigNum('ptBoxPrice', CONST.ptBoxPrice),
    gj: getConfigNum('gjBoxPrice', CONST.gjBoxPrice),
  };
}

function getSaoDangLimits() {
  return {
    free: getConfigNum('freeSaoDangCount', CONST.freeSaoDangCount),
    video: getConfigNum('videoSaoDangTime', CONST.videoSaoDangTime),
  };
}

function getHangBoxSchedule() {
  let timesMin = getConfigCsvNums('addBoxTime', []);
  if (!timesMin.length) timesMin = getConfigCsvNums('addBoxTimes', CONST.addBoxTimes);
  return {
    timesMin,
    weights: getConfigCsvNums('addBoxWeight', CONST.addBoxWeight),
    maxHours: getConfigNum('maxBoxTime', CONST.maxBoxTime),
    boxProps: CONST.hangBoxProps.slice(),
  };
}

function getLevelUpReward(id) {
  init();
  return (tables.levelUpReward || []).find((r) => String(r.id) === String(id)) || null;
}

function getSecretGiftConfig() {
  init();
  return (tables.secretGiftConfig || [])[0] || null;
}

function getGoldBoxConfig() {
  init();
  return (tables.goldBoxConfig || [])[0] || null;
}

/** 按品质取已解锁且 isshow!=-1 的武器技能（商店开箱用） */
function getUnlockedSkillsByQuality(unlockedIds) {
  init();
  const set = {};
  (unlockedIds || []).forEach((id) => {
    set[String(id)] = true;
  });
  const byQ = [[], [], [], [], []];
  Object.keys(skillById).forEach((id) => {
    const sk = skillById[id];
    if (!sk) return;
    if (String(sk.isshow) === '-1') return;
    if (!set[String(id)]) return;
    const q = Math.max(1, Math.floor(num(sk.quality, 1)));
    while (byQ.length < q) byQ.push([]);
    byQ[q - 1].push(sk);
  });
  return byQ;
}

/** type=4 藏品碎片按品质池 */
function getCollectFragPoolByQuality() {
  init();
  const byType = propsByTypeQuality['4'] || {};
  const byQ = [[], [], [], [], []];
  Object.keys(byType).forEach((q) => {
    const qi = Math.max(1, parseInt(q, 10) || 1);
    while (byQ.length < qi) byQ.push([]);
    byQ[qi - 1] = byType[q].slice();
  });
  return byQ;
}

function pickWeightedItem(items) {
  if (!items || !items.length) return null;
  const weights = items.map((it) => num(it.weight, num(it.value, 1)));
  return items[weightedIndex(weights)];
}

function getAttributeBase(attrId) {
  init();
  const row = attributeBaseById[String(attrId)] || (tables.attributeBase || []).find((r) => r.id === String(attrId));
  return row ? num(row.value, 0) : 0;
}

/** 按 attributeBase.type 取值（对齐 HallManager 初始化） */
function getAttributeBaseByType(typeId) {
  init();
  const rows = attributeBaseByType[String(typeId)] || [];
  return rows.reduce((s, r) => s + num(r.value, 0), 0);
}

function getBullet(bulletId) {
  init();
  return bulletById[String(bulletId)] || null;
}

/** 技能 attackstate 首个弹道 id（对齐 BaseSkill.initBullets） */
function getSkillPrimaryBulletId(skill) {
  if (!skill) return '1';
  const raw = skill.attackstate || skill.attackState || '1';
  const first = String(raw).split(',')[0].trim();
  return first || '1';
}

/** 技能全部弹道 id */
function getSkillBulletIds(skill) {
  if (!skill) return ['1'];
  const raw = skill.attackstate || skill.attackState || '1';
  const ids = String(raw)
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  return ids.length ? ids : ['1'];
}

function getBuff(buffId) {
  init();
  return buffById[String(buffId)] || null;
}

/**
 * dragoninfo.boxinfo / boxinfo2 段索引 → 局内 boxType
 * 原作：1无 2词条 3武器 4高级词条；局内存 0/2/3/4
 */
function resolveSegmentBoxType(info, segmentIndex, difficulty) {
  const hell = (difficulty | 0) >= 2;
  const csv = hell ? info && info.boxinfo2 : info && info.boxinfo;
  const arr = parseCsvNums(csv || '');
  const raw = arr[segmentIndex] | 0;
  if (raw === 2 || raw === 3 || raw === 4) return raw;
  return 0;
}

/**
 * 难度 HP 系数：简单 dragonhp / 困难 dragonhpkunnan / 地狱 dragonhpdiyu
 * 对齐 DragonNewFenDun.init：
 *   a = level.dragonhp | dragonhpkunnan | dragonhpdiyu
 *   fenduanHp = dragoninfo.hp[i] * a
 */
function getDifficultyHpMult(levelRow, diff) {
  const d = diff | 0;
  const key = DIFF_HP_KEY[d] || 'dragonhp';
  return num(levelRow && levelRow[key], 1);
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
 * 对齐 HallManager.GetCiTiaoIsUnLock：
 * 必须已拥有该武器，且 weapon.level + 1 >= word.jiesuo
 */
function isWordUnlockedForWeapon(weaponId, word, weaponLevels) {
  const wid = String(weaponId);
  if (wid === '-1' || wid === '999') return true;
  if (!weaponLevels || weaponLevels[wid] == null) return false;
  const lv = weaponLevels[wid] | 0;
  return lv + 1 >= num(word && word.jiesuo, 0);
}

function countWordPicks(pickedIds, wordId) {
  const id = String(wordId);
  let n = 0;
  (pickedIds || []).forEach((x) => {
    if (String(x) === id) n++;
  });
  return n;
}

/**
 * 对齐 Logic_BuffControl.getCiTiaoArray + getRandomWords：
 * - 武器词条：weaponId != -1，且局内已有该武器，且 GetCiTiaoIsUnLock
 * - 公共词条：weaponId == -1 可进池
 * - 必须先有对应武器才能抽到该武器增益
 * highQuality>0 时提高高品质权重（刷新后）。
 *
 * opts: { ownedWeaponIds, weaponLevels, pickedWordIds, bulletBoostOnly }
 */
function isBulletBoostWord(w) {
  const t = String((w && w.citiaobiaoti) || '');
  const d = String((w && w.citiaomiaoshu) || '').replace(/<[^>]+>/g, '');
  const s = t + d;
  // 数量/伤害/暴击/射速/穿透/弹道体型等 = 增强子弹
  return /数量|伤害|攻击|暴击|冷却|攻速|射速|穿透|子弹|弹道|体积|分裂|散射|速度|药丸|燃烧|冰冻|减速|中毒|易伤/.test(
    s
  );
}

function getRandomWords(count, difficulty, highQuality, opts) {
  init();
  const d = difficulty | 0;
  const weightKey = d === 1 ? 'weigthkunnan' : d === 2 ? 'weigthdiyu' : 'weigth';
  const hq = highQuality || 0;
  const owned = new Set((opts && opts.ownedWeaponIds ? opts.ownedWeaponIds : []).map(String));
  const weaponLevels = (opts && opts.weaponLevels) || {};
  const pickedIds = (opts && opts.pickedWordIds) || [];
  const bulletOnly = !!(opts && opts.bulletBoostOnly);

  const pool = words.filter((w) => {
    if (num(w[weightKey], 0) <= 0) return false;
    if (bulletOnly && !isBulletBoostWord(w)) return false;
    const wid = String(w.weaponId);
    // 公共增益
    if (wid === '-1') {
      // ok
    } else if (wid === '999') {
      // 特殊池，暂当公共
    } else {
      // 必须先有该武器（局内已装备/上阵）才能拿到对应增益
      if (!owned.has(wid)) return false;
      if (!isWordUnlockedForWeapon(wid, w, weaponLevels)) return false;
    }
    // citiaochuxian：-1 只能出一次；>0 为次数上限
    const appear = num(w.citiaochuxian, -1);
    const have = countWordPicks(pickedIds, w.id);
    if (appear === -1 && have > 0) return false;
    if (appear > 0 && have >= appear) return false;
    // citiaoshowif：前置词条（逗号分隔 id）
    const showIf = String(w.citiaoshowif || '').trim();
    if (showIf) {
      const need = showIf.split(',').map((s) => s.trim()).filter(Boolean);
      if (!need.every((id) => pickedIds.map(String).includes(id))) return false;
    }
    return true;
  });

  // 若没有任何可用词条（极端：无武器），不弹空卡
  if (!pool.length) return [];

  const picks = [];
  const n = count || 3;
  const bag = pool.slice();
  for (let i = 0; i < n && bag.length; i++) {
    let total = 0;
    const weights = bag.map((w) => {
      let wt = num(w[weightKey], 1);
      const q = num(w.quality, 1);
      if (hq > 0 && (q === 3 || q === 4)) wt *= 1 + hq * 0.35;
      if (hq > 1 && q >= 4) wt *= 1.25;
      total += wt;
      return wt;
    });
    if (total <= 0) break;
    let r = Math.random() * total;
    let idx = 0;
    for (let j = 0; j < bag.length; j++) {
      r -= weights[j];
      if (r <= 0) {
        idx = j;
        break;
      }
    }
    picks.push(bag[idx]);
    bag.splice(idx, 1);
  }
  return picks;
}

module.exports = {
  PROP,
  CONST,
  DIFF,
  init,
  parseAwards,
  parseItemData,
  parseItemDataArr,
  parseCsvNums,
  weightedIndex,
  getConfig,
  getConfigNum,
  getConfigCsvNums,
  getLevel,
  getDragonInfo,
  getSkill,
  getAllWeapons,
  getBuff,
  getSkillBulletIds,
  resolveSegmentBoxType,
  MAX_EQUIP_SLOTS,
  getWeaponLevels,
  getWeaponLevelRow,
  getWeaponCitiao,
  getUpgradeRows,
  getUpgradeRow,
  getMaxUpgradeLevel,
  countUplevelRowsThroughDengjie,
  getDynamicGold,
  isOpenGoldChange,
  getShopBoxPrices,
  getSaoDangLimits,
  getHangBoxSchedule,
  getLevelUpReward,
  getSecretGiftConfig,
  getGoldBoxConfig,
  getUnlockedSkillsByQuality,
  getCollectFragPoolByQuality,
  pickWeightedItem,
  getAttributeBase,
  getAttributeBaseByType,
  getBullet,
  getSkillPrimaryBulletId,
  getPropName,
  getChapterCount,
  getDifficultyHpMult,
  getLevelAwards,
  getModuleUnlockChapter,
  getTodayShopTable,
  getGuajiBox(level) {
    init();
    const rows = tables.guajibox || [];
    return rows.find((r) => String(r.boxlevel || r.id) === String(level)) || rows[0] || null;
  },
  getShopBoxLevel(level) {
    init();
    const rows = tables.shopBoxLevel || [];
    return rows.find((r) => String(r.level || r.id) === String(level)) || null;
  },
  getRandomWords,
  isWordUnlockedForWeapon,
  getCollectible(id) {
    init();
    return collectiblesById[String(id)];
  },
  getAllCollectibles() {
    init();
    return (tables.dragonchangpin || [])
      .slice()
      .sort((a, b) => num(a.id, 0) - num(b.id, 0))
      .map((row) => collectiblesById[String(row.id)] || row);
  },
  getCollectibleLevels(id) {
    init();
    return collectLevelRows[String(id)] || [];
  },
  getCollectibleSuits() {
    init();
    return (tables.dragoncptz || []).slice().sort((a, b) => num(a.id, 0) - num(b.id, 0));
  },
  tables,
};