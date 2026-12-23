const Config = require('./Config.js');

const SAVE_KEY = 'fightAgain_save';
/** 主武器药丸：默认装备且不可卸下（对齐原作 小爱心/药丸） */
const MAIN_WEAPON_ID = '1';

function ensureMainWeaponEquipped(list) {
  const eq = (list || []).map(String).filter(Boolean);
  if (eq.indexOf(MAIN_WEAPON_ID) < 0) eq.unshift(MAIN_WEAPON_ID);
  // 主武器始终保留；超出槽位时只踢副武器
  while (eq.length > Config.MAX_EQUIP_SLOTS) {
    let drop = -1;
    for (let i = eq.length - 1; i >= 0; i--) {
      if (eq[i] !== MAIN_WEAPON_ID) {
        drop = i;
        break;
      }
    }
    if (drop < 0) break;
    eq.splice(drop, 1);
  }
  return eq;
}

/** 满槽时腾出一个副武器位，绝不挤掉药丸 */
function makeRoomForEquip(eq, wid) {
  const list = (eq || []).map(String);
  if (list.indexOf(String(wid)) >= 0) return list;
  if (list.length < Config.MAX_EQUIP_SLOTS) return list;
  for (let i = 0; i < list.length; i++) {
    if (list[i] !== MAIN_WEAPON_ID) {
      list.splice(i, 1);
      return list;
    }
  }
  return list;
}

/** 对齐 FirstGift + 藏品默认 Lv.1；道具只发 levelUpReward(1) */
function buildFirstGiftState() {
  Config.init();
  const props = {};
  const weapons = {};
  const equipped = [];
  const collectibles = {};
  const gift = Config.getLevelUpReward(1);
  if (gift) {
    Config.parseAwards(gift.propRewards || '').forEach((a) => {
      props[a.propId] = (props[a.propId] || 0) + a.count;
    });
    String(gift.skillIds || '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
      .forEach((id) => {
        weapons[id] = { level: 0, unlocked: true };
        if (equipped.length < Config.MAX_EQUIP_SLOTS) equipped.push(id);
      });
  }
  props[Config.PROP.STAMINA] = Config.getConfigNum('maxPower', 30);
  (Config.tables.dragonchangpin || Config.tables.collectibles || []).forEach((c) => {
    collectibles[String(c.id)] = 1;
  });
  return { props, weapons, equipped, collectibles };
}

const defaultSave = () => {
  const gift = buildFirstGiftState();
  return {
    props: gift.props,
    upgradeLevels: { 1: 0, 2: 0, 3: 0 },
    weapons: gift.weapons,
    equipped: gift.equipped.length ? gift.equipped : ['1'],
    jinJie: 0,
    firstGiftDone: true,
    chapterMax: 1,
    clears: {},
    chapterBoxes: {},
    levelInfo: {},
    dayKey: '',
    saoDangCount: 0,
    adSaoDangCount: 0,
    staminaUpdatedAt: Date.now(),
    collectibles: gift.collectibles,
    shop: null,
    freeShopRefresh: 0,
    // 挂机：boxSaveData + boxGetTimeIndex
    hangBox: { level: 1, exp: 0, lastTs: Date.now(), timeIndex: 0 },
    shopBox: { level: 1, exp: 0 },
    settings: { muted: false },
    signin: { claimedDays: [], lastClaimDay: '' },
    tasks: { dayKey: '', progress: {}, claimed: [], points: 0 },
    zhanLing: { point: 0, claimed: [], vipClaimed: [], vip: false },
    jiJinClaimed: [],
    collectGacha: { pity: 0, exp: 0 },
  };
};

function getFreeSao() {
  return Config.getSaoDangLimits().free;
}
function getAdSao() {
  return Config.getSaoDangLimits().video;
}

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
  if (!data.hangBox) data.hangBox = { level: 1, exp: 0, lastTs: Date.now(), timeIndex: 0 };
  if (data.hangBox.timeIndex === undefined) data.hangBox.timeIndex = 0;
  if (!data.shopBox) data.shopBox = { level: 1, exp: 0 };
  if (!data.settings) data.settings = { muted: false };
  if (!data.signin) data.signin = { claimedDays: [], lastClaimDay: '' };
  if (!data.tasks) data.tasks = { dayKey: '', progress: {}, claimed: [], points: 0 };
  if (!data.zhanLing) data.zhanLing = { point: 0, claimed: [], vipClaimed: [], vip: false };
  if (!data.jiJinClaimed) data.jiJinClaimed = [];
  if (!data.collectGacha) data.collectGacha = { pity: 0, exp: 0 };
  if (data.jinJie === undefined) data.jinJie = 0;
  // 旧存档补齐 dragonchangpin 藏品等级（缺省 Lv.1，与 FirstGift 一致）
  if (!data.collectibles) data.collectibles = {};
  (Config.tables.dragonchangpin || Config.tables.collectibles || []).forEach((c) => {
    const id = String(c.id);
    if (data.collectibles[id] == null || data.collectibles[id] === '') {
      data.collectibles[id] = 1;
    }
  });
  // 主武器药丸必须解锁并常驻装备栏
  data.weapons = data.weapons || {};
  data.weapons[MAIN_WEAPON_ID] = data.weapons[MAIN_WEAPON_ID] || { level: 0, unlocked: true };
  data.weapons[MAIN_WEAPON_ID].unlocked = true;
  data.equipped = ensureMainWeaponEquipped(data.equipped);
  ensureDayReset();
  ensureTaskDay();
  fillStaminaFull();
  tickHangBox();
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
  let cap = Config.getConfigNum('maxPower', Config.CONST.maxPower);
  const attrs = computeAttributes();
  cap += attrs.staminaCapBonus || 0;
  return cap;
}

/** 体力加满到上限 */
function fillStaminaFull() {
  const cap = getStaminaCap();
  data.props[Config.PROP.STAMINA] = cap;
  data.staminaUpdatedAt = Date.now();
  save();
  return cap;
}

function getPlayerLevel() {
  return (data.upgradeLevels[1] || 0) + (data.upgradeLevels[2] || 0) + (data.upgradeLevels[3] || 0);
}

function getUnlockedWeaponIds() {
  return Object.keys(data.weapons || {}).filter((id) => {
    const w = data.weapons[id];
    return w && (w.unlocked || (w.level || 0) > 0);
  });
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

/**
 * 角色三轨光环：
 * - type1 命令光环：给所有法器加固定攻击（attributeBase + uplevel）
 * - type2 强击光环：只给法器本身攻击加百分比（沿用原暴击轨 addValue）
 * - type3 耐久光环：所有法器冷却加速
 * - 暴击 / 暴伤仍可由基础表、藏品、等级奖励、局内祝福提供
 * - GetWaiBuJiaCheng 的武器 addAtk 不进 attack，开战时单独乘
 */
function computeAttributes() {
  // attributeBase：按 type 初始化
  const baseAttack = Config.getAttributeBaseByType(1) || Config.getAttributeBase('1') || 0;
  let attack = baseAttack;
  let trueshot = 0;
  let crit = 0;
  let critDamage = 0; // 倍率，如 2.0
  let cd = Config.getAttributeBaseByType(2) || 1;
  let staminaCapBonus = 0;

  const baseCritDmgVal = Config.getAttributeBaseByType(4) || Config.getAttributeBase('3') || 200;
  critDamage += baseCritDmgVal / 100;

  const lv1 = data.upgradeLevels[1] || 0;
  const lv2 = data.upgradeLevels[2] || 0;
  const lv3 = data.upgradeLevels[3] || 0;
  const auraSetBonus = getAuraSetBonus(lv1, lv2, lv3);
  attack += auraSetBonus;

  for (let i = 1; i <= lv1; i++) {
    const row = Config.getUpgradeRow(1, i);
    if (!row) continue;
    attack += parseFloat(row.addValue) || 0;
  }
  for (let i = 1; i <= lv2; i++) {
    const row = Config.getUpgradeRow(2, i);
    if (!row) continue;
    trueshot += parseFloat(row.addValue) || 0;
  }
  for (let i = 1; i <= lv3; i++) {
    const row = Config.getUpgradeRow(3, i);
    if (!row) continue;
    cd += parseFloat(row.addValue) || 0;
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
        const a = parseInt(aid, 10);
        if (a === 1) attack += v;
        else if (a === 3) crit += v;
        else if (a === 4) critDamage += v / 100;
        else if (a === 2) cd += v;
        else if (a === 10) staminaCapBonus += v;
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

  // levelUpReward 属性加成（对齐 HallManager.CheckPlayerBaseAttribute）
  const pLv = getPlayerLevel();
  (Config.tables.levelUpReward || []).forEach((row) => {
    const need = parseInt(row.level, 10) || 0;
    const aid = parseInt(row.attributeId, 10) || 0;
    const v = parseFloat(row.attributeValue) || 0;
    if (pLv < need || !aid || !v) return;
    if (aid === 1) attack += v;
    else if (aid === 3) crit += v;
    else if (aid === 4) critDamage += v / 100;
    else if (aid === 2) cd += v;
    else if (aid === 10) staminaCapBonus += v;
  });

  return {
    attack,
    baseAttack,
    auraSetBonus,
    auraSetCount: getAuraSetCount(lv1, lv2, lv3),
    trueshot,
    trueshotPct: Math.round(trueshot * 1000) / 10,
    critChance: crit,
    critDamage,
    critDamagePct: Math.round(critDamage * 100),
    cd,
    weaponAtk,
    staminaCapBonus,
    playerAtkTotal: attack + baseAttack * trueshot + weaponAtk,
    jinJie: data.jinJie || 0,
    playerLevel: pLv,
  };
}

/** 法器本身攻击：开局基础攻 × 法器系数 × 法器升级 */
function weaponOwnAttack(attrs, skillAttack, addAtk) {
  const base = (attrs && attrs.baseAttack) || 0;
  const coef = (parseFloat(skillAttack) || 100) / 100;
  const lvMul = 1 + (parseFloat(addAtk) || 0) / 100;
  return base * coef * lvMul;
}

/**
 * 法器结算攻击：
 * 命令光环攻击 × 系数 × 升级 + 法器本身攻击 × 强击%
 */
function weaponStrikeAttack(attrs, skillAttack, addAtk) {
  const command = (attrs && attrs.attack) || 0;
  const trueshot = (attrs && attrs.trueshot) || 0;
  const coef = (parseFloat(skillAttack) || 100) / 100;
  const lvMul = 1 + (parseFloat(addAtk) || 0) / 100;
  const commandPart = command * coef * lvMul;
  const ownPart = weaponOwnAttack(attrs, skillAttack, addAtk);
  return commandPart + ownPart * trueshot;
}

/** 三道光环每齐满 5 级算一组共鸣 */
const AURA_SET_STEP = 5;
/** 每组共鸣加的攻击：约等于同档命令光环 5 级收益，开局总攻从 15 提到 20 */
const AURA_SET_ATK = 5;

function getAuraSetCount(lv1, lv2, lv3) {
  const a = lv1 == null ? data.upgradeLevels[1] || 0 : lv1;
  const b = lv2 == null ? data.upgradeLevels[2] || 0 : lv2;
  const c = lv3 == null ? data.upgradeLevels[3] || 0 : lv3;
  return Math.min(Math.floor(a / AURA_SET_STEP), Math.floor(b / AURA_SET_STEP), Math.floor(c / AURA_SET_STEP));
}

function getAuraSetBonus(lv1, lv2, lv3) {
  return getAuraSetCount(lv1, lv2, lv3) * AURA_SET_ATK;
}

function getUpgradeLevel(type) {
  return data.upgradeLevels[type] || 0;
}

function tryUpgrade(type) {
  const cur = getUpgradeLevel(type);
  const next = cur + 1;
  const max = Config.getMaxUpgradeLevel(type, data.jinJie || 0);
  if (next > max) {
    const need = Config.countUplevelRowsThroughDengjie((data.jinJie || 0) + 1);
    if (getPlayerLevel() >= need) return { ok: false, msg: '请先进阶解锁更高阶' };
    return { ok: false, msg: '已满级' };
  }
  const row = Config.getUpgradeRow(type, next);
  if (!row) return { ok: false, msg: '已满级' };
  const cost = [{ propId: parseInt(row.richType, 10), count: parseInt(row.richNum, 10) }];
  if (!pay(cost)) return { ok: false, msg: '金币不足' };
  const beforeSets = getAuraSetCount();
  data.upgradeLevels[type] = next;
  save();
  const afterSets = getAuraSetCount();
  if (afterSets > beforeSets) {
    return { ok: true, msg: `三道光环满${afterSets * AURA_SET_STEP}级，攻击 +${AURA_SET_ATK}` };
  }
  return { ok: true };
}

/**
 * 进阶：对齐 Module_UpLevel — 玩家总等级达到当前 dengjie 上限后免费进阶，
 * 解锁下一 dengjie 的 player_Uplevel 行（非钻石购买）。
 */
function tryJinJie() {
  const cur = data.jinJie || 0;
  const need = Config.countUplevelRowsThroughDengjie(cur + 1);
  const totalRows = Config.countUplevelRowsThroughDengjie(999);
  if (need >= totalRows && getPlayerLevel() >= totalRows) {
    return { ok: false, msg: '已达最高阶' };
  }
  if (getPlayerLevel() < need) {
    return { ok: false, msg: `需达到冒险等级 ${need}（当前 ${getPlayerLevel()}）` };
  }
  data.jinJie = cur + 1;
  save();
  const nameRow = (Config.tables.attributeUplevel || [])[data.jinJie - 1];
  const title = nameRow ? nameRow.name : `${data.jinJie}阶`;
  return { ok: true, msg: `进阶成功 ${title}` };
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
  if (!w.unlocked && w.level <= 0) return { ok: false, msg: '未解锁' };
  let eq = (data.equipped || []).map(String);
  const idx = eq.indexOf(wid);
  if (idx >= 0) {
    if (wid === MAIN_WEAPON_ID) return { ok: false, msg: '该武器不能卸下' };
    eq.splice(idx, 1);
  } else {
    eq = makeRoomForEquip(eq, wid);
    if (eq.length >= Config.MAX_EQUIP_SLOTS) return { ok: false, msg: '装备栏已满' };
    eq.push(wid);
  }
  data.equipped = ensureMainWeaponEquipped(eq);
  save();
  return { ok: true, msg: idx >= 0 ? '已卸下' : '已装备' };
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
  bumpTask(2, 1); // taskType 2：通关次数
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
  bumpTask(1, 1); // taskType 1：战斗次数
  return { ok: true, level: lv };
}

function getSaoDangLeft() {
  ensureDayReset();
  const used = (data.saoDangCount || 0) + (data.adSaoDangCount || 0);
  return Math.max(0, getFreeSao() + getAdSao() - used);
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
  if ((data.saoDangCount || 0) < getFreeSao()) data.saoDangCount = (data.saoDangCount || 0) + 1;
  else data.adSaoDangCount = (data.adSaoDangCount || 0) + 1;
  grantAwards(Config.getLevelAwards(lv, diff));
  bumpTask(3, 1); // taskType 3：扫荡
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
  if (getProp(needProp) < need) return { ok: false, msg: '碎片不足' };
  addProp(needProp, -need);
  data.collectibles[String(collectId)] = cur + 1;
  save();
  return { ok: true, unlocked: cur === 0 };
}

function getShopState() {
  return data.shop;
}

function setShopState(shop) {
  data.shop = shop;
  save();
}

/**
 * 挂机产箱：对齐 UI_BoxInfo.CheckAddBox
 * addBoxTime[timeIndex] 分钟一轮，按 addBoxWeight 发放 2006~2010 宝箱道具；
 * 最长累计 maxBoxTime 小时。
 */
function tickHangBox() {
  if (!data.hangBox) data.hangBox = { level: 1, exp: 0, lastTs: Date.now(), timeIndex: 0 };
  const sch = Config.getHangBoxSchedule();
  const times = sch.timesMin.length ? sch.timesMin : Config.CONST.addBoxTimes;
  const weights = sch.weights.length ? sch.weights : Config.CONST.addBoxWeight;
  const maxMs = sch.maxHours * 60 * 60 * 1000;
  const now = Date.now();
  if (!data.hangBox.lastTs) {
    data.hangBox.lastTs = now;
    save();
    return summarizeHangBox();
  }
  if (data.hangBox.lastTs > now) data.hangBox.lastTs = now;
  let remain = now - data.hangBox.lastTs;
  if (remain > maxMs) remain = maxMs;
  let gained = 0;
  let idx = data.hangBox.timeIndex || 0;
  while (idx < times.length && remain >= times[idx] * 60 * 1000) {
    remain -= times[idx] * 60 * 1000;
    gained++;
    if (idx < times.length - 1) idx++;
  }
  if (gained > 0) {
    for (let i = 0; i < gained; i++) {
      const wi = Config.weightedIndex(weights);
      const propId = sch.boxProps[wi] || sch.boxProps[0];
      addProp(propId, 1);
    }
    data.hangBox.timeIndex = idx;
    data.hangBox.lastTs = now - remain;
    save();
  }
  return summarizeHangBox();
}

function summarizeHangBox() {
  const sch = Config.getHangBoxSchedule();
  let ready = 0;
  sch.boxProps.forEach((pid) => {
    ready += getProp(pid);
  });
  data.hangBox.ready = ready;
  return data.hangBox;
}

function hangBoxCountdownSec() {
  tickHangBox();
  const sch = Config.getHangBoxSchedule();
  const times = sch.timesMin.length ? sch.timesMin : Config.CONST.addBoxTimes;
  const idx = Math.min(data.hangBox.timeIndex || 0, times.length - 1);
  const needMs = times[idx] * 60 * 1000;
  const elapsed = Math.max(0, Date.now() - (data.hangBox.lastTs || Date.now()));
  return Math.max(0, Math.ceil((needMs - (elapsed % needMs)) / 1000));
}

/** 开启一件已拥有的挂机宝箱（优先低品质），发 guajibox.boxjiangli */
function claimHangBox() {
  tickHangBox();
  const sch = Config.getHangBoxSchedule();
  let boxType = -1;
  for (let i = 0; i < sch.boxProps.length; i++) {
    if (getProp(sch.boxProps[i]) > 0) {
      boxType = i;
      break;
    }
  }
  if (boxType < 0) return { ok: false, msg: '还在挂机中' };
  const propId = sch.boxProps[boxType];
  const count = getProp(propId);
  addProp(propId, -count);
  const row = Config.getGuajiBox(boxType + 1);
  if (!row) return { ok: false, msg: '宝箱配置缺失' };
  const awards = [];
  const goldMul = parseFloat(row.goldxiyoudu) || 1;
  const dynGold = Config.getDynamicGold(getPlayerLevel(), goldMul);
  for (let n = 0; n < count; n++) {
    Config.parseAwards(row.boxjiangli || '').forEach((a) => {
      let c = a.count;
      if (a.propId === Config.PROP.GOLD && Config.isOpenGoldChange()) c = dynGold;
      const exist = awards.find((x) => x.propId === a.propId);
      if (exist) exist.count += c;
      else awards.push({ propId: a.propId, count: c });
    });
  }
  grantAwards(awards);
  const addPts = (parseInt(row.addpoint, 10) || 1) * count;
  data.hangBox.exp = (data.hangBox.exp || 0) + addPts;
  let lvRow = Config.getGuajiBox(data.hangBox.level || 1);
  while (lvRow) {
    const need = parseInt(lvRow.voxjifen, 10) || 0;
    if (need <= 0 || (data.hangBox.exp || 0) < need) break;
    data.hangBox.exp -= need;
    data.hangBox.level = (data.hangBox.level || 1) + 1;
    lvRow = Config.getGuajiBox(data.hangBox.level);
    if (!lvRow) {
      data.hangBox.level = 1;
      break;
    }
  }
  save();
  return { ok: true, msg: `${row.name || '宝箱'} x${count}`, awards };
}

/**
 * 商店开箱：对齐 Module_Shop.BuyThis/GetBoxReward
 * 钻石消耗 Const ptBoxPrice/gjBoxPrice；金币=moneyCount；碎片按 rewards 品质数量抽已解锁武器
 */
function openShopBox(isBig) {
  if (!data.shopBox) data.shopBox = { level: 1, exp: 0 };
  const row = Config.getShopBoxLevel(data.shopBox.level || 1);
  if (!row) return { ok: false, msg: '宝箱等级满' };
  const prices = Config.getShopBoxPrices();
  const cost = isBig ? prices.gj : prices.pt;
  if (getProp(Config.PROP.DIAMOND) < cost) return { ok: false, msg: '钻石不足' };
  addProp(Config.PROP.DIAMOND, -cost);

  const gold = isBig ? parseInt(row.bigMoneyCount, 10) || 0 : parseInt(row.moneyCount, 10) || 0;
  const rewardCsv = isBig ? row.bigRewards : row.rewards;
  const qualityCounts = Config.parseCsvNums(rewardCsv || '');
  const byQ = Config.getUnlockedSkillsByQuality(getUnlockedWeaponIds());
  const fragMap = {};
  qualityCounts.forEach((cnt, qi) => {
    const pool = byQ[qi] || [];
    if (!pool.length || cnt <= 0) return;
    for (let i = 0; i < cnt; i++) {
      const sk = pool[Math.floor(Math.random() * pool.length)];
      const id = parseInt(sk.id, 10);
      fragMap[id] = (fragMap[id] || 0) + 1;
    }
  });
  const awards = [];
  if (gold > 0) {
    addProp(Config.PROP.GOLD, gold);
    awards.push({ propId: Config.PROP.GOLD, count: gold });
  }
  Object.keys(fragMap).forEach((id) => {
    const pid = parseInt(id, 10);
    addProp(pid, fragMap[id]);
    awards.push({ propId: pid, count: fragMap[id] });
    unlockWeaponWithFragments(pid);
  });

  // 经验按消耗钻石累加（对齐 GetRewardEnd needDiamond）
  data.shopBox.exp = (data.shopBox.exp || 0) + cost;
  let cur = Config.getShopBoxLevel(data.shopBox.level || 1);
  while (cur) {
    const need = parseInt(cur.exp, 10) || 0;
    if (need <= 0 || data.shopBox.exp < need) break;
    data.shopBox.exp -= need;
    data.shopBox.level += 1;
    cur = Config.getShopBoxLevel(data.shopBox.level);
  }
  save();
  return {
    ok: true,
    msg: isBig ? '开启高级宝箱' : '开启宝箱',
    gold,
    awards,
  };
}

function getSettings() {
  return data.settings || { muted: false };
}

function setMutedSetting(v) {
  if (!data.settings) data.settings = { muted: false };
  data.settings.muted = !!v;
  save();
}

function ensureTaskDay() {
  const k = todayKey();
  if (!data.tasks) data.tasks = { dayKey: '', progress: {}, claimed: [], points: 0 };
  if (data.tasks.dayKey !== k) {
    data.tasks.dayKey = k;
    data.tasks.progress = {};
    data.tasks.claimed = [];
    save();
  }
}

function bumpTask(type, amount) {
  ensureTaskDay();
  const t = String(type);
  data.tasks.progress[t] = (data.tasks.progress[t] || 0) + (amount || 1);
  save();
}

/** 七日签到：每天可领下一天，按 sevenday 顺序 */
function claimSignin() {
  if (!data.signin) data.signin = { claimedDays: [], lastClaimDay: '' };
  const rows = Config.tables.sevenday || [];
  if (!rows.length) return { ok: false, msg: '签到配置缺失' };
  const today = todayKey();
  if (data.signin.lastClaimDay === today) return { ok: false, msg: '今日已签到' };
  const nextIdx = (data.signin.claimedDays || []).length;
  if (nextIdx >= rows.length) return { ok: false, msg: '已领完全部签到' };
  const row = rows[nextIdx];
  const awards = Config.parseAwards(row.awards || '');
  grantAwards(awards);
  data.signin.claimedDays.push(row.id);
  data.signin.lastClaimDay = today;
  save();
  return { ok: true, msg: `${row.day || '签到'}领取成功`, awards };
}

function getSigninState() {
  if (!data.signin) data.signin = { claimedDays: [], lastClaimDay: '' };
  const rows = Config.tables.sevenday || [];
  return {
    claimed: data.signin.claimedDays || [],
    lastClaimDay: data.signin.lastClaimDay || '',
    canClaim: data.signin.lastClaimDay !== todayKey() && (data.signin.claimedDays || []).length < rows.length,
    nextDay: (data.signin.claimedDays || []).length + 1,
    rows,
  };
}

function claimTask(taskId) {
  ensureTaskDay();
  const row = (Config.tables.taskReward || []).find((r) => String(r.id) === String(taskId));
  if (!row) return { ok: false, msg: '任务不存在' };
  if ((data.tasks.claimed || []).indexOf(String(taskId)) >= 0) return { ok: false, msg: '已领取' };
  const need = parseInt(row.needValue, 10) || 1;
  const cur = data.tasks.progress[String(row.taskType)] || 0;
  if (cur < need) return { ok: false, msg: `进度 ${cur}/${need}` };
  data.tasks.claimed.push(String(taskId));
  const pts = parseInt(row.point, 10) || 0;
  data.tasks.points = (data.tasks.points || 0) + pts;
  data.zhanLing = data.zhanLing || { point: 0, claimed: [], vipClaimed: [], vip: false };
  data.zhanLing.point = (data.zhanLing.point || 0) + pts;
  save();
  return { ok: true, msg: `任务完成 +${pts}点` };
}

function getTaskState() {
  ensureTaskDay();
  return {
    progress: data.tasks.progress || {},
    claimed: data.tasks.claimed || [],
    points: data.tasks.points || 0,
    rows: Config.tables.taskReward || [],
    types: Config.tables.taskTypeEnum || [],
  };
}

function claimZhanLing(rowId, vip) {
  data.zhanLing = data.zhanLing || { point: 0, claimed: [], vipClaimed: [], vip: false };
  const row = (Config.tables.zhanLing || []).find((r) => String(r.id) === String(rowId));
  if (!row) return { ok: false, msg: '战令档位不存在' };
  const need = parseInt(row.needpoint, 10) || 0;
  if ((data.zhanLing.point || 0) < need) return { ok: false, msg: `需要 ${need} 点` };
  const list = vip ? data.zhanLing.vipClaimed : data.zhanLing.claimed;
  if ((list || []).indexOf(String(rowId)) >= 0) return { ok: false, msg: '已领取' };
  if (vip && !data.zhanLing.vip) return { ok: false, msg: '未开通高级战令' };
  const awards = Config.parseAwards(vip ? row.viprewards || '' : row.rewards || '');
  grantAwards(awards);
  if (vip) data.zhanLing.vipClaimed.push(String(rowId));
  else data.zhanLing.claimed.push(String(rowId));
  save();
  return { ok: true, msg: '战令奖励已领取', awards };
}

function getZhanLingState() {
  data.zhanLing = data.zhanLing || { point: 0, claimed: [], vipClaimed: [], vip: false };
  return {
    point: data.zhanLing.point || 0,
    claimed: data.zhanLing.claimed || [],
    vipClaimed: data.zhanLing.vipClaimed || [],
    vip: !!data.zhanLing.vip,
    rows: Config.tables.zhanLing || [],
  };
}

function claimJiJin(rowId) {
  if (!data.jiJinClaimed) data.jiJinClaimed = [];
  const row = (Config.tables.jiJin || []).find((r) => String(r.id) === String(rowId));
  if (!row) return { ok: false, msg: '基金档位不存在' };
  if (data.jiJinClaimed.indexOf(String(rowId)) >= 0) return { ok: false, msg: '已领取' };
  const needLv = parseInt(row.level, 10) || 0;
  const atkLv = getUpgradeLevel(1);
  if (atkLv < needLv) return { ok: false, msg: `攻击等级需达到 ${needLv}` };
  const awards = Config.parseAwards(row.rewards || '');
  grantAwards(awards);
  data.jiJinClaimed.push(String(rowId));
  save();
  return { ok: true, msg: '基金奖励已领取', awards };
}

function getShopBoxState() {
  if (!data.shopBox) data.shopBox = { level: 1, exp: 0 };
  const row = Config.getShopBoxLevel(data.shopBox.level || 1);
  return { level: data.shopBox.level || 1, exp: data.shopBox.exp || 0, row };
}

/**
 * 藏品秘宝：对齐 SecretGiftBox
 * miCangOnePrice / miCangTenPrice；normalgailv / tengailv = quality,count,weight
 */
function drawCollectGacha(times) {
  const n = times === 10 ? 10 : 1;
  const cfg = Config.getSecretGiftConfig();
  if (!cfg) return { ok: false, msg: '抽卡配置缺失' };
  const priceStr = n === 10 ? cfg.miCangTenPrice : cfg.miCangOnePrice;
  const price = Config.parseItemData(priceStr || '');
  if (!price) return { ok: false, msg: '抽卡价格配置错误' };
  const costProp = Math.floor(price.key);
  const cost = Math.floor(price.value);
  if (getProp(costProp) < cost) return { ok: false, msg: '钥匙不足' };
  addProp(costProp, -cost);

  if (!data.collectGacha) data.collectGacha = { pity: 0, exp: 0 };
  data.collectGacha.exp = (data.collectGacha.exp || 0) + n;
  data.collectGacha.pity = (data.collectGacha.pity || 0) + n;

  const gailv = Config.parseItemDataArr(n === 10 ? cfg.tengailv || cfg.normalgailv : cfg.normalgailv);
  const poolByQ = Config.getCollectFragPoolByQuality();
  const got = [];
  const rollOne = (forceQuality) => {
    let entry;
    if (forceQuality) {
      entry = { key: forceQuality, value: 1 };
    } else {
      entry = Config.pickWeightedItem(gailv);
    }
    if (!entry) return;
    const q = Math.max(1, Math.floor(entry.key));
    const cnt = Math.max(1, Math.floor(entry.value));
    const pool = poolByQ[q - 1] || [];
    if (!pool.length) return;
    const pick = pool[Math.floor(Math.random() * pool.length)];
    const pid = parseInt(pick.id, 10);
    addProp(pid, cnt);
    got.push({ propId: pid, count: cnt, quality: q });
  };

  for (let i = 0; i < n; i++) {
    // 十连最后一抽：原作保底紫色品质碎片
    if (n === 10 && i === n - 1) rollOne(3);
    else rollOne(0);
  }
  save();
  return {
    ok: true,
    msg: n === 10 ? '十连完成' : '抽取成功',
    got: got.map((g) => `${g.propId}x${g.count}`),
    awards: got,
    exp: data.collectGacha.exp,
    chengSeCount: parseInt(cfg.chengSeCount, 10) || 100,
  };
}

function getRaw() {
  return data;
}

module.exports = {
  SAVE_KEY,
  MAIN_WEAPON_ID,
  init,
  load,
  save,
  getProp,
  addProp,
  canAfford,
  pay,
  grantAwards,
  getStaminaCap,
  fillStaminaFull,
  tickStamina,
  computeAttributes,
  weaponOwnAttack,
  weaponStrikeAttack,
  getAuraSetCount,
  getAuraSetBonus,
  AURA_SET_STEP,
  AURA_SET_ATK,
  getUpgradeLevel,
  tryUpgrade,
  tryJinJie,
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
  tickHangBox,
  hangBoxCountdownSec,
  claimHangBox,
  openShopBox,
  getSettings,
  setMutedSetting,
  bumpTask,
  claimSignin,
  getSigninState,
  claimTask,
  getTaskState,
  claimZhanLing,
  getZhanLingState,
  claimJiJin,
  getShopBoxState,
  drawCollectGacha,
  getPlayerLevel,
  getFreeSao,
  getAdSao,
  get FREE_SAO() {
    return getFreeSao();
  },
  get AD_SAO() {
    return getAdSao();
  },
};