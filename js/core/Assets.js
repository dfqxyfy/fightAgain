const assetMap = require('../data/assetMap.js');

const REMOTE_PREFIX = 'assets/remote/';
const cache = {};
const pending = {};
const failed = new Set();

function resolve(key) {
  if (!key) return null;
  const rel = assetMap[key];
  if (!rel) return null;
  return REMOTE_PREFIX + rel;
}

function hasKey(key) {
  return !!assetMap[key];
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
  const label = String(key).slice(0, 8);
  ctx.fillText(label, x + w / 2, y + h / 2);
  ctx.restore();
  return false;
}

function getPropIcon(propId) {
  return 'prop_' + propId;
}

function getWeaponIcon(id) {
  return 'wuqi_' + id;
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
  if (!word) return 'skill_0001';
  const ic = word.icon || word.Icon;
  if (ic && hasKey(ic)) return ic;
  return hasKey('skill_0001') ? 'skill_0001' : null;
}

module.exports = {
  REMOTE_PREFIX,
  resolve,
  hasKey,
  getImage,
  preload,
  isLoaded,
  drawImage,
  getPropIcon,
  getWeaponIcon,
  getMonsterIcon,
  getCollectibleIcon,
  getWordIcon,
};