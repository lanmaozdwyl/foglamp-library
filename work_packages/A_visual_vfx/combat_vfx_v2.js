// 《雾灯图书馆》v1.0 六段式动作级战斗打击反馈引擎（《杀戮尖塔 1/2》×《另一个伊甸》）
// 隔离交付模块：work_packages/A_visual_vfx/combat_vfx_v2.js
// 严格兼容 Android WebView 87（零 ?.、??、replaceAll、.at()、Object.hasOwn、structuredClone，零外链）
(function (root) {
  'use strict';

  var TWO_PI = Math.PI * 2;

  function clamp(v, a, b) {
    return v < a ? a : (v > b ? b : v);
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function easeOutCubic(u) {
    var inv = 1 - clamp(u, 0, 1);
    return 1 - inv * inv * inv;
  }

  function easeOutBack(u) {
    var t = clamp(u, 0, 1) - 1;
    var s = 1.70158;
    return 1 + t * t * ((s + 1) * t + s);
  }

  function drawStar(ctx, x, y, r, color) {
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = color || '#fff4c4';
    ctx.beginPath();
    ctx.moveTo(0, -r);
    ctx.quadraticCurveTo(r * 0.1, -r * 0.08, r * 0.82, 0);
    ctx.quadraticCurveTo(r * 0.1, r * 0.1, 0, r);
    ctx.quadraticCurveTo(-r * 0.1, r * 0.1, -r * 0.82, 0);
    ctx.quadraticCurveTo(-r * 0.1, -r * 0.08, 0, -r);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function drawRadialGlow(ctx, x, y, rx, ry, color) {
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

  // 多敌人站位布局（支持 1~3 名敌人前后排错落排布）
  function getEnemySlotPos(index, count, W, H) {
    var w = W || 1280;
    var h = H || 720;
    var floorY = Math.round(h * 0.52);
    var total = clamp(count || 1, 1, 3);
    var idx = clamp(index || 0, 0, total - 1);
    if (total === 1) {
      return { x: Math.round(w * 0.73), y: floorY, scale: 1.0, slot: 0 };
    }
    if (total === 2) {
      var two = [
        { x: Math.round(w * 0.65), y: floorY + 12, scale: 0.96, slot: 0 },
        { x: Math.round(w * 0.81), y: floorY - 14, scale: 0.88, slot: 1 }
      ];
      return two[idx];
    }
    var three = [
      { x: Math.round(w * 0.60), y: floorY + 16, scale: 0.94, slot: 0 },
      { x: Math.round(w * 0.74), y: floorY - 4, scale: 0.90, slot: 1 },
      { x: Math.round(w * 0.86), y: floorY - 22, scale: 0.84, slot: 2 }
    ];
    return three[idx];
  }

  function getEnemySlots(count, W, H) {
    var total = clamp(count || 1, 1, 3);
    var out = [];
    for (var i = 0; i < total; i++) out.push(getEnemySlotPos(i, total, W, H));
    return out;
  }

  // 角色战斗关键帧姿态参数模板（提灯人 / 绘卷师 / 时计师）
  var ROLE_MOTION = {
    lantern: { lungeDist: 158, windupX: -18, leanStrike: 0.22, arcSpan: 2.35, color: '#ffe18a' },
    painter: { lungeDist: 176, windupX: -14, leanStrike: 0.26, arcSpan: 2.60, color: '#79e4ff' },
    clockmaker: { lungeDist: 168, windupX: -20, leanStrike: 0.19, arcSpan: 1.95, color: '#ffd97a' }
  };

  function createCombatVfxV2(options) {
    var opts = options || {};
    var W = opts.width || 1280;
    var H = opts.height || 720;
    var audioHook = typeof opts.onAudio === 'function' ? opts.onAudio : null;

    var state = {
      hitstopRemain: 0,
      impactFrameRemain: 0,
      impactColor: '#ffda72',
      shakeAmp: 0,
      shakeDirX: 1,
      shakeDirY: 0,
      camZoom: 0,
      speedLines: 0,
      astrolabe: 0,
      enemyCount: 1,
      heroPose: {
        roleId: 'lantern',
        mode: 'idle', // idle | windup | strike | guard | hurt | vc_swap
        t: 0,
        dur: 0.24,
        weaponStyle: 'lantern_mace',
        nextMode: 'idle',
        nextDur: 0,
        vcRoleId: '',
        flashAlpha: 0,
        shieldAlpha: 0
      },
      enemyStates: [
        { recoil: 0, lunge: 0, hitFlash: 0, armorFlash: 0, doomPulse: 0, windup: 0 },
        { recoil: 0, lunge: 0, hitFlash: 0, armorFlash: 0, doomPulse: 0, windup: 0 },
        { recoil: 0, lunge: 0, hitFlash: 0, armorFlash: 0, doomPulse: 0, windup: 0 }
      ],
      scheduledHits: [],
      afterimages: [],
      slashes: [],
      rings: [],
      sparks: [],
      shards: [],
      doomBlades: [],
      aoeWaves: [],
      vcBursts: [],
      popups: [],
      flyingCards: [],
      afterimageTick: 0
    };

    function setViewport(vw, vh) {
      W = Math.max(568, Math.round(vw || 1280));
      H = Math.max(320, Math.round(vh || 720));
    }

    function setEnemyCount(n) {
      state.enemyCount = clamp(n || 1, 1, 3);
    }

    function reset() {
      state.hitstopRemain = 0;
      state.impactFrameRemain = 0;
      state.shakeAmp = 0;
      state.camZoom = 0;
      state.speedLines = 0;
      state.astrolabe = 0;
      state.heroPose.mode = 'idle';
      state.heroPose.t = 0;
      state.heroPose.flashAlpha = 0;
      state.heroPose.shieldAlpha = 0;
      for (var i = 0; i < 3; i++) {
        state.enemyStates[i].recoil = 0;
        state.enemyStates[i].lunge = 0;
        state.enemyStates[i].hitFlash = 0;
        state.enemyStates[i].armorFlash = 0;
        state.enemyStates[i].doomPulse = 0;
        state.enemyStates[i].windup = 0;
      }
      state.scheduledHits = [];
      state.afterimages = [];
      state.slashes = [];
      state.rings = [];
      state.sparks = [];
      state.shards = [];
      state.doomBlades = [];
      state.aoeWaves = [];
      state.vcBursts = [];
      state.popups = [];
      state.flyingCards = [];
    }

    function emitAudio(sfxId, payload) {
      if (audioHook) {
        try { audioHook(sfxId, payload || {}); } catch (e) {}
      }
    }

    function heroBasePos() {
      return { x: Math.round(W * 0.24), y: Math.round(H * 0.52) };
    }

    function spawnSparks(x, y, count, color, speedMin, speedMax, dirBiasX, metallic) {
      var bias = typeof dirBiasX === 'number' ? dirBiasX : 0;
      for (var i = 0; i < count; i++) {
        var ang = Math.random() * TWO_PI;
        var sp = speedMin + Math.random() * (speedMax - speedMin);
        state.sparks.push({
          x: x + (Math.random() - 0.5) * 26,
          y: y + (Math.random() - 0.5) * 26,
          vx: Math.cos(ang) * sp + bias * (110 + Math.random() * 140),
          vy: Math.sin(ang) * sp - (metallic ? 95 : 55),
          r: metallic ? (2.0 + Math.random() * 3.0) : (2.4 + Math.random() * 4.4),
          streak: !!metallic,
          diamond: !metallic && i % 3 === 0,
          life: 0.30 + Math.random() * 0.28,
          maxLife: 0.58,
          color: color
        });
      }
    }

    // 护甲归零瞬间：多边形晶盾崩碎飞散粒子
    function spawnArmorShatter(x, y) {
      var count = 14;
      for (var i = 0; i < count; i++) {
        var ang = (i / count) * TWO_PI + (Math.random() - 0.5) * 0.32;
        var sp = 145 + Math.random() * 210;
        var sides = 3 + (i % 3);
        var pts = [];
        var rad = 8 + Math.random() * 11;
        for (var k = 0; k < sides; k++) {
          var pa = (k / sides) * TWO_PI + Math.random() * 0.4;
          var pr = rad * (0.65 + Math.random() * 0.5);
          pts.push([Math.cos(pa) * pr, Math.sin(pa) * pr]);
        }
        state.shards.push({
          x: x + Math.cos(ang) * 18,
          y: y - 78 + Math.sin(ang) * 18,
          vx: Math.cos(ang) * sp,
          vy: Math.sin(ang) * sp - 110,
          rot: Math.random() * TWO_PI,
          vrot: (Math.random() - 0.5) * 14,
          pts: pts,
          color: i % 2 === 0 ? '#a8f6ff' : '#ffe49e',
          edge: '#ffffff',
          life: 0.56 + Math.random() * 0.26,
          maxLife: 0.82
        });
      }
      state.rings.push({
        x: x, y: y - 78, r0: 18, r1: 158, t: 0, dur: 0.38,
        color: '#9cf6ff', thick: 6
      });
      spawnSparks(x, y - 78, 22, '#d8f6ff', 130, 340, 0, true);
      spawnPopup(x, y - 138, '🛡 破甲碎裂!', '#9cf6ff', 36, -180, 0, false);
      emitAudio('armor_shatter', { x: x, y: y });
    }

    function spawnPopup(x, y, text, color, size, vy, delay, tremble) {
      var py = y;
      for (var i = 0; i < state.popups.length; i++) {
        var ex = state.popups[i];
        if (Math.abs(ex.x - x) < 92 && Math.abs(ex.y - py) < 34) py -= 36;
      }
      state.popups.push({
        x: x + (Math.random() - 0.5) * 24,
        y: py,
        vx: (Math.random() - 0.5) * 52,
        vy: vy || -185,
        text: text,
        color: color || '#fff6df',
        strokeColor: tremble ? '#522600' : 'rgba(10,14,26,0.94)',
        size: size || 28,
        delay: delay || 0,
        tremble: !!tremble,
        life: tremble ? 1.12 : 0.92,
        maxLife: tremble ? 1.12 : 0.92
      });
    }

    function setHeroAction(roleId, mode, dur, weaponStyle, nextMode, nextDur) {
      var hp = state.heroPose;
      hp.roleId = roleId || hp.roleId || 'lantern';
      hp.mode = mode;
      hp.t = 0;
      hp.dur = dur || 0.22;
      hp.weaponStyle = weaponStyle || hp.weaponStyle;
      hp.nextMode = nextMode || 'idle';
      hp.nextDur = nextDur || 0;
    }

    function applyDirectionalShake(amp, dirX, dirY) {
      if (amp > state.shakeAmp) {
        state.shakeAmp = amp;
        state.shakeDirX = dirX || 1;
        state.shakeDirY = dirY || 0;
      }
    }

    function applyHitstop(ms) {
      var secs = clamp((ms || 35) / 1000, 0.02, 0.14);
      if (secs > state.hitstopRemain) state.hitstopRemain = secs;
    }

    function applyImpactFrame(color) {
      state.impactFrameRemain = Math.max(state.impactFrameRemain, 0.040); // 40ms 高反差黑金漫画闪帧
      state.impactColor = color || '#ffda72';
    }

    // 单个受击片段落地执行（供多段连击逐拍触发）
    function executeHitSlice(slice) {
      var targets = slice.targetIndex === -1 ? getEnemySlots(state.enemyCount, W, H) : [getEnemySlotPos(slice.targetIndex, state.enemyCount, W, H)];
      var hit = slice.hit || {};
      var dmg = hit.dmg || 0;
      var blocked = hit.blocked || 0;
      var crit = !!hit.crit;
      var armorBroke = !!hit.armorBroke;
      var style = slice.weaponStyle || 'lantern_mace';
      var isEnemyActor = String(slice.actor || '').indexOf('enemy') === 0;

      if (isEnemyActor) {
        var hPos = heroBasePos();
        var eIdx = parseInt(String(slice.actor).split('_')[1], 10) || 0;
        var es = state.enemyStates[clamp(eIdx, 0, 2)];
        es.lunge = -132;
        if (dmg > 0) {
          setHeroAction(state.heroPose.roleId, 'hurt', 0.22, style, 'idle', 0);
          state.heroPose.flashAlpha = 0.34;
          applyDirectionalShake(crit ? 12 : 8.5, -1, 0.25);
          applyHitstop(crit ? 65 : 35);
          state.slashes.push({ style: 'heavy_crush', x: hPos.x, y: hPos.y - 76, angle: 0.58, t: 0, dur: 0.34, scale: 1.1 });
          spawnSparks(hPos.x, hPos.y - 76, 18, '#ff8d7a', 110, 290, -1, false);
          spawnPopup(hPos.x, hPos.y - 120, '-' + dmg, '#ff8c80', dmg >= 12 ? 38 : 28, -180, 0, crit);
          emitAudio('hurt', { dmg: dmg });
        }
        if (blocked > 0) {
          state.heroPose.shieldAlpha = 0.44;
          spawnSparks(hPos.x + 22, hPos.y - 78, 14, '#c7e9ff', 100, 250, 0.4, true);
          emitAudio('armor_hit', { blocked: blocked });
          if (dmg === 0) spawnPopup(hPos.x, hPos.y - 122, '🛡 格挡 ' + blocked, '#8cf5e8', 28, -145, 0, false);
        }
        if (armorBroke) spawnArmorShatter(hPos.x, hPos.y);
        return;
      }

      // 玩家或同伴击中敌方 1~3 目标
      if (style === 'aoe_wave' && slice.hitIndex === 0) {
        state.aoeWaves.push({
          sx: heroBasePos().x + 40,
          ex: Math.round(W * 0.92),
          y: Math.round(H * 0.45),
          t: 0,
          dur: 0.48
        });
      }

      for (var ti = 0; ti < targets.length; ti++) {
        var tg = targets[ti];
        var eSt = state.enemyStates[tg.slot];
        eSt.recoil = crit || dmg >= 15 ? 44 : 28;
        eSt.hitFlash = crit ? 0.30 : 0.20;

        var hitX = tg.x;
        var hitY = tg.y - 84;

        // 4 类差异化武器物理打击特效
        if (style === 'lantern_mace') {
          state.slashes.push({ style: 'lantern_mace', x: hitX, y: hitY, angle: -0.45 + slice.hitIndex * 0.36, t: 0, dur: 0.36, scale: crit ? 1.38 : 1.12 });
          spawnSparks(hitX, hitY, crit ? 26 : 16, '#ffd876', 130, 370, 1, false);
        } else if (style === 'ink_slash') {
          state.slashes.push({ style: 'ink_slash', x: hitX, y: hitY, angle: (slice.hitIndex % 2 === 0 ? -0.62 : 0.56), t: 0, dur: 0.34, scale: crit ? 1.34 : 1.10 });
          spawnSparks(hitX, hitY, crit ? 24 : 15, '#6fe3ff', 125, 350, 0.9, false);
        } else if (style === 'clock_pierce') {
          state.slashes.push({ style: 'clock_pierce', x: hitX, y: hitY, angle: 0, t: 0, dur: 0.38, scale: crit ? 1.32 : 1.08 });
          spawnSparks(hitX, hitY, crit ? 22 : 14, '#ffe18c', 140, 390, 1.1, true);
        } else if (style === 'aoe_wave') {
          state.slashes.push({ style: 'ink_slash', x: hitX, y: hitY, angle: -0.22, t: 0, dur: 0.36, scale: 1.16 });
          spawnSparks(hitX, hitY, 16, '#8cebff', 120, 320, 1, false);
        } else {
          state.slashes.push({ style: 'heavy_crush', x: hitX, y: hitY, angle: -0.3, t: 0, dur: 0.40, scale: 1.35 });
          spawnSparks(hitX, hitY, 24, '#ffb27a', 140, 390, 1, false);
        }

        state.rings.push({
          x: hitX, y: hitY,
          r0: 16, r1: crit ? 164 : 118,
          t: 0, dur: 0.32,
          color: style === 'ink_slash' || style === 'aoe_wave' ? '#79e4ff' : '#ffe088',
          thick: crit ? 6 : 4
        });

        // 命中护甲金属火花
        if (blocked > 0) {
          eSt.armorFlash = 0.24;
          spawnSparks(hitX - 18, hitY, 14, '#d9eefc', 120, 310, -0.4, true);
          spawnSparks(hitX - 18, hitY, 8, '#ffd478', 110, 260, -0.3, true);
          emitAudio('armor_hit', { blocked: blocked, hitIndex: slice.hitIndex });
          if (dmg === 0) {
            spawnPopup(hitX, hitY - 38, '格挡 -' + blocked, '#bcd9ee', 26, -150, 0, false);
          }
        }

        // 护甲归零瞬间触发 Armor Shatter
        if (armorBroke) {
          spawnArmorShatter(tg.x, tg.y);
        }

        // 按伤害量级动态缩放弹跳数字（普通 28px / 重击 38px / 暴击或处决 50px 熔金微颤）
        if (dmg > 0) {
          var popSize = crit ? 50 : (dmg >= 12 ? 38 : 28);
          var popCol = crit ? '#ffea75' : (dmg >= 12 ? '#ffd27a' : '#fff6e0');
          var label = crit ? ('★ -' + dmg + '!') : ('-' + dmg);
          spawnPopup(hitX + (slice.hitIndex % 2 === 0 ? -12 : 12), hitY - 46 - slice.hitIndex * 10, label, popCol, popSize, crit ? -235 : (dmg >= 12 ? -205 : -175), 0, crit);
        }
      }

      // 分级顿帧 + 暴击黑金闪帧 + 定向震屏 + 递进连击音效
      var hs = slice.hitstopMs || (crit ? 95 : (dmg >= 12 ? 65 : 35));
      applyHitstop(hs);
      if (slice.impactFrame || crit || armorBroke) {
        applyImpactFrame(style === 'ink_slash' ? '#7de8ff' : '#ffda72');
        state.speedLines = Math.max(state.speedLines, 0.34);
        state.camZoom = Math.max(state.camZoom, 0.052);
      } else {
        state.camZoom = Math.max(state.camZoom, 0.02);
      }
      applyDirectionalShake(crit ? 14 : (dmg >= 12 ? 9.5 : 5.5), 1, 0.15);
      emitAudio('combo_hit', { hitIndex: slice.hitIndex, weaponStyle: style, crit: crit, dmg: dmg });
    }

    // 统一接收蓝图契约 BattleFxEvent
    function trigger(ev) {
      if (!ev || !ev.type) return;
      var t = ev.type;
      var roleId = ev.roleId || state.heroPose.roleId || 'lantern';
      var style = ev.weaponStyle || (roleId === 'painter' ? 'ink_slash' : (roleId === 'clockmaker' ? 'clock_pierce' : 'lantern_mace'));
      var tIdx = typeof ev.targetIndex === 'number' ? ev.targetIndex : 0;

      if (t === 'card_cast') {
        var hPos = heroBasePos();
        var endPos = tIdx === -1 ? { x: Math.round(W * 0.72), y: Math.round(H * 0.45) } : getEnemySlotPos(tIdx, state.enemyCount, W, H);
        state.flyingCards.push({
          sx: ev.cardX || Math.round(W * 0.5),
          sy: ev.cardY || Math.round(H * 0.86),
          cx: Math.round((W * 0.5 + endPos.x) * 0.5),
          cy: Math.min(hPos.y, endPos.y) - 130,
          ex: endPos.x,
          ey: endPos.y - 78,
          t: 0,
          dur: 0.20,
          color: (ROLE_MOTION[roleId] && ROLE_MOTION[roleId].color) || '#ffe28c'
        });
        setHeroAction(roleId, 'windup', 0.045, style, 'strike', 0.22);
        emitAudio('card', { roleId: roleId });
        return;
      }

      if (t === 'attack_hit') {
        var isEnemy = String(ev.actor || '').indexOf('enemy') === 0;
        if (!isEnemy) {
          // 45ms 蓄力前摇 → 踏步重击
          setHeroAction(roleId, 'windup', 0.045, style, 'strike', 0.24);
        }
        var hits = Array.isArray(ev.hits) && ev.hits.length ? ev.hits : [{ dmg: ev.dmg || 6, blocked: ev.blocked || 0, crit: !!ev.crit, armorBroke: !!ev.armorBroke }];
        for (var i = 0; i < hits.length; i++) {
          state.scheduledHits.push({
            delay: (isEnemy ? 0.03 : 0.045) + i * 0.085,
            hitIndex: i,
            actor: ev.actor || 'hero',
            targetIndex: tIdx,
            weaponStyle: style,
            hit: hits[i],
            hitstopMs: ev.hitstopMs || (hits[i].crit ? 95 : ((hits[i].dmg || 0) >= 12 ? 65 : 35)),
            impactFrame: !!(ev.impactFrame || hits[i].crit)
          });
        }
        return;
      }

      if (t === 'armor_shatter') {
        var shPos = tIdx === -1 ? getEnemySlotPos(0, state.enemyCount, W, H) : getEnemySlotPos(tIdx, state.enemyCount, W, H);
        spawnArmorShatter(shPos.x, shPos.y);
        applyHitstop(ev.hitstopMs || 65);
        applyDirectionalShake(11, 1, 0.2);
        if (ev.impactFrame !== false) applyImpactFrame('#9cf6ff');
        return;
      }

      if (t === 'break_stun') {
        var bPos = getEnemySlotPos(tIdx < 0 ? 0 : tIdx, state.enemyCount, W, H);
        state.enemyStates[bPos.slot].recoil = 52;
        state.enemyStates[bPos.slot].hitFlash = 0.34;
        applyHitstop(ev.hitstopMs || 95);
        applyImpactFrame('#7be0ff');
        applyDirectionalShake(15, 1, 0.1);
        state.camZoom = 0.062;
        state.speedLines = 0.44;
        state.rings.push({ x: bPos.x, y: bPos.y - 84, r0: 20, r1: 195, t: 0, dur: 0.44, color: '#7be0ff', thick: 7 });
        spawnSparks(bPos.x, bPos.y - 84, 30, '#9cf6ff', 140, 420, 0, true);
        spawnPopup(bPos.x, bPos.y - 148, '⚡ 破势击晕!', '#7be0ff', 42, -210, 0, true);
        emitAudio('heavy_impact', { breakStun: true });
        return;
      }

      if (t === 'doom_execute') {
        var dTargets = tIdx === -1 ? getEnemySlots(state.enemyCount, W, H) : [getEnemySlotPos(tIdx, state.enemyCount, W, H)];
        for (var di = 0; di < dTargets.length; di++) {
          var dtg = dTargets[di];
          state.enemyStates[dtg.slot].doomPulse = 0.65;
          state.enemyStates[dtg.slot].hitFlash = 0.38;
          state.doomBlades.push({ x: dtg.x, y: dtg.y - 90, t: 0, dur: 0.62 });
          spawnSparks(dtg.x, dtg.y - 90, 28, '#c89bff', 120, 390, 0, false);
          spawnSparks(dtg.x, dtg.y - 90, 18, '#ffda72', 110, 310, 0, true);
          spawnPopup(dtg.x, dtg.y - 145, '☠ 终焉斩杀!', '#ffea75', 50, -230, 0, true);
        }
        applyHitstop(ev.hitstopMs || 95);
        applyImpactFrame('#d4a6ff');
        applyDirectionalShake(16, 0, 1);
        state.camZoom = 0.072;
        state.speedLines = 0.52;
        emitAudio('doom_execute', { targetIndex: tIdx });
        return;
      }

      if (t === 'guard_up') {
        var gp = heroBasePos();
        setHeroAction(roleId, 'guard', 0.32, style, 'idle', 0);
        state.heroPose.shieldAlpha = 0.52;
        state.rings.push({ x: gp.x, y: gp.y - 78, r0: 22, r1: 128, t: 0, dur: 0.42, color: '#7be0d3', thick: 4.5 });
        state.slashes.push({ style: 'shield_hex', x: gp.x, y: gp.y - 78, angle: 0, t: 0, dur: 0.48, scale: 1.06 });
        spawnSparks(gp.x, gp.y - 78, 16, '#8df2e6', 70, 210, 0, false);
        var blk = (ev.hits && ev.hits[0] && ev.hits[0].blocked) || ev.block || 0;
        if (blk > 0) spawnPopup(gp.x, gp.y - 134, '+' + blk + ' 护盾', '#8cf5e8', 30, -155, 0, false);
        emitAudio('guard', { block: blk });
        return;
      }

      if (t === 'vc_swap') {
        var vp = heroBasePos();
        state.heroPose.vcRoleId = ev.newRoleId || roleId;
        setHeroAction(ev.newRoleId || roleId, 'vc_swap', 0.48, style, 'idle', 0);
        state.vcBursts.push({ x: vp.x, y: vp.y - 74, t: 0, dur: 0.62, label: ev.label || '换阵战吼 · VC!' });
        for (var vi = 0; vi < 2; vi++) {
          state.rings.push({ x: vp.x, y: vp.y - 74, r0: 20 + vi * 18, r1: 190 + vi * 45, t: -vi * 0.08, dur: 0.50, color: vi === 0 ? '#ffe58f' : '#7be0ff', thick: 5 - vi });
        }
        spawnSparks(vp.x, vp.y - 74, 26, '#ffe58f', 120, 340, 0.6, false);
        spawnPopup(vp.x + 28, vp.y - 152, ev.label || '✦ 换阵战吼!', '#ffe892', 36, -165, 0, false);
        applyDirectionalShake(7, 1, 0);
        emitAudio('vc_horn', { roleId: ev.newRoleId || roleId });
        return;
      }

      if (t === 'potion_use') {
        var pp = heroBasePos();
        var pCol = ev.color || '#ffd573';
        state.rings.push({ x: pp.x, y: pp.y - 72, r0: 16, r1: 126, t: 0, dur: 0.44, color: pCol, thick: 4 });
        spawnSparks(pp.x, pp.y - 72, 20, pCol, 75, 220, 0, false);
        spawnPopup(pp.x, pp.y - 138, ev.label || '雾灯灵油生效!', pCol, 32, -160, 0, false);
        emitAudio('potion_drink', { oilId: ev.oilId || '' });
        return;
      }

      if (t === 'resonance_burst') {
        state.astrolabe = 1.05;
        state.camZoom = 0.074;
        state.speedLines = 0.56;
        applyHitstop(ev.hitstopMs || 95);
        applyImpactFrame('#ffea88');
        applyDirectionalShake(16, 1, 0.15);
        setHeroAction(roleId, 'strike', 0.36, 'aoe_wave', 'idle', 0);
        state.aoeWaves.push({ sx: heroBasePos().x + 20, ex: Math.round(W * 0.94), y: Math.round(H * 0.45), t: 0, dur: 0.56 });
        var rTargets = tIdx === -1 ? getEnemySlots(state.enemyCount, W, H) : [getEnemySlotPos(tIdx, state.enemyCount, W, H)];
        var rHit = (ev.hits && ev.hits[0]) || { dmg: ev.dmg || 24, crit: true };
        for (var ri = 0; ri < rTargets.length; ri++) {
          var rt = rTargets[ri];
          state.enemyStates[rt.slot].recoil = 54;
          state.enemyStates[rt.slot].hitFlash = 0.36;
          spawnSparks(rt.x, rt.y - 84, 30, '#ffe89c', 150, 420, 1, false);
          spawnPopup(rt.x, rt.y - 140, '★ 雾灯共鸣 -' + (rHit.dmg || 24), '#ffea84', 50, -235, 0, true);
        }
        emitAudio('legendary', { resonance: true });
      }
    }

    // 读取角色当前战斗姿态插值（供 world.js 与 rig_side/rig_companions 驱动）
    function getHeroPoseState() {
      var hp = state.heroPose;
      var rm = ROLE_MOTION[hp.roleId] || ROLE_MOTION.lantern;
      var u = hp.dur > 0 ? clamp(hp.t / hp.dur, 0, 1) : 1;
      var dx = 0, dy = 0, lean = 0, scaleX = 1, scaleY = 1, raise = 0, weaponArc = 0;
      if (hp.mode === 'windup') {
        var wu = easeOutCubic(u);
        dx = rm.windupX * wu;
        lean = -0.14 * wu;
        scaleX = 1 + 0.05 * wu;
        scaleY = 1 - 0.05 * wu;
        raise = 0.72 * wu;
      } else if (hp.mode === 'strike') {
        var snap = u < 0.34 ? easeOutCubic(u / 0.34) : (1 - easeOutCubic((u - 0.34) / 0.66));
        dx = rm.lungeDist * snap;
        lean = rm.leanStrike * snap;
        scaleX = 1 + 0.08 * snap;
        scaleY = 1 - 0.05 * snap;
        raise = 1.0 * snap;
        weaponArc = rm.arcSpan * clamp(u / 0.55, 0, 1);
      } else if (hp.mode === 'guard') {
        var gu = u < 0.3 ? easeOutCubic(u / 0.3) : (1 - (u - 0.3) * 0.4);
        dx = 22 * gu;
        scaleX = 1 + 0.04 * gu;
        scaleY = 1 - 0.06 * gu;
        raise = 0.95 * gu;
      } else if (hp.mode === 'hurt') {
        var hu = 1 - easeOutCubic(u);
        dx = -36 * hu;
        lean = -0.20 * hu;
        scaleX = 1 - 0.08 * hu;
        scaleY = 1 + 0.09 * hu;
      } else if (hp.mode === 'vc_swap') {
        var lu = easeOutCubic(u);
        dx = lerp(-175, 0, lu);
        dy = -Math.sin(u * Math.PI) * 110;
        lean = lerp(0.24, 0, lu);
        raise = Math.sin(u * Math.PI);
      }
      return {
        roleId: hp.roleId,
        mode: hp.mode,
        progress: u,
        dx: dx,
        dy: dy,
        lean: lean,
        scaleX: scaleX,
        scaleY: scaleY,
        raise: raise,
        weaponArc: weaponArc,
        flashAlpha: hp.flashAlpha,
        shieldAlpha: hp.shieldAlpha,
        vcActive: hp.mode === 'vc_swap'
      };
    }

    function getCameraTransform() {
      var sh = state.shakeAmp > 0.25 ? state.shakeAmp : 0;
      var jitterX = sh ? ((Math.random() - 0.5) * 1.4 + state.shakeDirX * 0.5) * sh : 0;
      var jitterY = sh ? ((Math.random() - 0.5) * 1.4 + state.shakeDirY * 0.5) * sh : 0;
      return {
        shakeX: jitterX,
        shakeY: jitterY,
        zoom: 1 + state.camZoom,
        hitstopping: state.hitstopRemain > 0,
        impactFrame: state.impactFrameRemain > 0
      };
    }

    function step(rawDt) {
      var dt = clamp(rawDt || 0.016, 0.001, 0.06);
      if (state.impactFrameRemain > 0) state.impactFrameRemain = Math.max(0, state.impactFrameRemain - dt);
      if (state.hitstopRemain > 0) {
        state.hitstopRemain = Math.max(0, state.hitstopRemain - dt);
        dt *= 0.05; // 顿帧期间动作冻结至 5% 极慢速
      }

      // 推进定时多段连击
      for (var si = state.scheduledHits.length - 1; si >= 0; si--) {
        var sh = state.scheduledHits[si];
        sh.delay -= dt;
        if (sh.delay <= 0) {
          state.scheduledHits.splice(si, 1);
          executeHitSlice(sh);
        }
      }

      // 推进主角动作状态机
      var hp = state.heroPose;
      if (hp.mode !== 'idle') {
        hp.t += dt;
        if (hp.mode === 'strike' || hp.mode === 'vc_swap') {
          state.afterimageTick -= dt;
          if (state.afterimageTick <= 0) {
            state.afterimageTick = 0.035;
            var ps = getHeroPoseState();
            var bp = heroBasePos();
            state.afterimages.push({
              x: bp.x + ps.dx,
              y: bp.y + ps.dy,
              color: hp.mode === 'vc_swap' ? '#ffe58f' : ((ROLE_MOTION[hp.roleId] && ROLE_MOTION[hp.roleId].color) || '#ffe28c'),
              life: 0.22,
              maxLife: 0.22
            });
            if (state.afterimages.length > 5) state.afterimages.shift();
          }
        }
        if (hp.t >= hp.dur) {
          hp.mode = hp.nextMode || 'idle';
          hp.t = 0;
          hp.dur = hp.nextDur || 0.20;
          hp.nextMode = 'idle';
          hp.nextDur = 0;
        }
      }
      if (hp.flashAlpha > 0) hp.flashAlpha = Math.max(0, hp.flashAlpha - dt * 1.4);
      if (hp.shieldAlpha > 0) hp.shieldAlpha = Math.max(0, hp.shieldAlpha - dt * 1.2);

      // 阻尼衰减
      var damp = Math.exp(-10.5 * dt);
      state.shakeAmp *= Math.exp(-13.5 * dt);
      state.camZoom *= Math.exp(-7.5 * dt);
      if (state.speedLines > 0) state.speedLines = Math.max(0, state.speedLines - dt);
      if (state.astrolabe > 0) state.astrolabe = Math.max(0, state.astrolabe - dt);

      for (var ei = 0; ei < 3; ei++) {
        var es = state.enemyStates[ei];
        es.recoil *= damp;
        es.lunge *= damp;
        if (es.hitFlash > 0) es.hitFlash = Math.max(0, es.hitFlash - dt);
        if (es.armorFlash > 0) es.armorFlash = Math.max(0, es.armorFlash - dt);
        if (es.doomPulse > 0) es.doomPulse = Math.max(0, es.doomPulse - dt);
        if (es.windup > 0) es.windup = Math.max(0, es.windup - dt);
      }

      // 更新各类特效队列
      for (var ai = state.afterimages.length - 1; ai >= 0; ai--) {
        state.afterimages[ai].life -= dt;
        if (state.afterimages[ai].life <= 0) state.afterimages.splice(ai, 1);
      }
      for (var fi = state.flyingCards.length - 1; fi >= 0; fi--) {
        state.flyingCards[fi].t += dt;
        if (state.flyingCards[fi].t >= state.flyingCards[fi].dur) state.flyingCards.splice(fi, 1);
      }
      for (var sli = state.slashes.length - 1; sli >= 0; sli--) {
        state.slashes[sli].t += dt;
        if (state.slashes[sli].t >= state.slashes[sli].dur) state.slashes.splice(sli, 1);
      }
      for (var ri = state.rings.length - 1; ri >= 0; ri--) {
        state.rings[ri].t += dt;
        if (state.rings[ri].t >= state.rings[ri].dur) state.rings.splice(ri, 1);
      }
      for (var wi = state.aoeWaves.length - 1; wi >= 0; wi--) {
        state.aoeWaves[wi].t += dt;
        if (state.aoeWaves[wi].t >= state.aoeWaves[wi].dur) state.aoeWaves.splice(wi, 1);
      }
      for (var di = state.doomBlades.length - 1; di >= 0; di--) {
        state.doomBlades[di].t += dt;
        if (state.doomBlades[di].t >= state.doomBlades[di].dur) state.doomBlades.splice(di, 1);
      }
      for (var vi = state.vcBursts.length - 1; vi >= 0; vi--) {
        state.vcBursts[vi].t += dt;
        if (state.vcBursts[vi].t >= state.vcBursts[vi].dur) state.vcBursts.splice(vi, 1);
      }
      for (var ki = state.sparks.length - 1; ki >= 0; ki--) {
        var sp = state.sparks[ki];
        sp.life -= dt;
        if (sp.life <= 0) { state.sparks.splice(ki, 1); continue; }
        sp.x += sp.vx * dt;
        sp.y += sp.vy * dt;
        sp.vy += 460 * dt;
      }
      for (var hi = state.shards.length - 1; hi >= 0; hi--) {
        var sd = state.shards[hi];
        sd.life -= dt;
        if (sd.life <= 0) { state.shards.splice(hi, 1); continue; }
        sd.x += sd.vx * dt;
        sd.y += sd.vy * dt;
        sd.vy += 580 * dt;
        sd.rot += sd.vrot * dt;
      }
      for (var pi = state.popups.length - 1; pi >= 0; pi--) {
        var pp = state.popups[pi];
        if (pp.delay > 0) { pp.delay -= dt; continue; }
        pp.life -= dt;
        if (pp.life <= 0) { state.popups.splice(pi, 1); continue; }
        pp.x += pp.vx * dt;
        pp.y += pp.vy * dt;
        pp.vy += 410 * dt;
      }
    }

    // 渲染所有打击特效层（在角色与敌人绘完后调用）
    function renderOverlay(ctx, t) {
      if (!ctx) return;
      var now = t || 0;

      // 1. 残影光晕（含换阵跃入残影）
      for (var ai = 0; ai < state.afterimages.length; ai++) {
        var ag = state.afterimages[ai];
        var aa = (ag.life / ag.maxLife) * 0.42;
        drawRadialGlow(ctx, ag.x, ag.y - 72, 46, 78, ag.color);
        ctx.save();
        ctx.globalAlpha = aa;
        ctx.strokeStyle = ag.color;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.ellipse(ag.x, ag.y - 72, 26, 56, 0.14, 0, TWO_PI);
        ctx.stroke();
        ctx.restore();
      }

      // 2. 全体 AOE 新月纸鲸浪潮
      for (var wi = 0; wi < state.aoeWaves.length; wi++) {
        var wv = state.aoeWaves[wi];
        var wu = clamp(wv.t / wv.dur, 0, 1);
        var wx = lerp(wv.sx, wv.ex, easeOutCubic(wu));
        var wa = wu < 0.2 ? wu / 0.2 : Math.max(0, 1 - (wu - 0.2) / 0.8);
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = wa * 0.88;
        ctx.translate(wx, wv.y - Math.sin(wu * Math.PI) * 34);
        ctx.fillStyle = '#6fe3ff';
        ctx.beginPath();
        ctx.moveTo(-110, 48);
        ctx.quadraticCurveTo(-18, -72, 86, -12);
        ctx.quadraticCurveTo(22, 18, 42, 62);
        ctx.quadraticCurveTo(-30, 32, -110, 48);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#fff7d2';
        ctx.lineWidth = 3;
        ctx.stroke();
        drawStar(ctx, 56, -8, 22, '#ffffff');
        ctx.restore();
      }

      // 3. 飞牌幻影与冲击环
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (var fi = 0; fi < state.flyingCards.length; fi++) {
        var fc = state.flyingCards[fi];
        var fu = clamp(fc.t / fc.dur, 0, 1);
        var inv = 1 - fu;
        var fx = inv * inv * fc.sx + 2 * inv * fu * fc.cx + fu * fu * fc.ex;
        var fy = inv * inv * fc.sy + 2 * inv * fu * fc.cy + fu * fu * fc.ey;
        ctx.save();
        ctx.translate(fx, fy);
        ctx.rotate((fu - 0.3) * 0.8);
        ctx.scale(1 - fu * 0.55, 1 - fu * 0.55);
        ctx.globalAlpha = (1 - fu * 0.65) * 0.9;
        ctx.fillStyle = 'rgba(255,244,210,0.34)';
        ctx.strokeStyle = fc.color;
        ctx.lineWidth = 3;
        ctx.fillRect(-44, -60, 88, 120);
        ctx.strokeRect(-44, -60, 88, 120);
        drawStar(ctx, 0, 0, 22, '#ffffff');
        ctx.restore();
      }
      for (var ri = 0; ri < state.rings.length; ri++) {
        var rg = state.rings[ri];
        if (rg.t < 0) continue;
        var ru = clamp(rg.t / rg.dur, 0, 1);
        var rad = lerp(rg.r0, rg.r1, easeOutCubic(ru));
        ctx.globalAlpha = (1 - ru) * 0.84;
        ctx.strokeStyle = rg.color;
        ctx.lineWidth = rg.thick * (1 - ru * 0.6);
        ctx.beginPath();
        ctx.arc(rg.x, rg.y, rad, 0, TWO_PI);
        ctx.stroke();
      }
      ctx.restore();

      // 4. 4 类差异化武器刀光 / 穿刺光束 / 六芒护盾
      for (var sli = 0; sli < state.slashes.length; sli++) {
        var sl = state.slashes[sli];
        var u = clamp(sl.t / sl.dur, 0, 1);
        var alpha = u < 0.22 ? u / 0.22 : Math.max(0, 1 - (u - 0.22) / 0.78);
        ctx.save();
        ctx.translate(sl.x, sl.y);
        ctx.scale(sl.scale, sl.scale);
        ctx.globalAlpha = alpha;
        ctx.globalCompositeOperation = 'lighter';

        if (sl.style === 'shield_hex') {
          var sr = 62 + u * 64;
          ctx.strokeStyle = '#7be0d3';
          ctx.lineWidth = 4 * (1 - u * 0.5);
          ctx.beginPath();
          for (var k = 0; k < 6; k++) {
            var a = (k * Math.PI) / 3 + u * 0.25;
            if (k === 0) ctx.moveTo(Math.cos(a) * sr, Math.sin(a) * sr);
            else ctx.lineTo(Math.cos(a) * sr, Math.sin(a) * sr);
          }
          ctx.closePath();
          ctx.stroke();
        } else if (sl.style === 'clock_pierce') {
          // 黄铜齿轮精准穿刺光束 + 刻度崩散
          ctx.strokeStyle = '#ffe38c';
          ctx.lineWidth = 8 * (1 - u * 0.6);
          ctx.beginPath();
          ctx.moveTo(-160, 0);
          ctx.lineTo(130, 0);
          ctx.stroke();
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 3 * (1 - u * 0.5);
          ctx.beginPath();
          ctx.moveTo(-140, 0);
          ctx.lineTo(120, 0);
          ctx.stroke();
          var cr = 36 + u * 84;
          ctx.rotate(u * 1.6);
          ctx.strokeStyle = '#ffd978';
          ctx.lineWidth = 3 * (1 - u * 0.45);
          ctx.beginPath();
          ctx.arc(0, 0, cr, 0, TWO_PI);
          ctx.stroke();
          for (var tk = 0; tk < 12; tk++) {
            var ta = (tk * Math.PI) / 6;
            ctx.beginPath();
            ctx.moveTo(Math.cos(ta) * (cr - 10), Math.sin(ta) * (cr - 10));
            ctx.lineTo(Math.cos(ta) * (cr + 8), Math.sin(ta) * (cr + 8));
            ctx.stroke();
          }
        } else if (sl.style === 'ink_slash') {
          // 海蓝书法凌厉双斩
          ctx.rotate(sl.angle);
          for (var d = -1; d <= 1; d += 2) {
            ctx.fillStyle = d < 0 ? '#5cd8ff' : '#dffbff';
            ctx.beginPath();
            ctx.moveTo(-125, d * 10);
            ctx.quadraticCurveTo(0, -46 + d * 12, 134, -4 + d * 6);
            ctx.quadraticCurveTo(0, -14 + d * 8, -125, d * 10);
            ctx.closePath();
            ctx.fill();
          }
          drawStar(ctx, 22, -12, 26 * (1 - u * 0.4), '#ffffff');
        } else {
          // lantern_mace 暖金重击弧光 / heavy_crush 绯红重锤
          ctx.rotate(sl.angle);
          var cMain = sl.style === 'heavy_crush' ? '#ff7d6b' : '#ffcf63';
          var cCore = sl.style === 'heavy_crush' ? '#ffe0d6' : '#fffbe6';
          ctx.fillStyle = cMain;
          ctx.beginPath();
          ctx.moveTo(-126, 18);
          ctx.quadraticCurveTo(10, -68, 138, -8);
          ctx.quadraticCurveTo(8, -18, -126, 18);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = cCore;
          ctx.beginPath();
          ctx.moveTo(-98, 10);
          ctx.quadraticCurveTo(8, -44, 110, -5);
          ctx.quadraticCurveTo(6, -14, -98, 10);
          ctx.closePath();
          ctx.fill();
          drawStar(ctx, 18, -16, 44 * (1 - u * 0.45), cCore);
        }
        ctx.restore();
      }

      // 5. 终焉斩杀（Doom Execute）：巨型合拢书页与断头墨刃
      for (var di = 0; di < state.doomBlades.length; di++) {
        var db = state.doomBlades[di];
        var du = clamp(db.t / db.dur, 0, 1);
        var snap = du < 0.32 ? easeOutCubic(du / 0.32) : 1;
        var da = du > 0.65 ? Math.max(0, 1 - (du - 0.65) / 0.35) : 1;
        var spread = lerp(115, 6, snap);
        ctx.save();
        ctx.translate(db.x, db.y);
        ctx.globalAlpha = da;
        // 左右合拢的巨大深靛烫金书页
        for (var side = -1; side <= 1; side += 2) {
          ctx.save();
          ctx.translate(side * spread, 0);
          ctx.fillStyle = '#141936';
          ctx.strokeStyle = '#ffda75';
          ctx.lineWidth = 3.5;
          ctx.beginPath();
          ctx.moveTo(0, -110);
          ctx.lineTo(side * 58, -88);
          ctx.lineTo(side * 58, 92);
          ctx.lineTo(0, 114);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.restore();
        }
        // 中央垂直斩落断头墨刃光束
        if (snap > 0.85) {
          ctx.globalCompositeOperation = 'lighter';
          ctx.fillStyle = '#e0b8ff';
          ctx.fillRect(-5, -148, 10, 296);
          drawStar(ctx, 0, 0, 58 * da, '#fff8d4');
        }
        ctx.restore();
      }

      // 6. 护甲碎裂多边形晶盾碎片
      for (var hi = 0; hi < state.shards.length; hi++) {
        var sd = state.shards[hi];
        ctx.save();
        ctx.translate(sd.x, sd.y);
        ctx.rotate(sd.rot);
        ctx.globalAlpha = clamp(sd.life / sd.maxLife, 0, 1);
        ctx.fillStyle = sd.color;
        ctx.strokeStyle = sd.edge;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        for (var spk = 0; spk < sd.pts.length; spk++) {
          if (spk === 0) ctx.moveTo(sd.pts[spk][0], sd.pts[spk][1]);
          else ctx.lineTo(sd.pts[spk][0], sd.pts[spk][1]);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      // 7. 粒子火星与金属火花
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (var ki = 0; ki < state.sparks.length; ki++) {
        var sp = state.sparks[ki];
        var ka = clamp(sp.life / sp.maxLife, 0, 1);
        ctx.globalAlpha = ka;
        if (sp.streak) {
          ctx.strokeStyle = sp.color;
          ctx.lineWidth = sp.r;
          ctx.beginPath();
          ctx.moveTo(sp.x, sp.y);
          ctx.lineTo(sp.x - sp.vx * 0.032, sp.y - sp.vy * 0.032);
          ctx.stroke();
        } else {
          ctx.fillStyle = sp.color;
          var rr = sp.r * (0.4 + 0.6 * ka);
          if (sp.diamond) {
            ctx.save();
            ctx.translate(sp.x, sp.y);
            ctx.rotate(sp.life * 8);
            ctx.fillRect(-rr, -rr, rr * 2, rr * 2);
            ctx.restore();
          } else {
            ctx.beginPath();
            ctx.arc(sp.x, sp.y, rr, 0, TWO_PI);
            ctx.fill();
          }
        }
      }
      ctx.restore();

      // 8. 换阵战吼 VC 金色波纹横幅
      for (var vi = 0; vi < state.vcBursts.length; vi++) {
        var vb = state.vcBursts[vi];
        var vu = clamp(vb.t / vb.dur, 0, 1);
        var va = vu < 0.2 ? vu / 0.2 : Math.max(0, 1 - (vu - 0.55) / 0.45);
        ctx.save();
        ctx.globalAlpha = va * 0.88;
        var barY = Math.round(H * 0.22);
        var grad = ctx.createLinearGradient(0, barY, W, barY);
        grad.addColorStop(0, 'rgba(255,216,120,0)');
        grad.addColorStop(0.25, 'rgba(255,216,120,0.32)');
        grad.addColorStop(0.75, 'rgba(123,224,255,0.28)');
        grad.addColorStop(1, 'rgba(123,224,255,0)');
        ctx.fillStyle = grad;
        ctx.fillRect(0, barY - 22, W, 44);
        ctx.restore();
      }

      // 9. 40ms 暴击/破势黑金高反差漫画闪帧（Impact Frame）
      if (state.impactFrameRemain > 0) {
        ctx.save();
        ctx.fillStyle = 'rgba(6,8,16,0.72)';
        ctx.fillRect(0, 0, W, H);
        ctx.strokeStyle = state.impactColor || '#ffda72';
        ctx.lineWidth = 3.2;
        ctx.globalCompositeOperation = 'lighter';
        for (var ray = 0; ray < 24; ray++) {
          var ra = (ray / 24) * TWO_PI + 0.08;
          ctx.beginPath();
          ctx.moveTo(W * 0.55 + Math.cos(ra) * 140, H * 0.45 + Math.sin(ra) * 95);
          ctx.lineTo(W * 0.55 + Math.cos(ra) * 860, H * 0.45 + Math.sin(ra) * 580);
          ctx.stroke();
        }
        ctx.restore();
      }

      // 10. 伤害弹跳数字（普通 28px / 重击 38px / 暴击或处决 50px 熔金微颤）
      ctx.save();
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (var pi = 0; pi < state.popups.length; pi++) {
        var pp = state.popups[pi];
        if (pp.delay > 0) continue;
        var pr = clamp(pp.life / pp.maxLife, 0, 1);
        var popSc = pr > 0.80 ? easeOutBack(1 - (pr - 0.80) / 0.20) * 1.25 : 1.0;
        var tremX = pp.tremble ? Math.sin(now * 62 + pi) * 3.0 : 0;
        var tremY = pp.tremble ? Math.cos(now * 58 + pi) * 2.2 : 0;
        ctx.save();
        ctx.globalAlpha = pr < 0.24 ? pr / 0.24 : 1;
        ctx.translate(pp.x + tremX, pp.y + tremY);
        ctx.scale(popSc, popSc);
        ctx.font = '900 ' + pp.size + 'px Georgia,"PingFang SC",serif';
        ctx.lineWidth = pp.size >= 48 ? 8 : 6;
        ctx.strokeStyle = pp.strokeColor;
        ctx.strokeText(pp.text, 0, 0);
        ctx.fillStyle = pp.color;
        ctx.fillText(pp.text, 0, 0);
        ctx.restore();
      }
      ctx.restore();
    }

    // 多目标磁吸贝塞尔瞄准线（支持锁定单一 targetIndex 或 targetIndex === -1 全体 AOE 分叉）
    function drawTargeting(ctx, hover, t) {
      if (!ctx || !hover || hover.active === false) return;
      var sx = hover.x || Math.round(W * 0.5);
      var sy = (hover.y || Math.round(H * 0.82)) - 68;
      var isAttack = hover.isAttack !== false;
      var col = hover.isLegendary ? '#ffea94' : (isAttack ? '#ffb86c' : '#7be0d3');
      var goals = [];
      if (!isAttack) {
        var hp = heroBasePos();
        goals.push({ x: hp.x, y: hp.y - 78, lethal: false });
      } else if (hover.targetIndex === -1) {
        var slots = getEnemySlots(state.enemyCount, W, H);
        for (var i = 0; i < slots.length; i++) {
          goals.push({ x: slots[i].x, y: slots[i].y - 84, lethal: !!(hover.lethalFlags && hover.lethalFlags[i]) });
        }
      } else {
        var tg = getEnemySlotPos(hover.targetIndex || 0, state.enemyCount, W, H);
        goals.push({ x: tg.x, y: tg.y - 84, lethal: !!hover.lethal });
      }

      var now = t || 0;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (var gi = 0; gi < goals.length; gi++) {
        var g = goals[gi];
        var arcCol = g.lethal ? '#ff6b6b' : col;
        var cx = (sx + g.x) * 0.5;
        var cy = Math.min(sy, g.y) - (goals.length > 1 ? 145 : 115);

        ctx.strokeStyle = arcCol;
        ctx.globalAlpha = 0.36;
        ctx.lineWidth = goals.length > 1 ? 3.2 : 4.2;
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.quadraticCurveTo(cx, cy, g.x, g.y);
        ctx.stroke();

        var segs = 11;
        var flow = (now * 2.4) % 1;
        for (var k = 0; k < segs; k++) {
          var u = (k + flow) / segs;
          if (u > 0.96) continue;
          var inv = 1 - u;
          var px = inv * inv * sx + 2 * inv * u * cx + u * u * g.x;
          var py = inv * inv * sy + 2 * inv * u * cy + u * u * g.y;
          var tx = 2 * inv * (cx - sx) + 2 * u * (g.x - cx);
          var ty = 2 * inv * (cy - sy) + 2 * u * (g.y - cy);
          var ang = Math.atan2(ty, tx);
          var sz = 5.5 + u * 5;
          ctx.save();
          ctx.translate(px, py);
          ctx.rotate(ang);
          ctx.globalAlpha = 0.38 + u * 0.6;
          ctx.fillStyle = arcCol;
          ctx.beginPath();
          ctx.moveTo(sz, 0);
          ctx.lineTo(-sz * 0.6, -sz * 0.62);
          ctx.lineTo(-sz * 0.15, 0);
          ctx.lineTo(-sz * 0.6, sz * 0.62);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        }

        // 旋转磁吸准星
        ctx.save();
        ctx.translate(g.x, g.y);
        ctx.globalAlpha = 0.88;
        ctx.strokeStyle = arcCol;
        ctx.lineWidth = 2.6;
        var rad = 48 + Math.sin(now * 6 + gi) * 4.5;
        ctx.rotate(now * 1.5);
        ctx.setLineDash([12, 8]);
        ctx.beginPath();
        ctx.arc(0, 0, rad, 0, TWO_PI);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
      }
      ctx.restore();
    }

    // 血条实时预扣血段与「☠ 斩杀!」脉冲徽标辅助渲染
    function drawHpPreviewOverlay(ctx, x, y, w, h, currentHp, maxHp, incomingDmg, doomStacks, t) {
      if (!ctx || maxHp <= 0) return { lethal: false, previewHp: currentHp || 0 };
      var hp = clamp(currentHp || 0, 0, maxHp);
      var dmg = Math.max(0, incomingDmg || 0);
      var doom = Math.max(0, doomStacks || 0);
      var afterHp = Math.max(0, hp - dmg);
      var lethal = (dmg >= hp && hp > 0) || (doom >= hp && hp > 0);
      var pulse = 0.55 + 0.45 * Math.sin((t || 0) * 8.5);

      // 预扣血闪烁区段
      if (dmg > 0 && hp > 0) {
        var curW = (hp / maxHp) * w;
        var afterW = (afterHp / maxHp) * w;
        var cutW = Math.max(2, curW - afterW);
        ctx.save();
        ctx.fillStyle = 'rgba(255,222,102,' + (0.45 + 0.45 * pulse).toFixed(3) + ')';
        ctx.fillRect(x + afterW, y, cutW, h);
        ctx.restore();
      }
      // Doom 终焉墨印覆盖段
      if (doom > 0 && hp > 0) {
        var doomW = Math.min(hp, doom) / maxHp * w;
        ctx.save();
        ctx.fillStyle = 'rgba(182,118,255,' + (0.38 + 0.35 * pulse).toFixed(3) + ')';
        ctx.fillRect(x, y, doomW, h);
        ctx.restore();
      }
      // 醒目的「☠ 斩杀!」脉冲徽标
      if (lethal) {
        ctx.save();
        var bx = x + w * 0.5;
        var by = y - 22;
        var sc = 0.96 + 0.08 * pulse;
        ctx.translate(bx, by);
        ctx.scale(sc, sc);
        ctx.fillStyle = 'rgba(72,14,22,0.92)';
        ctx.strokeStyle = '#ffda72';
        ctx.lineWidth = 2;
        ctx.fillRect(-52, -14, 104, 28);
        ctx.strokeRect(-52, -14, 104, 28);
        ctx.fillStyle = '#ffea8c';
        ctx.font = '800 15px "PingFang SC",system-ui,sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('\u2620 \u65a9\u6740!', 0, 1);
        ctx.restore();
      }
      return { lethal: lethal, previewHp: afterHp };
    }

    return {
      setViewport: setViewport,
      setEnemyCount: setEnemyCount,
      getEnemySlotPos: function (i) { return getEnemySlotPos(i, state.enemyCount, W, H); },
      getEnemySlots: function () { return getEnemySlots(state.enemyCount, W, H); },
      reset: reset,
      trigger: trigger,
      enqueueEvent: trigger,
      step: step,
      getHeroPoseState: getHeroPoseState,
      getCameraTransform: getCameraTransform,
      renderOverlay: renderOverlay,
      drawTargeting: drawTargeting,
      drawHpPreviewOverlay: drawHpPreviewOverlay,
      getDebugState: function () {
        return {
          hitstopRemain: state.hitstopRemain,
          impactFrameRemain: state.impactFrameRemain,
          shakeAmp: state.shakeAmp,
          heroMode: state.heroPose.mode,
          activeSlashes: state.slashes.length,
          activeShards: state.shards.length,
          activeDoomBlades: state.doomBlades.length,
          activeWaves: state.aoeWaves.length,
          activeVcBursts: state.vcBursts.length,
          activePopups: state.popups.length,
          scheduledHits: state.scheduledHits.length
        };
      }
    };
  }

  var api = {
    createCombatVfxV2: createCombatVfxV2,
    getEnemySlotPos: getEnemySlotPos,
    getEnemySlots: getEnemySlots
  };

  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) {
    root.createCombatVfxV2 = createCombatVfxV2;
    root.CombatVfxV2 = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
