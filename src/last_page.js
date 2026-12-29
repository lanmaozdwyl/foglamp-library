// 蓝布绘本的最后一页。玩家选的那一笔永久印在该书签上。
(function (root) {
  'use strict';
  var choices = {
    lamp: {
      mark:'灯', title:'一盏小灯', caption:'给最晚回来的人。',
      line:'那盏灯太小了，照不到海面，刚好照得见钥匙孔。',
      kid:'「我给灯装了根长绳子，从被窝里也拉得着。这样娘回来，咱们谁都不用起床。」'
    },
    sail: {
      mark:'帆', title:'一面红帆', caption:'让船过来接一接我们。',
      line:'孩子把红帆的尖角往下折了折。风一来，帆上就鼓起一只口袋。',
      kid:'「带一本书就够了。回来的时候，要装一口袋别人讲给我们的故事。」'
    },
    seat: {
      mark:'凳', title:'一张长凳', caption:'给明天来借书的人。',
      line:'你画的凳子一直长到纸边。孩子找来一张旧报纸，糊在了绘本右边。',
      kid:'「再往那边画一点儿。有只猫昨天睡在地上，把胡子都睡弯了。」'
    }
  };
  var ink='#1a3745', honey='#f9d98c';
  function addition(choice) {
    if (choice==='lamp') return '<g transform="translate(446 191)"><path d="M6 97l-4-159M0-57l-47 2m46 26-31-24" stroke="#3a3330" stroke-width="7"/>'+
      '<path d="M-40-55v25" stroke="#5b342e" stroke-width="3"/><circle cx="-40" cy="-5" r="64" fill="url(#lpGlow)" class="lp-warm"/>'+
      '<path d="M-54-12h28l-3 30-11 6-10-6Z" fill="#ffce59" stroke="#4c3531" stroke-width="3"/>'+
      '<path d="M-62-11l22-20 22 20ZM-54 19h28l-14 11Z" fill="#8c3630" stroke="#3a2b26" stroke-width="2"/>'+
      '<path d="M-40-9l3 11 7 2-7 3-3 10-3-10-7-3 7-2Z" fill="#fffadb"/></g>';
    if (choice==='sail') return '<g class="lp-boat" transform="translate(351 168)"><path d="M-111 37q101 25 218-6l-26 38q-78 12-153-2Z" fill="#703a33" stroke="#1e3342" stroke-width="5"/>'+
      '<path d="M-88 50q96 19 174-3M-73 62q77 10 136-2" stroke="#d79859" stroke-width="3"/>'+
      '<path d="M-10 38v-156m-79 158 79-141L81 41" fill="none" stroke="#4a3130" stroke-width="4"/>'+
      '<path d="M-6-111Q97-74 81 33Q46 13-6 37Z" fill="#a94337" stroke="#71372a" stroke-width="3"/>'+
      '<path d="M6-94Q79-57 71 16Q52 7 7 22Z" fill="#dd6948" stroke="#edab68"/>'+
      '<path d="M-16-80L-79 27-16 8Z" fill="#f9e1a2" stroke="#a75a3c" stroke-width="2"/>'+
      '<path d="M-13-118l-34 8 34 6Z" fill="#245961"/><path d="M-101 71h62m7 6h108m-42 7h32" stroke="#fff0bf" stroke-width="3"/></g>';
    return '<g transform="translate(480 233)"><path d="M-64-26L-61 47M53-29L58 45" stroke="#382e2c" stroke-width="8"/>'+
      '<path d="M-78-25L68-30 69-2-77 2ZM-81 8L76 5 81 21-85 24Z" fill="#b8623e" stroke="#442f2a" stroke-width="4"/>'+
      '<path d="M-75-20l121-3M-76 13l136-3" stroke="#ecc385" stroke-width="3"/>'+
      '<path d="M21 4Q4-20 18-39L17-58 29-47 44-48 57-57 55-36Q66-14 54 4Z" fill="#27353e"/>'+
      '<path d="M32-37q3 5 6 0m6 0q3 5 6 0" stroke="#ffe3a3" stroke-width="2.5"/>'+
      '<path d="M24 0Q-25 17-24-7Q-24-16-15-16" fill="none" stroke="#27353e" stroke-width="10" stroke-linecap="round"/></g>';
  }
  function panorama(choice,s) {
    var waves='', seeds='', stamps='', i;
    for(i=0;i<51;i++){
      var x=7+(i*193)%640, y=189+(i*53)%130;
      waves+='<path d="M'+x+' '+y+'q9-3 20 0t'+(12+i%4*5)+' 0" fill="none" stroke="'+(i%4 ? '#a4d7c2' : '#ffe9a9')+'" stroke-opacity=".'+(i%6+2)+'"/>';
    }
    for(i=0;i<28;i++) {
      x=(i*173)%614+13; y=(i*79)%143+10;
      seeds+='<path transform="translate('+x+' '+y+') scale('+(i%4===0 ? .86 : .36)+')" d="M0-8L2-1 8 0 1 2 0 8-2 2-8 0-2-1Z" fill="#fff2bd" opacity=".76"/>';
    }
    for(i=0;i<7;i++) {
      x=44+i*71; y=224+Math.sin(i*.74)*20;
      stamps+='<g transform="translate('+x+' '+y.toFixed(1)+')"><circle r="23" fill="url(#lpGlow)"/><path d="M-6-10H6V3L0 7-6 3Z" fill="#ffdc81" stroke="#73462c"/><path d="M-8-10L0-16 8-10ZM-16 10H16M-8 16H8" stroke="#ffd687" fill="#663d3a" stroke-width="2"/></g>';
    }
    return '<svg viewBox="0 0 650 346" role="img" aria-label="第八码头和'+choices[choice].title+'" xmlns="http://www.w3.org/2000/svg">'+
      '<defs><linearGradient id="lpSky" x1="0%" x2="0%" y2="100%"><stop stop-color="#174557"/><stop offset=".44" stop-color="#c38172"/><stop offset="1" stop-color="#ffdb8c"/></linearGradient>'+
      '<linearGradient id="lpSea" x1="0%" x2="0%" y2="100%"><stop stop-color="#377583"/><stop offset="1" stop-color="#102f41"/></linearGradient>'+
      '<radialGradient id="lpGlow"><stop stop-color="#ffec98"/><stop offset="1" stop-color="#ffad43" stop-opacity="0"/></radialGradient></defs>'+
      '<rect width="650" height="188" fill="url(#lpSky)"/>'+seeds+
      '<circle cx="178" cy="148" r="61" fill="#ffe69d"/><circle cx="178" cy="148" r="110" fill="url(#lpGlow)"/>'+
      '<path d="M0 144Q62 126 95 153T185 171Q260 138 309 156T460 132Q590 60 650 82V192H0Z" fill="#4b6971"/>'+
      '<path d="M0 157Q40 144 71 158T177 179Q216 148 319 176T496 149Q587 77 650 114V192H0Z" fill="#275064"/>'+
      '<path d="M0 134L60 153 102 183H0M650 113L571 129 521 151 488 186H650Z" fill="'+ink+'"/>'+
      '<g transform="translate(567 124)"><path d="M-20 5L-10-51H9L21 5Z" fill="#efd9a4" stroke="#442c2f" stroke-width="2"/>'+
      '<path d="M-16-19L13-39 17-24-19-3Z" fill="#ae4a39"/><path d="M-16-52v-15L0-79 16-67v15Z" fill="#122f3e"/>'+
      '<circle cy="-60" r="27" fill="url(#lpGlow)"/><path d="M-10-63h20v6h-20Z" fill="#fff3ac"/></g>'+
      '<path d="M208 66q15-3 21 8 7-11 21-8m11-19q13 0 17 8 6-8 17-9m-28 44q10 0 15 7 6-7 14-7" fill="none" stroke="'+ink+'" stroke-width="3"/>'+
      '<rect y="183" width="650" height="163" fill="url(#lpSea)"/>'+waves+
      '<path d="M114 186h122m-108 7h89m-56 10h43m-64 6h31" stroke="'+honey+'" stroke-width="3"/>'+
      '<g class="lp-whale" stroke-linejoin="round"><path d="M30 293Q59 239 127 254L186 265 227 246 224 224 240 235 270 223 253 249 235 253 210 281 126 310 66 311Z" stroke="#e8d9a6" fill="#5a98a0" stroke-width="2.5"/>'+
      '<path d="M30 293L89 280 126 255 160 297 126 310 66 311Z" fill="#ffedc3"/>'+
      '<path d="M227 246L240 235 235 253 253 249M127 256L89 280 126 310M89 280L160 297 187 265M62 302L119 299M42 291Q52 295 61 287" fill="none" stroke="#224957" stroke-width="1.8"/>'+
      '<path d="M144 282l2 24 52 7-24-27Z" fill="#74a9a4" stroke="#ffeeba" stroke-width="2"/><circle cx="72" cy="276" r="4.1" fill="#163744"/>'+
      (s.cartChoice==='whale'?'<path d="M228 230l11 11 23-12-9 15-16 6Z" fill="#e7b172"/>':'')+'</g>'+
      '<g>'+stamps+'</g><path d="M315 279L650 266V301L315 307ZM348 302V346H369V302M516 300V346H539V300" fill="#644334" stroke="#302a2a" stroke-width="5"/>'+
      '<path d="M319 283L650 271M337 299L572 294M354 317v28M521 312v33" fill="none" stroke="#d29861" stroke-width="3"/>'+
      '<path d="M416 280v-4m44 1v-5m51 6v-7m58 6v-9" stroke="#342c32" stroke-width="3"/>'+
      addition(choice)+'<rect x="8" y="8" width="634" height="330" fill="none" stroke="#f3d59c" stroke-width="1.5" opacity=".66"/></svg>';
  }
  // 封底的近况取自当前书签。后补的委托会改变文字和插画，不再结算奖励。
  function news(s) {
    var done = {};
    root.FogErrands.list(s).forEach(function(task){ done[task.id] = task.done; });
    var f=s.flags;
    var kid={
      lamp:'小灯的拉绳垂在书脊外，成了书签。小手一拉，昨晚读到的地方就亮了。',
      sail:'红帆的口袋鼓了起来。里面多了一张字条。「这是我在路上听来的第一个故事。」',
      seat:'第二天，有人在长凳上添了一团很圆的铅笔灰。那只猫睡到第四天才肯醒。'
    }[f.lastPage];
    var dawn = [
      s.cartChoice==='whale'?'小鲸的尾巴旧了。孩子不肯换，指着那截存根上的字说，坐过还书车的鲸，得有车票。':
        '还书车每天清早都来摊边停一停。孩子照例往车上放一本书，给车轴上那只蜗牛当靠背。',
      done.eq_stall_family?'摊布底下挂着一排晾衣夹。孩子替每一位借书的人都写了一张存根，落款是他自己。':
        '摊主把椅子和铅笔都往外推了半尺。路过的人坐下来，给蓝皮书添了一行。',
      f.talk_painter==='spray'?'墨青在浪尖上留了一小块白。孩子冲着它吹一口气，另一边，娘也弯下了腰。':
        f.talk_painter==='shore'?'墨青给书里那扇门画了个脚垫。早上翻开，垫子上真有一对小小的湿脚印。':
        '墨青在摊上支起一块小木牌。「补书。可以只补一半。」',
      kid
    ];
    var stove=[
      '早班的人拿钥匙去叫守望者。他已经坐在灶台边，正从一只碗里往外挑葱。学徒愣了好一会儿，递过去一双筷子。',
      done.eq_lamp_apprentice?'窗外的第十三盏灯熄了。桥砖上留下一个圆圆的干地方，刚好够放两只鞋。':
        '修灯匠在门口抖了抖雨帽。铜管响了两短一长。这回，第三声从屋里响起来。',
      f.talk_lantern==='shade'?'凌霜跟街尾的大婶坐在一条板凳上。两人解了半天围巾，才腾出手端碗。':
        f.talk_lantern==='knock'?'凌霜用筷子敲了两下碗沿。街尾响了三下。好几桌客人都跟着敲起来。':
        '凌霜替大家盛汤，给最靠门的那个位置留了一碗。窗外有人正收起雨伞。',
      done.eq_binder_grandma?'祖母把碗上的布巾打了个活结。喝完汤的人把结解开，带回家的路多了一寸。':
        '桌上只剩下最后一只空碗。学徒把里面的阳光倒在了自己手心。'
    ];
    var harbor=[
      s.wharfFactionChoice==='both'?'第一班船还没靠岸，蓝章和红章已经一起按在了「入灯」旁边。两个大拇指印挤成了一粒紫葡萄。':
        s.wharfFactionChoice==='blue'?'账房给每一桶灯油都写了个去处。最后一行的字小得要用放大镜看。「送给那个夜里借我笔的人。」':
        s.wharfFactionChoice==='red'?'工头把红章盖在船票背面。码头上扛过油桶的人，可以坐这班船去海上看一回日出。':
        '渡船放下踏板。岸上的人都在让路，他们听说有一位在灯塔住了许多年的客人，今天要坐头班船。',
      done.eq_canal_kite?'鸢婆婆一松手，纸鸢就替船探好了出湾的路。旧提灯碰了三下水，算是告别。':
        '水道里亮起一串小小的涟漪。灯塔顶上，晾了一夜的手记翻了一页。',
      f.talk_clockmaker==='loop'?'船铃已经响了。溯针按住表里那段红线。等最后一双小布鞋踩上甲板，铃才响完。':
        f.talk_clockmaker==='hand'?'溯针掀开表盖。小狐狸沿着红线走到六点，停在一双刚刚踩上甲板的小布鞋旁。':
        '溯针替售票员扶住了船板。「不赶。」他说。每个上船的人都跟着慢了半步。',
      done.eq_old_librarian?'白伯托人把一张纸条带回借还台。「书好看。伞也好用。今天天晴，还给您。」':
        '头班船带走了十二本书。老馆员把借还台擦干净，在上面摆了一只敞着口的铅笔盒。'
    ];
    var pages = [
      {title:'第一位小馆员', time:'五点一刻', place:'长街的旧书摊', lines:dawn, quote:'「要借多久呢？我来写。」', done:done},
      {title:'不放葱的那一碗', time:'五点半', place:'修灯铺的灶台', lines:stove, quote:'「是你呀。汤还热着。」', done:done},
      {title:'赶得上的头班船', time:'六点整', place:'雾灯屿渡口', lines:harbor, quote:root.PierSong.count(s)===7?'汽笛停了，岸上响起七个熟悉的音。':'笃，笃。还书口又响了两下。', done:done}
    ];
    if (s.river && s.river.name) {
      var shop=root.RiverViews.names[s.river.name], count=root.RiverLending.count(s.river.loans);
      var weather=root.FOG_DATA.river.books[s.river.weather];
      var word=[null,'凭水里的月亮找座位，最里边一排也找得到。','谁推门，檐铃就跟谁说早。','阿页在招牌上留的半枚爪印，恰好点在最后一个字旁边。'];
      pages.push({
        title:'晨光也能借吗',time:'六点一刻',place:shop,room:true,
        lines:[
          '送完头班船，你从馆藏回廊穿过去。铺子还亮着，窗上留的是《'+weather.title+'》的'+weather.weather+'。'+word[s.river.name],
          s.river.loans.dedication?root.RiverAlbum.dawn(s.river.loans):
          count===12?'借阅簿上挤着十二枚印。最后一位读者小心避开阿页的尾巴，添了一张新借条。':
            count?'还书口里塞着一只纸船。你认得这种折法，那是前几天来借诗的客人教的。':
            '门前摞着四本刚抄完的小册子。孩子从书架后面探出半个脑袋，问能不能先借一样没写进书里的东西。',
          '借条上，书名那一栏是个圆。孩子把炉边的白瓷碟往窗下推了推，碟里接住了第一束太阳。'
        ], quote:'「借到明天早上。我会再还你一碟的。」'
      });
    }
    return pages;
  }
  function windowLight(s,i,done) {
    var sunX=[92,236,335][i],sunY=[163,127,87][i];
    var shore='<path d="M0 167l49-19 20 4 51-25 38 22 67 9 55-17 23 2 51-23 28 4 62-29 56 28v63H0Z" fill="#78908a"/>'+
      '<path d="M0 185V125l50 18 33 24 23-6 42 24M288 186l56-21 53-3 23-20 80-16v60" fill="#3e6472"/>'+
      '<path d="M389 160l5-54h17l7 54M390 105h25l-13-11Z" fill="#254859"/>'+
      '<path d="M397 110h10v10h-10zM395 131h15v8h-15z" fill="#ffd494"/>'+
      '<path d="M0 182h500v77H0Z" fill="#517c80"/>'+
      '<path d="M0 188h127m150 1h70m-9 14h106M42 219h75m88-9h32m40 17h63M36 202h38m8 0h9m255-9h42" fill="none" stroke="#bdd0b5" stroke-width="2"/>'+
      '<path d="M-27 185h54m-69 7h73m-56 8h75m-94 12h80m-58 13h48" transform="translate('+sunX+' 0)" fill="none" stroke="#fee6ac" stroke-width="3"/>'+
      '<path d="M91 100q9-4 14 4 4-10 14-9m130-26q10-1 13 6 3-7 11-7m-88 48q7-3 12 3 1-6 9-8" fill="none" stroke="#584d4b" stroke-width="2.2"/>';
    var base='<svg aria-hidden="true" viewBox="0 0 500 344" stroke-linejoin="round" stroke-linecap="round">'+
      '<defs><linearGradient id="amSky" x1="0" x2="0" y1="0" y2="1"><stop stop-color="'+['#5c838e','#92acaf','#87bdc5'][i]+'"/><stop offset=".46" stop-color="'+['#ffb587','#ffcf95','#ffedbb'][i]+'"/></linearGradient>'+
      '<linearGradient id="amWood" x1="0" x2=".28" y1="0" y2="1"><stop stop-color="#c98d53"/><stop offset="1" stop-color="#874437"/></linearGradient>'+
      '<radialGradient id="amGlow"><stop stop-color="#fffacd"/><stop offset=".45" stop-color="#ffdf91" stop-opacity=".54"/><stop offset="1" stop-color="#ffb759" stop-opacity="0"/></radialGradient></defs>'+
      '<path d="M0 0h500v344H0Z" fill="url(#amSky)"/><circle cx="'+sunX+'" cy="'+sunY+'" r="119" fill="url(#amGlow)"/>'+
      '<circle cx="'+sunX+'" cy="'+sunY+'" r="32" fill="#fff6c7"/>'+
      '<path d="M10 86h62l19 4h110M230 113h42l17-6h57m33-50h103M137 44h81" opacity=".6" fill="none" stroke="#ffefce" stroke-width="3"/>'+shore;
    var frame='<path d="M0 0h500v253h-43V118C403-2 98-2 43 118v135H0Z" fill="#1d3744"/>'+
      '<path d="M36 255V117C88-11 412-11 464 117v138M9 10h482v317H9Z" fill="none" stroke="#e1b376" stroke-width="2"/>'+
      '<path d="M46 250V120C98 3 401 3 454 120v130" fill="none" stroke="#704d40" stroke-width="6"/>'+
      '<path d="M29 108l-8-15-7 15 7 16zm457 0-7-15-8 15 8 16z" fill="#c8985d"/>'+
      '<path d="M0 238h500v106H0Z" fill="url(#amWood)" stroke="#583337" stroke-width="4"/>'+
      '<path d="M0 247h500M0 269h500M0 300h500M0 335h500" stroke="#623833" stroke-width="2"/>'+
      '<path d="M0 252h500M18 277h122m32 0h54m118 30h147m-431 6h124m58 8h90m108 0h31" stroke="#e1aa6b" stroke-width="2"/>';
    if (i===0) {
      var stamp=s.flags.lastPage==='lamp'?'M294 236h27l-6 22h-15ZM290 235l18-14 17 15M298 260h19':
        s.flags.lastPage==='sail'?'M282 254l49 1-11 10h-28ZM305 251l5-31 17 31ZM290 251l15-23-4 23Z':
        'M282 239h56v10h-56ZM291 249v13m39-13v13M284 225h52v8h-52Z';
      return base+frame+
        '<ellipse cx="245" cy="298" rx="211" ry="24" fill="#482e32" opacity=".53"/>'+
        '<path d="M33 267l39-71 178 11 168-13 48 74-2 31-183 11-20 10h-37l-18-10-171-10Z" fill="#173f59" stroke="#1c2c35" stroke-width="4"/>'+
        '<path d="M43 270l33-70 170 8 166-9 42 70v20l-185 13-24 8-23-8-178-12Z" fill="#dcb37e" stroke="#7b5439" stroke-width="3"/>'+
        '<path d="M46 278l181 14 17 9 22-10 188-15M44 284l180 12m44 0 181-14" stroke="#80543c" fill="none" stroke-width="2"/>'+
        '<path d="M44 274l29-87q77-9 171 21 81-29 167-21l43 87q-115-8-209 23-77-29-201-23Z" fill="#fff0c9" stroke="#915743" stroke-width="3"/>'+
        '<path d="M244 208v89M339 214l59-6m-52 16 49-5m-44 16 63-6m-57 17 34-3" stroke="#bd895b" stroke-width="3"/>'+
        '<path d="'+stamp+'" fill="#d18a46" stroke="#9c4334" stroke-width="3"/>'+
        '<path d="M75 249Q101 206 145 224l29 7 24-16-4-13 12 7 12-4-4 16-15 7-29 25-57 9Z" fill="'+(s.cartChoice==='whale'?'#75a1a8':'#3c6680')+'" stroke="#244050" stroke-width="3"/>'+
        '<path d="M77 249l38-1 30-24 25 29m-55-5-2 14m32-38 54 4" fill="none" stroke="#f1e3bb" stroke-width="2"/><circle cx="102" cy="238" r="3" fill="#1c4050"/>'+
        (s.cartChoice==='whale'?'<path d="M184 222l14-7-4-13 12 7 12-4-4 16-15 7Z" fill="#ecb763" stroke="#975239" stroke-width="2"/>':
          '<path d="M350 174q6 8 23 7l45 1-10 6h-60q-13-6-9-21t11 7Z" fill="#d89044" stroke="#643c32" stroke-width="2"/><circle cx="379" cy="166" r="18" fill="#ce6436" stroke="#633732" stroke-width="3"/><path d="M390 172q12-16-8-19t-15 17q2 10 15 5t-5-12M341 168l-6-11m12 11 4-12" stroke="#713b2d" stroke-width="2.4" fill="none"/><circle cx="335" cy="157" r="3" fill="#303c41"/><circle cx="351" cy="156" r="3" fill="#303c41"/>')+
        '<path d="M112 214q-2-13-14-13m16 10q4-11 15-9" fill="none" stroke="#448296" stroke-width="3"/>'+
        (done.eq_stall_family?'<g transform="translate(250 164) rotate(-9)"><path d="M-32 0h65v43h-65Z" fill="#f6db9d" stroke="#9f5136" stroke-width="2"/><path d="M-21 20h41m-38 8h22" stroke="#995239" stroke-width="3"/><path d="M-6-25H6v36H-6Z" fill="#9b4c31"/><circle cy="-4" r="4" fill="#f4cc82"/></g>':'')+'</svg>';
    }
    if (i===1) {
      function bowl(x,y,scale,onion) {
        return '<g transform="translate('+x+' '+y+') scale('+scale+')"><ellipse cy="10" rx="104" ry="19" fill="#402932" opacity=".56"/>'+
          '<path d="M-36-8h72V7q-36 12-72 0Z" fill="#305369" stroke="#283644" stroke-width="3"/>'+
          '<path d="M-92-73Q-79 1 0 0 79 1 92-73Z" fill="#f6e3b1" stroke="#293744" stroke-width="4"/>'+
          '<path d="M-81-51Q0-11 81-51l-9 14Q0-3-72-37Z" fill="#396781"/>'+
          '<path d="M-55-20q55 20 110 0" stroke="#396781" stroke-width="4" fill="none"/>'+
          '<ellipse cy="-73" rx="92" ry="22" fill="#f9e9bd" stroke="#293744" stroke-width="4"/>'+
          '<ellipse cy="-70" rx="81" ry="15" fill="#d59443" stroke="#b46135" stroke-width="2"/>'+
          '<path d="M-54-70q33-13 66 2t51-5M-34-63q20-5 38-1" stroke="#ffe6a5" stroke-width="4" fill="none"/>'+
          (onion?'<path d="M-42-71l9 3m13-10 7 2m45-7-4 7m16 5 9-2m-44 12 7-5" stroke="#466749" stroke-width="5"/>':'')+
          '<g class="lp-whale"><path d="M-27-99c-44-45 25-39-2-78M8-100c-26-24 23-39 4-62M39-95c-9-20 15-27 9-43" stroke="#fff8db" stroke-width="6" opacity=".8" fill="none"/></g></g>';
      }
      return base+frame+
        (done.eq_lamp_apprentice?'<path d="M115 45v54m-16 0h32l19 22H80Z" stroke="#4f392f" stroke-width="5" fill="#99462b"/><path d="M95 121h40l-8 35h-24Z" fill="#ffe0a7" stroke="#74412e" stroke-width="3"/>':'')+
        bowl(124,259,.75,true)+bowl(374,253,.7,true)+bowl(237,302,1,false)+
        '<path d="M354 307l116-108m-104 115 112-108" stroke="#422a28" stroke-width="7"/>'+
        '<path d="M355 306l115-107m-104 114 112-108" stroke="#dda665" stroke-width="2"/>'+
        (done.eq_binder_grandma?'<path d="M32 285l66-18 46 53-76 11Z" fill="#eed498" stroke="#704031" stroke-width="3"/><path d="M44 280l86 32M88 296q-30-40-26-14 1 11 26 14 37-24 25-3-5 8-25 3l-28 12" fill="none" stroke="#a14134" stroke-width="5"/>':'')+'</svg>';
    }
    var color=s.wharfFactionChoice==='blue'?'#224b75':s.wharfFactionChoice==='red'?'#a73330':'#664767';
    return base+
      '<g class="lp-whale"><path d="M65 190l41 5h196l81-19-47 44H116Z" fill="#563636" stroke="#28323b" stroke-width="4"/>'+
      '<path d="M97 204h226l36-11" fill="none" stroke="#edb459" stroke-width="4"/>'+
      '<path d="M141 194v-38h132v38M169 155v-23h65v23Z" fill="#f1d49a" stroke="#39474b" stroke-width="4"/>'+
      '<path d="M130 157h153m-123-25h86" stroke="#a24b32" stroke-width="7"/>'+
      '<path d="M155 173h12m11 0h12m11 0h12m11 0h12m11 0h12m-77-28h13m13 0h13" stroke="#366076" stroke-width="10"/>'+
      '<path d="M288 191V84m1 3-58 44m57-45 53 100" stroke="#34353a" stroke-width="3" fill="none"/>'+
      '<path d="M289 85l44 8-44 13Z" fill="#ae4535"/><path d="M109 221h206M217 229h134" stroke="#ffe3a6" stroke-width="3"/></g>'+
      (done.eq_canal_kite?'<path d="M105 191Q85 119 158 72" fill="none" stroke="#553b38" stroke-width="1.6"/><path d="M126 60l42-24 19 37-38 19Z" fill="#b44830" stroke="#653438" stroke-width="2"/><path d="M126 60l61 13m-19-37-19 56" stroke="#ffe3a3" stroke-width="2"/>':'')+
      frame+
      '<path d="M66 284l308-42 21 48-311 39Z" fill="#593431"/><g transform="rotate(-7 232 275)">'+
      '<path d="M75 243h315v61H75Z" fill="#ffdda1" stroke="#c57649" stroke-width="3"/>'+
      '<path d="M92 251h280v45H92Zm77 1v43" fill="none" stroke="#9d5d3b" stroke-width="1.6"/>'+
      '<text x="105" y="283" font-size="24" font-family="serif" font-weight="bold" fill="#653831">06:00</text>'+
      '<path d="M190 264h68m-68 10h84m-84 11h36" fill="none" stroke="#ad794c" stroke-width="3"/>'+
      (s.wharfFactionChoice==='both'?'<circle cx="308" cy="271" r="23" fill="none" stroke="#345977" stroke-width="5"/><circle cx="336" cy="271" r="23" fill="none" stroke="#b14535" stroke-width="5"/>':
        '<circle cx="321" cy="271" r="23" fill="none" stroke="'+color+'" stroke-width="4"/>')+
      '<path d="M312 273l10-11 9 11m-10-11v18" fill="none" stroke="'+color+'" stroke-width="3"/></g>'+
      '<path d="M413 266q55-46 74 7t-57 29q-37-14-9-39t57 3q12 27-18 29t-55 33" fill="none" stroke="#512f2e" stroke-width="11"/>'+
      '<path d="M413 266q55-46 74 7t-57 29q-37-14-9-39t57 3q12 27-18 29t-55 33" fill="none" stroke="#e2ab64" stroke-width="7" stroke-dasharray="3 4"/></svg>';
  }
  function morning(s,i) {
    var pages=news(s), p=pages[i], last=i===pages.length-1;
    function jump(index,caption,cls) {
      return '<button type="button" class="'+cls+'" data-act="morningPage" data-k="'+index+'">'+caption+'</button>';
    }
    return '<div class="backdrop nd-shade"><section class="nd-window lp-window lp-morning" role="dialog" aria-label="天亮以后">'+
      '<header><div><small>天亮以后　/　'+p.time+'　·　'+p.place+'</small><h2>'+p.title+'</h2></div>'+
      '<button type="button" class="nd-close" data-act="closeModal">翻回画页　×</button></header>'+
      '<div class="lp-book"><div class="lp-print">'+(p.room?root.RiverArt.room(s.river):windowLight(s,i,p.done))+'<p>'+p.quote+'</p></div>'+
      '<article class="scroll" aria-live="polite">'+p.lines.map(function(t){return '<p>'+t+'</p>';}).join('')+
      (last?'<div class="lp-sign">《小鲸与第八码头》　·　完</div>':'')+'</article></div>'+
      '<footer><small>蓝布绘本　/　封底　'+(i+1)+'　·　共 '+pages.length+' 页</small>'+
      (i?jump(i-1,'‹　上一页','btn'):'')+(last?
      '<button type="button" class="btn primary" data-act="morningEnd">合上绘本</button>':
      jump(i+1,'下一页　›','btn primary'))+'</footer></section></div>';
  }
  function allowed(s) { return !!(s.flags.pierLetterRead && s.night4Clear && s.trialBestWave>=8); }
  function valid(key) { return Object.prototype.hasOwnProperty.call(choices,key); }
  function render(s,pick) {
    var saved=valid(s.flags.lastPage);
    var key=saved ? s.flags.lastPage : (valid(pick)?pick:'lamp');
    var item=choices[key], name=root.NightDesk.names[s.signer];
    var right=saved ?
      '<blockquote>'+item.kid+'</blockquote><p>'+ (root.PierSong.count(s)===7?'八音盒响过一遍。靠着门框的小脑袋，低了七次。':'合上绘本，晒了一夜的白线已经干了。') +
        '</p><div class="lp-seal">'+item.mark+'</div><b>雾灯屿　·　天已亮</b>' :
      '<p>「灯、船，还有坐下来的地方。你想给第八码头添点什么？」</p>'+
      Object.keys(choices).map(function(k){
        return '<button type="button" class="lp-pick'+(k===key?' on':'')+'" data-act="pagePick" data-k="'+k+'"><i>'+choices[k].mark+'</i><span><b>'+choices[k].title+'</b><small>'+choices[k].caption+'</small></span></button>';
      }).join('');
    return '<div class="backdrop nd-shade"><section class="nd-window lp-window" role="dialog" aria-label="第八码头绘卷">'+
      '<header><div><small>小鲸与第七码头　/　'+(saved?'合著者　'+name+'与捧书的孩子':'还剩一处空白')+'</small><h2>第八码头</h2></div>'+
      '<button type="button" class="nd-close" data-act="closeModal">'+(saved?'合上绘本':'等会儿再画')+'　×</button></header>'+
      '<div class="lp-book"><div class="lp-print">'+panorama(key,s)+'<p>'+item.line+'</p></div><aside>'+right+'</aside></div>'+
      '<footer><small>'+(saved?'已在牌匣中收好传说卡「第八码头绘卷」。':'先试画，落款后这一页就会保存在当前书签里。')+'</small>'+
      (saved?'<button type="button" class="btn" data-act="openLastDeck">去牌匣编组</button><button type="button" class="btn primary" data-act="morningPage" data-k="0">翻到封底 · 天亮以后　›</button>':
        '<button type="button" class="btn primary" data-act="pageSign" data-k="'+key+'">画好'+item.title+'，签下'+name+'的名字</button>')+'</footer></section></div>';
  }
  root.PierPage={ valid:valid, allowed:allowed, render:render, morning:morning, count:function(s){return s.river && s.river.name?4:3;}, choices:choices };
})(window);
