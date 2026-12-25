// 《雾灯图书馆》v1.1 B 包（世界扩容与内容）：map_topology_v3 / story_hooks / encounter_additions 离线结构自检
// 运行方式：node verify_content_v3.js   （纯 ES5，零第三方依赖，确定性输出）
'use strict';

var fs = require('fs');
var path = require('path');
var cp = require('child_process');

var DIR = __dirname;
var TOPO_PATH = path.join(DIR, 'map_topology_v3.json');
var HOOKS_PATH = path.join(DIR, 'story_hooks.json');
var ADDS_PATH = path.join(DIR, 'encounter_additions.json');
var COMBAT_PATH = path.resolve(DIR, '..', '..', '..', 'data', 'combat_bundle_v3.json');

var passed = 0;
function assert(cond, msg) {
  if (!cond) {
    throw new Error('ASSERTION FAILED: ' + msg);
  }
  passed += 1;
}

// ============ 契约基准（逐字取自《v1.1-接口契约-地图引擎v3》§3.1 / §3.2） ============
var CONTRACT_ZONES = [
  { id: 'hall', name: '夜班大厅', maps: [['hall_entry', '夜班大厅 · 借还台'], ['hall_annex', '馆藏回廊']] },
  { id: 'street', name: '雾灯长街', maps: [['street_west', '长街西段（旧书摊）'], ['street_east', '东段（灯架巷）'], ['clocktower_plaza', '钟楼前庭']] },
  { id: 'corridor', name: '旧书长廊', maps: [['corridor_front', '前段'], ['corridor_mid', '中庭夹层'], ['corridor_deep', '深处']] },
  { id: 'vault', name: '隐藏书库', maps: [['vault_gallery', '书桥'], ['vault_pier', '纸码头']] },
  { id: 'binder', name: '街尾装订铺', maps: [['binder_shop', '铺面'], ['binder_attic', '阁楼织带间'], ['clock_back', '钟盘背面']] },
  { id: 'bridge', name: '余烬桥头', maps: [['bridge_upper', '桥面'], ['bridge_under', '桥洞河滩'], ['workshop_indoor', '工坊内景']] },
  { id: 'riverside', name: '河滩', maps: [['river_flat', '苇丛下游'], ['river_culvert', '旧排水暗渠']] },
  { id: 'highland_base', name: '灯塔山麓', maps: [['highland_path', '山道麓口'], ['highland_gate', '山道石门']] },
  { id: 'highland_mid', name: '灯塔山脊', maps: [['highland_ridge', '山脊雾林'], ['highland_shrine', '旧灯龛']] },
  { id: 'highland_top', name: '灯塔', maps: [['lighthouse_stair', '盘梯'], ['lighthouse_top', '灯室']] },
  { id: 'wharf', name: '码头旧仓', maps: [['wharf_yard', '货场'], ['wharf_loft', '阁架']] },
  { id: 'trial', name: '灯塔回廊', maps: [['corridor_of_light', '雾潮试炼（挑战关）']] },
  { id: 'waterway', name: '藻痕水道', maps: [['algae_canal', '泛舟'], ['algae_grotto', '水穴']] }
];

// 27 条跨图边（双向各一 Exit，side 相对）：[mapA, kindA, sideA, mapB, kindB, sideB]
var CONTRACT_EDGES = [
  ['hall_annex', 'edge', 'right', 'street_west', 'edge', 'left'],
  ['street_west', 'edge', 'right', 'street_east', 'edge', 'left'],
  ['street_east', 'edge', 'right', 'clocktower_plaza', 'edge', 'left'],
  ['clocktower_plaza', 'stairs', 'right', 'corridor_front', 'stairs', 'left'],
  ['corridor_front', 'edge', 'right', 'corridor_mid', 'edge', 'left'],
  ['corridor_mid', 'edge', 'right', 'corridor_deep', 'edge', 'left'],
  ['corridor_front', 'door', 'right', 'vault_gallery', 'door', 'left'],
  ['vault_gallery', 'edge', 'right', 'vault_pier', 'edge', 'left'],
  ['street_east', 'edge', 'right', 'binder_shop', 'edge', 'left'],
  ['binder_shop', 'stairs', 'right', 'binder_attic', 'stairs', 'left'],
  ['binder_attic', 'ladder', 'right', 'clock_back', 'ladder', 'left'],
  ['street_east', 'stairs', 'right', 'bridge_upper', 'stairs', 'left'],
  ['bridge_upper', 'slope', 'right', 'bridge_under', 'slope', 'left'],
  ['bridge_under', 'door', 'right', 'workshop_indoor', 'door', 'left'],
  ['bridge_under', 'slope', 'right', 'river_flat', 'slope', 'left'],
  ['river_flat', 'edge', 'right', 'river_culvert', 'edge', 'left'],
  ['street_west', 'slope', 'right', 'highland_path', 'slope', 'left'],
  ['highland_path', 'edge', 'right', 'highland_gate', 'edge', 'left'],
  ['highland_gate', 'edge', 'right', 'highland_ridge', 'edge', 'left'],
  ['highland_ridge', 'edge', 'right', 'highland_shrine', 'edge', 'left'],
  ['highland_shrine', 'stairs', 'right', 'lighthouse_stair', 'stairs', 'left'],
  ['lighthouse_stair', 'edge', 'right', 'lighthouse_top', 'edge', 'left'],
  ['lighthouse_top', 'door', 'right', 'corridor_of_light', 'door', 'left'],
  ['bridge_under', 'edge', 'right', 'wharf_yard', 'edge', 'left'],
  ['wharf_yard', 'ladder', 'right', 'wharf_loft', 'ladder', 'left'],
  ['river_culvert', 'boat', 'right', 'algae_canal', 'boat', 'left'],
  ['algae_canal', 'edge', 'right', 'algae_grotto', 'edge', 'left']
];
// 契约 §3.1 表格枚举了 hall 双图，但 §3.2 未列 hall 内部衔接边；为达成全图连通与序幕教学流程，
// 本包补充 hall_entry⇄hall_annex 双向边（已在上报 HANDOFF 中向总控报备，供裁定）。
var SUPPLEMENTAL_EDGES = [
  ['hall_entry', 'edge', 'right', 'hall_annex', 'edge', 'left']
];

var MAIN_MAZE = ['corridor_front', 'corridor_mid', 'corridor_deep', 'binder_shop', 'binder_attic', 'clock_back',
  'bridge_upper', 'bridge_under', 'highland_path', 'highland_gate', 'highland_ridge', 'highland_shrine',
  'lighthouse_stair', 'wharf_yard', 'corridor_of_light', 'algae_canal'];

var EXIT_KINDS = ['edge', 'stairs', 'slope', 'ladder', 'door', 'hatch', 'boat'];
var EXIT_SIDES = ['left', 'right', 'up', 'down'];
var EXIT_ANIMS = ['walkoff', 'climb', 'descend', 'enter', 'dive', 'row'];
var MUSIC = ['street', 'corridor', 'reunion'];
var PARTICLES = ['dust', 'mist', 'paper', 'fireflies', 'none'];
var LM_KINDS = ['npc', 'clue', 'decor', 'save'];
var CUE_KINDS = ['crack', 'moths', 'glow', 'shadow', 'ripple'];
var REWARD_TYPES = ['shards', 'oil', 'card', 'material', 'lore', 'enchant_item'];
var TIERS = ['normal', 'fear_elite', 'boss'];

// ============ 工具 ============
function interpY(pts, x) {
  if (x <= pts[0][0]) return pts[0][1];
  var last = pts[pts.length - 1];
  if (x >= last[0]) return last[1];
  for (var i = 1; i < pts.length; i++) {
    if (x <= pts[i][0]) {
      var a = pts[i - 1], b = pts[i];
      var t = (x - a[0]) / (b[0] - a[0]);
      return a[1] + (b[1] - a[1]) * t;
    }
  }
  return last[1];
}
function routeSpan(r) {
  var pts = r.groundPoints;
  return [pts[0][0], pts[pts.length - 1][0]];
}
function inSpan(r, x, pad) {
  var s = routeSpan(r);
  return x >= s[0] - (pad || 0) && x <= s[1] + (pad || 0);
}

// ============ 检查组 ============
function checkParseAndSchema(topo, hooks, adds, combat) {
  assert(topo && typeof topo === 'object', 'map_topology_v3.json 解析失败');
  assert(hooks && typeof hooks === 'object', 'story_hooks.json 解析失败');
  assert(adds && typeof adds === 'object', 'encounter_additions.json 解析失败');
  assert(combat && typeof combat === 'object', 'combat_bundle_v3.json 读取失败');
  assert(topo.schemaVersion === 'foglamp.natural_map.v3', 'schemaVersion 必须为 foglamp.natural_map.v3');
  assert(hooks.schema_version === 'foglamp.story_hooks.v1', 'story_hooks schema_version 不正确');
  assert(adds.schema_version === 'foglamp.combat.v3.additions.v1', 'encounter_additions schema_version 不正确');
  assert(combat.schema_version === 'foglamp.combat.v3', 'combat_bundle_v3 schema_version 不正确');
  var raw = fs.readFileSync(TOPO_PATH, 'utf8');
  assert(raw.indexOf('"auto": false') < 0 && raw.indexOf('"auto":false') < 0, '拓扑数据中存在 auto:false 出口');
  console.log('[PASS] 4 份 JSON 可解析；schemaVersion：map=foglamp.natural_map.v3 / hooks=foglamp.story_hooks.v1 / additions=foglamp.combat.v3.additions.v1 / combat=foglamp.combat.v3；全数据零 auto:false。');
}

function checkEnumeration(topo) {
  assert(Array.isArray(topo.zones) && topo.zones.length === CONTRACT_ZONES.length,
    '区域数应为 ' + CONTRACT_ZONES.length + '（契约 §3.1 枚举），实际 ' + (topo.zones || []).length);
  var allIds = {};
  for (var i = 0; i < CONTRACT_ZONES.length; i++) {
    var cz = CONTRACT_ZONES[i];
    var z = topo.zones[i];
    assert(z.id === cz.id, '第 ' + (i + 1) + ' 区域应为 ' + cz.id + '，实际 ' + z.id);
    assert(z.name === cz.name, z.id + ' 区域名应为「' + cz.name + '」，实际「' + z.name + '」');
    assert(typeof z.layerTag === 'string' && z.layerTag.length > 0, z.id + ' 缺 layerTag');
    assert(typeof z.accent === 'string' && z.accent.charAt(0) === '#', z.id + ' 缺 accent 色');
    assert(Array.isArray(z.maps) && z.maps.length === cz.maps.length, z.id + ' 地图数应为 ' + cz.maps.length);
    for (var j = 0; j < cz.maps.length; j++) {
      var m = z.maps[j];
      assert(m.id === cz.maps[j][0], z.id + ' 第 ' + (j + 1) + ' 图 id 应为 ' + cz.maps[j][0] + '，实际 ' + m.id);
      assert(m.name.indexOf(cz.maps[j][1]) >= 0, m.id + ' 名称应含契约名「' + cz.maps[j][1] + '」，实际「' + m.name + '」');
      assert(m.zoneId === cz.id, m.id + ' zoneId 应为 ' + cz.id);
      assert(!allIds[m.id], '地图 id 重复：' + m.id);
      allIds[m.id] = true;
    }
  }
  assert(topo.zones.reduce(function (n, z) { return n + z.maps.length; }, 0) === 29,
    '契约 §3.1 表格枚举的地图 id 总数应为 29（表头「27 张」为笔误，见 HANDOFF 差异记录）');
  console.log('[PASS] 契约 §3.1 枚举逐字一致：13 区域 / 29 个地图 id 与名称全部命中（表头「27 张」与表格枚举数不符，以枚举为准并已报备总控）。');
}

function checkRoutesAndEntities(topo) {
  var lmSeen = {}, chestSeen = {}, encSeen = {}, flagSeen = {}, hiddenSeen = {};
  var routeCount = 0, hiddenCount = 0, hpCount = 0, lmCount = 0, chestCount = 0, encCount = 0, fearMaps = 0;
  for (var zi = 0; zi < topo.zones.length; zi++) {
    var z = topo.zones[zi];
    for (var mi = 0; mi < z.maps.length; mi++) {
      var m = z.maps[mi];
      var tag = m.id;
      // —— 基础字段
      assert(m.worldW >= 1800, tag + ' worldW 应 ≥1800');
      if (MAIN_MAZE.indexOf(m.id) >= 0) {
        assert(m.worldW >= 2200 && m.worldW <= 2800, tag + ' 主迷宫 worldW 应在 2200-2800');
      }
      assert(m.viewH === 720, tag + ' viewH 应为 720');
      assert(MUSIC.indexOf(m.music) >= 0, tag + ' music 非法：' + m.music);
      assert(m.bgLayers && m.bgLayers.far && m.bgLayers.mid && 'near' in m.bgLayers, tag + ' bgLayers 结构缺失');
      assert(m.parallax && typeof m.parallax.far === 'number' && typeof m.parallax.mid === 'number', tag + ' parallax 缺失');
      assert(m.ambient && Array.isArray(m.ambient.lamps) && m.ambient.lamps.length >= 1, tag + ' ambient.lamps 缺失');
      assert(PARTICLES.indexOf(m.ambient.particles) >= 0, tag + ' particles 非法：' + m.ambient.particles);
      // —— 地面折线
      assert(Array.isArray(m.groundRoutes) && m.groundRoutes.length >= 1 && m.groundRoutes.length <= 3,
        tag + ' groundRoutes 应为 1-3 条');
      var rmap = {};
      for (var ri = 0; ri < m.groundRoutes.length; ri++) {
        var r = m.groundRoutes[ri];
        routeCount++;
        assert(r.id && typeof r.label === 'string', tag + ' route 缺 id/label');
        assert(!rmap[r.id], tag + ' route id 重复：' + r.id);
        rmap[r.id] = r;
        assert(r.level === 0 || r.level === 1 || r.level === 2, tag + '/' + r.id + ' level 非法');
        assert(typeof r.hidden === 'boolean', tag + '/' + r.id + ' hidden 必须为布尔');
        assert(r.scale >= 0.44 && r.scale <= 0.66, tag + '/' + r.id + ' scale 应在 0.44-0.66：' + r.scale);
        if (r.hidden) {
          hiddenCount++;
          assert(r.occluder, tag + '/' + r.id + ' 暗道层必须提供 occluder');
          assert(r.level === 0, tag + '/' + r.id + ' 暗道层 level 应为 0');
        }
        var pts = r.groundPoints;
        assert(Array.isArray(pts) && pts.length >= 2, tag + '/' + r.id + ' groundPoints 至少 2 点');
        for (var pi = 0; pi < pts.length; pi++) {
          assert(pts[pi][0] >= 0 && pts[pi][0] <= m.worldW, tag + '/' + r.id + ' x 越界：' + pts[pi][0]);
          assert(pi === 0 || pts[pi][0] >= pts[pi - 1][0], tag + '/' + r.id + ' groundPoints x 非单调不减 @' + pi);
        }
        var s = routeSpan(r);
        if (r.id === 'main' && !r.hidden) {
          assert(s[0] === 0 && s[1] === m.worldW, tag + ' 主道应覆盖 [0, worldW]');
        }
      }
      assert(!!rmap.main, tag + ' 缺主道 route "main"');
      // —— 出口
      assert(Array.isArray(m.exits) && m.exits.length >= 1, tag + ' 无出口');
      var exitIds = {};
      var pairSet = {};
      for (var ei = 0; ei < m.exits.length; ei++) {
        var e = m.exits[ei];
        assert(e.id && !exitIds[e.id], tag + ' exit id 缺失或重复：' + e.id);
        exitIds[e.id] = true;
        assert(EXIT_KINDS.indexOf(e.kind) >= 0, tag + '/' + e.id + ' kind 非法');
        assert(EXIT_SIDES.indexOf(e.side) >= 0, tag + '/' + e.id + ' side 非法');
        assert(EXIT_ANIMS.indexOf(e.anim) >= 0, tag + '/' + e.id + ' anim 非法');
        assert(e.auto === true, tag + '/' + e.id + ' 必须 auto:true（存在非 true 值）');
        assert(rmap[e.route], tag + '/' + e.id + ' route 不存在：' + e.route);
        assert(e.pos && e.pos.length === 2 && e.pos[0] >= 0 && e.pos[0] <= m.worldW, tag + '/' + e.id + ' pos.x 越界');
        var yExp = interpY(rmap[e.route].groundPoints, e.pos[0]);
        assert(Math.abs(yExp - e.pos[1]) <= 1.6, tag + '/' + e.id + ' pos.y 与地面插值不符：' + e.pos[1] + ' vs ' + yExp.toFixed(1));
        var mExp = e.kind === 'edge' ? 36 : (e.toRoute ? 26 : 30);
        assert(e.triggerMargin === mExp, tag + '/' + e.id + ' triggerMargin 应为 ' + mExp);
        if (e.requiresFlag) assert(typeof e.lockedHint === 'string' && e.lockedHint.length > 0, tag + '/' + e.id + ' requiresFlag 需配 lockedHint');
        assert(!!e.toMap !== !!e.toRoute, tag + '/' + e.id + ' toMap/toRoute 必须二选一');
        if (e.side === 'up' || e.side === 'down') {
          assert(!!e.toRoute, tag + '/' + e.id + ' side up/down 仅用于图内换层（应 toRoute）');
        } else {
          assert(!!e.toMap, tag + '/' + e.id + ' side left/right 应为跨图（toMap）');
        }
        if (e.toMap) {
          assert(!!topo.spawnPoints[e.toSpawn], tag + '/' + e.id + ' toSpawn 不存在：' + e.toSpawn);
        } else {
          assert(rmap[e.toRoute], tag + '/' + e.id + ' toRoute 不存在：' + e.toRoute);
          var key = e.route + '>' + e.toRoute;
          pairSet[key] = true;
        }
      }
      // 图内换层必须有回路（防单向陷阱）
      Object.keys(pairSet).forEach(function (k) {
        var p = k.split('>');
        assert(pairSet[p[1] + '>' + p[0]] === true, tag + ' 图内换层无回路：' + k);
      });
      // —— 地标 / 宝箱 / 遭遇
      assert(Array.isArray(m.landmarks) && m.landmarks.length >= 3 && m.landmarks.length <= 8, tag + ' landmarks 应为 3-8 个');
      for (var li = 0; li < m.landmarks.length; li++) {
        var lm = m.landmarks[li];
        lmCount++;
        assert(lm.id && !lmSeen[lm.id], 'landmark id 全局缺失或重复：' + lm.id);
        lmSeen[lm.id] = true;
        assert(LM_KINDS.indexOf(lm.kind) >= 0, tag + '/' + lm.id + ' landmark kind 非法');
        assert(rmap[lm.route], tag + '/' + lm.id + ' route 不存在');
        assert(inSpan(rmap[lm.route], lm.x), tag + '/' + lm.id + ' x 不在 route 跨距内');
      }
      assert(Array.isArray(m.chests) && m.chests.length >= 1 && m.chests.length <= 3, tag + ' chests 应为 1-3 个');
      for (var ci = 0; ci < m.chests.length; ci++) {
        var c = m.chests[ci];
        chestCount++;
        assert(c.id && !chestSeen[c.id], 'chest id 全局缺失或重复：' + c.id);
        chestSeen[c.id] = true;
        assert(c.reward && REWARD_TYPES.indexOf(c.reward.type) >= 0, tag + '/' + c.id + ' reward.type 非法');
        assert(c.reward.ref && typeof c.reward.ref === 'string', tag + '/' + c.id + ' reward.ref 缺失');
        assert(rmap[c.route] && inSpan(rmap[c.route], c.x), tag + '/' + c.id + ' route/x 非法');
      }
      assert(Array.isArray(m.encounters) && m.encounters.length >= 1 && m.encounters.length <= 3, tag + ' encounters 应为 1-3 个');
      var fearN = 0;
      for (var xi = 0; xi < m.encounters.length; xi++) {
        var enc = m.encounters[xi];
        encCount++;
        assert(enc.id && !encSeen[enc.id], 'encounter id 全局缺失或重复：' + enc.id);
        encSeen[enc.id] = true;
        assert(typeof enc.isFear === 'boolean', tag + '/' + enc.id + ' isFear 必须为布尔');
        if (enc.isFear) fearN++;
        assert(TIERS.indexOf(enc.rewardTier) >= 0, tag + '/' + enc.id + ' rewardTier 非法：' + enc.rewardTier);
        assert(rmap[enc.route], tag + '/' + enc.id + ' route 不存在');
        var sp = routeSpan(rmap[enc.route]);
        assert(enc.range && enc.range.length === 2 && enc.range[0] < enc.range[1], tag + '/' + enc.id + ' range 非法');
        assert(enc.range[0] >= sp[0] && enc.range[1] <= sp[1], tag + '/' + enc.id + ' range 越出 route 跨距');
        assert(enc.startX >= enc.range[0] && enc.startX <= enc.range[1], tag + '/' + enc.id + ' startX 不在 range 内');
        assert(enc.speed > 0 && enc.chaseSpeed > enc.speed, tag + '/' + enc.id + ' 速度参数非法');
        assert(enc.aggroRadius > 0 && enc.sightRange >= enc.aggroRadius, tag + '/' + enc.id + ' 警戒参数非法');
        assert(Array.isArray(enc.enemyGroup) && enc.enemyGroup.length >= 1, tag + '/' + enc.id + ' enemyGroup 为空');
      }
      assert(fearN <= 1, tag + ' FEAR/Boss 数量超限（每图 ≤1）：' + fearN);
      if (fearN > 0) fearMaps++;
      // —— 暗道
      assert(Array.isArray(m.hiddenPaths) && m.hiddenPaths.length <= 2, tag + ' hiddenPaths 最多 2 条');
      for (var hi = 0; hi < m.hiddenPaths.length; hi++) {
        var h = m.hiddenPaths[hi];
        hpCount++;
        assert(h.id && !hiddenSeen[h.id], 'hiddenPath id 全局缺失或重复：' + h.id);
        hiddenSeen[h.id] = true;
        assert(typeof h.name === 'string' && h.name.length > 0, tag + '/' + h.id + ' 缺 name');
        assert(h.cue && CUE_KINDS.indexOf(h.cue.kind) >= 0 && h.cue.hint, tag + '/' + h.id + ' cue 非法');
        assert(rmap[h.entry.route] && inSpan(rmap[h.entry.route], h.entry.x), tag + '/' + h.id + ' entry 非法');
        assert(h.occluder, tag + '/' + h.id + ' 缺 occluder');
        var hr = h.route;
        assert(hr && hr.hidden === true && hr.occluder, tag + '/' + h.id + ' 暗层 route 必须 hidden:true 且带 occluder');
        assert(hr.scale >= 0.44 && hr.scale <= 0.66, tag + '/' + h.id + ' 暗层 scale 越界');
        assert(Array.isArray(hr.groundPoints) && hr.groundPoints.length >= 2, tag + '/' + h.id + ' 暗层折线缺失');
        var hs = routeSpan(hr);
        assert(h.entry.x >= hs[0] && h.entry.x <= hs[1], tag + '/' + h.id + ' entry.x 不在暗层折线跨距内');
        assert(Array.isArray(h.exits) && h.exits.length >= 1, tag + '/' + h.id + ' 至少 1 个出口');
        for (var he = 0; he < h.exits.length; he++) {
          var hx = h.exits[he];
          assert(hx.auto === true, tag + '/' + h.id + ' 暗道出口必须 auto:true');
          assert(hx.route === hr.id, tag + '/' + h.id + ' 暗道出口 route 应为暗层');
          var hy = interpY(hr.groundPoints, hx.pos[0]);
          assert(Math.abs(hy - hx.pos[1]) <= 1.6, tag + '/' + h.id + ' 暗道出口 pos.y 不符');
          assert(hx.toRoute && rmap[hx.toRoute], tag + '/' + h.id + ' 暗道出口 toRoute 非法');
        }
        assert(h.reward && REWARD_TYPES.indexOf(h.reward.type) >= 0 && h.reward.ref && h.reward.nameZh && h.reward.lore,
          tag + '/' + h.id + ' reward 字段不全（type/ref/nameZh/lore）');
        assert(typeof h.flag === 'string' && h.flag.length > 0 && !flagSeen[h.flag], tag + '/' + h.id + ' flag 缺失或重复');
        flagSeen[h.flag] = true;
      }
    }
  }
  console.log('[PASS] 全图结构合规：29 图 / 可见 groundRoutes ' + routeCount + ' 条（29 主道 + ' + (routeCount - 29) + ' 支层）x 单调不减且在 [0,worldW]；pos.y 与折线插值一致；' +
    lmCount + ' 地标 / ' + chestCount + ' 宝箱 / ' + encCount + ' 遭遇（' + fearMaps + ' 图布 FEAR/Boss，每图 ≤1）；图内换层全部双向可回；' +
    hpCount + ' 条可走入暗道（暗层 route hidden:true 且 occluder/cue/reward/flag 齐全）。');
}

function collectEnemyIds(combat, adds) {
  var ids = {};
  Object.keys(combat.enemies || {}).forEach(function (k) { ids[k] = true; });
  Object.keys(adds.enemies || {}).forEach(function (k) { ids[k] = true; });
  Object.keys(adds.bosses || {}).forEach(function (k) { ids[k] = true; });
  return ids;
}

function checkEncounterRefs(topo, combat, adds) {
  var known = collectEnemyIds(combat, adds);
  var used = {};
  for (var zi = 0; zi < topo.zones.length; zi++) {
    var z = topo.zones[zi];
    for (var mi = 0; mi < z.maps.length; mi++) {
      var m = z.maps[mi];
      for (var xi = 0; xi < m.encounters.length; xi++) {
        var g = m.encounters[xi].enemyGroup;
        for (var gi = 0; gi < g.length; gi++) {
          assert(known[g[gi]], m.id + '/' + m.encounters[xi].id + ' 引用未知敌人 id：' + g[gi]);
          used[g[gi]] = true;
        }
      }
    }
  }
  var unused = Object.keys(known).filter(function (k) { return !used[k]; });
  console.log('[PASS] 全部巡逻/FEAR/Boss 编队引用的敌人 id 均可解析（combat_bundle_v3 + encounter_additions 并集）；本体涉及 ' +
    Object.keys(used).length + ' 种敌人，词表共 ' + Object.keys(known).length + ' 种，未上场：' + (unused.join(', ') || '无') + '。');
}

function checkEdgeSymmetry(topo) {
  var maps = {};
  topo.zones.forEach(function (z) {
    z.maps.forEach(function (m) { maps[m.id] = m; });
  });
  var found = {};
  var crossN = 0;
  topo.zones.forEach(function (z) {
    z.maps.forEach(function (m) {
      m.exits.forEach(function (e) {
        if (!e.toMap) return;
        crossN++;
        found[m.id + '|' + e.toMap + '|' + e.kind + '|' + e.side] = true;
      });
    });
  });
  var expected = 0;
  var edges = CONTRACT_EDGES.concat(SUPPLEMENTAL_EDGES);
  for (var i = 0; i < edges.length; i++) {
    var ed = edges[i];
    // A 端 → B
    assert(found[ed[0] + '|' + ed[3] + '|' + ed[1] + '|' + ed[2]],
      '契约边缺失 A 端：' + ed[0] + ' -[' + ed[1] + '/' + ed[2] + ']-> ' + ed[3]);
    assert(found[ed[3] + '|' + ed[0] + '|' + ed[4] + '|' + ed[5]],
      '契约边缺失 B 端（双向对称）：' + ed[3] + ' -[' + ed[4] + '/' + ed[5] + ']-> ' + ed[0]);
    expected += 2;
  }
  assert(crossN === expected, '跨图出口数应为 ' + expected + '（不得增删），实际 ' + crossN);
  // 全图强连通（BFS 双向）
  var adjF = {}, adjB = {};
  topo.zones.forEach(function (z) {
    z.maps.forEach(function (m) {
      adjF[m.id] = [];
      adjB[m.id] = [];
    });
  });
  topo.zones.forEach(function (z) {
    z.maps.forEach(function (m) {
      m.exits.forEach(function (e) {
        if (e.toMap && adjF[e.toMap]) {
          adjF[m.id].push(e.toMap);
          adjB[e.toMap].push(m.id);
        }
      });
    });
  });
  function bfs(adj, start) {
    var seen = {}; var q = [start]; seen[start] = true;
    while (q.length) {
      var cur = q.shift();
      var nx = adj[cur] || [];
      for (var k = 0; k < nx.length; k++) {
        if (!seen[nx[k]]) { seen[nx[k]] = true; q.push(nx[k]); }
      }
    }
    return seen;
  }
  var fromStart = bfs(adjF, 'hall_entry');
  Object.keys(maps).forEach(function (mid) {
    assert(fromStart[mid], '地图不可达（从 hall_entry 出发）：' + mid);
  });
  Object.keys(maps).forEach(function (mid) {
    var back = bfs(adjF, mid);
    assert(back['hall_entry'], '存在死路（无法返回 hall_entry）：' + mid);
  });
  console.log('[PASS] 跨图路网与契约 §3.2 逐字对称：' + CONTRACT_EDGES.length + ' 条契约边双向各一 Exit（kind/side 相对）、跨图出口恰 ' + crossN +
    ' 个零增删；另含 1 条已报备的 hall 内部衔接边；29 图从 hall_entry 出发全部可达且均可折返，零死路。');
}

function checkSpawns(topo) {
  var maps = {};
  topo.zones.forEach(function (z) {
    z.maps.forEach(function (m) { maps[m.id] = m; });
  });
  var sp = topo.spawnPoints;
  assert(sp && typeof sp === 'object', '缺 spawnPoints 注册表');
  var ids = Object.keys(sp);
  assert(ids.length >= 29, 'spawnPoints 数量异常');
  var referenced = {};
  topo.zones.forEach(function (z) {
    z.maps.forEach(function (m) {
      m.exits.forEach(function (e) { if (e.toSpawn) referenced[e.toSpawn] = true; });
    });
  });
  var seenSpawn = {};
  for (var i = 0; i < ids.length; i++) {
    var sid = ids[i];
    assert(!seenSpawn[sid], 'spawn id 重复：' + sid);
    seenSpawn[sid] = true;
    var s = sp[sid];
    assert(s.map && maps[s.map], 'spawn ' + sid + ' map 不存在');
    var r = null;
    maps[s.map].groundRoutes.forEach(function (rr) { if (rr.id === s.route) r = rr; });
    assert(r, 'spawn ' + sid + ' route 不存在：' + s.route);
    assert(inSpan(r, s.x), 'spawn ' + sid + ' x 不在 route 跨距内');
    assert(s.facing === 1 || s.facing === -1, 'spawn ' + sid + ' facing 非法');
    if (s.map !== 'hall_entry' || sid !== 'hall_entry__start') {
      // 每图需有枢纽出生点（快传/存档复用）与各跨图到达点
    }
  }
  maps && Object.keys(maps).forEach(function (mid) {
    assert(!!seenSpawn[mid + '__hub'], '缺快传枢纽出生点：' + mid + '__hub');
  });
  Object.keys(referenced).forEach(function (sid) {
    assert(!!seenSpawn[sid], '被引用的 toSpawn 未注册：' + sid);
  });
  assert(!!seenSpawn['hall_entry__start'], '缺开局出生点 hall_entry__start');
  console.log('[PASS] spawnPoints 注册表合规：' + ids.length + ' 个出生点（开局 1 + 快传枢纽 ' + Object.keys(maps).length +
    ' + 跨图到达 ' + Object.keys(referenced).length + '），map/route/x/facing 全部有效且覆盖全部 toSpawn 引用。');
}

function checkBountyRule(topo) {
  var checked = 0, sideRoutes = 0, hpN = 0;
  for (var zi = 0; zi < topo.zones.length; zi++) {
    var z = topo.zones[zi];
    for (var mi = 0; mi < z.maps.length; mi++) {
      var m = z.maps[mi];
      var rmap = {};
      m.groundRoutes.forEach(function (r) { rmap[r.id] = r; });
      // 规则一：每条非主链可见 route 的尽头必须有 chest / landmark 之一（±280px 端点窗口）
      m.groundRoutes.forEach(function (r) {
        if (r.hidden || r.id === 'main') return;
        var s = routeSpan(r);
        var ok = false;
        m.chests.forEach(function (c) {
          if (c.route !== r.id) return;
          if (Math.abs(c.x - s[0]) <= 280 || Math.abs(c.x - s[1]) <= 280) ok = true;
        });
        m.landmarks.forEach(function (lm) {
          if (lm.route !== r.id) return;
          if (Math.abs(lm.x - s[0]) <= 280 || Math.abs(lm.x - s[1]) <= 280) ok = true;
        });
        checked++;
        assert(ok, '岔路必有奖违约：' + m.id + '/' + r.id + ' 尽头无 chest/landmark');
        sideRoutes++;
      });
      // 规则二：每条暗道尽头必有 hiddenPath.reward
      m.hiddenPaths.forEach(function (h) {
        checked++;
        assert(h.reward && h.reward.ref, '岔路必有奖违约：' + m.id + '/' + h.id + ' 暗道无 reward');
        hpN++;
      });
    }
  }
  console.log('[PASS] 「岔路必有奖」铁律全绿：' + sideRoutes + ' 条非主链 route 尽头落在 chest/landmark（端点窗口 ±280px）+ ' + hpN + ' 条暗道均带 reward 实体。');
}

function checkStoryHooks(hooks, topo) {
  var maps = {};
  topo.zones.forEach(function (z) {
    z.maps.forEach(function (m) {
      maps[m.id] = m;
      m.anchorIndex = {};
      m.landmarks.forEach(function (lm) { m.anchorIndex[lm.id] = true; });
      m.hiddenPaths.forEach(function (h) { m.anchorIndex[h.id] = true; });
    });
  });
  function assertAnchor(mapId, anchorId, owner) {
    assert(maps[mapId], owner + ' 引用未知地图：' + mapId);
    assert(maps[mapId].anchorIndex[anchorId], owner + ' 引用的锚点 ' + anchorId + ' 不在 ' + mapId + ' 的地标/暗道中');
  }
  var n4 = hooks.night4;
  assert(n4 && n4.title.indexOf('第四夜') === 0, '缺第四夜主线');
  assert(n4.unlock_flag === 'night4_unlock', '第四夜 unlock_flag 应为 night4_unlock');
  assert(Array.isArray(n4.acts) && n4.acts.length === 3, '第四夜应为三幕');
  var npTotal = 0, dpTotal = 0;
  for (var i = 0; i < n4.acts.length; i++) {
    var act = n4.acts[i];
    assert(act.title && act.scenes && act.scenes.length >= 1, '第 ' + (i + 1) + ' 幕缺标题/场景');
    act.scenes.forEach(function (sid) {
      assert(maps[sid], '第 ' + (i + 1) + ' 幕场景未知地图：' + sid);
    });
    assert(Array.isArray(act.narrative_points) && act.narrative_points.length >= 3, '第 ' + (i + 1) + ' 幕叙事点不足 3 个');
    act.narrative_points.forEach(function (np) {
      npTotal++;
      assertAnchor(np.map, np.anchor, np.id);
      assert(typeof np.beat === 'string' && np.beat.length > 8, np.id + ' beat 文案过短');
    });
    assert(Array.isArray(act.dialogue_points) && act.dialogue_points.length >= 1, '第 ' + (i + 1) + ' 幕缺对白点');
    act.dialogue_points.forEach(function (dp) {
      dpTotal++;
      assertAnchor(dp.map, dp.anchor, dp.id);
      assert(Array.isArray(dp.lines) && dp.lines.length >= 1, dp.id + ' 缺台词');
      assert(dp.branch && typeof dp.branch === 'object', dp.id + ' 缺分支');
    });
  }
  var reg = hooks.borrower_registry;
  assert(reg && Array.isArray(reg.entries) && reg.entries.length === 12, '借书人名录应为 12 位');
  var regMaps = {};
  reg.entries.forEach(function (b, idx) {
    assert(b.index === idx + 1, '名录序号错位 @' + idx);
    assert(b.name && b.book && b.line, '名录条目字段不全 @' + (idx + 1));
    assertAnchor(b.map_id, b.anchor, '名录·' + b.name);
    assert(!regMaps[b.map_id], '名录地图重复：' + b.map_id);
    regMaps[b.map_id] = true;
  });
  assert(Object.keys(regMaps).length === 12, '12 位借书人应散布在 12 张不同地图');
  assert(Array.isArray(hooks.ensemble_quests) && hooks.ensemble_quests.length === 6, '群像支线应为 6 条');
  hooks.ensemble_quests.forEach(function (q) {
    assert(q.id && q.name && Array.isArray(q.beats) && q.beats.length >= 3, '支线 ' + q.id + ' 结构不全');
    assert(q.maps && q.maps.length >= 1, '支线 ' + q.id + ' 缺地图');
    q.maps.forEach(function (sid) { assert(maps[sid], '支线 ' + q.id + ' 未知地图：' + sid); });
    assert(Array.isArray(q.anchors) && q.anchors.length >= 2, '支线 ' + q.id + ' 锚点不足');
    q.anchors.forEach(function (a) {
      var hit = false;
      q.maps.forEach(function (sid) { if (maps[sid].anchorIndex[a]) hit = true; });
      assert(hit, '支线 ' + q.id + ' 锚点不存在于其地图：' + a);
    });
  });
  assert(!!hooks.world_anchors, '缺世界锚点汇总（码头双阵营/水道采集泛舟）');
  var wa = hooks.world_anchors;
  ['wharf_faction', 'waterway_collect_boat', 'night4_hook'].forEach(function (k) {
    assert(wa[k] && Array.isArray(wa[k].maps), 'world_anchors.' + k + ' 缺失');
    wa[k].maps.forEach(function (sid) { assert(maps[sid], 'world_anchors.' + k + ' 未知地图：' + sid); });
  });
  console.log('[PASS] story_hooks 合规：第四夜三幕（' + npTotal + ' 叙事点 + ' + dpTotal + ' 分支对白点，锚点全部命中实体）；借书人名录 12 位散布 12 图；群像支线 6 条（码头双阵营/水道采集泛舟锚点齐备）。');
}

function checkEncounterAdditions(adds, combat) {
  var existing = combat.enemies || {};
  var groups6 = Object.keys(adds.enemies || {});
  assert(groups6.length === 6, '新敌人应为 6 种，实际 ' + groups6.length);
  groups6.forEach(function (id) {
    var e = adds.enemies[id];
    assert(e.id === id, '新敌人 id 字段不一致：' + id);
    assert(!existing[id], '新敌人 id 与现有词表冲突：' + id);
    assert(e.name && typeof e.hp === 'number' && typeof e.atk === 'number', '新敌人 ' + id + ' 缺 name/hp/atk');
    assert(Array.isArray(e.cycle) && e.cycle.length >= 3, '新敌人 ' + id + ' 意图循环不足 3 拍');
    assert(e.weakness_word && e.weakness_word.word && e.weakness_word.zh && e.weakness_word.hint, '新敌人 ' + id + ' 缺弱点词');
  });
  var bosses = Object.keys(adds.bosses || {});
  assert(bosses.length === 2, '区域 Boss 应为 2，实际 ' + bosses.length);
  assert(bosses.indexOf('mist_tide_warden') >= 0 && bosses.indexOf('paper_tide_shadow') >= 0, '区域 Boss id 不符契约（雾潮合像 / 水纸影）');
  bosses.forEach(function (id) {
    var b = adds.bosses[id];
    assert(!existing[id], 'Boss id 与现有词表冲突：' + id);
    assert(b.name && b.hp >= 100 && Array.isArray(b.cycle) && Array.isArray(b.second), 'Boss ' + id + ' 缺二阶段或数值');
    assert(b.weakness_word && b.weakness_word.word, 'Boss ' + id + ' 缺弱点词');
  });
  var gkeys = Object.keys(adds.encounter_groups || {});
  assert(gkeys.length === 4, '新编队应为 4，实际 ' + gkeys.length);
  var known = collectEnemyIds(combat, adds);
  gkeys.forEach(function (id) {
    var g = adds.encounter_groups[id];
    assert(g.id === id && g.name && Array.isArray(g.members) && g.members.length >= 2, '编队 ' + id + ' 结构不全');
    g.members.forEach(function (mm) {
      assert(known[mm.enemyId], '编队 ' + id + ' 引用未知敌人：' + mm.enemyId);
    });
  });
  var trial = adds.trial_corridor_waves;
  assert(trial && trial.map_id === 'corridor_of_light' && trial.unlock_flag === 'night4_clear', '挑战关配置不符');
  assert(Array.isArray(trial.waves) && trial.waves.length === 8, '挑战关应为 8 波次');
  for (var w = 0; w < trial.waves.length; w++) {
    var wave = trial.waves[w];
    assert(wave.wave === w + 1, '波次序号错位 @' + w);
    assert(wave.name && wave.hint && Array.isArray(wave.members) && wave.members.length >= 1, '波次 ' + (w + 1) + ' 字段不全');
    wave.members.forEach(function (mm) {
      assert(known[mm.enemyId], '波次 ' + (w + 1) + ' 引用未知敌人：' + mm.enemyId);
    });
  }
  assert(trial.waves[7].members.some(function (mm) { return mm.enemyId === 'mist_tide_warden'; }), '终波应为雾潮合像');
  console.log('[PASS] encounter_additions 合规：6 新敌人（均带 hp/atk/三拍意图循环/弱点词）+ 2 区域 Boss（灯塔巡夜人·雾潮合像 / 桥洞水纸影，含二阶段）+ 4 编队 + 挑战关「雾潮回廊」8 波次表；与现有词表零 id 冲突。');
}

function checkEs5Self() {
  var fp = path.join(DIR, 'verify_content_v3.js');
  cp.execFileSync(process.execPath, ['--check', fp], { stdio: 'pipe' });
  var raw = fs.readFileSync(fp, 'utf8');
  var code = raw.replace(/\/\/[^\n]*/g, '');
  var forbidden = [
    { name: 'const/let', re: /(^|[^.\w])(const|let)\s/ },
    { name: 'arrow function', re: new RegExp('=' + '>') },
    { name: 'template literal', re: new RegExp('[' + String.fromCharCode(96) + ']') },
    { name: 'optional chaining', re: new RegExp('\\?' + '\\.') },
    { name: 'nullish coalescing', re: new RegExp('\\?' + '\\?') }
  ];
  for (var i = 0; i < forbidden.length; i++) {
    assert(!forbidden[i].re.test(code), 'verify 脚本含非 ES5 语法：' + forbidden[i].name);
  }
  console.log('[PASS] verify_content_v3.js 纯 ES5：node --check 通过，无 const/let/箭头/模板串/可选链/空值合并。');
}

// ============ 主流程 ============
function main() {
  var topo = JSON.parse(fs.readFileSync(TOPO_PATH, 'utf8'));
  var hooks = JSON.parse(fs.readFileSync(HOOKS_PATH, 'utf8'));
  var adds = JSON.parse(fs.readFileSync(ADDS_PATH, 'utf8'));
  var combat = JSON.parse(fs.readFileSync(COMBAT_PATH, 'utf8'));

  checkEs5Self();
  checkParseAndSchema(topo, hooks, adds, combat);
  checkEnumeration(topo);
  checkRoutesAndEntities(topo);
  checkEdgeSymmetry(topo);
  checkSpawns(topo);
  checkBountyRule(topo);
  checkEncounterRefs(topo, combat, adds);
  checkStoryHooks(hooks, topo);
  checkEncounterAdditions(adds, combat);
  console.log('ALL CHECKS PASSED (' + passed + ' assertions).');
}

main();