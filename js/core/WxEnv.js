/**
 * Minimal wx / canvas shim for Node syntax checks and browser-like GameGlobal.
 */
function createMemoryStorage() {
  const map = {};
  return {
    getStorageSync(key) {
      return map[key];
    },
    setStorageSync(key, val) {
      map[key] = val;
    },
    removeStorageSync(key) {
      delete map[key];
    },
  };
}

function ensureWx() {
  const g = typeof GameGlobal !== 'undefined' ? GameGlobal : typeof global !== 'undefined' ? global : {};
  if (typeof g.wx === 'undefined') {
    const mem = createMemoryStorage();
    g.wx = {
      getSystemInfoSync() {
        return { windowWidth: 375, windowHeight: 667, pixelRatio: 2 };
      },
      createCanvas() {
        return { width: 375, height: 667, getContext: () => null };
      },
      getStorageSync: mem.getStorageSync,
      setStorageSync: mem.setStorageSync,
      removeStorageSync: mem.removeStorageSync,
      onTouchStart() {},
      onTouchMove() {},
      onTouchEnd() {},
      createInnerAudioContext() {
        return { src: '', loop: false, play() {}, stop() {}, destroy() {}, onError() {}, onEnded() {} };
      },
      createImage() {
        const img = {
          width: 0,
          height: 0,
          _src: '',
          onload: null,
          onerror: null,
        };
        Object.defineProperty(img, 'src', {
          get() {
            return img._src;
          },
          set(v) {
            img._src = v;
            setTimeout(() => {
              if (typeof img.onerror === 'function') img.onerror();
            }, 0);
          },
        });
        return img;
      },
    };
  }
  if (typeof global !== 'undefined' && !global.wx) {
    global.wx = g.wx;
  }
  return g.wx;
}

module.exports = { ensureWx };