const { ensureWx } = require('./core/WxEnv.js');
const Config = require('./core/Config.js');
const PlayerData = require('./core/PlayerData.js');
const Assets = require('./core/Assets.js');
const Audio = require('./core/Audio.js');
const UI = require('./ui/UI.js');
const HallScene = require('./ui/HallScene.js');
const BattleScene = require('./ui/BattleScene.js');
const ResultScene = require('./ui/ResultScene.js');
const Combat = require('./systems/Combat.js');

const wxApi = ensureWx();
Config.init();
PlayerData.init(wxApi);

let canvas;
let ctx;
let width = 375;
let height = 667;
let dpr = 1;

let mode = 'hall';
let hall = null;
let battle = null;
let result = null;
let lastT = Date.now();
let booted = false;

const CRITICAL_KEYS = [
  'Toolbar_0',
  'Toolbar_1',
  'Toolbar_select',
  'prop_1001',
  'prop_1002',
  'prop_1003',
  'button_green',
  'button_blue',
  'diban_0',
  'diban_1',
  'di_2',
  'wuqi_1',
  'role_1',
  'hall_bear',
  'aura_resonance',
  'jinJieView_role',
  'zhanLiIcon',
  'word_target',
  'tili_1',
  'bg',
  'bg_1',
  'fight_bg_1',
  'fight_bg_2',
  'fight_bg_6',
  'fight_btn_green',
  'fight_btn_yellow',
  'fight_btn_purple',
  'fight_btn_blue',
  'fight_banner',
  'fight_guang',
  'fight_jindu_1',
  'fight_jindu_2',
  'fight_xiang_1',
  'fight_xiang_2',
  'fight_jiantou',
  'kulou_1',
  'kulou_2',
  'kulou_3',
  'dong_1_1',
  'dong_1_2',
  'dong_1_3',
  'denji_3',
  'chongzhi_0',
  'icon_fuben',
  'icon_d_touxiang',
  'icon_d_denji',
  'prop_1004',
  'task',
  'chouka_icon',
  'baoxiang_icon2',
  'levelChange',
  'res/fighting/hallSpineIcon/icon_1',
  'res/fighting/hallSpineIcon/icon_4',
  'weaponTask',
  'addzhuomian',
  'nandu_jiantou_1',
  'nandu_suo',
  'nandu_di_1',
  'nandu_di_2',
  'nandu_di_3',
  'jindu_1',
  'jindu_2',
  'jindu_xiang_1',
  'jindu_xiang_2',
  'guaji_box',
  'zhanli_ani',
  'icon_dazao',
  'icon_shop',
  'icon_magic',
  'icon_shield',
  'icon_activity',
  'levelChange',
  'baoxiang_1',
  'baoxiang_2',
  'zhujue_01',
  'hall_bear',
  'cartoon_dragon_head',
  'cartoon_longtou',
  'xiaoxiong',
  'skill_0001',
  'skill_1002',
  'res/word/di_1',
  'res/word/di_2',
  'res/word/di_3',
  'res/word/di_4',
  'res/word/biao_1',
  'res/word/biao_2',
  'res/word/biao_3',
  'res/word/biao_4',
  'res/word/biao_5',
  'wall_1',
  'baoxiang_1',
  'wuqi_1',
  'Click',
  'dt_bgm',
  'fight_bgm',
  'bdjh_40',
  'guaiwu_39',
  'setting',
  'sign',
  'task',
  'gonggao',
  'moreGame',
  'gift',
  'weaponTask',
  'icon_chouka',
  'icon_zhanling',
  'icon_1',
  'icon_4',
];

[
  'res/shop/diban_1',
  'res/shop/diban_2',
  'res/shop/diban_3',
  'res/shop/diban_4',
  'res/shop/geban',
  'res/shop/dangban_1',
  'res/shop/button/yellow',
  'res/shop/shiping',
  'res/shop/jinbi_1',
  'res/shop/jinbi_2',
  'res/shop/jinbi_3',
  'res/shop/zuan_1',
  'res/shop/zuan_2',
  'res/shop/zuan_3',
  'res/shop/zuan_4',
  'res/shop/zuan_5',
  'res/shop/zuan_6',
  'res/shopBox/banner/blue',
  'res/shopBox/banner/purple',
  'res/shopBox/baoxiang_1',
  'res/shopBox/baoxiang_2',
  'res/shopBox/jindu_0',
  'res/shopBox/jindu_1',
  'res/shopBox/jindu_2',
  'res/shopBox/control/help',
  'res/wareHouse/bg',
  'res/wareHouse/cao_0',
  'res/wareHouse/kuang_0',
  'res/wareHouse/kuang_1',
  'res/wareHouse/kuang_2',
  'res/wareHouse/kuang_3',
  'res/wareHouse/kuang_4',
  'res/wareHouse/kuang_5',
  'res/wareHouse/jindu_1',
  'res/wareHouse/jindu_2',
  'res/wareHouse/jindu_3',
  'res/wareHouse/jindu_4',
  'res/wareHouse/jindu_5',
  'res/wareHouse/jindu_6',
  'res/wareHouse/geban',
  'res/wareHouse/gang_0',
  'res/wareHouse/banner/yellow',
  'res/wareHouse/button/green',
  'res/wareHouse/解锁坑位底',
].forEach((k) => CRITICAL_KEYS.push(k));

for (let i = 1; i <= 40; i++) CRITICAL_KEYS.push('guaiwu_' + i);
for (let i = 1; i <= 27; i++) CRITICAL_KEYS.push('wuqi_' + i);
for (let i = 1; i <= 34; i++) CRITICAL_KEYS.push('prop_' + i);

const host = {
  startBattle(chapter, diff) {
    mode = 'battle';
    Audio.stopBgm();
    battle = BattleScene.create(width, height, chapter, diff, host);
  },
  onBattleWin(b) {
    const awards = Combat.finishRewards(b);
    PlayerData.grantAwards(awards);
    PlayerData.markChapterClear(b.chapter, b.difficulty);
    PlayerData.save();
    mode = 'result';
    result = ResultScene.create(width, height, { win: true, chapter: b.chapter, diff: b.difficulty, awards }, host);
    battle = null;
  },
  onBattleLose(b) {
    mode = 'result';
    result = ResultScene.create(width, height, { win: false, chapter: b.chapter, diff: b.difficulty }, host);
    battle = null;
  },
  backToHall() {
    mode = 'hall';
    result = null;
    hall = HallScene.create(width, height, host);
    Audio.playBgmHall();
  },
};

function loadGameFont() {
  const path = 'assets/fonts/gameNewFont.ttf';
  if (wxApi && wxApi.loadFont) {
    try {
      const fam = wxApi.loadFont(path);
      if (fam) UI.setFontFamily(fam);
      return;
    } catch (e) {
      /* fallback */
    }
  }
  if (wxApi && wxApi.loadFontFace) {
    wxApi.loadFontFace({
      family: 'gameNewFont',
      source: `url("${path}")`,
      success() {
        UI.setFontFamily('gameNewFont');
      },
    });
  }
}

function initCanvas() {
  if (wxApi && wxApi.createCanvas) {
    canvas = wxApi.createCanvas();
  } else if (typeof document !== 'undefined') {
    canvas = document.createElement('canvas');
    document.body.appendChild(canvas);
    document.body.style.margin = '0';
    document.body.style.background = '#111';
  }
  if (!canvas) return;

  const info = wxApi.getSystemInfoSync ? wxApi.getSystemInfoSync() : { windowWidth: 375, windowHeight: 667, pixelRatio: 2 };
  width = info.windowWidth || 375;
  height = info.windowHeight || 667;
  dpr = info.pixelRatio || 1;
  canvas.width = width * dpr;
  canvas.height = height * dpr;
  if (canvas.style) {
    canvas.style.width = width + 'px';
    canvas.style.height = height + 'px';
  }
  ctx = canvas.getContext('2d');
  if (ctx && dpr !== 1) ctx.scale(dpr, dpr);

  hall = HallScene.create(width, height, host);
}

function loop() {
  if (!booted) return;
  const now = Date.now();
  const dt = Math.min(0.05, (now - lastT) / 1000);
  lastT = now;

  if (!ctx) return;
  ctx.save();
  // update 可能在同帧切到 result（通关/失败结算），render 必须按最新 mode 分支
  if (mode === 'hall' && hall) {
    HallScene.update(hall, dt);
  } else if (mode === 'battle' && battle) {
    BattleScene.update(battle, dt);
  }
  if (mode === 'hall' && hall) {
    HallScene.render(ctx, hall);
  } else if (mode === 'battle' && battle) {
    BattleScene.render(ctx, battle);
  } else if (mode === 'result' && result) {
    ResultScene.render(ctx, result);
  }
  ctx.restore();

  if (typeof requestAnimationFrame !== 'undefined') {
    requestAnimationFrame(loop);
  } else if (canvas && canvas.requestAnimationFrame) {
    canvas.requestAnimationFrame(loop);
  } else {
    setTimeout(loop, 16);
  }
}

function touchX(e) {
  const t = (e.touches && e.touches[0]) || (e.changedTouches && e.changedTouches[0]) || e;
  const x = t.x != null ? t.x : t.clientX;
  let px = x || 0;
  if (canvas && canvas.width && width && x > width) px = x / dpr;
  return px;
}

function touchY(e) {
  const t = (e.touches && e.touches[0]) || (e.changedTouches && e.changedTouches[0]) || e;
  const y = t.y != null ? t.y : t.clientY;
  let py = y || 0;
  if (canvas && canvas.height && height && y > height) py = y / dpr;
  return py;
}

function dispatchTouch(e, phase) {
  const x = touchX(e);
  const y = touchY(e);
  if (mode === 'hall' && hall) HallScene.onTouch(hall, x, y, phase);
  else if (phase === 'end' && mode === 'battle' && battle) BattleScene.onTouch(battle, x, y);
  else if (phase === 'end' && mode === 'result' && result) ResultScene.onTouch(result, x, y);
}

function bindInput() {
  const start = (e) => dispatchTouch(e, 'start');
  const move = (e) => dispatchTouch(e, 'move');
  const end = (e) => dispatchTouch(e, 'end');
  if (wxApi.onTouchStart) wxApi.onTouchStart(start);
  if (wxApi.onTouchMove) wxApi.onTouchMove(move);
  if (wxApi.onTouchEnd) wxApi.onTouchEnd(end);
  if (!wxApi.onTouchEnd && canvas && canvas.addEventListener) {
    canvas.addEventListener('touchstart', start);
    canvas.addEventListener('touchmove', move);
    canvas.addEventListener('touchend', end);
  }
  if (canvas && canvas.addEventListener) {
    let mouseDown = false;
    if (!wxApi.onTouchStart) {
      canvas.addEventListener('mousedown', (e) => {
        mouseDown = true;
        dispatchTouch(e, 'start');
      });
      canvas.addEventListener('mousemove', (e) => {
        if (mouseDown) dispatchTouch(e, 'move');
      });
      canvas.addEventListener('mouseup', (e) => {
        if (!mouseDown) return;
        mouseDown = false;
        dispatchTouch(e, 'end');
      });
    }
    canvas.addEventListener(
      'wheel',
      (e) => {
        if (e.preventDefault) e.preventDefault();
        if (mode === 'hall' && hall && HallScene.onWheel) HallScene.onWheel(hall, e.deltaY || 0);
      },
      { passive: false }
    );
  }
}

function boot() {
  initCanvas();
  bindInput();
  loadGameFont();
  Audio.setMuted(!!PlayerData.getSettings().muted);
  Assets.preload(CRITICAL_KEYS, () => {
    booted = true;
    Audio.playBgmHall();
    lastT = Date.now();
    loop();
  });
}

boot();

module.exports = { boot, host };