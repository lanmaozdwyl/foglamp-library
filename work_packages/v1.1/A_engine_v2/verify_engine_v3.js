#!/usr/bin/env node
/* ============================================================
 * verify_engine_v3.js —— 《雾灯图书馆》v1.1 A 包引擎自测（Node，纯 ES5）
 * 运行：node verify_engine_v3.js   （全部通过 → ALL CHECKS PASSED，退出码 0）
 * 断言范围：
 *   T1  fixture schema（3 地面层 / 7 类出口 / 暗道 / 遭遇 / 出生点）
 *   T2  loadMap 初始状态
 *   T3  折线 y 线性插值 + 平坡 gait
 *   T4  stairs 零点击换层（事件参数）
 *   T5  坡度>0.45 强制 walk + slope 下坡
 *   T6  boat / door / edge(right) 零点击出口事件
 *   T7  locked 出口（无 flag 不传送 → setFlag 后可过）
 *   T8  edge(left) 零点击
 *   T9  暗道 hiddenEnter / discovery / 遮挡 alpha
 *   T10 暗道返回 stairs + hiddenExit
 *   T11 二次入暗道（discovery 不重复）+ ladder 出口
 *   T12 walkSimulate 可达性 / 确定性 / locked 不可达
 *   T13 resolveGraph 纯函数一致性
 *   T14 双图拓扑自动过图（零点击双向）
 *   T15 生态：alert→chase→接触→击败（普通 + FEAR）
 *   T16 生态：暗道层与 main 层隔离红线
 * ============================================================ */
'use strict';

var fs = require('fs');
var path = require('path');

var FIX = require('./fixture_v3.json');
var createNavV3 = require('./natural_nav_v3.js');
var attachEcology = require('./nav_v3_ecology.js');

var passCount = 0;
var failCount = 0;

function ok(cond, label) {
  if (cond) { passCount++; console.log('[PASS] ' + label); }
  else { failCount++; console.log('[FAIL] ' + label); }
}
function eq(a, b, label) { ok(a === b, label + '（期望 ' + b + '，实际 ' + a + '）'); }
function near(a, b, tol, label) { ok(Math.abs(a - b) <= tol, label + '（期望≈' + b + '±' + tol + '，实际 ' + a + '）'); }
function section(title) { console.log('\n== ' + title + ' =='); }

/* ---------- 纯数学参照 ---------- */
var DT = 1 / 60;
function interpY(pts, x) {
  var i, a, b;
  if (x <= pts[0][0]) return pts[0][1];
  if (x >= pts[pts.length - 1][0]) return pts[pts.length - 1][1];
  for (i = 0; i < pts.length - 1; i++) {
    a = pts[i]; b = pts[i + 1];
    if (x >= a[0] && x <= b[0]) return a[1] + (x - a[0]) / (b[0] - a[0]) * (b[1] - a[1]);
  }
  return pts[pts.length - 1][1];
}
var MAIN_PTS = [[0, 780], [400, 780], [700, 760], [1000, 760], [1500, 780], [2000, 780], [2400, 780]];
var HIGH_PTS = [[0, 700], [800, 690], [1500, 690], [1750, 560], [2400, 540]];
var LOW_PTS = [[1100, 810], [1700, 790], [2100, 800], [2300, 810]];

var MAP = FIX.zones[0].maps[0];

/* ---------- 通用小工具 ---------- */
function collectInto(evs, bucket) { for (var i = 0; i < evs.length; i++) bucket.push(evs[i]); }
function walkUntil(nav, axis, pred, maxFrames, bucket) {
  nav.setInputAxis(axis);
  var st = null, i, evs;
  for (i = 0; i < maxFrames; i++) {
    evs = nav.update(DT);
    if (bucket) collectInto(evs, bucket);
    st = nav.state();
    if (pred(st, evs)) return st;
  }
  return st;
}
function idleFrames(nav, frames, bucket) {
  nav.setInputAxis(0);
  for (var i = 0; i < frames; i++) collectInto(nav.update(DT), bucket || []);
}
function filterEvs(evs, type) {
  var out = [];
  for (var i = 0; i < evs.length; i++) if (evs[i].type === type) out.push(evs[i]);
  return out;
}

/* ============================================================
 * T1 fixture schema
 * ============================================================ */
section('T1 fixture_v3 schema（契约 §1）');
eq(FIX.schemaVersion, 'foglamp.natural_map.v3', 'schemaVersion');
var spawnKeys = Object.keys(FIX.spawnPoints);
eq(spawnKeys.length, 2, 'spawnPoints 数量=2');
eq(FIX.zones.length, 1, 'zones 数量=1');
eq(MAP.groundRoutes.length, 3, 'groundRoutes 数量=3（low/main/high）');
var routeIds = {};
for (var i = 0; i < MAP.groundRoutes.length; i++) routeIds[MAP.groundRoutes[i].id] = MAP.groundRoutes[i];
ok(routeIds.main && routeIds.high && routeIds.low, 'groundRoutes 覆盖 low/main/high');
ok(routeIds.main.hidden === false && routeIds.high.hidden === false && routeIds.low.hidden === true, 'low 为暗道层 hidden=true');
ok(routeIds.main.occluder === null && routeIds.low.occluder === 'low_veil_front', '暗道层必须提供 occluder');
eq(MAP.exits.length, 7, '主出口数量=7');
var hp = MAP.hiddenPaths[0];
var allExits = MAP.exits.concat(hp.exits);   // 主出口 + 暗道返回出口
var kinds = {};
for (i = 0; i < allExits.length; i++) kinds[allExits[i].kind] = (kinds[allExits[i].kind] || 0) + 1;
var needKinds = ['edge', 'stairs', 'slope', 'ladder', 'door', 'hatch', 'boat'];
var allKinds = true;
for (i = 0; i < needKinds.length; i++) if (!kinds[needKinds[i]]) allKinds = false;
ok(allKinds, '覆盖全部 7 种出口 kind（edge/stairs/slope/ladder/door/hatch/boat）');
eq(kinds.edge, 2, 'edge×2（左右）');
eq(kinds.stairs, 2, 'stairs×2（主道上+暗道返回）');
eq(kinds.ladder, 1, 'ladder×1（暗道返回）');
eq(kinds.slope, 1, 'slope×1（高地下行）');
eq(hp.route.id, 'low', '暗道 route=low（与 groundRoutes 一致）');
eq(MAP.hiddenPaths.length, 1, 'hiddenPaths 数量=1');
ok(hp && hp.cue && hp.occluder && hp.entry && hp.route && hp.reward && hp.flag, '暗道含 cue/occluder/entry/route/reward/flag');
ok(hp.exits.length === 2 && hp.exits[0].kind === 'stairs' && hp.exits[1].kind === 'ladder', '暗道返回出口 stairs+ladder');
eq(MAP.landmarks.length, 2, 'landmarks 数量=2');
eq(MAP.chests.length, 1, 'chests 数量=1');
eq(MAP.encounters.length, 2, 'encounters 数量=2（普通+FEAR）');
ok(MAP.encounters[0].isFear === false && MAP.encounters[1].isFear === true, '遭遇含普通与 FEAR 各一');
ok(MAP.worldW >= 2000 && MAP.viewH === 720, 'worldW≥2000 且 viewH=720');

/* ============================================================
 * T2 loadMap 初始状态
 * ============================================================ */
section('T2 loadMap 初始状态');
var hookLog = { exit: [], level: [], hiddenEnter: [], hiddenExit: [], discovery: [], locked: [] };
var evLog = [];   // T2-T11 全部引擎事件
function hooksAll() {
  return {
    onExit: function (m, s) { hookLog.exit.push([m, s]); },
    onLevelChange: function (r, x) { hookLog.level.push([r, x]); },
    onHiddenEnter: function (id) { hookLog.hiddenEnter.push(id); },
    onHiddenExit: function (id) { hookLog.hiddenExit.push(id); },
    onDiscovery: function (id) { hookLog.discovery.push(id); },
    onLockedExit: function (ex) { hookLog.locked.push(ex.id); }
  };
}
var nav = createNavV3(FIX, hooksAll());
nav.loadMap('fixture_corridor', 'west_spawn');
var st = nav.state();
eq(st.mapId, 'fixture_corridor', 'mapId');
eq(st.routeId, 'main', 'routeId=main');
eq(st.x, 120, 'x=120');
eq(st.y, 780, 'y=780（主道折线起点）');
eq(st.dir, 1, 'dir=1（出生 facing）');
eq(st.gait, 'idle', 'gait=idle');
eq(st.speed, 0, 'speed=0');
eq(nav.currentMap().id, 'fixture_corridor', 'currentMap().id');
var stKeys = ['mapId', 'routeId', 'x', 'y', 'dir', 'gait', 'speed'];
var stOk = true;
for (i = 0; i < stKeys.length; i++) if (typeof st[stKeys[i]] === 'undefined') stOk = false;
ok(stOk, 'state() 含契约字段 mapId/routeId/x/y/dir/gait/speed');

/* ============================================================
 * T3 折线 y 插值 + 平坡 gait（west_spawn → x≈550）
 * ============================================================ */
section('T3 折线 y 线性插值 + 平坡 gait=run');
var yBad = false;
var gaitFlat = null;
st = walkUntil(nav, 1, function (s) {
  if (Math.abs(s.y - interpY(MAIN_PTS, s.x)) > 1e-6) yBad = true;
  if (s.x > 535 && s.x < 560) gaitFlat = s.gait;
  return s.x >= 550;
}, 400, evLog);
ok(!!st && st.x >= 550, '行进至 x≈550');
ok(!yBad, '全程 y 与折线线性插值一致（|y-interp|≤1e-6）');
near(st.y, 770, 0.35, 'x=550 处 y=770（780→760 段中点）');
eq(gaitFlat, 'run', '平坡 gait=run');
ok(filterEvs(evLog, 'locked').length === 1, '途中 hatch 无 flag → locked 事件 1 次（行走不停）');

/* ============================================================
 * T4 stairs 零点击换层
 * ============================================================ */
section('T4 stairs 零点击换层 main→high');
st = walkUntil(nav, 1, function (s, evs) {
  return filterEvs(evs, 'levelChange').length > 0;
}, 300, evLog);
var lv = filterEvs(evLog, 'levelChange');
eq(lv.length, 1, 'levelChange 事件 1 次');
eq(lv[0].kind, 'stairs', 'kind=stairs');
eq(lv[0].toRoute, 'high', 'toRoute=high');
eq(lv[0].anim, 'climb', 'anim=climb');
eq(lv[0].x, 700, '落点 x=700');
eq(lv[0].y, 691.25, '落点 y=691.25（high 在 x=700 折线值）');
eq(hookLog.level.length, 1, 'onLevelChange 回调 1 次');
st = nav.state();
eq(st.routeId, 'high', 'state.routeId=high');
near(st.y, 691.25, 1e-6, 'state.y 与 high 折线一致');
idleFrames(nav, 120, evLog);
near(nav.state().camY, 700, 0.5, '摄像机 y 向 high 层 yBase 缓动（0.2s）');

/* ============================================================
 * T5 坡度>0.45 强制 walk + slope 下坡 high→main
 * ============================================================ */
section('T5 坡度>0.45 强制 walk + slope 下坡');
var gaitSteep = null;
st = walkUntil(nav, 1, function (s, evs) {
  if (s.routeId === 'high' && s.x > 1505 && s.x < 1560) gaitSteep = s.gait;
  return filterEvs(evs, 'levelChange').length > 0;
}, 700, evLog);
eq(gaitSteep, 'walk', '坡度 0.52 段强制 gait=walk');
lv = filterEvs(evLog, 'levelChange');
eq(lv.length, 2, 'levelChange 累计 2 次');
eq(lv[1].kind, 'slope', 'kind=slope');
eq(lv[1].toRoute, 'main', 'toRoute=main');
eq(lv[1].anim, 'descend', 'anim=descend');
eq(lv[1].x, 1600, '落点 x=1600');
eq(lv[1].y, 780, '落点 y=780');
st = nav.state();
eq(st.routeId, 'main', '回到 main 层');

/* ============================================================
 * T6 boat / door / edge(right) 零点击出口
 * ============================================================ */
section('T6 boat/door/edge(right) 零点击出口事件');
st = walkUntil(nav, 1, function (s, evs) {
  var ex = filterEvs(evs, 'exit');
  for (var k = 0; k < ex.length; k++) {
    if (ex[k].exitId === 'edge_right') return true;
  }
  return false;
}, 700, evLog);
var exits = filterEvs(evLog, 'exit');
eq(exits.length, 3, 'exit 事件 3 次（boat/door/edge）');
eq(exits[0].exitId, 'boat_dock', '① boat_dock');
eq(exits[0].kind, 'boat', 'kind=boat');
eq(exits[0].toMap, 'algae_canal', 'toMap=algae_canal');
eq(exits[0].toSpawn, 'ac_left', 'toSpawn=ac_left');
eq(exits[0].anim, 'row', 'anim=row');
eq(exits[1].exitId, 'door_vault', '② door_vault');
eq(exits[1].kind, 'door', 'kind=door');
eq(exits[1].toMap, 'vault_gallery', 'toMap=vault_gallery');
eq(exits[1].anim, 'enter', 'anim=enter');
eq(exits[2].exitId, 'edge_right', '③ edge_right');
eq(exits[2].kind, 'edge', 'kind=edge');
eq(exits[2].side, 'right', 'side=right（朝向一致才触发）');
eq(exits[2].toMap, 'street_east', 'toMap=street_east');
eq(exits[2].anim, 'walkoff', 'anim=walkoff');
eq(nav.state().mapId, 'fixture_corridor', '目标图不在拓扑内 → 不误传送（仍在本图）');
ok(JSON.stringify(hookLog.exit).indexOf('algae_canal') >= 0 && JSON.stringify(hookLog.exit).indexOf('street_east') >= 0, 'onExit 回调收到 (toMap,toSpawn)');

/* ============================================================
 * T7 locked 出口：无 flag 不传送 → setFlag 后可过
 * ============================================================ */
section('T7 locked 出口行为（hatch 需 night4_unlock）');
nav.loadMap('fixture_corridor', 'west_spawn');
var lockEv = null;
st = walkUntil(nav, 1, function (s, evs) {
  var lk = filterEvs(evs, 'locked');
  if (lk.length > 0) lockEv = lk[0];
  return !!lockEv;
}, 300, evLog);
ok(!!lockEv, 'locked 事件触发');
eq(lockEv.exitId, 'hatch_culvert', 'exitId=hatch_culvert');
eq(lockEv.requiresFlag, 'night4_unlock', 'requiresFlag=night4_unlock');
ok(!!lockEv.lockedHint, 'lockedHint 提示文案存在');
eq(nav.state().mapId, 'fixture_corridor', 'locked 不传送');
eq(nav.state().routeId, 'main', 'locked 不换层');
ok(filterEvs(evLog, 'exit').length === 3, 'locked 状态下无 exit 事件');
/* 折返离开热区（重新武装）→ 解锁 → 再入 */
st = walkUntil(nav, -1, function (s) { return s.x <= 400; }, 200, evLog);
ok(!!st && st.x <= 400, '折返至 x≈400（离开热区重新武装）');
nav.setFlag('night4_unlock', true);
ok(nav.getFlag('night4_unlock'), 'setFlag 生效');
st = walkUntil(nav, 1, function (s, evs) {
  return filterEvs(evs, 'exit').length > 0;
}, 300, evLog);
var hatchEx = filterEvs(evLog, 'exit');
eq(hatchEx.length, 4, '解锁后 exit 事件第 4 次');
eq(hatchEx[3].exitId, 'hatch_culvert', 'exitId=hatch_culvert');
eq(hatchEx[3].kind, 'hatch', 'kind=hatch');
eq(hatchEx[3].toMap, 'river_culvert', 'toMap=river_culvert');
eq(hatchEx[3].toSpawn, 'rc_left', 'toSpawn=rc_left');
eq(nav.state().mapId, 'fixture_corridor', '目标图缺失 → 仍不传送（事件已派发）');

/* ============================================================
 * T8 edge(left) 零点击
 * ============================================================ */
section('T8 edge(left) 零点击出口');
nav.loadMap('fixture_corridor', 'west_spawn');
st = walkUntil(nav, -1, function (s, evs) {
  return filterEvs(evs, 'exit').length > 0;
}, 200, evLog);
var edgeL = filterEvs(evLog, 'exit');
eq(edgeL.length, 5, 'exit 事件累计 5 次');
eq(edgeL[4].exitId, 'edge_left', 'exitId=edge_left');
eq(edgeL[4].side, 'left', 'side=left');
eq(edgeL[4].toMap, 'street_west', 'toMap=street_west');
eq(edgeL[4].toSpawn, 'sw_left', 'toSpawn=sw_left');
ok(!!st && st.x <= 46, '左缘热区内触发（x≤46）');

/* ============================================================
 * T9 暗道：hiddenEnter / discovery / 遮挡 alpha
 * ============================================================ */
section('T9 暗道进入（cue→遮挡 0.35→切层 low）');
nav.loadMap('fixture_corridor', 'high_spawn');
st = walkUntil(nav, -1, function (s, evs) {
  return filterEvs(evs, 'hiddenEnter').length > 0;
}, 700, evLog);
var hev = filterEvs(evLog, 'hiddenEnter');
var dev = filterEvs(evLog, 'discovery');
eq(hev.length, 1, 'hiddenEnter 事件 1 次');
eq(hev[0].id, 'shelf_crack', 'id=shelf_crack');
eq(dev.length, 1, 'discovery 事件 1 次（仅首次）');
eq(dev[0].flag, 'secret_shelf_crack', 'discovery 写入存档 flag');
ok(nav.getFlag('secret_shelf_crack'), '会话 flag 已置位');
st = nav.state();
eq(st.routeId, 'low', '切层至暗道 low');
eq(st.hiddenActive, 'shelf_crack', 'state.hiddenActive=shelf_crack');
near(st.y, interpY(LOW_PTS, st.x), 1e-6, '暗道层 y 折线插值一致');
ok(!!nav.currentMap().hiddenPaths[0].cue.hint, 'cue 文案常驻（供渲染层取用）');
eq(nav.hiddenOccluderId(), 'shelf_front_layer', '遮挡资源 id');
lv = filterEvs(evLog, 'levelChange');
eq(lv.length, 3, '入暗道途中经 slope 下坡（levelChange 累计 3）');
eq(lv[2].kind, 'slope', 'transit kind=slope');
idleFrames(nav, 120, evLog);
near(nav.state().occluderAlpha, 0.35, 0.02, '遮挡 alpha 缓动至 0.35');

/* ============================================================
 * T10 暗道返回 stairs（crack_back）+ hiddenExit
 * ============================================================ */
section('T10 暗道返回 stairs + hiddenExit');
st = walkUntil(nav, -1, function (s, evs) {
  return filterEvs(evs, 'hiddenExit').length > 0;
}, 400, evLog);
var hx = filterEvs(evLog, 'hiddenExit');
eq(hx.length, 1, 'hiddenExit 事件 1 次');
eq(hx[0].id, 'shelf_crack', 'hiddenExit id');
lv = filterEvs(evLog, 'levelChange');
eq(lv.length, 4, 'levelChange 累计 4 次');
eq(lv[3].kind, 'stairs', '暗道返回 kind=stairs');
eq(lv[3].toRoute, 'main', 'toRoute=main');
eq(lv[3].x, 1140, '落点 x=1140');
eq(lv[3].y, 765.6, '落点 y=765.6（main 在 x=1140）');
eq(nav.state().hiddenActive, null, '已离开暗道');
idleFrames(nav, 90, evLog);
near(nav.state().occluderAlpha, 1, 0.02, '遮挡 alpha 回升到 1');
eq(hookLog.discovery.length, 1, 'discovery 回调仍只 1 次');

/* ============================================================
 * T11 二次入暗道（discovery 不重复）+ ladder 出口
 * ============================================================ */
section('T11 二次入暗道 + ladder 返回出口');
st = walkUntil(nav, 1, function (s, evs) {
  return filterEvs(evs, 'hiddenEnter').length > 1;
}, 400, evLog);
hev = filterEvs(evLog, 'hiddenEnter');
eq(hev.length, 2, 'hiddenEnter 第 2 次');
eq(filterEvs(evLog, 'discovery').length, 1, 'discovery 不重复');
st = walkUntil(nav, 1, function (s, evs) {
  return filterEvs(evs, 'hiddenExit').length > 1;
}, 700, evLog);
hx = filterEvs(evLog, 'hiddenExit');
eq(hx.length, 2, 'hiddenExit 第 2 次');
lv = filterEvs(evLog, 'levelChange');
eq(lv.length, 5, 'levelChange 累计 5 次');
eq(lv[4].kind, 'ladder', '暗道返回 kind=ladder');
eq(lv[4].toRoute, 'main', 'toRoute=main');
eq(lv[4].x, 2000, '落点 x=2000');
eq(lv[4].y, 780, '落点 y=780');
eq(nav.state().routeId, 'main', '回到 main 层');
/* 7 种 kind 全部由事件触发覆盖 */
var kindsSeen = {};
for (i = 0; i < evLog.length; i++) {
  if (evLog[i].type === 'exit' || evLog[i].type === 'levelChange') kindsSeen[evLog[i].kind] = true;
}
var kindList = ['edge', 'stairs', 'slope', 'ladder', 'door', 'hatch', 'boat'];
var kindsAllSeen = true;
for (i = 0; i < kindList.length; i++) if (!kindsSeen[kindList[i]]) kindsAllSeen = false;
ok(kindsAllSeen, '7 种出口 kind 全部零点击触发（edge/stairs/slope/ladder/door/hatch/boat）');

/* ============================================================
 * T12 walkSimulate 确定性模拟
 * ============================================================ */
section('T12 walkSimulate 可达性 / 确定性 / locked');
var nav2 = createNavV3(FIX, {});   // 无 flag 的干净会话
var r1 = nav2.walkSimulate('fixture_corridor', 'west_spawn', 'stairs_up');
ok(r1.ok === true, 'west_spawn → stairs_up 可达');
ok(r1.path.length > 50, 'path 采样点充分（' + r1.path.length + ' 点）');
var last1 = r1.path[r1.path.length - 1];
ok(Math.abs(last1[0] - 700) <= 26, '终点进入 stairs 热区');
var pathYOk = true;
for (i = 0; i < r1.path.length; i++) {
  if (Math.abs(r1.path[i][1] - interpY(MAIN_PTS, r1.path[i][0])) > 1e-6) pathYOk = false;
}
ok(pathYOk, 'path 全部点 y 与 main 折线插值一致');
var spotDx = 1e9, spotY = 0;
for (i = 0; i < r1.path.length; i++) {
  if (Math.abs(r1.path[i][0] - 550) < spotDx) { spotDx = Math.abs(r1.path[i][0] - 550); spotY = r1.path[i][1]; }
}
ok(spotDx <= 5 && Math.abs(spotY - 770) <= 0.6, 'x≈550 处 y≈770（跨帧插值正确）');
var r1b = nav2.walkSimulate('fixture_corridor', 'west_spawn', 'stairs_up');
eq(JSON.stringify(r1b), JSON.stringify(r1), '两次模拟输出完全一致（确定性）');
ok(nav2.walkSimulate('fixture_corridor', 'west_spawn', 'slope_down').ok === true, '跨层换腿 main→high→slope_down 可达');
var r3 = nav2.walkSimulate('fixture_corridor', 'high_spawn', 'slope_down');
ok(r3.ok === true, 'high_spawn → slope_down 可达');
var pathYOk2 = true;
for (i = 0; i < r3.path.length; i++) {
  if (Math.abs(r3.path[i][1] - interpY(HIGH_PTS, r3.path[i][0])) > 1e-6) pathYOk2 = false;
}
ok(pathYOk2, 'path 全部点 y 与 high 折线插值一致（含陡坡段）');
ok(nav2.walkSimulate('fixture_corridor', 'west_spawn', 'edge_left').ok === true, 'edge_left 可达');
var r5 = nav2.walkSimulate('fixture_corridor', 'west_spawn', 'hatch_culvert');
ok(r5.ok === false, '无 flag → hatch 不可达（locked）');
var r5b = nav.walkSimulate('fixture_corridor', 'west_spawn', 'hatch_culvert');
ok(r5b.ok === true, '有 flag（nav 会话）→ hatch 可达');
ok(nav.walkSimulate('fixture_corridor', 'west_spawn', 'crack_back').ok === true, '经暗道入口 → crack_back 可达');
ok(nav.walkSimulate('fixture_corridor', 'west_spawn', 'nope_x').ok === false, '未知 exit → 不可达');
var stBefore = nav.state().x;
nav.walkSimulate('fixture_corridor', 'west_spawn', 'stairs_up');
eq(nav.state().x, stBefore, 'walkSimulate 不扰动实时会话');

/* ============================================================
 * T13 resolveGraph 纯函数一致性
 * ============================================================ */
section('T13 resolveGraph 纯函数一致性');
var g1 = nav.resolveGraph();
var g2 = nav.resolveGraph();
eq(JSON.stringify(g1), JSON.stringify(g2), '两次调用输出一致（纯函数）');
eq(g1.maps.length, 1, 'maps 数量=1');
eq(g1.maps[0].id, 'fixture_corridor', 'maps[0].id');
eq(g1.maps[0].zoneId, 'corridor', 'zoneId');
eq(g1.maps[0].exits.length, 9, 'exits 含主出口 7 + 暗道出口 2 = 9');
var foundBack = 0;
for (i = 0; i < g1.maps[0].exits.length; i++) {
  if (g1.maps[0].exits[i].id === 'crack_back' || g1.maps[0].exits[i].id === 'ladder_back') foundBack++;
  ok(g1.maps[0].exits[i].toMap !== undefined && g1.maps[0].exits[i].toRoute !== undefined, '出口含 toMap/toRoute 字段');
}
eq(foundBack, 2, '暗道出口 crack_back/ladder_back 已入图');
eq(g1.edgeList.length, 5, '跨图有向边 5 条');
var edgeStr = JSON.stringify(g1.edgeList);
ok(edgeStr.indexOf('["fixture_corridor","street_west","edge"]') >= 0, '边→street_west(edge)');
ok(edgeStr.indexOf('["fixture_corridor","street_east","edge"]') >= 0, '边→street_east(edge)');
ok(edgeStr.indexOf('["fixture_corridor","vault_gallery","door"]') >= 0, '边→vault_gallery(door)');
ok(edgeStr.indexOf('["fixture_corridor","river_culvert","hatch"]') >= 0, '边→river_culvert(hatch)');
ok(edgeStr.indexOf('["fixture_corridor","algae_canal","boat"]') >= 0, '边→algae_canal(boat)');

/* ============================================================
 * T14 双图拓扑自动过图（零点击双向）
 * ============================================================ */
section('T14 双图拓扑零点击自动过图');
function miniMap(id, exits) {
  return {
    id: id, zoneId: 'z2', name: id, sub: '', worldW: 1200, viewH: 720, music: 'corridor',
    bgLayers: { far: null, mid: null, near: null },
    parallax: { far: 0.18, mid: 0.42, near: 0.78 },
    ambient: { lamps: [], particles: 'none' },
    groundRoutes: [{ id: 'main', label: '主道', level: 1, hidden: false, yBase: 780, scale: 0.6, groundPoints: [[0, 780], [1200, 780]], occluder: null }],
    exits: exits, hiddenPaths: [], landmarks: [], chests: [], encounters: []
  };
}
function miniEdge(id, side, toMap, toSpawn) {
  return {
    id: id, kind: 'edge', side: side, route: 'main',
    pos: [side === 'left' ? 20 : 1180, 780], triggerMargin: 36, anim: 'walkoff',
    auto: true, requiresFlag: null, lockedHint: null,
    toMap: toMap, toSpawn: toSpawn, toRoute: null
  };
}
var topo2 = {
  schemaVersion: 'foglamp.natural_map.v3',
  spawnPoints: {
    m1s: { map: 'm1', route: 'main', x: 100, facing: 1 },
    m2s: { map: 'm2', route: 'main', x: 100, facing: 1 }
  },
  zones: [{
    id: 'z2', name: '双图测试', layerTag: '测试', accent: '#ffffff',
    maps: [
      miniMap('m1', [miniEdge('m1_r', 'right', 'm2', 'm2s'), miniEdge('m1_l', 'left', 'm2', 'm2s')]),
      miniMap('m2', [miniEdge('m2_l', 'left', 'm1', 'm1s'), miniEdge('m2_r', 'right', 'm1', 'm1s')])
    ]
  }]
};
var navT = createNavV3(topo2, {});
navT.loadMap('m1', 'm1s');
st = walkUntil(navT, 1, function (s) { return s.mapId === 'm2'; }, 600, null);
ok(!!st && st.mapId === 'm2', 'm1 右行 → 零点击自动过图至 m2');
eq(st.x, 100, '落在 m2 出生点 x=100');
eq(st.routeId, 'main', 'routeId=main');
st = walkUntil(navT, -1, function (s) { return s.mapId === 'm1'; }, 600, null);
ok(!!st && st.mapId === 'm1', 'm2 左行 → 零点击自动回 m1（双向）');
eq(st.x, 100, '回落 m1 出生点');

/* ============================================================
 * T15 生态：alert→chase→接触→击败（普通怪 + FEAR 怪）
 * ============================================================ */
section('T15 生态：警卫/接触/击败（普通怪 + FEAR 怪）');
var navE = createNavV3(FIX, {});
var ecoE = attachEcology(navE, MAP.encounters, {});
var encMoth = [];
var encFear = [];
var sawGuardState = false;
var fearEngagedSeen = false;
navE.loadMap('fixture_corridor', 'west_spawn');
/* 阶段1：向右行进 → 墨蚀蛾 sight 100 内 alert → chase → aggro 66 内接触 */
st = walkUntil(navE, 1, function (s) {
  var e2 = ecoE.update(DT);
  for (var k = 0; k < e2.length; k++) if (e2[k].type === 'encounter' && e2[k].id === 'patrol_hall_moth') encMoth.push(e2[k]);
  var mst = ecoE.get('patrol_hall_moth');
  if (mst.state === 'alert' || mst.state === 'chase') sawGuardState = true;
  return encMoth.length > 0 || s.x >= 660;
}, 900, null);
navE.setInputAxis(0);
eq(encMoth.length, 1, '普通怪接触触发 encounter 事件');
eq(encMoth[0].playerRoute, 'main', 'encounter.playerRoute=main（同 route 才触发）');
eq(JSON.stringify(encMoth[0].enemyGroup), JSON.stringify(['ink_moth', 'ink_moth']), 'enemyGroup 透传');
eq(ecoE.get('patrol_hall_moth').state, 'engaged', '接触后怪体冻结（暂停行走，待上层开战斗）');
ok(sawGuardState, '出现 alert/chase 警戒状态');
ok(ecoE.get('patrol_hall_moth').sightRange === 100 && ecoE.get('patrol_hall_moth').aggroRadius === 66, '普通怪数值透传（sight100/aggro66）');
/* 击败 */
ok(ecoE.markDefeated('patrol_hall_moth') === true, 'markDefeated 成功');
eq(ecoE.get('patrol_hall_moth').state, 'defeated', '击败后 state=defeated');
/* 阶段2：继续右行（上高地→下坡→主道）→ FEAR 怪（sight 175/aggro 88）接触 */
st = walkUntil(navE, 1, function (s) {
  var e2 = ecoE.update(DT);
  for (var k = 0; k < e2.length; k++) if (e2[k].type === 'encounter' && e2[k].id === 'patrol_fear_warden') encFear.push(e2[k]);
  var fst = ecoE.get('patrol_fear_warden');
  if (fst.state === 'engaged') fearEngagedSeen = true;
  return encFear.length > 0 || s.x >= 1830;
}, 1400, null);
navE.setInputAxis(0);
eq(encFear.length, 1, 'FEAR 怪接触触发 encounter 事件');
eq(encFear[0].isFear, true, 'isFear=true');
eq(JSON.stringify(encFear[0].enemyGroup), JSON.stringify(['fear_warden', 'ink_moth']), 'FEAR enemyGroup 透传');
eq(ecoE.get('patrol_fear_warden').state, 'engaged', 'FEAR 怪体冻结');
ok(fearEngagedSeen, 'FEAR 怪进入 engaged');
ok(ecoE.get('patrol_fear_warden').sightRange === 175 && ecoE.get('patrol_fear_warden').aggroRadius === 88, 'FEAR 数值更大（sight175/aggro88）');
eq(ecoE.markDefeated('patrol_fear_warden'), true, 'FEAR markDefeated');
eq(ecoE.get('patrol_fear_warden').state, 'defeated', 'FEAR 击败后不再出现');
ok(ecoE.list().length === 2, 'list() 返回 2 实体');

/* ============================================================
 * T16 生态：暗道层（back）与 main 层隔离红线
 * ============================================================ */
section('T16 生态：back/main 层隔离红线');
var navF = createNavV3(FIX, {});
var ecoF = attachEcology(navF, MAP.encounters, {});
var encF2 = [];
var fearEverEngagedF = false;
var overlappedOnLow = false;
navF.loadMap('fixture_corridor', 'west_spawn');
/* 阶段1：主道右行，普通怪接触（不击败，保持 engaged） */
walkUntil(navF, 1, function (s) {
  var e2 = ecoF.update(DT);
  for (var k = 0; k < e2.length; k++) if (e2[k].type === 'encounter') encF2.push(e2[k].id);
  return encF2.length > 0 || s.x >= 660;
}, 900, null);
/* 阶段2：右行上高地 → 坡道下回主道 */
walkUntil(navF, 1, function (s) { return s.routeId === 'main' && s.x >= 1599; }, 900, null);
/* 阶段3：左行走入暗道 */
walkUntil(navF, -1, function (s) { return s.routeId === 'low'; }, 700, null);
var encCountOnMain = encF2.length;
/* 阶段4：暗道内右行，与 FEAR 巡逻带（x 1750-1900）同 x 重叠 */
walkUntil(navF, 1, function (s) {
  var e2 = ecoF.update(DT);
  for (var k = 0; k < e2.length; k++) if (e2[k].type === 'encounter') encF2.push(e2[k].id);
  var fst = ecoF.get('patrol_fear_warden');
  if (fst.state === 'engaged') fearEverEngagedF = true;
  if (s.routeId === 'low' && s.x >= 1750) overlappedOnLow = true;
  return s.x >= 1750;
}, 900, null);
navF.setInputAxis(0);
eq(encF2.length, 1, '全程仅主道触发 1 次接触（墨蚀蛾）');
eq(encF2[0], 'patrol_hall_moth', '接触者=patrol_hall_moth');
ok(overlappedOnLow, '玩家在暗道层与 FEAR 带 x∈[1750,1900] 实际重叠');
ok(!fearEverEngagedF, '重叠期间 FEAR 从未 engaged（层隔离红线成立）');
eq(navF.state().hiddenActive, 'shelf_crack', '玩家仍在暗道层');
eq(ecoF.get('patrol_hall_moth').state, 'engaged', 'engaged 怪保持冻结不重复触发');
eq(ecoF.get('patrol_fear_warden').state, 'patrol', 'FEAR 在明层正常巡逻（未受暗道玩家影响）');

/* ============================================================
 * T17 确定性守卫：源码禁 Date.now / Math.random
 * ============================================================ */
section('T17 确定性守卫');
var srcNav = fs.readFileSync(path.join(__dirname, 'natural_nav_v3.js'), 'utf8');
var srcEco = fs.readFileSync(path.join(__dirname, 'nav_v3_ecology.js'), 'utf8');
ok(srcNav.indexOf('Math.random') < 0 && srcNav.indexOf('Date.now') < 0, '引擎无 Math.random/Date.now');
ok(srcEco.indexOf('Math.random') < 0 && srcEco.indexOf('Date.now') < 0, '生态无 Math.random/Date.now');

/* ============================================================
 * 汇总
 * ============================================================ */
console.log('\n===== SUMMARY =====');
console.log('PASS: ' + passCount + '   FAIL: ' + failCount);
if (failCount === 0) {
  console.log('ALL CHECKS PASSED');
  process.exit(0);
} else {
  console.log('CHECKS FAILED');
  process.exit(1);
}