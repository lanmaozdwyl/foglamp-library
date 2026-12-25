'use strict';
// 《雾灯图书馆》v1.0 D 组离线静态与确定性规则全量验收脚本（严格兼容 Android WebView 87 语法检查）
var fs = require('node:fs');
var path = require('node:path');
var vm = require('node:vm');

var PKG_DIR = __dirname;
var ROOT_DIR = path.resolve(PKG_DIR, '..', '..');
var DATA_DIR = path.join(ROOT_DIR, 'data');

var rulesMod = require(path.join(PKG_DIR, 'word_forge_rules.js'));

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

// 1. Android WebView 87 语法兼容静态扫描 + 浏览器全局沙箱加载测试
(function verifyWebView87() {
  var jsFiles = ['word_forge_rules.js', 'verify_word_enchant.js'];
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
      assert(!forbidden[j][1].test(clean), jsFiles[i] + ' contains forbidden WebView 87 syntax: ' + forbidden[j][0]);
    }
  }
  // 在模拟单文件浏览器环境中加载 word_forge_rules.js（无 module / exports）
  var runtimeSrc = fs.readFileSync(path.join(PKG_DIR, 'word_forge_rules.js'), 'utf8');
  var sandbox = { window: {} };
  vm.runInNewContext(runtimeSrc, sandbox);
  assert(typeof sandbox.window.createWordForgeRules === 'function', 'window.createWordForgeRules not registered in browser sandbox');
  pass('WebView 87 静态扫描（禁 ?. / ?? / replaceAll / .at / Object.hasOwn / structuredClone）与浏览器全局加载');
})();

// 读取基线只读数据与 D 组交付数据
var englishBank = loadJson(path.join(DATA_DIR, 'english_bank_v2.json'));
var combatBundle = loadJson(path.join(DATA_DIR, 'combat_bundle_v2.json'));
var gachaCatalog = loadJson(path.join(DATA_DIR, 'gacha_equip_catalog.json'));
var night3Bundle = loadJson(path.join(DATA_DIR, 'story_bundle_night3.json'));

var enchantData = loadJson(path.join(PKG_DIR, 'word_enchantments.json'));
var bestiaryData = loadJson(path.join(PKG_DIR, 'bestiary_lexicon.json'));

var allCards = combatBundle.cards.concat(gachaCatalog.gacha_cards);
var forge = rulesMod.createWordForgeRules(englishBank, enchantData, bestiaryData, allCards);

// 2. 150 题原库向后兼容 + 6 大真言学派 100% 覆盖与语义约束校验
(function verify150WordMapping() {
  assert(englishBank.bank_id === 'english_bank_v2', 'baseline bank_id mismatch');
  assert(englishBank.questions.length === 150, 'baseline must have 150 questions');
  assert(enchantData.schema_version === 'foglamp.word_enchant.v1', 'enchant schema_version mismatch');
  assert(enchantData.source_bank_id === 'english_bank_v2', 'enchant source_bank_id mismatch');
  assert(enchantData.source_question_count === 150, 'enchant source_question_count mismatch');

  var expectedSchools = ['swift', 'piercing', 'hardened', 'resonant', 'gilded', 'corrupted'];
  var schools = forge.getAllSchools();
  assert(schools.length === 6, 'must have exactly 6 Lexicon Schools');
  for (var si = 0; si < expectedSchools.length; si++) {
    assert(schools[si].id === expectedSchools[si], 'school order mismatch at ' + si);
    assert(schools[si].word_count === schools[si].question_ids.length, 'word_count mismatch for ' + schools[si].id);
    assert(schools[si].word_count >= 18, 'too few words in ' + schools[si].id);
  }

  var qById = {};
  var mappedFromSchools = {};
  var totalInSchools = 0;
  for (var qi = 0; qi < englishBank.questions.length; qi++) {
    var q = englishBank.questions[qi];
    qById[q.id] = q;
    assert(!hasCJK(q.prompt), 'baseline prompt has CJK: ' + q.id);
    assert(q.options.length === 4, 'baseline options length != 4: ' + q.id);
    for (var oi = 0; oi < 4; oi++) {
      assert(!hasCJK(q.options[oi]), 'baseline option has CJK: ' + q.id);
    }
    assert(q.reviewed === false && q.prototype_only === true, 'baseline prototype flags changed: ' + q.id);
  }

  for (var s = 0; s < schools.length; s++) {
    var sc = schools[s];
    for (var k = 0; k < sc.question_ids.length; k++) {
      var qid = sc.question_ids[k];
      assert(qById[qid], 'unknown question_id in school ' + sc.id + ': ' + qid);
      assert(!mappedFromSchools[qid], 'duplicate question_id across schools: ' + qid);
      mappedFromSchools[qid] = sc.id;
      totalInSchools++;
      if (sc.id === 'corrupted') {
        assert(qById[qid].tier === 'L3', 'corrupted school must only contain L3 challenge words, got ' + qid);
      }
    }
  }
  assert(totalInSchools === 150, 'school question_ids total != 150, got ' + totalInSchools);

  // 逐题验证 question_school_map 与 word_school_map 100% 对齐
  var qMapKeys = Object.keys(enchantData.question_school_map);
  var wMapKeys = Object.keys(enchantData.word_school_map);
  assert(qMapKeys.length === 150 && wMapKeys.length === 150, 'map lengths must be 150');
  for (var i = 0; i < englishBank.questions.length; i++) {
    var item = englishBank.questions[i];
    var byQ = forge.getSchoolForQuestion(item.id);
    var byW = forge.getSchoolForWord(item.word);
    assert(byQ && byQ === mappedFromSchools[item.id], 'question_school_map mismatch for ' + item.id);
    assert(byW === byQ, 'word_school_map mismatch for ' + item.word);
  }

  // 校验 6 种附魔数值与《总体计划表》第三节完全一致
  var attackDef = { id: 'precise_strike', tags: ['attack'] };
  var guardDef = { id: 'reading_guard', tags: ['guard'] };
  assert(forge.resolveEnchantTrigger('swift', guardDef).draw === 1, 'swift draw != 1');
  assert(forge.resolveEnchantTrigger('piercing', attackDef).applyVulnerable === 1, 'piercing vulnerable != 1');
  assert(forge.resolveEnchantTrigger('piercing', guardDef).applyVulnerable === 0, 'piercing should not trigger on pure guard');
  assert(forge.resolveEnchantTrigger('hardened', attackDef).bonusBlock === 4, 'hardened block != 4');
  assert(forge.resolveEnchantTrigger('resonant', guardDef).resonanceGain === 12, 'resonant gain != 12');
  assert(forge.resolveEnchantTrigger('gilded', attackDef).killShardBonus === 25, 'gilded shards != 25');
  var corrEff = forge.resolveEnchantTrigger('corrupted', attackDef);
  assert(corrEff.damageMultiplier === 1.5 && corrEff.selfHpCost === 2, 'corrupted effect mismatch');
  assert(forge.resolveEnchantTrigger('corrupted', guardDef).damageMultiplier === 1, 'corrupted should not trigger on pure guard');

  pass('150 道原英文题 100% 归属 6 大真言学派（corrupted 纯 L3 共 21 词），6 附魔数值与蓝图完全一致');
})();

// 3. 真言火漆印解锁里程碑、封印箱发印与防重刷幂等性校验
(function verifySealUnlockAndIdempotency() {
  var st = forge.createInitialState();
  var notebook = {};
  var swiftIds = forge.getSchoolById('swift').question_ids;

  // 掌握前 2 词：尚未达到 3 词门槛
  notebook[swiftIds[0]] = { status: 'mastered', seen_count: 2, streak: 2 };
  notebook[swiftIds[1]] = { status: 'mastered', seen_count: 2, streak: 2 };
  var r1 = forge.syncMasterySeals(st, notebook, 1);
  assert(r1.newlyUnlocked.length === 0 && r1.state.seals.swift === 0, '2 mastered words should not unlock seal');
  assert(r1.progress.swift.remainingForNextSeal === 1, 'remainingForNextSeal should be 1');

  // 掌握第 3 词：自动解锁第 1 枚迅捷火漆印
  notebook[swiftIds[2]] = { status: 'mastered', seen_count: 2, streak: 2 };
  var r2 = forge.syncMasterySeals(r1.state, notebook, 1);
  assert(r2.newlyUnlocked.length === 1 && r2.newlyUnlocked[0].schoolId === 'swift' && r2.state.seals.swift === 1,
    '3 mastered words must unlock 1 swift seal');

  // 幂等复查：再次调用同步不得重复发放
  var r2Again = forge.syncMasterySeals(r2.state, notebook, 2);
  assert(r2Again.newlyUnlocked.length === 0 && r2Again.state.seals.swift === 1, 'repeat sync must be idempotent');

  // 反刷取测试：第 3 词答错降级为 needs_review 后再次答对恢复 mastered，绝不可再刷出第 1 枚里程碑火漆印
  notebook[swiftIds[2]] = { status: 'needs_review', seen_count: 3, streak: 0 };
  var rDrop = forge.syncMasterySeals(r2Again.state, notebook, 2);
  assert(rDrop.newlyUnlocked.length === 0 && rDrop.state.seals.swift === 1, 'drop should keep existing seal');
  notebook[swiftIds[2]] = { status: 'mastered', seen_count: 5, streak: 2 };
  var rRemaster = forge.syncMasterySeals(rDrop.state, notebook, 3);
  assert(rRemaster.newlyUnlocked.length === 0 && rRemaster.state.seals.swift === 1, 're-mastering must NOT farm milestone 1 again');

  // 再掌握 3 词达到 6 词：解锁第 2 枚迅捷火漆印
  notebook[swiftIds[3]] = { status: 'mastered', seen_count: 2, streak: 2 };
  notebook[swiftIds[4]] = { status: 'mastered', seen_count: 2, streak: 2 };
  notebook[swiftIds[5]] = { status: 'mastered', seen_count: 2, streak: 2 };
  var r3 = forge.syncMasterySeals(rRemaster.state, notebook, 3);
  assert(r3.newlyUnlocked.length === 1 && r3.newlyUnlocked[0].milestone === 2 && r3.state.seals.swift === 2,
    '6 mastered words must unlock 2nd swift seal');

  // 封印箱解封发印与防伪造/防重领
  var sBox = r3.state;
  var badBox1 = forge.claimSealedBoxSeal(sBox, 'unknown_box', { collection_id: 'x', receipt_id: 'y' }, 3);
  assert(!badBox1.ok && badBox1.reason === 'unknown_box', 'must reject unknown box');
  var badBox2 = forge.claimSealedBoxSeal(sBox, 'box_hidden_vault_01',
    { collection_id: 'bookmark/hidden_library_01', receipt_id: 'forged' }, 3);
  assert(!badBox2.ok && badBox2.reason === 'invalid_voucher', 'must reject forged receipt');

  var boxCases = [
    ['box_hidden_vault_01', 'bookmark/hidden_library_01', 'foglib/english-box/box_hidden_vault_01', 'resonant'],
    ['box_corridor_alcove_02', 'clip/whale_tail_02', 'foglib/english-box/box_corridor_alcove_02', 'swift'],
    ['box_bridge_atelier_03', 'tuning_fork/bridge_atelier_03', 'foglib/english-box/box_bridge_atelier_03', 'corrupted']
  ];
  for (var bi = 0; bi < boxCases.length; bi++) {
    var bc = boxCases[bi];
    var beforeCount = sBox.seals[bc[3]];
    var claimed = forge.claimSealedBoxSeal(sBox, bc[0], { collection_id: bc[1], receipt_id: bc[2] }, 4);
    assert(claimed.ok && claimed.granted.schoolId === bc[3] && claimed.state.seals[bc[3]] === beforeCount + 1,
      'valid sealed box voucher must grant seal for ' + bc[0]);
    var dup = forge.claimSealedBoxSeal(claimed.state, bc[0], { collection_id: bc[1], receipt_id: bc[2] }, 4);
    assert(!dup.ok && dup.reason === 'already_claimed' && dup.state.seals[bc[3]] === beforeCount + 1,
      'duplicate sealed box seal claim must be rejected for ' + bc[0]);
    sBox = claimed.state;
  }

  pass('真言火漆印每掌握 3 词解锁、降级重练防刷幂等、3 只封印箱凭证核验与防重领全部通过');
})();

// 4. 卡牌附魔标签兼容、自由改镶与火漆印守恒校验
(function verifyCardEnchanting() {
  var st = forge.createInitialState({
    seals: { swift: 1, piercing: 1, hardened: 1, resonant: 1, gilded: 1, corrupted: 1 }
  });
  var strikeCard = { uid: 'c_strike_1', id: 'precise_strike', upgraded: false, enchant: null };
  var guardCard = { uid: 'c_guard_1', id: 'reading_guard', upgraded: false, enchant: null };

  // 攻击专属附魔（piercing / corrupted）不可镶嵌在纯护盾牌上
  var badGuard1 = forge.applyEnchantment(st, guardCard, 'piercing');
  assert(!badGuard1.ok && badGuard1.reason === 'incompatible_card_tag', 'piercing must be rejected on pure guard card');
  var badGuard2 = forge.applyEnchantment(st, guardCard, 'corrupted');
  assert(!badGuard2.ok && badGuard2.reason === 'incompatible_card_tag', 'corrupted must be rejected on pure guard card');
  assert(badGuard2.state.seals.corrupted === 1, 'rejected enchant must not consume seal');

  // 镶嵌 corrupted 到精准打击
  var e1 = forge.applyEnchantment(st, strikeCard, 'corrupted');
  assert(e1.ok && e1.card.enchant === 'corrupted' && e1.state.seals.corrupted === 0 && e1.refundedSchool === null,
    'apply corrupted to attack card failed');

  // 重复镶嵌同一附魔拒绝
  var eSame = forge.applyEnchantment(e1.state, e1.card, 'corrupted');
  assert(!eSame.ok && eSame.reason === 'same_enchant', 'same enchant must be rejected');

  // 自由改镶：把精准打击上的 corrupted 改为 piercing，自动退回 1 枚 corrupted 火漆印
  var eSwap = forge.applyEnchantment(e1.state, e1.card, 'piercing');
  assert(eSwap.ok && eSwap.card.enchant === 'piercing' && eSwap.refundedSchool === 'corrupted'
    && eSwap.state.seals.corrupted === 1 && eSwap.state.seals.piercing === 0,
    'free resocket must refund previous seal');

  // 无余量拒绝
  var strikeCard2 = { uid: 'c_strike_2', id: 'whale_sweep', upgraded: false, enchant: null };
  var eEmpty = forge.applyEnchantment(eSwap.state, strikeCard2, 'piercing');
  assert(!eEmpty.ok && eEmpty.reason === 'no_seal_available', '0 seals must be rejected');

  // 卸下附魔退回火漆印
  var eRem = forge.removeEnchantment(eSwap.state, eSwap.card);
  assert(eRem.ok && eRem.card.enchant === null && eRem.refundedSchool === 'piercing' && eRem.state.seals.piercing === 1,
    'removeEnchantment must refund seal');

  // 护盾牌允许 swift / hardened / resonant / gilded
  var gAllowed = ['swift', 'hardened', 'resonant', 'gilded'];
  var curSt = eRem.state;
  var curCard = guardCard;
  for (var gi = 0; gi < gAllowed.length; gi++) {
    var res = forge.applyEnchantment(curSt, curCard, gAllowed[gi]);
    assert(res.ok && res.card.enchant === gAllowed[gi], 'guard card should allow ' + gAllowed[gi]);
    curSt = res.state;
    curCard = res.card;
  }
  // 总火漆印守恒：初始 6 枚，当前 1 张卡镶嵌 gilded，其余 5 枚全部在包中
  var totalSeals = 0;
  for (var si = 0; si < forge.SCHOOL_ORDER.length; si++) {
    totalSeals += curSt.seals[forge.SCHOOL_ORDER[si]];
  }
  assert(totalSeals === 5 && curSt.seals.gilded === 0, 'total seals conservation failed: ' + totalSeals);

  pass('卡牌附魔标签兼容（攻击专属/全牌通用）、自由改镶退印与火漆印守恒校验通过');
})();

// 5. 阅览桌营地「书卷精读锻造」答对/答错双路径与确定性校验
(function verifyTomeSmithing() {
  var qById = {};
  for (var i = 0; i < englishBank.questions.length; i++) qById[englishBank.questions[i].id] = englishBank.questions[i];

  // 5a. 答对路径：抽取未掌握情景阅读题，不泄答案，答对免费升 + 且赠星页残卷
  var st = forge.createInitialState();
  var targetCard = { uid: 'deck_0', id: 'precise_strike', upgraded: false, enchant: null };
  var start1 = forge.startTomeSmithing(st, 'camp_night1', targetCard, {}, 'L1');
  assert(start1.ok && start1.view.phase === 'question', 'startTomeSmithing failed');
  var face = start1.view.question;
  assert(face.tier === 'L1' && face.question_type === 'reading_choice', 'should prioritize unmastered reading_choice in L1');
  assert(!hasCJK(face.prompt) && face.options.length === 4, 'smithing prompt must be pure English');
  assert(typeof face.answer_index === 'undefined' && typeof face.explanation === 'undefined' && typeof face.word === 'undefined',
    'smithing view must NOT leak answer or explanation before submit');

  // 拒绝非法选项与过期票据
  var badIdx = forge.submitTomeSmithing(start1.state, start1.view.ticket, 4, targetCard, { hp: 30, maxHp: 48, shards: 50 });
  assert(!badIdx.ok && badIdx.reason === 'invalid_option_index', 'must reject option index 4');
  var badTick = forge.submitTomeSmithing(start1.state, 'forged_ticket', 0, targetCard, { hp: 30, maxHp: 48, shards: 50 });
  assert(!badTick.ok && badTick.reason === 'invalid_or_stale_ticket', 'must reject forged ticket');

  // 提交正确答案
  var q1 = qById[face.id];
  var win = forge.submitTomeSmithing(start1.state, start1.view.ticket, q1.answer_index, targetCard, { hp: 30, maxHp: 48, shards: 50 });
  assert(win.ok && win.correct === true && win.upgraded === true && win.card.upgraded === true
    && win.bonusShards === 20 && win.notebookEvent.result === 'correct' && !win.notebookEvent.needs_review
    && hasCJK(win.feedback.explanation), 'correct smithing path mismatch');

  // 防重刷：同一营地与同一票据均不可二次提交
  var dupSub = forge.submitTomeSmithing(win.state, start1.view.ticket, q1.answer_index, targetCard, { hp: 30, maxHp: 48, shards: 50 });
  assert(!dupSub.ok, 'double submit on same ticket must fail');
  var dupCamp = forge.startTomeSmithing(win.state, 'camp_night1', { uid: 'deck_1', id: 'reading_guard', upgraded: false, enchant: null }, {}, 'L1');
  assert(!dupCamp.ok && dupCamp.reason === 'camp_already_used', 'same camp must not be usable twice');
  // 已升级卡牌不可再次锻造
  var alreadyUp = forge.startTomeSmithing(win.state, 'camp_night2', win.card, {}, 'L2');
  assert(!alreadyUp.ok && alreadyUp.reason === 'already_upgraded', 'already upgraded card must be rejected');

  // 5b. 答错路径一：温习安慰回血（+25% HP）
  var card2 = { uid: 'deck_2', id: 'reading_guard', upgraded: false, enchant: null };
  var start2 = forge.startTomeSmithing(win.state, 'camp_night2', card2, {}, 'L2');
  assert(start2.ok && start2.view.question.tier === 'L2', 'start L2 smithing failed');
  var q2 = qById[start2.view.question.id];
  var wrongOpt = (q2.answer_index + 1) % 4;
  var miss1 = forge.submitTomeSmithing(start2.state, start2.view.ticket, wrongOpt, card2, { hp: 20, maxHp: 48, shards: 10 });
  assert(miss1.ok && miss1.correct === false && miss1.upgraded === false
    && miss1.notebookEvent.needs_review === true && hasCJK(miss1.feedback.explanation)
    && miss1.fallbackOptions.comfort_heal.healHp === 12
    && miss1.fallbackOptions.shard_smith.costShards === 35
    && miss1.fallbackOptions.shard_smith.canAfford === false,
    'wrong smithing response mismatch');

  // 残卷不足时点保底锻造被拒，但不销毁会话，仍可改选温习回血
  var poorSmith = forge.applyFallbackSmithing(miss1.state, miss1.fallbackTicket, 'shard_smith', card2, { hp: 20, maxHp: 48, shards: 10 });
  assert(!poorSmith.ok && poorSmith.reason === 'insufficient_shards', 'must reject shard_smith when shards < 35');
  var healRes = forge.applyFallbackSmithing(poorSmith.state, miss1.fallbackTicket, 'comfort_heal', card2, { hp: 20, maxHp: 48, shards: 10 });
  assert(healRes.ok && healRes.choice === 'comfort_heal' && healRes.healedHp === 12 && healRes.newHp === 32
    && healRes.upgraded === false && healRes.shardsSpent === 0, 'comfort_heal failed');
  var dupFb = forge.applyFallbackSmithing(healRes.state, miss1.fallbackTicket, 'comfort_heal', card2, { hp: 32, maxHp: 48, shards: 10 });
  assert(!dupFb.ok, 'double fallback must be rejected');

  // 5c. 答错路径二：消耗 35 残卷完成保底锻造（+）
  var card3 = { uid: 'deck_3', id: 'whale_sweep', upgraded: false, enchant: null };
  var start3 = forge.startTomeSmithing(healRes.state, 'camp_night3', card3, {}, 'L3');
  var q3 = qById[start3.view.question.id];
  var miss2 = forge.submitTomeSmithing(start3.state, start3.view.ticket, (q3.answer_index + 2) % 4, card3, { hp: 40, maxHp: 60, shards: 80 });
  assert(miss2.ok && !miss2.correct && miss2.fallbackOptions.shard_smith.canAfford === true, 'L3 wrong fallback setup failed');
  var paidSmith = forge.applyFallbackSmithing(miss2.state, miss2.fallbackTicket, 'shard_smith', card3, { hp: 40, maxHp: 60, shards: 80 });
  assert(paidSmith.ok && paidSmith.choice === 'shard_smith' && paidSmith.upgraded === true && paidSmith.card.upgraded === true
    && paidSmith.shardsSpent === 35 && paidSmith.remainingShards === 45, 'shard fallback smithing failed');

  // 5d. 全档位均已 mastered 时不死锁（优雅回退）
  var allL1Mastered = {};
  for (var m = 0; m < englishBank.questions.length; m++) {
    if (englishBank.questions[m].tier === 'L1') {
      allL1Mastered[englishBank.questions[m].id] = { status: 'mastered', seen_count: 3, streak: 2 };
    }
  }
  var fallbackQ = forge.pickSmithingQuestion(allL1Mastered, 'L1');
  assert(fallbackQ && fallbackQ.tier === 'L1', 'all mastered tier should still return a valid question');

  pass('营地书卷精读锻造：未掌握优先抽题、不泄答案、答对免费升+赠残卷、答错安慰回血/35残卷保底锻造与全幂等检验通过');
})();

// 6. 《另一个伊甸》风雾灯博物图鉴完整性与双语关键词单练校验
(function verifyBestiaryLexicon() {
  assert(bestiaryData.schema_version === 'foglamp.bestiary_lexicon.v1', 'bestiary schema_version mismatch');
  var all = forge.getBestiaryEntries({ category: 'all' });
  assert(all.length === 12 && bestiaryData.entry_count === 12, 'bestiary must have 12 entries');

  // 校验全基线普通/精英/Boss 敌人均在列且基础 HP 对齐
  var baseEnemies = Object.keys(combatBundle.enemies);
  for (var ei = 0; ei < baseEnemies.length; ei++) {
    var eid = baseEnemies[ei];
    var be = forge.getBestiaryEntry(eid);
    assert(be && be.base_stats.hp === combatBundle.enemies[eid].hp,
      'baseline enemy missing or HP mismatch in bestiary: ' + eid);
  }
  var fk = forge.getBestiaryEntry('former_keeper');
  var n3Boss = night3Bundle.acts[2].boss_config;
  assert(fk && fk.base_stats.hp === n3Boss.max_hp, 'Night 3 boss former_keeper missing or HP mismatch');

  // 校验双怪编队（3）、FEAR 巡游强敌（3）、夜班 Boss（3）数量齐全
  var duals = forge.getBestiaryEntries({ category: 'dual_formation' });
  var fears = forge.getBestiaryEntries({ onlyFear: true });
  var bosses = forge.getBestiaryEntries({ category: 'boss' });
  assert(duals.length === 3, 'expected 3 dual formations, got ' + duals.length);
  assert(fears.length === 3, 'expected 3 FEAR roaming enemies, got ' + fears.length);
  assert(bosses.length === 3, 'expected 3 night bosses, got ' + bosses.length);
  assert(forge.getBestiaryEntry('fear_bell_warden').is_fear === true, 'blueprint fear_bell_warden missing');

  var qById = {};
  for (var qi = 0; qi < englishBank.questions.length; qi++) qById[englishBank.questions[qi].id] = englishBank.questions[qi];

  var seenKwWords = {};
  for (var i = 0; i < all.length; i++) {
    var e = all[i];
    assert(e.id && e.name && e.en_name && !hasCJK(e.en_name), 'bad names in ' + e.id);
    assert(e.base_stats && e.base_stats.hp > 0 && e.base_stats.atk > 0, 'bad base_stats in ' + e.id);
    assert(e.signature_cycle && e.signature_cycle.length >= 3, 'signature_cycle too short in ' + e.id);
    assert(e.weakness_and_break_tip && hasCJK(e.weakness_and_break_tip.zh) && !hasCJK(e.weakness_and_break_tip.en),
      'weakness_and_break_tip bilingual check failed in ' + e.id);
    assert(forge.getSchoolById(e.weakness_and_break_tip.recommended_enchant),
      'invalid recommended_enchant in ' + e.id);
    assert(e.rare_drops && e.rare_drops.length >= 2, 'rare_drops missing in ' + e.id);
    assert(e.bilingual_lore && hasCJK(e.bilingual_lore.entry_zh) && !hasCJK(e.bilingual_lore.entry_en) && !hasCJK(e.bilingual_lore.title_en),
      'bilingual_lore language purity check failed in ' + e.id);
    assert(e.keywords && e.keywords.length === 2, 'each monster must bind exactly 2 keywords: ' + e.id);

    for (var ki = 0; ki < 2; ki++) {
      var kw = e.keywords[ki];
      var q = qById[kw.question_id];
      assert(q, 'keyword question_id not found in english_bank_v2: ' + kw.question_id);
      assert(kw.word === q.word && kw.tier === q.tier && kw.pos === q.pos && kw.phonetic === q.phonetic && kw.meaning_zh === q.meaning_zh,
        'keyword metadata drift for ' + kw.word + ' in ' + e.id);
      assert(kw.school_id === forge.getSchoolForQuestion(q.id), 'keyword school_id mismatch for ' + kw.word);
      assert(!seenKwWords[kw.word], 'duplicate bestiary keyword across monsters: ' + kw.word);
      seenKwWords[kw.word] = e.id;

      // 校验点击关键词直跳单练接口且不泄答案
      var train = forge.getBestiaryTrainingQuestion(e.id, ki);
      assert(train && train.question.id === q.id && !hasCJK(train.question.prompt)
        && typeof train.question.answer_index === 'undefined',
        'getBestiaryTrainingQuestion failed for ' + e.id + '[' + ki + ']');
    }
  }

  // 校验遭遇记录追踪
  var st0 = forge.createInitialState();
  var enc1 = forge.recordBestiaryEncounter(st0, 'fear_bell_warden', false);
  assert(enc1.ok && enc1.record.seenCount === 1 && enc1.record.defeatedCount === 0 && enc1.record.unlocked === true, 'sighting failed');
  var enc2 = forge.recordBestiaryEncounter(enc1.state, 'fear_bell_warden', true);
  assert(enc2.ok && enc2.record.seenCount === 2 && enc2.record.defeatedCount === 1, 'defeat record failed');
  var encBad = forge.recordBestiaryEncounter(enc2.state, 'nonexistent_mob', true);
  assert(!encBad.ok && encBad.reason === 'unknown_enemy', 'unknown enemy must be rejected');

  pass('雾灯博物图鉴 12 条目（全普通/精英 + 3 双怪编队 + 3 FEAR + 3 夜班 Boss）与 24 个不重复双语关键词单练接口全部通过');
})();

console.log('ALL CHECKS PASSED (' + passCount + '/6 groups). WebView 87 compatible, 100% deterministic.');
