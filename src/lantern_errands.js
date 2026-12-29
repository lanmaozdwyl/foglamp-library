// 街坊委托只记录玩家亲手做过的事。没有日历、限时或重复领奖。
(function (root) {
  'use strict';
  function at(anchor, label, hint, speaker, text, answer, face) {
    return { anchor: 'lm_' + anchor, label: label, hint: hint, speaker: speaker, text: text, answer: answer, face: face || '' };
  }
  var tasks = [
    { id: 'eq_stall_family', title: '摊布下的续借条', place: '雾灯长街', keepsake: '一张孩子写的存根',
      reward: { shards: 30, lore: 'lore_stall_receipt' },
      steps: [
        at('street_vendor', '问摊主在晾什么', '旧书摊最里面，有张湿透的书页。摊主的手指怎么也压不住它。', '旧书摊摊主',
          '「那孩子说，书淋了雨，字也该晒一晒。刚拿到露台，就给风叼走了一页。」',
          '摊主把一枚晾衣夹递过来。夹子上画着两只高低不同的眼睛。', 'vendor'),
        at('street_terrace_lamp', '取下灯座后的旧书页', '从长街西段上楼，去右侧露台。找那盏刻过字的铜灯。', '露台的铜灯',
          '纸的四角都是干的，只有一行字还在水里游。你拿夹子轻轻碰了碰，它终于肯停了。',
          '停下来的那一行只有一个字，横竖都写得很大。是孩子练了许久的姓。'),
        at('street_renewal', '把晾好的书页夹回摊布', '回旧书摊，找孩子手边那张续借条。', '捧书的孩子',
          '「我能自己写吗？写坏了，我还有背面。」\n摊主低头拨了拨灯芯，把椅子往外推了一点。',
          '大人把钥匙交给了他。今晚打烊前，轮到这双小手照看摊下的灯。', 'kid')
      ] },
    { id: 'eq_lamp_apprentice', title: '试衣灯圈的第十三盏', place: '余烬工坊', keepsake: '一片旧灯罩',
      reward: { oil: 'oil_amber_spark', lore: 'material_lampshade' },
      steps: [
        at('workshop_soup', '看一看灶边的两碗汤', '工坊的汤碗里浮着十二盏灯，学徒却数了十三声。', '修灯匠学徒',
          '「试衣时总有一边袖子暗。我明明领了十三盏……怎么有一盏写着借出去了？」',
          '碗底压着张油单，借用人写的是「桥上最后回家的那个」。', 'apprentice'),
        at('bridge_posts', '从桥灯下取回旧灯罩', '沿桥面找余烬灯柱。留心巡逻的傀儡，别把灯罩踩扁了。', '桥头灯柱',
          '第十三盏灯照着一块高低不平的桥砖。砖角已经被无数只小靴子磨圆了。',
          '你取下裂开的灯罩，给裸露的灯芯暂时扣上一只倒空的茶盅。桥砖依旧亮着。'),
        at('workshop_apprentice', '把灯罩的尺寸交给学徒', '再敲一回铜管门铃。学徒的工具就搁在炉边。', '修灯匠学徒',
          '「这回我懂了。灯还要照着桥。师傅，借我一张新铜皮！」',
          '他敲出两个罩子。一个留在试衣灯圈，一个提去桥头。油壶还剩了一点，刚好装进你的腰带。', 'apprentice')
      ] },
    { id: 'eq_binder_grandma', title: '忘名者的第三根带子', place: '街尾装订铺', keepsake: '旧带尾上的结',
      reward: { seal: 'hardened', lore: 'lore_grandma_ribbon' },
      steps: [
        at('binder_ribbons', '量一量第三根织带', '装订铺里有一根始终没上机的织带。它比另两根多出一寸。', '装订铺孙女',
          '「祖母量了三遍。换了一把尺，还是多出一寸。要我剪掉吗？」',
          '你绕了个活结，刚好多用掉一寸。结的另一端指着存根匣。', 'granddaughter'),
        at('binder_stub', '翻开存根匣最底一格', '顺着带尾，到铺面右侧找一只铜边存根匣。', '装订簿残页',
          '「书脊破了，照常上胶。名字丢了，把这一寸留给他，在窗边打结。」',
          '你抖落纸屑，露出一扇画在页角的小窗。是阁楼织带间。'),
        at('attic_loom', '在织带机旁系一只活结', '穿过铺面右边的门，在阁楼的织带机旁找那扇小窗。', '装订铺祖母',
          '「活结好。手冷了，拉一拉也解得开。」',
          '带尾从窗台垂下，刚好能让忘记门牌的人摸到。祖母拿出一枚火漆印，教你把结的形状留下。', 'grandmother')
      ] },
    { id: 'eq_old_librarian', title: '名录的第一页', place: '夜班大厅', keepsake: '一柄伞骨的拓片',
      reward: { shards: 35, lore: 'lore_registry_page1' },
      steps: [
        at('hall_slot', '拿起还书口的旧伞', '借还台左边的还书口挂着一把没人认领的伞。', '伞柄上的纸条',
          '「下雨的人用完，记得把天晴还回来。」\n十二根伞骨上，各有一小段铅笔字。',
          '伞在地上滴出一串脚印，通向隔壁馆藏回廊。'),
        at('hallannex_ledger', '把伞骨拓在名录上', '去隔壁馆藏回廊，翻开老馆员留下的第一册名录。', '旧档匣',
          '你把薄纸覆在第一根伞骨上。铅笔横着擦过，渐渐浮出白伯两个字。',
          '名字下面有一行被擦过许多次的日期。每逢下雨，就往后续一日。'),
        at('hall_keeper', '把第一页拿给老馆员', '把字迹完整的第一页交回大厅借还台。', '老馆员',
          '「我在借还台守了这么多年，有一半的名字还没见过脸。替我问一声，书好看吗？」',
          '他把十二张空白页缝进你的夜班簿。往后每见一位借书人，就能记下一段书里的日子。', 'lampmaker')
      ] },
    { id: 'eq_wharf_faction', title: '两本潮账', place: '码头旧仓', keepsake: '码头长明灯公约',
      reward: { shards: 100, lore: 'lore_wharf_lamp', seal: 'gilded' },
      steps: [
        at('wharf_notice', '查看货场告示墙', '两张招工单各执一词，都说今晚有人漏登了一船灯油。', '码头告示',
          '蓝章账房写「已经入库」，红章工头写「还在路上」。两张单子的船号一模一样。你先帮谁？',
          '两边各借了一把钥匙给你。上了阁架，先开蓝章信匣，再去找红章工牌。'),
        at('loft_blue', '查看蓝章信匣', '从货场右端登上阁架。蓝章信匣的锁上还沾着潮水。', '蓝章账房',
          '「这一页是我写的，油桶一个不少。你看，秤上还有底数。」',
          '纸页从「入」字中间被撕开，半个字上留着小小一块油印。'),
        at('loft_red', '翻过红章工牌', '工牌就在信匣右手边，背后夹着半张纸。', '红章工头',
          '「那船刚过弯就灭了两盏引航灯。我们把油送过去，才好让船靠岸。」',
          '你拿两半账页一拼，正是「入灯」二字。油已经入了灯，船当然还在路上。'),
        at('wharf_notice', '在告示墙下拼好两页账', '把两页拼在一起，请两边一起签收。', '码头告示',
          '「入灯」两个字盖在两本潮账的骑缝上。账房举起了蓝章，工头也拿出了红章。',
          '一红一蓝两枚印记挨在了一起。以后只要有晚船，这盏灯就有两个人管。')
      ] },
    { id: 'eq_canal_kite', title: '藻纹下的旧航线', place: '藻痕水道', keepsake: '一张藻纹拓片',
      reward: { shards: 45, lore: 'lore_algae_map' },
      steps: [
        at('canal_boxes', '捞起沉箱里的书捆', '从河滩的旧暗渠乘船去水道。贴着青藻的书捆还在随潮起伏。', '沉箱上的字',
          '浸水的纸一碰就碎。你用干布压住书脊，藻痕却印成了一道曲曲折折的航线。',
          '水路的尽头画着一团火。旁边有小字，写着「找不到灯的时候，听一听水滴」。'),
        at('grotto_lamp', '在水穴里找那盏灯', '沿水道继续往右，到水穴深处。越过藻帘，听水滴落下的声音。', '灯骸',
          '灯里没有火，只有一根湿透的纸鸢线。灯柄上刻着一道熟悉的凹痕。',
          '原来是前任守灯人的灯。你缠好断线，留了一小截能打结的地方。'),
        at('canal_borrower', '请鸢婆婆再放一次纸鸢', '回到水道，找放纸鸢的借书人。她知道怎么让旧灯再走一回。', '鸢婆婆',
          '「水里走不动的东西，兴许还能在天上走。」',
          '纸鸢绷紧了线。旧灯在水面上轻轻碰了三下，沿着你拓下来的航线，送一条小船出了弯。')
      ] }
  ];
  function list(s) {
    return tasks.map(function (task) {
      var wharf = task.id === 'eq_wharf_faction';
      var stage = wharf && s.wharfFactionChoice ? task.steps.length : Number(s.errands[task.id]) || 0;
      var step = task.steps[stage], done = !step, last = task.steps[task.steps.length - 1];
      var keepsake = task.keepsake;
      if (wharf && s.wharfFactionChoice === 'red') keepsake = '工头的红章';
      if (wharf && s.wharfFactionChoice === 'blue') keepsake = '账房的蓝章';
      return { id: task.id, title: task.title, place: task.place, keepsake: keepsake, stage: stage,
        total: task.steps.length, done: done, summary: done ? (wharf && s.wharfFactionChoice !== 'both' ?
          '潮账已经登好，夜航的船按时进了港。' : last.answer) : step.hint,
        anchor: done ? '' : step.anchor, hint: done ? '' : step.hint, label: done ? '' : step.label };
    });
  }
  function scene(q) {
    var task = tasks.filter(function (t) { return t.id === q.id; })[0], step = task.steps[q.stage];
    var choices = [{ key: 'next', label: step.label }];
    if (q.id === 'eq_wharf_faction' && q.stage === 0) choices = [
      { key: 'next', label: '借两把钥匙，找出那张缺页' },
      { key: 'blue', label: '替蓝章账房先登账 · 结束委托' },
      { key: 'red', label: '替红章工头先点货 · 结束委托' }
    ];
    return { lines: [{ speaker: step.speaker, text: step.text, face: step.face }], choices: choices };
  }
  function advance(q, key, s) {
    var task = tasks.filter(function (t) { return t.id === q.id; })[0];
    if (!task || q.done || Number(s.errands[q.id] || 0) !== q.stage ||
        (q.id === 'eq_wharf_faction' && s.wharfFactionChoice) ||
        !scene(q).choices.some(function (option) { return key === option.key; })) return null;
    var next = key === 'next' ? q.stage + 1 : task.steps.length;
    var answer = task.steps[q.stage].answer, reward = null;
    s.errands[q.id] = next;
    if (next === task.steps.length) {
      reward = task.reward;
      if (q.id === 'eq_wharf_faction') {
        s.wharfFactionChoice = key === 'next' ? 'both' : key;
        if (key === 'blue') {
          answer = '账房在油单上按了蓝章，把一小壶封好口的灯油递给你。今晚的账，到这里算清了。';
          reward = { oil: 'oil_amber_spark', lore: 'lore_wharf_blue' };
        } else if (key === 'red') {
          answer = '码头响起号子，最后一批油桶上了船。工头将一枚红章塞给你，催你去吃热饭。';
          reward = { shards: 60, lore: 'lore_wharf_red' };
        }
      }
    }
    return { reward: reward, lines: [{ speaker: task.title, face: '', text: answer }] };
  }
  root.FogErrands = { list: list, scene: scene, advance: advance };
})(window);
