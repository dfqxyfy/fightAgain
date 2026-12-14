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

/** 设计分辨率 750 下的壳层高度，按屏宽缩放 */
function topH(w) {
  return Math.round((96 * w) / 750);
}
function tabH(w) {
  return Math.round((110 * w) / 750);
}
const SIDE_SIZE_BASE = 68;
const SIDE_GAP_BASE = 28;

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

  const s = hall.w / 750;
  const side = Math.round(SIDE_SIZE_BASE * s);
  const gap = Math.round(SIDE_GAP_BASE * s);
  const th = topH(hall.w);
  const contentTop = th + Math.round(150 * s); // 避开 Banner/难度/战力
  const contentBottom = hall.h - tabH(hall.w) - Math.round(220 * s);
  const btns = [];

  // 左上更多：原作 aniu_0
  const moreW = Math.round(72 * s);
  const moreH = Math.round(50 * s);
  hall.moreBtn = { x: Math.round(8 * s), y: th + Math.round(6 * s), w: moreW, h: moreH, kind: 'more' };

  // 名称预留高度，保证卡片间距更开
  const labelH = Math.round(22 * s);
  function placeColumn(list, x, startY) {
    let y = startY;
    list.forEach((it) => {
      if (y + side + labelH > contentBottom) return;
      btns.push({ ...it, x, y, w: side, h: side });
      y += side + gap + labelH;
    });
  }

  placeColumn(left, Math.round(10 * s), contentTop);
  placeColumn(right, hall.w - Math.round(10 * s) - side, contentTop);

  hall.sideBtns = btns;
  hall.moreItems = more;
}

function preloadHallChrome() {
  [
    'bg',
    'd_touxiang',
    'd_4',
    'd_5',
    'd_denjidi',
    'd_denji',
    'd_1',
    'd_2',
    'res_ui_hall_icon_d_3',
    'Toolbar_0',
    'Toolbar_1',
    'Toolbar_select',
    'prop_1001',
    'prop_1002',
    'prop_1003',
    'mianGuangIcon',
  ].forEach((k) => {
    if (Assets.hasKey(k)) Assets.getImage(k);
  });
}

function create(w, h, host) {
  preloadHallChrome();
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

  if (btn.view === 'UI_Setting') {
    const muted = PlayerData.getSettings().muted;
    hall.popup = Popup.create(hall.w, hall.h, {
      title: '设置',
      body: muted ? '音乐音效：关\n点击下方切换' : '音乐音效：开\n点击下方切换',
      okText: muted ? '开启声音' : '关闭声音',
      onOk: () => {
        const next = !PlayerData.getSettings().muted;
        PlayerData.setMutedSetting(next);
        Audio.setMuted(next);
        hall.popup = null;
      },
      onClose: () => {
        hall.popup = null;
      },
    });
    return;
  }

  if (btn.view === 'UI_Signin') {
    const st = PlayerData.getSigninState();
    const body = st.canClaim
      ? `可领取第 ${st.nextDay} 天奖励\n已签 ${st.claimed.length}/7`
      : `今日已签到\n已签 ${st.claimed.length}/7`;
    hall.popup = Popup.create(hall.w, hall.h, {
      title: '七日签到',
      body,
      okText: st.canClaim ? '领取' : '',
      onOk: st.canClaim
        ? () => {
            const r = PlayerData.claimSignin();
            hall.popup = Popup.create(hall.w, hall.h, {
              title: '七日签到',
              body: r.msg || '完成',
              onClose: () => {
                hall.popup = null;
              },
            });
          }
        : null,
      onClose: () => {
        hall.popup = null;
      },
    });
    return;
  }

  if (btn.view === 'UI_TaskView') {
    const st = PlayerData.getTaskState();
    const lines = (st.rows || []).slice(0, 4).map((row) => {
      const cur = st.progress[String(row.taskType)] || 0;
      const need = parseInt(row.needValue, 10) || 1;
      const done = (st.claimed || []).indexOf(String(row.id)) >= 0;
      return `${done ? '✓' : '·'} 类型${row.taskType} ${cur}/${need} (+${row.point})`;
    });
    const claimable = (st.rows || []).find((row) => {
      const cur = st.progress[String(row.taskType)] || 0;
      const need = parseInt(row.needValue, 10) || 1;
      return cur >= need && (st.claimed || []).indexOf(String(row.id)) < 0;
    });
    hall.popup = Popup.create(hall.w, hall.h, {
      title: '每日任务',
      body: (lines.join('\n') || '暂无任务') + `\n积分 ${st.points || 0}`,
      okText: claimable ? '领取奖励' : '',
      onOk: claimable
        ? () => {
            const r = PlayerData.claimTask(claimable.id);
            hall.popup = Popup.create(hall.w, hall.h, {
              title: '每日任务',
              body: r.msg || '完成',
              onClose: () => {
                hall.popup = null;
              },
            });
          }
        : null,
      onClose: () => {
        hall.popup = null;
      },
    });
    return;
  }

  if (btn.view === 'UI_ZhanLingView') {
    const st = PlayerData.getZhanLingState();
    const next = (st.rows || []).find((r) => (st.claimed || []).indexOf(String(r.id)) < 0);
    const body = `战令积分 ${st.point}\n` + (next ? `下一档需 ${next.needpoint} 点` : '全部已领');
    hall.popup = Popup.create(hall.w, hall.h, {
      title: '通行证',
      body,
      okText: next && st.point >= (parseInt(next.needpoint, 10) || 0) ? '领取' : '',
      onOk:
        next && st.point >= (parseInt(next.needpoint, 10) || 0)
          ? () => {
              const r = PlayerData.claimZhanLing(next.id, false);
              hall.popup = Popup.create(hall.w, hall.h, {
                title: '通行证',
                body: r.msg || '完成',
                onClose: () => {
                  hall.popup = null;
                },
              });
            }
          : null,
      onClose: () => {
        hall.popup = null;
      },
    });
    return;
  }

  if (btn.view === 'UI_JiJinView') {
    const rows = Config.tables.jiJin || [];
    const claimed = PlayerData.getRaw().jiJinClaimed || [];
    const next = rows.find((r) => claimed.indexOf(String(r.id)) < 0);
    const atk = PlayerData.getUpgradeLevel(1);
    hall.popup = Popup.create(hall.w, hall.h, {
      title: '成长基金',
      body: next
        ? `攻击 Lv.${atk}\n下一档需攻击 ${next.level}`
        : '基金奖励已全部领取',
      okText: next && atk >= (parseInt(next.level, 10) || 0) ? '领取' : '',
      onOk:
        next && atk >= (parseInt(next.level, 10) || 0)
          ? () => {
              const r = PlayerData.claimJiJin(next.id);
              hall.popup = Popup.create(hall.w, hall.h, {
                title: '成长基金',
                body: r.msg || '完成',
                onClose: () => {
                  hall.popup = null;
                },
              });
            }
          : null,
      onClose: () => {
        hall.popup = null;
      },
    });
    return;
  }

  if (btn.view === 'UI_GetGoodProp') {
    const cfg = Config.getSecretGiftConfig();
    const one = cfg ? Config.parseItemData(cfg.miCangOnePrice || '') : null;
    const ten = cfg ? Config.parseItemData(cfg.miCangTenPrice || '') : null;
    const keyId = one ? Math.floor(one.key) : 1005;
    const oneCost = one ? Math.floor(one.value) : 1;
    const tenCost = ten ? Math.floor(ten.value) : 9;
    hall.popup = Popup.create(hall.w, hall.h, {
      title: '英雄秘宝',
      body: `钥匙 x${PlayerData.getProp(keyId)}\n单抽${oneCost} / 十连${tenCost}`,
      okText: '单抽',
      onOk: () => {
        const r = PlayerData.drawCollectGacha(1);
        hall.popup = Popup.create(hall.w, hall.h, {
          title: '英雄秘宝',
          body: r.msg + (r.got ? `\n获得碎片 ${r.got.join(',')}` : ''),
          onClose: () => {
            hall.popup = null;
          },
        });
      },
      onClose: () => {
        hall.popup = null;
      },
    });
    return;
  }

  if (btn.view === 'UI_GameGongGao') {
    hall.popup = Popup.create(hall.w, hall.h, {
      title: '游戏公告',
      body: '欢迎来到 fightAgain！\n大厅→开战→词条→结算\n资源已本地自包含。',
      onClose: () => {
        hall.popup = null;
      },
    });
    return;
  }

  const tips = {
    UI_WeaponTaskView: '通关累计解锁神话武器任务',
    UI_DingYue: '订阅有礼（平台能力后置）',
    UI_AddZuoMian: '添加桌面（平台能力后置）',
    UI_Sidebar: '启动有礼（平台能力后置）',
    UI_MoreGame: '更多游戏（平台能力后置）',
  };
  hall.popup = Popup.create(hall.w, hall.h, {
    title: btn.name,
    body: tips[btn.view] || '功能入口已接线',
    onClose: () => {
      hall.popup = null;
    },
  });
}

function drawHamburger(ctx, btn) {
  if (Assets.hasKey('aniu_0')) {
    Assets.drawImage(ctx, 'aniu_0', btn.x, btn.y, btn.w, btn.h);
  } else {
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
  }
  ctx.fillStyle = '#e74c3c';
  ctx.beginPath();
  ctx.arc(btn.x + btn.w - 2, btn.y + 4, 6, 0, Math.PI * 2);
  ctx.fill();
}

function render(ctx, hall) {
  // 大厅底图：原作 bg 满铺
  ctx.fillStyle = '#1b2433';
  ctx.fillRect(0, 0, hall.w, hall.h);
  if (Assets.hasKey('bg')) {
    if (Assets.isLoaded('bg')) Assets.drawImage(ctx, 'bg', 0, 0, hall.w, hall.h);
    else Assets.getImage('bg');
  }
  if (hall.tab === 2 && Assets.hasKey('bg_bg') && Assets.isLoaded('bg_bg')) {
    ctx.save();
    ctx.globalAlpha = 0.18;
    Assets.drawImage(ctx, 'bg_bg', 0, 0, hall.w, hall.h);
    ctx.restore();
  } else if (hall.tab === 2 && Assets.hasKey('bg_bg')) {
    Assets.getImage('bg_bg');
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
      // 明确边框卡片 + 卡片间距（layout 已加大 gap）
      const r = 12;
      if (Assets.hasKey('cebian_0') && Assets.isLoaded('cebian_0')) {
        Assets.drawImage(ctx, 'cebian_0', b.x, b.y, b.w, b.h);
      } else {
        if (Assets.hasKey('cebian_0')) Assets.getImage('cebian_0');
        ctx.fillStyle = 'rgba(28,36,52,0.72)';
        UI.drawRoundRect(ctx, b.x, b.y, b.w, b.h, r);
        ctx.fill();
      }
      // 内边距放图标
      const pad = 8;
      if (b.icon && Assets.hasKey(b.icon)) {
        Assets.drawImageFit(ctx, b.icon, b.x + pad, b.y + pad, b.w - pad * 2, b.h - pad * 2);
      } else if (Assets.hasKey('cebian_0')) {
        Assets.drawImageFit(ctx, 'cebian_0', b.x + pad, b.y + pad, b.w - pad * 2, b.h - pad * 2);
      } else {
        UI.fillPanel(ctx, b.x + pad, b.y + pad, b.w - pad * 2, b.h - pad * 2, 'di_2');
      }
      UI.drawOutlinedText(ctx, b.name || '', b.x + b.w / 2, b.y + b.h + 14, 11, '#fff', 'center');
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
      const py = topH(hall.w) + 50;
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

function onWheel(hall, dy) {
  if (hall.popup || hall.showMore) return false;
  if (hall.mod && hall.sub && hall.mod.onWheel) return hall.mod.onWheel(hall.sub, dy);
  return false;
}

function onTouch(hall, x, y, phase) {
  phase = phase || 'end';
  if (phase === 'start' || phase === 'move') {
    if (hall.popup || hall.showMore) return false;
    if ((hall.tab === 0 || hall.tab === 3 || hall.tab === 4) && hall.mod && hall.sub && hall.mod.onTouch) {
      return hall.mod.onTouch(hall.sub, x, y, phase);
    }
    return false;
  }
  if (hall.popup) {
    if (hall.mod && hall.sub && hall.mod.onTouch) hall.mod.onTouch(hall.sub, x, y, 'cancel');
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

  const tabY = hall.h - tabH(hall.w);
  const dragged = hall.sub && hall.sub.drag && hall.sub.drag.moved;
  if (y >= tabY) {
    if (dragged) {
      if (hall.mod && hall.sub && hall.mod.onTouch) hall.mod.onTouch(hall.sub, x, y, 'end');
      return true;
    }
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
    return hall.mod.onTouch(hall.sub, x, y, 'end');
  }
  return false;
}

module.exports = { create, render, update, onTouch, onWheel, switchTab, TABS };
