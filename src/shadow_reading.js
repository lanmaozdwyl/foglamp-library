// 票背台词和按幕连演都使用已收好的戏票。连演只读当时选好的句子。
(function(root){
  'use strict';
  var L=root.FogShadowLines,lib=L.lib,plays=root.FogPlays.plays,acts=root.FogPlays.acts;
  var tiers=['日常','进阶','挑战'],numbers=['一','二','三','四'],art=root.FogShadowArt;
  function page(s,m,U) {
    var d=s.theatre,i=m.i,e=d.entries[i],a=Math.floor(i/3),level=m.level,q=lib[i],entry=q.lines[level];
    var record=e.lines[level],p=plays[i],heard=L.count(d,a),complete=L.count(d)===plays.length;
    var btn=U.btn,row=U.row,tag=U.meta;
    var title='<div class="sh-caption-title">'+tag(q.voice)+'<h2>'+p.title+'</h2></div>';
    var sentence='<p class="sh-english" lang="en">'+entry.text[0]+(record.done?'<mark>'+entry.word+'</mark>':
      '<span class="sh-gap" aria-label="缺一个词">　　</span>')+entry.text[1]+'</p>';
    var hint=record.hint||record.miss;
    var word=record.done?'<p>'+entry.meaning+'</p>':hint?'<p>'+entry.clue+'</p>':U.words(q.cue,'sh-soft');
    var pending=U.words('演完这一场，孩子就会在背面替你留一行字。','sh-quote')+U.words(q.cue,'sh-soft');
    var stamps=row([0,1,2].map(function(j) {
      var k=3*a+j,r=d.entries[k];
      return btn('leaf:'+k,'<b>'+numbers[j]+'</b><span>'+(!r.done?'未拿票':r.lines.some(function(l){return l.done;})?'已补好':'缺一词')+'</span>',
        'sh-strip'+(k===i?' on':''),false,plays[k].title);
    }).join(''),'sh-even');
    var levels=row(tiers.map(function(text,j){
      return btn('tier:'+j,text+(e.lines[j].done?' ✓':''),(level===j?'on':''),!e.done);
    }).join(''),'sh-even');
    var left='<div class="sh-leaves">'+U.actRow(d,m)+U.poster(i,m,a,false)+
      '<article class="sh-verse" aria-live="polite">'+title+(e.done?sentence+word:pending)+'</article></div>';
    var tools='',details='';
    if(!e.done) {
      details=tag('戏票　/　未收好')+U.words('三场各补一句，就可以把这一幕连起来看。哪一档都能登台。')+
        U.words('补词是额外的小戏。放下票本，随时可以回去打牌。','sh-soft');
      tools=U.hot('seat:'+i,'去演「'+p.title+'」');
    } else if(!record.done) {
      var help=record.miss?'换个词再读一遍。提示已写在台词下方。':record.hint?'提示在左页。这一次不影响复习时间。':
        L.practice(s,entry,record)?'这个词还没到复习日，今天只练习。':'第一次独立选择会记入词本。看提示后只练习。';
      details=tag(q.voice+'　·　替我补一个词')+'<div class="sh-picks">'+L.options(i,level).map(function(o,j){
        var miss=record.miss & (1<<j);
        return btn('guess:'+j,'<b>'+(j+1)+'</b><span lang="en">'+o+'</span><small>'+(miss?'再想想':'')+'</small>',miss?'sh-miss':'',!!miss);
      }).join('')+'</div>'+U.words(help,'sh-soft');
      tools=hint?U.link('book','翻回藏票夹'):btn('hint','看语境提示');
    } else {
      var preferred=L.level(e,0)===level;
      var scored=record.scored===1?'第一次就读对了　·　已记入词本':record.scored===-1?'已改读　·　保留首次错词记录':record.hint||record.miss?'读好了　·　这一次是练习':'提前练习　·　保留原复习日';
      var data=entry.question;
      details='<div class="sh-picked">'+tag(scored)+'<h3 lang="en">'+entry.word+'</h3>'+
        (data?'<p>'+data.phonetic+'　'+data.meaning_zh+'</p>':'')+U.words(entry.lesson,'sh-soft')+'</div>';
      tools=(preferred?tag('连演用的是这句　·　本幕 '+heard+'/3'):btn('useLine','把这一句用在连演里'))+
        (heard===3?row(U.hot('perform','连演本幕')+(complete?btn('longShow','连演四幕'):''),'sh-even'):U.hot('nextLine','去找下一句　›'));
      if(heard===3 && !complete)tools+=U.link('nextLine','翻到下一幕');
    }
    return U.smallGrid(left,U.panel(tag('第'+numbers[a]+'幕　·　'+acts[a].name+'　/　'+heard+' 句')+
      stamps+levels+details+'<div class="sh-tail">'+tools+'</div>','sh-lines-panel'));
  }
  function show(s,m,U) {
    var d=s.theatre,i=m.i,e=d.entries[i],p=plays[i],a=Math.floor(i/3),l=lib[i],q=l.lines[L.level(e,0)];
    var pos=i-m.showFirst+1,total=m.showEnd-m.showFirst+1;
    var dots=Array.from({length:total},function(_,n){
      var current=pos===n+1;
      return U.btn('frame:'+(m.showFirst+n),String(n+1),'sh-dot'+(current?' on':''),false,
        '第'+(n+1)+'场，共'+total+'场，'+plays[m.showFirst+n].title,current);
    }).join('');
    return '<div class="sh-production"><div class="sh-action-scene sh-scene-'+p.id+(m.autoplay?' running':'')+'">'+
      '<div class="sh-lightbox"><small>第'+numbers[a]+'幕　·　'+acts[a].name+'</small><b>'+p.title+'</b><small>'+pos+' / '+total+'</small></div>'+
      U.poster(i,m,a,false)+
      '<div class="sh-line-stage" aria-live="polite"><small>'+l.voice+'</small><p lang="en">'+q.text[0]+'<strong>'+q.word+'</strong>'+q.text[1]+'</p>'+
      (m.hideText?'':'<span>'+q.meaning+'</span>')+'</div></div>'+
      '<div class="sh-cinema-bar">'+U.row(U.btn('subtitles',m.hideText?'显示译文':'隐藏译文')+
        U.btn('lines','改台词','sh-link'))+U.row(dots,'sh-progress')+
        U.row(U.btn('previousFrame','上一场','',i===m.showFirst)+U.hot('roll',m.autoplay?'暂停':i===m.showEnd?'从头放':'连放')+
          U.btn('nextFrame',i===m.showEnd?'看完了':'下一场'))+'</div></div>';
  }
  function duration(d,i){
    var l=lib[i].lines[L.level(d.entries[i],0)];
    return Math.max(5.8,Math.min(11,(l.text.join(l.word).split(/\s+/).length*.42+2.5)));
  }
  root.FogShadowReading={page:page,show:show,duration:duration};
})(window);
