// 《雾灯图书馆》v1.1.0 B 组：10 层横屏分支爬塔地图 SVG 渲染器（viewBox 960×420）
// 严格兼容 Android WebView 87（严禁 ?. / ?? / replaceAll / .at() / Object.hasOwn / structuredClone）
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.SpireMapRenderer = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : (typeof window !== 'undefined' ? window : this), function () {
  'use strict';

  var VIEW_W = 960;
  var VIEW_H = 420;
  var FLOOR_COUNT = 10;
  var COL_LEFT = 68;
  var COL_RIGHT = 892;
  var ROW_YS = [114, 212, 310];

  var NODE_META = {
    battle:   { icon: '⚔', label: '战斗', fill: '#26344a', stroke: '#d8b778', text: '#fff2d2', accent: '#f4d38c' },
    elite:    { icon: '🔥', label: '精英', fill: '#3d1f29', stroke: '#ff7d6b', text: '#ffdcd6', accent: '#ff7d6b' },
    event:    { icon: '?',  label: '奇遇', fill: '#282246', stroke: '#c7a2ff', text: '#efe2ff', accent: '#c7a2ff' },
    merchant: { icon: '🛒', label: '游商', fill: '#19353c', stroke: '#6de3d6', text: '#d8fff9', accent: '#6de3d6' },
    camp:     { icon: '⛺', label: '营地', fill: '#1e382b', stroke: '#79e89f', text: '#dcffe7', accent: '#79e89f' },
    treasure: { icon: '🎁', label: '宝箱', fill: '#3f3016', stroke: '#ffd966', text: '#fff3c4', accent: '#ffd966' },
    boss:     { icon: '👑', label: '首领', fill: '#471a26', stroke: '#ffd166', text: '#fff1c2', accent: '#ff6678' }
  };

  function hasKey(obj, key) {
    return obj !== null && typeof obj === 'object' && Object.prototype.hasOwnProperty.call(obj, key);
  }

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function clamp(v, lo, hi) {
    return v < lo ? lo : (v > hi ? hi : v);
  }

  function toSet(arrOrMap) {
    var out = {};
    if (!arrOrMap) return out;
    if (Array.isArray(arrOrMap)) {
      for (var i = 0; i < arrOrMap.length; i++) {
        out[String(arrOrMap[i])] = true;
      }
      return out;
    }
    if (typeof arrOrMap === 'object') {
      var ks = Object.keys(arrOrMap);
      for (var j = 0; j < ks.length; j++) {
        if (arrOrMap[ks[j]]) out[ks[j]] = true;
      }
    }
    return out;
  }

  function normalizeFloorIndex(rawFloor, minFloor) {
    var f = typeof rawFloor === 'number' ? Math.round(rawFloor) : 0;
    if (minFloor >= 1) f = f - 1;
    return clamp(f, 0, FLOOR_COUNT - 1);
  }

  function normalizeRowIndex(node, floorIdx) {
    if (node.type === 'boss' || floorIdx === FLOOR_COUNT - 1) return 1;
    var r = typeof node.row === 'number' ? node.row
      : (typeof node.lane === 'number' ? node.lane
      : (typeof node.col === 'number' ? node.col : 1));
    return clamp(Math.round(r), 0, 2);
  }

  // 确定性微小手绘偏移（仅 ±4px，保证视觉自然有手绘感同时绝不破坏 >= 48px 节点间距）
  function jitterFor(id, salt) {
    var s = String(id || '') + ':' + salt;
    var h = 2166136261;
    for (var i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = (h * 16777619) >>> 0;
    }
    return ((h % 9) - 4);
  }

  function normalizeEdges(run, nodeMap) {
    var edges = [];
    var seen = {};
    function pushEdge(a, b) {
      if (!a || !b || !hasKey(nodeMap, a) || !hasKey(nodeMap, b)) return;
      var k = a + '->' + b;
      if (seen[k]) return;
      seen[k] = true;
      edges.push({ from: a, to: b });
    }
    if (run && Array.isArray(run.edges)) {
      for (var i = 0; i < run.edges.length; i++) {
        var e = run.edges[i];
        if (Array.isArray(e) && e.length >= 2) pushEdge(String(e[0]), String(e[1]));
        else if (e && typeof e === 'object') pushEdge(String(e.from || ''), String(e.to || ''));
      }
    }
    if (run && Array.isArray(run.nodes)) {
      for (var ni = 0; ni < run.nodes.length; ni++) {
        var nd = run.nodes[ni];
        var nexts = nd.next || nd.edges || nd.to || nd.children;
        if (Array.isArray(nexts)) {
          for (var j = 0; j < nexts.length; j++) {
            pushEdge(String(nd.id), String(nexts[j]));
          }
        }
      }
    }
    return edges;
  }

  // 计算全部节点的画布坐标与可达状态（供渲染器与 verify_spire_events.js 共用校验）
  function computeLayout(run, opts) {
    opts = opts || {};
    var nodesRaw = (run && Array.isArray(run.nodes)) ? run.nodes : [];
    var minFloor = 999;
    for (var fi = 0; fi < nodesRaw.length; fi++) {
      var rf = typeof nodesRaw[fi].floor === 'number' ? nodesRaw[fi].floor : 1;
      if (rf < minFloor) minFloor = rf;
    }
    if (minFloor === 999) minFloor = 1;

    var colStep = (COL_RIGHT - COL_LEFT) / (FLOOR_COUNT - 1);
    var visitedSet = toSet(run && (run.visitedNodeIds || run.visited || run.clearedNodeIds || run.visitedPath || run.path));
    var currentId = (run && (run.currentNodeId || run.currentId)) ? String(run.currentNodeId || run.currentId) : '';
    if (currentId) visitedSet[currentId] = true;

    var nodeList = [];
    var nodeMap = {};
    for (var i = 0; i < nodesRaw.length; i++) {
      var raw = nodesRaw[i];
      var id = String(raw.id);
      var fIdx = normalizeFloorIndex(raw.floor, minFloor);
      var rIdx = normalizeRowIndex(raw, fIdx);
      var isBoss = raw.type === 'boss' || fIdx === FLOOR_COUNT - 1;
      var baseX = Math.round(COL_LEFT + fIdx * colStep);
      var baseY = ROW_YS[rIdx];
      var jx = isBoss ? 0 : jitterFor(id, 'x');
      var jy = isBoss ? 0 : jitterFor(id, 'y');
      var isVis = !!(visitedSet[id] || raw.visited || raw.cleared);
      if (isVis) visitedSet[id] = true;
      var item = {
        id: id,
        floorIdx: fIdx,
        floorNum: fIdx + 1,
        rowIdx: rIdx,
        type: hasKey(NODE_META, raw.type) ? raw.type : (isBoss ? 'boss' : 'battle'),
        label: raw.label || (hasKey(NODE_META, raw.type) ? NODE_META[raw.type].label : '节点'),
        x: baseX + jx,
        y: baseY + jy,
        r: isBoss ? 25 : 19,
        visited: isVis,
        current: id === currentId,
        reachable: false
      };
      nodeList.push(item);
      nodeMap[id] = item;
    }

    var edges = normalizeEdges(run, nodeMap);

    // 确定当前可选（reachable）节点集合
    // 引擎明确传入 [] 时（例如战利品待选），不要根据连线开放下一层。
    var reachableIds = opts.reachableNodeIds || (run && (run.reachableNodeIds || run.availableNodeIds));
    var reachableSet = toSet(reachableIds);
    if (reachableIds == null) {
      if (!currentId) {
        for (var k = 0; k < nodeList.length; k++) {
          if (nodeList[k].floorIdx === 0 && !nodeList[k].visited) {
            reachableSet[nodeList[k].id] = true;
          }
        }
      } else {
        for (var ei = 0; ei < edges.length; ei++) {
          if (edges[ei].from === currentId && !visitedSet[edges[ei].to]) {
            reachableSet[edges[ei].to] = true;
          }
        }
      }
    }

    for (var ni = 0; ni < nodeList.length; ni++) {
      var nd = nodeList[ni];
      var resumable = nd.current && !nodesRaw[ni].cleared;
      nd.reachable = !!reachableSet[nd.id] && (!nd.visited || resumable);
    }

    // 标记走过的边（优先基于 run.path 顺序，否则依据两端均已访问）
    var traversedEdges = {};
    var pathArr = (run && Array.isArray(run.visitedPath)) ? run.visitedPath : (run && Array.isArray(run.path) ? run.path : null);
    if (pathArr && pathArr.length >= 2) {
      for (var pi = 0; pi < pathArr.length - 1; pi++) {
        traversedEdges[String(pathArr[pi]) + '->' + String(pathArr[pi + 1])] = true;
      }
    }

    var styledEdges = [];
    for (var ej = 0; ej < edges.length; ej++) {
      var ed = edges[ej];
      var a = nodeMap[ed.from];
      var b = nodeMap[ed.to];
      var key = ed.from + '->' + ed.to;
      var status = 'future';
      if (traversedEdges[key] || (!pathArr && a.visited && b.visited)) {
        status = 'visited';
      } else if ((a.current && b.reachable) || (!currentId && a.floorIdx === 0 && a.reachable)) {
        status = 'reachable';
      }
      styledEdges.push({ from: a, to: b, status: status });
    }

    return {
      width: VIEW_W,
      height: VIEW_H,
      colLeft: COL_LEFT,
      colRight: COL_RIGHT,
      colStep: colStep,
      nodes: nodeList,
      nodeMap: nodeMap,
      edges: styledEdges,
      currentId: currentId
    };
  }

  function renderSpireMapSvg(run, opts) {
    opts = opts || {};
    var layout = computeLayout(run || {}, opts);
    var ascension = (run && typeof run.ascension === 'number') ? run.ascension : 0;
    var title = opts.title || '钟楼尖塔 · 分支试炼（10 层攀升）';
    var currentFloor = 0;
    for (var fi = 0; fi < layout.nodes.length; fi++) {
      if (layout.nodes[fi].current) currentFloor = layout.nodes[fi].floorNum;
      else if (layout.nodes[fi].visited && layout.nodes[fi].floorNum > currentFloor) currentFloor = layout.nodes[fi].floorNum;
    }

    var parts = [];
    parts.push(
      '<svg class="fog-spiremap-svg" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + VIEW_W + ' ' + VIEW_H +
      '" preserveAspectRatio="xMidYMid meet" role="img" aria-label="' + esc(title) + '">'
    );
    parts.push(
      '<defs>' +
        '<linearGradient id="smParchment" x1="0" y1="0" x2="1" y2="1">' +
          '<stop offset="0%" stop-color="#0d1729"/>' +
          '<stop offset="52%" stop-color="#172338"/>' +
          '<stop offset="100%" stop-color="#221d2d"/>' +
        '</linearGradient>' +
        '<radialGradient id="smBossAura" cx="92%" cy="50%" r="28%">' +
          '<stop offset="0%" stop-color="#ff8a65" stop-opacity="0.22"/>' +
          '<stop offset="60%" stop-color="#ffd57a" stop-opacity="0.08"/>' +
          '<stop offset="100%" stop-color="#ffd57a" stop-opacity="0"/>' +
        '</radialGradient>' +
        '<radialGradient id="smReachGlow" cx="50%" cy="50%" r="50%">' +
          '<stop offset="0%" stop-color="#ffe082" stop-opacity="0.65"/>' +
          '<stop offset="100%" stop-color="#ffe082" stop-opacity="0"/>' +
        '</radialGradient>' +
      '</defs>'
    );

    // 羊皮纸暗夜底板 + 烫金双边装饰框
    parts.push('<rect x="1" y="1" width="' + (VIEW_W - 2) + '" height="' + (VIEW_H - 2) + '" rx="14" fill="url(#smParchment)" stroke="rgba(232,197,124,0.45)" stroke-width="1.5"/>');
    parts.push('<rect x="7" y="7" width="' + (VIEW_W - 14) + '" height="' + (VIEW_H - 14) + '" rx="10" fill="none" stroke="rgba(232,197,124,0.16)" stroke-width="1"/>');
    parts.push('<rect x="1" y="1" width="' + (VIEW_W - 2) + '" height="' + (VIEW_H - 2) + '" rx="14" fill="url(#smBossAura)"/>');

    // 右侧钟楼尖顶剪影（象征向第 10 层攀升）
    parts.push('<path d="M846,366 L856,142 L892,66 L928,142 L938,366 Z" fill="rgba(255,214,132,0.05)" stroke="rgba(255,214,132,0.16)" stroke-width="1"/>');
    parts.push('<circle cx="892" cy="212" r="56" fill="none" stroke="rgba(255,214,132,0.12)" stroke-width="1" stroke-dasharray="4 6"/>');

    // 顶部标题与进度徽标（y = 12..40）
    parts.push('<text x="24" y="31" fill="#ffe6ab" font-size="14.5" font-family="serif" font-weight="700">' + esc(title) + '</text>');
    var progressLabel = '当前进度：' + currentFloor + ' / ' + FLOOR_COUNT + ' 层' + (ascension > 0 ? '　·　进阶 A' + ascension : '　·　标准难度');
    parts.push('<text x="' + (VIEW_W - 24) + '" y="31" text-anchor="end" fill="#b7cde3" font-size="12">' + esc(progressLabel) + '</text>');
    parts.push('<line x1="20" y1="43" x2="' + (VIEW_W - 20) + '" y2="43" stroke="rgba(232,197,124,0.20)" stroke-width="1"/>');

    // 10 列楼层标尺与淡金分栏线（y = 58）
    for (var col = 0; col < FLOOR_COUNT; col++) {
      var cx = Math.round(layout.colLeft + col * layout.colStep);
      var colLabel = col === FLOOR_COUNT - 1 ? '10F BOSS' : ((col + 1) + 'F');
      var isDoneCol = currentFloor >= (col + 1);
      parts.push('<line x1="' + cx + '" y1="68" x2="' + cx + '" y2="358" stroke="rgba(230,204,148,' + (col === FLOOR_COUNT - 1 ? '0.18' : '0.07') + ')" stroke-width="1" stroke-dasharray="3 6"/>');
      parts.push('<text class="sm-floor-tag" x="' + cx + '" y="61" text-anchor="middle" fill="' + (col === FLOOR_COUNT - 1 ? '#ffd166' : (isDoneCol ? '#ffe6a8' : '#7f98b3')) + '" font-size="' + (col === FLOOR_COUNT - 1 ? '10.5' : '10') + '" font-weight="700">' + colLabel + '</text>');
    }

    // 绘制全部连线（先画未到达虚线 → 再画可选发光路径 → 最上层画已走过的亮金实线）
    var orderStatuses = ['future', 'reachable', 'visited'];
    for (var si = 0; si < orderStatuses.length; si++) {
      var stTarget = orderStatuses[si];
      for (var ei = 0; ei < layout.edges.length; ei++) {
        var ed = layout.edges[ei];
        if (ed.status !== stTarget) continue;
        var a = ed.from;
        var b = ed.to;
        var mx = Math.round((a.x + b.x) * 0.5);
        var my = Math.round((a.y + b.y) * 0.5 + (a.rowIdx === b.rowIdx ? 0 : (b.y > a.y ? -8 : 8)));
        var dStr = 'M' + a.x + ',' + a.y + ' Q' + mx + ',' + my + ' ' + b.x + ',' + b.y;
        if (stTarget === 'visited') {
          parts.push('<path class="sm-edge-visited-glow" d="' + dStr + '" fill="none" stroke="#ffd873" stroke-opacity="0.28" stroke-width="7" stroke-linecap="round"/>');
          parts.push('<path class="sm-edge-visited" d="' + dStr + '" fill="none" stroke="#ffe084" stroke-width="3.2" stroke-linecap="round"/>');
        } else if (stTarget === 'reachable') {
          parts.push('<path class="sm-edge-reachable-glow" d="' + dStr + '" fill="none" stroke="#7be8dc" stroke-opacity="0.32" stroke-width="6.5" stroke-linecap="round"/>');
          parts.push('<path class="sm-edge-reachable" d="' + dStr + '" fill="none" stroke="#b6fff2" stroke-width="2.6" stroke-linecap="round"/>');
        } else {
          parts.push('<path class="sm-edge-future" d="' + dStr + '" fill="none" stroke="rgba(214,186,128,0.38)" stroke-width="1.8" stroke-dasharray="5 5" stroke-linecap="round"/>');
        }
      }
    }

    // 绘制全部节点（含呼吸金环与 data-act="spireNode" data-k="<nodeId>"）
    for (var ni = 0; ni < layout.nodes.length; ni++) {
      var nd = layout.nodes[ni];
      var meta = NODE_META[nd.type] || NODE_META.battle;
      var cls = 'sm-node ' + (nd.reachable ? 'reachable' : (nd.current ? 'current' : (nd.visited ? 'visited' : 'future')));
      var actAttrs = nd.reachable
        ? ' data-act="spireNode" data-k="' + esc(nd.id) + '" style="cursor:pointer"'
        : ' data-node-id="' + esc(nd.id) + '"';
      var opacity = (!nd.visited && !nd.reachable && !nd.current) ? '0.78' : '1';

      parts.push('<g class="' + cls + '"' + actAttrs + ' opacity="' + opacity + '">');

      // 当前可选节点呼吸金环
      if (nd.reachable) {
        var rGlow = nd.r + 12;
        parts.push('<circle class="sm-breath-aura" cx="' + nd.x + '" cy="' + nd.y + '" r="' + rGlow + '" fill="url(#smReachGlow)"/>');
        parts.push(
          '<circle class="sm-breath-ring" cx="' + nd.x + '" cy="' + nd.y + '" r="' + (nd.r + 5) + '" fill="none" stroke="#ffe27a" stroke-width="2.2">' +
            '<animate attributeName="r" values="' + (nd.r + 4) + ';' + (nd.r + 9) + ';' + (nd.r + 4) + '" dur="1.7s" repeatCount="indefinite"/>' +
            '<animate attributeName="stroke-opacity" values="0.95;0.35;0.95" dur="1.7s" repeatCount="indefinite"/>' +
          '</circle>'
        );
      }

      // 当前所在节点翡翠金环
      if (nd.current && !nd.reachable) {
        parts.push('<circle class="sm-current-ring" cx="' + nd.x + '" cy="' + nd.y + '" r="' + (nd.r + 6) + '" fill="none" stroke="#5bf5a8" stroke-width="2.4"/>');
      }

      // Boss 双外框
      if (nd.type === 'boss') {
        parts.push('<circle cx="' + nd.x + '" cy="' + nd.y + '" r="' + (nd.r + 3.5) + '" fill="none" stroke="rgba(255,209,102,0.52)" stroke-width="1.4" stroke-dasharray="4 3"/>');
      }

      // 节点主圆
      var strokeCol = nd.current ? '#5bf5a8' : (nd.reachable ? '#ffe588' : (nd.visited ? '#d4b36a' : meta.stroke));
      var strokeW = (nd.reachable || nd.current) ? '2.4' : '1.5';
      parts.push('<circle cx="' + nd.x + '" cy="' + nd.y + '" r="' + nd.r + '" fill="' + meta.fill + '" stroke="' + strokeCol + '" stroke-width="' + strokeW + '"/>');

      // 节点内图标（居中）
      var iconSize = nd.type === 'boss' ? '18' : (nd.type === 'event' ? '16' : '14.5');
      parts.push('<text class="sm-node-icon" x="' + nd.x + '" y="' + (nd.y + 5.5) + '" text-anchor="middle" fill="' + meta.text + '" font-size="' + iconSize + '" font-weight="800">' + meta.icon + '</text>');

      // 已走过节点右上角勾标
      if (nd.visited && !nd.current) {
        parts.push('<circle cx="' + (nd.x + nd.r - 3) + '" cy="' + (nd.y - nd.r + 3) + '" r="6" fill="#32a866" stroke="#0c1c14" stroke-width="1.2"/>');
        parts.push('<text x="' + (nd.x + nd.r - 3) + '" y="' + (nd.y - nd.r + 6) + '" text-anchor="middle" fill="#ffffff" font-size="8.5" font-weight="900">✓</text>');
      }

      // 节点短标签（固定位于圆下 13px，严格落在行间隙内零重叠）
      var labelY = nd.y + nd.r + 13;
      var labelCol = nd.reachable ? '#fff2be' : (nd.current ? '#8cffc7' : '#a8bed4');
      parts.push('<text class="sm-node-label" x="' + nd.x + '" y="' + labelY + '" text-anchor="middle" fill="' + labelCol + '" font-size="10">' + esc(meta.label) + '</text>');
      parts.push('</g>');
    }

    // 底部清晰图例栏（y = 374..410，与第 3 行标签 y=343 留足 31px 留白）
    parts.push('<rect x="18" y="374" width="' + (VIEW_W - 36) + '" height="32" rx="8" fill="rgba(8,15,28,0.72)" stroke="rgba(232,197,124,0.22)" stroke-width="1"/>');
    parts.push('<text x="32" y="394" fill="#d9c698" font-size="11">⚔ 战斗　🔥 精英　? 雾夜奇遇　🛒 游商　⛺ 营地　🎁 宝箱　👑 守层Boss</text>');
    parts.push('<line x1="600" y1="390" x2="626" y2="390" stroke="#ffe084" stroke-width="3"/>');
    parts.push('<text x="632" y="394" fill="#ffe6a6" font-size="10.5">已走路径</text>');
    parts.push('<line x1="692" y1="390" x2="718" y2="390" stroke="#b6fff2" stroke-width="2.6"/>');
    parts.push('<text x="724" y="394" fill="#b6fff2" font-size="10.5">当前可选</text>');
    parts.push('<line x1="786" y1="390" x2="812" y2="390" stroke="rgba(214,186,128,0.55)" stroke-width="1.8" stroke-dasharray="4 4"/>');
    parts.push('<text x="818" y="394" fill="#9fb5cb" font-size="10.5">未到达路线</text>');

    parts.push('</svg>');
    return parts.join('');
  }

  // 生成标准 10 层 × 3 行示例爬塔运行态（用于离线几何验证与 UI 预览）
  function createSampleSpireRun() {
    var typesByFloor = [
      ['battle', 'battle', 'battle'],
      ['event', 'battle', 'event'],
      ['battle', 'merchant', 'elite'],
      ['event', 'elite', 'battle'],
      ['treasure', 'camp', 'treasure'],
      ['battle', 'event', 'merchant'],
      ['elite', 'battle', 'event'],
      ['merchant', 'elite', 'battle'],
      ['camp', 'camp', 'camp']
    ];
    var nodes = [];
    var edges = [];
    for (var f = 0; f < 9; f++) {
      for (var r = 0; r < 3; r++) {
        nodes.push({ id: 'f' + (f + 1) + '_r' + r, floor: f + 1, row: r, type: typesByFloor[f][r] });
      }
    }
    nodes.push({ id: 'f10_boss', floor: 10, row: 1, type: 'boss' });
    for (var f2 = 0; f2 < 8; f2++) {
      for (var r2 = 0; r2 < 3; r2++) {
        var fromId = 'f' + (f2 + 1) + '_r' + r2;
        edges.push({ from: fromId, to: 'f' + (f2 + 2) + '_r' + r2 });
        if (r2 > 0) edges.push({ from: fromId, to: 'f' + (f2 + 2) + '_r' + (r2 - 1) });
        if (r2 < 2) edges.push({ from: fromId, to: 'f' + (f2 + 2) + '_r' + (r2 + 1) });
      }
    }
    for (var rb = 0; rb < 3; rb++) {
      edges.push({ from: 'f9_r' + rb, to: 'f10_boss' });
    }
    return {
      ascension: 2,
      roleId: 'lantern',
      currentNodeId: 'f3_r1',
      path: ['f1_r1', 'f2_r0', 'f3_r1'],
      visitedNodeIds: ['f1_r1', 'f2_r0', 'f3_r1'],
      nodes: nodes,
      edges: edges
    };
  }

  return {
    VIEW_W: VIEW_W,
    VIEW_H: VIEW_H,
    NODE_META: NODE_META,
    computeLayout: computeLayout,
    renderSpireMapSvg: renderSpireMapSvg,
    createSampleSpireRun: createSampleSpireRun
  };
});
