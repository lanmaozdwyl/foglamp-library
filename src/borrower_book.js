/* 《雾灯图书馆》借书人名录。名、书、原话和页序以 story_hooks 为准。 */
(function (root) {
  'use strict';

  // 按地标装订。即使玩家从末页开始找，故事也能各自读完。
  var pages = {
    lm_hall_borrower: {
      place: '借还台', title: '第二只伞柄', sketch: 'umbrella',
      way: '从夜班大厅的还书口出发，沿主道向右，经过黄铜罗盘和老馆员。',
      near: '越过值夜台灯，在通往馆藏回廊的出口前找。伞在左边，名录在右边。',
      story: [
        '小客人要我在伞柄底下添个矮钩。他娘一手拿书，一手撑伞，念到第七码头，腾不出手来牵他。',
        '试伞那天，娘俩一人握一个钩。走出三步，他把小手往上挪了挪。刚好，能碰着娘的小指头。'
      ]
    },
    lm_hallannex_borrower: {
      place: '馆藏回廊', title: '图上四颗栗子', sketch: 'tower',
      way: '借还台右边连着馆藏回廊。沿书架一直走，找到馆藏英文书架。',
      near: '英文书架和老馆员的名录第一页之间，还有一处笔迹。走到双轮还书车就走过了。',
      story: [
        '去画第七码头，海风掀了三回纸。背后伸来一只手，拿四颗热栗子替我压住图角。等我勾好塔尖，人走了。',
        '收摊才发现，四颗都剥好了。如今谁问起图上四块浅浅的油印，我就说，那是守灯人请我吃的四座小岛。'
      ]
    },
    lm_street_borrower: {
      place: '长街西段', title: '碗底那一颗', sketch: 'bowl',
      way: '从馆藏回廊往右到旧书摊。留在长街地面，沿着摊布和灯柱向右走。',
      near: '找修灯匠身边的雾灯架。再往右走一段，在去长街东段之前停下，不用登露台。',
      story: [
        '第七码头的鱼丸，十二颗一碗。我爹每回数到十一就拍桌子。嗬，船上有贼！替我举灯的小丫头立刻捂住嘴。',
        '爹从碗底捞出最大那颗，放进她勺里。今年爹不出船了。小丫头接过勺子，冲着刚上船的弟弟数到十一。'
      ]
    },
    lm_street_east_borrower: {
      place: '灯架巷', title: '一个喷嚏的油', sketch: 'bottle',
      way: '从长街西段向右进灯架巷。沿主道走，过下坡口时继续直行。',
      near: '在挂成一排的旧灯罩右边、上栈道的楼梯左边找。见到巷口木牌就下楼来。',
      story: [
        '我量过，讲一遍第七码头，灯油正好烧到瓶腰的红线。唯独小鲸打喷嚏那段，师父笑完，总要我倒回去再讲一遍。',
        '今早添油，红线下头多了道细细的墨线。旁边是师父记账的蝇头小字，工工整整写着「另备喷嚏一个」。'
      ]
    },
    lm_plaza_borrower: {
      place: '钟楼前庭', title: '小师傅的夜宵', sketch: 'clapper',
      way: '穿过灯架巷，沿主道一直向右进钟楼前庭。经过告示栏和前庭灯柱。',
      near: '大钟投影落在前庭中央。走到钟影右侧、门廊铜铃的左边，别急着进长廊。',
      story: [
        '第七码头卖馄饨的婆婆嫌我梆子响。她孙女好容易哄睡，我一打更，小人儿就爬起来说，该起来包馄饨了。',
        '昨晚我拿棉布裹着梆子过她家。三更送来的夜宵里，浮着一只指甲盖大的元宝。唉，又把小师傅吵醒了。'
      ]
    },
    lm_corridormid_borrower: {
      place: '中庭夹层', title: '我坐这班', sketch: 'timetable',
      way: '从钟楼前庭进旧书长廊。沿前段的主道走到底，进中庭，认准那串七盏悬灯。',
      near: '经过值夜烛和鲸骨穹顶，往右找修缮中的书梯。名录就在穹顶与书梯之间。',
      story: [
        '抄第七码头的潮表，娘总嫌时辰写得小。我蘸饱了墨，把字写得比铜钱还大，她照旧凑到灯下看半天。',
        '这回我在末班船旁边添了四个小字「我坐这班」。娘隔着饭桌就瞧清了，问我明早的蛋要煎一面还是两面。'
      ]
    },
    lm_binder_borrower: {
      place: '装订铺面', title: '小鲸的手印', sketch: 'whale',
      way: '在长街东段登上灯架巷栈道，顺着巷口木牌向右进街尾装订铺。',
      near: '从祖孙身边走过，经过三根织带架和续借条存根匣。再向右找，留在铺面这层。',
      story: [
        '孩子来立约。他念到第七码头，娘就得闭眼。娘睡着，小鲸也能歇工。临到画押他犯了难。小鲸没手呀。',
        '我照书里的样子折了只鲸。孩子把它放进脸盆，又小心捧出来，往纸上一搁。好大一枚湿漉漉的手印！'
      ]
    },
    lm_bridgeunder_borrower: {
      place: '桥洞河滩', title: '寄住的房客', sketch: 'sock',
      way: '从余烬桥面一直向右，顺坡下到桥洞河滩。经过马灯后留在滩涂主道。',
      near: '在通往水线浅滩的石阶右边、三道水位刻痕左边找。这里不用下水。',
      story: [
        '第七码头那页，鲸背的床尾只挂了一只袜子。孩子认定另一只是我洗丢的。巧了，今儿就在苇根底下捞着了。',
        '我翻开袜口，满满一窝小虾，胡须还没长齐。他把晾衣绳往水里放了放。「那就再借它们住几天吧。」'
      ]
    },
    lm_river_borrower: {
      place: '苇丛下游', title: '水志勘误', sketch: 'reed',
      way: '从桥洞河滩的石阶下到水线浅滩。沿水线向右经过系缆石桩，再顺坡到苇丛下游。',
      near: '过了洗苇石上的旧草鞋，找那只鹭形纸鸢。名录在它右边，进旧排水暗渠之前。',
      story: [
        '第七码头的灯，我在下游望了三回，回回都叫矮墙挡个严实。交稿前，我把「此处可见」四个字划了。',
        '女儿蹲在石阶上洗脚，忽然喊我别动。等水纹一平，灯就在我两只鞋尖中间。我赶紧借她的铅笔补了六个字。请往脚底下看。'
      ]
    },
    lm_wharf_borrower: {
      place: '旧仓货场', title: '歇脚，歇爪', sketch: 'bench',
      way: '从桥洞河滩沿滩涂主道向右，经过工坊木门，继续直行进码头旧仓的货场。',
      near: '蓝章和红章告示的右边是货箱迷宫口。留在地面，往右边的系缆桩走，在中途找。',
      story: [
        '红章工头报了一条长凳，列在第七码头的杂账里。我去验货，凳上坐着三个等船的，另外还有两只猫。',
        '他在用处那栏写「歇脚」。我蘸着印泥问，猫呢？隔天两本账一齐送来，都端端正正补上了「歇爪」。'
      ]
    },
    lm_canal_borrower: {
      place: '藻痕水道', title: '风筝线捎的口信', sketch: 'kite',
      way: '穿过苇丛下游，进旧排水暗渠。看过渠口的泛舟木牌，再从右端乘船进藻痕水道。',
      near: '沿泛舟水线经过藻痕航标和沉箱书捆，往终点木桩的方向找。别下到浅滩。',
      story: [
        '第七码头的粽子出了锅，我放只纸鸢给山上送信。老规矩，想吃咸的扯一下，想吃甜的扯两下。',
        '线这头轻轻一跳。咸的。我刚要包，又跳了两下。三十年了，头一回碰上这么个难题。我把两只都装进了篮子。'
      ]
    },
    lm_lamptop_borrower: {
      place: '灯塔灯室', title: '另一双筷子', sketch: 'lantern',
      way: '签好续借条，从长街西段登上二楼露台，沿右侧坡道上山。过石门、雾林和旧灯龛，登盘梯。',
      near: '进入灯室后沿主道走，经过值夜灯。名录在巨灯右边几步，手记的左边。',
      story: [
        '每晚换灯芯，我都念一遍第七码头。听说听到这儿的人都会睡着。奇怪，我一次也没睡着过。',
        '今儿我扯了三下鸢线，借到一甜一咸两只粽子。我把两只都分好了。你来的时候，能不能带一双筷子，顺便，念一段给我听？'
      ]
    }
  };

  function words(speaker, text) {
    return { speaker: speaker, text: text, face: '' };
  }

  function lines(entry) {
    var page = pages[entry.anchor];
    var out = [words(entry.name, entry.line)];
    if (page) {
      page.story.forEach(function (paragraph) {
        out.push(words(entry.name + '　' + entry.book, paragraph));
      });
    }
    return out;
  }

  // 由还书口取信的交互调用。此处只提供镜头，不触碰存档和解锁条件。
  function epilogue(signerName) {
    return [
      {
        title: '没有署名的信', bg: 'return_slot', scene: 'drop_book', zoom: 1.06,
        lines: [
          words('旁白', '你从还书口抽出那封信，一本蓝布皮、白针脚的绘本跟着滑了下来。拆开信封，里面竟滚出一双竹筷。'),
          words('信封内侧的小字', '「' + (signerName || '值夜的朋友') + '，劳驾，把这封信夹到第七码头那一页。筷子也请带上。」')
        ],
        cta: '把信夹进蓝皮绘本'
      },
      {
        title: '十二道折痕', bg: 'hall_night', scene: 'trio_hall', zoom: 1.05,
        lines: [
          words('旁白', '信纸一折一折展开，十二道折痕搭成了一条木栈桥。纸角翘起来，你随手拿拇指压住。指腹底下，一座栗子大的小岛还热着。'),
          words('捧书的孩子', '「别压着啦！今天你也得进来。鞋脱在那一双旁边就行。」')
        ],
        cta: '沿折痕往里走'
      },
      {
        title: '歇脚的长凳', bg: 'hidden_vault_pier', scene: 'paper_pier', zoom: 1.08,
        lines: [
          words('旁白', '七盏灯在水面上排开。两只猫把尾巴收了收，给你让出半截长凳。守望者分你半只甜粽，又分你半只咸的。'),
          words('灯塔守望者', '「本来想请你念。可他说，你也值了一整夜的班。咱俩坐这儿听就好。」')
        ],
        cta: '挨着他坐下'
      },
      {
        title: '念到这里', bg: 'night', scene: 'child_slip', zoom: 1.07,
        lines: [
          { speaker: '捧书的孩子', face: 'kid', expr: 1, text: '「小鲸游呀游，游到第七码头。它吸了好大、好大一口气，准备打个……打个……」' },
          words('旁白', '孩子的脑袋一点一点。眼看就要磕到书角，一只手先垫在了那儿。守望者靠着你的肩，已经睡熟了。')
        ],
        cta: '轻轻托住书脊'
      },
      {
        title: '书背的另一边', bg: 'hidden_vault_pier', scene: 'paper_pier', zoom: 1.12,
        lines: [
          words('孩子的母亲', '「……打个小小的喷嚏。小得连袜子里的虾都没惊醒。」'),
          words('捧书的孩子', '「娘，你怎么知道？每回讲到这儿，你都睡着了呀。」'),
          words('孩子的母亲', '「你也睡着试试。闭上眼，还能听好远呢。」')
        ],
        cta: '闭上眼睛'
      },
      {
        title: '潮退以后', bg: 'dawn', scene: '', zoom: 1.05,
        lines: [
          words('旁白', '再睁眼，天亮了。还书口的木板上晾着两双洗净的筷子。蓝皮书翻到了背面，一大一小两行铅笔字，沿着一道很长的浪往前走。'),
          words('小字', '「第八码头到了。要叫醒他们吗？」'),
          words('大字', '「让他们睡。你来扶着这头，咱俩把长凳也抬上船。」')
        ],
        cta: '合上蓝皮绘本'
      }
    ];
  }

  // 纸页顶端的套色小画和目录里的缩印共用同一块版。
  var ivory = '#fff1cc', honey = '#dfa248', teal = '#73a5a1', blue = '#416486', rose = '#bd6246';

  function pen(d, fill) {
    return '<path d="' + d + '"' + (fill ? ' fill="' + fill + '"' : '') + '/>';
  }

  var cuts = {
    umbrella:
      pen('M55 11v70c0 18 23 18 23 1h-6c0 9-11 9-11 0V11Z', honey) +
      pen('M55 71c-4 13-17 12-17 1h-5c0 19 21 19 23 8', honey) +
      pen('M8 54Q17 21 56 17Q93 19 103 54Q93 44 80 54Q67 44 56 54Q43 44 30 54Q19 45 8 54Z', teal) +
      pen('M30 54Q35 23 56 17Q77 24 80 54Q67 44 56 54Q43 44 30 54Z', ivory) +
      pen('M56 17v37M17 29l-4 7M87 13l-5 8M29 11l-3 6M93 68l-4 9'),
    tower:
      pen('M12 90Q20 72 41 73L43 38H69L76 74Q88 71 98 91Z', ivory) +
      pen('M42 51L70 44L72 55L41 62Z', rose) +
      pen('M42 34V22H70V34M56 12V7M55 22V34M12 20l22 7M78 27l21-9M77 31l22 4', honey) +
      pen('M36 22L56 9L76 22ZM34 34H79V40H34ZM50 88V76Q55 68 62 76V88', blue) +
      pen('M8 96h66M84 96h14M18 84l8-4M82 80l7 4'),
    bowl:
      pen('M39 89h33l-4 8H43Z', teal) +
      pen('M10 55Q17 90 55 91Q91 89 99 55Z', ivory) +
      pen('M10 55C12 36 98 36 99 55C98 74 9 74 10 55Z', honey) +
      pen('M25 56a9 9 0 1 1 18 2Q37 63 25 56ZM44 51a10 10 0 1 1 19 2ZM61 56a9 9 0 1 1 18 1Q70 63 61 56Z', ivory) +
      pen('M65 46L96 11M71 47L102 18M21 74q10 8 20 4t23 0t21-3M31 36c9-8-7-11 1-19M47 29c9-8-7-11 1-19'),
    bottle:
      pen('M42 12h23v16H42Z', honey) +
      pen('M38 21h31v8h-4v12q20 9 19 28v18q0 9-9 9H32q-9 0-9-9V69q-1-19 19-28V29h-4Z', ivory) +
      pen('M28 66q12-6 26 0t25-1v20q0 6-6 6H34q-6 0-6-6Z', honey) +
      pen('M69 52h14M73 58h11M33 58q2-7 10-9M43 29h20M50 75h9M54 71v8'),
    clapper:
      pen('M29 30L76 21L86 87L39 96Z', honey) +
      pen('M27 30q18 5 49-9l-6-8-46 9ZM31 53q25 3 48-11l4 21q-22 13-48 10Z', ivory) +
      pen('M34 58q19 6 46-10M39 68q21-2 43-13M50 37l2 9M58 80l1 8M20 74L10 80M19 63H8') +
      pen('M84 30q-8-11 2-18q15-3 14 12q-2 6-10 7L68 89l-6-2Z', rose),
    timetable:
      pen('M22 17L91 25L81 96L11 86Z', teal) +
      pen('M18 19L86 10L96 81L30 92Z', ivory) +
      pen('M27 34L81 26M32 49l52-8M34 64l52-8M38 78l50-8M47 31l6 44M67 29l4 24') +
      pen('M66 62l23-4 1 10-23 4Z', honey) +
      pen('M62 60l-7-5M92 55l6-7M92 72l7 3'),
    whale:
      pen('M13 66L25 42L50 36L78 52L78 32L98 16L96 43L80 56L98 65L71 76L33 82Z', teal) +
      pen('M13 66L50 58L78 52L57 81L33 82Z', ivory) +
      pen('M33 82L50 58L25 42M50 36v22l21 18M26 56h1M33 29q-5-13-16-11M38 28q1-17 12-19') +
      pen('M12 90q11-7 21 0t21 0t21 0t21 0'),
    sock:
      pen('M39 23L78 30L68 67Q61 95 27 94C12 94 10 74 22 70L41 63Z', ivory) +
      pen('M31 12L85 20L82 35L30 27ZM23 70Q37 73 34 93Q11 96 15 78ZM52 80Q50 65 69 63Q65 78 57 83Z', rose) +
      pen('M35 45l37 6M33 52l36 6M43 19l-1 6M55 21l-1 6M66 23l-1 5M75 24l-1 5M78 83q13-6 15-23M85 75q10-8 14-4'),
    reed:
      pen('M31 71Q29 40 17 22M42 67Q37 36 48 14M39 59Q47 45 59 41M11 70q18-5 36 0t37-1M8 79h30M48 80h51M20 89h57M58 98h21') +
      pen('M21 33Q6 24 11 12Q21 12 21 33ZM43 31Q42 11 52 7Q54 20 43 31ZM32 60Q18 55 13 41Q29 45 32 60Z', teal) +
      pen('M60 76L71 72L74 66L77 72L89 76L77 79L74 86L71 79Z', honey) +
      pen('M64 88h19M71 94h7M62 30q6-7 14 0q5-12 15-8'),
    bench:
      pen('M10 55H99L93 67H13ZM21 67h9l-5 24h-8ZM80 67h9l5 24h-8Z', honey) +
      pen('M21 55Q16 43 29 32l-2-14 10 7 12-7-1 15q9 7 4 22Z', teal) +
      pen('M54 55Q50 43 59 38l-1-12 10 5 9-5-1 13q9 7 6 16Z', ivory) +
      pen('M27 50Q5 43 8 28q2-6 6-4M73 51q18 0 22-10q2-6-4-7M18 61h61M33 35h6M63 42h5'),
    kite:
      pen('M26 30L61 9L95 40L52 74Z', ivory) +
      pen('M26 30L57 35L61 9ZM57 35L95 40L52 74Z', rose) +
      pen('M52 74C50 93 22 67 16 84C10 98 43 93 44 101M58 34L52 74M26 30L95 40M25 49Q9 45 11 34M94 55l-6 8') +
      pen('M37 72l5 14-15-4 15-5ZM20 89l3 11-11-5Z', honey),
    lantern:
      pen('M34 34C15 2 91 2 74 34M21 53H9M26 40l-12-7M21 68l-11 5M89 53h12M85 39l10-6M89 68l10 5') +
      pen('M32 36H77L83 81L69 90H40L26 81Z', honey) +
      pen('M27 35L45 21h18l18 14-2 5H29ZM25 82H84L77 95H31Z', blue) +
      pen('M49 80C32 64 53 61 52 45Q73 65 60 80Z', ivory) +
      pen('M39 40l-3 42M70 40l3 42M40 88h29'),
    compass:
      pen('M54 9a45 45 0 1 1-.01 0ZM54 17a37 37 0 1 0 .01 0Z', honey) +
      pen('M78 24L62 62L30 84L46 46Z', ivory) +
      pen('M78 24L62 62L46 46Z', rose) +
      pen('M48 54a6 6 0 1 0 12 0a6 6 0 1 0-12 0Z', honey) +
      pen('M54 4v19M54 85v19M4 54h19M85 54h19M26 26l6 6M76 76l6 6')
  };

  function picture(key, mini) {
    var art = cuts[key] || cuts.compass;
    var coast = '<circle cx="96" cy="66" r="56" fill="#e5b158" opacity=".27" stroke="none"/>' +
      '<g stroke="#9c7236" stroke-width="1.4">' +
      pen('M20 86Q41 73 54 77M19 92h24M12 98h27M31 104h17M137 84q17-13 38-5M146 92h28M140 98h18M142 107h22M60 119h76M79 125h34') +
      pen('M9 61q9 1 10-12q0 12 9 12q-9 1-9 11q-1-10-10-11ZM144 23q10 0 11-13q1 13 10 13q-9 1-10 12q-1-11-11-12Z', honey) +
      pen('M27 31q6-4 12 2q4-8 13-7M18 38q5-3 8 0q4-5 8-4M161 56l4-4M163 65h7') + '</g>';
    return '<svg aria-hidden="true" viewBox="0 0 ' + (mini ? '108 108' : '184 136') +
      '" fill="none" stroke="#29405a" stroke-linecap="round" stroke-linejoin="round" stroke-width="' +
      (mini ? '4' : '2.5') + '">' + (mini ? art : coast + '<g transform="translate(39 12)">' + art + '</g>') + '</svg>';
  }

  var glyphs = {
    back: 'M4 12h16M11 5l-7 7 7 7',
    next: 'M4 12h16M13 5l7 7-7 7',
    flag: 'M5 21V4q4-3 8 0t7 0v10q-3 3-7 0t-8 0',
    pin: 'M12 22Q4 14 4 10a8 8 0 1 1 16 0Q20 14 12 22ZM9 10a3 3 0 1 0 6 0a3 3 0 1 0-6 0',
    mail: 'M2 5h20v14H2ZM2 5l10 8 10-8M2 19l7-8M22 19l-7-8',
    check: 'M4 12l6 6L21 6',
    folio: 'M12 6Q7 3 2 5v14q5-2 10 1q5-3 10-1V5q-5-2-10 1v14'
  };

  function glyph(key) {
    return '<svg aria-hidden="true" class="fbb-glyph" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' +
      pen(glyphs[key]) + '</svg>';
  }

  function esc(value) {
    return String(value == null ? '' : value).replace(/&/g, '&amp;').replace(/</g, '&lt;')
      .replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function number(n) {
    return (n < 10 ? '0' : '') + n;
  }

  function marker(entry, has, active) {
    var pg = pages[entry.anchor];
    var label = has ? entry.name.split(' · ')[0] : pg.place;
    return '<button type="button" data-act="borrowerPage" data-k="' + esc(entry.anchor) + '" class="fbb-tab' +
      (has ? ' fbb-signed' : '') + (active ? ' fbb-current' : '') + '"' + (active ? ' aria-current="page"' : '') + '>' +
      '<span class="fbb-folio">' + number(entry.index) + '</span>' +
      '<span class="fbb-label"><b>' + esc(label) + '</b><small>' + (has ? pg.place : '待寻') + '</small></span>' +
      '<span class="fbb-emblem">' + (has ? picture(pg.sketch, true) : glyph('pin')) + '</span></button>';
  }

  function letterNote(count, total, ctx) {
    if (ctx.letterRead) return '《第七码头》已读，来信收在书里。';
    if (count === total) {
      return ctx.night4Clear ? '信到了。回夜班大厅左侧的还书口取信。' : '名录已齐。过完第四夜，回大厅还书口取信。';
    }
    return ctx.night4Clear ? '再找齐余下的 ' + (total - count) + ' 页，就能回大厅还书口取信。' :
      '收齐名录，过完第四夜，去大厅还书口取信。';
  }

  function leaf(entry, has, ctx) {
    var pg = pages[entry.anchor];
    var region = (ctx.mapNames && ctx.mapNames[entry.map_id]) || pg.place;
    var status = has && ctx.loanStatus ? ctx.loanStatus(entry.anchor) : '';
    var text = has ?
      '<blockquote>' + esc(entry.line) + '</blockquote>' +
      '<div class="fbb-prose"><p>' + pg.story[0] + '</p><p>' + pg.story[1] + '</p></div>' :
      '<ol class="fbb-trail"><li>' + pg.way + '</li><li>' + pg.near + '</li></ol>';
    return '<div class="fbb-leaf-head"><span>第 ' + number(entry.index) + ' 页</span><i></i>' +
      glyph('pin') + '<span>' + esc(region) + '</span></div>' +
      '<div class="fbb-heading"><div><h3>' + (has ? pg.title : pg.place) + '</h3>' +
      (has ? '<div class="fbb-author">' + esc(entry.name) + '</div><div class="fbb-source">' + esc(entry.book) + '</div>' :
        '<div class="fbb-author">名录线索尚待寻访</div><div class="fbb-source">走近「借书人名录」并查看，字迹就会显现。</div>') +
      '</div><div class="fbb-plate">' + picture(has ? pg.sketch : 'compass', false) + '</div></div>' + text +
      (status ? '<button type="button" class="rv-loan-link" data-act="riverReader" data-k="'+esc(entry.anchor)+'">夜航借阅台 · '+esc(status)+'　›</button>' : '');
  }

  function render(entries, found, selectedAnchor, ctx) {
    ctx = ctx || {};
    found = found || {};
    var items = (entries || []).filter(function (entry) { return entry && pages[entry.anchor]; });
    var back = '<button type="button" data-act="borrowerBack" class="fbb-back">' + glyph('folio') + '合上名录</button>';
    if (!items.length) return '<section class="fbb-book fbb-empty">名录暂缺' + back + '</section>';
    var count = 0, index = -1, first = -1;
    items.forEach(function (entry, i) {
      if (entry.anchor === selectedAnchor) index = i;
      if (found[entry.anchor]) {
        count++;
        if (first < 0) first = i;
      }
    });
    if (index < 0) index = first < 0 ? 0 : first;
    var current = items[index], total = items.length;
    var prev = items[(index + total - 1) % total], next = items[(index + 1) % total];
    var tabs = items.map(function (entry, i) {
      return marker(entry, !!found[entry.anchor], i === index);
    }).join('');
    return '<section class="fbb-book" aria-label="借书人名录">' +
      '<div class="fbb-cover"><div class="fbb-top"><h2>借书人名录</h2>' + back + '</div>' +
      '<div class="fbb-tally"><span>已收录 <b>' + number(count) + '</b> / ' + total + '</span><i></i>' +
      '<span>' + esc(ctx.signerName || '守灯人') + '　值夜</span></div>' +
      '<nav class="fbb-index" aria-label="名录页签">' + tabs + '</nav>' +
      '<div class="fbb-letter' + (count === total && ctx.night4Clear && !ctx.letterRead ? ' fbb-ready' : '') + '">' +
      glyph(ctx.letterRead ? 'check' : 'mail') + '<span>' + letterNote(count, total, ctx) + '</span></div></div>' +
      '<div class="fbb-seam" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i><i></i></div>' +
      '<article class="fbb-paper"><div class="fbb-sheet" aria-live="polite">' +
      leaf(current, !!found[current.anchor], ctx) + '</div>' +
      '<footer class="fbb-controls"><button type="button" data-act="borrowerPage" data-k="' + esc(prev.anchor) + '">' +
      glyph('back') + (index === 0 ? '末页' : '上一页') + '</button>' +
      '<button type="button" class="fbb-track" data-act="borrowerTrack" data-k="' + esc(current.anchor) + '">' +
      glyph('flag') + '寻路到' + pages[current.anchor].place + '</button>' +
      '<button type="button" data-act="borrowerPage" data-k="' + esc(next.anchor) + '">' +
      (index === total - 1 ? '首页' : '下一页') + glyph('next') + '</button></footer></article></section>';
  }

  root.FogBorrowerBook = {
    render: render, lines: lines, epilogue: epilogue,
    bookplate: function (anchor,known) { var pg=pages[anchor]; return picture(pg && known ? pg.sketch : 'compass',false); },
    place: function (anchor) { return pages[anchor] ? pages[anchor].place : ''; }
  };
})(window);
