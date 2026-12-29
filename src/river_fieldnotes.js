// 战前翻看雾灵手记。页上的招式、生命、破势值和后排都直接取自战斗定义。
(function(root){
  'use strict';
  var D=root.FOG_DATA, books=D.river.books, enemies=D.combat.enemies;
  var notes=[
    ['借月','半夜行船的人把月亮借来照路。天亮前，得把它交还给尾巴绕着苇绳的鳐。','见到破势记号，先用能穿过护甲的攻击。攒够破势，下一拍的重击就会变轻。'],
    ['无痕','它从来不往有脚印的地方落脚。一只爪子刚提起，前一只爪子印下的雪花就会补回去。','冰层厚时，可以先叠盾或施加墨印。被墨锁沾上的牌多花一点能量，先看看手牌上的数字。'],
    ['一纸回音','它把掉在岸边的声音卷进信封。蓄满一袖，才往家的方向吹一口气。','它会连击，还会让人易伤。预留护盾挡住整串回响。能换阵时，提灯人可以帮忙分担。'],
    ['晚归','桥上挂过许多钟，只有这一口拒绝报更。它想等最后一艘船系好缆，再替所有人说声晚安。','把着了雾灼的牌优先打出。留在手中，每张会在回合末先烧掉 3 点盾或生命。亮灯牌会自动保留。']
  ];
  function line(move) {
    var parts=[];
    if(move.hits && move.hits.length) parts.push('伤害 '+move.hits.join(' ＋ '));
    if(move.armor) parts.push('护甲 '+move.armor);
    if(move.shred) parts.push('碎盾 '+move.shred);
    if(move.break_at) parts.push('可破势 '+move.break_at);
    if(move.apply_weak) parts.push('虚弱 '+move.apply_weak);
    if(move.apply_vulnerable) parts.push('易伤 '+move.apply_vulnerable);
    if(move.afflict) parts.push(move.afflict==='ink_lock'?'墨锁':'雾灼');
    if(move.lit_slot) parts.push('点亮手牌');
    if(move.ally_armor) parts.push('同伴护甲 '+move.ally_armor);
    if(move.ally_strength) parts.push('同伴力量 '+move.ally_strength);
    return parts.length ? parts.join('　') : '整备';
  }
  function page(s,m,U) {
    var i=m.index,b=books[i], r=s.river,v=r.records[i], t=r.trip, phase=m.spiritPhase, primary=enemies[b.enemy];
    var formation=D.combat.encounter_groups[b.enemy+'_flood'], guest=formation.members[1], add=enemies[guest.enemyId];
    var second=phase===1, companion=phase===2;
    var focus=companion?add:primary, cycles=companion?add.cycle:second?primary.second:primary.cycle;
    var offset=companion?(guest.startBeat||0):0;
    var btn=U.btn,row=U.row,small=U.eyebrow,txt=U.text;
    var tabs=books.map(function(vol,j){
      return btn('spirit:'+j,'<span>'+enemies[vol.enemy].name+'</span><small>'+(r.records[j].storms?'已破雾 × '+r.records[j].storms:vol.place)+'</small>',j===i?'rv-on':'');
    }).join('');
    var plate='<div class="rv-specimen">'+root.RiverArt.landscape(i)+'<canvas id="rv-portrait" width="430" height="320" aria-label="'+focus.name+'"></canvas><div>'+
      small(companion?'逆航 · '+primary.name+' 的同伴':'雾灵手记 · '+notes[i][0])+U.title(focus.name)+
      row(U.badge(companion?'生命 '+(guest.hp||focus.hp):'顺流 '+primary.hp)+' '+(!companion?U.badge('逆航 '+formation.members[0].hp):''))+
      txt(companion?formation.hint:notes[i][1],'rv-quote')+'</div></div>';
    var main='<div class="rv-notes">'+plate+row(tabs,'rv-beasts rv-equal')+
      U.plate(small('守灯人的批注')+txt(notes[i][2]),'rv-insight')+'</div>';
    var beats='<div class="rv-beats scroll">'+cycles.map(function(_,n) {
      var j=(n+offset)%cycles.length, move=cycles[j];
      return '<div><i>'+(n+1)+'</i><div><b>'+move.name+'</b>'+txt(line(move),'rv-sub')+
        (move.broken?txt('前一拍破势后 · '+move.broken.name+'　'+line(move.broken),'rv-mint'):'')+'</div></div>';
    }).join('')+'</div>';
    var bio=small(companion?'逆航后排 · '+add.name:'第 '+(second?'二':'一')+' 阶段 · '+b.place)+
      row(['初遇','半血后','逆航同伴'].map(function(a,k){return btn('phase:'+k,a,k===phase?'rv-on':'');}).join(''),'rv-equal')+
      beats+txt(companion?'逆航时与'+primary.name+'同场。这一列从它的出场拍开始。':'回合开始时若生命不超过一半，就按当前拍数切到第二阶段。列的是基础数值。','rv-sub')+
      U.tail(t?U.cta('resume',t.phase==='harbor'?'回渡口':'回船上'):U.cta('ticket:'+i,v.runs?'再去'+b.place:'去'+b.place+'看看'));
    return U.split(main,U.plate(bio,'rv-side rv-foe-side'));
  }
  function paint(m,time) {
    var canvas=document.getElementById('rv-portrait');
    if(!canvas || !root.FogTideArt) return;
    var ctx=canvas.getContext('2d');
    if(!ctx) return;
    var id=books[m.index].enemy;
    var companion=m.spiritPhase===2;
    if(companion) id=D.combat.encounter_groups[id+'_flood'].members[1].enemyId;
    ctx.clearRect(0,0,430,320);
    root.FogTideArt.draw(ctx,id,223,286,companion?1.1:1.21,time,0,m.spiritPhase===1);
  }
  root.RiverFieldnotes={page:page,paint:paint};
})(window);
