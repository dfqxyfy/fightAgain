const assetMap = require('../data/assetMap.js');

const REMOTE_PREFIX = 'assets/remote/';
const ASSETS_PREFIX = 'assets/';
const cache = {};
const pending = {};
const failed = new Set();

function poseFile(key) {
  if (!key) return null;
  const s = String(key);
  if (s === 'battle_floor_sand') return 'local/composed/battle_floor.png';
  if (s.indexOf('headpose_') === 0) return 'local/composed/head_' + s.slice(9) + '.png';
  if (s.indexOf('bodypose_') === 0) return 'local/composed/body_' + s.slice(9) + '.png';
  return null;
}

function resolve(key) {
  if (!key) return null;
  const pose = poseFile(key);
  if (pose) return ASSETS_PREFIX + pose;
  const rel = assetMap[key];
  if (!rel) return null;
  // local copies live under assets/local/...; remotes under assets/remote/...
  if (rel.indexOf('local/') === 0) return ASSETS_PREFIX + rel;
  return REMOTE_PREFIX + rel;
}

function hasKey(key) {
  if (poseFile(key)) return true;
  return !!assetMap[key];
}

function poseKey(kind, skin) {
  const raw = String(skin || '01');
  const pad = raw.length >= 2 ? raw : raw.padStart(2, '0');
  return (kind === 'head' ? 'headpose_' : 'bodypose_') + pad;
}

let bulletKeys = null;
function bulletKeyList() {
  if (bulletKeys) return bulletKeys;
  bulletKeys = Object.keys(assetMap);
  return bulletKeys;
}

const BULLET_ALIAS = {
  bullet_aixin: ['aixin', 'res_aixin'],
  bullet_jiazhi: ['bulletImg_jiazhi'],
  bullet_dianqiu: ['bulletImg_dianqiu'],
  bullet_bangzhi_send: ['bulletImg_bangzhi'],
  bullet_bangzhi_rao: ['bulletImg_bangzhi'],
  bullet_bangzhi_chui: ['bulletImg_bangzhi'],
  bullet_bangzhi_qiu: ['bulletImg_bangzhi'],
  bullet_dilei: ['bulletImg_lei', 'bulletspine_leiqiu_wuqi_7_zd'],
  bullet_lineLei: ['bulletImg_lei', 'bulletImg_line'],
  bullet_liuxing: ['bulletspine_liuxing_yunshi_00', 'bulletspine_liuxing_eff_yszx_yunshi'],
  bullet_maxLiuxing: ['bulletspine_liuxing_yunshit_00', 'bulletspine_liuxing_yunshi_00'],
  bullet_liuxingSuiPian: ['bulletspine_liuxing_yunshi_00'],
  bullet_zhongdu: ['bulletspine_zhongdu_qiu'],
  bullet_guci: ['bulletspine_guci_guci'],
  bullet_maxguci: ['bulletspine_guci_guci'],
  bullet_jiguang: ['bulletspine_jiguang_jiguang_1', 'bulletspine_chongjibo_jiguangpao'],
  bullet_moguyun: ['bulletspine_moguyun'],
  bullet_anmobang: ['bulletspine_anmobang_amnobang'],
  bullet_longjuanfeng: ['bulletspine_longjuanfeng_longjuanfeng'],
  bullet_maxlongjuanfeng: ['bulletspine_longjuanfeng_longjuanfeng'],
  bullet_chuchanqi: ['bulletspine_chuchanqi_shandain'],
  bullet_dashoushudao: ['bulletspine_dashousudao_dao', 'bulletspine_dashousudao_dandao'],
  bullet_shoushudaojianqi: ['bulletspine_dashoushudaojianqi_shoushudao'],
  bullet_minxiaodao: ['bulletspine_小刀_dandao_1'],
  bullet_maxdao: ['bulletImg_daoren'],
  bullet_yiliao: ['bulletspine_yiliaota_wuqi_4'],
  bullet_lianggenmao: ['bulletspine_liangmao_mao_1'],
  bullet_zhuazhi: ['bulletspine_guizhua_shou'],
  bullet_longtou: ['bulletImg_longtong'],
};

/** 按 dragonbullet.attackres 映射到现有弹道图 */
function resolveBulletKey(attackres) {
  const res = String(attackres || '');
  const suffix = res.replace(/^bullet_/, '');
  const candidates = [];
  if (res) candidates.push(res);
  if (suffix) {
    candidates.push('bulletImg_' + suffix);
    candidates.push('bulletspine_' + suffix);
  }
  (BULLET_ALIAS[res] || []).forEach((k) => candidates.push(k));
  for (let i = 0; i < candidates.length; i++) {
    if (candidates[i] && hasKey(candidates[i]) && !poseFile(candidates[i])) return candidates[i];
  }
  if (suffix) {
    const keys = bulletKeyList();
    const prefixes = ['bulletspine_' + suffix, 'bulletImg_' + suffix, 'bulletspine_' + suffix.toLowerCase()];
    for (let p = 0; p < prefixes.length; p++) {
      for (let i = 0; i < keys.length; i++) {
        if (keys[i].indexOf(prefixes[p]) === 0) return keys[i];
      }
    }
    const low = suffix.toLowerCase();
    for (let i = 0; i < keys.length; i++) {
      const k = keys[i];
      if (k.indexOf('bulletspine_') === 0 && k.toLowerCase().indexOf(low) >= 0) return k;
    }
  }
  return hasKey('bulletImg_zidan') ? 'bulletImg_zidan' : null;
}

function createImg() {
  if (typeof wx !== 'undefined' && wx.createImage) return wx.createImage();
  if (typeof Image !== 'undefined') return new Image();
  return null;
}

function flushPending(key, img) {
  const list = pending[key];
  if (!list) return;
  delete pending[key];
  list.forEach((cb) => {
    try {
      cb(img);
    } catch (e) {
      /* ignore */
    }
  });
}

function getImage(key, cb) {
  if (cache[key]) {
    if (cb) cb(cache[key]);
    return cache[key];
  }
  if (failed.has(key)) {
    if (cb) cb(null);
    return null;
  }
  const path = resolve(key);
  if (!path) {
    failed.add(key);
    if (cb) cb(null);
    return null;
  }
  if (pending[key]) {
    if (cb) pending[key].push(cb);
    return null;
  }
  pending[key] = cb ? [cb] : [];
  const img = createImg();
  if (!img) {
    failed.add(key);
    flushPending(key, null);
    return null;
  }
  img.onload = function onLoad() {
    cache[key] = img;
    flushPending(key, img);
  };
  img.onerror = function onErr() {
    failed.add(key);
    flushPending(key, null);
  };
  img.src = path;
  return null;
}

function preload(keys, onDone) {
  const list = (keys || []).filter(Boolean);
  if (!list.length) {
    if (onDone) onDone();
    return;
  }
  let left = list.length;
  const tick = () => {
    left -= 1;
    if (left <= 0 && onDone) onDone();
  };
  list.forEach((key) => getImage(key, tick));
}

function isLoaded(key) {
  return !!cache[key];
}

function hashKey(key) {
  let h = 0;
  const s = String(key);
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return Math.abs(h);
}

function placeholderColor(key) {
  const palette = ['#5dade2', '#2ecc71', '#9b59b6', '#e67e22', '#1abc9c', '#e74c3c'];
  return palette[hashKey(key) % palette.length];
}

function drawImage(ctx, key, x, y, w, h) {
  const img = cache[key];
  if (img && img.width > 0 && img.height > 0) {
    try {
      ctx.drawImage(img, x, y, w, h);
      return true;
    } catch (e) {
      /* fall through */
    }
  }
  const col = placeholderColor(key);
  const r = Math.min(8, w / 4, h / 4);
  ctx.save();
  ctx.fillStyle = col;
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.font = `10px sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  // 图标未加载时不刷 skill_/wuqi_ 资源名；异步拉图后下一帧会正常显示
  const raw = String(key || '');
  if (/(^|\/)(skill_|wuqi_|prop_)/.test(raw) || raw.indexOf('res/prop/wuqi') === 0) {
    getImage(key);
  } else {
    ctx.fillText(raw.slice(0, 8), x + w / 2, y + h / 2);
  }
  ctx.restore();
  return false;
}

/** 弹道图若是横向/纵向序列帧，只取首帧，避免整张图集铺上 */
function drawBulletImage(ctx, key, x, y, w, h) {
  const img = cache[key];
  if (!img || !(img.width > 0)) return drawImage(ctx, key, x, y, w, h);
  let sx = 0;
  let sy = 0;
  let sw = img.width;
  let sh = img.height;
  if (img.width > img.height * 2.2) {
    sw = img.height;
  } else if (img.height > img.width * 2.2) {
    sh = img.width;
  }
  const s = Math.min(w / sw, h / sh);
  const dw = sw * s;
  const dh = sh * s;
  try {
    ctx.drawImage(img, sx, sy, sw, sh, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
    return true;
  } catch (e) {
    return drawImageFit(ctx, key, x, y, w, h);
  }
}

function drawImageRegion(ctx, key, sx, sy, sw, sh, x, y, w, h) {
  const img = cache[key];
  if (img && img.width > 0 && img.height > 0) {
    try {
      ctx.drawImage(img, sx, sy, sw, sh, x, y, w, h);
      return true;
    } catch (e) {
      /* fall through */
    }
  }
  return drawImage(ctx, key, x, y, w, h);
}

/** 按原图比例适配目标框（contain） */
function drawImageFit(ctx, key, x, y, w, h) {
  const img = cache[key];
  if (!img || !(img.width > 0)) return drawImage(ctx, key, x, y, w, h);
  const s = Math.min(w / img.width, h / img.height);
  const dw = img.width * s;
  const dh = img.height * s;
  return drawImage(ctx, key, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
}

/**
 * 精灵条取帧：rows/cols 均分；frame 从 0 起。
 * 挂机宝箱 guaji_box 为竖向帧条时用 cols=1,rows=3。
 */
function drawImageFrame(ctx, key, frame, cols, rows, x, y, w, h) {
  const img = cache[key];
  if (!img || !(img.width > 0)) return drawImage(ctx, key, x, y, w, h);
  const c = Math.max(1, cols || 1);
  const r = Math.max(1, rows || 1);
  const fw = img.width / c;
  const fh = img.height / r;
  const fi = Math.max(0, frame | 0) % (c * r);
  const sx = (fi % c) * fw;
  const sy = Math.floor(fi / c) * fh;
  try {
    ctx.drawImage(img, sx, sy, fw, fh, x, y, w, h);
    return true;
  } catch (e) {
    return drawImage(ctx, key, x, y, w, h);
  }
}

function getPropIcon(propId) {
  return 'prop_' + propId;
}

function getWeaponIcon(id) {
  const wid = String(id || '').trim();
  if (!wid) return 'wuqi_1';
  const keys = ['wuqi_' + wid, 'res/prop/wuqi_' + wid, 'res/prop/wuqi/' + wid];
  for (let i = 0; i < keys.length; i++) {
    if (hasKey(keys[i])) return keys[i];
  }
  return 'wuqi_' + wid;
}

function getMonsterIcon(nameOrId) {
  if (!nameOrId) return 'guaiwu_1';
  const raw = String(nameOrId);
  if (hasKey(raw)) return raw;
  // bossSpineName like bdjh_40
  if (raw.indexOf('bdjh_') === 0 && hasKey(raw)) return raw;
  if (hasKey('bdjh_' + raw.replace(/^bdjh_/, ''))) return 'bdjh_' + raw.replace(/^bdjh_/, '');
  if (hasKey('guaiwu_' + raw)) return 'guaiwu_' + raw;
  const cleaned = raw.replace(/^guaiwu_/, '').replace(/^bdjh_/, '');
  if (hasKey('guaiwu_' + cleaned)) return 'guaiwu_' + cleaned;
  if (hasKey('bdjh_' + cleaned)) return 'bdjh_' + cleaned;
  // pad numbers e.g. bdjh_7 -> bdjh_07
  if (/^\d+$/.test(cleaned)) {
    const pad = cleaned.padStart(2, '0');
    if (hasKey('bdjh_' + pad)) return 'bdjh_' + pad;
    if (hasKey('guaiwu_' + pad)) return 'guaiwu_' + pad;
  }
  return hasKey('guaiwu_1') ? 'guaiwu_1' : raw;
}

function getCollectibleIcon(id) {
  const k = 'icon_' + id;
  return hasKey(k) ? k : 'icon_1';
}

function getWordIcon(word) {
  if (!word) return hasKey('skill_0001') ? 'skill_0001' : null;
  // 武器专属词条优先显示对应副武器道具图，避免 skill_ 未加载时只剩「副武器」占位字
  const wid = String(word.weaponId || '').trim();
  if (wid && wid !== '-1' && wid !== '999') {
    const weaponIcon = getWeaponIcon(wid);
    if (weaponIcon && hasKey(weaponIcon)) return weaponIcon;
  }
  const ic = String(word.icon || word.Icon || '');
  if (!ic) return hasKey('skill_0001') ? 'skill_0001' : null;
  // dragonword.icon 多为 skill_1002；assetMap 同时有 skill_ / 纯数字 / res/gameWord/ 三种 key
  const candidates = [
    ic,
    ic.replace(/^skill_/, ''),
    'res/gameWord/' + ic,
    ic.indexOf('skill_') === 0 ? null : 'skill_' + ic,
  ];
  for (let i = 0; i < candidates.length; i++) {
    const k = candidates[i];
    if (k && hasKey(k)) return k;
  }
  return hasKey('skill_0001') ? 'skill_0001' : ic;
}

module.exports = {
  REMOTE_PREFIX,
  resolve,
  hasKey,
  getImage,
  preload,
  isLoaded,
  drawImage,
  drawImageFit,
  drawImageFrame,
  drawImageRegion,
  drawBulletImage,
  poseKey,
  resolveBulletKey,
  getPropIcon,
  getWeaponIcon,
  getMonsterIcon,
  getCollectibleIcon,
  getWordIcon,
};