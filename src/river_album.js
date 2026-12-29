// 笺页从借阅簿直接排印。看册子不结算借阅，也不触碰正在进行的航程。
(function(root){
  'use strict';
  var lib=root.FOG_DATA.river, readers=lib.readers, books=lib.books, loans=root.RiverLending;
  var folds=[
    '四颗栗子、一对指印和一双筷子。孩子把它们排成一家人，在纸角围着一轮月亮吃饭。',
    '隔夜的雪化成三滴水。白伯拿伞接住两滴，把第三滴留给阿页种在春天里。',
    '纸鸢追上了船。船上有一张四方桌，滚到桌沿的鱼丸，正好被一把小勺接住。',
    '十二个小孔透出十二点光。老更少敲了一下梆子，说剩下的那一下，留给端汤来的孩子。'
  ];
  var gifts=[null,
    ['把灯借给晚归的人','芦叶擦过窗台。孩子拿两根细线把灯捆在了门上。','「下次换你晚归，我也认得你的脚步。」','孩子把门上的灯解下来。「给你留了一夜，刚好还有一点。」'],
    ['把清晨借给夜班的人','孩子用书托起熹微的天光。书缝里那条细金线，一直亮到你的手腕。','「快把手缩回袖口。早晨就藏好啦。」','你把手从袖口里抽出来，一线晨光顺着指缝，落进瓷碟。'],
    ['给猫留半页空白','阿页踩着印泥走过来。孩子数了又数，说最后这一页，只写了半句话。','「等它梦醒了，再看那半句往哪儿走。」','阿页接着昨夜的脚印往前走了三步。孩子笑出声来。「原来这句话，要念到明天。」']
  ];
  var sections=books.map(function(_,j) {
    var list=[];
    readers.forEach(function(x,i) {if(x.book===j) list.push(i);});
    return list;
  });
  function describe(s,i) {
    var q=readers[i], note=loans.note(s.river.loans,q), known=loans.openTo(s,i);
    return {q:q,person:known?loans.guest(i):'未署名',known:known,joined:note.read||note.out,record:note,
      location:root.FogBorrowerBook.place(q.anchor), mask:note.read};
  }
  function select(s,m,i) {
    var idx=Number.isInteger(i)&&readers[i]?i:loans.choose(s);
    m.index=readers[idx].book; m.albumReader=idx; m.view='album'; m.albumLast=false;
  }
  function gotoVolume(s,m,j) {
    var seats=sections[j];
    if(!seats) return;
    var idx=seats.find(function(i){return describe(s,i).record.ready;});
    if(idx==null) idx=seats.find(function(i){return describe(s,i).joined;});
    select(s,m,idx==null?seats[0]:idx);
  }
  function enter(s,m,idx) {
    if(Number.isInteger(idx) && readers[idx]) select(s,m,idx);
    else {
      var found=readers.findIndex(function(q){return loans.note(s.river.loans,q).read;});
      if(found<0) select(s,m,loans.choose(s));
      else gotoVolume(s,m,loans.pages(s.river.loans,m.index)?m.index:readers[found].book);
    }
  }
  var order=[].concat.apply([],sections);
  function flip(s,m,delta) {
    var next=m.albumLast?(delta>0?0:order.length-1):order.indexOf(m.albumReader)+delta;
    if(next<0 || next>=order.length) end(s,m);
    else select(s,m,order[next]);
  }
  function end(s,m) {
    m.albumLast=true;m.gift=s.river.loans.dedication || 1;
  }
  function actions(s,m,key,n) {
    if(m.view!=='album') return null;
    var desk=s.river.loans, full=loans.count(desk)===readers.length;
    if(key==='volume' && sections[n]) gotoVolume(s,m,n);
    else if(key==='press' && readers[n]) select(s,m,n);
    else if(key==='sheets') m.albumLast=false;
    else if(key==='flip' && (n===1 || n===-1)) flip(s,m,n);
    else if(key==='dedicate' && m.albumLast && full && gifts[n]) m.gift=n;
    else if(key==='signBook' && m.albumLast && full && gifts[m.gift] && desk.dedication!==m.gift) {
      desk.dedication=m.gift;
      return {save:true,sound:'legendary'};
    } else return null;
    return {sound:'turn'};
  }
  function paper(s,m,U) {
    var i=m.albumReader, j=m.index, a=describe(s,i), v=a.record, b=books[j], turn='loans:'+i;
    var picture=root.FogBorrowerBook.bookplate(a.q.anchor,a.known);
    function leaf(bit) {
      var done=a.mask&bit, home=bit===1, place=s.river.records[j], missing, call, hint;
      if(!a.known) {
        missing='还没见过这位写信人。去'+a.location+'问问，或从借阅台翻看寻人笺。';
        hint='待寻访'; call='查看寻人笺';
      } else if(!a.joined) {
        missing='这张纸还空着。客人寄来一封找书的信，先去听听里面的故事。';
        hint='待荐诗';call='读来信';
      } else if(v.out) {
        missing=v.ready?'借出的抄本已经送回来了。去借阅台拆开夹在书里的便条。':'抄本还在客人手里。完成一次夜航，或背完任一首已归架的诗，抄本就会送回来。';
        hint=v.ready?'有回笺':'借阅中'; call=v.ready?'去收回笺':'看借条';
      } else if(home) {
        missing='把手抄本借给'+a.person+'。等它跟着下一艘船回来，翻翻看，里面多了什么？';
        hint='尚未外借'; call='再借一次';
      } else {
        missing=place.repaired?'请'+a.person+'在'+b.styles[place.repaired-1]+'旁坐一会儿，听听故事的另一半。':'修好'+b.prop+'后，请'+a.person+'在店里慢慢读。';
        hint='尚未留店';call=place.repaired?'再借一次':'去修'+b.prop;
      }
      var key=!home && a.joined && !place.repaired && !v.out?'repair:'+j:turn;
      return '<article class="rv-sheet'+(done?'':' rv-unfilled')+'">'+
        U.row(U.eyebrow(home?'还书夹笺　/　借回家':'灯下小记　/　留店读')+'<i>'+(done?(home?'还':'留'):'待')+'</i>','rv-between')+
        '<div class="rv-vignette">'+(home?picture:root.RiverArt.landscape(j))+'</div>'+
        '<h3>'+(home?(a.known?a.q.title:'一张没落款的信'):a.joined?'《'+b.title+'》':b.place+'卷')+'</h3>'+
        U.text(done?(home?a.q.home:a.q.here):missing,'rv-sheet-copy')+
        '<footer>'+(done?U.eyebrow(a.person+'　·　'+a.location):U.row(U.eyebrow(hint)+U.btn(key,call,'rv-slim'),'rv-between'))+'</footer></article>';
    }
    return '<div class="rv-spread">'+leaf(1)+leaf(2)+'</div>';
  }
  function lastPage(s,m,U) {
    var r=s.river,desk=r.loans,total=loans.count(desk),unbound=readers.length-total, all=loans.pages(desk)===2*readers.length;
    var choice=gifts[m.gift], name=root.RiverViews.names[r.name], left,side;
    var light=unbound?0:m.gift;
    var art='<div class="rv-last-lit">'+root.RiverArt.postroom(r,light)+'</div>';
    if(unbound) {
      left=U.plate(U.eyebrow(name+'　·　合订册末页')+U.title('空着的椅子')+
        U.text('桌上有十二把小小的木夹。一位客人回信，孩子就往窗前夹一张纸。','rv-quote')+
        U.text('「等它们都亮起来，我再告诉你，这把椅子留给谁。」','rv-mint'),'rv-last-words');
      var idx=readers.findIndex(function(q){return loans.note(desk,q).ready && !loans.note(desk,q).read;});
      if(idx<0) idx=readers.findIndex(function(q,i){return !loans.note(desk,q).read && loans.openTo(s,i) && r.records[q.book].runs;});
      if(idx<0) idx=readers.findIndex(function(q,i){return !loans.note(desk,q).read && loans.openTo(s,i);});
      if(idx<0) idx=readers.findIndex(function(q){return !loans.note(desk,q).read;});
      var next=describe(s,idx);
      side=U.eyebrow('借阅印　'+total+' / 12')+U.title('第十三位读者')+
        U.text('还差 '+unbound+' 位客人的回信。每个人有一张回笺就好，借回家和留店读都算。')+
        U.note(next.known?next.person+'的来信　·　'+next.q.title:'寻人笺　·　'+next.location)+
        U.text('纸角的朱印留给两种读法都收齐的客人。','rv-sub')+
        U.tail(U.cta('loans:'+idx,next.record.ready?'去收回笺':next.known?'去看这封信':'翻开寻人笺')+U.btn('sheets','回到合订册','rv-quiet'));
    } else {
      left=U.plate(U.eyebrow(name+'　·　'+(all?'天亮了　/　二十四笺齐':'合订册末页'))+
        U.title('借阅人　·　今晚值夜的你')+
        U.text(choice[1],'rv-quote')+U.text(choice[2],'rv-mint'),'rv-last-words');
      side=U.eyebrow('借阅印　12 / 12')+U.title('第十三位读者')+
        U.text('孩子从书脊里抽出一张借书证。十二个人轮流写了一个字。')+
        U.note('今夜换我们守灯，请你读一本。')+
        U.text('把哪一句留在书的扉页？','rv-mint')+
        gifts.slice(1).map(function(x,k){return U.btn('dedicate:'+(k+1),x[0],m.gift===k+1?'rv-on':'');}).join('')+
        U.tail(U.cta('signBook',desk.dedication===m.gift?'已写在扉页':desk.dedication?'换下旧题笺':'写在扉页',desk.dedication===m.gift)+
          U.btn('sheets','回到合订册','rv-quiet'));
    }
    return U.split('<div class="rv-stack">'+art+left+'</div>',U.plate(side,'rv-side rv-colophon'));
  }
  function panel(s,m,U) {
    if(m.albumLast) return lastPage(s,m,U);
    var desk=s.river.loans,j=m.index,idx=m.albumReader,owned=loans.pages(desk,j);
    var tags=books.map(function(b,k){
      return U.btn('volume:'+k,b.place,j===k?'rv-on':'',false,b.title+' · '+loans.pages(desk,k)+' 张回笺');
    }).join('');
    var nav=sections[j].map(function(i){
      var d=describe(s,i), status=d.mask===3?'两笺齐':d.record.ready?'有回笺':d.record.out?'借阅中':d.mask?'一笺':'空页';
      return U.btn('press:'+i,'<span>'+U.eyebrow(d.known?d.person:d.location)+'<b>'+(d.known?d.q.title:'未署名的来信')+'</b></span><em>'+status+'</em>',
        'rv-volume '+(i===idx?'rv-on':''));
    }).join('');
    var foot=loans.count(desk)===readers.length;
    var right=U.row('<h3>回笺合订册</h3>'+U.badge(loans.pages(desk)+' / 24'),'rv-between')+
      U.row(tags,'rv-equal')+U.eyebrow(books[j].place+'卷　·　已收 '+owned+' / 6')+
      '<div class="rv-volumes">'+nav+'</div>'+
      U.text(owned===6?'折角　'+folds[j]:'六张纸页收齐后，折角里会显出孩子的批注。',owned===6?'rv-mint':'rv-sub')+
      U.tail(U.cta('inscription',foot?'读末页 · 第十三位读者':'看看窗前的灯　'+loans.count(desk)+' / 12')+
        U.row(U.btn('flip:-1','‹ 上页','rv-quiet')+U.btn('loans:'+idx,'去借阅台','rv-quiet')+U.btn('flip:1','下页 ›','rv-quiet'),'rv-between'));
    return U.split(paper(s,m,U),U.plate(right,'rv-side rv-address rv-album-nav'));
  }
  root.RiverAlbum={enter:enter,end:end,actions:actions,panel:panel,
    inscription:function(desk){return gifts[desk.dedication]?gifts[desk.dedication][0]:'';},
    dawn:function(desk){return gifts[desk.dedication]?gifts[desk.dedication][3]:'';}};
})(window);

