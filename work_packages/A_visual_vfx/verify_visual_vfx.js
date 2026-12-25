'use strict';
var assert = require('node:assert/strict');
var fs = require('node:fs');
var path = require('node:path');

var dir = __dirname;
var CombatVfxV2 = require(path.join(dir, 'combat_vfx_v2.js'));
var ParallaxDecor = require(path.join(dir, 'parallax_decor.js'));
var StatusOilIcons = require(path.join(dir, 'status_oil_icons.js'));
var AudioV2 = require(path.join(dir, 'audio_v2.js'));

// 离屏模拟 Canvas 2D 上下文（验证所有绘制调用合法、参数均为有限数值、记录绘制统计）
function createMockCtx() {
  var stats = { calls: 0, fillText: [], strokes: 0, fills: 0, arcs: 0 };
  var grad = { addColorStop: function () { stats.calls++; } };
  var checkNums = function (args) {
    for (var i = 0; i < args.length; i++) {
      if (typeof args[i] === 'number' && !Number.isFinite(args[i])) {
        throw new Error('Non-finite canvas coordinate: ' + args[i]);
      }
    }
  };
  return {
    stats: stats,
    fillStyle: '', strokeStyle: '', lineWidth: 1, globalAlpha: 1,
    globalCompositeOperation: 'source-over', font: '', textAlign: 'left', textBaseline: 'alphabetic',
    save: function () { stats.calls++; },
    restore: function () { stats.calls++; },
    translate: function () { checkNums(arguments); stats.calls++; },
    scale: function () { checkNums(arguments); stats.calls++; },
    rotate: function () { checkNums(arguments); stats.calls++; },
    beginPath: function () { stats.calls++; },
    closePath: function () { stats.calls++; },
    moveTo: function () { checkNums(arguments); stats.calls++; },
    lineTo: function () { checkNums(arguments); stats.calls++; },
    quadraticCurveTo: function () { checkNums(arguments); stats.calls++; },
    arc: function () { checkNums(arguments); stats.arcs++; stats.calls++; },
    ellipse: function () { checkNums(arguments); stats.calls++; },
    rect: function () { checkNums(arguments); stats.calls++; },
    fillRect: function () { checkNums(arguments); stats.fills++; stats.calls++; },
    strokeRect: function () { checkNums(arguments); stats.strokes++; stats.calls++; },
    fill: function () { stats.fills++; stats.calls++; },
    stroke: function () { stats.strokes++; stats.calls++; },
    setLineDash: function () { stats.calls++; },
    fillText: function (txt, x, y) { checkNums([x, y]); stats.fillText.push(String(txt)); stats.calls++; },
    strokeText: function (txt, x, y) { checkNums([x, y]); stats.calls++; },
    createRadialGradient: function () { checkNums(arguments); stats.calls++; return grad; },
    createLinearGradient: function () { checkNums(arguments); stats.calls++; return grad; }
  };
}

function stripJsComments(code) {
  return code.replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*/g, function (m) {
    return m.replace(/[^\n]/g, ' ');
  });
}

// 1. Android WebView 87 语法与离线红线静态扫描
var modules = ['combat_vfx_v2.js', 'parallax_decor.js', 'status_oil_icons.js', 'audio_v2.js'];
var wv87Rules = [
  { name: 'optional_chaining', re: /\?\./g },
  { name: 'nullish_coalescing', re: /\?\?/g },
  { name: 'replaceAll', re: /\.replaceAll\s*\(/g },
  { name: 'Array.prototype.at', re: /\.\s*at\s*\(/g },
  { name: 'Object.hasOwn', re: /\bObject\s*\.\s*hasOwn\b/g },
  { name: 'structuredClone', re: /\bstructuredClone\s*\(/g }
];
var wv87Findings = [];
for (var mi = 0; mi < modules.length; mi++) {
  var code = stripJsComments(fs.readFileSync(path.join(dir, modules[mi]), 'utf8'));
  for (var ri = 0; ri < wv87Rules.length; ri++) {
    wv87Rules[ri].re.lastIndex = 0;
    var match = wv87Rules[ri].re.exec(code);
    if (match) wv87Findings.push({ file: modules[mi], rule: wv87Rules[ri].name, snippet: match[0] });
  }
  var urls = (code.match(/https?:\/\/[^\s'"`<>)]+/g) || []).filter(function (u) {
    return !/^http:\/\/www\.w3\.org\/2000\/svg/.test(u);
  });
  if (urls.length) wv87Findings.push({ file: modules[mi], rule: 'external_url', snippet: urls[0] });
}
assert.equal(wv87Findings.length, 0, 'WebView 87 scan failed: ' + JSON.stringify(wv87Findings));

// 2. AudioV2 多段连击音高递进与打击音效验证
var audio = AudioV2.createAudioV2({ trace: true });
var p0 = audio.playComboHit(0, { weaponStyle: 'lantern_mace' });
var p1 = audio.playComboHit(1, { weaponStyle: 'ink_slash' });
var p2 = audio.playComboHit(2, { weaponStyle: 'clock_pierce', crit: true });
assert.equal(p0, 1.00);
assert.equal(p1, 1.15);
assert.equal(p2, 1.32);
audio.sfx('armor_hit', { hitIndex: 1 });
audio.sfx('armor_shatter');
audio.sfx('heavy_impact');
audio.sfx('vc_horn');
audio.sfx('doom_execute');
audio.sfx('potion_drink');
var audioTrace = audio.getTraceLog();
assert(audioTrace.length >= 25, 'Expected rich WebAudio synth trace');
assert(audioTrace.some(function (e) { return e.pitchRatio === 1.15; }), 'Missing 1.15x pitch trace');
assert(audioTrace.some(function (e) { return e.pitchRatio === 1.32; }), 'Missing 1.32x pitch trace');

// 3. CombatVfxV2 六段式打击事件、角色关键帧姿态、护甲碎裂、终焉斩杀与多目标瞄准验证
var firedAudio = [];
var vfx = CombatVfxV2.createCombatVfxV2({
  width: 1600,
  height: 720,
  onAudio: function (id, payload) {
    firedAudio.push({ id: id, payload: payload });
    audio.sfx(id, payload);
  }
});
vfx.setEnemyCount(3);
var slots3 = vfx.getEnemySlots();
assert.equal(slots3.length, 3);
assert(slots3[0].x < slots3[1].x && slots3[1].x < slots3[2].x, '3 enemy slots must be ordered left-to-right');

var ctx = createMockCtx();

// 3a. 4 类武器打击 + 多段连击 + 护甲火花 + 护甲归零破甲碎裂 + 暴击黑金闪帧 + 顿帧
var weaponEvents = [
  { type: 'card_cast', actor: 'hero', roleId: 'lantern', targetIndex: 0, weaponStyle: 'lantern_mace', cardX: 600, cardY: 640 },
  {
    type: 'attack_hit', actor: 'hero', roleId: 'lantern', targetIndex: 0, weaponStyle: 'lantern_mace',
    hits: [
      { dmg: 6, blocked: 4, crit: false, armorBroke: false },
      { dmg: 14, blocked: 2, crit: false, armorBroke: true },
      { dmg: 22, blocked: 0, crit: true, armorBroke: false }
    ],
    hitstopMs: 65, impactFrame: true
  },
  {
    type: 'attack_hit', actor: 'hero', roleId: 'painter', targetIndex: 1, weaponStyle: 'ink_slash',
    hits: [{ dmg: 12, blocked: 0, crit: false, armorBroke: false }], hitstopMs: 35, impactFrame: false
  },
  {
    type: 'attack_hit', actor: 'hero', roleId: 'clockmaker', targetIndex: 2, weaponStyle: 'clock_pierce',
    hits: [{ dmg: 16, blocked: 3, crit: true, armorBroke: false }], hitstopMs: 95, impactFrame: true
  },
  {
    type: 'attack_hit', actor: 'hero', roleId: 'painter', targetIndex: -1, weaponStyle: 'aoe_wave',
    hits: [{ dmg: 11, blocked: 0, crit: false, armorBroke: false }], hitstopMs: 65, impactFrame: false
  },
  { type: 'armor_shatter', actor: 'hero', targetIndex: 1, hitstopMs: 65, impactFrame: true },
  { type: 'break_stun', actor: 'hero', targetIndex: 0, hitstopMs: 95, impactFrame: true },
  { type: 'doom_execute', actor: 'hero', targetIndex: 2, hitstopMs: 95, impactFrame: true },
  { type: 'guard_up', actor: 'hero', roleId: 'lantern', block: 12 },
  { type: 'vc_swap', actor: 'companion', newRoleId: 'clockmaker', label: '时计师 · 换阵战吼!' },
  { type: 'potion_use', actor: 'hero', oilId: 'oil_amber', label: '琥珀灯油 +12 护盾' },
  { type: 'resonance_burst', actor: 'hero', roleId: 'lantern', targetIndex: -1, hits: [{ dmg: 28, crit: true }], hitstopMs: 95, impactFrame: true }
];

var sawWindup = false, sawStrike = false, sawVcSwap = false, sawImpactFrame = false, sawHitstop = false, sawShards = false, sawDoom = false, sawWave = false;
for (var ei = 0; ei < weaponEvents.length; ei++) {
  vfx.trigger(weaponEvents[ei]);
  for (var f = 0; f < 24; f++) {
    vfx.step(0.016);
    var pose = vfx.getHeroPoseState();
    var cam = vfx.getCameraTransform();
    var dbg = vfx.getDebugState();
    if (pose.mode === 'windup') sawWindup = true;
    if (pose.mode === 'strike') sawStrike = true;
    if (pose.mode === 'vc_swap' && pose.dy < -10) sawVcSwap = true;
    if (cam.impactFrame) sawImpactFrame = true;
    if (cam.hitstopping) sawHitstop = true;
    if (dbg.activeShards > 0) sawShards = true;
    if (dbg.activeDoomBlades > 0) sawDoom = true;
    if (dbg.activeWaves > 0) sawWave = true;
    vfx.renderOverlay(ctx, ei * 0.5 + f * 0.016);
  }
}
assert(sawWindup, 'Hero windup pose did not trigger');
assert(sawStrike, 'Hero strike pose did not trigger');
assert(sawVcSwap, 'VC swap aerial leap pose did not trigger');
assert(sawImpactFrame, '40ms Impact Frame did not trigger');
assert(sawHitstop, 'Hitstop freeze did not trigger');
assert(sawShards, 'Armor Shatter polygon shards did not spawn');
assert(sawDoom, 'Doom Execute blades did not spawn');
assert(sawWave, 'AOE crescent wave did not spawn');

// 3b. 多目标瞄准线（单体 + 全体 AOE）与血条预扣血 / ☠ 斩杀! 预警渲染
vfx.drawTargeting(ctx, { active: true, x: 640, y: 660, isAttack: true, targetIndex: 1, lethal: true }, 0.4);
vfx.drawTargeting(ctx, { active: true, x: 640, y: 660, isAttack: true, targetIndex: -1, lethalFlags: [false, true, false] }, 0.6);
var nonLethal = vfx.drawHpPreviewOverlay(ctx, 900, 180, 140, 14, 30, 50, 12, 0, 0.5);
assert.equal(nonLethal.lethal, false);
assert.equal(nonLethal.previewHp, 18);
var dmgLethal = vfx.drawHpPreviewOverlay(ctx, 900, 180, 140, 14, 15, 50, 18, 0, 0.5);
assert.equal(dmgLethal.lethal, true);
var doomLethal = vfx.drawHpPreviewOverlay(ctx, 900, 180, 140, 14, 12, 50, 0, 12, 0.5);
assert.equal(doomLethal.lethal, true);
assert(ctx.stats.fillText.some(function (t) { return t.indexOf('\u65a9\u6740!') >= 0; }), 'Missing lethal execute badge text');

// 4. ParallaxDecor 6 大区域四层视差与前景遮挡平滑插值（-> 0.42）验证
var parallax = ParallaxDecor.createParallaxDecor();
var zones = ['hall', 'street', 'corridor', 'vault', 'bridge', 'bookbinder'];
for (var zi = 0; zi < zones.length; zi++) {
  var zid = zones[zi];
  parallax.renderFarLayer(ctx, zid, 240, 1280, 720, 1.2, {});
  parallax.renderMidFarLayer(ctx, zid, 240, 1280, 720, 1.2);
  var rep = parallax.renderForegroundLayer(ctx, zid, 240, 600, 1.0, 1280, 720, 1.2, 0.016);
  assert(rep.length >= 3, 'Zone missing foreground props: ' + zid);
}

// 精确测试前景遮挡插值：主角站在 street_lamp_l (x=310, camX=0 -> screenX=310) 后方
parallax.resetAlphas();
var initialAlpha = parallax.getAlpha('street_lamp_l');
assert(initialAlpha > 0.9, 'Initial foreground alpha should be near 0.96');
for (var of = 0; of < 45; of++) {
  parallax.renderForegroundLayer(ctx, 'street', 0, 310, 1.0, 1280, 720, of * 0.016, 0.016);
}
var occludedAlpha = parallax.getAlpha('street_lamp_l');
assert(occludedAlpha < 0.46 && occludedAlpha >= 0.41, 'Occluded alpha should approach 0.42, got ' + occludedAlpha);
// 主角远离后应平滑恢复透明至接近 0.96
for (var cf = 0; cf < 50; cf++) {
  parallax.renderForegroundLayer(ctx, 'street', 0, 820, 1.0, 1280, 720, cf * 0.016, 0.016);
}
var restoredAlpha = parallax.getAlpha('street_lamp_l');
assert(restoredAlpha > 0.92, 'Cleared alpha should recover near 0.96, got ' + restoredAlpha);

// 5. StatusOilIcons 全量 SVG 矢量图标非空与合法性验证
var allKeys = StatusOilIcons.listAllIconKeys();
assert.deepEqual(allKeys.stats, ['atk', 'def', 'vit', 'spd', 'lck']);
assert.equal(allKeys.statuses.length, 7);
assert.equal(allKeys.oils.length, 4);
var svgCount = 0;
function verifySvg(svg, tag) {
  assert.equal(typeof svg, 'string', tag + ' not string');
  assert(svg.indexOf('<svg ') === 0 && svg.indexOf('</svg>') === svg.length - 6, tag + ' invalid svg envelope');
  assert(svg.indexOf('viewBox=') > 0, tag + ' missing viewBox');
  assert(!/https?:\/\/(?!www\.w3\.org\/2000\/svg)/.test(svg), tag + ' contains external URL');
  svgCount++;
}
for (var si2 = 0; si2 < allKeys.stats.length; si2++) verifySvg(StatusOilIcons.getStatIconSvg(allKeys.stats[si2]), 'stat:' + allKeys.stats[si2]);
// 验证旧属性键兼容映射
verifySvg(StatusOilIcons.getStatIconSvg('lumen'), 'legacy:lumen');
verifySvg(StatusOilIcons.getStatIconSvg('fortune'), 'legacy:fortune');
for (var sti = 0; sti < allKeys.statuses.length; sti++) verifySvg(StatusOilIcons.getStatusIconSvg(allKeys.statuses[sti]), 'status:' + allKeys.statuses[sti]);
for (var eni = 0; eni < allKeys.enchants.length; eni++) verifySvg(StatusOilIcons.getEnchantIconSvg(allKeys.enchants[eni]), 'enchant:' + allKeys.enchants[eni]);
for (var oi = 0; oi < allKeys.oils.length; oi++) verifySvg(StatusOilIcons.getOilIconSvg(allKeys.oils[oi]), 'oil:' + allKeys.oils[oi]);

var summary = {
  pass: true,
  webview87Violations: wv87Findings.length,
  combatEventsVerified: weaponEvents.length,
  canvasDrawCalls: ctx.stats.calls,
  occlusionInterpolation: {
    initial: Math.round(initialAlpha * 1000) / 1000,
    occluded: Math.round(occludedAlpha * 1000) / 1000,
    restored: Math.round(restoredAlpha * 1000) / 1000
  },
  svgIconsVerified: svgCount,
  audioComboPitchRatios: [p0, p1, p2],
  audioTraceEvents: audioTrace.length
};
console.log(JSON.stringify(summary, null, 2));
