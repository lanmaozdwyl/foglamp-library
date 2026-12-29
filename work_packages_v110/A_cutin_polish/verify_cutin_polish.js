'use strict';
var assert = require('node:assert/strict');
var fs = require('node:fs');
var path = require('node:path');

var dir = __dirname;
var CutinGachaFx = require(path.join(dir, 'vc_cutin_and_gacha_fx.js'));
var CardArtV110 = require(path.join(dir, 'card_art_expansion_v110.js'));
var ExploreOrganicFx = require(path.join(dir, 'explore_organic_fx.js'));

function createMockCtx() {
  var stats = { calls: 0, dashCalls: 0, arcs: 0, fills: 0, strokes: 0 };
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
    globalCompositeOperation: 'source-over',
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
    fillRect: function () { checkNums(arguments); stats.fills++; stats.calls++; },
    fill: function () { stats.fills++; stats.calls++; },
    stroke: function () { stats.strokes++; stats.calls++; },
    setLineDash: function () { stats.dashCalls++; stats.calls++; },
    createRadialGradient: function () { checkNums(arguments); stats.calls++; return grad; },
    createLinearGradient: function () { checkNums(arguments); stats.calls++; return grad; }
  };
}

function stripJsComments(code) {
  return code.replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*/g, function (m) {
    return m.replace(/[^\n]/g, ' ');
  });
}

// 1. Android WebView 87 静查（零高版本 JS/CSS 语法与零外链）
var files = ['vc_cutin_and_gacha_fx.js', 'card_art_expansion_v110.js', 'explore_organic_fx.js'];
var rules = [
  { name: 'optional_chaining', re: /\?\./g },
  { name: 'nullish_coalescing', re: /\?\?/g },
  { name: 'replaceAll', re: /\.replaceAll\s*\(/g },
  { name: 'Array.prototype.at', re: /\.\s*at\s*\(/g },
  { name: 'Object.hasOwn', re: /\bObject\s*\.\s*hasOwn\b/g },
  { name: 'structuredClone', re: /\bstructuredClone\s*\(/g },
  { name: 'css_has', re: /:has\s*\(/g }
];
var findings = [];
for (var fi = 0; fi < files.length; fi++) {
  var src = stripJsComments(fs.readFileSync(path.join(dir, files[fi]), 'utf8'));
  for (var ri = 0; ri < rules.length; ri++) {
    rules[ri].re.lastIndex = 0;
    var m = rules[ri].re.exec(src);
    if (m) findings.push({ file: files[fi], rule: rules[ri].name, snippet: m[0] });
  }
  var urls = (src.match(/https?:\/\/[^\s'"`<>)]+/g) || []).filter(function (u) {
    return !/^http:\/\/www\.w3\.org\/2000\/svg/.test(u);
  });
  if (urls.length) findings.push({ file: files[fi], rule: 'external_url', snippet: urls[0] });
}
assert.equal(findings.length, 0, 'WebView 87 scan failed: ' + JSON.stringify(findings));

// 2. VC 换阵闪切、雾灯牌匣翻牌仪式、状态词条浮窗验证
var roles = ['lantern', 'painter', 'clockmaker'];
for (var i = 0; i < roles.length; i++) {
  var cutinHtml = CutinGachaFx.renderVcCutinHtml(roles[i], '守夜战吼', '全队护盾 +6 并施加 1 层易伤', 'data:image/webp;base64,AAAA', 'transform:translate(-50%,0%)');
  assert(cutinHtml.indexOf('pointer-events:none') > 0, 'VC cutin must have pointer-events:none');
  assert(cutinHtml.indexOf('vc-role-' + roles[i]) > 0, 'VC cutin missing role class');
  assert(cutinHtml.indexOf('守夜战吼') > 0, 'VC cutin missing title');
}
var cssText = CutinGachaFx.getCutinGachaStyles();
assert(cssText.indexOf('@keyframes vcSlashIn') >= 0 && cssText.indexOf(':has(') < 0);

var samplePulls = [
  { id: 'lantern_vigil_oath', name: '守灯誓约', rarity: 'epic', cost: 2, desc: '每回合初自动获得格挡与荆棘', isNew: true },
  { id: 'painter_ink_storm', name: '墨潮涌笔', rarity: 'legendary', cost: 2, desc: '全体造成伤害并按墨痕追加终焉', isNew: true },
  { id: 'clock_split_second', name: '刹那分针', rarity: 'rare', cost: 0, desc: '0 费观星并造成伤害', refundShards: 15 }
];
var artFn = function (item) { return CardArtV110.renderCardArtV110(item.id, null, item.rarity); };
var stagePartial = CutinGachaFx.renderGachaStageHtml(samplePulls, [true, false, false], artFn);
assert(stagePartial.indexOf('data-act="revealGachaCard" data-k="1"') > 0, 'Missing single card reveal action');
assert(stagePartial.indexOf('data-act="revealAllGacha"') > 0, 'Missing reveal all action');
assert(stagePartial.indexOf('gacha-back-svg') > 0, 'Missing embossed card back SVG');
assert(stagePartial.indexOf('gacha-astrolabe') > 0, 'Missing epic/legendary astrolabe halo');

var stageFull = CutinGachaFx.renderGachaStageHtml(samplePulls, [true, true, true], artFn);
assert(stageFull.indexOf('data-act="closeGachaStage"') > 0, 'All revealed should show close button');
assert(stageFull.indexOf('data-act="revealGachaCard"') < 0, 'No facedown cards should remain');

var statusIds = ['strength', 'dexterity', 'vigor', 'thorns', 'vulnerable', 'weak', 'doom', 'ink', 'power'];
for (var si = 0; si < statusIds.length; si++) {
  var tipHtml = CutinGachaFx.renderStatusTooltipHtml(statusIds[si], 3, { source: '守灯誓约' });
  assert(tipHtml.indexOf('data-status-id="' + statusIds[si] + '"') > 0);
  assert(tipHtml.indexOf('×3') > 0);
  assert(tipHtml.indexOf('data-act="closeStatusTooltip"') > 0);
}

// 3. 6 张 v1.1.0 新卡高精度版画拱门 SVG 验证
var expectedCards = [
  'lantern_vigil_oath', 'lantern_radiant_bash',
  'painter_ink_storm', 'painter_final_chapter',
  'clock_chrono_loop', 'clock_split_second'
];
assert.deepEqual(CardArtV110.V110_CARD_IDS, expectedCards);
for (var ci = 0; ci < expectedCards.length; ci++) {
  var svg = CardArtV110.renderCardArtV110(expectedCards[ci], null, ci % 2 === 0 ? 'legendary' : 'epic');
  assert.equal(typeof svg, 'string', 'Card SVG must be string: ' + expectedCards[ci]);
  assert(svg.indexOf('<svg viewBox="0 0 180 112"') === 0, 'Card SVG viewBox mismatch');
  assert(svg.indexOf('</svg>') === svg.length - 6, 'Card SVG unclosed');
  assert(svg.indexOf('<radialGradient') > 0, 'Card SVG missing radialGradient');
}
assert.equal(CardArtV110.renderCardArtV110('nonexistent_card'), null, 'Unknown card should return null for fallback');

// 4. ExploreOrganicFx 离屏模拟 Canvas 校验（自然光池、萤火暗径零虚线、6 大区域生态粒子）
var organic = ExploreOrganicFx.createExploreOrganicFx();
var ctx = createMockCtx();
var portalKinds = ['portal', 'door', 'stairs', 'secret'];
for (var pk = 0; pk < portalKinds.length; pk++) {
  organic.drawOrganicPortalGlow(ctx, 420 + pk * 180, 770, 0.62, 1.25, portalKinds[pk]);
}
var trailPts = [[360, 750], [520, 720], [740, 705], [960, 718]];
var fireflyCountOff = organic.drawSecretFireflyTrail(ctx, trailPts, 0.8, false);
var fireflyCountOn = organic.drawSecretFireflyTrail(ctx, trailPts, 1.4, true);
assert(fireflyCountOff >= 6 && fireflyCountOn >= 6, 'Firefly trail should draw multiple glowing motes');
assert.equal(ctx.stats.dashCalls, 0, 'Organic trail & portal must NEVER draw debug dashed lines');

var zones = ['hall', 'street', 'corridor', 'vault', 'bridge', 'bookbinder'];
var totalParticles = 0;
for (var zi = 0; zi < zones.length; zi++) {
  for (var frame = 0; frame < 15; frame++) {
    totalParticles = organic.drawZoneAmbientParticles(ctx, zones[zi], 180 + frame * 8, 1280, 720, frame * 0.016, 0.016, { timeOfDay: 'night' });
    assert(totalParticles >= 12, 'Zone ambient pool too small: ' + zones[zi]);
  }
}

console.log(JSON.stringify({
  pass: true,
  webview87Violations: findings.length,
  vcRolesVerified: roles.length,
  statusesVerified: statusIds.length,
  cardArtsVerified: expectedCards.length,
  zonesVerified: zones.length,
  fireflyMotesDrawn: fireflyCountOn,
  debugDashCalls: ctx.stats.dashCalls,
  canvasCalls: ctx.stats.calls
}, null, 2));
