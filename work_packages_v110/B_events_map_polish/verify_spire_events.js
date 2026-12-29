// 《雾灯图书馆》v1.1.0 B 组：12 雾夜奇遇事件库 + 10 层横屏爬塔地图 SVG 离线校验脚本
// 运行方式：node verify_spire_events.js
'use strict';

var fs = require('fs');
var path = require('path');
var cp = require('child_process');

var DIR = __dirname;
var EVENTS_PATH = path.join(DIR, 'spire_events.json');
var RENDERER = require(path.join(DIR, 'spire_map_renderer.js'));

var passed = 0;
function assert(cond, msg) {
  if (!cond) {
    throw new Error('ASSERTION FAILED: ' + msg);
  }
  passed += 1;
}

function checkWebView87() {
  var jsFiles = ['spire_map_renderer.js', 'verify_spire_events.js'];
  var forbidden = [
    { name: 'optional chaining (?.)', re: /\?\.(?!\d)/ },
    { name: 'nullish coalescing (??)', re: /\?\?/ },
    { name: 'replaceAll()', re: /\.replaceAll\s*\(/ },
    { name: '.at()', re: /\.at\s*\(/ },
    { name: 'Object.hasOwn', re: /Object\.hasOwn\b/ },
    { name: 'structuredClone', re: /\bstructuredClone\b/ }
  ];
  for (var i = 0; i < jsFiles.length; i++) {
    var fp = path.join(DIR, jsFiles[i]);
    cp.execFileSync(process.execPath, ['--check', fp], { stdio: 'pipe' });
    if (jsFiles[i] === 'verify_spire_events.js') continue;
    var raw = fs.readFileSync(fp, 'utf8').replace(/\/\/[^\n]*/g, '');
    for (var j = 0; j < forbidden.length; j++) {
      assert(!forbidden[j].re.test(raw), jsFiles[i] + ' uses forbidden WebView 87 syntax: ' + forbidden[j].name);
    }
  }
  console.log('[PASS] Android WebView 87 syntax & node --check verified.');
}

function loadRefCatalogs() {
  var dataDir = path.resolve(DIR, '..', '..', 'data');
  var combat = JSON.parse(fs.readFileSync(path.join(dataDir, 'combat_bundle_v3.json'), 'utf8'));
  var enchant = JSON.parse(fs.readFileSync(path.join(dataDir, 'word_enchantments.json'), 'utf8'));

  var cardIds = {};
  for (var i = 0; i < combat.cards.length; i++) cardIds[combat.cards[i].id] = true;
  var oilIds = {};
  var ok = Object.keys(combat.oils || {});
  for (var oi = 0; oi < ok.length; oi++) oilIds[ok[oi]] = true;
  var blessingIds = {};
  for (var bi = 0; bi < combat.ancient_blessings.length; bi++) blessingIds[combat.ancient_blessings[bi].id] = true;
  var sealIds = {};
  var ek = Object.keys(combat.enchantment_defs || {});
  for (var si = 0; si < ek.length; si++) sealIds[ek[si]] = true;
  var schoolIds = {};
  for (var sci = 0; sci < enchant.schools.length; sci++) schoolIds[enchant.schools[sci].id] = true;
  var groupIds = {};
  var gk = Object.keys(combat.encounter_groups || {});
  for (var gi = 0; gi < gk.length; gi++) groupIds[gk[gi]] = true;

  return {
    cardIds: cardIds,
    oilIds: oilIds,
    blessingIds: blessingIds,
    sealIds: sealIds,
    schoolIds: schoolIds,
    groupIds: groupIds
  };
}

function validateEffectsBlock(eff, ctxLabel, refs, allowedKeys, riddleCatalog) {
  assert(eff && typeof eff === 'object', ctxLabel + ' effects must be object');
  var ks = Object.keys(eff);
  assert(ks.length > 0, ctxLabel + ' effects empty');
  assert(typeof eff.outcomeText === 'string' && eff.outcomeText.trim().length >= 8, ctxLabel + ' missing outcomeText');
  for (var i = 0; i < ks.length; i++) {
    assert(!!allowedKeys[ks[i]], ctxLabel + ' unknown effect key: ' + ks[i]);
  }
  if (eff.hpDelta !== undefined) {
    assert(typeof eff.hpDelta === 'number' && Math.floor(eff.hpDelta) === eff.hpDelta && eff.hpDelta !== 0, ctxLabel + ' invalid hpDelta');
  }
  if (eff.shardsDelta !== undefined) {
    assert(typeof eff.shardsDelta === 'number' && Math.floor(eff.shardsDelta) === eff.shardsDelta && eff.shardsDelta !== 0, ctxLabel + ' invalid shardsDelta');
  }
  if (eff.upgradeRandomCard !== undefined) {
    assert(typeof eff.upgradeRandomCard === 'number' && eff.upgradeRandomCard >= 1 && eff.upgradeRandomCard <= 3, ctxLabel + ' invalid upgradeRandomCard');
  }
  if (eff.addCard !== undefined) {
    assert(!!refs.cardIds[eff.addCard], ctxLabel + ' unknown card ID: ' + eff.addCard);
  }
  if (eff.grantOil !== undefined) {
    assert(!!refs.oilIds[eff.grantOil], ctxLabel + ' unknown oil ID: ' + eff.grantOil);
  }
  if (eff.grantSeal !== undefined) {
    assert(!!refs.sealIds[eff.grantSeal] && !!refs.schoolIds[eff.grantSeal], ctxLabel + ' unknown seal ID: ' + eff.grantSeal);
  }
  if (eff.grantBlessing !== undefined) {
    assert(!!refs.blessingIds[eff.grantBlessing], ctxLabel + ' unknown blessing ID: ' + eff.grantBlessing);
  }
  if (eff.startBattle !== undefined) {
    var sb = eff.startBattle;
    assert(sb && typeof sb === 'object' && !!refs.groupIds[sb.encounterGroupId], ctxLabel + ' invalid startBattle encounterGroupId');
    if (sb.rewardBlessing) assert(!!refs.blessingIds[sb.rewardBlessing], ctxLabel + ' invalid rewardBlessing');
    if (sb.rewardShards !== undefined) assert(typeof sb.rewardShards === 'number' && sb.rewardShards > 0, ctxLabel + ' invalid rewardShards');
  }
  if (eff.triggerEnglishRiddle !== undefined) {
    var r = eff.triggerEnglishRiddle;
    assert(r && typeof r === 'object' && !!riddleCatalog[r.riddleId], ctxLabel + ' unknown riddleId: ' + (r && r.riddleId));
    assert(r.tier === 'L1' || r.tier === 'L2' || r.tier === 'L3', ctxLabel + ' invalid riddle tier');
    validateEffectsBlock(r.onSuccess, ctxLabel + '.onSuccess', refs, allowedKeys, riddleCatalog);
    validateEffectsBlock(r.onFail, ctxLabel + '.onFail', refs, allowedKeys, riddleCatalog);
  }
}

function checkSpireEvents() {
  var data = JSON.parse(fs.readFileSync(EVENTS_PATH, 'utf8'));
  var refs = loadRefCatalogs();
  assert(data.schemaVersion === 'foglamp.spire_events.v1', 'schemaVersion mismatch');
  assert(Array.isArray(data.events) && data.events.length === 12, 'expected exactly 12 spire events');

  var allowedKeys = {};
  for (var ki = 0; ki < data.effectSchema.length; ki++) allowedKeys[data.effectSchema[ki]] = true;

  var seenEventIds = {};
  var seenChoiceIds = {};
  var riddleEvents = {};
  var totalChoices = 0;
  var hasBloodRelic = false;
  var hasFreeUpgrade = false;
  var hasSealAltar = false;
  var hasEventBattle = false;

  for (var i = 0; i < data.events.length; i++) {
    var ev = data.events[i];
    assert(typeof ev.id === 'string' && !seenEventIds[ev.id], 'duplicate or missing event id');
    seenEventIds[ev.id] = true;
    assert(typeof ev.title === 'string' && ev.title.trim().length >= 3, ev.id + ' missing title');
    assert(typeof ev.subtitle === 'string' && ev.subtitle.trim().length >= 3, ev.id + ' missing subtitle');
    assert(typeof ev.atmosphere === 'string' && ev.atmosphere.trim().length >= 20, ev.id + ' short atmosphere');
    assert(typeof ev.minFloor === 'number' && typeof ev.maxFloor === 'number' && ev.minFloor >= 1 && ev.maxFloor <= 10 && ev.minFloor <= ev.maxFloor, ev.id + ' bad floor range');
    assert(Array.isArray(ev.choices) && ev.choices.length >= 3, ev.id + ' must have >= 3 choices');

    var freeChoices = 0;
    for (var ci = 0; ci < ev.choices.length; ci++) {
      var ch = ev.choices[ci];
      totalChoices += 1;
      assert(typeof ch.id === 'string' && !seenChoiceIds[ch.id], 'duplicate choice id ' + ch.id);
      seenChoiceIds[ch.id] = true;
      assert(typeof ch.label === 'string' && ch.label.trim().length >= 6, ch.id + ' short label');
      assert(typeof ch.riskTag === 'string' && ch.riskTag.trim().length >= 2, ch.id + ' missing riskTag');
      if (!ch.requires) freeChoices += 1;
      validateEffectsBlock(ch.effects, ev.id + '/' + ch.id, refs, allowedKeys, data.riddleCatalog);

      if (ch.effects.hpDelta && ch.effects.hpDelta < 0 && (ch.effects.grantBlessing || ch.effects.addCard)) hasBloodRelic = true;
      if (ch.effects.upgradeRandomCard && !ch.effects.shardsDelta) hasFreeUpgrade = true;
      if (ch.effects.grantSeal) hasSealAltar = true;
      if (ch.effects.startBattle) hasEventBattle = true;
      if (ch.effects.triggerEnglishRiddle) riddleEvents[ch.effects.triggerEnglishRiddle.riddleId] = true;
    }
    assert(freeChoices >= 1, ev.id + ' must offer at least 1 unconditionally available fallback choice');
  }

  assert(Object.keys(riddleEvents).length === 3, 'must include 3 distinct English stele riddle events');
  assert(hasBloodRelic && hasFreeUpgrade && hasSealAltar && hasEventBattle, 'missing required event archetypes');
  console.log('[PASS] 12 spire events (' + totalChoices + ' choices, 3 English stele riddles): all cards/oils/seals/blessings/battles cross-verified.');
}

function checkSpireMapRenderer() {
  var run = RENDERER.createSampleSpireRun();
  var layout = RENDERER.computeLayout(run);
  assert(layout.width === 960 && layout.height === 420, 'viewBox must be 960x420');
  assert(layout.nodes.length === 28, 'sample 10-floor x 3-row + boss map should have 28 nodes');

  // 检验任意两节点中心距 >= 48px 且标签不越界、不互相重叠
  var minPairDist = 999999;
  var labelBoxes = [];
  for (var i = 0; i < layout.nodes.length; i++) {
    var a = layout.nodes[i];
    assert(a.x - a.r >= 16 && a.x + a.r <= 944, 'node ' + a.id + ' exceeds horizontal safe area');
    assert(a.y - a.r >= 66 && a.y + a.r <= 360, 'node ' + a.id + ' exceeds vertical safe area');
    var labelY = a.y + a.r + 13;
    assert(labelY <= 368, 'node ' + a.id + ' label invades bottom legend bar: y=' + labelY);
    labelBoxes.push({ id: a.id, x0: a.x - 24, x1: a.x + 24, y0: labelY - 10, y1: labelY + 2 });

    for (var j = i + 1; j < layout.nodes.length; j++) {
      var b = layout.nodes[j];
      var dist = Math.sqrt(Math.pow(a.x - b.x, 2) + Math.pow(a.y - b.y, 2));
      if (dist < minPairDist) minPairDist = dist;
      assert(dist >= 48, 'nodes too close (<48px): ' + a.id + ' & ' + b.id + ' dist=' + dist.toFixed(1));
    }
  }
  for (var li = 0; li < labelBoxes.length; li++) {
    for (var lj = li + 1; lj < labelBoxes.length; lj++) {
      var la = labelBoxes[li];
      var lb = labelBoxes[lj];
      var overlap = la.x0 < lb.x1 && la.x1 > lb.x0 && la.y0 < lb.y1 && la.y1 > lb.y0;
      assert(!overlap, 'node labels overlap: ' + la.id + ' & ' + lb.id);
    }
  }

  // 渲染 SVG 并校验完整内容
  var svg = RENDERER.renderSpireMapSvg(run);
  assert(svg.indexOf('<svg ') === 0 && svg.indexOf('</svg>') === svg.length - 6, 'invalid SVG wrapper');
  assert(svg.indexOf('viewBox="0 0 960 420"') >= 0, 'missing 960x420 viewBox');
  assert(svg.indexOf('sm-edge-visited') >= 0 && svg.indexOf('sm-edge-reachable') >= 0 && svg.indexOf('sm-edge-future') >= 0,
    'missing one of the 3 edge line styles');
  assert(svg.indexOf('sm-breath-ring') >= 0 && svg.indexOf('data-act="spireNode"') >= 0,
    'missing reachable breathing ring or spireNode click delegation');

  var icons = ['⚔', '🔥', '?', '🛒', '⛺', '🎁', '👑'];
  for (var ic = 0; ic < icons.length; ic++) {
    assert(svg.indexOf(icons[ic]) >= 0, 'missing node icon in SVG: ' + icons[ic]);
  }

  // 验证第 0 步开局（尚无 currentNodeId 时，第 1 层 3 节点均自动成为可选节点）与 node.next 邻接兼容
  var freshRun = {
    ascension: 0,
    nodes: [
      { id: 'n0', floor: 0, lane: 0, type: 'battle', next: ['n3'] },
      { id: 'n1', floor: 0, lane: 1, type: 'battle', next: ['n3'] },
      { id: 'n2', floor: 0, lane: 2, type: 'battle', next: ['n3'] },
      { id: 'n3', floor: 9, lane: 1, type: 'boss', next: [] }
    ]
  };
  var freshSvg = RENDERER.renderSpireMapSvg(freshRun);
  assert(freshSvg.indexOf('data-act="spireNode" data-k="n0"') >= 0 &&
         freshSvg.indexOf('data-act="spireNode" data-k="n1"') >= 0 &&
         freshSvg.indexOf('data-act="spireNode" data-k="n2"') >= 0,
         'fresh run floor-1 nodes not clickable');

  console.log('[PASS] SpireMapRenderer (960x420, 10F x 3R + Boss): min node distance = ' + minPairDist.toFixed(1) + 'px (>= 48px), zero label overlap, all 7 icons & 3 edge states verified.');
}

function main() {
  checkWebView87();
  checkSpireEvents();
  checkSpireMapRenderer();
  console.log('ALL CHECKS PASSED (' + passed + ' assertions).');
}

main();
