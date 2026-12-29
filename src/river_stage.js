// 纸船导航、船舱阅读和书局经营。只保存旅程本身，指路、浮层与停桨都只是界面状态。
(function (root) {
  'use strict';
  var rules=root.RiverRules, views=root.RiverViews, lib=root.FOG_DATA.river, loans=root.RiverLending;
  function create(host) {
    var m, keys={ ArrowLeft:-1, ArrowRight:1, ArrowUp:-7, ArrowDown:7, a:-1,d:1,w:-7,s:7,' ':0 };
    function state() { return host.state().river; }
    function reset() {
      var r=state(), at=r.records.findIndex(function (v) {return v.runs && !v.repaired;});
      if(at<0) at=r.records.findIndex(function (v) {return !v.runs;});
      m={ view:'lobby', panel:'', index:r.trip?r.trip.book:Math.max(0,at), role:host.state().hero,
        goal:-1, via:-1, from:-1, msg:'', auto:false, time:0, line:0, reverse:false, style:1,
        catLine:'', cat:-1, result:null, after:0 };
    }
    function stop() { m.auto=false; m.playing=false; m.time=0; m.from=-1; m.via=-1; }
    function clear() { stop(); m.goal=-1; m.msg=''; }
    function show(view,i) {
      clear(); m.panel=''; m.view=view; m.afterRecite=-1;
      if (lib.books[i]) m.index=i;
      if(view==='ticket') {m.reverse=false; m.role=host.state().hero;}
      if(view==='repair') m.style=state().records[m.index].repaired || 1;
      if(view==='archive') m.line=0;
      if(view==='after') m.after=0;
      if(view==='spirit') {m.spiritPhase=0;m.elapsed=0;m.lastPaint=-1;}
    }
    function chartLane(n) {
      var v=state().records[m.index];
      stop();
      m.channel=n===1 && v.runs?1:0;
      m.frames=rules.recorded(state(),m.index,!!m.channel);
      m.frame=m.frames.length-1; m.replayFrom=-1; m.replayVia=-1;
    }
    function stepChart(to) {
      if(!Number.isInteger(to) || !m.frames[to]) return;
      var old=m.frames[m.frame], here=m.frames[to], delta=to-m.frame;
      var step=delta>0?here:old;
      m.replayFrom=Math.abs(delta)===1 && step.d?old.pos:-1;
      m.replayVia=step.via;
      m.frame=to; m.time=0;
      if(to===m.frames.length-1) m.playing=false;
      if(delta) play(Math.abs(delta)!==1?'turn':!step.d?'tide':'oar');
      var grid=document.getElementById('rv-replay'), controls=document.getElementById('rv-steps');
      if(!grid || !controls) {draw();return;}
      grid.innerHTML=views.replayGrid(state(),m);
      controls.innerHTML=views.replaySteps(m);
      m.replayFrom=-1; m.replayVia=-1;
    }
    function save() { host.persist(); }
    function draw() { host.draw(); }
    function redrawBoard() {
      var a=document.getElementById('rv-grid'), b=document.getElementById('rv-helm'), t=state().trip;
      if(!a || !b || !t || t.phase!=='sail' || m.view!=='trip' || m.panel) {draw(); return;}
      a.innerHTML=views.riverGrid(t,m); b.innerHTML=views.navigator(t,m);
      var stamp=document.querySelector('.rv-aboard .rv-stamp');
      if(stamp) stamp.textContent=views.landing(t);
    }
    function play(effect) { host.sound(effect); }
    function resume() {
      var t=state().trip;
      if(!t) { show('lobby'); draw(); return; }
      show('trip',t.book);
      m.paceFrames=rules.recorded(state(),t.book,t.reverse);
      if(t.phase==='battle') {host.battle(t); return;}
      if(t.phase==='word' && !host.question(t.q)) {t.phase='sail';save();}
      draw();
    }
    function move(d) {
      var t=state().trip;
      if(!t || t.phase!=='sail') return;
      var old=t.pos, h=rules.move(t,d);
      if(h.error) {clear(); m.msg=h.error; play('click'); redrawBoard(); return;}
      m.msg='';
      if(t.phase!=='sail' || t.pos===m.goal || h.event==='thread' || h.event==='locked') clear();
      m.from=d?old:-1; m.via=h.via;
      if (h.event==='thread') {m.msg='捞起一根金线。到渡口归架后，就能拿来修书局。'; play('chime');}
      else if(h.event==='locked') {m.msg='渡口还少一联诗。点亮的诗页可以带你找到它。'; play('turn');}
      else if(t.phase!=='sail') play('turn');
      else if(d) {play('oar'); if(h.pos!==h.via) m.msg='顺着急流，纸船多漂了一格。';}
      else {play('tide'); if(!m.auto) m.msg=t.tide?'潮水涨起，涨闸开了。':'水面低了，纸船能穿过低桥。';}
      save();
      if(t.phase!=='sail') {clear(); draw();}
      else redrawBoard();
    }
    function aim(n) {
      clear();
      var t=state().trip, route=rules.route(t,n);
      if(!route) m.msg='船到不了这里。试着选一格开阔的水面。';
      else if(!route.length) {
        var event=rules.visit(t);
        if(t.phase!=='sail') {save(); draw(); return;}
        m.msg=event==='locked'?'两联都读完，再回渡口。':'这就是纸船所在的位置。';
      } else {m.goal=n; play('click');}
      redrawBoard();
    }
    function nextStroke() {
      var t=state().trip;
      if(!t || t.phase!=='sail' || m.panel || m.view!=='trip') {stop(); return;}
      var path=m.goal>=0?rules.route(t,m.goal):null;
      if(!path || !path.length) {clear(); redrawBoard(); return;}
      m.time=0; move(path[0].d);
    }
    function tick(dt) {
      if(!m || document.hidden) return;
      if(m.view==='spirit') {
        if(!host.state().reduceMotion && !m.panel) {
          m.elapsed+=dt;
          if(m.elapsed-m.lastPaint>=1/30) {
            root.RiverFieldnotes.paint(m,m.elapsed);m.lastPaint=m.elapsed;
          }
        }
        return;
      }
      if(m.view==='chart' && m.playing && !m.panel) {
        m.time+=Math.min(dt,.12);
        if(m.time>=.72) stepChart(m.frame+1);
        return;
      }
      if(!m.auto) return;
      m.time+=Math.min(dt,.12);
      if(m.time>=.4) nextStroke();
    }
    function cat() {
      var r=state(), choices=[];
      r.records.forEach(function(v,i) { if(v.repaired) choices.push(i); });
      if(!choices.length) {
        m.catLine=['它在你掌心嗅了半天，把一片苇叶放了上去。窗外还停着一艘没写名字的小船。','阿页用尾巴指了指门口。夜读席的牌子倒扣着，灰里有两个歪歪扭扭的小爪印。'][m.cat===-2?1:0];
        m.cat=m.cat===-2?-3:-2;
      } else {
        var target=choices.find(function(n){return !r.records[n].cat;});
        if(target==null) target=choices[(choices.indexOf(m.cat)+1)%choices.length];
        m.catLine=lib.books[target].cat; m.cat=target;
        if(!r.records[target].cat) {r.records[target].cat=true; save();}
      }
      m.panel='cat'; play('purr');
    }
    function recite() {
      if(!state().records[m.index].runs) return;
      show('recite');
      m.order=[0,1,2,3]; m.recite=[]; m.reciteHint=''; m.firstRecite=false;
      for(var k=3;k>0;k--) {
        var j=Math.floor(Math.random()*(k+1)), swap=m.order[k]; m.order[k]=m.order[j]; m.order[j]=swap;
      }
      if(m.order.join('')==='0123') m.order=[3,0,2,1];
    }
    function action(key) {
      var parts=String(key||'').split(':'), a=parts[0], n=Number(parts[1]), arg=parts[1];
      var s=host.state(), r=s.river, t=r.trip, aboard=m.view==='trip' && t, i=m.index, v=r.records[i], b=lib.books[i];
      if(m.panel && ['dismiss','cat','sky','discard','equip','strengthen','pet','returnDock','replaceConfirm'].indexOf(a)<0) return;
      if(a==='loans') {
        show('loans'); loans.enter(s,m,n);play('turn');draw();return;
      }
      if(a==='album' || a==='inscription') {
        var page=m.view==='loans'?m.reader:n;
        if(m.view!=='album') {
          show('album');root.RiverAlbum.enter(s,m,page);
        }
        if(a==='inscription') root.RiverAlbum.end(s,m);
        play('turn');draw();return;
      }
      if(m.view==='album') {
        var reading=root.RiverAlbum.actions(s,m,a,n);
        if(reading) {if(reading.save) save();play(reading.sound);draw();return;}
      }
      if(m.view==='loans' && !m.panel) {
        if(a==='trackReader' && host.mayTrack()) {
          host.track(lib.readers[m.reader].anchor);return;
        }
        var response=loans.act(s,m,a,n);
        if(response) {if(response.save) save();play(response.sound);draw();return;}
      }
      if(a==='exit') {clear(); host.exit(); return;}
      if(a==='resume') {resume(); return;}
      if(a==='lobby') show('lobby');
      else if(a==='gear' || a==='archive' || a==='repair' || a==='spirit') {show(a,n);play('turn');}
      else if(a==='chart') {
        var lane=m.view==='finish' && m.result?Number(m.result.reverse):
          m.view==='chart'?m.channel:m.view==='ticket'?Number(m.reverse):t && t.book===i?Number(t.reverse):0;
        show('chart',n); chartLane(lane); play('turn');
      } else if(a==='waterway' && m.view==='chart') {chartLane(n);play('turn');}
      else if(a==='paint' && m.view==='chart' && v.colors) {
        r.hull=r.hull===i+1?0:i+1; play('equip');save();
      } else if(a==='routeTicket' && !t && m.view==='chart') {
        show('ticket',i);m.reverse=!!m.channel;play('turn');
      } else if((a==='beat' || a==='jump') && m.view==='chart') {
        m.playing=false;stepChart(a==='jump'?n:m.frame+n);return;
      } else if(a==='playRoute' && m.view==='chart' && m.frames.length>1) {
        m.playing=!m.playing;
        stepChart(m.frame===m.frames.length-1?0:m.frame);return;
      }
      else if(a==='phase' && m.view==='spirit' && (n===0||n===1||n===2)) {m.spiritPhase=n;play('click');}
      else if(a==='ticket' && !t && lib.books[n]) {show('ticket',n); play('turn');}
      else if(a==='role' && rules.roles.indexOf(arg)>=0) {m.role=arg; play('click');}
      else if(a==='course' && (!n||v.runs)) {m.reverse=!!n; play('turn');}
      else if(a==='sail' && m.view==='ticket' && !t) {
        var seed=(Math.random()*4294967295)>>>0, q=host.chooseQuestion(seed);
        r.trip=rules.trip(i,v.runs && m.reverse,m.role,q&&q.id,seed);
        r.trip.practice=!!(q && s.vocab[q.id] && s.vocab[q.id].nextReviewAt>Date.now());
        play('oar'); save(); resume(); return;
      } else if(a==='withdraw' && t && t.phase==='battle' && !(t.fight && t.fight.battle.result==='win')) {
        m.panel='withdraw';
      } else if(a==='returnDock' && m.panel==='withdraw' && t && t.phase==='battle' && !(t.fight && t.fight.battle.result==='win')) {
        t.fight=null;t.phase='harbor';save();resume();return;
      } else if(a==='abandon' && t) {
        if(t.phase==='loot' || (t.fight && t.fight.battle.result==='win')) {resume();return;}
        m.panel='abandon';
      } else if(a==='discard' && m.panel==='abandon' && t && t.phase!=='loot') {
        r.trip=null; show('lobby'); save();
      } else if(aboard && t.phase==='sail' && (a==='tile'||a==='find')) {
        if(n<0 || n>=35) return;
        if(m.auto) {stop(); redrawBoard(); return;}
        if(a==='tile' && rules.adjacent(t.pos,n)) {clear(); move(n-t.pos);}
        else aim(n);
        return;
      } else if(aboard && t.phase==='sail' && a==='guide') {
        var plan=rules.guide(t);
        if(plan) aim(plan.goal);
        return;
      } else if(aboard && t.phase==='sail' && a==='wait') {clear(); move(0); return;}
      else if(aboard && t.phase==='sail' && a==='go' && m.goal>=0) {m.auto=true;nextStroke();return;}
      else if(a==='stop') {stop();m.msg='纸船停稳了。'; redrawBoard();return;}
      else if(a==='pace' && aboard && t.phase==='sail') {
        stop(); t.pace=!t.pace;
        m.msg=t.pace?(m.paceFrames.length>1?'青色小船按你的最佳完整航迹，一桨跟一桨。':'收回两联诗和金线再靠岸。超过目标桨数仍能领遗物。'):'';
        save();redrawBoard();return;
      }
      else if(a==='manual') {stop();m.panel='manual';}
      else if(aboard && a==='hint' && (t.phase==='read1'||t.phase==='read2')) {
        t.hints|=t.phase==='read1'?1:2; play('chime');save();
      } else if(aboard && a==='poem' && rules.answer(t,n)) {
        play(b.pages[t.phase==='read1'?0:1].answer===n?'right':'turn');save();
      } else if(aboard && a==='word' && t.phase==='word' && t.wordAnswer<0) {
        var q=host.question(t.q);
        if(!q || !q.options[n]) return;
        t.wordAnswer=n; t.bottle=true;
        if(r.focus===t.q) r.focus='';
        // 题目与作答一同落盘，重进船舱只显示回信。
        if(t.practice) save();
        else host.record(q.id,q.answer_index===n);
        play(q.answer_index===n?'right':'turn');
      } else if(aboard && ((a==='skip' && t.phase==='word')||(a==='return' && t.phase==='harbor') ||
          (a==='continue' && ((t.phase==='word'&&t.wordAnswer>=0)||(t.phase==='read1'&&t.answers[0]>=0)||(t.phase==='read2'&&t.answers[1]>=0))))) {
        t.phase='sail';clear();save();play('oar');
      } else if(aboard && a==='quiet' && t.phase==='harbor') {
        t.phase='loot'; t.fight=null; t.storm=false;play('chime');save();
      } else if(aboard && a==='duel' && t.phase==='harbor') {
        t.phase='battle';t.fight=null;clear();host.battle(t);return;
      } else if(aboard && t.phase==='loot' && (a==='take'||(m.panel==='replace' && a==='replaceConfirm'))) {
        if(a==='replaceConfirm') n=m.candidate;
        else if(v.stitch && (n===0||n===1)) {
          var replacement=rules.weave(t)[n];
          if(replacement.stat!==v.stitch.stat || replacement.value!==v.stitch.value) {
            m.candidate=n;m.panel='replace';play('turn');draw();return;
          }
        }
        var result=rules.claim(s,n);
        if(!result) return;
        m.result=result; show('finish',result.book); host.gearChanged(); save(); play('legendary');
      } else if(a==='line' && b.poem[n]) {m.line=n;play('turn');}
      else if(a==='recall' && m.view==='loans' && r.records[n] && r.records[n].runs) {
        var patron=m.reader; m.index=n; recite(); m.afterRecite=patron;
      } else if(a==='recite') recite();
      else if(a==='order' && m.view==='recite' && m.recite.length<4 && b.poem[n]) {
        if(n===m.recite.length) {
          m.recite.push(n);m.reciteHint='';play('right');
          if(m.recite.length===4) {
            if(!v.recited) {v.recited=true;r.thread++;m.firstRecite=true;}
            m.post=loans.deliver(r.loans);
            save();
          }
        } else {m.reciteHint='想想这一幕。'+b.gloss[m.recite.length];play('turn');}
      } else if(a==='reminisce' && v.runs) m.panel='reminisce';
      else if(a==='weather') m.panel='weather';
      else if(a==='sky' && m.panel==='weather' && lib.books[n] && (!n||r.records[n].runs)) {
        r.weather=n;m.panel='';save();play('tide');
      } else if(a==='style' && v.runs && (n===1||n===2)) {m.style=n;play('turn');}
      else if(a==='mend' && m.view==='repair' && rules.mend(r,i,m.style)) {play('equip');save();}
      else if(a==='cat') cat();
      else if(a==='pet' && m.panel==='cat' && Number.isInteger(n) && n>=0 && n<=Math.floor(loans.count(r.loans)/3)) {
        r.loans.pet=n; m.catLine=n?'阿页跟你走到门口，回过头，确认你也跟上来了。':'阿页在借阅簿上盘好尾巴，等下一位客人。';
        play('purr'); save();
      }
      else if(a==='wear' && lib.gear[n] && s.ownedGear.indexOf(lib.gear[n].id)>=0 && !host.equipped(lib.gear[n])) {
        m.wear=n;m.panel='wear';
      } else if(a==='equip' && m.panel==='wear') {
        var g=lib.gear[m.wear];
        if(s.ownedGear.indexOf(g.id)>=0) {s.equippedGear[g.slot]=g.id;host.gearChanged();save();play('equip');}
        m.panel='';
      } else if(a==='temper' && rules.temperCost(v)>0 && r.thread>=rules.temperCost(v)) m.panel='temper';
      else if(a==='strengthen' && m.panel==='temper') {
        if(rules.temper(r,i)) {host.gearChanged();play('equip');save();}
        m.panel='';
      } else if(a==='after' && rules.summary(r).built===4) {show('after');play('chime');}
      else if(a==='next' && m.view==='after' && m.after<3) {m.after++;play('turn');}
      else if(a==='name' && m.view==='after' && m.after===3 && n>0 && n<=3) {
        m.after=4; r.name=n;play('legendary');save();
      } else if(a==='dismiss') m.panel='';
      else return;
      draw();
    }
    function key(e) {
      if(e.altKey || e.ctrlKey || e.metaKey) return;
      var a=e.key.length===1?e.key.toLowerCase():e.key, t=state().trip;
      if(a==='Escape') {
        e.preventDefault();
        if(e.repeat) return;
        if(m.panel) action('dismiss');
        else if(m.auto) action('stop');
        else if(m.view==='chart' && m.playing) action('playRoute');
        else if(m.view==='lobby') action('exit');
        else if(m.view==='recite') action('archive');
        else if(m.view==='album' && m.albumLast) action('sheets');
        else action('lobby');
        return;
      }
      if(!m.panel && m.view==='album' && (a==='ArrowLeft'||a==='ArrowRight')) {
        e.preventDefault();if(!e.repeat) action(a==='ArrowLeft'?'flip:-1':'flip:1'); return;
      }
      if(!m.panel && m.view==='chart' && (a==='ArrowLeft'||a==='ArrowRight'||a===' ')) {
        e.preventDefault(); if(e.repeat) return;
        action(a===' '?'playRoute':a==='ArrowLeft'?'beat:-1':'beat:1'); return;
      }
      if(!m.panel && m.view==='trip' && t && t.phase==='sail' && Object.prototype.hasOwnProperty.call(keys,a)) {
        e.preventDefault(); if(e.repeat) return;
        clear(); move(keys[a]);
      }
    }
    function backFromBattle(toDesk) {
      if(!m) reset();
      if(toDesk) {show('lobby');draw();}
      else resume();
    }
    return {
      open:function (index) { reset(); if(lib.readers[index]) loans.enter(host.state(),m,index); },
      action:action, key:key, tick:tick, backFromBattle:backFromBattle,
      render:function () {if(!m) reset(); return views.render(host.state(),m,host);},
      paint:function () {if(m && m.view==='spirit') root.RiverFieldnotes.paint(m,host.state().reduceMotion?1:m.elapsed);},
      pause:function () {
        if(m && m.auto) {stop();redrawBoard();}
        else if(m && m.playing) {stop();stepChart(m.frame);}
      },
      soundscape:function () {
        var r=state();
        return m && m.view==='after'?'reunion':m && m.view==='trip' && r.trip?['estuary','lullaby','summit','street'][r.trip.book]:'lullaby';
      }
    };
  }
  root.createRiverRoom=create;
})(window);
