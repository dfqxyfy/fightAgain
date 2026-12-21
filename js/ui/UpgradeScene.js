const UI = require('./UI.js');
const Assets = require('../core/Assets.js');
const Config = require('../core/Config.js');
const PlayerData = require('../core/PlayerData.js');
const Audio = require('../core/Audio.js');

const TRACKS = [
  { type: 1, label: '命令光环', icon: 'icon_dazao' },
  { type: 2, label: '强击光环', icon: 'shenji_1' },
  { type: 3, label: '耐久光环', icon: 'icon_shield' },
];

function trackDesc(type, nextRow, attrs) {
  const v = nextRow ? parseFloat(nextRow.addValue) || 0 : 0;
  if (type === 1) {
    const add = nextRow ? v : 0;
    return nextRow ? `所有法器攻击 +${add}` : `当前命令 ${Math.floor(attrs.attack || 0)}`;
  }
  if (type === 2) {
    return nextRow
      ? `法器本身攻击 +${(v * 100).toFixed(1)}%`
      : `当前强击 ${(attrs.trueshotPct || 0).toFixed(1)}%`;
  }
  return nextRow
    ? `所有法器冷却加速 +${(v * 100).toFixed(1)}%`
    : `当前耐久 ${((attrs.cd || 1) * 100).toFixed(1)}%`;
}

function create(w, h) {
  return {
    w,
    h,
    contentY: Math.round((96 * w) / 750),
    toast: '',
    toastT: 0,
  };
}

function render(ctx, scene) {
  const attrs = PlayerData.computeAttributes();
  UI.drawTitle(ctx, scene.w, scene.contentY + 20, '角色升级');
  Assets.drawImage(ctx, 'role_1', scene.w / 2 - 36, scene.contentY + 38, 72, 72);
  UI.drawOutlinedText(
    ctx,
    `命令 ${Math.floor(attrs.attack)}  强击 ${(attrs.trueshotPct || 0).toFixed(1)}%  耐久 ${((attrs.cd || 1) * 100).toFixed(1)}%`,
    scene.w / 2,
    scene.contentY + 118,
    12,
    UI.COLORS.muted,
    'center'
  );

  TRACKS.forEach((tr, i) => {
    const y = scene.contentY + 132 + i * 108;
    UI.fillPanel(ctx, 12, y, scene.w - 24, 96, 'diban_0');
    Assets.drawImage(ctx, tr.icon, 20, y + 22, 52, 52);
    const lv = PlayerData.getUpgradeLevel(tr.type);
    const jinJie = PlayerData.getRaw().jinJie || 0;
    const max = Config.getMaxUpgradeLevel(tr.type, jinJie);
    UI.drawOutlinedText(ctx, tr.label, 82, y + 28, 16, '#fff');
    const next = lv < max ? Config.getUpgradeRow(tr.type, lv + 1) : null;
    UI.drawOutlinedText(ctx, `${trackDesc(tr.type, next, attrs)}  Lv.${lv}/${max}`, 82, y + 50, 12, UI.COLORS.muted);
    const cost = next ? parseInt(next.richNum, 10) : '-';
    UI.drawOutlinedText(ctx, next ? `消耗金币 ${cost}` : '已满级', 82, y + 70, 12, UI.COLORS.gold);
    const btn = { x: scene.w - 112, y: y + 30, w: 96, h: 40, type: tr.type };
    scene['btn' + tr.type] = btn;
    UI.drawButton(ctx, btn, '升级', { disabled: !next, size: 14 });
  });

  // 进阶：总等级满当前 dengjie 后解锁下一阶（对齐 Module_UpLevel）
  const jinY = scene.contentY + 132 + 3 * 108 + 8;
  UI.fillPanel(ctx, 12, jinY, scene.w - 24, 72, 'diban_1');
  UI.drawOutlinedText(ctx, '角色进阶', 24, jinY + 24, 15, '#fff566');
  const jinLv = PlayerData.getRaw().jinJie || 0;
  const needLv = Config.countUplevelRowsThroughDengjie(jinLv + 1);
  const pLv = PlayerData.getPlayerLevel();
  const nameRow = (Config.tables.attributeUplevel || [])[jinLv];
  UI.drawOutlinedText(
    ctx,
    `${nameRow ? nameRow.name : jinLv + '阶'}  等级 ${pLv}/${needLv}`,
    24,
    jinY + 48,
    12,
    UI.COLORS.muted
  );
  scene.jinBtn = { x: scene.w - 112, y: jinY + 18, w: 96, h: 40 };
  UI.drawButton(ctx, scene.jinBtn, '进阶', { size: 13, disabled: pLv < needLv });

  if (scene.toastT > 0) UI.drawToast(ctx, scene.w, scene.h, scene.toast);
}

function update(scene, dt) {
  if (scene.toastT > 0) scene.toastT -= dt;
}

function onTouch(scene, x, y) {
  for (const tr of TRACKS) {
    const btn = scene['btn' + tr.type];
    if (btn && UI.hitTest(btn, x, y)) {
      Audio.playClick();
      const r = PlayerData.tryUpgrade(tr.type);
      scene.toast = r.msg || (r.ok ? '升级成功' : '失败');
      scene.toastT = 1.5;
      if (r.ok) Audio.playUpgrade();
      return true;
    }
  }
  if (scene.jinBtn && UI.hitTest(scene.jinBtn, x, y)) {
    Audio.playClick();
    const r = PlayerData.tryJinJie();
    scene.toast = r.msg || (r.ok ? '进阶成功' : '失败');
    scene.toastT = 1.5;
    if (r.ok) Audio.playUpgrade();
    return true;
  }
  return false;
}

module.exports = { create, render, update, onTouch };