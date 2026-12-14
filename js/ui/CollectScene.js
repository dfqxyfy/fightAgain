/**
 * 藏品页：按原作 Module_Collectibles prefab 布局还原
 * 设计稿 750×1334；顶栏 ding_2 标题「收藏室」；底栏 di_2 上放「收藏室/套装」页签；
 * 卡片固定 156×215 四列；品质分区 ding_lan1 + biaoqian。
 */
const UI = require('./UI.js');
const Assets = require('../core/Assets.js');
const Config = require('../core/Config.js');
const PlayerData = require('../core/PlayerData.js');
const Audio = require('../core/Audio.js');

const QUALITY_NAMES = ['普通', '稀有', '史诗', '传说', '神话'];

/** 原作 item_colectoblesItem 设计尺寸 */
const CARD_W = 156;
const CARD_H = 215;
const COLS = 4;
const GRID_W = 720;
const SPACING_X = 25;
const SPACING_Y = 20;
const GRID_PAD_L = 15;
const SECTION_GAP = 60;

const PRELOAD = [
  'res/collectibles/bg',
  'res/collectibles/ding_2',
  'res/collectibles/ding_1',
  'res/collectibles/ding_lan1',
  'res/collectibles/di_2',
  'res/collectibles/anniu_2',
  'res/collectibles/anniu_3',
  'res/collectibles/kuang_3',
  'res/collectibles/zhazhao_0',
  'res/collectibles/kejisuo',
  'res/collectibles/jindu_1',
  'res/collectibles/jindu_2',
  'res/collectibles/shenji_2',
  'res/collectibles/star',
  'res/collectibles/biaoqian_mu',
  'res/collectibles/ding_tiao',
  'res/collectibles/fanhui_1',
  'res/collectiblesInfo/chatu_1',
  'res/collectiblesInfo/dasgrhr',
  'res/collectiblesInfo/tiaokuang_1',
  'res/collectiblesInfo/tiaokuang_2',
  'res/collectiblesInfo/jiantou_0',
  'res/collectiblesInfo/jindui_1',
  'res/collectiblesInfo/jindui_2',
];

function preload() {
  PRELOAD.forEach((k) => {
    if (Assets.hasKey(k)) Assets.getImage(k);
  });
  for (let q = 0; q <= 5; q++) {
    [
      'res/collectibles/biaoqian_' + q,
      'res/collectibles/kuang_1_' + q,
      'res/collectibles/kuang_2_' + q,
      'res/collectibles/star_' + q,
      'res/collectibles/jindutiao_' + q,
      'res/collectiblesInfo/di_' + q,
    ].forEach((k) => {
      if (Assets.hasKey(k)) Assets.getImage(k);
    });
  }
  (Config.getAllCollectibles() || []).forEach((c) => {
    const icon = Assets.getCollectibleIcon(c.id);
    if (icon && Assets.hasKey(icon)) Assets.getImage(icon);
  });
}

function create(w, h) {
  preload();
  return {
    w,
    h,
    contentY: Math.round((96 * w) / 750),
    scroll: 0,
    viewType: 0,
    detailId: null,
    toast: '',
    toastT: 0,
    drag: null,
  };
}

function S(scene) {
  return scene.w / 750;
}

function tabBarH(w) {
  return Math.round((110 * w) / 750);
}

function drawKey(ctx, key, x, y, w, h) {
  if (!key || !Assets.hasKey(key)) return false;
  if (!Assets.isLoaded(key)) {
    Assets.getImage(key);
    return false;
  }
  return Assets.drawImage(ctx, key, x, y, w, h);
}

function drawTiledBg(ctx, scene, x, y, w, h) {
  const key = 'res/collectibles/bg';
  if (!Assets.hasKey(key) || !Assets.isLoaded(key)) {
    if (Assets.hasKey(key)) Assets.getImage(key);
    ctx.fillStyle = '#2a1c20';
    ctx.fillRect(x, y, w, h);
    return;
  }
  const tw = Math.round(191 * S(scene));
  const th = Math.round(214 * S(scene));
  for (let ty = y; ty < y + h; ty += th) {
    for (let tx = x; tx < x + w; tx += tw) {
      Assets.drawImage(ctx, key, tx, ty, tw, th);
    }
  }
}

function qualityOf(meta) {
  return Math.max(1, Math.min(5, parseInt((meta && meta.quality) || 1, 10) || 1));
}

function collectLevel(cid) {
  return PlayerData.getRaw().collectibles[String(cid)] || 0;
}

function stripHtml(s) {
  return String(s || '')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ');
}

function progressOf(cid) {
  const lv = collectLevel(cid);
  const rows = Config.getCollectibleLevels(cid);
  if (!rows.length || lv >= rows.length) {
    return { frag: 0, need: 0, ratio: 1, max: true, row: null, canUp: false };
  }
  const row = rows[lv];
  const need = parseInt(row.shengjixiaohao, 10) || 1;
  const frag = PlayerData.getProp(parseInt(row.needPropId, 10));
  const ratio = Math.max(0, Math.min(1, frag / need));
  return {
    frag,
    need,
    ratio,
    max: false,
    row,
    canUp: frag >= need,
    canUnlock: lv === 0 && frag >= need,
  };
}

function parseCsv(str) {
  return String(str || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
}

function groupByQuality(list) {
  const groups = [];
  (list || []).forEach((item) => {
    const q = qualityOf(item);
    while (groups.length < q) groups.push([]);
    groups[q - 1].push(item);
  });
  return groups;
}

function sortItems(list) {
  return (list || []).slice().sort((a, b) => {
    const la = collectLevel(a.id);
    const lb = collectLevel(b.id);
    if (la !== lb) return lb - la;
    return progressOf(b.id).ratio - progressOf(a.id).ratio;
  });
}

/**
 * 卡片内元素相对卡片左上角的设计坐标（由 prefab 中心坐标换算）
 * 卡片中心 = (78, 107.5)，Cocos +y 向上 → top = cy - ly - h/2
 */
function cardParts(s) {
  return {
    // kuang_1: center(0,26) 176×146 → left=-10, top=8.5
    frame: { x: -10 * s, y: 8.5 * s, w: 176 * s, h: 146 * s },
    // icon: center(0,31) 93×96
    icon: { x: 31.5 * s, y: 28.5 * s, w: 93 * s, h: 96 * s },
    // gray overlay same as frame
    gray: { x: -10 * s, y: 8.5 * s, w: 175 * s, h: 146 * s },
    // progress: center(5,-41) 134×24 *0.9
    bar: { x: 17.7 * s, y: 136.5 * s, w: 120.6 * s, h: 21.6 * s },
    // name plate kuang_2: center(0,-77) 142×44
    plate: { x: 7 * s, y: 162.5 * s, w: 142 * s, h: 44 * s },
    // level star badge: center(-45.14, 75.38) 41×40
    badge: { x: 12.4 * s, y: 12.1 * s, w: 41 * s, h: 40 * s },
    // star/arrow on progress left: local (-64,0) relative to progress center
    barStar: { w: 47 * s, h: 50 * s },
    shenji: { w: 38 * s, h: 42 * s },
    kejisuo: { w: 122 * s, h: 71 * s },
  };
}

function layout(scene) {
  const s = S(scene);
  const topH = Math.round(89 * s);
  const botH = Math.round(106 * s);
  const listTop = scene.contentY + topH;
  const listH = scene.h - listTop - tabBarH(scene.w) - botH;

  scene.topH = topH;
  scene.botH = botH;
  scene.botY = listTop + Math.max(80, listH);
  scene.listTop = listTop;
  scene.listH = Math.max(80, listH);

  // 顶栏标题按钮（原作 ruleBtn / ding_1）
  scene.titleBtn = {
    x: Math.round(20 * s),
    y: scene.contentY + Math.round(8 * s),
    w: Math.round(234 * s),
    h: Math.round(73 * s),
  };

  // 底栏页签：左对齐（原作 shouCangShiBtn / taoZhuangBtn）
  const btnW = Math.round(182 * s);
  const btnH = Math.round(62 * s);
  const checkW = Math.round(223 * s);
  const checkH = Math.round(73 * s);
  const btnY = scene.botY + Math.round((botH - btnH) / 2);
  scene.tabRoomBtn = { x: Math.round(36 * s), y: btnY, w: btnW, h: btnH, checkW, checkH };
  scene.tabSuitBtn = {
    x: Math.round(36 * s) + btnW + Math.round(49 * s),
    y: btnY,
    w: btnW,
    h: btnH,
    checkW,
    checkH,
  };

  const cardW = CARD_W * s;
  const cardH = CARD_H * s;
  const gapX = SPACING_X * s;
  const gapY = SPACING_Y * s;
  const gridW = GRID_W * s;
  const gridX = (scene.w - gridW) / 2;
  const padL = GRID_PAD_L * s;

  scene.cardW = cardW;
  scene.cardH = cardH;
  scene.parts = cardParts(s);
  scene.itemBtns = [];
  scene.sectionMarks = [];

  let y = 30 * s;
  const pushCards = (items) => {
    let col = 0;
    items.forEach((item) => {
      if (col >= COLS) {
        col = 0;
        y += cardH + gapY;
      }
      scene.itemBtns.push({
        x: gridX + padL + col * (cardW + gapX),
        y,
        w: cardW,
        h: cardH,
        cid: String(item.id),
        meta: item,
      });
      col += 1;
    });
    if (col > 0) y += cardH + gapY;
  };

  if (scene.viewType === 0) {
    const groups = groupByQuality(Config.getAllCollectibles() || []);
    groups.forEach((arr, qi) => {
      if (!arr.length) return;
      const items = sortItems(arr);
      scene.sectionMarks.push({
        kind: 'quality',
        quality: qi + 1,
        title: QUALITY_NAMES[qi] || '',
        y,
        h: 68 * s,
      });
      y += 68 * s + 15 * s;
      pushCards(items);
      y += SECTION_GAP * s;
    });
  } else {
    (Config.getCollectibleSuits() || []).forEach((suit) => {
      const ids = parseCsv(suit.suitids);
      const metas = ids.map((id) => Config.getCollectible(id)).filter(Boolean);
      const buffs = parseCsv(suit.strBuffStrArray);
      const stars = parseCsv(suit.starArray).map((n) => parseInt(n, 10) || 0);
      const unlocked = metas.filter((m) => collectLevel(m.id) > 0).length;
      const buffBlockH = 36 * s + buffs.length * 24 * s + 12 * s;
      scene.sectionMarks.push({
        kind: 'suit',
        suit,
        y,
        h: 129 * s,
        buffBlockH,
        buffs,
        stars,
        ids,
        unlocked,
        total: metas.length,
      });
      y += 129 * s + 15 * s + buffBlockH;
      pushCards(sortItems(metas));
      y += SECTION_GAP * s;
    });
  }

  scene.listContentH = y;
  const maxScroll = Math.max(0, y - scene.listH);
  scene.scroll = Math.max(0, Math.min(maxScroll, scene.scroll || 0));
}

function drawCard(ctx, scene, btn) {
  const s = S(scene);
  const p = scene.parts;
  const meta = btn.meta || Config.getCollectible(btn.cid);
  const q = qualityOf(meta);
  const lv = collectLevel(btn.cid);
  const prog = progressOf(btn.cid);
  const x = btn.x;
  const y = scene.listTop + btn.y - scene.scroll;
  if (y + btn.h < scene.listTop - 2 || y > scene.listTop + scene.listH + 2) return;

  // 1. 卡片底 kuang_3
  drawKey(ctx, 'res/collectibles/kuang_3', x, y, btn.w, btn.h);

  // 2. 品质框 kuang_1（可比卡片更宽）
  drawKey(ctx, 'res/collectibles/kuang_1_' + q, x + p.frame.x, y + p.frame.y, p.frame.w, p.frame.h);

  // 3. 图标
  const iconKey = Assets.getCollectibleIcon(btn.cid);
  if (Assets.hasKey(iconKey) && Assets.isLoaded(iconKey)) {
    Assets.drawImageFit(ctx, iconKey, x + p.icon.x, y + p.icon.y, p.icon.w, p.icon.h);
  } else if (Assets.hasKey(iconKey)) {
    Assets.getImage(iconKey);
  }

  // 4. 未解锁遮罩
  if (lv <= 0) {
    drawKey(ctx, 'res/collectibles/zhazhao_0', x + p.gray.x, y + p.gray.y, p.gray.w, p.gray.h);
    if (prog.canUnlock) {
      drawKey(
        ctx,
        'res/collectibles/kejisuo',
        x + (btn.w - p.kejisuo.w) / 2,
        y + p.frame.y + (p.frame.h - p.kejisuo.h) / 2,
        p.kejisuo.w,
        p.kejisuo.h
      );
    }
  }

  // 5. 进度条（夹在框与铭牌之间）
  drawKey(ctx, 'res/collectibles/jindu_1', x + p.bar.x, y + p.bar.y, p.bar.w, p.bar.h);
  const fillH = Math.round(18 * s);
  const fillY = y + p.bar.y + (p.bar.h - fillH) / 2;
  const fillKey = 'res/collectibles/jindutiao_' + q;
  if (prog.max) {
    drawKey(ctx, fillKey, x + p.bar.x + 1, fillY, p.bar.w - 2, fillH);
  } else {
    drawKey(ctx, fillKey, x + p.bar.x + 1, fillY, Math.max(2, (p.bar.w - 2) * prog.ratio), fillH);
  }

  // 进度左侧：可升级箭头 / 品质星
  const starX = x + p.bar.x - p.barStar.w * 0.55;
  const starY = y + p.bar.y + (p.bar.h - p.barStar.h) / 2;
  if (prog.canUp && lv > 0) {
    drawKey(
      ctx,
      'res/collectibles/shenji_2',
      x + p.bar.x - p.shenji.w * 0.55,
      y + p.bar.y + (p.bar.h - p.shenji.h) / 2,
      p.shenji.w,
      p.shenji.h
    );
  } else {
    drawKey(ctx, 'res/collectibles/star_' + q, starX, starY, p.barStar.w, p.barStar.h);
  }

  const countColor = prog.canUp || prog.max ? '#9dffb0' : '#ffe566';
  UI.drawOutlinedText(
    ctx,
    prog.max ? 'MAX' : prog.frag + '/' + prog.need,
    x + p.bar.x + p.bar.w / 2,
    y + p.bar.y + p.bar.h / 2,
    Math.round(18 * s * 0.55),
    countColor,
    'center'
  );

  // 6. 铭牌 + 名字
  drawKey(ctx, 'res/collectibles/kuang_2_' + q, x + p.plate.x, y + p.plate.y, p.plate.w, p.plate.h);
  const name = (meta && (meta.name || meta.goodsname)) || '';
  UI.drawOutlinedText(
    ctx,
    name,
    x + p.plate.x + p.plate.w / 2,
    y + p.plate.y + p.plate.h / 2,
    Math.round(13 * s),
    '#fff',
    'center'
  );

  // 7. 左上等级星（已解锁才显示）
  if (lv > 0) {
    drawKey(ctx, 'res/collectibles/star', x + p.badge.x, y + p.badge.y, p.badge.w, p.badge.h);
    UI.drawOutlinedText(
      ctx,
      String(lv),
      x + p.badge.x + p.badge.w / 2,
      y + p.badge.y + p.badge.h / 2 + 1,
      Math.round(12 * s),
      '#ff5053',
      'center',
      '#ffffff'
    );
  }
}

function drawSections(ctx, scene) {
  const s = S(scene);
  (scene.sectionMarks || []).forEach((sec) => {
    const y = scene.listTop + sec.y - scene.scroll;
    if (y + sec.h < scene.listTop - 10 || y > scene.listTop + scene.listH + 10) return;

    // 通栏 ding_lan1
    drawKey(ctx, 'res/collectibles/ding_lan1', 0, y + 7.5 * s, scene.w, 53 * s);

    if (sec.kind === 'quality') {
      const bw = 221 * s;
      const bh = 63 * s;
      drawKey(ctx, 'res/collectibles/biaoqian_' + sec.quality, (scene.w - bw) / 2, y + 4 * s, bw, bh);
      UI.drawOutlinedText(ctx, sec.title, scene.w / 2, y + 4 * s + bh / 2, Math.round(20 * s), '#fff', 'center');
    } else {
      const bw = 327 * s;
      const bh = 56 * s;
      drawKey(ctx, 'res/collectibles/biaoqian_mu', (scene.w - bw) / 2, y + 8 * s, bw, bh);
      UI.drawOutlinedText(
        ctx,
        (sec.suit && sec.suit.name) || '套装',
        scene.w / 2,
        y + 8 * s + bh / 2,
        Math.round(18 * s),
        '#fff',
        'center'
      );
      UI.drawOutlinedText(
        ctx,
        '收集进度:（' + sec.unlocked + '/' + sec.total + '）',
        Math.round(18 * s),
        y + 70 * s,
        Math.round(13 * s),
        '#ffe9a0'
      );

      // 套装效果
      let by = y + 129 * s + 15 * s;
      drawKey(ctx, 'res/collectibles/ding_tiao', Math.round(35 * s), by, Math.round(680 * s), 36 * s);
      UI.drawOutlinedText(ctx, '基础效果', Math.round(55 * s), by + 18 * s, Math.round(13 * s), '#fff');
      by += 40 * s;

      let minLv = 99;
      (sec.ids || []).forEach((id) => {
        const lv = collectLevel(id);
        if (lv < minLv) minLv = lv;
      });
      if (!(sec.ids || []).length) minLv = 0;
      (sec.buffs || []).forEach((txt, i) => {
        const on = minLv >= ((sec.stars && sec.stars[i]) || 1);
        UI.drawOutlinedText(
          ctx,
          txt,
          Math.round(40 * s),
          by + i * 24 * s,
          Math.round(12 * s),
          on ? '#ffe566' : 'rgba(255,86,83,0.55)'
        );
      });
    }
  });
}

function drawBottomTab(ctx, scene, rect, label, active) {
  const s = S(scene);
  if (active) {
    const cx = rect.x + (rect.w - rect.checkW) / 2;
    const cy = rect.y + (rect.h - rect.checkH) / 2;
    drawKey(ctx, 'res/collectibles/anniu_3', cx, cy, rect.checkW, rect.checkH);
    UI.drawOutlinedText(ctx, label, rect.x + rect.w / 2, rect.y + rect.h / 2, Math.round(18 * s), '#5a3208', 'center');
  } else {
    drawKey(ctx, 'res/collectibles/anniu_2', rect.x, rect.y, rect.w, rect.h);
    UI.drawOutlinedText(ctx, label, rect.x + rect.w / 2, rect.y + rect.h / 2, Math.round(17 * s), '#ddd0d0', 'center');
  }
}

function drawDetail(ctx, scene) {
  const s = S(scene);
  const cid = scene.detailId;
  const meta = Config.getCollectible(cid);
  if (!meta) return;
  const q = qualityOf(meta);
  const lv = collectLevel(cid);
  const rows = Config.getCollectibleLevels(cid);
  const prog = progressOf(cid);

  ctx.fillStyle = 'rgba(0,0,0,0.72)';
  ctx.fillRect(0, 0, scene.w, scene.h);

  const panelW = Math.min(scene.w - 24 * s, 620 * s);
  const panelH = Math.min(scene.h - 100 * s, 920 * s);
  const px = (scene.w - panelW) / 2;
  const py = Math.max(scene.contentY + 10 * s, (scene.h - panelH) / 2 - 10 * s);
  scene.detailPanel = { x: px, y: py, w: panelW, h: panelH };

  drawKey(ctx, 'res/collectiblesInfo/chatu_1', px, py, panelW, panelW * (302 / 597));
  drawKey(
    ctx,
    'res/collectiblesInfo/dasgrhr',
    px + 10 * s,
    py + panelW * 0.36,
    panelW - 20 * s,
    130 * s
  );

  scene.closeBtn = { x: px + 6 * s, y: py + 6 * s, w: 64 * s, h: 48 * s };
  drawKey(ctx, 'res/collectibles/fanhui_1', scene.closeBtn.x, scene.closeBtn.y, scene.closeBtn.w, scene.closeBtn.h);

  const bqW = 221 * s;
  const bqH = 63 * s;
  drawKey(ctx, 'res/collectibles/biaoqian_' + q, px + (panelW - bqW) / 2, py + 10 * s, bqW, bqH);
  UI.drawOutlinedText(ctx, QUALITY_NAMES[q - 1] || '', px + panelW / 2, py + 10 * s + bqH / 2, Math.round(16 * s), '#fff', 'center');
  UI.drawOutlinedText(
    ctx,
    meta.name || meta.goodsname || '',
    px + panelW / 2,
    py + 80 * s,
    Math.round(20 * s),
    '#fff',
    'center'
  );

  const iconBox = 140 * s;
  const ix = px + (panelW - iconBox) / 2;
  const iy = py + 110 * s;
  drawKey(ctx, 'res/collectiblesInfo/di_' + q, ix - 8 * s, iy - 8 * s, iconBox + 16 * s, iconBox + 16 * s);
  const iconKey = Assets.getCollectibleIcon(cid);
  if (Assets.hasKey(iconKey) && Assets.isLoaded(iconKey)) {
    Assets.drawImageFit(ctx, iconKey, ix, iy, iconBox, iconBox);
  } else if (Assets.hasKey(iconKey)) {
    Assets.getImage(iconKey);
  }

  const lvY = iy + iconBox + 20 * s;
  UI.drawOutlinedText(ctx, 'X' + lv, px + panelW * 0.32, lvY, Math.round(18 * s), '#fff566', 'center');
  drawKey(ctx, 'res/collectiblesInfo/jiantou_0', px + panelW / 2 - 14 * s, lvY - 10 * s, 28 * s, 22 * s);
  UI.drawOutlinedText(ctx, 'X' + (prog.max ? lv : lv + 1), px + panelW * 0.68, lvY, Math.round(18 * s), '#fff', 'center');

  const barW = 280 * s;
  const barH = 28 * s;
  const barX = px + (panelW - barW) / 2;
  const barY = lvY + 18 * s;
  drawKey(ctx, 'res/collectiblesInfo/jindui_1', barX, barY, barW, barH);
  if (!prog.max) {
    drawKey(ctx, 'res/collectiblesInfo/jindui_2', barX + 2, barY + 3, Math.max(4, (barW - 4) * prog.ratio), barH - 6);
    UI.drawOutlinedText(ctx, prog.frag + '/' + prog.need, barX + barW / 2, barY + barH / 2, Math.round(12 * s), '#fff', 'center');
  } else {
    UI.drawOutlinedText(ctx, 'MAX', barX + barW / 2, barY + barH / 2, Math.round(12 * s), '#b8ff9a', 'center');
  }

  const listTop = barY + barH + 14 * s;
  const rowH = 46 * s;
  for (let i = 0; i < rows.length; i++) {
    const ry = listTop + i * rowH;
    if (ry + rowH > py + panelH - 70 * s) break;
    const unlocked = lv >= i + 1;
    drawKey(
      ctx,
      unlocked ? 'res/collectiblesInfo/tiaokuang_1' : 'res/collectiblesInfo/tiaokuang_2',
      px + 24 * s,
      ry,
      panelW - 48 * s,
      rowH - 6 * s
    );
    const des = unlocked ? stripHtml(rows[i].des) : 'LV' + (i + 1) + '解锁: ' + stripHtml(rows[i].des);
    UI.drawOutlinedText(ctx, des, px + panelW / 2, ry + (rowH - 6 * s) / 2, Math.round(11 * s), unlocked ? '#fff' : '#a3f3ff', 'center');
  }

  scene.upBtn = null;
  if (lv > 0 && !prog.max) {
    const bw = 200 * s;
    const bh = 56 * s;
    scene.upBtn = { x: px + (panelW - bw) / 2, y: py + panelH - bh - 14 * s, w: bw, h: bh };
    drawKey(ctx, 'res/collectibles/anniu_3', scene.upBtn.x, scene.upBtn.y, bw, bh);
    UI.drawOutlinedText(
      ctx,
      prog.canUp ? '升级' : '碎片不足',
      scene.upBtn.x + bw / 2,
      scene.upBtn.y + bh / 2,
      Math.round(16 * s),
      '#5a3208',
      'center'
    );
  }
}

function syncDetailHit(scene) {
  const s = S(scene);
  const panelW = Math.min(scene.w - 24 * s, 620 * s);
  const panelH = Math.min(scene.h - 100 * s, 920 * s);
  const px = (scene.w - panelW) / 2;
  const py = Math.max(scene.contentY + 10 * s, (scene.h - panelH) / 2 - 10 * s);
  scene.detailPanel = { x: px, y: py, w: panelW, h: panelH };
  scene.closeBtn = { x: px + 6 * s, y: py + 6 * s, w: 64 * s, h: 48 * s };
  const lv = collectLevel(scene.detailId);
  const prog = progressOf(scene.detailId);
  scene.upBtn = null;
  if (lv > 0 && !prog.max) {
    const bw = 200 * s;
    const bh = 56 * s;
    scene.upBtn = { x: px + (panelW - bw) / 2, y: py + panelH - bh - 14 * s, w: bw, h: bh };
  }
}

function render(ctx, scene) {
  layout(scene);
  const s = S(scene);

  drawTiledBg(ctx, scene, 0, scene.contentY, scene.w, scene.h - scene.contentY);

  // 顶栏 ding_2 + 「收藏室」标题（不是页签）
  drawKey(ctx, 'res/collectibles/ding_2', 0, scene.contentY, scene.w, scene.topH);
  drawKey(ctx, 'res/collectibles/ding_1', scene.titleBtn.x, scene.titleBtn.y, scene.titleBtn.w, scene.titleBtn.h);
  UI.drawOutlinedText(
    ctx,
    '收藏室',
    scene.titleBtn.x + Math.round(70 * s),
    scene.titleBtn.y + scene.titleBtn.h / 2,
    Math.round(17 * s),
    '#fff',
    'left'
  );

  // 列表
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, scene.listTop, scene.w, scene.listH);
  ctx.clip();
  drawSections(ctx, scene);
  (scene.itemBtns || []).forEach((btn) => drawCard(ctx, scene, btn));
  ctx.restore();

  // 底栏 di_2 + 页签
  drawKey(ctx, 'res/collectibles/di_2', 0, scene.botY, scene.w, scene.botH);
  drawBottomTab(ctx, scene, scene.tabRoomBtn, '收藏室', scene.viewType === 0);
  drawBottomTab(ctx, scene, scene.tabSuitBtn, '套装', scene.viewType === 1);

  if (scene.detailId) drawDetail(ctx, scene);
  if (scene.toastT > 0) UI.drawToast(ctx, scene.w, scene.h, scene.toast);
}

function update(scene, dt) {
  if (scene.toastT > 0) scene.toastT -= dt;
}

function onWheel(scene, dy) {
  if (scene.detailId) return true;
  layout(scene);
  scene.scroll = (scene.scroll || 0) + dy;
  scene.scroll = Math.max(0, Math.min(Math.max(0, scene.listContentH - scene.listH), scene.scroll));
  return true;
}

function onTouch(scene, x, y, phase) {
  phase = phase || 'end';
  if (phase === 'cancel') {
    scene.drag = null;
    return true;
  }

  if (scene.detailId) {
    if (phase === 'start' || phase === 'move') return true;
    syncDetailHit(scene);
    if (scene.closeBtn && UI.hitTest(scene.closeBtn, x, y)) {
      Audio.playClick();
      scene.detailId = null;
      return true;
    }
    if (scene.upBtn && UI.hitTest(scene.upBtn, x, y)) {
      Audio.playClick();
      const r = PlayerData.tryCollectibleUpgrade(scene.detailId);
      scene.toast = r.msg || (r.ok ? '升级成功' : '碎片不足');
      scene.toastT = 1.5;
      if (r.ok) Audio.playUpgrade();
      return true;
    }
    if (scene.detailPanel && !UI.hitTest(scene.detailPanel, x, y)) {
      scene.detailId = null;
    }
    return true;
  }

  layout(scene);
  if (phase === 'start') {
    const inList = y >= scene.listTop && y <= scene.listTop + scene.listH;
    scene.drag = { x, y, scroll: scene.scroll || 0, moved: false, active: inList };
    return true;
  }
  if (phase === 'move') {
    if (!scene.drag || !scene.drag.active) return false;
    const dy = y - scene.drag.y;
    if (Math.abs(dy) > 8 || Math.abs(x - scene.drag.x) > 8) scene.drag.moved = true;
    if (scene.drag.moved) {
      scene.scroll = scene.drag.scroll - dy;
      scene.scroll = Math.max(0, Math.min(Math.max(0, scene.listContentH - scene.listH), scene.scroll));
    }
    return true;
  }

  if (scene.drag && scene.drag.active && (scene.drag.moved || Math.abs(y - scene.drag.y) > 8)) {
    scene.scroll = scene.drag.scroll - (y - scene.drag.y);
    scene.scroll = Math.max(0, Math.min(Math.max(0, scene.listContentH - scene.listH), scene.scroll));
    scene.drag = null;
    return true;
  }
  scene.drag = null;

  if (scene.tabRoomBtn && UI.hitTest(scene.tabRoomBtn, x, y)) {
    Audio.playClick();
    scene.viewType = 0;
    scene.scroll = 0;
    return true;
  }
  if (scene.tabSuitBtn && UI.hitTest(scene.tabSuitBtn, x, y)) {
    Audio.playClick();
    scene.viewType = 1;
    scene.scroll = 0;
    return true;
  }

  if (y >= scene.listTop && y <= scene.listTop + scene.listH) {
    for (const b of scene.itemBtns || []) {
      const hit = { x: b.x, y: scene.listTop + b.y - scene.scroll, w: b.w, h: b.h };
      if (!UI.hitTest(hit, x, y)) continue;
      Audio.playClick();
      const cid = String(b.cid);
      const lv = collectLevel(cid);
      const prog = progressOf(cid);
      if (lv === 0 && prog.canUnlock) {
        const r = PlayerData.tryCollectibleUpgrade(cid);
        scene.toast = r.ok ? '解锁成功' : r.msg || '';
        scene.toastT = 1.5;
        if (r.ok) Audio.playUpgrade();
        return true;
      }
      scene.detailId = cid;
      return true;
    }
  }
  return false;
}

module.exports = { create, render, update, onTouch, onWheel };
