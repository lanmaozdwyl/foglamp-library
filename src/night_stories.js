// 过场的镜头和台词只有一个来源。夜班簿重读只传入镜头，绝不执行剧情回调。
(function (root) {
  'use strict';
  var names = root.NightDesk.names;
  function line(who, text, face, expr) { return { speaker: who, text: text, face: face || '', expr: expr || 0 }; }
  function nar(text) { return line('旁白', text); }
  function child(text, expr) { return line('捧书的孩子', '「' + text + '」', 'kid', expr); }
  function shot(title, bg, scene, lines, cta) {
    return { title: title, bg: bg, scene: scene, zoom: 1.045, lines: lines, cta: cta };
  }
  function prologue(data) {
    var b = data.night1.prologue_shots;
    return [
      shot('关门以后', 'return_slot', 'drop_book', [
        line('老馆员', '「' + b[0].lines[0].text + '」', 'lampmaker'),
        nar('还书口从里面锁了。\n笃，笃。一本蓝布皮的绘本落在你脚边，书脊上还沾着雨。')
      ], '把灯放低些'),
      shot('中间的位置', 'hall_night', 'trio_hall', [
        line('凌霜', b[1].lines[0].text, 'lantern'),
        line('墨青', b[1].lines[1].text, 'painter'),
        line('溯针', b[1].lines[2].text, 'clockmaker'),
        line('老馆员', b[1].lines[3].text, 'lampmaker', 1)
      ], '接过钥匙')
    ];
  }
  function street(s, data) {
    var b = data.night1.prologue_shots, friend = s.hero === 'painter' ? 'clockmaker' : 'painter';
    return [
      shot('一块干燥的青石砖', 'night', 'step_aside', [
        line(names[friend], '「' + b[2].lines[0].text + ' 」\n两个人各让了半步，正好给你空出一块没淋雨的青石砖。', friend)
      ], '走到两人中间'),
      shot('摊布下的小灯', 'night', 'child_slip', [
        child(b[3].lines[0].text, 1),
        child(b[3].lines[1].text)
      ], '去旧书摊')
    ];
  }
  function firstReturn(s) {
    var viaWhale = s.cartChoice === 'whale';
    var first = viaWhale ? [
      nar('近闸落下来之前，你把蓝皮书揣进怀里。等你跑回摊上，小鲸已经先到了。'),
      child('它的尾巴少了半截。你看，我拿你的存根折了一截，这下能游直了。', 3)
    ] : [
      nar('空车在摊边等着。蓝皮书摊在孩子膝头，压住了他半条被子。'),
      child('我翻得够慢了。你再不回来，我就只能讲封底了。', 3)
    ];
    var ending = [child('小鲸游呀游，游到第七码头……')];
    if (s.noteRead) {
      ending.push(nar('他在纸上画了一道格外长的浪。末梢那一钩，和书架上母亲的笔迹一模一样。'));
      ending.push(child('这一道画长一点，娘就能多听一会儿。', 1));
    } else {
      ending.push(nar('里屋传来一声很轻的哈欠。孩子把铅笔翻过来，用橡皮一点一点擦长了码头。'));
    }
    if (s.paperPierWatched) ending.push(child('原来它可以不游。只要等在这儿，七盏灯就来接它了。', 3));
    return [
      shot(viaWhale ? '先回来的纸鲸' : '封底以前', 'night', 'child_slip', first, '坐下来听'),
      shot('再借一晚', 'hidden_vault_pier', 'paper_pier', ending, '等他把这一页讲完'),
      shot('三枚针孔', 'counter_note', 'receipt_holes', [
        nar('孩子把回执放在灯前，三个小孔漏出星光。远处传来两声短响，又拖出一声长的。'),
        line('修灯匠', '「还不回去，要被徒弟抓个正着啦。要是路过余烬桥，就照这个拍子敲门。」', 'lampmaker', 1)
      ], '收好折星披风')
    ];
  }
  function paperPier() {
    return [shot('小鲸搁浅的地方', 'hidden_vault_pier', 'paper_pier', [
      nar('蓝色纸签刚一拉开，小鲸就停在纸浪中央。七盏小灯一盏接一盏，驮着整座码头朝它漂来。'),
      line('绘本的最后一行', '「小鲸游累了。今天，换码头来接它。」')
    ], '把纸签夹好')];
  }
  function second(s) {
    var who = names[s.signer];
    return [
      shot('门内的长音', 'workshop_interior', 'knock', [
        nar('你敲了两声。门里有人接上了第三声，长长的，和昨晚一模一样。'),
        line('修灯匠学徒', '「头一回来吧？名字写这儿就行。」', 'apprentice'),
        nar('他把登记簿递给' + who + '。刚擦干的那一行里，一点墨都没留下。')
      ], '把笔轻轻放下'),
      shot('暖灯下的纸条', 'night', 'child_slip', [
        child('这儿不能坐，我给一个人留了位置。', 1),
        nar('灯座下压着一张字条。孩子看看你，又看看上面那行歪歪扭扭的字。'),
        child('我也不知道是谁。反正说好了，留给讲故事的人。')
      ], '把灯往里挪一寸'),
      shot('多出来的一根', 'bookbinder_night3', '', [
        line('装订铺孙女', '「祖母，今天不是只来了两个客人吗？怎么又量了三根带子？」', 'granddaughter'),
        line('装订铺祖母', '「那根没写名字的，也给我留好。」', 'grandmother')
      ], '去看第三根带子')
    ];
  }
  function former(data) {
    var a = data.night3.acts[2].post_battle_lines;
    return [shot('灯底的末页', 'clock_back_former', 'receipt_holes', [
      nar(a[0].text), nar(a[1].text),
      line('上一任守灯人', '「我把三家的名字抄成一行，省了很多事。后来墨一洇，谁也认不出谁了。」', 'former_keeper'),
      line('上一任守灯人', '「这回，烦你挨家走一趟。听到他们怎么叫你，就把纸留在那里。」', 'former_keeper', 1)
    ], '拆下三联签收纸')];
  }
  function reunion(s) {
    return [
      shot('三户的记号', 'dawn', 'child_slip', [
        nar('一双鞋、两短一长的油印、一截带尾。三张纸拼在一起，刚好是一条铺着青石的街。'),
        child('你怎么才回来？我都编到第八码头了。', 3),
        line(names[s.signer], '「那你给我讲讲，从第七到第八，得走多久？」', s.signer, 1)
      ], '往旁边挪半步'),
      shot('中间的位置', 'dawn', 'reunion_dawn', [
        nar('帽檐还在滴雨的人站了进来。借书卡的姓名栏依然空着。\n四个人的影子落在同一块干燥的青石砖上。'),
        child('一步呀。有人给你让个地方就到了。', 3)
      ], '把位置留给他')
    ];
  }
  function lighthouse(s) {
    return [
      shot('第三道影子', 'night', 'tower_beam', [
        nar('灯罩里的三张脸分开了。提灯的、俯身修表的，还有一个一直背着身，正替过路人扶门。'),
        line('灯塔守望者', s.flags.askedName ? '「你刚才问我叫什么。借书卡翻过来，念背面的字。」' : '「把灯举高一点，帮我看看卡片背面。」', 'former_keeper'),
        line('姓名栏背面', '「今晚，我替全城的人借。」')
      ], '接过那本薄书'),
      shot('轮到他歇一歇', 'hidden_vault_pier', 'paper_pier', [
        line('灯塔守望者', '「《留灯的人》……替我还了它吧。就放在你们够得到的地方。」', 'former_keeper', 1),
        line(names[s.signer], '「借还台最矮的那层。孩子踮一踮脚就行。」', s.signer),
        line('灯塔守望者', '「潮退之后，第八码头见。」', 'former_keeper', 1)
      ], '接过这一班灯')
    ];
  }
  function library(s, data) {
    var stories = [
      ['first', '中间的位置', 'hall_night', s.onboardingDone, function () { return prologue(data).concat(street(s, data)); }],
      ['cart', s.cartChoice === 'whale' ? '先回来的纸鲸' : '封底以前', 'night', s.night1Clears, function () { return firstReturn(s); }],
      ['paper', '七盏灯往水里走', 'hidden_vault_pier', s.paperPierWatched, paperPier],
      ['guest', '第一次来的客人', 'workshop_interior', s.night2Cleared, function () { return second(s); }],
      ['former', '灯底的末页', 'clock_back_former', s.formerCleared, function () { return former(data); }],
      ['reunion', '让码头来接你', 'dawn', s.hiddenEndingDone, function () { return reunion(s); }],
      ['watch', '留灯的人', 'bridge_night', s.night4Clear, function () { return lighthouse(s); }],
      ['letter', '第七码头', 'return_slot', s.flags.pierLetterRead, function () { return root.FogBorrowerBook.epilogue(names[s.signer]); }]
    ];
    return stories.map(function (m) { return { id: m[0], title: m[1], art: m[2], ready: !!m[3], shots: m[4] }; });
  }
  var littleThings = {
    hall_compass:'盘边还有一根细针，指的不是北。你把借书卡移到左手，它也跟着偏向左边。',
    hall_slot:'伞尖下面的铜盘快满了。老馆员拿白粉笔在盘边写了三个字：明天晴。',
    hallannex_ledger:'第一页上只有一行小学生写的字。「我今天来借一把伞。下回要是出太阳，我能还一顶帽子吗？」',
    hallannex_cart:'两个轮子一大一小，车推起来有点跛。贴在扶手上的纸条说，推慢点，车里有些故事还没睡醒。',
    street_terrace_lamp:'灯座朝街的一面刻着「当心台阶」。另一面刻着「回来也是」。',
    street_east_lamprack:'每只罩子都凹了一小块。修灯匠用锤柄挨个敲过，偏偏这只破得最厉害的，声音最圆。',
    street_east_sign:'往右上走是装订铺。招牌的背面画了一根穿过针眼的细线，一直垂到河边的石阶上。',
    street_east_wash:'石阶上铺着刚洗过的灯纱。你认出一只小得不够做灯罩的，拿起来才发现是双袜子。',
    street_east_pier:'桩子上拴了两条绳子。一条通往桥下，一条系着一只空罐头。你往罐头里喊了一声，桥面上有人笑了。',
    plaza_board:'夜航通告：今夜船晚到一个钟头。请接船的人进来坐，别把窗台上那只猫当作空位。',
    plaza_shadow:'大钟照在水洼里，走得比头顶那座慢半拍。鞋尖一踢，两根分针就合到了一起。',
    corridormid_lamp:'七盏灯在微微摇晃。你等到它们摆向同一边，地上忽然多出一副鲸鱼的肋骨。',
    corridormid_ladder:'梯档上缠着一条蓝围巾，毛线头钩住半张借书证。修缮牌上补了一句「够不着的书请告诉我」。',
    corridordeep_mark:'一串提灯磨出来的小坑，从门槛一直走到桌边。最末那个最深，像有人在那里等过很久。',
    corridordeep_burn:'白蜡滴成一座小小的塔。有人趁蜡还热，把一颗豌豆摁在最顶上，充作塔灯。',
    vaultgallery_bridge:'浮桥由一册册合着的书搭成。踩到第十七册，脚下就有一整群鸥鸟振翅。',
    vaultgallery_mirror:'水里的灯正退回桥头。你试着往后走两步，恰好跟自己的影子碰了个面。',
    vaultgallery_wick:'灯芯在桥心歇脚。白天它是一小截棉线，到了夜里，就拖得动一整座码头。',
    vaultpier_rope:'你把浸在水里的缆绳拉上来。绳头打着松松的活结，另一头，原来拴着扉页。',
    binder_ribbons:'最短的是小孩子量手腕用的。最长的那根要绕过整条街，祖母仍嫌它少了一寸。',
    binder_stub:'匣子里每一张存根都缺了左下角。孙女把剪下的三角纸穿成了一串船旗。',
    attic_loom:'梭子停在半路，正好能看见纬线里夹着一根白头发。织了一辈子带子的人，也把自己织了进去。',
    attic_photo:'三个人都望着镜头。镜面橱柜里还映着一顶帽子，帽子底下的人正踮着脚按快门。',
    clockback_dial:'秒针从背面看果然是倒着走的。你用手指沿着针尖走了一圈，还是回到了同一个刻度。',
    bridge_posts:'灯柱烫手，底下却蜷着一只结了霜的纸蛾。你给它挪出一小块没有风的地方。',
    bridge_keystone:'「潮起灯不灭。」刻字的人刻完就去扶栏杆了，留下一枚带泥的手印。',
    bridgeunder_marks:'三道水线旁边也有三道身高线。最后一次，那个孩子终于高过了洪水。',
    bridgeunder_shrine:'石龛里搁着一双干袜子，边上是个空袋。「穿走吧。下次路过，替我带一双来。」',
    workshop_soup:'一碗多葱，一碗没葱。勺柄上还刻着一把小小的汤勺，留给路过的人尝咸淡。',
    river_reeds:'你折下一截空心的苇秆。最嫩的那段留在泥里。明年这里还会长出一排哨子。',
    river_sandals:'草鞋上的泥印一深一浅，像有人背着谁走了很远。两只鞋底都补过一圈细麻绳。',
    river_kite:'纸鹭的脚上拴着钓线。河风一来，它就从草尖提起两只湿漉漉的红脚丫。',
    culvert_mouth:'铁栅上挂了一把钥匙，开的是河对面一间屋子。河水把门牌号磨成了一块亮斑。',
    culvert_moss:'贴着青苔，有人用指头写了很长一行。你沿着念下去，才知道这儿的水路通往藻痕水道。',
    culvert_board:'「潮退时走，水涨时等。」木牌背后有人画了条更小的船，旁边写着「实在赶时间就喊我」。',
    path_renewal:'薄纸被山风吹得贴上了岩石。灯光从背后透出来，一行小字朝山门那头拐了个弯。',
    path_lamppost:'你数了数，隔七步就是一盏。走到第八盏的时候，这七步忽然小了些，像换成了孩子的步子。',
    gate_stone:'门额上长着一小片苔，留下五指宽的空白。站在这里的人都曾伸手摸过它。',
    shrine_stele:'「借一晚，还一世。」碑脚用小刀偷偷补了半句：「要是还不完，欢迎续借。」',
    stair_lamps:'每绕一圈就多一盏灯照着你。数到十二，你在扶手上看见一滴尚未干透的雨。',
    wharf_maze:'夜班工把成摞的箱子推成一条不漏风的巷子。巷底一张小桌，四只饭盒，全都冒着热气。',
    wharf_bollard:'桩上刻着出船的时辰，回来的时辰却记在旁边的饭铺墙上。',
    loft_hook:'钩尖缠了一层旧布，底下是半张提货单。有人怕它刮破工人刚发的新外套。',
    loft_blue:'蓝漆信匣边上压着一块吸墨纸。账房说，他有时候也读不清自己写的字，只好从背面认。',
    loft_red:'工头的工牌上夹着一个纸包。里面是给收工最晚的人留的两块姜糖。',
    trial_wave4:'第四道刻痕远比其他的深。退到这里的人把手掌抵在墙上，等自己的呼吸追上潮水。',
    trial_niche:'八只灯碗对应八次潮水。每站稳一次，墙上便记住一盏，不论你哪一夜回来。',
    trial_end:'最后一只灯碗透着白光。凑近了才发觉，那是回廊另一头的晨曦。',
    canal_buoy:'航标上缠着鲜亮的青藻。船家把系绳留长了一寸，好让它在水里摇一摇头。',
    canal_boxes:'箱子上整整齐齐码着一捆旧书。书页间挤出一串气泡，句号比逗号大一些。',
    canal_pier:'木桩有一小块磨得光亮，正好搁手。停船的人一定在这里认认真真地伸过懒腰。',
    grotto_curtain:'藻帘被水托着，像一头还没梳好的长发。你把它分到两边，水里多出一条路。',
    grotto_echo:'滴答、滴答。隔了很久，气穴里应了一声长长的答。工坊的铜管一直通到这里。',
    grotto_lamp:'水底的灯没有生锈。前任拿半片贝壳补了灯罩，里面还留着一粒干燥的盐。'
  };
  function inspect(anchor,s) {
    if(anchor==='lm_hall_compass' && s.signed) return '指针偏向你的口袋。续借条边缘的铜粉，一点一点，在针尖上拼出旧书长廊的形状。';
    if(anchor==='lm_hall_slot' && s.night4Clear) return '木板后面有纸张翻动的声音。黄铜把手底下，一枚空信封只等收齐十二枚书签。';
    if(anchor==='lm_workshop_soup' && s.finalDeliveries.workshop) return '灶台上多出一只碗。粗瓷碗底写着你的名字，连最后一笔的钩都没落下。';
    if(anchor==='lm_grotto_lamp' && s.night4Clear) return '贝壳灯罩里亮起一点天光。灯柄上刻着的字，现在你不用凑近也能念出来。';
    if(anchor==='lm_trial_end' && s.trialBestWave>=8) return '第八只灯碗里盛了一小汪天光。你捧起它，水面上浮出旧书摊那块蓝白条纹的布。';
    if(anchor==='lm_corridormid_lamp' && s.paperPierWatched) return '你刚一闭眼，七盏灯就在海面上排成了一行，往那头打瞌睡的小鲸游去。';
    if(anchor==='lm_binder_ribbons' && s.ribbonEvidenceFound) return '那根织带已经系到你手上。空着的钉子上，祖母挂了一圈给猫玩的毛线。';
    return littleThings[anchor.replace(/^lm_/,'')] || '';
  }
  root.NightStories = { inspect:inspect, prologue: prologue, street: street, firstReturn: firstReturn, second: second, paperPier: paperPier,
    former: former, reunion: reunion, lighthouse: lighthouse, library: library };
})(window);
