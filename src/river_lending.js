// 每个人拿走的是手抄本。原卷留在诗笺里，航行和背诗都能让借出的书回来。
(function (root) {
  'use strict';
  var D=root.FOG_DATA, lib=D.river, readers=lib.readers, register=D.storyHooks.borrower_registry.entries;
  var people={}, sets=['头一批客人','住在附近的人','夜班旧识'];
  var petNames=['留在书局','素面铜牌','围一条红巾','系一枚青铃','戴馆长小帽'];
  register.forEach(function (person) {people[person.anchor]=person;});
  function empty() {return {out:false,ready:false,read:0};}
  function normalize(raw) {
    var out={notes:{},pet:0,dedication:0};
    if(!raw) return out;
    readers.forEach(function (req) {
      var v=raw.notes && raw.notes[req.anchor];
      if(!v) return;
      var read=[1,2,3].indexOf(v.read)>=0?v.read:0;
      out.notes[req.anchor]={read:read,out:!!v.out && !(read&1),ready:!!v.ready && !!v.out && !(read&1)};
    });
    if([1,2,3].indexOf(raw.dedication)>=0 && count(out)===readers.length) out.dedication=raw.dedication;
    if(Number.isInteger(raw.pet) && raw.pet>0 && raw.pet<=Math.floor(count(out)/3)) out.pet=raw.pet;
    return out;
  }
  function note(state,req) {return state.notes[req.anchor]||empty();}
  function count(state,book) {
    if(!state) return 0;
    return readers.reduce(function(sum,q){return sum+((book==null || book===q.book) && note(state,q).read ? 1 : 0);},0);
  }
  function pages(state,book) {
    return readers.reduce(function(sum,q) {
      if(book!=null && q.book!==book) return sum;
      var mask=note(state,q).read;
      return sum+(mask&1)+(mask>>1);
    },0);
  }
  function ready(state) {
    return readers.reduce(function(sum,q){return sum+(note(state,q).ready?1:0);},0);
  }
  function deliver(state) {
    var total=0;
    readers.forEach(function (q) {
      var n=note(state,q);
      if(n.out && !n.ready) {n.ready=true; total++;}
    });
    return total;
  }
  function openTo(s,n) {
    var q=readers[n];
    if(!q) return false;
    var r=s.river, v=note(r.loans,q);
    if(v.out || v.read || s.borrowersFound[q.anchor]) return true;
    if(n<4) return true;
    return n<8 && !!r.records[q.book].repaired;
  }
  function unlocked(s,i) {return count(s.river.loans,i)===3;}
  function card(s,i) {
    var c=lib.cards[i];
    return unlocked(s,i) ? Object.assign({},c,c.upgrade,{upgraded:true}) : c;
  }
  function choose(s) {
    var state=s.river.loans;
    var n=readers.findIndex(function(q){return note(state,q).ready;});
    if(n<0) n=readers.findIndex(function(q,i){return openTo(s,i) && s.river.records[q.book].runs && !note(state,q).read && !note(state,q).out;});
    if(n<0) n=readers.findIndex(function(q){return note(state,q).out;});
    if(n<0) n=readers.findIndex(function(q,i){return openTo(s,i) && !note(state,q).read;});
    return Math.max(n,0);
  }
  function indexFor(anchor) {return readers.findIndex(function(q){return q.anchor===anchor;});}
  function select(m,n) {
    m.reader=n; m.chosen=-1; m.lendMsg='';m.lendScene=''; m.readSide=0;
  }
  function enter(s,m,n) {
    m.view='loans';
    select(m,readers[n]?n:choose(s));
  }
  function settle(s,m,side) {
    var q=readers[m.reader], r=s.river, desk=r.loans, rec=note(desk,q);
    if(rec.read&side) return false;
    if(side===1 && (!rec.out || !rec.ready)) return false;
    if(side===2 && (m.chosen!==q.book || !r.records[q.book].repaired || rec.out)) return false;
    var first=!rec.read;
    rec.read|=side;rec.out=false;rec.ready=false;
    desk.notes[q.anchor]=rec;
    m.readSide=side;m.lendScene='received';m.lendMsg='';
    if(first) {
      r.thread++;
      var stamps=count(desk);
      m.lendMsg='新借阅印 · 金线 +1';
      if(stamps%3===0) m.lendMsg+='　阿页 · '+petNames[stamps/3];
      if(unlocked(s,q.book)) m.lendMsg+='　附页「'+card(s,q.book).name+'」';
    }
    if(pages(desk,q.book)===6) m.lendMsg+=(m.lendMsg?'　':'')+lib.books[q.book].place+'卷 · 折角里多了一行字';
    return true;
  }
  function act(s,m,a,n) {
    var i=m.reader, req=readers[i], desk=s.river.loans, v=req && note(desk,req);
    if(m.view!=='loans' || !req) return null;
    if(a==='readSeat' && readers[n]) {select(m,n); return {sound:'turn'};}
    if(a==='readerSet' && sets[n]) {select(m,n*4);return {sound:'turn'};}
    if(!openTo(s,i)) return null;
    if(a==='loanHint') {m.lendMsg=req.hint;return {sound:'click'};}
    if(a==='present' && lib.books[n] && !v.out) {
      m.chosen=n; m.lendMsg=n===req.book?'':('「'+['月影已经很近了。','这幅雪景真静。','这船走得好快。','我好像听到钟了。'][n]+'我找的那一处还在别的诗里。」');
      if(n===req.book && s.river.records[n].runs) {m.lendScene='accepted';m.lendMsg='';}
      else if(n===req.book) {m.lendScene='missing';}
      return {sound:n===req.book?'right':'turn'};
    }
    if(a==='lendOut' && m.lendScene==='accepted' && m.chosen===req.book && !v.out && !(v.read&1) && s.river.records[req.book].runs) {
      v.out=true;v.ready=false;desk.notes[req.anchor]=v;
      m.lendScene='';m.lendMsg='';return {save:true,sound:'turn'};
    }
    if(a==='lendHere' && m.lendScene==='accepted' && settle(s,m,2)) return {save:true,sound:'chime'};
    if(a==='collect' && settle(s,m,1)) return {save:true,sound:'chime'};
    if(a==='openNote' && (n===1 || n===2) && (v.read&n)) {
      m.lendScene='received';m.readSide=n;m.lendMsg='';return {sound:'turn'};
    }
    if(a==='readMore' && !v.out) {
      select(m,i);m.lendScene='accepted';m.chosen=req.book;return {sound:'turn'};
    }
    if(a==='nextReader') {
      var next=choose(s);
      if(next===i) next=(i+1)%readers.length;
      select(m,next);return {sound:'turn'};
    }
    return null;
  }
  function status(s,i) {
    if(!openTo(s,i)) return '待寻访';
    var v=note(s.river.loans,readers[i]);
    return v.ready?'有回笺':v.out?'借阅中':v.read===3?'两笺齐':v.read?'已读':'待荐诗';
  }
  function panel(s,m,U) {
    var r=s.river, i=m.reader, group=Math.floor(i/4), who=readers[i], person=people[who.anchor];
    var book=lib.books[who.book], rec=r.records[who.book], desk=r.loans,v=note(desk,who);
    var know=openTo(s,i), place=root.FogBorrowerBook.place(who.anchor);
    var b=U.btn,cta=U.cta, row=U.row, title=U.title, t=U.text, small=U.eyebrow;
    var list=sets.map(function (title,k) {
      var mail=readers.slice(k*4,k*4+4).some(function(req){return note(desk,req).ready;});
      return b('readerSet:'+k,(mail?'● ':'')+['一','二','三'][k],k===group?'rv-on':'');
    }).join('');
    var side=row('<h3>借阅簿</h3>'+U.badge('借阅印 '+count(desk)+' / 12'),'rv-between')+
      row(list,'rv-equal')+small(sets[group])+'<div class="rv-volumes">'+readers.slice(group*4,group*4+4).map(function(q,j) {
        var index=j+4*group, guest=people[q.anchor], open=openTo(s,index);
        return b('readSeat:'+index,'<span>'+small(open?guest.name.split(' · ')[0]:root.FogBorrowerBook.place(q.anchor))+'<b>'+(open?q.title:'未署名的来信')+'</b></span><em>'+status(s,index)+'</em>',
         'rv-volume '+(i===index?'rv-on':'')+(note(desk,q).ready?' rv-letter-ready':''));
      }).join('')+'</div>'+
      U.tail(t('每三枚印，阿页就多一种装扮。同一卷借给三位客人后，随装附页会永久进阶。','rv-sub')+
        row(b('cat',count(desk)>=3?'给阿页换装':'摸摸阿页','rv-quiet')+b('album:'+i,'合订册 '+pages(desk)+'/24','rv-slim'),'rv-between'));
    var picture=root.FogBorrowerBook.bookplate(who.anchor,know);
    var words=know?who.request:'这封信还缺最后一枚印。夜班时去「'+place+'」找这位借书人。'+(i<8?'修好书局里的'+book.prop+'也能等到来信。':'');
    var head=small(know?person.name+'　·　'+place:'寻人笺　·　'+place)+title(know?who.title:'一位还没到的客人')+t((know?'「':'')+words+(know?'」':''),'rv-quote');
    var lower='';
    if(!know) {
      lower=t('在夜班簿的借书人名录里，可以沿着线索找到街坊。来书局借诗不会替你点亮名录。','rv-sub')+
        row((i<8?b('repair:'+who.book,'去看'+book.prop):'')+(U.mayTrack?cta('trackReader','去'+place+'寻访'):b('lobby','回到书局')));
    } else if(m.lendScene==='received') {
      lower=small((m.readSide===1?'还书夹笺':'灯下小记')+'　·　《'+book.title+'》')+t(m.readSide===1?who.home:who.here,'rv-quote')+
        (m.lendMsg?t(m.lendMsg,'rv-mint'):'')+row(b('readSeat:'+i,'回到这封信')+(count(desk)===readers.length && !desk.dedication?cta('inscription','第十三位读者　›'):cta('nextReader','再看一位')),'rv-between');
    } else if(v.out) {
      lower=small('借出手抄本 · 《'+book.title+'》')+title(v.ready?'书送回来了':'给客人留一盏灯')+t(v.ready?'页间夹着一张新便条。第一次收到这位客人的回信，还能拿到一枚借阅印和一根金线。':'再走一趟夜航，或背完任意一首入藏的诗，借出去的抄本就会一起送回。','rv-sub')+
        (v.ready?cta('collect','拆开还书笺'):row(b('recall:'+who.book,'背一遍这首诗')+cta(r.trip?'resume':'ticket:'+who.book,r.trip?'继续夜航':'去夜航')));
    } else if(m.lendScene==='missing') {
      lower=title('找到了，是《'+book.title+'》')+t('可惜架上只剩封面。去'+book.place+'收回两联诗，再回来把这本书交给客人。','rv-sub')+
        row(b('archive:'+who.book,'先看原诗')+cta(r.trip?'resume':'ticket:'+who.book,r.trip?'先走完本航':'折船去'+book.place));
    } else if(m.lendScene==='accepted') {
      lower=small('《'+book.title+'》　'+person.name.split(' · ')[0]+' 想多读一会儿')+
        t('带走抄本，下次航行或背完一首诗后再收信。'+(rec.repaired?'也可以坐在'+book.styles[rec.repaired-1]+'旁边，当场听一个故事。':'把'+book.prop+'修好，还能请客人坐下读。'))+
        row(b('lendOut','借回家', '',!!(v.read&1))+
          (rec.repaired?cta('lendHere','留店读',!!(v.read&2)):b('repair:'+who.book,'去修'+book.prop)))+
        t('每人首次回笺得一枚印和一根金线。另一种读法也有故事。','rv-sub');
    } else if(v.read) {
      lower=small('《'+book.title+'》 · 已收借阅印')+title(v.read===3?'两段故事都在这里':'另一种读法会怎样？')+
        row((v.read&1?b('openNote:1','读还书笺'):'')+(v.read&2?b('openNote:2','读灯下小记'):'')+(v.read!==3?cta('readMore','再借一次'):''));
    } else {
      lower=row(small('给这位客人挑一卷诗')+b('loanHint','再听一句','rv-quiet'),'rv-between')+
        '<div class="rv-suggest">'+lib.books.map(function(q,j) {
          return b('present:'+j,'<b>'+q.title+'</b><span>'+(r.records[j].runs?'架上有书':'待归架')+'</span>',m.chosen===j?'rv-on':'');
        }).join('')+'</div>'+t(m.lendMsg || '原卷一直留在馆里，借走的是你写下来的抄本。','rv-mint');
    }
    return U.split('<div class="rv-loan-slip">'+row('<div>'+head+'</div><div class="rv-signet">'+picture+'</div>','rv-letterhead')+
      '<div class="rv-librarian">'+lower+'</div></div>',U.plate(side,'rv-side rv-work rv-address'));
  }
  root.RiverLending={
    normalize:normalize, count:count, pages:pages, note:note, openTo:openTo,
    guest:function(i){return people[readers[i].anchor].name.split(' · ')[0];}, deliveryCount:ready, deliver:deliver, unlocked:unlocked, card:card, choose:choose, enter:enter,
    act:act, panel:panel, indexFor:indexFor, petNames:petNames, status:status
  };
})(window);
