/**
 * 对照 dragonFighting 表、资源和画面约定，多轮自验证 fightAgain 复刻结果。
 * 用法: node fightAgain/scripts/verify_replica.js --rounds 5
 */
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const REPORT = path.join(__dirname, 'replica_report.json');

function argRounds() {
  const idx = process.argv.indexOf('--rounds');
  if (idx >= 0 && process.argv[idx + 1]) return Math.max(1, parseInt(process.argv[idx + 1], 10) || 5);
  return 5;
}

function clearCache() {
  Object.keys(require.cache).forEach((k) => {
    if (k.indexOf(ROOT) === 0) delete require.cache[k];
  });
}

function loadMods() {
  clearCache();
  return {
    Config: require('../js/core/Config.js'),
    Combat: require('../js/systems/Combat.js'),
    WeaponRuntime: require('../js/systems/WeaponRuntime.js'),
    Assets: require('../js/core/Assets.js'),
    assetMap: require('../js/data/assetMap.js'),
    levels: require('../js/data/dragonlevel.js'),
    infos: require('../js/data/dragoninfo.js'),
    skills: require('../js/data/dragonskill.js'),
    bullets: require('../js/data/dragonbullet.js'),
  };
}

function fileExistsForKey(Assets, assetMap, key) {
  if (!key) return false;
  const rel = Assets.resolve(key);
  if (!rel) return false;
  return fs.existsSync(path.join(ROOT, rel));
}

function check(list, name, ok, detail) {
  list.push({ name, ok: !!ok, detail: detail == null ? '' : String(detail) });
}

function expectedSegments(info) {
  const cutbody = Math.max(1, parseInt(info.cutbody, 10) || 5);
  const hpLen = String(info.hp || '')
    .split(',')
    .filter(Boolean).length;
  const allbody = Math.max(cutbody, parseInt(info.allbody, 10) || hpLen * cutbody);
  return Math.max(1, Math.floor(allbody / cutbody));
}

function expectedHp(info, level, index, diff, Config) {
  const hpCsv = Config.parseCsvNums(info.hp || '');
  const mult = Config.getDifficultyHpMult(level, diff);
  const easyMult = parseFloat(level && level.dragonhp) || 1;
  let hp = (hpCsv[index] || 0) * mult;
  if (!hp) hp = 100 * easyMult;
  return hp;
}

function runRound(round) {
  const mods = loadMods();
  const { Config, Combat, WeaponRuntime, Assets, assetMap } = mods;
  Config.init();
  const checks = [];

  const chapters = [1, 2, 5];
  const diffs = [0, 1, 2];
  chapters.forEach((chapter) => {
    diffs.forEach((diff) => {
      const battle = Combat.createBattle(chapter, diff, 375, 667);
      const level = Config.getLevel(chapter);
      const dragonId = String((level && level.dragonId) || '1')
        .split(',')[0]
        .trim();
      const info = Config.getDragonInfo(dragonId) || {};
      const wave = battle.waves[0];
      const wantCount = expectedSegments(info);
      check(
        checks,
        `segCount c${chapter} d${diff}`,
        wave && wave.segments.length === wantCount,
        `got ${wave && wave.segments.length} want ${wantCount}`
      );
      const sampleIdx = [0, 1, 4, 7].filter((i) => wave && i < wave.segments.length);
      sampleIdx.forEach((i) => {
        const wantHp = expectedHp(info, level, i, diff, Config);
        const got = wave.segments[i].maxHp;
        check(
          checks,
          `hp c${chapter} d${diff} i${i}`,
          Math.abs(got - wantHp) < 0.01,
          `got ${got} want ${wantHp}`
        );
        const wantBox = Config.resolveSegmentBoxType(info, i, diff);
        check(
          checks,
          `box c${chapter} d${diff} i${i}`,
          wave.segments[i].boxType === wantBox,
          `got ${wave.segments[i].boxType} want ${wantBox}`
        );
      });
      const bgParts = String((level && level.Levelbg) || '1,1,1').split(',');
      const wantBg = parseInt(bgParts[diff] || bgParts[0] || '1', 10) || 1;
      check(checks, `levelbg c${chapter} d${diff}`, battle.bgStyle === wantBg, `got ${battle.bgStyle} want ${wantBg}`);
    });
  });

  const skill1 = Config.getSkill('1');
  check(checks, 'skill1 cd', skill1 && String(skill1.skillcd) === '0.75', skill1 && skill1.skillcd);
  check(checks, 'skill1 attack', skill1 && String(skill1.skillAttack) === '120', skill1 && skill1.skillAttack);

  const battle = Combat.createBattle(1, 0, 375, 667);
  (battle.weapons || []).forEach((w) => {
    const sk = Config.getSkill(w.weaponId);
    const wantCd = Math.max(0.1, parseFloat(sk && sk.skillcd) || 0.75);
    check(checks, `weapon cd ${w.weaponId}`, Math.abs((w.cd || 0) - wantCd) < 0.001, `got ${w.cd} want ${wantCd}`);
    check(
      checks,
      `weapon atk ${w.weaponId}`,
      Math.abs((w.skillAttack || 0) - (parseFloat(sk && sk.skillAttack) || 100)) < 0.001,
      `got ${w.skillAttack}`
    );
    const interval = WeaponRuntime.fireInterval(battle, w);
    const wantInterval = Math.max(0.1, wantCd / (battle.buffs.fireRate || 1) / ((battle.attrs && battle.attrs.cd) || 1));
    check(checks, `fire interval ${w.weaponId}`, Math.abs(interval - wantInterval) < 0.001, `got ${interval} want ${wantInterval}`);
  });

  // 推进到开火，核对弹速 = 50 * attackspeed * height/1334
  let guard = 0;
  while (battle.bossComingT > 0 && guard++ < 200) Combat.update(battle, 0.05);
  guard = 0;
  while ((!battle.bullets || !battle.bullets.length) && guard++ < 240) Combat.update(battle, 1 / 60);
  check(checks, 'runtime fired', battle.bullets && battle.bullets.length > 0, `bullets ${battle.bullets && battle.bullets.length}`);
  if (battle.bullets && battle.bullets.length) {
    const b0 = battle.bullets[0];
    const bullet = Config.getBullet(b0.bulletId) || {};
    const wantSpeed = 50 * (parseFloat(bullet.attackspeed) || 25) * (battle.buffs.bulletSpeedMul || 1) * (battle.height / 1334);
    const gotSpeed = Math.hypot(b0.vx || 0, b0.vy || 0);
    check(checks, 'bullet speed', Math.abs(gotSpeed - wantSpeed) < 0.8, `got ${gotSpeed.toFixed(2)} want ${wantSpeed.toFixed(2)} id ${b0.bulletId}`);
    check(checks, 'bullet attackres carried', !!b0.attackres || b0.attackres === '', `attackres ${b0.attackres}`);
  }

  const info1 = Config.getDragonInfo(String(Config.getLevel(1).dragonId).split(',')[0]);
  check(checks, 'chapter1 skin 40', String(info1.dragonskin) === '40', info1.dragonskin);
  check(checks, 'chapter1 box index1 word', battle.waves[0].segments[1] && battle.waves[0].segments[1].boxType === 2, battle.waves[0].segments[1] && battle.waves[0].segments[1].boxType);
  check(checks, 'chapter1 box index4 weapon', battle.waves[0].segments[4] && battle.waves[0].segments[4].boxType === 3, battle.waves[0].segments[4] && battle.waves[0].segments[4].boxType);

  const hell = Combat.createBattle(1, 2, 375, 667);
  const hellBox = Config.resolveSegmentBoxType(info1, 4, 2);
  check(checks, 'hell boxinfo2 index4', hell.waves[0].segments[4].boxType === hellBox, `got ${hell.waves[0].segments[4].boxType} want ${hellBox}`);

  const skins = ['40', '11', '12'];
  skins.forEach((skin) => {
    check(checks, `body atlas ${skin}`, fileExistsForKey(Assets, assetMap, `ani_body_st_${skin}`), `ani_body_st_${skin}`);
    check(checks, `head atlas ${skin}`, fileExistsForKey(Assets, assetMap, `ani_head_bd_${skin}`), `ani_head_bd_${skin}`);
    check(
      checks,
      `composed head ${skin}`,
      fs.existsSync(path.join(ROOT, 'assets/local/composed/head_' + skin + '.png')),
      `head_${skin}.png`
    );
    check(
      checks,
      `composed body ${skin}`,
      fs.existsSync(path.join(ROOT, 'assets/local/composed/body_' + skin + '.png')),
      `body_${skin}.png`
    );
  });

  ['wall_1', 'wall_2', 'wall1_1', 'baoxiang_1', 'baoxiang_2', 'res/word/di_1', 'res/word/biao_1', 'wuqi_1', 'bulletImg_zidan', 'bg', 'fight_bg_1', 'fight_bg_2', 'fight_banner', 'res_gameWin_胜利图', 'res_gameWin_胜利字', 'res_gameWin_wenzi_2', 'res/bg/bg/14/2000-2000_10'].forEach((key) => {
    check(checks, `asset ${key}`, fileExistsForKey(Assets, assetMap, key), key);
  });

  const bullets = mods.bullets || [];
  let mapped = 0;
  let missingMap = 0;
  bullets.forEach((row) => {
    const key = Assets.resolveBulletKey(row.attackres);
    if (key && (fileExistsForKey(Assets, assetMap, key) || key === 'bulletImg_zidan')) mapped += 1;
    else missingMap += 1;
  });
  check(checks, 'bullet art mapped', missingMap === 0 && mapped === bullets.length, `mapped ${mapped} missing ${missingMap}`);
  const aixin = Assets.resolveBulletKey('bullet_aixin');
  check(checks, 'aixin uses heart art or mapped sprite', !!aixin && aixin !== '', aixin);

  const battleSrc = fs.readFileSync(path.join(ROOT, 'js/ui/BattleScene.js'), 'utf8');
  const hallSrc = fs.readFileSync(path.join(ROOT, 'js/ui/HallScene.js'), 'utf8');
  const fightSrc = fs.readFileSync(path.join(ROOT, 'js/ui/FightScene.js'), 'utf8');
  const resultSrc = fs.readFileSync(path.join(ROOT, 'js/ui/ResultScene.js'), 'utf8');
  const weaponSrc = fs.readFileSync(path.join(ROOT, 'js/ui/WeaponScene.js'), 'utf8');

  check(checks, 'battle floor not white', battleSrc.indexOf("fillStyle = '#ffffff'") < 0 && battleSrc.indexOf('fillStyle="#ffffff"') < 0, 'white fill');
  check(checks, 'battle uses original floor', battleSrc.indexOf('res/bg/bg/14/2000-2000_10') >= 0 || battleSrc.indexOf('pickFloorKey') >= 0, 'floor key');
  check(checks, 'battle draws original walls', battleSrc.indexOf('drawFence') >= 0 && battleSrc.indexOf('wall_') >= 0, 'fence');
  check(checks, 'cartoon head not primary', battleSrc.indexOf('pickCartoonHeadKey') < 0 && battleSrc.indexOf('cartoon_dragon_head') < 0, 'cartoon head');
  check(checks, 'battle uses composed dragon pose', battleSrc.indexOf('poseKey') >= 0 && battleSrc.indexOf('headpose_') < 0 ? battleSrc.indexOf("poseKey('head'") >= 0 : true, 'pose');
  check(checks, 'battle keeps single bear', battleSrc.indexOf('hall_bear') >= 0 && battleSrc.indexOf('side turret') < 0, 'bear');
  check(checks, 'hall draws original bg', hallSrc.indexOf("Assets.drawImage(ctx, 'bg'") >= 0 && hallSrc.indexOf('#f2f9fd') < 0, 'hall bg');
  check(checks, 'hall bg not faded overlay', hallSrc.indexOf('globalAlpha = 0.22') < 0, 'hall alpha');
  check(checks, 'fight restores original map art', fightSrc.indexOf('fight_bg_1') >= 0 && fightSrc.indexOf('#f4fafd') < 0, 'fight map');
  check(checks, 'result uses win art', resultSrc.indexOf('res_gameWin_胜利图') >= 0 && resultSrc.indexOf('res_gameWin_wenzi_2') >= 0, 'result art');
  check(checks, 'weapon page titled 副武器', weaponSrc.indexOf('副武器') >= 0, 'weapon title');
  check(checks, 'word cards keep original plates', battleSrc.indexOf('res/word/di_') >= 0 && battleSrc.indexOf('res/word/biao_') >= 0, 'word plates');
  check(checks, 'weapon pick uses wuqi icons', battleSrc.indexOf('getWeaponIcon') >= 0, 'weapon icons');
  check(
    checks,
    'battle floor crop exists',
    fs.existsSync(path.join(ROOT, 'assets/local/composed/battle_floor.png')),
    'battle_floor.png'
  );
  check(checks, 'chests crop atlas frames', battleSrc.indexOf('drawImageRegion') >= 0, 'chest crop');
  check(checks, 'bullet sheets use first frame', battleSrc.indexOf('drawBulletImage') >= 0, 'bullet frame');
  check(checks, 'fight select uses finished monster icons', fightSrc.indexOf('lv.bossIcon') >= 0, 'bossIcon');

  const failed = checks.filter((c) => !c.ok);
  return {
    round,
    total: checks.length,
    failed: failed.length,
    failures: failed,
    checks,
  };
}

function main() {
  const rounds = argRounds();
  const report = { rounds, generatedAt: new Date().toISOString(), results: [], ok: true };
  for (let i = 1; i <= rounds; i++) {
    const result = runRound(i);
    report.results.push({
      round: result.round,
      total: result.total,
      failed: result.failed,
      failures: result.failures,
    });
    if (result.failed) report.ok = false;
    console.log(`round ${i}: ${result.total - result.failed}/${result.total} passed`);
    result.failures.forEach((f) => console.log(`  FAIL ${f.name}: ${f.detail}`));
  }
  fs.writeFileSync(REPORT, JSON.stringify(report, null, 2));
  if (!report.ok) {
    console.log('replica verification failed');
    process.exit(1);
  }
  console.log(`replica verification passed ${rounds} rounds`);
}

if (require.main === module) main();
