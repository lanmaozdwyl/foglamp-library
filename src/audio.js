// 《雾灯图书馆》多情境本机合成音频系统（零外部音频文件，Android WebView 87 兼容）
function createAudio() {
  var ctx = null, master = null, delay = null, bus = null;
  var enabled = true, paused = false, mode = 'street', timer = 0, nextAt = 0, beat = 0;

  var melodies = {
    street: [74,0,69,71,0,66,0,64,62,0,66,0,69,0,0,0,71,0,78,76,0,74,69,0,66,0,64,0,62,0,0,0],
    corridor: [62,0,65,0,69,0,67,0,64,0,62,0,57,0,0,0,69,0,72,0,70,0,69,0,65,0,64,0,62,0,0,0],
    combat: [62,62,69,0,65,67,69,0,74,0,72,69,67,65,64,0,62,62,74,0,72,70,69,0,67,65,64,62,64,0,62,0],
    reunion: [74,0,78,81,0,76,0,74,71,0,69,0,74,0,0,0,76,0,78,81,0,83,0,81,78,0,74,0,74,0,0,0]
  };
  var basses = {
    street: [50,43,47,45],
    corridor: [45,41,43,40],
    combat: [38,38,41,43],
    reunion: [50,47,45,50]
  };

  function tone(key, secs, gain, wave, offset, over) {
    if (!enabled || paused || !ctx || ctx.state !== 'running') return;
    var at = ctx.currentTime + (offset || 0);
    var osc = ctx.createOscillator(), amp = ctx.createGain();
    osc.type = wave || 'sine';
    osc.frequency.value = 440 * Math.pow(2, (key - 69) / 12);
    amp.gain.setValueAtTime(0.0001, at);
    amp.gain.exponentialRampToValueAtTime(gain, at + 0.018);
    amp.gain.exponentialRampToValueAtTime(0.0001, at + secs);
    osc.connect(amp); amp.connect(master); amp.connect(delay);
    osc.start(at); osc.stop(at + secs + 0.05);
    if (over) tone(key + 12, secs * 0.45, gain * 0.2, 'sine', (offset || 0) + 0.008, false);
  }

  function tick() {
    if (!ctx || ctx.state !== 'running' || paused || !enabled) return;
    if (nextAt < ctx.currentTime) nextAt = ctx.currentTime + 0.04;
    var lead = melodies[mode] || melodies.street;
    var bass = basses[mode] || basses.street;
    var step = mode === 'combat' ? 0.24 : 0.44;
    while (nextAt < ctx.currentTime + 0.30) {
      var i = beat % lead.length;
      var k = bass[Math.floor(i / 8) % bass.length];
      var dt = nextAt - ctx.currentTime;
      if (lead[i]) tone(lead[i], mode === 'combat' ? 0.55 : 1.85, mode === 'combat' ? 0.075 : 0.082, 'sine', dt, true);
      if (i % 4 === 0) tone(k, mode === 'combat' ? 0.85 : 2.6, 0.06, 'triangle', dt, false);
      nextAt += step;
      beat++;
    }
  }

  function unlock() {
    if (!enabled) return;
    try {
      if (!ctx) {
        var AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        ctx = new AC();
        master = ctx.createGain(); master.gain.value = 0.56; master.connect(ctx.destination);
        bus = ctx.createGain(); bus.gain.value = 0.16;
        delay = ctx.createDelay(); delay.delayTime.value = 0.29;
        delay.connect(bus); bus.connect(master); bus.connect(delay);
        timer = setInterval(tick, 115);
      }
      if (ctx.state === 'suspended') ctx.resume().catch(function(){});
      tick();
    } catch (e) {}
  }

  function noiseBurst(secs, gain, cutoff, offset) {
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
    flt.Q.value = 1.4;
    var amp = ctx.createGain();
    amp.gain.setValueAtTime(gain, at);
    amp.gain.exponentialRampToValueAtTime(0.0001, at + secs);
    src.connect(flt); flt.connect(amp); amp.connect(master);
    src.start(at); src.stop(at + secs + 0.02);
  }

  function sfx(id) {
    if (id === 'step_walk') { noiseBurst(0.055, 0.042, 460, 0); return; }
    if (id === 'step_run') { noiseBurst(0.06, 0.075, 680, 0); tone(42, 0.05, 0.04, 'triangle', 0, false); return; }
    if (id === 'slash') {
      noiseBurst(0.14, 0.14, 1850, 0);
      tone(58, 0.12, 0.12, 'sawtooth', 0, false);
      tone(44, 0.18, 0.11, 'triangle', 0.04, false);
      return;
    }
    if (id === 'crit') {
      noiseBurst(0.18, 0.18, 2400, 0);
      tone(40, 0.24, 0.15, 'triangle', 0, false);
      tone(74, 0.32, 0.11, 'sine', 0.02, true);
      tone(81, 0.40, 0.11, 'sine', 0.07, true);
      return;
    }
    if (id === 'block_hit') {
      noiseBurst(0.09, 0.10, 1400, 0);
      tone(69, 0.22, 0.11, 'triangle', 0, true);
      tone(76, 0.18, 0.08, 'sine', 0.03, false);
      return;
    }
    if (id === 'legendary') {
      noiseBurst(0.22, 0.16, 2200, 0.03);
      tone(62, 0.45, 0.11, 'sine', 0, true);
      tone(69, 0.45, 0.11, 'sine', 0.05, true);
      tone(74, 0.55, 0.12, 'sine', 0.10, true);
      tone(81, 0.65, 0.12, 'triangle', 0.15, true);
      return;
    }
    if (id === 'knock_short') { tone(62, 0.22, 0.13, 'triangle', 0, false); return; }
    if (id === 'knock_long') { tone(57, 0.72, 0.13, 'triangle', 0, true); return; }
    if (id === 'pattern_demo') {
      tone(62, 0.22, 0.12, 'triangle', 0.05, false);
      tone(62, 0.22, 0.12, 'triangle', 0.38, false);
      tone(57, 0.75, 0.13, 'triangle', 0.78, true);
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
        (id === 'hurt' || id === 'stamp' || id === 'card') ? 'triangle' : 'sine', i * 0.08, true);
    }
  }

  function setMode(m) { mode = m || 'street'; }
  function setMute(off) {
    enabled = !off;
    if (enabled) unlock();
    if (ctx && master) master.gain.setTargetAtTime(enabled && !paused ? 0.56 : 0, ctx.currentTime, 0.03);
  }
  function suspend(yes) {
    paused = !!yes;
    if (ctx && master) {
      master.gain.setTargetAtTime(!paused && enabled ? 0.56 : 0, ctx.currentTime, 0.03);
      if (paused) ctx.suspend().catch(function(){});
      else if (enabled) ctx.resume().catch(function(){});
    }
  }
  return { unlock: unlock, sfx: sfx, setMode: setMode, setMute: setMute, suspend: suspend };
}
