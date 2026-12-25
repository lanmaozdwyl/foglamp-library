// 《雾灯图书馆》v1.0 B 组：自然箱庭地图、隐藏道路、小队跟随与 FEAR 巡逻生态离线验证脚本
// 运行方式：node verify_map_v2.js
'use strict';

var fs = require('fs');
var path = require('path');
var cp = require('child_process');

var DIR = __dirname;
var TOPO_PATH = path.join(DIR, 'map_topology_v2.json');
var NAV = require(path.join(DIR, 'natural_navigation.js'));
var MINIMAP = require(path.join(DIR, 'minimap_renderer.js'));

var passed = 0;
function assert(cond, msg) {
  if (!cond) {
    throw new Error('ASSERTION FAILED: ' + msg);
  }
  passed += 1;
}

function stripCommentsAndStrings(src) {
  // 粗略剥离单行注释，保留代码主体做 WebView 87 禁语扫描
  return src.replace(/\/\/[^\n]*/g, '');
}

function checkWebView87() {
  var jsFiles = ['natural_navigation.js', 'minimap_renderer.js', 'verify_map_v2.js'];
  var forbidden = [
    { name: 'optional chaining (?.)', re: /\?\.(?!\d)/ },
    { name: 'nullish coalescing (??)', re: /\?\?/ },
    { name: 'String.prototype.replaceAll', re: /\.replaceAll\s*\(/ },
    { name: 'Array/String .at()', re: /\.at\s*\(/ },
    { name: 'Object.hasOwn', re: /Object\.hasOwn\b/ }
  ];
  for (var i = 0; i < jsFiles.length; i++) {
    var fp = path.join(DIR, jsFiles[i]);
    cp.execFileSync(process.execPath, ['--check', fp], { stdio: 'pipe' });
    var raw = fs.readFileSync(fp, 'utf8');
    var code = stripCommentsAndStrings(raw);
    for (var j = 0; j < forbidden.length; j++) {
      if (jsFiles[i] === 'verify_map_v2.js') continue;
      assert(!forbidden[j].re.test(code), jsFiles[i] + ' contains forbidden WebView 87 syntax: ' + forbidden[j].name);
    }
  }
  console.log('[PASS] Android WebView 87 syntax & node --check verified for all JS modules.');
}

function checkTopologyAndConnectivity(topo) {
  var expectedZones = ['hall', 'street', 'corridor', 'vault', 'bridge', 'bookbinder'];
  assert(topo.schemaVersion === 'foglamp.natural_map.v2', 'schemaVersion mismatch');
  for (var i = 0; i < expectedZones.length; i++) {
    var zid = expectedZones[i];
    var z = topo.zones[zid];
    assert(!!z, 'missing zone ' + zid);
    assert(z.lanes && z.lanes.main && Array.isArray(z.lanes.main.groundPoints), zid + ' missing main groundPoints');
    var pts = z.lanes.main.groundPoints;
    assert(pts.length >= 4, zid + ' should have >= 4 groundPoints for natural undulation');
    for (var pi = 1; pi < pts.length; pi++) {
      assert(pts[pi][0] > pts[pi - 1][0], zid + ' groundPoints must strictly increase in x');
    }
    // 校验 getGroundY 连续性与平滑性
    var prevY = NAV.getGroundY(topo, zid, 'main', z.lanes.main.minX, 'main');
    assert(isFinite(prevY), zid + ' non-finite groundY');
    for (var sx = z.lanes.main.minX; sx <= z.lanes.main.maxX; sx += 25) {
      var curY = NAV.getGroundY(topo, zid, 'main', sx, 'main');
      assert(isFinite(curY) && Math.abs(curY - prevY) < 12, zid + ' groundY jump too steep at x=' + sx);
      prevY = curY;
    }
  }

  // 验证余烬拱桥显著拱起（桥顶 Y 明显低于两端 >= 35px）
  var bridgeLeftY = NAV.getGroundY(topo, 'bridge', 'main', 140, 'main');
  var bridgePeakY = NAV.getGroundY(topo, 'bridge', 'main', 800, 'main');
  var bridgeRightY = NAV.getGroundY(topo, 'bridge', 'main', 1460, 'main');
  assert(bridgeLeftY - bridgePeakY >= 35 && bridgeRightY - bridgePeakY >= 35,
    'bridge must arch upward smoothly (left=' + bridgeLeftY + ', peak=' + bridgePeakY + ', right=' + bridgeRightY + ')');

  // 收集所有区域 + 子场景状态节点并建立有向连通图
  var nodes = {};
  var adj = {};
  function stateKey(zoneId, subStage) {
    return zoneId + ':' + (subStage && subStage !== 'main' ? subStage : 'main');
  }
  function registerNode(zoneId, subStage) {
    var k = stateKey(zoneId, subStage);
    nodes[k] = { zoneId: zoneId, subStage: subStage || 'main' };
    if (!adj[k]) adj[k] = [];
    return k;
  }

  for (var zi = 0; zi < expectedZones.length; zi++) {
    var zoneId = expectedZones[zi];
    var zone = topo.zones[zoneId];
    registerNode(zoneId, 'main');
    if (zone.subStages) {
      var subs = Object.keys(zone.subStages);
      for (var si = 0; si < subs.length; si++) registerNode(zoneId, subs[si]);
    }
  }

  var nodeKeys = Object.keys(nodes);
  var edgeCount = 0;
  var doorwayCount = 0;
  for (var ni = 0; ni < nodeKeys.length; ni++) {
    var nk = nodeKeys[ni];
    var nd = nodes[nk];
    var exits = NAV.getStageEdgeExits(topo, nd.zoneId, nd.subStage);
    var doors = NAV.getStageDoorways(topo, nd.zoneId, nd.subStage);

    for (var ei = 0; ei < exits.length; ei++) {
      var ex = exits[ei];
      var destKey = stateKey(ex.toZone, ex.toSubStage);
      assert(!!nodes[destKey], 'edgeExit points to unknown stage: ' + destKey);
      var destLane = NAV.getLaneConfig(topo, ex.toZone, ex.toLane || 'main', ex.toSubStage || 'main');
      assert(ex.toX >= destLane.minX && ex.toX <= destLane.maxX,
        'edgeExit ' + ex.id + ' toX out of bounds in ' + destKey);
      // 校验从原点朝侧边迈步可以触发 checkEdgeExit
      var stepDir = ex.side === 'left' ? -1 : 1;
      var hit = NAV.checkEdgeExit(topo, nd.zoneId, 'main', ex.x, stepDir, nd.subStage, 0);
      assert(hit && hit.id === ex.id, 'checkEdgeExit failed for ' + ex.id);
      adj[nk].push(destKey);
      edgeCount += 1;
    }

    for (var di = 0; di < doors.length; di++) {
      var dr = doors[di];
      assert(dr.floatingOrb === false && dr.anchorMode === 'ground_contact',
        'doorway ' + dr.id + ' must replace floating blue orb with ground_contact landmark');
      doorwayCount += 1;
      if (dr.actionType === 'boss_gate') continue;
      var dKey = stateKey(dr.toZone, dr.toSubStage);
      assert(!!nodes[dKey], 'doorway points to unknown stage: ' + dKey);
      var dLane = NAV.getLaneConfig(topo, dr.toZone, dr.toLane || 'main', dr.toSubStage || 'main');
      assert(dr.toX >= dLane.minX && dr.toX <= dLane.maxX,
        'doorway ' + dr.id + ' toX out of bounds in ' + dKey);
      adj[nk].push(dKey);
    }
  }

  // 验证强连通（从 street:main 出发全节点可达，且从任意节点均可回到 street:main，绝无死胡同！）
  function bfs(start) {
    var visited = {};
    var q = [start];
    visited[start] = true;
    while (q.length) {
      var cur = q.shift();
      var nexts = adj[cur] || [];
      for (var k = 0; k < nexts.length; k++) {
        if (!visited[nexts[k]]) {
          visited[nexts[k]] = true;
          q.push(nexts[k]);
        }
      }
    }
    return visited;
  }

  var fromStreet = bfs('street:main');
  for (var ci = 0; ci < nodeKeys.length; ci++) {
    var targetKey = nodeKeys[ci];
    assert(!!fromStreet[targetKey], 'stage unreachable from street:main -> ' + targetKey);
    var backToStreet = bfs(targetKey);
    assert(!!backToStreet['street:main'], 'dead end detected! cannot return to street:main from ' + targetKey);
  }

  console.log('[PASS] 6 zones (' + nodeKeys.length + ' stages), ' + edgeCount + ' seamless edgeExits, ' + doorwayCount + ' ground-contact doorways: 100% strongly connected, zero dead ends.');
}

function checkSecretPaths(topo) {
  var core = topo.coreSecretPathIds || [];
  assert(core.length === 4, 'must declare 4 core secret paths');
  var foundCore = {};
  var totalSecretPaths = 0;

  var zoneIds = Object.keys(topo.zones);
  for (var i = 0; i < zoneIds.length; i++) {
    var zid = zoneIds[i];
    var z = topo.zones[zid];
    var list = z.secretPaths || [];
    for (var j = 0; j < list.length; j++) {
      var sp = list[j];
      totalSecretPaths += 1;
      var sub = sp.subStage || 'main';
      var mainCfg = NAV.getLaneConfig(topo, zid, sp.fromLane, sub);
      var backCfg = NAV.getLaneConfig(topo, zid, sp.toLane, sub);
      assert(mainCfg && backCfg, sp.id + ' missing from/to lane config');
      assert(sp.entryX >= mainCfg.minX && sp.entryX <= mainCfg.maxX, sp.id + ' entryX out of main bounds');
      assert(sp.exitX >= mainCfg.minX && sp.exitX <= mainCfg.maxX, sp.id + ' exitX out of main bounds');
      assert(sp.entryX >= backCfg.minX && sp.entryX <= backCfg.maxX, sp.id + ' entryX out of back bounds');
      assert(sp.exitX >= backCfg.minX && sp.exitX <= backCfg.maxX, sp.id + ' exitX out of back bounds');
      assert(sp.secretPointX >= backCfg.minX && sp.secretPointX <= backCfg.maxX, sp.id + ' secretPointX out of back bounds');
      assert(!!sp.cue && !!sp.rewardId && !!sp.rewardName && !!sp.lore, sp.id + ' missing narrative/reward fields');

      // 测试从主路进入与从后景退出均可正常命中
      var nearEnter = NAV.findNearbySecretPath(topo, zid, 'main', sp.entryX, sub, 70);
      var nearExit = NAV.findNearbySecretPath(topo, zid, 'back', sp.exitX, sub, 70);
      assert(nearEnter && nearEnter.path.id === sp.id && nearEnter.targetLane === 'back', sp.id + ' cannot enter from main');
      assert(nearExit && nearExit.path.id === sp.id && nearExit.targetLane === 'main', sp.id + ' cannot exit from back');

      foundCore[sp.id] = true;
    }
  }

  for (var ci = 0; ci < core.length; ci++) {
    assert(!!foundCore[core[ci]], 'missing core secret path: ' + core[ci]);
  }
  console.log('[PASS] ' + totalSecretPaths + ' secret paths (all 4 core narrative routes verified) valid in both main/back lane bounds.');
}

function checkPartyTrain(topo) {
  var train = NAV.createPartyTrain(topo, {
    zoneId: 'bridge',
    subStage: 'main',
    startX: 260,
    startLane: 'main',
    startDir: 1,
    leaderRole: 'lantern',
    companions: ['painter', 'clockmaker']
  });

  // 1. 模拟沿余烬拱桥向右疾跑上桥并切入后景暗道
  var x = 260;
  var snap = null;
  for (var f = 0; f < 90; f++) {
    x += 6.2;
    snap = train.update(0.016, { x: x, lane: 'main', dir: 1, speed: 1.0, sprinting: true, subStage: 'main' });
  }
  // 检查两名同伴位于主角身后约 78px 与 148px，且高度紧贴拱桥地面曲线
  var d0 = snap.leader.x - snap.members[0].x;
  var d1 = snap.leader.x - snap.members[1].x;
  assert(d0 > 55 && d0 < 105, 'companion 0 spacing abnormal: ' + d0);
  assert(d1 > 115 && d1 < 185, 'companion 1 spacing abnormal: ' + d1);
  assert(Math.abs(snap.members[0].y - NAV.getGroundY(topo, 'bridge', 'main', snap.members[0].x, 'main')) < 0.01,
    'companion 0 not grounded on arch bridge');

  // 2. 切入 back 层后继续前行，同伴依次切换至 back 层
  var backX = 420;
  for (var bf = 0; bf < 60; bf++) {
    backX += 5.0;
    snap = train.update(0.016, { x: backX, lane: 'back', dir: 1, speed: 0.6, sprinting: false, subStage: 'main' });
  }
  assert(snap.members[0].lane === 'back' && snap.members[1].lane === 'back', 'companions did not follow leader into back lane');

  // 3. 急停 → 窗口失焦 onBlur → 连续 60 帧静止更新，严格断言 Δx === 0 && Δy === 0
  train.stopImmediately();
  train.onBlur();
  var frozen = train.getSnapshot();
  for (var sf = 0; sf < 60; sf++) {
    var cur = train.update(0.016, { x: frozen.leader.x, lane: frozen.leader.lane, dir: frozen.leader.dir, speed: 0, sprinting: false, subStage: 'main' });
    assert(cur.leader.x - frozen.leader.x === 0 && cur.leader.y - frozen.leader.y === 0, 'leader drifted after stop/blur');
    for (var mi = 0; mi < cur.members.length; mi++) {
      var dx = cur.members[mi].x - frozen.members[mi].x;
      var dy = cur.members[mi].y - frozen.members[mi].y;
      assert(dx === 0 && dy === 0, 'companion ' + mi + ' drifted after stop/blur: dx=' + dx + ', dy=' + dy);
      assert(cur.members[mi].speed === 0 && cur.members[mi].settled === true, 'companion ' + mi + ' not settled after stop');
    }
  }

  // 4. 剧情解绑站定测试
  train.setDetached('painter', { x: 520, lane: 'main', dir: -1 });
  var afterDetach = train.update(0.016, { x: frozen.leader.x + 12, lane: 'back', dir: 1, speed: 0.5, sprinting: false, subStage: 'main' });
  assert(afterDetach.members[0].detached === true && afterDetach.members[0].x === 520, 'detached companion moved unexpectedly');
  train.reattachAll();

  console.log('[PASS] PartyTrain: arch-bridge grounding, back-lane following, detach/reattach, and stop->blur 60-frame Δx === 0 zero drift verified.');
}

function checkFearEcology(topo) {
  var expectedFears = [
    { id: 'fear_corridor_warden', zoneId: 'corridor', subStage: 'deep' },
    { id: 'fear_bridge_sentinel', zoneId: 'bridge', subStage: 'main' },
    { id: 'fear_clock_phantom', zoneId: 'bookbinder', subStage: 'clockBack' }
  ];

  var combatBundlePath = path.resolve(DIR, '..', '..', 'data', 'combat_bundle_v2.json');
  var combatBundle = fs.existsSync(combatBundlePath) ? JSON.parse(fs.readFileSync(combatBundlePath, 'utf8')) : null;

  for (var i = 0; i < expectedFears.length; i++) {
    var ef = expectedFears[i];
    var eco = NAV.createEncounterEcology(topo, ef.zoneId, ef.subStage, {});
    var actors = eco.getActors();
    var fear = null;
    for (var ai = 0; ai < actors.length; ai++) {
      if (actors[ai].id === ef.id) fear = actors[ai];
      if (combatBundle && combatBundle.enemies) {
        for (var eg = 0; eg < actors[ai].enemyGroup.length; eg++) {
          assert(!!combatBundle.enemies[actors[ai].enemyGroup[eg]],
            'unknown enemyId ' + actors[ai].enemyGroup[eg] + ' in ' + actors[ai].id);
        }
      }
    }
    assert(!!fear && fear.isFear === true, 'missing FEAR actor ' + ef.id);
    assert(fear.enemyGroup.length >= 2, ef.id + ' should form an elite multi-enemy group');

    // 核心红线：玩家处于 back 后景层，直接与 main 层 FEAR 坐标完全重叠擦肩而过 120 帧，绝不误触发警戒！
    var sawTurnPause = false;
    for (var t = 0; t < 180; t++) {
      var curActors = eco.getActors();
      var curFear = null;
      for (var k = 0; k < curActors.length; k++) if (curActors[k].id === ef.id) curFear = curActors[k];
      var res = eco.update(0.05, { x: curFear.x, lane: 'back', subStage: ef.subStage });
      assert(res.triggered === null, ef.id + ' falsely triggered encounter while player was on back lane!');
      var updatedFear = null;
      for (var u = 0; u < res.actors.length; u++) if (res.actors[u].id === ef.id) updatedFear = res.actors[u];
      assert(updatedFear.state === 'patrol' || updatedFear.state === 'turn_pause',
        ef.id + ' entered alert/chase (' + updatedFear.state + ') while player was on back lane!');
      if (updatedFear.state === 'turn_pause') sawTurnPause = true;
    }
    assert(sawTurnPause, ef.id + ' should pause at patrol bounds to allow timing observation');

    // 切回 main 层并直接正面接触，验证触发高回报精英编队战
    var mainActors = eco.getActors();
    var mf = null;
    for (var m = 0; m < mainActors.length; m++) if (mainActors[m].id === ef.id) mf = mainActors[m];
    var hitRes = eco.update(0.016, { x: mf.x, lane: 'main', subStage: ef.subStage });
    assert(hitRes.triggered && hitRes.triggered.encounterId === ef.id && hitRes.triggered.isFear === true,
      ef.id + ' failed to trigger battle on main-lane contact');
    assert(hitRes.triggered.rewardTier === 'fear_elite', ef.id + ' wrong rewardTier');
  }
  console.log('[PASS] 3 FEAR elite patrols: turn-pause timing, 180-tick back-lane overlap ZERO false aggro, and main-lane engagement verified.');
}

function checkMinimapAndWorldMap(topo) {
  var ecoBridge = NAV.createEncounterEcology(topo, 'bridge', 'main', {});
  var mmSvg = MINIMAP.renderMinimapSvg(topo, {
    zoneId: 'bridge',
    subStage: 'main',
    lane: 'back',
    x: 805,
    dir: 1,
    t: 1.2,
    discoveredSecrets: { bridge_underpass_bank: true },
    npcs: [{ x: 480, lane: 'main', subStage: 'main' }],
    partyMembers: [{ x: 730, lane: 'back' }, { x: 660, lane: 'back' }],
    roamingActors: ecoBridge.getActors(),
    questMarkers: [{ x: 1385, subStage: 'main' }]
  }, { width: 248, height: 94 });

  assert(mmSvg.indexOf('<svg ') === 0 && mmSvg.indexOf('</svg>') === mmSvg.length - 6, 'invalid minimap SVG wrapper');
  assert(mmSvg.indexOf('mm-main-path') >= 0 && mmSvg.indexOf('mm-back-path') >= 0, 'minimap missing main/back paths');
  assert(mmSvg.indexOf('stroke-dasharray') >= 0, 'minimap missing dashed secret path');
  assert(mmSvg.indexOf('mm-edge-exit') >= 0 && mmSvg.indexOf('mm-doorway') >= 0, 'minimap missing edge exits or doorways');
  assert(mmSvg.indexOf('mm-fear-ripple') >= 0 && mmSvg.indexOf('mm-player') >= 0, 'minimap missing FEAR ripple or player dot');
  assert(mmSvg.indexOf('mm-npc') >= 0 && mmSvg.indexOf('mm-quest-star') >= 0 && mmSvg.indexOf('mm-sealed-box') >= 0,
    'minimap missing NPC/quest/sealedBox markers');

  // 验证全 6 区渲染均无异常
  var zoneIds = Object.keys(topo.zones);
  for (var i = 0; i < zoneIds.length; i++) {
    var zSvg = MINIMAP.renderMinimapSvg(topo, { zoneId: zoneIds[i], subStage: 'main', lane: 'main', x: 500, dir: 1 });
    assert(zSvg.indexOf('data-zone="' + zoneIds[i] + '"') >= 0, 'minimap render failed for ' + zoneIds[i]);
  }

  // 验证立体连通世界地图 SVG 与探索度计算
  var progress = {
    currentZone: 'bridge',
    questZone: 'bridge',
    visitedZones: { hall: true, street: true, corridor: true, vault: false, bridge: true, bookbinder: false },
    discoveredSecrets: { street_alley_terrace: true, bridge_underpass_bank: true },
    openedChests: { chest_street_terrace_oil: true },
    sealedBoxes: { box_bridge_atelier_03: { status: 'opened' } },
    defeatedFears: { fear_corridor_warden: true }
  };
  var stats = MINIMAP.computeZoneProgress(topo, progress);
  assert(stats.hall.percent === 100, 'visited hall should be 100%');
  assert(stats.corridor.fearsSlain === 1 && stats.corridor.fearsTotal === 1, 'corridor FEAR badge count mismatch');
  assert(stats.bridge.fearsSlain === 0 && stats.bridge.fearsTotal === 1, 'bridge FEAR badge count mismatch');

  var wmSvg = MINIMAP.renderWorldMapSvg(topo, progress);
  assert(wmSvg.indexOf('<svg ') === 0 && wmSvg.indexOf('</svg>') === wmSvg.length - 6, 'invalid world map SVG');
  for (var wi = 0; wi < zoneIds.length; wi++) {
    assert(wmSvg.indexOf('data-k="' + zoneIds[wi] + '"') >= 0, 'world map missing fastTravel node for ' + zoneIds[wi]);
  }
  assert(wmSvg.indexOf('wm-edge-secret') >= 0 && wmSvg.indexOf('wm-edge-vertical') >= 0, 'world map missing vertical/secret connections');
  assert(wmSvg.indexOf('★FEAR已讨伐') >= 0 && wmSvg.indexOf('▲FEAR×1') >= 0, 'world map missing FEAR clear/active badges');

  // 校验 Canvas 2D 回退绘制与景深过渡插值
  var drawOps = 0;
  var mockCtx = {
    save: function () { drawOps++; }, restore: function () { drawOps++; }, translate: function () {},
    fillRect: function () { drawOps++; }, strokeRect: function () { drawOps++; }, setLineDash: function () {},
    beginPath: function () {}, moveTo: function () {}, lineTo: function () { drawOps++; },
    stroke: function () { drawOps++; }, arc: function () { drawOps++; }, fill: function () { drawOps++; }
  };
  MINIMAP.drawMinimapCanvas(mockCtx, topo, { zoneId: 'bridge', subStage: 'main', lane: 'main', x: 800 }, { x: 1012, y: 18, w: 248, h: 94 });
  assert(drawOps > 40, 'drawMinimapCanvas did not issue expected drawing calls');
  var midTrans = NAV.computeLaneTransition(topo, 'bridge', 'main', 'back', 390, 0.5, 'main');
  assert(midTrans.scale > 0.46 && midTrans.scale < 0.63 && isFinite(midTrans.y), 'computeLaneTransition midpoint invalid');
  console.log('[PASS] Minimap radar SVG/Canvas (all 6 zones) & stereoscopic connected world map SVG verified.');
}

function main() {
  checkWebView87();
  var topo = JSON.parse(fs.readFileSync(TOPO_PATH, 'utf8'));
  checkTopologyAndConnectivity(topo);
  checkSecretPaths(topo);
  checkPartyTrain(topo);
  checkFearEcology(topo);
  checkMinimapAndWorldMap(topo);
  console.log('ALL CHECKS PASSED (' + passed + ' assertions).');
}

main();
