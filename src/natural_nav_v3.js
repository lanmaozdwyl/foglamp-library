/* ============================================================
 * foglamp.natural_nav_v3 —— 《雾灯图书馆》v1.1 地图引擎 v3（A 包）
 * 契约：设计文档/v1.1-接口契约-地图引擎v3.md §1 / §2
 * 纯 ES5 · 零依赖 · 零网络 · 确定性（禁随机源与系统时钟取时，时间一律由 update(dt) 传入）
 * 双导出：CommonJS（module.exports = createNavV3）+ 浏览器全局（window.createNavV3 / FoglampNavV3）
 * ============================================================ */
(function (root, factory) {
  var createNavV3 = factory();
  if (typeof module === 'object' && module.exports) {
    module.exports = createNavV3;
    module.exports.createNavV3 = createNavV3;
  } else {
    root.createNavV3 = createNavV3;
    root.FoglampNavV3 = { createNavV3: createNavV3, version: '3.0.0' };
  }
}(this, function () {
  'use strict';

  /* ---------- 常量 ---------- */
  var RUN_SPEED = 170;         // 平地全速 px/s
  var WALK_SPEED = 110;        // 步行 / 坡道强制步行 px/s
  var DT_DEFAULT = 1 / 60;     // 未传 dt 时的兜底步长
  var CLIMB_SEC = 0.5;         // stairs/slope/ladder 过渡时长（契约 §1.4）
  var HIDDEN_MARGIN = 30;      // 暗道入口热区半宽 px
  var SLOPE_GAIT_LIMIT = 0.45; // 坡度 > 0.45 强制 gait='walk'
  var DEADZONE = 0.05;         // 摇杆死区
  var RUN_AXIS = 0.85;         // |axis| ≥ 此值且非坡道 → run
  var CAM_EASE_SEC = 0.2;      // 摄像机 y 跟随当前层缓动（契约 §2）
  var OCC_EASE_SEC = 0.25;     // 暗道遮挡 alpha 缓动
  var OCC_SHOWN = 1;           // 前景遮挡常态 alpha
  var OCC_FADED = 0.35;        // 进入暗道后遮挡 alpha（契约 §1.5）
  var SIM_STEP = 1 / 60;       // walkSimulate 固定步长（确定性）
  var SIM_MAX_STEPS = 8000;    // 单腿步数上限
  var SIM_MAX_LEGS = 8;        // 跨层换腿上限

  /* ---------- 纯数学工具 ---------- */
  function clamp(v, lo, hi) { return v < lo ? lo : (v > hi ? hi : v); }

  function groundYOf(route, x) {
    var pts = route.groundPoints, i, a, b;
    if (!pts || pts.length === 0) return 0;
    if (pts.length === 1) return pts[0][1];
    if (x <= pts[0][0]) return pts[0][1];
    if (x >= pts[pts.length - 1][0]) return pts[pts.length - 1][1];
    for (i = 0; i < pts.length - 1; i++) {
      a = pts[i]; b = pts[i + 1];
      if (x >= a[0] && x <= b[0]) {
        if (b[0] === a[0]) return b[1];
        return a[1] + (x - a[0]) / (b[0] - a[0]) * (b[1] - a[1]);
      }
    }
    return pts[pts.length - 1][1];
  }

  function slopeAt(route, x) {
    var pts = route.groundPoints, i, a, b, dx;
    if (!pts || pts.length < 2) return 0;
    if (x <= pts[0][0]) { a = pts[0]; b = pts[1]; }
    else if (x >= pts[pts.length - 1][0]) { a = pts[pts.length - 2]; b = pts[pts.length - 1]; }
    else {
      for (i = 0; i < pts.length - 1; i++) {
        a = pts[i]; b = pts[i + 1];
        if (x >= a[0] && x <= b[0]) break;
      }
    }
    dx = b[0] - a[0];
    if (dx < 1e-6) return 0;
    return Math.abs((b[1] - a[1]) / dx);
  }

  /* ============================================================
   * createNavV3(topology, hooks, opts?) -> NavSession
   * hooks: { onExit(toMap,toSpawn), onLevelChange(toRoute,x),
   *          onHiddenEnter(id), onHiddenExit(id), onDiscovery(id),
   *          onLockedExit(exit) }
   * opts:  { flags: {...} }  存档 flag 初始值（requiresFlag / 暗道发现标记）
   * ============================================================ */
  function createNavV3(topology, hooks, opts) {
    hooks = hooks || {};
    opts = opts || {};

    var walkSpeed = typeof opts.walkSpeed === 'number' ? opts.walkSpeed : WALK_SPEED;
    var runSpeed = typeof opts.runSpeed === 'number' ? opts.runSpeed : RUN_SPEED;
    var useVerticalIntent = !!opts.useVerticalIntent;

    var flags = {};
    var fk;
    if (opts.flags) {
      for (fk in opts.flags) {
        if (opts.flags.hasOwnProperty(fk)) flags[fk] = opts.flags[fk];
      }
    }

    /* ---------- 拓扑索引（只读，不改动传入对象） ---------- */
    var idx = {};          // mapId -> { map, routes[], routesById{}, exitsAll[], hiddenPaths[] }
    var zonesById = {};
    var zi, mi, ri, hi, ei;
    var zoneList = topology && topology.zones ? topology.zones : [];
    for (zi = 0; zi < zoneList.length; zi++) {
      var zone = zoneList[zi];
      zonesById[zone.id] = zone;
      var maps = zone.maps || [];
      for (mi = 0; mi < maps.length; mi++) {
        var m = maps[mi];
        var rec = { map: m, routes: [], routesById: {}, exitsAll: [], hiddenPaths: m.hiddenPaths || [] };
        var gr = m.groundRoutes || [];
        for (ri = 0; ri < gr.length; ri++) {
          rec.routes.push(gr[ri]);
          rec.routesById[gr[ri].id] = gr[ri];
        }
        var mex = m.exits || [];
        for (ei = 0; ei < mex.length; ei++) rec.exitsAll.push(mex[ei]);
        var hps = m.hiddenPaths || [];
        for (hi = 0; hi < hps.length; hi++) {
          var hp = hps[hi];
          if (hp.route) rec.routesById[hp.route.id] = hp.route; // 暗道层并入 route 表
          var hex = hp.exits || [];
          for (ei = 0; ei < hex.length; ei++) rec.exitsAll.push(hex[ei]);
        }
        if (!rec.routes.length) rec.routes.push({ id: '_default', groundPoints: [[0, 780]] });
        idx[m.id] = rec;
      }
    }

    /* ---------- 会话状态 ---------- */
    var S = {
      mapId: null, routeId: null,
      x: 0, y: 0, dir: 1,
      gait: 'idle', speed: 0, axis: 0, vAxis: 0,
      camY: 0,
      occluderAlpha: OCC_SHOWN, occTarget: OCC_SHOWN,
      hiddenActive: null,   // 当前所在 HiddenPath 对象或 null
      pending: null,        // { exit, t, dur } 过渡计时（时间由 update 累积）
      time: 0
    };
    var armed = {};        // exitId -> 热区武装（进入触发一次，离开热区重新武装）
    var hiddenArmed = {};  // hiddenPathId -> 入口武装
    var discovered = {};   // hiddenPathId -> 会话级发现标记（onDiscovery 只发一次）

    function resolveSpawn(mapId, spawnId) {
      var sps = (topology && topology.spawnPoints) || {};
      if (spawnId && sps[spawnId] && sps[spawnId].map === mapId) return sps[spawnId];
      var key;
      for (key in sps) {
        if (sps.hasOwnProperty(key) && sps[key].map === mapId) return sps[key];
      }
      return null;
    }

    function internalLoad(mapId, spawnId) {
      var rec = idx[mapId];
      if (!rec) throw new Error('[nav_v3] loadMap: 未知地图 ' + mapId);
      var sp = resolveSpawn(mapId, spawnId);
      var routeId = (sp && rec.routesById[sp.route]) ? sp.route : rec.routes[0].id;
      var route = rec.routesById[routeId];
      S.mapId = mapId;
      S.routeId = routeId;
      S.x = sp ? sp.x : 80;
      S.dir = sp ? (sp.facing >= 0 ? 1 : -1) : 1;
      S.y = groundYOf(route, S.x);
      S.gait = 'idle';
      S.speed = 0;
      S.camY = route.yBase;
      S.hiddenActive = null;
      S.pending = null;
      S.occTarget = OCC_SHOWN;
      S.occluderAlpha = OCC_SHOWN;
      armed = {};
      hiddenArmed = {};
      var i;
      for (i = 0; i < rec.exitsAll.length; i++) armed[mapId + '|' + rec.exitsAll[i].id] = true;
      for (i = 0; i < rec.hiddenPaths.length; i++) hiddenArmed[mapId + '|' + rec.hiddenPaths[i].id] = true;
    }

    /* ---------- 缓动 ---------- */
    function easeCam(dt) {
      var rec = idx[S.mapId];
      if (!rec) return;
      var route = rec.routesById[S.routeId];
      if (!route) return;
      var k = Math.min(1, dt / CAM_EASE_SEC);
      S.camY += (route.yBase - S.camY) * k;
    }
    function easeOccluder(dt) {
      var k = Math.min(1, dt / OCC_EASE_SEC);
      S.occluderAlpha += (S.occTarget - S.occluderAlpha) * k;
    }

    /* ---------- 移动：x 沿折线推进，y 线性插值，坡度强制步行 ---------- */
    function moveStep(dt) {
      var rec = idx[S.mapId];
      if (!rec) return;
      var route = rec.routesById[S.routeId];
      var pts = route.groundPoints;
      var a = S.axis;
      if (Math.abs(a) <= DEADZONE) {
        S.gait = 'idle';
        S.speed = 0;
        S.y = groundYOf(route, S.x);
        return;
      }
      S.dir = a > 0 ? 1 : -1;
      var slope = slopeAt(route, S.x);
      var gait = slope > SLOPE_GAIT_LIMIT ? 'walk' : (Math.abs(a) >= RUN_AXIS ? 'run' : 'walk');
      var spd = gait === 'run' ? runSpeed : walkSpeed;
      S.gait = gait;
      S.speed = spd;
      S.x = clamp(S.x + a * spd * dt, pts[0][0], pts[pts.length - 1][0]);
      S.y = groundYOf(route, S.x);
    }

    function isMidRouteVerticalExit(ex) {
      if (!ex || !ex.toRoute || (ex.side !== 'up' && ex.side !== 'down')) return false;
      var rec = idx[S.mapId];
      var route = rec ? rec.routesById[ex.route] : null;
      if (!route || !route.groundPoints || route.groundPoints.length < 2) return false;
      var minX = route.groundPoints[0][0];
      var maxX = route.groundPoints[route.groundPoints.length - 1][0];
      return (ex.pos[0] - minX) > 40 && (maxX - ex.pos[0]) > 40;
    }

    function disarmOverlappingOnRoute(mapId, routeId, xPos) {
      var rec = idx[mapId];
      if (!rec) return;
      var i, ex2, m2;
      for (i = 0; i < rec.exitsAll.length; i++) {
        ex2 = rec.exitsAll[i];
        if (ex2.route !== routeId) continue;
        m2 = typeof ex2.triggerMargin === 'number' ? ex2.triggerMargin : 30;
        if (Math.abs(xPos - ex2.pos[0]) <= m2) armed[mapId + '|' + ex2.id] = false;
      }
      for (i = 0; i < rec.hiddenPaths.length; i++) {
        var hp2 = rec.hiddenPaths[i];
        if (hp2.entry.route === routeId && Math.abs(xPos - hp2.entry.x) <= HIDDEN_MARGIN) {
          hiddenArmed[mapId + '|' + hp2.id] = false;
        }
      }
    }

    /* ---------- 出口意图判定（契约 §1.4：一切出口零确认点击） ---------- */
    function exitIntentOK(ex) {
      var a = S.axis;
      // 支路与岔门必须有明确意图。路端的换层楼梯可按上下，横行不会被拽回旧层。
      if (opts.optionalPaths && ex.toMap && ex.kind === 'door') {
        var road = idx[S.mapId].routesById[ex.route].groundPoints;
        if (ex.pos[0] - road[0][0] > 80 && road[road.length - 1][0] - ex.pos[0] > 80) return S.vAxis < -0.25;
        return ex.side === 'left' ? a < -DEADZONE : a > DEADZONE;
      }
      if (useVerticalIntent && (isMidRouteVerticalExit(ex) ||
          (opts.optionalPaths && !S.hiddenActive && ex.toRoute && (ex.side === 'up' || ex.side === 'down')))) {
        if (ex.side === 'up') return S.vAxis < -0.25;
        if (ex.side === 'down') return S.vAxis > 0.25;
      }
      if (Math.abs(a) <= DEADZONE) return false; // 必须处于“走入”状态
      if (ex.kind === 'edge') {
        var sd = ex.side === 'left' ? -1 : 1;
        return S.dir === sd && a * sd > 0;       // 越界方向须与 side 一致
      }
      if (ex.kind === 'stairs' || ex.kind === 'slope' || ex.kind === 'ladder') {
        if (ex.side === 'left') return S.dir === -1;
        if (ex.side === 'right') return S.dir === 1;
        return true;                              // up/down 换层：行进中即视为朝向
      }
      return true;                                // door/hatch/boat：进入热区（身体越线）即触发
    }

    function scanExits(ev) {
      var rec = idx[S.mapId];
      if (!rec) return;
      var list = rec.exitsAll;
      for (var i = 0; i < list.length; i++) {
        var ex = list[i];
        if (ex.route !== S.routeId) continue;     // 只扫描当前 route 的出口（back/main 天然隔离）
        var key = S.mapId + '|' + ex.id;
        var margin = typeof ex.triggerMargin === 'number' ? ex.triggerMargin : 30;
        var inBand = Math.abs(S.x - ex.pos[0]) <= margin;
        if (!inBand) { armed[key] = true; continue; }
        if (!armed[key]) continue;                // 触发一次后须离开热区重新武装
        if (!exitIntentOK(ex)) continue;
        armed[key] = false;
        if (ex.requiresFlag && !flags[ex.requiresFlag]) {
          // locked：无 flag 不传送，仅提示
          ev.push({
            type: 'locked', exitId: ex.id, kind: ex.kind, side: ex.side || null,
            requiresFlag: ex.requiresFlag, lockedHint: ex.lockedHint || null
          });
          if (hooks.onLockedExit) hooks.onLockedExit(ex);
          continue;
        }
        startTransition(ex, ev);
        return;                                   // 每帧至多一个过渡
      }
    }

    function startTransition(ex, ev) {
      var dur = (ex.kind === 'stairs' || ex.kind === 'slope' || ex.kind === 'ladder') ? CLIMB_SEC : 0;
      if (dur > 0) {
        S.pending = { exit: ex, t: 0, dur: dur };
        S.gait = 'walk';
        S.speed = 0;
      } else {
        applyTransition(ex, ev);
      }
    }

    function finishPending(ev) {
      var ex = S.pending.exit;
      S.pending = null;
      applyTransition(ex, ev);
    }

    function applyTransition(ex, ev) {
      var rec = idx[S.mapId];
      if (ex.toRoute && rec && rec.routesById[ex.toRoute]) {
        var hp = S.hiddenActive;
        if (hp && ex.toRoute !== hp.route.id) leaveHidden(ev); // 从暗道层回到明层
        S.routeId = ex.toRoute;
        S.x = ex.pos[0];
        S.y = groundYOf(rec.routesById[ex.toRoute], S.x);
        disarmOverlappingOnRoute(S.mapId, S.routeId, S.x); // 防止同 x 上下楼梯乒乓回弹
        ev.push({
          type: 'levelChange', exitId: ex.id, kind: ex.kind, anim: ex.anim || null,
          toRoute: ex.toRoute, x: S.x, y: S.y
        });
        if (hooks.onLevelChange) hooks.onLevelChange(ex.toRoute, S.x);
      } else if (ex.toMap) {
        applyExit(ex, ev);
      }
    }

    function applyExit(ex, ev) {
      if (S.hiddenActive) leaveHidden(ev);
      ev.push({
        type: 'exit', exitId: ex.id, kind: ex.kind, side: ex.side || null,
        anim: ex.anim || null, toMap: ex.toMap, toSpawn: ex.toSpawn || null, fromMap: S.mapId
      });
      if (hooks.onExit) hooks.onExit(ex.toMap, ex.toSpawn || null);
      if (idx[ex.toMap]) internalLoad(ex.toMap, ex.toSpawn || null); // 目标图在拓扑内 → 零点击自动过图
    }

    function leaveHidden(ev) {
      var hp = S.hiddenActive;
      if (!hp) return;
      S.hiddenActive = null;
      S.occTarget = OCC_SHOWN;
      ev.push({ type: 'hiddenExit', id: hp.id });
      if (hooks.onHiddenExit) hooks.onHiddenExit(hp.id);
    }

    /* ---------- 暗道：cue 常驻，走入 entry 热区 → occluder alpha 0.35 + 切层 ---------- */
    function scanHidden(ev, requestedId) {
      var rec = idx[S.mapId];
      if (!rec) return;
      for (var i = 0; i < rec.hiddenPaths.length; i++) {
        if (S.hiddenActive) break;
        var hp = rec.hiddenPaths[i];
        var key = S.mapId + '|' + hp.id;
        var onEntry = S.routeId === hp.entry.route && Math.abs(S.x - hp.entry.x) <= HIDDEN_MARGIN;
        if (!onEntry) { hiddenArmed[key] = true; continue; }
        if (requestedId && requestedId !== hp.id) continue;
        if (!requestedId) {
          if (!hiddenArmed[key]) continue;
          if (opts.optionalPaths ? S.vAxis > -0.35 : Math.abs(S.axis) <= DEADZONE) continue;
        }
        S.x = hp.entry.x;
        hiddenArmed[key] = false;
        S.hiddenActive = hp;
        S.routeId = hp.route.id;
        S.y = groundYOf(rec.routesById[hp.route.id], S.x);
        S.occTarget = OCC_FADED;
        if (!discovered[hp.id] && !flags[hp.flag]) {
          discovered[hp.id] = true;
          flags[hp.flag] = true;                    // 发现标记写入会话 flag（探索度依据）
          ev.push({ type: 'discovery', id: hp.id, flag: hp.flag });
          if (hooks.onDiscovery) hooks.onDiscovery(hp.id);
        }
        ev.push({ type: 'hiddenEnter', id: hp.id, occluder: hp.occluder || null });
        if (hooks.onHiddenEnter) hooks.onHiddenEnter(hp.id);
      }
    }

    /* ---------- 主循环 ---------- */
    function navUpdate(dt, input) {
      if (typeof input === 'number') navSetAxis(input);
      if (typeof dt !== 'number' || !(dt > 0)) dt = DT_DEFAULT;
      S.time += dt;
      var ev = [];
      if (S.pending) {
        S.pending.t += dt;
        S.gait = 'walk';
        S.speed = 0;
        easeCam(dt);
        if (S.pending.t >= S.pending.dur) finishPending(ev);
        return ev;
      }
      moveStep(dt);
      scanExits(ev);
      if (!S.pending) scanHidden(ev);
      easeCam(dt);
      easeOccluder(dt);
      return ev;
    }

    function navSetAxis(a) {
      var n = Number(a);
      S.axis = isNaN(n) ? 0 : clamp(n, -1, 1);
    }

    function navSetVerticalAxis(a) {
      var n = Number(a);
      S.vAxis = isNaN(n) ? 0 : clamp(n, -1, 1);
    }

    /* ---------- walkSimulate：确定性走位模拟（供 D 验证可达性） ---------- */
    function walkSimulate(mapId, spawnId, exitId) {
      var rec = idx[mapId];
      if (!rec) return { ok: false, reason: 'map_not_found', path: [] };
      var sp = resolveSpawn(mapId, spawnId);
      var spawnRoute = (sp && rec.routesById[sp.route]) ? sp.route : rec.routes[0].id;
      var x0 = sp ? sp.x : 80;
      var exit = null, i, e2, key;
      for (i = 0; i < rec.exitsAll.length; i++) {
        if (rec.exitsAll[i].id === exitId) { exit = rec.exitsAll[i]; break; }
      }
      if (!exit) return { ok: false, reason: 'exit_not_found', path: [] };
      if (exit.requiresFlag && !flags[exit.requiresFlag]) return { ok: false, reason: 'locked', path: [] };

      /* 路线级邻接：toRoute 出口 + 暗道入口（Locked 出口视为不可通行）
       * 邻接条目即“换腿”对象：{ toRoute, pos, triggerMargin, hidden } */
      var adj = {};
      for (i = 0; i < rec.exitsAll.length; i++) {
        e2 = rec.exitsAll[i];
        if (!e2.toRoute || !rec.routesById[e2.toRoute]) continue;
        if (e2.requiresFlag && !flags[e2.requiresFlag]) continue;
        if (!adj[e2.route]) adj[e2.route] = [];
        adj[e2.route].push({ toRoute: e2.toRoute, pos: e2.pos, triggerMargin: e2.triggerMargin, hidden: false });
      }
      var hpi, hp;
      for (hpi = 0; hpi < rec.hiddenPaths.length; hpi++) {
        hp = rec.hiddenPaths[hpi];
        if (!adj[hp.entry.route]) adj[hp.entry.route] = [];
        adj[hp.entry.route].push({
          toRoute: hp.route.id, hidden: true,
          pos: [hp.entry.x, 0], triggerMargin: HIDDEN_MARGIN
        });
      }
      /* BFS（按邻接表顺序，确定性） */
      var prev = {}, visited = {}, queue = [spawnRoute];
      visited[spawnRoute] = true;
      var qi, cur, nbs, nb;
      while (queue.length > 0) {
        cur = queue.shift();
        nbs = adj[cur] || [];
        for (qi = 0; qi < nbs.length; qi++) {
          nb = nbs[qi];
          if (visited[nb.toRoute]) continue;
          visited[nb.toRoute] = true;
          prev[nb.toRoute] = { from: cur, leg: nb };
          queue.push(nb.toRoute);
        }
      }
      var targetRoute = exit.route;
      if (!visited[targetRoute]) return { ok: false, reason: 'unreachable', path: [] };
      var legs = [];
      var r = targetRoute;
      while (r !== spawnRoute) {
        legs.unshift(prev[r].leg);
        r = prev[r].from;
      }
      if (legs.length > SIM_MAX_LEGS) return { ok: false, reason: 'too_many_legs', path: [] };

      /* 逐腿模拟（与实时移动同速规则） */
      var path = [[x0, groundYOf(rec.routesById[spawnRoute], x0)]];
      var routeId = spawnRoute, x = x0, li, leg, route, dirTo, slope, spd, steps, targetX, margin, isFinal;
      var lo, hiX;
      for (li = 0; li <= legs.length; li++) {
        isFinal = li === legs.length;
        leg = isFinal ? exit : legs[li];
        route = rec.routesById[routeId];
        lo = route.groundPoints[0][0];
        hiX = route.groundPoints[route.groundPoints.length - 1][0];
        targetX = leg.pos[0];
        margin = typeof leg.triggerMargin === 'number' ? leg.triggerMargin : 30;
        if (targetX < lo - 1e-6 || targetX > hiX + 1e-6) return { ok: false, reason: 'exit_out_of_route', path: path };
        steps = 0;
        while (Math.abs(x - targetX) > margin && steps < SIM_MAX_STEPS) {
          dirTo = targetX > x ? 1 : -1;
          slope = slopeAt(route, x);
          spd = slope > SLOPE_GAIT_LIMIT ? WALK_SPEED : RUN_SPEED;
          x = clamp(x + dirTo * spd * SIM_STEP, lo, hiX);
          steps++;
          if (steps % 2 === 0 || Math.abs(x - targetX) <= margin) path.push([x, groundYOf(route, x)]);
        }
        if (Math.abs(x - targetX) > margin) return { ok: false, reason: 'stuck', path: path };
        path.push([x, groundYOf(route, x)]);
        if (!isFinal) {
          routeId = leg.toRoute;
          x = leg.pos[0];
          path.push([x, groundYOf(rec.routesById[routeId], x)]);
        }
      }
      return { ok: true, path: path };
    }

    /* ---------- resolveGraph：纯函数（供 C 世界地图 / D 验收） ---------- */
    function resolveGraph() {
      var maps = [], edgeList = [], seen = {};
      var z, m2, rec, i, ex, me, k;
      for (z = 0; z < zoneList.length; z++) {
        var zmaps = zoneList[z].maps || [];
        for (mi = 0; mi < zmaps.length; mi++) {
          m2 = zmaps[mi];
          rec = idx[m2.id];
          me = { id: m2.id, zoneId: m2.zoneId, exits: [] };
          for (i = 0; i < rec.exitsAll.length; i++) {
            ex = rec.exitsAll[i];
            me.exits.push({
              id: ex.id, kind: ex.kind, side: ex.side || null,
              toMap: ex.toMap || null, toRoute: ex.toRoute || null
            });
            if (ex.toMap) { // 跨图有向边（含暗道层出口；目标图暂缺亦记录，供路网完整性核对）
              k = m2.id + '>' + ex.toMap + '>' + ex.kind;
              if (!seen[k]) { seen[k] = true; edgeList.push([m2.id, ex.toMap, ex.kind]); }
            }
          }
          maps.push(me);
        }
      }
      return { maps: maps, edgeList: edgeList };
    }

    /* ---------- NavSession ---------- */
    var nav = {
      version: 'foglamp.natural_map.v3',

      loadMap: function (mapId, spawnId) {
        internalLoad(mapId, spawnId);
        return true;
      },

      state: function () {
        var rec = idx[S.mapId];
        return {
          mapId: S.mapId,
          zoneId: rec ? rec.map.zoneId : null,
          routeId: S.routeId,
          x: S.x,
          y: S.y,
          dir: S.dir,
          gait: S.gait,
          speed: S.speed,
          camY: S.camY,
          occluderAlpha: S.occluderAlpha,
          hiddenActive: S.hiddenActive ? S.hiddenActive.id : null,
          time: S.time
        };
      },

      setInputAxis: navSetAxis,

      setVerticalAxis: navSetVerticalAxis,

      setPosition: function (routeId, xPos, dir) {
        var rec = idx[S.mapId];
        if (!rec) return false;
        var useRouteId = (routeId && rec.routesById[routeId]) ? routeId : rec.routes[0].id;
        var rt = rec.routesById[useRouteId];
        var pts = rt.groundPoints;
        S.routeId = useRouteId;
        S.x = clamp(typeof xPos === 'number' ? xPos : pts[0][0], pts[0][0], pts[pts.length - 1][0]);
        S.y = groundYOf(rt, S.x);
        if (typeof dir === 'number' && dir !== 0) S.dir = dir < 0 ? -1 : 1;
        S.camY = rt.yBase;
        S.pending = null;
        S.gait = 'idle';
        S.speed = 0;
        var foundHp = null;
        for (var hi2 = 0; hi2 < rec.hiddenPaths.length; hi2++) {
          if (rec.hiddenPaths[hi2].route && rec.hiddenPaths[hi2].route.id === useRouteId) { foundHp = rec.hiddenPaths[hi2]; break; }
        }
        S.hiddenActive = foundHp;
        S.occTarget = foundHp ? OCC_FADED : OCC_SHOWN;
        S.occluderAlpha = S.occTarget;
        disarmOverlappingOnRoute(S.mapId, S.routeId, S.x);
        return true;
      },

      enterHidden: function (id) {
        var events = [];
        if (id && !S.pending && !S.hiddenActive) scanHidden(events, id);
        return events;
      },

      triggerExitById: function (exitId) {
        var rec = idx[S.mapId];
        if (!rec || S.pending) return [];
        var ex = null;
        for (var ei2 = 0; ei2 < rec.exitsAll.length; ei2++) {
          if (rec.exitsAll[ei2].id === exitId) { ex = rec.exitsAll[ei2]; break; }
        }
        if (!ex) return [];
        if (opts.optionalPaths && (S.routeId !== ex.route || Math.abs(S.x - ex.pos[0]) > 135)) return [];
        var ev = [];
        if (ex.requiresFlag && !flags[ex.requiresFlag]) {
          ev.push({
            type: 'locked', exitId: ex.id, kind: ex.kind, side: ex.side || null,
            requiresFlag: ex.requiresFlag, lockedHint: ex.lockedHint || null
          });
          if (hooks.onLockedExit) hooks.onLockedExit(ex);
          return ev;
        }
        applyTransition(ex, ev);
        return ev;
      },

      getCurrentRoute: function () {
        var rec = idx[S.mapId];
        return rec ? (rec.routesById[S.routeId] || rec.routes[0]) : null;
      },

      update: navUpdate,

      currentMap: function () {
        var rec = idx[S.mapId];
        return rec ? rec.map : null;
      },

      routeGroundY: function (routeId, x) {
        var rec = idx[S.mapId];
        var r = rec ? rec.routesById[routeId] : null;
        if (!r) throw new Error('[nav_v3] routeGroundY: 当前图无 route ' + routeId);
        return groundYOf(r, x);
      },

      setFlag: function (name, val) { flags[name] = (val === undefined ? true : val); },
      getFlag: function (name) { return !!flags[name]; },
      getFlags: function () {
        var out = {}, k2;
        for (k2 in flags) { if (flags.hasOwnProperty(k2)) out[k2] = flags[k2]; }
        return out;
      },

      resolveGraph: resolveGraph,
      walkSimulate: walkSimulate,

      hiddenOccluderId: function () {
        return S.hiddenActive ? (S.hiddenActive.occluder || null) : null;
      }
    };

    return nav;
  }

  return createNavV3;
}));