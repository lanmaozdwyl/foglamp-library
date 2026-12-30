// 《雾灯图书馆》v1.1 · D 包（验收与发布）交付：地图拓扑 v3 验收 runner
// 用法：node verify_map_v3.js [topology.json 路径]
//   · 无参数：使用内置迷你 3 图 fixture（严格符合 foglamp.natural_map.v3 契约）
//   · 传参：  发布检查，指定文件和 B 包必须都可读，且均为 0 错误、0 告警
//   · 无参数独立自检仍允许在缺少 B 包时只验 fixture
// 输出：[PASS]/[FAIL]/[SKIP] 行 + ALL CHECKS PASSED / FAILED 汇总 + 退出码 0/1
// 特性：纯 ES5 · 零第三方依赖 · 确定性（断言逻辑禁用时间函数与随机函数）
'use strict';

var fs = require('fs');
var path = require('path');

var DIR = __dirname;
var VALIDATOR = require(path.join(DIR, 'schema_validator.js'));
var B_CONTENT_PATH = path.resolve(DIR, '..', 'B_world_content', 'map_topology_v3.json');

var TARGET = VALIDATOR.TARGET_SCHEMA;
var OPPOSITE = VALIDATOR.OPPOSITE_SIDE;

var passed = 0;
var failures = [];
var skips = [];
var emittedErrorCodes = {};   // 全程实际产出的错误码（用于孤儿码检查）
var emittedWarnCodes = {};

function assert(cond, msg) {
  if (!cond) throw new Error(msg);
  passed += 1;
}

function recordCodes(res) {
  var i;
  if (res && Array.isArray(res.errors)) {
    for (i = 0; i < res.errors.length; i++) emittedErrorCodes[res.errors[i].code] = true;
  }
  if (res && Array.isArray(res.warnings)) {
    for (i = 0; i < res.warnings.length; i++) emittedWarnCodes[res.warnings[i].code] = true;
  }
}

function hasCode(res, code) {
  var i;
  if (res && Array.isArray(res.errors)) {
    for (i = 0; i < res.errors.length; i++) if (res.errors[i].code === code) return true;
  }
  return false;
}

function runGroup(label, fn) {
  try {
    fn();
    console.log('[PASS] ' + label);
  } catch (e) {
    var msg = e && e.message ? e.message : String(e);
    failures.push({ group: label, msg: msg });
    console.log('[FAIL] ' + label + ' :: ' + msg);
  }
}

function skipNote(msg) {
  skips.push(msg);
  console.log('[SKIP] ' + msg);
}

// 粗略剥离注释与字符串字面量，保留代码骨架做禁语扫描（沿用 verify_map_v2 基准做法）
function stripCommentsAndStrings(src) {
  var out = '';
  var i = 0;
  var n = src.length;
  var mode = 0; // 0 代码 / 1 行注释 / 2 块注释 / 3 单引号串 / 4 双引号串
  while (i < n) {
    var c = src.charAt(i);
    var d = i + 1 < n ? src.charAt(i + 1) : '';
    if (mode === 0) {
      if (c === '/' && d === '/') { mode = 1; i += 2; out += ' '; continue; }
      if (c === '/' && d === '*') { mode = 2; i += 2; out += ' '; continue; }
      if (c === "'") { mode = 3; out += ' '; i++; continue; }
      if (c === '"') { mode = 4; out += ' '; i++; continue; }
      out += c; i++; continue;
    }
    if (mode === 1) { if (c === '\n') { mode = 0; out += '\n'; } i++; continue; }
    if (mode === 2) { if (c === '*' && d === '/') { mode = 0; i += 2; out += ' '; } i++; continue; }
    if (mode === 3) { if (c === '\\') { i += 2; continue; } if (c === "'") { mode = 0; out += ' '; } i++; continue; }
    if (mode === 4) { if (c === '\\') { i += 2; continue; } if (c === '"') { mode = 0; out += ' '; } i++; continue; }
  }
  return out;
}

// ======================================================================
// 内置 fixture：迷你 3 图世界（严格符合 foglamp.natural_map.v3 契约）
// 结构：hall_entry ⇄ gallery_mid ⇄ vault_end（双向 edge 边，side 相对）
//       gallery_mid 含 stairs 上层（main⇄sky）与暗道 shelf_crack（embedded route）
//       vault_end 含 locked hatch（requiresFlag+lockedHint）与 FEAR 巡逻
// ======================================================================
function buildFixtureV3() {
  return {
    schemaVersion: 'foglamp.natural_map.v3',
    spawnPoints: {
      hall_entry: { map: 'hall_entry', route: 'main', x: 120, facing: 1 },
      hall_return: { map: 'hall_entry', route: 'main', x: 1920, facing: -1 },
      mid_left: { map: 'gallery_mid', route: 'main', x: 80, facing: 1 },
      mid_right: { map: 'gallery_mid', route: 'main', x: 1920, facing: -1 },
      vault_entrance: { map: 'vault_end', route: 'main', x: 120, facing: 1 }
    },
    zones: [
      {
        id: 'hall', name: '夜班大厅', layerTag: '钟楼底层', accent: '#e8c766',
        maps: [
          {
            id: 'hall_entry', zoneId: 'hall', name: '夜班大厅 · 借还台', sub: '雾夜灯火 · 首图',
            worldW: 2000, viewH: 720, music: 'street',
            bgLayers: { far: 'hall_walk', mid: 'hall_deep', near: null },
            parallax: { far: 0.18, mid: 0.42, near: 0.78 },
            ambient: { lamps: [[180, 300], [980, 286], [1660, 302]], particles: 'dust' },
            groundRoutes: [
              {
                id: 'main', label: '大厅主道', level: 1, hidden: false, yBase: 760, scale: 0.6, occluder: null,
                groundPoints: [[0, 760], [500, 740], [1000, 760], [1500, 745], [2000, 760]]
              }
            ],
            exits: [
              {
                id: 'hall_right_edge', kind: 'edge', side: 'right', route: 'main',
                pos: [2000, 760], triggerMargin: 36, anim: 'walkoff',
                requiresFlag: null, lockedHint: null, auto: true,
                toMap: 'gallery_mid', toSpawn: 'mid_left'
              }
            ],
            hiddenPaths: [],
            landmarks: [
              { id: 'hall_desk', kind: 'save', label: '借还台 · 夜班公簿', route: 'main', x: 300, face: 'lampmaker' }
            ],
            chests: [],
            encounters: [
              {
                id: 'patrol_hall_moth', name: '巡游墨蚀蛾', isFear: false, route: 'main',
                range: [600, 900], startX: 700, speed: 44, chaseSpeed: 72, aggroRadius: 66, sightRange: 120,
                enemyGroup: ['ink_moth', 'ink_moth'], rewardTier: 'normal'
              }
            ]
          }
        ]
      },
      {
        id: 'gallery', name: '馆藏画廊（fixture）', layerTag: '钟楼中层', accent: '#7be0d3',
        maps: [
          {
            id: 'gallery_mid', zoneId: 'gallery', name: '旧书长廊 · 中庭夹层', sub: '鲸窗长廊 · 双层夹道',
            worldW: 2000, viewH: 720, music: 'corridor',
            bgLayers: { far: 'corridor_walk', mid: 'corridor_deep', near: null },
            parallax: { far: 0.18, mid: 0.42, near: 0.78 },
            ambient: { lamps: [[260, 292], [1120, 286], [1740, 296]], particles: 'paper' },
            groundRoutes: [
              {
                id: 'main', label: '长廊主道', level: 1, hidden: false, yBase: 760, scale: 0.6, occluder: null,
                groundPoints: [[0, 752], [600, 768], [1200, 744], [1800, 760], [2000, 752]]
              },
              {
                id: 'sky', label: '高架夹层', level: 2, hidden: false, yBase: 560, scale: 0.5, occluder: null,
                groundPoints: [[0, 560], [1000, 576], [2000, 560]]
              }
            ],
            exits: [
              {
                id: 'mid_left_edge', kind: 'edge', side: 'left', route: 'main',
                pos: [0, 752], triggerMargin: 36, anim: 'walkoff',
                requiresFlag: null, lockedHint: null, auto: true,
                toMap: 'hall_entry', toSpawn: 'hall_return'
              },
              {
                id: 'mid_right_edge', kind: 'edge', side: 'right', route: 'main',
                pos: [2000, 752], triggerMargin: 36, anim: 'walkoff',
                requiresFlag: null, lockedHint: null, auto: true,
                toMap: 'vault_end', toSpawn: 'vault_entrance'
              },
              {
                id: 'mid_up_stairs', kind: 'stairs', side: 'up', route: 'main',
                pos: [660, 765.6], triggerMargin: 26, anim: 'climb',
                requiresFlag: null, lockedHint: null, auto: true,
                toRoute: 'sky'
              },
              {
                id: 'sky_down_stairs', kind: 'stairs', side: 'down', route: 'sky',
                pos: [660, 570.56], triggerMargin: 26, anim: 'descend',
                requiresFlag: null, lockedHint: null, auto: true,
                toRoute: 'main'
              },
              {
                id: 'sky_west_stairs', kind: 'stairs', side: 'down', route: 'sky',
                pos: [40, 560.64], triggerMargin: 26, anim: 'descend',
                requiresFlag: null, lockedHint: null, auto: true,
                toRoute: 'main'
              },
              {
                id: 'sky_east_slope', kind: 'slope', side: 'down', route: 'sky',
                pos: [1960, 560.64], triggerMargin: 26, anim: 'descend',
                requiresFlag: null, lockedHint: null, auto: true,
                toRoute: 'main'
              }
            ],
            hiddenPaths: [
              {
                id: 'shelf_crack', name: '书架微光裂缝',
                cue: { kind: 'crack', hint: '纸蛾停在书架缝边……' },
                entry: { route: 'main', x: 1240 },
                occluder: 'shelf_front_layer',
                route: {
                  id: 'shelf_back', label: '书架夹层', level: 1, hidden: true, yBase: 790, scale: 0.52,
                  occluder: 'shelf_front_layer',
                  groundPoints: [[1200, 790], [1560, 782]]
                },
                exits: [
                  {
                    id: 'crack_ret', kind: 'slope', side: 'left', route: 'shelf_back',
                    pos: [1205, 789.89], triggerMargin: 26, anim: 'descend',
                    requiresFlag: null, lockedHint: null, auto: true,
                    toRoute: 'main'
                  },
                  {
                    id: 'crack_fwd', kind: 'slope', side: 'right', route: 'shelf_back',
                    pos: [1555, 782.11], triggerMargin: 26, anim: 'descend',
                    requiresFlag: null, lockedHint: null, auto: true,
                    toRoute: 'main'
                  }
                ],
                reward: { type: 'lore', ref: 'lore_shelf_moths', amount: 0, nameZh: '纸蛾停驻的残页', lore: '纸蛾停在书架缝边，把第七码头的下文衔进了夹层。' },
                flag: 'flag_shelf_crack'
              }
            ],
            landmarks: [
              { id: 'gallery_lamp', kind: 'clue', label: '鲸窗 · 长廊灯架', route: 'main', x: 400, face: '' },
              { id: 'shelf_end_glow', kind: 'decor', label: '书架深处 · 微光苔纸', route: 'shelf_back', x: 1560, face: '' }
            ],
            chests: [
              { id: 'chest_shelf', label: '夹层暗匣', route: 'shelf_back', x: 1400, reward: { type: 'shards', ref: 'shards_cache', amount: 40 } }
            ],
            encounters: []
          }
        ]
      },
      {
        id: 'vault', name: '隐藏书库（fixture）', layerTag: '隐藏书库', accent: '#b48ce0',
        maps: [
          {
            id: 'vault_end', zoneId: 'vault', name: '隐藏书库 · 书桥尽头', sub: '纸浪码头 · 低层舱口',
            worldW: 2000, viewH: 720, music: 'corridor',
            bgLayers: { far: 'vault_walk', mid: 'vault_deep', near: null },
            parallax: { far: 0.18, mid: 0.42, near: 0.78 },
            ambient: { lamps: [[210, 302], [980, 288], [1690, 300]], particles: 'mist' },
            groundRoutes: [
              {
                id: 'main', label: '书桥主道', level: 1, hidden: false, yBase: 760, scale: 0.6, occluder: null,
                groundPoints: [[0, 768], [800, 752], [1600, 764], [2000, 756]]
              },
              {
                id: 'cellar', label: '低层舱道', level: 0, hidden: false, yBase: 880, scale: 0.44, occluder: null,
                groundPoints: [[0, 880], [2000, 872]]
              }
            ],
            exits: [
              {
                id: 'vault_left_edge', kind: 'edge', side: 'left', route: 'main',
                pos: [0, 768], triggerMargin: 36, anim: 'walkoff',
                requiresFlag: null, lockedHint: null, auto: true,
                toMap: 'gallery_mid', toSpawn: 'mid_right'
              },
              {
                id: 'vault_hatch', kind: 'hatch', side: 'down', route: 'main',
                pos: [1500, 762.5], triggerMargin: 26, anim: 'enter',
                requiresFlag: 'flag_vault_key', lockedHint: '舱口黄铜锁扣着，锁面刻着一行没写完的借书证号……',
                auto: true,
                toRoute: 'cellar'
              },
              {
                id: 'cellar_ladder', kind: 'ladder', side: 'up', route: 'cellar',
                pos: [1900, 872.4], triggerMargin: 26, anim: 'climb',
                requiresFlag: null, lockedHint: null, auto: true,
                toRoute: 'main'
              }
            ],
            hiddenPaths: [],
            landmarks: [
              { id: 'vault_relic', kind: 'clue', label: '书桥中段 · 星页残卷', route: 'main', x: 300, face: '' },
              { id: 'vault_dock', kind: 'save', label: '纸码头 · 夜班记录点', route: 'main', x: 1700, face: '' },
              { id: 'cellar_cistern', kind: 'decor', label: '舱道尽头 · 旧排水槽', route: 'cellar', x: 100, face: '' }
            ],
            chests: [],
            encounters: [
              {
                id: 'fear_vault_warden', name: '巡影守页人', isFear: true, route: 'main',
                range: [900, 1500], startX: 1200, speed: 44, chaseSpeed: 72, aggroRadius: 66, sightRange: 240,
                enemyGroup: ['ink_warden', 'ink_warden'], rewardTier: 'fear_elite'
              }
            ]
          }
        ]
      }
    ]
  };
}

// ======================================================================
// 断言组
// ======================================================================

function checkValidatorContract() {
  assert(typeof VALIDATOR.validateTopologyV3 === 'function', 'schema_validator 必须导出 validateTopologyV3 函数');
  assert(VALIDATOR.TARGET_SCHEMA === 'foglamp.natural_map.v3', 'TARGET_SCHEMA 常量必须为 foglamp.natural_map.v3');

  // 规则注册表完整性
  var rules = VALIDATOR.RULES;
  assert(Array.isArray(rules) && rules.length >= 60, '规则注册表规模不足（' + rules.length + ' 条）');
  var seen = {};
  var errRules = 0, warnRules = 0;
  for (var i = 0; i < rules.length; i++) {
    assert(!seen[rules[i].code], '规则 code 重复: ' + rules[i].code);
    seen[rules[i].code] = true;
    assert(rules[i].severity === 'error' || rules[i].severity === 'warning', '规则 ' + rules[i].code + ' severity 非法');
    if (rules[i].severity === 'error') errRules++; else warnRules++;
  }
  var rc = VALIDATOR.ruleCount();
  assert(rc.total === rules.length && rc.error === errRules && rc.warning === warnRules, 'ruleCount 与注册表不一致');
  console.log('  [INFO] 校验器规则注册表：' + errRules + ' 条 error 规则 + ' + warnRules + ' 条 warning 规则（共 ' + rules.length + ' 条）');

  // 退化输入不抛异常
  var r1 = VALIDATOR.validateTopologyV3(null);
  recordCodes(r1);
  assert(r1 && r1.ok === false && hasCode(r1, 'T001'), 'null 输入必须返回 ok:false 且含 T001');
  assert(Array.isArray(r1.errors) && r1.errors[0].path && r1.errors[0].msg, '错误条目必须含 code/path/msg');
  var r2 = VALIDATOR.validateTopologyV3({});
  recordCodes(r2);
  assert(hasCode(r2, 'T002') && hasCode(r2, 'T003') && hasCode(r2, 'T004'), '空对象必须报 T002/T003/T004');

  // 纯 ES5 与确定性禁语扫描（仅扫 schema_validator.js 代码骨架）
  var vsrc = fs.readFileSync(path.join(DIR, 'schema_validator.js'), 'utf8');
  var vcode = stripCommentsAndStrings(vsrc);
  var forbidden = [
    { name: 'const/let 声明', re: new RegExp('\\b(const|let)\\b') },
    { name: '箭头函数', re: new RegExp('=>') },
    { name: '模板串', re: new RegExp('`') },
    { name: 'optional chaining', re: new RegExp('\\?\\.') },
    { name: 'nullish coalescing', re: new RegExp('\\?\\?') },
    { name: 'replaceAll', re: new RegExp('\\.replaceAll\\s*\\(') },
    { name: 'Array.prototype.at', re: new RegExp('\\.at\\s*\\(') },
    { name: 'Object.hasOwn', re: new RegExp('Object\\.hasOwn') },
    { name: '时间函数', re: new RegExp('Date\\.now|new\\s+Date') },
    { name: '随机函数', re: new RegExp('Math\\.random') }
  ];
  for (var f = 0; f < forbidden.length; f++) {
    assert(!forbidden[f].re.test(vcode), 'schema_validator.js 含禁用语法: ' + forbidden[f].name);
  }
}

var FIXTURE = null;

function checkFixtureValid() {
  FIXTURE = buildFixtureV3();
  var res = VALIDATOR.validateTopologyV3(FIXTURE);
  recordCodes(res);
  var errLines = [];
  for (var i = 0; i < res.errors.length; i++) errLines.push(res.errors[i].code + '@' + res.errors[i].path + ': ' + res.errors[i].msg);
  assert(res.ok === true, '内置 fixture 必须全量通过校验，实际错误: ' + (errLines.join(' | ') || '无'));
  assert(res.errors.length === 0, '内置 fixture errors 必须为空');
  assert(res.warnings.length === 0, '内置 fixture warnings 必须为空（严格符合契约），实际: ' + JSON.stringify(res.warnings));
  assert(res.stats.maps === 3 && res.stats.spawns === 5 && res.stats.exits === 12 && res.stats.hiddenPaths === 1,
    'fixture 统计异常: ' + JSON.stringify(res.stats));
  assert(res.stats.landmarks === 6 && res.stats.chests === 1 && res.stats.encounters === 2,
    'fixture 实体统计异常: ' + JSON.stringify(res.stats));

  // 确定性：两次调用输出逐字节一致
  var res2 = VALIDATOR.validateTopologyV3(buildFixtureV3());
  assert(JSON.stringify(res) === JSON.stringify(res2), 'validateTopologyV3 输出不具备确定性');

  console.log('  [INFO] fixture 校验：maps=3 routes=5(+1暗道) exits=12 hiddenPaths=1 landmarks=6 chests=1 encounters=2 spawns=5');
}

// 顶层辅助：向 route 邻接表添加有向边（避免 ES5 strict 下的块级函数声明）
function addRouteEdgeTo(adj, a, b) {
  if (adj[a] && adj[b] && a !== b) adj[a].push(b);
}

function checkFixtureSemantics() {
  var fx = FIXTURE || buildFixtureV3();
  var spawnDefs = fx.spawnPoints;
  var maps = [];
  for (var zi = 0; zi < fx.zones.length; zi++) {
    for (var mi = 0; mi < fx.zones[zi].maps.length; mi++) maps.push(fx.zones[zi].maps[mi]);
  }

  // —— 专项 1：换层往返对称（图内换层 route 有向图强连通）——
  for (var m1 = 0; m1 < maps.length; m1++) {
    var m = maps[m1];
    var adj = {};
    var routeIds = [];
    for (var ri = 0; ri < m.groundRoutes.length; ri++) { adj[m.groundRoutes[ri].id] = []; routeIds.push(m.groundRoutes[ri].id); }
    for (var hi = 0; hi < m.hiddenPaths.length; hi++) {
      var hpRouteId = m.hiddenPaths[hi].route.id;
      adj[hpRouteId] = []; routeIds.push(hpRouteId);
    }
    for (var ei = 0; ei < m.exits.length; ei++) {
      var ex = m.exits[ei];
      if (ex.toRoute) addRouteEdgeTo(adj, ex.route, ex.toRoute);
    }
    for (var hj = 0; hj < m.hiddenPaths.length; hj++) {
      addRouteEdgeTo(adj, m.hiddenPaths[hj].entry.route, m.hiddenPaths[hj].route.id);
      var hpx = m.hiddenPaths[hj].exits;
      for (var ej2 = 0; ej2 < hpx.length; ej2++) if (hpx[ej2].toRoute) addRouteEdgeTo(adj, hpx[ej2].route, hpx[ej2].toRoute);
    }
    for (var ri2 = 0; ri2 < routeIds.length; ri2++) {
      var seen = {};
      var q = [routeIds[ri2]];
      seen[routeIds[ri2]] = true;
      while (q.length) {
        var cur = q.shift();
        var nexts = adj[cur] || [];
        for (var k = 0; k < nexts.length; k++) if (!seen[nexts[k]]) { seen[nexts[k]] = true; q.push(nexts[k]); }
      }
      for (var rj = 0; rj < routeIds.length; rj++) {
        assert(!!seen[routeIds[rj]], '图 ' + m.id + ' 换层不满足往返对称：route ' + routeIds[ri2] + ' 无法到达 ' + routeIds[rj]);
      }
    }
  }
  // gallery_mid 必须存在 main→sky 与 sky→main 的 stairs 对（同 x 容差内成对）
  var gm = maps[1];
  var upX = null, downPair = false;
  for (var gi = 0; gi < gm.exits.length; gi++) {
    var gx = gm.exits[gi];
    if (gx.kind === 'stairs' && gx.toRoute === 'sky' && gx.route === 'main') upX = gx.pos[0];
  }
  if (upX !== null) {
    for (var gj = 0; gj < gm.exits.length; gj++) {
      var gy2 = gm.exits[gj];
      if (gy2.kind === 'stairs' && gy2.toRoute === 'main' && gy2.route === 'sky' && Math.abs(gy2.pos[0] - upX) <= 60) downPair = true;
    }
  }
  assert(upX !== null && downPair,
    'gallery_mid 的 stairs 上/下行必须成对（up@' + upX + ' 附近 60px 内需有 sky→main 下行 stairs）');

  // —— 专项 2：暗道 reward 存在 ——
  var hpTotal = 0;
  for (var m2 = 0; m2 < maps.length; m2++) {
    var m2o = maps[m2];
    for (var h2 = 0; h2 < m2o.hiddenPaths.length; h2++) {
      var hp2 = m2o.hiddenPaths[h2];
      hpTotal++;
      assert(!!hp2.reward && typeof hp2.reward.type === 'string' && hp2.reward.type.length > 0,
        '暗道 ' + hp2.id + ' 缺少 reward.type');
      assert(!!hp2.reward.ref && hp2.reward.ref.length > 0, '暗道 ' + hp2.id + ' 缺少 reward.ref');
      assert(['shards', 'oil', 'card', 'material', 'lore'].indexOf(hp2.reward.type) >= 0,
        '暗道 ' + hp2.id + ' reward.type 非契约枚举: ' + hp2.reward.type);
      assert(typeof hp2.flag === 'string' && hp2.flag.length > 0, '暗道 ' + hp2.id + ' 缺少 flag（探索度依据）');
    }
  }
  assert(hpTotal >= 1, 'fixture 必须包含至少 1 条暗道');

  // —— 专项 3：双向边 side 相对 + spawn 注册表 ——
  var crossCount = 0;
  for (var m3 = 0; m3 < maps.length; m3++) {
    var m3o = maps[m3];
    for (var e3 = 0; e3 < m3o.exits.length; e3++) {
      var e3x = m3o.exits[e3];
      if (!e3x.toMap) continue;
      crossCount++;
      var target = null;
      for (var t3 = 0; t3 < maps.length; t3++) if (maps[t3].id === e3x.toMap) target = maps[t3];
      assert(!!target, 'toMap 目标图不存在: ' + e3x.toMap);
      var pairFound = false;
      for (var p3 = 0; p3 < target.exits.length; p3++) {
        var px = target.exits[p3];
        if (px.toMap === m3o.id && px.side === OPPOSITE[e3x.side]) pairFound = true;
      }
      assert(pairFound, '跨图边 ' + e3x.id + ' 缺少 side 相对（' + OPPOSITE[e3x.side] + '）的回边');
      assert(!!spawnDefs[e3x.toSpawn] && spawnDefs[e3x.toSpawn].map === e3x.toMap,
        '跨图边 ' + e3x.id + ' 的 toSpawn 未注册或图不一致: ' + e3x.toSpawn);
    }
  }
  assert(crossCount >= 2, 'fixture 跨图边数量不足（' + crossCount + '）');
  assert(!!spawnDefs['hall_entry'], 'spawn 注册表必须含契约起点 hall_entry');
  console.log('  [INFO] fixture 专项：换层往返对称 ✓ / 暗道 reward=' + hpTotal + ' 条 ✓ / 双向跨图边 ' + crossCount + ' 条 side 相对 ✓ / spawn 注册表 ' + Object.keys(spawnDefs).length + ' 项 ✓');
}

function checkNegativeDetection() {
  var MUTANTS = [
    { name: 'schemaVersion 错误', expect: 'T002', mutate: function (t) { t.schemaVersion = 'foglamp.natural_map.v2'; } },
    { name: 'map id 全局重复', expect: 'M002', mutate: function (t) { t.zones[0].maps[0].id = 'gallery_mid'; } },
    { name: '非主迷宫小于 1800', expect: 'M004', mutate: function (t) { t.zones[0].maps[0].worldW = 1799; } },
    { name: 'groundPoints x 递减', expect: 'R004', mutate: function (t) { t.zones[1].maps[0].groundRoutes[0].groundPoints[2][0] = 500; } },
    { name: '相邻点坡度过陡', expect: 'R007', mutate: function (t) { t.zones[1].maps[0].groundRoutes[0].groundPoints[2][1] = 1528; } },
    { name: 'route 未覆盖 [0,worldW]', expect: 'R005', mutate: function (t) { t.zones[0].maps[0].groundRoutes[0].groundPoints[0][0] = 200; } },
    { name: 'exit.auto 非 true（零点击红线）', expect: 'E007', mutate: function (t) { t.zones[0].maps[0].exits[0].auto = false; } },
    { name: '边界热区为零', expect: 'E009', mutate: function (t) { t.zones[0].maps[0].exits[0].triggerMargin = 0; } },
    { name: '楼梯热区非数值', expect: 'E009', mutate: function (t) { t.zones[1].maps[0].exits[2].triggerMargin = '26'; } },
    { name: '暗道出口热区过大', expect: 'E009', mutate: function (t) { t.zones[1].maps[0].hiddenPaths[0].exits[0].triggerMargin = 99; } },
    { name: 'toMap 与 toRoute 并存', expect: 'E006', mutate: function (t) { t.zones[0].maps[0].exits[0].toRoute = 'main'; } },
    { name: 'toSpawn 未注册', expect: 'E008', mutate: function (t) { t.zones[0].maps[0].exits[0].toSpawn = 'ghost_spawn'; } },
    { name: '跨图边缺配对回边', expect: 'E012', mutate: function (t) { t.zones[1].maps[0].exits.shift(); } },
    { name: '跨图边 side 不相对', expect: 'E013', mutate: function (t) { t.zones[1].maps[0].exits[0].side = 'right'; } },
    { name: '暗道缺 reward', expect: 'H002', mutate: function (t) { delete t.zones[1].maps[0].hiddenPaths[0].reward; } },
    { name: 'locked 出口缺 lockedHint', expect: 'E011', mutate: function (t) { delete t.zones[2].maps[0].exits[1].lockedHint; } },
    { name: 'FEAR sightRange 过大（开局必遇）', expect: 'N004', mutate: function (t) { t.zones[2].maps[0].encounters[0].sightRange = 400; } },
    { name: 'encounter range 越出 route 区间', expect: 'N002', mutate: function (t) { t.zones[2].maps[0].encounters[0].range = [2100, 2400]; } },
    { name: '图不可达（切断跨图边）', expect: 'G001', mutate: function (t) { t.zones[1].maps[0].exits.splice(1, 1); } },
    { name: '非主链 route 死路', expect: 'G003', mutate: function (t) { t.zones[1].maps[0].exits.splice(4, 1); } },
    { name: 'spawn 引用未知 route', expect: 'SP002', mutate: function (t) { t.spawnPoints.mid_left.route = 'ghost_route'; } }
  ];

  for (var i = 0; i < MUTANTS.length; i++) {
    var spec = MUTANTS[i];
    var t = JSON.parse(JSON.stringify(FIXTURE || buildFixtureV3()));
    spec.mutate(t);
    var res = VALIDATOR.validateTopologyV3(t);
    recordCodes(res);
    assert(res && res.ok === false, '负样本「' + spec.name + '」未被拦截（校验器漏报）');
    assert(hasCode(res, spec.expect), '负样本「' + spec.name + '」未报出预期错误码 ' + spec.expect + '（实际错误码: ' +
      res.errors.map(function (e) { return e.code; }).join(',') + '）');
  }
  console.log('  [INFO] 负样本矩阵：' + MUTANTS.length + ' 个破坏性变体全部被对应规则码拦截');
}

function validateExternalFile(filePath, label) {
  var raw;
  try {
    raw = fs.readFileSync(filePath, 'utf8');
  } catch (e) {
    throw new Error(label + ' 读取失败: ' + e.message);
  }
  var topo;
  try {
    topo = JSON.parse(raw);
  } catch (e2) {
    throw new Error(label + ' 不是合法 JSON: ' + e2.message);
  }
  var res = VALIDATOR.validateTopologyV3(topo);
  recordCodes(res);
  var s = res.stats;
  console.log('  [INFO] ' + label + '：maps=' + s.maps + ' routes=' + s.routes + '(+暗道' + s.hiddenRoutes + ') exits=' + s.exits +
    ' hiddenPaths=' + s.hiddenPaths + ' landmarks=' + s.landmarks + ' chests=' + s.chests + ' encounters=' + s.encounters + ' spawns=' + s.spawns);
  if (res.errors.length > 0) {
    var shown = Math.min(res.errors.length, 12);
    for (var i = 0; i < shown; i++) {
      console.log('  [ERR]  ' + res.errors[i].code + ' @ ' + res.errors[i].path + ' :: ' + res.errors[i].msg);
    }
    if (res.errors.length > shown) console.log('  [ERR]  ……另有 ' + (res.errors.length - shown) + ' 条错误');
  }
  if (res.warnings.length > 0) {
    var wShown = Math.min(res.warnings.length, 8);
    for (var w = 0; w < wShown; w++) {
      console.log('  [WARN] ' + res.warnings[w].code + ' @ ' + res.warnings[w].path + ' :: ' + res.warnings[w].msg);
    }
    if (res.warnings.length > wShown) console.log('  [WARN] ……另有 ' + (res.warnings.length - wShown) + ' 条告警');
  }
  assert(res.ok === true && res.warnings.length === 0,
    label + ' 全量校验未通过：errors=' + res.errors.length + ' warnings=' + res.warnings.length);
  console.log('  [INFO] ' + label + ' 全量校验通过：errors=0 warnings=' + res.warnings.length);
  return res;
}

function checkExternalContent() {
  var cliArg = process.argv[2];
  if (process.argv.length > 2) {
    if (!cliArg || process.argv.length !== 3) throw new Error('用法：node verify_map_v3.js [topology.json]');
    var cliPath = path.resolve(cliArg);
    validateExternalFile(cliPath, '命令行文件 ' + path.basename(cliPath));
    if (cliPath === B_CONTENT_PATH) return;
  } else if (!fs.existsSync(B_CONTENT_PATH)) {
    skipNote('无参数独立自检未找到 B 包，仅校验内置 fixture。发布检查须传入主工程拓扑路径。');
    return;
  }
  validateExternalFile(B_CONTENT_PATH, 'B 包内容 map_topology_v3.json');
}

// 孤儿码检查：全程实际产出的 code 必须都登记在册
function checkNoOrphanCodes() {
  var registry = {};
  var rules = VALIDATOR.RULES;
  for (var i = 0; i < rules.length; i++) registry[rules[i].code] = rules[i].severity;
  var eKeys = Object.keys(emittedErrorCodes);
  for (var e = 0; e < eKeys.length; e++) {
    assert(registry[eKeys[e]] === 'error', '孤儿错误码 ' + eKeys[e] + ' 未在规则注册表登记');
  }
  var wKeys = Object.keys(emittedWarnCodes);
  for (var w = 0; w < wKeys.length; w++) {
    assert(registry[wKeys[w]] === 'warning', '孤儿告警码 ' + wKeys[w] + ' 未在规则注册表登记');
  }
}

// ======================================================================
// 主流程
// ======================================================================

function main() {
  console.log('=== 《雾灯图书馆》v1.1 · D 包验收 verify_map_v3（' + TARGET + '）===');
  runGroup('G1 校验器契约（导出/注册表/退化输入/ES5 与确定性禁语扫描）', checkValidatorContract);
  runGroup('G2 内置 fixture 全量校验（零错误零告警 + 确定性）', checkFixtureValid);
  runGroup('G3 fixture 专项（换层往返对称/暗道 reward/双向边 side 相对/spawn 注册表）', checkFixtureSemantics);
  runGroup('G4 负样本检出（破坏性变体逐一命中预期规则码）', checkNegativeDetection);
  runGroup('G5 外部内容校验（CLI 参数 + B 包 map_topology_v3.json 探测）', checkExternalContent);
  runGroup('G6 规则码闭环（无孤儿码）', checkNoOrphanCodes);

  if (failures.length > 0) {
    console.log('ALL CHECKS FAILED (' + passed + ' assertions passed, ' + failures.length + ' groups failed' + (skips.length ? ', ' + skips.length + ' skipped' : '') + ').');
    process.exit(1);
  }
  console.log('ALL CHECKS PASSED (' + passed + ' assertions' + (skips.length ? ', ' + skips.length + ' skipped' : '') + ').');
}

main();
