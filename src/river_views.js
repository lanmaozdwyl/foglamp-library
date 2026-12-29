// 书局的灯下与江上。所有文字均为本地内容，词本与书签字段另作转义。
(function (root) {
  'use strict';
  var data=root.FOG_DATA, lib=data.river, books=lib.books, art=root.RiverArt, rules=root.RiverRules;
  var lending=root.RiverLending;
  var chapters=['壹','贰','叁','肆'], names=['夜航书局','月近人书局','等一声书局','阿页的夜读屋'];
  var roles={lantern:'提灯人',painter:'绘卷师',clockmaker:'时计师'};
  var slots={tool:'手持',bookmark:'书签',cloak:'披风',relic:'信物'};
  var post=['月光照得见这里的每一排座位。','店门总是等到最后一个脚步声。','头一位住客在门楣上按了个爪印。'];
  function esc(v) {return String(v==null?'':v).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');}
  function btn(k,body,cls,off,label) {
    return '<button type="button" class="rv-btn '+(cls||'')+'" data-act="river" data-k="'+esc(k)+'"'+
      (label?' aria-label="'+esc(label)+'"':'')+(off?' disabled':'')+'>'+body+'</button>';
  }
  function outfit(role) {
    return '<button type="button" class="rv-btn rv-slim" data-act="openOutfit" data-k="'+role+'">随行牌谱</button>';
  }
  function row(html,cls) { return '<div class="rv-row '+(cls||'')+'">'+html+'</div>'; }
  function eyebrow(text) { return '<small class="rv-kicker">'+text+'</small>'; }
  function title(text) { return '<h2>'+text+'</h2>'; }
  function text(t,cl) { return '<p class="'+(cl||'')+'">'+t+'</p>'; }
  function badge(t,cl) { return '<span class="rv-stamp '+(cl||'')+'">'+t+'</span>'; }
  function note(t) {return '<div class="rv-note">'+t+'</div>';}
  function cta(k,body,off) {return btn(k,body,'rv-primary',off);}
  function tail(t) {return '<div class="rv-tail">'+t+'</div>';}
  function plate(html,extra) {return '<div class="rv-plate '+(extra||'')+'">'+html+'</div>';}
  function split(left,right,cl) {return '<div class="rv-split '+(cl||'')+'">'+left+right+'</div>';}
  function progress(count) {return '<b>'+count+'</b> / 4';}
  function line(b,i) {return b.poem[i]+(i%2 ? '。':'，');}
  function tag(i) {return '卷'+chapters[i]+' · '+books[i].place;}
  function leaf(i) {return '<div class="rv-leaf">'+art.card(lib.gear[i].leaf)+'</div>';}
  function bookName(i) {return '《'+books[i].title+'》';}
  function chapter(i,subtitle) {
    var b=books[i];
    return '<div class="rv-land">'+art.landscape(i)+'<div>'+eyebrow(tag(i)+'　'+b.time)+title(b.title)+
      text(subtitle || '唐 · '+b.author,'rv-caption')+'</div></div>';
  }
  function routeName(t) { return (t.reverse?'逆航':'顺流')+' · '+t.steps+' 桨'; }
  function landing(t) {
    if(t.phase==='battle') return '雾灵战 · 第 '+(t.fight?t.fight.battle.turn:1)+' 回合';
    if(t.phase==='harbor') return '停在渡口';
    if(t.phase==='loot') return '等待选织纹';
    if(t.phase==='word') return '打开了词瓶';
    if(t.phase!=='sail') return '正在读诗';
    return routeName(t)+' · 已收 '+t.answers.filter(function(v){return v>=0;}).length+' / 2 联';
  }
  function catalogue(r,current,key,kind) {
    return '<div class="rv-volumes">'+books.map(function (b,i) {
      var v=r.records[i], seen=v.runs, detail=seen?'已归架':'未归架';
      if(kind==='repair') detail=v.repaired?b.styles[v.repaired-1]:seen?'可以修缮':'待寻回';
      if(kind==='gear') detail=seen?rules.imprint(v.stitch):'藏在 '+b.place;
      if(kind==='archive' && seen) detail=(v.understood===3?'会意':'入藏')+(v.recited?' · 已背诵':' · 待背诵');
      return btn(key+':'+i,'<i>'+chapters[i]+'</i><span>'+eyebrow(detail)+'<b>'+(kind==='gear'?lib.gear[i].name:kind==='repair'?b.prop:b.title)+'</b></span><em>'+b.mark+'</em>','rv-volume '+(current===i?'rv-on':''));
    }).join('')+'</div>';
  }
  function room(r,live,preview) {
    return '<div class="rv-interior">'+art.room(r,preview)+(live?art.pins.map(function (xy,i) {
      var done=i<4 && r.records[i].repaired;
      var label=i===4?'摸摸阿页':done?books[i].prop:'修'+books[i].prop;
      return '<div class="rv-pin" style="left:'+xy[0]/8+'%;top:'+xy[1]/4.74+'%">'+
        btn(i===4?'cat':'repair:'+i,'<i></i><span>'+label+'</span>',(i===4||done?'rv-done':r.records[i].runs?'rv-ready':''))+'</div>';
    }).join(''):'')+'</div>';
  }
  function library(r,m) {
    var counts=rules.summary(r), t=r.trip, i=m.index;
    var main=room(r,true)+row(btn('weather','窗外 · '+books[r.weather].weather,'rv-slim')+
      '<span>修缮 '+progress(counts.built)+'　归架 '+progress(counts.done)+'</span>'+
      btn('album','合订册 · '+lending.pages(r.loans)+'/24','rv-slim')+
      (counts.built===4?btn('after',r.name?'再读尾声':'给书局题名','rv-primary rv-slim'):btn('repair:'+i,'修缮书局','rv-slim')),'rv-room-foot');
    var side=eyebrow(t?'船还系在江上':'今夜的船票')+title(t?bookName(t.book):'选一卷，去见写信人');
    if(t) {
      var won=t.fight && t.fight.battle.result==='win';
      side+=text(landing(t),'rv-mint')+cta('resume',t.phase==='loot'?'回来选织纹':'继续夜航　→');
      side+=text('停航时仍可以看藏书、换窗景和修缮书局。','rv-sub')+
        (t.phase==='battle' && !won?btn('withdraw','结束这场战斗，退到渡口','rv-quiet'):'')+
        (t.phase==='loot'||won?'':btn('abandon','另选一条航线','rv-quiet'));
      side+=tail(note(books[t.book].visitor+' 留言<br>'+books[t.book].ask));
    } else {
      side+='<div class="rv-list">'+books.map(function (book,j) {
        var rec=r.records[j];
        return btn('ticket:'+j,'<div class="rv-mini">'+art.landscape(j)+'</div><span>'+eyebrow(book.place+' · '+book.visitor)+'<b>'+book.title+'</b></span><i>'+(rec.runs?'重航':'›')+'</i>','rv-book');
      }).join('')+'</div>';
      side+=tail(lending.deliveryCount(r.loans)?cta('loans','拆还书笺 · '+lending.deliveryCount(r.loans)):counts.built===4?text(r.loans.dedication?'扉页　「'+root.RiverAlbum.inscription(r.loans)+'」':r.name?post[r.name-1]:'窗、炉、帆、铃都齐了。门外有人敲了三声。','rv-mint'):
        text(counts.done?'收齐两联抵达渡口。重航时可走逆流，或为旧物换织纹。':'从任一卷起航。找回两联诗，就能带回一件遗物和修书用的金线。','rv-sub'));
    }
    return split('<div class="rv-home">'+main+'</div>',plate(side,'rv-side'));
  }
  function ticket(r,m,h) {
    var i=m.index,b=books[i],v=r.records[i],g=rules.gear(h.state(),lib.gear[i]), enemy=data.combat.enemies[b.enemy], old=v.best[Number(m.reverse)], q=h.question(r.focus);
    var left=chapter(i)+plate(eyebrow(b.visitor+' 的来信')+title(b.chapter)+text(b.ask,'rv-quote')+text(b.intro)+
      text('捞起金线并在 '+(rules.par(i,m.reverse)+2)+' 桨内归架，可以给纸船染上「'+art.hullNames[i+1]+'」。','rv-mint'),'rv-letter');
    var side=row(eyebrow('随船的同伴')+outfit(m.role),'rv-between')+row(rules.roles.map(function (role) {
      return btn('role:'+role,roles[role],m.role===role?'rv-on':'');
    }).join(''),'rv-equal')+
      row(btn('course:0','顺流',!m.reverse?'rv-on':'')+btn('course:1',v.runs?'逆航':'逆航 · 归架后',m.reverse?'rv-on':'',!v.runs),'rv-equal')+
      text((m.reverse?'逆航另有一条水路，渡口有两位对手。首枚新织纹必为 +3。':'划船寻诗，靠岸可直接领遗物。想要更好的织纹，可以迎战'+enemy.name+'。')+(old?' 最少 '+old+' 桨。':''),'rv-sub')+
      row(leaf(i)+'<div>'+eyebrow('可带回 · '+slots[g.slot])+title(g.name)+text('附页「'+lending.card(h.state(),i).name+'」','rv-mint')+'</div>','rv-treasure')+
      text('随船词瓶 · '+(q?esc(q.word):'优先放入待复习的词')+'，可以绕过。','rv-sub')+
      tail(cta('sail','折一艘纸船　→'));
    return split('<div class="rv-stack rv-invitation">'+left+'</div>',plate(side,'rv-side rv-ticket'));
  }
  function cellName(ch,t) {
    if(ch==='1' || ch==='2') return (ch==='1'?'前联':'后联')+(t.answers[Number(ch)-1]>=0?' · 已读':'');
    return ({'#':'礁石','w':t.bottle?'空瓶':'漂流词瓶','*':t.spun?'已捞起':'金线','H':'涨潮水闸','L':'落潮桥洞',
      'S':'出发处','T':'渡口','>':'向东急流','<':'向西急流','^':'向北急流','v':'向南急流','.':'水面'})[ch] || '水面';
  }
  function xy(n) {return [56+(n%7)*112,43+Math.floor(n/7)*86];}
  function pathSvg(t,route) {
    var str='M'+xy(t.pos).join(' '), marks='';
    route.forEach(function (h) {
      var pt=xy(h.pos);
      if(h.d===0) marks+='<circle cx="'+pt[0]+'" cy="'+pt[1]+'" r="25" fill="none" stroke="#ffc970" stroke-width="3"/>';
      else str+=' L'+xy(h.via).join(' ')+(h.via!==h.pos?' L'+pt.join(' '):'');
    });
    return '<svg class="rv-path" viewBox="0 0 784 430" aria-hidden="true"><path d="'+str+'" fill="none" stroke="#ffe4a3" stroke-width="4" stroke-linecap="round" stroke-dasharray="2 12"/>'+marks+'</svg>';
  }
  function race(t,m) {
    if(!t.pace || m.trail) return '';
    var target=rules.par(t.book,t.reverse), count=m.paceFrames.length-1, shade='';
    if(count) {
      var ghost=m.paceFrames[Math.min(count,t.steps)], spot=xy(ghost.pos);
      shade='<span class="rv-shade-boat" style="left:'+spot[0]+'px;top:'+spot[1]+'px" aria-hidden="true">'+art.boat(1,false)+'</span>';
    }
    return '<div class="rv-race">'+row(eyebrow('两联诗 ＋ 金线')+
      badge('船色 '+(target+2)+' 桨')+badge('描金 '+target+' 桨')+
      (count?badge('旧航 '+count+' 桨'):'')+badge('这次 '+t.steps+' 桨'))+'</div>'+shade;
  }
  function riverGrid(t,m) {
    var field=rules.map(t), destination=m.goal, plan=destination>=0?rules.route(t,destination):null;
    var cells=field.split('').map(function (c,n) {
      var open=(c==='H' && t.tide===1)||(c==='L' && t.tide===0), cell=c;
      var passed=(c==='*' && t.spun)||(c==='w' && (t.bottle||!t.q))||((c==='1'||c==='2') && t.answers[Number(c)-1]>=0);
      if(passed) cell='.';
      var name=cellName(c,t), near=!m.trail && rules.adjacent(t.pos,n) && !rules.hop(field,t.pos,t.tide,n-t.pos).error;
      var style='rv-tile'+(near?' rv-near':'')+(destination===n?' rv-aim':'')+(n===t.pos?' rv-here':'');
      var visual=(cell==='.'?'<i></i>':art.token(cell,open))+(passed && c!=='w'?'<em>✓</em>':'');
      return btn('tile:'+n,visual,style,!!m.trail,(n===t.pos?'纸船 · ':'')+name+'，第'+(Math.floor(n/7)+1)+'行，第'+(n%7+1)+'列');
    }).join('');
    var pt=xy(t.pos), from=m.from>=0?xy(m.from):pt, mid=m.via>=0?xy(m.via):pt;
    var boatStyle='left:'+pt[0]+'px;top:'+pt[1]+'px;--x0:'+(from[0]-pt[0])+'px;--y0:'+(from[1]-pt[1])+'px;--xm:'+(mid[0]-pt[0])+'px;--ym:'+(mid[1]-pt[1])+'px';
    return '<div class="rv-cells">'+(m.trail?pathSvg(m.trail[0],m.trail.slice(1)):plan?pathSvg(t,plan):'')+cells+race(t,m)+
      '<div class="rv-boat'+(m.from>=0?' rv-rowing':'')+'" style="'+boatStyle+'">'+art.boat(m.hull,m.foil)+'</div></div>';
  }
  // 从航迹重建一个临时棋盘。回看和试色不会移动江上的纸船。
  function replayGrid(r,m) {
    var i=m.index, f=m.frames[m.frame], t=rules.trip(i,!!m.channel,'lantern','ink',1);
    t.pos=f.pos; t.tide=f.tide; t.answers=[f.mark&1?0:-1,f.mark&2?0:-1];
    t.spun=!!(f.mark&4);t.bottle=f.bottle;
    return riverGrid(t,{trail:m.frames.slice(0,m.frame+1),goal:-1,from:m.replayFrom,via:m.replayVia,
      hull:i+1,foil:!!r.records[i].foil});
  }
  function replaySteps(m) {
    var k=m.frame,total=m.frames.length-1,here=m.frames[k],prev=m.frames[k-1],found=prev?here.mark & ~prev.mark:0;
    var what=!k?'纸船离岸':k===total?'到达渡口':found===1?'拾起前联':found===2?'拾起后联':found===4?'捞到金线':
      here.bottle && !prev.bottle?'经过词瓶':here.d===0?'原地候潮':({'-1':'向西划','1':'向东划','7':'向南划','-7':'向北划'})[here.d];
    if(k && here.via!==here.pos) what+=' · 借急流';
    if(!total) return note('找回两联诗、捞起金线再靠岸，最短的一次完整航行会留在这里。');
    return row('<b>'+what+'</b>'+eyebrow(k+' / '+total+' 桨　'+(here.tide?'涨潮':'落潮')),'rv-between')+
      '<div class="rv-distance"><i style="width:'+(100*k/total)+'%"></i></div>'+
      row(btn('beat:-1','上一桨','',!k)+btn('playRoute',m.playing?'暂停':k===total?'重放':'播放','rv-on')+btn('beat:1','下一桨','',k===total),'rv-equal');
  }
  function chart(r,m) {
    var i=m.index,v=r.records[i],mode=m.channel,limit=rules.par(i,!!mode),total=m.frames.length-1,hull=i+1;
    var stops=m.frames.map(function (f,j) {
      var fresh=j?f.mark & ~m.frames[j-1].mark:0;
      var label=!j?'起航':j===total?'渡口':fresh===1?'前联':fresh===2?'后联':fresh===4?'金线':'';
      return label?btn('jump:'+j,label,'rv-slim',false,'跳到'+label+' · 第'+j+'桨'):'';
    }).join('');
    var head='<div class="rv-chart-head">'+row('<div>'+eyebrow((mode?'逆航':'顺流')+' · '+(total?'最佳完整航迹 '+total+' 桨':'航道预览'))+title(books[i].title)+'</div>'+
      (total?row(stops,'rv-stops'):badge('两联诗 ＋ 一根金线')),'rv-between')+'</div>';
    var left='<div class="rv-board rv-chart">'+art.water(i)+head+'<div id="rv-replay">'+replayGrid(r,m)+'</div></div>';
    var paint=art.hullNames[hull], wearing=r.hull===hull;
    var goal=!limit?'收齐两联诗和金线再靠岸。':'完整航行 '+(limit+2)+' 桨内得船色，'+limit+' 桨得描金。';
    var grade=(v.foil & (1<<mode))?'已描金':(v.colors & (1<<mode))?'已得船色':'待挑战';
    var right=row(books.map(function(b,j) {return btn('chart:'+j,b.place,j===i?'rv-on':'',false,b.title);}).join(''),'rv-equal')+
      row(btn('waterway:0','顺流',!mode?'rv-on':'')+btn('waterway:1',v.runs?'逆航':'归架后可逆航',mode?'rv-on':'',!v.runs),'rv-equal')+
      '<div id="rv-steps">'+replaySteps(m)+'</div>'+
      row('<div class="rv-hull">'+art.boat(hull,v.foil)+'</div><div>'+eyebrow((mode?'逆航':'顺流')+' · '+grade)+title(paint+(v.foil?' · 描金':''))+'</div>'+
        btn('paint',wearing?'换回素笺':v.colors?'换上':'试色中','rv-slim',!v.colors),'rv-between rv-paint')+
      text(goal,'rv-sub')+tail(text('当前 · '+art.hullNames[r.hull]+(v.best[mode]?'　最快靠岸 '+v.best[mode]+' 桨':''),'rv-mint')+
        (r.trip?cta('resume','继续夜航 · '+books[r.trip.book].place):cta('routeTicket',mode?'选同伴去逆航　→':'选同伴去顺流　→')));
    return split(left,plate(right,'rv-side rv-charts'),'rv-boat-split');
  }
  function navigator(t,m) {
    var field=rules.map(t), plan=m.goal>=0?rules.route(t,m.goal):null;
    var status=plan && plan.length ? cellName(field[m.goal],t)+' · '+plan.length+' 桨'+(plan.some(function(h){return !h.d;})?'，含候潮':'') : '';
    var instruction=m.msg || status || (!rules.complete(t)?'点亮着的邻格划一桨，或点远处的诗页看路线。':'两联齐了。可以去渡口，也可以留下捞金线和词瓶。');
    return eyebrow((t.reverse?'逆航':'顺流')+'　'+t.steps+' 桨　'+roles[t.role])+
      row(title(books[t.book].title)+btn('manual','看图例','rv-slim'),'rv-between')+
      row(['前联','后联','金线','词瓶'].map(function (v,i) {
        var ok=i<2?t.answers[i]>=0:i===2?t.spun:t.bottle;
        var c=['1','2','*','w'][i];
        return btn('find:'+field.indexOf(c),art.token(c)+'<span>'+(ok?'已收':v)+'</span>',ok?'rv-read':'',ok || (i===3&&!t.q));
      }).join(''),'rv-targets')+
      row('<div>'+eyebrow('此刻水位')+'<b>'+(t.tide?'涨潮 · 可过涨闸':'落潮 · 可过低桥')+'</b></div>'+btn('wait','候一拍','',m.auto),'rv-between rv-tide')+
      '<div class="rv-directions" role="status">'+instruction+'</div>'+
      tail(cta(m.auto?'stop':plan && plan.length?'go':'guide',m.auto?'停桨':plan && plan.length?'沿灯划过去　→':rules.complete(t)?'指向渡口':'指向下一联')+
        row(btn('pace',t.pace?'收起比桨':'比一比桨数',t.pace?'rv-on':'rv-quiet')+btn('lobby','系船回书局','rv-quiet'),'rv-between'));
  }
  function sail(t,m) {
    return split('<div class="rv-board">'+art.water(t.book)+'<div id="rv-grid">'+riverGrid(t,m)+'</div></div>',
      '<div class="rv-plate rv-side rv-navigation" id="rv-helm">'+navigator(t,m)+'</div>','rv-boat-split');
  }
  function options(choices,chosen,answer,key) {
    return '<div class="rv-options">'+choices.map(function (v,i) {
      var done=chosen>=0, right=done&&i===answer, wrong=done&&chosen===i&&!right;
      return btn(key+':'+i,'<i>'+(right?'✓':wrong?'×':String.fromCharCode(65+i))+'</i><span>'+esc(v)+'</span>',
        right?'rv-correct':wrong?'rv-incorrect':'',done);
    }).join('')+'</div>';
  }
  function reading(t,m) {
    var b=books[t.book], i=t.phase==='read1'?0:1, q=b.pages[i], a=t.answers[i], help=t.hints & (1<<i);
    var words='<div class="rv-verse">'+eyebrow(tag(t.book)+'　'+(i?'后两句':'前两句'))+
      '<strong>'+line(b,i*2)+'<br>'+line(b,i*2+1)+'</strong>'+text('唐 · '+b.author+'　'+bookName(t.book))+'</div>';
    var left='<div class="rv-wash">'+art.landscape(t.book)+words+'</div>'+
      plate(eyebrow(b.visitor)+'<h3>'+q.name+'</h3>'+text(q.line,'rv-quote'),'rv-ask');
    var side=eyebrow(a<0?'补完这一幅画':'联页已经收进船舱')+title(a<0?'你会怎么做？':a===q.answer?'读懂了这一笔':'换个角度再看')+
      options(q.options,a,q.answer,'poem')+
      (a<0?(help?note(q.hint):btn('hint','借一盏灯 · 看提示','rv-quiet')):text(q.why,'rv-mint'))+
      tail(a<0?text('选错也能收回诗页。独自答对，会在馆藏留下一枚会意印。','rv-sub'):cta('continue','收好诗页，回船上'));
    return split('<div class="rv-stack">'+left+'</div>',plate(side,'rv-side rv-reading'));
  }
  function bottle(t,h) {
    var q=h.question(t.q), a=t.wordAnswer;
    if(!q) return plate(title('瓶里的纸被打湿了')+btn('skip','放回江上'));
    var left='<div class="rv-land rv-short">'+art.landscape(t.book)+'<div>'+eyebrow('捡到一封漂流信')+title('给捡到它的人')+'</div></div>'+
      plate(eyebrow(a<0?'词瓶 · 读一段英文':'瓶中词 · '+esc(q.phonetic))+title(a<0?esc(q.prompt):esc(q.word)+' · '+esc(q.meaning_zh))+
        (a<0?text('还没想好可以把瓶子放回江里。离开这格，再划回来就能捞起。','rv-sub'):text(esc(q.example_en),'rv-quote')+text(esc(q.example_zh),'rv-sub')+text(esc(q.explanation||q.collocation||''),'rv-mint')),'rv-scroll rv-english');
    var side=eyebrow(t.practice?'提前温习 · 不更改复习间隔':'这瓶信只记一次词本')+title(a<0?'选一封回信':a===q.answer_index?'信送到了':'捎回词本再读')+
      options(q.options,a,q.answer_index,'word')+
      tail(a<0?btn('skip','先不拆，回船上'):cta('continue','把信收好，继续走'));
    return split('<div class="rv-stack">'+left+'</div>',plate(side,'rv-side rv-reading'));
  }
  function harbor(t,m) {
    var b=books[t.book], enemy=data.combat.enemies[b.enemy], info=t.reverse?data.combat.encounter_groups[rules.encounter(t)]:enemy;
    var left=chapter(t.book,'纸船靠岸 · '+routeName(t))+plate(eyebrow(b.visitor+' 在渡口等你')+title(b.chapter)+text(b.dock,'rv-quote')+
      row(badge('两联已齐')+badge('金线 × '+rules.gains(t))+(t.bottle?badge('词瓶已收'):'')+btn('return','再划一会儿','rv-quiet')),'rv-letter');
    var side=eyebrow('你想怎么告别？')+title('带走'+lib.gear[t.book].name)+
      text('安静靠岸也能拿到遗物。'+(t.reverse?'这次至少有一枚 +3 织纹。':'可以从两枚 +1 或 +2 的织纹中挑一枚。'),'rv-sub')+
      cta('quiet','安静靠岸')+'<hr>'+row(eyebrow('可选 · 雾灵挑战')+btn('spirit:'+t.book,'翻看招式　›','rv-quiet'),'rv-between')+
      row('<h3>'+info.name+'</h3>'+outfit(t.role),'rv-between')+text(info.hint,'rv-sub')+
      text('满生命入场，船上另备两瓶灯油。落败可重试或回渡口。胜利多得一根金线，织纹至少 +2。','rv-mint')+
      tail(btn('duel','迎战 · '+roles[t.role],'rv-battle'));
    return split('<div class="rv-stack">'+left+'</div>',plate(side,'rv-side rv-dock'));
  }
  function loot(s,t) {
    var i=t.book,b=books[i],v=s.river.records[i],g=lib.gear[i], choices=rules.weave(t), current=lending.card(s,i);
    var left=chapter(i,t.storm?'驱散了雾灵':'船靠在没有风的那一边')+
      plate(eyebrow(b.visitor+' · '+(t.storm?'破雾归来':'平安抵岸'))+text(t.storm?b.storm:b.quiet,'rv-quote')+
      row(leaf(i)+'<div><b>'+g.name+'</b>'+text(g.perk,'rv-sub')+'</div>','rv-treasure'),'rv-letter');
    var side=eyebrow('归还两联诗 · 金线 +'+rules.gains(t))+title('为遗物织一道纹')+text(v.stitch?'会替换原来那枚织纹。若想保留，可选最后一项。':'选一枚带回书局。以后重航可以换纹，修缮台旁还能花金线加固。','rv-sub');
    side+=choices.map(function (v,j) {return btn('take:'+j,rules.imprint(v)+'　›','rv-weave');}).join('');
    if(v.stitch) side+=btn('take:2','保留　'+rules.imprint(v.stitch),'rv-on');
    side+=tail(note('附页「'+current.name+'」<br>'+current.description));
    return split('<div class="rv-stack">'+left+'</div>',plate(side,'rv-side'));
  }
  function finish(r,m,h) {
    var a=m.result,i=a.book,b=books[i],v=r.records[i],g=lib.gear[i], equipped=h.equipped(g), built=rules.summary(r).built;
    var left=chapter(i,b.visitor+' · 后来')+
      plate(eyebrow(a.first?'新馆藏 · 逆航已开放':'第 '+v.runs+' 次回信')+text(b.after,'rv-quote')+
        row(badge((a.reverse?'逆航':'顺流')+' · '+a.steps+' 桨')+badge(a.best?(a.old?'快了 '+(a.old-a.steps)+' 桨':'首次靠岸'):'最快 '+a.old+' 桨')+
        badge('金线 +'+a.thread)+badge('会意 '+((a.understood&1)+(a.understood>>1))+'/2')+
        btn('chart:'+i,a.newFoil?'描金 · '+art.hullNames[i+1]+'　›':a.newHull?'新船色 · '+art.hullNames[i+1]+'　›':a.newPath?'新航迹　›':'航迹簿　›','rv-slim')),'rv-letter');
    var right=eyebrow('已归架 · '+bookName(i))+title(a.first?'第一道织纹':'把这封信收好')+
      row(leaf(i)+'<div><b>'+g.name+'</b>'+text(rules.imprint(v.stitch),'rv-mint')+'</div>','rv-treasure')+
      text(g.story,'rv-sub')+btn('wear:'+i,equipped?'已经穿戴':'换上'+g.name,'',equipped)+
      tail(cta(!v.repaired?'repair:'+i:built===4 && !r.name?'after':'archive:'+i,!v.repaired?'用一根金线修'+b.prop:built===4 && !r.name?'门外有人敲了三声':'翻开这卷诗')+
        row(btn('loans',a.post?'收还书笺 · '+a.post:'去借阅台','rv-quiet')+btn('ticket:'+i,'再航一次','rv-quiet'),'rv-between'));
    return split('<div class="rv-stack">'+left+'</div>',plate(right,'rv-side'));
  }
  function repair(r,m) {
    var i=m.index,b=books[i],v=r.records[i], variants=b.styles;
    var preview=v.runs?{index:i,style:m.style}:null;
    var main=room(r,false,preview)+row(eyebrow(preview && m.style!==v.repaired?'试摆中 · 确定后留下':'书局现景')+
      btn('weather','换窗景 · '+books[r.weather].weather,'rv-slim')+btn('cat','摸摸阿页','rv-slim'),'rv-room-foot');
    var right=eyebrow('修缮台 · 已修好 '+progress(rules.summary(r).built))+catalogue(r,i,'repair','repair')+
      title((v.repaired?'换样式 · ':'修缮 · ')+b.prop)+text(b.propLine,'rv-sub');
    if(v.runs) {
      right+=row(variants.map(function (s,j) {return btn('style:'+(j+1),s,j+1===m.style?'rv-on':'');}).join(''),'rv-equal');
      right+=tail(v.repaired===m.style ? (rules.summary(r).built===4?cta('after',r.name?'重读题名夜':'听见有人敲门'):btn('lobby','已经摆好 · 回书局')) :
        !v.repaired&&!r.thread ? btn('archive:'+i,'背诗或再航，找一根金线'):cta('mend',v.repaired?'留下这个样式':'用一根金线修好'));
    } else right+=tail(cta(r.trip?'resume':'ticket:'+i,r.trip?'回到正在航行的船':'去'+b.place+'找回诗页'));
    return split('<div class="rv-home">'+main+'</div>',plate(right,'rv-side rv-work'));
  }
  function archive(r,m) {
    var i=m.index,b=books[i],v=r.records[i];
    var spread='<div class="rv-folio"><div class="rv-ink">'+art.landscape(i)+'<div>'+eyebrow('唐 · '+b.author)+
      title(b.title)+'<div class="rv-columns">'+b.poem.map(function (str,j) {
        return btn('line:'+j,str,m.line===j?'rv-on':'');
      }).join('')+'</div></div></div>'+
      plate(eyebrow('点一句读释义 · 《全唐诗》卷'+b.volume)+text(line(b,m.line),'rv-quote')+
        text(b.gloss[m.line])+text(b.note,'rv-sub'),'rv-comment')+'</div>';
    var right=eyebrow('诗笺 · 已背诵 '+progress(rules.summary(r).recited))+catalogue(r,i,'archive','archive');
    if(v.runs) {
      right+=row(badge('顺流 '+v.best[0]+' 桨')+badge(v.best[1]?'逆航 '+v.best[1]+' 桨':'逆航未走')+badge('会意 '+((v.understood&1)+(v.understood>>1))+'/2'))+
        text((v.storms?'已破雾 '+v.storms+' 次。':'未见破雾结局。')+(v.recited?'这一卷已经背过了。':'首次背完全诗得一根金线。'),'rv-sub')+
        tail(cta('recite',v.recited?'再背一次':'把四句排好 · 背一遍')+row(btn('reminisce','读回信','rv-quiet')+btn(r.trip?'resume':'ticket:'+i,r.trip?'回船上':'重航','rv-quiet'),'rv-between'));
    } else right+=text('卷中墨迹还浅，先读一读。到渡口寻回诗页，就能把这一卷放上书架，留下自己的航迹。','rv-sub')+
      tail(cta(r.trip?'resume':'ticket:'+i,r.trip?'回到船上':'去见'+b.visitor));
    return split(spread,plate(right,'rv-side rv-work'));
  }
  function recite(r,m) {
    var i=m.index,b=books[i],seq=m.recite,finished=seq.length===4;
    var filled=b.poem.map(function (v,j) {
      return '<div class="rv-verse-slot '+(j===seq.length?'rv-next':'')+'"><i>'+chapters[j]+'</i>'+(j<seq.length?line(b,j):'<span>　　　</span>')+'</div>';
    }).join('');
    var left='<div class="rv-memory">'+art.landscape(i)+'<div>'+eyebrow('唐　'+b.author)+title(b.title)+filled+'</div></div>';
    var side=eyebrow('小声背给阿页听')+title(finished?'最后一句也对了':'接下来是哪一句？')+
      (finished ? text(m.firstRecite?'四句齐了。纸页边缘多出了一小截金线，阿页用爪子把它拨到了你手里。':'你刚背到末句，阿页也跟着叫了一声。','rv-quote')+
        note(b.cat)+tail((lending.deliveryCount(r.loans)?cta(m.afterRecite>=0?'loans:'+m.afterRecite:'loans','收还书笺 · '+lending.deliveryCount(r.loans)):cta('archive:'+i,'放回书架'))+btn('recite','再背一遍','rv-quiet')) :
        '<div class="rv-options">'+m.order.map(function (n) {
          return btn('order:'+n,b.poem[n],'rv-poem-btn',seq.indexOf(n)>=0);
        }).join('')+'</div>'+text(m.reciteHint || '按原诗顺序点选四句。放错时会告诉你下一句的大意。','rv-sub')+tail(btn('archive:'+i,'翻开原诗','rv-quiet')));
    return split(left,plate(side,'rv-side'));
  }
  function cabinet(s,m,h) {
    var r=s.river,i=m.index,g=rules.gear(s,lib.gear[i]),v=r.records[i], card=lending.card(s,i), active=h.equipped(g);
    var cost=rules.temperCost(v), old=h.wearing(g), canImprove=cost&&cost<=r.thread;
    var main='<div class="rv-case">'+row('<div class="rv-print">'+art.card(card.id)+'</div>'+
      '<div>'+eyebrow('传说 · '+slots[g.slot])+title(g.name)+text(g.story,'rv-quote')+
      (v.runs?badge(rules.imprint(v.stitch)):'')+'</div>','rv-object')+
      '<hr>'+row('<div>'+eyebrow('装备效果')+text(g.perk)+text('正穿戴 · '+esc(old?old.name:'空位'),'rv-sub')+'</div>'+
      '<div>'+eyebrow('附页 · '+card.cost+' 费　借阅印 '+lending.count(r.loans,i)+' / 3')+'<h3>'+card.name+'</h3>'+text(card.description,'rv-sub')+'</div>','rv-columns-2')+
      tail(text('穿戴时为主线和夜航临时加入一张附页。换下即收回，尖塔沿用塔内的牌组。','rv-mint'))+'</div>';
    var right=eyebrow('遗物柜 · 金线 '+r.thread)+catalogue(r,i,'gear','gear');
    if(v.runs) {
      right+=text(!cost?'织纹已满，重航时仍能换一种属性。':canImprove?'用 '+cost+' 根金线把当前织纹加固一级。':'还缺 '+(cost-r.thread)+' 根金线。重航或首次背完全诗可得。','rv-sub')+
        tail(btn('temper','加固织纹'+(cost?' · '+cost+' 根金线':' · 已满'),'',!canImprove)+
        cta('wear:'+i,active?'正在穿戴':'换上'+g.name,active));
    } else right+=text('在'+bookName(i)+'收齐两联，靠岸就能领到。','rv-sub')+tail(cta(r.trip?'resume':'ticket:'+i,r.trip?'回船上':'去找'+g.name));
    return split(main,plate(right,'rv-side rv-work'));
  }
  function after(r,m) {
    var n=m.after, chosen=r.name, responses=r.records.map(function (v,i) {
      return v.last==='storm'?['门口那两行脚印朝书局来了。','孩子们循着那几声轻响，把板凳送到炉边。','猿声先敲了敲窗，等着信纸上的墨干。','铜铃被风撞了两下，再没有催人赶路。'][i] :
        ['阿芦扶着父亲，在月窗前找了个空位。','陶婶进门先往炉边挪了一张小板凳。','船童先到。他说，今天有一整个下午可以写信。','小姑娘托住门铃，给最后一个人留了道缝。'][i];
    });
    var pages=[
      ['门响了三声','阿页竖起耳朵，却没有跑去迎门。它堂堂正正地蹲在门外，爪子底下压着一张船票。','票上写着「第一位夜读客」。'],
      ['一张船票，四个人',responses[0]+responses[1],responses[2]+responses[3]],
      ['最后一排的椅子','人都坐好了。阿页衔来一条小布鱼，搁在还空着的椅子上。','你这才发现，四张回信里，收信人的位置都画着一盏小小的雾灯。'],
      ['请守灯人入座','你坐下时，每个人都翻开了自己的那一卷。阿页把尾巴绕到你手背上。','屋子终于有了读者，还少一块真正的招牌。'],
      ['今夜还开着门',post[Math.max(0,chosen-1)],'从此，书局的借阅簿上多了一行小字。要是晚了，就从水里认灯。']
    ];
    var page=pages[n];
    var content=eyebrow('尾声 · 第一个夜读客　'+(n+1)+' / 5')+title(page[0])+text(page[1],'rv-quote')+text(page[2]);
    if(n===3) content+=tail(names.slice(1).map(function (name,i) {return btn('name:'+(i+1),name,chosen===i+1?'rv-on':'');}).join(''));
    else content+=tail(cta(n===4?'lobby':'next',n===4?'点亮招牌 · '+names[chosen]:['给它开门','挤一挤，再让个座','坐下来','把门轻轻合上'][n]));
    return split('<div class="rv-home">'+room(r,false)+row('<span>月窗　炭炉　云帆　檐铃</span><b>'+names[chosen]+'</b>','rv-room-foot')+'</div>',plate(content,'rv-side'));
  }
  function popup(s,m,h) {
    var r=s.river,t=r.trip,i=m.index,b=books[i],v=r.records[i],mode=m.panel;
    if(!mode) return '';
    var head='', body='', foot=btn('dismiss','知道了');
    if(mode==='manual') {
      head='一桨会换一次潮';
      body=text('点相邻的水格移动。点远处再选「沿灯划过去」，遇到诗页、金线或词瓶会停。随时点「停桨」就能自己划。')+
        '<div class="rv-legend">'+[['1','两联诗','读完一、二，才能靠岸'],['T','渡口','可安静靠岸或迎战雾灵'],['H','涨闸','等涨潮再进'],['L','低桥','等落潮再进'],['>','急流','顺箭头多走一格'],['#','礁石','绕过去'],['*','金线','用于修屋、加固织纹'],['w','词瓶','练一个词，也能跳过']].map(function(a) {
          return row(art.token(a[0],true)+'<div><b>'+a[1]+'</b><span>'+a[2]+'</span></div>');
        }).join('')+'</div>'+text('打开「比一比桨数」，可以和过去的自己一起划。青色小船会沿着你收齐两联和金线时最短的航迹前进。','rv-mint')+
        text('方向键或 WASD 划船，空格候潮，Esc 停桨或回书局。纸船会留在原处。','rv-sub');
    } else if(mode==='weather') {
      head='把江上的风景留在窗外';
      body='<div class="rv-weathers">'+books.map(function (book,j) {
        var unlocked=!j||r.records[j].runs;
        return btn('sky:'+j,art.landscape(j)+'<span>'+(unlocked?book.weather:book.title+' · 未归架')+'</span>',j===r.weather?'rv-on':'',!unlocked);
      }).join('')+'</div>'+text('每寻回一卷诗，就能留下这一程的天色。','rv-sub');
    } else if(mode==='cat') {
      head='阿页的值夜簿';
      body=text(m.catLine,'rv-quote')+text('它把尾巴卷成了一枚问号。','rv-sub');
      var stamps=lending.count(r.loans);
      body+=text('借阅印 '+stamps+' / 12　'+(stamps<3?'收到三位客人的回笺后，能带阿页去长街散步。':'选好装扮，阿页会跟着你在夜班里散步。'),'rv-mint')+
        '<div class="rv-hats">'+lending.petNames.map(function(label,j) {
          return btn('pet:'+j,label+(stamps<3*j?' · '+(j*3)+' 印':''),j===r.loans.pet?'rv-on':'',stamps<3*j);
        }).join('')+'</div>';
      foot=row(btn('cat','再摸一下','rv-quiet')+cta('dismiss',r.loans.pet?'出门时一起走':'让它睡吧'),'rv-between');
    } else if(mode==='withdraw') {
      head='退出这一场雾灵战？';
      body=text('两联、金线和词瓶都会留在船上。可以在渡口选择安静靠岸，或从第一回合重新迎战。');
      foot=row(btn('dismiss','保留回合','rv-quiet')+cta('returnDock','结束战斗，回渡口'),'rv-between');
    } else if(mode==='abandon') {
      head='把这艘纸船留在江上？';
      body=text('还没归架的'+bookName(t.book)+'、本航捞起的金线与这局战斗都会离开。词本里已经写下的记录会留下。');
      foot=row(btn('discard','放弃本航','rv-danger')+cta('dismiss','留下这艘船'),'rv-between');
    } else if(mode==='wear') {
      var item=lib.gear[m.wear], old=h.wearing(item);
      head='换上'+item.name+'？';
      body=text((old?'「'+esc(old.name)+'」会放回装备柜。':'')+'现在的生命值不会超过换装后的上限。')+
        text(rules.gear(s,item).perk,'rv-mint')+text('进行中的战斗仍沿用入场时的牌组和数值。','rv-sub');
      foot=row(btn('dismiss','先放回柜中','rv-quiet')+cta('equip','确认换上'),'rv-between');
    } else if(mode==='replace' && t && t.phase==='loot') {
      head='换下原有的织纹？';
      body=text(lib.gear[t.book].name+' · 旧纹的加固不会转移。','rv-sub')+
        note('原有　'+rules.imprint(v.stitch)+'<br>换成　'+rules.imprint(rules.weave(t)[m.candidate]))+
        text('附页和已集齐的借阅印都会保留。','rv-mint');
      foot=row(btn('dismiss','再选一选','rv-quiet')+cta('replaceConfirm','换纹并归架'),'rv-between');
    } else if(mode==='temper') {
      head='把织纹加固一级？';
      body=text('消耗 '+rules.temperCost(v)+' 根金线，'+rules.imprint(v.stitch)+' → +'+(v.stitch.value+1)+'。')+text('重航若换了织纹，旧纹的加固不会转移。','rv-sub');
      foot=row(btn('dismiss','再想想','rv-quiet')+cta('strengthen','确认加固'),'rv-between');
    } else if(mode==='reminisce') {
      head=b.visitor+' 的回信';
      body=text(b.ask,'rv-quote')+(v.storms<v.runs?note('静泊　'+b.quiet):'')+(v.storms?note('破雾　'+b.storm):'')+text(b.after);
    }
    return '<div class="rv-curtain"><div class="rv-popup" role="dialog" aria-modal="true">'+eyebrow('夜航书局')+title(head)+body+foot+'</div></div>';
  }
  function render(s,m,h) {
    var r=s.river,t=r.trip,view=m.view,html='';
    m.hull=r.hull; m.foil=r.hull && r.records[r.hull-1].foil;
    var ui={btn:btn,cta:cta,row:row,title:title,text:text,eyebrow:eyebrow,badge:badge,tail:tail,split:split,plate:plate};
    if(view==='chart') html=chart(r,m);
    else if(view==='spirit') html=root.RiverFieldnotes.page(s,m,ui);
    else if(view==='album') html=root.RiverAlbum.panel(s,m,ui);
    else if(view==='loans') {ui.mayTrack=h.mayTrack();html=lending.panel(s,m,ui);}
    else if(view==='ticket') html=ticket(r,m,h);
    else if(view==='trip' && t) {
      if(t.phase==='sail') html=sail(t,m);
      else if(t.phase==='word') html=bottle(t,h);
      else if(t.phase==='harbor') html=harbor(t,m);
      else if(t.phase==='loot') html=loot(s,t);
      else if(t.phase==='read1' || t.phase==='read2') html=reading(t,m);
    } else if(view==='finish') html=finish(r,m,h);
    else if(view==='repair') html=repair(r,m);
    else if(view==='archive') html=archive(r,m);
    else if(view==='recite') html=recite(r,m);
    else if(view==='gear') html=cabinet(s,m,h);
    else if(view==='after') html=after(r,m);
    if(!html) html=library(r,m);
    var aboard=view==='trip', nav=aboard ? row(btn('lobby','系船回书局','rv-slim')+
      '<strong>'+bookName(t.book)+'</strong>'+badge(landing(t)),'rv-aboard'):
      row([['lobby','书局'],['loans',lending.deliveryCount(r.loans)?'借阅 ●':'借阅'],['archive','诗笺'],['repair','修缮'],['gear','遗物柜'],['spirit','雾灵'],['chart','航迹簿']].map(function(a) {
        return btn(a[0],a[1],(view===a[0] || (view==='recite'&&a[0]==='archive') || (view==='album'&&a[0]==='loans'))?'rv-tab rv-on':'rv-tab');
      }).join(''),'rv-nav');
    return '<section class="rv-screen" aria-label="夜航书局"><div class="rv-desk'+(m.panel?' rv-obscured':'')+'">'+
      '<header>'+btn('lobby','<em>舟</em><strong>'+names[r.name]+'</strong>','rv-brand')+nav+row('<span class="rv-money">金线 '+r.thread+'</span>'+
      btn('exit',h.exitLabel(),'rv-slim'),'rv-close')+'</header>'+
      '<div class="rv-inner">'+html+'</div>'+
      '<footer><span>'+h.bookmark()+'</span><i></i><span>'+(aboard?'不计时 · 每步都可以停下':'江上藏书　卷一至卷四')+'</span></footer></div>'+
      popup(s,m,h)+'</section>';
  }
  root.RiverViews = {
    render: render, riverGrid: riverGrid, replayGrid:replayGrid, replaySteps:replaySteps, navigator: navigator, landing: landing, names: names
  };
})(window);
