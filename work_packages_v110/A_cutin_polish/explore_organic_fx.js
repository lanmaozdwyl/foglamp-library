// 《雾灯图书馆》v1.1.0 探索自然光影、萤火暗径与 6 大区域生态粒子渲染模块
// 隔离交付模块：work_packages_v110/A_cutin_polish/explore_organic_fx.js
// 彻底取代路面细黑柱小蜡烛与后景调试虚线；严格兼容 Android WebView 87（零 ?.、??、replaceAll、.at()，零外链）
(function (root) {
  'use strict';

  var TWO_PI = Math.PI * 2;

  function clamp(v, a, b) {
    return v < a ? a : (v > b ? b : v);
  }

  function drawGlow(ctx, x, y, rx, ry, color) {
    if (!ctx || rx <= 0 || ry <= 0) return;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(rx, ry);
    var g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
    g.addColorStop(0, color);
    g.addColorStop(1, 'transparent');
    ctx.fillStyle = g;
    ctx.fillRect(-1, -1, 2, 2);
    ctx.restore();
  }

  function drawDiamondMote(ctx, x, y, r, color) {
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, -r);
    ctx.lineTo(r * 0.68, 0);
    ctx.lineTo(0, r);
    ctx.lineTo(-r * 0.68, 0);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function createExploreOrganicFx() {
    var zonePools = {};

    function ensurePool(zoneId, W, H) {
      if (zonePools[zoneId]) return zonePools[zoneId];
      var w = W || 1280;
      var h = H || 720;
      var items = [];
      var count = zoneId === 'bridge' ? 30 : (zoneId === 'vault' ? 12 : 24);
      for (var i = 0; i < count; i++) {
        items.push({
          x: ((i * 157.3 + 41) % (w + 160)) - 80,
          y: ((i * 97.7 + 23) % (h + 80)) - 40,
          vx: 14 + (i % 5) * 7,
          vy: 18 + (i % 4) * 9,
          size: 3 + (i % 4) * 2.2,
          phase: i * 0.83,
          rot: (i * 0.7) % TWO_PI,
          vrot: (i % 2 === 0 ? 1 : -1) * (0.9 + (i % 3) * 0.45),
          rippleT: (i % 7) * 0.14
        });
      }
      zonePools[zoneId] = items;
      return items;
    }

    // 1. 自然贴地石阶暖光池 + 轻柔光柱薄雾 + 浮动风标菱光（零黑杆小蜡烛！）
    function drawOrganicPortalGlow(ctx, x, groundY, zScale, t, kind) {
      if (!ctx) return;
      var sc = zScale || 0.62;
      var now = t || 0;
      var pulse = 0.76 + 0.24 * Math.sin(now * 2.4 + x * 0.015);
      var k = kind || 'portal';

      var palette = {
        portal: { pool: 'rgba(132,232,220,', mist: 'rgba(255,222,148,', core: '#d8fff8' },
        door: { pool: 'rgba(255,212,126,', mist: 'rgba(255,196,104,', core: '#fff3c4' },
        stairs: { pool: 'rgba(156,210,255,', mist: 'rgba(255,224,148,', core: '#e6f5ff' },
        secret: { pool: 'rgba(186,156,255,', mist: 'rgba(128,236,222,', core: '#f0e2ff' }
      }[k] || { pool: 'rgba(255,212,126,', mist: 'rgba(132,232,220,', core: '#fff3c4' };

      ctx.save();
      ctx.globalCompositeOperation = 'lighter';

      // 贴地椭圆暖光池（紧贴石阶地面，自然晕染）
      drawGlow(ctx, x, groundY + 4, 88 * sc, 16 * sc, palette.pool + (0.42 * pulse).toFixed(3) + ')');
      drawGlow(ctx, x, groundY + 3, 46 * sc, 9 * sc, 'rgba(255,248,224,' + (0.34 * pulse).toFixed(3) + ')');

      // 轻柔上升光柱薄雾（无硬边界、无黑色竖杆）
      var beamH = 128 * sc;
      var beamW = 54 * sc;
      var bg = ctx.createLinearGradient(x, groundY + 2, x, groundY - beamH);
      bg.addColorStop(0, palette.mist + (0.24 * pulse).toFixed(3) + ')');
      bg.addColorStop(0.55, palette.pool + (0.10 * pulse).toFixed(3) + ')');
      bg.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = bg;
      ctx.beginPath();
      ctx.moveTo(x - beamW, groundY + 2);
      ctx.lineTo(x + beamW, groundY + 2);
      ctx.lineTo(x + beamW * 0.52, groundY - beamH);
      ctx.lineTo(x - beamW * 0.52, groundY - beamH);
      ctx.closePath();
      ctx.fill();

      // 3 颗缓慢漂升的柔光微粒 + 精致菱形风标微光
      for (var i = 0; i < 3; i++) {
        var u = ((now * 0.36 + i * 0.33) % 1);
        var mx = x + Math.sin(now * 1.9 + i * 2.1) * 18 * sc;
        var my = groundY - u * beamH * 0.85;
        var ma = Math.sin(u * Math.PI) * 0.78;
        ctx.globalAlpha = ma;
        drawDiamondMote(ctx, mx, my, (4.2 + (i % 2) * 1.6) * sc, palette.core);
      }

      var vaneY = groundY - 62 * sc + Math.sin(now * 2.2) * 5 * sc;
      ctx.globalAlpha = 0.72 * pulse;
      drawDiamondMote(ctx, x, vaneY, 7.5 * sc, palette.core);
      ctx.restore();
    }

    // 2. 青金萤火微光暗道引路（彻底替代调试锯齿虚线！）
    function drawSecretFireflyTrail(ctx, points, t, activeInBack) {
      if (!ctx || !Array.isArray(points) || points.length < 2) return 0;
      var now = t || 0;
      var boost = activeInBack ? 1.0 : 0.64;
      var drawn = 0;

      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (var i = 0; i < points.length - 1; i++) {
        var a = points[i], b = points[i + 1];
        if (!a || !b) continue;
        var dx = b[0] - a[0], dy = b[1] - a[1];
        var segLen = Math.sqrt(dx * dx + dy * dy);
        var count = Math.max(2, Math.min(10, Math.round(segLen / 34)));
        for (var k = 0; k < count; k++) {
          var u = ((k / count) + now * 0.08) % 1;
          var px = a[0] + dx * u + Math.sin(now * 2.1 + i * 1.7 + k) * 5.5;
          var py = a[1] + dy * u + Math.cos(now * 1.8 + i * 1.3 + k * 0.9) * 6.0;
          var flick = 0.45 + 0.55 * Math.sin(now * 3.4 + k * 1.5 + i);
          var isGold = (k + i) % 3 === 0;
          var rad = (isGold ? 14 : 11) * (0.75 + 0.35 * flick);
          var haloCol = isGold
            ? ('rgba(255,228,142,' + (0.34 * flick * boost).toFixed(3) + ')')
            : ('rgba(124,236,224,' + (0.38 * flick * boost).toFixed(3) + ')');
          drawGlow(ctx, px, py, rad, rad, haloCol);
          ctx.globalAlpha = 0.85 * flick * boost;
          ctx.fillStyle = isGold ? '#fff6ce' : '#d6fff9';
          ctx.beginPath();
          ctx.arc(px, py, isGold ? 2.4 : 2.0, 0, TWO_PI);
          ctx.fill();
          drawn++;
        }
      }
      ctx.restore();
      return drawn;
    }

    // 3. 6 大区域差异化自然环境生态粒子
    function drawZoneAmbientParticles(ctx, zoneId, camX, W, H, t, dt, opts) {
      if (!ctx) return 0;
      var w = W || 1280, h = H || 720;
      var stepDt = clamp(dt || 0.016, 0.001, 0.06);
      var now = t || 0;
      var zid = zoneId || 'street';
      var pool = ensurePool(zid, w, h);
      var isDay = !!(opts && opts.timeOfDay === 'day');
      var camShift = (camX || 0) * 0.25;

      ctx.save();
      for (var i = 0; i < pool.length; i++) {
        var pt = pool[i];
        pt.rot += pt.vrot * stepDt;

        if (zid === 'street') {
          // 长街：飘落金秋银杏叶
          pt.x -= (18 + (i % 4) * 5) * stepDt;
          pt.y += (24 + (i % 3) * 8) * stepDt;
          if (pt.y > h + 24) { pt.y = -20; pt.x = (pt.x + w * 0.37) % (w + 120); }
          if (pt.x < -40) pt.x = w + 30;
          var sx = ((pt.x - camShift * 0.4) % (w + 120) + (w + 120)) % (w + 120) - 60;
          var swayX = sx + Math.sin(now * 1.9 + pt.phase) * 16;
          ctx.save();
          ctx.translate(swayX, pt.y);
          ctx.rotate(pt.rot);
          ctx.globalAlpha = isDay ? 0.65 : 0.78;
          ctx.fillStyle = i % 3 === 0 ? '#ffd872' : (i % 3 === 1 ? '#e8a846' : '#f7c55c');
          // 扇形银杏叶轮廓
          ctx.beginPath();
          ctx.moveTo(0, 5);
          ctx.quadraticCurveTo(-8, -2, -5, -7);
          ctx.lineTo(0, -4);
          ctx.lineTo(5, -7);
          ctx.quadraticCurveTo(8, -2, 0, 5);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        } else if (zid === 'corridor') {
          // 长廊：暖金尘埃光斑
          pt.x += Math.sin(now * 0.7 + pt.phase) * 10 * stepDt;
          pt.y -= (8 + (i % 3) * 4) * stepDt;
          if (pt.y < -20) pt.y = h + 16;
          var cx = ((pt.x - camShift * 0.35) % w + w) % w;
          var flick = 0.35 + 0.65 * Math.sin(now * 1.6 + pt.phase);
          drawGlow(ctx, cx, pt.y, pt.size * 2.6, pt.size * 2.6, 'rgba(255,218,128,' + (0.24 * flick).toFixed(3) + ')');
          ctx.fillStyle = 'rgba(255,244,200,' + (0.68 * flick).toFixed(3) + ')';
          ctx.beginPath();
          ctx.arc(cx, pt.y, pt.size * 0.42, 0, TWO_PI);
          ctx.fill();
        } else if (zid === 'bridge') {
          // 桥头：细雨与地面水波涟漪
          pt.x -= 92 * stepDt;
          pt.y += 380 * stepDt;
          if (pt.y > h * 0.88) {
            pt.y = -20 - (i % 5) * 18;
            pt.x = (pt.x + w * 0.41 + 90) % (w + 120);
          }
          ctx.strokeStyle = 'rgba(182,218,248,0.28)';
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.moveTo(pt.x, pt.y);
          ctx.lineTo(pt.x - 8, pt.y + 22);
          ctx.stroke();
          // 每隔 3 颗雨滴在湿润桥面生成细微水波涟漪
          if (i % 3 === 0) {
            pt.rippleT = (pt.rippleT + stepDt * 1.15) % 1;
            var rx = ((i * 117 - camShift * 0.6) % (w - 80) + (w - 80)) % (w - 80) + 40;
            var ry = h * 0.79 + (i % 4) * 24;
            var rr = 4 + pt.rippleT * 22;
            ctx.save();
            ctx.translate(rx, ry);
            ctx.scale(1, 0.32);
            ctx.strokeStyle = 'rgba(176,226,252,' + (0.42 * (1 - pt.rippleT)).toFixed(3) + ')';
            ctx.lineWidth = 1.4;
            ctx.beginPath();
            ctx.arc(0, 0, rr, 0, TWO_PI);
            ctx.stroke();
            ctx.restore();
          }
        } else if (zid === 'vault') {
          // 隐藏书库：漂浮发光纸灯水母
          pt.y -= (10 + (i % 3) * 4) * stepDt;
          if (pt.y < 70) pt.y = h * 0.74;
          var vx = ((pt.x - camShift * 0.3) % w + w) % w + Math.sin(now * 0.95 + pt.phase) * 18;
          var pulse = 0.65 + 0.35 * Math.sin(now * 2.2 + pt.phase);
          var rBell = 7 + (i % 3) * 2.6;
          drawGlow(ctx, vx, pt.y, rBell * 3.2, rBell * 3.2, 'rgba(130,236,245,' + (0.24 * pulse).toFixed(3) + ')');
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          ctx.fillStyle = i % 2 === 0 ? 'rgba(176,248,255,0.72)' : 'rgba(255,228,154,0.74)';
          ctx.beginPath();
          ctx.arc(vx, pt.y, rBell, Math.PI, 0);
          ctx.closePath();
          ctx.fill();
          ctx.strokeStyle = 'rgba(210,250,255,0.45)';
          ctx.lineWidth = 1.1;
          for (var tIdx = -1; tIdx <= 1; tIdx++) {
            var tx = vx + tIdx * (rBell * 0.45);
            ctx.beginPath();
            ctx.moveTo(tx, pt.y);
            ctx.quadraticCurveTo(tx + Math.sin(now * 3.2 + pt.phase + tIdx) * 4, pt.y + 9, tx, pt.y + 17);
            ctx.stroke();
          }
          ctx.restore();
        } else if (zid === 'bookbinder') {
          // 装订铺：飘逸红丝带碎纸絮
          pt.x += (12 + (i % 3) * 5) * stepDt;
          pt.y += (18 + (i % 4) * 5) * stepDt;
          if (pt.y > h + 20) pt.y = -18;
          if (pt.x > w + 40) pt.x = -30;
          var bx = ((pt.x - camShift * 0.35) % (w + 80) + (w + 80)) % (w + 80) - 40;
          ctx.save();
          ctx.translate(bx, pt.y);
          ctx.rotate(pt.rot);
          ctx.globalAlpha = 0.72;
          if (i % 3 === 0) {
            ctx.fillStyle = '#d95752';
            ctx.fillRect(-7, -2, 14, 3.6);
          } else {
            ctx.fillStyle = '#f5e7c6';
            ctx.fillRect(-4, -3, 8, 6);
          }
          ctx.restore();
        } else {
          // hall：温柔微光尘屑
          pt.y -= (6 + (i % 3) * 3) * stepDt;
          if (pt.y < -16) pt.y = h + 16;
          var hx = ((pt.x - camShift * 0.25) % w + w) % w + Math.sin(now * 0.8 + pt.phase) * 12;
          var ha = 0.28 + 0.48 * Math.sin(now * 1.5 + pt.phase);
          ctx.fillStyle = 'rgba(255,234,174,' + ha.toFixed(3) + ')';
          ctx.beginPath();
          ctx.arc(hx, pt.y, pt.size * 0.36, 0, TWO_PI);
          ctx.fill();
        }
      }
      ctx.restore();
      return pool.length;
    }

    function reset() {
      zonePools = {};
    }

    return {
      drawOrganicPortalGlow: drawOrganicPortalGlow,
      drawSecretFireflyTrail: drawSecretFireflyTrail,
      drawZoneAmbientParticles: drawZoneAmbientParticles,
      reset: reset
    };
  }

  var api = {
    createExploreOrganicFx: createExploreOrganicFx
  };

  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) {
    root.createExploreOrganicFx = createExploreOrganicFx;
    root.ExploreOrganicFx = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
