// 一座小戏台留在长街。街坊回信从该书签的委托与票根推导，两者先完成哪边都可以。
(function(root) {
  'use strict';
  var jobs=['eq_stall_family','eq_lamp_apprentice','eq_binder_grandma','eq_wharf_faction'];
  var R=root.FogTheatreRules, books=root.FogPlays.acts;
  var replies=[
    {title:'请把大字留给我',text:[
      '守灯人，我终于会写自己的姓了。摊主让我把它写在伞上，免得散场的时候拿错。',
      '我先写在左边，右边空了一大片。娘说，正好，她还没写呢。',
      '她的字比我的小。有一滴水落在里面，把两个人的笔画接到一起了。'],mark:'信封上，两个姓共用了一把伞。'},
    {title:'桥砖量过了',text:[
      '十三盏灯我都点过一遍。走到桥下时，戏台的铜管正好响到第十三声。',
      '有人把试衣的镜子搬到桥面上了。你猜怎么着？桥砖被照得雪白，过路的人一低头，都要理一理帽檐。',
      '我拿余料做了个小罩子，托风给你送过去。可别给它戴太低。'],mark:'信纸的角上铆着一粒小小的铜星。'},
    {title:'多出来的一寸',text:[
      '你走以后，祖母叫我把绳结拆了。我好容易才系对，没舍得动。',
      '晚上有个人摸着带尾来借火，手冻得连火柴也划不着。祖母叫我拉开活结，把他的两只袖口系到一块儿。',
      '原来有些带子得拆过，才晓得留这一寸够不够。'],mark:'她用记号笔给你画了个一拉就开的结。'},
    {title:'催也不催的船',text:[
      '船在栈桥边多等了一会儿。收戏的人把蓝布从头传到尾，一个人上船，一双手就空出来。',
      '等最后一双手也上了船，我才发现忘了一位。猫坐在岸上，嘴里咬着你那张票。',
      '我重新架好跳板。它走得真慢，连水都让开了一点。'],mark:'船票的背面印着一对沾了水的爪印。'}
  ];
  function mail(s,a,list) {
    var q=(list||root.FogErrands.list(s)).find(function(v){return v.id===jobs[a];});
    if(!q)return null;
    var full=R.fullAct(s.theatre,a),ready=full && q.done;
    return {act:a,q:q,full:full,ready:ready,unread:ready && !(s.theatre.post & (1<<a)),letter:replies[a],from:books[a].voice};
  }
  function inbox(s) {
    var list=root.FogErrands.list(s);
    return books.map(function(_,a){return mail(s,a,list);}).filter(function(m){return m && m.unread;});
  }
  function note(s,m) {
    var l=m.letter;
    var ending=s.wharfFactionChoice;
    var last=m.act!==3?l.mark:ending==='red'?'红章工头在船票背面按了一枚印。下面多出一行歪歪的小字，写着「猫算半位」。':
      ending==='blue'?'蓝章账房认真地添了一行。乘客一只，船钱半条鱼，已经结清。':
      ending==='both'?'两枚章挨在了一起。账房记下了船，工头把猫的脚印也拓了下来。':l.mark;
    return '<div class="sh-row sh-letter-head"><div class="sh-coin">'+root.FogShadowArt.seal(m.act,true)+
      '</div><div><small>'+m.from+'　寄自'+books[m.act].place+'</small><h3>'+l.title+'</h3></div></div>'+
      l.text.map(function(line){return '<p class="sh-quote">'+line+'</p>';}).join('')+
      '<p class="sh-whisper">'+last+'</p>';
  }
  function sideFor(s,q) {
    var a=jobs.indexOf(q.id);
    return a>=0?mail(s,a,[q]):null;
  }
  // 第一次盖印时，在续借条左页夹入孩子画的路线。到还书车后恢复原书封。
  function fold(s,action) {
    var q=mail(s,0).q;
    var art='<svg viewBox="0 0 330 120" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round">'+
      '<path d="M19 111H309M6 104Q95 90 151 103T329 102" stroke-width="1.5" opacity=".6"/>'+
      '<path d="M23 57H86V99H23ZM14 57L25 34H81L94 57ZM21 58Q24 73 34 58Q45 72 54 58Q66 73 76 58Q86 72 92 58M29 79H51M29 84H51M29 89H52M58 71H77V97M39 34L34 54M50 36V53M64 34L69 53"/>'+
      '<path d="M112 95L112 60H138L133 69H117M116 60L124 50L133 59M113 86H139M126 69V79M162 96V42H201V99M154 43L182 20L208 43ZM179 21V9M169 82H193M174 98V86H189V98"/>'+
      '<circle cx="181" cy="60" r="11"/><path d="M181 52V61L188 65M224 82L241 68L257 80H303V91H229Z" />'+
      '<path d="M242 79V58H308L297 80M248 63H303M252 71H297M237 65L226 49H214" stroke="#9ed8d1"/>'+
      '<circle cx="247" cy="92" r="8"/><circle cx="289" cy="92" r="8"/>'+
      '<path stroke-dasharray="4 7" d="M73 21Q110 4 147 26M214 25Q251 1 280 36"/><path d="M276 21L280 36L265 32M131 25L147 26L139 15"/>'+
      '<path d="M273 3L277 12L285 15L276 18L273 27L269 17L261 15L270 11M19 8V23M12 15H26" stroke-width="1.6"/></svg>';
    return '<div class="nd-cloth sh-fold"><small>摊主借给你的灯车票</small>'+art+
      '<h2>蓝白条纹的还书车</h2><p>「你看，穿过灯架巷，绕过钟楼。那辆车的铃铛是我挂的。」</p>'+
      action('firstRoute','搭灯车去旧书长廊　›','cart','sh-lift-ticket')+
      (!q.done?action('firstRoute',(q.stage?'接着帮摊主　·　':'街坊委托　·　')+q.label,'stall','sh-fold-side'):'')+
      action('shadowOpen','在摊边试演　·　'+root.NightDesk.names[s.signer],'signed','sh-fold-side')+'</div>';
  }
  function sceneState(s) {
    var d=s.theatre,act=d.trim-1,waiting=inbox(s);
    return {trim:d.trim,fringe:act>=0 && R.tally(d,act).gold===3,ending:d.ending,waiting:waiting.length,
      done:R.tally(d).done,quiet:s.reduceMotion};
  }
  var paths=Object.create(null);
  function paint(c,x,y,z,t,view) {
    var line='#302033',gold='#f1c379',shine='#fff3bf',wood='#935440',shade='#4c2c35';
    var fabric=['#305b77','#c1773e','#9d3e37','#256561','#70506f'][view.trim];
    var dark=['#233652','#732f27','#652939','#23404a','#3f304a'][view.trim];
    if(view.quiet)t=0;
    function path(d,fill,b,w) {
      var p=paths[d]||(paths[d]=new Path2D(d));
      if(fill){c.fillStyle=fill;c.fill(p);}
      if(b){c.strokeStyle=b;c.lineWidth=w||2.5;c.stroke(p);}
    }
    function dot(xx,yy,w,h,f,b) {
      c.fillStyle=f;c.beginPath();c.ellipse(xx,yy,w,h,0,0,Math.PI*2);c.fill();
      if(b){c.strokeStyle=b;c.lineWidth=2;c.stroke();}
    }
    function light(xx,yy,r,fill) {
      var g=c.createRadialGradient(xx,yy,0,xx,yy,r);
      g.addColorStop(0,fill);g.addColorStop(1,'#ffbd4500');c.fillStyle=g;c.fillRect(xx-r,yy-r,2*r,2*r);
    }
    function mirror(fn) {for(var i=-1;i<=1;i+=2){c.save();c.scale(i,1);fn(i);c.restore();}}
    c.save();c.translate(x,y);c.scale(z*.93,z*.93);c.lineJoin='round';c.lineCap='round';
    dot(0,0,115,12,'#0d17257a');
    light(0,-101,163,'#ffb24d66');
    path('M-88-183H88V-15H-88Z',wood,line,4);
    path('M-78-173H78V-53H-78Z',dark,line);
    var screen=c.createLinearGradient(0,-166,0,-54);
    screen.addColorStop(0,['#d6ab73','#bc7550','#ed9451','#669898','#986684'][view.trim]);
    screen.addColorStop(.76,['#ffe7a0','#ffc983','#ffd291','#dcf2d9','#ffe299'][view.trim]);
    screen.addColorStop(1,'#df9159');
    c.fillStyle=screen;c.fillRect(-75,-166,150,106);
    dot(15,-116,28,28,'#fff6c59c');
    if(view.trim===2){
      path('M-61-84Q0-128 61-84V-67Q0-109-61-67Z','#964435');
      for(var i=-2;i<=2;i++)dot(i*21,-111+Math.abs(i)*6,4,6,shine,wood);
    } else if(view.trim===3) {
      path('M-57-71L-29-130L-1-86L19-112L55-70Z','#52807c');
      path('M-42-103L-29-130L-14-106L-25-110L-27-105L-34-115Z',shine);
    } else if(view.trim===4) {
      path('M-60-73L-38-85L-24-73H66V-65H-61Z','#995952');
      path('M4-85V-129L36-90H7M-4-84L-35-89L-20-78H28L39-87Z','#955346',shade,1.8);
    } else if(view.trim===1) {
      path('M14-127L9-117M41-135L37-126M36-110L30-100M-43-113L-48-103M-24-128L-31-116',null,'#f9e4a2',2);
    }
    path('M-75-65V-75Q-45-87 4-71Q53-82 75-69V-61H-75Z',shade);
    // 小演员提着灯，另一根线牵着纸蛾。两边的线各自固定在檐下。
    var wing=Math.sin(t*3.4);
    c.save();c.translate(-13,-74);c.rotate(.05*Math.sin(t*2.2));
    path('M-4-35L-10-94M15-27L21-93',null,'#5d312c85',1.5);
    dot(-6,-33,10,11,line);
    path('M-19-36Q-18-58-4-46L4-37H10L2-33M-10-29Q3-26 9-15L13-3H-31Q-20-8-22-22ZM-18-25L16-21L20-29L24-24L19-16H7L-9-15Z',line);
    dot(-2,-33,1.5,1.5,shine);dot(21,-10,6,8,gold,line);
    light(21,-10,17,'#fffbafa1');c.restore();
    c.save();c.translate(28,-113+4*wing);c.rotate(wing*.3);
    mirror(function(){c.save();c.scale(.78+wing*.22,1);path('M0 0Q9-19 19-9L16 1L11 4L10 9Q4 13 0 0',line);c.restore();});
    c.restore();
    mirror(function(){
      path('M71-177H89V-3H75ZM71-17H97V-1H71Z',wood,line);
      path('M79-167V-18M87-140V-108M86-94V-32',null,gold,2);
      path('M74-166H14Q27-135 57-113Q38-85 39-57H78Z',fabric,line,2.5);
      path('M44-159Q51-130 62-114L54-63M64-157Q61-139 69-114L66-60',null,dark,4);
      path('M51-111L75-119L75-108L54-104Z',gold,shade,1.5);
      dot(54,-104,4,4,shine);path('M54-100L51-87M53-100L58-87',null,gold,2);
    });
    path('M-103-181Q-73-182-48-197L0-212L49-197Q72-182 103-181L94-166H-94Z',dark,line,4);
    path('M-100-179Q-35-183 0-208Q45-181 99-179M-97-171H96',null,gold,3);
    path('M-92-166H92V-146Q72-129 49-150Q16-133 0-146Q-22-130-49-150Q-70-130-92-146Z',fabric,line);
    path('M-89-149Q-68-136-49-156Q-20-138 0-152Q21-138 49-156Q68-136 89-149',null,gold,2);
    if(view.fringe) {
      c.strokeStyle=gold;c.lineWidth=2;
      for(var j=-10;j<=10;j++){
        var fy=-148+Math.abs(Math.sin(j*.55))*8;
        c.beginPath();c.moveTo(j*8,fy);c.lineTo(j*8+Math.sin(t*2+j*.6)*2,fy+11);c.stroke();
      }
    }
    dot(0,-178,18,18,shade,gold);
    path('M-12-178L0-182L12-178V-168L0-172L-12-168Z',gold);
    path('M0-181V-171',null,line,1.4);
    path('M-98-66H98V-53H-98ZM-97-21H97V-10H-97Z',wood,line);
    path('M-93-61H93M-87-17H88',null,gold,2.3);
    path('M-72-52H72V-22H-72Z',dark,line);
    for(var k=0;k<12;k++)dot(-61+k*11,-38,3.4,4,k<view.done?shine:'#241d2b',k<view.done?gold:null);
    if(view.ending===1){
      path('M62-41L99-4Q101 6 92-1',null,shade,4);
      path('M38-27Q41-75 84-64L92-59Q94-58 78-54L72-42L59-39L54-31Z','#bb4132',line,3);
      path('M42-32L62-59L58-40M63-59L73-43',null,gold,1.8);
    } else if(view.ending===2) {
      light(-92,-70,64,'#ffd362ab');
      path('M-90-104V-84M-108-85H-74V-79H-108ZM-104-79L-100-51H-82L-78-79Z',gold,line);
      dot(-91,-64,6,10,shine);
    } else if(view.ending===3) {
      path('M41-22H93V-13H41ZM46-12L44 1H52L55-12M81-12L83 2H91L88-12',wood,line,3);
      path('M44-20H90M49-6H54',null,gold,2);
    }
    if(view.waiting) {
      c.save();c.translate(-79,-54+Math.sin(t*2.5)*4);c.rotate(-.19);
      light(0,0,49,'#faac4185');path('M-22-14H22V14H-22Z',shine,shade,2);
      path('M-22-14L0 2L22-14M-22 14L-6 0M22 14L6 0',null,wood,2);dot(0,1,5,5,'#be452b');c.restore();
    }
    c.restore();
  }
  root.FogShadowBooth={mail:mail,sideFor:sideFor,inbox:inbox,note:note,fold:fold,sceneState:sceneState,paint:paint};
})(window);
