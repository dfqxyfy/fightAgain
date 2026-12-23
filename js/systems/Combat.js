const Config = require('../core/Config.js');
const PlayerData = require('../core/PlayerData.js');
const pathConfigIndex = require('../data/pathConfigIndex.js');
const WeaponRuntime = require('./WeaponRuntime.js');

const SEGMENT_RADIUS = 22;
const PLAYER_Y_RATIO = 0.93;
const FENCE_Y_RATIO = 0.86;
const PATH_STEP = 50;
/** 原作 DragonView.defaultdistance：相邻龙身节点间距（设计坐标） */
const BODY_GAP_DESIGN = 40;
const BODY_GAP = BODY_GAP_DESIGN;
/** 原作 designResolution */
const DESIGN_W = 750;
const DESIGN_H = 1334;

function canvasScale(width, height) {
  return Math.min((width || DESIGN_W) / DESIGN_W, (height || DESIGN_H) / DESIGN_H) || 1;
}

function waveBodyGap(wave) {
  return (wave && wave.bodyGap) || BODY_GAP_DESIGN;
}

/**
 * 原作模式1（底栏）：
 * - 龙沿 path 折线前进（50px 密化），身段火车式跟随
 * - 头走完 path → 失败；全 fenduan 死 → 胜 / 下一波
 * - 玩家底栏拖 X，默认向上开火
 */
function densifyPath(waypoints) {
  const out = [];
  if (!waypoints || waypoints.length < 2) return out;
  out.push({ x: waypoints[0].x, y: waypoints[0].y });
  for (let i = 0; i < waypoints.length - 1; i++) {
    const a = waypoints[i];
    const b = waypoints[i + 1];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const len = Math.hypot(dx, dy) || 1;
    const n = Math.max(1, Math.floor(len / PATH_STEP));
    for (let k = 1; k <= n; k++) {
      const t = k / n;
      out.push({ x: a.x + dx * t, y: a.y + dy * t });
    }
  }
  return out;
}

/** Cocos 中心原点 + Y 向上 → Canvas 左上原点 + Y 向下 */
function cocosToCanvas(pt, width, height) {
  const sx = width / DESIGN_W;
  const sy = height / DESIGN_H;
  return {
    x: width * 0.5 + pt.x * sx,
    y: height * 0.5 - pt.y * sy,
  };
}

function clampPathX(x, width, margin) {
  return Math.max(margin, Math.min(width - margin, x));
}

/**
 * 规律蛇形：每一行只做一次完整左右横扫，再稳步下移。
 * 禁止短距离前后/上下来回抖折。
 */
function buildRegularSerpentine(width, fenceY, playerX, minLen, opts) {
  const margin = 32;
  const amp = width * (opts && opts.amp != null ? opts.amp : 0.38);
  const left = clampPathX(width * 0.5 - amp, width, margin);
  const right = clampPathX(width * 0.5 + amp, width, margin);
  const endX = playerX || width * 0.5;
  const endY = fenceY - 6;
  const startY = -36;
  const enterFromRight = !!(opts && opts.enterFromRight);
  const span = Math.max(120, endY - startY);

  const build = (rows) => {
    const n = Math.max(4, rows | 0);
    const pts = [];
    // 短入场：从屏外一侧进入第一行，不绕圈
    pts.push({
      x: enterFromRight ? right : left,
      y: startY - 50,
    });
    for (let r = 0; r < n; r++) {
      const y = startY + (r / Math.max(1, n - 1)) * (span - 24);
      const goRight = enterFromRight ? r % 2 === 1 : r % 2 === 0;
      // 同行两点：只横移，Y 略增保证整体持续下行
      if (goRight) {
        pts.push({ x: left, y });
        pts.push({ x: right, y: y + 10 });
      } else {
        pts.push({ x: right, y });
        pts.push({ x: left, y: y + 10 });
      }
    }
    pts.push({ x: endX, y: endY });
    return pts;
  };

  // 行数按目标里程估算：每行约 2*amp 横程
  const rowLen = Math.max(80, (right - left) * 2);
  let rows = Math.max(8, Math.ceil((minLen || rowLen * 8) / rowLen));
  let route = build(rows);
  let guard = 0;
  while ((minLen || 0) > 0 && pathLength(densifyPath(route)) < minLen && guard < 16) {
    rows += 2;
    route = build(rows);
    guard += 1;
  }
  return route;
}

/**
 * 全关统一用规律蛇形路线（可参考原表入场左右），
 * 不再插入短横折/屏外反复绕圈。
 */
function lengthenDragonRoute(pts, width, height, fenceY, playerX, minLen) {
  let enterFromRight = false;
  if (pts && pts.length) {
    const first = pts[0];
    enterFromRight = first.x > width * 0.5;
  }
  return buildRegularSerpentine(width, fenceY, playerX, minLen, {
    enterFromRight,
    amp: 0.38,
  });
}

/** 开局直接从即将入屏处起步，跳过漫长屏外空跑 */
function entryStartDist(path) {
  if (!path || path.length < 2) return 0;
  const total = pathLength(path);
  const step = Math.max(12, total / 200);
  for (let d = 0; d <= total; d += step) {
    const p = pointOnPath(path, d);
    if (p.y >= -36) return Math.max(0, d - 48);
  }
  return 0;
}

function loadOfficialWaypoints(pathId, wave, width, height, fenceY, playerX) {
  const loader = pathConfigIndex[String(pathId)];
  if (!loader) return null;
  let raw;
  try {
    raw = loader();
  } catch (e) {
    return null;
  }
  const pts = raw[String(wave)] || raw[String(wave + 1)] || raw['0'] || raw['1'];
  if (!pts || !pts.length) return null;
  // 只转坐标，终点与拉长统一交给 lengthenDragonRoute
  return pts.map((p) => cocosToCanvas(p, width, height));
}

/** 无 pathConfig 时：规律左右横扫下行（与 lengthenDragonRoute 同风格） */
function buildSyntheticWaypoints(width, height, fenceY, chapter, wave) {
  return buildRegularSerpentine(width, fenceY, width * 0.5, 0, {
    enterFromRight: wave % 2 === 0,
    amp: 0.36 + ((chapter * 3 + wave) % 5) * 0.01,
  });
}

function pointOnPath(path, dist) {
  if (!path.length) return { x: 0, y: 0, index: 0, done: true };
  let remain = Math.max(0, dist);
  for (let i = 0; i < path.length - 1; i++) {
    const a = path[i];
    const b = path[i + 1];
    const seg = Math.hypot(b.x - a.x, b.y - a.y) || 1e-6;
    if (remain <= seg) {
      const t = remain / seg;
      return {
        x: a.x + (b.x - a.x) * t,
        y: a.y + (b.y - a.y) * t,
        index: i,
        done: false,
      };
    }
    remain -= seg;
  }
  const last = path[path.length - 1];
  return { x: last.x, y: last.y, index: path.length - 1, done: true };
}

function pathLength(path) {
  let L = 0;
  for (let i = 0; i < path.length - 1; i++) {
    L += Math.hypot(path[i + 1].x - path[i].x, path[i + 1].y - path[i].y);
  }
  return L;
}

function parseLevelBg(level, difficulty) {
  const parts = String((level && level.Levelbg) || '1,1,1').split(',');
  return parseInt(parts[difficulty] || parts[0] || '1', 10) || 1;
}

function skinPad(n) {
  const s = String(n || 1);
  return s.length >= 2 ? s : s.padStart(2, '0');
}

function createBattle(chapter, difficulty, width, height) {
  const level = Config.getLevel(chapter);
  // 原作：dragonId = 波次龙表；dragonJsonId = path 文件 id
  const dragonIds = String((level && level.dragonId) || '1')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  const fenceY = height * FENCE_Y_RATIO;
  const playerY = height * PLAYER_Y_RATIO;
  const bgStyle = parseLevelBg(level, difficulty);

  const pathId = String((level && (level.dragonJsonId || level.id)) || chapter);
  const diff = difficulty | 0;
  const scale = canvasScale(width, height);
  const bodyGap = BODY_GAP_DESIGN * scale;
  const waves = dragonIds.map((id, wi) => {
    const info = Config.getDragonInfo(id) || {};
    const hpCsv = Config.parseCsvNums(info.hp || '');
    // 原作：dragonChain 节点数 = allbody，分段血条数 = allbody/cutbody
    // 以前只用分段数当身体 → 龙身只有原作约 1/cutbody，这里按 allbody 拉长
    const cutbody = Math.max(1, parseInt(info.cutbody, 10) || 5);
    const allbody = Math.max(cutbody, parseInt(info.allbody, 10) || hpCsv.length * cutbody);
    const fenCount = Math.max(1, Math.floor(allbody / cutbody));
    // 身体节点 = 分段数 × cutbody（≈ allbody），对齐原作 dragonChain 长度
    const unitCount = fenCount * cutbody;
    // 难度系数：0 简单 dragonhp / 1 困难 dragonhpkunnan / 2 地狱 dragonhpdiyu
    const mult = Config.getDifficultyHpMult(level, diff);
    const easyMult = parseFloat(level && level.dragonhp) || 1;
    const skin = skinPad(info.dragonskin || 1);
    const rawWaypoints =
      loadOfficialWaypoints(pathId, wi, width, height, fenceY, width * 0.5) ||
      buildSyntheticWaypoints(width, height, fenceY, chapter, wi);
    // 路线至少比龙身长一截，尾巴能完整入场
    const bodyLen = Math.max(0, (unitCount - 1) * bodyGap);
    const waypoints = lengthenDragonRoute(
      rawWaypoints,
      width,
      height,
      fenceY,
      width * 0.5,
      bodyLen * 1.2
    );
    const path = densifyPath(waypoints);
    const pathLen = pathLength(path);
    const startDist = entryStartDist(path);
    // 对齐 DragonNewFenDun.init：
    //   fenduanHp = dragoninfo.hp[fen] * 难度系数
    //   若结果为假值 → 100 * level.dragonhp
    // 每个 fenduan 拆成 cutbody 个身体节点，总血量不变，身长 ≈ allbody * 40
    const segments = [];
    for (let i = 0; i < unitCount; i++) {
      const fenIdx = Math.floor(i / cutbody);
      const isFenTail = i % cutbody === cutbody - 1;
      let fenduanHp = (hpCsv[fenIdx] || 0) * mult;
      if (!fenduanHp) fenduanHp = 100 * easyMult;
      const unitHp = fenduanHp / cutbody;
      // 宝箱挂在每分段末节，避免同一 fenduan 开出多次
      const boxType = isFenTail ? Config.resolveSegmentBoxType(info, fenIdx, diff) : 0;
      segments.push({
        index: i,
        fenIndex: fenIdx,
        maxHp: unitHp,
        hp: unitHp,
        alive: true,
        x: path[0] ? path[0].x : width * 0.5,
        y: path[0] ? path[0].y : -40,
        boxType,
        spotSeed: (i * 17 + 3) % 97,
        bodyKey: `ani_body_st_${skin}`,
        headKey: `ani_head_bd_${skin}`,
        pathDist: startDist - i * bodyGap,
        visible: false,
        dots: [],
      });
    }
    // 玩法要求：三选一先出道具武器，再出加伤害词条（保持宝箱段位，只重排奖励类型）
    prioritizeWeaponRewardOrder(segments);
    return {
      dragonId: id,
      info,
      skin,
      cutbody,
      allbody: unitCount,
      bodyGap,
      path,
      pathLen,
      segments,
      headDist: startDist,
      bodySpeed: parseFloat(info.bodyspeed) || 1,
      active: wi === 0,
      done: false,
    };
  });

  const attrs = PlayerData.computeAttributes();
  let equipped = (PlayerData.getRaw().equipped || []).map((id) => String(id)).filter(Boolean);
  if (equipped.indexOf('1') < 0) equipped.unshift('1');
  if (!equipped.length) equipped = ['1'];
  // 保留主武器，超出槽位时裁副武器
  while (equipped.length > Config.MAX_EQUIP_SLOTS) {
    let drop = -1;
    for (let i = equipped.length - 1; i >= 0; i--) {
      if (equipped[i] !== '1') {
        drop = i;
        break;
      }
    }
    if (drop < 0) break;
    equipped.splice(drop, 1);
  }
  const weapons = equipped.map((wid, wi) => makeWeaponSlot(wid, wi, equipped.length));

  const state = {
    chapter,
    difficulty,
    level,
    width,
    height,
    waves,
    waveIndex: 0,
    bgStyle,
    wallKey: `wall${bgStyle}_1`,
    wallKey2: `wall${bgStyle}_2`,
    wallStripKey: `wall_${bgStyle}`,
    floorKey: 'battle_floor_sand',
    floorSourceKey: 'res/bg/bg/14/2000-2000_10',
    groundArtKey: 'fight_bg_6',
    overlayKey: chapter >= 20 ? `res_bg_bg_${chapter}_guang_1` : null,
    speedMul: 1,
    playerX: width * 0.5,
    playerY,
    bearSize: 88,
    muzzleY: fenceY - 2, // 小熊正上方枪口（与防线横线对齐）
    fenceY,
    aimAngle: -Math.PI / 2,
    bullets: [],
    attrs,
    weapons,
    buffs: {
      dmgMul: 1,
      crit: 0,
      critDmg: 0,
      fireRate: 1,
      projectiles: 1,
      pierce: 0,
      bulletSpeedMul: 1,
    },
    weaponBuffMul: 1,
    weaponBuffUntil: 0,
    kills: 0,
    killsSinceBuff: 0,
    wordPicksDone: 0,
    pickedWordIds: [],
    buffPick: null,
    weaponPick: null, // 宝箱开出的武器三选一
    boxRewardKind: null, // 'word' | 'weapon' | 'premium'
    // 是否已开过局内武器箱（用于拦截“先词条后武器”）
    weaponChestOpened: !waves.some((w) => (w.segments || []).some((s) => (s.boxType | 0) === 3)),
    revivesLeft: 3,
    won: false,
    lost: false,
    paused: false,
    time: 0,
    wordRefreshLeft: parseInt(Config.getConfig('wordshuaxincount', '3'), 10) || 3,
    wordGetAllLeft: parseInt(Config.getConfig('wordhuodecount', '2'), 10) || 2,
    wordHighQuality: 0,
    floatTexts: [],
    hitFx: [],
    timeScale: 1,
    pausedByUser: false,
    bossComingT: 1.4,
    // 兼容旧字段
    segments: waves[0] ? waves[0].segments : [],
    info: waves[0] ? waves[0].info : {},
    headIconKey: null,
  };

  const skin0 = waves[0] && waves[0].skin;
  state.headIconKey = skin0 ? `ani_head_bd_${skin0}` : (level && level.bossSpineName) || 'guaiwu_1';
  syncActiveSegments(state);
  return state;
}

function syncActiveSegments(state) {
  const wave = state.waves[state.waveIndex];
  state.segments = wave ? wave.segments : [];
  state.info = wave ? wave.info : {};
  if (wave) state.headIconKey = `ani_head_bd_${wave.skin}`;
}

function activeWave(state) {
  return state.waves[state.waveIndex] || null;
}

function findTarget(state) {
  const alive = state.segments.filter((s) => s.alive && s.visible);
  if (!alive.length) return null;
  alive.sort((a, b) => b.y - a.y);
  return alive[0];
}

function stripHtml(s) {
  return String(s || '').replace(/<[^>]+>/g, '');
}

/** 构建局内武器槽（表驱动 attackstate / skillcd） */
function makeWeaponSlot(wid, wi, total) {
  return WeaponRuntime.buildSlot(wid, wi, total, PlayerData);
}

function fireWeapon(state, w) {
  WeaponRuntime.fireWeapon(state, w);
}

function relayoutWeaponOffsets(state) {
  const n = state.weapons.length;
  state.weapons.forEach((w, i) => {
    w.offsetX = (i - (n - 1) / 2) * 54;
    w.isPrimary = i === 0;
  });
}

/**
 * 怪物宝箱（对齐 Item_Box / UI_GameWord.boxtype）：
 * 2 词条三选一；3 副武器三选一；4 高级词条三选一。
 */
function preloadChoiceIcons(list, kind) {
  const Assets = require('../core/Assets.js');
  (list || []).forEach((item) => {
    const key =
      kind === 'weapon'
        ? Assets.getWeaponIcon(item && item.id)
        : Assets.getWordIcon(item);
    if (key && Assets.hasKey(key)) Assets.getImage(key);
  });
}

/** 段上宝箱类型重排：武器(3) → 普通词条(2) → 高级词条(4) */
function prioritizeWeaponRewardOrder(segments) {
  const rewardIdx = [];
  for (let i = 0; i < (segments || []).length; i++) {
    const t = segments[i].boxType | 0;
    if (t === 2 || t === 3 || t === 4) rewardIdx.push(i);
  }
  if (rewardIdx.length < 2) return;
  const types = rewardIdx.map((i) => segments[i].boxType | 0);
  const rank = (t) => (t === 3 ? 0 : t === 2 ? 1 : 2);
  types.sort((a, b) => rank(a) - rank(b));
  rewardIdx.forEach((i, k) => {
    segments[i].boxType = types[k];
  });
}

function hasRemainingWeaponBoxes(state) {
  return (state.waves || []).some((w) =>
    (w.segments || []).some((s) => s.alive && (s.boxType | 0) === 3)
  );
}

function openWeaponChest(state) {
  const choices = rollWeaponChoices(state, 3);
  if (choices.length) {
    state.weaponPick = choices;
    state.boxRewardKind = 'weapon';
    state.paused = true;
    state.endPickTimer = 0;
    state.weaponChestOpened = true;
    preloadChoiceIcons(choices, 'weapon');
    return true;
  }
  // 无可选武器：武器阶段结束，允许后续伤害词条
  state.weaponChestOpened = true;
  return false;
}

function openSegmentBox(state, boxType) {
  if (state.buffPick || state.weaponPick) return false;
  let t = boxType | 0;
  // 尚未开过武器箱时，词条/高级词条先改开武器（兜底表数据顺序）
  if ((t === 2 || t === 4) && !state.weaponChestOpened) {
    if (openWeaponChest(state)) return true;
    // 已无武器可选，继续按原类型发词条
  }
  if (t === 3) {
    if (openWeaponChest(state)) return true;
    state.boxRewardKind = 'word';
    return offerWordCards(state);
  }
  if (t === 4) {
    state.boxRewardKind = 'premium';
    state.wordHighQuality = Math.max(state.wordHighQuality || 0, 2);
    return offerWordCards(state);
  }
  if (t === 2) {
    state.boxRewardKind = 'word';
    return offerWordCards(state);
  }
  return false;
}

/** 只抽增强子弹相关词条 */
function offerBulletWords(state) {
  const picks = Config.getRandomWords(3, state.difficulty, state.wordHighQuality || 0, {
    ...getWordPickOpts(state),
    bulletBoostOnly: true,
  });
  if (!picks.length) {
    // 无子弹词条时退回普通词条池，避免空宝箱
    return offerWordCards(state);
  }
  state.buffPick = picks;
  state.paused = true;
  state.endPickTimer = 0;
  return true;
}

function shuffleInPlace(arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const t = arr[i];
    arr[i] = arr[j];
    arr[j] = t;
  }
  return arr;
}

function rollWeaponChoices(state, count) {
  const owned = new Set((state.weapons || []).map((w) => String(w.weaponId)));
  // 部分关卡 weaponChoose 为空（如第3关），用通用副武器池兜底，避免武器箱变成空停顿
  const configured = Config.parseCsvNums((state.level && state.level.weaponChoose) || '');
  const fallback = [3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 14, 15, 18, 19, 21, 22, 23, 24, 25, 26, 27];
  let pool = (configured.length ? configured : fallback)
    .map(String)
    .filter((id) => id && !owned.has(id) && Config.getSkill(id));
  if (pool.length < count) {
    const extra = (Config.getAllWeapons() || [])
      .map((s) => String(s.id))
      .filter((id) => id && !owned.has(id) && !pool.includes(id) && id !== '1');
    shuffleInPlace(extra);
    pool = pool.concat(extra);
  }
  shuffleInPlace(pool);
  return pool.slice(0, count).map((id) => Config.getSkill(id)).filter(Boolean);
}

function applyWeaponPick(state, skill) {
  if (!skill) {
    clearPickState(state);
    return false;
  }
  const wid = String(skill.id);
  if ((state.weapons || []).some((w) => String(w.weaponId) === wid)) {
    clearPickState(state);
    return false;
  }
  // 局内立即装备，并解锁写入存档（槽位上限与仓库一致；绝不挤掉主武器药丸）
  const raw = PlayerData.getRaw();
  raw.weapons[wid] = raw.weapons[wid] || { level: 0, unlocked: true };
  raw.weapons[wid].unlocked = true;
  let eq = (raw.equipped || []).map(String);
  if (eq.indexOf('1') < 0) eq.unshift('1');
  if (eq.indexOf(wid) < 0) {
    if (eq.length >= Config.MAX_EQUIP_SLOTS) {
      for (let i = 0; i < eq.length; i++) {
        if (eq[i] !== '1') {
          eq.splice(i, 1);
          break;
        }
      }
    }
    if (eq.length < Config.MAX_EQUIP_SLOTS) eq.push(wid);
  }
  raw.equipped = eq;
  PlayerData.save();
  state.weapons.push(makeWeaponSlot(wid, state.weapons.length, state.weapons.length + 1));
  state.weaponChestOpened = true;
  relayoutWeaponOffsets(state);
  clearPickState(state);
  pushFloat(state, state.playerX, state.playerY - 60, `获得 ${skill.skillname || '副武器'}`, '#ffe566');
  return true;
}

function getWordPickOpts(state) {
  const ownedWeaponIds = (state.weapons || []).map((w) => String(w.weaponId));
  const weaponLevels = {};
  ownedWeaponIds.forEach((wid) => {
    const wpn = PlayerData.getWeapon(wid);
    weaponLevels[wid] = (wpn && wpn.level) || 0;
  });
  return {
    ownedWeaponIds,
    weaponLevels,
    pickedWordIds: state.pickedWordIds || [],
  };
}

function offerWordCards(state) {
  const picks = Config.getRandomWords(3, state.difficulty, state.wordHighQuality || 0, getWordPickOpts(state));
  if (!picks.length) return false;
  state.buffPick = picks;
  state.paused = true;
  state.endPickTimer = 0;
  preloadChoiceIcons(picks, 'word');
  return true;
}

/**
 * BuffType（Const_Game）→ 局内 state.buffs
 * 1连续攻击 2暴击几率 3攻击速度 4暴击伤害 5伤害加成 6穿透次数
 * 13子弹数量 16子弹速度 18穿透效果 …
 */
function applyBuffRow(state, buff) {
  if (!buff) return false;
  const vt = parseInt(buff.valuetype, 10) || 0;
  const val = parseFloat(buff.value) || 0;
  switch (vt) {
    case 2: // 暴击几率（表多为百分比）
      state.buffs.crit += val / 100;
      return true;
    case 3: // 攻击速度
      state.buffs.fireRate *= 1 + val / 100;
      return true;
    case 4: // 暴击伤害
      state.buffs.critDmg += val;
      return true;
    case 5: // 伤害加成
      state.buffs.dmgMul *= 1 + val / 100;
      return true;
    case 6: // 穿透次数
    case 18: // 穿透效果
      state.buffs.pierce = (state.buffs.pierce || 0) + Math.max(1, val || 1);
      return true;
    case 13: // 子弹数量增加
      state.buffs.projectiles += Math.max(1, val | 0);
      return true;
    case 16: // 子弹速度加成
      state.buffs.bulletSpeedMul = (state.buffs.bulletSpeedMul || 1) * (1 + val / 100);
      return true;
    case 1: // 连续攻击 → 近似提高射速
      state.buffs.fireRate *= 1 + Math.max(5, val || 10) / 100;
      return true;
    case 7: // 攻击体积变大 → 轻微伤害
      state.buffs.dmgMul *= 1.05;
      return true;
    default:
      // 未映射类型：保守 +5% 伤害，避免空选
      state.buffs.dmgMul *= 1.05;
      return false;
  }
}

function applyWordEffect(state, word) {
  if (!word) return;
  const wid = String(word.weaponId || '-1');
  // 武器专属增益：局内没有该武器则不生效
  if (wid !== '-1' && wid !== '999') {
    const has = (state.weapons || []).some((w) => String(w.weaponId) === wid);
    if (!has) return;
  }

  const buffIds = Config.parseCsvNums(word.citiaoshuzhitype || '');
  let applied = false;
  if (buffIds.length) {
    buffIds.forEach((id) => {
      const buff = Config.getBuff(id);
      if (buff) applied = applyBuffRow(state, buff) || applied;
    });
  }
  if (!applied) {
    // 表缺失时的兜底（不应作为主路径）
    state.buffs.dmgMul *= 1.08;
  }
  state.pickedWordIds = state.pickedWordIds || [];
  state.pickedWordIds.push(String(word.id));
  state.wordPicksDone++;
}

function applyWordBuff(state, word) {
  if (word) applyWordEffect(state, word);
  clearPickState(state);
}

function applyAllWordBuffs(state) {
  if (!state.buffPick || (state.wordGetAllLeft || 0) <= 0) return false;
  state.buffPick.forEach((w) => applyWordEffect(state, w));
  state.wordGetAllLeft -= 1;
  clearPickState(state);
  return true;
}

function refreshWordPick(state) {
  if (!state.buffPick) return false;
  if ((state.wordRefreshLeft || 0) <= 0) return false;
  state.wordRefreshLeft -= 1;
  state.wordHighQuality = (state.wordHighQuality || 0) + 1;
  const opts = getWordPickOpts(state);
  if (state.boxRewardKind === 'bullet') opts.bulletBoostOnly = true;
  const picks = Config.getRandomWords(3, state.difficulty, state.wordHighQuality, opts);
  if (!picks.length) return false;
  state.buffPick = picks;
  state.endPickTimer = 0;
  return true;
}

function maybeOfferWords(state) {
  // 先选完场上武器箱，再弹击杀伤害词条
  if (!state.weaponChestOpened || hasRemainingWeaponBoxes(state)) return;
  const every = 4;
  if (state.killsSinceBuff < every) return;
  state.killsSinceBuff = 0;
  offerWordCards(state);
}

function pushFloat(state, x, y, text, color) {
  state.floatTexts.push({ x, y, text, color: color || '#fff566', life: 0.7, vy: -40 });
}

/** 原作 GetGameHpProgress：死段 HP 和 / 总 HP 和 */
function getProgress(state) {
  let total = 0;
  let dead = 0;
  state.waves.forEach((w) => {
    w.segments.forEach((s) => {
      total += s.maxHp;
      if (!s.alive) dead += s.maxHp;
    });
  });
  if (!total) return 0;
  return Math.floor((dead / total) * 100);
}

function advanceWaveOrWin(state) {
  const wave = activeWave(state);
  if (wave) {
    wave.done = true;
    wave.active = false;
  }
  const next = state.waveIndex + 1;
  if (next < state.waves.length) {
    state.waveIndex = next;
    state.waves[next].active = true;
    state.waves[next].headDist = entryStartDist(state.waves[next].path);
    state.bossComingT = 1.0;
    syncActiveSegments(state);
    return;
  }
  // 若还在选词条/武器，先记 pendingWin，避免选完后卡在已 won 的战场
  if (state.buffPick || state.weaponPick) {
    state.pendingWin = true;
    return;
  }
  state.pendingWin = false;
  state.won = true;
}

function allSegmentsDead(state) {
  return !!(state && state.waves && !state.waves.some((w) => w.segments.some((s) => s.alive)));
}

function resolvePendingWin(state) {
  if (!state) return false;
  if (state.buffPick || state.weaponPick) return false;
  if (state.pendingWin || allSegmentsDead(state)) {
    if (allSegmentsDead(state)) {
      state.pendingWin = false;
      state.won = true;
      state.paused = false;
      return true;
    }
  }
  if (state.pendingWin) {
    state.pendingWin = false;
  }
  return false;
}

function clearPickState(state) {
  state.buffPick = null;
  state.weaponPick = null;
  state.boxRewardKind = null;
  state.paused = false;
  state.endPickTimer = 0;
  resolvePendingWin(state);
}

/** 临时自动选卡：优先选背包碎片/道具数最多的武器（或该武器对应词条） */
function propCountForPick(item, kind) {
  if (!item) return 0;
  const raw = kind === 'weapon' ? item.id : item.weaponId;
  const id = parseInt(raw, 10);
  if (!(id > 0) || id === 999) return 0;
  return PlayerData.getProp(id) || 0;
}

function pickBestByPropCount(list, kind) {
  if (!list || !list.length) return null;
  let best = list[0];
  let bestCount = -1;
  for (let i = 0; i < list.length; i++) {
    const item = list[i];
    const c = propCountForPick(item, kind);
    if (c > bestCount) {
      bestCount = c;
      best = item;
    }
  }
  return best;
}

/** 暂停选卡超时：自动拿道具数最多的一张 */
function autoPickBest(state) {
  if (!state) return false;
  if (state.weaponPick && state.weaponPick.length) {
    return applyWeaponPick(state, pickBestByPropCount(state.weaponPick, 'weapon'));
  }
  if (state.buffPick && state.buffPick.length) {
    applyWordBuff(state, pickBestByPropCount(state.buffPick, 'word'));
    return true;
  }
  return false;
}

/**
 * 某段 HP 归零消失后：前方存活段回退，接到后方第一个仍存活的段上，
 * 避免后方段前移填空（对齐原作 breakBody → dragonBack）。
 */
function retreatFrontToAlive(wave, deadSeg) {
  if (!wave || !deadSeg) return;
  let behind = null;
  for (let i = 0; i < wave.segments.length; i++) {
    const s = wave.segments[i];
    if (s.alive && s.index > deadSeg.index) {
      behind = s;
      break;
    }
  }
  if (!behind) return; // 打死的是当前最尾端，前方无需回退

  let frontCount = 0;
  for (let i = 0; i < wave.segments.length; i++) {
    const s = wave.segments[i];
    if (s.alive && s.index < deadSeg.index) frontCount += 1;
  }
  // behind 将成为整列第 frontCount 号位（头=0）
  const gap = waveBodyGap(wave);
  const anchorDist = Number.isFinite(behind.pathDist) ? behind.pathDist : wave.headDist - gap;
  wave.headDist = Math.max(0, anchorDist + frontCount * gap);
}

function layoutWaveSegments(wave, state) {
  const head = wave.segments.find((s) => s.alive);
  if (!head) return null;
  const gap = waveBodyGap(wave);

  const at = pointOnPath(wave.path, wave.headDist);
  head.x = at.x;
  head.y = at.y;
  head.pathDist = wave.headDist;
  head.slot = 0;
  head.visible = head.y > -60 && head.y < state.height + 40;

  let slot = 0;
  wave.segments.forEach((s) => {
    if (!s.alive) return;
    if (s === head) return;
    slot += 1;
    s.slot = slot;
    const dist = wave.headDist - slot * gap;
    if (dist < 0) {
      s.visible = false;
      s.x = wave.path[0].x;
      s.y = wave.path[0].y - 20;
      s.pathDist = dist;
      return;
    }
    const p = pointOnPath(wave.path, dist);
    s.x = p.x;
    s.y = p.y;
    s.pathDist = dist;
    s.visible = s.y > -60 && s.y < state.height + 40;
  });
  return at;
}

function updateWaveMotion(state, wave, dt) {
  // 原作每帧移动 bodyspeed 像素（约 60fps）→ 折合 bodyspeed*60 px/s
  // 入屏前加速（对齐原作 isCha 追赶），避免龙头在屏外爬很久
  const headLive = (wave.segments || []).find((s) => s.alive);
  const entering = !headLive || headLive.y < 72;
  const entryMul = entering ? 3.2 : 1;
  let statusMul = 1;
  (wave.segments || []).forEach((s) => {
    if (!s.alive) return;
    if ((s.stunT || 0) > 0) statusMul = Math.min(statusMul, 0.18);
    else if ((s.slowT || 0) > 0) statusMul = Math.min(statusMul, 0.62);
  });
  const v = Math.max(0.3, wave.bodySpeed * 60 * (state.speedMul || 1) * entryMul * statusMul);
  wave.headDist += v * dt;

  if (!wave.segments.some((s) => s.alive)) {
    advanceWaveOrWin(state);
    return;
  }

  const at = layoutWaveSegments(wave, state);
  // 走完路径 → 失败（对齐 head moveIndex >= path.length）
  if (at && (at.done || wave.headDist >= wave.pathLen - 1)) {
    state.lost = true;
  }
}

/** 当前波次存活段剩余总血（只随扣血下降，切段不会跳高） */
function getAliveHp(state) {
  let sum = 0;
  (state.segments || []).forEach((s) => {
    if (s.alive) sum += Math.max(0, s.hp);
  });
  return sum;
}

/** 扣血：只减不增，且不超过 maxHp */
function applySegmentDamage(s, dmg) {
  let dealt = Math.max(0, Number(dmg) || 0);
  if ((s.vulnT || 0) > 0) dealt *= s.vulnMul || 1.15;
  const next = Math.max(0, Math.min(s.maxHp, s.hp - dealt));
  s.hp = Math.min(s.hp, next);
  return Math.max(0, dealt);
}

function sanitizePickState(state) {
  if (state.weaponPick && (!Array.isArray(state.weaponPick) || !state.weaponPick.length)) {
    state.weaponPick = null;
  }
  if (state.buffPick && (!Array.isArray(state.buffPick) || !state.buffPick.length)) {
    state.buffPick = null;
  }
  if (state.paused && !state.buffPick && !state.weaponPick && !state.pausedByUser) {
    state.paused = false;
  }
  resolvePendingWin(state);
}

function update(state, dt) {
  sanitizePickState(state);
  if (state.bossComingT > 0) {
    state.bossComingT -= dt;
    return;
  }
  if (state.won || state.lost || state.paused || state.pausedByUser) return;
  const ts = state.timeScale || 1;
  dt *= ts;
  state.time += dt;

  state.floatTexts.forEach((f) => {
    f.life -= dt;
    f.y += f.vy * dt;
  });
  state.floatTexts = state.floatTexts.filter((f) => f.life > 0);
  (state.hitFx || []).forEach((fx) => {
    fx.life -= dt;
    fx.r += 40 * dt;
  });
  state.hitFx = (state.hitFx || []).filter((fx) => fx.life > 0);

  // 各装备武器按自身 skillcd（/fireRate，下限 0.1）发射
  state.aimAngle = -Math.PI / 2;
  state.weapons.forEach((w) => {
    const interval = WeaponRuntime.fireInterval(state, w);
    w.fireAcc = (w.fireAcc || 0) + dt;
    let guard = 0;
    while (w.fireAcc >= interval && guard++ < 8) {
      w.fireAcc -= interval;
      fireWeapon(state, w);
    }
  });

  WeaponRuntime.tickDots(state, dt, applySegmentDamage, pushFloat);
  state.segments.forEach((s) => {
    if (s.slowT > 0) s.slowT = Math.max(0, s.slowT - dt);
    if (s.stunT > 0) s.stunT = Math.max(0, s.stunT - dt);
    if (s.vulnT > 0) s.vulnT = Math.max(0, s.vulnT - dt);
  });
  if (state.weaponBuffUntil && state.time >= state.weaponBuffUntil) {
    state.weaponBuffMul = 1;
    state.weaponBuffUntil = 0;
  }
  // DoT 也可能打死段
  state.segments.forEach((s) => {
    if (s.alive && s.hp <= 0) onSegmentKilled(state, s);
  });

  // 弹道运动与副武器动画
  state.bullets.forEach((b) => {
    b.age = (b.age || 0) + dt;
    if (b.spinSpeed) b.spin = (b.spin || 0) + b.spinSpeed * dt;
    if (b.kind === 'orbit') {
      b.orbitA = (b.orbitA || 0) + (b.orbitSpeed || 3.2) * dt;
      b.x = state.playerX + Math.cos(b.orbitA) * (b.orbitR || 52);
      b.y = (state.muzzleY || state.playerY) - 28 + Math.sin(b.orbitA) * (b.orbitR || 52) * 0.55;
    } else if (b.kind === 'beam' || b.kind === 'chain') {
      b.x += 0;
      b.y += 0;
    } else if (b.kind === 'aoe') {
      b.x += b.vx * dt;
      b.y += b.vy * dt;
    } else {
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      if (b.kind === 'tornado') b.x += Math.sin(b.age * 8) * 28 * dt;
      if (b.bounce || b.kind === 'bounce') {
        if (b.x < 14) {
          b.x = 14;
          b.vx = Math.abs(b.vx);
        } else if (b.x > state.width - 14) {
          b.x = state.width - 14;
          b.vx = -Math.abs(b.vx);
        }
        if (b.y < 18) {
          b.y = 18;
          b.vy = Math.abs(b.vy);
        } else if (b.y > (state.fenceY || state.height * 0.86) - 8) {
          b.y = (state.fenceY || state.height * 0.86) - 8;
          b.vy = -Math.abs(b.vy);
        }
      }
      if (b.kind === 'meteor' && b.targetY != null && b.y >= b.targetY && !b._exploded) {
        b.y = b.targetY;
        b.x = b.targetX != null ? b.targetX : b.x;
        b._exploded = true;
        explodeAoe(state, b);
        b.life = 0;
      }
    }
    b.life -= dt;
    if (b.kind === 'aoe' && b.life <= 0 && !b._exploded) {
      b._exploded = true;
      explodeAoe(state, b);
    }
  });
  state.bullets = state.bullets.filter((b) => b.life > 0 && b.y > -120 && b.y < state.height + 60 && b.x > -80 && b.x < state.width + 80);

  state.bullets.forEach((b) => {
    if (b.kind === 'aoe' || b.kind === 'meteor') return;
    if (b.kind === 'chain') {
      resolveChain(state, b);
      return;
    }
    if (b.kind === 'beam') {
      damageBeam(state, b);
      return;
    }
    if (b.kind === 'slash') {
      damageRadius(state, b, b.aoeR || 78, true);
      return;
    }
    if (b.kind === 'orbit' || b.kind === 'tornado' || b.kind === 'wave') {
      if (b.kind === 'wave') b.hitR = 18 + (b.age || 0) * 64;
      damageRadius(state, b, b.hitR || 28, false);
      return;
    }
    for (let i = 0; i < state.segments.length; i++) {
      const s = state.segments[i];
      if (!s.alive || !s.visible) continue;
      const sid = s.index;
      if (b.hitIds && b.hitIds[sid]) continue;
      const hitR = SEGMENT_RADIUS + 10 + (b.scale || 0.5) * 6;
      if (Math.hypot(b.x - s.x, b.y - s.y) < hitR) {
        if (b.explodeOnHit || b.kind === 'burst') {
          explodeAoe(state, b);
          b.life = 0;
          break;
        }
        hurtSegment(state, s, b, b.tint || (b.isCrit ? '#ff6b6b' : '#fff566'));
        if (!b.hitIds) b.hitIds = {};
        b.hitIds[sid] = 1;
        const pierceLeft = b.pierce | 0;
        if (pierceLeft > 0) b.pierce = pierceLeft - 1;
        else b.life = 0;
        if (b.life <= 0) break;
      }
    }
  });

  const wave = activeWave(state);
  if (wave && !wave.done) updateWaveMotion(state, wave, dt);
}

function hurtSegment(state, s, b, color) {
  const dealt = applySegmentDamage(s, b.dmg);
  const shown = Math.max(1, Math.floor(Math.max(0, dealt)));
  pushFloat(state, s.x, s.y - 10, '-' + shown, color || (b.isCrit ? '#ff6b6b' : '#fff566'));
  state.hitFx.push({ x: s.x, y: s.y, life: 0.28, r: 8, color: b.tint || '#ffe566' });
  if (b.burn) WeaponRuntime.applyDot(state, s, 'burn', b.dmg);
  if (b.poison) WeaponRuntime.applyDot(state, s, 'poison', b.dmg);
  if (b.slow) s.slowT = Math.max(s.slowT || 0, 1.6);
  if (b.stun) s.stunT = Math.max(s.stunT || 0, 0.45);
  if (b.vuln) {
    s.vulnT = Math.max(s.vulnT || 0, 2.2);
    s.vulnMul = 1.18;
  }
  if (b.atkBuff) {
    state.weaponBuffMul = 1.15;
    state.weaponBuffUntil = (state.time || 0) + 3;
  }
  if (b.execute && s.maxHp > 0 && s.hp / s.maxHp <= 0.1) s.hp = 0;
  if (s.hp <= 0) onSegmentKilled(state, s);
}

function damageRadius(state, b, radius, once) {
  state.segments.forEach((s) => {
    if (!s.alive || !s.visible) return;
    const sid = s.index;
    if (once) {
      if (b.hitIds && b.hitIds[sid]) return;
    } else if (b.hitCd && b.hitCd[sid] != null && state.time - b.hitCd[sid] < 0.32) {
      return;
    }
    if (Math.hypot(b.x - s.x, b.y - s.y) > radius + SEGMENT_RADIUS) return;
    hurtSegment(state, s, b, b.tint || '#ffe566');
    if (!b.hitIds) b.hitIds = {};
    b.hitIds[sid] = 1;
    if (!b.hitCd) b.hitCd = {};
    b.hitCd[sid] = state.time;
  });
}

function damageBeam(state, b) {
  const len = b.beamLen || 160;
  const half = (b.beamW || 16) * 0.5 + 8;
  const top = b.y - len;
  state.segments.forEach((s) => {
    if (!s.alive || !s.visible) return;
    const sid = s.index;
    if (b.hitIds && b.hitIds[sid]) return;
    if (Math.abs(s.x - b.x) > half + SEGMENT_RADIUS) return;
    if (s.y > b.y + 8 || s.y < top - SEGMENT_RADIUS) return;
    hurtSegment(state, s, b, b.tint || '#7fe7ff');
    if (!b.hitIds) b.hitIds = {};
    b.hitIds[sid] = 1;
  });
}

function resolveChain(state, b) {
  if (b._chained) return;
  b._chained = true;
  const alive = state.segments.filter((s) => s.alive && s.visible);
  alive.sort((a, c) => Math.hypot(a.x - b.x, a.y - b.y) - Math.hypot(c.x - b.x, c.y - b.y));
  const links = [{ x: b.x, y: b.y }];
  let fromX = b.x;
  let fromY = b.y;
  const used = {};
  for (let n = 0; n < 4 && alive.length; n++) {
    let best = null;
    let bestD = n === 0 ? 420 : 120;
    for (let i = 0; i < alive.length; i++) {
      const s = alive[i];
      if (used[s.index]) continue;
      const d = Math.hypot(s.x - fromX, s.y - fromY);
      if (d < bestD) {
        bestD = d;
        best = s;
      }
    }
    if (!best) break;
    used[best.index] = 1;
    links.push({ x: best.x, y: best.y });
    hurtSegment(state, best, b, b.tint || '#9ad7ff');
    fromX = best.x;
    fromY = best.y;
  }
  b.links = links;
  state.hitFx.push({ x: b.x, y: b.y - 40, life: 0.28, r: 12, color: b.tint || '#9ad7ff', links });
}

function explodeAoe(state, b) {
  const r = b.aoeR || 48;
  state.hitFx.push({ x: b.x, y: b.y, life: 0.38, r: r * 0.45, color: b.tint || '#e67e22' });
  state.segments.forEach((s) => {
    if (!s.alive || !s.visible) return;
    if (Math.hypot(b.x - s.x, b.y - s.y) <= r + SEGMENT_RADIUS) {
      hurtSegment(state, s, b, b.tint || '#ff9800');
    }
  });
  const shards = b.fragments | 0;
  if (shards > 0 && !b._sharded) {
    b._sharded = true;
    for (let i = 0; i < shards; i++) {
      const ang = -Math.PI / 2 + (i - (shards - 1) / 2) * 0.7;
      const spd = 180;
      state.bullets.push({
        x: b.x,
        y: b.y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        weaponId: b.weaponId,
        bulletId: '62',
        attackres: 'bullet_liuxingSuiPian',
        skilllogic: b.skilllogic,
        dmg: Math.max(1, (b.dmg || 0) * 0.5),
        isCrit: false,
        life: 0.9,
        angle: ang,
        pierce: 0,
        scale: 0.7,
        kind: 'spin',
        anim: 'spin',
        spin: 0,
        spinSpeed: 12,
        age: 0,
        hitIds: {},
        tint: b.tint || '#ffb347',
        slow: !!b.slow,
        stun: !!b.stun,
        vuln: !!b.vuln,
        execute: !!b.execute,
        atkBuff: !!b.atkBuff,
      });
    }
  }
}

function onSegmentKilled(state, s) {
  if (!s || s._killHandled) return;
  if (s.hp > 0) return;
  s._killHandled = true;
  s.alive = false;
  s.visible = false;
  state.kills++;
  const wave = activeWave(state);
  if (wave) {
    retreatFrontToAlive(wave, s);
    layoutWaveSegments(wave, state);
  }
  let opened = false;
  if (s.boxType) {
    opened = openSegmentBox(state, s.boxType);
    pushFloat(state, s.x, s.y - 24, s.boxType === 3 ? '武器箱!' : '宝箱!', '#ffd54f');
  }
  const cleared = state.segments.every((seg) => !seg.alive);
  // 最后一节怪不要再额外弹“每N击词条”，否则通关时选卡点偏会卡死
  if (!opened && !cleared) {
    state.killsSinceBuff++;
    maybeOfferWords(state);
  }
  if (cleared) {
    advanceWaveOrWin(state);
  }
}

function revive(state) {
  if (state.revivesLeft <= 0) return false;
  state.revivesLeft--;
  state.lost = false;
  const wave = activeWave(state);
  if (wave) {
    const back = Config.parseCsvNums((state.level && state.level.dragonbackdis) || '800');
    const push = back[state.waveIndex] || back[0] || 800;
    wave.headDist = Math.max(0, wave.headDist - Math.min(push, wave.pathLen * 0.35));
  }
  return true;
}

function finishRewards(state) {
  return Config.getLevelAwards(state.level, state.difficulty);
}

module.exports = {
  createBattle,
  update,
  revive,
  applyWordBuff,
  applyAllWordBuffs,
  refreshWordPick,
  applyWeaponPick,
  autoPickBest,
  pickBestByPropCount,
  openSegmentBox,
  getProgress,
  getAliveHp,
  finishRewards,
  sanitizePickState,
  resolvePendingWin,
  SEGMENT_RADIUS,
  PLAYER_Y_RATIO,
  FENCE_Y_RATIO,
};
