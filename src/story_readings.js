// 信笺是原有词条的第二种语境。题号、复习间隔、学派都沿用同一本词本。
(function(root){
  'use strict';
  function h(t){return String(t == null?'':t).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');}
  var books = root.FOG_DATA.readings;
  var terms = Object.create(null);
  var tiers = ['L1','L2','L3'], labels=['日常','进阶','挑战'];
  var numerals = ['一','二','三','四'];
  root.FOG_DATA.english.questions.forEach(function(q){terms[q.tier+'/'+q.word]=q;});
  function unlocked(s,n) {
    return !![false,s.night1Clears,s.night2Cleared,s.formerCleared,s.night4Clear][n];
  }
  function build(n,tier) {
    var book=books[n-1];
    if (!book || tiers.indexOf(tier)<0) return null;
    var rows=book[tier].map(function(row){
      var term=terms[tier+'/'+row[0]];
      if (!term) return null;
      var options=[row[0],row[2],row[3]];
      for(var i=options.length-1;i>0;i--) {
        var j=Math.floor(Math.random()*(i+1)),tmp=options[j];
        options[j]=options[i]; options[i]=tmp;
      }
      return {id:term.id,word:term.word,phonetic:term.phonetic,meaning:term.meaning_zh,body:row[1],
        options:options,answer_index:options.indexOf(row[0]),translation:row[4],reason:row[5]};
    });
    if (rows.some(function(r){return !r;})) return null;
    return {book:book,tier:tier,n:n,rows:rows};
  }
  function button(action,k,label,cls,disabled){
    return '<button type="button" class="'+cls+'" data-act="'+action+'" data-k="'+h(k)+'"'+(disabled?' disabled':'')+'>'+label+'</button>';
  }
  function stamp(n) {
    var paths=[
      'M10 49Q18 24 43 31L62 35 73 25 71 16 78 20 88 16 82 28 76 30 67 44 38 56 19 54Z M13 49L30 46 43 31 56 49M30 46L38 56M25 40h1M34 26q-2-8-10-8m12 8q2-6 8-6M20 63q7-4 14 0t14 0 14 0 14 0',
      'M17 39Q22 63 48 63T79 39ZM28 36Q47 29 68 36M37 68h22M31 24q4-5 0-9m12 11q4-5 0-9m13 10q4-6 0-10M55 39L81 14M62 39L85 17',
      'M48 25Q33 14 15 20V59Q32 53 48 65Q62 54 81 59V20Q63 14 48 25V65M22 30l15 3M22 38l11 2M57 32l15-3M57 39l9-2M64 19v29l6-5 6 4V19',
      'M30 63L36 33H60L67 63M32 43l30 8M34 32h28M37 30V21L48 13 59 21V30M47 22v8M14 18l17 6M65 24l17-6M13 33l18-5M65 28l17 5M15 68q8-6 16 0t16 0 16 0 16 0'
    ];
    return '<svg class="fr-stamp" aria-hidden="true" viewBox="0 0 96 82"><g fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">'+
      '<rect x="4" y="4" width="88" height="74" rx="10"/><rect x="9" y="9" width="78" height="64" stroke-width="1" rx="6" stroke-dasharray="3 3"/>'+
      '<path d="'+paths[n-1]+'"/></g></svg>';
  }
  function archive(s) {
    return '<div class="fr-tickets">'+books.map(function(b,i){
      var n=i+1,open=unlocked(s,n);
      return button('readLetter',n,stamp(n)+'<span><small>第'+numerals[i]+'夜　/　信笺</small><b>'+
        (open?b.title:'尚未拆封')+'</b></span>','fr-ticket',!open);
    }).join('')+'</div>';
  }
  function photo(reading) {
    var img=document.getElementById('img_'+reading.book.art);
    return '<div class="fr-image">'+(img?'<img src="'+img.src+'" alt="">':'')+stamp(reading.n)+'</div>';
  }
  function sentence(row,answer) {
    return h(row.body).replace('___','<b lang="en">'+h(answer||'_____')+'</b>');
  }
  function tabs(tier) {
    return tiers.map(function(k,i){ return button('readTier',k,labels[i],'nd-choice'+(tier===k?' on':'')); }).join('');
  }
  function libraryPage(s,read,showZh) {
    var book=read.book;
    return '<div class="backdrop nd-shade"><section class="nd-window fr-window" role="dialog" aria-label="重读信笺">'+
      '<header><div><small>第'+numerals[read.n-1]+'夜　/　'+book.from+'</small><h2>'+book.title+'</h2></div>'+
      '<div class="row">'+tabs(read.tier)+button('readBack','','回到回忆　×','nd-close')+'</div></header>'+
      '<div class="fr-spread"><aside>'+photo(read)+'<p>'+book.lead+'</p><p>'+book.end+'</p></aside>'+
      '<article class="fr-paper scroll">'+read.rows.map(function(r) {
        return '<p lang="en">'+sentence(r,r.word)+'</p>'+(showZh?'<div>'+h(r.translation)+'</div>':'');
      }).join('')+'<div class="fr-signed">—— '+book.signed+'</div></article></div>'+
      '<footer><small>重读可以换一种难度。补字会记进词本，故事进度保持原样。</small>'+
      button('readTranslate','',showZh?'收起译文':'看中文译文','btn')+button('readAgain','','亲手补上三个词','btn primary')+'</footer></section></div>';
  }
  function render(ex) {
    var reading=ex.reading,book=reading.book,rows=reading.rows,idx=ex.idx,row=rows[idx],solved=ex.checked;
    var last=idx===rows.length-1, right=ex.sel===row.answer_index;
    var selected=solved?row.word:row.options[ex.sel];
    var previous=rows.slice(0,idx).map(function(q){return '<p lang="en">'+sentence(q,q.word)+'</p>';}).join('');
    var opts=row.options.map(function(o,i){
      var cls=solved?(i===row.answer_index?' right':i===ex.sel?' wrong':''):(ex.sel===i?' on':'');
      return button('examPick',i,'<i>'+(solved && i===row.answer_index?'✓':(solved && i===ex.sel?'×':'ABC'[i]))+'</i><span lang="en">'+h(o)+'</span>','fr-option'+cls,solved);
    }).join('');
    var feedback=solved?'<div class="fr-answer"><b>'+h(row.word)+'</b>　'+h(row.phonetic)+'　'+h(row.meaning)+
      '<p>'+h(row.translation)+'</p><small>'+h(row.reason)+'</small></div>':
      '<div class="fr-answer">'+(ex.hint?'<p>'+h(row.translation)+'</p>':'')+
      button('readHint','',ex.hint?'收起中文提示':'看一眼中文提示','nd-line')+'</div>';
    var note=solved ? (right?'这行墨已经干了。':'这个词已夹进错题本。看看补好的句子，再继续读。') :
      '选一个词试读。确认后会补全这一句，读错也能继续。';
    var act=solved ? button('examNext','',last?(ex.mode==='main'?'把信夹进夜班簿':'把信放回原处'):'再读一行　›','btn primary') :
      button('examConfirm','','把这个词写上去','btn primary',ex.sel<0);
    return '<div class="backdrop nd-shade"><section class="nd-window fr-window" role="dialog" aria-label="信笺补字">'+
      '<header><div><small>第'+numerals[reading.n-1]+'夜　/　'+book.from+'</small><h2>'+book.title+'</h2></div>'+
      '<div class="row"><small>'+labels[tiers.indexOf(reading.tier)]+'　·　第 '+(idx+1)+' 行 / '+rows.length+'</small>'+
      (ex.mode==='slip'?button('examExit','','收起信笺','nd-close'):
        (ex.canPause?button('pauseLetter','','夹好，回扉页','nd-close'):''))+'</div></header>'+
      '<div class="fr-spread"><aside>'+photo(reading)+'<div class="fr-print scroll">'+(previous||'<p>'+book.lead+'</p>')+
      (solved&&last?'<small>'+book.end+'</small>':'')+'</div></aside>'+
      '<article class="fr-paper scroll"><div class="fr-sentence" lang="en" aria-live="polite">'+sentence(row,selected)+'</div>'+
      '<div class="fr-options">'+opts+'</div>'+feedback+'</article></div><footer><small>'+note+'</small>'+act+'</footer></section></div>';
  }
  root.FogReadings={build:build,unlocked:unlocked,archive:archive,libraryPage:libraryPage,render:render};
})(window);
