/* ============================================================
 * foglamp.nav_v3_ecology —— 《雾灯图书馆》v1.1 巡逻怪生态适配器（A 包）
 * 语义沿用 v2（总控摘要）：
 *   - 巡逻：沿 patrolMin..patrolMax 往返，速度 speed，端点停 turnPauseSec；朝向 dir ±1
 *   - 警戒：玩家与怪距离 < sightRange 且同 route → alert(0.6s) → chase（速度 chaseSpeed）；
 *           脱钩 leash 为巡逻范围 ±110
 *   - 接触：距离 < aggroRadius → onEncounter(encounter)（怪冻结，由上层暂停行走开战斗）
 *   - 击败：markDefeated(id) 后 state='defeated' 永不再出现
 *   - back 层（暗道/后景）永远不与 main 层互相触发：实体 route 与玩家 routeId 必须相等
 * 纯 ES5 · 零依赖 · 确定性（时间由 update(dt) 传入）
 * 双导出：CommonJS + 浏览器全局（window.attachEcology / FoglampEcologyV3）
 * ============================================================ */
(function (root, factory) {
  var attachEcology = factory();
  if (typeof module === 'object' && module.exports) {
    module.exports = attachEcology;
    module.exports.attachEcology = attachEcology;
  } else {
    root.attachEcology = attachEcology;
    root.FoglampEcologyV3 = { attachEcology: attachEcology, version: '3.0.0' };
  }
}(this, function () {
  'use strict';

  var LEASH_PAD = 110;   // 脱钩半径 = 巡逻范围 ±110
  var ALERT_SEC = 0.6;   // 警戒时长
  var DT_DEFAULT = 1 / 60;

  function def(v, d) { return typeof v === 'number' ? v : d; }

  function normalize(e) {
    var fear = !!e.isFear;
    var min = (e.range && e.range.length === 2) ? e.range[0] : 0;
    var max = (e.range && e.range.length === 2) ? e.range[1] : 400;
    var ent = {
      id: e.id,
      name: e.name || e.id,
      isFear: fear,
      route: e.route || 'main',
      min: Math.min(min, max),
      max: Math.max(min, max),
      x: def(e.startX, (min + max) / 2),
      dir: 1,
      speed: def(e.speed, fear ? 46 : 44),
      chaseSpeed: def(e.chaseSpeed, fear ? 86 : 75),
      aggroRadius: def(e.aggroRadius, fear ? 88 : 66),
      sightRange: def(e.sightRange, fear ? 165 : 110),
      turnPauseSec: def(e.turnPauseSec, fear ? 1.2 : 0.9),
      enemyGroup: (e.enemyGroup || []).slice(0),
      rewardTier: e.rewardTier || (fear ? 'fear' : 'normal'),
      state: 'patrol',   // patrol | alert | chase | engaged | defeated
      pauseT: 0,
      alertT: 0,
      defeated: false
    };
    if (ent.x <= ent.min) { ent.x = ent.min; ent.dir = 1; }
    else if (ent.x >= ent.max) { ent.x = ent.max; ent.dir = -1; }
    else { ent.dir = (ent.x - ent.min) <= (ent.max - ent.x) ? 1 : -1; }
    return ent;
  }

  /* attachEcology(navSession, entities, hooks?) -> controller
   * entities: 当前地图的 EncounterZone 数组（契约 §1.6）
   * hooks:    { onEncounter(encounter) }
   * controller.update(dt) -> Event[]（Event.type='encounter'） */
  function attachEcology(nav, entities, hooks) {
    hooks = hooks || {};
    var list = [];
    var i, j;
    for (i = 0; i < (entities || []).length; i++) list.push(normalize(entities[i]));

    function byId(id) {
      for (j = 0; j < list.length; j++) if (list[j].id === id) return list[j];
      return null;
    }

    /* 层隔离硬红线：玩家 routeId 必须与实体 route 相同。
     * 暗道层（hidden route）与明层 route id 不同 → 永不互相触发。 */
    function layerOK(e, st) { return st.routeId === e.route; }

    function faceTo(e, px) { e.dir = (px - e.x) > 0 ? 1 : -1; }

    function stepPatrol(e, dt) {
      if (e.pauseT > 0) { e.pauseT -= dt; return; }
      /* 端点调头前先校正朝内（脱钩折返也走这里） */
      if (e.x <= e.min) e.dir = 1;
      else if (e.x >= e.max) e.dir = -1;
      e.x += e.dir * e.speed * dt;
      if (e.dir > 0 && e.x >= e.max) { e.x = e.max; e.dir = -1; e.pauseT = e.turnPauseSec; }
      else if (e.dir < 0 && e.x <= e.min) { e.x = e.min; e.dir = 1; e.pauseT = e.turnPauseSec; }
    }

    function fireEncounter(e, st, events) {
      e.state = 'engaged';   // 冻结怪体；上层开战斗，战斗毕调 resume(id) / markDefeated(id)
      var payload = {
        type: 'encounter',
        id: e.id,
        name: e.name,
        isFear: e.isFear,
        route: e.route,
        x: e.x,
        playerX: st.x,
        playerRoute: st.routeId,
        enemyGroup: e.enemyGroup.slice(0),
        rewardTier: e.rewardTier,
        entity: e
      };
      events.push(payload);
      if (hooks.onEncounter) hooks.onEncounter(payload);
    }

    function ecoUpdate(dt) {
      if (typeof dt !== 'number' || !(dt > 0)) dt = DT_DEFAULT;
      var st = nav.state();
      var events = [];
      for (j = 0; j < list.length; j++) {
        var e = list[j];
        if (e.defeated || e.state === 'engaged') continue;
        var vis = layerOK(e, st);
        var dist = Math.abs(st.x - e.x);
        if (e.state === 'chase') {
          var leashMin = e.min - LEASH_PAD;
          var leashMax = e.max + LEASH_PAD;
          if (!vis || st.x < leashMin || st.x > leashMax || e.x < leashMin || e.x > leashMax) {
            e.state = 'patrol';   // 脱钩：超出巡逻范围 ±110 或换层
            e.alertT = 0;
            continue;
          }
          faceTo(e, st.x);
          if (Math.abs(st.x - e.x) > 2) e.x += e.dir * e.chaseSpeed * dt;
          if (dist < e.aggroRadius) fireEncounter(e, st, events);
        } else if (e.state === 'alert') {
          if (!vis || dist > e.sightRange) { e.state = 'patrol'; e.alertT = 0; continue; }
          faceTo(e, st.x);
          e.alertT += dt;
          if (dist < e.aggroRadius || e.alertT >= ALERT_SEC) e.state = 'chase';
        } else { /* patrol */
          if (vis && dist < e.sightRange) {
            e.state = 'alert';
            e.alertT = 0;
            faceTo(e, st.x);
          } else {
            stepPatrol(e, dt);
          }
        }
      }
      return events;
    }

    function snapshot(e) {
      return {
        id: e.id, name: e.name, isFear: e.isFear, route: e.route,
        state: e.state, x: e.x, dir: e.dir,
        speed: e.speed, chaseSpeed: e.chaseSpeed,
        aggroRadius: e.aggroRadius, sightRange: e.sightRange,
        defeated: e.defeated, rewardTier: e.rewardTier, enemyGroup: e.enemyGroup.slice(0)
      };
    }

    return {
      update: ecoUpdate,
      list: function () {
        var out = [];
        for (j = 0; j < list.length; j++) out.push(snapshot(list[j]));
        return out;
      },
      get: function (id) {
        var e = byId(id);
        return e ? snapshot(e) : null;
      },
      markDefeated: function (id) {
        var e = byId(id);
        if (!e) return false;
        e.defeated = true;
        e.state = 'defeated';
        return true;
      },
      resume: function (id) {
        var e = byId(id);
        if (e && e.state === 'engaged') {
          e.state = 'patrol';
          e.alertT = 0;
          e.pauseT = 0;
          return true;
        }
        return false;
      },
      pauseAll: function () {
        for (j = 0; j < list.length; j++) {
          if (!list[j].defeated && list[j].state !== 'engaged') list[j].pauseT = 1e9;
        }
      },
      resumeAll: function () {
        for (j = 0; j < list.length; j++) {
          if (list[j].pauseT >= 1e9) list[j].pauseT = 0;
        }
      },
      entities: list
    };
  }

  return attachEcology;
}));