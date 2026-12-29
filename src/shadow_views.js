// 剧目单、纸偶台和藏票夹。幕内所有数值都来自当前演出或这一步的预演。
(function(root){
  'use strict';
  var art=root.FogShadowArt,lib=root.FogPlays,books=lib.acts,plays=lib.plays,R=root.FogTheatreRules,engine=R.engine;
  var name=root.NightDesk.names, count=['一','二','三','四'], colors=['杏黄','朱砂','松青','藕紫'];
  var ending=[
    null,
    ['把伞留在门边','第一排的孩子没有走。他把伞在手心里转了两转，又放回墙边。','「下回下雨，总还有赶来看戏的人。」','旧书摊檐下多了一把小伞，伞底有两个挨得很近的姓。'],
    ['把最亮的灯挪到幕后','摆渡人熄掉一排灯，偏偏给幕布背面留了一盏。你头一回看清那些操纵提线的手。','「你看，他们也在演我们。」','台后的灯亮着。老馆员站在那里，学你举灯的样子。'],
    ['空出一张凳子','木凳腿上有几道横杠，最高那道还很新。你把它往外挪了半步。','「哪天我再长高一点，就轮到我在后面拉线啦。」','靠过道的矮凳又多了一道记号。小小的手也能碰到幕布了。']
  ];
  function btn(k,label,cl,off,aria,currentStep) {
    return '<button type="button" data-act="shadow" data-k="'+k+'" class="sh-btn '+(cl||'')+'"'+(off?' disabled':'')+
      (aria?' aria-label="'+aria+'"':'')+(currentStep?' aria-current="step"':'')+'>'+label+'</button>';
  }
  function hot(k,label,off){return btn(k,label,'sh-hot',off);}
  function link(k,label,off){return btn(k,label,'sh-link',off);}
  function row(s,c){return '<div class="sh-row '+(c||'')+'">'+s+'</div>';}
  function meta(s){return '<small>'+s+'</small>';}
  function stamp(s,cl){return '<span class="sh-stamp '+(cl||'')+'">'+s+'</span>';}
  function words(s,cl){return '<p class="'+(cl||'')+'">'+s+'</p>';}
  function tag(i){return '第'+count[Math.floor(i/3)]+'幕 · '+count[i%3]+'场';}
  function score(v){return v.gold?'金印':v.done?'已谢幕':v.trail.length?'待续演':'未开演';}
  function marker(v){return v.trail.length?'续演 · '+v.trail.length+' 步':score(v);}
  function panel(x,cl){return '<aside class="sh-panel '+(cl||'')+'">'+x+'</aside>';}
  function smallGrid(x,y){return '<div class="sh-workspace">'+x+y+'</div>';}
  function header(d,m,h) {
    var p=plays[m.i], on=m.page==='play', totals=R.tally(d), review=on && m.run.review;
    var lines=m.page==='lines',film=m.page==='cinema',artLabel=lines?'票背台词':film?'双语小戏':m.page==='book'?'藏票夹':'幕布的背面';
    var lead=m.page==='bill' ? '<strong>灯影戏台</strong>'+stamp('戏票 '+totals.done+' / 12')+stamp('金印 '+totals.gold+' / 12','sh-gilt'):
      btn('bill','‹　剧目单','sh-sub')+'<strong>'+(on?p.title:artLabel)+'</strong>'+
      (on?stamp(review?'回看 · '+tag(m.i):tag(m.i)):'');
    var choices=on && !review?btn('undo','撤一步','sh-sub',m.run.pos===0)+btn('reset','重演','sh-sub'):'';
    if(!on && !film && !lines && m.page!=='end'){
      choices+=btn('lines','票背台词 '+root.FogShadowLines.count(d)+'/12','sh-sub');
      var waiting=root.FogShadowBooth.inbox(h.state()).length;
      if(waiting)choices+=btn('post','新回信　'+waiting,'sh-sub sh-ready');
    }
    if(!on && m.page!=='book' && !film)choices+=btn('book','藏票夹','sh-sub');
    if(film)choices+=btn('lines','‹　回票背','sh-sub');
    return '<header>'+row(lead)+row(choices+btn('help','玩法','sh-sub')+btn('exit',h.label()+'　×','sh-sub'))+'</header>';
  }
  function stageSet(m,act) {
    if(!m.sets[act])m.sets[act]=art.scene(act);
    return '<div class="sh-set" data-set="'+act+'">'+m.sets[act]+'</div>';
  }
  function actRow(d,m){
    return row(books.map(function(a,j){
      var t=R.tally(d,j);
      return btn('act:'+j,art.seal(j,t.done===3)+'<span>'+meta('第'+count[j]+'幕 · '+t.done+'/3')+'<b>'+a.name+'</b></span>',
        j===Math.floor(m.i/3)?'sh-chapter on':'sh-chapter');
    }).join(''),'sh-chapters');
  }
  function poster(i,m,act,collect) {
    var p=plays[i], group=collect?plays.slice(act*3,act*3+3).map(function(a){return a.cast[0];}):p.cast;
    var puppets=group.map(function(q,j){
      return '<i class="sh-post-actor sh-a'+j+'">'+art.figure(q.form)+'</i>';
    }).join('');
    return '<div class="sh-poster sh-cast-'+group.length+'">'+stageSet(m,act)+
      '<div class="sh-post-hero">'+art.figure(p.role)+'</div>'+puppets+'</div>';
  }
  function bill(d,m,h) {
    var i=m.i,act=Math.floor(i/3),a=books[act],p=plays[i],v=d.entries[i];
    var left='<div class="sh-bill">'+actRow(d,m)+poster(i,m,act,false)+
      '<article>'+meta(a.place+'　·　'+a.voice)+'<h2>'+p.title+'</h2>'+words(p.begin,'sh-quote')+'</article></div>';
    var seats=plays.slice(act*3,act*3+3).map(function(c,k) {
      var n=act*3+k,e=d.entries[n];
      return btn('seat:'+n,'<em>'+count[k]+'</em><span>'+meta(name[c.role]+' · '+c.lesson)+'<b>'+c.title+'</b></span><i>'+marker(e)+'</i>',
        'sh-seat'+(m.i===n?' on':'')+(e.gold?' embossed':''));
    }).join('');
    var side=meta('今晚的戏　/　任选一场')+'<h2>'+a.name+'</h2><div class="sh-seats">'+seats+'</div>'+
      words(p.turns+' 回合内送走所有纸偶。'+(v.done?'再演可以补金印。':'戏台自备手牌，灯火与道具随场重置。'),'sh-soft')+
      words('金印　'+p.gold,'sh-gold')+'<div class="sh-tail">'+
      (v.best.length?link('review','回看最佳排法　·　'+v.best.length+' 步'):link('guide',d.guided?'开场提词　已开':'开场提词　已关'))+
      hot('start',v.trail.length?'接着演　›':'让'+name[p.role]+'上场　›')+'</div>';
    return smallGrid(left,panel(side,'sh-bill-rail'));
  }
  function book(d,m,h) {
    var i=m.i,a=Math.floor(i/3),c=books[a],s=R.tally(d,a),full=s.done===3,done=R.tally(d).done===plays.length;
    var vignette=full?c.curtain:c.lead;
    var post=root.FogShadowBooth.mail(h.state(),a);
    var label=post.ready?post.unread?'拆开新回信':'重读回信':post.q.done?'街坊已经来过':'回信线索';
    var left='<div class="sh-bill">'+actRow(d,m)+poster(i,m,full?a:Math.floor(i/3),true)+
      '<article class="sh-mail-row"><h2>'+c.name+'</h2>'+row(meta(full?'幕后　·　'+c.voice:'开场白　·　'+c.place)+
        btn('letter',label+'　›',post.ready?'sh-ready':'sh-sub'))+words(vignette,'sh-quote')+'</article></div>';
    var rail=row('<div class="sh-coin">'+art.seal(a,full)+'</div><div>'+meta('第'+count[a]+'幕 · '+s.done+'/3')+'<h2>'+(full?c.item:'一张空戏票')+'</h2></div>')+
      '<div class="sh-stubs">'+plays.slice(3*a,3*a+3).map(function(p,j) {
        var v=d.entries[3*a+j];
        return btn('ticket:'+(3*a+j),'<b>'+count[j]+'　'+p.title+'</b><i>'+score(v)+'　›</i>',v.gold?'sh-gold':'');
      }).join('')+'</div>'+words(full?c.ticket:'这一幕的三场都演完，就能拆开藏票，在街口挂起「'+c.paper+'」的戏布。','sh-quote')+
      words(s.gold===3?'三道金印齐了，布边多了一圈金穗。':full?'收齐本幕三道金印会多一圈金穗。':'一场一张戏票。金印只为装饰，不影响终场。','sh-soft')+
      '<div class="sh-tail">'+(full?btn('hang',d.trim===a+1?'摘下戏布':'挂上戏布 · '+colors[a]):btn('nextMissing','挑一场还没演的戏'))+
      (done?hot('ending',d.ending?'重读终场 · 幕布的背面':'十二张票 · 看终场'):link('bill','回剧目单　·　共 '+R.tally(d).done+'/12 张'))+'</div>';
    return smallGrid(left,panel(rail,'sh-book-rail'));
  }
  function finale(d,m) {
    var letter=ending[m.choice],a=Math.floor(m.i/3);
    var left='<div class="sh-bill"><div class="sh-final-top">'+art.seal(a,true)+'<div>'+meta('灯影戏台　/　十二场谢幕')+'<h2>请最后一位观众上船</h2></div></div>'+
      '<div class="sh-poster sh-finale">'+stageSet(m,3)+['lantern','painter','clockmaker'].map(function(role,j) {
        return '<i class="sh-final-'+j+'">'+art.figure(role)+'</i>';
      }).join('')+'</div><article>'+meta('孩子写在节目单背面的话')+words(letter[1])+words(letter[2],'sh-quote')+'</article></div>';
    var side=meta('终场　/　幕布的背面')+'<h2>散场以前</h2>'+words('孩子从蓝布底下探出头来，手里多了一张小小的空票。「守灯人，你想把什么留在这里？」','sh-quote')+
      ending.slice(1).map(function(q,i){return btn('choice:'+(i+1),q[0],m.choice===i+1?'on':'');}).join('')+
      words('落款后，长街的戏台会记住这一夜。以后可以再改。','sh-soft')+
      '<div class="sh-tail">'+hot('sign',d.ending===m.choice?'已经写在戏票上':'在戏票上落款',d.ending===m.choice)+link('book','收好藏票')+'</div>';
    return smallGrid(left,panel(side,'sh-book-rail'));
  }
  function selection(m) {
    var frame=m.run.frames[m.run.pos],b=frame.b;
    if(m.run.review||frame.outcome)return null;
    if(b.pendingScry)return ['scry',m.mask];
    if(m.mode==='card')return ['card',m.slot,m.target];
    if(m.mode==='end')return ['end',m.keep];
    return m.mode?[m.mode]:null;
  }
  function card(entry){return engine.getCard(entry.id,entry.upgraded,entry.enchant);}
  function bar(hp,max,color) {return '<span class="sh-hp '+(color||'')+'"><i style="width:'+(100*Math.max(0,hp)/max)+'%"></i></span>';}
  function alive(b){return b.enemies.filter(function(e){return e.alive;}).length;}
  function intent(e,b) {
    var it=e.intent, hits=it.hits.map(function(h) {
      var raw=h+(e.statuses.strength||0);
      if(e.statuses.weak>0) raw=Math.floor(raw*.75);
      if(b.heroStatuses.vulnerable>0)raw=Math.floor(raw*1.5);
      return raw;
    });
    if(e.breakTarget)return e.broken?'已破势　↓':'蓄力 '+e.breakDealt+'/'+e.breakTarget;
    return (it.broken?'破势后':it.name)+(hits.length?'　'+hits.join('＋'):'');
  }
  function scene(m,p,f,after,doFx) {
    var b=f.b,fx=doFx && f.effect, kind=fx?fx.kind:'',next=after && after.b;
    var hero='<div class="sh-actor sh-lead"><div class="sh-vitals"><strong>'+name[b.roleId]+'　'+b.heroHp+'/'+b.heroMaxHp+'</strong>'+
      bar(b.heroHp,b.heroMaxHp,'teal')+'<b>护盾 '+b.block+(b.heroStatuses.thorns?' · 荆棘 '+b.heroStatuses.thorns:'')+'</b></div>'+
      '<div class="sh-figure">'+art.figure(b.roleId)+'</div>'+
      (fx && fx.hurt?'<span class="sh-bounce harm">−'+fx.hurt+'</span>':fx && fx.shield>0?'<span class="sh-bounce">盾 +'+fx.shield+'</span>':'')+'</div>';
    var enemies=b.enemies.map(function(e,j) {
      var v=p.cast[j],picked=m.target===j && e.alive,eff=fx && fx.foes[j],afterEnemy=next&&next.enemies[j];
      var flag=(e.armor?'甲 '+e.armor+' ':'')+(e.statuses.doom?'印 '+e.statuses.doom+' ':'')+
        (e.statuses.vulnerable?'易伤 ':'')+(e.statuses.weak?'虚弱':'');
      var change=afterEnemy && e.alive && (e.hp!==afterEnemy.hp || e.armor!==afterEnemy.armor);
      var proj=change?(e.hp-afterEnemy.hp?'−'+(e.hp-afterEnemy.hp)+' 生命':'')+(e.armor>afterEnemy.armor?'　破甲 '+(e.armor-afterEnemy.armor):''):'';
      var ghost=!e.alive && !(eff && eff.went);
      var visual='<div class="sh-vitals"><strong>'+e.name+'　'+e.hp+'/'+e.maxHp+'</strong>'+bar(e.hp,e.maxHp)+
        '<b>'+(e.alive?intent(e,b):'已谢幕')+'</b></div><div class="sh-figure">'+art.figure(v.form)+'</div>'+
        (eff && (eff.hit||eff.armor>0)?'<span class="sh-bounce harm">'+(eff.hit?'−'+eff.hit:'破甲 '+eff.armor)+'</span>':'')+
        (e.alive && (proj || flag)?'<i class="sh-change'+(proj?' preview':'')+'">'+(proj||flag)+'</i>':'')+
        (picked&&b.enemies.length>1?'<span class="sh-aim">◆ 目标</span>':'');
      var style='sh-actor sh-foe'+(picked?' aimed':'')+(eff && eff.hit?' hurt':'')+(ghost?' departed':eff && eff.went?' goodbye':'');
      return btn('target:'+j,visual,style,m.run.review||!e.alive||b.enemies.length===1||!!b.pendingScry,
        e.name+'，生命 '+e.hp+'，'+(e.alive?intent(e,b):'已谢幕')+(picked?'，当前目标':''));
    }).join('');
    var line=f.line||p.tip;
    if(f.outcome==='late')line='最后一拍已过，台上还有纸偶。可以退回上一步。';
    return '<div class="sh-stage sh-fx-'+kind+'">'+stageSet(m,Math.floor(m.i/3))+hero+
      '<div class="sh-ensemble sh-n'+b.enemies.length+'">'+enemies+'</div>'+
      (kind==='wave'?'<i class="sh-surge"></i>':'')+
      '<div class="sh-ribbon" role="status"><b>'+f.title+'</b><span>'+line+'</span></div></div>';
  }
  function skills(p,b,m) {
    var n=m.run.frames[m.run.pos].stats,locked=m.run.review||!!b.pendingScry;
    var extras='';
    if(p.cloak)extras+=stamp(b.borrowUsed?'已借光':b.openerDone?'下击 +'+b.cloakBonus:'借光待命','sh-gilt');
    if(b.ink)extras+=stamp('墨痕 '+b.ink);
    if(b.heroStatuses.strength) extras+=stamp('力 '+b.heroStatuses.strength);
    if(b.heroStatuses.vigor) extras+=stamp('活力 '+b.heroStatuses.vigor);
    if(p.partner&&!n.swap)extras+=btn('swap','换阵 · '+name[p.partner],m.mode==='swap'?'on':'',locked);
    if(p.oil&&!n.oil)extras+=btn('oil',engine.getOil(p.oil).name,m.mode==='oil'?'on':'',locked);
    if(p.resonance)extras+=btn('burst','共鸣 '+b.resonance+(b.resonance>=100?' ✦':''),m.mode==='burst'?'on':b.resonance>=100?'sh-ready':'',locked);
    return row('<span class="sh-energy"><i>✦</i> 能量 <strong>'+b.energy+'</strong></span>'+extras+
      btn('piles','抽 '+b.drawPile.length+'　弃 '+b.discardPile.length,'sh-piles'),'sh-tools');
  }
  function shortEffect(b,pv){
    var c=pv.card;
    if(c.id==='adjust_time')return '观星 2 · 能量 +1';
    if(c.id==='dawn_twin_lamp')return '力 +2 · 盾 +7';
    var stat=[];
    if(c.target==='all_enemies')stat.push('全体');
    if(c.damage)stat.push((pv.armorAbsorb?'扣血 ':'伤 ')+pv.hpDmg);
    if(pv.gainBlock)stat.push('盾 '+pv.gainBlock);
    if(!pv.gainBlock && c.apply_doom)stat.push('印 '+c.apply_doom);
    if(c.apply_vulnerable)stat.push('易伤');
    if(pv.energyGain)stat.push('回能');
    if(pv.willBreak)stat.push('破势');
    return stat.slice(0,2).join(' · ')||'看牌效';
  }
  function hand(b,m,h,guide) {
    var frozen=m.run.review||!!b.pendingScry;
    var focus=m.mode==='card'?m.slot:-1;
    var suggest=guide && guide.next && !guide.off?b.hand.findIndex(function(k){return k.id===guide.next[0];}):-1;
    var keepView=m.mode==='end' && b.roleId==='clockmaker';
    var list=b.hand.map(function(q,j) {
      var c=card(q),pv=engine.previewPlay(b,j,m.target);
      var keep=c.retain || q.affliction==='lamp_lit',picked=keepView && m.keep===j;
      var tag=q.affliction==='lamp_lit'?'灯':picked?'留':q.fromKept?'上轮':keep?'保留':'';
      var label=keepView?(keep?'自动留牌':picked?'已选留牌':'点选留牌'):pv?shortEffect(b,pv):'已经谢幕';
      var style='sh-card'+(focus===j||picked?' selected':'')+(pv&&!pv.canAfford&&!keepView?' costly':'')+
        (suggest===j && !m.mode?' suggested':'')+(q.affliction==='lamp_lit'?' lit':'');
      return btn('card:'+j,'<span class="sh-print">'+h.print(c)+'</span><b class="sh-cost">'+(pv?pv.effectiveCost:c.cost)+'</b>'+
        (tag?'<em>'+tag+'</em>':'')+'<strong>'+c.name+'</strong><small>'+label+'</small><i>'+(j+1)+'</i>',style,frozen||!!(keepView&&keep),c.name+'，'+(pv?pv.effectiveCost:c.cost)+' 点能量，'+label);
    }).join('');
    return '<div class="sh-hand sh-size-'+b.hand.length+'">'+(list||words('手里的牌已经打完。可以收拍了。','sh-soft'))+'</div>';
  }
  function turnCost(f,showNext) {
    var pred=f&& !f.outcome && !f.b.pendingScry?R.preview(showNext,f,['end',-1]):null;
    if(!pred)return '';
    var diff=f.b.heroHp-pred.b.heroHp;
    if(pred.outcome==='lose')return '收拍后会熄灯';
    if(pred.outcome==='win')return '收拍后谢幕'+(diff?' · 损失 '+diff+' 灯火':'');
    if(pred.outcome==='late')return '最后一拍，仍有纸偶在台上';
    return diff?'此时收拍会损失 '+diff+' 点灯火':'此时收拍不会受伤';
  }
  function reviewing(m,f) {
    var step=m.run.pos,total=m.run.tape.length;
    return meta('藏票夹　/　已记下的演法')+'<h2>'+plays[m.i].title+'</h2>'+
      '<div class="sh-diary scroll">'+m.run.frames.map(function(q,i) {
        return btn('jump:'+i,'<em>'+i+'</em><span><b>'+q.title+'</b>'+meta(q.line||'纸偶就位')+'</span>',step===i?'on':'');
      }).join('')+'</div><div class="sh-tail">'+row(btn('prev','上一手','',!step)+hot('auto',m.autoplay?'暂停':step===total?'重放':'播放')+btn('next','下一手','',step===total),'sh-even')+
      link('bill','看完了　·　回剧目单')+'</div>';
  }
  function stagehand(m,p,f,next,guide,h){
    if(m.run.review)return reviewing(m,f);
    var b=f.b, note='',message='',controls='',head='',prompt='',entry,action='确认',cta='';
    var suggest=guide && !guide.off && guide.next && guide.next[0];
    if(f.outcome)return summary(m,p,f,h);
    if(b.pendingScry) {
      head='观星 · 把哪张弃掉？';
      note='弃掉的牌进入弃牌堆，剩下的按顺序留在牌顶。随后抽 '+b.pendingScry.drawAfter+' 张。';
      message='<div class="sh-peek">'+b.pendingScry.cards.map(function(q,j){
        var discard=(m.mask & (1<<j))>0,c=card(q);
        return btn('drop:'+j,'<i>'+h.print(c)+'</i><span><b>'+c.name+'</b>'+meta(c.cost+' 能量 · '+(discard?'将弃掉':'留牌顶'))+'</span>',discard?'discard':'on');
      }).join('')+'</div>';
      action=m.mask?'确认弃牌并抽牌':'都保留，抽牌';
    } else if(m.mode==='card') {
      entry=b.hand[m.slot];
      var c=card(entry),pv=engine.previewPlay(b,m.slot,m.target);
      head=c.name+'　·　'+pv.effectiveCost+' 费';
      note=c.description;
      if(pv.targetMode==='enemy')prompt='目标　'+b.enemies[m.target].name+(alive(b)>1?'　·　点纸偶可换':'');
      if(next) {
        action='打出'+c.name;
        var impact=next.line;
        if(next.outcome==='win')impact+='　·　本张谢幕';
        message=words(impact,'sh-forecast')+words('出牌后余 '+next.b.energy+' 能量'+
          (pv.willBreak?'　·　下一拍招式变轻':''),'sh-soft');
      } else {message=words('能量还差 '+Math.max(0,pv.effectiveCost-b.energy)+' 点。可以换一张牌。','sh-risk');action='能量不足';}
    } else if(m.mode==='end') {
      head='这一拍就到这里？';
      var kept=m.keep>=0?card(b.hand[m.keep]).name:'';
      note=b.roleId==='clockmaker' && b.hand.length?'点下方手牌可以多留一张。写有「保留」或亮灯的牌会自动跟过来。':
        '纸偶先依次出手，再结算墨印。没用完的能量和普通护盾不会带到下一拍。';
      if(next)message=words(next.line,'sh-forecast')+
        words(next.outcome==='lose'?'灯火会耗尽，仍可退回上一步。':next.outcome==='late'?'回合用完，仍有纸偶在台上。可以撤步。':
          next.outcome==='win'?'这一拍可以谢幕。':'下回合 · '+next.b.hand.map(function(x){return card(x).name;}).join('、'),
          next.outcome && next.outcome!=='win'?'sh-risk':'sh-soft');
      action=kept?'留「'+kept+'」收拍':'确认收拍';
    } else if(m.mode==='swap') {
      var vc=root.FOG_DATA.combat.roles[p.partner].valor_chant;
      head=name[p.partner]+' · '+vc.name;note=vc.desc;message=words('这场只能换阵一次，手里的牌会保留。','sh-forecast');action='请'+name[p.partner]+'换阵';
    } else if(m.mode==='oil') {
      var item=engine.getOil(p.oil);
      head=item.name;note=item.desc;message=words('只用戏台这瓶，背包里的灯油不会减少。','sh-forecast');action='使用灯油';
    } else if(m.mode==='burst'){
      head='共鸣 · 雾灯照彻';note='蓄满 100 可点亮全场，同时破势、加盾并回复能量。';
      message=next?words(next.line,'sh-forecast'):words('还差 '+(100-b.resonance)+' 点。出牌和破势能积攒共鸣。','sh-soft');
      action=next?'释放共鸣':'还未蓄满';
    } else {
      head=p.lesson;
      note=m.notice || (m.run.pos?p.tip:p.begin);
      message=words(turnCost(f,m.i),'sh-forecast');
    }
    if(guide && !b.pendingScry && guide.next) {
      message+=words(guide.off?'走出了另一种排法。可以自己演下去，也可以退到上一次分岔。':guide.next[1],'sh-whisper');
    }
    if(b.pendingScry&&guide&&guide.next&&!guide.off)message+=words(guide.next[1],'sh-whisper');
    if(b.pendingScry) cta=hot('confirm',action,!next);
    else if(m.mode) cta=hot('confirm',action,!next)+row(link('cancel','取消选择')+(m.mode!=='end'?btn('end','收拍'):''),'sh-between');
    else cta=(suggest?hot('cue','按提词选中　›'):guide && guide.off?btn('rewind','退回第 '+guide.pos+' 步'):
      words('先点一张手牌，看清效果后再打出。','sh-soft'))+
      row(link('guide',guide?'自己试试':'请人提词')+btn('end','收拍　›',b.energy===0?'sh-hot':''),'sh-between');
    controls='<div class="sh-tail">'+cta+'</div>';
    return row(stamp('第 '+b.turn+' / '+p.turns+' 回合')+link('task','金印目标　›'),'sh-between')+
      words(p.gold,'sh-gold')+'<div class="sh-cue scroll">'+(prompt?meta(prompt):'')+
      '<h3>'+head+'</h3>'+words(note,m.mode?'sh-note':'sh-script')+message+'</div>'+controls;
  }
  function summary(m,p,f,h){
    var win=f.outcome==='win',turns=Math.min(f.b.turn,p.turns),undo=m.run.pos>0;
    var award=win && f.newPoster,act=Math.floor(m.i/3),canSign=win && R.tally(h.state().theatre).done===plays.length && !h.state().theatre.ending;
    var title=win?(f.gold?'金印谢幕':'收好这一场的票'):f.outcome==='late'?'帷幕落早了一拍':'灯芯歇了一会儿';
    var main=win?p.end:f.outcome==='late'?'到了末拍，台上还有纸偶。回到上一步，换个顺序看看。':'灯火用完了。先看看纸偶头顶的招式，再想想哪张牌能挡住这一拍。';
    var foot=win?(canSign?hot('ending','翻到最后一张戏票'):award?hot('book','拆开藏票 · '+books[act].item):
      h.roster()?hot('exit','回去选领队'):hot('advance',m.i===plays.length-1?'翻开藏票夹':'接着演下一场'))+
      (h.roster()?'':link('lines',root.FogShadowLines.count(h.state().theatre,act)===3?'翻到票背　·　连演本幕':'翻到票背　·　补一句台词'))+
      row(link('fresh','再演一次')+btn('bill','剧目单'),'sh-between'):
      hot('undo','撤回最后一步',!undo)+row(link('freshGuide','从头跟着提词')+btn('bill','选别场'),'sh-between');
    return '<div class="sh-curtain scroll">'+row('<div class="sh-coin">'+art.seal(act,win)+'</div><div>'+meta(name[p.role]+'　/　'+turns+' 回合')+'<h2>'+title+'</h2></div>')+
      words(main,'sh-quote')+words((win&&f.gold?'已得金印　':'金印　')+p.gold,'sh-gold')+
      (win?words((f.newTicket?'新戏票　':'')+(f.best?'已记下这次演法':'已保留之前的最佳排法')+'　·　出牌 '+f.stats.cards+' 次','sh-soft'):words(p.tip,'sh-soft'))+
      '</div><div class="sh-tail">'+foot+'</div>';
  }
  function play(d,m,h) {
    var f=m.run.frames[m.run.pos],b=f.b,p=plays[m.i],op=selection(m),next=op?R.preview(m.i,f,op):null;
    var guide=d.guided&&!m.run.review&&!f.outcome?R.guide(m.i,m.run):null;
    var left='<div class="sh-floor">'+scene(m,p,f,next,m.playFx&&!m.keys)+skills(p,b,m)+hand(b,m,h,guide)+'</div>';
    return smallGrid(left,panel(stagehand(m,p,f,next,guide,h),'sh-booth'+(f.outcome==='win'&&!m.run.review?' sh-win':'')));
  }
  function popup(d,m,h) {
    var title='',copy='',foot=hot('close','知道了'),p=plays[m.i],run=m.run,b=run&&run.frames[run.pos].b;
    if(m.popup==='reset'){
      title='从头再演这一场？';copy=words('这次已经演了 '+run.pos+' 步。从起幕重新开始，收好的票、已有的金印和最佳演法仍留在夹子里。');
      foot=row(link('close','接着现在演')+hot('fresh','从头演'),'sh-between');
    } else if(m.popup==='letter'){
      var post=root.FogShadowBooth.mail(h.state(),Math.floor(m.i/3));
      if(post.ready){
        title='夹在戏票里的信';copy=root.FogShadowBooth.note(h.state(),post);foot=hot('close','把信夹好');
      } else {
        title=post.from+'的信封';
        var q=post.q, progress=R.tally(d,post.act);
        copy=words('等戏票齐了，也办完街坊的托付，信就会送到这里。')+
          words('剧目「'+books[post.act].name+'」　'+progress.done+' / 3',post.full?'sh-forecast':'sh-gold')+
          words('委托「'+q.title+'」　'+(q.done?'已办妥':q.stage+' / '+q.total),q.done?'sh-forecast':'sh-gold')+
          words(q.done?q.summary:q.hint,'sh-whisper');
        if(!q.done && !h.mayTrack()) copy+=words('回到夜班，翻到「街坊委托」就能追踪这桩事。','sh-soft');
        foot=(!q.done && h.mayTrack()?hot('track','去夜班簿追踪这份委托'):'')+
          (!post.full?btn('supply','选一场还没演的戏'):'')+link('close','收起信封');
      }
    } else if(m.popup==='task'){
      title=p.title;copy=words(p.turns+' 回合内送走所有纸偶，灯火不能归零。用提词、撤步也能得金印。')+
        words('金印目标　'+p.gold,'sh-gold')+words(p.tip,'sh-whisper')+words('出过 '+run.frames[run.pos].stats.cards+' 张牌　·　损失 '+run.frames[run.pos].stats.lost+' 点灯火','sh-soft');
    } else if(m.popup==='help' && (m.page==='lines'||m.page==='cinema')){
      title='把三行字接成一幕';
      copy=words('每一张戏票都有日常、进阶、挑战三句台词。选中一个词补好句子。每场读好任意一句，就算补好这张戏票。')+
        words('到期的词和新词，只有第一次独立作答会进词本。用提示、改错或提前练习，都不会改动原来的复习安排。')+
        words('同一幕的三张戏票都补好，就能连演。连演时可以隐藏中文，试着跟着纸偶念。最后补好的句子会登台，也能手动指定。','sh-whisper')+
        words('数字键选词，左右键翻票或换场，空格暂停或连放，Esc 从连演返回票背。','sh-soft');
    } else if(m.popup==='help'){
      title='戏台上的第一拍';
      copy=words('先点一张手牌，看清实际效果。单体攻击可以点纸偶换目标，再点「打出」。纸偶上方写着这一拍的招式。')+
        words('能量不够或想留牌时，点「收拍」看下一回合。你的护盾先抵伤害，墨印在纸偶行动完才会生效。')+
        words('点「请人提词」会标出一种演法。「按提词选中」只帮你选牌，仍由你决定是否出手。换阵、灯油与共鸣在相应剧目登场。')+
        words('戏台用固定牌序，不算装备和暴击。每场各自记步，离开不消耗主线资源。','sh-whisper')+
        words('数字键选牌，左右键改目标，回车确认，空格预览收拍，Z 撤步，H 开关提词，Esc 返回。','sh-soft');
    } else if(m.popup==='piles' && b) {
      title='帷幕后面的牌';
      copy=words('抽牌堆从左往右抽。牌抽完后，弃牌堆会重新洗回。','sh-soft')+
        [[b.drawPile,'抽牌堆'],[b.discardPile,'弃牌堆'],[b.exhaustPile,'消耗区'],[b.activePowers,'常驻能力']].map(function(set) {
          return meta(set[1]+'　'+set[0].length)+'<div class="sh-tags">'+
            (set[0].map(function(q){var c=card(q);return stamp(c.name+' · '+c.cost);}).join('')||'—')+'</div>';
        }).join('');
    } else if(m.popup==='rewind'){
      var cue=R.guide(m.i,run);
      title='从第 '+cue.pos+' 步接着排？';
      copy=words('提词给的是其中一种排法。退回去会撤掉最近 '+(run.pos-cue.pos)+' 步，也可以保留现在的排法继续。');
      foot=row(link('close','按自己的来')+hot('cueBack','退回分岔'),'sh-between');
    }
    if(!title)return '';
    return '<div class="sh-dark"><section class="sh-panel sh-popup scroll" role="dialog" aria-modal="true" aria-label="'+title+'">'+meta('灯影戏台')+'<h2>'+title+'</h2>'+copy+foot+'</section></div>';
  }
  var controls={btn:btn,row:row,words:words,meta:meta,link:link,hot:hot,panel:panel,smallGrid:smallGrid,actRow:actRow,poster:poster};
  function render(s,m,h) {
    var d=s.theatre,spool=m.page==='cinema',lines=m.page==='lines';
    var main=lines?root.FogShadowReading.page(s,m,controls):spool?root.FogShadowReading.show(s,m,controls):m.page==='play'?play(d,m,h):m.page==='book'?book(d,m,h):m.page==='end'?finale(d,m):bill(d,m,h);
    return '<section class="sh-screen'+(m.keys?' sh-keys':'')+'" aria-label="灯影戏台"><div class="sh-frame"'+(m.popup?' aria-hidden="true"':'')+'>'+
      header(d,m,h)+main+'<footer><span>'+h.storage()+'</span><i></i><span>'+(m.page==='play'?'戏台自备手牌和灯油，离场保留进度':lines?'每场任选一档　·　'+root.FogShadowLines.count(d)+' / 12 句上台':spool?'左右键换场　·　空格暂停或播放':'一场一张戏票　·　收齐十二张看终场')+'</span></footer></div>'+
      popup(d,m,h)+'</section>';
  }
  root.FogShadowViews={render:render,selection:selection,ending:ending};
})(window);
