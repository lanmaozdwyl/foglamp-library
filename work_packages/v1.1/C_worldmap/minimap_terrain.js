// 《雾灯图书馆》v1.1 C 包 · 右上角地形微缩图（236x86，契约 §1.3 GroundRoute 驱动）
// 纯 ES5 · CommonJS + window 双导出 · 确定性生成 · 兼容 Android WebView 87
// 输入：当前 map 的 groundRoutes 真实折线坐标 + exits 出口方向 + 探索 flag
// 输出：分层地面轮廓线（高低层错落）+ 出口方向箭头 + 当前位置点；未发现暗道不显示
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.MinimapTerrain = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : (typeof window !== 'undefined' ? window : this), function () {
  'use strict';

  var VERSION = 'v1.1.C.minimap';
  var W = 236;
  var H = 86;
  var PAD_X = 12;
  // 层级基线（错落显示）：2=高地 1=主道 0=低地/暗层
  var BAND = { 0: 72, 1: 52, 2: 30 };
  var LEVEL_NAME = { 0: '低层', 1: '主道', 2: '高地' };
  var LEVEL_COLOR = { 0: '#8fb7c4', 1: '#e9d7ab', 2: '#ffe3a1' };
  var SERIF = "'Songti SC','STSong','Noto Serif CJK SC',Georgia,'Times New Roman',serif";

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
  function seedOf(str) {
    var h = 7;
    var s = String(str);
    for (var i = 0; i < s.length; i++) {
      h = (h * 131 + s.charCodeAt(i)) % 2147483647;
    }
    return h;
  }
  function rnd(seed, i) {
    var v = Math.sin(seed * 12.9898 + i * 78.233) * 43758.5453;
    return v - Math.floor(v);
  }
  // 手绘感平滑折线（Q 中点法 + 微抖）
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
  // 折线 y 线性插值（契约：角色 y 沿 groundPoints 线性插值）
  function interpY(points, x) {
    if (!Array.isArray(points) || !points.length) return 0;
    if (points.length === 1 || x <= points[0][0]) return points[0][1];
    var last = points[points.length - 1];
    if (x >= last[0]) return last[1];
    for (var i = 0; i < points.length - 1; i++) {
      var a = points[i], b = points[i + 1];
      if (x >= a[0] && x <= b[0]) {
        var span = b[0] - a[0];
        if (span <= 0) return a[1];
        return a[1] + (b[1] - a[1]) * ((x - a[0]) / span);
      }
    }
    return last[1];
  }

  // 暗道 flag 解析：route.flag 优先，其次 hiddenPaths 里 route.id 匹配项的 flag
  function hiddenFlagOf(route, hiddenPaths) {
    if (route.flag) return route.flag;
    if (Array.isArray(hiddenPaths)) {
      for (var i = 0; i < hiddenPaths.length; i++) {
        var hp = hiddenPaths[i];
        if (hp && hp.flag && hp.route && hp.route.id === route.id) return hp.flag;
      }
    }
    return null;
  }

  function routeYRange(route) {
    var minY = 9999, maxY = -9999;
    var pts = route.groundPoints || [];
    for (var i = 0; i < pts.length; i++) {
      if (pts[i][1] < minY) minY = pts[i][1];
      if (pts[i][1] > maxY) maxY = pts[i][1];
    }
    if (minY > maxY) { minY = 0; maxY = 0; }
    if (maxY - minY < 40) {
      var mid = (maxY + minY) / 2;
      minY = mid - 20;
      maxY = mid + 20;
    }
    return [minY, maxY];
  }

  // ---------- 主渲染：renderMinimapTerrain(mapData, state) -> SVG 字符串 236x86 ----------
  // mapData: { name, groundRoutes:[GroundRoute], exits:[Exit], hiddenPaths:[HiddenPath] }
  // state:   { routeId, x, dir, flags | discoveredSecrets }
  function renderMinimapTerrain(mapData, state) {
    mapData = mapData || {};
    state = state || {};
    var routes = Array.isArray(mapData.groundRoutes) ? mapData.groundRoutes : [];
    var exits = Array.isArray(mapData.exits) ? mapData.exits : [];
    var hiddenPaths = Array.isArray(mapData.hiddenPaths) ? mapData.hiddenPaths : [];
    var flags = state.flags || state.discoveredSecrets || {};

    // 1. 可见路线判定：非 hidden 直接显示；hidden 需 flag 已点亮（未发现暗道不显示）
    var visible = [];
    for (var i = 0; i < routes.length; i++) {
      var r = routes[i];
      if (!r || !Array.isArray(r.groundPoints) || !r.groundPoints.length) continue;
      var vis = true, flag = null;
      if (r.hidden) {
        flag = hiddenFlagOf(r, hiddenPaths);
        vis = !!(flag && flags[flag]);
      }
      if (vis) visible.push({ r: r, flag: flag });
    }
    if (!visible.length) {
      for (var j = 0; j < routes.length; j++) {
        var r0 = routes[j];
        if (r0 && !r0.hidden && Array.isArray(r0.groundPoints) && r0.groundPoints.length) {
          visible.push({ r: r0, flag: null });
          break;
        }
      }
    }

    // 2. 全局 X 域（跨层共用一套横轴，保留真实折线横向形状）
    var minX = 99999, maxX = -99999;
    for (var v = 0; v < visible.length; v++) {
      var pts = visible[v].r.groundPoints;
      for (var p = 0; p < pts.length; p++) {
        if (pts[p][0] < minX) minX = pts[p][0];
        if (pts[p][0] > maxX) maxX = pts[p][0];
      }
    }
    if (minX > maxX) { minX = 0; maxX = 100; }
    if (maxX - minX < 1) maxX = minX + 1;
    var usableW = W - PAD_X * 2;
    function mapX(wx) {
      return PAD_X + clamp((wx - minX) / (maxX - minX), 0, 1) * usableW;
    }
    function bandY(route, wy) {
      var range = routeYRange(route);
      var norm = clamp((wy - range[0]) / (range[1] - range[0]), 0, 1);
      var base = BAND[route.level] != null ? BAND[route.level] : BAND[1];
      return base - 9 + norm * 18;
    }

    var curRoute = null;
    for (var c = 0; c < visible.length; c++) {
      if (visible[c].r.id === state.routeId) { curRoute = visible[c].r; break; }
    }
    if (!curRoute && visible.length) curRoute = visible[0].r;

    var parts = [];
    parts.push('<svg class="mm-terrain-svg" xmlns="http://www.w3.org/2000/svg" width="' + W + '" height="' + H +
      '" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="地形微缩图">');
    parts.push('<defs><linearGradient id="mtBg" x1="0" y1="0" x2="0" y2="1">' +
      '<stop offset="0%" stop-color="#0b1729" stop-opacity="0.86"/>' +
      '<stop offset="100%" stop-color="#07101f" stop-opacity="0.9"/>' +
      '</linearGradient></defs>');
    parts.push('<rect x="1" y="1" width="' + (W - 2) + '" height="' + (H - 2) + '" rx="10" fill="url(#mtBg)" stroke="rgba(236,200,124,0.42)" stroke-width="1.2"/>');
    parts.push('<text x="10" y="13" fill="#f3dca4" font-size="9.5" font-weight="700" font-family="' + SERIF + '">' + esc(mapData.name || '雾中之地') + '</text>');
    var curTag = curRoute ? (curRoute.hidden ? '暗层' : (LEVEL_NAME[curRoute.level] || '主道')) : '未知';
    parts.push('<text x="' + (W - 10) + '" y="13" text-anchor="end" fill="#9bb0c9" font-size="8.5">' + esc(curTag) + '</text>');

    // 3. 分层地面轮廓线：高地先绘、暗层后绘（错落带内按真实折线起伏）
    var ordered = visible.slice().sort(function (a, b) { return (b.r.level || 0) - (a.r.level || 0); });
    for (var o = 0; o < ordered.length; o++) {
      var rt = ordered[o].r;
      var sd = seedOf('terrain~' + (rt.id || o));
      var proj = [];
      for (var q = 0; q < rt.groundPoints.length; q++) {
        proj.push([mapX(rt.groundPoints[q][0]), bandY(rt, rt.groundPoints[q][1])]);
      }
      var dLine = smoothPath(proj, sd, 1.6);
      var isCur = curRoute && rt.id === curRoute.id;
      var cls = 'mm-route mm-route-L' + (rt.level != null ? rt.level : 1) +
        (rt.hidden ? ' mm-route-hidden' : '') + (isCur ? ' mm-route-cur' : '');
      parts.push('<path class="' + cls + '" data-route="' + esc(rt.id || '') + '" d="' + dLine + '" fill="none" stroke="rgba(4,9,18,0.85)" stroke-width="' + (isCur ? 4.8 : 3.4) + '" stroke-linecap="round"/>');
      var coreCol = rt.hidden ? '#f6c86e' : (isCur ? '#ffedb8' : (LEVEL_COLOR[rt.level] || '#e9d7ab'));
      var extra = rt.hidden ? ' stroke-dasharray="5 4"' : '';
      parts.push('<path class="' + cls + '-core" data-route="' + esc(rt.id || '') + '" d="' + dLine + '" fill="none" stroke="' + coreCol + '" stroke-width="' + (isCur ? 2.4 : 2) + '" stroke-linecap="round"' + extra + (rt.hidden ? ' stroke-opacity="0.85"' : '') + '/>');
      if (rt.label) {
        parts.push('<text x="' + fx(proj[0][0] + 2) + '" y="' + fx(proj[0][1] - 4) + '" fill="' + (rt.hidden ? 'rgba(246,200,110,0.8)' : 'rgba(233,215,171,0.66)') + '" font-size="7">' + esc(rt.label) + (rt.hidden ? '·暗' : '') + '</text>');
      }
    }

    // 4. 出口方向箭头（edge=横向三角 / up+down=换层箭头 / door=拱门 / boat=水路；锁住降暗）
    var routeById = {};
    for (var rAll = 0; rAll < routes.length; rAll++) {
      if (routes[rAll] && routes[rAll].id) routeById[routes[rAll].id] = routes[rAll];
    }
    var findRoute = function (rid) {
      for (var k = 0; k < visible.length; k++) {
        if (visible[k].r.id === rid) return visible[k].r;
      }
      return null;
    };
    for (var e = 0; e < exits.length; e++) {
      var ex = exits[e];
      if (!ex) continue;
      // 出口所在路线若为未点亮暗道 -> 随暗道一起隐藏（不可回退到当前路线渲染）
      var exitRouteRaw = ex.route ? routeById[ex.route] : null;
      if (exitRouteRaw && exitRouteRaw.hidden) {
        var hideFlag = hiddenFlagOf(exitRouteRaw, hiddenPaths);
        if (!(hideFlag && flags[hideFlag])) continue;
      }
      var er = findRoute(ex.route) || curRoute;
      if (!er) continue;
      if (er.hidden) {
        var eflag = hiddenFlagOf(er, hiddenPaths);
        if (!(eflag && flags[eflag])) continue;
      }
      var px = clamp(mapX(ex.pos ? ex.pos[0] : minX), 14, W - 14);
      var py = bandY(er, ex.pos ? ex.pos[1] : 0);
      var locked = ex.requiresFlag && !flags[ex.requiresFlag];
      var dimA = locked ? ' opacity="0.42"' : '';
      if (ex.side === 'up' || ex.side === 'down') { // 图内换层：双箭头
        var up = ex.side === 'up';
        var y1 = up ? py - 2 : py + 2;
        var dir = up ? -1 : 1;
        var chev = up ? 'M' + fx(px - 4.5) + ',' + fx(y1 + 2.5) + ' L' + fx(px) + ',' + fx(y1 - 2) + ' L' + fx(px + 4.5) + ',' + fx(y1 + 2.5) :
          'M' + fx(px - 4.5) + ',' + fx(y1 - 2.5) + ' L' + fx(px) + ',' + fx(y1 + 2) + ' L' + fx(px + 4.5) + ',' + fx(y1 - 2.5);
        parts.push('<path class="mm-arrow mm-lvl ' + (up ? 'mm-lvl-up' : 'mm-lvl-down') + '" d="' + chev +
          '" fill="none" stroke="#ffd885" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"' + dimA + '/>');
        var y2 = y1 + dir * 5;
        var chev2 = up ? 'M' + fx(px - 4.5) + ',' + fx(y2 + 2.5) + ' L' + fx(px) + ',' + fx(y2 - 2) + ' L' + fx(px + 4.5) + ',' + fx(y2 + 2.5) :
          'M' + fx(px - 4.5) + ',' + fx(y2 - 2.5) + ' L' + fx(px) + ',' + fx(y2 + 2) + ' L' + fx(px + 4.5) + ',' + fx(y2 - 2.5);
        parts.push('<path class="mm-arrow mm-lvl ' + (up ? 'mm-lvl-up' : 'mm-lvl-down') + '" d="' + chev2 +
          '" fill="none" stroke="#ffd885" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"' + dimA + '/>');
      } else if (ex.kind === 'door') {
        parts.push('<path class="mm-arrow mm-arrow-door" d="M' + fx(px - 4) + ',' + fx(py) + ' L' + fx(px - 4) + ',' + fx(py - 5) +
          ' A4,4 0 0 1 ' + fx(px + 4) + ',' + fx(py - 5) + ' L' + fx(px + 4) + ',' + fx(py) +
          '" fill="none" stroke="#ffad5c" stroke-width="1.5" stroke-linecap="round"' + dimA + '/>');
      } else if (ex.kind === 'boat') {
        parts.push('<path class="mm-arrow mm-arrow-boat" d="M' + fx(px - 11) + ',' + fx(py + 2) + ' Q' + fx(px - 7) + ',' + fx(py - 2) + ' ' + fx(px - 3) + ',' + fx(py + 2) +
          ' Q' + fx(px + 1) + ',' + fx(py + 5) + ' ' + fx(px + 5) + ',' + fx(py + 2) +
          '" fill="none" stroke="#7be0d3" stroke-width="1.5" stroke-linecap="round"' + dimA + '/>');
        parts.push('<polygon class="mm-arrow mm-arrow-boat" points="' + fx(px + 3) + ',' + fx(py - 4) + ' ' + fx(px + 10) + ',' + fx(py) + ' ' + fx(px + 3) + ',' + fx(py + 4) + '" fill="#7be0d3"' + dimA + '/>');
      } else {
        var left = ex.side === 'left';
        var tip = left ? px - 9 : px + 9;
        var back = left ? px - 1 : px + 1;
        parts.push('<polygon class="mm-arrow mm-arrow-' + (left ? 'left' : 'right') + '" points="' +
          fx(tip) + ',' + fx(py) + ' ' + fx(back) + ',' + fx(py - 4.6) + ' ' + fx(back) + ',' + fx(py + 4.6) +
          '" fill="#ff9e4a"' + dimA + '/>');
      }
    }

    // 5. 当前位置点 + 朝向
    if (curRoute) {
      var sx = typeof state.x === 'number' ? state.x : (minX + maxX) / 2;
      var scx = mapX(sx);
      var scy = bandY(curRoute, interpY(curRoute.groundPoints, sx));
      var dir = state.dir < 0 ? -1 : 1;
      parts.push('<polygon class="mm-pos-dir" points="' + fx(scx + dir * 8.5) + ',' + fx(scy) + ' ' +
        fx(scx + dir * 2.6) + ',' + fx(scy - 3) + ' ' + fx(scx + dir * 2.6) + ',' + fx(scy + 3) + '" fill="#b9ffcf"/>');
      parts.push('<circle class="mm-pos mm-pos-pulse" cx="' + fx(scx) + '" cy="' + fx(scy) + '" r="3.8" fill="#46f08a" stroke="#072214" stroke-width="1.1"/>');
    }

    parts.push('</svg>');
    return parts.join('');
  }

  return {
    renderMinimapTerrain: renderMinimapTerrain,
    VERSION: VERSION
  };
});