// 夜班簿与探索指引共用。只读地图和解锁标记，沿途动作仍由玩家触发。
window.createLampRoutes = function createLampRoutes(topology) {
  'use strict';

  var maps = Object.create(null);
  var spawns = (topology && topology.spawnPoints) || {};
  var firstSpawn = Object.create(null);
  var gates = [];
  var edgeCount = 0;
  var cache = null;
  var verbs = {
    door: '穿门去', hatch: '穿过暗门去', stairs: '走楼梯去',
    ladder: '沿梯子去', slope: '沿坡去', boat: '乘船去'
  };

  function addRoute(map, route, hidden) {
    if (!route) return;
    var lane = {
      map: map, id: route.id, label: route.label || (hidden ? '暗道' : '主道'),
      hidden: hidden, incoming: [], outgoing: []
    };
    map.routes[route.id] = lane;
    if (!map.first && !hidden) map.first = lane;
  }

  // 与 navV3 的 resolveSpawn 一致，指定的出生点不属于目的地时取该图的第一个。
  Object.keys(spawns).forEach(function (id) {
    var sp = spawns[id];
    if (!firstSpawn[sp.map]) firstSpawn[sp.map] = sp;
  });
  ((topology && topology.zones) || []).forEach(function (zone) {
    (zone.maps || []).forEach(function (data) {
      var map = maps[data.id] = {
        id: data.id, name: data.name || data.id, routes: Object.create(null), data: data
      };
      map.shortName = map.name.split('·').pop().trim();
      (data.groundRoutes || []).forEach(function (route) { addRoute(map, route, false); });
      (data.hiddenPaths || []).forEach(function (path) { addRoute(map, path.route, true); });
    });
  });

  function addExit(map, ex) {
    var from = map.routes[ex.route];
    if (!from || !ex.pos) return;
    var x = ex.pos[0], landX = x, to = map.routes[ex.toRoute];
    if (!to && maps[ex.toMap]) {
      var dest = maps[ex.toMap], spawn = spawns[ex.toSpawn];
      if (!spawn || spawn.map !== dest.id) spawn = firstSpawn[dest.id];
      to = (spawn && dest.routes[spawn.route]) || dest.first;
      landX = spawn ? spawn.x : 80;
    }
    if (!to) return;
    var gate = ex.requiresFlag || '';
    if (gate && gates.indexOf(gate) < 0) gates.push(gate);
    var edge = {
      index: edgeCount++, from: from, x: x, to: to, landX: landX,
      id: ex.id || '', kind: ex.kind, side: ex.side || '',
      margin: typeof ex.triggerMargin === 'number' ? ex.triggerMargin : 30,
      gate: gate, hint: ex.lockedHint || '这条路暂未开启。',
      // 楼梯、斜坡与爬梯的半秒过渡按冲刺速度 310 px/s 折合。
      delay: ex.kind === 'stairs' || ex.kind === 'slope' || ex.kind === 'ladder' ? 155 : 0
    };
    from.outgoing.push(edge);
    to.incoming.push(edge);
  }

  Object.keys(maps).forEach(function (id) {
    var map = maps[id];
    (map.data.exits || []).forEach(function (ex) { addExit(map, ex); });
    (map.data.hiddenPaths || []).forEach(function (path) {
      // 入口是行走触发区，没有可交给 triggerExitById 的 ID。发现标记不限制通行。
      if (path.entry && path.route) {
        addExit(map, {
          kind: 'hidden', route: path.entry.route, pos: [path.entry.x], toRoute: path.route.id
        });
      }
      (path.exits || []).forEach(function (ex) { addExit(map, ex); });
    });
  });

  // 先比未解锁出口数，再比行程，等长时少换层、少过图。
  function better(locks, cost, hops, other) {
    if (!other) return true;
    if (locks !== other.locks) return locks < other.locks;
    return cost !== other.cost ? cost < other.cost : hops < other.hops;
  }

  // 从目标反向求最短路。按每个出口分别记录，保留同图不同出生点的距离差。
  // 角色移动时只需重选脚下这一段，切换目标或相关门锁变化才重算。
  function routesTo(goal, x, flags) {
    var key = '';
    for (var i = 0; i < gates.length; i++) key += flags[gates[i]] ? '1' : '0';
    if (cache && cache.goal === goal && cache.x === x && cache.key === key) return cache.best;
    var best = [];
    var queue = [{ route: goal, x: x, locks: 0, cost: 0, hops: 0 }];
    while (queue.length) {
      var tail = queue.pop();
      if (tail.edge && best[tail.edge.index] !== tail) continue;
      var incoming = tail.route.incoming;
      for (var j = 0; j < incoming.length; j++) {
        var edge = incoming[j];
        if (edge.from === goal) continue;
        var blocked = edge.gate && !flags[edge.gate];
        var locks = tail.locks + (blocked ? 1 : 0);
        var cost = tail.cost + Math.abs(edge.landX - tail.x) + edge.delay;
        var hops = tail.hops + 1;
        if (!better(locks, cost, hops, best[edge.index])) continue;
        var path = best[edge.index] = {
          edge: edge, route: edge.from, x: edge.x, next: tail,
          locks: locks, cost: cost, hops: hops, hint: blocked ? edge.hint : ''
        };
        // 最便宜的路线放在末尾，下一轮直接 pop。
        var k = queue.length;
        while (k && !better(locks, cost, hops, queue[k - 1])) k--;
        queue.splice(k, 0, path);
      }
    }
    cache = { goal: goal, x: x, key: key, best: best };
    return best;
  }

  function locate(point) {
    var map = point && maps[point.mapId];
    if (!map || typeof point.x !== 'number' || !isFinite(point.x)) return null;
    return point.routeId ? map.routes[point.routeId] : (map.routes.main || map.first);
  }

  function direction(dx, margin) {
    return Math.abs(dx) <= margin ? 'here' : (dx < 0 ? 'left' : 'right');
  }

  function describe(edge, locked) {
    var crossing = edge.from.map !== edge.to.map;
    var name = crossing ? edge.to.map.shortName : edge.to.label;
    if (locked) return '通往' + name + '的路尚未开启';
    if (crossing) return (verbs[edge.kind] || '前往') + name;
    if (edge.kind === 'hidden') return '进入' + name;
    if (edge.from.hidden) return '离开暗道，回到' + name;
    if (edge.side === 'up') return '上到' + name;
    if (edge.side === 'down') return '下到' + name;
    return '前往' + name;
  }

  function plan(from, target, flags) {
    var start = locate(from), goal = locate(target);
    var empty = { reachable: false, steps: [], next: null, maps: [] };
    if (!start || !goal) return empty;
    var path = null;
    if (start !== goal) {
      var best = routesTo(goal, target.x, flags || {});
      var chosen = null;
      for (var i = 0; i < start.outgoing.length; i++) {
        var candidate = best[start.outgoing[i].index];
        if (!candidate) continue;
        var cost = candidate.cost + Math.abs(from.x - candidate.x);
        if (better(candidate.locks, cost, candidate.hops, chosen)) {
          chosen = { locks: candidate.locks, cost: cost, hops: candidate.hops };
          path = candidate;
        }
      }
      if (!path) return empty;
    }

    // 保留锁门后的行程供夜班簿预览，锁门本身附带地图给出的解锁提示。
    var steps = [], names = [start.map.name], x = from.x;
    var reachable = !path || !path.locks;
    while (path && path.edge) {
      var edge = path.edge;
      steps.push({
        mapId: edge.from.map.id, routeId: edge.from.id, x: edge.x,
        exitId: edge.id, side: edge.side, toMap: edge.to.map.id, toRoute: edge.to.id,
        direction: direction(edge.x - x, edge.margin),
        text: describe(edge, path.hint), lockedHint: path.hint
      });
      if (edge.from.map !== edge.to.map) names.push(edge.to.map.name);
      x = edge.landX;
      path = path.next;
    }
    var dir = Math.abs(target.x - x) < 128 ? 'here' : direction(target.x - x, 0);
    steps.push({
      mapId: goal.map.id, routeId: goal.id, x: target.x,
      exitId: '', side: '', toMap: '', toRoute: '', direction: dir,
      text: (dir === 'here' ? '已到' : '前往') + (target.label || goal.map.shortName), lockedHint: ''
    });
    return { reachable: reachable, steps: steps, next: steps[0], maps: names };
  }

  return { plan: plan };
};
