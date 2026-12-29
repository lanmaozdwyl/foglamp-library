// 卡组和备牌共享同一批卡牌实例，移入、移出或整理只改变它们的位置。
(function (root) {
  'use strict';
  var roles = ['lantern','painter','clockmaker'];
  function create(s, role, focus) {
    var active = s.customDecks[role], stored = s.deckShelves[role];
    var index = focus ? stored.findIndex(function (c) { return c.id === focus; }) : -1;
    var equipped = focus ? active.findIndex(function (c) { return c.id === focus; }) : -1;
    return { role: role, list: index >= 0 ? 'shelf' : 'active', index: Math.max(0, index >= 0 ? index : equipped),
      seal: 'swift', confirm: false };
  }
  function reconcile(s, data, make) {
    // 旧书签里投入过的同名卡全保留。原先移掉的起始牌补回备牌。
    roles.forEach(function (role) {
      var stored = s.deckShelves[role], actual = {}, expected = {};
      s.customDecks[role].concat(stored).forEach(function (c) { actual[c.id] = (actual[c.id] || 0) + 1; });
      var owned = data.prog.gacha_cards.filter(function(c) { return s.ownedGachaCards.indexOf(c.id) >= 0; });
      data.combat.roles[role].deck.concat(owned.map(function(c){return c.id;}),root.KeeperLetters.entry(s,role).cards)
        .forEach(function (id) {
          expected[id] = (expected[id] || 0) + 1;
          if ((actual[id] || 0) < expected[id]) stored.push(make(id,role));
        });
    });
  }
  function pools(s, state) {
    return { active: s.customDecks[state.role], shelf: s.deckShelves[state.role] };
  }
  function selected(s,state) { return pools(s,state)[state.list][state.index]; }
  function position(state,list,index) {
    state.list = list; state.index = index; state.confirm = false;
  }
  function move(s,state) {
    var p = pools(s,state), outgoing = state.list === 'active';
    if (!selected(s,state) || (outgoing ? p.active.length <= 8 : p.active.length >= 16)) return false;
    var dest = outgoing ? 'shelf' : 'active';
    p[dest].unshift(p[state.list].splice(state.index,1)[0]);
    position(state,dest,0);
    return true;
  }
  function restore(s,state,data) {
    var p = pools(s,state), all = p.active.concat(p.shelf), restored = [];
    data.combat.roles[state.role].deck.forEach(function(id) {
      var idx=-1, best=-1;
      all.forEach(function(card,i) {
        if (card.id!==id) return;
        var score = (card.upgraded?2:0)+(card.enchant?1:0);
        if (score>best) { idx=i; best=score; }
      });
      if (idx>=0) restored.push(all.splice(idx,1)[0]);
    });
    if(restored.length!==data.combat.roles[state.role].deck.length) return false;
    s.customDecks[state.role]=restored; s.deckShelves[state.role]=all;
    position(state,'active',0);
    return true;
  }
  function h(s) {
    return String(s==null?'':s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
  }
  function btn(act,k,txt,cls,disabled) {
    return '<button type="button" class="'+cls+'" data-act="'+act+'" data-k="'+h(k)+'"'+(disabled?' disabled':'')+'>'+txt+'</button>';
  }
  function render(s, state, engine, forge, art, stamp) {
    var p=pools(s,state), name=root.NightDesk.names[state.role], n=0, guard=0, attack=0;
    function school(key) { return forge.getSchoolById(key); }
    function card(inst) { return engine.getCard(inst.id,inst.upgraded,inst.enchant); }
    var actual=root.RiverRules.deck(s,state.role);
    actual.forEach(function(inst){
      var c=card(inst);
      n+=c.cost;
      if(c.tags.indexOf('guard')>=0) guard++;
      if(c.tags.indexOf('attack')>=0) attack++;
    });
    var head=roles.map(function(r){
      return btn('caseRole',r,root.NightDesk.names[r]+(s.hero===r?' · 领队':''),'nd-choice'+(state.role===r?' on':''));
    }).join('');
    function section(key,label) {
      var cards=p[key];
      return '<section class="dc-list"><div><b>'+label+'</b><small>'+cards.length+' 张</small></div>'+
        '<div class="scroll" id="dc-'+key+'">'+(cards.length ? cards.map(function(inst,i){
          var c=card(inst), on=state.list===key && state.index===i, seal=inst.enchant&&school(inst.enchant);
          var type=c.type==='power'?'能力':(c.tags.indexOf('attack')>=0?'攻击':'技巧');
          return btn('caseCard',key+'-'+i,'<i>'+c.cost+'</i><b class="'+(c.upgraded?'dc-up':'')+'">'+
            h(c.name)+'</b>'+(seal?stamp(seal.id,20):'')+'<small>'+type+'</small>','dc-row dc-'+c.rarity+(on?' on':''));
        }).join('') : '<div class="dc-empty">这里能放暂时用不到的牌。<br>强化与火漆印都会跟着它。<br>听同伴夜话或开匣可添新牌。</div>')+'</div></section>';
    }
    var inst=selected(s,state), c=card(inst), seal=inst.enchant && school(inst.enchant), chosen=school(state.seal);
    var active=state.list==='active', full=active?p.active.length<=8:p.active.length>=16;
    var up=inst.upgraded ? null : engine.getCard(inst.id,true,inst.enchant);
    var badges=forge.getAllSchools().map(function(sc) {
      var count=s.wordForge.seals[sc.id]||0;
      return btn('caseSeal',sc.id,stamp(sc.id,18)+h(sc.name_zh.slice(0,2))+' ×'+count,'dc-seal'+(sc.id===state.seal?' on':''));
    }).join('');
    var detail='<article class="dc-detail scroll" id="dc-detail">'+
      '<div class="dc-leaf"><div>'+art(c)+'</div><div><small>'+c.cost+' 费　/　'+(active?'出战':'备牌')+'</small><h3>'+h(c.name)+'</h3>'+
      '<em>'+(seal?'已镶 '+h(seal.name_zh):'未镶印')+'</em></div></div>'+
      '<p>'+h(c.description)+'</p>'+
      (up?'<p class="dc-next"><b>升至 + 后</b>　'+h(up.description)+'</p>':'<p class="dc-next">已完成锻造</p>')+
      '<div class="row">'+btn('caseMove','',full?(active?'至少保留 8 张':'已满 16 张'):(active?'收进备牌':'加入出战'),'btn primary',full)+
      (up?btn('caseUpgrade','','升级　✦60','btn',s.shards<60):'')+'</div>'+
      '<div class="dc-seals">'+badges+'</div><p class="dc-note">'+h(chosen.combat_effect.summary_zh)+'</p>'+
      '<div class="row">'+btn('caseApply','',(seal?'改镶':'镶上')+h(chosen.name_zh.slice(0,2)),'btn',
        !s.wordForge.seals[chosen.id]||inst.enchant===chosen.id)+
      (seal?btn('caseUnseal','','卸印并收回','btn'):'<small>每掌握 3 个同学派词铸一枚。</small>')+'</div></article>';
    if (state.confirm) detail='<article class="dc-detail dc-restore"><h3>按起始牌表整理？</h3>'+
      '<p>仅整理'+name+'的牌组。优先选用同名的强化牌，其余收进备牌。升级和火漆印会留在原牌上。</p>'+
      btn('caseCancel','','保留现状','btn primary')+btn('caseRestore','','按起始牌表整理','btn')+'</article>';
    return '<div class="backdrop nd-shade"><section class="nd-window dc-window" role="dialog" aria-label="雾灯牌匣">'+
      '<header><div><small>牌匣　/　星页残卷　✦ '+s.shards+'</small><h2>'+name+'的牌组</h2></div><div class="row">'+head+
      btn('letters','','同伴夜话'+(root.KeeperLetters.readyCount(s)?' · 新':''),'nd-mini')+
      btn('gachaTab','pull','开匣','nd-mini')+btn('closeModal','','合上　×','nd-close')+'</div></header>'+
      '<div class="dc-layout">'+section('active','出战')+section('shelf','备牌')+detail+'</div>'+
      '<footer><small>攻击 '+attack+'　防守 '+guard+'　平均 '+(n/actual.length).toFixed(1)+' 费　·　'+
      (actual.length>p.active.length?'含 '+(actual.length-p.active.length)+' 张随装附页。':'')+
      (state.role===s.hero?'这副牌会带进下一场战斗。':'换领队后使用对应牌组。')+'塔内已有牌组保持原样。</small>'+
      btn('openOutfit',state.role,'随行牌谱','btn')+
      btn('caseReset','','整理为起始牌组','nd-line')+'</footer></section></div>';
  }
  root.FogDeckCase={create:create,reconcile:reconcile,pools:pools,selected:selected,position:position,move:move,restore:restore,render:render};
})(window);
