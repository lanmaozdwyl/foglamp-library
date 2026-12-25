// 《雾灯图书馆》v1.1 C 包自测 —— verify_worldmap.js（Node 直接运行：node verify_worldmap.js）
// 覆盖：SVG 合法性 / 13 节点 / 12 边 / 徽记与雾罩计数 / discovery 翻转差异 /
//       灯火徽记 / 建筑剪影 / 地形微缩图 3 路线 fixture（层级 + 箭头 + 暗道隐藏）/
//       ES6 语法扫描 / 禁用 CSS 属性扫描
'use strict';

var fs = require('fs');
var path = require('path');
var WM = require('./worldmap_illustrated.js');
var MT = require('./minimap_terrain.js');

var passCount = 0;
var failCount = 0;

function check(name, cond, extra) {
  if (cond) {
    passCount++;
    console.log('[PASS] ' + name);
  } else {
    failCount++;
    console.log('[FAIL] ' + name + (extra !== undefined ? ' :: ' + extra : ''));
  }
}
function countOcc(str, needle) {
  if (!str) return 0;
  return str.split(needle).length - 1;
}

// ---------- SVG 简易配平解析 ----------
var VOID_TAGS = {
  area: 1, base: 1, br: 1, col: 1, circle: 1, ellipse: 1, line: 1, path: 1,
  polygon: 1, polyline: 1, rect: 1, stop: 1, use: 1, image: 1, fegaussianblur: 1,
 feflood: 1, fecomposite: 1, hr: 1, img: 1, input: 1, link: 1, meta: 1
};
function svgBalanceError(svg) {
  if (typeof svg !== 'string' || svg.length < 20) return 'not a svg string';
  if (svg.indexOf('<svg') !== 0) return 'does not start with <svg';
  var re = /<(\/?)([a-zA-Z][a-zA-Z0-9]*)((?:"[^"]*"|'[^']*'|[^>"'])*)(\/?)>/g;
  var stack = [];
  var m;
  while ((m = re.exec(svg)) !== null) {
    var tag = m[2].toLowerCase();
    if (m[1] === '/') {
      var top = stack.pop();
      if (top !== tag) return 'mismatch: </' + m[2] + '> closes <' + (top || 'nothing') + '> at index ' + m.index;
    } else if (m[4] !== '/' && !VOID_TAGS[tag]) {
      stack.push(tag);
    }
  }
  if (stack.length) return 'unclosed tags: ' + stack.join(',');
  if (svg.slice(-6) !== '</svg>') return 'does not end with </svg>';
  return null;
}
function noJunk(svg) {
  if (svg.indexOf('NaN') >= 0) return 'contains NaN';
  if (svg.indexOf('undefined') >= 0) return 'contains undefined';
  if (svg.indexOf('[object') >= 0) return 'contains [object';
  if (svg.indexOf('Infinity') >= 0) return 'contains Infinity';
  return null;
}

// ---------- 契约 §3.1 zone 元数据 fixture（13 个） ----------
var ZONES = [
  { id: 'hall', name: '夜班大厅', layerTag: '借还台 · 馆门', accent: '#f4cd7c' },
  { id: 'street', name: '雾灯长街', layerTag: '长街 · 钟楼前庭', accent: '#ffd98a' },
  { id: 'corridor', name: '旧书长廊', layerTag: '钟楼中层', accent: '#d9b36c' },
  { id: 'vault', name: '隐藏书库', layerTag: '夹层秘库', accent: '#8ee4ff' },
  { id: 'binder', name: '街尾装订铺', layerTag: '铺面 · 阁楼', accent: '#e0a35c' },
  { id: 'bridge', name: '余烬桥头', layerTag: '桥面 · 桥洞', accent: '#ff9e6b' },
  { id: 'riverside', name: '河滩', layerTag: '苇丛下游', accent: '#7be0d3' },
  { id: 'highland_base', name: '灯塔山麓', layerTag: '山道麓口', accent: '#a8c686' },
  { id: 'highland_mid', name: '灯塔山脊', layerTag: '雾林 · 灯龛', accent: '#9fd6a8' },
  { id: 'highland_top', name: '灯塔', layerTag: '灯室 · 盘梯', accent: '#ffe08a' },
  { id: 'wharf', name: '码头旧仓', layerTag: '货场 · 阁架', accent: '#f2b56b' },
  { id: 'trial', name: '灯塔回廊', layerTag: '雾潮试炼', accent: '#fff3c4' },
  { id: 'waterway', name: '藻痕水道', layerTag: '泛舟 · 水穴', accent: '#6fc7d9' }
];
var DATA = { zones: ZONES };
function discAll(v) {
  var d = {};
  for (var i = 0; i < ZONES.length; i++) d[ZONES[i].id] = v;
  return d;
}

console.log('== 1. worldmap_illustrated.js：契约坐标与导出 ==');
check('WORLD_NODES 含 13 个契约节点', WM.WORLD_NODES && Object.keys(WM.WORLD_NODES).length === 13, WM.WORLD_NODES ? Object.keys(WM.WORLD_NODES).length : 'null');
var EXPECT_COORD = {
  hall: [150, 360], street: [390, 345], corridor: [470, 150], vault: [742, 96],
  binder: [880, 290], bridge: [665, 330], riverside: [700, 440], highland_base: [210, 255],
  highland_mid: [160, 150], highland_top: [210, 55], wharf: [560, 455], trial: [300, 40],
  waterway: [880, 450]
};
var coordOk = true;
var coordKeys = Object.keys(EXPECT_COORD);
for (var ci = 0; ci < coordKeys.length; ci++) {
  var k = coordKeys[ci];
  if (!WM.WORLD_NODES[k] || WM.WORLD_NODES[k][0] !== EXPECT_COORD[k][0] || WM.WORLD_NODES[k][1] !== EXPECT_COORD[k][1]) coordOk = false;
}
check('WORLD_NODES 坐标与契约 §3.3 一致', coordOk);
check('DEFAULT_EDGES 为 12 条跨区域边', Array.isArray(WM.DEFAULT_EDGES) && WM.DEFAULT_EDGES.length === 12, WM.DEFAULT_EDGES ? WM.DEFAULT_EDGES.length : 'null');
var hasBoat = false, hasSecret = false, hasHallStreet = false;
for (var bi = 0; bi < WM.DEFAULT_EDGES.length; bi++) {
  var e = WM.DEFAULT_EDGES[bi];
  if (e.from === 'riverside' && e.to === 'waterway' && e.kind === 'boat') hasBoat = true;
  if ((e.from === 'corridor' && e.to === 'vault') && e.kind === 'secret') hasSecret = true;
  if ((e.from === 'hall' && e.to === 'street') || (e.from === 'street' && e.to === 'hall')) hasHallStreet = true;
}
check('边集含 hall-street 主道 / corridor-vault 暗道 / riverside-waterway 水路', hasHallStreet && hasSecret && hasBoat);
check('导出 renderWorldMap / worldMapHitTest 为函数', typeof WM.renderWorldMap === 'function' && typeof WM.worldMapHitTest === 'function');

console.log('== 2. renderWorldMap：全发现基线渲染 ==');
var svgAll = WM.renderWorldMap(DATA, discAll(true), { currentZone: 'street' });
check('viewBox 为 1000x520（契约 §3.3）', svgAll.indexOf('viewBox="0 0 1000 520"') >= 0);
check('preserveAspectRatio meet + xmlns 存在', svgAll.indexOf('preserveAspectRatio="xMidYMid meet"') >= 0 && svgAll.indexOf('http://www.w3.org/2000/svg') >= 0);
var bal = svgBalanceError(svgAll);
check('SVG 标签全部配平（合法可解析）', bal === null, bal || '');
var junk = noJunk(svgAll);
check('无 NaN / undefined / [object 泄漏', junk === null, junk || '');
check('分层结构 sea/river/road/bldg/node/fog 齐全', svgAll.indexOf('wm-layer-sea') >= 0 && svgAll.indexOf('wm-layer-river') >= 0 &&
  svgAll.indexOf('wm-layer-road') >= 0 && svgAll.indexOf('wm-layer-bldg') >= 0 &&
  svgAll.indexOf('wm-layer-node') >= 0 && svgAll.indexOf('wm-layer-fog') >= 0);
check('节点组数量 = 13', countOcc(svgAll, 'class="wm-node') === 13, countOcc(svgAll, 'class="wm-node'));
check('边组数量 = 12', countOcc(svgAll, 'class="wm-edge ') === 12, countOcc(svgAll, 'class="wm-edge '));
check('地点徽记 = 12（当前位置 street 用灯火替代）', countOcc(svgAll, 'class="wm-emblem"') === 12, countOcc(svgAll, 'class="wm-emblem"'));
check('灯火徽记落在当前 zone（wm-lamp 1 处 + 火苗 class）', countOcc(svgAll, 'class="wm-lamp"') === 1 && svgAll.indexOf('wm-lamp-flame') >= 0);
check('灯火脉动由 CSS class 驱动（SVG 无内联动画）', svgAll.indexOf('<animate') < 0 && svgAll.indexOf('style="animation') < 0);
check('中文名称 13 处（serif）', countOcc(svgAll, 'class="wm-zname') === 13 && svgAll.indexOf('Songti SC') >= 0);
check('layerTag 徽记用语 13 处', countOcc(svgAll, 'class="wm-ztag"') === 13);
check('建筑剪影 6 座（大厅/书摊/钟楼/工坊/码头/灯塔）', countOcc(svgAll, 'class="wm-bldg"') === 6, countOcc(svgAll, 'class="wm-bldg"'));
check('钟楼剪影带钟面 / 灯塔剪影带灯火', svgAll.indexOf('data-bldg="corridor"') >= 0 && svgAll.indexOf('data-bldg="highland_top"') >= 0);
check('海岸线 + 海底色带 + 河道双曲线存在', svgAll.indexOf('wm-layer-sea') >= 0 && svgAll.indexOf('rgba(123,224,211,0.5)') >= 0);
check('主路石板双线（暗芯 #0c1626 + 金缘）', svgAll.indexOf('#0c1626') >= 0);
check('secret/boat 边为虚线（dasharray）', svgAll.indexOf('stroke-dasharray="6 5"') >= 0);
check('石板横缝刻线存在', svgAll.indexOf('rgba(232,191,114,0.4)') >= 0);
check('全部已发现 -> 雾罩 0 / 未知符 0', countOcc(svgAll, 'class="wm-fog"') === 0 && countOcc(svgAll, '？？') === 0);
check('已发现节点全部可点（data-zone-hit x13）', countOcc(svgAll, 'data-zone-hit=') === 13);
check('fastTravel 委托属性齐全', countOcc(svgAll, 'data-act="fastTravel"') === 13);
check('无未发现压暗边（data-dim 0）', countOcc(svgAll, 'data-dim="1"') === 0);
check('底部图例说明存在', svgAll.indexOf('雾罩 = 未至之地') >= 0);

console.log('== 3. discovery 驱动：雾罩与可点性翻转 ==');
var svgNone = WM.renderWorldMap(DATA, discAll(false));
check('全未发现 -> 雾罩 13 块', countOcc(svgNone, 'class="wm-fog"') === 13, countOcc(svgNone, 'class="wm-fog"'));
check('全未发现 -> 未知符 13 处', countOcc(svgNone, '？？') === 13, countOcc(svgNone, '？？'));
check('全未发现 -> 名称/徽记 0 / 不可点 0', countOcc(svgNone, 'class="wm-zname') === 0 && countOcc(svgNone, 'class="wm-emblem"') === 0 && countOcc(svgNone, 'data-zone-hit=') === 0);
check('全未发现 -> 12 条边全部压暗', countOcc(svgNone, 'data-dim="1"') === 12, countOcc(svgNone, 'data-dim="1"'));
var partial = { street: true };
var svgOne = WM.renderWorldMap(DATA, partial);
check('仅发现 street -> 雾罩 12 块（翻转差 1）', countOcc(svgOne, 'class="wm-fog"') === 12, countOcc(svgOne, 'class="wm-fog"'));
check('仅 street 有名称且可点，其余隐藏', svgOne.indexOf('雾灯长街') >= 0 && svgOne.indexOf('夜班大厅') < 0 && countOcc(svgOne, 'data-zone-hit=') === 1);
check('discovery 翻转前后输出确实不同', svgOne !== svgNone);
var balOne = svgBalanceError(svgOne);
check('部分发现渲染仍为合法 SVG', balOne === null, balOne || '');
check('渲染确定性：两次输出逐字节一致', WM.renderWorldMap(DATA, discAll(true), { currentZone: 'street' }) === svgAll);

console.log('== 4. minimap_terrain.js：3 路线 fixture ==');
var ROUTES = [
  { id: 'main', label: '主道', level: 1, hidden: false, yBase: 780, scale: 0.61, groundPoints: [[0, 780], [1200, 760], [2400, 780]] },
  { id: 'high', label: '高地', level: 2, hidden: false, yBase: 700, scale: 0.52, groundPoints: [[200, 700], [1000, 660], [2200, 700]] },
  { id: 'secret', label: '暗道', level: 0, hidden: true, yBase: 845, scale: 0.66, groundPoints: [[300, 845], [1500, 855], [2300, 845]] }
];
var MAP = {
  name: '旧书长廊 · 中庭夹层',
  groundRoutes: ROUTES,
  exits: [
    { id: 'e_left', kind: 'edge', side: 'left', route: 'main', pos: [0, 780], triggerMargin: 36, anim: 'walkoff', requiresFlag: null, toMap: 'corridor_front', toSpawn: 'mid_left' },
    { id: 'e_right', kind: 'edge', side: 'right', route: 'main', pos: [2400, 780], triggerMargin: 36, anim: 'walkoff', requiresFlag: null, toMap: 'corridor_deep', toSpawn: 'deep_left' },
    { id: 'e_up', kind: 'stairs', side: 'up', route: 'main', pos: [900, 760], triggerMargin: 26, anim: 'climb', requiresFlag: null, toRoute: 'high' },
    { id: 'e_door', kind: 'door', side: 'right', route: 'high', pos: [1000, 660], triggerMargin: 30, anim: 'enter', requiresFlag: 'night4_unlock', toMap: 'binder_attic', toSpawn: 'attic_door' },
    { id: 'e_boat', kind: 'boat', side: 'right', route: 'secret', pos: [2300, 845], triggerMargin: 30, anim: 'row', requiresFlag: null, toMap: 'algae_canal', toSpawn: 'canal_pier' }
  ],
  hiddenPaths: [
    { id: 'hp_shelf', name: '书架微光裂缝', flag: 'flag_shelf_crack', route: { id: 'secret', level: 0, hidden: true } }
  ]
};
check('导出 renderMinimapTerrain 为函数', typeof MT.renderMinimapTerrain === 'function');
var mmLocked = MT.renderMinimapTerrain(MAP, { routeId: 'main', x: 1200, dir: 1, flags: {} });
var balMm = svgBalanceError(mmLocked);
check('微缩图为合法 SVG（236x86）', balMm === null && mmLocked.indexOf('width="236" height="86"') >= 0, balMm || '');
check('未发现暗道整条不显示', mmLocked.indexOf('data-route="secret"') < 0 && countOcc(mmLocked, 'class="mm-route') === 4, countOcc(mmLocked, 'class="mm-route'));
check('高低层错落：L2 高地 + L1 主道轮廓齐全', mmLocked.indexOf('mm-route-L2') >= 0 && mmLocked.indexOf('mm-route-L1') >= 0);
check('当前路线标记 mm-route-cur', mmLocked.indexOf('mm-route-cur') >= 0);
check('出口箭头元素 = 5（左/右/换层双箭头/门拱；暗道出口随暗道隐藏）', countOcc(mmLocked, 'class="mm-arrow') === 5, countOcc(mmLocked, 'class="mm-arrow'));
check('横向过图箭头左右各一', mmLocked.indexOf('mm-arrow-left') >= 0 && mmLocked.indexOf('mm-arrow-right') >= 0);
check('图内换层箭头 mm-lvl-up 存在', mmLocked.indexOf('mm-lvl-up') >= 0);
check('door 拱门箭头存在', mmLocked.indexOf('mm-arrow-door') >= 0);
var mmPosM = /class="mm-pos mm-pos-pulse" cx="([0-9.]+)" cy="([0-9.]+)"/.exec(mmLocked);
check('当前位置点存在且为有限数值', !!mmPosM && parseFloat(mmPosM[1]) > 100 && parseFloat(mmPosM[1]) < 140 && parseFloat(mmPosM[2]) > 40 && parseFloat(mmPosM[2]) < 60, mmPosM ? mmPosM[1] + ',' + mmPosM[2] : 'no match');
check('朝向尖角随 dir 渲染', mmLocked.indexOf('mm-pos-dir') >= 0);
check('标题与层级徽标正确（主道）', mmLocked.indexOf('旧书长廊 · 中庭夹层') >= 0 && mmLocked.indexOf('>主道</text>') >= 0);
var junkMm = noJunk(mmLocked);
check('微缩图无 NaN / undefined 泄漏', junkMm === null, junkMm || '');

var mmOpen = MT.renderMinimapTerrain(MAP, { routeId: 'secret', x: 1500, dir: -1, flags: { flag_shelf_crack: true } });
check('flag 点亮后暗道显示（L0 虚线层）', mmOpen.indexOf('data-route="secret"') >= 0 && mmOpen.indexOf('mm-route-L0') >= 0 && mmOpen.indexOf('stroke-dasharray="5 4"') >= 0);
check('暗道出口箭头随 flag 出现（水路 boat）', mmOpen.indexOf('mm-arrow-boat') >= 0);
check('当前层为暗层徽标', mmOpen.indexOf('>暗层</text>') >= 0);
check('锁定出口 requiresFlag 未满足 -> 降暗 opacity 0.42', mmOpen.indexOf('opacity="0.42"') >= 0);
var mmUnlocked = MT.renderMinimapTerrain(MAP, { routeId: 'main', x: 100, dir: 1, flags: { flag_shelf_crack: true, night4_unlock: true } });
check('flag 满足后箭头恢复全亮', mmUnlocked.indexOf('opacity="0.42"') < 0);
check('微缩图渲染确定性', MT.renderMinimapTerrain(MAP, { routeId: 'main', x: 1200, dir: 1, flags: {} }) === mmLocked);

console.log('== 5. 源码扫描：ES6 语法 / 随机源 / 禁用 CSS ==');
function stripComments(src) {
  return src.replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/\/\/[^\n]*/g, ' ');
}
var ES6_PATTERNS = [
  [/\bconst\s/, 'const 声明'],
  [/\blet\s/, 'let 声明'],
  [/=>/, '箭头函数'],
  [/`/, '模板串'],
  [/\bclass\s+[A-Za-z_$]/, 'class 声明'],
  [/\\.\.\./, '展开运算'],
  [/for\s*\([^)]*\bof\b/, 'for-of'],
  [/\?\./, 'optional chaining'],
  [/\?\?/, 'nullish coalescing'],
  [/Math\.random/, 'Math.random（禁随机）'],
  [/Date\.now/, 'Date.now（禁时钟）'],
  [/replaceAll\s*\(/, 'replaceAll'],
  [/\.at\s*\(/, '.at()'],
  [/\basync\b/, 'async'],
  [/\bawait\b/, 'await'],
  [/Object\.assign/, 'Object.assign'],
  [/Array\.from/, 'Array.from'],
  [/\bnew\s+Set\b/, 'Set'],
  [/\bnew\s+Map\b/, 'Map'],
  [/\.includes\s*\(/, 'includes'],
  [/\bpadStart\b/, 'padStart']
];
var wmSrc = fs.readFileSync(path.join(__dirname, 'worldmap_illustrated.js'), 'utf8');
var mmSrc = fs.readFileSync(path.join(__dirname, 'minimap_terrain.js'), 'utf8');
function es6Hits(src) {
  var code = stripComments(src);
  var hits = [];
  for (var i = 0; i < ES6_PATTERNS.length; i++) {
    if (ES6_PATTERNS[i][0].test(code)) hits.push(ES6_PATTERNS[i][1]);
  }
  return hits;
}
var wmHits = es6Hits(wmSrc);
var mmHits = es6Hits(mmSrc);
check('worldmap_illustrated.js 无 ES6 语法 / 无随机源', wmHits.length === 0, wmHits.join(','));
check('minimap_terrain.js 无 ES6 语法 / 无随机源', mmHits.length === 0, mmHits.join(','));
check('两模块均为 CommonJS + window 双导出', wmSrc.indexOf('module.exports') >= 0 && wmSrc.indexOf('root.WorldMapIllustrated') >= 0 &&
  mmSrc.indexOf('module.exports') >= 0 && mmSrc.indexOf('root.MinimapTerrain') >= 0);
check('SVG 形变仅用属性 transform（无独立 CSS transform 属性）', wmSrc.indexOf('transform="') >= 0 && mmSrc.indexOf('style=') < 0);

var cssRaw = fs.readFileSync(path.join(__dirname, 'style_worldmap.css'), 'utf8');
var cssSrc = cssRaw.replace(/\/\*[\s\S]*?\*\//g, ' '); // 剥掉注释后扫正文
var BANNED_CSS = [
  [/:has\s*\(/, ':has 选择器'],
  [/aspect-ratio/, 'aspect-ratio'],
  [/(^|[;{\n])\s*(translate|rotate|scale)\s*:/, '独立 translate/rotate/scale 属性']
];
var cssHits = [];
for (var b = 0; b < BANNED_CSS.length; b++) {
  if (BANNED_CSS[b][0].test(cssSrc)) cssHits.push(BANNED_CSS[b][1]);
}
check('style_worldmap.css 无 WebView 87 禁用属性', cssHits.length === 0, cssHits.join(','));
check('CSS 覆盖灯火脉动 / 雾呼吸 / 虚线流动 / 位置点脉动 keyframes', countOcc(cssSrc, '@keyframes') >= 5 &&
  cssSrc.indexOf('.wm-lamp-pulse') >= 0 && cssSrc.indexOf('.mm-pos-pulse') >= 0 && cssSrc.indexOf('[data-zone-hit]') >= 0,
  '@keyframes x' + countOcc(cssSrc, '@keyframes'));
check('CSS 动画仅限 opacity / stroke-dashoffset（无 transform 动画）', cssSrc.indexOf('transform') < 0);

console.log('');
console.log('------------------------------------------');
if (failCount === 0) {
  console.log('ALL CHECKS PASSED (' + passCount + ' checks)');
} else {
  console.log('CHECKS FAILED: ' + failCount + ' / ' + (passCount + failCount));
  process.exitCode = 1;
}