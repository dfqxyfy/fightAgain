const UI = require('./UI.js');
const Assets = require('../core/Assets.js');
const Config = require('../core/Config.js');
const PlayerData = require('../core/PlayerData.js');
const Audio = require('../core/Audio.js');

const WARE_KEYS = [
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
  'res/wareHouse/di_0',
  'res/wareHouse/dibuzhezhao_0',
  'res/wareHouse/jiahao_0',
  'res/wareHouse/解锁坑位底',
  'res/wareHouse/解锁坑位加号',
];

function preloadWare() {
  WARE_KEYS.forEach((k) => {
    if (Assets.hasKey(k)) Assets.getImage(k);
  });
}

function listWeaponIds() {
  const all = Config.getAllWeapons();
  if (all && all.length) return all.map((sk) => String(sk.id));
  return [
    '1', '3', '4', '5', '6', '7', '8', '9', '10',
    '11', '13', '14', '15', '18', '19', '21', '22', '23', '24', '25', '26', '27',
    '31', '32', '33', '34',
  ];
}

/** 与局内 WeaponRuntime 一致：skillAttack × (1 + ΣaddAtk/100) */
function weaponLevelAddAtk(wid, level) {
  let add = 0;
  for (let lv = 1; lv <= (level || 0); lv++) {
    const row = Config.getWeaponLevelRow(wid, lv);
    if (row) add += parseFloat(row.addAtk) || 0;
  }
  return add;
}

function weaponDisplayDamage(skill, level) {
  const base = parseFloat(skill && skill.skillAttack) || 100;
  const add = weaponLevelAddAtk(skill && skill.id, level);
  return Math.round(base * (1 + add / 100));
}

function create(w, h) {
  preloadWare();
  return {
    w,
    h,
    contentY: Math.round((96 * w) / 750),
    scroll: 0,
    selected: '1',
    toast: '',
    toastT: 0,
  };
}

function drawKey(ctx, key, x, y, w, h) {
  if (!key || !Assets.hasKey(key)) return false;
  if (!Assets.isLoaded(key)) {
    Assets.getImage(key);
    return false;
  }
  Assets.drawImage(ctx, key, x, y, w, h);
  return true;
}

function isUnlocked(wid) {
  const wpn = PlayerData.getWeapon(wid);
  return !!(wpn.unlocked || wpn.level > 0 || PlayerData.getProp(parseInt(wid, 10)) > 0);
}

function qualityOf(wid) {
  const skill = Config.getSkill(wid);
  const q = parseInt((skill && skill.quality) || 1, 10) || 1;
  return Math.max(1, Math.min(5, q));
}

function frameKey(quality) {
  return 'res/wareHouse/kuang_' + Math.max(1, Math.min(5, quality || 1));
}

function unlockText(skill) {
  if (!skill) return '未解锁';
  if (skill.unlockstr) return skill.unlockstr;
  if (skill.unlockcount) {
    const parts = String(skill.unlockcount).split(',');
    if (parseInt(skill.quality, 10) > 4) return '精粹解锁';
    if (parts.length >= 2) return '碎片' + (PlayerData.getProp(parseInt(parts[0], 10)) || 0) + '/' + parts[1];
  }
  const chapter = parseInt(skill.unlockchatper, 10);
  if (chapter > 0) return '通关' + chapter + '章解锁';
  if (chapter === -1) return '签到解锁';
  return '未解锁';
}

function fragmentRatio(wid) {
  const wpn = PlayerData.getWeapon(wid);
  const nextRow = Config.getWeaponLevelRow(wid, (wpn.level || 0) + 1);
  if (!nextRow) return { frag: 0, need: 0, ratio: 1 };
  const frag = PlayerData.getProp(parseInt(nextRow.needPropId, 10));
  const need = parseInt(nextRow.shengjixiaohao, 10) || 1;
  return { frag, need, ratio: Math.max(0, Math.min(1, frag / need)) };
}

function layout(scene) {
  const weaponIds = listWeaponIds();
  if (weaponIds.indexOf(scene.selected) < 0) scene.selected = weaponIds[0] || '1';

  const tabH = Math.round((110 * scene.w) / 750);
  const detailH = 128;
  const slotCount = Config.MAX_EQUIP_SLOTS || 6;
  const slotGap = 6;
  const slotW = Math.floor((scene.w - 24 - slotGap * (slotCount - 1)) / slotCount);
  const slotH = Math.round(slotW * 1.15);
  const titleH = 36;
  const slotsY = scene.contentY + titleH + 6;
  const listTop = slotsY + slotH + 10;
  const listH = scene.h - listTop - tabH - detailH - 6;

  const cols = 4;
  const gap = 8;
  const cardW = Math.floor((scene.w - 24 - gap * (cols - 1)) / cols);
  const cardH = Math.round(cardW * 1.28);

  const unlocked = [];
  const locked = [];
  weaponIds.forEach((wid) => {
    if (isUnlocked(wid)) unlocked.push(wid);
    else locked.push(wid);
  });

  scene.itemBtns = [];
  scene.slotBtns = [];
  const equipped = PlayerData.getRaw().equipped || [];
  for (let i = 0; i < slotCount; i++) {
    scene.slotBtns.push({
      x: 12 + i * (slotW + slotGap),
      y: slotsY,
      w: slotW,
      h: slotH,
      wid: equipped[i] || '',
      index: i,
    });
  }

  let y = listTop + 26 - scene.scroll;
  scene.unlockHeaderY = y - 24;
  function placeGroup(ids, lockedGroup) {
    ids.forEach((wid, i) => {
      const col = i % cols;
      const row = Math.floor(i / cols);
      const x = 12 + col * (cardW + gap);
      const cy = y + row * (cardH + gap);
      scene.itemBtns.push({ x, y: cy, w: cardW, h: cardH, wid, unlocked: !lockedGroup, locked: lockedGroup });
    });
    const rows = Math.ceil(ids.length / cols) || 0;
    y += rows * (cardH + gap);
  }

  placeGroup(unlocked, false);
  scene.lockHeaderY = y + 4;
  y += 28;
  placeGroup(locked, true);

  scene.listTop = listTop;
  scene.listH = listH;
  scene.listContentH = y + scene.scroll - listTop + 8;
  scene.detailY = listTop + listH + 2;
  scene.detailH = detailH;
  scene.cardW = cardW;
  scene.cardH = cardH;
  scene.slotsY = slotsY;
  scene.titleH = titleH;
}

function drawCard(ctx, btn, selected) {
  const skill = Config.getSkill(btn.wid);
  const wpn = PlayerData.getWeapon(btn.wid);
  const quality = qualityOf(btn.wid);
  if (!drawKey(ctx, frameKey(quality), btn.x, btn.y, btn.w, btn.h)) {
    UI.fillPanel(ctx, btn.x, btn.y, btn.w, btn.h, btn.unlocked ? 'diban_0' : 'di_2');
  }
  const icon = Math.floor(btn.w * 0.56);
  const iconKey = Assets.getWeaponIcon(btn.wid);
  if (Assets.hasKey(iconKey)) {
    if (Assets.isLoaded(iconKey)) Assets.drawImageFit(ctx, iconKey, btn.x + (btn.w - icon) / 2, btn.y + 10, icon, icon);
    else Assets.getImage(iconKey);
  }
  const name = (skill && skill.skillname) || '副武器' + btn.wid;
  UI.drawOutlinedText(ctx, UI.clipText(ctx, name, btn.w - 8, 11), btn.x + btn.w / 2, btn.y + btn.h * 0.62, 11, '#fff', 'center');
  if (btn.unlocked) {
    UI.drawOutlinedText(ctx, 'Lv.' + (wpn.level || 0), btn.x + btn.w / 2, btn.y + btn.h * 0.74, 10, '#fff566', 'center');
    const prog = fragmentRatio(btn.wid);
    const barX = btn.x + 8;
    const barW = btn.w - 16;
    const barY = btn.y + btn.h - 16;
    drawKey(ctx, 'res/wareHouse/di_0', barX, barY, barW, 8);
    const fillKey = 'res/wareHouse/jindu_' + quality;
    if (Assets.hasKey(fillKey) && Assets.isLoaded(fillKey)) {
      Assets.drawImage(ctx, fillKey, barX, barY, Math.max(2, barW * prog.ratio), 8);
    } else if (Assets.hasKey(fillKey)) {
      Assets.getImage(fillKey);
    }
    const eq = (PlayerData.getRaw().equipped || []).indexOf(btn.wid) >= 0;
    if (eq) UI.drawOutlinedText(ctx, '装', btn.x + btn.w - 10, btn.y + 12, 10, '#9dffb0', 'right');
  } else {
    UI.drawOutlinedText(
      ctx,
      UI.clipText(ctx, unlockText(skill), btn.w - 6, 10),
      btn.x + btn.w / 2,
      btn.y + btn.h * 0.8,
      10,
      '#ffd0d0',
      'center'
    );
    ctx.fillStyle = 'rgba(8, 12, 24, 0.45)';
    ctx.fillRect(btn.x, btn.y, btn.w, btn.h);
  }
  if (selected) {
    ctx.strokeStyle = '#ffe566';
    ctx.lineWidth = 2;
    ctx.strokeRect(btn.x + 1, btn.y + 1, btn.w - 2, btn.h - 2);
  }
}

function drawWareButton(ctx, rect, label) {
  if (!drawKey(ctx, 'res/wareHouse/button/green', rect.x, rect.y, rect.w, rect.h)) {
    UI.drawButton(ctx, rect, label, { size: 14 });
    return;
  }
  UI.drawOutlinedText(ctx, label, rect.x + rect.w / 2, rect.y + rect.h / 2, 14, '#fff', 'center');
}

function render(ctx, scene) {
  layout(scene);
  const bottom = scene.contentY + (scene.h - scene.contentY);
  if (!drawKey(ctx, 'res/wareHouse/bg', 0, scene.contentY, scene.w, scene.h - scene.contentY)) {
    ctx.fillStyle = '#152033';
    ctx.fillRect(0, scene.contentY, scene.w, scene.h - scene.contentY);
  }

  drawKey(ctx, 'res/wareHouse/banner/yellow', 40, scene.contentY + 4, scene.w - 80, 30);
  UI.drawOutlinedText(ctx, '副武器', scene.w / 2, scene.contentY + 19, 16, '#5a3208', 'center', '#ffe7a0');

  const equipped = PlayerData.getRaw().equipped || [];
  scene.slotBtns.forEach((slot) => {
    drawKey(ctx, 'res/wareHouse/cao_0', slot.x, slot.y, slot.w, slot.h);
    if (slot.wid) {
      const q = qualityOf(slot.wid);
      drawKey(ctx, frameKey(q), slot.x, slot.y, slot.w, slot.h);
      const iconKey = Assets.getWeaponIcon(slot.wid);
      const icon = Math.floor(slot.w * 0.7);
      if (Assets.hasKey(iconKey) && Assets.isLoaded(iconKey)) {
        Assets.drawImageFit(ctx, iconKey, slot.x + (slot.w - icon) / 2, slot.y + (slot.h - icon) / 2, icon, icon);
      } else if (Assets.hasKey(iconKey)) {
        Assets.getImage(iconKey);
      }
    } else {
      drawKey(ctx, 'res/wareHouse/解锁坑位底', slot.x, slot.y, slot.w, slot.h);
    }
    if (!slot.wid) {
      drawKey(ctx, 'res/wareHouse/jiahao_0', slot.x + slot.w * 0.28, slot.y + slot.h * 0.28, slot.w * 0.44, slot.w * 0.44);
    }
  });

  ctx.save();
  ctx.beginPath();
  ctx.rect(0, scene.listTop, scene.w, scene.listH);
  ctx.clip();

  drawKey(ctx, 'res/wareHouse/geban', 16, scene.unlockHeaderY, scene.w - 32, 20);
  drawKey(ctx, 'res/wareHouse/gang_0', 20, scene.unlockHeaderY + 18, scene.w - 40, 4);
  UI.drawOutlinedText(ctx, '已解锁', scene.w / 2, scene.unlockHeaderY + 10, 12, '#fff566', 'center');

  scene.itemBtns.forEach((btn) => {
    if (btn.y + btn.h < scene.listTop || btn.y > scene.listTop + scene.listH) return;
    drawCard(ctx, btn, scene.selected === btn.wid);
  });

  drawKey(ctx, 'res/wareHouse/geban', 16, scene.lockHeaderY, scene.w - 32, 20);
  drawKey(ctx, 'res/wareHouse/gang_0', 20, scene.lockHeaderY + 18, scene.w - 40, 4);
  UI.drawOutlinedText(ctx, '未解锁', scene.w / 2, scene.lockHeaderY + 10, 12, '#d7e4f2', 'center');
  ctx.restore();

  const detY = scene.detailY;
  drawKey(ctx, 'res/wareHouse/dibuzhezhao_0', 0, detY - 8, scene.w, scene.detailH + 8);
  const skill = Config.getSkill(scene.selected);
  const wpn = PlayerData.getWeapon(scene.selected);
  const quality = qualityOf(scene.selected);
  drawKey(ctx, frameKey(quality), 12, detY, 52, 64);
  const iconKey = Assets.getWeaponIcon(scene.selected);
  if (Assets.hasKey(iconKey) && Assets.isLoaded(iconKey)) {
    Assets.drawImageFit(ctx, iconKey, 18, detY + 8, 40, 40);
  }
  UI.drawOutlinedText(ctx, (skill && skill.skillname) || '', 72, detY + 14, 15, '#fff');
  const prog = fragmentRatio(scene.selected);
  UI.drawOutlinedText(
    ctx,
    prog.need ? `碎片 ${prog.frag}/${prog.need}` : '已满级',
    72,
    detY + 34,
    12,
    UI.COLORS.gold
  );
  UI.drawOutlinedText(
    ctx,
    skill
      ? `Lv.${wpn.level || 0}  伤害 ${weaponDisplayDamage(skill, wpn.level || 0)}  冷却 ${skill.skillcd}s`
      : '',
    72,
    detY + 52,
    11,
    '#d7e4f2'
  );
  if (!isUnlocked(scene.selected)) {
    UI.drawOutlinedText(ctx, unlockText(skill), scene.w - 18, detY + 16, 11, '#ffd0d0', 'right');
  } else if (equipped.indexOf(scene.selected) >= 0) {
    UI.drawOutlinedText(
      ctx,
      scene.selected === '1' ? '主武器(不可卸下)' : '已装备',
      scene.w - 18,
      detY + 16,
      11,
      '#9dffb0',
      'right'
    );
  }

  scene.upBtn = { x: 16, y: detY + 78, w: (scene.w - 44) / 2, h: 36 };
  scene.eqBtn = { x: scene.w / 2 + 6, y: detY + 78, w: (scene.w - 44) / 2, h: 36 };
  drawWareButton(ctx, scene.upBtn, '升级');
  drawWareButton(ctx, scene.eqBtn, scene.selected === '1' ? '主武器' : '装备/卸下');

  if (scene.toastT > 0) UI.drawToast(ctx, scene.w, scene.h, scene.toast);
  void bottom;
}

function update(scene, dt) {
  if (scene.toastT > 0) scene.toastT -= dt;
}

function maxScrollOf(scene) {
  return Math.max(0, (scene.listContentH || 0) - (scene.listH || 0));
}

function clampScroll(scene) {
  scene.scroll = Math.max(0, Math.min(maxScrollOf(scene), scene.scroll || 0));
}

function onWheel(scene, dy) {
  layout(scene);
  scene.scroll = (scene.scroll || 0) + dy;
  clampScroll(scene);
  return true;
}

function onTouch(scene, x, y, phase) {
  phase = phase || 'end';
  if (phase === 'cancel') {
    scene.drag = null;
    return true;
  }
  layout(scene);
  if (phase === 'start') {
    const inList = y >= scene.listTop && y <= scene.listTop + scene.listH;
    scene.drag = {
      x,
      y,
      scroll: scene.scroll || 0,
      moved: false,
      active: inList,
    };
    return true;
  }
  if (phase === 'move') {
    if (!scene.drag || !scene.drag.active) return false;
    const dy = y - scene.drag.y;
    if (Math.abs(dy) > 8 || Math.abs(x - scene.drag.x) > 8) scene.drag.moved = true;
    if (scene.drag.moved) {
      scene.scroll = scene.drag.scroll - dy;
      clampScroll(scene);
    }
    return true;
  }
  if (scene.drag && scene.drag.active) {
    const dy = y - scene.drag.y;
    if (scene.drag.moved || Math.abs(dy) > 8) {
      scene.scroll = scene.drag.scroll - dy;
      clampScroll(scene);
      scene.drag.moved = false;
      scene.drag = null;
      return true;
    }
  }
  scene.drag = null;
  for (const slot of scene.slotBtns || []) {
    if (slot.wid && UI.hitTest(slot, x, y)) {
      Audio.playClick();
      scene.selected = slot.wid;
      return true;
    }
  }
  if (y >= scene.listTop && y <= scene.listTop + scene.listH) {
    for (const b of scene.itemBtns || []) {
      if (UI.hitTest(b, x, y)) {
        Audio.playClick();
        scene.selected = b.wid;
        return true;
      }
    }
    const mid = scene.listTop + scene.listH / 2;
    const maxScroll = Math.max(0, (scene.listContentH || 0) - scene.listH);
    if (y < mid) scene.scroll = Math.max(0, scene.scroll - 120);
    else scene.scroll = Math.min(maxScroll, scene.scroll + 120);
    return true;
  }
  if (scene.upBtn && UI.hitTest(scene.upBtn, x, y)) {
    Audio.playClick();
    const r = PlayerData.tryWeaponLevel(scene.selected);
    scene.toast = r.msg || (r.ok ? '升级成功' : '');
    scene.toastT = 1.5;
    if (r.ok) Audio.playUpgrade();
    return true;
  }
  if (scene.eqBtn && UI.hitTest(scene.eqBtn, x, y)) {
    Audio.playClick();
    const r = PlayerData.toggleEquip(scene.selected) || {};
    scene.toast = r.msg || (r.ok === false ? '无法操作' : '装备状态已更新');
    scene.toastT = 1.5;
    return true;
  }
  return false;
}

module.exports = { create, render, update, onTouch, onWheel, listWeaponIds, layout };
