// 随行牌谱。只记每张实体卡的 uid 与装备 id，强化、附魔、织纹均取当前物品上的值。
(function(root) {
  'use strict';
  var slots=['cloak','tool','bookmark','relic'], slotNames=['披风','执具','书签','奇物'];
  var tabs=['常用','攻坚','守夜'], roles=['lantern','painter','clockmaker'];
  var equipment={}, D=root.FOG_DATA;
  D.prog.equipment_catalog.forEach(function(g){equipment[g.id]=g;});
  function normalize(raw) {
    var out={};
    roles.forEach(function(role){
      var arr=raw && Array.isArray(raw[role])?raw[role]:[];
      out[role]=[0,1,2].map(function(i){
        var item=arr[i];
        if(!item || !item.gear || !Array.isArray(item.cards) || item.cards.length<8 || item.cards.length>16) return null;
        if(item.cards.some(function(c){return !c || typeof c.id!=='string' || typeof c.uid!=='string';})) return null;
        return {cards:item.cards.map(function(c){return {id:c.id,uid:c.uid};}),gear:copyGear(item.gear)};
      });
    });
    return out;
  }
  function copyGear(gear) {
    var next={};
    slots.forEach(function(slot){next[slot]=typeof gear[slot]==='string'?gear[slot]:'';});
    return next;
  }
  function active(s,role) {
    return {cards:s.customDecks[role],gear:s.equippedGear,stored:s.deckShelves[role],missing:0,lost:0};
  }
  function remember(s,role,n) {
    var cards=s.customDecks[role];
    if(cards.length<8 || cards.length>16 || !tabs[n]) return false;
    s.loadouts[role][n]={cards:cards.map(function(c){return {id:c.id,uid:c.uid};}), gear:copyGear(s.equippedGear)};
    return true;
  }
  // 同名卡可能各带不同的火漆印。原卡不在，就保留整副现状。
  function resolve(s,role,preset) {
    if(!preset) return null;
    var pool=s.customDecks[role].concat(s.deckShelves[role]), next={cards:[],gear:{},missing:0,lost:0};
    preset.cards.forEach(function(ref){
      var i=pool.findIndex(function(c){return c.id===ref.id && c.uid===ref.uid;});
      if(i<0) next.missing++;
      else next.cards.push(pool.splice(i,1)[0]);
    });
    slots.forEach(function(slot){
      var id=preset.gear[slot], g=equipment[id];
      if(id && (!g || g.slot!==slot || s.ownedGear.indexOf(id)<0)) next.lost++;
      else next.gear[slot]=id;
    });
    next.stored=pool;
    return next;
  }
  function same(a,b) {
    return !!a && !!b && a.cards.length===b.cards.length &&
      a.cards.every(function(c,i){return c===b.cards[i];}) &&
      slots.every(function(slot){return (a.gear[slot]||'')===(b.gear[slot]||'');});
  }
  function use(s,role,n) {
    var kit=resolve(s,role,s.loadouts[role][n]);
    if(!kit || kit.missing || kit.lost || kit.cards.length<8 || kit.cards.length>16) return false;
    s.customDecks[role]=kit.cards;
    s.deckShelves[role]=kit.stored;
    s.equippedGear=kit.gear;
    return true;
  }
  function compute(s,role,kit,combat) {
    var list=slots.map(function(slot){return root.RiverRules.gear(s,equipment[kit.gear[slot]]);}).filter(Boolean);
    var hp=combat.computeDerivedStats(s.allocatedStats,{roleId:role,includeRoleBase:true,progression:D.prog,equipmentList:list});
    var leaves=list.filter(function(g){return g.leaf;}).map(function(g){
      return {id:g.leaf,upgraded:root.RiverLending.unlocked(s,g.voyage),slot:g.slot,leaf:true};
    });
    var rows=[],costs=[0,0,0,0], attack=0, defense=0, n=0;
    kit.cards.concat(leaves).forEach(function(inst) {
      var card=combat.getCard(inst.id,inst.upgraded,inst.enchant);
      if(!card) return;
      var cost=Math.max(0,card.cost||0);
      costs[Math.min(3,cost)]++;
      if(card.tags.indexOf('attack')>=0) attack++;
      if(card.tags.indexOf('guard')>=0) defense++;
      n+=cost;
      rows.push({card:card,inst:inst});
    });
    return {gear:list,stats:hp.stats,maxHp:hp.maxHp,cards:rows,extras:leaves.length,total:rows.length,
      average:(n/Math.max(rows.length,1)).toFixed(1),costs:costs,attack:attack,defense:defense};
  }
  function create(s,role,from) {
    var n=s.loadouts[role].findIndex(function(kit){return !!kit;});
    return {role:role,from:from,tab:Math.max(0,n),confirm:'',notice:'',selected:0};
  }
  function handle(s,m,key) {
    var parts=String(key).split(':'), a=parts[0], n=Number(parts[1]), role=m.role, index=m.tab;
    var held=s.loadouts[role][index];
    m.notice='';
    if(a==='cancel' || a==='close') {
      if(m.confirm) {m.confirm='';return {};}
      return {close:true};
    }
    if(m.confirm && a!=='yes') return {};
    if(a==='pick' && tabs[n]) {m.tab=n; m.selected=0;}
    else if(a==='show' && n>=0 && n<20) { m.selected=n; return {detail:true}; }
    else if(a==='keep') {
      if(held) m.confirm='keep';
      else if(remember(s,role,index)) {m.notice='已装订到「'+tabs[index]+'」。';m.selected=0;return {save:true};}
      else m.notice='请先把出战牌整理到 8 至 16 张。';
    } else if(a==='use' && held) {
      var plan=resolve(s,role,held);
      if(plan && !plan.missing && !plan.lost && !same(active(s,role),plan)) m.confirm='use';
    } else if(a==='yes' && m.confirm) {
      var apply=m.confirm==='use';
      var ok=apply?use(s,role,index):remember(s,role,index);
      m.confirm='';m.selected=0;
      if(!ok) {m.notice='原卡或装备有变，现有搭配已保留。';return {};}
      m.notice=apply?'已换上「'+tabs[index]+'」的牌与装备。':'已将当前搭配收进「'+tabs[index]+'」。';
      return {save:true,changed:apply};
    }
    return {};
  }
  function esc(s) {return String(s||'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');}
  function btn(key,txt,cls,off) {
    return '<button type="button" class="'+(cls||'btn')+'" data-act="outfit" data-k="'+key+'"'+(off?' disabled':'')+'>'+txt+'</button>';
  }
  function render(s,m,combat,forge,print) {
    var role=m.role,index=m.tab,name=root.NightDesk.names[role], current=active(s,role);
    var all=s.loadouts[role].map(function(p){return resolve(s,role,p);});
    var selected=all[index], compare=selected || current;
    var stats=compute(s,role,compare,combat), before=compute(s,role,current,combat), equal=same(current,compare);
    var cards=stats.cards, chosen=cards[m.selected]||cards[0], broken=compare.missing || compare.lost;
    var shelf=all.map(function(k,j){
      var text=k?(k.missing || k.lost?'缺少原物':same(current,k)?'正在使用':k.cards.length+' 张 · '+slots.filter(function(slot){return k.gear[slot];}).length+' 件装备'):'空白页';
      return btn('pick:'+j,'<i>0'+(j+1)+'</i><span><b>'+tabs[j]+'</b><small>'+text+'</small></span>','out-tab'+(index===j?' on':''));
    }).join('');
    var gear=slots.map(function(slot,i) {
      var id=compare.gear[slot], item=equipment[id], change=id!==(current.gear[slot]||'');
      var previous=equipment[current.gear[slot]];
      return '<div class="out-slot'+(change?' change':'')+'"><span>'+slotNames[i]+'</span><b>'+esc(item?item.name:'空位')+'</b>'+
        (change?'<small>原来　'+esc(previous?previous.name:'空位')+'</small>':'')+'</div>';
    }).join('');
    var totals=[['生命',before.maxHp,stats.maxHp],['攻击',before.stats.atk,stats.stats.atk],['防御',before.stats.def,stats.stats.def],
      ['体质',before.stats.vit,stats.stats.vit],['速度',before.stats.spd,stats.stats.spd],['幸运',before.stats.lck,stats.stats.lck]]
      .map(function(t) {
        var d=t[2]-t[1];
        return '<span>'+t[0]+' <b>'+t[2]+'</b>'+(d?'<i class="'+(d>0?'gain':'loss')+'">'+(d>0?'+':'')+d+'</i>':'')+'</span>';
      }).join('');
    var list=cards.map(function(row,j) {
      var c=row.card, inst=row.inst, added=inst.leaf?current.gear[inst.slot]!==compare.gear[inst.slot]:current.cards.indexOf(inst)<0;
      return btn('show:'+j,'<i>'+c.cost+'</i><b class="'+(c.upgraded?'dc-up':'')+'">'+esc(c.name)+'</b><small>'+
        (added?'新 · ':'')+(inst.leaf?'附页':inst.enchant?'已镶印':c.tags.indexOf('attack')>=0?'攻击':'技巧')+'</small>','dc-row dc-'+c.rarity+(chosen===row?' on':''));
    }).join('');
    var peak=Math.max.apply(Math,[1].concat(stats.costs));
    var bars=stats.costs.map(function(n,i){
      return '<div><span>'+(i===3?'3+':i)+' 费</span><i><em style="width:'+Math.round(n/peak*100)+'%"></em></i><b>'+n+'</b></div>';
    }).join('');
    var detail='';
    if(chosen) {
      var inst=chosen.inst, card=chosen.card, school=inst.enchant&&forge.getSchoolById(inst.enchant);
      detail='<div class="out-illustration">'+print(card)+'</div><div><small>'+card.cost+' 费　'+
        (inst.leaf?'随「'+equipment[compare.gear[inst.slot]].name+'」携带':school?'火漆印 · '+esc(school.name_zh):'牌匣中的原卡')+'</small>'+
        '<h3>'+esc(card.name)+'</h3></div><p>'+esc(card.description)+'</p>';
    }
    var left='<div class="out-tabs">'+shelf+'</div><div class="out-meta"><h3>随身装备</h3><div class="out-gear">'+gear+'</div>'+
      '<div class="out-stat">'+totals+'</div><small>增减数值与'+name+'当前搭配对比。</small></div>';
    var middle='<div class="out-meta"><div class="out-title"><b>'+(selected?tabs[index]:'当前搭配')+'</b><small>'+compare.cards.length+' 出战 ＋ '+stats.extras+' 附页</small></div>'+
      '<div class="scroll" id="out-list">'+list+'</div></div>';
    var aside='<div class="out-meta out-info"><div class="out-bars" role="group" aria-label="各费用的卡牌数量">'+bars+'</div>'+
      '<small>攻击 '+stats.attack+'　防守 '+stats.defense+'　平均 '+stats.average+' 费</small>'+detail+'</div>';
    var line=m.notice || (broken?'缺少 '+compare.missing+' 张原卡、'+compare.lost+' 件装备。保留当前搭配。':
      '牌谱记住原卡和装备，之后的强化会跟着实物。装备全队共用，塔内牌组和中途战斗保持原样。');
    var foot='<small>'+line+'</small>'+btn('keep',selected?'用当前搭配改写':'收好当前搭配','btn')+
      (selected?btn('use',equal?'正在使用':'换上这套','btn primary',equal||broken):'');
    if(m.confirm) {
      foot='<small>'+(m.confirm==='keep'?'「'+tabs[index]+'」原来的牌谱会被替换，所有实物都留在牌匣和装备柜里。':
        '将替换'+name+'的出战牌和全队装备。想留住现在的搭配，可以先存到另一个位置。')+'</small>'+
        btn('cancel','取消','btn subtle')+btn('yes',m.confirm==='keep'?'确认改写':'确认换装','btn primary');
    }
    return '<div class="backdrop nd-shade"><section class="nd-window out-window" role="dialog" aria-label="随行牌谱">'+
      '<header><div><small>随行牌谱　/　'+name+'</small><h2>把这一套带在身边</h2></div>'+
      btn('close',m.confirm?'取消':'返回　×','nd-close')+'</header><div class="out-layout"><div class="out-left">'+left+'</div>'+middle+aside+'</div>'+
      '<footer>'+foot+'</footer></section></div>';
  }
  root.FogLoadouts={normalize:normalize,create:create,handle:handle,render:render,compute:compute};
})(window);
