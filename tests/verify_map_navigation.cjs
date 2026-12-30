'use strict';
// 用正式导航模块的帧更新走进出口，不调用 triggerExitById，不启动游戏或读取玩家存档。
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { gunzipSync } = require('node:zlib');
const createNav = require('../src/natural_nav_v3.js');
const { validateTopologyV3 } = require('../work_packages/v1.1/D_verify/schema_validator.js');

const main = require('../data/map_topology_v3.json');
const bPath = path.resolve(__dirname, '../work_packages/v1.1/B_world_content/map_topology_v3.json');
const bBytes = fs.readFileSync(bPath);
const bundle = JSON.parse(bBytes);
assert.ok(gunzipSync(Buffer.from(fs.readFileSync(bPath + '.gz.b64', 'utf8'), 'base64')).equals(bBytes),
  'B 包压缩归档与 B 包明文不一致');
const maps = topology => topology.zones.flatMap(zone => zone.maps);
const exits = map => map.exits.concat(map.hiddenPaths.flatMap(h => h.exits));

// 存档依赖的地面、出口和暗道坐标以 B 原始交付为参照。只比较坐标契约，允许正式版改提示和锁。
function layout(t) {
  return Object.fromEntries(maps(t).map(m => [m.id, {
    width: m.worldW,
    roads: m.groundRoutes.map(r => [r.id, r.groundPoints]),
    hidden: m.hiddenPaths.map(h => [h.id, h.entry, h.route.id, h.route.groundPoints]),
    exits: exits(m).map(e => [e.id, e.route, e.pos, e.toMap, e.toSpawn, e.toRoute])
  }]));
}
assert.deepEqual(layout(main), layout(bundle));
assert.deepEqual(main.spawnPoints, {
  ...bundle.spawnPoints,
  hall_entry__from_annex: { map: 'hall_entry', route: 'main', x: 1740, facing: -1 }
}, '保留正式版从馆藏回廊返回大厅的落点及朝向');

// 在真实数据的副本上反向验证，避免只检查总数或统一静默告警。
function diagnostics(change, code) {
  const copy = structuredClone(main);
  change(maps(copy));
  const result = validateTopologyV3(copy);
  return [...result.errors, ...result.warnings].filter(item => item.code === code).map(item => item.path);
}
const swapped = diagnostics(list => {
  for (const m of list) for (const e of exits(m)) e.triggerMargin = e.triggerMargin === 26 ? 30 : 26;
}, 'W-E009');
assert.equal(new Set(swapped).size, 100, '互换热区后须逐口检出，包含全部暗道出口');
function checkWidth(id, width, code) {
  const paths = diagnostics(list => { list.find(m => m.id === id).worldW = width; }, code);
  assert.equal(paths.length, 1, id + ' 宽 ' + width + ' 应命中 ' + code);
  assert.ok(paths[0].endsWith('.worldW'));
}
checkWidth('bridge_upper', 2199, 'M004');
checkWidth('bridge_upper', 2801, 'M004');
checkWidth('workshop_indoor', 1799, 'M004');
checkWidth('workshop_indoor', 2801, 'W-M004');

function approach(t, map, e, locked) {
  const label = map.id + '/' + e.id + (locked ? ' 未解锁' : '');
  const flags = !locked && e.requiresFlag ? { [e.requiresFlag]: true } : {};
  const nav = createNav(t, {}, { flags, useVerticalIntent: true, optionalPaths: true, walkSpeed: 165, runSpeed: 310 });
  const hub = map.id + '__hub';
  assert.equal(t.spawnPoints[hub].map, map.id, label);
  const plan = nav.walkSimulate(map.id, hub, e.id);
  assert.equal(plan.ok, !locked, label + ' 路线规划');
  if (locked) assert.equal(plan.reason, 'locked', label);

  nav.loadMap(map.id, hub);
  const route = map.groundRoutes.concat(map.hiddenPaths.map(h => h.route)).find(r => r.id === e.route);
  const dir = e.side === 'left' || e.pos[0] - route.groundPoints[0][0] < 60 ? -1 : 1;
  const start = e.pos[0] - dir * 60;
  nav.setPosition(e.route, start, dir);
  assert.equal(nav.state().x, start, label + ' 出口前须有 60px 可走空间');
  assert.equal(nav.state().routeId, e.route, label);
  const hidden = nav.state().hiddenActive;
  nav.setVerticalAxis(e.side === 'down' ? 1 : e.side === 'up' || e.kind === 'door' ? -1 : 0);
  const events = [];
  for (let frame = 0; frame < 90; frame++) {
    events.push(...nav.update(1 / 60, dir));
    if (events.some(ev => ev.exitId)) break;
  }
  const moves = events.filter(ev => ev.exitId);
  assert.deepEqual(moves.map(ev => [ev.exitId, ev.type]),
    [[e.id, locked ? 'locked' : e.toMap ? 'exit' : 'levelChange']], label);
  const s = nav.state();
  if (locked) {
    assert.equal(moves[0].requiresFlag, e.requiresFlag, label);
    assert.equal(moves[0].lockedHint, e.lockedHint, label);
    assert.equal(s.mapId, map.id, label);
    assert.equal(s.routeId, e.route, label);
  } else if (e.toMap) {
    const sp = t.spawnPoints[e.toSpawn];
    assert.equal(moves[0].toSpawn, e.toSpawn, label);
    assert.deepEqual([s.mapId, s.routeId, s.x, s.dir], [e.toMap, sp.route, sp.x, sp.facing], label);
  } else {
    assert.deepEqual([s.mapId, s.routeId, s.x], [map.id, e.toRoute, e.pos[0]], label);
    if (hidden) assert.ok(events.some(ev => ev.type === 'hiddenExit' && ev.id === hidden), label);
  }
}

for (const [name, t] of [['主工程', main], ['B 包', bundle]]) {
  const result = validateTopologyV3(t);
  assert.deepEqual(result.errors, []);
  assert.deepEqual(result.warnings, []);
  assert.equal(result.stats.maps, 29);
  const locks = {}, margins = { 26: 0, 30: 0, 36: 0 };
  for (const m of maps(t)) for (const e of exits(m)) {
    approach(t, m, e, false);
    margins[e.triggerMargin]++;
    if (e.requiresFlag) {
      approach(t, m, e, true);
      locks[m.id + '/' + e.id] = e.requiresFlag;
    }
  }
  assert.deepEqual(margins, { 26: 44, 30: 26, 36: 30 });
  const required = {
    'street_west/ex_streetwest_highland': 'night4_unlock',
    'corridor_front/ex_corridorfront_vault': 'cabinetAligned'
  };
  if (t === main) required['lighthouse_top/ex_lamptop_trial'] = 'night4_clear';
  assert.deepEqual(locks, required, name + ' 解锁条件须绑定到原出口');
  console.log('[PASS] ' + name + ' 100/100 出口规划及实际走入，' + Object.keys(locks).length + ' 处未解锁拦截，热区', margins);
}
