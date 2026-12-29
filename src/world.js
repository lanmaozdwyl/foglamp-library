// 《雾灯图书馆》v1.0 6大连通区域 2.5D 箱庭画布渲染引擎
// 融合《另一个伊甸》起伏地形 / 前后双层纵深 / 四层前景半透视差 / 三人小队跟随 / FEAR 巡游气场
// 以及《杀戮尖塔 1/2》多敌人前后排站位 / 六段式动作级打击 / 破甲晶盾碎裂 / 终焉墨刃处决 / 40ms 黑金闪帧
function createWorldRenderer(canvas, imgs, rigAnim, audioHook) {
  'use strict';
  var ctx = canvas.getContext('2d', { alpha: false });
  var W = 1280, H = 720;

  var makeCanvas = function (w, h) {
    var c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    return c;
  };

  var Side = window.Side;
  var Companions = window.Companions;
  var NaturalNav = window.NaturalNav;
  var keeperRenderer = (Side && imgs.keeper) ? Side.renderer(imgs.keeper, makeCanvas) : null;
  var parallax = (typeof window.createParallaxDecor === 'function') ? window.createParallaxDecor() : null;
  var organicFx = (typeof window.createExploreOrganicFx === 'function') ? window.createExploreOrganicFx() : null;
  var vfx = (typeof window.createCombatVfxV2 === 'function')
    ? window.createCombatVfxV2({ width: W, height: H, onAudio: audioHook })
    : null;

  var heroRig = Side ? Side.initial(1) : null;
  var compRigs = {
    lantern: Side ? Side.initial(-1) : null,
    painter: Side ? Side.initial(-1) : null,
    clockmaker: Side ? Side.initial(-1) : null
  };
  var trainRigs = {
    lantern: Side ? Side.initial(1) : null,
    painter: Side ? Side.initial(1) : null,
    clockmaker: Side ? Side.initial(1) : null
  };
  var battleHeroRig = Side ? Side.initial(1) : null;
  var battleVcRig = Side ? Side.initial(1) : null;
  var coverHeroRig = Side ? Side.initial(-1) : null;
  var cineRigs = {
    lantern: Side ? Side.initial(1) : null,
    painter: Side ? Side.initial(-1) : null,
    clockmaker: Side ? Side.initial(-1) : null
  };

  var smoothCamX = null;
  var camLead = 0;
  var lastZoneKey = '';
  var wasSprinting = false;
  var dustPuffs = [];
  var puffTimer = 0;

  // 离屏纯白轮廓闪白画布（source-atop）
  var flashCanvas = makeCanvas(360, 360);
  var flashCtx = flashCanvas.getContext('2d');

  // 1~3 名敌人的精灵层受击闪白与位移同步器
  var enemyAnim = [
    { flash: 0, recoil: 0, lunge: 0, windup: 0 },
    { flash: 0, recoil: 0, lunge: 0, windup: 0 },
    { flash: 0, recoil: 0, lunge: 0, windup: 0 }
  ];
  var astrolabeTimer = 0;

  var battleHover = {
    active: false,
    slot: -1,
    x: 0,
    y: 0,
    isAttack: true,
    isLegendary: false,
    targetIndex: 0,
    lethal: false,
    lethalFlags: [false, false, false]
  };

  function setBattleHover(slot, x, y, isAttack, isLegendary, targetIndex, lethal, lethalFlags) {
    if (typeof slot !== 'number' || slot < 0) {
      battleHover.active = false;
      battleHover.slot = -1;
      return;
    }
    battleHover.active = true;
    battleHover.slot = slot;
    battleHover.x = x || 0;
    battleHover.y = y || 0;
    battleHover.isAttack = isAttack !== false;
    battleHover.isLegendary = !!isLegendary;
    battleHover.targetIndex = typeof targetIndex === 'number' ? targetIndex : 0;
    battleHover.lethal = !!lethal;
    battleHover.lethalFlags = Array.isArray(lethalFlags) ? lethalFlags : [false, false, false];
  }

  function triggerEnemyWindup() {
    for (var i = 0; i < 3; i++) enemyAnim[i].windup = 0.22;
  }

  function resetBattleFx() {
    if (vfx) vfx.reset();
    for (var i = 0; i < 3; i++) {
      enemyAnim[i].flash = 0;
      enemyAnim[i].recoil = 0;
      enemyAnim[i].lunge = 0;
      enemyAnim[i].windup = 0;
    }
    astrolabeTimer = 0;
    battleHover.active = false;
    battleHover.slot = -1;
  }

  // 接收 C 组引擎产出的结构化 BattleFxEvent[] 序列并驱动 A 组六段式打击引擎 + 精灵闪白
  function triggerBattleEvents(events, extra) {
    extra = extra || {};
    if (!Array.isArray(events) || !events.length) return;
    if (vfx && typeof extra.enemyCount === 'number') vfx.setEnemyCount(extra.enemyCount);
    for (var i = 0; i < events.length; i++) {
      var ev = events[i];
      if (!ev) continue;
      var enriched = {
        type: ev.type,
        actor: ev.actor,
        roleId: ev.toRole || extra.roleId || 'lantern',
        targetIndex: typeof ev.targetIndex === 'number' ? ev.targetIndex : 0,
        weaponStyle: ev.weaponStyle,
        hits: ev.hits,
        hitstopMs: ev.hitstopMs,
        impactFrame: ev.impactFrame,
        cardX: extra.cardX,
        cardY: extra.cardY,
        fromRole: ev.fromRole,
        toRole: ev.toRole,
        vcName: ev.vcName,
        oilId: ev.oilId,
        oilName: ev.oilName
      };
      if (vfx) vfx.trigger(enriched);

      if (ev.type === 'resonance_burst') {
        astrolabeTimer = 1.05;
        for (var ri = 0; ri < 3; ri++) {
          enemyAnim[ri].flash = 0.34;
          enemyAnim[ri].recoil = 48;
        }
      } else if (ev.type === 'attack_hit') {
        var isEnemyActor = String(ev.actor || '').indexOf('enemy_') === 0;
        if (isEnemyActor) {
          var actorIdx = parseInt(String(ev.actor).split('_')[1], 10) || 0;
          if (actorIdx >= 0 && actorIdx < 3) {
            enemyAnim[actorIdx].windup = 0;
            enemyAnim[actorIdx].lunge = -128;
          }
        } else {
          if (ev.targetIndex === -1) {
            for (var ai = 0; ai < 3; ai++) {
              enemyAnim[ai].flash = 0.28;
              enemyAnim[ai].recoil = 36;
            }
          } else if (ev.targetIndex >= 0 && ev.targetIndex < 3) {
            enemyAnim[ev.targetIndex].flash = ev.impactFrame ? 0.34 : 0.24;
            enemyAnim[ev.targetIndex].recoil = ev.impactFrame ? 46 : 30;
          }
        }
      } else if (ev.type === 'doom_execute' || ev.type === 'break_stun') {
        var ti = ev.targetIndex < 0 ? 0 : ev.targetIndex;
        if (ti >= 0 && ti < 3) {
          enemyAnim[ti].flash = 0.38;
          enemyAnim[ti].recoil = 52;
        }
      }
    }
  }

  var motes = [];
  for (var i = 0; i < 36; i++) {
    motes.push({
      x: (i * 197.3) % 1600,
      y: 60 + ((i * 113.7) % 560),
      r: 1.3 + (i % 4) * 0.75,
      sp: 7 + (i % 5) * 3.5,
      ph: i * 0.71
    });
  }

  var ZONES = {
    hall: {
      id: 'hall', name: '夜班大厅与还书口', sub: '馆内玄关 · 序幕与藏书架',
      worldW: 1774, worldH: 887, viewH: 648, minX: 120, maxX: 1640, groundY: 780,
      heroScale: 0.63, bg: 'hall_night', bgAlt: 'return_slot',
      music: 'street', thumb: 'hall_night',
      lamps: [[290, 410], [888, 390], [1075, 420]]
    },
    street: {
      id: 'street', name: '雾灯钟楼长街', sub: '三夜主城 · 书摊 / 钟楼 / 工坊',
      worldW: 1774, worldH: 887, viewH: 632, minX: 96, maxX: 1680, groundY: 769,
      heroScale: 0.61, bg: 'night', bgDawn: 'dawn', bgDay: 'street_day',
      music: 'street', thumb: 'night',
      lamps: [[333, 391], [877, 412], [1498, 450], [687, 420], [90, 405], [1587, 307]]
    },
    corridor: {
      id: 'corridor', name: '旧书长廊', sub: '馆内长廊 · 鲸窗 / 还书车 / 笔迹 / 钟楼深处',
      worldW: 1600, worldH: 900, viewH: 680, minX: 116, maxX: 1484, groundY: 794,
      heroScale: 0.61, bg: 'corridor_walk', bgDeep: 'corridor_deep',
      music: 'corridor', thumb: 'corridor_walk',
      lamps: [[245, 410], [620, 250], [1090, 360], [1420, 260]]
    },
    vault: {
      id: 'vault', name: '隐藏书库 · 纸码头', sub: '七盏灯往水里走 · 英文封印箱 #1',
      worldW: 1520, worldH: 855, viewH: 675, minX: 136, maxX: 1384, groundY: 774,
      heroScale: 0.63, bg: 'hidden_vault_pier',
      music: 'reunion', thumb: 'hidden_vault_pier',
      lamps: [[210, 430], [760, 460], [1280, 480]]
    },
    bridge: {
      id: 'bridge', name: '余烬桥头与工坊', sub: '第二夜 · 石拱桥 / 铜管敲门 / 披风试衣室',
      worldW: 1600, worldH: 900, viewH: 676, minX: 116, maxX: 1484, groundY: 794,
      heroScale: 0.63, bg: 'bridge_night', bgIndoor: 'workshop_interior',
      music: 'corridor', thumb: 'bridge_night',
      lamps: [[480, 440], [1160, 460], [1420, 480]]
    },
    bookbinder: {
      id: 'bookbinder', name: '街尾装订铺与钟盘背面', sub: '第三夜 · 三根带子 / 前任守灯人',
      worldW: 1600, worldH: 900, viewH: 676, minX: 116, maxX: 1484, groundY: 788,
      heroScale: 0.63, bg: 'bookbinder_night3', bgBack: 'clock_back_former',
      music: 'reunion', thumb: 'bookbinder_night3',
      lamps: [[465, 445], [820, 510], [1390, 420]]
    }
  };

  var MAP_THEMES = {
    hall_entry: { bg: 'hall_night', zone: 'hall', outdoor: false, music: 'street', tint: '' },
    hall_annex: { bg: 'return_slot', zone: 'hall', outdoor: false, music: 'street', tint: 'rgba(12,24,44,0.12)' },
    street_west: { bg: 'night', zone: 'street', outdoor: true, music: 'street', tint: '' },
    street_east: { bg: 'night', zone: 'street', outdoor: true, music: 'street', tint: 'rgba(18,22,42,0.12)' },
    clocktower_plaza: { bg: 'night', zone: 'street', outdoor: true, music: 'street', tint: 'rgba(10,20,40,0.16)' },
    corridor_front: { bg: 'corridor_walk', zone: 'corridor', outdoor: false, music: 'corridor', tint: '' },
    corridor_mid: { bg: 'corridor_walk', zone: 'corridor', outdoor: false, music: 'corridor', tint: 'rgba(12,28,50,0.16)' },
    corridor_deep: { bg: 'corridor_deep', zone: 'corridor', outdoor: false, music: 'corridor', tint: '' },
    vault_gallery: { bg: 'hidden_vault_pier', zone: 'vault', outdoor: false, music: 'reunion', tint: 'rgba(10,28,52,0.18)' },
    vault_pier: { bg: 'hidden_vault_pier', zone: 'vault', outdoor: false, music: 'reunion', tint: '' },
    binder_shop: { bg: 'bookbinder_night3', zone: 'bookbinder', outdoor: true, music: 'reunion', tint: '' },
    binder_attic: { bg: 'bookbinder_night3', zone: 'bookbinder', outdoor: false, music: 'reunion', tint: 'rgba(28,16,42,0.22)' },
    clock_back: { bg: 'clock_back_former', zone: 'bookbinder', outdoor: false, music: 'reunion', tint: '' },
    bridge_upper: { bg: 'bridge_night', zone: 'bridge', outdoor: true, music: 'corridor', tint: '' },
    bridge_under: { bg: 'bridge_night', zone: 'bridge', outdoor: true, music: 'corridor', tint: 'rgba(8,36,56,0.28)' },
    workshop_indoor: { bg: 'workshop_interior', zone: 'bridge', outdoor: false, music: 'corridor', tint: '' },
    river_flat: { bg: 'bridge_night', zone: 'bridge', outdoor: true, music: 'corridor', tint: 'rgba(12,48,66,0.26)' },
    river_culvert: { bg: 'bridge_night', zone: 'bridge', outdoor: false, music: 'corridor', tint: 'rgba(6,24,44,0.34)' },
    highland_path: { bg: 'night', zone: 'street', outdoor: true, music: 'corridor', tint: 'rgba(18,36,68,0.24)' },
    highland_gate: { bg: 'night', zone: 'bookbinder', outdoor: true, music: 'corridor', tint: 'rgba(20,38,76,0.28)' },
    highland_ridge: { bg: 'dawn', zone: 'street', outdoor: true, music: 'reunion', tint: 'rgba(22,38,68,0.32)' },
    highland_shrine: { bg: 'dawn', zone: 'bookbinder', outdoor: true, music: 'reunion', tint: 'rgba(44,30,22,0.20)' },
    lighthouse_stair: { bg: 'clock_back_former', zone: 'corridor', outdoor: false, music: 'corridor', tint: 'rgba(12,26,52,0.20)' },
    lighthouse_top: { bg: 'hidden_vault_pier', zone: 'vault', outdoor: true, music: 'reunion', tint: 'rgba(28,36,52,0.12)', beacon: true },
    wharf_yard: { bg: 'bridge_night', zone: 'bridge', outdoor: true, music: 'street', tint: 'rgba(38,24,14,0.18)' },
    wharf_loft: { bg: 'workshop_interior', zone: 'bridge', outdoor: false, music: 'street', tint: 'rgba(16,24,42,0.20)' },
    corridor_of_light: { bg: 'corridor_deep', zone: 'corridor', outdoor: false, music: 'reunion', tint: 'rgba(54,40,12,0.16)' },
    algae_canal: { bg: 'hidden_vault_pier', zone: 'vault', outdoor: true, music: 'reunion', tint: 'rgba(6,52,58,0.28)' },
    algae_grotto: { bg: 'hidden_vault_pier', zone: 'vault', outdoor: false, music: 'reunion', tint: 'rgba(4,42,58,0.36)' }
  };

  function getMapTheme(mapId, timeOfDay) {
    var base = MAP_THEMES[mapId] || MAP_THEMES.street_west;
    var bg = base.bg;
    if (mapId === 'street_west' || mapId === 'street_east' || mapId === 'clocktower_plaza') {
      if (timeOfDay === 'dawn') bg = 'dawn';
      else if (timeOfDay === 'day') bg = 'street_day';
    }
    return { bg: bg, zone: base.zone, outdoor: base.outdoor, music: base.music, tint: base.tint, beacon: !!base.beacon };
  }

  function routeYInterp(route, wx) {
    var pts = route && route.groundPoints;
    if (!pts || !pts.length) return 780;
    if (pts.length === 1 || wx <= pts[0][0]) return pts[0][1];
    if (wx >= pts[pts.length - 1][0]) return pts[pts.length - 1][1];
    for (var i = 0; i < pts.length - 1; i++) {
      var a = pts[i], b = pts[i + 1];
      if (wx >= a[0] && wx <= b[0]) {
        if (b[0] === a[0]) return b[1];
        return a[1] + ((wx - a[0]) / (b[0] - a[0])) * (b[1] - a[1]);
      }
    }
    return pts[pts.length - 1][1];
  }

  function getZone(id) {
    if (ZONES[id]) return ZONES[id];
    var alias = id === 'binder' ? 'bookbinder' : (id === 'riverside' || id === 'wharf' ? 'bridge' : (id === 'waterway' ? 'vault' : (id === 'trial' ? 'corridor' : 'street')));
    return ZONES[alias] || ZONES.street;
  }

  function setViewport(vw, vh) {
    W = Math.max(1280, Math.round(vw || 1280));
    H = Math.max(720, Math.round(vh || 720));
    if (canvas.width !== W || canvas.height !== H) {
      canvas.width = W;
      canvas.height = H;
    }
    if (vfx) vfx.setViewport(W, H);
  }

  function resetCamera() {
    if (window.RiverCompanion) window.RiverCompanion.reset();
    smoothCamX = null;
    camLead = 0;
    dustPuffs = [];
    wasSprinting = false;
    if (parallax) parallax.resetAlphas();
  }

  function blob(x, y, rx, ry, color) {
    if (rx <= 0 || ry <= 0) return;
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

  function star(x, y, r, ink) {
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = ink || '#fff3b7';
    ctx.beginPath();
    ctx.moveTo(0, -r);
    ctx.quadraticCurveTo(r * 0.09, -r * 0.06, r * 0.79, 0);
    ctx.quadraticCurveTo(0.08 * r, 0.1 * r, 0, r);
    ctx.quadraticCurveTo(-0.08 * r, 0.1 * r, -r * 0.79, 0);
    ctx.quadraticCurveTo(-0.08 * r, -0.08 * r, 0, -r);
    ctx.fill();
    ctx.restore();
  }

  function drawCoverImage(img, ox, oy, tw, th) {
    if (!img || !img.naturalWidth) return;
    var ir = img.naturalWidth / img.naturalHeight;
    var tr = tw / th;
    var sx = 0, sy = 0, sw = img.naturalWidth, sh = img.naturalHeight;
    if (ir > tr) {
      sw = img.naturalHeight * tr;
      sx = (img.naturalWidth - sw) * 0.5;
    } else {
      sh = img.naturalWidth / tr;
      sy = (img.naturalHeight - sh) * 0.5;
    }
    ctx.drawImage(img, sx, sy, sw, sh, ox, oy, tw, th);
  }

  function drawLanternRig(rigState, x, y, z, wearingCloak, gear) {
    if (!Side || !keeperRenderer) return;
    var p = Side.pose(rigState);
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(z, z);
    var light = p.light;
    blob(0, 4, 114, 14, 'rgba(5,8,25,0.78)');
    blob(light[0], 4, 124, 18, 'rgba(255,173,78,0.44)');
    for (var fi = 0; fi < p.feet.length; fi++) {
      var ft = p.feet[fi];
      blob(ft.sole[0], 2, 34 + ft.sole[1], 7, ft.planted ? 'rgba(20,12,26,0.84)' : 'rgba(18,12,30,0.40)');
    }
    blob(light[0], light[1], 112, 114, 'rgba(249,153,36,0.48)');
    if (gear) window.RiverCompanion.ornament(ctx,p,rigState,gear,true);
    keeperRenderer(ctx, p, !!wearingCloak && !(gear && gear.cloak === 'cloak_reed_snow'));
    if (gear) window.RiverCompanion.ornament(ctx,p,rigState,gear,false);
    ctx.globalCompositeOperation = 'lighter';
    blob(light[0], light[1], 46, 48, 'rgba(246,172,67,0.46)');
    blob(light[0], light[1], 18, 19, 'rgba(255,205,99,0.54)');
    ctx.restore();
  }

  function drawCompanionRig(roleId, rigState, x, y, z, wearingCloak, gear) {
    if (!Side || !Companions || !rigAnim || !rigAnim.rig) return;
    var id = roleId === 'painter' ? 1 : 2;
    var key = id === 1 ? 'painter' : 'clock';
    var img = imgs[key];
    if (!img || !img.complete || !img.naturalWidth) return;
    if (wearingCloak && (!imgs.keeper || !imgs.keeper.complete || !imgs.keeper.naturalWidth)) wearingCloak = false;
    var p = Companions.pose(id, rigState, Side.soles(rigState), false);
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(z, z);
    blob(0, 3, 106, 15, 'rgba(10,7,24,0.74)');
    for (var fi = 0; fi < p.feet.length; fi++) {
      var ft = p.feet[fi];
      blob(p.mirror * ft.sole[0], 2, 32 + ft.sole[1], 6, ft.planted ? 'rgba(18,12,26,0.84)' : 'rgba(16,12,30,0.38)');
    }
    if (gear) window.RiverCompanion.ornament(ctx,p,rigState,gear,true);
    Companions.draw(ctx, img, imgs.keeper, rigAnim.rig[key], p, !!wearingCloak && !(gear && gear.cloak === 'cloak_reed_snow'));
    if (gear) window.RiverCompanion.ornament(ctx,p,rigState,gear,false);
    ctx.restore();
  }

  function drawHeroRig(roleId, rigState, x, y, z, wearingCloak, gear) {
    if (roleId === 'lantern') drawLanternRig(rigState, x, y, z, wearingCloak, gear);
    else drawCompanionRig(roleId, rigState, x, y, z, wearingCloak, gear);
  }

  function drawChildRig(x, y, z, clip, t) {
    if (!rigAnim || !rigAnim.kid) return;
    var frames = rigAnim.kid[clip] || rigAnim.kid.idle;
    if (!frames || !frames.length) return;
    var f = frames[Math.floor(t * 15) % frames.length];
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(z, z);
    blob(0, 2, 114, 17, 'rgba(12,10,28,0.78)');
    for (var i = 0; i < f.length; i++) {
      var item = f[i];
      var id = item[0];
      ctx.save();
      ctx.transform(item[1], item[2], item[3], item[4], item[5], item[6]);
      if (id < 0) {
        ctx.fillStyle = '#24345c';
        ctx.beginPath();
        ctx.arc(0, 0, 1, 0, Math.PI * 2);
        ctx.fill();
      } else {
        var blinkId = (id >= 6 && id <= 10 && id % 2 === 0 && (t % 4.62) < 0.095) ? (id + 1) : id;
        var a = imgs['kid' + blinkId];
        if (a && a.naturalWidth) {
          var sw = id < 12 ? 621 : (Number(a.getAttribute('data-sw')) || a.naturalWidth);
          var sh = id < 12 ? 600 : (Number(a.getAttribute('data-sh')) || a.naturalHeight);
          ctx.drawImage(a, 0, 0, sw, sh);
        }
      }
      ctx.restore();
    }
    ctx.restore();
  }

  function drawMothParts(g, x, y, z, t, withGlow) {
    if (!imgs.moth || !imgs.moth.naturalWidth) return;
    var wing = Math.sin(t * 7.7), fold = 0.8 + 0.2 * Math.cos(t * 7.7);
    g.save();
    g.translate(x, y - 125 * z + 10 * Math.sin(t * 2.1));
    g.rotate(0.046 * Math.sin(t * 3));
    g.scale(z, z);
    if (withGlow && g === ctx) blob(0, -12, 128, 118, 'rgba(120,252,250,0.45)');
    var px = [-138, -114, -145, -105, -128, -128];
    var py = [-79, -79, -142, -142, -112, -84];
    for (var j = 0; j < 6; j++) {
      g.save();
      if (j < 4) {
        var s = j % 2 === 0 ? -1 : 1;
        g.rotate(s * (j < 2 ? 0.095 * Math.cos(t * 7.7) : 0.185 * wing));
        g.scale(fold, 1);
      }
      g.drawImage(imgs.moth, (j % 3) * 512, Math.floor(j / 3) * 512, 512, 512, px[j], py[j], 256, 256);
      g.restore();
    }
    g.restore();
  }

  function drawMothRig(x, y, z, t) {
    drawMothParts(ctx, x, y, z, t, true);
  }

  // 新增手绘敌人：护卫残页（escort_page）与 迷雾灯灵（fog_wisp），均支持离屏纯白闪白
  function drawEscortPageUnit(g, x, y, z, t, whiteOnly) {
    var hover = Math.sin(t * 3.4) * 8;
    var flap = Math.sin(t * 5.6) * 0.22;
    g.save();
    g.translate(x, y - 108 * z + hover);
    g.scale(z, z);
    if (!whiteOnly && g === ctx) blob(0, 8, 74, 82, 'rgba(255,214,132,0.28)');
    for (var side = -1; side <= 1; side += 2) {
      g.save();
      g.scale(side, 1);
      g.rotate(flap);
      g.fillStyle = whiteOnly ? '#fffbe8' : '#efe1c2';
      g.strokeStyle = whiteOnly ? '#fffbe8' : '#c89b4b';
      g.lineWidth = 2.6;
      g.beginPath();
      g.moveTo(4, -36);
      g.quadraticCurveTo(54, -56, 62, -10);
      g.quadraticCurveTo(48, 36, 6, 44);
      g.closePath();
      g.fill();
      g.stroke();
      if (!whiteOnly) {
        g.strokeStyle = 'rgba(72,46,24,0.55)';
        g.lineWidth = 1.6;
        for (var ln = -18; ln <= 22; ln += 13) {
          g.beginPath();
          g.moveTo(14, ln);
          g.lineTo(44, ln - 4);
          g.stroke();
        }
      }
      g.restore();
    }
    // 中央烫金书脊盾核与独眼符文
    g.fillStyle = whiteOnly ? '#fffbe8' : '#263a62';
    g.strokeStyle = whiteOnly ? '#fffbe8' : '#ffe294';
    g.lineWidth = 2.8;
    g.beginPath();
    g.moveTo(0, -56);
    g.lineTo(18, -14);
    g.lineTo(0, 56);
    g.lineTo(-18, -14);
    g.closePath();
    g.fill();
    g.stroke();
    if (!whiteOnly) {
      g.fillStyle = '#79e4ff';
      g.beginPath();
      g.arc(0, -14, 7, 0, Math.PI * 2);
      g.fill();
    }
    g.restore();
  }

  function drawFogWispUnit(g, x, y, z, t, whiteOnly) {
    var hover = Math.sin(t * 2.9 + 1.2) * 10;
    g.save();
    g.translate(x, y - 118 * z + hover);
    g.scale(z, z);
    if (!whiteOnly && g === ctx) blob(0, 0, 88, 96, 'rgba(138,196,255,0.34)');
    // 飘曳雾纱尾带
    for (var rb = -1; rb <= 1; rb++) {
      var sw = Math.sin(t * 4.2 + rb) * 14;
      g.strokeStyle = whiteOnly ? '#fffbe8' : (rb === 0 ? '#9be8ff' : 'rgba(168,142,245,0.72)');
      g.lineWidth = rb === 0 ? 8 : 5;
      g.lineCap = 'round';
      g.beginPath();
      g.moveTo(rb * 16, 22);
      g.quadraticCurveTo(rb * 24 + sw, 56, rb * 18 - sw * 0.6, 88);
      g.stroke();
    }
    // 古铜破损提灯罩与幽蓝灵火核
    g.fillStyle = whiteOnly ? '#fffbe8' : '#18263e';
    g.strokeStyle = whiteOnly ? '#fffbe8' : '#a8dcff';
    g.lineWidth = 2.8;
    g.beginPath();
    g.moveTo(-26, -30);
    g.lineTo(0, -56);
    g.lineTo(26, -30);
    g.lineTo(20, 26);
    g.lineTo(-20, 26);
    g.closePath();
    g.fill();
    g.stroke();
    if (!whiteOnly) {
      g.fillStyle = '#aef6ff';
      g.beginPath();
      g.arc(0, -4, 15 + Math.sin(t * 6) * 2.5, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#ffffff';
      g.beginPath();
      g.arc(0, -4, 7, 0, Math.PI * 2);
      g.fill();
    }
    g.restore();
  }

  // 《另一个伊甸》实景接地门廊与无痕隐藏路环境叙事线索（零半空突兀发光球！）
  function drawNaturalLandmark(npc, x, groundY, zScale, t) {
    ctx.save();
    ctx.translate(x, groundY);
    var pulse = 0.75 + 0.25 * Math.sin(t * 2.8 + x * 0.015);

    if (npc.secretCue) {
      // 隐藏小径无痕环境线索：微光书架裂缝 + 引路纸蛾 / 窄巷暖阶灯影 / 河滩麻绳 / 阁楼红丝带
      var cue = npc.secretCue;
      if (cue === 'moth_crack') {
        blob(0, -76 * zScale, 28 * zScale, 86 * zScale, 'rgba(134,232,255,' + (0.28 * pulse).toFixed(3) + ')');
        ctx.strokeStyle = 'rgba(196,246,255,' + (0.55 * pulse).toFixed(3) + ')';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(-3, -138 * zScale);
        ctx.quadraticCurveTo(5, -72 * zScale, -2, -6 * zScale);
        ctx.stroke();
        // 翩翩引路小纸蛾
        var mx = Math.sin(t * 3.2) * 14 * zScale;
        var my = -96 * zScale + Math.cos(t * 4.4) * 10 * zScale;
        star(mx, my, 8 * zScale, '#c8fbff');
      } else if (cue === 'red_ribbon_ladder') {
        var sway = Math.sin(t * 2.2) * 7 * zScale;
        blob(0, -88 * zScale, 40 * zScale, 68 * zScale, 'rgba(255,196,120,' + (0.24 * pulse).toFixed(3) + ')');
        ctx.strokeStyle = '#e05a58';
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        ctx.moveTo(0, -155 * zScale);
        ctx.quadraticCurveTo(sway, -105 * zScale, -sway * 0.6, -58 * zScale);
        ctx.stroke();
      } else {
        // 石阶暖灯滴光或桥侧下行绳阶反光
        for (var st = 0; st < 3; st++) {
          blob((st - 1) * 14 * zScale, (-12 - st * 18) * zScale, 26 * zScale, 7 * zScale, 'rgba(255,212,126,' + (0.30 * pulse).toFixed(3) + ')');
        }
        star(0, -64 * zScale + Math.sin(t * 2.4) * 3, 7 * zScale, '#ffe9a8');
      }
      ctx.restore();
      return;
    }

    if (npc.kind === 'portal') {
      if (organicFx) {
        organicFx.drawOrganicPortalGlow(ctx, 0, 0, zScale, t, npc.doorKind || npc.kind);
      } else {
        blob(0, 2, 62 * zScale, 12 * zScale, 'rgba(255,212,124,' + (0.34 * pulse).toFixed(3) + ')');
        star(0, -48 * zScale, 7.5 * zScale, '#fff3c4');
      }
      ctx.restore();
      return;
    }

    // 线索微光点（书页星芒贴合桌面/地面高度）
    blob(0, -42 * zScale, 34 * zScale, 34 * zScale, 'rgba(197,166,245,' + (0.30 * pulse).toFixed(3) + ')');
    blob(0, 2, 38 * zScale, 8 * zScale, 'rgba(197,166,245,' + (0.24 * pulse).toFixed(3) + ')');
    star(0, -42 * zScale + Math.sin(t * 2.5) * 3, 8.5 * zScale, '#f0e2ff');
    ctx.restore();
  }

  function drawNpcEntity(npc, x, groundY, zScale, t, dt, heroX) {
    if(npc.sprite==='shadow_booth') {
      window.FogShadowBooth.paint(ctx,x,groundY,zScale,t,npc.show);
      return;
    }
    if(npc.sprite==='river_stall') {
      window.RiverCompanion.stall(ctx,x,groundY,zScale,npc.quiet?0:t,npc.river,npc.mail);
      return;
    }
    var bob = Math.sin(t * 2.1 + x * 0.01) * 1.6;
    if (npc.isFear || npc.isRoaming) {
      // 可见巡逻怪与《另一个伊甸》FEAR 高危精英压迫气场
      if (npc.isFear) {
        var fp = 0.55 + 0.45 * Math.sin(t * 4.5);
        var aggroR = (npc.aggroRadius || 88) * 0.72;
        blob(x, groundY + 3, aggroR, 16 * zScale, 'rgba(220,38,64,' + (0.26 + fp * 0.16).toFixed(3) + ')');
        ctx.save();
        ctx.translate(x, groundY + 3);
        ctx.scale(1, 0.22);
        ctx.rotate(t * 0.9);
        ctx.strokeStyle = npc.state === 'chase' || npc.state === 'alert' ? '#ff4d5e' : 'rgba(255,96,116,0.72)';
        ctx.lineWidth = 3;
        ctx.setLineDash([14, 9]);
        ctx.beginPath();
        ctx.arc(0, 0, aggroR, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
        blob(x, groundY - 110 * zScale, 86 * zScale, 112 * zScale, 'rgba(168,32,78,' + (0.24 + fp * 0.14).toFixed(3) + ')');
      }
      ctx.save();
      if (npc.dir < 0) {
        ctx.translate(x, 0);
        ctx.scale(-1, 1);
        ctx.translate(-x, 0);
      }
      var fearSpriteKey = null;
      if (npc.isFear) {
        if (npc.id === 'fear_bridge_sentinel' || npc.sprite === 'fear_tidelock_hound') fearSpriteKey = 'fear_tidelock_hound';
        else if (npc.id === 'fear_corridor_warden' || npc.id === 'fear_clock_phantom' || npc.sprite === 'fear_archive_specter') fearSpriteKey = 'fear_archive_specter';
      }
      if (window.FogTideArt.draw(ctx, npc.sprite, x, groundY, zScale * (npc.isFear ? 1.08 : .88), t, 0, false)) {
        ctx.restore(); return;
      }
      if (fearSpriteKey && imgs[fearSpriteKey] && imgs[fearSpriteKey].naturalWidth) {
        var fImg = imgs[fearSpriteKey];
        var fh = (fearSpriteKey === 'fear_tidelock_hound' ? 236 : 272) * zScale;
        var fw = fh * (fImg.naturalWidth / fImg.naturalHeight);
        blob(x, groundY + 4, 78 * zScale, 12 * zScale, 'rgba(6,10,24,0.76)');
        ctx.drawImage(fImg, x - fw * 0.5, groundY - fh * 0.95 + bob, fw, fh);
      } else if (npc.sprite === 'moth' || npc.sprite === 'ink_moth' || npc.sprite === 'mist_wick_moth') {
        blob(x, groundY + 3, 60 * zScale, 10 * zScale, 'rgba(6,10,24,0.68)');
        drawMothRig(x, groundY, zScale * (npc.isFear ? 1.02 : 0.84), t);
      } else if (npc.sprite === 'fog_wisp' || npc.sprite === 'fog_lantern_wisp' || npc.sprite === 'ink_tide_jelly') {
        if (imgs.fog_wisp && imgs.fog_wisp.naturalWidth) {
          var fwh = 204 * zScale, fww = fwh * (imgs.fog_wisp.naturalWidth / imgs.fog_wisp.naturalHeight);
          blob(x, groundY + 3, 56 * zScale, 9 * zScale, 'rgba(6,10,24,0.62)');
          ctx.drawImage(imgs.fog_wisp, x - fww * 0.5, groundY - fwh * 0.98 + bob * 1.4, fww, fwh);
        } else {
          drawFogWispUnit(ctx, x, groundY, zScale * 0.92, t, false);
        }
      } else if (npc.sprite === 'escort_page' || npc.sprite === 'reed_paper_heron') {
        if (imgs.escort_page && imgs.escort_page.naturalWidth) {
          var eph = 196 * zScale, epw = eph * (imgs.escort_page.naturalWidth / imgs.escort_page.naturalHeight);
          blob(x, groundY + 3, 54 * zScale, 9 * zScale, 'rgba(6,10,24,0.62)');
          ctx.drawImage(imgs.escort_page, x - epw * 0.5, groundY - eph * 0.98 + bob * 1.3, epw, eph);
        } else {
          drawEscortPageUnit(ctx, x, groundY, zScale * 0.92, t, false);
        }
      } else if (npc.sprite === 'boss_bellbeast' && imgs.boss_bellbeast && imgs.boss_bellbeast.naturalWidth) {
        var bbh = 250 * zScale, bbw = bbh * (imgs.boss_bellbeast.naturalWidth / imgs.boss_bellbeast.naturalHeight);
        ctx.drawImage(imgs.boss_bellbeast, x - bbw * 0.5, groundY - bbh * 0.96 + bob, bbw, bbh);
      } else if ((npc.sprite === 'mist_tide_warden' || npc.sprite === 'former_keeper_boss') && imgs.former_keeper_boss && imgs.former_keeper_boss.naturalWidth) {
        var fkh = 278 * zScale, fkw = fkh * (imgs.former_keeper_boss.naturalWidth / imgs.former_keeper_boss.naturalHeight);
        blob(x, groundY + 4, 72 * zScale, 12 * zScale, 'rgba(6,10,24,0.74)');
        ctx.drawImage(imgs.former_keeper_boss, x - fkw * 0.5, groundY - fkh * 0.95 + bob, fkw, fkh);
      } else if ((npc.sprite === 'paper_tide_shadow' || npc.sprite === 'tide_page_crab') && imgs.fear_tidelock_hound && imgs.fear_tidelock_hound.naturalWidth) {
        var thh = 236 * zScale, thw = thh * (imgs.fear_tidelock_hound.naturalWidth / imgs.fear_tidelock_hound.naturalHeight);
        blob(x, groundY + 4, 72 * zScale, 12 * zScale, 'rgba(6,10,24,0.74)');
        ctx.drawImage(imgs.fear_tidelock_hound, x - thw * 0.5, groundY - thh * 0.95 + bob, thw, thh);
      } else if ((npc.sprite === 'lamp_puppet' || npc.sprite === 'rust_lamp_puppet') && imgs.lamp_puppet && imgs.lamp_puppet.naturalWidth) {
        var lph = 262 * zScale, lpw = lph * (imgs.lamp_puppet.naturalWidth / imgs.lamp_puppet.naturalHeight);
        ctx.drawImage(imgs.lamp_puppet, x - lpw * 0.5, groundY - lph * 0.95 + bob, lpw, lph);
      } else if (imgs.paper_sentry && imgs.paper_sentry.naturalWidth) {
        var psh = 268 * zScale, psw = psh * (imgs.paper_sentry.naturalWidth / imgs.paper_sentry.naturalHeight);
        ctx.drawImage(imgs.paper_sentry, x - psw * 0.5, groundY - psh * 0.95 + bob, psw, psh);
      }
      ctx.restore();
      return;
    }

    if (npc.sprite === 'kid') {
      drawChildRig(x, groundY - 4, zScale * 0.56, npc.clip || 'idle', t);
      return;
    }
    if (npc.sprite === 'painter' || npc.sprite === 'clockmaker' || npc.sprite === 'lantern') {
      var cr = compRigs[npc.sprite];
      if (Side && cr) Side.advance(cr, dt, 0, npc.dir || -1, false, 0);
      var overlap = typeof heroX === 'number' && Math.abs(heroX - x) < 76;
      ctx.save();
      ctx.globalAlpha = overlap ? 0.68 : 0.92;
      drawHeroRig(npc.sprite, cr, x, groundY - 16, zScale * 0.86, false);
      ctx.restore();
      return;
    }
    if (npc.sprite === 'moth') {
      blob(x, groundY + 3, 62 * zScale, 10 * zScale, 'rgba(6,10,24,0.68)');
      drawMothRig(x, groundY, zScale * 0.86, t);
      return;
    }
    if (npc.sprite === 'glow') {
      drawNaturalLandmark(npc, x, groundY, zScale, t);
      return;
    }

    ctx.save();
    ctx.translate(x, groundY);
    if ((npc.sprite === 'vendor' || npc.sprite === 'lampmaker') && imgs.npc_street && imgs.npc_street.naturalWidth) {
      var ns = imgs.npc_street, hw = ns.naturalWidth * 0.5, nh = ns.naturalHeight;
      var sx0 = npc.sprite === 'vendor' ? 0 : hw;
      var dh = 270 * zScale, dw = dh * (hw / nh);
      blob(0, 3, 66 * zScale, 11 * zScale, 'rgba(6,10,24,0.72)');
      if (npc.sprite === 'lampmaker') {
        blob(-36 * zScale, -86 * zScale, 72 * zScale, 72 * zScale, 'rgba(255,178,76,' + (0.30 + 0.06 * Math.sin(t * 3.1)) + ')');
      }
      ctx.drawImage(ns, sx0, 0, hw, nh, -dw * 0.5, -dh * 0.95 + bob, dw, dh);
    } else if (npc.sprite === 'apprentice' && imgs.npc_apprentice_full && imgs.npc_apprentice_full.naturalWidth) {
      var af = imgs.npc_apprentice_full, ah = 248 * zScale, aw = ah * (af.naturalWidth / af.naturalHeight);
      blob(0, 3, 64 * zScale, 10 * zScale, 'rgba(6,10,24,0.72)');
      ctx.drawImage(af, -aw * 0.5, -ah * 0.95 + bob, aw, ah);
    } else if (npc.sprite === 'box' && imgs.sealed_box && imgs.sealed_box.naturalWidth) {
      var bx = imgs.sealed_box, bh = 114 * zScale, bw = bh * (bx.naturalWidth / bx.naturalHeight);
      blob(0, 4, 54 * zScale, 9 * zScale, 'rgba(6,10,24,0.72)');
      blob(0, -52 * zScale, 68 * zScale, 68 * zScale, npc.isSecretChest ? 'rgba(255,216,120,0.44)' : 'rgba(197,166,245,0.42)');
      ctx.drawImage(bx, -bw * 0.5, -bh * 0.94 + bob * 0.5, bw, bh);
    } else if (npc.sprite === 'cart' && imgs.cart) {
      blob(0, 4, 68 * zScale, 10 * zScale, 'rgba(6,10,24,0.68)');
      ctx.drawImage(imgs.cart, -64 * zScale, -104 * zScale, 128 * zScale, 104 * zScale);
    } else if (npc.sprite === 'paper_sentry' && imgs.paper_sentry && imgs.paper_sentry.naturalWidth) {
      var ph = 258 * zScale, pw = ph * (imgs.paper_sentry.naturalWidth / imgs.paper_sentry.naturalHeight);
      blob(0, 4, 70 * zScale, 11 * zScale, 'rgba(6,10,24,0.74)');
      ctx.drawImage(imgs.paper_sentry, -pw * 0.5, -ph * 0.95 + bob, pw, ph);
    } else if (npc.sprite === 'lamp_puppet' && imgs.lamp_puppet && imgs.lamp_puppet.naturalWidth) {
      var lh = 258 * zScale, lw = lh * (imgs.lamp_puppet.naturalWidth / imgs.lamp_puppet.naturalHeight);
      blob(0, 4, 72 * zScale, 11 * zScale, 'rgba(6,10,24,0.74)');
      ctx.drawImage(imgs.lamp_puppet, -lw * 0.5, -lh * 0.95 + bob, lw, lh);
    }
    ctx.restore();
  }

  function drawAtmosphere(t, camX, isDay) {
    ctx.save();
    for (var i = 0; i < motes.length; i++) {
      var m = motes[i];
      var px = ((m.x - camX * 0.22 + t * m.sp) % W + W) % W;
      var py = m.y + Math.sin(t * 0.9 + m.ph) * 14;
      var alpha = (isDay ? 0.18 : 0.40) * (0.5 + 0.5 * Math.sin(t * 1.8 + m.ph));
      ctx.fillStyle = 'rgba(255,228,156,' + alpha.toFixed(3) + ')';
      ctx.beginPath();
      ctx.arc(px, py, m.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function resolveSubStage(state) {
    if (state.zone === 'corridor' && state.deepCorridor) return 'deep';
    if (state.zone === 'bridge' && state.indoorWorkshop) return 'indoor';
    if (state.zone === 'bookbinder' && state.atClockBack) return 'clockBack';
    return 'main';
  }

  var smoothCamY = null;

  function renderExploreV3(state, entities, t, dt) {
    var m = state.mapV3;
    var theme = getMapTheme(m.id, state.timeOfDay);
    var ratio = W / H;
    var worldW = Math.max(1280, m.worldW || 1900);
    var allRoutes = [];
    var routeMap = {};
    var gr = Array.isArray(m.groundRoutes) ? m.groundRoutes : [];
    var maxRouteY = 810;
    for (var ri = 0; ri < gr.length; ri++) {
      allRoutes.push(gr[ri]);
      routeMap[gr[ri].id] = gr[ri];
      var gPts = gr[ri].groundPoints || [];
      for (var gi = 0; gi < gPts.length; gi++) if (gPts[gi][1] > maxRouteY) maxRouteY = gPts[gi][1];
    }
    var hps = Array.isArray(m.hiddenPaths) ? m.hiddenPaths : [];
    for (var hi = 0; hi < hps.length; hi++) {
      if (hps[hi].route) {
        allRoutes.push(hps[hi].route);
        routeMap[hps[hi].route.id] = hps[hi].route;
        var hPts = hps[hi].route.groundPoints || [];
        for (var hgi = 0; hgi < hPts.length; hgi++) if (hPts[hgi][1] > maxRouteY) maxRouteY = hPts[hgi][1];
      }
    }
    var worldH = Math.max(900, maxRouteY + 42);
    var viewH = Math.min(668, worldW / ratio);
    var viewW = viewH * ratio;
    var camMax = Math.max(0, worldW - viewW);
    var sprinting = !!(state.sprinting && state.speed > 0.05);
    var targetLead = !state.reduceMotion && state.speed > 0.05 ? state.dir * (sprinting ? 64 : 18) : 0;
    camLead += (targetLead - camLead) * (1 - Math.exp(-4.5 * dt));
    var targetCamX = Math.max(0, Math.min(camMax, state.x + camLead - viewW * 0.48));
    var targetTopY = Math.max(0, Math.min(worldH - viewH, (typeof state.camY === 'number' ? state.camY : 780) - viewH * 0.84));
    if (smoothCamX === null || lastZoneKey !== m.id) {
      smoothCamX = targetCamX;
      smoothCamY = targetTopY;
      camLead = 0;
      lastZoneKey = m.id;
    } else {
      smoothCamX += (targetCamX - smoothCamX) * (1 - Math.exp(-9 * dt));
      smoothCamY += (targetTopY - smoothCamY) * (1 - Math.exp(-8 * dt));
    }
    var camX = Math.max(0, Math.min(camMax, smoothCamX));
    var topY = Math.max(0, Math.min(worldH - viewH, smoothCamY));
    var scale = H / viewH;
    var heroRouteId = state.routeId || 'main';
    var heroRoute = routeMap[heroRouteId] || gr[0] || { id: 'main', level: 1, scale: 0.6, groundPoints: [[0, 780], [worldW, 780]] };
    var heroGroundY = typeof state.y === 'number' ? state.y : routeYInterp(heroRoute, state.x);
    var heroScaleNow = typeof heroRoute.scale === 'number' ? heroRoute.scale : 0.6;
    var getY = function (wx, rid) { return routeYInterp(routeMap[rid] || heroRoute, wx); };
    var getScale = function (rid) { var rt = routeMap[rid]; return (rt && typeof rt.scale === 'number') ? rt.scale : 0.6; };

    if (Side && heroRig) {
      var dx = typeof state.dx === 'number' ? state.dx : 0;
      Side.advance(heroRig, dt, dx * (sprinting ? 0.84 : 0.96), state.speed > 0.05 ? state.dir : 0, false, sprinting ? 1 : 0);
    }
    var partyList = Array.isArray(state.partyMembers) ? state.partyMembers : [];
    for (var pmi = 0; pmi < partyList.length; pmi++) {
      var pm = partyList[pmi];
      var tr = trainRigs[pm.roleId];
      if (Side && tr) {
        var pmMoving = pm.speed > 0.05 && !pm.settled;
        var pmStep = pmMoving ? (pm.dir * (pm.sprinting ? 280 : 150) * dt) : 0;
        Side.advance(tr, dt, pmStep * (pm.sprinting ? 0.84 : 0.96), pmMoving ? pm.dir : 0, false, pm.sprinting ? 1 : 0);
      }
    }

    ctx.fillStyle = '#07121f';
    ctx.fillRect(0, 0, W, H);
    ctx.save();
    ctx.scale(scale, scale);
    ctx.translate(-camX, -topY);

    var bgImg = imgs[theme.bg] || imgs.night;
    if (bgImg && bgImg.naturalWidth) ctx.drawImage(bgImg, 0, 0, worldW, worldH);
    if (theme.tint) {
      ctx.fillStyle = theme.tint;
      ctx.fillRect(camX - 10, topY - 10, viewW + 20, viewH + 20);
    }
    window.FogIsland.paint(ctx, m, camX, topY, viewW, viewH, state.reduceMotion ? 1 : t, getY, state.timeOfDay, state.trialWave);
    if (theme.beacon) {
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      var bx = 900, by = 382;
      var sweep = state.reduceMotion ? 1.29 : Math.sin(t * 0.42) * 1.45;
      ctx.translate(bx, by);
      ctx.rotate(sweep);
      var bGrad = ctx.createLinearGradient(0, 0, 0, 680);
      bGrad.addColorStop(0, 'rgba(255,232,148,0.28)');
      bGrad.addColorStop(1, 'rgba(255,232,148,0)');
      ctx.fillStyle = bGrad;
      ctx.beginPath();
      ctx.moveTo(-28, 0);
      ctx.lineTo(28, 0);
      ctx.lineTo(260, 680);
      ctx.lineTo(-260, 680);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    if (imgs.mist && theme.outdoor) {
      ctx.save();
      ctx.globalAlpha = 0.24;
      ctx.globalCompositeOperation = 'screen';
      ctx.drawImage(imgs.mist, -40 + Math.sin(0.14 * t) * 34, topY - 12, worldW + 120, viewH + 24);
      ctx.restore();
    }

    // 灯光氛围
    var lamps = (m.ambient && Array.isArray(m.ambient.lamps)) ? m.ambient.lamps : [];
    var showCones = !(theme.bg === 'street_day');
    var lampAlpha = showCones ? 0.16 : 0.06;
    for (var li = 0; li < lamps.length; li++) {
      var lpt = lamps[li];
      if (lpt[0] < camX - 180 || lpt[0] > camX + viewW + 180) continue;
      var flick = 0.04 * Math.sin(t * 2.5 + lpt[0]);
      if (showCones) {
        var lgy = routeYInterp(routeMap.main || heroRoute, lpt[0]);
        var cg = ctx.createLinearGradient(lpt[0], lpt[1], lpt[0], lgy + 12);
        cg.addColorStop(0, 'rgba(255,204,108,' + (0.10 + flick * 0.35).toFixed(3) + ')');
        cg.addColorStop(1, 'rgba(255,190,92,0)');
        ctx.fillStyle = cg;
        ctx.beginPath();
        ctx.moveTo(lpt[0] - 20, lpt[1] + 6);
        ctx.lineTo(lpt[0] + 20, lpt[1] + 6);
        ctx.lineTo(lpt[0] + 92, lgy + 12);
        ctx.lineTo(lpt[0] - 92, lgy + 12);
        ctx.closePath();
        ctx.fill();
      }
      blob(lpt[0], lpt[1], 48, 56, 'rgba(254,173,60,' + (lampAlpha + flick).toFixed(3) + ')');
    }

    // 绘制多条可见折线微光石阶/暗道萤火引路（零生硬调试虚线）
    for (var vri = 0; vri < gr.length; vri++) {
      var vr = gr[vri];
      if (vr.level === 1) continue;
      var vp = vr.groundPoints || [];
      if (vp.length >= 2) {
        ctx.save();
        ctx.strokeStyle = vr.level >= 2 ? 'rgba(255,222,148,0.28)' : 'rgba(128,224,235,0.28)';
        ctx.lineWidth = vr.level >= 2 ? 3.5 : 4;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(vp[0][0], vp[0][1] + 2);
        for (var vpi = 1; vpi < vp.length; vpi++) ctx.lineTo(vp[vpi][0], vp[vpi][1] + 2);
        ctx.stroke();
        ctx.restore();
      }
    }
    var flagsMap = state.flags || {};
    for (var hpi = 0; hpi < hps.length; hpi++) {
      var hp = hps[hpi];
      var isDisc = !!(flagsMap[hp.flag] || state.hiddenActive === hp.id);
      if (organicFx && hp.route && hp.route.groundPoints && isDisc) {
        organicFx.drawSecretFireflyTrail(ctx, hp.route.groundPoints, t, state.hiddenActive === hp.id);
      }
      var cueX = hp.entry.x;
      var cueY = getY(cueX, hp.entry.route);
      var cueSc = getScale(hp.entry.route);
      var cueKind = (hp.cue && hp.cue.kind) || 'moths';
      drawNaturalLandmark({ secretCue: cueKind === 'ribbon' ? 'red_ribbon_ladder' : (cueKind === 'moths' ? 'moth_crack' : 'step_glow') }, cueX, cueY, cueSc, t);
    }

    // 绘制全部当前图 auto 出口（接地箭头 / 门廊 / 楼梯 / 渡船 / 锁环，零悬空球）
    var allExits = (m.exits || []).slice();
    if (state.hiddenActive) {
      for (var hx2 = 0; hx2 < hps.length; hx2++) {
        if (hps[hx2].id === state.hiddenActive && Array.isArray(hps[hx2].exits)) {
          allExits = allExits.concat(hps[hx2].exits);
        }
      }
    }
    for (var exi = 0; exi < allExits.length; exi++) {
      var ex = allExits[exi];
      if (ex.route !== heroRouteId && routeMap[ex.route] && routeMap[ex.route].hidden) continue;
      var exX = ex.pos[0], exY = ex.pos[1], exSc = getScale(ex.route);
      var locked = !!(ex.requiresFlag && !flagsMap[ex.requiresFlag]);
      var epulse = 0.55 + 0.45 * Math.sin(t * 3.1 + exi);
      if (ex.kind === 'edge') {
        blob(exX, exY + 2, 48, 11, 'rgba(255,216,128,' + (0.28 * epulse).toFixed(3) + ')');
        ctx.save();
        ctx.translate(exX + (ex.side === 'left' ? 14 : -14), exY - 8);
        ctx.fillStyle = 'rgba(255,232,164,' + (0.78 * epulse).toFixed(3) + ')';
        for (var chv = 0; chv < 2; chv++) {
          var cxOff = (ex.side === 'left' ? -1 : 1) * chv * 12;
          ctx.beginPath();
          ctx.moveTo(cxOff + (ex.side === 'left' ? -8 : 8), 0);
          ctx.lineTo(cxOff, -6);
          ctx.lineTo(cxOff, 6);
          ctx.closePath();
          ctx.fill();
        }
        ctx.restore();
      } else {
        if (organicFx) organicFx.drawOrganicPortalGlow(ctx, exX, exY, exSc, t, ex.kind);
        if (locked) {
          ctx.save();
          ctx.strokeStyle = 'rgba(244,186,104,0.72)';
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.arc(exX, exY - 46 * exSc, 11 * exSc, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        } else if (ex.toRoute && (ex.side === 'up' || ex.side === 'down')) {
          ctx.save();
          ctx.fillStyle = 'rgba(255,240,180,' + (0.85 * epulse).toFixed(3) + ')';
          var dirUp = ex.side === 'up' ? -1 : 1;
          ctx.beginPath();
          ctx.moveTo(exX, exY - 44 * exSc + dirUp * 11);
          ctx.lineTo(exX - 8, exY - 44 * exSc - dirUp * 4);
          ctx.lineTo(exX + 8, exY - 44 * exSc - dirUp * 4);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        }
      }
    }

    // 奔跑扬尘
    if (wasSprinting && !sprinting && state.speed < 0.05) {
      for (var bi = 0; bi < 5; bi++) {
        dustPuffs.push({ x: state.x + state.dir * (10 + bi * 7), y: heroGroundY + 3, vx: state.dir * (48 + bi * 18), vy: -(18 + Math.random() * 26), r: 6 + Math.random() * 6, life: 0.38, maxLife: 0.38 });
      }
    }
    wasSprinting = sprinting;
    if (sprinting) {
      puffTimer -= dt;
      if (puffTimer <= 0) {
        puffTimer = 0.11;
        dustPuffs.push({ x: state.x - state.dir * 26, y: heroGroundY + 2, vx: -state.dir * (42 + Math.random() * 38), vy: -(18 + Math.random() * 26), r: 7 + Math.random() * 6, life: 0.44, maxLife: 0.44 });
      }
    } else puffTimer = 0;
    for (var pi = dustPuffs.length - 1; pi >= 0; pi--) {
      var pf = dustPuffs[pi];
      pf.life -= dt;
      if (pf.life <= 0) { dustPuffs.splice(pi, 1); continue; }
      pf.x += pf.vx * dt; pf.y += pf.vy * dt; pf.r += 16 * dt;
      blob(pf.x, pf.y, pf.r * 1.4, pf.r * 0.85, 'rgba(235,222,196,' + ((pf.life / pf.maxLife) * 0.42).toFixed(3) + ')');
    }

    // 按 level 2 -> 1 -> 0（由远及近）分层绘制全部实体、同伴与主角
    var sortedRoutes = allRoutes.slice().sort(function (a, b) { return (b.level || 0) - (a.level || 0); });
    for (var sr = 0; sr < sortedRoutes.length; sr++) {
      var curRt = sortedRoutes[sr];
      var rid = curRt.id;
      var rtScale = typeof curRt.scale === 'number' ? curRt.scale : 0.6;
      var isHeroHere = (rid === heroRouteId);
      var rtAlpha = curRt.hidden ? (isHeroHere ? 0.96 : 0.42) : (isHeroHere ? 1 : 0.82);
      ctx.save();
      ctx.globalAlpha = rtAlpha;
      for (var ei = 0; ei < entities.length; ei++) {
        var e = entities[ei];
        var eRid = e.route || e.routeId || 'main';
        if (eRid !== rid) continue;
        if (e.x < camX - 240 || e.x > camX + viewW + 240) continue;
        var ey = typeof e.y === 'number' ? e.y : getY(e.x, rid);
        drawNpcEntity(e, e.x, ey, rtScale, t, dt, isHeroHere ? state.x : -9999);
      }
      for (var pfi = partyList.length - 1; pfi >= 0; pfi--) {
        var pm = partyList[pfi];
        if ((pm.routeId || pm.lane || 'main') !== rid) continue;
        var trp = trainRigs[pm.roleId];
        if (trp) drawHeroRig(pm.roleId, trp, pm.x, pm.y + 4, pm.scale || rtScale, false);
      }
      if (isHeroHere) {
        if (typeof state.walkTargetX === 'number') {
          var wPulse = (t * 2.2) % 1;
          var wtY = getY(state.walkTargetX, rid);
          ctx.save();
          ctx.translate(state.walkTargetX, wtY + 5);
          ctx.scale(1, 0.34);
          ctx.strokeStyle = 'rgba(255,226,146,' + (0.85 * (1 - wPulse)).toFixed(3) + ')';
          ctx.lineWidth = 2.6;
          ctx.beginPath();
          ctx.arc(0, 0, 14 + wPulse * 34, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }
        var floorGlowCol = state.hero === 'painter' ? 'rgba(125,212,255,0.22)' : (state.hero === 'clockmaker' ? 'rgba(255,216,124,0.24)' : 'rgba(255,184,78,0.34)');
        blob(state.x + state.dir * 38, heroGroundY + 6, 118, 22, floorGlowCol);
        drawHeroRig(state.hero, heroRig, state.x, heroGroundY + 4, heroScaleNow, state.wearingCloak, state.equippedGear);
        window.RiverCompanion.follow(ctx,state,heroRoute,getY,heroScaleNow,t,dt);
      }
      ctx.restore();

      // 暗道柔化前景遮挡幕（常态 0.62 -> 进入暗道后由 occluderAlpha 缓动至 0.35）
      if (curRt.hidden && curRt.groundPoints && curRt.groundPoints.length >= 2) {
        var hx0 = curRt.groundPoints[0][0], hx1 = curRt.groundPoints[curRt.groundPoints.length - 1][0];
        var hyBase = curRt.yBase || 840;
        var occA = isHeroHere ? (typeof state.occluderAlpha === 'number' ? state.occluderAlpha * 0.45 : 0.16) : 0.34;
        var og = ctx.createLinearGradient(0, hyBase - 130, 0, hyBase + 20);
        og.addColorStop(0, 'rgba(6,16,32,0)');
        og.addColorStop(0.55, 'rgba(8,22,40,' + occA.toFixed(3) + ')');
        og.addColorStop(1, 'rgba(4,12,24,' + (occA * 1.1).toFixed(3) + ')');
        ctx.fillStyle = og;
        ctx.fillRect(hx0 - 20, hyBase - 130, (hx1 - hx0) + 40, 150);
      }
    }

    ctx.restore();

    if (parallax && theme.outdoor) {
      parallax.renderMidFarLayer(ctx, theme.zone, camX, W, H, t, { timeOfDay: state.timeOfDay });
      parallax.renderForegroundLayer(ctx, theme.zone, camX, state.x, scale, W, H, t, dt);
    }
    if (imgs.leaf && (theme.zone === 'street' || theme.zone === 'bookbinder') && theme.outdoor) {
      ctx.save();
      ctx.globalAlpha = 0.48;
      ctx.drawImage(imgs.leaf, -75 - camX * 0.16 + 3 * Math.sin(t * 0.5), -26, W + 210, H + 26);
      ctx.restore();
    }
    if (organicFx) {
      organicFx.drawZoneAmbientParticles(ctx, theme.zone, camX, W, H, t, dt, { timeOfDay: state.timeOfDay, indoor: !theme.outdoor });
    }
    drawAtmosphere(t, camX, theme.bg === 'street_day');

    return {
      camX: camX,
      topY: topY,
      viewW: viewW,
      viewH: viewH,
      scale: scale,
      zone: getZone(m.zoneId),
      heroGroundY: heroGroundY,
      getGroundY: getY,
      getLaneScale: getScale,
      worldToScreen: function (wx, wy) {
        return { x: (wx - camX) * scale, y: (wy - topY) * scale };
      }
    };
  }

  function renderExplore(state, entities, t, dt) {
    dt = Math.min(0.05, Math.max(0.001, dt || 0.016));
    if (state && state.mapV3) return renderExploreV3(state, entities, t, dt);
    var z = getZone(state.zone);
    var subStage = resolveSubStage(state);
    var zoneKey = state.zone + ':' + subStage;
    var mapV2 = state.mapV2;
    var heroLane = state.lane === 'back' ? 'back' : 'main';
    var ratio = W / H;

    var viewH = Math.min(z.viewH, z.worldW / ratio);
    var viewW = viewH * ratio;
    var camMax = Math.max(0, z.worldW - viewW);
    var sprinting = !!(state.sprinting && state.speed > 0.05);
    var targetLead = state.speed > 0.05 ? state.dir * (sprinting ? 64 : 18) : 0;
    camLead += (targetLead - camLead) * (1 - Math.exp(-4.5 * dt));
    var targetCamX = Math.max(0, Math.min(camMax, state.x + camLead - viewW * 0.48));
    if (smoothCamX === null || lastZoneKey !== zoneKey) {
      smoothCamX = targetCamX;
      camLead = 0;
      lastZoneKey = zoneKey;
    } else {
      smoothCamX += (targetCamX - smoothCamX) * (1 - Math.exp(-9 * dt));
    }
    var camX = Math.max(0, Math.min(camMax, smoothCamX));
    var topY = z.worldH - viewH;
    var scale = H / viewH;

    var getY = function (wx, ln) {
      var useLn = ln === 'back' ? 'back' : 'main';
      if (NaturalNav && mapV2) return NaturalNav.getGroundY(mapV2, state.zone, useLn, wx, subStage);
      return (state.zone === 'corridor' && state.deepCorridor) ? 824 : z.groundY;
    };
    var getScale = function (ln) {
      var useLn = ln === 'back' ? 'back' : 'main';
      if (NaturalNav && mapV2) {
        var lc = NaturalNav.getLaneConfig(mapV2, state.zone, useLn, subStage);
        if (lc && typeof lc.scale === 'number') return lc.scale;
      }
      return useLn === 'back' ? z.heroScale * 0.76 : z.heroScale;
    };

    var heroGroundY = getY(state.x, heroLane);
    var heroScaleNow = getScale(heroLane);
    if (state.laneTrans && NaturalNav && mapV2) {
      var lt = NaturalNav.computeLaneTransition(mapV2, state.zone, state.laneTrans.from, state.laneTrans.to, state.x, state.laneTrans.u, subStage);
      heroGroundY = lt.y;
      heroScaleNow = lt.scale;
    }

    if (Side && heroRig) {
      var dx = typeof state.dx === 'number' ? state.dx : 0;
      var cmd = state.speed > 0.05 ? state.dir : 0;
      Side.advance(heroRig, dt, dx * (sprinting ? 0.84 : 0.96), cmd, false, sprinting ? 1 : 0);
    }

    // 推进小队跟随同伴骨骼动画（确保松手停步时严格 cmd=0, dx=0）
    var partyList = Array.isArray(state.partyMembers) ? state.partyMembers : [];
    for (var pmi = 0; pmi < partyList.length; pmi++) {
      var pm = partyList[pmi];
      var tr = trainRigs[pm.roleId];
      if (Side && tr) {
        var pmMoving = pm.speed > 0.05 && !pm.settled;
        var pmStep = pmMoving ? (pm.dir * (pm.sprinting ? 280 : 150) * dt) : 0;
        Side.advance(tr, dt, pmStep * (pm.sprinting ? 0.84 : 0.96), pmMoving ? pm.dir : 0, false, pm.sprinting ? 1 : 0);
      }
    }

    ctx.fillStyle = '#07121f';
    ctx.fillRect(0, 0, W, H);

    ctx.save();
    ctx.scale(scale, scale);
    ctx.translate(-camX, -topY);

    var bgKey = z.bg;
    if (state.zone === 'street') {
      if (state.timeOfDay === 'dawn') bgKey = z.bgDawn;
      else if (state.timeOfDay === 'day') bgKey = z.bgDay;
    } else if (state.zone === 'corridor' && state.deepCorridor) {
      bgKey = z.bgDeep;
    } else if (state.zone === 'bridge' && state.indoorWorkshop) {
      bgKey = z.bgIndoor;
    } else if (state.zone === 'bookbinder' && state.atClockBack) {
      bgKey = z.bgBack;
    }
    var bgImg = imgs[bgKey] || imgs.night;
    if (bgImg && bgImg.naturalWidth) {
      ctx.drawImage(bgImg, 0, 0, z.worldW, z.worldH);
    }

    var isOutdoor = (state.zone === 'street') || (state.zone === 'bridge' && !state.indoorWorkshop) || (state.zone === 'bookbinder' && !state.atClockBack);
    if (imgs.mist && isOutdoor) {
      ctx.save();
      ctx.globalAlpha = 0.24;
      ctx.globalCompositeOperation = 'screen';
      ctx.drawImage(imgs.mist, -40 + Math.sin(0.14 * t) * 34, topY - 12, z.worldW + 120, viewH + 24);
      ctx.restore();
    }

    // 柔和绘制《另一个伊甸》后景暗道青金萤火引路（零生硬调试虚线）
    if (NaturalNav && mapV2) {
      var backCfg = NaturalNav.getLaneConfig(mapV2, state.zone, 'back', subStage);
      if (backCfg && Array.isArray(backCfg.groundPoints) && (heroLane === 'back' || state.hasDiscoveredSecretInZone)) {
        var backPts = [];
        for (var bpx = backCfg.minX; bpx <= backCfg.maxX; bpx += 52) {
          backPts.push([bpx, NaturalNav.getGroundY(mapV2, state.zone, 'back', bpx, subStage) - 6]);
        }
        if (backPts.length < 2 || backPts[backPts.length - 1][0] < backCfg.maxX) {
          backPts.push([backCfg.maxX, NaturalNav.getGroundY(mapV2, state.zone, 'back', backCfg.maxX, subStage) - 6]);
        }
        if (organicFx) {
          organicFx.drawSecretFireflyTrail(ctx, backPts, t, heroLane === 'back');
        }
      }

      // 边缘无缝自然过图贴地箭头路引（替代突兀传送球）
      var edgeExits = NaturalNav.getStageEdgeExits(mapV2, state.zone, subStage);
      for (var exi = 0; exi < edgeExits.length; exi++) {
        var ex = edgeExits[exi];
        var ey = getY(ex.x, 'main');
        var epulse = 0.55 + 0.45 * Math.sin(t * 3.2 + exi);
        blob(ex.x, ey + 2, 48, 11, 'rgba(255,216,128,' + (0.28 * epulse).toFixed(3) + ')');
        ctx.save();
        ctx.translate(ex.x + (ex.side === 'left' ? 14 : -14), ey - 8);
        ctx.fillStyle = 'rgba(255,232,164,' + (0.76 * epulse).toFixed(3) + ')';
        for (var chv = 0; chv < 2; chv++) {
          var cxOff = (ex.side === 'left' ? -1 : 1) * chv * 12;
          ctx.beginPath();
          ctx.moveTo(cxOff + (ex.side === 'left' ? -8 : 8), 0);
          ctx.lineTo(cxOff, -6);
          ctx.lineTo(cxOff, 6);
          ctx.closePath();
          ctx.fill();
        }
        ctx.restore();
      }
    }

    var lampAlpha = (state.zone === 'street' && state.timeOfDay === 'day') ? 0.06 : 0.18;
    if (z.lamps && !state.indoorWorkshop && !state.atClockBack && !state.deepCorridor) {
      var showCones = !(state.zone === 'street' && state.timeOfDay === 'day');
      for (var li = 0; li < z.lamps.length; li++) {
        var pt = z.lamps[li];
        var lampGround = getY(pt[0], 'main');
        var flick = 0.045 * Math.sin(t * 2.6 + pt[0]);
        if (showCones) {
          ctx.save();
          var cg = ctx.createLinearGradient(pt[0], pt[1], pt[0], lampGround + 14);
          cg.addColorStop(0, 'rgba(255,204,108,' + (0.11 + flick * 0.4).toFixed(3) + ')');
          cg.addColorStop(0.7, 'rgba(255,190,92,0.038)');
          cg.addColorStop(1, 'rgba(255,190,92,0)');
          ctx.fillStyle = cg;
          ctx.beginPath();
          ctx.moveTo(pt[0] - 24, pt[1] + 6);
          ctx.lineTo(pt[0] + 24, pt[1] + 6);
          ctx.lineTo(pt[0] + 108, lampGround + 14);
          ctx.lineTo(pt[0] - 108, lampGround + 14);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        }
        blob(pt[0], pt[1], 52, 62, 'rgba(254,173,60,' + (lampAlpha + flick) + ')');
      }
    }

    if ((state.zone === 'street' && state.timeOfDay !== 'day') || (state.zone === 'bridge' && !state.indoorWorkshop)) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      var wyBase = state.zone === 'street' ? 662 : 675;
      for (var ri = 0; ri < 14; ri++) {
        var rx = 180 + ((ri * 119) % (z.worldW - 320)) + Math.sin(t * 1.4 + ri * 1.7) * 14;
        var ry = wyBase + (ri % 4) * 11;
        var rw = 18 + (ri % 3) * 12 + Math.sin(t * 2.5 + ri) * 6;
        var ra = 0.08 + 0.06 * Math.sin(t * 2.2 + ri * 1.3);
        ctx.fillStyle = 'rgba(255,216,138,' + ra.toFixed(3) + ')';
        ctx.fillRect(rx - rw * 0.5, ry, rw, 2.2);
      }
      ctx.restore();
    }

    // 1) 先绘制后景纵深层（back lane）的秘宝、NPC、跟随同伴与主角（营造前后遮挡层次）
    for (var bi2 = 0; bi2 < entities.length; bi2++) {
      var be = entities[bi2];
      if (be.lane !== 'back') continue;
      if (be.x < camX - 240 || be.x > camX + viewW + 240) continue;
      ctx.save();
      ctx.globalAlpha = heroLane === 'back' ? 1 : 0.72;
      drawNpcEntity(be, be.x, getY(be.x, 'back'), getScale('back'), t, dt, heroLane === 'back' ? state.x : -9999);
      ctx.restore();
    }
    for (var pbi = partyList.length - 1; pbi >= 0; pbi--) {
      var pmb = partyList[pbi];
      if (pmb.lane !== 'back') continue;
      var trb = trainRigs[pmb.roleId];
      if (trb) {
        ctx.save();
        ctx.globalAlpha = 0.88;
        drawHeroRig(pmb.roleId, trb, pmb.x, pmb.y + 3, pmb.scale || getScale('back'), false);
        ctx.restore();
      }
    }
    if (heroLane === 'back' && !state.laneTrans) {
      var backGlow = state.hero === 'painter' ? 'rgba(125,212,255,0.20)' : (state.hero === 'clockmaker' ? 'rgba(255,216,124,0.22)' : 'rgba(255,184,78,0.30)');
      blob(state.x + state.dir * 28, heroGroundY + 5, 92, 16, backGlow);
      ctx.save();
      ctx.globalAlpha = 0.92;
      drawHeroRig(state.hero, heroRig, state.x, heroGroundY + 4, heroScaleNow, state.wearingCloak);
      ctx.restore();
    }

    // 奔跑扬尘与急停刹车尘埃
    if (wasSprinting && !sprinting && state.speed < 0.05) {
      for (var bi = 0; bi < 5; bi++) {
        dustPuffs.push({
          x: state.x + state.dir * (10 + bi * 7),
          y: heroGroundY + 3,
          vx: state.dir * (48 + bi * 18),
          vy: -(18 + Math.random() * 26),
          r: 6 + Math.random() * 6,
          life: 0.38,
          maxLife: 0.38
        });
      }
    }
    wasSprinting = sprinting;
    if (sprinting) {
      puffTimer -= dt;
      if (puffTimer <= 0) {
        puffTimer = 0.11;
        dustPuffs.push({
          x: state.x - state.dir * 26,
          y: heroGroundY + 2,
          vx: -state.dir * (42 + Math.random() * 38),
          vy: -(18 + Math.random() * 26),
          r: 7 + Math.random() * 6,
          life: 0.44,
          maxLife: 0.44
        });
      }
    } else {
      puffTimer = 0;
    }
    for (var pi = dustPuffs.length - 1; pi >= 0; pi--) {
      var pf = dustPuffs[pi];
      pf.life -= dt;
      if (pf.life <= 0) { dustPuffs.splice(pi, 1); continue; }
      pf.x += pf.vx * dt;
      pf.y += pf.vy * dt;
      pf.r += 16 * dt;
      var pa = (pf.life / pf.maxLife) * 0.42;
      blob(pf.x, pf.y, pf.r * 1.4, pf.r * 0.85, 'rgba(235,222,196,' + pa.toFixed(3) + ')');
    }

    // 2) 绘制主道层（main lane）NPC、实景门廊、隐藏路线索与 FEAR 巡游强敌
    for (var ei = 0; ei < entities.length; ei++) {
      var e = entities[ei];
      if (e.lane === 'back') continue;
      if (e.x < camX - 240 || e.x > camX + viewW + 240) continue;
      var eyMain = typeof e.y === 'number' ? e.y : getY(e.x, 'main');
      drawNpcEntity(e, e.x, eyMain, getScale('main'), t, dt, heroLane === 'main' ? state.x : -9999);
    }

    // 主道小队跟随同伴
    for (var pfi = partyList.length - 1; pfi >= 0; pfi--) {
      var pmf = partyList[pfi];
      if (pmf.lane === 'back') continue;
      var trf = trainRigs[pmf.roleId];
      if (trf) {
        ctx.save();
        ctx.globalAlpha = 0.94;
        drawHeroRig(pmf.roleId, trf, pmf.x, pmf.y + 4, pmf.scale || getScale('main'), false);
        ctx.restore();
      }
    }

    if (sprinting && heroLane === 'main') {
      blob(state.x, heroGroundY + 4, 72, 11, 'rgba(123,224,211,0.28)');
      ctx.save();
      ctx.strokeStyle = 'rgba(255,232,174,0.34)';
      ctx.lineWidth = 2;
      for (var wi = 0; wi < 3; wi++) {
        var wy = heroGroundY - 38 - wi * 32;
        var wx = state.x - state.dir * (42 + ((t * 220 + wi * 37) % 48));
        ctx.beginPath();
        ctx.moveTo(wx, wy);
        ctx.lineTo(wx - state.dir * (22 + wi * 6), wy);
        ctx.stroke();
      }
      ctx.restore();
    }

    if (state.zone === 'corridor' || state.zone === 'hall') {
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      var shaftXs = state.zone === 'hall' ? [380, 920, 1340] : [260, 740, 1210];
      for (var si = 0; si < shaftXs.length; si++) {
        var sx = shaftXs[si] + Math.sin(t * 0.35 + si) * 14;
        var sgY = getY(sx, 'main');
        var sg = ctx.createLinearGradient(sx, topY, sx + 120, sgY);
        sg.addColorStop(0, state.zone === 'hall' ? 'rgba(255,222,150,0.085)' : 'rgba(164,208,248,0.095)');
        sg.addColorStop(1, 'rgba(164,208,248,0)');
        ctx.fillStyle = sg;
        ctx.beginPath();
        ctx.moveTo(sx - 34, topY);
        ctx.lineTo(sx + 48, topY);
        ctx.lineTo(sx + 185, sgY + 12);
        ctx.lineTo(sx + 65, sgY + 12);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    } else if (state.zone === 'bridge' && !state.indoorWorkshop && !organicFx) {
      ctx.save();
      ctx.strokeStyle = 'rgba(182,216,245,0.20)';
      ctx.lineWidth = 1.25;
      for (var dr = 0; dr < 26; dr++) {
        var rx2 = camX + ((dr * 79 + t * 110) % (viewW + 80)) - 40;
        var ry2 = topY + ((dr * 93 + t * 440) % (viewH + 60)) - 30;
        ctx.beginPath();
        ctx.moveTo(rx2, ry2);
        ctx.lineTo(rx2 - 10, ry2 + 26);
        ctx.stroke();
      }
      ctx.restore();
    } else if (state.zone === 'vault' && !organicFx) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (var vs = 0; vs < 14; vs++) {
        var vx = 210 + ((vs * 97) % 1120) + Math.sin(t * 0.9 + vs) * 18;
        var vy = getY(vx, 'main') - 24 - ((t * 28 + vs * 54) % 320);
        star(vx, vy, 4 + (vs % 3) * 1.8, vs % 2 ? '#9cf6ff' : '#fff0b2');
      }
      ctx.restore();
    }

    if (typeof state.walkTargetX === 'number') {
      var wPulse = (t * 2.2) % 1;
      var wtY = getY(state.walkTargetX, heroLane);
      ctx.save();
      ctx.translate(state.walkTargetX, wtY + 5);
      ctx.scale(1, 0.34);
      ctx.strokeStyle = 'rgba(255,226,146,' + (0.85 * (1 - wPulse)).toFixed(3) + ')';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(0, 0, 14 + wPulse * 34, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(123,224,211,0.75)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 11, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // 主道或切层过渡中的主角
    if (heroLane === 'main' || state.laneTrans) {
      var floorGlowCol = state.hero === 'painter' ? 'rgba(125,212,255,0.22)' : (state.hero === 'clockmaker' ? 'rgba(255,216,124,0.24)' : 'rgba(255,184,78,0.34)');
      blob(state.x + state.dir * 38, heroGroundY + 6, 118, 22, floorGlowCol);
      drawHeroRig(state.hero, heroRig, state.x, heroGroundY + 4, heroScaleNow, state.wearingCloak);
    }

    ctx.restore();

    // 3) 屏幕空间《另一个伊甸》中远窗景光斑 + 1.28x 近景遮挡前景物（路灯柱/垂柳/石柱/书堆自动半透 0.42！）
    if (parallax && !state.indoorWorkshop && !state.atClockBack) {
      parallax.renderMidFarLayer(ctx, state.zone, camX, W, H, t, { timeOfDay: state.timeOfDay });
      parallax.renderForegroundLayer(ctx, state.zone, camX, state.x, scale, W, H, t, dt);
    }

    if (imgs.leaf && (state.zone === 'street' || state.zone === 'bookbinder') && !state.atClockBack) {
      ctx.save();
      ctx.globalAlpha = 0.56;
      ctx.drawImage(imgs.leaf, -75 - camX * 0.16 + 3 * Math.sin(t * 0.5), -26, W + 210, H + 26);
      ctx.restore();
    }

    if (organicFx) {
      organicFx.drawZoneAmbientParticles(ctx, state.zone, camX, W, H, t, dt, {
        timeOfDay: state.timeOfDay,
        indoor: !!(state.indoorWorkshop || state.atClockBack)
      });
    }
    drawAtmosphere(t, camX, state.zone === 'street' && state.timeOfDay === 'day');

    return {
      camX: camX,
      viewW: viewW,
      viewH: viewH,
      topY: topY,
      scale: scale,
      zone: z,
      heroGroundY: heroGroundY,
      getGroundY: getY,
      getLaneScale: getScale,
      worldToScreen: function (wx, wy) {
        return {
          x: (wx - camX) * scale,
          y: (wy - topY) * scale
        };
      }
    };
  }

  function renderCover(heroRole, wearingCloak, t, dt, finished, gear) {
    dt = Math.min(0.05, Math.max(0.001, dt || 0.016));
    ctx.fillStyle = '#050b14';
    ctx.fillRect(0, 0, W, H);
    drawCoverImage(finished && imgs.dawn ? imgs.dawn : imgs.night, 0, 0, W, H);
    if (imgs.mist) {
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      ctx.globalAlpha = 0.28;
      drawCoverImage(imgs.mist, -30 + Math.sin(t * 0.22) * 24, 0, W + 90, H);
      ctx.restore();
    }
    if (finished) {
      ctx.save(); ctx.translate(W * .25,72);
      window.FogIsland.shot(ctx,'paper_pier',W,480,4,t);
      ctx.restore();
    }
    if (Side && coverHeroRig) {
      Side.advance(coverHeroRig, dt, 0, -1, false, 0);
      var narrow = W <= 1320;
      var cx = W * (narrow ? 0.693 : 0.68), cy = H * 0.875;
      blob(cx - 24, cy - 175, 195, 225, 'rgba(129,194,239,0.26)');
      drawHeroRig(heroRole || 'lantern', coverHeroRig, cx, cy, narrow ? 1.12 : 1.18, wearingCloak !== false, gear);
    }
    if (imgs.leaf) {
      ctx.save();
      ctx.globalAlpha = 0.78;
      ctx.drawImage(imgs.leaf, -12 + 4 * Math.cos(t * 0.4), -12, W + 24, H + 20);
      ctx.restore();
    }
    drawAtmosphere(t, 0, false);
  }

  function drawFallingBlueBook(x, y, rot, glow) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    blob(0, 0, 88, 62, 'rgba(130,214,255,' + (0.30 + glow * 0.22).toFixed(3) + ')');
    ctx.fillStyle = '#efe0be';
    ctx.beginPath();
    ctx.moveTo(-36, -18);
    ctx.lineTo(36, -24);
    ctx.lineTo(40, 20);
    ctx.lineTo(-32, 26);
    ctx.closePath();
    ctx.fill();
    var bg = ctx.createLinearGradient(-38, -24, 38, 22);
    bg.addColorStop(0, '#1a3a68');
    bg.addColorStop(0.55, '#2b5d99');
    bg.addColorStop(1, '#18335c');
    ctx.fillStyle = bg;
    ctx.strokeStyle = '#ffebb5';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(-38, -22);
    ctx.lineTo(34, -28);
    ctx.lineTo(38, 14);
    ctx.lineTo(-34, 20);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,248,230,0.88)';
    ctx.lineWidth = 1.6;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(-27, -21);
    ctx.lineTo(-24, 17);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#c84b44';
    ctx.beginPath();
    ctx.moveTo(8, 17);
    ctx.lineTo(16, 16);
    ctx.lineTo(19, 34);
    ctx.lineTo(13, 29);
    ctx.lineTo(7, 35);
    ctx.closePath();
    ctx.fill();
    star(6, -4, 12 + glow * 4, '#fff6cc');
    ctx.restore();
  }

  function renderCutscene(bgKey, camera, t, dt, sceneInfo) {
    dt = Math.min(0.05, Math.max(0.001, dt || 0.016));
    sceneInfo = sceneInfo || {};
    ctx.fillStyle = '#050b14';
    ctx.fillRect(0, 0, W, H);
    var img = imgs[bgKey] || imgs.night;
    var zoom = camera && camera.zoom ? camera.zoom : 1.04;
    var dx = camera && camera.dx ? camera.dx : 0;
    var dy = camera && camera.dy ? camera.dy : 0;
    ctx.save();
    ctx.translate(W * 0.5 + dx, H * 0.5 + dy);
    ctx.scale(zoom, zoom);
    drawCoverImage(img, -W * 0.5, -H * 0.5, W, H);
    ctx.restore();

    var sc = sceneInfo.scene || '';
    var age = Math.max(0, sceneInfo.shotAge || 0);
    var spk = sceneInfo.speakerFace || '';
    var heroRole = sceneInfo.hero || 'lantern';

    if (sc === 'receipt_holes' || sc === 'tower_beam' || sc === 'knock') {
      window.FogIsland.shot(ctx, sc, W, H, age, t);
    } else if (sc === 'drop_book') {
      ctx.save();
      ctx.strokeStyle = 'rgba(182,216,245,0.22)';
      ctx.lineWidth = 1.4;
      for (var ri = 0; ri < 28; ri++) {
        var rx = ((ri * 83 + t * 140) % (W + 120)) - 60;
        var ry = ((ri * 97 + t * 420) % (H + 80)) - 40;
        ctx.beginPath();
        ctx.moveTo(rx, ry);
        ctx.lineTo(rx - 14, ry + 34);
        ctx.stroke();
      }
      ctx.restore();
      var dropU = Math.min(1, age / 1.35);
      var ease = 1 - Math.pow(1 - dropU, 3);
      var bx = W * 0.5 + Math.sin(t * 1.8) * (1 - ease) * 26;
      var by = 148 + ease * 218 + Math.sin(t * 2.4) * 5;
      blob(W * 0.5, 388, 120, 20, 'rgba(255,214,120,' + (0.25 + ease * 0.3).toFixed(3) + ')');
      drawFallingBlueBook(bx, by, (1 - ease) * -0.28 + Math.sin(t * 1.5) * 0.04, 0.5 + 0.5 * Math.sin(t * 3.4));
    } else if (sc === 'trio_hall') {
      var roles = ['lantern', 'painter', 'clockmaker'];
      var xs = [W * 0.35, W * 0.50, W * 0.65];
      var dirs = [1, 1, -1];
      for (var ti = 0; ti < 3; ti++) {
        var rid = roles[ti], cr = cineRigs[rid];
        if (Side && cr) Side.advance(cr, dt, 0, dirs[ti], spk === rid, 0);
        var isSpk = spk === rid;
        if (isSpk) {
          ctx.save();
          var sg = ctx.createLinearGradient(xs[ti], 72, xs[ti], 450);
          sg.addColorStop(0, 'rgba(255,220,130,0.22)');
          sg.addColorStop(1, 'rgba(255,220,130,0)');
          ctx.fillStyle = sg;
          ctx.beginPath();
          ctx.moveTo(xs[ti] - 42, 72);
          ctx.lineTo(xs[ti] + 42, 72);
          ctx.lineTo(xs[ti] + 108, 450);
          ctx.lineTo(xs[ti] - 108, 450);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        }
        ctx.save();
        ctx.globalAlpha = (!spk || spk === 'lampmaker' || isSpk) ? 1 : 0.76;
        drawHeroRig(rid, cr, xs[ti], 446, isSpk ? 0.80 : 0.74, rid === 'lantern');
        ctx.restore();
      }
    } else if (sc === 'step_aside') {
      var others = ['lantern', 'painter', 'clockmaker'].filter(function (r) { return r !== heroRole; });
      var stepU = Math.min(1, age / 1.15);
      var se = stepU * stepU * (3 - 2 * stepU);
      var leftX = W * 0.43 - se * 135;
      var rightX = W * 0.57 + se * 135;
      if (Side && cineRigs[others[0]]) Side.advance(cineRigs[others[0]], dt, 0, 1, false, 0);
      if (Side && cineRigs[others[1]]) Side.advance(cineRigs[others[1]], dt, 0, -1, false, 0);
      if (Side && cineRigs[heroRole]) Side.advance(cineRigs[heroRole], dt, se < 0.98 ? 1.8 : 0, 1, false, 0);
      blob(W * 0.5, 444, 130, 18, 'rgba(255,214,126,' + (0.28 + se * 0.25).toFixed(3) + ')');
      drawHeroRig(others[0], cineRigs[others[0]], leftX, 434, 0.72, false);
      drawHeroRig(others[1], cineRigs[others[1]], rightX, 434, 0.72, false);
      drawHeroRig(heroRole, cineRigs[heroRole], W * 0.5, 448, 0.82, false);
    } else if (sc === 'child_slip') {
      var runU = Math.min(1, age / 0.95);
      var re = 1 - Math.pow(1 - runU, 3);
      var kidX = W * 0.26 + re * (W * 0.17);
      if (Side && cineRigs[heroRole]) Side.advance(cineRigs[heroRole], dt, 0, -1, false, 0);
      blob(W * 0.5, 446, 175, 22, 'rgba(255,198,108,0.22)');
      drawChildRig(kidX, 444, 0.62, 'answer', t);
      drawHeroRig(heroRole, cineRigs[heroRole], W * 0.58, 448, 0.80, false);
    } else if (sc === 'paper_pier') {
      window.FogIsland.shot(ctx, sc, W, H, age, t);
      for (var li = 0; li < 7; li++) {
        var lx = W * 0.16 + li * (W * 0.113) + Math.sin(t * 0.9 + li) * 14;
        var ly = 328 + Math.sin(t * 1.6 + li * 0.9) * 10 + (li % 2) * 18;
        blob(lx, ly, 46, 46, 'rgba(255,208,108,0.42)');
        blob(lx, ly + 42, 42, 9, 'rgba(255,216,138,0.24)');
        star(lx, ly, 10 + 2 * Math.sin(t * 3 + li), '#fff7d4');
      }
    } else if (sc === 'reunion_dawn') {
      var rAll = ['lantern', 'painter', 'clockmaker'];
      var rxs = [W * 0.30, W * 0.43, W * 0.56];
      for (var ai = 0; ai < 3; ai++) {
        if (Side && cineRigs[rAll[ai]]) Side.advance(cineRigs[rAll[ai]], dt, 0, 1, false, 0);
        drawHeroRig(rAll[ai], cineRigs[rAll[ai]], rxs[ai], 448, 0.76, rAll[ai] === heroRole);
      }
      if (imgs.former_keeper_boss && imgs.former_keeper_boss.naturalWidth) {
        var fk = imgs.former_keeper_boss, fh = 228, fw = fh * (fk.naturalWidth / fk.naturalHeight);
        blob(W * 0.70, 448, 72, 12, 'rgba(10,12,24,0.65)');
        ctx.drawImage(fk, W * 0.70 - fw * 0.5, 448 - fh, fw, fh);
      }
    }

    drawAtmosphere(t, 0, false);
  }

  function getBattleSlotPos(index, total) {
    if (vfx) {
      vfx.setEnemyCount(total);
      return vfx.getEnemySlotPos(index);
    }
    return { x: Math.round(W * 0.73), y: 374, scale: 1.0, slot: index };
  }

  // === 全新多敌人 × 六段式打击感战斗渲染舞台 ===
  function renderBattle(battle, wearingCloak, t, dt, targetIdx) {
    dt = Math.min(0.05, Math.max(0.001, dt || 0.016));
    var enemies = Array.isArray(battle.enemies) ? battle.enemies : [];
    var eCount = Math.max(1, enemies.length);
    if (vfx) {
      vfx.setViewport(W, H);
      vfx.setEnemyCount(eCount);
      vfx.step(dt);
    }
    var cam = vfx ? vfx.getCameraTransform() : { shakeX: 0, shakeY: 0, zoom: 1, hitstopping: false };
    var simDt = cam.hitstopping ? dt * 0.08 : dt;
    var damp = Math.exp(-10.5 * simDt);

    if (astrolabeTimer > 0) astrolabeTimer = Math.max(0, astrolabeTimer - simDt);
    for (var ea = 0; ea < 3; ea++) {
      enemyAnim[ea].recoil *= damp;
      enemyAnim[ea].lunge *= damp;
      if (enemyAnim[ea].flash > 0) enemyAnim[ea].flash = Math.max(0, enemyAnim[ea].flash - simDt);
      if (enemyAnim[ea].windup > 0) enemyAnim[ea].windup = Math.max(0, enemyAnim[ea].windup - simDt);
    }

    ctx.save();
    if (cam.zoom > 1.001) {
      ctx.translate(W * 0.56, H * 0.44);
      ctx.scale(cam.zoom, cam.zoom);
      ctx.translate(-W * 0.56, -H * 0.44);
    }
    ctx.translate(cam.shakeX, cam.shakeY);

    var primaryId = enemies[0] ? enemies[0].id : (battle.enemyId || 'ink_moth');
    var bgKey = 'hall';
    if (primaryId === 'ember_keeper' || primaryId === 'page_beast') bgKey = 'bell';
    else if (primaryId === 'former_keeper') bgKey = 'clock_back_former';
    else if (primaryId === 'lamp_puppet' || primaryId === 'rust_lamp_puppet' || primaryId === 'paper_tide_shadow' || primaryId === 'tide_page_crab') bgKey = 'bridge_night';
    else if (primaryId === 'mist_tide_warden' || primaryId === 'ink_tide_jelly') bgKey = 'hidden_vault_pier';
    else if (primaryId === 'paper_sentry' || primaryId === 'fog_lantern_wisp') bgKey = 'corridor_deep';
    if (!window.RiverArt || !window.RiverArt.battle(ctx,primaryId,W,H,t)) {
      drawCoverImage(imgs[bgKey] || imgs.hall, -16, -16, W + 32, H + 32);
    }

    var heroBaseX = Math.round(W * 0.24), floorY = Math.round(H * 0.52);
    blob(heroBaseX, floorY + 2, 128, 22, 'rgba(8,14,26,0.72)');
    blob(heroBaseX, floorY + 2, 92, 14, 'rgba(244,205,124,0.20)');

    // 能力牌常驻金色星轨光环（Power Aura）
    if (battle.activePowers && battle.activePowers.length > 0) {
      ctx.save();
      ctx.translate(heroBaseX, floorY + 3);
      ctx.scale(1, 0.24);
      ctx.rotate(-t * 1.2);
      ctx.strokeStyle = 'rgba(255,224,132,0.75)';
      ctx.lineWidth = 3.2;
      ctx.setLineDash([18, 8]);
      ctx.beginPath();
      ctx.arc(0, 0, 108, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // 雾灯照彻终结技星盘纸鲸背景演出
    if (astrolabeTimer > 0) {
      var au = 1 - astrolabeTimer / 1.05;
      var aAlpha = au < 0.2 ? (au / 0.2) : Math.max(0, 1 - (au - 0.2) / 0.8);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = aAlpha * 0.78;
      ctx.translate(W * 0.5, 290);
      ctx.rotate(au * 1.8);
      ctx.strokeStyle = '#ffdf84';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, 130 + au * 90, 0, Math.PI * 2);
      ctx.stroke();
      for (var ak = 0; ak < 7; ak++) {
        var angA = (ak * Math.PI * 2) / 7 + au * 2.2;
        var radA = 108 + au * 78;
        star(Math.cos(angA) * radA, Math.sin(angA) * radA, 16 * (1 - au * 0.4), ak % 2 ? '#9cf6ff' : '#fff5c8');
      }
      ctx.restore();
    }

    // 左侧主角（由 A 组六段式动作姿态控制器驱动：蓄力后仰 -> 挥斩前冲倾角 -> 架盾 -> 受击 -> 换阵跃入）
    var pose = vfx ? vfx.getHeroPoseState() : { dx: 0, dy: 0, lean: 0, scaleX: 1, scaleY: 1, flashAlpha: 0, shieldAlpha: 0, mode: 'idle' };
    var heroX = heroBaseX + pose.dx;
    var heroY = floorY + pose.dy;
    if (Side && battleHeroRig) {
      Side.advance(battleHeroRig, simDt, 0, 1, pose.mode === 'strike' || pose.mode === 'vc_swap', pose.mode === 'strike' ? 1 : 0);
    }
    if (pose.shieldAlpha > 0) {
      blob(heroX, heroY - 92, 135, 135, 'rgba(123,224,211,' + (pose.shieldAlpha * 0.85).toFixed(3) + ')');
    }
    if (pose.flashAlpha > 0) {
      blob(heroX, heroY - 92, 128, 128, 'rgba(255,104,96,' + (pose.flashAlpha * 0.95).toFixed(3) + ')');
    }
    ctx.save();
    ctx.translate(heroX, heroY);
    ctx.rotate(pose.lean || 0);
    ctx.scale(pose.scaleX || 1, pose.scaleY || 1);
    drawHeroRig(battle.roleId, battleHeroRig, 0, 0, 0.78, wearingCloak, battle.wornAtStart);
    ctx.restore();

    // 右侧 1~3 名敌方编队（按后排到前排顺序渲染保证正确遮挡）
    var order = [];
    for (var oi = 0; oi < enemies.length; oi++) order.push(oi);
    order.sort(function (a, b) {
      var pa = getBattleSlotPos(a, eCount), pb = getBattleSlotPos(b, eCount);
      return pa.y - pb.y;
    });

    for (var k = 0; k < order.length; k++) {
      var idx = order[k];
      var foe = enemies[idx];
      if (!foe || !foe.alive) continue;
      var slotPos = getBattleSlotPos(idx, eCount);
      var anim = enemyAnim[idx] || enemyAnim[0];
      var jitter = anim.flash > 0 ? (Math.random() - 0.5) * 14 : 0;
      var windShift = anim.windup > 0 ? 20 * (anim.windup / 0.22) : 0;
      var ex = slotPos.x + anim.lunge + anim.recoil + windShift + jitter;
      var ey = slotPos.y;
      var eScale = slotPos.scale || 1.0;
      var sq = anim.flash > 0 ? Math.min(1, anim.flash / 0.24) : 0;

      // 敌方脚下阴影、选中准星环、蓄力破势青环与终焉墨印紫环
      blob(ex, ey + 2, 118 * eScale, 20 * eScale, 'rgba(8,14,26,0.76)');
      if (idx === targetIdx && eCount > 1) {
        ctx.save();
        ctx.translate(ex, ey + 3);
        ctx.scale(1, 0.24);
        ctx.strokeStyle = 'rgba(255,226,132,0.86)';
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        ctx.arc(0, 0, 96 * eScale, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
      if (foe.breakTarget > 0 && !foe.broken) {
        ctx.save();
        ctx.translate(ex, ey + 3);
        ctx.scale(1, 0.24);
        ctx.rotate(t * 1.1 + idx);
        ctx.strokeStyle = 'rgba(123,224,211,0.78)';
        ctx.lineWidth = 3;
        ctx.setLineDash([14, 9]);
        ctx.beginPath();
        ctx.arc(0, 0, 104 * eScale, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
      if (foe.statuses && foe.statuses.doom > 0) {
        var dp = 0.55 + 0.45 * Math.sin(t * 5 + idx);
        blob(ex, ey - 85 * eScale, 92 * eScale, 106 * eScale, 'rgba(176,104,255,' + (0.18 + dp * 0.14).toFixed(3) + ')');
      }
      if (foe.inPhase2) {
        var p2p = 0.5 + 0.5 * Math.sin(t * 5.2);
        blob(ex, ey - 110 * eScale, (124 + p2p * 16) * eScale, (132 + p2p * 16) * eScale, 'rgba(235,76,58,' + (0.20 + p2p * 0.14).toFixed(3) + ')');
      }

      ctx.save();
      ctx.translate(ex, ey);
      var breathe = Math.sin(t * 2.6 + idx * 1.3);
      if (sq > 0) ctx.scale((1 - 0.15 * sq) * eScale, (1 + 0.15 * sq) * eScale);
      else ctx.scale((1 - 0.014 * breathe) * eScale, (1 + 0.020 * breathe) * eScale);

      if (window.FogTideArt.draw(ctx, foe.id, 0, 0, eCount >= 3 ? .81 : eCount === 2 ? .89 : 1, t + idx * .7, sq, foe.inPhase2)) {
        ctx.restore(); continue;
      }
      if (foe.id === 'ink_moth') {
        drawMothRig(0, -12, 0.90, t + idx * 0.4);
        if (sq > 0 && imgs.moth && imgs.moth.naturalWidth) {
          flashCtx.globalCompositeOperation = 'source-over';
          flashCtx.clearRect(0, 0, 360, 360);
          drawMothParts(flashCtx, 180, 318, 0.90, t + idx * 0.4, false);
          flashCtx.globalCompositeOperation = 'source-atop';
          flashCtx.fillStyle = '#fff9e6';
          flashCtx.fillRect(0, 0, 360, 360);
          ctx.save();
          ctx.globalAlpha = Math.min(0.88, sq * 1.1);
          ctx.drawImage(flashCanvas, -180, -330);
          ctx.restore();
        }
      } else if (foe.id === 'escort_page' && !(imgs.escort_page && imgs.escort_page.naturalWidth)) {
        drawEscortPageUnit(ctx, 0, 0, 0.92, t + idx, false);
        if (sq > 0) {
          ctx.save();
          ctx.globalAlpha = Math.min(0.88, sq);
          drawEscortPageUnit(ctx, 0, 0, 0.92, t + idx, true);
          ctx.restore();
        }
      } else if (foe.id === 'fog_wisp' && !(imgs.fog_wisp && imgs.fog_wisp.naturalWidth)) {
        drawFogWispUnit(ctx, 0, 0, 0.92, t + idx, false);
        if (sq > 0) {
          ctx.save();
          ctx.globalAlpha = Math.min(0.88, sq);
          drawFogWispUnit(ctx, 0, 0, 0.92, t + idx, true);
          ctx.restore();
        }
      } else {
        var eKey = {
          paper_sentry: 'paper_sentry',
          ember_keeper: 'warden',
          lamp_puppet: 'lamp_puppet',
          rust_lamp_puppet: 'lamp_puppet',
          page_beast: 'boss_bellbeast',
          former_keeper: 'former_keeper_boss',
          mist_tide_warden: 'former_keeper_boss',
          paper_tide_shadow: 'fear_tidelock_hound',
          tide_page_crab: 'fear_tidelock_hound',
          escort_page: 'escort_page',
          reed_paper_heron: 'escort_page',
          fog_wisp: 'fog_wisp',
          fog_lantern_wisp: 'fog_wisp',
          ink_tide_jelly: 'fog_wisp',
          fear_tidelock_hound: 'fear_tidelock_hound',
          fear_archive_specter: 'fear_archive_specter'
        }[foe.id] || 'paper_sentry';
        if (imgs[eKey] && imgs[eKey].naturalWidth) {
          var eiImg = imgs[eKey];
          var isSmallHover = (eKey === 'escort_page' || eKey === 'fog_wisp');
          var eh = isSmallHover
            ? (eCount >= 3 ? 182 : (eCount === 2 ? 196 : 210))
            : (eCount >= 3 ? 206 : (eCount === 2 ? 222 : 240));
          var ew = eh * (eiImg.naturalWidth / eiImg.naturalHeight);
          var floatY = isSmallHover ? (Math.sin(t * 3.1 + idx) * 9 - 22) : (Math.sin(t * 2.4 + idx) * 4.5);
          if (foe.id === 'fog_wisp') blob(0, -eh * 0.52 + floatY, 82, 86, 'rgba(128,214,255,0.28)');
          else if (foe.id === 'escort_page') blob(0, -eh * 0.48 + floatY, 74, 74, 'rgba(255,214,132,0.24)');
          ctx.drawImage(eiImg, -ew * 0.5, -eh + floatY, ew, eh);
          if (sq > 0) {
            flashCtx.globalCompositeOperation = 'source-over';
            flashCtx.clearRect(0, 0, 360, 360);
            var dw = Math.min(340, ew), dh = Math.min(340, eh);
            flashCtx.drawImage(eiImg, 180 - dw * 0.5, 340 - dh, dw, dh);
            flashCtx.globalCompositeOperation = 'source-atop';
            flashCtx.fillStyle = '#fffbe8';
            flashCtx.fillRect(0, 0, 360, 360);
            ctx.save();
            ctx.globalAlpha = Math.min(0.92, sq * 1.12);
            ctx.drawImage(flashCanvas, -180, -340 + floatY);
            ctx.restore();
          }
        }
      }
      ctx.restore();
    }

    if (vfx) {
      vfx.drawTargeting(ctx, battleHover, t);
      vfx.renderOverlay(ctx, t);
    }
    drawAtmosphere(t, 0, false);
    ctx.restore();
  }

  return {
    ZONES: ZONES,
    getZone: getZone,
    getBattleSlotPos: getBattleSlotPos,
    setViewport: setViewport,
    resetCamera: resetCamera,
    resetBattleFx: resetBattleFx,
    triggerBattleEvents: triggerBattleEvents,
    triggerEnemyWindup: triggerEnemyWindup,
    setBattleHover: setBattleHover,
    renderExplore: renderExplore,
    renderCover: renderCover,
    renderCutscene: renderCutscene,
    renderBattle: renderBattle
  };
}
