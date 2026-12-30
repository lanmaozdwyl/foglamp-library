// 《雾灯图书馆》v1.1 · D 包（验收与发布）交付：foglamp.natural_map.v3 拓扑纯函数校验器
// 依据：《设计文档/v1.1-接口契约-地图引擎v3.md》§1 数据 Schema、§3 世界路网清单
// 特性：纯 ES5 · 零第三方依赖 · 确定性输出（断言逻辑禁用时间函数与随机函数）
//       CommonJS 与浏览器全局双导出，Node 可直接 require 自检
// 用法：
//   Node:    var res = require('./schema_validator.js').validateTopologyV3(topology);
//   浏览器:  var res = FoglampSchemaValidator.validateTopologyV3(topology);
// 返回：{
//   ok: boolean,
//   errors:   [{ code, path, msg }],
//   warnings: [{ code, path, msg }],
//   stats: { zones, maps, routes, hiddenRoutes, exits, hiddenPaths, landmarks, chests, encounters, spawns },
//   ruleCount: { total, error, warning }
// }
// path 为类 JSON-Path 字符串，例如 zones[1].maps[0].hiddenPaths[0].reward

'use strict';

(function (root, factory) {
  if (typeof module !== 'undefined' && module.exports) { module.exports = factory(); }
  else { root.FoglampSchemaValidator = factory(); }
}(typeof self !== 'undefined' ? self : this, function () {

  // ---------------------------------------------------------------- 常量 ----

  var TARGET_SCHEMA = 'foglamp.natural_map.v3';

  var EXIT_KINDS = ['edge', 'stairs', 'slope', 'ladder', 'door', 'hatch', 'boat'];
  var EXIT_SIDES = ['left', 'right', 'up', 'down'];
  var EXIT_ANIMS = ['walkoff', 'climb', 'descend', 'enter', 'dive', 'row'];
  // 契约 §1.4：kind 与 anim 建议配对（偏离仅告警）
  var ANIM_PAIRS = {
    edge: ['walkoff'],
    stairs: ['climb', 'descend'],
    slope: ['climb', 'descend'],
    ladder: ['climb', 'descend'],
    door: ['enter', 'dive'],
    hatch: ['enter', 'dive'],
    boat: ['row']
  };
  // §1.4 与 B 包一致。暗道返回也走 toRoute，楼梯和坡道都可能跨图。
  var EDGE_MARGIN = 36, ROUTE_MARGIN = 26, MAP_MARGIN = 30;
  var OPPOSITE_SIDE = { left: 'right', right: 'left', up: 'down', down: 'up' };

  var CUE_KINDS = ['crack', 'moths', 'glow', 'shadow', 'ripple'];
  var PARTICLE_KINDS = ['dust', 'mist', 'paper', 'fireflies', 'none'];
  var MUSIC_KINDS = ['street', 'corridor', 'reunion'];
  var HIDDEN_REWARD_TYPES = ['shards', 'oil', 'card', 'material', 'lore', 'enchant_item'];
  var CHEST_REWARD_TYPES = ['shards', 'oil', 'card', 'material', 'lore', 'enchant_item'];
  var LANDMARK_KINDS = ['npc', 'clue', 'decor', 'save'];

  // 数值阈值（契约推导 + 集成容差，裁定记录见 HANDOFF.md）
  var SLOPE_MAX = 1.2;              // 相邻点坡度上限，过陡不可走
  var Y_HARD_MIN = 160;             // groundPoints y 结构硬界
  var Y_HARD_MAX = 1500;
  var Y_SOFT_MIN = 400;             // viewH=720 下建议地面带
  var Y_SOFT_MAX = 1000;
  // 与 B_world_content/verify_content_v3.js 的 MAIN_MAZE 同口径。
  // 分类按地图 id，不能按区域、是否有 main 路线或当前宽度推断。
  var MAIN_MAZE = ['corridor_front', 'corridor_mid', 'corridor_deep', 'binder_shop', 'binder_attic', 'clock_back',
    'bridge_upper', 'bridge_under', 'highland_path', 'highland_gate', 'highland_ridge', 'highland_shrine',
    'lighthouse_stair', 'wharf_yard', 'corridor_of_light', 'algae_canal'];
  var SIDE_MIN = 1800, MAZE_MIN = 2200, MAZE_MAX = 2800;
  var POS_Y_WARN_TOL = 12;          // exit.pos.y 与插值地面 y 容差（告警）
  var POS_Y_ERR_TOL = 60;           // exit.pos.y 与插值地面 y 容差（错误）
  var DEADEND_TOL = 140;            // 死路判定：端点附近特征搜索半径（px）
  var START_SPAWN_ID = 'hall_entry';// 契约 BFS 起点 spawn

  // ---------------------------------------------------------- 规则注册表 ----
  // error 53 条 + warning 11 条 = 64 条。
  // verify_map_v3.js 会校验：1) code 无重复；2) 实际产出的 code 必须登记在册（禁止孤儿码）。

  var RULES = [
    // —— 顶层 T ——
    { code: 'T001', severity: 'error',   desc: '顶层必须是一个对象' },
    { code: 'T002', severity: 'error',   desc: 'schemaVersion 必须为 foglamp.natural_map.v3' },
    { code: 'T003', severity: 'error',   desc: 'spawnPoints 必须是对象（spawn 注册表）' },
    { code: 'T004', severity: 'error',   desc: 'zones 必须是非空数组' },
    // —— Zone Z ——
    { code: 'Z001', severity: 'error',   desc: 'zone 必填字段齐全（id/name/layerTag/accent/maps 非空数组）' },
    // —— Map M ——
    { code: 'M001', severity: 'error',   desc: 'map 必填字段齐全（契约 §1.2 全字段）' },
    { code: 'M002', severity: 'error',   desc: 'map id 全局唯一' },
    { code: 'M003', severity: 'error',   desc: 'map.zoneId 必须引用已注册 zone' },
    { code: 'M004', severity: 'error',   desc: '主迷宫 worldW 2200–2800，非主迷宫 ≥1800，viewH===720，music 枚举' },
    { code: 'M005', severity: 'error',   desc: 'bgLayers/parallax 结构（far/mid/near，parallax 数值 0..1）' },
    { code: 'M006', severity: 'error',   desc: 'ambient 结构（lamps 为 [x,y] 数组、particles 枚举）' },
    // —— GroundRoute R ——
    { code: 'R001', severity: 'error',   desc: '每图 groundRoutes 数量 1-3 条' },
    { code: 'R002', severity: 'error',   desc: 'route id 图内唯一（含暗道 embedded route 不冲突）' },
    { code: 'R003', severity: 'error',   desc: 'route 必填字段与域（level 0/1/2、scale 0.44-0.66、groundPoints 非空二维数值点）' },
    { code: 'R004', severity: 'error',   desc: 'groundPoints x 单调不减（递减或等 x 且 y 变化=垂直墙 均为错误）' },
    { code: 'R005', severity: 'error',   desc: '图级 route 的 groundPoints 必须覆盖 [0, worldW]' },
    { code: 'R006', severity: 'error',   desc: 'groundPoints y 必须落在结构硬界内' },
    { code: 'R007', severity: 'error',   desc: '相邻点坡度 |dy/dx| ≤ 1.2（过陡不可走）' },
    { code: 'R008', severity: 'error',   desc: 'hidden 路线必须提供 occluder（契约 §1.3）' },
    // —— Exit E ——
    { code: 'E001', severity: 'error',   desc: 'exit 必填字段齐全且 id 图内唯一' },
    { code: 'E002', severity: 'error',   desc: 'exit.kind 必须在契约枚举内' },
    { code: 'E003', severity: 'error',   desc: 'exit.side 枚举；up/down 仅允许图内换层（不得跨图）' },
    { code: 'E004', severity: 'error',   desc: 'exit.route 必须引用本图 route（含暗道 embedded route）' },
    { code: 'E005', severity: 'error',   desc: 'exit.pos.x 在 route 覆盖内；pos.y 与插值地面 y 偏差 ≤60' },
    { code: 'E006', severity: 'error',   desc: 'toMap 与 toRoute 互斥且必有其一，引用必须存在' },
    { code: 'E007', severity: 'error',   desc: '一切出口 auto === true（契约零点击红线）' },
    { code: 'E008', severity: 'error',   desc: 'toSpawn 必须在 spawn 注册表存在且其 map 与 toMap 一致' },
    { code: 'E009', severity: 'error',   desc: 'triggerMargin 只能是数值 26、30、36' },
    { code: 'E010', severity: 'error',   desc: 'exit.anim 必须在契约枚举内' },
    { code: 'E011', severity: 'error',   desc: 'requiresFlag 存在的出口必须提供 lockedHint' },
    { code: 'E012', severity: 'error',   desc: '跨图边必须成对：toMap 目标图须有指回本图的出口' },
    { code: 'E013', severity: 'error',   desc: '跨图边两端 side 必须相对（left↔right / up↔down）' },
    // —— HiddenPath H ——
    { code: 'H001', severity: 'error',   desc: '每图 hiddenPaths ≤2（契约 0-1，B 可在部分图放 2）' },
    { code: 'H002', severity: 'error',   desc: 'hiddenPath 必填字段（id/name/cue/entry/occluder/route/exits≥1/reward/flag）' },
    { code: 'H003', severity: 'error',   desc: 'cue.kind 枚举且 hint 非空' },
    { code: 'H004', severity: 'error',   desc: 'entry.route 引用存在且 entry.x 在该 route 覆盖内' },
    { code: 'H005', severity: 'error',   desc: 'embedded route 必须 hidden:true 且折线不越出 [0, worldW]' },
    { code: 'H006', severity: 'error',   desc: '暗道至少一个出口返回图级 route 或跨图（防暗道死路）' },
    { code: 'H007', severity: 'error',   desc: 'reward 必填且 type 在契约枚举内、ref 非空' },
    { code: 'H008', severity: 'error',   desc: 'flag 必须为非空字符串（探索度统计依据）' },
    // —— Landmark / Chest / Encounter ——
    { code: 'L001', severity: 'error',   desc: 'landmark 必填字段、kind 枚举、route 引用、x 在覆盖内' },
    { code: 'C001', severity: 'error',   desc: 'chest 必填字段、route 引用、x 在覆盖内、reward 存在' },
    { code: 'N001', severity: 'error',   desc: 'encounter 必填字段齐全（契约 §1.6）' },
    { code: 'N002', severity: 'error',   desc: 'encounter.route 引用存在且 range 有序并落在 route x 区间内' },
    { code: 'N003', severity: 'error',   desc: 'enemyGroup 必须为非空字符串数组' },
    { code: 'N004', severity: 'error',   desc: 'FEAR sightRange ≤ range 长度的一半（防开局必遇）' },
    // —— Spawn SP ——
    { code: 'SP001', severity: 'error',  desc: 'spawn 条目必填（map/route/x/facing）' },
    { code: 'SP002', severity: 'error',  desc: 'spawn.map/route 引用存在、x 在覆盖内、facing 为 ±1' },
    // —— 全局 G ——
    { code: 'GID001', severity: 'error', desc: '全局 id 唯一：zone/landmark/chest/encounter/hiddenPath id 与 hiddenPath flag 共享命名空间（map id 走 M002）' },
    { code: 'G000', severity: 'error',   desc: 'spawn 注册表必须含契约起点 hall_entry' },
    { code: 'G001', severity: 'error',   desc: '从 hall_entry 出发 BFS 全图可达，不可达图记错误' },
    { code: 'G002', severity: 'error',   desc: '每个可达图必须能返回起点图（无单向陷阱）' },
    { code: 'G003', severity: 'error',   desc: '非主链 route 与暗道终点附近必须有 landmark/chest/exit/hiddenPath 之一（无死路）' },
    // —— 告警 W ——
    { code: 'W-M004', severity: 'warning', desc: '非主迷宫 worldW 超过建议上限 2800' },
    { code: 'W-R004', severity: 'warning', desc: 'groundPoints 存在等 x 重复点（零长度段）' },
    { code: 'W-R006', severity: 'warning', desc: 'groundPoints y 越出建议带 [400, 1000]（viewH=720）' },
    { code: 'W-E005', severity: 'warning', desc: 'exit.pos.y 与插值地面 y 偏差 >12（≤60 内告警）' },
    { code: 'W-E009', severity: 'warning', desc: '触发距离与出口用途不符（edge 36，其他 toRoute 26、toMap 30）' },
    { code: 'W-E010', severity: 'warning', desc: 'anim 与 kind 配对偏离契约建议' },
    { code: 'W-N002', severity: 'warning', desc: 'encounter.startX 不在 range 内' },
    { code: 'W-H001', severity: 'warning', desc: '单图 hiddenPaths 数量为 2（契约允许 B 在部分图放 2，提示复核）' },
    { code: 'W-C001', severity: 'warning', desc: 'chest.reward.type 不在契约枚举超集内' },
    { code: 'W-G004', severity: 'warning', desc: '某图未被任何 spawn 引用（快达/续档覆盖缺口提示）' },
    { code: 'W-G005', severity: 'warning', desc: '图内换层 route 有向图不满足强连通（可能单向陷阱，建议复核）' }
  ];

  function ruleCount() {
    var total = RULES.length, er = 0, wa = 0, i;
    for (i = 0; i < RULES.length; i++) {
      if (RULES[i].severity === 'error') er++; else wa++;
    }
    return { total: total, error: er, warning: wa };
  }

  // ---------------------------------------------------------------- 工具 ----

  function typeOf(v) {
    if (v === null) return 'null';
    if (Array.isArray(v)) return 'array';
    return typeof v;
  }
  function isObj(v) { return typeOf(v) === 'object'; }
  function isArr(v) { return Array.isArray(v); }
  function isNum(v) { return typeof v === 'number' && isFinite(v); }
  function isStr(v) { return typeof v === 'string'; }
  function isStrId(v) { return isStr(v) && v.length > 0; }

  // groundPoints 折线在 x 处的线性插值地面 y（契约 §1.3：角色 y 沿折线线性插值）
  function groundYAt(pts, x) {
    if (!isArr(pts) || pts.length === 0 || !isNum(x)) return NaN;
    if (x <= pts[0][0]) return pts[0][1];
    var last = pts[pts.length - 1];
    if (x >= last[0]) return last[1];
    for (var i = 1; i < pts.length; i++) {
      var b = pts[i];
      if (x <= b[0]) {
        var a = pts[i - 1];
        var span = b[0] - a[0];
        if (span <= 0) return b[1];
        return a[1] + (b[1] - a[1]) * ((x - a[0]) / span);
      }
    }
    return last[1];
  }

  function routeBounds(pts) {
    if (!isArr(pts) || pts.length === 0) return null;
    return { min: pts[0][0], max: pts[pts.length - 1][0] };
  }

  function bfsReach(adj, start) {
    var seen = {};
    if (!adj[start]) return seen;
    var q = [start];
    seen[start] = true;
    while (q.length) {
      var cur = q.shift();
      var nexts = adj[cur] || [];
      for (var i = 0; i < nexts.length; i++) {
        if (!seen[nexts[i]]) { seen[nexts[i]] = true; q.push(nexts[i]); }
      }
    }
    return seen;
  }

  // -------------------------------------------------------------- 主函数 ----

  function validateTopologyV3(topology) {
    var errors = [];
    var warnings = [];
    var stats = { zones: 0, maps: 0, routes: 0, hiddenRoutes: 0, exits: 0, hiddenPaths: 0, landmarks: 0, chests: 0, encounters: 0, spawns: 0 };

    function err(code, path, msg) { errors.push({ code: code, path: path, msg: msg }); }
    function warn(code, path, msg) { warnings.push({ code: code, path: path, msg: msg }); }
    function finish() {
      return {
        ok: errors.length === 0,
        errors: errors,
        warnings: warnings,
        stats: stats,
        ruleCount: ruleCount()
      };
    }

    if (!isObj(topology)) {
      err('T001', 'topology', '顶层必须是一个对象（收到 ' + typeOf(topology) + '）');
      return finish();
    }

    // ---- T002 schemaVersion ----
    if (topology.schemaVersion !== TARGET_SCHEMA) {
      err('T002', 'schemaVersion', 'schemaVersion 必须为 "' + TARGET_SCHEMA + '"（收到 ' + JSON.stringify(topology.schemaVersion) + '）');
    }

    // ---- T003 / SP001 spawn 注册表结构 ----
    var spawnDefs = topology.spawnPoints;
    var spawnList = [];
    if (!isObj(spawnDefs)) {
      err('T003', 'spawnPoints', 'spawnPoints 必须是对象（收到 ' + typeOf(spawnDefs) + '）');
      spawnDefs = null;
    } else {
      var spawnKeys = Object.keys(spawnDefs);
      for (var sk = 0; sk < spawnKeys.length; sk++) {
        var sid = spawnKeys[sk];
        var sd = spawnDefs[sid];
        var spath = 'spawnPoints.' + sid;
        stats.spawns++;
        if (!isObj(sd)) { err('SP001', spath, 'spawn 条目必须是对象（收到 ' + typeOf(sd) + '）'); continue; }
        if (!isStrId(sd.map)) err('SP001', spath + '.map', 'spawn.map 必须是非空字符串');
        if (!isStrId(sd.route)) err('SP001', spath + '.route', 'spawn.route 必须是非空字符串');
        if (!isNum(sd.x)) err('SP001', spath + '.x', 'spawn.x 必须是有限数值');
        if (!isNum(sd.facing)) err('SP001', spath + '.facing', 'spawn.facing 必须是数值（±1）');
        spawnList.push({ id: sid, def: sd, path: spath });
      }
    }

    // ---- T004 zones ----
    var zones = topology.zones;
    if (!isArr(zones) || zones.length === 0) {
      err('T004', 'zones', 'zones 必须是非空数组（收到 ' + typeOf(zones) + '）');
      return finish();
    }

    var zoneIds = {};
    var mapIdsSeen = {};
    var mapIndex = {};   // mapId -> 上下文
    var globalIds = {};  // 全局 id 命名空间（zone/landmark/chest/encounter/hiddenPath/flag）
    var allExits = [];   // { mapId, def, path, ctx }（含 hiddenPath.exits）

    function registerGlobalId(id, path, what) {
      if (!isStrId(id)) return;
      if (globalIds[id]) {
        err('GID001', path, what + ' id "' + id + '" 全局重复（首次出现于 ' + globalIds[id] + '）');
      } else {
        globalIds[id] = path;
      }
    }

    // groundPoints 折线规则（R004/R005/R006/R007 + 告警；字段缺失已在 R003 报错）
    function checkGroundPoints(pts, path, worldW, requireFullCoverage) {
      if (!isArr(pts) || pts.length === 0) return;
      for (var i = 0; i < pts.length; i++) {
        var pt = pts[i];
        if (!isArr(pt) || pt.length !== 2 || !isNum(pt[0]) || !isNum(pt[1])) {
          err('R003', path + '[' + i + ']', 'groundPoints 元素必须是 [x, y] 数值对');
          return;
        }
        if (pt[1] < Y_HARD_MIN || pt[1] > Y_HARD_MAX) {
          err('R006', path + '[' + i + ']', 'groundPoints y=' + pt[1] + ' 越出结构硬界 [' + Y_HARD_MIN + ', ' + Y_HARD_MAX + ']');
        } else if (pt[1] < Y_SOFT_MIN || pt[1] > Y_SOFT_MAX) {
          warn('W-R006', path + '[' + i + ']', 'groundPoints y=' + pt[1] + ' 越出建议带 [' + Y_SOFT_MIN + ', ' + Y_SOFT_MAX + ']（viewH=720）');
        }
      }
      for (var j = 1; j < pts.length; j++) {
        var a = pts[j - 1], b = pts[j];
        if (b[0] < a[0]) {
          err('R004', path + '[' + j + ']', 'groundPoints x 必须单调不减（x 从 ' + a[0] + ' 递减到 ' + b[0] + '）');
        } else if (b[0] === a[0]) {
          if (b[1] !== a[1]) err('R004', path + '[' + j + ']', '等 x 且 y 变化构成垂直墙（x=' + b[0] + '，y ' + a[1] + '→' + b[1] + '），不可行走');
          else warn('W-R004', path + '[' + j + ']', 'groundPoints 存在等 x 重复点（零长度段，x=' + b[0] + '）');
        } else {
          var slope = Math.abs((b[1] - a[1]) / (b[0] - a[0]));
          if (slope > SLOPE_MAX) {
            err('R007', path + '[' + j + ']', '相邻点坡度 ' + slope.toFixed(3) + ' > ' + SLOPE_MAX + '（过陡不可走，x ' + a[0] + '→' + b[0] + '）');
          }
        }
      }
      if (requireFullCoverage && isNum(worldW)) {
        if (pts[0][0] !== 0 || pts[pts.length - 1][0] !== worldW) {
          err('R005', path, '主干 route 的 groundPoints 必须覆盖 [0, ' + worldW + ']（实际 ' + pts[0][0] + '..' + pts[pts.length - 1][0] + '）');
        }
      } else if (!requireFullCoverage && isNum(worldW)) {
        // 裁定（2026-12-25）：支路 route 允许部分跨度（分支设计），但所有点 x 必须落在 [0, worldW] 内
        for (var bi = 0; bi < pts.length; bi++) {
          if (pts[bi][0] < 0 || pts[bi][0] > worldW) {
            warn('W-R005b', path + '[' + bi + ']', '支路 route 点 x=' + pts[bi][0] + ' 越出 [0, ' + worldW + ']（worldW 越界）');
          }
        }
      }
    }

    // exit 结构收集（E001/E002/E003枚举/E007/E009/E010；引用与配对在 Phase B）
    function collectExit(e, epath, ctx) {
      if (!isObj(e)) { err('E001', epath, 'exit 必须是对象（收到 ' + typeOf(e) + '）'); return; }
      stats.exits++;

      var eMiss = [];
      if (!isStrId(e.id)) eMiss.push('id');
      if (!isStrId(e.kind)) eMiss.push('kind');
      if (!isStrId(e.side)) eMiss.push('side');
      if (!isStrId(e.route)) eMiss.push('route');
      if (!isArr(e.pos) || e.pos.length !== 2 || !isNum(e.pos[0]) || !isNum(e.pos[1])) eMiss.push('pos([x,y])');
      if (e.triggerMargin === undefined) eMiss.push('triggerMargin');
      if (!isStrId(e.anim)) eMiss.push('anim');
      if (eMiss.length) err('E001', epath, 'exit 缺少必填字段: ' + eMiss.join(', '));

      if (isStrId(e.id)) {
        if (ctx.exitIds[e.id]) err('E001', epath + '.id', 'exit id "' + e.id + '" 在图内重复（含 hiddenPath.exits 命名空间）');
        ctx.exitIds[e.id] = true;
      }
      if (isStrId(e.kind) && EXIT_KINDS.indexOf(e.kind) < 0) {
        err('E002', epath + '.kind', 'exit.kind "' + e.kind + '" 不在契约枚举 ' + EXIT_KINDS.join('|') + ' 内');
      }
      if (isStrId(e.side) && EXIT_SIDES.indexOf(e.side) < 0) {
        err('E003', epath + '.side', 'exit.side "' + e.side + '" 不在契约枚举 ' + EXIT_SIDES.join('|') + ' 内');
      }
      if (e.auto !== true) {
        err('E007', epath + '.auto', '一切出口必须 auto === true（契约零点击红线，收到 ' + JSON.stringify(e.auto) + '）');
      }
      var margin = e.triggerMargin;
      if (margin !== EDGE_MARGIN && margin !== ROUTE_MARGIN && margin !== MAP_MARGIN) {
        err('E009', epath + '.triggerMargin', 'triggerMargin 只允许数值 26、30、36（收到 ' + JSON.stringify(margin) + '）');
      } else if (EXIT_KINDS.indexOf(e.kind) >= 0 && isStrId(e.toRoute) !== isStrId(e.toMap)) {
        var want = e.kind === 'edge' ? EDGE_MARGIN : (isStrId(e.toRoute) ? ROUTE_MARGIN : MAP_MARGIN);
        if (margin !== want) {
          warn('W-E009', epath + '.triggerMargin', e.kind + (e.toRoute ? ' 图内换层' : ' 跨图') +
            ' 的 triggerMargin 应为 ' + want + '，收到 ' + margin);
        }
      }
      if (isStrId(e.anim)) {
        if (EXIT_ANIMS.indexOf(e.anim) < 0) {
          err('E010', epath + '.anim', 'exit.anim "' + e.anim + '" 不在契约枚举 ' + EXIT_ANIMS.join('|') + ' 内');
        } else if (isStrId(e.kind) && ANIM_PAIRS[e.kind] && ANIM_PAIRS[e.kind].indexOf(e.anim) < 0) {
          warn('W-E010', epath + '.anim', 'anim "' + e.anim + '" 与 kind "' + e.kind + '" 配对偏离契约建议 ' + ANIM_PAIRS[e.kind].join('|'));
        }
      }
      ctx.exits.push({ def: e, path: epath });
      allExits.push({ mapId: ctx.mapId, def: e, path: epath, ctx: ctx });
    }

    // ================= Phase A：结构校验（逐 zone → 逐 map） =================

    for (var zi = 0; zi < zones.length; zi++) {
      var z = zones[zi];
      var zpath = 'zones[' + zi + ']';
      if (!isObj(z)) { err('Z001', zpath, 'zone 必须是对象（收到 ' + typeOf(z) + '）'); continue; }
      stats.zones++;

      var zMiss = [];
      if (!isStrId(z.id)) zMiss.push('id');
      if (!isStrId(z.name)) zMiss.push('name');
      if (!isStrId(z.layerTag)) zMiss.push('layerTag');
      if (!isStrId(z.accent)) zMiss.push('accent');
      if (!isArr(z.maps) || z.maps.length === 0) zMiss.push('maps(非空数组)');
      if (zMiss.length) err('Z001', zpath, 'zone 缺少必填字段: ' + zMiss.join(', '));
      registerGlobalId(z.id, zpath + '.id', 'zone');
      if (isStrId(z.id)) zoneIds[z.id] = true;

      if (!isArr(z.maps)) continue;

      for (var mi = 0; mi < z.maps.length; mi++) {
        var m = z.maps[mi];
        var mpath = zpath + '.maps[' + mi + ']';
        if (!isObj(m)) { err('M001', mpath, 'map 必须是对象（收到 ' + typeOf(m) + '）'); continue; }
        stats.maps++;

        var mMiss = [];
        var need = ['id', 'zoneId', 'name', 'sub', 'worldW', 'viewH', 'music', 'bgLayers', 'parallax', 'ambient', 'groundRoutes', 'exits', 'hiddenPaths', 'landmarks', 'chests', 'encounters'];
        for (var nk = 0; nk < need.length; nk++) if (m[need[nk]] === undefined) mMiss.push(need[nk]);
        if (mMiss.length) err('M001', mpath, 'map 缺少必填字段: ' + mMiss.join(', '));

        if (isStrId(m.id)) {
          if (mapIdsSeen[m.id]) err('M002', mpath + '.id', 'map id "' + m.id + '" 全局重复（首次出现于 ' + mapIdsSeen[m.id] + '）');
          else mapIdsSeen[m.id] = mpath;
        }
        registerGlobalId(m.id, mpath + '.id', 'map');

        var ctx = {
          mapId: isStrId(m.id) ? m.id : null,
          path: mpath,
          worldW: m.worldW,
          zoneIdRef: m.zoneId,
          zoneIdChecked: false,
          routePts: {},        // routeId -> groundPoints（图级 + 暗道 embedded）
          routeDefById: {},    // routeId -> { level, hidden }（主链判定用）
          mapRouteIds: [],     // 图级 groundRoutes 的 id
          embeddedIds: [],     // 暗道 embedded route 的 id
          exitIds: {},         // exit id 图内唯一（含 hiddenPath.exits）
          exits: [],           // 本图全部出口（含 hiddenPath.exits）
          landmarks: [], chests: [], encounters: [], hiddenPaths: []
        };
        if (ctx.mapId && !mapIndex[ctx.mapId]) mapIndex[ctx.mapId] = ctx;

        // ---- M004 worldW / viewH / music ----
        var inMaze = MAIN_MAZE.indexOf(m.id) >= 0;
        if (!isNum(m.worldW) || m.worldW < (inMaze ? MAZE_MIN : SIDE_MIN) || (inMaze && m.worldW > MAZE_MAX)) {
          err('M004', mpath + '.worldW', (inMaze ? '主迷宫 worldW 须在 [' + MAZE_MIN + ', ' + MAZE_MAX + ']' :
            '非主迷宫 worldW 须 ≥ ' + SIDE_MIN) + '（收到 ' + JSON.stringify(m.worldW) + '）');
        } else if (!inMaze && m.worldW > MAZE_MAX) {
          warn('W-M004', mpath + '.worldW', '非主迷宫 worldW=' + m.worldW + ' 超过建议上限 ' + MAZE_MAX);
        }
        if (m.viewH !== 720) err('M004', mpath + '.viewH', 'viewH 固定为 720（收到 ' + JSON.stringify(m.viewH) + '）');
        if (!isStrId(m.music) || MUSIC_KINDS.indexOf(m.music) < 0) {
          err('M004', mpath + '.music', 'music 必须在 ' + MUSIC_KINDS.join('|') + ' 内（收到 ' + JSON.stringify(m.music) + '）');
        }

        // ---- M005 bgLayers / parallax ----
        if (!isObj(m.bgLayers)) err('M005', mpath + '.bgLayers', 'bgLayers 必须是对象');
        else {
          var blKeys = ['far', 'mid', 'near'];
          for (var bk = 0; bk < blKeys.length; bk++) {
            var bv = m.bgLayers[blKeys[bk]];
            if (bv !== null && !isStrId(bv)) err('M005', mpath + '.bgLayers.' + blKeys[bk], 'bgLayers.' + blKeys[bk] + ' 必须是非空字符串或 null');
          }
        }
        if (!isObj(m.parallax)) err('M005', mpath + '.parallax', 'parallax 必须是对象');
        else {
          var pxKeys = ['far', 'mid', 'near'];
          for (var pk = 0; pk < pxKeys.length; pk++) {
            var pv = m.parallax[pxKeys[pk]];
            if (!isNum(pv) || pv < 0 || pv > 1) err('M005', mpath + '.parallax.' + pxKeys[pk], 'parallax.' + pxKeys[pk] + ' 必须是 0..1 数值');
          }
        }

        // ---- M006 ambient ----
        if (!isObj(m.ambient)) err('M006', mpath + '.ambient', 'ambient 必须是对象');
        else {
          if (!isArr(m.ambient.lamps)) err('M006', mpath + '.ambient.lamps', 'ambient.lamps 必须是数组');
          else {
            for (var lk = 0; lk < m.ambient.lamps.length; lk++) {
              var lamp = m.ambient.lamps[lk];
              if (!isArr(lamp) || lamp.length !== 2 || !isNum(lamp[0]) || !isNum(lamp[1])) {
                err('M006', mpath + '.ambient.lamps[' + lk + ']', 'lamps 元素必须是 [x, y] 数值对');
              }
            }
          }
          if (!isStrId(m.ambient.particles) || PARTICLE_KINDS.indexOf(m.ambient.particles) < 0) {
            err('M006', mpath + '.ambient.particles', 'particles 必须在 ' + PARTICLE_KINDS.join('|') + ' 内');
          }
        }

        // ---- groundRoutes（R001-R008）----
        var routes = m.groundRoutes;
        if (!isArr(routes) || routes.length < 1 || routes.length > 3) {
          err('R001', mpath + '.groundRoutes', '每图 groundRoutes 必须 1-3 条（收到 ' + (isArr(routes) ? routes.length : typeOf(routes)) + '）');
          routes = isArr(routes) ? routes : [];
        }
        var routeIdsLocal = {};
        for (var ri = 0; ri < routes.length; ri++) {
          var r = routes[ri];
          var rpath = mpath + '.groundRoutes[' + ri + ']';
          if (!isObj(r)) { err('R003', rpath, 'route 必须是对象（收到 ' + typeOf(r) + '）'); continue; }
          stats.routes++;

          var rMiss = [];
          if (!isStrId(r.id)) rMiss.push('id');
          if (!isStrId(r.label)) rMiss.push('label');
          if (r.level !== 0 && r.level !== 1 && r.level !== 2) rMiss.push('level(0|1|2)');
          if (typeof r.hidden !== 'boolean') rMiss.push('hidden(boolean)');
          if (!isNum(r.yBase)) rMiss.push('yBase');
          if (!isNum(r.scale) || r.scale < 0.44 || r.scale > 0.66) rMiss.push('scale(0.44-0.66)');
          if (!isArr(r.groundPoints) || r.groundPoints.length === 0) rMiss.push('groundPoints(非空数组)');
          if (rMiss.length) err('R003', rpath, 'route 缺少必填字段或域非法: ' + rMiss.join(', '));

          if (isStrId(r.id)) {
            if (routeIdsLocal[r.id]) err('R002', rpath + '.id', 'route id "' + r.id + '" 在图内重复');
            routeIdsLocal[r.id] = true;
            ctx.routePts[r.id] = isArr(r.groundPoints) ? r.groundPoints : [];
            ctx.routeDefById[r.id] = { level: r.level, hidden: r.hidden };
            ctx.mapRouteIds.push(r.id);
          }

          if (r.hidden === true && !isStrId(r.occluder)) {
            err('R008', rpath + '.occluder', 'hidden 路线必须提供 occluder（前景遮挡资源 id）');
          }

          // 裁定（2026-12-25）：仅主干 route（id='main'）要求全宽覆盖；支路（high/low 等）允许部分跨度
          checkGroundPoints(r.groundPoints, rpath + '.groundPoints', m.worldW, r.id === 'main');
        }

        // ---- hiddenPaths（H001-H008 结构部分；引用在 Phase B）----
        var hps = m.hiddenPaths;
        if (!isArr(hps)) {
          err('H001', mpath + '.hiddenPaths', 'hiddenPaths 必须是数组（收到 ' + typeOf(hps) + '）');
          hps = [];
        }
        if (hps.length > 2) err('H001', mpath + '.hiddenPaths', '单图 hiddenPaths 数量 ' + hps.length + ' 超过契约上限 2');
        else if (hps.length === 2) warn('W-H001', mpath + '.hiddenPaths', '单图 hiddenPaths 数量为 2（契约允许 B 在部分图放 2，请复核设计意图）');
        for (var hi = 0; hi < hps.length; hi++) {
          var hp = hps[hi];
          var hpath = mpath + '.hiddenPaths[' + hi + ']';
          if (!isObj(hp)) { err('H002', hpath, 'hiddenPath 必须是对象（收到 ' + typeOf(hp) + '）'); continue; }
          stats.hiddenPaths++;
          ctx.hiddenPaths.push({ def: hp, path: hpath });

          var hMiss = [];
          if (!isStrId(hp.id)) hMiss.push('id');
          if (!isStrId(hp.name)) hMiss.push('name');
          if (!isObj(hp.cue)) hMiss.push('cue');
          if (!isObj(hp.entry)) hMiss.push('entry');
          if (!isStrId(hp.occluder)) hMiss.push('occluder');
          if (!isObj(hp.route)) hMiss.push('route(embedded GroundRoute)');
          if (!isArr(hp.exits) || hp.exits.length < 1) hMiss.push('exits(≥1)');
          if (!isObj(hp.reward)) hMiss.push('reward');
          if (!isStrId(hp.flag)) hMiss.push('flag');
          if (hMiss.length) err('H002', hpath, 'hiddenPath 缺少必填字段: ' + hMiss.join(', '));

          registerGlobalId(hp.id, hpath + '.id', 'hiddenPath');
          if (isStrId(hp.flag)) registerGlobalId('flag::' + hp.flag, hpath + '.flag', 'hiddenPath flag');

          if (isObj(hp.cue)) {
            if (!isStrId(hp.cue.kind) || CUE_KINDS.indexOf(hp.cue.kind) < 0) {
              err('H003', hpath + '.cue.kind', 'cue.kind 必须在 ' + CUE_KINDS.join('|') + ' 内');
            }
            if (!isStrId(hp.cue.hint)) err('H003', hpath + '.cue.hint', 'cue.hint 必须是非空字符串（视觉线索文案）');
          }

          if (isObj(hp.reward)) {
            if (!isStrId(hp.reward.type) || HIDDEN_REWARD_TYPES.indexOf(hp.reward.type) < 0) {
              err('H007', hpath + '.reward.type', 'reward.type 必须在 ' + HIDDEN_REWARD_TYPES.join('|') + ' 内');
            }
            if (!isStrId(hp.reward.ref)) err('H007', hpath + '.reward.ref', 'reward.ref 必须是非空字符串');
          }

          // embedded route：hidden:true + 折线不越出 [0, worldW] + 复用 GroundRoute 折线规则
          if (isObj(hp.route)) {
            stats.hiddenRoutes++;
            var erp = hp.route;
            var erpath = hpath + '.route';
            if (erp.hidden !== true) err('H005', erpath + '.hidden', '暗道 embedded route 必须 hidden:true');
            if (isStrId(erp.id)) {
              if (routeIdsLocal[erp.id]) err('R002', erpath + '.id', '暗道 route id "' + erp.id + '" 与图内已有 route id 冲突');
              routeIdsLocal[erp.id] = true;
              ctx.routePts[erp.id] = isArr(erp.groundPoints) ? erp.groundPoints : [];
              ctx.routeDefById[erp.id] = { level: erp.level, hidden: erp.hidden };
              ctx.embeddedIds.push(erp.id);
            }
            if (erp.hidden === true && !isStrId(erp.occluder)) {
              err('R008', erpath + '.occluder', '暗道 embedded route 必须提供 occluder');
            }
            var epts = isArr(erp.groundPoints) ? erp.groundPoints : [];
            if (epts.length > 0 && isNum(m.worldW) && isNum(epts[0][0]) && isNum(epts[epts.length - 1][0])) {
              var eMin = epts[0][0], eMax = epts[epts.length - 1][0];
              if (eMin < 0 || eMax > m.worldW) {
                err('H005', erpath + '.groundPoints', '暗道折线越出 [0, worldW]（实际 ' + eMin + '..' + eMax + '）');
              }
            }
            checkGroundPoints(erp.groundPoints, erpath + '.groundPoints', m.worldW, false);
          }

          // hiddenPath.exits 结构（引用与配对在 Phase B）
          if (isArr(hp.exits)) {
            for (var hei = 0; hei < hp.exits.length; hei++) {
              collectExit(hp.exits[hei], hpath + '.exits[' + hei + ']', ctx);
            }
            // H006：至少一个出口返回图级 route 或跨图
            var hasWayOut = false;
            for (var hoi = 0; hoi < hp.exits.length; hoi++) {
              var hoe = hp.exits[hoi];
              if (!isObj(hoe)) continue;
              if (isStrId(hoe.toMap) || (isStrId(hoe.toRoute) && ctx.mapRouteIds.indexOf(hoe.toRoute) >= 0)) hasWayOut = true;
            }
            if (!hasWayOut) err('H006', hpath + '.exits', '暗道没有任何出口返回图级 route 或跨图（暗道死路）');
          }
        }

        // ---- 图级 exits 结构 ----
        if (isArr(m.exits)) {
          for (var ei = 0; ei < m.exits.length; ei++) {
            collectExit(m.exits[ei], mpath + '.exits[' + ei + ']', ctx);
          }
        } else {
          err('M001', mpath + '.exits', 'exits 必须是数组（收到 ' + typeOf(m.exits) + '）');
        }

        // ---- landmarks（L001 结构部分）----
        if (!isArr(m.landmarks)) err('M001', mpath + '.landmarks', 'landmarks 必须是数组');
        else for (var li = 0; li < m.landmarks.length; li++) {
          var lm = m.landmarks[li];
          var lpath = mpath + '.landmarks[' + li + ']';
          if (!isObj(lm)) { err('L001', lpath, 'landmark 必须是对象'); continue; }
          stats.landmarks++;
          var lMiss = [];
          if (!isStrId(lm.id)) lMiss.push('id');
          if (!isStrId(lm.kind) || LANDMARK_KINDS.indexOf(lm.kind) < 0) lMiss.push('kind(' + LANDMARK_KINDS.join('|') + ')');
          if (!isStrId(lm.label)) lMiss.push('label');
          if (!isStrId(lm.route)) lMiss.push('route');
          if (!isNum(lm.x)) lMiss.push('x');
          if (lMiss.length) err('L001', lpath, 'landmark 缺少必填字段或域非法: ' + lMiss.join(', '));
          registerGlobalId(lm.id, lpath + '.id', 'landmark');
          ctx.landmarks.push({ def: lm, path: lpath });
        }

        // ---- chests（C001 结构部分）----
        if (!isArr(m.chests)) err('M001', mpath + '.chests', 'chests 必须是数组');
        else for (var ci = 0; ci < m.chests.length; ci++) {
          var ch = m.chests[ci];
          var cpath = mpath + '.chests[' + ci + ']';
          if (!isObj(ch)) { err('C001', cpath, 'chest 必须是对象'); continue; }
          stats.chests++;
          var cMiss = [];
          if (!isStrId(ch.id)) cMiss.push('id');
          if (!isStrId(ch.label)) cMiss.push('label');
          if (!isStrId(ch.route)) cMiss.push('route');
          if (!isNum(ch.x)) cMiss.push('x');
          if (!isObj(ch.reward)) cMiss.push('reward');
          if (cMiss.length) err('C001', cpath, 'chest 缺少必填字段: ' + cMiss.join(', '));
          if (isObj(ch.reward) && isStrId(ch.reward.type) && CHEST_REWARD_TYPES.indexOf(ch.reward.type) < 0) {
            warn('W-C001', cpath + '.reward.type', 'chest reward.type "' + ch.reward.type + '" 不在契约枚举超集 [' + CHEST_REWARD_TYPES.join('|') + '] 内');
          }
          registerGlobalId(ch.id, cpath + '.id', 'chest');
          ctx.chests.push({ def: ch, path: cpath });
        }

        // ---- encounters（N001/N003/N004 结构部分）----
        if (!isArr(m.encounters)) err('M001', mpath + '.encounters', 'encounters 必须是数组');
        else for (var ni = 0; ni < m.encounters.length; ni++) {
          var en = m.encounters[ni];
          var npath = mpath + '.encounters[' + ni + ']';
          if (!isObj(en)) { err('N001', npath, 'encounter 必须是对象'); continue; }
          stats.encounters++;
          var nMiss = [];
          var nNeed = ['id', 'name', 'route', 'range', 'startX', 'speed', 'chaseSpeed', 'aggroRadius', 'sightRange', 'enemyGroup', 'rewardTier'];
          for (var nn = 0; nn < nNeed.length; nn++) if (en[nNeed[nn]] === undefined) nMiss.push(nNeed[nn]);
          if (nMiss.length) err('N001', npath, 'encounter 缺少必填字段: ' + nMiss.join(', '));
          if (!isArr(en.enemyGroup) || en.enemyGroup.length === 0) err('N003', npath + '.enemyGroup', 'enemyGroup 必须是非空数组');
          else for (var eg = 0; eg < en.enemyGroup.length; eg++) {
            if (!isStrId(en.enemyGroup[eg])) err('N003', npath + '.enemyGroup[' + eg + ']', 'enemyGroup 元素必须是非空字符串（enemyId）');
          }
          registerGlobalId(en.id, npath + '.id', 'encounter');
          ctx.encounters.push({ def: en, path: npath });
        }
      }
    }

    // ================= Phase B：引用解析与图结构 =================

    // ---- spawn 引用（SP002）----
    var spawnMapRefs = {};
    if (spawnDefs) {
      for (var si2 = 0; si2 < spawnList.length; si2++) {
        var sp = spawnList[si2];
        var sd2 = sp.def;
        if (!isObj(sd2) || !isStrId(sd2.map) || !isStrId(sd2.route)) continue;
        var targetCtx = mapIndex[sd2.map];
        if (!targetCtx) { err('SP002', sp.path + '.map', 'spawn.map "' + sd2.map + '" 未注册'); continue; }
        spawnMapRefs[sd2.map] = (spawnMapRefs[sd2.map] || 0) + 1;
        if (!targetCtx.routePts[sd2.route]) {
          err('SP002', sp.path + '.route', 'spawn.route "' + sd2.route + '" 在图 ' + sd2.map + ' 中不存在');
        } else {
          var sb = routeBounds(targetCtx.routePts[sd2.route]);
          if (sb && isNum(sd2.x) && (sd2.x < sb.min || sd2.x > sb.max)) {
            err('SP002', sp.path + '.x', 'spawn.x=' + sd2.x + ' 越出 route "' + sd2.route + '" 覆盖 [' + sb.min + ', ' + sb.max + ']');
          }
        }
        if (isNum(sd2.facing) && sd2.facing !== 1 && sd2.facing !== -1) {
          err('SP002', sp.path + '.facing', 'spawn.facing 必须为 1 或 -1（收到 ' + sd2.facing + '）');
        }
      }
    }

    var mapKeyList = Object.keys(mapIndex);

    // ---- M003 map.zoneId 引用 ----
    for (var mk = 0; mk < mapKeyList.length; mk++) {
      var mctx = mapIndex[mapKeyList[mk]];
      if (mctx.zoneIdChecked) continue;
      mctx.zoneIdChecked = true;
      if (!isStrId(mctx.zoneIdRef)) err('M003', mctx.path + '.zoneId', 'map.zoneId 必须是非空字符串');
      else if (!zoneIds[mctx.zoneIdRef]) err('M003', mctx.path + '.zoneId', 'map.zoneId "' + mctx.zoneIdRef + '" 未注册（zone id 不存在）');
    }

    // ---- 每图实体引用 ----
    for (var mk2 = 0; mk2 < mapKeyList.length; mk2++) {
      var key = mapKeyList[mk2];
      var cx = mapIndex[key];

      // 出口引用与语义（E003上下文/E004/E005/E006/E008/E011）
      for (var exi = 0; exi < cx.exits.length; exi++) {
        var ee = cx.exits[exi];
        var ed = ee.def;
        var epath2 = ee.path;

        var routePtsRef = null;
        if (isStrId(ed.route)) {
          if (!cx.routePts[ed.route]) err('E004', epath2 + '.route', 'exit.route "' + ed.route + '" 在图 ' + key + ' 中不存在（图级与暗道 route 均未命中）');
          else routePtsRef = cx.routePts[ed.route];
        }

        if (routePtsRef && isArr(ed.pos) && ed.pos.length === 2 && isNum(ed.pos[0]) && isNum(ed.pos[1])) {
          var eb = routeBounds(routePtsRef);
          if (eb && (ed.pos[0] < eb.min || ed.pos[0] > eb.max)) {
            err('E005', epath2 + '.pos', 'exit.pos.x=' + ed.pos[0] + ' 越出 route "' + ed.route + '" 覆盖 [' + eb.min + ', ' + eb.max + ']');
          }
          var gy = groundYAt(routePtsRef, ed.pos[0]);
          if (isFinite(gy)) {
            var dyAbs = Math.abs(ed.pos[1] - gy);
            if (dyAbs > POS_Y_ERR_TOL) err('E005', epath2 + '.pos[1]', 'exit.pos.y=' + ed.pos[1] + ' 与 route 在 x=' + ed.pos[0] + ' 处的插值地面 y=' + gy + ' 偏差 ' + dyAbs.toFixed(1) + ' > ' + POS_Y_ERR_TOL);
            else if (dyAbs > POS_Y_WARN_TOL) warn('W-E005', epath2 + '.pos[1]', 'exit.pos.y 与插值地面 y=' + gy + ' 偏差 ' + dyAbs.toFixed(1) + '（>' + POS_Y_WARN_TOL + '，建议对齐）');
          }
        }

        var hasToMap = isStrId(ed.toMap);
        var hasToRoute = isStrId(ed.toRoute);

        if (hasToMap && hasToRoute) {
          err('E006', epath2, 'toMap("' + ed.toMap + '") 与 toRoute("' + ed.toRoute + '") 互斥，不得并存');
        } else if (!hasToMap && !hasToRoute) {
          err('E006', epath2, 'exit 必须提供 toMap（跨图）或 toRoute（图内换层）之一');
        } else if (hasToMap && !mapIndex[ed.toMap]) {
          err('E006', epath2 + '.toMap', 'toMap "' + ed.toMap + '" 未注册（目标图不存在）');
        } else if (hasToRoute && !cx.routePts[ed.toRoute]) {
          err('E006', epath2 + '.toRoute', 'toRoute "' + ed.toRoute + '" 在图 ' + key + ' 中不存在');
        }

        if ((ed.side === 'up' || ed.side === 'down') && hasToMap) {
          err('E003', epath2 + '.side', 'side "' + ed.side + '" 仅允许图内换层（本出口为跨图 toMap=' + ed.toMap + '）');
        }

        if (hasToMap && mapIndex[ed.toMap]) {
          if (!isStrId(ed.toSpawn) || !spawnDefs || !isObj(spawnDefs[ed.toSpawn])) {
            err('E008', epath2 + '.toSpawn', 'toSpawn ' + JSON.stringify(ed.toSpawn || null) + ' 必须在 spawn 注册表中存在');
          } else if (spawnDefs[ed.toSpawn].map !== ed.toMap) {
            err('E008', epath2 + '.toSpawn', 'spawn "' + ed.toSpawn + '" 注册在图 ' + spawnDefs[ed.toSpawn].map + '，与 toMap "' + ed.toMap + '" 不一致');
          }
        }

        if (ed.requiresFlag !== undefined && ed.requiresFlag !== null && ed.requiresFlag !== '' && ed.requiresFlag !== false) {
          if (!isStrId(ed.lockedHint)) {
            err('E011', epath2 + '.lockedHint', 'requiresFlag 出口必须提供 lockedHint（锁定提示文案）');
          }
        }
      }

      // H004 entry 引用
      for (var hpi = 0; hpi < cx.hiddenPaths.length; hpi++) {
        var hpd = cx.hiddenPaths[hpi];
        var entry = hpd.def.entry;
        if (!isObj(entry)) continue;
        if (!isStrId(entry.route)) { err('H004', hpd.path + '.entry.route', 'entry.route 必须是非空字符串'); continue; }
        if (!cx.routePts[entry.route]) {
          err('H004', hpd.path + '.entry.route', 'entry.route "' + entry.route + '" 在图 ' + key + ' 中不存在');
        } else {
          var hpb = routeBounds(cx.routePts[entry.route]);
          if (hpb && isNum(entry.x) && (entry.x < hpb.min || entry.x > hpb.max)) {
            err('H004', hpd.path + '.entry.x', 'entry.x=' + entry.x + ' 越出 route "' + entry.route + '" 覆盖 [' + hpb.min + ', ' + hpb.max + ']');
          }
        }
      }

      // L001 / C001 route 引用与 x 覆盖
      for (var lli = 0; lli < cx.landmarks.length; lli++) {
        var lmd = cx.landmarks[lli];
        if (!isStrId(lmd.def.route)) continue;
        if (!cx.routePts[lmd.def.route]) err('L001', lmd.path + '.route', 'route "' + lmd.def.route + '" 在图 ' + key + ' 中不存在');
        else {
          var lb = routeBounds(cx.routePts[lmd.def.route]);
          if (lb && isNum(lmd.def.x) && (lmd.def.x < lb.min || lmd.def.x > lb.max)) {
            err('L001', lmd.path + '.x', 'x=' + lmd.def.x + ' 越出 route "' + lmd.def.route + '" 覆盖 [' + lb.min + ', ' + lb.max + ']');
          }
        }
      }
      for (var cci = 0; cci < cx.chests.length; cci++) {
        var chd = cx.chests[cci];
        if (!isStrId(chd.def.route)) continue;
        if (!cx.routePts[chd.def.route]) err('C001', chd.path + '.route', 'route "' + chd.def.route + '" 在图 ' + key + ' 中不存在');
        else {
          var cb = routeBounds(cx.routePts[chd.def.route]);
          if (cb && isNum(chd.def.x) && (chd.def.x < cb.min || chd.def.x > cb.max)) {
            err('C001', chd.path + '.x', 'x=' + chd.def.x + ' 越出 route "' + chd.def.route + '" 覆盖 [' + cb.min + ', ' + cb.max + ']');
          }
        }
      }

      // N002 / N004
      for (var nni = 0; nni < cx.encounters.length; nni++) {
        var end = cx.encounters[nni];
        var rng = end.def.range;
        var rngOk = isArr(rng) && rng.length === 2 && isNum(rng[0]) && isNum(rng[1]);
        if (isStrId(end.def.route)) {
          if (!cx.routePts[end.def.route]) {
            err('N002', end.path + '.route', 'encounter.route "' + end.def.route + '" 在图 ' + key + ' 中不存在');
          } else if (rngOk) {
            var nb = routeBounds(cx.routePts[end.def.route]);
            if (nb && (rng[0] < nb.min || rng[1] > nb.max)) {
              err('N002', end.path + '.range', 'range [' + rng[0] + ', ' + rng[1] + '] 未完全落在 route "' + end.def.route + '" 覆盖 [' + nb.min + ', ' + nb.max + '] 内');
            }
          }
        }
        if (rngOk) {
          if (rng[0] >= rng[1]) err('N002', end.path + '.range', 'range 必须有序 x1 < x2（收到 [' + rng[0] + ', ' + rng[1] + ']）');
          if (isNum(end.def.startX) && (end.def.startX < rng[0] || end.def.startX > rng[1])) {
            warn('W-N002', end.path + '.startX', 'startX=' + end.def.startX + ' 不在 range [' + rng[0] + ', ' + rng[1] + '] 内');
          }
          if (end.def.isFear === true && isNum(end.def.sightRange) && end.def.sightRange > (rng[1] - rng[0]) / 2) {
            err('N004', end.path + '.sightRange', 'FEAR sightRange=' + end.def.sightRange + ' > range 长度一半 ' + ((rng[1] - rng[0]) / 2) + '（防开局必遇红线）');
          }
        }
      }

      // W-G004 spawn 覆盖提示
      if (!spawnMapRefs[key]) {
        warn('W-G004', cx.path, '图 ' + key + ' 未被任何 spawn 引用（快达/续档可能无法定位该图）');
      }
    }

    // ---- E012/E013 跨图边成对且 side 相对 ----
    var exitsByMap = {};
    for (var axi = 0; axi < allExits.length; axi++) {
      var ae = allExits[axi];
      if (!ae.mapId) continue;
      if (!exitsByMap[ae.mapId]) exitsByMap[ae.mapId] = [];
      exitsByMap[ae.mapId].push(ae);
    }
    for (var pxi = 0; pxi < allExits.length; pxi++) {
      var pe = allExits[pxi];
      var pd = pe.def;
      if (!pe.mapId || !isStrId(pd.toMap) || !mapIndex[pd.toMap]) continue;
      var cands = exitsByMap[pd.toMap] || [];
      var foundPair = false;
      var foundOpposite = false;
      for (var pci = 0; pci < cands.length; pci++) {
        var cf = cands[pci];
        if (cf.def.toMap === pe.mapId) {
          foundPair = true;
          if (OPPOSITE_SIDE[pd.side] && cf.def.side === OPPOSITE_SIDE[pd.side]) foundOpposite = true;
        }
      }
      if (!foundPair) {
        err('E012', pe.path, '跨图边缺少配对回边：图 ' + pd.toMap + ' 中没有 toMap="' + pe.mapId + '" 的出口');
      } else if (!foundOpposite) {
        err('E013', pe.path + '.side', '跨图边两端 side 不相对：本端 side="' + pd.side + '"，图 ' + pd.toMap + ' 的回边没有 side="' + (OPPOSITE_SIDE[pd.side] || '?') + '"');
      }
    }

    // ---- G000/G001/G002 世界连通性 ----
    var startSpawn = spawnDefs ? spawnDefs[START_SPAWN_ID] : null;
    if (!isObj(startSpawn)) {
      err('G000', 'spawnPoints.' + START_SPAWN_ID, 'spawn 注册表缺少契约起点 "' + START_SPAWN_ID + '"');
    } else if (isStrId(startSpawn.map) && mapIndex[startSpawn.map]) {
      var adjF = {};
      var adjR = {};
      var mapKeys2 = Object.keys(mapIndex);
      for (var ai = 0; ai < mapKeys2.length; ai++) { adjF[mapKeys2[ai]] = []; adjR[mapKeys2[ai]] = []; }
      for (var gxi = 0; gxi < allExits.length; gxi++) {
        var ge = allExits[gxi];
        if (!ge.mapId || !isStrId(ge.def.toMap) || !mapIndex[ge.def.toMap]) continue;
        adjF[ge.mapId].push(ge.def.toMap);
        adjR[ge.def.toMap].push(ge.mapId);
      }
      var fwd = bfsReach(adjF, startSpawn.map);
      var unreachable = [];
      for (var ui = 0; ui < mapKeys2.length; ui++) {
        if (!fwd[mapKeys2[ui]]) unreachable.push(mapKeys2[ui]);
      }
      if (unreachable.length) {
        err('G001', 'zones', '从 spawn "' + START_SPAWN_ID + '"（图 ' + startSpawn.map + '）出发 BFS 存在不可达图: ' + unreachable.join(', '));
      }
      var back = bfsReach(adjR, startSpawn.map);
      var trapped = [];
      for (var ti = 0; ti < mapKeys2.length; ti++) {
        if (fwd[mapKeys2[ti]] && !back[mapKeys2[ti]]) trapped.push(mapKeys2[ti]);
      }
      if (trapped.length) {
        err('G002', 'zones', '以下图无法返回起点图 ' + startSpawn.map + '（单向陷阱）: ' + trapped.join(', '));
      }
    }

    // ---- W-G005 图内换层 route 有向图强连通（告警）----
    for (var wi = 0; wi < mapKeyList.length; wi++) {
      var wkey = mapKeyList[wi];
      var wctx = mapIndex[wkey];
      var nodes = {};
      var mr2, er2;
      for (mr2 = 0; mr2 < wctx.mapRouteIds.length; mr2++) nodes[wctx.mapRouteIds[mr2]] = true;
      for (er2 = 0; er2 < wctx.embeddedIds.length; er2++) nodes[wctx.embeddedIds[er2]] = true;
      var adj = {};
      var nodeKeys = Object.keys(nodes);
      for (var nj = 0; nj < nodeKeys.length; nj++) adj[nodeKeys[nj]] = [];
      var edges = [];
      for (var wei = 0; wei < wctx.exits.length; wei++) {
        var we = wctx.exits[wei].def;
        if (isStrId(we.toRoute) && nodes[we.route] && nodes[we.toRoute] && we.route !== we.toRoute) {
          adj[we.route].push(we.toRoute);
          edges.push([we.route, we.toRoute]);
        }
      }
      for (var whi = 0; whi < wctx.hiddenPaths.length; whi++) {
        var whp = wctx.hiddenPaths[whi].def;
        if (isObj(whp.entry) && isObj(whp.route) && isStrId(whp.route.id) &&
            nodes[whp.entry.route] && nodes[whp.route.id] && whp.entry.route !== whp.route.id) {
          adj[whp.entry.route].push(whp.route.id);
          edges.push([whp.entry.route, whp.route.id]);
        }
      }
      for (var ej = 0; ej < edges.length; ej++) {
        var reachSet = bfsReach(adj, edges[ej][1]);
        if (!reachSet[edges[ej][0]]) {
          warn('W-G005', wctx.path, '图内换层 route 有向图不满足强连通：route "' + edges[ej][1] + '" 无法回到 "' + edges[ej][0] + '"（可能单向陷阱）');
          break;
        }
      }
    }

    // ---- G003 无死路：非主链 route 与暗道终点必须有特征 ----
    for (var di = 0; di < mapKeyList.length; di++) {
      var dkey = mapKeyList[di];
      var dctx = mapIndex[dkey];
      var features = {}; // routeId -> [{ x, what }]
      var embeddedEntryX = {}; // 暗道内嵌 routeId -> 入口 x（入口端豁免死路检查）

      for (var fei = 0; fei < dctx.exits.length; fei++) {
        var fex = dctx.exits[fei].def;
        if (isStrId(fex.route) && isArr(fex.pos) && fex.pos.length === 2 && isNum(fex.pos[0])) {
          if (!features[fex.route]) features[fex.route] = [];
          features[fex.route].push({ x: fex.pos[0], what: 'exit:' + (fex.id || '?') });
        }
      }
      for (var fli = 0; fli < dctx.landmarks.length; fli++) {
        var flm = dctx.landmarks[fli].def;
        if (isStrId(flm.route) && isNum(flm.x)) {
          if (!features[flm.route]) features[flm.route] = [];
          features[flm.route].push({ x: flm.x, what: 'landmark:' + (flm.id || '?') });
        }
      }
      for (var fci = 0; fci < dctx.chests.length; fci++) {
        var fch = dctx.chests[fci].def;
        if (isStrId(fch.route) && isNum(fch.x)) {
          if (!features[fch.route]) features[fch.route] = [];
          features[fch.route].push({ x: fch.x, what: 'chest:' + (fch.id || '?') });
        }
      }
      for (var fhi = 0; fhi < dctx.hiddenPaths.length; fhi++) {
        var fhpd = dctx.hiddenPaths[fhi].def;
        if (isObj(fhpd.entry) && isStrId(fhpd.entry.route) && isNum(fhpd.entry.x)) {
          if (!features[fhpd.entry.route]) features[fhpd.entry.route] = [];
          features[fhpd.entry.route].push({ x: fhpd.entry.x, what: 'hiddenPath-entry:' + (fhpd.id || '?') });
        }
        // 裁定（2026-12-25）：暗道自身出口（hiddenPath.exits）也是其内嵌 route 端点的合法特征，
        // 否则「单向穿行式暗道」（尽头直接过图）会被误判死路
        if (isObj(fhpd.route) && isStrId(fhpd.route.id)) {
          embeddedEntryX[fhpd.route.id] = isNum(fhpd.entry && fhpd.entry.x) ? fhpd.entry.x : null;
        }
        if (isArr(fhpd.exits)) {
          for (var fhei = 0; fhei < fhpd.exits.length; fhei++) {
            var fhpe = fhpd.exits[fhei];
            if (isObj(fhpe) && isStrId(fhpe.route) && isArr(fhpe.pos) && fhpe.pos.length === 2 && isNum(fhpe.pos[0])) {
              if (!features[fhpe.route]) features[fhpe.route] = [];
              features[fhpe.route].push({ x: fhpe.pos[0], what: 'hiddenPath-exit:' + (fhpe.id || fhpd.id || '?') });
            }
          }
        }
      }

      var routeIdList = Object.keys(dctx.routePts);
      for (var dri = 0; dri < routeIdList.length; dri++) {
        var drId = routeIdList[dri];
        var drPts = dctx.routePts[drId];
        if (!isArr(drPts) || drPts.length === 0) continue;
        var isEmbedded = dctx.embeddedIds.indexOf(drId) >= 0;
        var rd = dctx.routeDefById[drId];
        // 主链豁免：图级 route 且 level===1 且非 hidden；暗道 embedded route 一律参与死路检查
        if (!isEmbedded && rd && rd.level === 1 && rd.hidden === false) continue;

        var ends = [drPts[0][0], drPts[drPts.length - 1][0]];
        // 裁定（2026-12-25）：暗道内嵌 route 的入口端与 entry 语义天然连通（玩家由此走入），
        // 仅检查远离入口的一端；出口端已有 hiddenPath.exits 特征兜底
        if (isEmbedded && embeddedEntryX[drId] !== undefined && embeddedEntryX[drId] !== null) {
          ends = Math.abs(ends[0] - embeddedEntryX[drId]) >= Math.abs(ends[1] - embeddedEntryX[drId]) ? [ends[0]] : [ends[1]];
        }
        for (var dei = 0; dei < ends.length; dei++) {
          var endX = ends[dei];
          var near = null;
          var flist = features[drId] || [];
          for (var dfi = 0; dfi < flist.length; dfi++) {
            if (Math.abs(flist[dfi].x - endX) <= DEADEND_TOL) { near = flist[dfi]; break; }
          }
          if (!near) {
            err('G003', dctx.path + ' route:' + drId, '非主链 route "' + drId + '" 端点 x=' + endX + ' 附近 ' + DEADEND_TOL + 'px 内没有 landmark/chest/exit/hiddenPath（死路）');
          }
        }
      }
    }

    return finish();
  }

  return {
    TARGET_SCHEMA: TARGET_SCHEMA,
    validateTopologyV3: validateTopologyV3,
    RULES: RULES,
    groundYAt: groundYAt,
    OPPOSITE_SIDE: OPPOSITE_SIDE,
    ruleCount: ruleCount
  };
}));
