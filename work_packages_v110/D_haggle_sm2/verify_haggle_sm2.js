'use strict';
// 《雾灯图书馆》v1.1.0 D 组离线静态与确定性规则全量验收脚本（Android WebView 87 兼容）
var fs = require('node:fs');
var path = require('node:path');
var vm = require('node:vm');

var PKG_DIR = __dirname;
var ROOT_DIR = path.resolve(PKG_DIR, '..', '..');
var DATA_DIR = path.join(ROOT_DIR, 'data');

var mod = require(path.join(PKG_DIR, 'merchant_haggle_and_sm2.js'));

function assert(cond, msg) {
  if (!cond) {
    throw new Error('ASSERT FAILED: ' + msg);
  }
}

function loadJson(p) {
  return JSON.parse(fs.readFileSync(p, 'utf8'));
}

function stripCommentsAndStrings(code) {
  var out = '';
  var i = 0;
  var len = code.length;
  var mode = 'code';
  while (i < len) {
    var ch = code.charAt(i);
    var next = i + 1 < len ? code.charAt(i + 1) : '';
    if (mode === 'code') {
      if (ch === '/' && next === '/') {
        mode = 'line';
        i += 2;
        continue;
      }
      if (ch === '/' && next === '*') {
        mode = 'block';
        i += 2;
        continue;
      }
      if (ch === '\'' || ch === '"') {
        mode = ch;
        out += '""';
        i++;
        continue;
      }
      out += ch;
      i++;
    } else if (mode === 'line') {
      if (ch === '\n') {
        mode = 'code';
        out += '\n';
      }
      i++;
    } else if (mode === 'block') {
      if (ch === '*' && next === '/') {
        mode = 'code';
        i += 2;
        continue;
      }
      i++;
    } else {
      if (ch === '\\') {
        i += 2;
        continue;
      }
      if (ch === mode) {
        mode = 'code';
      }
      i++;
    }
  }
  return out;
}

function hasCJK(s) {
  return /[\u3400-\u9fff\u3000-\u303f\uff00-\uffef]/.test(s);
}

var passCount = 0;
function pass(label) {
  passCount++;
  console.log('PASS [' + passCount + '] ' + label);
}

// 1. Android WebView 87 语法扫描与无模块浏览器沙箱加载
(function verifyWebView87() {
  var jsFiles = ['merchant_haggle_and_sm2.js', 'verify_haggle_sm2.js'];
  var forbidden = [
    ['optional chaining', new RegExp('\\?' + '\\.')],
    ['nullish coalescing', new RegExp('\\?' + '\\?')],
    ['String.prototype.replaceAll', new RegExp('\\.replaceAll\\s*\\(')],
    ['Array/String .at()', new RegExp('\\.at\\s*\\(')],
    ['Object.hasOwn', new RegExp('Object\\.hasOwn\\b')],
    ['structuredClone', new RegExp('\\bstructuredClone\\b')]
  ];
  for (var i = 0; i < jsFiles.length; i++) {
    var src = fs.readFileSync(path.join(PKG_DIR, jsFiles[i]), 'utf8');
    var clean = stripCommentsAndStrings(src);
    for (var j = 0; j < forbidden.length; j++) {
      assert(!forbidden[j][1].test(clean), jsFiles[i] + ' violates WebView 87: ' + forbidden[j][0]);
    }
  }
  var runtimeSrc = fs.readFileSync(path.join(PKG_DIR, 'merchant_haggle_and_sm2.js'), 'utf8');
  var sandbox = { window: {} };
  vm.runInNewContext(runtimeSrc, sandbox);
  assert(typeof sandbox.window.createHaggleSm2Rules === 'function', 'window.createHaggleSm2Rules not exposed');
  pass('WebView 87 静态语法扫描（零禁用特性）与浏览器沙箱全局导出校验');
})();

var englishBank = loadJson(path.join(DATA_DIR, 'english_bank_v2.json'));
var enchantData = loadJson(path.join(DATA_DIR, 'word_enchantments.json'));
var haggleData = loadJson(path.join(PKG_DIR, 'haggle_and_sm2_data.json'));

var rules = mod.createHaggleSm2Rules(englishBank, enchantData, haggleData);
var qById = {};
for (var qi = 0; qi < englishBank.questions.length; qi++) {
  qById[englishBank.questions[qi].id] = englishBank.questions[qi];
}

// 2. 数据配置完整性校验（商贸优先池 + 3 组奇遇石碑 + SM-2 参数）
(function verifyDataIntegrity() {
  assert(haggleData.schema_version === 'foglamp.haggle_sm2.v1', 'bad schema_version');
  assert(haggleData.merchant_haggle.discount_pct === 30, 'discount_pct must be 30');
  assert(haggleData.merchant_haggle.max_attempts_per_shop === 1, 'max_attempts_per_shop must be 1');

  var tiers = ['L1', 'L2', 'L3'];
  var tradeTotal = 0;
  for (var ti = 0; ti < tiers.length; ti++) {
    var t = tiers[ti];
    var list = haggleData.merchant_haggle.trade_priority_by_tier[t];
    assert(list && list.length >= 10, 'trade pool too small for ' + t);
    for (var i = 0; i < list.length; i++) {
      var q = qById[list[i]];
      assert(q && q.tier === t && !hasCJK(q.prompt), 'invalid trade question ' + list[i]);
      tradeTotal++;
    }
  }

  var expectedRiddles = ['riddle_bell_inscription', 'riddle_harbor_ledger', 'riddle_clock_archive'];
  var riddles = rules.getTabletRiddles();
  assert(riddles.length === 3, 'must have exactly 3 tablet riddles');
  var schoolSet = {};
  for (var si = 0; si < enchantData.schools.length; si++) schoolSet[enchantData.schools[si].id] = true;

  var riddleQTotal = 0;
  for (var ri = 0; ri < 3; ri++) {
    var r = riddles[ri];
    assert(r.id === expectedRiddles[ri], 'riddle id order mismatch: ' + r.id);
    assert(hasCJK(r.lore_zh) && !hasCJK(r.lore_en) && !hasCJK(r.title_en), 'riddle bilingual purity failed: ' + r.id);
    assert(r.reward_on_correct && schoolSet[r.reward_on_correct.grantSeal], 'invalid grantSeal in ' + r.id);
    for (var rt = 0; rt < tiers.length; rt++) {
      var pool = r.question_pools_by_tier[tiers[rt]];
      assert(pool && pool.length >= 4, 'riddle pool too small: ' + r.id + ' ' + tiers[rt]);
      for (var pi = 0; pi < pool.length; pi++) {
        var rq = qById[pool[pi]];
        assert(rq && rq.tier === tiers[rt] && !hasCJK(rq.prompt), 'invalid riddle question ' + pool[pi]);
        riddleQTotal++;
      }
    }
  }
  pass('数据配置校验：商贸优先题池 ' + tradeTotal + ' 题 + 3 组奇遇石碑 ' + riddleQTotal + ' 题全部命中 150 题原库且零汉字题面');
})();

// 3. 游商英文砍价试炼（7折券 / 错题入本照常原价 / 单商铺幂等防刷）
(function verifyMerchantHaggle() {
  var st = rules.createInitialHaggleState();

  // 3a. 砍价成功 -> 30% OFF 折扣券
  var start1 = rules.startMerchantHaggle(st, 'spire_f4_shop', {}, 'L1');
  assert(start1.ok && start1.view.discountPct === 30 && start1.view.question.tier === 'L1', 'start haggle failed');
  assert(!hasCJK(start1.view.question.prompt) && start1.view.question.options.length === 4, 'haggle prompt not pure English');
  assert(typeof start1.view.question.answer_index === 'undefined' && typeof start1.view.question.explanation === 'undefined',
    'haggle view leaked answer');

  // 非法选项下标拒绝且不改变状态
  var badOpt = rules.submitMerchantHaggle(start1.state, start1.view.ticket, 4);
  assert(!badOpt.ok && badOpt.reason === 'invalid_option_index', 'must reject option index 4');
  var badTick = rules.submitMerchantHaggle(start1.state, 'forged_ticket', 0);
  assert(!badTick.ok && badTick.reason === 'invalid_or_stale_ticket', 'must reject forged ticket');

  var q1 = qById[start1.view.question.id];
  var win = rules.submitMerchantHaggle(start1.state, start1.view.ticket, q1.answer_index);
  assert(win.ok && win.correct === true && win.discountPct === 30 && win.allowFullPrice === true
    && win.voucher && win.voucher.discountPct === 30 && win.voucher.receiptId === 'haggle/spire_f4_shop'
    && win.notebookEvent.result === 'correct' && !win.notebookEvent.needs_review
    && hasCJK(win.feedback.explanation), 'haggle win mismatch');

  // 折扣价格计算校验
  assert(rules.applyHaggleDiscount(100, 30) === 70, '100 * 70% != 70');
  assert(rules.applyHaggleDiscount(75, 30) === 53, '75 * 70% != 53');
  assert(rules.applyHaggleDiscount(75, 0) === 75, '0% discount changed price');

  // 同一商铺二次开局与票据重放全部拒绝
  var dupShop = rules.startMerchantHaggle(win.state, 'spire_f4_shop', {}, 'L1');
  assert(!dupShop.ok && dupShop.reason === 'shop_already_haggled', 'same shop must be limited to once');
  var dupTicket = rules.submitMerchantHaggle(win.state, start1.view.ticket, q1.answer_index);
  assert(!dupTicket.ok && dupTicket.reason === 'invalid_or_stale_ticket', 'replayed haggle ticket must fail');

  // 3b. 砍价失败 -> 错题自动入本 + 精讲 + 照常原价购物 + 不可重刷
  var start2 = rules.startMerchantHaggle(win.state, 'spire_f7_shop', {}, 'L2');
  assert(start2.ok && start2.view.question.tier === 'L2', 'L2 haggle start failed');
  var q2 = qById[start2.view.question.id];
  var fail = rules.submitMerchantHaggle(start2.state, start2.view.ticket, (q2.answer_index + 1) % 4);
  assert(fail.ok && fail.correct === false && fail.discountPct === 0 && fail.voucher === null
    && fail.allowFullPrice === true && fail.notebookEvent.needs_review === true
    && hasCJK(fail.feedback.explanation), 'haggle fail mismatch');
  var retryShop = rules.startMerchantHaggle(fail.state, 'spire_f7_shop', {}, 'L2');
  assert(!retryShop.ok && retryShop.reason === 'shop_already_haggled', 'failed shop must not allow retry farming');

  // 3c. 全档位掌握后依然不死锁
  var allMastered = {};
  for (var i = 0; i < englishBank.questions.length; i++) {
    allMastered[englishBank.questions[i].id] = { seen: 3, right: 3, wrong: 0, streak: 3, status: 'mastered' };
  }
  var start3 = rules.startMerchantHaggle(fail.state, 'spire_f8_shop', allMastered, 'L3');
  assert(start3.ok && start3.view.question.tier === 'L3', 'all mastered haggle fallback failed');

  pass('游商英文砍价试炼：不泄答案、答对 7 折券、答错入错题本照常原价、单商铺幂等防刷全通过');
})();

// 4. 3 组奇遇英文石碑谜题校验
(function verifyTabletRiddles() {
  var cases = [
    ['riddle_bell_inscription', 'L1', 'resonant', false, 25],
    ['riddle_harbor_ledger', 'L2', 'gilded', true, 20],
    ['riddle_clock_archive', 'L3', 'corrupted', true, 35]
  ];
  for (var i = 0; i < cases.length; i++) {
    var c = cases[i];
    var s = rules.startTabletRiddle(c[0], {}, c[1]);
    assert(s.ok && s.riddle.id === c[0] && s.question.tier === c[1], 'riddle start failed: ' + c[0]);
    assert(!hasCJK(s.question.prompt) && typeof s.question.answer_index === 'undefined', 'riddle leaked answer');

    // 非法选项不销毁票据
    var bad = rules.submitTabletRiddle(s.ticket, -1);
    assert(!bad.ok && bad.reason === 'invalid_option_index', 'riddle must reject -1');

    var q = qById[s.question.id];
    var res = rules.submitTabletRiddle(s.ticket, q.answer_index);
    assert(res.ok && res.correct === true && res.reward
      && res.reward.grantSeal === c[2]
      && res.reward.upgradeRandomCard === c[3]
      && res.reward.shardsDelta === c[4]
      && res.notebookEvent.result === 'correct', 'riddle win reward mismatch: ' + c[0]);

    // 同一票据不可重复提交刷奖
    var replay = rules.submitTabletRiddle(s.ticket, q.answer_index);
    assert(!replay.ok && replay.reason === 'riddle_ticket_already_used', 'riddle replay must be rejected');
  }

  // 答错路径 + eventNodeId 幂等锁 + 未知石碑/伪造票据
  var sWrong = rules.startTabletRiddle('riddle_clock_archive', {}, 'L3', 'evt_node_6_1');
  assert(sWrong.ok, 'riddle with eventNodeId failed');
  var qw = qById[sWrong.question.id];
  var miss = rules.submitTabletRiddle(sWrong.ticket, (qw.answer_index + 2) % 4);
  assert(miss.ok && miss.correct === false && miss.reward === null
    && miss.consolation && miss.consolation.shardsDelta === 15
    && miss.notebookEvent.needs_review === true && hasCJK(miss.feedback.explanation), 'riddle wrong path mismatch');

  var sameNode = rules.startTabletRiddle('riddle_clock_archive', {}, 'L3', 'evt_node_6_1');
  assert(!sameNode.ok && sameNode.reason === 'riddle_node_already_resolved', 'same eventNodeId must be locked');
  assert(!rules.startTabletRiddle('unknown_riddle', {}, 'L1').ok, 'unknown riddle must fail');
  assert(!rules.submitTabletRiddle('forged_riddle_ticket', 0).ok, 'forged riddle ticket must fail');

  pass('3 组奇遇英文石碑谜题：精准分档题池、专属奖励、错题入本安抚、一次性票据与节点防重刷全通过');
})();

// 5. SM-2 轻量间隔复习引擎与旧 S.vocab 存档无损兼容校验
(function verifySm2AndQueue() {
  var DAY = 86400000;
  var T0 = 1735000000000;

  // 5a. 旧 v1.0.0 S.vocab 无损升级（无 ease/intervalDays/nextReviewAt）
  var legacyRec = { seen: 1, right: 1, wrong: 0, streak: 1, status: 'learning' };
  var legacySnap = JSON.stringify(legacyRec);
  var r1 = rules.updateSm2Record(legacyRec, true, T0);
  assert(JSON.stringify(legacyRec) === legacySnap, 'updateSm2Record must NOT mutate prevRec');
  assert(r1.seen === 2 && r1.right === 2 && r1.wrong === 0 && r1.streak === 2 && r1.status === 'mastered',
    'legacy compat fields broken');
  assert(r1.ease === 2.6 && r1.intervalDays === 3 && r1.nextReviewAt === T0 + 3 * DAY && r1.proficiency === 'proficient',
    'SM-2 2nd streak calc mismatch');

  // 第 3 连对 -> interval = round(3 * 2.7) = 8 天，晋升长期掌握 mastered
  var r2 = rules.updateSm2Record(r1, true, T0 + 3 * DAY);
  assert(r2.streak === 3 && r2.ease === 2.7 && r2.intervalDays === 8 && r2.proficiency === 'mastered',
    'SM-2 3rd streak calc mismatch: ' + JSON.stringify(r2));

  // 答错 -> status='wrong', streak=0, wrongStreak=1, intervalDays=0, 立即可复习, ease 降 0.25
  var rWrong1 = rules.updateSm2Record(r2, false, T0 + 11 * DAY);
  assert(rWrong1.status === 'wrong' && rWrong1.streak === 0 && rWrong1.wrongStreak === 1
    && rWrong1.intervalDays === 0 && rWrong1.nextReviewAt === T0 + 11 * DAY
    && rWrong1.ease === 2.45 && rWrong1.proficiency === 'struggling', 'SM-2 1st miss mismatch');

  // 连错第 2 次 -> ease 额外降权 (0.25 + 0.10 = 0.35 -> 2.10)
  var rWrong2 = rules.updateSm2Record(rWrong1, false, T0 + 11 * DAY + 1000);
  assert(rWrong2.wrongStreak === 2 && rWrong2.ease === 2.1, 'SM-2 consecutive wrong penalty mismatch: ' + rWrong2.ease);

  // 5b. SM-2 科学复习队列排序 + 键序无关确定性
  var NOW = T0 + 10 * DAY;
  var vocab = {
    // 1) 连错 2 次错题（最优先）
    en_v1_l1_001: { seen: 3, right: 1, wrong: 2, streak: 0, wrongStreak: 2, status: 'wrong', ease: 2.0, intervalDays: 0, nextReviewAt: NOW - DAY },
    // 2) 连错 1 次错题（次优先）
    en_v1_l2_001: { seen: 1, right: 0, wrong: 1, streak: 0, status: 'wrong' }, // 纯旧档无 SM-2 字段
    // 3) 超期 5 天已到期 learning（第 3）
    en_v1_l1_002: { seen: 1, right: 1, wrong: 0, streak: 1, status: 'learning', ease: 2.6, intervalDays: 1, nextReviewAt: NOW - 5 * DAY },
    // 4) 超期 2 天已到期 mastered（第 4）
    en_v1_l3_001: { seen: 2, right: 2, wrong: 0, streak: 2, status: 'mastered', ease: 2.6, intervalDays: 3, nextReviewAt: NOW - 2 * DAY },
    // 5) 尚未到期（未来 4 天后）-> 不应进入复习队列
    en_v1_l1_003: { seen: 2, right: 2, wrong: 0, streak: 2, status: 'mastered', ease: 2.7, intervalDays: 8, nextReviewAt: NOW + 4 * DAY },
    // 6) 纯旧档 mastered（无 nextReviewAt）-> 视作暂未到期，不强塞队列
    en_v1_l1_004: { seen: 2, right: 2, wrong: 0, streak: 2, status: 'mastered' }
  };

  var queue = rules.pickSm2ReviewQueue(vocab, 10, 'all', NOW);
  var ids = [];
  for (var qi2 = 0; qi2 < queue.length; qi2++) ids.push(queue[qi2].questionId);
  assert(ids.join(',') === 'en_v1_l1_001,en_v1_l2_001,en_v1_l1_002,en_v1_l3_001',
    'SM-2 review queue order wrong: ' + ids.join(','));

  // 反转对象插入顺序验证完全确定性
  var revVocab = {};
  var vKeys = Object.keys(vocab).reverse();
  for (var vk = 0; vk < vKeys.length; vk++) revVocab[vKeys[vk]] = vocab[vKeys[vk]];
  var queueRev = rules.pickSm2ReviewQueue(revVocab, 10, 'all', NOW);
  var idsRev = [];
  for (var qr = 0; qr < queueRev.length; qr++) idsRev.push(queueRev[qr].questionId);
  assert(idsRev.join(',') === ids.join(','), 'SM-2 queue must be order-independent');

  // 分档过滤校验
  var qL1 = rules.pickSm2ReviewQueue(vocab, 10, 'L1', NOW);
  assert(qL1.length === 2 && qL1[0].questionId === 'en_v1_l1_001' && qL1[1].questionId === 'en_v1_l1_002', 'L1 queue filter failed');
  var qLim = rules.pickSm2ReviewQueue(vocab, 2, 'all', NOW);
  assert(qLim.length === 2, 'queue limit failed');

  pass('SM-2 间隔复习引擎：旧 S.vocab 无损兼容、间隔倍率与连错降权、到期紧迫度排序及键序无关确定性全通过');
})();

// 6. 学习数据看板（总掌握 / L1-L3 掌握率 / 6 真言学派掌握率 / 百分比与总数严格守恒）
(function verifyStudyDashboard() {
  var DAY = 86400000;
  var NOW = 1735000000000;

  // 6a. 空存档
  var d0 = rules.getStudyDashboard({}, NOW);
  assert(d0.totalWords === 150 && d0.counts.unseen === 150 && d0.counts.mastered === 0
    && d0.overallMasteryPct === 0 && d0.dueReviewCount === 0 && d0.dailyGrade.grade === 'C', 'empty dashboard failed');

  // 6b. 混合旧档 + SM-2 记录（覆盖 L1/L2/L3 与全部 6 学派）
  var vocab = {};
  for (var i = 0; i < 45; i++) {
    // 前 45 题（30 L1 + 15 L2）标记已掌握，其中前 10 题为长期掌握（intervalDays=10）
    vocab[englishBank.questions[i].id] = {
      seen: 3, right: 3, wrong: 0, streak: 3, status: 'mastered',
      ease: 2.7, intervalDays: i < 10 ? 10 : 3,
      nextReviewAt: i < 5 ? (NOW - DAY) : (NOW + 5 * DAY), // 前 5 题已到期
      lastReviewedAt: i < 6 ? (NOW - 3600000) : (NOW - 2 * DAY) // 前 6 题为今日复习
    };
  }
  for (var j = 60; j < 72; j++) {
    // 12 道 L3 题标记学习中（纯旧档格式，无 nextReviewAt -> 自动视作待复习到期）
    vocab[englishBank.questions[j].id] = { seen: 1, right: 1, wrong: 0, streak: 1, status: 'learning' };
  }
  for (var k = 90; k < 98; k++) {
    // 8 道 v2 L1 题标记错题
    vocab[englishBank.questions[k].id] = {
      seen: 2, right: 0, wrong: 2, streak: 0, wrongStreak: 2, status: 'wrong',
      ease: 2.1, intervalDays: 0, nextReviewAt: NOW - 1000, lastReviewedAt: NOW - 1000
    };
  }

  var d = rules.getStudyDashboard(vocab, NOW);
  assert(d.totalWords === 150, 'totalWords != 150');
  assert(d.counts.mastered === 45 && d.counts.learning === 12 && d.counts.wrong === 8 && d.counts.unseen === 85,
    'global counts mismatch: ' + JSON.stringify(d.counts));
  assert(d.counts.mastered + d.counts.learning + d.counts.wrong + d.counts.unseen === 150, 'global count conservation failed');
  assert(d.overallMasteryPct === 30, '45/150 should be 30%, got ' + d.overallMasteryPct);
  assert(d.reviewedTodayCount === 14 && d.masteredTodayCount === 6, 'today reviewed/mastered mismatch');
  assert(d.dailyGrade.grade === 'S', 'reviewedTodayCount=14 should earn S daily grade, got ' + d.dailyGrade.grade);

  // 熟练度 5 档严格守恒 = 150
  var pb = d.proficiencyBreakdown;
  assert(pb['new'] === 85 && pb.struggling === 8 && pb.familiar === 12 && pb.proficient === 35 && pb.mastered === 10,
    'proficiencyBreakdown mismatch: ' + JSON.stringify(pb));
  assert(pb['new'] + pb.struggling + pb.familiar + pb.proficient + pb.mastered === 150, 'proficiency conservation failed');

  // L1/L2/L3 守恒与掌握率精确度（L1: 30/50=60%, L2: 15/50=30%, L3: 0/50=0%）
  assert(d.byTier.L1.masteryPct === 60 && d.byTier.L2.masteryPct === 30 && d.byTier.L3.masteryPct === 0,
    'tier masteryPct mismatch');
  assert(d.byTier.L1.total + d.byTier.L2.total + d.byTier.L3.total === 150, 'tier total conservation failed');
  assert(d.byTier.L1.mastered + d.byTier.L2.mastered + d.byTier.L3.mastered === d.counts.mastered, 'tier mastered conservation failed');
  assert(d.byTier.L1.wrong + d.byTier.L2.wrong + d.byTier.L3.wrong === d.counts.wrong, 'tier wrong conservation failed');

  // 6 大真言学派总数与各状态严格守恒 = 150
  assert(d.bySchool.length === 6, 'bySchool length != 6');
  var sTot = 0, sMas = 0, sLrn = 0, sWrg = 0, sUns = 0, sDue = 0;
  for (var si = 0; si < d.bySchool.length; si++) {
    var sc = d.bySchool[si];
    assert(sc.mastered + sc.learning + sc.wrong + sc.unseen === sc.total, 'school conservation failed: ' + sc.schoolId);
    sTot += sc.total;
    sMas += sc.mastered;
    sLrn += sc.learning;
    sWrg += sc.wrong;
    sUns += sc.unseen;
    sDue += sc.dueCount;
  }
  assert(sTot === 150 && sMas === 45 && sLrn === 12 && sWrg === 8 && sUns === 85, '6-school global conservation failed');

  // 到期复习数与 pickSm2ReviewQueue 完全对齐（5 到期 mastered + 12 旧档 learning + 8 wrong = 25）
  var fullDue = rules.pickSm2ReviewQueue(vocab, 150, 'all', NOW);
  assert(d.dueReviewCount === 25 && sDue === 25 && fullDue.length === 25,
    'dueReviewCount drift: dashboard=' + d.dueReviewCount + ' schoolSum=' + sDue + ' queue=' + fullDue.length);

  pass('学习数据看板：总掌握/熟练度 5 档/L1-L3 掌握率/6 大真言学派/到期复习数全部严格守恒');
})();

console.log('ALL CHECKS PASSED (' + passCount + '/6 groups). WebView 87 compatible, 100% deterministic.');
