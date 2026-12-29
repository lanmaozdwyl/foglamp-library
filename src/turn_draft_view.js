// 将手中的那几张牌摊到桌面，逐步看攻守变化。战局本身始终由 app 里的原操作推进。
(function(root){
  'use strict';
  var D=root.FogTurnDraft,desk=root.NightDesk;
  function h(s){return String(s==null?'':s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');}
  function btn(key,label,cls,off,name) {
    return '<button type="button" data-act="draft" data-k="'+key+'" class="rp-btn '+(cls||'')+'"'+(off?' disabled':'')+
      (name?' aria-label="'+h(name)+'"':'')+'>'+label+'</button>';
  }
  function value(a,b) {
    return b==null||a===b?String(a):a+'<em> › '+b+'</em>';
  }
  function foes(d,next) {
    var b=D.current(d),after=next && next.allowed && next.b;
    var hero='<div class="rp-lead"><i>'+root.FogShadowArt.figure(b.roleId)+'</i><div><b>'+desk.names[b.roleId]+'</b>'+
      '<span>生命 '+value(b.heroHp,after?after.heroHp:null)+'</span><span>盾 '+value(b.block,after?after.block:null)+'</span>'+
      '<span>能量 '+value(b.energy,after && next.op.type!=='end'?after.energy:null)+'</span></div></div>';
    var list=b.enemies.map(function(e,j){
      var nextE=after && after.enemies[j], it=e.intent||{}, tags=[], hits=(it.hits||[]).map(function(n){
        n+=(e.statuses.strength||0);
        if(e.statuses.weak)n=Math.floor(n*.75);
        if(b.heroStatuses.vulnerable)n=Math.floor(n*1.5);
        return n;
      });
      if(e.armor)tags.push('甲 '+e.armor);
      if(e.statuses.doom)tags.push('印 '+e.statuses.doom);
      if(e.statuses.vulnerable)tags.push('易伤');
      if(e.statuses.weak)tags.push('虚弱');
      if(e.breakTarget)tags.push(e.broken?'已破势':'蓄力 '+e.breakDealt+'/'+e.breakTarget);
      var pre=e.alive?(it.name||'等待')+(hits.length?' '+hits.join('＋'):''):'已离场';
      if(it.shred && e.alive)pre+='　削盾 '+it.shred;
      var aim=e.alive && j===d.target, label=aim?'当前目标':'切换至';
      var title='<b>'+(aim?'◆ ':'')+h(e.name)+'</b>';
      if(e.alive)title+='<strong>生命 '+value(e.hp,nextE?nextE.hp:null)+'</strong><small>'+h(pre)+'</small>'+
        '<small class="rp-mod">'+h(tags.join('　')||'无护甲')+'</small>';
      else title+='<small>已离场</small>';
      return btn('aim:'+j,title,'rp-enemy'+(aim?' rp-on':'')+(!e.alive?' rp-gone':''),!e.alive||!D.mayPlan(d)||!!b.pendingScry,label+e.name+'，生命 '+e.hp+'，'+pre);
    }).join('');
    return '<div class="rp-board">'+hero+'<div class="rp-foes">'+list+'</div></div>';
  }
  function tools(d,engine) {
    var b=D.current(d),blocked=!D.mayPlan(d) || !!b.pendingScry;
    function tool(tag,k,name,more){
      var active=d.op && d.op.type===tag && d.op.key===k;
      return btn(tag+':'+k,h(name),'rp-tool'+(active?' rp-on':'')+(more||''),blocked);
    }
    var controls=(b.partyRoles||Object.keys(desk.names)).filter(function(r){return r!==b.roleId;}).map(function(r){
      return tool('swap',r,'换 '+desk.names[r]+(b.vcCooldown?' · '+b.vcCooldown:''));
    }).join('');
    controls+=b.oils.map(function(id,j){
      var oil=id && engine.getOil(id);
      return oil?tool('oil',j,oil.name):'';
    }).join('');
    controls+=tool('burst',-1,'共鸣 '+b.resonance,b.resonance===100?' rp-lit':'');
    return '<div class="rp-tools">'+controls+btn('end','试收回合','rp-tool rp-round'+(d.op && d.op.type==='end'?' rp-on':''),blocked)+'</div>';
  }
  function palm(d,engine,print) {
    var b=D.current(d),scry=b.pendingScry,holding=d.op && d.op.type==='end' && root.FogTurnNotes.canSave(b);
    var cards=scry?scry.cards:b.hand;
    if(!D.mayPlan(d)) {
      var frame=d.frames[d.pos],msg=b.result==='win'?'按这套顺序，这一局可以获胜。':b.result==='lose'?'灯火耗尽。可以退一步，试试别的排法。':
        frame.op && frame.op.type==='end'?'这一回合排好了。可以回到任意一步，试另一条路。':
        frame.shuffled?'下一张要重新洗牌，先回实战看拿到什么。':'一页已经写满，先把这几步带回手边。';
      return '<div class="rp-finish"><i>'+desk.icon(b.result==='win'?'star':'lamp')+'</i><b>'+msg+'</b>'+
        '<small>真实手牌还在。按下「撤一步」或点右边的记录，都可以接着试。</small></div>';
    }
    var list=cards.map(function(q,j){
      var c=engine.getCard(q),p=scry?null:engine.previewPlay(b,j,d.target),cost=p?p.effectiveCost:c.cost;
      var discard=scry && !!(d.mask & (1<<j)),active=holding?d.op.key===j:d.op && d.op.type==='card' && d.op.key===j;
      var lock=q.affliction==='lamp_lit'||c.retain;
      var label=scry?(discard?'将弃置':'留在牌顶'):holding?(active?'指定留牌':lock?'自动保留':'可指定留牌'):
        !p.canAfford?'差 '+(cost-b.energy)+' 能量':p.targetMode==='all_enemies'?'全体 · '+p.hpDmg+' 伤':
        p.scryCount?'观星 '+p.scryCount:p.hpDmg||p.armorAbsorb?(p.hpDmg?'伤 '+p.hpDmg:'削甲 '+p.armorAbsorb)+(p.gainBlock?' · 盾 '+p.gainBlock:''):
        p.gainBlock?'盾 +'+p.gainBlock:p.isPower?'能力牌':p.drawCount?'抽牌 '+p.drawCount:'查看效果';
      return btn((scry?'discard:':'card:')+j,'<i>'+print(c)+'</i><em>'+cost+'</em><b>'+h(c.name)+'</b><small>'+label+'</small>',
        'rp-card'+(active||discard?' rp-on':'')+(discard?' rp-drop':'')+(p&&!p.canAfford&&!holding?' rp-costly':''),
        false,c.name+'，消耗 '+cost+'，'+label);
    }).join('');
    return '<div class="rp-palm rp-size-'+cards.length+'">'+(list||'<p>'+(scry?'牌顶已经空了，可以确认观星。':'现在手里没有牌，还可以看看换阵和灵油。')+'</p>')+'</div>';
  }
  function info(d,next) {
    var b=D.current(d),frame=d.frames[d.pos],seen=next&&next.allowed;
    var title='',text='',flag='',control='';
    if(next) {
      title=next.label;text=next.desc;
      flag=seen?next.summary:'此时还不能用';
      if(seen && next.b.result==='lose')flag+='　·　会熄灯';
      control=btn('place',next.allowed?next.control:'还不能用','rp-primary',!next.allowed)+
        (!b.pendingScry?btn('cancel','取消选择','rp-quiet'):'');
    } else if(!D.mayPlan(d)) {
      title='合上这一页以前';text='标记后只在实战里提示顺序和目标，不会替你出牌或使用灵油。';
      flag=frame.summary;control=btn('undo','换个顺序');
    } else {
      title=d.pos?'接下来，想试哪一手？':'先点一张手牌，或试试换阵';
      text='单体攻击可以点上方敌人改目标。试完一手再加下一手，右页随时显示现在收回合会怎样。';
      var buffs=[];
      if(b.ink)buffs.push('墨痕 '+b.ink);
      if(b.heroStatuses.strength)buffs.push('力量 '+b.heroStatuses.strength);
      if(b.heroStatuses.dexterity)buffs.push('敏捷 '+b.heroStatuses.dexterity);
      if(b.heroStatuses.vigor)buffs.push('活力 '+b.heroStatuses.vigor);
      if(b.heroStatuses.thorns)buffs.push('荆棘 '+b.heroStatuses.thorns);
      if(b.cloakBonus && b.openerDone && !b.borrowUsed)buffs.push('借光 +'+b.cloakBonus);
      flag=buffs.join('　') || '试排不消耗手牌和灵油';
      control=btn('idea','请人提词','rp-idea');
    }
    return '<section class="rp-info"><div class="scroll" role="status"><b>'+h(title)+'</b><p>'+h(text)+'</p>'+
      '<small class="'+(next && (!seen||next.b.result==='lose')?'rp-danger':'')+'">'+h(flag)+'</small></div><aside>'+control+'</aside></section>';
  }
  function paper(d,engine) {
    var b=D.current(d),first=d.frames[0].b,pred=D.finish(b,engine),ready=d.pos>0 && !b.pendingScry;
    var final=d.frames[d.pos].finished,life=final?b.heroHp:pred?pred.hp:null;
    var result=final?b.result:pred?pred.result:null;
    var heading=b.pendingScry?'先选好观星的牌':result==='win'?'可以收尾':result==='lose'?'灯火会熄灭':
      final && d.frames[d.pos].shuffled && d.frames[d.pos].op.type!=='end'?'遇到洗牌，停在这里':
        life<first.heroHp?'共损失 '+(first.heroHp-life)+' 点生命':life>first.heroHp?'生命净增 '+(life-first.heroHp)+' 点':'不掉生命';
    var body='<div class="rp-forecast'+(result==='lose'?' danger':'')+'"><small>'+(final?'这几步结束后':'按右页步骤走完就收回合')+'</small>'+
      '<div><strong>'+heading+'</strong>'+(life!==null?'<b>'+first.heroHp+' → '+life+'</b>':'')+'</div></div>';
    var rows=d.frames.map(function(f,i){
      var text=i?f.summary:'从当前实战开始　·　能量 '+first.energy+'　盾 '+first.block;
      return btn('jump:'+i,'<i>'+i+'</i><span><b>'+h(i?f.label:'起手')+'</b><small>'+h(text)+'</small></span>',
        'rp-step'+(i===d.pos?' now':'')+(i>d.pos?' future':''));
    }).join('');
    var foot=ready?'只标记已排好的 '+d.pos+' 步，行动仍由你决定。':d.pos?'先确认观星，才能标记这几步。':'没有出过的牌不会记进便笺。';
    return '<aside class="rp-paper">'+body+'<div class="rp-steps scroll">'+rows+'</div><footer>'+
      '<small>'+foot+'</small>'+btn('pin','把顺序标在实战　›','rp-pin',!ready)+'</footer></aside>';
  }
  function render(d,engine,print){
    var b=D.current(d),next= D.trial(d,engine);
    return '<div class="backdrop nd-shade tn-back rp-shade"><section role="dialog" aria-modal="true" aria-label="纸上试排" class="nd-window rp-sheet">'+
      '<header><div><small>'+h(b.encounterName)+'　/　第 '+d.frames[0].b.turn+' 回合</small><h2>纸上试排</h2></div>'+
      '<div class="rp-warn">按不暴击估算　·　只排到回合结束或重新洗牌</div>'+
      '<nav>'+btn('undo','撤一步','',!d.pos)+btn('redo','重做','',d.pos>=d.frames.length-1)+
        btn('close',d.source?'返回'+(d.source==='inspect'?'手牌细读':'战况'):'回实战　×','rp-quiet')+'</nav></header>'+
      '<div class="rp-spread"><div class="rp-left">'+foes(d,next)+tools(d,engine)+palm(d,engine,print)+info(d,next)+'</div>'+paper(d,engine)+'</div></section></div>';
  }
  root.FogTurnDraftView={render:render};
})(window);
