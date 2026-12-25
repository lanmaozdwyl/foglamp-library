// 《雾灯图书馆》v1.0 真言词缀附魔 × 营地书卷精读锻造 × 博物图鉴规则引擎
// 严格兼容 Android WebView 87（纯 ES5 语法，零外部依赖、零网络调用、零隐式副作用）
(function (root) {
  'use strict';

  var SCHOOL_ORDER = ['swift', 'piercing', 'hardened', 'resonant', 'gilded', 'corrupted'];
  var TIER_LIST = ['L1', 'L2', 'L3'];

  function isPlainObject(v) {
    return !!v && typeof v === 'object' && Object.prototype.toString.call(v) === '[object Object]';
  }

  function isInt(v) {
    return typeof v === 'number' && isFinite(v) && Math.floor(v) === v;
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

  function createWordForgeRules(englishBank, enchantConfig, bestiaryData, cardCatalog) {
    if (!isPlainObject(englishBank) || !englishBank.questions || !englishBank.questions.length) {
      throw new Error('createWordForgeRules: invalid englishBank');
    }
    if (!isPlainObject(enchantConfig) || !enchantConfig.schools || !isPlainObject(enchantConfig.question_school_map)) {
      throw new Error('createWordForgeRules: invalid enchantConfig');
    }

    var questions = englishBank.questions;
    var questionById = {};
    var questionIndexById = {};
    for (var qi = 0; qi < questions.length; qi++) {
      questionById[questions[qi].id] = questions[qi];
      questionIndexById[questions[qi].id] = qi;
    }

    var schoolById = {};
    var schoolsList = [];
    for (var si = 0; si < enchantConfig.schools.length; si++) {
      var sc = enchantConfig.schools[si];
      schoolById[sc.id] = sc;
      schoolsList.push(sc);
    }

    var qSchoolMap = enchantConfig.question_school_map;
    var wSchoolMap = enchantConfig.word_school_map || {};
    var unlockRules = enchantConfig.unlock_rules || {};
    var masteredPerSeal = isInt(unlockRules.mastered_per_seal) && unlockRules.mastered_per_seal > 0
      ? unlockRules.mastered_per_seal
      : 3;
    var masteryReceiptPrefix = unlockRules.receipt_prefix_mastery || 'seal/mastery/';
    var boxReceiptPrefix = unlockRules.receipt_prefix_box || 'seal/box/';
    var boxRewards = unlockRules.sealed_box_rewards || {};
    var smithingCfg = enchantConfig.tome_smithing || {};

    var cardDefById = {};
    if (cardCatalog) {
      if (Object.prototype.toString.call(cardCatalog) === '[object Array]') {
        for (var ci = 0; ci < cardCatalog.length; ci++) {
          if (cardCatalog[ci] && cardCatalog[ci].id) cardDefById[cardCatalog[ci].id] = cardCatalog[ci];
        }
      } else if (isPlainObject(cardCatalog)) {
        var cks = Object.keys(cardCatalog);
        for (var cj = 0; cj < cks.length; cj++) {
          cardDefById[cks[cj]] = cardCatalog[cks[cj]];
        }
      }
    }

    var bestiaryList = (bestiaryData && bestiaryData.entries) ? bestiaryData.entries : [];
    var bestiaryById = {};
    for (var bi = 0; bi < bestiaryList.length; bi++) {
      bestiaryById[bestiaryList[bi].id] = bestiaryList[bi];
    }

    function createInitialState(saved) {
      var s = isPlainObject(saved) ? cloneDeep(saved) : {};
      var seals = {};
      for (var i = 0; i < SCHOOL_ORDER.length; i++) {
        var sid = SCHOOL_ORDER[i];
        var rawCount = isPlainObject(s.seals) ? s.seals[sid] : 0;
        seals[sid] = (isInt(rawCount) && rawCount >= 0) ? rawCount : 0;
      }
      var stats = isPlainObject(s.stats) ? s.stats : {};
      return {
        seals: seals,
        claimedSealReceipts: isPlainObject(s.claimedSealReceipts) ? s.claimedSealReceipts : {},
        boxSealsClaimed: isPlainObject(s.boxSealsClaimed) ? s.boxSealsClaimed : {},
        campSessionsUsed: isPlainObject(s.campSessionsUsed) ? s.campSessionsUsed : {},
        activeSmithing: isPlainObject(s.activeSmithing) ? s.activeSmithing : null,
        // 旧档迁移：为历史图鉴记录补齐 UI 读取的 seen/defeated 镜像字段
        bestiarySeen: (function (bs) {
          if (!isPlainObject(bs)) return {};
          var out = {};
          for (var k in bs) {
            if (!hasKey(bs, k) || !isPlainObject(bs[k])) continue;
            var rec = bs[k];
            rec.seenCount = isInt(rec.seenCount) ? rec.seenCount : 0;
            rec.defeatedCount = isInt(rec.defeatedCount) ? rec.defeatedCount : 0;
            rec.seen = rec.seenCount;
            rec.defeated = rec.defeatedCount;
            out[k] = rec;
          }
          return out;
        })(s.bestiarySeen),
        stats: {
          totalEnchanted: isInt(stats.totalEnchanted) ? stats.totalEnchanted : 0,
          totalSmithedFree: isInt(stats.totalSmithedFree) ? stats.totalSmithedFree : 0,
          totalSmithedFallback: isInt(stats.totalSmithedFallback) ? stats.totalSmithedFallback : 0,
          totalComfortHeals: isInt(stats.totalComfortHeals) ? stats.totalComfortHeals : 0
        }
      };
    }

    function getAllSchools() {
      return cloneDeep(schoolsList);
    }

    function getSchoolById(schoolId) {
      return hasKey(schoolById, schoolId) ? cloneDeep(schoolById[schoolId]) : null;
    }

    function getSchoolForQuestion(questionId) {
      if (!hasKey(qSchoolMap, questionId)) return null;
      return qSchoolMap[questionId];
    }

    function getSchoolForWord(word) {
      if (typeof word !== 'string') return null;
      var low = word.toLowerCase();
      return hasKey(wSchoolMap, low) ? wSchoolMap[low] : null;
    }

    function isMasteredEntry(entry) {
      if (!isPlainObject(entry)) return false;
      if (entry.status === 'mastered') return true;
      if (isInt(entry.streak) && entry.streak >= 2 && entry.status !== 'needs_review' && entry.status !== 'wrong') {
        return true;
      }
      return false;
    }

    function getSchoolProgress(notebookEntries) {
      var entries = isPlainObject(notebookEntries) ? notebookEntries : {};
      var result = {};
      for (var i = 0; i < schoolsList.length; i++) {
        var sc = schoolsList[i];
        var qids = sc.question_ids || [];
        var masteredIds = [];
        var seenCount = 0;
        var needsReviewCount = 0;
        for (var j = 0; j < qids.length; j++) {
          var qid = qids[j];
          if (hasKey(entries, qid) && isPlainObject(entries[qid])) {
            var e = entries[qid];
            var seen = isInt(e.seen_count) ? e.seen_count : (isInt(e.seen) ? e.seen : 0);
            if (seen > 0) seenCount++;
            if (e.status === 'needs_review' || e.status === 'wrong') needsReviewCount++;
            if (isMasteredEntry(e)) masteredIds.push(qid);
          }
        }
        var masteredCount = masteredIds.length;
        var milestones = Math.floor(masteredCount / masteredPerSeal);
        var nextAt = (milestones + 1) * masteredPerSeal;
        var rem = nextAt <= qids.length ? (nextAt - masteredCount) : 0;
        result[sc.id] = {
          schoolId: sc.id,
          nameZh: sc.name_zh,
          nameEn: sc.name_en,
          totalWords: qids.length,
          seenCount: seenCount,
          needsReviewCount: needsReviewCount,
          masteredCount: masteredCount,
          earnedMilestones: milestones,
          nextMilestoneAt: nextAt <= qids.length ? nextAt : qids.length,
          remainingForNextSeal: rem,
          masteredQuestionIds: masteredIds
        };
      }
      return result;
    }

    // 根据单词本掌握度同步解锁真言火漆印（基于里程碑回执严格幂等，不可降级重刷）
    function syncMasterySeals(forgeState, notebookEntries, day) {
      var next = createInitialState(forgeState);
      var hostDay = isInt(day) && day >= 0 ? day : 0;
      var progress = getSchoolProgress(notebookEntries);
      var newlyUnlocked = [];

      for (var i = 0; i < SCHOOL_ORDER.length; i++) {
        var sid = SCHOOL_ORDER[i];
        var p = progress[sid];
        if (!p) continue;
        for (var m = 1; m <= p.earnedMilestones; m++) {
          var receiptId = masteryReceiptPrefix + sid + '/' + m;
          if (!hasKey(next.claimedSealReceipts, receiptId)) {
            next.claimedSealReceipts[receiptId] = {
              schoolId: sid,
              source: 'mastery',
              milestone: m,
              grantedAtDay: hostDay
            };
            next.seals[sid] = (next.seals[sid] || 0) + 1;
            newlyUnlocked.push({
              schoolId: sid,
              sealNameZh: schoolById[sid].seal_name_zh,
              receiptId: receiptId,
              milestone: m
            });
          }
        }
      }
      return {
        ok: true,
        state: next,
        progress: progress,
        newlyUnlocked: newlyUnlocked
      };
    }

    // 解封英文封印箱领取对应学派真言火漆印（校验合法领奖凭证，双键幂等防重领）
    function claimSealedBoxSeal(forgeState, boxId, voucher, day) {
      var next = createInitialState(forgeState);
      if (typeof boxId !== 'string' || !hasKey(boxRewards, boxId)) {
        return { ok: false, reason: 'unknown_box', state: createInitialState(forgeState) };
      }
      var spec = boxRewards[boxId];
      if (!isPlainObject(voucher)
          || voucher.collection_id !== spec.collection_id
          || voucher.receipt_id !== spec.expected_receipt_id) {
        return { ok: false, reason: 'invalid_voucher', state: createInitialState(forgeState) };
      }
      var sealReceiptId = boxReceiptPrefix + boxId;
      if (hasKey(next.claimedSealReceipts, sealReceiptId) || next.boxSealsClaimed[boxId]) {
        return { ok: false, reason: 'already_claimed', state: createInitialState(forgeState) };
      }
      var sid = spec.school_id;
      var qty = isInt(spec.count) && spec.count > 0 ? spec.count : 1;
      var hostDay = isInt(day) && day >= 0 ? day : 0;
      next.claimedSealReceipts[sealReceiptId] = {
        schoolId: sid,
        source: 'sealed_box',
        boxId: boxId,
        collectionId: spec.collection_id,
        grantedAtDay: hostDay
      };
      next.boxSealsClaimed[boxId] = true;
      next.seals[sid] = (next.seals[sid] || 0) + qty;
      return {
        ok: true,
        state: next,
        granted: {
          schoolId: sid,
          count: qty,
          sealNameZh: schoolById[sid].seal_name_zh,
          receiptId: sealReceiptId
        }
      };
    }

    function normalizeCardInstance(card) {
      if (typeof card === 'string') {
        var isUp = card.length > 1 && card.charAt(card.length - 1) === '+';
        var baseId = isUp ? card.slice(0, -1) : card;
        return { uid: baseId, id: baseId, upgraded: isUp, enchant: null };
      }
      if (!isPlainObject(card) || typeof card.id !== 'string' || !card.id) return null;
      var copy = cloneDeep(card);
      if (typeof copy.uid !== 'string' || !copy.uid) copy.uid = copy.id;
      copy.upgraded = !!copy.upgraded;
      copy.enchant = (typeof copy.enchant === 'string' && copy.enchant) ? copy.enchant : null;
      return copy;
    }

    function resolveCardDef(cardInstance, explicitDef) {
      if (isPlainObject(explicitDef) && explicitDef.id) return explicitDef;
      if (cardInstance && hasKey(cardDefById, cardInstance.id)) return cardDefById[cardInstance.id];
      return null;
    }

    function isCardCompatibleWithSchool(cardDef, school) {
      if (!cardDef || !school) return false;
      var allowed = school.allowed_card_tags || ['attack', 'guard', 'skill'];
      var tags = cardDef.tags || [];
      for (var i = 0; i < tags.length; i++) {
        if (arrayContains(allowed, tags[i])) return true;
      }
      return false;
    }

    function canEnchantCard(forgeState, cardInput, schoolId, explicitCardDef) {
      var st = createInitialState(forgeState);
      if (typeof schoolId !== 'string' || !hasKey(schoolById, schoolId)) {
        return { ok: false, reason: 'unknown_school' };
      }
      var card = normalizeCardInstance(cardInput);
      if (!card) return { ok: false, reason: 'invalid_card' };
      var def = resolveCardDef(card, explicitCardDef);
      if (!def) return { ok: false, reason: 'unknown_card_def' };
      var school = schoolById[schoolId];
      if (!isCardCompatibleWithSchool(def, school)) {
        return { ok: false, reason: 'incompatible_card_tag', allowedTags: school.allowed_card_tags.slice() };
      }
      if (card.enchant === schoolId) {
        return { ok: false, reason: 'same_enchant' };
      }
      if ((st.seals[schoolId] || 0) < 1) {
        return { ok: false, reason: 'no_seal_available' };
      }
      return { ok: true, card: card, cardDef: def, school: school };
    }

    // 镶嵌或自由改镶真言附魔：若原卡已有附魔，自动无损退回原火漆印
    function applyEnchantment(forgeState, cardInput, schoolId, explicitCardDef) {
      var check = canEnchantCard(forgeState, cardInput, schoolId, explicitCardDef);
      if (!check.ok) {
        return { ok: false, reason: check.reason, state: createInitialState(forgeState), card: normalizeCardInstance(cardInput) };
      }
      var next = createInitialState(forgeState);
      var card = check.card;
      var refunded = null;
      if (card.enchant && hasKey(schoolById, card.enchant)) {
        refunded = card.enchant;
        next.seals[refunded] = (next.seals[refunded] || 0) + 1;
      }
      next.seals[schoolId] = next.seals[schoolId] - 1;
      card.enchant = schoolId;
      next.stats.totalEnchanted = next.stats.totalEnchanted + 1;
      return {
        ok: true,
        state: next,
        card: card,
        appliedSchool: schoolId,
        refundedSchool: refunded,
        effect: cloneDeep(check.school.combat_effect)
      };
    }

    // 卸下卡牌附魔，无损退回火漆印
    function removeEnchantment(forgeState, cardInput) {
      var card = normalizeCardInstance(cardInput);
      if (!card || !card.enchant || !hasKey(schoolById, card.enchant)) {
        return { ok: false, reason: 'no_enchant_present', state: createInitialState(forgeState), card: card };
      }
      var next = createInitialState(forgeState);
      var old = card.enchant;
      next.seals[old] = (next.seals[old] || 0) + 1;
      card.enchant = null;
      return {
        ok: true,
        state: next,
        card: card,
        refundedSchool: old
      };
    }

    // 供 C 组战斗引擎直接调用的附魔战斗结算投影
    function resolveEnchantTrigger(enchantId, cardDef) {
      var out = {
        enchantId: null,
        draw: 0,
        applyVulnerable: 0,
        bonusBlock: 0,
        resonanceGain: 0,
        killShardBonus: 0,
        damageMultiplier: 1,
        selfHpCost: 0
      };
      if (typeof enchantId !== 'string' || !hasKey(schoolById, enchantId)) return out;
      var sc = schoolById[enchantId];
      if (cardDef && !isCardCompatibleWithSchool(cardDef, sc)) return out;
      var eff = sc.combat_effect || {};
      out.enchantId = enchantId;
      if (isInt(eff.draw)) out.draw = eff.draw;
      if (eff.apply_status && eff.apply_status.id === 'vulnerable' && isInt(eff.apply_status.stacks)) {
        out.applyVulnerable = eff.apply_status.stacks;
      }
      if (isInt(eff.bonus_block)) out.bonusBlock = eff.bonus_block;
      if (isInt(eff.resonance_gain)) out.resonanceGain = eff.resonance_gain;
      if (isInt(eff.shard_bonus)) out.killShardBonus = eff.shard_bonus;
      if (typeof eff.damage_multiplier === 'number' && eff.damage_multiplier > 0) {
        out.damageMultiplier = eff.damage_multiplier;
      }
      if (isInt(eff.self_hp_cost) && eff.self_hp_cost > 0) out.selfHpCost = eff.self_hp_cost;
      return out;
    }

    // === 阅览桌营地「书卷精读锻造（Tome Smithing）」 ===

    function typeRank(qType) {
      var order = smithingCfg.question_type_priority || ['reading_choice', 'context_choice', 'definition_choice'];
      for (var i = 0; i < order.length; i++) {
        if (order[i] === qType) return i;
      }
      return order.length;
    }

    function pickSmithingQuestion(notebookEntries, preferredTier, excludeIds) {
      var entries = isPlainObject(notebookEntries) ? notebookEntries : {};
      var tier = (typeof preferredTier === 'string' && arrayContains(TIER_LIST, preferredTier)) ? preferredTier : 'all';
      var excluded = {};
      if (excludeIds && excludeIds.length) {
        for (var ex = 0; ex < excludeIds.length; ex++) excluded[excludeIds[ex]] = true;
      }

      function buildCandidates(onlyUnmastered, respectTier) {
        var list = [];
        for (var i = 0; i < questions.length; i++) {
          var q = questions[i];
          if (excluded[q.id]) continue;
          if (respectTier && tier !== 'all' && q.tier !== tier) continue;
          var e = hasKey(entries, q.id) ? entries[q.id] : null;
          var mastered = isMasteredEntry(e);
          if (onlyUnmastered && mastered) continue;
          var seen = e ? (isInt(e.seen_count) ? e.seen_count : (isInt(e.seen) ? e.seen : 0)) : 0;
          var statusRank = 3;
          if (seen === 0) statusRank = 0;
          else if (e && (e.status === 'needs_review' || e.status === 'wrong')) statusRank = 1;
          else if (!mastered) statusRank = 2;
          list.push({
            q: q,
            tRank: typeRank(q.question_type),
            sRank: statusRank,
            seen: seen,
            idx: i
          });
        }
        list.sort(function (a, b) {
          if (a.tRank !== b.tRank) return a.tRank - b.tRank;
          if (a.sRank !== b.sRank) return a.sRank - b.sRank;
          if (a.seen !== b.seen) return a.seen - b.seen;
          return a.idx - b.idx;
        });
        return list;
      }

      var pool = buildCandidates(true, true);
      if (!pool.length) pool = buildCandidates(false, true);
      if (!pool.length) pool = buildCandidates(true, false);
      if (!pool.length) pool = buildCandidates(false, false);
      return pool.length ? pool[0].q : null;
    }

    function buildQuestionFace(q) {
      return {
        id: q.id,
        tier: q.tier,
        tier_label: q.tier_label,
        question_type: q.question_type,
        school_id: getSchoolForQuestion(q.id),
        prompt: q.prompt,
        options: q.options.slice()
      };
    }

    function buildFeedback(q, selectedIndex) {
      return {
        question_id: q.id,
        school_id: getSchoolForQuestion(q.id),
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

    function startTomeSmithing(forgeState, campId, cardInput, notebookEntries, preferredTier, explicitCardDef) {
      var st = createInitialState(forgeState);
      if (typeof campId !== 'string' || !campId) {
        return { ok: false, reason: 'invalid_camp_id', state: st };
      }
      if (hasKey(st.campSessionsUsed, campId)) {
        return { ok: false, reason: 'camp_already_used', state: st };
      }
      if (st.activeSmithing && st.activeSmithing.campId === campId) {
        return { ok: false, reason: 'session_already_active', state: st };
      }
      var card = normalizeCardInstance(cardInput);
      if (!card) return { ok: false, reason: 'invalid_card', state: st };
      if (card.upgraded) return { ok: false, reason: 'already_upgraded', state: st };
      var def = resolveCardDef(card, explicitCardDef);
      if (!def && Object.keys(cardDefById).length > 0) {
        return { ok: false, reason: 'unknown_card_def', state: st };
      }
      var q = pickSmithingQuestion(notebookEntries, preferredTier, null);
      if (!q) return { ok: false, reason: 'no_question_available', state: st };

      var ticket = 'smith/' + campId + '/' + card.uid + '/' + q.id;
      st.activeSmithing = {
        phase: 'question',
        ticket: ticket,
        fallbackTicket: '',
        campId: campId,
        cardUid: card.uid,
        cardId: card.id,
        questionId: q.id,
        tier: q.tier,
        comfortHealHp: 0,
        fallbackShardCost: 0
      };
      return {
        ok: true,
        state: st,
        view: {
          phase: 'question',
          ticket: ticket,
          campId: campId,
          cardUid: card.uid,
          cardId: card.id,
          question: buildQuestionFace(q)
        }
      };
    }

    function submitTomeSmithing(forgeState, ticket, selectedIndex, cardInput, heroState) {
      var st = createInitialState(forgeState);
      var active = st.activeSmithing;
      if (!active || active.phase !== 'question' || active.ticket !== ticket) {
        return { ok: false, reason: 'invalid_or_stale_ticket', state: createInitialState(forgeState) };
      }
      if (!isInt(selectedIndex) || selectedIndex < 0 || selectedIndex > 3) {
        return { ok: false, reason: 'invalid_option_index', state: createInitialState(forgeState) };
      }
      var card = normalizeCardInstance(cardInput);
      if (!card || card.uid !== active.cardUid || card.id !== active.cardId || card.upgraded) {
        return { ok: false, reason: 'card_mismatch', state: createInitialState(forgeState) };
      }
      var q = questionById[active.questionId];
      if (!q) {
        return { ok: false, reason: 'question_missing', state: createInitialState(forgeState) };
      }

      var correct = selectedIndex === q.answer_index;
      var feedback = buildFeedback(q, selectedIndex);
      var notebookEvent = {
        event_id: 'smith/' + active.campId + '/' + q.id,
        question_id: q.id,
        selected_index: selectedIndex,
        result: correct ? 'correct' : 'wrong',
        needs_review: !correct,
        word: q.word,
        tier: q.tier,
        school_id: getSchoolForQuestion(q.id)
      };

      if (correct) {
        var shardTable = (smithingCfg.on_correct && smithingCfg.on_correct.bonus_shards_by_tier)
          ? smithingCfg.on_correct.bonus_shards_by_tier
          : { L1: 20, L2: 25, L3: 30 };
        var bonusShards = isInt(shardTable[q.tier]) ? shardTable[q.tier] : 20;
        card.upgraded = true;
        st.campSessionsUsed[active.campId] = {
          mode: 'tome_smithing',
          outcome: 'free_upgrade',
          cardUid: card.uid,
          cardId: card.id,
          questionId: q.id
        };
        st.activeSmithing = null;
        st.stats.totalSmithedFree = st.stats.totalSmithedFree + 1;
        return {
          ok: true,
          correct: true,
          upgraded: true,
          card: card,
          bonusShards: bonusShards,
          feedback: feedback,
          notebookEvent: notebookEvent,
          messageZh: (smithingCfg.on_correct && smithingCfg.on_correct.message_zh) || '精读锻造成功！卡牌免费升级为「+」。',
          state: st
        };
      }

      // 答错：绝不卡关挫败！自动收入错题本，给出「温习安慰回血 +25% HP」或「消耗少量残卷保底锻造」双选
      var hero = isPlainObject(heroState) ? heroState : {};
      var maxHp = isInt(hero.maxHp) && hero.maxHp > 0 ? hero.maxHp : 48;
      var shards = isInt(hero.shards) && hero.shards >= 0 ? hero.shards : 0;
      var fbCfg = (smithingCfg.on_wrong && smithingCfg.on_wrong.fallback_options) ? smithingCfg.on_wrong.fallback_options : {};
      var healCfg = fbCfg.comfort_heal || { hp_ratio: 0.25, min_hp: 10 };
      var smithCfg = fbCfg.shard_smith || { cost_shards: 35 };
      var ratio = typeof healCfg.hp_ratio === 'number' ? healCfg.hp_ratio : 0.25;
      var minHp = isInt(healCfg.min_hp) ? healCfg.min_hp : 10;
      var healHp = Math.max(minHp, Math.ceil(maxHp * ratio));
      var costShards = isInt(smithCfg.cost_shards) && smithCfg.cost_shards >= 0 ? smithCfg.cost_shards : 35;
      var fallbackTicket = ticket + '/fallback';

      st.activeSmithing = {
        phase: 'awaiting_fallback',
        ticket: ticket,
        fallbackTicket: fallbackTicket,
        campId: active.campId,
        cardUid: active.cardUid,
        cardId: active.cardId,
        questionId: active.questionId,
        tier: active.tier,
        comfortHealHp: healHp,
        fallbackShardCost: costShards
      };

      return {
        ok: true,
        correct: false,
        upgraded: false,
        card: card,
        bonusShards: 0,
        feedback: feedback,
        notebookEvent: notebookEvent,
        fallbackTicket: fallbackTicket,
        fallbackOptions: {
          comfort_heal: {
            healHp: healHp,
            costShards: 0,
            labelZh: healCfg.label_zh || '温习小憩（回复 25% 生命）'
          },
          shard_smith: {
            costShards: costShards,
            canAfford: shards >= costShards,
            labelZh: smithCfg.label_zh || ('消耗 ' + costShards + ' 星页残卷保底锻造（+）')
          }
        },
        messageZh: (smithingCfg.on_wrong && smithingCfg.on_wrong.message_zh) || '词条已加入错题本，可选择温习回血或保底锻造。',
        state: st
      };
    }

    function applyFallbackSmithing(forgeState, fallbackTicket, choice, cardInput, heroState) {
      var st = createInitialState(forgeState);
      var active = st.activeSmithing;
      if (!active || active.phase !== 'awaiting_fallback' || active.fallbackTicket !== fallbackTicket) {
        return { ok: false, reason: 'invalid_or_stale_fallback_ticket', state: createInitialState(forgeState) };
      }
      var card = normalizeCardInstance(cardInput);
      if (!card || card.uid !== active.cardUid || card.id !== active.cardId) {
        return { ok: false, reason: 'card_mismatch', state: createInitialState(forgeState) };
      }
      var hero = isPlainObject(heroState) ? heroState : {};
      var maxHp = isInt(hero.maxHp) && hero.maxHp > 0 ? hero.maxHp : 48;
      var curHp = isInt(hero.hp) && hero.hp >= 0 ? Math.min(maxHp, hero.hp) : maxHp;
      var shards = isInt(hero.shards) && hero.shards >= 0 ? hero.shards : 0;

      if (choice === 'comfort_heal') {
        var newHp = Math.min(maxHp, curHp + active.comfortHealHp);
        var actualHeal = newHp - curHp;
        st.campSessionsUsed[active.campId] = {
          mode: 'tome_smithing',
          outcome: 'comfort_heal',
          cardUid: card.uid,
          cardId: card.id,
          questionId: active.questionId,
          healedHp: actualHeal
        };
        st.activeSmithing = null;
        st.stats.totalComfortHeals = st.stats.totalComfortHeals + 1;
        return {
          ok: true,
          choice: 'comfort_heal',
          upgraded: false,
          card: card,
          healedHp: actualHeal,
          targetHealHp: active.comfortHealHp,
          newHp: newHp,
          shardsSpent: 0,
          remainingShards: shards,
          state: st
        };
      }

      if (choice === 'shard_smith') {
        if (card.upgraded) {
          return { ok: false, reason: 'already_upgraded', state: createInitialState(forgeState) };
        }
        if (shards < active.fallbackShardCost) {
          return { ok: false, reason: 'insufficient_shards', needed: active.fallbackShardCost, state: createInitialState(forgeState) };
        }
        card.upgraded = true;
        st.campSessionsUsed[active.campId] = {
          mode: 'tome_smithing',
          outcome: 'shard_fallback_upgrade',
          cardUid: card.uid,
          cardId: card.id,
          questionId: active.questionId,
          shardsSpent: active.fallbackShardCost
        };
        st.activeSmithing = null;
        st.stats.totalSmithedFallback = st.stats.totalSmithedFallback + 1;
        return {
          ok: true,
          choice: 'shard_smith',
          upgraded: true,
          card: card,
          healedHp: 0,
          newHp: curHp,
          shardsSpent: active.fallbackShardCost,
          remainingShards: shards - active.fallbackShardCost,
          state: st
        };
      }

      return { ok: false, reason: 'unknown_fallback_choice', state: createInitialState(forgeState) };
    }

    // === 《另一个伊甸》风雾灯博物图鉴查询与关键词直跳单练 ===

    function getBestiaryEntries(filter) {
      var opts = isPlainObject(filter) ? filter : {};
      var cat = typeof opts.category === 'string' ? opts.category : 'all';
      var night = isInt(opts.night) ? opts.night : 0;
      var onlyFear = !!opts.onlyFear;
      var out = [];
      for (var i = 0; i < bestiaryList.length; i++) {
        var item = bestiaryList[i];
        if (cat !== 'all' && item.category !== cat) continue;
        if (night > 0 && item.night !== night) continue;
        if (onlyFear && !item.is_fear) continue;
        out.push(cloneDeep(item));
      }
      return out;
    }

    function getBestiaryEntry(enemyId) {
      return hasKey(bestiaryById, enemyId) ? cloneDeep(bestiaryById[enemyId]) : null;
    }

    function getBestiaryTrainingQuestion(enemyId, keywordIndex) {
      if (!hasKey(bestiaryById, enemyId)) return null;
      var entry = bestiaryById[enemyId];
      var idx = isInt(keywordIndex) ? keywordIndex : 0;
      if (!entry.keywords || idx < 0 || idx >= entry.keywords.length) return null;
      var kw = entry.keywords[idx];
      var q = questionById[kw.question_id];
      if (!q) return null;
      return {
        enemyId: enemyId,
        enemyNameZh: entry.name,
        keyword: cloneDeep(kw),
        schoolId: getSchoolForQuestion(q.id),
        question: buildQuestionFace(q)
      };
    }

    function recordBestiaryEncounter(forgeState, enemyId, defeated) {
      var st = createInitialState(forgeState);
      if (!hasKey(bestiaryById, enemyId)) {
        return { ok: false, reason: 'unknown_enemy', state: st };
      }
      var prev = isPlainObject(st.bestiarySeen[enemyId])
        ? st.bestiarySeen[enemyId]
        : { seenCount: 0, defeatedCount: 0, unlocked: false };
      prev.seenCount = (isInt(prev.seenCount) ? prev.seenCount : 0) + 1;
      if (defeated) {
        prev.defeatedCount = (isInt(prev.defeatedCount) ? prev.defeatedCount : 0) + 1;
      } else if (!isInt(prev.defeatedCount)) {
        prev.defeatedCount = 0;
      }
      // 图鉴 UI（app.js）读取 seen/defeated 简写字段，这里同步维护镜像，避免显示 undefined
      prev.seen = prev.seenCount;
      prev.defeated = prev.defeatedCount;
      prev.unlocked = true;
      st.bestiarySeen[enemyId] = prev;
      return { ok: true, state: st, record: cloneDeep(prev) };
    }

    return {
      SCHOOL_ORDER: SCHOOL_ORDER.slice(),
      createInitialState: createInitialState,
      getAllSchools: getAllSchools,
      getSchoolById: getSchoolById,
      getSchoolForQuestion: getSchoolForQuestion,
      getSchoolForWord: getSchoolForWord,
      getSchoolProgress: getSchoolProgress,
      syncMasterySeals: syncMasterySeals,
      claimSealedBoxSeal: claimSealedBoxSeal,
      canEnchantCard: canEnchantCard,
      applyEnchantment: applyEnchantment,
      removeEnchantment: removeEnchantment,
      resolveEnchantTrigger: resolveEnchantTrigger,
      pickSmithingQuestion: pickSmithingQuestion,
      startTomeSmithing: startTomeSmithing,
      submitTomeSmithing: submitTomeSmithing,
      applyFallbackSmithing: applyFallbackSmithing,
      getBestiaryEntries: getBestiaryEntries,
      getBestiaryEntry: getBestiaryEntry,
      getBestiaryTrainingQuestion: getBestiaryTrainingQuestion,
      recordBestiaryEncounter: recordBestiaryEncounter
    };
  }

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { createWordForgeRules: createWordForgeRules };
  }
  if (root) {
    root.createWordForgeRules = createWordForgeRules;
  }
})(typeof window !== 'undefined' ? window : (typeof global !== 'undefined' ? global : this));