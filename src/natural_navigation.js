// 《雾灯图书馆》v1.0 B 组：自然起伏地形、边缘过图、隐藏纵深、三人小队跟随队列与 FEAR 巡逻生态引擎
// 严格兼容 Android WebView 87（无 optional chaining / nullish coalescing / replaceAll / .at()）
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.NaturalNav = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : (typeof window !== 'undefined' ? window : this), function () {
  'use strict';

  function hasKey(obj, key) {
    return obj !== null && typeof obj === 'object' && Object.prototype.hasOwnProperty.call(obj, key);
  }

  function clamp(v, lo, hi) {
    return v < lo ? lo : (v > hi ? hi : v);
  }

  function getZoneDef(topology, zoneId) {
    if (!topology || !topology.zones) return null;
    if (hasKey(topology.zones, zoneId)) return topology.zones[zoneId];
    return topology.zones.street || null;
  }

  function getStageConfig(topology, zoneId, subStage) {
    var z = getZoneDef(topology, zoneId);
    if (!z) return null;
    var stageKey = subStage && subStage !== 'main' ? subStage : 'main';
    if (stageKey !== 'main' && z.subStages && hasKey(z.subStages, stageKey)) {
      return z.subStages[stageKey];
    }
    return z;
  }

  function getLaneConfig(topology, zoneId, lane, subStage) {
    var stage = getStageConfig(topology, zoneId, subStage);
    if (!stage || !stage.lanes) return null;
    var laneKey = lane === 'back' ? 'back' : 'main';
    if (hasKey(stage.lanes, laneKey)) return stage.lanes[laneKey];
    return stage.lanes.main || null;
  }

  // 平滑分段插值（余弦缓动过渡，保持折线节点精准穿过且在桥拱/石阶转折处无生硬折角）
  function sampleGroundCurve(points, x) {
    if (!Array.isArray(points) || points.length === 0) return 770;
    if (points.length === 1) return points[0][1];
    if (x <= points[0][0]) return points[0][1];
    var last = points[points.length - 1];
    if (x >= last[0]) return last[1];
    for (var i = 0; i < points.length - 1; i++) {
      var p0 = points[i];
      var p1 = points[i + 1];
      if (x >= p0[0] && x <= p1[0]) {
        var span = p1[0] - p0[0];
        if (span <= 0) return p0[1];
        var t = (x - p0[0]) / span;
        var smooth = 0.5 - 0.5 * Math.cos(t * Math.PI);
        return p0[1] + (p1[1] - p0[1]) * smooth;
      }
    }
    return last[1];
  }

  function getGroundY(topology, zoneId, lane, x, subStage) {
    var cfg = getLaneConfig(topology, zoneId, lane, subStage);
    if (!cfg) return 770;
    return sampleGroundCurve(cfg.groundPoints, x);
  }

  function getGroundSlope(topology, zoneId, lane, x, subStage) {
    var step = 6;
    var y0 = getGroundY(topology, zoneId, lane, x - step, subStage);
    var y1 = getGroundY(topology, zoneId, lane, x + step, subStage);
    return (y1 - y0) / (step * 2);
  }

  function getStageEdgeExits(topology, zoneId, subStage) {
    var stage = getStageConfig(topology, zoneId, subStage);
    return (stage && Array.isArray(stage.edgeExits)) ? stage.edgeExits : [];
  }

  function getStageDoorways(topology, zoneId, subStage) {
    var stage = getStageConfig(topology, zoneId, subStage);
    return (stage && Array.isArray(stage.doorways)) ? stage.doorways : [];
  }

  function getStageSecretPaths(topology, zoneId, subStage) {
    var z = getZoneDef(topology, zoneId);
    if (!z || !Array.isArray(z.secretPaths)) return [];
    var stageKey = subStage && subStage !== 'main' ? subStage : 'main';
    var out = [];
    for (var i = 0; i < z.secretPaths.length; i++) {
      var sp = z.secretPaths[i];
      var spStage = sp.subStage || 'main';
      if (spStage === stageKey) out.push(sp);
    }
    return out;
  }

  function checkEdgeExit(topology, zoneId, lane, x, moveDir, subStage, cooldownSec) {
    if (lane !== 'main') return null;
    if (typeof cooldownSec === 'number' && cooldownSec > 0) return null;
    var exits = getStageEdgeExits(topology, zoneId, subStage);
    for (var i = 0; i < exits.length; i++) {
      var ex = exits[i];
      var margin = typeof ex.triggerMargin === 'number' ? ex.triggerMargin : 32;
      if (ex.side === 'left' && moveDir < 0 && x <= ex.x + margin) {
        return ex;
      }
      if (ex.side === 'right' && moveDir > 0 && x >= ex.x - margin) {
        return ex;
      }
    }
    return null;
  }

  function findNearbyDoorway(topology, zoneId, lane, x, subStage, radius) {
    var lim = typeof radius === 'number' ? radius : 86;
    var doors = getStageDoorways(topology, zoneId, subStage);
    var best = null;
    var bestD = lim + 1;
    for (var i = 0; i < doors.length; i++) {
      var d = doors[i];
      var dLane = d.lane || 'main';
      if (dLane !== lane) continue;
      var dist = Math.abs(d.x - x);
      if (dist <= lim && dist < bestD) {
        bestD = dist;
        best = d;
      }
    }
    return best;
  }

  function findNearbySecretPath(topology, zoneId, lane, x, subStage, radius) {
    var lim = typeof radius === 'number' ? radius : 78;
    var paths = getStageSecretPaths(topology, zoneId, subStage);
    var best = null;
    var bestD = lim + 1;
    for (var i = 0; i < paths.length; i++) {
      var sp = paths[i];
      if (lane === sp.fromLane) {
        var dEntry = Math.abs(sp.entryX - x);
        var dExit = Math.abs(sp.exitX - x);
        if (dEntry <= lim && dEntry < bestD) {
          bestD = dEntry;
          best = { path: sp, mode: 'enter', anchorX: sp.entryX, targetLane: sp.toLane };
        }
        if (dExit <= lim && dExit < bestD) {
          bestD = dExit;
          best = { path: sp, mode: 'enter_reverse', anchorX: sp.exitX, targetLane: sp.toLane };
        }
      } else if (lane === sp.toLane) {
        var dBackEntry = Math.abs(sp.entryX - x);
        var dBackExit = Math.abs(sp.exitX - x);
        if (dBackEntry <= lim && dBackEntry < bestD) {
          bestD = dBackEntry;
          best = { path: sp, mode: 'exit_entry', anchorX: sp.entryX, targetLane: sp.fromLane };
        }
        if (dBackExit <= lim && dBackExit < bestD) {
          bestD = dBackExit;
          best = { path: sp, mode: 'exit', anchorX: sp.exitX, targetLane: sp.fromLane };
        }
      }
    }
    return best;
  }

  // 前后景深平滑切换插值（供探索渲染在 main ⇄ back 过渡期间缩放角色比例与纵深高度）
  function computeLaneTransition(topology, zoneId, fromLane, toLane, x, progress, subStage) {
    var u = clamp(typeof progress === 'number' ? progress : 1, 0, 1);
    var smooth = u * u * (3 - 2 * u);
    var cfgA = getLaneConfig(topology, zoneId, fromLane, subStage) || { scale: 0.61, tint: 'rgba(0,0,0,0)' };
    var cfgB = getLaneConfig(topology, zoneId, toLane, subStage) || { scale: 0.46, tint: 'rgba(12,20,38,0.22)' };
    var yA = getGroundY(topology, zoneId, fromLane, x, subStage);
    var yB = getGroundY(topology, zoneId, toLane, x, subStage);
    return {
      lane: smooth < 0.5 ? fromLane : toLane,
      x: x,
      y: yA + (yB - yA) * smooth,
      scale: cfgA.scale + (cfgB.scale - cfgA.scale) * smooth,
      tint: smooth < 0.5 ? cfgA.tint : cfgB.tint,
      progress: u
    };
  }

  // === 《另一个伊甸》三人小队跟随队列（PartyTrain） ===
  // 采用按累计路程采样的环形轨迹缓冲（breadcrumb ring buffer）
  // 急停 / 失焦后直接锁稳，确保 Δx === 0 零漂移、零鬼畜抖动
  function createPartyTrain(topology, opts) {
    opts = opts || {};
    var defaults = (topology && topology.partyTrainDefaults) ? topology.partyTrainDefaults : {};
    var offsets = Array.isArray(opts.offsets) ? opts.offsets.slice() : (Array.isArray(defaults.offsets) ? defaults.offsets.slice() : [-78, -148]);
    var sampleStep = typeof opts.sampleStepPx === 'number' ? opts.sampleStepPx : (defaults.sampleStepPx || 4);
    var maxHistory = typeof opts.maxHistoryPoints === 'number' ? opts.maxHistoryPoints : (defaults.maxHistoryPoints || 180);

    var state = {
      zoneId: opts.zoneId || 'street',
      subStage: opts.subStage || 'main',
      leaderRole: opts.leaderRole || 'lantern',
      companions: Array.isArray(opts.companions) ? opts.companions.slice(0, 2) : ['painter', 'clockmaker'],
      leader: { x: 0, y: 0, lane: 'main', dir: 1, speed: 0, sprinting: false },
      cumDist: 0,
      lastSampleDist: 0,
      history: [],
      members: [],
      detached: {},
      lockedStop: false
    };

    function buildMembers(x, lane, dir, subStage) {
      var laneCfg = getLaneConfig(topology, state.zoneId, lane, subStage);
      var minX = laneCfg ? laneCfg.minX : 100;
      var maxX = laneCfg ? laneCfg.maxX : 1600;
      var scale = laneCfg ? laneCfg.scale : 0.61;
      state.members = [];
      for (var i = 0; i < state.companions.length; i++) {
        var off = offsets[i] || -(78 * (i + 1));
        var mx = clamp(x + dir * off, minX, maxX);
        var my = getGroundY(topology, state.zoneId, lane, mx, subStage);
        state.members.push({
          roleId: state.companions[i],
          offsetPx: Math.abs(off),
          x: mx,
          y: my,
          lane: lane,
          subStage: subStage,
          dir: dir,
          speed: 0,
          sprinting: false,
          scale: scale,
          settled: true
        });
      }
    }

    function seedHistory(x, lane, dir, subStage) {
      state.history = [];
      var laneCfg = getLaneConfig(topology, state.zoneId, lane, subStage);
      var minX = laneCfg ? laneCfg.minX : 100;
      var maxX = laneCfg ? laneCfg.maxX : 1600;
      var maxOff = 0;
      for (var oi = 0; oi < offsets.length; oi++) {
        var absO = Math.abs(offsets[oi]);
        if (absO > maxOff) maxOff = absO;
      }
      var seedSpan = maxOff + 24;
      var steps = Math.ceil(seedSpan / sampleStep);
      state.cumDist = seedSpan;
      state.lastSampleDist = seedSpan;
      for (var s = steps; s >= 0; s--) {
        var dBack = s * sampleStep;
        var sx = clamp(x - dir * dBack, minX, maxX);
        var sy = getGroundY(topology, state.zoneId, lane, sx, subStage);
        state.history.push({
          dist: seedSpan - dBack,
          x: sx,
          y: sy,
          lane: lane,
          subStage: subStage,
          dir: dir,
          sprinting: false
        });
      }
    }

    function resetAt(zoneId, x, lane, dir, subStage, roster) {
      state.zoneId = zoneId || state.zoneId;
      state.subStage = subStage || 'main';
      if (roster && roster.leaderRole) state.leaderRole = roster.leaderRole;
      if (roster && Array.isArray(roster.companions)) state.companions = roster.companions.slice(0, 2);
      var useLane = lane === 'back' ? 'back' : 'main';
      var useDir = dir < 0 ? -1 : 1;
      var laneCfg = getLaneConfig(topology, state.zoneId, useLane, state.subStage);
      var cx = laneCfg ? clamp(x, laneCfg.minX, laneCfg.maxX) : x;
      var cy = getGroundY(topology, state.zoneId, useLane, cx, state.subStage);
      state.leader = { x: cx, y: cy, lane: useLane, dir: useDir, speed: 0, sprinting: false };
      state.detached = {};
      state.lockedStop = true;
      seedHistory(cx, useLane, useDir, state.subStage);
      buildMembers(cx, useLane, useDir, state.subStage);
      return getSnapshot();
    }

    function sampleAtDist(targetDist) {
      var h = state.history;
      if (!h.length) return null;
      if (targetDist <= h[0].dist) return h[0];
      var last = h[h.length - 1];
      if (targetDist >= last.dist) return last;
      for (var i = h.length - 2; i >= 0; i--) {
        var a = h[i];
        var b = h[i + 1];
        if (targetDist >= a.dist && targetDist <= b.dist) {
          var span = b.dist - a.dist;
          var u = span > 0 ? (targetDist - a.dist) / span : 0;
          var lane = u < 0.5 ? a.lane : b.lane;
          var sub = u < 0.5 ? a.subStage : b.subStage;
          var ix = a.x + (b.x - a.x) * u;
          var iy = getGroundY(topology, state.zoneId, lane, ix, sub);
          return {
            dist: targetDist,
            x: ix,
            y: iy,
            lane: lane,
            subStage: sub,
            dir: u < 0.5 ? a.dir : b.dir,
            sprinting: b.sprinting
          };
        }
      }
      return last;
    }

    function pushPoint(x, y, lane, subStage, dir, sprinting) {
      state.history.push({
        dist: state.cumDist,
        x: x,
        y: y,
        lane: lane,
        subStage: subStage,
        dir: dir,
        sprinting: !!sprinting
      });
      if (state.history.length > maxHistory) {
        state.history.splice(0, state.history.length - maxHistory);
      }
    }

    function setDetached(roleId, pose) {
      if (!roleId || !pose) return;
      state.detached[roleId] = {
        x: pose.x,
        y: typeof pose.y === 'number' ? pose.y : getGroundY(topology, state.zoneId, pose.lane || 'main', pose.x, pose.subStage || state.subStage),
        lane: pose.lane || 'main',
        subStage: pose.subStage || state.subStage,
        dir: pose.dir < 0 ? -1 : 1
      };
      for (var i = 0; i < state.members.length; i++) {
        var m = state.members[i];
        if (m.roleId === roleId) {
          m.x = state.detached[roleId].x;
          m.y = state.detached[roleId].y;
          m.lane = state.detached[roleId].lane;
          m.dir = state.detached[roleId].dir;
          m.speed = 0;
          m.sprinting = false;
          m.settled = true;
        }
      }
    }

    function reattachAll() {
      state.detached = {};
    }

    function stopImmediately() {
      state.lockedStop = true;
      state.leader.speed = 0;
      state.leader.sprinting = false;
      for (var i = 0; i < state.members.length; i++) {
        state.members[i].speed = 0;
        state.members[i].sprinting = false;
        state.members[i].settled = true;
      }
    }

    function onBlur() {
      stopImmediately();
    }

    function update(dt, leaderInput) {
      var safeDt = clamp(typeof dt === 'number' ? dt : 0.016, 0, 0.05);
      var lx = leaderInput.x;
      var lane = leaderInput.lane === 'back' ? 'back' : 'main';
      var subStage = leaderInput.subStage || state.subStage;
      var dir = leaderInput.dir < 0 ? -1 : 1;
      var ly = getGroundY(topology, state.zoneId, lane, lx, subStage);
      var moveDx = lx - state.leader.x;
      var moveDy = ly - state.leader.y;
      var laneChanged = lane !== state.leader.lane || subStage !== state.subStage;
      var stepDist = Math.sqrt(moveDx * moveDx + moveDy * moveDy);
      var isMoving = stepDist > 0.0001 || (leaderInput.speed && leaderInput.speed > 0.05) || laneChanged;

      state.subStage = subStage;
      state.leader.x = lx;
      state.leader.y = ly;
      state.leader.lane = lane;
      state.leader.dir = dir;
      state.leader.speed = isMoving ? (leaderInput.speed || 0.5) : 0;
      state.leader.sprinting = !!(isMoving && leaderInput.sprinting);

      if (!isMoving) {
        // 主角停步：立即收步锁定，确保之后任意帧 Δx === 0 绝对无漂移抖动
        stopImmediately();
        return getSnapshot();
      }

      state.lockedStop = false;
      if (stepDist > 0 || laneChanged) {
        var added = stepDist > 0 ? stepDist : sampleStep;
        state.cumDist += added;
        if (state.cumDist - state.lastSampleDist >= sampleStep || laneChanged) {
          state.lastSampleDist = state.cumDist;
          pushPoint(lx, ly, lane, subStage, dir, state.leader.sprinting);
        } else if (state.history.length > 0) {
          var tail = state.history[state.history.length - 1];
          tail.dist = state.cumDist;
          tail.x = lx;
          tail.y = ly;
          tail.lane = lane;
          tail.subStage = subStage;
          tail.dir = dir;
          tail.sprinting = state.leader.sprinting;
        }
      }

      for (var i = 0; i < state.members.length; i++) {
        var m = state.members[i];
        if (hasKey(state.detached, m.roleId)) {
          var fix = state.detached[m.roleId];
          m.x = fix.x;
          m.y = fix.y;
          m.lane = fix.lane;
          m.dir = fix.dir;
          m.speed = 0;
          m.sprinting = false;
          m.settled = true;
          continue;
        }
        var target = sampleAtDist(state.cumDist - m.offsetPx);
        if (!target) continue;
        var prevX = m.x;
        var prevY = m.y;
        var blend = 1 - Math.exp(-16 * safeDt);
        var nextX = m.x + (target.x - m.x) * blend;
        if (Math.abs(target.x - nextX) < 0.35) nextX = target.x;
        var nextLane = target.lane;
        var nextSub = target.subStage;
        var nextY = getGroundY(topology, state.zoneId, nextLane, nextX, nextSub);
        var dmx = nextX - prevX;
        var dmy = nextY - prevY;
        var moved = Math.sqrt(dmx * dmx + dmy * dmy);
        var laneCfg = getLaneConfig(topology, state.zoneId, nextLane, nextSub);

        m.x = nextX;
        m.y = nextY;
        m.lane = nextLane;
        m.subStage = nextSub;
        m.scale = laneCfg ? laneCfg.scale : 0.61;
        if (Math.abs(dmx) > 0.15) m.dir = dmx < 0 ? -1 : 1;
        else m.dir = target.dir;
        m.speed = moved > 0.08 ? state.leader.speed : 0;
        m.sprinting = !!(m.speed > 0 && state.leader.sprinting);
        m.settled = moved <= 0.08;
      }
      return getSnapshot();
    }

    function getSnapshot() {
      var list = [];
      for (var i = 0; i < state.members.length; i++) {
        var m = state.members[i];
        list.push({
          roleId: m.roleId,
          offsetPx: m.offsetPx,
          x: m.x,
          y: m.y,
          lane: m.lane,
          subStage: m.subStage,
          dir: m.dir,
          speed: m.speed,
          sprinting: m.sprinting,
          scale: m.scale,
          settled: m.settled,
          detached: hasKey(state.detached, m.roleId)
        });
      }
      return {
        zoneId: state.zoneId,
        subStage: state.subStage,
        leaderRole: state.leaderRole,
        leader: {
          x: state.leader.x,
          y: state.leader.y,
          lane: state.leader.lane,
          dir: state.leader.dir,
          speed: state.leader.speed,
          sprinting: state.leader.sprinting
        },
        members: list,
        lockedStop: state.lockedStop
      };
    }

    resetAt(state.zoneId, typeof opts.startX === 'number' ? opts.startX : 400, opts.startLane || 'main', opts.startDir || 1, state.subStage);

    return {
      resetAt: resetAt,
      update: update,
      stopImmediately: stopImmediately,
      onBlur: onBlur,
      setDetached: setDetached,
      reattachAll: reattachAll,
      getSnapshot: getSnapshot
    };
  }

  // === 可见巡逻怪与《另一个伊甸》FEAR 高危精英生态引擎 ===
  // 硬红线：玩家处于 back 后景暗道时，绝不触发 main 层的任何警戒、追击或碰撞遇敌！
  function createEncounterEcology(topology, zoneId, subStage, defeatedMap) {
    var z = getZoneDef(topology, zoneId);
    var stageKey = subStage && subStage !== 'main' ? subStage : 'main';
    var defeated = defeatedMap || {};
    var actors = [];

    if (z && Array.isArray(z.roamingEncounters)) {
      for (var i = 0; i < z.roamingEncounters.length; i++) {
        var def = z.roamingEncounters[i];
        var dStage = def.subStage || 'main';
        if (dStage !== stageKey) continue;
        var pMin = Math.min(def.patrol[0], def.patrol[1]);
        var pMax = Math.max(def.patrol[0], def.patrol[1]);
        var sx = typeof def.startX === 'number' ? clamp(def.startX, pMin, pMax) : Math.round((pMin + pMax) * 0.5);
        var lane = def.lane || 'main';
        var isDead = !!defeated[def.id];
        actors.push({
          id: def.id,
          name: def.name,
          isFear: !!def.isFear,
          sprite: def.sprite || 'moth',
          lane: lane,
          subStage: dStage,
          patrolMin: pMin,
          patrolMax: pMax,
          x: sx,
          y: getGroundY(topology, zoneId, lane, sx, dStage),
          dir: def.startDir < 0 ? -1 : 1,
          speed: def.speed || 44,
          chaseSpeed: def.chaseSpeed || 76,
          aggroRadius: def.aggroRadius || (def.isFear ? 88 : 66),
          sightRange: def.sightRange || (def.isFear ? 165 : 115),
          turnPauseSec: typeof def.turnPauseSec === 'number' ? def.turnPauseSec : 1.0,
          pauseLeft: 0,
          alertTimer: 0,
          state: isDead ? 'defeated' : 'patrol',
          enemyGroup: Array.isArray(def.enemyGroup) ? def.enemyGroup.slice() : [],
          rewardTier: def.rewardTier || (def.isFear ? 'fear_elite' : 'normal'),
          bypassHint: def.bypassHint || ''
        });
      }
    }

    function markDefeated(id) {
      for (var i = 0; i < actors.length; i++) {
        if (actors[i].id === id) {
          actors[i].state = 'defeated';
        }
      }
    }

    function update(dt, player) {
      var safeDt = clamp(typeof dt === 'number' ? dt : 0.016, 0, 0.05);
      var pLane = (player && player.lane === 'back') ? 'back' : 'main';
      var pSub = (player && player.subStage) ? player.subStage : stageKey;
      var px = player ? player.x : -9999;
      var triggered = null;

      for (var i = 0; i < actors.length; i++) {
        var a = actors[i];
        if (a.state === 'defeated') continue;

        // 严守纵深层隔离：仅在同一 subStage 且同一 lane（如都在 main）时才进行警戒/视野/接触判定！
        var sameLayer = (pSub === a.subStage) && (pLane === a.lane);
        var dx = px - a.x;
        var dist = Math.abs(dx);
        var inFront = (a.dir > 0 && dx >= 0) || (a.dir < 0 && dx <= 0);
        var contactDist = a.isFear ? 46 : 42;
        var seesPlayer = sameLayer && (dist <= a.aggroRadius || (inFront && dist <= a.sightRange));
        var leashMin = a.patrolMin - 110;
        var leashMax = a.patrolMax + 110;

        if (!sameLayer && (a.state === 'alert' || a.state === 'chase')) {
          // 玩家已钻入 back 隐藏暗廊，巡逻强敌立刻失去目标并平滑折返原巡逻段
          a.state = 'return';
          a.alertTimer = 0;
        }

        if (a.state === 'patrol') {
          if (seesPlayer) {
            a.dir = dx < 0 ? -1 : 1;
            if (dist <= contactDist) {
              a.state = 'engaged';
              triggered = buildTrigger(a);
            } else {
              a.state = 'alert';
              a.alertTimer = 0.24;
            }
          } else {
            a.x += a.dir * a.speed * safeDt;
            if (a.x <= a.patrolMin) {
              a.x = a.patrolMin;
              a.state = 'turn_pause';
              a.pauseLeft = a.turnPauseSec;
              a.nextDir = 1;
            } else if (a.x >= a.patrolMax) {
              a.x = a.patrolMax;
              a.state = 'turn_pause';
              a.pauseLeft = a.turnPauseSec;
              a.nextDir = -1;
            }
          }
        } else if (a.state === 'turn_pause') {
          if (seesPlayer) {
            a.dir = dx < 0 ? -1 : 1;
            if (dist <= contactDist) {
              a.state = 'engaged';
              triggered = buildTrigger(a);
            } else {
              a.state = 'alert';
              a.alertTimer = 0.22;
            }
          } else {
            a.pauseLeft -= safeDt;
            if (a.pauseLeft <= 0) {
              a.dir = a.nextDir || -a.dir;
              a.state = 'patrol';
            }
          }
        } else if (a.state === 'alert') {
          if (!sameLayer || dist > a.sightRange + 65) {
            a.state = 'return';
            a.alertTimer = 0;
          } else if (dist <= contactDist) {
            a.state = 'engaged';
            triggered = buildTrigger(a);
          } else {
            a.alertTimer -= safeDt;
            if (a.alertTimer <= 0) {
              a.state = 'chase';
            }
          }
        } else if (a.state === 'chase') {
          if (!sameLayer || px < leashMin || px > leashMax || dist > a.sightRange + 95) {
            a.state = 'return';
          } else {
            a.dir = dx < 0 ? -1 : 1;
            a.x = clamp(a.x + a.dir * a.chaseSpeed * safeDt, leashMin, leashMax);
            if (Math.abs(px - a.x) <= contactDist) {
              a.state = 'engaged';
              triggered = buildTrigger(a);
            }
          }
        } else if (a.state === 'return') {
          var homeX = clamp(a.x, a.patrolMin, a.patrolMax);
          if (Math.abs(homeX - a.x) <= 2) {
            a.x = homeX;
            a.state = 'patrol';
          } else {
            var rDir = homeX < a.x ? -1 : 1;
            a.dir = rDir;
            a.x += rDir * a.speed * safeDt;
          }
        }

        a.y = getGroundY(topology, zoneId, a.lane, a.x, a.subStage);
      }

      return {
        actors: getActors(),
        triggered: triggered
      };
    }

    function buildTrigger(a) {
      return {
        encounterId: a.id,
        name: a.name,
        isFear: a.isFear,
        enemyGroup: a.enemyGroup.slice(),
        rewardTier: a.rewardTier,
        lane: a.lane,
        x: a.x
      };
    }

    function engageManually(id, player) {
      var pLane = (player && player.lane === 'back') ? 'back' : 'main';
      for (var i = 0; i < actors.length; i++) {
        var a = actors[i];
        if (a.id === id && a.state !== 'defeated' && a.lane === pLane) {
          a.state = 'engaged';
          return buildTrigger(a);
        }
      }
      return null;
    }

    function getActors() {
      var list = [];
      for (var i = 0; i < actors.length; i++) {
        var a = actors[i];
        list.push({
          id: a.id,
          name: a.name,
          isFear: a.isFear,
          sprite: a.sprite,
          lane: a.lane,
          subStage: a.subStage,
          x: a.x,
          y: a.y,
          dir: a.dir,
          state: a.state,
          aggroRadius: a.aggroRadius,
          sightRange: a.sightRange,
          enemyGroup: a.enemyGroup.slice(),
          rewardTier: a.rewardTier,
          bypassHint: a.bypassHint
        });
      }
      return list;
    }

    return {
      update: update,
      markDefeated: markDefeated,
      engageManually: engageManually,
      getActors: getActors
    };
  }

  return {
    getZoneDef: getZoneDef,
    getStageConfig: getStageConfig,
    getLaneConfig: getLaneConfig,
    sampleGroundCurve: sampleGroundCurve,
    getGroundY: getGroundY,
    getGroundSlope: getGroundSlope,
    getStageEdgeExits: getStageEdgeExits,
    getStageDoorways: getStageDoorways,
    getStageSecretPaths: getStageSecretPaths,
    checkEdgeExit: checkEdgeExit,
    findNearbyDoorway: findNearbyDoorway,
    findNearbySecretPath: findNearbySecretPath,
    computeLaneTransition: computeLaneTransition,
    createPartyTrain: createPartyTrain,
    createEncounterEcology: createEncounterEcology
  };
});
