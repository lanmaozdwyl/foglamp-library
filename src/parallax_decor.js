// 《雾灯图书馆》v1.0 《另一个伊甸》四层箱庭景深视差与前景遮挡绘制模块
// 隔离交付模块：work_packages/A_visual_vfx/parallax_decor.js
// 严格兼容 Android WebView 87（零 ?.、??、replaceAll、.at()、Object.hasOwn、structuredClone，零外链）
(function (root) {
  'use strict';

  var TWO_PI = Math.PI * 2;
  var FAR_SPEED = 0.20;
  var MIDFAR_SPEED = 0.55;
  var FG_SPEED = 1.28;
  var OCCLUDED_ALPHA = 0.42;
  var CLEAR_ALPHA = 0.96;

  function clamp(v, a, b) {
    return v < a ? a : (v > b ? b : v);
  }

  // 6 大区域前景遮挡物配置（世界锚点 x + 宽度 + 绘制类型）
  var ZONE_PROPS = {
    hall: [
      { id: 'hall_pillar_l', x: 340, halfW: 54, kind: 'gothic_pillar', side: 'top_full' },
      { id: 'hall_books_m', x: 860, halfW: 68, kind: 'book_stack', side: 'bottom' },
      { id: 'hall_pillar_r', x: 1380, halfW: 54, kind: 'gothic_pillar', side: 'top_full' }
    ],
    street: [
      { id: 'street_lamp_l', x: 310, halfW: 46, kind: 'iron_lamp_post', side: 'full' },
      { id: 'street_willow_m', x: 760, halfW: 86, kind: 'willow_bough', side: 'top' },
      { id: 'street_lamp_r', x: 1180, halfW: 46, kind: 'iron_lamp_post', side: 'full' },
      { id: 'street_crate_r', x: 1510, halfW: 62, kind: 'book_stack', side: 'bottom' }
    ],
    corridor: [
      { id: 'cor_pillar_1', x: 360, halfW: 52, kind: 'gothic_pillar', side: 'top_full' },
      { id: 'cor_books_2', x: 790, halfW: 64, kind: 'book_stack', side: 'bottom' },
      { id: 'cor_pillar_3', x: 1160, halfW: 52, kind: 'gothic_pillar', side: 'top_full' }
    ],
    vault: [
      { id: 'vault_arch_l', x: 350, halfW: 62, kind: 'cavern_pillar', side: 'top_full' },
      { id: 'vault_reeds_m', x: 780, halfW: 72, kind: 'reed_cluster', side: 'bottom' },
      { id: 'vault_arch_r', x: 1190, halfW: 62, kind: 'cavern_pillar', side: 'top_full' }
    ],
    bridge: [
      { id: 'bridge_post_l', x: 320, halfW: 48, kind: 'bridge_baluster', side: 'bottom' },
      { id: 'bridge_willow_m', x: 760, halfW: 82, kind: 'willow_bough', side: 'top' },
      { id: 'bridge_lamp_r', x: 1180, halfW: 46, kind: 'iron_lamp_post', side: 'full' }
    ],
    bookbinder: [
      { id: 'bind_shelf_l', x: 350, halfW: 54, kind: 'gothic_pillar', side: 'top_full' },
      { id: 'bind_books_m', x: 820, halfW: 68, kind: 'book_stack', side: 'bottom' },
      { id: 'bind_lamp_r', x: 1260, halfW: 46, kind: 'iron_lamp_post', side: 'full' }
    ]
  };

  // 各区域前景暖金散景光斑（Bokeh）种子
  var BOKEH_SEEDS = [
    { u: 0.12, y: 0.18, r: 34, tint: 'rgba(255,212,118,0.16)', sp: 0.6 },
    { u: 0.28, y: 0.82, r: 44, tint: 'rgba(255,196,92,0.14)', sp: 0.8 },
    { u: 0.47, y: 0.14, r: 28, tint: 'rgba(136,226,245,0.12)', sp: 0.5 },
    { u: 0.66, y: 0.86, r: 48, tint: 'rgba(255,216,126,0.15)', sp: 0.7 },
    { u: 0.84, y: 0.22, r: 36, tint: 'rgba(255,204,104,0.15)', sp: 0.9 }
  ];

  function createParallaxDecor() {
    var alphaMap = {};

    function getPropsForZone(zoneId) {
      return ZONE_PROPS[zoneId] || ZONE_PROPS.street;
    }

    function getAlpha(propId) {
      return typeof alphaMap[propId] === 'number' ? alphaMap[propId] : CLEAR_ALPHA;
    }

    // 1. 远景层（0.20x 视差：云海 / 哥特钟塔远影 / 银月星幕）
    function renderFarLayer(ctx, zoneId, camX, W, H, t, opts) {
      if (!ctx) return;
      var w = W || 1280, h = H || 720;
      var now = t || 0;
      var px = -(camX || 0) * FAR_SPEED;
      var isDay = !!(opts && opts.timeOfDay === 'day');

      ctx.save();
      // 柔和星空与银月光晕（室外或拱窗区）
      if (zoneId === 'street' || zoneId === 'bridge' || zoneId === 'bookbinder' || zoneId === 'corridor') {
        var moonX = ((w * 0.76 + px * 0.35) % (w + 180) + (w + 180)) % (w + 180) - 90;
        var moonY = h * 0.18;
        var mg = ctx.createRadialGradient(moonX, moonY, 8, moonX, moonY, 130);
        mg.addColorStop(0, isDay ? 'rgba(255,250,230,0.45)' : 'rgba(222,238,255,0.36)');
        mg.addColorStop(0.45, isDay ? 'rgba(195,228,255,0.18)' : 'rgba(130,178,236,0.14)');
        mg.addColorStop(1, 'transparent');
        ctx.fillStyle = mg;
        ctx.fillRect(moonX - 130, moonY - 130, 260, 260);
      }

      // 远景云海波带（0.20x 缓慢漂移）
      var cloudCol = isDay ? 'rgba(218,238,252,0.22)' : (zoneId === 'vault' ? 'rgba(84,158,182,0.16)' : 'rgba(92,132,188,0.16)');
      ctx.fillStyle = cloudCol;
      ctx.beginPath();
      ctx.moveTo(0, h * 0.56);
      for (var x = 0; x <= w + 80; x += 64) {
        var wy = h * 0.44 + Math.sin((x - px) * 0.008 + now * 0.25) * 18 + Math.cos((x - px) * 0.015) * 10;
        ctx.lineTo(x, wy);
      }
      ctx.lineTo(w, h * 0.62);
      ctx.lineTo(0, h * 0.62);
      ctx.closePath();
      ctx.fill();

      // 远景钟塔与图书馆尖顶剪影（0.20x）
      ctx.fillStyle = isDay ? 'rgba(54,84,116,0.22)' : 'rgba(10,20,38,0.42)';
      var spireXs = [180, 460, 820, 1180, 1520];
      for (var i = 0; i < spireXs.length; i++) {
        var sx = spireXs[i] + px;
        var sh = 140 + (i % 3) * 48;
        var sy = h * 0.54;
        ctx.beginPath();
        ctx.moveTo(sx - 28, sy);
        ctx.lineTo(sx - 20, sy - sh * 0.68);
        ctx.lineTo(sx, sy - sh);
        ctx.lineTo(sx + 20, sy - sh * 0.68);
        ctx.lineTo(sx + 28, sy);
        ctx.closePath();
        ctx.fill();
        // 塔尖暖灯点
        ctx.fillStyle = 'rgba(255,220,136,0.55)';
        ctx.fillRect(sx - 3, sy - sh * 0.55, 6, 10);
        ctx.fillStyle = isDay ? 'rgba(54,84,116,0.22)' : 'rgba(10,20,38,0.42)';
      }
      ctx.restore();
    }

    // 2. 中远景建筑氛围层（0.55x 视差：远处拱桥与窗灯星阵）
    function renderMidFarLayer(ctx, zoneId, camX, W, H, t) {
      if (!ctx) return;
      var w = W || 1280, h = H || 720;
      var now = t || 0;
      var px = -(camX || 0) * MIDFAR_SPEED;

      ctx.save();
      if (zoneId === 'bridge' || zoneId === 'street' || zoneId === 'bookbinder') {
        // 远处三扇标志性暖金拱窗（《雾灯图书馆》第二/三夜标志意象）
        var winXs = [620, 720, 820];
        for (var i = 0; i < winXs.length; i++) {
          var wx = winXs[i] + px * 0.45;
          var wy = h * (0.31 + (i % 2) * 0.03);
          var flick = 0.65 + 0.35 * Math.sin(now * 2.3 + i * 1.4);
          var g = ctx.createRadialGradient(wx, wy, 2, wx, wy, 36);
          g.addColorStop(0, 'rgba(255,228,148,' + (0.48 * flick).toFixed(3) + ')');
          g.addColorStop(1, 'transparent');
          ctx.fillStyle = g;
          ctx.fillRect(wx - 36, wy - 36, 72, 72);
        }
      } else {
        // 室内远拱微光带
        ctx.strokeStyle = 'rgba(218,186,124,0.12)';
        ctx.lineWidth = 2;
        for (var a = 0; a < 5; a++) {
          var ax = 180 + a * 340 + (px % 340);
          ctx.beginPath();
          ctx.arc(ax, h * 0.42, 118, Math.PI, 0);
          ctx.stroke();
        }
      }
      ctx.restore();
    }

    // 各类柔和电影感前景景深氛围（绝不绘制生硬黑柱切割手绘场景！）
    function drawProp(ctx, prop, sx, H, t) {
      var kind = prop.kind;
      ctx.save();
      ctx.translate(sx, 0);

      if (kind === 'iron_lamp_post') {
        // 柔和前景暖金灯晕 + 极淡垂影（取代生硬黑杆，保留景深层次）
        var ly = H * 0.22 + Math.sin((t || 0) * 1.3 + prop.x * 0.01) * 4;
        var lg = ctx.createRadialGradient(0, ly, 4, 0, ly, 86);
        lg.addColorStop(0, 'rgba(255,226,144,0.26)');
        lg.addColorStop(0.45, 'rgba(246,178,74,0.09)');
        lg.addColorStop(1, 'transparent');
        ctx.fillStyle = lg;
        ctx.fillRect(-86, ly - 86, 172, 172);
      } else if (kind === 'willow_bough') {
        // 极轻盈的顶缘垂柳叶影（严格收在屏幕上方 12% 内，绝不挡主体视线）
        var sway = Math.sin((t || 0) * 1.05 + prop.x * 0.01) * 8;
        ctx.strokeStyle = 'rgba(10,24,38,0.42)';
        ctx.fillStyle = 'rgba(14,32,48,0.38)';
        ctx.lineWidth = 2.4;
        for (var b = -3; b <= 3; b++) {
          var bx = b * 24;
          var len = 76 + (Math.abs(b) % 2) * 32;
          ctx.beginPath();
          ctx.moveTo(bx, -8);
          ctx.quadraticCurveTo(bx + sway * 0.5, len * 0.55, bx + sway, len);
          ctx.stroke();
          for (var lv = 20; lv < len; lv += 22) {
            var lx2 = bx + (sway * lv) / len;
            ctx.beginPath();
            ctx.ellipse(lx2 + (lv % 2 ? 6 : -6), lv, 9, 3.2, lv % 2 ? 0.45 : -0.45, 0, TWO_PI);
            ctx.fill();
          }
        }
      } else if (kind === 'gothic_pillar' || kind === 'cavern_pillar') {
        // 极柔和虚焦暗柱空气透视（feathered alpha gradient，营造窗外/拱外立体纵深）
        var pw = prop.halfW * 1.8;
        var pg = ctx.createLinearGradient(-pw * 0.5, 0, pw * 0.5, 0);
        pg.addColorStop(0, 'transparent');
        pg.addColorStop(0.5, kind === 'cavern_pillar' ? 'rgba(8,22,34,0.16)' : 'rgba(10,16,32,0.14)');
        pg.addColorStop(1, 'transparent');
        ctx.fillStyle = pg;
        ctx.fillRect(-pw * 0.5, 0, pw, H);
      } else if (kind === 'book_stack' || kind === 'bridge_baluster') {
        // 底缘极淡暖金/暮蓝景深柔雾，杜绝方块堆叠破坏构图
        var vg = ctx.createRadialGradient(0, H * 0.98, 10, 0, H * 0.98, 120);
        vg.addColorStop(0, kind === 'book_stack' ? 'rgba(34,24,18,0.28)' : 'rgba(12,24,40,0.26)');
        vg.addColorStop(1, 'transparent');
        ctx.fillStyle = vg;
        ctx.fillRect(-120, H - 120, 240, 120);
      } else if (kind === 'reed_cluster') {
        // 隐藏书库水岸柔焦芦苇剪影（仅贴底缘 80px）
        var rSway = Math.sin((t || 0) * 1.3 + prop.x) * 6;
        ctx.strokeStyle = 'rgba(12,34,44,0.45)';
        ctx.lineWidth = 2.6;
        for (var r = -4; r <= 4; r++) {
          var rx = r * 14;
          var rh = 62 + (Math.abs(r) % 3) * 20;
          ctx.beginPath();
          ctx.moveTo(rx, H + 8);
          ctx.quadraticCurveTo(rx + rSway * 0.5, H - rh * 0.5, rx + rSway, H - rh);
          ctx.stroke();
        }
      }
      ctx.restore();
    }

    // 3. 近景遮挡前景层（1.28x 视差 + 主角经过时平滑过渡至 alpha: 0.42 + 暖金散景光斑 Bokeh）
    function renderForegroundLayer(ctx, zoneId, camX, heroWorldX, scale, W, H, t, dt) {
      var w = W || 1280, h = H || 720;
      var sc = scale || 1;
      var stepDt = clamp(dt || 0.016, 0.001, 0.06);
      var smoothK = 1 - Math.exp(-10 * stepDt);
      var props = getPropsForZone(zoneId);
      var heroScreenX = typeof heroWorldX === 'number' ? (heroWorldX - (camX || 0)) * sc : -9999;
      var report = [];

      for (var i = 0; i < props.length; i++) {
        var prop = props[i];
        // 1.28x 视差映射：前景比主舞台移动快 28%
        var screenX = (prop.x - (camX || 0) * FG_SPEED) * sc;
        var occluded = Math.abs(heroScreenX - screenX) < (prop.halfW * sc + 58);
        var targetAlpha = occluded ? OCCLUDED_ALPHA : CLEAR_ALPHA;
        var curAlpha = getAlpha(prop.id);
        curAlpha += (targetAlpha - curAlpha) * smoothK;
        alphaMap[prop.id] = curAlpha;

        report.push({
          id: prop.id,
          kind: prop.kind,
          screenX: screenX,
          occluded: occluded,
          alpha: curAlpha
        });

        if (ctx && screenX > -220 && screenX < w + 220) {
          ctx.save();
          ctx.globalAlpha = curAlpha;
          drawProp(ctx, prop, screenX, h, t);
          ctx.restore();
        }
      }

      // 暖金前景散景光斑（Bokeh，1.28x 视差漂浮，不遮挡视野）
      if (ctx) {
        var now = t || 0;
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        for (var bi = 0; bi < BOKEH_SEEDS.length; bi++) {
          var bk = BOKEH_SEEDS[bi];
          var rawX = bk.u * w * 1.4 - (camX || 0) * (FG_SPEED * 0.45) + Math.sin(now * bk.sp + bi) * 26;
          var bx = ((rawX % (w + 160)) + (w + 160)) % (w + 160) - 80;
          var by = bk.y * h + Math.cos(now * bk.sp * 0.8 + bi) * 14;
          var bg = ctx.createRadialGradient(bx, by, 2, bx, by, bk.r);
          bg.addColorStop(0, bk.tint);
          bg.addColorStop(0.65, bk.tint);
          bg.addColorStop(1, 'transparent');
          ctx.fillStyle = bg;
          ctx.beginPath();
          ctx.arc(bx, by, bk.r, 0, TWO_PI);
          ctx.fill();
        }
        ctx.restore();
      }

      return report;
    }

    function resetAlphas() {
      alphaMap = {};
    }

    return {
      FAR_SPEED: FAR_SPEED,
      MIDFAR_SPEED: MIDFAR_SPEED,
      FG_SPEED: FG_SPEED,
      OCCLUDED_ALPHA: OCCLUDED_ALPHA,
      CLEAR_ALPHA: CLEAR_ALPHA,
      ZONE_PROPS: ZONE_PROPS,
      getPropsForZone: getPropsForZone,
      getAlpha: getAlpha,
      resetAlphas: resetAlphas,
      renderFarLayer: renderFarLayer,
      renderMidFarLayer: renderMidFarLayer,
      renderForegroundLayer: renderForegroundLayer
    };
  }

  var api = {
    createParallaxDecor: createParallaxDecor,
    ZONE_PROPS: ZONE_PROPS,
    FAR_SPEED: FAR_SPEED,
    MIDFAR_SPEED: MIDFAR_SPEED,
    FG_SPEED: FG_SPEED,
    OCCLUDED_ALPHA: OCCLUDED_ALPHA
  };

  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) {
    root.createParallaxDecor = createParallaxDecor;
    root.ParallaxDecor = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
