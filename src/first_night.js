// 领队借书证与本次对白。翻看旧话只读取文字，不接触任务回调。
(function(root) {
  'use strict';
  var playStyles = {
    lantern: {
      title:'先守后攻', note:'刚来值夜，想走得稳一些', stamp:'灯',
      cards:['reading_guard','shield_flash'],
      tip:'先叠盾，再把护盾算进反击伤害。打完盾还在，可以挡住对面的来招。',
      voice:'「别急，等我把灯拨亮点。」'
    },
    painter: {
      title:'连击与横扫', note:'想一次击中好几个敌人', stamp:'墨',
      cards:['ink_mark','whale_sweep'],
      tip:'先留下一笔墨，再用最后两点能量横扫全场。墨痕和用尽能量都会加伤害。',
      voice:'「借我一点蓝。海只差最后一笔了。」'
    },
    clockmaker: {
      title:'留牌蓄力', note:'喜欢给下一回合铺路', stamp:'时',
      cards:['stop_hand','echo_tick'],
      tip:'把停针蓄拍留到下回合。先出它再打双拍回响，两张牌都会多给护盾。',
      voice:'「听，钟响之前还有半拍。」'
    }
  };
  var roles=Object.keys(playStyles);
  function h(x) {
    return String(x==null?'':x).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
  }
  function pair(role, combat, print) {
    return playStyles[role].cards.map(function(id){
      var c=combat.getCard(id);
      return '<span class="fn-card">'+print(c)+'<span>'+h(c.name)+'</span><strong>'+c.cost+'</strong></span>';
    }).join('<i class="fn-next">›</i>');
  }
  function profiles(ch, defs, statIcon) {
    return '<p class="fn-bio">'+h(ch.backstory)+'</p><span class="fn-stats">'+defs.map(function(d){
      return '<span>'+statIcon(d.id,20)+'<small>'+h(d.name)+'</small><b style="color:'+d.color+'">'+ch.starting_stats[d.id]+'</b></span>';
    }).join('')+'</span>';
  }
  function pick(role,details,combat,portrait,print,statIcon) {
    var data=root.FOG_DATA, desk=root.NightDesk;
    var panels=roles.map(function(r,i){
      var ch=data.prog.character_chronicles[r], style=playStyles[r], chosen=role===r;
      var content=details?profiles(ch,data.prog.stat_defs,statIcon):
        '<span class="fn-combo">'+pair(r,combat,print)+'</span><span class="fn-tip">'+style.tip+'</span>';
      return '<button type="button" class="fn-pass fn-'+r+(chosen?' chosen':'')+'" data-act="pickChar" data-k="'+r+'" aria-pressed="'+chosen+'">'+
        '<span class="fn-head">'+portrait(r,0)+'<span><small>'+h(data.combat.roles[r].name)+'</small><b>'+desk.names[r]+'</b>'+
        '<em>'+style.title+'</em></span><i>'+(i+1)+'</i></span>'+
        '<span class="fn-rule"><b>'+style.stamp+'</b>'+(details?ch.epithet:style.note)+'</span>'+
        content+'<span class="fn-sign">'+(chosen?'✓　已选为领队':'让'+desk.names[r]+'领路')+'</span></button>';
    }).join('');
    return '<section class="fn-screen"><div class="fn-area"><header><div><small>雾灯图书馆　/　夜班借书证</small><h2>今晚，谁来接住蓝皮书？</h2></div>'+
      '<div class="row"><button type="button" data-act="showRoster" class="nd-choice" aria-pressed="'+details+'">'+(details?'看出牌搭配':'看身世和属性')+'</button>'+
      '<button type="button" data-act="leaveRoster" class="nd-close">回扉页　×</button></div></header>'+
      '<div class="fn-group">'+panels+'</div><footer><div><b aria-live="polite">'+desk.names[role]+'　'+playStyles[role].voice+'</b>'+
      '<small>三人一起上路。续借条由盖印时的领队签名，之后换人也会留下原来的落款。</small></div>'+
      '<button type="button" class="nd-choice sh-rehearse" data-act="shadowOpen" data-k="roster">先试演一场</button>'+
      '<button type="button" class="btn primary" data-act="confirmChar">和'+desk.names[role]+'一起入街　›</button></footer></div></section>';
  }
  function add(log, speaker, text, choice) {
    if (!text) return;
    log.push({speaker:speaker||'旁白',text:text,choice:!!choice});
    if (log.length>60) log.shift();
  }
  function speak(ui,clip,key,line) {
    if (clip.logged===key) return;
    clip.logged=key;
    add(ui.voices,line.speaker,line.text,false);
  }
  function transcript(lines,title,cinema,fromBook) {
    return '<div class="backdrop nd-shade"><section class="nd-window fn-log" role="dialog" aria-label="刚才的对白">'+
      '<header><div><small>'+h(title)+'</small><h2>刚才的对白</h2></div><button type="button" class="nd-close" data-act="closeModal">'+(fromBook?'回夜班簿':'回到这一句')+'　×</button></header>'+
      '<article class="scroll" tabindex="0">'+lines.map(function(l,n){
        return '<div class="'+(l.choice?'fn-choice':'')+(n===lines.length-1?' fn-current':'')+'"><b>'+h(l.speaker)+'</b><span>'+h(l.text)+'</span></div>';
      }).join('')+'</article>'+
      '<footer><small>只保留本次打开书签后最近的 60 句。</small>'+
      (cinema?'<button type="button" class="btn" data-act="skipCutscene">跳过这段演出</button>':'')+
      '<button type="button" class="btn primary" data-act="closeModal">'+(fromBook?'合上对白':'接着读')+'</button></footer></section></div>';
  }
  function autoStep(cs,dt,rate) {
    if (!cs.auto) return false;
    var shot=cs.shots[cs.shotIdx], text=shot.lines[cs.lineIdx].text;
    if (cs.typed<text.length) return false;
    // 在演出的最后一句交还控制，留给玩家确认，绝不代选分支。
    if (cs.shotIdx===cs.shots.length-1 && cs.lineIdx===shot.lines.length-1) return false;
    cs.hold=(cs.hold||0)+dt;
    var seconds=Math.max(1.75, .65+text.length/(rate===0?7:10));
    return cs.hold>=seconds;
  }
  root.FogReadingRoom={pick:pick,speak:speak,add:add,transcript:transcript,autoStep:autoStep};
})(window);
