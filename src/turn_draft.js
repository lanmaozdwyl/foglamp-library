// 战况里的纸上试排。试排不借用真实战局里的牌、灵油数组和随机数，实际操作仍走原有战斗入口。
(function(root){
  'use strict';
  var cap=18;
  function copy(b){
    var q=JSON.parse(JSON.stringify(b));
    q.disableCrit=true;
    return q;
  }
  function chooseTarget(b,n) {
    if(b.enemies[n] && b.enemies[n].alive)return n;
    return Math.max(0,b.enemies.findIndex(function(e){return e.alive;}));
  }
  function availableRoles(b) {
    return (b.partyRoles||Object.keys(root.NightDesk.names)).filter(function(r){return r!==b.roleId;});
  }
  function stateKey(b) {
    // 暴击判定会移动随机数，即使没暴击也不应擦掉笔记。洗牌后按牌实例比对。
    return JSON.stringify([b.turn,b.roleId,b.heroHp,b.block,b.resonance,b.energy,b.ink,b.heroStatuses,
      b.vcCooldown,b.borrowUsed,b.openerDone,b.keptBonusReady,b.cardsPlayedThisTurn,b.oils,
      (b.activePowers||[]).map(function(q){return q.id;}),b.pendingScry && b.pendingScry.count,
      b.hand.map(function(q){return [q.uid,q.id,q.tempCostDelta,q.affliction,q.fromKept];}),
      b.enemies.map(function(e){return [e.hp,e.armor,e.statuses,e.breakDealt,e.broken];})]);
  }
  function current(d){return d.frames[d.pos].b;}
  function resetSelection(d) {
    d.op=null;d.mask=0;
    d.target=chooseTarget(current(d),d.target);
  }
  function start(b,target,source,slot) {
    var d={source:source||'',pos:0,target:chooseTarget(b,target),frames:[{b:copy(b)}],mask:0,op:null};
    if(b.hand[slot])d.op={type:'card',key:slot};
    return d;
  }
  function cue(d,engine,request) {
    var b=current(d);
    if(!mayPlan(d) || b.pendingScry)return false;
    var suggestion=request || advise(b,engine,d.target);
    if(!suggestion)return false;
    var op=suggestion.op;
    var k=op.key==null?-1:op.key;
    if(op.type==='card' && (!b.hand[k] || b.hand[k].uid!==op.uid))return false;
    if(op.target>=0)d.target=chooseTarget(b,op.target);
    d.op={type:op.type,key:k,reason:suggestion.reason||''};return true;
  }
  function mayPlan(d) {
    return !d.frames[d.pos].finished && !current(d).result && d.pos<cap;
  }
  function effect(before,after,action) {
    var things=[],loss=0,armor=0,doom=0,gone=0;
    before.enemies.forEach(function(e,j) {
      var next=after.enemies[j];
      if(!e.alive || !next)return;
      loss+=Math.max(0,e.hp-next.hp);armor+=Math.max(0,e.armor-next.armor);
      doom+=Math.max(0,next.statuses.doom-e.statuses.doom);
      if(!next.alive)gone++;
    });
    if(loss)things.push('扣血 '+loss);
    if(armor && action.type!=='end')things.push('削甲 '+armor);
    if(doingBreak(before,after))things.push('破势');
    if(doom>0 && !after.result)things.push('墨印 +'+doom);
    if(after.block>before.block)things.push('盾 +'+(after.block-before.block));
    if(after.heroHp!==before.heroHp)things.push('生命 '+signed(after.heroHp-before.heroHp));
    if(after.energy!==before.energy && action.type!=='end')things.push('能量 '+signed(after.energy-before.energy));
    if(gone)things.push('送走 '+gone+' 位');
    if(after.pendingScry)things.push('观星 '+after.pendingScry.cards.length);
    var draws=after.hand.length-before.hand.length+(action.type==='card'?1:0);
    if(draws>0 && action.type!=='end')things.push('抽 '+draws+' 张');
    return things.join('　')||'能量不变';
  }
  function signed(n){return (n>0?'+':'')+n;}
  function doingBreak(a,b){return a.enemies.some(function(e,j){return !e.broken && b.enemies[j].broken;});}
  function trial(d,engine) {
    if(!mayPlan(d))return null;
    var old=current(d),op=old.pendingScry?{type:'scry',key:d.mask}:d.op;
    if(!op)return null;
    var b=copy(old),k=op.key,aim=d.target,target=-1,label='',desc='',pv,ok=false,ctl='',uid='',roles=root.NightDesk.names;
    var who='',step={type:op.type,key:k};
    switch(op.type){
      case 'card':
        pv=engine.previewPlay(b,k,aim);
        if(!pv)return null;
        target=pv.targetMode==='enemy'?pv.targetIndex:-1;
        if(pv.targetMode==='self' && pv.enchant==='piercing')target=aim;
        label=pv.card.name;
        if(pv.targetMode==='all_enemies')who='全体';
        desc=pv.card.description;
        uid=b.hand[k].uid;
        if(!pv.canAfford)desc='还差 '+(pv.effectiveCost-b.energy)+' 点能量。'+desc;
        else ok=engine.playCard(b,k,aim,{interactiveScry:true});
        ctl='试出这张牌';
        break;
      case 'swap':
        if(availableRoles(b).indexOf(k)<0)return null;
        label='换阵 · '+roles[k];desc=root.FOG_DATA.combat.roles[k].valor_chant.desc;
        if(b.vcCooldown>0)desc='还有 '+b.vcCooldown+' 回合才能换阵。'+desc;
        else ok=engine.swapCompanionVC(b,k);
        ctl='试换领队';
        break;
      case 'oil':
        var oil=engine.getOil(b.oils[k]);if(!oil)return null;
        if(oil.target==='enemy')target=aim;
        label=oil.name;desc=oil.desc;ok=engine.useOil(b,k,aim);ctl='试用灵油';
        break;
      case 'burst':
        label='雾灯照彻';who='全体';
        desc=b.resonance>=100?'对全体释放共鸣并破势，增加护盾与 1 点能量。':'还差 '+(100-b.resonance)+' 共鸣。出牌、破势或承受攻击均可积攒共鸣。';
        ok=engine.triggerResonance(b);ctl='试放共鸣';
        break;
      case 'scry':
        var discard=[],select=[];
        b.pendingScry.cards.forEach(function(c,j) {
          if(k&(1<<j)){discard.push(j);select.push(engine.getCard(c).name);}
        });
        label=select.length?'弃掉'+select.join('、'):'观星 · 全部保留';
        desc='勾选要弃掉的牌。其余牌按原来的顺序留在牌顶，再抽 '+b.pendingScry.drawAfter+' 张。';
        ok=engine.resolveScry(b,discard);ctl='确认试排';
        break;
      case 'end':
        if(k!==-1 && (!root.FogTurnNotes.canSave(b)||!b.hand[k]))return null;
        label=k===-1?'结束回合':'留下'+engine.getCard(b.hand[k]).name;
        if(k>=0)uid=b.hand[k].uid;
        desc=root.FogTurnNotes.canSave(b)?'点一张手牌指定留牌，再点一次取消。牌面写着保留或留灯的会自动留下。':
          '灵油、换阵与共鸣都不耗出牌能量。结束时先结算灼烧，敌人行动后墨印才会触发。';
        ok=engine.endTurn(b,k);ctl='试着收回合';
        break;
      default:return null;
    }
    if(target>=0)who=old.enemies[target].name;
    step.target=target;step.uid=uid;step.name=label;step.who=who;
    var shuffled=b.reshuffleCount!==old.reshuffleCount;
    if(op.reason && ok)desc=op.reason+'　'+desc;
    var summary=ok?effect(old,b,step):'';
    if(ok && op.type==='end'){
      var result=b.result==='lose'?'灯会熄灭':b.result==='win'?'战斗结束':b.heroHp===old.heroHp?'无伤进入下回合':'生命 −'+(old.heroHp-b.heroHp);
      summary=result+(ok.doomExecutions.length?'　墨印击倒 '+ok.doomExecutions.length+' 位':'')+(ok.keptLamp?'　留灯 +10 盾':'');
    }
    return {b:b,op:step,label:label+(who?' › '+who:''),summary:summary,desc:desc,control:ctl,allowed:!!ok,
      finished:!!b.result||shuffled||step.type==='end',shuffled:shuffled};
  }
  function move(d,key,engine) {
    var args=key.split(':'),a=args[0],v=args[1],idx=Number(v),b=current(d),pos=d.pos,op=d.op;
    if(a==='undo'||a==='redo'||a==='jump'){
      var go=a==='jump'?idx:pos+(a==='undo'?-1:1);
      if(!Number.isInteger(go)||go<0||go>=d.frames.length)return;
      d.pos=go;resetSelection(d);return true;
    }
    if(!mayPlan(d))return;
    if(a==='place') {
      var next=trial(d,engine);
      if(!next || !next.allowed)return;
      d.frames.length=pos+1;d.frames.push(next);d.pos++;resetSelection(d);
    } else if(b.pendingScry) {
      if(a!=='discard'||!b.pendingScry.cards[idx])return;
      d.mask^=1<<idx;
    } else if(a==='aim' && b.enemies[idx] && b.enemies[idx].alive){d.target=idx;if(op)op.reason='';}
    else if(a==='cancel')resetSelection(d);
    else if(a==='card' && b.hand[idx]){
      if(op && op.type==='end' && root.FogTurnNotes.canSave(b))op.key=op.key===idx?-1:idx;
      else d.op=op && op.type==='card' && op.key===idx?null:{type:a,key:idx};
    } else if(a==='end'||a==='burst'||(a==='oil' && b.oils[idx])||(a==='swap' && availableRoles(b).indexOf(v)>=0)){
      var k=a==='swap'?v:a==='oil'?idx:-1;
      d.op=op && op.type===a && (op.key===k || a==='end')?null:{type:a,key:k};
    } else return;
    return true;
  }
  // 将计划写在屏幕便笺。每次实战操作后用快照决定是否还有下一步，偏离后整张收起。
  function pin(d,b) {
    if(!d.pos || stateKey(b)!==stateKey(d.frames[0].b))return null;
    var rows=d.frames.slice(1,d.pos+1).map(function(f){return {op:f.op,key:stateKey(f.b)};});
    return {owner:b,total:rows.length,steps:rows,from:stateKey(b)};
  }
  function follow(mark,b) {
    if(!mark || mark.owner!==b || !mark.steps.length || b.result)return null;
    var key=stateKey(b),step=mark.steps[0];
    if(mark.from!==key) {
      if(key!==step.key)return null;
      mark.steps.shift();mark.from=key;
      if(!mark.steps.length)return null;
      step=mark.steps[0];
    }
    return {op:step.op,number:mark.total-mark.steps.length+1,total:mark.total};
  }
  function resume(d,mark,engine) {
    if(!mark||!mark.steps.length||mark.from!==stateKey(current(d)))return;
    for(var i=0;i<mark.steps.length;i++) {
      var op=mark.steps[i].op;
      if(op.type==='scry')d.mask=op.key;
      else if(!cue(d,engine,mark.steps[i]))break;
      if(!move(d,'place',engine))break;
    }
  }
  function finish(b,engine) {
    if(b.result || b.pendingScry)return null;
    var copyState=copy(b),res=engine.endTurn(copyState,-1);
    var loss=b.heroHp-copyState.heroHp;
    return {result:copyState.result,loss:loss,hp:copyState.heroHp,doom:res.doomExecutions.length,kept:res.keptLamp};
  }
  function liveCoach(s,ctx) {
    if(typeof s.flags.fightCoach==='boolean')return s.flags.fightCoach;
    return s.showGuidance && !s.mothCleared && !s.night1Clears && !(ctx && (ctx.voyage||ctx.spireNodeId));
  }
  function advise(b,engine,aim) {
    if(b.result||b.pendingScry)return null;
    var forecast=finish(b,engine),options=[],best=null,targets=b.enemies.filter(function(e){return e.alive;});
    function offer(rank,op,why) {if(!best||best.rank<rank)best={rank:rank,op:op,reason:why};}
    if(forecast.result==='win' && !forecast.loss)
      offer(130,{type:'end',key:-1,name:'结束回合'},'护盾足够，等对方出招后就能收尾。');
    b.hand.forEach(function(q,j) {
      var p=engine.previewPlay(b,j,aim);if(!p||!p.canAfford)return;
      if(p.targetMode==='enemy')targets.forEach(function(e){options.push(e.index===p.targetIndex?p:engine.previewPlay(b,j,e.index));});
      else options.push(p);
    });
    options.forEach(function(p){
      if(!p || (p.selfDamage>=b.heroHp && !p.allLethal))return;
      var op={type:'card',key:p.slot,name:p.card.name,uid:p.entry.uid,target:p.targetIndex,
        who:p.targetMode==='enemy'?b.enemies[p.targetIndex].name:p.targetMode==='all_enemies'?'全体':''};
      var score=0,reason='';
      if(p.allLethal){score=120;reason='可以在敌人行动前收尾。';}
      else if(root.FogTurnNotes.instant(p)){score=107;reason='先击倒一位，少接一轮攻击。';}
      else if(p.willBreak){score=91;reason='挑开蓄力，下一拍的招式会变轻。';}
      else if(p.affliction==='fog_burn'){score=85;reason='现在打出，能免去回合末的灼烧。';}
      else if(p.gainBlock && forecast.loss>0){score=75+Math.min(9,p.gainBlock,forecast.loss);reason='现在结束会损失 '+forecast.loss+' 点生命，先加 '+p.gainBlock+' 盾。';}
      else if(p.energyGain>=p.effectiveCost && p.drawCount){score=62;reason='过牌还能回能，先多看一张。';}
      else if(p.entry.fromKept && b.roleId==='clockmaker'){score=59;reason='先用留牌，接上溯针的后续效果。';}
      else if(p.addInk && !b.ink && p.energyAfter>0){score=57;reason='先留墨，下一张攻击牌会更重。';}
      else if(p.card.apply_vulnerable && p.energyAfter>0){score=56;reason='先上易伤，后面的攻击都能受益。';}
      else if(!p.selfDamage && (p.hpDmg||p.armorAbsorb)){score=30+Math.min(20,p.hpDmg+p.armorAbsorb);reason='看清费用和目标，再打出这一手。';}
      if(score)offer(score+(p.targetIndex===aim ? 0.1 : 0),op,reason);
    });
    if(b.resonance>=100)offer(111,{type:'burst',name:'雾灯照彻'},'共鸣满了。可加盾、破势，再回 1 点能量。');
    if(forecast.result==='lose' && !b.vcCooldown && availableRoles(b).indexOf('lantern')>=0)
      offer(108,{type:'swap',key:'lantern',name:'换阵 · 凌霜'},'先借凌霜的盾挡住这一轮。换阵不耗能量。');
    if(!best && !forecast.loss)offer(1,{type:'end',key:-1,name:'结束回合'},'现在结束回合不会受伤。');
    return best;
  }
  root.FogTurnDraft={start:start,move:move,trial:trial,cue:cue,mayPlan:mayPlan,current:current,finish:finish,pin:pin,follow:follow,resume:resume,liveCoach:liveCoach,advise:advise};
})(window);
