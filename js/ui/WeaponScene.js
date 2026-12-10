const UI = require('./UI.js');
const Assets = require('../core/Assets.js');
const Config = require('../core/Config.js');
const PlayerData = require('../core/PlayerData.js');
const Audio = require('../core/Audio.js');

function listWeaponIds() {
  const all = Config.getAllWeapons();
  if (all && all.length) return all.map((sk) => String(sk.id));
  // 兜底：表未就绪时仍展示常见 id
  return [
    '1', '3', '4', '5', '6', '7', '8', '9', '10',
    '11', '13', '14', '15', '18', '19', '21', '22', '23', '24', '25', '26', '27',
    '31', '32', '33', '34',
  ];
}

function create(w, h) {
  return { w, h, contentY: Math.round((96 * w) / 750), scroll: 0, selected: '1', toast: '', toastT: 0 };
}

function render(ctx, scene) {
  const listTop = scene.contentY + 44;
  const detailH = 136;
  const listH = scene.h - listTop - 58 - detailH - 8;
  const weaponIds = listWeaponIds();
  if (weaponIds.indexOf(scene.selected) < 0) scene.selected = weaponIds[0] || '1';

  UI.drawTitle(ctx, scene.w, scene.contentY + 20, '副武器');

  const rowH = 56;
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, listTop, scene.w, listH);
  ctx.clip();

  let y = listTop - scene.scroll;
  scene.itemBtns = [];
  weaponIds.forEach((wid) => {
    const skill = Config.getSkill(wid);
    const wpn = PlayerData.getWeapon(wid);
    const unlocked = wpn.unlocked || wpn.level > 0 || PlayerData.getProp(parseInt(wid, 10)) > 0;
    const quality = (skill && skill.quality) || 1;
    if (y + rowH > listTop && y < listTop + listH) {
      UI.fillPanel(ctx, 12, y, scene.w - 24, rowH - 4, unlocked ? 'diban_0' : 'di_2');
      const iconKey = Assets.getWeaponIcon(wid);
      UI.drawItemSlot(ctx, 18, y + 6, 44, iconKey, null, quality);
      const name = (skill && skill.skillname) || '副武器' + wid;
      UI.drawOutlinedText(ctx, name, 72, y + 18, 14, unlocked ? '#fff' : '#666');
      UI.drawOutlinedText(
        ctx,
        `Lv.${wpn.level || 0}  CD${(skill && skill.skillcd) || '-'}`,
        72,
        y + 38,
        12,
        UI.COLORS.muted
      );
      const eq = (PlayerData.getRaw().equipped || []).indexOf(wid) >= 0;
      if (eq) UI.drawOutlinedText(ctx, '已装备', scene.w - 28, y + 26, 12, '#2ecc71', 'right');
      if (scene.selected === wid) {
        ctx.strokeStyle = UI.qualityColor(quality);
        ctx.lineWidth = 2;
        ctx.strokeRect(12, y, scene.w - 24, rowH - 4);
      }
    }
    scene.itemBtns.push({ x: 12, y, w: scene.w - 24, h: rowH - 4, wid, unlocked });
    y += rowH;
  });
  ctx.restore();
  scene.listTop = listTop;
  scene.listH = listH;
  scene.listContentH = weaponIds.length * rowH;

  const detY = listTop + listH + 4;
  const skill = Config.getSkill(scene.selected);
  const wpn = PlayerData.getWeapon(scene.selected);
  const quality = (skill && skill.quality) || 1;
  UI.fillPanel(ctx, 12, detY, scene.w - 24, detailH - 8, 'diban_1');
  UI.drawItemSlot(ctx, 20, detY + 12, 56, Assets.getWeaponIcon(scene.selected), null, quality);
  UI.drawOutlinedText(ctx, (skill && skill.skillname) || '', 86, detY + 22, 16, '#fff');
  const nextRow = Config.getWeaponLevelRow(scene.selected, (wpn.level || 0) + 1);
  const frag = nextRow ? PlayerData.getProp(parseInt(nextRow.needPropId, 10)) : 0;
  const need = nextRow ? parseInt(nextRow.shengjixiaohao, 10) : 0;
  UI.drawOutlinedText(
    ctx,
    nextRow ? `升级需碎片 ${frag}/${need}  +${nextRow.addAtk}攻击` : '已满级',
    86,
    detY + 48,
    12,
    UI.COLORS.gold
  );
  UI.drawOutlinedText(
    ctx,
    skill ? `伤害倍率 ${skill.skillAttack}  冷却 ${skill.skillcd}s` : '',
    86,
    detY + 68,
    12,
    UI.COLORS.muted
  );

  scene.upBtn = { x: 24, y: detY + 84, w: (scene.w - 60) / 2, h: 36 };
  scene.eqBtn = { x: scene.w / 2 + 6, y: detY + 84, w: (scene.w - 60) / 2, h: 36 };
  UI.drawButton(ctx, scene.upBtn, '升级', { size: 14 });
  UI.drawButton(ctx, scene.eqBtn, '装备/卸下', { variant: 'blue', size: 14 });

  if (scene.toastT > 0) UI.drawToast(ctx, scene.w, scene.h, scene.toast);
}

function update(scene, dt) {
  if (scene.toastT > 0) scene.toastT -= dt;
}

function onTouch(scene, x, y) {
  if (y >= scene.listTop && y <= scene.listTop + scene.listH) {
    for (const b of scene.itemBtns || []) {
      if (UI.hitTest(b, x, y) && b.unlocked) {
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
    PlayerData.toggleEquip(scene.selected);
    scene.toast = '装备状态已更新';
    scene.toastT = 1;
    return true;
  }
  return false;
}

module.exports = { create, render, update, onTouch, listWeaponIds };
