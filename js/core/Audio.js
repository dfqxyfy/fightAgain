const Assets = require('./Assets.js');

let muted = false;
const contexts = {};
let bgmId = null;

function getCtx(id) {
  if (contexts[id]) return contexts[id];
  if (typeof wx === 'undefined' || !wx.createInnerAudioContext) return null;
  try {
    const ctx = wx.createInnerAudioContext();
    ctx.onError(() => {});
    contexts[id] = ctx;
    return ctx;
  } catch (e) {
    return null;
  }
}

function stopBgm() {
  if (!bgmId) return;
  const ctx = contexts[bgmId];
  if (ctx) {
    try {
      ctx.stop();
    } catch (e) {
      /* ignore */
    }
  }
  bgmId = null;
}

function playBgm(key) {
  if (muted) return;
  const path = Assets.resolve(key);
  if (!path) return;
  stopBgm();
  const id = 'bgm_' + key;
  const ctx = getCtx(id);
  if (!ctx) return;
  try {
    ctx.loop = true;
    ctx.src = path;
    ctx.play();
    bgmId = id;
  } catch (e) {
    /* ignore */
  }
}

function playSfx(key) {
  if (muted) return;
  const path = Assets.resolve(key);
  if (!path) return;
  const id = 'sfx_' + key + '_' + Date.now();
  const ctx = getCtx(id);
  if (!ctx) return;
  try {
    ctx.loop = false;
    ctx.src = path;
    ctx.play();
    ctx.onEnded(() => {
      try {
        ctx.destroy();
      } catch (e) {
        /* ignore */
      }
      delete contexts[id];
    });
  } catch (e) {
    delete contexts[id];
  }
}

function setMuted(v) {
  muted = !!v;
  if (muted) {
    stopBgm();
    Object.keys(contexts).forEach((k) => {
      try {
        contexts[k].stop();
      } catch (e) {
        /* ignore */
      }
    });
  }
}

function isMuted() {
  return muted;
}

module.exports = {
  setMuted,
  isMuted,
  playBgm,
  playSfx,
  stopBgm,
  playBgmHall() {
    if (Assets.hasKey('dt_bgm')) playBgm('dt_bgm');
  },
  playBgmFight() {
    if (Assets.hasKey('fight_bgm')) playBgm('fight_bgm');
  },
  playClick() {
    playSfx(Assets.hasKey('Click') ? 'Click' : 'ui_close');
  },
  playHit() {
    playSfx(Assets.hasKey('atk_shouji') ? 'atk_shouji' : 'atk_A');
  },
  playWin() {
    playSfx(Assets.hasKey('win') ? 'win' : 'reward');
  },
  playLose() {
    playSfx(Assets.hasKey('lose') ? 'lose' : 'death');
  },
  playUpgrade() {
    playSfx(Assets.hasKey('level_up') ? 'level_up' : 'qianghua');
  },
};