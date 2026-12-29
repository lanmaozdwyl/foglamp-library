// 《雾灯图书馆》v1.1.0 游商英文砍价试炼 × 奇遇石碑英文谜题 × SM-2 间隔复习与学习看板
// 严格兼容 Android WebView 87（纯 ES5 语法，零外部依赖、零网络调用、100% 兼容旧 S.vocab 存档）
(function (root) {
  'use strict';

  var TIERS = ['L1', 'L2', 'L3'];
  var SCHOOL_ORDER = ['swift', 'piercing', 'hardened', 'resonant', 'gilded', 'corrupted'];
  var DEFAULT_DAY_MS = 86400000;

  function isPlainObject(v) {
    return !!v && typeof v === 'object' && Object.prototype.toString.call(v) === '[object Object]';
  }

  function isInt(v) {
    return typeof v === 'number' && isFinite(v) && Math.floor(v) === v;
  }

  function isNum(v) {
    return typeof v === 'number' && isFinite(v);
  }

  function hasKey(obj, key) {
    return isPlainObject(obj) && Object.prototype.hasOwnProperty.call(obj, key);
  }

  function arrayContains(arr, target) {
    if (!arr || !arr.length) return false;
    for (var i = 0; i < arr.length; i++) {
      if (arr[i] === target) return true;
    }
    return false;
  }

  function cloneDeep(val) {
    if (val === null || typeof val !== 'object') return val;
    if (Object.prototype.toString.call(val) === '[object Array]') {
      var arr = [];
      for (var i = 0; i < val.length; i++) arr.push(cloneDeep(val[i]));
      return arr;
    }
    var out = {};
    var ks = Object.keys(val);
    for (var j = 0; j < ks.length; j++) {
      out[ks[j]] = cloneDeep(val[ks[j]]);
    }
    return out;
  }

  function round1(n) {
    return Math.round(n * 10) / 10;
  }

  function round2(n) {
    return Math.round(n * 100) / 100;
  }

  function clamp(v, lo, hi) {
    if (v < lo) return lo;
    if (v > hi) return hi;
    return v;
  }

  function createHaggleSm2Rules(englishBank, enchantData, haggleSm2Data) {
    if (!isPlainObject(englishBank) || !englishBank.questions || !englishBank.questions.length) {
      throw new Error('createHaggleSm2Rules: invalid englishBank');
    }
    if (!isPlainObject(enchantData) || !enchantData.schools || !isPlainObject(enchantData.question_school_map)) {
      throw new Error('createHaggleSm2Rules: invalid enchantData');
    }
    if (!isPlainObject(haggleSm2Data) || !isPlainObject(haggleSm2Data.merchant_haggle) || !haggleSm2Data.tablet_riddles) {
      throw new Error('createHaggleSm2Rules: invalid haggleSm2Data');
    }

    var questions = englishBank.questions;
    var questionById = {};
    var questionIndexById = {};
    for (var qi = 0; qi < questions.length; qi++) {
      questionById[questions[qi].id] = questions[qi];
      questionIndexById[questions[qi].id] = qi;
    }

    var qSchoolMap = enchantData.question_school_map;
    var schoolById = {};
    for (var si = 0; si < enchantData.schools.length; si++) {
      schoolById[enchantData.schools[si].id] = enchantData.schools[si];
    }

    var haggleCfg = haggleSm2Data.merchant_haggle;
    var discountPctCfg = isInt(haggleCfg.discount_pct) ? haggleCfg.discount_pct : 30;
    var haggleReceiptPrefix = haggleCfg.receipt_prefix || 'haggle/';
    var tradeByTier = isPlainObject(haggleCfg.trade_priority_by_tier) ? haggleCfg.trade_priority_by_tier : {};
    var haggleCopy = isPlainObject(haggleCfg.ui_copy) ? haggleCfg.ui_copy : {};

    var riddleList = haggleSm2Data.tablet_riddles;
    var riddleById = {};
    for (var ri = 0; ri < riddleList.length; ri++) {
      riddleById[riddleList[ri].id] = riddleList[ri];
    }

    var sm2 = isPlainObject(haggleSm2Data.sm2_config) ? haggleSm2Data.sm2_config : {};
    var DAY_MS = isInt(sm2.day_ms) && sm2.day_ms > 0 ? sm2.day_ms : DEFAULT_DAY_MS;
    var DEFAULT_EASE = isNum(sm2.default_ease) ? sm2.default_ease : 2.5;
    var MIN_EASE = isNum(sm2.min_ease) ? sm2.min_ease : 1.3;
    var MAX_EASE = isNum(sm2.max_ease) ? sm2.max_ease : 3.0;
    var EASE_BONUS = isNum(sm2.ease_bonus_correct) ? sm2.ease_bonus_correct : 0.1;
    var EASE_PENALTY = isNum(sm2.ease_penalty_wrong) ? sm2.ease_penalty_wrong : 0.25;
    var EASE_STREAK_PENALTY = isNum(sm2.ease_penalty_streak_wrong) ? sm2.ease_penalty_streak_wrong : 0.1;
    var INIT_INTERVALS = (sm2.initial_intervals_days && sm2.initial_intervals_days.length >= 2)
      ? sm2.initial_intervals_days
      : [1, 3];
    var MAX_INTERVAL = isInt(sm2.max_interval_days) && sm2.max_interval_days > 0 ? sm2.max_interval_days : 60;
    var MASTERY_STREAK = isInt(sm2.mastery_streak_threshold) && sm2.mastery_streak_threshold > 0
      ? sm2.mastery_streak_threshold
      : 2;
    var LONG_TERM_DAYS = isInt(sm2.long_term_mastery_interval_days) ? sm2.long_term_mastery_interval_days : 7;
    var DAILY_GRADES = sm2.daily_grades || [];

    // 奇遇石碑一次性票据存储（实例级私有，防伪造与防重放）
    var riddleSeq = 0;
    var riddleSessions = {};
    var resolvedRiddleNodes = {};

    function getSeen(rec) {
      if (!isPlainObject(rec)) return 0;
      if (isInt(rec.seen) && rec.seen >= 0) return rec.seen;
      if (isInt(rec.seen_count) && rec.seen_count >= 0) return rec.seen_count;
      return 0;
    }

    function getRight(rec) {
      if (!isPlainObject(rec)) return 0;
      if (isInt(rec.right) && rec.right >= 0) return rec.right;
      if (isInt(rec.correct_count) && rec.correct_count >= 0) return rec.correct_count;
      return 0;
    }

    function getWrong(rec) {
      if (!isPlainObject(rec)) return 0;
      if (isInt(rec.wrong) && rec.wrong >= 0) return rec.wrong;
      if (isInt(rec.wrong_count) && rec.wrong_count >= 0) return rec.wrong_count;
      return 0;
    }

    function normalizeStatus(rec) {
      if (!isPlainObject(rec) || getSeen(rec) === 0) return 'unseen';
      if (rec.status === 'wrong' || rec.status === 'needs_review') return 'wrong';
      if (rec.status === 'mastered') return 'mastered';
      if (rec.status === 'learning') return 'learning';
      if (isInt(rec.streak) && rec.streak >= MASTERY_STREAK) return 'mastered';
      return 'learning';
    }

    function isMastered(rec) {
      return normalizeStatus(rec) === 'mastered';
    }

    function buildQuestionFace(q) {
      return {
        id: q.id,
        tier: q.tier,
        tier_label: q.tier_label,
        question_type: q.question_type,
        school_id: hasKey(qSchoolMap, q.id) ? qSchoolMap[q.id] : null,
        prompt: q.prompt,
        options: q.options.slice()
      };
    }

    function buildFeedback(q, selectedIndex) {
      return {
        question_id: q.id,
        school_id: hasKey(qSchoolMap, q.id) ? qSchoolMap[q.id] : null,
        prompt: q.prompt,
        picked: q.options[selectedIndex],
        answer: q.options[q.answer_index],
        answer_index: q.answer_index,
        correct: selectedIndex === q.answer_index,
        word: q.word,
        pos: q.pos,
        phonetic: q.phonetic,
        meaning_zh: q.meaning_zh,
        explanation: q.explanation,
        collocation: q.collocation,
        example_en: q.example_en,
        example_zh: q.example_zh,
        source_label: q.source_label
      };
    }

    function typeRank(qType) {
      var order = haggleCfg.prefer_question_types || ['reading_choice', 'context_choice', 'definition_choice'];
      for (var i = 0; i < order.length; i++) {
        if (order[i] === qType) return i;
      }
      return order.length;
    }

    function pickBestFromIds(idList, vocabState, onlyUnmastered) {
      var vocab = isPlainObject(vocabState) ? vocabState : {};
      var cands = [];
      for (var i = 0; i < idList.length; i++) {
        var qid = idList[i];
        var q = questionById[qid];
        if (!q) continue;
        var rec = hasKey(vocab, qid) ? vocab[qid] : null;
        var st = normalizeStatus(rec);
        if (onlyUnmastered && st === 'mastered') continue;
        var seen = getSeen(rec);
        var sRank = 3;
        if (st === 'unseen') sRank = 0;
        else if (st === 'wrong') sRank = 1;
        else if (st === 'learning') sRank = 2;
        cands.push({
          q: q,
          tRank: typeRank(q.question_type),
          sRank: sRank,
          seen: seen,
          order: i,
          bankIdx: questionIndexById[qid]
        });
      }
      cands.sort(function (a, b) {
        if (a.tRank !== b.tRank) return a.tRank - b.tRank;
        if (a.sRank !== b.sRank) return a.sRank - b.sRank;
        if (a.seen !== b.seen) return a.seen - b.seen;
        if (a.order !== b.order) return a.order - b.order;
        return a.bankIdx - b.bankIdx;
      });
      return cands.length ? cands[0].q : null;
    }

    // === 一、游商英文砍价试炼 ===

    function createInitialHaggleState(saved) {
      var s = isPlainObject(saved) ? cloneDeep(saved) : {};
      var stats = isPlainObject(s.stats) ? s.stats : {};
      return {
        shops: isPlainObject(s.shops) ? s.shops : {},
        activeHaggle: isPlainObject(s.activeHaggle) ? s.activeHaggle : null,
        stats: {
          hagglesAttempted: isInt(stats.hagglesAttempted) ? stats.hagglesAttempted : 0,
          hagglesWon: isInt(stats.hagglesWon) ? stats.hagglesWon : 0
        }
      };
    }

    function pickHaggleQuestion(vocabState, preferredTier) {
      var tier = (typeof preferredTier === 'string' && arrayContains(TIERS, preferredTier)) ? preferredTier : 'L1';
      var tierTradeIds = hasKey(tradeByTier, tier) ? tradeByTier[tier] : [];
      var allTradeIds = [];
      for (var ti = 0; ti < TIERS.length; ti++) {
        var list = tradeByTier[TIERS[ti]] || [];
        for (var j = 0; j < list.length; j++) allTradeIds.push(list[j]);
      }
      var tierAllIds = [];
      var bankAllIds = [];
      for (var qi = 0; qi < questions.length; qi++) {
        bankAllIds.push(questions[qi].id);
        if (questions[qi].tier === tier) tierAllIds.push(questions[qi].id);
      }

      return pickBestFromIds(tierTradeIds, vocabState, true)
        || pickBestFromIds(tierAllIds, vocabState, true)
        || pickBestFromIds(tierTradeIds, vocabState, false)
        || pickBestFromIds(allTradeIds, vocabState, true)
        || pickBestFromIds(bankAllIds, vocabState, false);
    }

    function startMerchantHaggle(haggleState, shopNodeId, vocabState, preferredTier) {
      var st = createInitialHaggleState(haggleState);
      if (typeof shopNodeId !== 'string' || !shopNodeId) {
        return { ok: false, reason: 'invalid_shop_node', state: st };
      }
      if (hasKey(st.shops, shopNodeId)) {
        return { ok: false, reason: 'shop_already_haggled', state: st };
      }
      if (st.activeHaggle && st.activeHaggle.shopNodeId === shopNodeId) {
        return { ok: false, reason: 'haggle_already_active', state: st };
      }
      var q = pickHaggleQuestion(vocabState, preferredTier);
      if (!q) {
        return { ok: false, reason: 'no_question_available', state: st };
      }
      var ticket = haggleReceiptPrefix + shopNodeId + '/' + q.id;
      st.activeHaggle = {
        ticket: ticket,
        shopNodeId: shopNodeId,
        questionId: q.id,
        tier: q.tier,
        discountPct: discountPctCfg
      };
      return {
        ok: true,
        state: st,
        view: {
          phase: 'question',
          ticket: ticket,
          shopNodeId: shopNodeId,
          discountPct: discountPctCfg,
          titleZh: haggleCopy.title_zh || '游商英文砍价试炼',
          promptZh: haggleCopy.prompt_zh || '',
          question: buildQuestionFace(q)
        }
      };
    }

    function submitMerchantHaggle(haggleState, ticket, selectedIndex) {
      var st = createInitialHaggleState(haggleState);
      var active = st.activeHaggle;
      if (!active || active.ticket !== ticket) {
        return { ok: false, reason: 'invalid_or_stale_ticket', state: createInitialHaggleState(haggleState) };
      }
      if (!isInt(selectedIndex) || selectedIndex < 0 || selectedIndex > 3) {
        return { ok: false, reason: 'invalid_option_index', state: createInitialHaggleState(haggleState) };
      }
      var q = questionById[active.questionId];
      if (!q) {
        return { ok: false, reason: 'question_missing', state: createInitialHaggleState(haggleState) };
      }
      var correct = selectedIndex === q.answer_index;
      var discountPct = correct ? active.discountPct : 0;
      var voucher = correct ? {
        shopNodeId: active.shopNodeId,
        discountPct: discountPct,
        receiptId: haggleReceiptPrefix + active.shopNodeId
      } : null;

      st.shops[active.shopNodeId] = {
        attempted: true,
        won: correct,
        discountPct: discountPct,
        questionId: q.id
      };
      st.activeHaggle = null;
      st.stats.hagglesAttempted = st.stats.hagglesAttempted + 1;
      if (correct) st.stats.hagglesWon = st.stats.hagglesWon + 1;

      var feedback = buildFeedback(q, selectedIndex);
      var notebookEvent = {
        event_id: 'haggle/' + active.shopNodeId + '/' + q.id,
        question_id: q.id,
        selected_index: selectedIndex,
        result: correct ? 'correct' : 'wrong',
        needs_review: !correct,
        word: q.word,
        tier: q.tier,
        school_id: hasKey(qSchoolMap, q.id) ? qSchoolMap[q.id] : null
      };

      return {
        ok: true,
        correct: correct,
        shopNodeId: active.shopNodeId,
        discountPct: discountPct,
        allowFullPrice: true,
        voucher: voucher,
        messageZh: correct
          ? (haggleCopy.win_zh || '砍价成功！全场享 7 折优惠！')
          : (haggleCopy.fail_zh || '词条已加入错题本，可照常原价购物。'),
        feedback: feedback,
        notebookEvent: notebookEvent,
        state: st
      };
    }

    function applyHaggleDiscount(basePrice, discountPct) {
      if (!isInt(basePrice) || basePrice <= 0) return 0;
      if (!isInt(discountPct) || discountPct <= 0) return basePrice;
      var pct = clamp(discountPct, 0, 90);
      return Math.max(1, Math.round(basePrice * (100 - pct) / 100));
    }

    // === 二、奇遇石碑英文谜题 ===

    function getTabletRiddles() {
      return cloneDeep(riddleList);
    }

    function getTabletRiddleById(riddleId) {
      return hasKey(riddleById, riddleId) ? cloneDeep(riddleById[riddleId]) : null;
    }

    function startTabletRiddle(riddleId, vocabState, preferredTier, eventNodeId, savedQuestionId) {
      if (typeof riddleId !== 'string' || !hasKey(riddleById, riddleId)) {
        return { ok: false, reason: 'unknown_riddle' };
      }
      if (typeof eventNodeId === 'string' && eventNodeId && resolvedRiddleNodes[eventNodeId]) {
        return { ok: false, reason: 'riddle_node_already_resolved' };
      }
      var spec = riddleById[riddleId];
      var pools = spec.question_pools_by_tier || {};
      var tier = (typeof preferredTier === 'string' && arrayContains(TIERS, preferredTier)) ? preferredTier : 'L2';
      var tierIds = pools[tier] || [];
      var allPoolIds = [];
      for (var ti = 0; ti < TIERS.length; ti++) {
        var list = pools[TIERS[ti]] || [];
        for (var j = 0; j < list.length; j++) allPoolIds.push(list[j]);
      }

      // 只恢复属于这块碑的题目。票据在当前会话重新签发。
      var q = (arrayContains(allPoolIds, savedQuestionId) && questionById[savedQuestionId])
        || pickBestFromIds(tierIds, vocabState, true)
        || pickBestFromIds(allPoolIds, vocabState, true)
        || pickBestFromIds(tierIds, vocabState, false)
        || pickBestFromIds(allPoolIds, vocabState, false);
      if (!q) {
        return { ok: false, reason: 'no_question_available' };
      }

      riddleSeq++;
      var ticket = 'riddle/' + riddleId + '/' + riddleSeq + '/' + q.id;
      riddleSessions[ticket] = {
        riddleId: riddleId,
        questionId: q.id,
        tier: q.tier,
        eventNodeId: (typeof eventNodeId === 'string' && eventNodeId) ? eventNodeId : '',
        consumed: false
      };

      return {
        ok: true,
        ticket: ticket,
        riddle: {
          id: spec.id,
          title_zh: spec.title_zh,
          title_en: spec.title_en,
          zone_hint: spec.zone_hint,
          lore_zh: spec.lore_zh,
          lore_en: spec.lore_en,
          reward_preview_zh: spec.reward_on_correct ? spec.reward_on_correct.label_zh : ''
        },
        question: buildQuestionFace(q)
      };
    }

    function submitTabletRiddle(ticket, selectedIndex) {
      if (typeof ticket !== 'string' || !hasKey(riddleSessions, ticket)) {
        return { ok: false, reason: 'invalid_riddle_ticket' };
      }
      var session = riddleSessions[ticket];
      if (session.consumed) {
        return { ok: false, reason: 'riddle_ticket_already_used' };
      }
      // 暂离重进可能为同一节点签发多张票据，任意一张结算后其余票据同步失效。
      if (session.eventNodeId && resolvedRiddleNodes[session.eventNodeId]) {
        return { ok: false, reason: 'riddle_node_already_resolved' };
      }
      if (!isInt(selectedIndex) || selectedIndex < 0 || selectedIndex > 3) {
        return { ok: false, reason: 'invalid_option_index' };
      }
      var spec = riddleById[session.riddleId];
      var q = questionById[session.questionId];
      if (!spec || !q) {
        return { ok: false, reason: 'riddle_data_missing' };
      }

      session.consumed = true;
      if (session.eventNodeId) {
        resolvedRiddleNodes[session.eventNodeId] = true;
      }

      var correct = selectedIndex === q.answer_index;
      var feedback = buildFeedback(q, selectedIndex);
      var notebookEvent = {
        event_id: ticket,
        question_id: q.id,
        selected_index: selectedIndex,
        result: correct ? 'correct' : 'wrong',
        needs_review: !correct,
        word: q.word,
        tier: q.tier,
        school_id: hasKey(qSchoolMap, q.id) ? qSchoolMap[q.id] : null
      };

      return {
        ok: true,
        correct: correct,
        riddleId: spec.id,
        reward: correct ? cloneDeep(spec.reward_on_correct) : null,
        consolation: correct ? null : cloneDeep(spec.on_wrong),
        feedback: feedback,
        notebookEvent: notebookEvent
      };
    }

    // === 三、SM-2 轻量间隔复习与学习数据看板 ===

    function computeProficiency(status, intervalDays) {
      if (status === 'unseen') return 'new';
      if (status === 'wrong') return 'struggling';
      if (status === 'learning') return 'familiar';
      if (status === 'mastered') {
        return (isNum(intervalDays) && intervalDays >= LONG_TERM_DAYS) ? 'mastered' : 'proficient';
      }
      return 'familiar';
    }

    // 100% 向后兼容现行 S.vocab[qid]（{ seen, right, wrong, streak, status }），无损附加 SM-2 字段
    function updateSm2Record(prevRec, correct, nowMs) {
      var ts = isNum(nowMs) && nowMs >= 0 ? Math.floor(nowMs) : Date.now();
      var prev = isPlainObject(prevRec) ? prevRec : {};
      var prevSeen = getSeen(prev);
      var prevRight = getRight(prev);
      var prevWrong = getWrong(prev);
      var prevStatus = normalizeStatus(prev);
      var prevStreak = isInt(prev.streak) && prev.streak >= 0
        ? prev.streak
        : (prevStatus === 'mastered' ? MASTERY_STREAK : (prevStatus === 'learning' ? 1 : 0));
      var prevWrongStreak = isInt(prev.wrongStreak) && prev.wrongStreak >= 0
        ? prev.wrongStreak
        : (isInt(prev.wrong_streak) && prev.wrong_streak >= 0
          ? prev.wrong_streak
          : (prevStatus === 'wrong' ? 1 : 0));
      var prevEase = isNum(prev.ease) ? clamp(prev.ease, MIN_EASE, MAX_EASE) : DEFAULT_EASE;
      var prevInterval = isNum(prev.intervalDays) && prev.intervalDays >= 0
        ? prev.intervalDays
        : (prevStatus === 'mastered' ? INIT_INTERVALS[1] : (prevStatus === 'learning' ? INIT_INTERVALS[0] : 0));

      var isOk = !!correct;
      var seen = prevSeen + 1;
      var right = prevRight + (isOk ? 1 : 0);
      var wrong = prevWrong + (isOk ? 0 : 1);
      var streak = isOk ? (prevStreak + 1) : 0;
      var wrongStreak = isOk ? 0 : (prevWrongStreak + 1);
      var status = isOk ? (streak >= MASTERY_STREAK ? 'mastered' : 'learning') : 'wrong';

      var ease;
      var intervalDays;
      if (isOk) {
        ease = round2(clamp(prevEase + EASE_BONUS, MIN_EASE, MAX_EASE));
        if (streak === 1) {
          intervalDays = INIT_INTERVALS[0];
        } else if (streak === 2) {
          intervalDays = INIT_INTERVALS[1];
        } else {
          var baseInterval = prevInterval > 0 ? prevInterval : INIT_INTERVALS[1];
          intervalDays = clamp(Math.max(baseInterval + 1, Math.round(baseInterval * ease)), INIT_INTERVALS[1], MAX_INTERVAL);
        }
      } else {
        var extraPenalty = wrongStreak > 1 ? EASE_STREAK_PENALTY * Math.min(3, wrongStreak - 1) : 0;
        ease = round2(clamp(prevEase - EASE_PENALTY - extraPenalty, MIN_EASE, MAX_EASE));
        intervalDays = 0;
      }

      var nextReviewAt = ts + Math.round(intervalDays * DAY_MS);
      var proficiency = computeProficiency(status, intervalDays);

      // 保留 prev 中可能存在的自定义字段，同时保证核心 S.vocab 字段与 SM-2 字段齐全
      var out = cloneDeep(prev);
      out.seen = seen;
      out.right = right;
      out.wrong = wrong;
      out.streak = streak;
      out.status = status;
      out.ease = ease;
      out.intervalDays = intervalDays;
      out.nextReviewAt = nextReviewAt;
      out.lastReviewedAt = ts;
      out.wrongStreak = wrongStreak;
      out.lastResult = isOk ? 'correct' : 'wrong';
      out.proficiency = proficiency;
      return out;
    }

    function evaluateDueStatus(rec, nowMs) {
      var st = normalizeStatus(rec);
      if (st === 'unseen') {
        return { status: 'unseen', isWrong: false, isDue: false, overdueDays: -1, ease: DEFAULT_EASE, intervalDays: 0, wrongStreak: 0, nextReviewAt: null };
      }
      var isWrong = st === 'wrong';
      var ease = isNum(rec.ease) ? clamp(rec.ease, MIN_EASE, MAX_EASE) : DEFAULT_EASE;
      var wrongStreak = isInt(rec.wrongStreak) && rec.wrongStreak >= 0
        ? rec.wrongStreak
        : (isInt(rec.wrong_streak) && rec.wrong_streak >= 0 ? rec.wrong_streak : (isWrong ? 1 : 0));
      var intervalDays = isNum(rec.intervalDays) && rec.intervalDays >= 0
        ? rec.intervalDays
        : (st === 'mastered' ? INIT_INTERVALS[1] : (st === 'learning' ? INIT_INTERVALS[0] : 0));

      var hasNext = isNum(rec.nextReviewAt);
      var isDue = false;
      var overdueDays = 0;
      var nextAt = hasNext ? rec.nextReviewAt : null;

      if (isWrong) {
        isDue = true;
        overdueDays = hasNext ? Math.max(0, round2((nowMs - rec.nextReviewAt) / DAY_MS)) : 1;
      } else if (hasNext) {
        isDue = nowMs >= rec.nextReviewAt;
        overdueDays = round2((nowMs - rec.nextReviewAt) / DAY_MS);
      } else {
        // 旧存档（无 nextReviewAt）：learning 视作待复习到期；mastered 视作近期已掌握暂未到期
        if (st === 'learning') {
          isDue = true;
          overdueDays = 0.5;
        } else {
          isDue = false;
          overdueDays = -intervalDays;
        }
      }

      return {
        status: st,
        isWrong: isWrong,
        isDue: isDue,
        overdueDays: overdueDays,
        ease: ease,
        intervalDays: intervalDays,
        wrongStreak: wrongStreak,
        nextReviewAt: nextAt
      };
    }

    function pickSm2ReviewQueue(vocabState, count, preferredTier, nowMs) {
      var vocab = isPlainObject(vocabState) ? vocabState : {};
      var limit = isInt(count) ? clamp(count, 1, questions.length) : 5;
      var tier = (typeof preferredTier === 'string' && (preferredTier === 'all' || arrayContains(TIERS, preferredTier)))
        ? preferredTier
        : 'all';
      var ts = isNum(nowMs) && nowMs >= 0 ? Math.floor(nowMs) : Date.now();

      var cands = [];
      for (var i = 0; i < questions.length; i++) {
        var q = questions[i];
        if (tier !== 'all' && q.tier !== tier) continue;
        if (!hasKey(vocab, q.id)) continue;
        var rec = vocab[q.id];
        var info = evaluateDueStatus(rec, ts);
        if (!info.isWrong && !info.isDue) continue;

        var urgency = (info.isWrong ? 1000 : 100)
          + info.wrongStreak * 80
          + Math.max(0, info.overdueDays) * 20
          + (info.status === 'learning' ? 15 : 0)
          + Math.round((MAX_EASE - info.ease) * 10);

        var reasonZh = info.isWrong
          ? ('错题巩固（连错 ' + info.wrongStreak + ' 次）')
          : (info.overdueDays >= 1
            ? ('已超期 ' + Math.floor(info.overdueDays) + ' 天待复习')
            : '今日 SM-2 到期复习');

        cands.push({
          questionId: q.id,
          word: q.word,
          tier: q.tier,
          schoolId: hasKey(qSchoolMap, q.id) ? qSchoolMap[q.id] : null,
          status: info.status,
          isWrong: info.isWrong,
          isDue: info.isDue,
          wrongStreak: info.wrongStreak,
          overdueDays: info.overdueDays,
          ease: info.ease,
          intervalDays: info.intervalDays,
          nextReviewAt: info.nextReviewAt,
          urgencyScore: round2(urgency),
          reasonZh: reasonZh
        });
      }

      cands.sort(function (a, b) {
        if (a.isWrong !== b.isWrong) return a.isWrong ? -1 : 1;
        if (a.isWrong && a.wrongStreak !== b.wrongStreak) return b.wrongStreak - a.wrongStreak;
        if (a.overdueDays !== b.overdueDays) return b.overdueDays - a.overdueDays;
        if (a.status !== b.status) {
          if (a.status === 'learning') return -1;
          if (b.status === 'learning') return 1;
        }
        if (a.ease !== b.ease) return a.ease - b.ease;
        return a.questionId < b.questionId ? -1 : (a.questionId > b.questionId ? 1 : 0);
      });

      return cands.slice(0, limit);
    }

    function getStudyDashboard(vocabState, nowMs) {
      var vocab = isPlainObject(vocabState) ? vocabState : {};
      var ts = isNum(nowMs) && nowMs >= 0 ? Math.floor(nowMs) : Date.now();
      var totalWords = questions.length;

      var counts = { mastered: 0, learning: 0, wrong: 0, unseen: 0 };
      var proficiency = { 'new': 0, struggling: 0, familiar: 0, proficient: 0, mastered: 0 };
      var dueReviewCount = 0;
      var reviewedTodayCount = 0;
      var masteredTodayCount = 0;

      var byTier = {};
      for (var ti = 0; ti < TIERS.length; ti++) {
        byTier[TIERS[ti]] = {
          tier: TIERS[ti],
          total: 0,
          mastered: 0,
          learning: 0,
          wrong: 0,
          unseen: 0,
          dueCount: 0,
          masteryPct: 0
        };
      }

      var bySchoolMap = {};
      for (var si = 0; si < SCHOOL_ORDER.length; si++) {
        var sid = SCHOOL_ORDER[si];
        var sc = schoolById[sid] || { name_zh: sid, name_en: sid, color: '#ffffff' };
        bySchoolMap[sid] = {
          schoolId: sid,
          nameZh: sc.name_zh,
          nameEn: sc.name_en,
          color: sc.color,
          total: 0,
          mastered: 0,
          learning: 0,
          wrong: 0,
          unseen: 0,
          dueCount: 0,
          masteryPct: 0,
          unlockedMilestones: 0,
          nextSealRemaining: 3
        };
      }

      for (var i = 0; i < questions.length; i++) {
        var q = questions[i];
        var rec = hasKey(vocab, q.id) ? vocab[q.id] : null;
        var info = evaluateDueStatus(rec, ts);
        var st = info.status;
        var prof = computeProficiency(st, info.intervalDays);

        counts[st] = counts[st] + 1;
        proficiency[prof] = proficiency[prof] + 1;

        var tb = byTier[q.tier];
        tb.total++;
        tb[st]++;

        var qSid = hasKey(qSchoolMap, q.id) ? qSchoolMap[q.id] : null;
        var sb = qSid ? bySchoolMap[qSid] : null;
        if (sb) {
          sb.total++;
          sb[st]++;
        }

        if (info.isWrong || info.isDue) {
          dueReviewCount++;
          tb.dueCount++;
          if (sb) sb.dueCount++;
        }

        if (isPlainObject(rec) && isNum(rec.lastReviewedAt) && rec.lastReviewedAt <= ts && (ts - rec.lastReviewedAt) < DAY_MS) {
          reviewedTodayCount++;
          if (st === 'mastered') masteredTodayCount++;
        }
      }

      for (var t2 = 0; t2 < TIERS.length; t2++) {
        var tb2 = byTier[TIERS[t2]];
        tb2.masteryPct = tb2.total > 0 ? round1((tb2.mastered / tb2.total) * 100) : 0;
      }

      var bySchool = [];
      for (var s2 = 0; s2 < SCHOOL_ORDER.length; s2++) {
        var sb2 = bySchoolMap[SCHOOL_ORDER[s2]];
        sb2.masteryPct = sb2.total > 0 ? round1((sb2.mastered / sb2.total) * 100) : 0;
        sb2.unlockedMilestones = Math.floor(sb2.mastered / 3);
        var nextAt = (sb2.unlockedMilestones + 1) * 3;
        sb2.nextSealRemaining = nextAt <= sb2.total ? (nextAt - sb2.mastered) : 0;
        bySchool.push(sb2);
      }

      var overallMasteryPct = totalWords > 0 ? round1((counts.mastered / totalWords) * 100) : 0;
      var dailyGrade = { grade: 'C', titleZh: '初执夜灯人', summaryZh: '开启你的雾灯英语学习之旅吧！' };
      for (var gi = 0; gi < DAILY_GRADES.length; gi++) {
        var g = DAILY_GRADES[gi];
        var hitPct = g.min_mastery_pct > 0 && overallMasteryPct >= g.min_mastery_pct;
        var hitToday = g.min_reviewed_today > 0 && reviewedTodayCount >= g.min_reviewed_today;
        if (hitPct || hitToday || (g.min_mastery_pct === 0 && g.min_reviewed_today === 0)) {
          dailyGrade = { grade: g.grade, titleZh: g.title_zh, summaryZh: g.summary_zh };
          break;
        }
      }

      return {
        totalWords: totalWords,
        seenTotal: counts.mastered + counts.learning + counts.wrong,
        counts: counts,
        overallMasteryPct: overallMasteryPct,
        dueReviewCount: dueReviewCount,
        reviewedTodayCount: reviewedTodayCount,
        masteredTodayCount: masteredTodayCount,
        proficiencyBreakdown: proficiency,
        byTier: byTier,
        bySchool: bySchool,
        bySchoolMap: bySchoolMap,
        dailyGrade: dailyGrade
      };
    }

    return {
      createInitialHaggleState: createInitialHaggleState,
      startMerchantHaggle: startMerchantHaggle,
      submitMerchantHaggle: submitMerchantHaggle,
      applyHaggleDiscount: applyHaggleDiscount,
      getTabletRiddles: getTabletRiddles,
      getTabletRiddleById: getTabletRiddleById,
      startTabletRiddle: startTabletRiddle,
      submitTabletRiddle: submitTabletRiddle,
      updateSm2Record: updateSm2Record,
      pickSm2ReviewQueue: pickSm2ReviewQueue,
      getStudyDashboard: getStudyDashboard
    };
  }

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { createHaggleSm2Rules: createHaggleSm2Rules };
  }
  if (root) {
    root.createHaggleSm2Rules = createHaggleSm2Rules;
  }
})(typeof window !== 'undefined' ? window : (typeof global !== 'undefined' ? global : this));
