// 《雾灯图书馆》v1.0 B 组：《另一个伊甸》风右上角横版地形小地图雷达 + 手绘立体连通世界地图渲染模块
// 严格兼容 Android WebView 87（无 optional chaining / nullish coalescing / replaceAll / .at()）
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.MinimapRenderer = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : (typeof window !== 'undefined' ? window : this), function () {
  'use strict';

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

  function getStage(topology, zoneId, subStage) {
    if (!topology || !topology.zones || !hasKey(topology.zones, zoneId)) return null;
    var z = topology.zones[zoneId];
    var key = subStage && subStage !== 'main' ? subStage : 'main';
    if (key !== 'main' && z.subStages && hasKey(z.subStages, key)) {
      return z.subStages[key];
    }
    return z;
  }

  function samplePointsY(points, x) {
    if (!Array.isArray(points) || !points.length) return 775;
    if (points.length === 1 || x <= points[0][0]) return points[0][1];
    var last = points[points.length - 1];
    if (x >= last[0]) return last[1];
    for (var i = 0; i < points.length - 1; i++) {
      var a = points[i];
      var b = points[i + 1];
      if (x >= a[0] && x <= b[0]) {
        var span = b[0] - a[0];
        if (span <= 0) return a[1];
        var t = (x - a[0]) / span;
        var s = 0.5 - 0.5 * Math.cos(t * Math.PI);
        return a[1] + (b[1] - a[1]) * s;
      }
    }
    return last[1];
  }

  function buildStageProjector(topology, zoneId, subStage, width, height) {
    var z = topology.zones[zoneId] || topology.zones.street;
    var stage = getStage(topology, zoneId, subStage) || z;
    var mainLane = stage.lanes.main;
    var backLane = stage.lanes.back || null;
    var padX = 24;
    var padTop = 26;
    var padBot = 18;
    var minX = mainLane.minX;
    var maxX = mainLane.maxX;
    var minY = 9999;
    var maxY = -9999;
    var allPts = mainLane.groundPoints.slice();
    if (backLane && Array.isArray(backLane.groundPoints)) {
      allPts = allPts.concat(backLane.groundPoints);
    }
    for (var i = 0; i < allPts.length; i++) {
      if (allPts[i][1] < minY) minY = allPts[i][1];
      if (allPts[i][1] > maxY) maxY = allPts[i][1];
    }
    if (maxY - minY < 48) {
      var mid = (maxY + minY) * 0.5;
      minY = mid - 24;
      maxY = mid + 24;
    }
    var spanX = Math.max(1, maxX - minX);
    var spanY = Math.max(1, maxY - minY);
    var usableW = Math.max(40, width - padX * 2);
    var usableH = Math.max(24, height - padTop - padBot);

    function mapX(wx) {
      return padX + clamp((wx - minX) / spanX, 0, 1) * usableW;
    }
    function mapY(wy) {
      return padTop + clamp((wy - minY) / spanY, 0, 1) * usableH;
    }
    return {
      zone: z,
      stage: stage,
      mainLane: mainLane,
      backLane: backLane,
      mapX: mapX,
      mapY: mapY,
      padX: padX,
      width: width,
      height: height
    };
  }

  function buildCurvePath(points, proj, samples) {
    if (!Array.isArray(points) || points.length < 2) return '';
    var n = samples || 24;
    var x0 = points[0][0];
    var x1 = points[points.length - 1][0];
    var d = '';
    for (var i = 0; i <= n; i++) {
      var wx = x0 + (x1 - x0) * (i / n);
      var wy = samplePointsY(points, wx);
      var sx = proj.mapX(wx).toFixed(1);
      var sy = proj.mapY(wy).toFixed(1);
      d += (i === 0 ? 'M' : ' L') + sx + ',' + sy;
    }
    return d;
  }

  // === 1. 《另一个伊甸》风右上角半透明横版地形小地图雷达（SVG） ===
  // 默认尺寸 248×94（严格控制在右上/左上安全框内，绝不遮挡主场景与状态栏）
  function renderMinimapSvg(topology, state, opts) {
    opts = opts || {};
    var width = clamp(typeof opts.width === 'number' ? opts.width : 248, 180, 290);
    var height = clamp(typeof opts.height === 'number' ? opts.height : 94, 72, 116);
    var zoneId = state && state.zoneId ? state.zoneId : 'street';
    var subStage = state && state.subStage ? state.subStage : 'main';
    var playerLane = state && state.lane === 'back' ? 'back' : 'main';
    var playerX = state && typeof state.x === 'number' ? state.x : 400;
    var playerDir = state && state.dir < 0 ? -1 : 1;
    var discoveredSecrets = (state && state.discoveredSecrets) ? state.discoveredSecrets : {};
    var openedChests = (state && state.openedChests) ? state.openedChests : {};
    var sealedBoxesState = (state && state.sealedBoxes) ? state.sealedBoxes : {};
    var npcs = (state && Array.isArray(state.npcs)) ? state.npcs : [];
    var partyMembers = (state && Array.isArray(state.partyMembers)) ? state.partyMembers : [];
    var roamingActors = (state && Array.isArray(state.roamingActors)) ? state.roamingActors : [];
    var questMarkers = (state && Array.isArray(state.questMarkers)) ? state.questMarkers : [];
    var pulsePhase = (state && typeof state.t === 'number') ? (0.5 + 0.5 * Math.sin(state.t * 4.2)) : 0.65;

    var proj = buildStageProjector(topology, zoneId, subStage, width, height);
    var z = proj.zone;
    var stage = proj.stage;
    var titleText = (subStage !== 'main' && stage.name) ? stage.name : z.name;

    var parts = [];
    parts.push(
      '<svg class="fog-minimap-svg" xmlns="http://www.w3.org/2000/svg" width="' + width + '" height="' + height +
      '" viewBox="0 0 ' + width + ' ' + height + '" data-zone="' + esc(zoneId) + '" data-substage="' + esc(subStage) + '">'
    );
    parts.push(
      '<defs>' +
        '<linearGradient id="mmBg" x1="0" y1="0" x2="0" y2="1">' +
          '<stop offset="0%" stop-color="#0b1729" stop-opacity="0.82"/>' +
          '<stop offset="100%" stop-color="#07101f" stop-opacity="0.88"/>' +
        '</linearGradient>' +
        '<radialGradient id="mmFearPulse" cx="50%" cy="50%" r="50%">' +
          '<stop offset="0%" stop-color="#ff4d5a" stop-opacity="0.78"/>' +
          '<stop offset="100%" stop-color="#ff4d5a" stop-opacity="0"/>' +
        '</radialGradient>' +
      '</defs>'
    );

    // 外框底板（羊皮暗蓝玻璃 + 烫金细边）
    parts.push('<rect x="1" y="1" width="' + (width - 2) + '" height="' + (height - 2) + '" rx="10" fill="url(#mmBg)" stroke="rgba(236,200,124,0.42)" stroke-width="1.2"/>');
    parts.push('<text x="10" y="14" fill="#f3dca4" font-size="9.5" font-family="serif" font-weight="700">' + esc(titleText) + '</text>');
    parts.push('<text x="' + (width - 10) + '" y="14" text-anchor="end" fill="' + (playerLane === 'back' ? '#8ce8dc' : '#9bb0c9') + '" font-size="8.5">' + (playerLane === 'back' ? '后景暗路' : '主道') + '</text>');

    // 后景隐藏路虚线与连接竖阶
    var secretPaths = [];
    if (Array.isArray(z.secretPaths)) {
      for (var si = 0; si < z.secretPaths.length; si++) {
        var sp = z.secretPaths[si];
        if ((sp.subStage || 'main') === subStage) secretPaths.push(sp);
      }
    }
    if (proj.backLane && secretPaths.length > 0) {
      var backPathD = buildCurvePath(proj.backLane.groundPoints, proj, 18);
      var anyDiscovered = false;
      for (var di = 0; di < secretPaths.length; di++) {
        if (discoveredSecrets[secretPaths[di].id]) anyDiscovered = true;
      }
      var secCol = anyDiscovered ? '#f6c86e' : 'rgba(218,186,120,0.48)';
      parts.push('<path class="mm-back-path" d="' + backPathD + '" fill="none" stroke="' + secCol + '" stroke-width="2" stroke-dasharray="4 3" stroke-linecap="round"/>');
      for (var spIdx = 0; spIdx < secretPaths.length; spIdx++) {
        var sItem = secretPaths[spIdx];
        var anchors = [sItem.entryX, sItem.exitX];
        for (var ai = 0; ai < anchors.length; ai++) {
          var ax = proj.mapX(anchors[ai]).toFixed(1);
          var ayMain = proj.mapY(samplePointsY(proj.mainLane.groundPoints, anchors[ai])).toFixed(1);
          var ayBack = proj.mapY(samplePointsY(proj.backLane.groundPoints, anchors[ai])).toFixed(1);
          parts.push('<line x1="' + ax + '" y1="' + ayMain + '" x2="' + ax + '" y2="' + ayBack + '" stroke="' + secCol + '" stroke-width="1.2" stroke-dasharray="2 2"/>');
        }
      }
    }

    // 主路起伏地形曲线
    var mainPathD = buildCurvePath(proj.mainLane.groundPoints, proj, 26);
    parts.push('<path class="mm-main-shadow" d="' + mainPathD + '" fill="none" stroke="rgba(4,9,18,0.85)" stroke-width="5.5" stroke-linecap="round"/>');
    parts.push('<path class="mm-main-path" d="' + mainPathD + '" fill="none" stroke="#d8c394" stroke-width="2.6" stroke-linecap="round"/>');

    // 左右无缝过图橙色箭头（edgeExits）
    var exits = Array.isArray(stage.edgeExits) ? stage.edgeExits : [];
    for (var ei = 0; ei < exits.length; ei++) {
      var ex = exits[ei];
      var exX = proj.mapX(ex.x);
      var exY = proj.mapY(samplePointsY(proj.mainLane.groundPoints, ex.x));
      if (ex.side === 'left') {
        parts.push('<polygon class="mm-edge-exit" points="' + (exX - 11).toFixed(1) + ',' + exY.toFixed(1) + ' ' + (exX - 3).toFixed(1) + ',' + (exY - 4.5).toFixed(1) + ' ' + (exX - 3).toFixed(1) + ',' + (exY + 4.5).toFixed(1) + '" fill="#ff9e4a"/>');
      } else {
        parts.push('<polygon class="mm-edge-exit" points="' + (exX + 11).toFixed(1) + ',' + exY.toFixed(1) + ' ' + (exX + 3).toFixed(1) + ',' + (exY - 4.5).toFixed(1) + ' ' + (exX + 3).toFixed(1) + ',' + (exY + 4.5).toFixed(1) + '" fill="#ff9e4a"/>');
      }
    }

    // 实景门廊入口小拱标（doorways）
    var doors = Array.isArray(stage.doorways) ? stage.doorways : [];
    for (var dIdx = 0; dIdx < doors.length; dIdx++) {
      var dr = doors[dIdx];
      var dx = proj.mapX(dr.x);
      var dy = proj.mapY(samplePointsY(proj.mainLane.groundPoints, dr.x));
      parts.push('<path class="mm-doorway" d="M' + (dx - 3.5).toFixed(1) + ',' + (dy - 1).toFixed(1) + ' L' + (dx - 3.5).toFixed(1) + ',' + (dy - 6.5).toFixed(1) + ' A3.5,3.5 0 0 1 ' + (dx + 3.5).toFixed(1) + ',' + (dy - 6.5).toFixed(1) + ' L' + (dx + 3.5).toFixed(1) + ',' + (dy - 1).toFixed(1) + '" fill="none" stroke="#ffad5c" stroke-width="1.5"/>');
    }

    // 宝箱与英文封印箱图标
    var chests = Array.isArray(z.chests) ? z.chests : [];
    for (var ci = 0; ci < chests.length; ci++) {
      var ch = chests[ci];
      if ((ch.subStage || 'main') !== subStage) continue;
      var chLanePts = (ch.lane === 'back' && proj.backLane) ? proj.backLane.groundPoints : proj.mainLane.groundPoints;
      var cx = proj.mapX(ch.x);
      var cy = proj.mapY(samplePointsY(chLanePts, ch.x)) - 5;
      var isOpen = !!openedChests[ch.id];
      parts.push('<rect class="mm-chest" x="' + (cx - 3.2).toFixed(1) + '" y="' + (cy - 3).toFixed(1) + '" width="6.4" height="5.2" rx="1" fill="' + (isOpen ? '#55657a' : '#f7c95c') + '" stroke="#101828" stroke-width="0.9"/>');
    }

    var boxes = Array.isArray(z.sealedBoxes) ? z.sealedBoxes : [];
    for (var bi = 0; bi < boxes.length; bi++) {
      var bx = boxes[bi];
      if ((bx.subStage || 'main') !== subStage) continue;
      var bxLanePts = (bx.lane === 'back' && proj.backLane) ? proj.backLane.groundPoints : proj.mainLane.groundPoints;
      var sbx = proj.mapX(bx.x);
      var sby = proj.mapY(samplePointsY(bxLanePts, bx.x)) - 6;
      var bOpen = sealedBoxesState[bx.id] && sealedBoxesState[bx.id].status === 'opened';
      parts.push('<polygon class="mm-sealed-box" points="' + sbx.toFixed(1) + ',' + (sby - 4.2).toFixed(1) + ' ' + (sbx + 4.2).toFixed(1) + ',' + sby.toFixed(1) + ' ' + sbx.toFixed(1) + ',' + (sby + 4.2).toFixed(1) + ' ' + (sbx - 4.2).toFixed(1) + ',' + sby.toFixed(1) + '" fill="' + (bOpen ? '#5c6b80' : '#c99bff') + '" stroke="#131b2c" stroke-width="0.9"/>');
    }

    // NPC 蓝点
    for (var ni = 0; ni < npcs.length; ni++) {
      var npc = npcs[ni];
      if (npc.subStage && npc.subStage !== subStage) continue;
      var nLanePts = (npc.lane === 'back' && proj.backLane) ? proj.backLane.groundPoints : proj.mainLane.groundPoints;
      var nx = proj.mapX(npc.x);
      var ny = proj.mapY(samplePointsY(nLanePts, npc.x));
      parts.push('<circle class="mm-npc" cx="' + nx.toFixed(1) + '" cy="' + ny.toFixed(1) + '" r="3.1" fill="#5cc2ff" stroke="#081322" stroke-width="0.9"/>');
    }

    // 主线 ! 金星
    for (var qi = 0; qi < questMarkers.length; qi++) {
      var qm = questMarkers[qi];
      if (qm.subStage && qm.subStage !== subStage) continue;
      var qx = proj.mapX(qm.x);
      var qy = proj.mapY(samplePointsY(proj.mainLane.groundPoints, qm.x)) - 11;
      parts.push('<circle class="mm-quest-star" cx="' + qx.toFixed(1) + '" cy="' + qy.toFixed(1) + '" r="5.5" fill="#ffd86b" stroke="#2c1d06" stroke-width="1"/>');
      parts.push('<text x="' + qx.toFixed(1) + '" y="' + (qy + 3).toFixed(1) + '" text-anchor="middle" fill="#2c1d06" font-size="8.5" font-weight="900">!</text>');
    }

    // 巡逻怪与 FEAR 高危精英红色压迫波纹
    for (var ri = 0; ri < roamingActors.length; ri++) {
      var mob = roamingActors[ri];
      if (mob.state === 'defeated') continue;
      if (mob.subStage && mob.subStage !== subStage) continue;
      var mLanePts = (mob.lane === 'back' && proj.backLane) ? proj.backLane.groundPoints : proj.mainLane.groundPoints;
      var mx = proj.mapX(mob.x);
      var my = proj.mapY(samplePointsY(mLanePts, mob.x));
      if (mob.isFear) {
        var rOuter = (9.5 + pulsePhase * 5.2).toFixed(1);
        parts.push('<circle class="mm-fear-ripple" cx="' + mx.toFixed(1) + '" cy="' + my.toFixed(1) + '" r="' + rOuter + '" fill="url(#mmFearPulse)"/>');
        parts.push('<circle cx="' + mx.toFixed(1) + '" cy="' + my.toFixed(1) + '" r="5.4" fill="none" stroke="#ff5964" stroke-width="1.4" stroke-opacity="0.9"/>');
        parts.push('<polygon class="mm-fear-dot" points="' + mx.toFixed(1) + ',' + (my - 4.4).toFixed(1) + ' ' + (mx + 4.4).toFixed(1) + ',' + (my + 3.4).toFixed(1) + ' ' + (mx - 4.4).toFixed(1) + ',' + (my + 3.4).toFixed(1) + '" fill="#ff3b4a" stroke="#fff0f2" stroke-width="0.8"/>');
      } else {
        parts.push('<circle class="mm-patrol-dot" cx="' + mx.toFixed(1) + '" cy="' + my.toFixed(1) + '" r="3" fill="#ff9f6b" stroke="#220e08" stroke-width="0.9"/>');
      }
    }

    // 跟随小队同伴淡绿微点
    for (var pi = 0; pi < partyMembers.length; pi++) {
      var pm = partyMembers[pi];
      var pPts = (pm.lane === 'back' && proj.backLane) ? proj.backLane.groundPoints : proj.mainLane.groundPoints;
      var pmx = proj.mapX(pm.x);
      var pmy = proj.mapY(samplePointsY(pPts, pm.x));
      parts.push('<circle class="mm-companion" cx="' + pmx.toFixed(1) + '" cy="' + pmy.toFixed(1) + '" r="2.4" fill="#82e6a8" fill-opacity="0.85"/>');
    }

    // 玩家绿点与朝向尖角
    var heroPts = (playerLane === 'back' && proj.backLane) ? proj.backLane.groundPoints : proj.mainLane.groundPoints;
    var hx = proj.mapX(playerX);
    var hy = proj.mapY(samplePointsY(heroPts, playerX));
    if (playerLane === 'back') {
      parts.push('<circle cx="' + hx.toFixed(1) + '" cy="' + hy.toFixed(1) + '" r="6.4" fill="none" stroke="#8ef7d8" stroke-width="1.2" stroke-dasharray="2 1.5"/>');
    }
    var tipX = (hx + playerDir * 6.5).toFixed(1);
    parts.push('<polygon points="' + tipX + ',' + hy.toFixed(1) + ' ' + (hx + playerDir * 2.2).toFixed(1) + ',' + (hy - 3).toFixed(1) + ' ' + (hx + playerDir * 2.2).toFixed(1) + ',' + (hy + 3).toFixed(1) + '" fill="#b9ffcf"/>');
    parts.push('<circle class="mm-player" cx="' + hx.toFixed(1) + '" cy="' + hy.toFixed(1) + '" r="4.1" fill="#46f08a" stroke="#072214" stroke-width="1.2"/>');

    // 底部微型图例条
    parts.push('<text x="10" y="' + (height - 5) + '" fill="#8fa7c2" font-size="7.5">●我 ●NPC ▸过图 ✦箱 ▲FEAR</text>');
    parts.push('</svg>');
    return parts.join('');
  }

  // 可选 Canvas 2D 直接绘制版本（供无 DOM 覆盖层场景复用）
  function drawMinimapCanvas(ctx, topology, state, rect) {
    if (!ctx || !topology) return;
    rect = rect || { x: 1012, y: 18, w: 248, h: 94 };
    var zoneId = state && state.zoneId ? state.zoneId : 'street';
    var subStage = state && state.subStage ? state.subStage : 'main';
    var playerLane = state && state.lane === 'back' ? 'back' : 'main';
    var playerX = state && typeof state.x === 'number' ? state.x : 400;
    var proj = buildStageProjector(topology, zoneId, subStage, rect.w, rect.h);

    ctx.save();
    ctx.translate(rect.x, rect.y);
    ctx.fillStyle = 'rgba(9,19,35,0.84)';
    ctx.strokeStyle = 'rgba(236,200,124,0.45)';
    ctx.lineWidth = 1.2;
    ctx.fillRect(0, 0, rect.w, rect.h);
    ctx.strokeRect(0.5, 0.5, rect.w - 1, rect.h - 1);

    if (proj.backLane) {
      ctx.save();
      ctx.setLineDash([4, 3]);
      ctx.strokeStyle = 'rgba(246,200,110,0.65)';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      var bp = proj.backLane.groundPoints;
      for (var bi = 0; bi <= 16; bi++) {
        var bwx = bp[0][0] + (bp[bp.length - 1][0] - bp[0][0]) * (bi / 16);
        var bwy = samplePointsY(bp, bwx);
        if (bi === 0) ctx.moveTo(proj.mapX(bwx), proj.mapY(bwy));
        else ctx.lineTo(proj.mapX(bwx), proj.mapY(bwy));
      }
      ctx.stroke();
      ctx.restore();
    }

    ctx.strokeStyle = '#d8c394';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    var mp = proj.mainLane.groundPoints;
    for (var mi = 0; mi <= 24; mi++) {
      var mwx = mp[0][0] + (mp[mp.length - 1][0] - mp[0][0]) * (mi / 24);
      var mwy = samplePointsY(mp, mwx);
      if (mi === 0) ctx.moveTo(proj.mapX(mwx), proj.mapY(mwy));
      else ctx.lineTo(proj.mapX(mwx), proj.mapY(mwy));
    }
    ctx.stroke();

    var heroPts = (playerLane === 'back' && proj.backLane) ? proj.backLane.groundPoints : proj.mainLane.groundPoints;
    var hx = proj.mapX(playerX);
    var hy = proj.mapY(samplePointsY(heroPts, playerX));
    ctx.fillStyle = '#46f08a';
    ctx.beginPath();
    ctx.arc(hx, hy, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // === 2. 区域探索完成度、宝箱与 FEAR 进度聚合计算 ===
  function computeZoneProgress(topology, progress) {
    progress = progress || {};
    var visitedZones = progress.visitedZones || {};
    var discoveredSecrets = progress.discoveredSecrets || {};
    var openedChests = progress.openedChests || {};
    var sealedBoxes = progress.sealedBoxes || {};
    var defeatedFears = progress.defeatedFears || {};
    var out = {};
    var zoneIds = Object.keys(topology.zones || {});

    for (var i = 0; i < zoneIds.length; i++) {
      var zid = zoneIds[i];
      var z = topology.zones[zid];
      var secretsTotal = Array.isArray(z.secretPaths) ? z.secretPaths.length : 0;
      var secretsFound = 0;
      for (var si = 0; si < secretsTotal; si++) {
        if (discoveredSecrets[z.secretPaths[si].id]) secretsFound++;
      }

      var chestsTotal = Array.isArray(z.chests) ? z.chests.length : 0;
      var chestsFound = 0;
      for (var ci = 0; ci < chestsTotal; ci++) {
        if (openedChests[z.chests[ci].id]) chestsFound++;
      }

      var boxesTotal = Array.isArray(z.sealedBoxes) ? z.sealedBoxes.length : 0;
      var boxesFound = 0;
      for (var bi = 0; bi < boxesTotal; bi++) {
        var bRec = sealedBoxes[z.sealedBoxes[bi].id];
        if (bRec && (bRec === true || bRec.status === 'opened')) boxesFound++;
      }

      var fearsTotal = 0;
      var fearsSlain = 0;
      if (Array.isArray(z.roamingEncounters)) {
        for (var fi = 0; fi < z.roamingEncounters.length; fi++) {
          var enc = z.roamingEncounters[fi];
          if (enc.isFear) {
            fearsTotal++;
            if (defeatedFears[enc.id]) fearsSlain++;
          }
        }
      }

      var visitedScore = visitedZones[zid] ? 1 : 0;
      var totalUnits = 1 + secretsTotal + chestsTotal + boxesTotal + fearsTotal;
      var doneUnits = visitedScore + secretsFound + chestsFound + boxesFound + fearsSlain;
      var pct = Math.round((doneUnits / Math.max(1, totalUnits)) * 100);

      out[zid] = {
        zoneId: zid,
        visited: !!visitedZones[zid],
        percent: pct,
        secretsFound: secretsFound,
        secretsTotal: secretsTotal,
        treasuresFound: chestsFound + boxesFound,
        treasuresTotal: chestsTotal + boxesTotal,
        chestsFound: chestsFound,
        chestsTotal: chestsTotal,
        boxesFound: boxesFound,
        boxesTotal: boxesTotal,
        fearsSlain: fearsSlain,
        fearsTotal: fearsTotal
      };
    }
    return out;
  }

  // === 3. 《另一个伊甸》时空地图风 · 手绘立体连通世界地图 SVG 渲染器 ===
  function renderWorldMapSvg(topology, progress, opts) {
    progress = progress || {};
    opts = opts || {};
    var graph = topology.worldMapGraph;
    var vb = (graph && Array.isArray(graph.viewBox)) ? graph.viewBox : [0, 0, 1000, 520];
    var W = vb[2];
    var H = vb[3];
    var currentZone = progress.currentZone || 'street';
    var questZone = progress.questZone || '';
    var unlockedZones = progress.unlockedZones || { hall: true, street: true, corridor: true, vault: true, bridge: true, bookbinder: true };
    var statsByZone = computeZoneProgress(topology, progress);

    var nodeMap = {};
    for (var i = 0; i < graph.nodes.length; i++) {
      nodeMap[graph.nodes[i].zoneId] = graph.nodes[i];
    }

    var parts = [];
    parts.push(
      '<svg class="fog-worldmap-svg" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + W + ' ' + H +
      '" preserveAspectRatio="xMidYMid meet" role="img" aria-label="' + esc(graph.title || '雾灯世界地图') + '">'
    );
    parts.push(
      '<defs>' +
        '<linearGradient id="wmSky" x1="0" y1="0" x2="0" y2="1">' +
          '<stop offset="0%" stop-color="#0b1526"/>' +
          '<stop offset="58%" stop-color="#132238"/>' +
          '<stop offset="100%" stop-color="#1a2534"/>' +
        '</linearGradient>' +
        '<radialGradient id="wmGlow" cx="46%" cy="32%" r="48%">' +
          '<stop offset="0%" stop-color="#ffd98a" stop-opacity="0.16"/>' +
          '<stop offset="100%" stop-color="#ffd98a" stop-opacity="0"/>' +
        '</radialGradient>' +
      '</defs>'
    );

    // 手绘羊皮雾夜底图与钟楼剪影
    parts.push('<rect x="0" y="0" width="' + W + '" height="' + H + '" rx="14" fill="url(#wmSky)"/>');
    parts.push('<rect x="0" y="0" width="' + W + '" height="' + H + '" rx="14" fill="url(#wmGlow)"/>');
    // 经纬罗盘装饰环
    parts.push('<circle cx="456" cy="240" r="190" fill="none" stroke="rgba(235,204,132,0.09)" stroke-width="1.2" stroke-dasharray="6 8"/>');
    parts.push('<circle cx="456" cy="240" r="126" fill="none" stroke="rgba(123,224,211,0.08)" stroke-width="1"/>');
    // 远景钟楼与河岸地平线剪影
    parts.push('<path d="M418,430 L418,125 L456,64 L494,125 L494,430 Z" fill="rgba(18,32,54,0.65)" stroke="rgba(235,204,132,0.14)" stroke-width="1"/>');
    parts.push('<path d="M24,424 Q260,398 520,418 T976,406 L976,520 L24,520 Z" fill="rgba(8,18,32,0.48)"/>');

    // 立体连通路径（主路实线 / 垂直阶梯双线 / 隐藏支线虚线）
    for (var ei = 0; ei < graph.edges.length; ei++) {
      var ed = graph.edges[ei];
      var a = nodeMap[ed.from];
      var b = nodeMap[ed.to];
      if (!a || !b) continue;
      var cx = ed.curve ? ed.curve[0] : (a.x + b.x) * 0.5;
      var cy = ed.curve ? ed.curve[1] : (a.y + b.y) * 0.5;
      var dStr = 'M' + a.x + ',' + a.y + ' Q' + cx + ',' + cy + ' ' + b.x + ',' + b.y;
      if (ed.kind === 'secret') {
        parts.push('<path class="wm-edge-secret" d="' + dStr + '" fill="none" stroke="#8ee4ff" stroke-opacity="0.72" stroke-width="2.6" stroke-dasharray="7 6" stroke-linecap="round"/>');
      } else if (ed.kind === 'vertical') {
        parts.push('<path class="wm-edge-vertical" d="' + dStr + '" fill="none" stroke="#ffd885" stroke-opacity="0.30" stroke-width="9" stroke-linecap="round"/>');
        parts.push('<path class="wm-edge-vertical-core" d="' + dStr + '" fill="none" stroke="#ffd885" stroke-opacity="0.88" stroke-width="2.8" stroke-linecap="round"/>');
      } else {
        parts.push('<path class="wm-edge-main" d="' + dStr + '" fill="none" stroke="#08111e" stroke-opacity="0.82" stroke-width="7.5" stroke-linecap="round"/>');
        parts.push('<path class="wm-edge-main-core" d="' + dStr + '" fill="none" stroke="#e5c685" stroke-opacity="0.85" stroke-width="2.8" stroke-linecap="round"/>');
      }
      var lx = Math.round(0.25 * a.x + 0.5 * cx + 0.25 * b.x);
      var ly = Math.round(0.25 * a.y + 0.5 * cy + 0.25 * b.y) - 6;
      var pillW = ed.label.length * 12 + 10;
      parts.push('<rect class="wm-edge-pill" x="' + Math.round(lx - pillW * 0.5) + '" y="' + (ly - 11) + '" width="' + pillW + '" height="15" rx="4" fill="rgba(8,17,30,0.84)"/>');
      parts.push('<text x="' + lx + '" y="' + ly + '" text-anchor="middle" fill="' + (ed.kind === 'secret' ? '#9be8ff' : '#d8c7a0') + '" font-size="11" font-family="serif">' + esc(ed.label) + '</text>');
    }

    // 6 大立体区域节点卡片（自带 data-act="fastTravel" data-k="<zoneId>" 兼容现行事件委托）
    var cardW = 176;
    var cardH = 82;
    for (var ni = 0; ni < graph.nodes.length; ni++) {
      var nd = graph.nodes[ni];
      var z = topology.zones[nd.zoneId];
      if (!z) continue;
      var st = statsByZone[nd.zoneId] || { percent: 0, treasuresFound: 0, treasuresTotal: 0, fearsSlain: 0, fearsTotal: 0, secretsFound: 0, secretsTotal: 0 };
      var isCur = currentZone === nd.zoneId;
      var isQuest = questZone === nd.zoneId;
      var isUnlocked = unlockedZones[nd.zoneId] !== false;
      var gx = Math.round(nd.x - cardW * 0.5);
      var gy = Math.round(nd.y - cardH * 0.5);
      var borderCol = isCur ? '#4ef294' : (isQuest ? '#ffd86b' : (nd.isSecretZone ? '#8ee4ff' : 'rgba(230,198,132,0.58)'));

      parts.push(
        '<g class="wm-node' + (isCur ? ' cur' : '') + (isUnlocked ? '' : ' locked') + '" data-act="fastTravel" data-k="' + esc(nd.zoneId) + '" style="cursor:' + (isUnlocked ? 'pointer' : 'default') + '">'
      );
      if (isCur) {
        parts.push('<rect x="' + (gx - 4) + '" y="' + (gy - 4) + '" width="' + (cardW + 8) + '" height="' + (cardH + 8) + '" rx="13" fill="none" stroke="#4ef294" stroke-opacity="0.55" stroke-width="2.4"/>');
      }
      parts.push('<rect x="' + gx + '" y="' + gy + '" width="' + cardW + '" height="' + cardH + '" rx="10" fill="' + (isUnlocked ? 'rgba(13,24,42,0.92)' : 'rgba(10,16,28,0.72)') + '" stroke="' + borderCol + '" stroke-width="' + (isCur ? '2.2' : '1.4') + '"/>');

      // 层级角标与完成度百分比
      parts.push('<text x="' + (gx + 10) + '" y="' + (gy + 16) + '" fill="' + esc(nd.accent || '#e9c476') + '" font-size="10" font-weight="700">' + esc(nd.elevation || z.layerTag || '') + '</text>');
      parts.push('<text class="wm-pct" x="' + (gx + cardW - 10) + '" y="' + (gy + 16) + '" text-anchor="end" fill="#e8f3ff" font-size="10.5" font-weight="700">' + st.percent + '%</text>');

      // 区域标题
      parts.push('<text x="' + (gx + 10) + '" y="' + (gy + 36) + '" fill="#fff4d8" font-size="13.5" font-family="serif" font-weight="700">' + esc(z.name) + '</text>');

      // 探索度进度条
      var barW = cardW - 20;
      var fillW = Math.round((barW * st.percent) / 100);
      parts.push('<rect x="' + (gx + 10) + '" y="' + (gy + 44) + '" width="' + barW + '" height="4.5" rx="2.2" fill="rgba(255,255,255,0.12)"/>');
      parts.push('<rect x="' + (gx + 10) + '" y="' + (gy + 44) + '" width="' + fillW + '" height="4.5" rx="2.2" fill="' + esc(nd.accent || '#ffd86b') + '"/>');

      // 底部指标行：宝箱/封印箱进度 + 隐藏路 + FEAR 讨伐徽记
      var metaParts = [];
      if (st.treasuresTotal > 0) metaParts.push('✦箱 ' + st.treasuresFound + '/' + st.treasuresTotal);
      if (st.secretsTotal > 0) metaParts.push('暗路 ' + st.secretsFound + '/' + st.secretsTotal);
      if (metaParts.length === 0) metaParts.push(isCur ? '● 当前所在' : '安全区');
      parts.push('<text x="' + (gx + 10) + '" y="' + (gy + 68) + '" fill="#b9cde0" font-size="10.5">' + esc(metaParts.join(' · ')) + '</text>');

      // FEAR 徽记
      if (st.fearsTotal > 0) {
        var fearDone = st.fearsSlain >= st.fearsTotal;
        var fx = gx + cardW - 10;
        var fy = gy + 68;
        parts.push('<text class="wm-fear-badge" x="' + fx + '" y="' + fy + '" text-anchor="end" fill="' + (fearDone ? '#ffe082' : '#ff6874') + '" font-size="10.5" font-weight="700">' + (fearDone ? '★FEAR已讨伐' : '▲FEAR×' + (st.fearsTotal - st.fearsSlain)) + '</text>');
      }

      // 主线金星
      if (isQuest) {
        parts.push('<circle cx="' + (gx + cardW - 6) + '" cy="' + (gy - 2) + '" r="10" fill="#ffd86b" stroke="#2c1d06" stroke-width="1.4"/>');
        parts.push('<text x="' + (gx + cardW - 6) + '" y="' + (gy + 2) + '" text-anchor="middle" fill="#2c1d06" font-size="12" font-weight="900">!</text>');
      }
      parts.push('</g>');
    }

    // 底部图例
    parts.push('<text x="20" y="' + (H - 14) + '" fill="#a9bfd6" font-size="11.5">实线：主干通道　　虚线：隐藏书库 / 暗路支线　　▲FEAR：巡游高危精英（可走后景暗道绕行或讨伐赢徽记）</text>');
    parts.push('</svg>');
    return parts.join('');
  }

  return {
    renderMinimapSvg: renderMinimapSvg,
    drawMinimapCanvas: drawMinimapCanvas,
    computeZoneProgress: computeZoneProgress,
    renderWorldMapSvg: renderWorldMapSvg
  };
});
