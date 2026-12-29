// 《雾灯图书馆》v1.0 多段连击音高递进与打击质感本机合成音频系统
// 隔离交付模块：work_packages/A_visual_vfx/audio_v2.js
// 在原 src/audio.js 离线 WebAudio 合成器基础上升级，100% 向后兼容旧接口，严格兼容 Android WebView 87
(function (root) {
  'use strict';

  var COMBO_PITCH_STEPS = [1.00, 1.15, 1.32, 1.48];

  function getComboPitchMultiplier(hitIndex) {
    var idx = typeof hitIndex === 'number' && hitIndex >= 0 ? Math.floor(hitIndex) : 0;
    if (idx >= COMBO_PITCH_STEPS.length) return COMBO_PITCH_STEPS[COMBO_PITCH_STEPS.length - 1];
    return COMBO_PITCH_STEPS[idx];
  }

  function createAudioV2(options) {
    var opts = options || {};
    var ctx = null, master = null, delay = null, bus = null;
    var enabled = true, paused = false, mode = 'street', timer = 0, nextAt = 0, beat = 0;
    var traceLog = opts.trace ? [] : null;

    var melodies = {
      lullaby: root.PierSong ? root.PierSong.cover : [62,64,66,0,69,0,66,64],
      summit: [69,0,76,0,78,0,74,0,71,69,0,66,0,64,0,0,66,0,69,0,71,0,73,0,74,0,69,0,0,0,0,0],
      estuary: [62,0,69,0,0,71,0,74,76,0,74,0,0,69,0,0,64,0,71,0,0,74,0,76,78,0,76,0,0,69,0,0],
      street: [74,0,69,71,0,66,0,64,62,0,66,0,69,0,0,0,71,0,78,76,0,74,69,0,66,0,64,0,62,0,0,0],
      corridor: [62,0,65,0,69,0,67,0,64,0,62,0,57,0,0,0,69,0,72,0,70,0,69,0,65,0,64,0,62,0,0,0],
      combat: [62,62,69,0,65,67,69,0,74,0,72,69,67,65,64,0,62,62,74,0,72,70,69,0,67,65,64,62,64,0,62,0],
      reunion: [74,0,78,81,0,76,0,74,71,0,69,0,74,0,0,0,76,0,78,81,0,83,0,81,78,0,74,0,74,0,0,0]
    };
    var basses = {
      lullaby: [50,47,43,45,47,43,45,50],
      summit: [50,47,45,50], estuary: [43,50,45,47],
      street: [50,43,47,45],
      corridor: [45,41,43,40],
      combat: [38,38,41,43],
      reunion: [50,47,45,50]
    };

    function recordTrace(entry) {
      if (!traceLog) return;
      traceLog.push(entry);
      if (traceLog.length > 200) traceLog.shift();
    }

    function toneFreq(freqHz, secs, gain, wave, offset, over, pitchRatio) {
      var hz = freqHz * (pitchRatio || 1);
      recordTrace({ kind: 'tone', freq: Math.round(hz * 100) / 100, secs: secs, gain: gain, wave: wave || 'sine', offset: offset || 0, pitchRatio: pitchRatio || 1 });
      if (!enabled || paused || !ctx || ctx.state !== 'running') return;
      var at = ctx.currentTime + (offset || 0);
      var osc = ctx.createOscillator(), amp = ctx.createGain();
      osc.type = wave || 'sine';
      osc.frequency.value = hz;
      amp.gain.setValueAtTime(0.0001, at);
      amp.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), at + 0.015);
      amp.gain.exponentialRampToValueAtTime(0.0001, at + secs);
      osc.connect(amp); amp.connect(master); amp.connect(delay);
      osc.start(at); osc.stop(at + secs + 0.05);
      if (over) toneFreq(hz * 2, secs * 0.45, gain * 0.2, 'sine', (offset || 0) + 0.008, false, 1);
    }

    function tone(key, secs, gain, wave, offset, over, pitchRatio) {
      var baseHz = 440 * Math.pow(2, (key - 69) / 12);
      toneFreq(baseHz, secs, gain, wave, offset, over, pitchRatio || 1);
    }

    function noiseBurst(secs, gain, cutoff, offset, qVal) {
      recordTrace({ kind: 'noise', secs: secs, gain: gain, cutoff: cutoff || 1200, offset: offset || 0 });
      if (!enabled || paused || !ctx || ctx.state !== 'running') return;
      var at = ctx.currentTime + (offset || 0);
      var len = Math.max(1, Math.floor(ctx.sampleRate * secs));
      var buf = ctx.createBuffer(1, len, ctx.sampleRate);
      var ch = buf.getChannelData(0);
      for (var i = 0; i < len; i++) ch[i] = (Math.random() * 2 - 1) * (1 - i / len);
      var src = ctx.createBufferSource();
      src.buffer = buf;
      var flt = ctx.createBiquadFilter();
      flt.type = 'bandpass';
      flt.frequency.value = cutoff || 1200;
      flt.Q.value = qVal || 1.4;
      var amp = ctx.createGain();
      amp.gain.setValueAtTime(Math.max(0.0002, gain), at);
      amp.gain.exponentialRampToValueAtTime(0.0001, at + secs);
      src.connect(flt); flt.connect(amp); amp.connect(master);
      src.start(at); src.stop(at + secs + 0.02);
    }

    function tick() {
      if (!ctx || ctx.state !== 'running' || paused || !enabled) return;
      if (mode === 'listening') return;
      if (nextAt < ctx.currentTime) nextAt = ctx.currentTime + 0.04;
      var lead = melodies[mode] || melodies.street;
      var bass = basses[mode] || basses.street;
      var step = { combat:0.24, lullaby:0.345, summit:0.55, estuary:0.38 }[mode] || 0.44;
      while (nextAt < ctx.currentTime + 0.30) {
        var i = beat % lead.length;
        var k = bass[Math.floor(i / 8) % bass.length];
        var dt = nextAt - ctx.currentTime;
        if (lead[i]) {
          if (mode === 'lullaby') musicBox(lead[i],dt);
          else tone(lead[i], mode === 'combat' ? 0.55 : 1.85, mode === 'combat' ? 0.075 : 0.082, 'sine', dt, true, 1);
        }
        if (mode === 'summit' && i % 16 === 6) tone(k+19,3.8,.028,'sine',dt+.05,true,1);
        if (mode === 'estuary' && i % 8 === 3) tone(k+24,1.2,.048,'triangle',dt,false,1);
        if (i % 4 === 0) tone(k, mode === 'combat' ? 0.85 : 2.6, 0.06, 'triangle', dt, false, 1);
        nextAt += step;
        beat++;
      }
    }

    function unlock() {
      if (!enabled) return;
      try {
        if (!ctx && typeof window !== 'undefined') {
          var AC = window.AudioContext || window.webkitAudioContext;
          if (!AC) return;
          ctx = new AC();
          master = ctx.createGain(); master.gain.value = 0.56; master.connect(ctx.destination);
          bus = ctx.createGain(); bus.gain.value = 0.16;
          delay = ctx.createDelay(); delay.delayTime.value = 0.29;
          delay.connect(bus); bus.connect(master); bus.connect(delay);
          timer = setInterval(tick, 115);
        }
        if (ctx && ctx.state === 'suspended') ctx.resume().catch(function () {});
        tick();
      } catch (e) {}
    }

    // 1. 多段连击音高递进打击音（1.0x -> 1.15x -> 1.32x -> 1.48x）
    function playComboHit(hitIndex, cfg) {
      var c = cfg || {};
      var ratio = getComboPitchMultiplier(hitIndex);
      var style = c.weaponStyle || 'lantern_mace';
      var crit = !!c.crit;

      if (style === 'ink_slash' || style === 'aoe_wave') {
        noiseBurst(0.11, 0.14, 2100 * ratio, 0, 1.8);
        tone(62, 0.14, 0.11, 'sawtooth', 0, false, ratio);
        tone(74, 0.18, 0.09, 'sine', 0.02, true, ratio);
      } else if (style === 'clock_pierce') {
        noiseBurst(0.08, 0.11, 2600 * ratio, 0, 2.4);
        tone(69, 0.14, 0.12, 'triangle', 0, true, ratio);
        tone(81, 0.16, 0.08, 'sine', 0.015, false, ratio);
      } else {
        // lantern_mace / heavy_crush 暖金厚重打击
        noiseBurst(0.14, 0.15, 1650 * ratio, 0, 1.3);
        tone(55, 0.16, 0.13, 'sawtooth', 0, false, ratio);
        tone(43, 0.20, 0.14, 'triangle', 0.02, false, ratio);
      }
      if (crit) {
        playHeavyImpact({ pitchRatio: ratio });
      }
      return ratio;
    }

    // 2. 金属护甲撞击音（高 Q 金属鸣响 + 铿锵瞬态）
    function playArmorHit(cfg) {
      var ratio = getComboPitchMultiplier(cfg && cfg.hitIndex ? cfg.hitIndex : 0);
      noiseBurst(0.08, 0.12, 2400 * ratio, 0, 3.2);
      toneFreq(880, 0.22, 0.11, 'triangle', 0, true, ratio);
      toneFreq(1318, 0.19, 0.085, 'sine', 0.012, false, ratio);
      toneFreq(1975, 0.14, 0.055, 'sine', 0.024, false, ratio);
    }

    // 3. 护甲崩碎玻璃清脆音（多段高频碎裂爆发 + 晶屑清鸣）
    function playArmorShatter() {
      noiseBurst(0.14, 0.18, 3600, 0, 1.1);
      noiseBurst(0.12, 0.14, 4800, 0.045, 1.6);
      var shards = [86, 91, 88, 95, 98];
      for (var i = 0; i < shards.length; i++) {
        tone(shards[i], 0.18 + i * 0.03, 0.085, 'sine', i * 0.028, false, 1);
      }
      tone(52, 0.22, 0.12, 'triangle', 0, false, 1);
    }

    // 4. 重击低频冲击音（Sub-bass punch）
    function playHeavyImpact(cfg) {
      var pr = (cfg && cfg.pitchRatio) || 1;
      noiseBurst(0.18, 0.18, 1200, 0, 1.0);
      toneFreq(82, 0.28, 0.18, 'triangle', 0, false, 1);
      toneFreq(54, 0.34, 0.16, 'sine', 0.01, false, 1);
      tone(74, 0.30, 0.10, 'sine', 0.025, true, pr);
      tone(81, 0.36, 0.10, 'sine', 0.065, true, pr);
    }

    // 5. 《另一个伊甸》同伴换阵 VC 号角和弦（上行暖金铜管-钟铃三和弦）
    function playVcHorn() {
      noiseBurst(0.12, 0.09, 1800, 0, 1.5);
      var chord = [62, 69, 74, 78, 86];
      for (var i = 0; i < chord.length; i++) {
        tone(chord[i], 0.52 + i * 0.06, i < 3 ? 0.11 : 0.09, i < 2 ? 'sawtooth' : 'triangle', i * 0.055, true, 1);
      }
    }

    // 6. 终焉墨印处决（低沉钟鸣 + 巨书合拢瞬斩）
    function playDoomExecute() {
      noiseBurst(0.16, 0.18, 2200, 0.06, 1.2);
      tone(45, 0.65, 0.16, 'triangle', 0, true, 1);
      tone(57, 0.55, 0.12, 'sine', 0.03, true, 1);
      tone(81, 0.38, 0.09, 'sine', 0.09, false, 1);
    }

    // 7. 雾灯灵油饮用
    function playPotionDrink() {
      tone(66, 0.14, 0.09, 'sine', 0, false, 1);
      tone(71, 0.16, 0.10, 'sine', 0.07, false, 1);
      tone(78, 0.28, 0.10, 'sine', 0.14, true, 1);
    }

    function musicBox(key, delaySec) {
      tone(key,1.48,.115,'sine',delaySec,true,1);
      tone(key+12,.62,.058,'sine',delaySec+.008,false,1.002);
      tone(key+19,.32,.023,'triangle',delaySec+.006,false,.997);
      noiseBurst(.055,.021,2300,delaySec,2);
    }
    function sfx(id, payload) {
      if (id === 'music_box') { musicBox((payload && payload.key) || 62,0); return; }
      var p = payload || {};
      if (id === 'combo_hit') { playComboHit(p.hitIndex || 0, p); return; }
      if (id === 'armor_hit' || id === 'block_hit') { playArmorHit(p); return; }
      if (id === 'armor_shatter') { playArmorShatter(); return; }
      if (id === 'heavy_impact' || id === 'crit') { playHeavyImpact(p); return; }
      if (id === 'vc_horn') { playVcHorn(); return; }
      if (id === 'doom_execute') { playDoomExecute(); return; }
      if (id === 'potion_drink') { playPotionDrink(); return; }

      if (id === 'oar') {
        noiseBurst(.23,.057,610,0,.76); noiseBurst(.22,.024,1470,.085,1.2);
        toneFreq(276,.088,.026,'sine',.115,false,1); return;
      }
      if (id === 'tide') {
        noiseBurst(.48,.063,354,0,.76); noiseBurst(.32,.049,847,.09,1.05); return;
      }
      if (id === 'purr') {
        for (var j=0;j<11;j++) {noiseBurst(.084,.034,186,j*.049,1.5);toneFreq(65,.066,.026,'sine',j*.049,false,1);}
        return;
      }
      if (id === 'step_walk') { noiseBurst(0.055, 0.042, 460, 0); return; }
      if (id === 'step_run') { noiseBurst(0.06, 0.075, 680, 0); tone(42, 0.05, 0.04, 'triangle', 0, false, 1); return; }
      if (id === 'slash') { playComboHit(p.hitIndex || 0, p); return; }
      if (id === 'legendary') {
        noiseBurst(0.22, 0.16, 2200, 0.03);
        tone(62, 0.45, 0.11, 'sine', 0, true, 1);
        tone(69, 0.45, 0.11, 'sine', 0.05, true, 1);
        tone(74, 0.55, 0.12, 'sine', 0.10, true, 1);
        tone(81, 0.65, 0.12, 'triangle', 0.15, true, 1);
        return;
      }
      if (id === 'knock_short') { tone(62, 0.22, 0.13, 'triangle', 0, false, 1); return; }
      if (id === 'knock_long') { tone(57, 0.72, 0.13, 'triangle', 0, true, 1); return; }
      if (id === 'pattern_demo') {
        tone(62, 0.22, 0.12, 'triangle', 0.05, false, 1);
        tone(62, 0.22, 0.12, 'triangle', 0.38, false, 1);
        tone(57, 0.75, 0.13, 'triangle', 0.78, true, 1);
        return;
      }
      var map = {
        open:[62,69,74,78], turn:[62,66], stamp:[48,60,69], card:[52,64], guard:[67,71],
        hurt:[39,37], win:[66,69,74,78,81], fail:[62,57,54], right:[69,78], wrong:[59,56],
        equip:[62,69,78,86], click:[74], ring:[81,78,86], chime:[74,81,86]
      };
      var notes = map[id] || [71];
      for (var i = 0; i < notes.length; i++) {
        tone(notes[i], notes.length > 2 ? 1.35 : 0.52, id === 'click' ? 0.045 : 0.1,
          (id === 'hurt' || id === 'stamp' || id === 'card') ? 'triangle' : 'sine', i * 0.08, true, 1);
      }
    }

    function setMode(m) {
      m=m || 'street';
      if(m===mode) return;
      mode=m; beat=0; nextAt=ctx ? ctx.currentTime+.09 : 0;
    }
    function setMute(off) {
      enabled = !off;
      if (enabled) unlock();
      if (ctx && master) master.gain.setTargetAtTime(enabled && !paused ? 0.56 : 0, ctx.currentTime, 0.03);
    }
    function suspend(yes) {
      paused = !!yes;
      if (ctx && master) {
        master.gain.setTargetAtTime(!paused && enabled ? 0.56 : 0, ctx.currentTime, 0.03);
        if (paused) ctx.suspend().catch(function () {});
        else if (enabled) ctx.resume().catch(function () {});
      }
    }
    function dispose() {
      if (timer) { clearInterval(timer); timer = 0; }
    }

    return {
      unlock: unlock,
      sfx: sfx,
      setMode: setMode,
      setMute: setMute,
      suspend: suspend,
      dispose: dispose,
      playComboHit: playComboHit,
      playArmorHit: playArmorHit,
      playArmorShatter: playArmorShatter,
      playHeavyImpact: playHeavyImpact,
      playVcHorn: playVcHorn,
      playDoomExecute: playDoomExecute,
      playPotionDrink: playPotionDrink,
      getComboPitchMultiplier: getComboPitchMultiplier,
      getTraceLog: function () { return traceLog ? traceLog.slice() : []; },
      clearTraceLog: function () { if (traceLog) traceLog.length = 0; }
    };
  }

  var api = {
    createAudioV2: createAudioV2,
    getComboPitchMultiplier: getComboPitchMultiplier,
    COMBO_PITCH_STEPS: COMBO_PITCH_STEPS
  };

  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) {
    root.createAudioV2 = createAudioV2;
    root.AudioV2 = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
