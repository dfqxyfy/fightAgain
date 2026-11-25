const UI = require('./UI.js');
const Assets = require('../core/Assets.js');
const Config = require('../core/Config.js');
const PlayerData = require('../core/PlayerData.js');
const Audio = require('../core/Audio.js');

const TRACKS = [
  { type: 1, label: '攻击力', desc: '每级 +1 攻击', icon: 'icon_dazao' },
  { type: 2, label: '暴击率', desc: '每级 +0.1% 暴击', icon: 'shenji_1' },
  { type: 3, label: '暴击伤害', desc: '每级 +0.2% 暴伤', icon: 'icon_shield' },
];

function create(w, h) {
  return {
    w,
    h,
    contentY: 56,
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
    `攻击 ${attrs.attack}  暴击 ${(attrs.critChance * 100).toFixed(1)}%  暴伤 ${attrs.critDamage.toFixed(1)}%`,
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
    const max = Config.getMaxUpgradeLevel(tr.type);
    UI.drawOutlinedText(ctx, tr.label, 82, y + 28, 16, '#fff');
    UI.drawOutlinedText(ctx, `${tr.desc}  Lv.${lv}/${max}`, 82, y + 50, 12, UI.COLORS.muted);
    const next = Config.getUpgradeRow(tr.type, lv + 1);
    const cost = next ? parseInt(next.richNum, 10) : '-';
    UI.drawOutlinedText(ctx, next ? `消耗金币 ${cost}` : '已满级', 82, y + 70, 12, UI.COLORS.gold);
    const btn = { x: scene.w - 112, y: y + 30, w: 96, h: 40, type: tr.type };
    scene['btn' + tr.type] = btn;
    UI.drawButton(ctx, btn, '升级', { disabled: !next, size: 14 });
  });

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
  return false;
}

module.exports = { create, render, update, onTouch };