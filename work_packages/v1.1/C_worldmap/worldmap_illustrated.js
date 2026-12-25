// 《雾灯图书馆》v1.1 C 包 · 手绘插画风世界地图渲染器（foglamp.natural_map.v3 / 契约 §3.3）
// 纯 ES5 · CommonJS + window 双导出 · 确定性生成（禁随机）· 兼容 Android WebView 87
// SVG 仅使用属性 transform；动画一律交给 style_worldmap.css（opacity / stroke-dashoffset）
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.WorldMapIllustrated = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : (typeof window !== 'undefined' ? window : this), function () {
  'use strict';

  var VERSION = 'v1.1.C.worldmap';

  // ---------- 基础工具 ----------
  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }
  function fx(n) {
    var v = Math.round(n * 10) / 10;
    if (v === 0) v = 0;
    return String(v);
  }
  function clamp(v, lo, hi) {
    return v < lo ? lo : (v > hi ? hi : v);
  }
  // 字符串 -> 稳定整数种子（替代随机源，保证输出确定性）
  function seedOf(str) {
    var h = 7;
    var s = String(str);
    for (var i = 0; i < s.length; i++) {
      h = (h * 131 + s.charCodeAt(i)) % 2147483647;
    }
    return h;
  }
  // 由种子与序号推导 0..1 稳定小数
  function rnd(seed, i) {
    var v = Math.sin(seed * 12.9898 + i * 78.233) * 43758.5453;
    return v - Math.floor(v);
  }
  // 折线 -> 手绘感平滑路径（Q 中点法 + 逐点微抖）
  function smoothPath(pts, seed, amp) {
    var n = pts.length;
    if (!pts || n < 2) return '';
    var P = [];
    for (var i = 0; i < n; i++) {
      var jx = 0, jy = 0;
      if (amp > 0 && i > 0 && i < n - 1) {
        jx = (rnd(seed, i * 3 + 1) - 0.5) * amp;
        jy = (rnd(seed, i * 3 + 2) - 0.5) * amp;
      }
      P.push([pts[i][0] + jx, pts[i][1] + jy]);
    }
    var d = 'M' + fx(P[0][0]) + ',' + fx(P[0][1]);
    for (var k = 1; k < n - 1; k++) {
      var mx = (P[k][0] + P[k + 1][0]) / 2;
      var my = (P[k][1] + P[k + 1][1]) / 2;
      d += ' Q' + fx(P[k][0]) + ',' + fx(P[k][1]) + ' ' + fx(mx) + ',' + fx(my);
    }
    d += ' L' + fx(P[n - 1][0]) + ',' + fx(P[n - 1][1]);
    return d;
  }
  function quadPoint(A, C, B, t) {
    var u = 1 - t;
    return [
      u * u * A[0] + 2 * u * t * C[0] + t * t * B[0],
      u * u * A[1] + 2 * u * t * C[1] + t * t * B[1]
    ];
  }
  function quadTangent(A, C, B, t) {
    var u = 1 - t;
    return [
      2 * u * (C[0] - A[0]) + 2 * t * (B[0] - C[0]),
      2 * u * (C[1] - A[1]) + 2 * t * (B[1] - C[1])
    ];
  }

  // ---------- 契约 §3.3 世界地图版式坐标（13 节点，viewBox 1000x520） ----------
  var WORLD_NODES = {
    hall: [150, 360],
    street: [390, 345],
    corridor: [470, 150],
    vault: [742, 96],
    binder: [880, 290],
    bridge: [665, 330],
    riverside: [700, 440],
    highland_base: [210, 255],
    highland_mid: [160, 150],
    highland_top: [210, 55],
    wharf: [560, 455],
    trial: [300, 40],
    waterway: [880, 450]
  };

  // ---------- 契约 §3.2 跨区域连接边聚合（12 条区域级边；kind 原样保留） ----------
  var DEFAULT_EDGES = [
    { from: 'hall', to: 'street', kind: 'edge' },
    { from: 'street', to: 'corridor', kind: 'stairs' },
    { from: 'corridor', to: 'vault', kind: 'secret' },
    { from: 'street', to: 'binder', kind: 'edge' },
    { from: 'street', to: 'bridge', kind: 'stairs' },
    { from: 'bridge', to: 'riverside', kind: 'slope' },
    { from: 'street', to: 'highland_base', kind: 'slope' },
    { from: 'highland_base', to: 'highland_mid', kind: 'edge' },
    { from: 'highland_mid', to: 'highland_top', kind: 'stairs' },
    { from: 'highland_top', to: 'trial', kind: 'door' },
    { from: 'bridge', to: 'wharf', kind: 'edge' },
    { from: 'riverside', to: 'waterway', kind: 'boat' }
  ];

  // zone 缺省 accent（B 数据自带 accent 时以数据为准）
  var ACCENT_FALLBACK = {
    hall: '#f4cd7c', street: '#ffd98a', corridor: '#d9b36c', vault: '#8ee4ff',
    binder: '#e0a35c', bridge: '#ff9e6b', riverside: '#7be0d3', highland_base: '#a8c686',
    highland_mid: '#9fd6a8', highland_top: '#ffe08a', wharf: '#f2b56b', trial: '#fff3c4',
    waterway: '#6fc7d9'
  };

  // 名称排版微调（避开河道 / 海岸 / 相邻建筑剪影）
  var LABEL_POS = {
    hall: { dx: 0, dy: 32, anchor: 'middle' },
    street: { dx: 0, dy: 32, anchor: 'middle' },
    corridor: { dx: 0, dy: 32, anchor: 'middle' },
    vault: { dx: 0, dy: 32, anchor: 'middle' },
    binder: { dx: 0, dy: 32, anchor: 'middle' },
    bridge: { dx: 17, dy: 6, anchor: 'start' },
    riverside: { dx: -17, dy: 5, anchor: 'end' },
    highland_base: { dx: 0, dy: 33, anchor: 'middle' },
    highland_mid: { dx: 0, dy: 34, anchor: 'middle' },
    highland_top: { dx: 0, dy: 32, anchor: 'middle' },
    wharf: { dx: -16, dy: 6, anchor: 'end' },
    trial: { dx: 0, dy: 32, anchor: 'middle' },
    waterway: { dx: -16, dy: 6, anchor: 'end' }
  };

  // 建筑剪影摆放偏移（相对节点坐标）
  var BUILDING_POS = {
    hall: [0, -2],
    street: [0, -2],
    corridor: [0, 0],
    bridge: [0, 0],
    wharf: [0, 0],
    highland_top: [-42, 41]
  };

  var INK = 'rgba(8,15,27,0.92)';
  var GSTROKE = 'rgba(232,191,114,0.52)';
  var SERIF = "'Songti SC','STSong','Noto Serif CJK SC',Georgia,'Times New Roman',serif";

  // ---------- 地点徽记（13 枚，局部坐标 r<=12） ----------
  var GLYPHS = {
    hall: ['M-5.5,7 L-5.5,-2 A5.5,5.5 0 0 1 5.5,-2 L5.5,7', 'M-8,-2 L8,-2', 'M0,7 L0,1.5'],
    street: ['M0,8 L0,-5', 'M-3.5,-5 A3.5,3.5 0 0 1 3.5,-5', 'M0,-12.5 L0,-9', 'M0,-7.6 L1.2,-5.4 L-1.2,-5.4 Z'],
    corridor: ['M-6.5,5.5 L-6.5,-2.5 Q-3.5,-5.5 0,-2.5 Q3.5,-5.5 6.5,-2.5 L6.5,5.5', 'M-6.5,5.5 Q-3.5,2.5 0,5.5 Q3.5,2.5 6.5,5.5', 'M0,-2.5 L0,5.5'],
    vault: ['M0,-7 L5.5,0 L0,7 L-5.5,0 Z', 'M-1.8,0 L1.8,0'],
    binder: ['M-6,-6.5 L4,5.5', 'M4,-6.5 A2.6,2.6 0 1 1 3.9,-1.4 A2.6,2.6 0 1 1 4,-6.5', 'M-2,1 L2,5'],
    bridge: ['M-8.5,4.5 L-8.5,0.5 Q0,-7.5 8.5,0.5 L8.5,4.5', 'M-9.5,0.5 L9.5,0.5', 'M-7,8 L-3,8 M3,8 L7,8'],
    riverside: ['M-2.5,8 L-2.5,-3', 'M2,8 L2,-4', 'M-1,-6 A1.5,1.5 0 1 1 -3.9,-6 A1.5,1.5 0 1 1 -1,-6'],
    highland_base: ['M-8.5,6.5 L-3.5,6.5 L-3.5,2.5 L1.5,2.5 L1.5,-1.5 L6.5,-1.5', 'M-8.5,6.5 L6.5,6.5'],
    highland_mid: ['M0,7.5 L0,2', 'M0,-9.5 L-5.5,-1.5 L5.5,-1.5 Z', 'M0,-3.5 L-6.5,4.5 L6.5,4.5 Z'],
    highland_top: ['M2.5,-3 A2.5,2.5 0 1 1 2.4,-3.1 M-2.5,-3 A2.5,2.5 0 1 1 2.5,-3', 'M0,7 L0,2.5', 'M5.5,-5.5 L8.5,-8.5', 'M-5.5,-5.5 L-8.5,-8.5', 'M6.5,-1 L10,-1', 'M-6.5,-1 L-10,-1'],
    wharf: ['M0,-5 L0,6', 'M1.8,-7 A1.8,1.8 0 1 1 -1.7,-7 A1.8,1.8 0 1 1 1.8,-7', 'M-4.5,-3.5 L4.5,-3.5', 'M-5.5,1.5 Q0,8.5 5.5,1.5'],
    trial: ['M-3.5,-8.5 L3.5,-8.5 L5,8 L-5,8 Z', 'M-1.5,-4 L1.5,-4', 'M-2,1 L2,1'],
    waterway: ['M-8.5,-1 Q-4.5,-5 0,-1 Q4.5,3 8.5,-1', 'M-8.5,4.5 Q-4.5,0.5 0,4.5 Q4.5,8.5 8.5,4.5', 'M0,-6 L0,-8.5']
  };

  // ---------- 建筑剪影（手绘 path，局部坐标：向上为负） ----------
  function svgPath(d, stroke, width, fill, extra) {
    return '<path d="' + d + '" fill="' + (fill || 'none') + '" stroke="' + stroke +
      '" stroke-width="' + width + '" stroke-linecap="round" stroke-linejoin="round"' + (extra || '') + '/>';
  }
  var BUILDINGS = {
    hall: function () { // 夜班大厅 · 门廊（立柱 + 三角楣 + 石阶）
      var s = '';
      s += svgPath('M-46,-54 L0,-80 L46,-54 Z M-40,-54 L40,-54 L40,-47 L-40,-47 Z', GSTROKE, 1.1, INK);
      s += svgPath('M-33,-47 L-33,-11 L-27,-11 L-27,-47 Z M-3,-47 L-3,-11 L3,-11 L3,-47 Z M27,-47 L27,-11 L33,-11 L33,-47 Z', GSTROKE, 1.0, INK);
      s += svgPath('M-38,-11 L38,-11 L38,-6 L-38,-6 Z M-44,-6 L44,-6 L44,0 L-44,0 Z', 'rgba(232,191,114,0.4)', 1.0, INK);
      return s;
    },
    street: function () { // 旧书摊 · 摊布 + 书卷 + 门柱
      var s = '';
      s += svgPath('M-33,-4 L-33,-42 L-29,-42 L-29,-4 Z', GSTROKE, 1.0, INK);
      s += svgPath('M-37,-42 L37,-42 L37,-46 L-37,-46 Z', 'rgba(232,191,114,0.5)', 1.0, 'rgba(72,44,26,0.88)');
      s += svgPath('M-37,-42 Q-31,-35 -25,-42 Q-19,-35 -13,-42 Q-7,-35 -1,-42 Q5,-35 11,-42 Q17,-35 23,-42 Q29,-35 37,-42', 'rgba(232,191,114,0.55)', 1.0);
      s += svgPath('M-29,-18 L29,-18 L29,-4 L-29,-4 Z', 'rgba(232,191,114,0.4)', 1.0, INK);
      s += svgPath('M-14,-25 A4.5,4.5 0 1 1 -5,-25 A4.5,4.5 0 1 1 -14,-25', GSTROKE, 1.0);
      s += svgPath('M-5,-25 A4.5,4.5 0 1 1 4,-25 A4.5,4.5 0 1 1 -5,-25', GSTROKE, 1.0);
      s += svgPath('M12,-27 L27,-27 L27,-23 L12,-23 Z M14,-31 L25,-31 L25,-27 L14,-27 Z', GSTROKE, 1.0);
      return s;
    },
    corridor: function () { // 钟楼 · 带钟面高塔（旧书长廊藏于塔内）
      var s = '';
      s += svgPath('M-20,-4 L-20,-86 L20,-86 L20,-4 Z', GSTROKE, 1.1, INK);
      s += svgPath('M-24,-86 L24,-86', GSTROKE, 1.0);
      s += svgPath('M-18,-97 L18,-97 L18,-86 L-18,-86 Z', GSTROKE, 1.0, INK);
      s += svgPath('M11,-64 A11,11 0 1 1 -10.9,-64 A11,11 0 1 1 11,-64', 'rgba(232,191,114,0.8)', 1.1, 'rgba(24,34,54,0.92)');
      s += svgPath('M0,-64 L0,-71 M0,-64 L5.5,-64', '#ffe9b4', 1.3);
      s += svgPath('M-20,-97 L0,-118 L20,-97 Z', GSTROKE, 1.1, INK);
      s += svgPath('M0,-118 L0,-124', GSTROKE, 1.0);
      s += svgPath('M0,-124 L9,-120.5 L0,-117 Z', 'rgba(244,205,124,0.72)', 0.8, 'rgba(244,205,124,0.55)');
      s += svgPath('M-6,-4 L-6,-16 A6,6 0 0 1 6,-16 L6,-4', 'rgba(232,191,114,0.55)', 1.0);
      return s;
    },
    bridge: function () { // 余烬工坊 · 齿轮与烟囱
      var s = '';
      s += svgPath('M-34,-4 L34,-4', 'rgba(232,191,114,0.42)', 1.0);
      s += svgPath('M-26,-4 L-26,-32 L-19,-32 L-19,-4 Z', 'rgba(232,191,114,0.4)', 1.0, INK);
      s += svgPath('M-22,-36 Q-27,-42 -21,-47 Q-15,-52 -21,-57', 'rgba(220,230,240,0.30)', 1.0);
      s += svgPath('M16,-30 A16,16 0 1 1 -15.9,-30 A16,16 0 1 1 16,-30', 'rgba(232,191,114,0.8)', 1.2);
      s += svgPath('M16,-30 L21.5,-30 M11.3,-18.7 L15.2,-14.8 M0,-14 L0,-8.5 M-11.3,-18.7 L-15.2,-14.8 M-16,-30 L-21.5,-30 M-11.3,-41.3 L-15.2,-45.2 M0,-46 L0,-51.5 M11.3,-41.3 L15.2,-45.2', 'rgba(232,191,114,0.8)', 2.2);
      s += svgPath('M4.5,-30 A4.5,4.5 0 1 1 -4.4,-30 A4.5,4.5 0 1 1 4.5,-30', 'rgba(232,191,114,0.7)', 1.0);
      s += svgPath('M32,-10 A8,8 0 1 1 23.9,-10 A8,8 0 1 1 32,-10', 'rgba(232,191,114,0.6)', 1.0);
      s += svgPath('M32,-10 L36,-10 M24,-18 L24,-22 M16,-10 L12,-10 M24,-2 L24,2', 'rgba(232,191,114,0.6)', 1.8);
      return s;
    },
    wharf: function () { // 码头旧仓 · 吊臂 + 货箱
      var s = '';
      s += svgPath('M-36,-4 L36,-4', GSTROKE, 1.1);
      s += svgPath('M-30,-4 L-30,-11 M30,-4 L30,-11', GSTROKE, 1.0);
      s += svgPath('M-28,-4 L-28,-50', 'rgba(232,191,114,0.72)', 1.8);
      s += svgPath('M-28,-50 L16,-42', 'rgba(232,191,114,0.72)', 1.8);
      s += svgPath('M11,-43.4 L11,-30', 'rgba(232,191,114,0.5)', 1.0);
      s += svgPath('M5,-30 L17,-30 L17,-19 L5,-19 Z', GSTROKE, 1.0, INK);
      s += svgPath('M-24,-13 L-8,-13 L-8,-4 L-24,-4 Z', GSTROKE, 1.0, INK);
      s += svgPath('M-22,-22 L-10,-22 L-10,-13 L-22,-13 Z', 'rgba(232,191,114,0.4)', 1.0, INK);
      s += svgPath('M20,-11 L28,-11 M24,-15 A4,4 0 1 1 23.9,-15 A4,4 0 1 1 24,-11', GSTROKE, 1.0);
      return s;
    },
    highland_top: function () { // 灯塔 · 顶部灯火 + 光束
      var s = '';
      s += svgPath('M-8.5,-69 L-36,-84 L-31,-62 Z', 'rgba(255,224,140,0.16)', 0.6, 'rgba(255,224,140,0.26)');
      s += svgPath('M8.5,-69 L36,-84 L31,-62 Z', 'rgba(255,224,140,0.16)', 0.6, 'rgba(255,224,140,0.26)');
      s += svgPath('M-26,20 Q-16,10 -6,20 Q4,12 12,20 Q20,12 28,20 L28,22 L-26,22 Z', 'rgba(232,191,114,0.35)', 1.0, INK);
      s += svgPath('M-15,20 L-10,-56 L10,-56 L15,20 Z', GSTROKE, 1.1, INK);
      s += svgPath('M-12,-12 L12,-12 M-11,-34 L11,-34', 'rgba(232,191,114,0.42)', 1.0);
      s += svgPath('M-13,-56 L13,-56 L13,-62 L-13,-62 Z', GSTROKE, 1.0, INK);
      s += svgPath('M-8.5,-62 L-8.5,-76 L8.5,-76 L8.5,-62 Z', 'rgba(255,223,154,0.85)', 0.9, 'rgba(255,214,120,0.30)');
      s += svgPath('M-11,-76 L0,-87 L11,-76 Z', GSTROKE, 1.0, INK);
      s += svgPath('M0,-87 L0,-92', GSTROKE, 1.0);
      s += '<circle cx="0" cy="-69" r="2.2" fill="#ffe9b4"/>';
      return s;
    }
  };

  // ---------- 图层：海底色带与海岸线（手绘不规则贝塞尔） ----------
  function renderSea() {
    var coast = [[0, 470], [130, 474], [300, 467], [470, 473], [640, 466], [780, 472], [900, 469], [1000, 459]];
    var sd = seedOf('coast');
    var dCoast = smoothPath(coast, sd, 5);
    var band1 = coast.concat([[1000, 520], [0, 520]]);
    var band2 = [], band3 = [];
    for (var i = 0; i < coast.length; i++) {
      band2.push([coast[i][0], coast[i][1] + 14]);
      band3.push([coast[i][0], coast[i][1] + 28]);
    }
    band2 = band2.concat([[1000, 520], [0, 520]]);
    band3 = band3.concat([[1000, 520], [0, 520]]);
    var s = '';
    s += '<path d="' + smoothPath(band1, sd + 1, 4) + ' Z" fill="rgba(11,39,51,0.95)"/>';
    s += '<path d="' + smoothPath(band2, sd + 2, 4) + ' Z" fill="rgba(13,49,64,0.9)"/>';
    s += '<path d="' + smoothPath(band3, sd + 3, 4) + ' Z" fill="rgba(15,58,76,0.85)"/>';
    // 海岸线 + 浪沫虚线
    s += svgPath(dCoast, 'rgba(232,191,114,0.4)', 1.4);
    s += svgPath(smoothPath(coast, sd + 4, 6), 'rgba(123,224,211,0.35)', 1.1, 'none', ' stroke-dasharray="9 7"');
    // 点缀浪纹
    var waves = [[150, 494], [410, 500], [660, 492], [868, 502]];
    for (var w = 0; w < waves.length; w++) {
      var wx = waves[w][0], wy = waves[w][1];
      s += svgPath('M' + (wx - 9) + ',' + wy + ' Q' + (wx - 4) + ',' + (wy - 4) + ' ' + wx + ',' + wy +
        ' Q' + (wx + 4) + ',' + (wy + 4) + ' ' + (wx + 9) + ',' + wy, 'rgba(123,224,211,0.4)', 1.1);
    }
    return s;
  }

  // ---------- 图层：河道双曲线（自山麓贯穿至入海口） ----------
  function renderRiver() {
    var pts = [[205, 96], [268, 168], [332, 228], [452, 272], [560, 308], [665, 338], [700, 414], [742, 452], [818, 472]];
    var sd = seedOf('river');
    var s = '';
    s += svgPath(smoothPath(pts, sd, 6), 'rgba(31,84,104,0.5)', 9, 'none', ' stroke-linejoin="round"');
    s += svgPath(smoothPath(pts, sd + 11, 6), 'rgba(123,224,211,0.5)', 1.4);
    s += svgPath(smoothPath(pts, sd + 23, 6), 'rgba(154,222,230,0.32)', 1.2);
    return s;
  }

  // ---------- 图层：连接边（主路石板双线 / secret boat 虚线；未发现端点压暗） ----------
  function renderEdges(placed, edges, disc) {
    var s = '';
    for (var i = 0; i < edges.length; i++) {
      var ed = edges[i];
      var a = placed[ed.from], b = placed[ed.to];
      if (!a || !b) continue;
      var key = ed.from + '~' + ed.to;
      var sd = seedOf(key);
      var dx = b.x - a.x, dy = b.y - a.y;
      var len = Math.sqrt(dx * dx + dy * dy) || 1;
      var nx = -dy / len, ny = dx / len;
      var bow = (rnd(sd, 5) - 0.5) * 64;
      var C = [(a.x + b.x) / 2 + nx * bow, (a.y + b.y) / 2 + ny * bow];
      var pts = [];
      var ts = [0, 0.25, 0.5, 0.75, 1];
      for (var t = 0; t < ts.length; t++) pts.push(quadPoint([a.x, a.y], C, [b.x, b.y], ts[t]));
      var dRoad = smoothPath(pts, sd + 3, 2.4);
      var isSecret = ed.kind === 'secret' || ed.kind === 'boat';
      var dim = !disc[ed.from] || !disc[ed.to];
      var cls = 'wm-edge ' + (isSecret ? 'wm-edge-secret' : 'wm-edge-main');
      s += '<g class="' + cls + '" data-from="' + esc(ed.from) + '" data-to="' + esc(ed.to) +
        '" data-kind="' + esc(ed.kind || 'edge') + '"' + (dim ? ' data-dim="1"' : '') + '>';
      if (isSecret) {
        s += svgPath(dRoad, 'rgba(94,180,220,0.18)', 6.5, 'none', dim ? ' stroke-opacity="0.3"' : '');
        s += svgPath(dRoad, '#8ee4ff', 2.2, 'none', ' stroke-dasharray="6 5" stroke-linecap="round"' + (dim ? ' stroke-opacity="0.22"' : ' stroke-opacity="0.78"'));
      } else {
        s += svgPath(dRoad, 'rgba(6,12,22,0.85)', 7, 'none', ' stroke-linecap="round"' + (dim ? ' stroke-opacity="0.3"' : ''));
        s += svgPath(dRoad, 'rgba(229,198,133,0.82)', 5.2, 'none', ' stroke-linecap="round"' + (dim ? ' stroke-opacity="0.26"' : ''));
        s += svgPath(dRoad, '#0c1626', 2.6, 'none', ' stroke-linecap="round"' + (dim ? ' stroke-opacity="0.3"' : ''));
        if (!dim) { // 石板横缝刻线
          var tickTs = [0.3, 0.55, 0.8];
          for (var k = 0; k < tickTs.length; k++) {
            var tt = tickTs[k];
            var p = quadPoint([a.x, a.y], C, [b.x, b.y], tt);
            var tg = quadTangent([a.x, a.y], C, [b.x, b.y], tt);
            var tl = Math.sqrt(tg[0] * tg[0] + tg[1] * tg[1]) || 1;
            var ux = -tg[1] / tl, uy = tg[0] / tl;
            s += svgPath('M' + fx(p[0] + ux * 2.6) + ',' + fx(p[1] + uy * 2.6) +
              ' L' + fx(p[0] - ux * 2.6) + ',' + fx(p[1] - uy * 2.6), 'rgba(232,191,114,0.4)', 1);
          }
        }
      }
      s += '</g>';
    }
    return s;
  }

  // ---------- 图层：未发现 zone 雾罩（半透明多边形 + 边界羽化） ----------
  function renderFog(zid, cx, cy) {
    var sd = seedOf('fog~' + zid);
    var pts = [];
    var N = 11;
    for (var i = 0; i < N; i++) {
      var ang = (Math.PI * 2 * i) / N;
      var r = 58 + rnd(sd, i) * 34;
      pts.push([cx + Math.cos(ang) * r, cy + Math.sin(ang) * r * 0.82]);
    }
    var poly = '';
    for (var j = 0; j < pts.length; j++) poly += (j ? ' ' : '') + fx(pts[j][0]) + ',' + fx(pts[j][1]);
    var s = '<g class="wm-fog-g">';
    s += '<polygon class="wm-fog-blur" points="' + poly + '" fill="none" stroke="rgba(219,231,243,0.5)" stroke-width="7" filter="url(#wmFogBlur)"/>';
    s += '<polygon class="wm-fog" points="' + poly + '" fill="url(#wmFogGrad)"/>';
    s += svgPath('M' + fx(cx - 30) + ',' + fx(cy) + ' Q' + fx(cx) + ',' + fx(cy - 18) + ' ' + fx(cx + 26) + ',' + fx(cy - 2),
      'rgba(226,236,246,0.35)', 1.4, 'none', ' stroke-dasharray="10 7"');
    s += '<text class="wm-unknown" x="' + fx(cx) + '" y="' + fx(cy + 4) + '" text-anchor="middle" fill="rgba(226,236,246,0.62)" font-size="15" font-family="' + SERIF + '">？？</text>';
    s += '</g>';
    return s;
  }

  // ---------- 图层：地点徽记 + 中文名称 + 当前位置灯火 ----------
  function renderNode(p, isCurrent) {
    var z = p.zone;
    var accent = z.accent || ACCENT_FALLBACK[z.id] || '#f4cd7c';
    var lp = z.labelPos || LABEL_POS[z.id] || { dx: 0, dy: 32, anchor: 'middle' };
    var lx = p.x + lp.dx, ly = p.y + lp.dy;
    var s = '<g class="wm-node" data-zone-hit="' + esc(z.id) + '" data-act="fastTravel" data-k="' + esc(z.id) + '">';
    if (isCurrent) {
      s += '<circle class="wm-lamp" cx="' + fx(p.x) + '" cy="' + fx(p.y) + '" r="20" fill="url(#wmLampGlow)"/>';
      s += '<g class="wm-lamp-core" transform="translate(' + fx(p.x) + ',' + fx(p.y) + ')">';
      s += '<circle r="12.5" fill="rgba(12,20,36,0.92)" stroke="#ffe8ae" stroke-width="1.6"/>';
      s += svgPath('M0,-9 L0,-6', '#ffe8ae', 1.2);
      s += svgPath('M-4,-5 L-4,5 L4,5 L4,-5 Z', '#f4cd7c', 1.3, 'rgba(60,40,12,0.85)');
      s += '<path class="wm-lamp-flame" d="M0,4 C-2.2,1.6 -2,-1.4 0,-3.4 C2,-1.4 2.2,1.6 0,4 Z" fill="#ffd86b"/>';
      s += svgPath('M-4,-1 L4,-1', '#f4cd7c', 0.9);
      s += '</g>';
    } else {
      s += '<circle cx="' + fx(p.x) + '" cy="' + fx(p.y) + '" r="16.5" fill="' + accent + '" opacity="0.13"/>';
      s += '<g class="wm-emblem" transform="translate(' + fx(p.x) + ',' + fx(p.y) + ')">';
      s += '<circle class="wm-emblem-ring" r="12.5" fill="rgba(9,17,30,0.88)" stroke="' + accent + '" stroke-width="1.5"/>';
      var g = GLYPHS[z.id] || ['M0,0 L0.1,0'];
      for (var gi = 0; gi < g.length; gi++) {
        s += '<path d="' + g[gi] + '" fill="none" stroke="' + accent + '" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>';
      }
      s += '</g>';
    }
    s += '<text class="wm-zname' + (isCurrent ? ' wm-zname-cur' : '') + '" x="' + fx(lx) + '" y="' + fx(ly) +
      '" text-anchor="' + lp.anchor + '" fill="' + (isCurrent ? '#ffedbc' : '#fff2d0') +
      '" font-size="13.5" font-weight="700" font-family="' + SERIF + '" letter-spacing="1">' + esc(z.name) + '</text>';
    if (z.layerTag) {
      s += '<text class="wm-ztag" x="' + fx(lx) + '" y="' + fx(ly + 13) + '" text-anchor="' + lp.anchor +
        '" fill="rgba(169,191,214,0.78)" font-size="9.5" letter-spacing="1">' + esc(z.layerTag) + '</text>';
    }
    s += '<circle class="wm-hit" cx="' + fx(p.x) + '" cy="' + fx(p.y) + '" r="26" fill="none" pointer-events="all"/>';
    s += '</g>';
    return s;
  }

  // ---------- 图层：底图装饰（羊皮晕染 / 罗盘 / 经纬） ----------
  function renderDeco() {
    var s = '';
    s += '<ellipse cx="240" cy="210" rx="84" ry="60" fill="rgba(244,205,124,0.035)"/>';
    s += '<ellipse cx="720" cy="240" rx="94" ry="66" fill="rgba(244,205,124,0.03)"/>';
    s += '<ellipse cx="500" cy="420" rx="72" ry="46" fill="rgba(244,205,124,0.028)"/>';
    s += svgPath('M0,150 L1000,150 M0,300 L1000,300', 'rgba(232,191,114,0.05)', 1, 'none', ' stroke-dasharray="3 9"');
    // 罗盘（右上角）
    s += '<g transform="translate(946,60)">';
    s += '<circle r="15" fill="none" stroke="rgba(232,191,114,0.35)" stroke-width="1.2"/>';
    s += '<circle r="10.5" fill="none" stroke="rgba(232,191,114,0.22)" stroke-width="1" stroke-dasharray="4 3"/>';
    s += svgPath('M0,-11 L3.5,0 L0,11 L-3.5,0 Z', 'rgba(244,205,124,0.55)', 0.8, 'rgba(244,205,124,0.4)');
    s += '<text y="-19" text-anchor="middle" fill="rgba(232,191,114,0.6)" font-size="8.5" font-family="' + SERIF + '">北</text>';
    s += '</g>';
    return s;
  }

  // ---------- 主渲染：renderWorldMap(data, discovery, opts) ----------
  // data: { zones:[{id,name,layerTag,accent,labelPos?}], nodes?:{zoneId:[x,y]}, edges?:[{from,to,kind}] }
  // discovery: { zoneId: true/false }
  // opts: { currentZone: 'zoneId' }（可选，灯火徽记位置）
  function renderWorldMap(data, discovery, opts) {
    data = data || {};
    discovery = discovery || {};
    var zones = Array.isArray(data.zones) ? data.zones : [];
    var nodesIn = data.nodes || null;
    var edges = Array.isArray(data.edges) ? data.edges : DEFAULT_EDGES;
    var currentZone = (opts && opts.currentZone) || '';

    var placed = {};
    var order = [];
    for (var i = 0; i < zones.length; i++) {
      var z = zones[i];
      if (!z || !z.id) continue;
      var c = null;
      if (nodesIn && nodesIn[z.id]) {
        c = Array.isArray(nodesIn[z.id]) ? nodesIn[z.id] : [nodesIn[z.id].x, nodesIn[z.id].y];
      } else if (WORLD_NODES[z.id]) {
        c = WORLD_NODES[z.id];
      }
      if (!c) continue;
      placed[z.id] = { zone: z, x: c[0], y: c[1], disc: !!discovery[z.id] };
      order.push(z.id);
    }

    var parts = [];
    parts.push('<svg class="wm-svg" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 520" preserveAspectRatio="xMidYMid meet" role="img" aria-label="雾灯屿手绘航图">');
    // defs：夜空 / 灯火 / 雾渐变 + 羽化模糊
    parts.push('<defs>' +
      '<linearGradient id="wmSky" x1="0" y1="0" x2="0" y2="1">' +
      '<stop offset="0%" stop-color="#0b1526"/><stop offset="58%" stop-color="#122236"/><stop offset="100%" stop-color="#182636"/>' +
      '</linearGradient>' +
      '<radialGradient id="wmLampGlow" cx="50%" cy="50%" r="50%">' +
      '<stop offset="0%" stop-color="rgba(255,214,120,0.55)"/><stop offset="55%" stop-color="rgba(255,204,110,0.2)"/><stop offset="100%" stop-color="rgba(255,204,110,0)"/>' +
      '</radialGradient>' +
      '<radialGradient id="wmFogGrad" cx="50%" cy="50%" r="55%">' +
      '<stop offset="0%" stop-color="rgba(213,226,238,0.44)"/><stop offset="55%" stop-color="rgba(200,214,230,0.3)"/><stop offset="100%" stop-color="rgba(200,214,230,0)"/>' +
      '</radialGradient>' +
      '<filter id="wmFogBlur" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="6"/></filter>' +
      '</defs>');
    parts.push('<rect x="0" y="0" width="1000" height="520" rx="14" fill="url(#wmSky)"/>');

    parts.push('<g class="wm-layer-deco">' + renderDeco() + '</g>');
    parts.push('<g class="wm-layer-sea">' + renderSea() + '</g>');
    parts.push('<g class="wm-layer-river">' + renderRiver() + '</g>');

    // 连接边（未发现的端点整体压暗，雾罩之下隐约可辨）
    var discMap = {};
    for (var d = 0; d < order.length; d++) discMap[order[d]] = placed[order[d]].disc;
    parts.push('<g class="wm-layer-road">' + renderEdges(placed, edges, discMap) + '</g>');

    // 建筑剪影（雾中隐现：灯塔灯火穿雾）
    var bldg = '<g class="wm-layer-bldg">';
    for (var b = 0; b < order.length; b++) {
      var zid = order[b];
      var bp = BUILDING_POS[zid];
      if (!bp || !BUILDINGS[zid]) continue;
      var p = placed[zid];
      bldg += '<g class="wm-bldg" data-bldg="' + esc(zid) + '" transform="translate(' + fx(p.x + bp[0]) + ',' + fx(p.y + bp[1]) + ')">' + BUILDINGS[zid]() + '</g>';
    }
    bldg += '</g>';
    parts.push(bldg);

    // 节点：已发现 = 徽记 + 名称 + 可点热区；未发现仅占位（雾罩后绘）
    var nodeSvg = '<g class="wm-layer-node">';
    for (var n = 0; n < order.length; n++) {
      var pid = order[n];
      var pn = placed[pid];
      if (!pn.disc) {
        nodeSvg += '<g class="wm-node wm-node-fog" data-zone="' + esc(pid) + '"></g>';
        continue;
      }
      nodeSvg += renderNode(pn, pid === currentZone);
    }
    nodeSvg += '</g>';
    parts.push(nodeSvg);

    // 雾罩最后绘制：覆盖整块未发现区域
    var fogSvg = '<g class="wm-layer-fog">';
    for (var f = 0; f < order.length; f++) {
      var fid = order[f];
      if (placed[fid].disc) continue;
      fogSvg += renderFog(fid, placed[fid].x, placed[fid].y);
    }
    fogSvg += '</g>';
    parts.push(fogSvg);

    parts.push('<text x="20" y="510" fill="rgba(147,169,196,0.9)" font-size="11.5" letter-spacing="1">石板实线 = 主道　虚线 = 暗道 / 水路　雾罩 = 未至之地 · 已发现处可点击快传</text>');
    parts.push('</svg>');
    return parts.join('');
  }

  // ---------- 点击快传钩子：已发现节点 -> handler(zoneId)；未发现不可点 ----------
  function worldMapHitTest(containerEl, handler) {
    if (!containerEl || typeof handler !== 'function') return function () {};
    function onTap(evt) {
      var node = evt.target;
      while (node && node !== containerEl) {
        if (node.getAttribute) {
          var zid = node.getAttribute('data-zone-hit');
          if (zid) {
            handler(zid);
            return;
          }
        }
        node = node.parentNode;
      }
    }
    if (containerEl.addEventListener) {
      containerEl.addEventListener('click', onTap, false);
    }
    return function detach() {
      if (containerEl.removeEventListener) {
        containerEl.removeEventListener('click', onTap, false);
      }
    };
  }

  return {
    renderWorldMap: renderWorldMap,
    worldMapHitTest: worldMapHitTest,
    WORLD_NODES: WORLD_NODES,
    DEFAULT_EDGES: DEFAULT_EDGES,
    VERSION: VERSION
  };
});