// 夜航书局。海图、候潮和藏品均属于当前书签，不用主线的夜数或塔内的随机序列。
(function (root) {
  'use strict';
  var lib = root.FOG_DATA.river, books = lib.books;
  var traits = {
    atk: ['赤霞', '攻击'], def: ['礁石', '防御'], vit: ['长青', '体质'],
    spd: ['顺风', '速度'], lck: ['拾星', '幸运']
  };
  var roles = ['lantern', 'painter', 'clockmaker'];
  var dirs = [1, 7, -1, -7, 0], flows = { '>': 1, '<': -1, '^': -7, v: 7 };
  function integer(n, max, fallback) {
    return typeof n === 'number' && isFinite(n) && n >= 0 && n <= max && Math.floor(n) === n ? n : (fallback || 0);
  }
  function stitch(x) {
    return x && Object.keys(traits).indexOf(x.stat) >= 0 ? { stat: x.stat, value: integer(x.value, 3) || 1 } : null;
  }
  function record(v) {
    v = v || {};
    var best = v.best || [];
    return {
      runs: integer(v.runs, 999999), storms: integer(v.storms, 999999),
      best: [integer(best[0], 999999), integer(best[1], 999999)],
      understood: integer(v.understood, 3), recited: !!v.recited, repaired: integer(v.repaired, 2),
      routes: [0,1].map(function(i){ return trace((v.routes || [])[i]); }),
      colors: integer(v.colors,3), foil: integer(v.foil,3),
      stitch: stitch(v.stitch), last: v.last === 'storm' ? 'storm' : 'quiet', cat: !!v.cat
    };
  }
  function map(t) { return books[t.book][t.reverse ? 'reverse' : 'course'].join(''); }
  function encounter(t) { return books[t.book].enemy + (t.reverse ? '_flood' : ''); }
  function trip(i, reverse, role, question, seed) {
    var t = {
      book: i, reverse: !!reverse, role: roles.indexOf(role) >= 0 ? role : roles[0],
      q: question || '', seed: seed || 13, pos: 0, tide: 0, steps: 0, path:'', pace:false, phase: 'sail',
      answers: [-1, -1], hints: 0, wordAnswer: -1, practice:false, bottle: false, spun: false, storm: false, fight: null
    };
    t.pos = map(t).indexOf('S');
    return t;
  }
  function restoreTrip(raw) {
    if (!raw || !books[integer(raw.book, books.length - 1, -1)]) return null;
    var t = trip(raw.book, raw.reverse, raw.role, typeof raw.q === 'string' ? raw.q : '', integer(raw.seed, 4294967295));
    var place = integer(raw.pos, 34, t.pos);
    if (map(t)[place] !== '#') t.pos = place;
    t.tide = integer(raw.tide, 1);
    t.steps = integer(raw.steps, 999999);
    t.path = trace(raw.path);
    t.pace = raw.pace===true;
    t.hints = integer(raw.hints, 3);
    t.answers = [0, 1].map(function (i) { return integer((raw.answers || [])[i], 2, -1); });
    t.wordAnswer = integer(raw.wordAnswer, 9, -1);
    t.bottle = t.wordAnswer >= 0 || !!raw.bottle;
    t.practice=!!raw.practice;
    t.spun = !!raw.spun;
    if (['sail','read1','read2','word','harbor','battle','loot'].indexOf(raw.phase) >= 0) t.phase = raw.phase;
    if (['harbor','battle','loot'].indexOf(t.phase) >= 0 && !complete(t)) t.phase = 'sail';
    var battle = raw.fight && raw.fight.battle;
    if (t.phase === 'battle' && battle && battle.encounterId === encounter(t) &&
        battle.schemaVersion === 'foglamp.combat.v3' && battle.turn && battle.derived && battle.heroStatuses &&
        Array.isArray(battle.enemies) && battle.enemies.length && Array.isArray(battle.oils) &&
        Array.isArray(battle.hand) && Array.isArray(battle.drawPile) && Array.isArray(battle.discardPile) &&
        Array.isArray(battle.exhaustPile)) t.fight = raw.fight;
    if (t.phase === 'battle' && !t.fight) t.phase = 'harbor';
    t.storm = t.phase === 'loot' && !!raw.storm;
    return t;
  }
  function normalize(raw) {
    raw = raw || {};
    var records = books.map(function (_,i) { return record((raw.records || [])[i]); });
    var weather = integer(raw.weather, books.length - 1);
    return {
      hull: integer(raw.hull,books.length) && records[raw.hull-1].colors ? raw.hull : 0,
      records: records, thread: integer(raw.thread, 9999999), loans: root.RiverLending.normalize(raw.loans),
      weather: records[weather].runs ? weather : 0,
      name: records.every(function (r) { return r.repaired; }) ? integer(raw.name, 3) : 0,
      focus: typeof raw.focus === 'string' ? raw.focus : '', trip: restoreTrip(raw.trip)
    };
  }
  function summary(r) {
    return {
      done: r.records.filter(function (v) { return v.runs; }).length,
      built: r.records.filter(function (v) { return v.repaired; }).length,
      recited: r.records.filter(function (v) { return v.recited; }).length,
      storms: r.records.filter(function (v) { return v.storms; }).length
    };
  }
  function complete(t) { return t.answers[0] >= 0 && t.answers[1] >= 0; }
  function adjacent(a, b) {
    return b >= 0 && b < 35 && (Math.abs(a - b) === 7 || (Math.abs(a - b) === 1 && Math.floor(a / 7) === Math.floor(b / 7)));
  }
  function obstruction(field, a, b, tide) {
    if (!adjacent(a, b)) return '水边已到头，换个方向划吧。';
    if (field[b] === '#') return '这里有礁石，试着从旁边绕过。';
    if (field[b] === 'H' && !tide) return '涨潮时才过得去。候一拍，等水漫过石堰。';
    if (field[b] === 'L' && tide) return '落潮时才过得去。候一拍，等桥洞露出来。';
    return '';
  }
  // 只看起桨时的潮位。急流最多送一格，绝不穿墙，也不会把船推回原地。
  function hop(field, pos, tide, d) {
    var next = pos + d;
    var reason = d ? obstruction(field, pos, next, tide) : '';
    if (reason) return { error: reason };
    var drift = d && flows[field[next]], land = next;
    if (drift && next + drift !== pos && !obstruction(field, next, next + drift, tide)) land += drift;
    return { via: next, pos: land, tide: 1 - tide, d: d };
  }
  // 距离以桨数计。候潮也是边，同一坐标的两种潮位须分开记。
  function route(t, goal) {
    var field = map(t), seen = {}, queue = [{ pos: t.pos, tide: t.tide, path: [] }];
    seen[t.pos * 2 + t.tide] = true;
    for (var k = 0; k < queue.length; k++) {
      var node = queue[k];
      if (node.pos === goal) return node.path;
      for (var i = 0; i < dirs.length; i++) {
        var h = hop(field, node.pos, node.tide, dirs[i]);
        if (h.error || seen[h.pos * 2 + h.tide]) continue;
        seen[h.pos * 2 + h.tide] = true;
        queue.push({ pos: h.pos, tide: h.tide, path: node.path.concat([h]) });
      }
    }
    return null;
  }
  function guide(t) {
    var goals = complete(t) ? ['T'] : ['1','2'].filter(function (_, i) { return t.answers[i] < 0; });
    var field = map(t), best = null;
    goals.forEach(function (c) {
      var n = field.indexOf(c), p = route(t, n);
      if (p && (!best || p.length < best.path.length)) best = { goal: n, path: p };
    });
    return best;
  }
  function visit(t) {
    var c = map(t)[t.pos];
    if ((c === '1' || c === '2') && t.answers[Number(c) - 1] < 0) t.phase = 'read' + c;
    else if (c === 'w' && t.q && !t.bottle) t.phase = 'word';
    else if (c === '*' && !t.spun) { t.spun = true; return 'thread'; }
    else if (c === 'T') {
      if (!complete(t)) return 'locked';
      t.phase = 'harbor';
    }
    return t.phase;
  }
  function move(t, d) {
    if (t.phase !== 'sail' || dirs.indexOf(d) < 0) return { error: '现在不能划船。' };
    var h = hop(map(t), t.pos, t.tide, d);
    if (h.error) return h;
    if(t.steps<512 && t.path.length===t.steps) t.path+=String(dirs.indexOf(d));
    t.pos = h.pos; t.tide = h.tide; t.steps++;
    h.event = d ? visit(t) : 'wait';
    return h;
  }
  function trace(value) {
    return typeof value==='string' && /^[0-4]{1,512}$/.test(value) ? value : '';
  }
  function playTrace(i,reverse,encoded) {
    var past=trip(i,reverse,'lantern','ink',1), field=map(past);
    var scenes=[{pos:past.pos,tide:0,via:past.pos,mark:0,bottle:false}];
    for(var k=0;k<encoded.length;k++) {
      var old=scenes[scenes.length-1];
      var step=hop(field,old.pos,old.tide,dirs[Number(encoded[k])]);
      if(step.error) return [];
      step.mark=old.mark | flag(field[step.pos]);
      step.bottle=old.bottle || field[step.pos]==='w';
      scenes.push(step);
    }
    return scenes;
  }
  function recorded(r,i,reverse) {
    var mode=reverse?1:0, frames=playTrace(i,reverse,r.records[i].routes[mode]);
    var last=frames[frames.length-1];
    if(!last || last.mark!==7 || books[i][mode?'reverse':'course'].join('')[last.pos]!=='T') {
      return playTrace(i,reverse,'');
    }
    return frames;
  }
  var lengths={};
  function flag(c) {return c==='1'?1:c==='2'?2:c==='*'?4:0;}
  function par(i,reverse) {
    var start=trip(i,reverse,'lantern','',1), field=map(start);
    if(lengths[field]) return lengths[field];
    // 同一位置可以带着不同的诗页和潮位返回，按完整状态求最少的起桨次数。
    var q=[{pos:start.pos,tide:0,mark:0,n:0}], seen={};
    for(var k=0;k<q.length;k++) {
      var origin=q[k];
      for(var j=0;j<dirs.length;j++) {
        var h=hop(field,origin.pos,origin.tide,dirs[j]);
        if(h.error) continue;
        var mask=origin.mark | flag(field[h.pos]), code=16*h.pos+8*h.tide+mask;
        if(seen[code]) continue;
        seen[code]=true;
        if(mask===7 && field[h.pos]==='T') { lengths[field]=origin.n+1;return origin.n+1; }
        q.push({pos:h.pos,tide:h.tide,mark:mask,n:origin.n+1});
      }
    }
    return 0;
  }
  function answer(t, pick) {
    var i = ['read1','read2'].indexOf(t.phase);
    if (i < 0 || t.answers[i] >= 0 || !books[t.book].pages[i].options[pick]) return false;
    t.answers[i] = pick;
    return true;
  }
  function weave(t) {
    var keys = Object.keys(traits), seed = t.seed >>> 0;
    var first = seed % 5, second = (first + 1 + Math.floor(seed / 5) % 4) % 5;
    var floor = t.storm || t.reverse ? 2 : 1;
    return [{ stat: keys[first], value: t.reverse ? 3 : floor + (seed >>> 10) % 2 },
      { stat: keys[second], value: floor + (seed >>> 14) % 2 }];
  }
  function imprint(x) {
    return x ? traits[x.stat][0] + ' · ' + traits[x.stat][1] + ' +' + x.value : '还没有织纹';
  }
  function gains(t) { return 1 + Number(t.spun) + Number(t.reverse) + Number(t.storm); }
  function claim(s, pick) {
    var r = s.river, t = r.trip;
    if (!t || t.phase !== 'loot' || !complete(t)) return null;
    var v = r.records[t.book], g = lib.gear[t.book], b = books[t.book];
    var next = pick === 2 ? v.stitch : weave(t)[pick];
    if (!next) return null;
    var routeId = Number(t.reverse), old = v.best[routeId], thread = gains(t);
    var result = { book: t.book, storm: t.storm, thread: thread, steps: t.steps, best: !old || t.steps < old,
      reverse: t.reverse, first: !v.runs, stitch: next, old: old, understood: 0 };
    t.answers.forEach(function (a, i) {
      if (a === b.pages[i].answer && !(t.hints & (1 << i))) result.understood |= 1 << i;
    });
    v.understood |= result.understood;
    v.stitch = next; v.runs++; v.last = t.storm ? 'storm' : 'quiet';
    if (t.storm) v.storms++;
    if (result.best) v.best[routeId] = t.steps;
    if (t.spun && t.path && t.path.length===t.steps) {
      var current=v.routes[routeId], bit=1<<routeId, target=par(t.book,t.reverse);
      if(!current || t.path.length<current.length) { v.routes[routeId]=t.path; result.newPath=true; }
      if(target && t.steps<=target+2) {
        result.newHull=!v.colors; v.colors|=bit;
        if(result.newHull && !r.hull) r.hull=t.book+1;
        if(t.steps===target) {result.newFoil=!v.foil; v.foil|=bit;}
      }
    }
    if (s.ownedGear.indexOf(g.id) < 0) s.ownedGear.push(g.id);
    s.systems.equip = true;
    r.thread += thread;
    result.post = root.RiverLending.deliver(r.loans);
    r.trip = null;
    return result;
  }
  function gear(s, g) {
    if (!g || !g.leaf || !s.river) return g;
    var v = s.river.records[g.voyage];
    if (!v || !v.stitch) return g;
    var clone = Object.assign({}, g), key = v.stitch.stat;
    clone.stats = Object.assign({}, g.stats);
    clone.stats[key] = (clone.stats[key] || 0) + v.stitch.value;
    clone.perk = g.perk + ' ' + imprint(v.stitch) + '。';
    if (root.RiverLending.unlocked(s,g.voyage)) clone.perk = clone.perk.replace(lib.cards[g.voyage].name,root.RiverLending.card(s,g.voyage).name);
    return clone;
  }
  // 装备附页在开战时借用，不写入牌库和远征草案。
  function leaves(s) {
    return lib.gear.filter(function (g) { return s.equippedGear[g.slot] === g.id && s.ownedGear.indexOf(g.id) >= 0; });
  }
  function deck(s, role) {
    return s.customDecks[role].concat(leaves(s).map(function (g) {
      return { id:g.leaf, upgraded:root.RiverLending.unlocked(s,g.voyage) };
    }));
  }
  function mend(r, i, style) {
    var v = r.records[i];
    if (!v || !v.runs || (style !== 1 && style !== 2)) return false;
    if (!v.repaired) { if (r.thread < 1) return false; r.thread--; }
    v.repaired = style;
    return true;
  }
  function temperCost(v) { return v.stitch && v.stitch.value < 3 ? v.stitch.value + 1 : 0; }
  function temper(r, i) {
    var v = r.records[i], cost = v && temperCost(v);
    if (!cost || cost > r.thread) return false;
    r.thread -= cost; v.stitch.value++; return true;
  }
  root.RiverRules = {
    roles: roles, normalize: normalize, summary: summary, trip: trip, map: map, encounter: encounter,
    complete: complete, adjacent: adjacent, hop: hop, route: route, guide: guide, visit: visit, move: move,
    recorded:recorded, par:par, answer: answer, weave: weave, imprint: imprint, gains: gains, claim: claim,
    gear: gear, deck: deck, leaves: leaves, mend: mend, temper: temper, temperCost: temperCost
  };
})(window);
