// 同伴夜话。选择写进各自的书签，重读只展示已经发生的事。
(function (root) {
  'use strict';
  var stories = {
    lantern: {
      title: '最后一扇窗', spot: '东街尽头，晾着三件雨衣的屋檐下', ink: '灯',
      start: '凌霜取下最矮的一盏灯，用袖口擦去玻璃里的水汽。远处还有一扇窗亮着。',
      voice: '「我每晚都等那户人家关灯。昨天我回来得早，隔壁大婶追出来问，今天怎么不等她下班了。」',
      ask: '她看了一眼灯油的刻度。天快亮了。',
      picks: [
        { key: 'shade', line: '给灯罩开一扇小窗', card: 'lantern_vigil_oath',
          reply: '凌霜把铜片弯成月牙，扣在灯上。屋里的人也把窗帘拉拢了，只留一道同样细的缝。',
          later: '细缝里探出来一只手，塞给凌霜一条围巾。围巾长得奇怪，绕完她，又绕到你这边来了。' },
        { key: 'knock', line: '打两下灯，跟她道晚安', card: 'lantern_radiant_bash',
          reply: '她拿钥匙在灯架上叩了两声。对面回了三下。凌霜怔了怔，又笑了。「多的一下，是给你的。」',
          later: '三下轻响从街尾传过来，凌霜低头数了数脚边的影子。她举起钥匙，一人一下，慢慢敲回去。' }
      ],
      after: '「今天轮到她等咱们了。走，去喝口热的。」'
    },
    painter: {
      title: '海里的一粒盐', spot: '阅览桌旁，倒扣着蓝瓷碗的地方', ink: '墨',
      start: '墨青把新修好的绘本摊在你面前。画里的海被水泡过，近岸留下了一圈刺眼的白。',
      voice: '「这孩子硬说，娘讲到小鲸回家的那一页，掉了一粒盐在上面。让我修好整本书，独独别碰这儿。」',
      ask: '笔尖悬了好一会儿，落下一滴蓝墨。',
      picks: [
        { key: 'spray', line: '把墨点吹成浪花', card: 'painter_ink_storm',
          reply: '你俩一左一右，吹出两排歪歪扭扭的浪。墨青拿小刀刮掉了自己的那一排。「风哪有从两边吹的。」',
          later: '小鲸的尾巴旁多了一行小字。「风可以从两边吹。一边是娘，一边是我。」墨青对着那一行看了好久。' },
        { key: 'shore', line: '白圈里写一个小小的家', card: 'painter_final_chapter',
          reply: '墨青替那个字画了道门，又画了副门闩。门闩画到一半，他说，算了，有人夜里才回来。',
          later: '那扇门边贴了一行小字。「夜里回来的，请从这一页进。鞋子放在书脊边，别把浪花带到床上。」' }
      ],
      after: '「以后补书，先问清楚哪儿要留着。」他把这句话端端正正抄在了工具盒上。'
    },
    clockmaker: {
      title: '多出来的半拍', spot: '钟楼背面，旧铜铃下的台阶', ink: '时',
      start: '溯针手里那块怀表比钟楼慢了半拍。他拧开表盖，你看见一小截红棉线，松松缠在齿轮上。',
      voice: '「小时候我走得慢。姐姐总在钟响的时候说，听，最后一下还没到呢。后来我才知道，她拿线压住了这里。」',
      ask: '他把镊子递过来，让你来决定。',
      picks: [
        { key: 'loop', line: '换一截结实的红线', card: 'clock_chrono_loop',
          reply: '溯针用两根手指把线打了个活结。嗒，嗒，嗒。走到街口时，他自己也落在后面，仔细听那半拍。',
          later: '台阶下停着一双小布鞋。溯针把表贴近鞋尖，等系鞋带的孩子抬起头，才让最后一下响起来。' },
        { key: 'hand', line: '取出红线，系到分针上', card: 'clock_split_second',
          reply: '表走准了。红线随着分针绕圈，像一只在雪地里走得很慢的小狐狸。他给狐狸点了两只眼睛。',
          later: '有人拿红线接着画了条路，让狐狸绕过整座钟楼，最后在六点钟的地方，等一双系鞋带的小手。' }
      ],
      after: '「不赶了。」溯针啪地合上表盖，迈了一级台阶，回过身朝你伸出手。'
    }
  };
  var roles = Object.keys(stories);
  function entry(s, role) {
    var tale = stories[role], choice = s.flags['talk_' + role];
    var picked = tale.picks.filter(function (p) { return p.key === choice; })[0];
    var other = picked && tale.picks[picked === tale.picks[0] ? 1 : 0];
    var ready = !!(s.night1Clears || s.night2Cleared || s.flags.spirePreview);
    var later = !!(picked && (s.night2Cleared || s.flags.spirePreview));
    var done = later && !!s.flags['reply_' + role];
    return { tale: tale, picked: picked, other: other, ready: ready, later: later, done: done,
      available: ready && (!picked || (later && !done)), cards: !picked ? [] : (done ? [picked.card,other.card] : [picked.card]) };
  }
  function readyCount(s) {
    return roles.filter(function (r) { return entry(s,r).available; }).length;
  }
  function listen(s, role, key) {
    if (roles.indexOf(role) < 0) return;
    var e = entry(s,role);
    if (key === 'reply') {
      if (!e.later || e.done) return;
      s.flags['reply_' + role] = true;
      return e.other.card;
    }
    var p = e.tale.picks.filter(function (t) { return t.key === key; })[0];
    if (!p || !e.ready || e.picked) return;
    s.flags['talk_' + role] = key;
    return p.card;
  }
  function first(s) {
    return roles.filter(function (r) { return entry(s,r).available; })[0] || s.hero;
  }
  function illustration(role, picked) {
    var detail;
    if (role === 'lantern') {
      detail = '<path d="M0 103L76 30 147 97V188H0ZM200 81L289 24 386 89V188H200Z" fill="#182937"/>'+
        '<path d="M24 103h65v58H24ZM254 87h62v71h-62Z" fill="#eda45f" stroke="#986541" stroke-width="4"/>'+
        '<path d="M56 103v58M24 132h65M286 87v71M254 122h62" stroke="#684333" stroke-width="5"/>'+
        (picked==='shade'?'<path d="M256 89h27v66h-27ZM290 89h24v66h-24Z" fill="#483039"/>':'')+
        '<circle cx="158" cy="113" r="85" fill="url(#kl-light)"/><path d="M157 0v46m-17 21q17-46 34 0" stroke="#ffc576" fill="none" stroke-width="4"/>'+
        '<path d="M119 81h77l-11 69-28 14-28-14Z" fill="#eeab50" stroke="#5b3e2e" stroke-width="4"/><path d="M110 81l29-22h35l30 22ZM124 147h67l-33 25Z" fill="#b0513b"/>'+
        '<path d="M158 87Q166 111 174 117Q181 147 155 142Q129 136 158 87" fill="#fff3ac"/>'+
        (picked==='knock'?'<path d="M202 105q14 6 1 18m9-23q21 13 0 30m15-37q24 22 0 43" fill="none" stroke="#ffecbc" stroke-width="3"/>':'');
    } else if (role === 'painter') {
      detail = '<path d="M12 80Q108 54 177 102T363 70V192H0Z" fill="#3f828c"/><path d="M0 105Q82 82 159 124T360 97V192H0Z" fill="#195473"/>'+
        '<path d="M48 131Q68 63 147 76L223 95 260 71 254 39 274 50 307 36 288 72 273 75 235 119 160 150 87 149Z" fill="#78b9b9" stroke="#ffe4a2" stroke-width="2"/>'+
        '<path d="M48 131L120 119 151 78 192 138 160 150 87 149Z" fill="#f4ddae"/><path d="M149 78l75 17-32 43m-71-19 71 19-31 12-40-31M274 50l-1 25 15-3" stroke="#47707d" fill="none" stroke-width="2"/>'+
        '<circle cx="96" cy="109" r="4" fill="#132944"/><path d="M111 65q-7-31-39-29m48 28q13-22 35-17" stroke="#b9e3ce" stroke-width="3" fill="none"/>'+
        (picked==='shore'?'<path d="M18 118L42 96 65 118M24 115v34h36v-34M36 149v-18h12v18" fill="#7a493e" stroke="#ffdc8f" stroke-width="3"/>':
        '<path d="M38 137q7-25 22-8t30-4M242 151q15-15 32-6t44-6" fill="none" stroke="#efe9c3" stroke-width="4"/>');
    } else {
      var ticks='';
      for(var t=0;t<60;t++) ticks+='<path d="M0-64v'+(t%5===0?10:4)+'" transform="rotate(' + t*6 + ')" stroke="#795337" stroke-width="'+(t%5===0?3:1)+'"/>';
      detail = '<path d="M36-6Q62 61 152 21T308 12" stroke="#d8a250" stroke-width="4" fill="none" stroke-dasharray="3 3"/>'+
        '<g transform="translate(181 98) rotate(-12)"><circle cy="-77" r="13" fill="none" stroke="#efc679" stroke-width="5"/>'+
        '<circle r="76" fill="#6d4329" stroke="#ffc86b" stroke-width="4"/><circle r="68" fill="#f8e2af"/>'+ticks+
        '<path d="M-29-26L0 0 19-47" fill="none" stroke="#293948" stroke-width="5" stroke-linecap="round"/>'+
        '<path d="'+(picked==='hand'?'M19-47q25-12 34 9t-1 22Q31 1 36 26T81 55':'M0 0Q-85 23-18 44Q-1 47-8 21T-63 34Q-102 63-164 27')+'" fill="none" stroke="#bd4836" stroke-width="3"/>'+
        '<circle r="6" fill="#a86b3a" stroke="#382c2c" stroke-width="2"/></g>';
    }
    var sparks='';
    for(var i=0;i<32;i++) sparks+='<circle cx="'+(i*173%348+6)+'" cy="'+(i*47%152+6)+'" r="'+(i%4===0?1.65:.7)+'" fill="#ffdc95"/>';
    return '<svg aria-hidden="true" viewBox="0 0 360 188"><defs><radialGradient id="kl-light"><stop stop-color="#ffe498"/><stop offset="1" stop-color="#ef912b" stop-opacity="0"/></radialGradient></defs>'+
      '<rect width="360" height="188" fill="#19364b"/>'+sparks+detail+'<rect x="5" y="5" width="350" height="178" stroke="#f6d28e" stroke-opacity=".6" fill="none"/></svg>';
  }
  function button(act, k, html, cls) {
    return '<button type="button" class="'+cls+'" data-act="'+act+'" data-k="'+k+'">'+html+'</button>';
  }
  function render(s, role, phase, combat, art, portrait, back) {
    var e=entry(s,role), tale=e.tale, choice=e.picked, name=root.NightDesk.names[role];
    var later=phase==='reply' && e.done;
    function showCard(p,active) {
      var def=combat.getCard(p.card), cost=def.cost+' 费';
      var html='<div class="kl-art">'+art(def)+'</div><div><small>'+p.line+'</small><b>'+def.name+'　'+cost+'</b><span>'+def.description.replace(/^【[^】]*】/,'')+'</span></div>';
      return active ? button('letterPick',p.key,html,'kl-card') : '<div class="kl-card kl-collected">'+html+'</div>';
    }
    var main, acts, caption;
    if (!e.ready) {
      main='<p>灯还亮着，今晚还有一本书要还。</p><p>等第一夜的孩子讲完故事，再来听听大家一直没说出口的话。</p>';
      caption='第一夜结束后，三个人都会来这儿坐一会儿。';
      acts=button('letterBack','',back,'btn primary');
    } else if (!choice) {
      main='<p>'+tale.ask+'</p><h3>你想怎么做？</h3>'+tale.picks.map(function (p){return showCard(p,true);}).join('');
      acts=button('letterBack','',back,'btn');
      caption='选择会夹进书签，先收下一张牌。第二夜结束后，再来拆回信，收下另一张。';
    } else {
      var p=later?e.other:choice;
      main='<small>'+(later?'第二页　/　后来':'第一页　/　'+choice.line)+'</small>'+
        '<p>'+ (later?choice.later:choice.reply)+'</p>'+(later?'<p>'+tale.after+'</p>':'')+
        '<h3>夹在信里的牌</h3>'+showCard(p,false);
      var equipped=s.customDecks[role].some(function(c){ return c.id===p.card; });
      caption='「'+combat.getCard(p.card).name+'」已收入'+name+(equipped?'的出战牌组。':'的备牌。');
      acts=button('letterDeck',role,'编排'+name+'的牌组','btn');
      if(later) acts+=button('letterFirst',role,'回看那一晚','btn primary');
      else if(e.later) acts+=button('letterPick','reply',e.done?'重读回信':'拆开回信','btn primary');
      else caption+='　第二夜结束后有回信。';
    }
    var tabs=roles.map(function(r){
      var a=entry(s,r);
      return button('letterRole',r,root.NightDesk.names[r]+(a.available?' <i></i>':''),'nd-choice'+(r===role?' on':''));
    }).join('');
    return '<div class="backdrop nd-shade"><section class="nd-window kl-window" role="dialog" aria-label="同伴夜话">'+
      '<header><div><small>夜班簿　/　同伴夜话</small><h2>'+tale.title+'</h2></div><div class="row">'+tabs+
      button('letterBack','',back,'nd-close')+'</div></header>'+
      '<div class="kl-spread"><article>'+illustration(role,choice&&choice.key)+
      '<small>'+tale.spot+'</small><p>'+tale.start+'</p><div class="kl-voice">'+portrait(role,choice?1:0)+'<p>'+tale.voice+'</p></div></article>'+
      '<article class="kl-paper scroll">'+main+'</article></div><footer><small>'+caption+'</small>'+acts+'</footer></section></div>';
  }
  root.KeeperLetters={roles:roles, entry:entry, first:first, readyCount:readyCount, listen:listen, render:render};
})(window);
