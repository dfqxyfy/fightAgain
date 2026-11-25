const UI = require('./UI.js');
const Assets = require('../core/Assets.js');
const Config = require('../core/Config.js');
const PlayerData = require('../core/PlayerData.js');
const Audio = require('../core/Audio.js');
const Popup = require('./Popup.js');
const ShopScene = require('./ShopScene.js');
const UpgradeScene = require('./UpgradeScene.js');
const FightScene = require('./FightScene.js');
const WeaponScene = require('./WeaponScene.js');
const CollectScene = require('./CollectScene.js');

// 与原作 hallModuleData 一致
const TABS = [
  { name: '商城', mod: ShopScene, icon: 'icon_shop', viewName: 'Module_Shop' },
  { name: '角色', mod: UpgradeScene, icon: 'icon_dazao', viewName: 'Module_UpLevel' },
  { name: '战斗', mod: FightScene, icon: 'icon_magic', viewName: 'Module_Fighting' },
  { name: '武器', mod: WeaponScene, icon: 'icon_shield', viewName: 'Module_WareHouse' },
  { name: '藏品', mod: CollectScene, icon: 'icon_activity', viewName: 'Module_Collectibles' },
];

const TOP_H = 54;
const TAB_H = 58;
const SIDE_SIZE = 48;
const SIDE_GAP = 10;

/** 解析大厅侧栏图标：优先 hallIcon，其次 hallSpineIcon（避免短 key 撞车） */
function resolveHallIcon(row) {
  // 藏品宝箱：micangbaoxiang 短别名误指 icon3 → 强制 icon2
  if (row.iconName === 'micangbaoxiang' || row.spineName === 'baoxiang_icon2') {
    if (Assets.hasKey('baoxiang_icon2')) return 'baoxiang_icon2';
    const p2 = 'res/fighting/hallSpineIcon/baoxiang_icon2';
    if (Assets.hasKey(p2)) return p2;
  }
  if (row.iconName) {
    const p = `res/fighting/hallIcon/${row.iconName}`;
    if (Assets.hasKey(p)) return p;
    if (Assets.hasKey(row.iconName)) return row.iconName;
  }
  if (row.spineName) {
    const p = `res/fighting/hallSpineIcon/${row.spineName}`;
    if (Assets.hasKey(p)) return p;
    if (Assets.hasKey(row.spineName)) return row.spineName;
  }
  return '';
}

function isUnlocked(row) {
  const need = parseInt(row.unlock, 10);
  if (!need) return true;
  return (PlayerData.getRaw().chapterMax || 1) >= need;
}

/**
 * 原作 CreateCBLBtn：leftOrRight 1=左栏 2=右栏；
 * 0=平台额外；3=更多菜单（汉堡键展开）
 */
function layoutSideButtons(hall) {
  const table = Config.tables.hallBtnConfig || [];
  const left = [];
  const right = [];
  const more = [];

  table.forEach((row) => {
    const side = String(row.leftOrRight);
    // 跳过空壳「更多游戏」等平台入口（无更多菜单再放）
    if (side === '0' && !row.viewName) return;
    const item = {
      row,
      icon: resolveHallIcon(row),
      name: row.showName,
      view: row.viewName,
      unlocked: isUnlocked(row),
    };
    if (side === '1') left.push(item);
    else if (side === '2') right.push(item);
    else if (side === '3' || side === '0') more.push(item);
  });

  // 截图顺序：左 任务→秘宝→藏品→关卡；右 基金→通行证→神器→桌面
  // 表内已按 id 大致正确，保持表序

  const contentTop = TOP_H + 56; // 避开 Banner/难度区
  const contentBottom = hall.h - TAB_H - 160; // 避开进度/开始区
  const btns = [];

  // 左上汉堡（更多）
  hall.moreBtn = { x: 10, y: TOP_H + 8, w: 40, h: 40, kind: 'more' };

  function placeColumn(list, x, startY) {
    let y = startY;
    list.forEach((it) => {
      if (y + SIDE_SIZE > contentBottom) return;
      btns.push({ ...it, x, y, w: SIDE_SIZE, h: SIDE_SIZE });
      y += SIDE_SIZE + SIDE_GAP;
    });
  }

  placeColumn(left, 8, contentTop);
  placeColumn(right, hall.w - 8 - SIDE_SIZE, contentTop);

  hall.sideBtns = btns;
  hall.moreItems = more;
}

function create(w, h, host) {
  const hall = {
    w,
    h,
    host,
    tab: 2,
    mod: null,
    sub: null,
    popup: null,
    sideBtns: [],
    moreBtn: null,
    moreItems: [],
    showMore: false,
  };
  switchTab(hall, hall.tab);
  return hall;
}

function switchTab(hall, index) {
  hall.tab = index;
  hall.mod = TABS[index].mod;
  hall.sub = hall.mod.create(hall.w, hall.h, hall.host);
  hall.popup = null;
  hall.showMore = false;
  layoutSideButtons(hall);
}

function topProps() {
  PlayerData.tickStamina();
  return {
    gold: PlayerData.getProp(Config.PROP.GOLD),
    diamond: PlayerData.getProp(Config.PROP.DIAMOND),
    stamina: PlayerData.getProp(Config.PROP.STAMINA),
    ticket: PlayerData.getProp(Config.PROP.AD_SKIP),
    zhanLi: PlayerData.getZhanLi(),
  };
}

function openSide(hall, btn) {
  Audio.playClick();
  if (!btn.unlocked) {
    const need = btn.row.unlock;
    hall.popup = Popup.create(hall.w, hall.h, {
      title: btn.name,
      body: `通关第 ${need} 章后解锁`,
      onClose: () => {
        hall.popup = null;
      },
    });
    return;
  }

  if (btn.view === 'UI_ChangeLevel' || btn.icon === 'levelChange') {
    switchTab(hall, 2);
    return;
  }

  const tips = {
    UI_Setting: '设置（音效/音乐）',
    UI_Signin: '七日签到',
    UI_TaskView: '每日任务',
    UI_ZhanLingView: '通行证/战令',
    UI_JiJinView: '成长基金',
    UI_WeaponTaskView: '神器任务',
    UI_GetGoodProp: '英雄秘宝抽卡',
    UI_GameGongGao: '游戏公告',
    UI_DingYue: '订阅有礼',
    UI_AddZuoMian: '添加桌面',
    UI_Sidebar: '启动有礼',
    UI_MoreGame: '更多游戏',
  };
  hall.popup = Popup.create(hall.w, hall.h, {
    title: btn.name,
    body: tips[btn.view] || '功能将按清单逐项完整还原',
    onClose: () => {
      hall.popup = null;
    },
  });
}

function drawHamburger(ctx, btn) {
  // 三横线按钮 + 红点（对齐截图）
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  UI.drawRoundRect(ctx, btn.x, btn.y, btn.w, btn.h, 8);
  ctx.fill();
  ctx.strokeStyle = '#fff';
  ctx.lineWidth = 3;
  const lx = btn.x + 10;
  const lw = btn.w - 20;
  [12, 20, 28].forEach((oy) => {
    ctx.beginPath();
    ctx.moveTo(lx, btn.y + oy);
    ctx.lineTo(lx + lw, btn.y + oy);
    ctx.stroke();
  });
  ctx.fillStyle = '#e74c3c';
  ctx.beginPath();
  ctx.arc(btn.x + btn.w - 4, btn.y + 4, 6, 0, Math.PI * 2);
  ctx.fill();
}

function render(ctx, hall) {
  if (hall.tab !== 2) {
    if (Assets.isLoaded('bg')) {
      Assets.drawImage(ctx, 'bg', 0, 0, hall.w, hall.h);
    } else {
      const grd = ctx.createLinearGradient(0, 0, 0, hall.h);
      grd.addColorStop(0, '#6ec1e4');
      grd.addColorStop(1, '#d6f0fa');
      ctx.fillStyle = grd;
      ctx.fillRect(0, 0, hall.w, hall.h);
    }
  } else {
    ctx.fillStyle = '#5eb7e8';
    ctx.fillRect(0, 0, hall.w, hall.h);
  }

  if (hall.mod && hall.sub) hall.mod.render(ctx, hall.sub);

  // 顶栏：头像+战斗力+货币（叠在战斗页之上）
  UI.drawTopBar(ctx, hall.w, topProps(), PlayerData.getStaminaCap());

  // 仅战斗页显示侧栏 CBL + 汉堡
  if (hall.tab === 2) {
    layoutSideButtons(hall);
    if (hall.moreBtn) drawHamburger(ctx, hall.moreBtn);

    (hall.sideBtns || []).forEach((b) => {
      ctx.save();
      if (!b.unlocked) ctx.globalAlpha = 0.45;
      if (b.icon && Assets.hasKey(b.icon)) {
        Assets.drawImage(ctx, b.icon, b.x, b.y, b.w, b.h);
      } else {
        UI.fillPanel(ctx, b.x, b.y, b.w, b.h, 'di_2');
      }
      // 名称
      UI.drawOutlinedText(ctx, b.name || '', b.x + b.w / 2, b.y + b.h + 8, 9, '#fff', 'center');
      ctx.restore();
    });

    // 更多菜单浮层
    if (hall.showMore) {
      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      ctx.fillRect(0, 0, hall.w, hall.h);
      const items = hall.moreItems || [];
      const pw = 200;
      const ph = 24 + items.length * 52 + 50;
      const px = 16;
      const py = TOP_H + 50;
      UI.fillPanel(ctx, px, py, pw, ph, 'diban_1');
      UI.drawOutlinedText(ctx, '更多', px + pw / 2, py + 18, 14, '#fff566', 'center');
      hall.moreHitBtns = items.map((it, i) => {
        const rect = { ...it, x: px + 16, y: py + 36 + i * 52, w: pw - 32, h: 44 };
        UI.fillPanel(ctx, rect.x, rect.y, rect.w, rect.h, 'di_2');
        if (rect.icon && Assets.hasKey(rect.icon)) {
          Assets.drawImage(ctx, rect.icon, rect.x + 8, rect.y + 6, 32, 32);
        }
        UI.drawOutlinedText(ctx, rect.name || '', rect.x + 48, rect.y + 22, 13, '#fff');
        return rect;
      });
      hall.moreClose = { x: px + pw / 2 - 40, y: py + ph - 40, w: 80, h: 30 };
      UI.drawButton(ctx, hall.moreClose, '关闭', { size: 12 });
    }
  }

  hall.tabInfo = UI.drawTabs(
    ctx,
    hall.w,
    hall.h,
    TABS.map((t) => t.name),
    hall.tab,
    TABS.map((t) => t.icon)
  );

  if (hall.popup) Popup.render(ctx, hall.popup);
}

function update(hall, dt) {
  PlayerData.tickStamina();
  if (hall.mod && hall.sub && hall.mod.update) hall.mod.update(hall.sub, dt);
}

function onTouch(hall, x, y) {
  if (hall.popup) {
    return Popup.onTouch(hall.popup, x, y);
  }

  if (hall.showMore) {
    for (const b of hall.moreHitBtns || []) {
      if (UI.hitTest(b, x, y)) {
        hall.showMore = false;
        openSide(hall, b);
        return true;
      }
    }
    if (hall.moreClose && UI.hitTest(hall.moreClose, x, y)) {
      Audio.playClick();
      hall.showMore = false;
      return true;
    }
    hall.showMore = false;
    return true;
  }

  const tabY = hall.h - TAB_H;
  if (y >= tabY) {
    const idx = Math.floor(x / (hall.w / TABS.length));
    if (idx >= 0 && idx < TABS.length && idx !== hall.tab) {
      Audio.playClick();
      if (idx === 4 && (PlayerData.getRaw().chapterMax || 1) < Config.getModuleUnlockChapter('Module_Collectibles')) {
        hall.popup = Popup.create(hall.w, hall.h, {
          title: '藏品',
          body: `通关第 ${Config.getModuleUnlockChapter('Module_Collectibles')} 章解锁`,
          onClose: () => {
            hall.popup = null;
          },
        });
        return true;
      }
      if (idx === 1 && (PlayerData.getRaw().chapterMax || 1) < Config.getModuleUnlockChapter('Module_UpLevel')) {
        hall.popup = Popup.create(hall.w, hall.h, {
          title: '角色',
          body: `通关第 ${Config.getModuleUnlockChapter('Module_UpLevel')} 章解锁`,
          onClose: () => {
            hall.popup = null;
          },
        });
        return true;
      }
      switchTab(hall, idx);
      return true;
    }
    return true;
  }

  if (hall.tab === 2 && hall.moreBtn && UI.hitTest(hall.moreBtn, x, y)) {
    Audio.playClick();
    hall.showMore = true;
    return true;
  }

  if (hall.tab === 2) {
    for (const b of hall.sideBtns || []) {
      if (UI.hitTest(b, x, y)) {
        openSide(hall, b);
        return true;
      }
    }
  }

  if (hall.mod && hall.sub && hall.mod.onTouch) {
    return hall.mod.onTouch(hall.sub, x, y);
  }
  return false;
}

module.exports = { create, render, update, onTouch, switchTab, TABS };
