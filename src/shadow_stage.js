// 戏台在当前页面上展开。离开时还给原来的领队选择、手册或街道，绝不复用主线的战局。
(function(root){
  'use strict';
  var R=root.FogTheatreRules,V=root.FogShadowViews,plays=root.FogPlays.plays,L=root.FogShadowLines;
  function make(host){
    var m=null;
    function data(){return host.state().theatre;}
    function row(){return data().entries[m.i];}
    function current(){return m.run.frames[m.run.pos];}
    function sound(id){host.sound(id||'turn');}
    function pause(){m.autoplay=false;m.timer=0;}
    function clear(){
      m.mode='';m.keep=-1;m.slot=-1;m.mask=0;m.notice='';m.popup='';
      if(m.run){
        var enemies=current().b.enemies;
        if(!enemies[m.target]||!enemies[m.target].alive)m.target=Math.max(0,enemies.findIndex(function(e){return e.alive;}));
      }
    }
    function page(to){
      pause();clear();m.page=to;
      if(to!=='play')m.run=null;
    }
    function seat(i){
      if(!plays[i])return;
      m.i=i;page('bill');
    }
    function start(review){
      var run=R.open(data(),m.i,review);
      if(!run) {host.message('这一版的戏谱已变动，留好原票，可以再排一次。');return;}
      m.run=run;m.target=0;page('play');
    }
    function letter(a) {
      var post=root.FogShadowBooth.mail(host.state(),a);
      if(!post)return;
      if(post.ready && post.unread){data().post|=1<<a;host.persist();}
      pause();m.popup='letter';
    }
    function open(i,quick,from,keyboard){
      var d=data(),last=d.index,received=/^post:[0-3]$/.test(from||''),act=received?Number(from.slice(5)):-1;
      if(!d.entries[last].trail.length){
        var resumed=d.entries.findIndex(function(r){return r.trail.length;});
        if(resumed>=0)last=resumed;
        else if(d.entries[last].done){
          for(var step=1;step<plays.length;step++) {
            var search=(last+step)%plays.length;
            if(!d.entries[search].done){last=search;break;}
          }
        }
      }
      m={i:plays[i]?i:last,page:'bill',popup:'',run:null,choice:d.ending||1,
        autoplay:false,timer:0,keys:false,keyboard:!!keyboard,focusEntry:!!keyboard,spaceButton:null,
        playFx:false,target:0,sets:{}};
      if(quick)start(false);
      else if(received){m.i=act*3;page('book');letter(act);}
      else if(from==='book'){m.i=d.index;page('book');}
      else if(!from && !d.ending && !R.tally(d).active && R.tally(d).done===plays.length)page('end');
    }
    function draw(){host.draw();}
    function render(node) {
      if(!m)open();
      var prev=node.querySelector('.sh-set'),list=node.querySelector('.sh-diary');
      // 首帧的焦点仍在外部入口，不能用旧按钮的 data-k 寻找戏台按钮。
      var keyboard=m.focusEntry || (m.keyboard && document.activeElement && node.contains(document.activeElement));
      var focusKey=!m.focusEntry && keyboard && document.activeElement.getAttribute('data-k');
      var wasPopup=!!node.querySelector('.sh-popup');
      var scroll=list?list.scrollTop:0;
      node.innerHTML=V.render(host.state(),m,host);
      var scene=node.querySelector('.sh-set');
      if(prev && scene && prev.getAttribute('data-set')===scene.getAttribute('data-set'))scene.parentNode.replaceChild(prev,scene);
      var tape=node.querySelector('.sh-diary'),pos=tape && tape.querySelector('.on');
      if(pos){
        tape.scrollTop=scroll;
        var y=pos.getBoundingClientRect(), view=tape.getBoundingClientRect();
        if(y.top<view.top||y.bottom>view.bottom) tape.scrollTop=pos.offsetTop-(tape.offsetHeight-pos.offsetHeight)/2;
      }
      if(m.popup){
        node.querySelectorAll('.sh-frame button').forEach(function(el){el.tabIndex=-1;});
        if(!wasPopup)m.backKey=focusKey;
      } else if(wasPopup) focusKey=m.backKey;
      var selectable=node.querySelectorAll((m.popup?'.sh-popup ':'.sh-frame ')+'.sh-btn:not(:disabled)');
      if((keyboard||focusKey) && selectable.length){
        var next=m.focusEntry?selectable[0]:Array.prototype.find.call(selectable,function(el){return el.getAttribute('data-k')===focusKey;});
        if(!next)next=node.querySelector('.sh-popup .sh-btn:not(:disabled),.sh-tail .sh-hot:not(:disabled),.sh-tail .sh-btn:not(:disabled)');
        if(m.popup && (!next || !next.closest('.sh-popup')))next=selectable[0];
        (next||selectable[0]).focus({preventScroll:true});
      }
      m.focusEntry=false;m.playFx=false;m.keys=false;
    }
    function newRun(){
      if(m.run && !m.run.review)R.back(data(),m.i,m.run,0);
      start(false);host.persist();
    }
    function stepSound(f){
      if(f.outcome==='win') sound(f.gold?'legendary':'stamp');
      else if(f.outcome)sound('knock_short');
      else if(f.effect)sound({strike:'slash',guard:'block_hit',swap:'vc_horn',wave:'heavy_impact',return:'knock_short'}[f.effect.kind]);
    }
    function commit() {
      var op=V.selection(m);
      if(!op)return;
      var f=R.move(data(),m.i,m.run,op);
      if(!f)return;
      m.playFx=true;clear();host.persist();stepSound(f);
    }
    function jump(n) {
      if(!m.run || !m.run.review || !m.run.frames[n])return;
      m.playFx=n===m.run.pos+1;
      m.run.pos=n;m.timer=0;clear();
      if(n===m.run.tape.length)pause();
      if(m.playFx)stepSound(current());else sound('turn');
    }
    function cue() {
      var g=R.guide(m.i,m.run),next=g.next,b=current().b;
      if(g.off || !next)return;
      var k=next[0];
      clear();
      if(k==='scry')m.mask=next[2];
      else if(['end','swap','burst','oil'].indexOf(k)>=0)m.mode=k;
      else {
        var j=b.hand.findIndex(function(q){return q.id===k;});
        if(j<0){m.notice='这一手的牌序变了，可以撤回刚才的一步。';return;}
        m.mode='card';m.slot=j;
        if(b.enemies[next[2]||0] && b.enemies[next[2]||0].alive)m.target=next[2]||0;
      }
      sound('click');
    }
    function leaf(j) {
      if(!plays[j])return;
      var d=data(),def=d.lineTier>=0?d.lineTier:Math.max(0,['L1','L2','L3'].indexOf(host.state().tier));
      m.i=j;page('lines');m.level=L.level(row(),def);
    }
    function unwritten(start,size){
      var entries=data().entries,first=-1;
      for(var j=0;j<size;j++) {
        var k=(start+j)%plays.length,v=entries[k];
        if(!v.lines.some(function(r){return r.done;})) {
          if(v.done)return k;
          if(first<0)first=k;
        }
      }
      return first<0?start%plays.length:first;
    }
    function readingAction(a,n) {
      var i=m.i,d=data(),e=row(),act=Math.floor(i/3),soundId='turn';
      if(a==='lines')leaf(i);
      else if(m.page==='lines'){
        var r=e.lines[m.level];
        if(a==='leaf' && plays[n])leaf(n);
        else if(a==='act' && n>=0 && n<4)leaf(unwritten(3*n,3));
        else if(a==='nextLine')leaf(unwritten(i+1,plays.length));
        else if(a==='tier' && e.done && e.lines[n]){
          m.level=d.lineTier=n;host.persist();
        } else if(a==='hint' && e.done && !r.done && !r.hint) {
          r.hint=true;host.persist();
        } else if(a==='guess' && e.done && !r.done) {
          var right=L.guess(host,i,m.level,n);
          if(right===null)return true;
          soundId=right?'right':'turn';
        } else if(a==='useLine' && e.done && r.done) {
          e.track=m.level;host.persist();soundId='stamp';
        } else if(a==='perform' && L.count(d,act)===3 || a==='longShow' && L.count(d)===plays.length) {
          m.showFirst=a==='perform'?3*act:0;
          m.showEnd=a==='perform'?3*act+2:plays.length-1;
          page('cinema');m.i=m.showFirst;m.autoplay=true;soundId='chime';
        } else return false;
      } else if(m.page==='cinema') {
        if(a==='roll'){
          if(m.autoplay)pause();
          else{if(i===m.showEnd)m.i=m.showFirst;m.autoplay=true;m.timer=0;}
        } else if(a==='subtitles')m.hideText=!m.hideText;
        else if(a==='nextFrame' && i===m.showEnd)leaf(i);
        else if(a==='previousFrame'||a==='nextFrame'||a==='frame'){
          var dest=a==='frame'?n:i+(a==='nextFrame'?1:-1);
          if(dest<m.showFirst||dest>m.showEnd||!plays[dest])return true;
          m.i=dest;pause();
        } else return false;
      } else return false;
      sound(soundId);draw();return true;
    }
    function input(key,keyboard) {
      if(!m)return;
      var bits=String(key).split(':'),a=bits[0],n=Number(bits[1]), d=data(), i=m.i;
      var live=m.page==='play' && m.run && !m.run.review, b=m.run && current().b;
      m.keyboard=m.keys=!!keyboard;
      if(m.popup) {
        if(a==='close')m.popup='';
        else if(a==='track' && m.popup==='letter' && host.mayTrack()){
          var mail=root.FogShadowBooth.mail(host.state(),Math.floor(i/3));
          if(!mail || mail.q.done)return;
          pause();m=null;host.track(mail.q.id);return;
        } else if(a==='supply' && m.popup==='letter') {
          var first=3*Math.floor(i/3);
          var gap=d.entries.slice(first,first+3).findIndex(function(v){return !v.done;});
          if(gap<0)return;
          seat(first+gap);
        }
        else if(a==='fresh' && m.popup==='reset' && live)newRun();
        else if(a==='cueBack' && m.popup==='rewind' && live){
          R.back(d,i,m.run,R.guide(i,m.run).pos);clear();host.persist();
        } else return;
        sound();draw();return;
      }
      if(a==='exit'){pause();m=null;host.exit();return;}
      if(readingAction(a,n))return;
      if(a==='help'||(m.run && (a==='piles'||a==='task'))){pause();m.popup=a;sound();}
      else if(a==='bill'){seat(i);sound();}
      else if(a==='book'){page('book');sound();}
      else if(a==='letter' && m.page==='book'){letter(Math.floor(i/3));sound('turn');}
      else if(a==='post'){
        var inbox=root.FogShadowBooth.inbox(host.state());
        if(!inbox.length)return;
        m.i=inbox[0].act*3;page('book');letter(inbox[0].act);sound('turn');
      }
      else if(a==='act' && n>=0 && n<4){
        var j=n*3;
        if(m.page==='bill'){
          var tickets=d.entries.slice(j,j+3),next=tickets.findIndex(function(e){return e.trail.length;});
          if(next<0)next=tickets.findIndex(function(e){return !e.done;});
          j+=Math.max(0,next);
        }
        m.i=j;sound();
      } else if(a==='seat' && plays[n]){seat(n);sound('click');}
      else if(a==='ticket' && plays[n]){seat(n);sound();}
      else if(a==='nextMissing'){
        var startAt=Math.floor(i/3)*3;
        var missing=d.entries.slice(startAt,startAt+3).findIndex(function(e){return !e.done;});
        seat(startAt+Math.max(0,missing));sound();
      } else if(a==='hang' && m.page==='book' && R.fullAct(d,Math.floor(i/3))){
        var trim=Math.floor(i/3)+1;
        d.trim=d.trim===trim?0:trim;host.persist();sound('stamp');
      } else if(a==='ending' && R.tally(d).done===plays.length){page('end');sound('chime');}
      else if(a==='choice' && m.page==='end' && V.ending[n]){m.choice=n;sound('turn');}
      else if(a==='sign' && m.page==='end' && R.tally(d).done===plays.length && V.ending[m.choice]){
        d.ending=m.choice;host.persist();sound('stamp');
      } else if(a==='start' && m.page==='bill'){start(false);sound('knock_short');}
      else if(a==='review' && m.page==='bill' && row().best.length){start(true);sound();}
      else if(a==='guide' && (!m.run || live)){d.guided=!d.guided;host.persist();sound('turn');}
      else if(m.run && m.run.review){
        if(a==='auto') {
          if(m.run.pos===m.run.tape.length)jump(0);
          m.autoplay=!m.autoplay;m.timer=0;
        } else if(a==='jump'||a==='next'||a==='prev') {
          pause();jump(a==='jump'?n:m.run.pos+(a==='next'?1:-1));
        } else return;
      } else if(live && a==='advance' && current().outcome==='win'){
        if(i+1>=plays.length)page('book');
        else {seat(i+1);start(false);}
        sound();
      } else if(live && a==='reset'){
        if(!m.run.pos||current().outcome)newRun();
        else m.popup='reset';
        sound();
      } else if(live && (a==='fresh'||a==='freshGuide') && current().outcome) {
        if(a==='freshGuide')d.guided=true;
        newRun();sound();
      } else if(live && a==='undo' && m.run.pos){
        R.back(d,i,m.run,m.run.pos-1);clear();host.persist();sound();
      } else if(live && !current().outcome) {
        if(a==='confirm')commit();
        else if(b.pendingScry) {
          if(a!=='drop'||!b.pendingScry.cards[n])return;
          m.mask^=1<<n;sound('click');
        } else if(a==='target' && b.enemies[n] && b.enemies[n].alive) {m.target=n;sound('click');}
        else if(a==='card' && b.hand[n]){
          if(m.mode==='end' && b.roleId==='clockmaker') {
            if(R.engine.getCard(b.hand[n].id).retain || b.hand[n].affliction==='lamp_lit')return;
            m.keep=m.keep===n?-1:n;
          } else if(m.mode==='card' && m.slot===n)clear();
          else {clear();m.mode='card';m.slot=n;}
          sound('click');
        } else if(a==='end'||a==='oil'||a==='swap'||a==='burst'){
          var hide=m.mode===a;clear();if(!hide)m.mode=a;sound('click');
        } else if(a==='rewind') {m.popup='rewind';sound();}
        else if(a==='cue')cue();
        else if(a==='cancel'){clear();sound('click');}
        else return;
      } else return;
      draw();
    }
    function key(e){
      if(!m||e.altKey||e.ctrlKey||e.metaKey)return;
      m.keyboard=true;
      var space=e.code==='Space'||e.key===' '||e.key==='Spacebar';
      var activate=space||e.key==='Enter'||e.code==='Enter'||e.code==='NumpadEnter';
      if(e.key==='Tab'||activate){
        var set=document.querySelectorAll((m.popup?'.sh-popup ':'.sh-frame ')+'.sh-btn:not(:disabled)');
        var idx=Array.prototype.indexOf.call(set,document.activeElement);
        if(e.key==='Tab'){
          if(idx<0 || idx===0&&e.shiftKey || idx===set.length-1&&!e.shiftKey) {
            e.preventDefault();
            if(set.length)set[e.shiftKey?set.length-1:0].focus();
          }
          return;
        }
        // 按下和松开空格必须是同一个可用按钮。中途换层或迁焦不能顺手点到新按钮。
        var nativeButton=idx>=0 && e.target===document.activeElement;
        if(space && e.type==='keyup'){
          if(!nativeButton || e.target!==m.spaceButton)e.preventDefault();
          m.spaceButton=null;
          return;
        }
        if(space && !e.repeat)m.spaceButton=nativeButton?e.target:null;
        if(nativeButton){if(e.repeat)e.preventDefault();return;}
        e.preventDefault();
        if(e.repeat)return;
        if(e.target && e.target!==document.body){
          if(set.length)set[0].focus({preventScroll:true});
          return;
        }
      }
      var action='', run=m.run;
      if(e.key==='Escape')action=m.popup?'close':m.page==='cinema'?'lines':run && run.review && m.autoplay?'auto':
        m.mode?'cancel':m.page==='bill'?'exit':'bill';
      else if(m.popup)return;
      else if(m.page==='lines') {
        if(/^[1-3]$/.test(e.key))action='guess:'+(Number(e.key)-1);
        if(e.key==='ArrowLeft'||e.key==='ArrowRight')action='leaf:'+((m.i+plays.length+(e.key==='ArrowLeft'?-1:1))%plays.length);
      } else if(m.page==='cinema'){
        action=({ArrowLeft:'previousFrame',ArrowRight:'nextFrame',' ':'roll',Enter:'roll'})[e.key];
      } else if(run && run.review) {
        action=({ArrowLeft:'prev',ArrowRight:'next',' ':'auto',Enter:'auto'})[e.key];
      } else if(run){
        var f=current(),b=f.b;
        if(e.code==='KeyZ')action='undo';
        else if(e.code==='KeyH')action='guide';
        else if(e.key==='Enter')action=f.outcome?f.outcome==='win'?'advance':'undo':m.mode||b.pendingScry?'confirm':data().guided?'cue':'';
        else if(e.key===' ')action='end';
        else if(/^[1-7]$/.test(e.key))action=(b.pendingScry?'drop:':'card:')+(Number(e.key)-1);
        else if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
          var targetIndex=m.target,delta=e.key==='ArrowRight'?1:-1;
          for(var j=0;j<b.enemies.length;j++){
            targetIndex=(targetIndex+b.enemies.length+delta)%b.enemies.length;
            if(b.enemies[targetIndex].alive)break;
          }
          action='target:'+targetIndex;
        }
      } else if(m.page==='bill'){
        if(e.key==='Enter')action='start';
        if(e.key==='ArrowLeft'||e.key==='ArrowRight')action='seat:'+((m.i+plays.length+(e.key==='ArrowLeft'?-1:1))%plays.length);
      }
      if(action){e.preventDefault();if(!e.repeat)input(action,true);}
    }
    function tick(dt){
      if(!m||!m.autoplay||m.popup||document.hidden)return;
      m.timer+=dt;
      if(m.page==='cinema'){
        if(m.timer>=root.FogShadowReading.duration(data(),m.i)){
          if(m.i===m.showEnd)pause();
          else {m.i++;m.timer=0;sound('turn');}
          draw();
        }
        return;
      }
      if(m.timer>=1.7) {jump(m.run.pos+1);draw();}
    }
    function sleep(){if(m&&m.autoplay){pause();draw();}}
    return {open:open,render:render,action:input,key:key,tick:tick,pause:sleep};
  }
  root.createShadowStage=make;
})(window);
