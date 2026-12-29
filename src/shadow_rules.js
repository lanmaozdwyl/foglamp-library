// 灯影戏仅保存玩家的指令。每步从上一帧复制出新战局，故可撤步、翻看旧戏、从书签续演。
(function(root) {
  'use strict';
  var plays=root.FogPlays.plays, bundle=root.FOG_DATA.combat, roles=['lantern','painter','clockmaker'];
  var groups={}, puppets={};
  plays.forEach(function(p,j){
    var list=p.cast.map(function(c,k){
      var name='shadow_'+p.id+'_'+k;
      puppets[name]={name:c.name,hp:c.hp,cycle:c.cycle,kind:'stage',night:Math.floor(j/3)+1};
      return {enemyId:name,hp:c.hp,position:k?'back':'front'};
    });
    groups[p.id]={name:p.title,hint:p.tip,members:list};
  });
  var engine=root.createCombatEngineV3(Object.assign({},bundle,{enemies:puppets,encounter_groups:groups}),root.FOG_DATA.prog);
  var maxSteps=48;
  function valid(n,limit){return Number.isInteger(n) && n>=0 && n<limit;}
  function initial(i) {
    var p=plays[i];
    var b=engine.startBattle(p.role,p.id,p.cloak||0,[],p.life,{
      noInitialShuffle:true,disableCrit:true,customDeck:p.deck,seed:31703+i*67,
      partyRoles:p.partner?[p.role,p.partner]:[p.role],maxHp:p.life,oils:p.oil?[p.oil]:[]
    });
    return {b:b,stats:{cards:0,lost:0,burst:0,oil:0,swap:0,breaks:0,inkKills:0,keptLamp:0,seen:0,multi:0,borrow:0},
      outcome:'',title:'起幕',line:'',effect:null};
  }
  function qualifies(p,f) {
    var n=f.stats,t=f.b.turn;
    switch(p.medal){
      case 'guard':return n.cards<=2 && f.b.block>=6;
      case 'sweep':return t===1 && n.multi>=2;
      case 'echo':return n.lost===0 && n.inkKills>0;
      case 'break':return !!n.breaks && !n.lost;
      case 'twin':return !n.oil && n.inkKills>=2;
      case 'scry':return !!n.seen && t===1;
      case 'briar':return !!n.swap && !n.lost && t===1;
      case 'lamp':return !!n.keptLamp && n.cards<=5;
      case 'pair':return n.cards<=2;
      case 'tempo':return t===1 && !n.oil;
      case 'burst':return t===1 && !!n.burst;
      case 'dawn':return !!n.borrow && !!n.breaks && !!n.burst && !n.lost;
    }
    return false;
  }
  function sequence(i,f,op) {
    if(!f || f.outcome || !Array.isArray(op) || !op.length || op.length>3) return null;
    var p=plays[i],old=f.b,k=op[0],slot=op[1],target=op[2];
    if(!!old.pendingScry!==(k==='scry')) return null;
    var b=JSON.parse(JSON.stringify(old)),n=Object.assign({},f.stats);
    var ret=null,title='',key='',info=[],accent='strike', aim=-1;
    if(k==='card' && valid(slot,b.hand.length)){
      var pv=engine.previewPlay(b,slot,target);
      if(!pv || !pv.canAfford || (pv.targetMode==='enemy' && (!valid(target,b.enemies.length)||!b.enemies[target].alive))) return null;
      var wasKept=!!b.hand[slot].fromKept;
      key=pv.card.id; title=pv.card.name;
      aim=pv.targetMode==='enemy'?pv.targetIndex:-1;
      ret=engine.playCard(b,slot,aim,{interactiveScry:true});
      if(!ret) return null;
      n.cards++;
      n.multi=Math.max(n.multi,ret.killCount||0);
      if(pv.borrowTriggered){n.borrow++;info.push('借光 +'+old.cloakBonus);}
      if(wasKept) info.push('留牌生效');
      if(pv.inkConsumed) info.push('用去 '+old.ink+' 墨痕');
      if(ret.finalDmg) info.push('伤害 '+ret.finalDmg);
      if(pv.gainBlock) info.push('盾 +'+pv.gainBlock);
      if(pv.addInk) info.push('墨痕 +'+pv.addInk);
      if(pv.energyGain) info.push('能量 +'+pv.energyGain);
      if(ret.drawn.length) info.push('抽 '+ret.drawn.length+' 张');
      if(b.pendingScry) info.push('观星 '+b.pendingScry.cards.length);
      accent=pv.targetMode==='self'?'guard':pv.targetMode==='all_enemies'?'wave':'strike';
    } else if(k==='end' && (slot===-1 || (b.roleId==='clockmaker' && valid(slot,b.hand.length)))) {
      key='end'; title='收拍';accent='return';
      if(slot>=0) info.push('留下'+engine.getCard(b.hand[slot].id).name);
      ret=engine.endTurn(b,slot);
      if(!ret) return null;
      if(ret.keptLamp){n.keptLamp++;info.push('亮灯牌留到下拍');}
      if(ret.doomExecutions.length){
        n.inkKills=Math.max(n.inkKills,ret.doomExecutions.length);
        info.push('墨印送走 '+ret.doomExecutions.length+' 位');
      }
      info.push(ret.totalHurt?'灯火 −'+ret.totalHurt:'灯火无损');
    } else if(k==='scry' && valid(slot,1<<b.pendingScry.cards.length)) {
      var drop=[];
      b.pendingScry.cards.forEach(function(_,idx){if(slot&(1<<idx))drop.push(idx);});
      ret=engine.resolveScry(b,drop);
      if(!ret)return null;
      key='scry';title='观星';accent='guard';n.seen++;
      info.push(drop.length?'弃掉 '+drop.length+' 张':'全部留在牌顶');
      if(ret.drawn.length) info.push('抽到'+engine.getCard(ret.drawn[0].id).name);
    } else if(k==='swap' && p.partner && !n.swap){
      ret=engine.swapCompanionVC(b,p.partner);
      if(!ret) return null;
      n.swap++; key='swap';title=ret.vc.name;accent='swap';
      info.push(['凌霜 · 盾与荆棘','墨青 · 易伤与墨痕','溯针 · 抽牌与减费'][roles.indexOf(p.partner)]);
    } else if(k==='oil' && p.oil && !n.oil){
      ret=engine.useOil(b,0,0);
      if(!ret)return null;
      n.oil++;key='oil';title=ret.oil.name;accent='guard';
      info.push(p.oil==='oil_amber_spark'?'能量 +2 · 抽 '+ret.drawn.length+' 张':'盾 +14');
    } else if(k==='burst' && p.resonance){
      ret=engine.triggerResonance(b);
      if(!ret)return null;
      key='burst';title='雾灯照彻';accent='wave';n.burst++;
      info.push('伤害 '+ret.finalDmg,'盾 +'+ret.gainBlock,'能量 +1');
    } else return null;
    if(ret.broke){n.breaks++;info.push('破势');}
    n.lost+=Math.max(0,old.heroHp-b.heroHp);
    var result=b.result || (b.turn>p.turns?'late':'');
    var changed=b.enemies.map(function(e,j) {return {hit:old.enemies[j].hp-e.hp,armor:old.enemies[j].armor-e.armor,
      went:old.enemies[j].alive && !e.alive,doom:e.statuses.doom-old.enemies[j].statuses.doom};});
    var next={b:b,stats:n,outcome:result,title:title,key:key,target:aim,line:info.join('　'),gold:false,
      effect:{kind:accent,foes:changed,hurt:old.heroHp-b.heroHp,shield:b.block-old.block,role:b.roleId}};
    if(result==='win') next.gold=qualifies(p,next);
    return next;
  }
  function restore(i,tape) {
    if(!Array.isArray(tape) || tape.length>maxSteps) return null;
    var frames=[initial(i)];
    for(var j=0;j<tape.length;j++){
      var next=sequence(i,frames[frames.length-1],tape[j]);
      if(!next) return null;
      frames.push(next);
    }
    return frames;
  }
  // 书签里不信任任意剧情字符串和战局对象，只接受有限的操作码和槽位。
  function cleanTape(tape) {
    if(!Array.isArray(tape) || !tape.length || tape.length>maxSteps) return [];
    var result=[];
    for(var j=0;j<tape.length;j++) {
      var op=tape[j];
      if(!Array.isArray(op) || ['card','end','scry','swap','oil','burst'].indexOf(op[0])<0 ||
        op.length>3 || op.slice(1).some(function(v){return !Number.isInteger(v)||v< -1||v>7;}))return [];
      result.push(op.slice());
    }
    return result;
  }
  function normalize(raw) {
    raw=raw||{};
    var entries=plays.map(function(p,i) {
      var saved=(raw.entries||[])[i]||{};
      var done=saved.done===true;
      return {done:done,gold:done && saved.gold===true,best:done?cleanTape(saved.best):[],trail:cleanTape(saved.trail),
        lines:root.FogShadowLines.sanitize(done && saved.lines),track:valid(saved.track,3)?saved.track:0};
    });
    var out={entries:entries,index:valid(raw.index,plays.length)?raw.index:0,trim:0,ending:0,
      guided:raw.guided!==false,post:valid(raw.post,16)?raw.post:0,lineTier:valid(raw.lineTier,3)?raw.lineTier:-1};
    if(valid(raw.trim,5) && raw.trim && fullAct(out,raw.trim-1)) out.trim=raw.trim;
    if(valid(raw.ending,4) && tally(out).done===plays.length) out.ending=raw.ending;
    return out;
  }
  function tally(data,act) {
    var begin=act==null?0:3*act, list=act==null?data.entries:data.entries.slice(begin,begin+3);
    return list.reduce(function(cnt,v){
      if(v.done)cnt.done++;
      if(v.gold)cnt.gold++;
      if(v.trail.length)cnt.active++;
      return cnt;
    },{done:0,gold:0,active:0});
  }
  function fullAct(data,act){return tally(data,act).done===3;}
  function open(data,i,review) {
    var row=data.entries[i], tape=(review?row.best:row.trail).slice(), frames=restore(i,tape);
    if(review && (!frames||!tape.length||frames[frames.length-1].outcome!=='win'))return null;
    if(!frames || (!review && frames[frames.length-1].outcome==='win')) {frames=[initial(i)];tape=[];}
    return {frames:frames,tape:tape,pos:review?0:tape.length,review:!!review};
  }
  function back(data,i,run,pos) {
    if(run.review || !valid(pos,run.frames.length))return;
    run.frames.length=pos+1;run.tape.length=pos;run.pos=pos;
    data.entries[i].trail=run.tape.slice();data.index=i;
  }
  function better(old,now,existing,size){
    if(!old||!existing.length)return true;
    if(!!old.gold!==!!now.gold)return now.gold;
    if(old.b.turn!==now.b.turn)return now.b.turn<old.b.turn;
    if(old.stats.lost!==now.stats.lost)return now.stats.lost<old.stats.lost;
    return size<existing.length;
  }
  function move(data,i,run,op) {
    if(run.review || run.pos>=maxSteps)return null;
    var f=sequence(i,run.frames[run.pos],op);
    if(!f)return null;
    run.frames.push(f);run.tape.push(op);run.pos++;
    var v=data.entries[i];data.index=i;
    if(f.outcome==='win') {
      var old=v.best.length && restore(i,v.best);
      f.newTicket=!v.done;f.newGold=f.gold&&!v.gold;
      f.newPoster=!v.done && tally(data,Math.floor(i/3)).done===2;
      f.best=better(old && old[old.length-1],f,v.best,run.pos);
      if(f.best)v.best=run.tape.slice();
      v.done=true;v.gold=v.gold||f.gold;v.trail=[];
    } else v.trail=run.tape.slice();
    return f;
  }
  function guide(i,run) {
    var script=plays[i].script,common=0;
    for(;common<run.pos;common++){
      var f=run.frames[common+1],op=run.tape[common],line=script[common];
      if(!line || line[0]!==f.key) break;
      if(line[0]==='scry' && op[1]!==line[2])break;
      if(f.target>=0 && f.target!==(line[2]||0)) break;
      if(op[0]==='end' && op[1]>=0 && !engine.getCard(run.frames[common].b.hand[op[1]].id).retain)break;
    }
    return {pos:common,next:script[common],off:common!==run.pos};
  }
  root.FogTheatreRules={normalize:normalize,initial:initial,engine:engine,preview:sequence,guide:guide,
    open:open,move:move,back:back,tally:tally,fullAct:fullAct};
})(window);
