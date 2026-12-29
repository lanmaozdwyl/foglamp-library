// 《雾灯图书馆》v1.1.0 钟楼尖塔分支爬塔试炼引擎（Spire Ascent）
// 严格兼容 Android WebView 87（ES5 安全语法，零 ?./??/replaceAll/.at()/Object.hasOwn/structuredClone）。
(function (root) {
  'use strict';

  var hasOwn = Object.prototype.hasOwnProperty;

  function toInt(val, fallback) {
    if (typeof val === 'number' && isFinite(val)) return Math.floor(val);
    return fallback;
  }

  function hashSeed(str) {
    var h = 2166136261 >>> 0;
    for (var i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619) >>> 0;
    }
    return h >>> 0;
  }

  function nextRand(rng) {
    rng.state = (Math.imul(1664525, rng.state) + 1013904223) >>> 0;
    return rng.state / 4294967296;
  }

  function pickOne(rng, arr) {
    if (!arr || !arr.length) return null;
    return arr[Math.floor(nextRand(rng) * arr.length)];
  }

  function shuffleCopy(rng, arr) {
    var out = arr.slice();
    for (var i = out.length - 1; i > 0; i--) {
      var j = Math.floor(nextRand(rng) * (i + 1));
      var tmp = out[i];
      out[i] = out[j];
      out[j] = tmp;
    }
    return out;
  }

  function applyDiscount(basePrice, discountPct) {
    var pct = Math.max(0, Math.min(80, toInt(discountPct, 0)));
    return Math.max(1, Math.round(basePrice * (100 - pct) / 100));
  }

  // 进阶 0~5 难度表
  var ASCENSION_TABLE = [
    {
      level: 0,
      label: '进阶 0 · 常规试炼',
      enemyHpMult: 1.0,
      eliteHpMult: 1.0,
      bossHpMult: 1.0,
      enemyAtkBonus: 0,
      extraStartArmor: 0,
      startAffliction: null,
      shardRewardMult: 1.0
    },
    {
      level: 1,
      label: '进阶 1 · 雾潮渐浓',
      enemyHpMult: 1.1,
      eliteHpMult: 1.15,
      bossHpMult: 1.12,
      enemyAtkBonus: 1,
      extraStartArmor: 0,
      startAffliction: null,
      shardRewardMult: 1.15
    },
    {
      level: 2,
      label: '进阶 2 · 锐刃残影',
      enemyHpMult: 1.18,
      eliteHpMult: 1.22,
      bossHpMult: 1.2,
      enemyAtkBonus: 2,
      extraStartArmor: 2,
      startAffliction: null,
      shardRewardMult: 1.3
    },
    {
      level: 3,
      label: '进阶 3 · 精英警觉',
      enemyHpMult: 1.26,
      eliteHpMult: 1.32,
      bossHpMult: 1.28,
      enemyAtkBonus: 2,
      extraStartArmor: 3,
      startAffliction: 'ink_lock',
      shardRewardMult: 1.45
    },
    {
      level: 4,
      label: '进阶 4 · 双影压境',
      enemyHpMult: 1.35,
      eliteHpMult: 1.42,
      bossHpMult: 1.38,
      enemyAtkBonus: 3,
      extraStartArmor: 4,
      startAffliction: 'fog_burn',
      shardRewardMult: 1.65
    },
    {
      level: 5,
      label: '进阶 5 · 钟楼终极试炼',
      enemyHpMult: 1.45,
      eliteHpMult: 1.55,
      bossHpMult: 1.5,
      enemyAtkBonus: 4,
      extraStartArmor: 6,
      startAffliction: 'fog_burn',
      shardRewardMult: 1.9
    }
  ];

  var DEFAULT_EVENT_IDS = [
    'spire_evt_blood_relic',
    'spire_evt_cursed_forge',
    'spire_evt_wax_altar',
    'spire_evt_stone_riddle_1',
    'spire_evt_fog_wager',
    'spire_evt_keeper_diary',
    'spire_evt_whisper_shelf',
    'spire_evt_stone_riddle_2',
    'spire_evt_broken_clock',
    'spire_evt_oil_fountain',
    'spire_evt_stone_riddle_3',
    'spire_evt_mirror_bridge'
  ];

  var CARD_BASE_PRICE = {
    common: 50,
    rare: 80,
    epic: 125,
    legendary: 175
  };

  var OIL_BASE_PRICE = {
    common: 45,
    rare: 65,
    epic: 90
  };

  function classifyEncounter(encounterId, combatBundle) {
    if (combatBundle && combatBundle.encounter_groups && hasOwn.call(combatBundle.encounter_groups, encounterId)) {
      return combatBundle.encounter_groups[encounterId].kind || 'road';
    }
    if (combatBundle && combatBundle.enemies && hasOwn.call(combatBundle.enemies, encounterId)) {
      var k = combatBundle.enemies[encounterId].kind || 'road';
      return k === 'secret_boss' ? 'boss' : k;
    }
    if (encounterId === 'keeper_court' || encounterId === 'clock_sanctum' || encounterId === 'ember_keeper' || encounterId === 'page_beast' || encounterId === 'former_keeper') {
      return 'boss';
    }
    if (encounterId === 'corridor_patrol' || encounterId === 'vault_ambush' || encounterId === 'paper_sentry') {
      return 'elite';
    }
    return 'road';
  }

  function applyAscensionToBattleOpts(ascension, encounterId, combatBundle) {
    var lv = Math.max(0, Math.min(5, toInt(ascension, 0)));
    var cfg = ASCENSION_TABLE[lv];
    var kind = classifyEncounter(encounterId, combatBundle);
    var hpMult = kind === 'boss' ? cfg.bossHpMult : (kind === 'elite' ? cfg.eliteHpMult : cfg.enemyHpMult);
    var affliction = (cfg.startAffliction && (kind === 'elite' || kind === 'boss' || lv >= 5)) ? cfg.startAffliction : null;

    return {
      ascension: lv,
      label: cfg.label,
      encounterId: encounterId,
      encounterKind: kind,
      enemyHpMult: hpMult,
      enemyAtkBonus: cfg.enemyAtkBonus,
      extraStartArmor: cfg.extraStartArmor,
      startAffliction: affliction,
      shardRewardMult: cfg.shardRewardMult,
      // 合入已开局的 combat_engine_v3 战斗状态 b
      applyToBattle: function (b) {
        if (!b || !Array.isArray(b.enemies)) return b;
        for (var i = 0; i < b.enemies.length; i++) {
          var e = b.enemies[i];
          if (!e) continue;
          var scaledHp = Math.max(1, Math.round(e.maxHp * hpMult));
          e.maxHp = scaledHp;
          e.hp = scaledHp;
          if (cfg.enemyAtkBonus > 0) {
            e.statuses.strength = (e.statuses.strength || 0) + cfg.enemyAtkBonus;
          }
          if (cfg.extraStartArmor > 0) {
            e.armor = (e.armor || 0) + cfg.extraStartArmor;
          }
        }
        if (affliction && Array.isArray(b.hand) && b.hand.length > 0) {
          for (var h = 0; h < b.hand.length; h++) {
            if (!b.hand[h].affliction) {
              b.hand[h].affliction = affliction;
              break;
            }
          }
        }
        if (b.enemies.length > 0) {
          b.enemyMaxHp = b.enemies[0].maxHp;
          b.enemyHp = b.enemies[0].hp;
          b.enemyArmor = b.enemies[0].armor;
        }
        return b;
      }
    };
  }

  function mergeExpansionCards(combatBundle, expansionData) {
    var baseCards = (combatBundle && Array.isArray(combatBundle.cards)) ? combatBundle.cards : [];
    var extraCards = (expansionData && Array.isArray(expansionData.cards)) ? expansionData.cards : [];
    var seen = {};
    var merged = [];
    var i;
    for (i = 0; i < baseCards.length; i++) {
      if (!seen[baseCards[i].id]) {
        seen[baseCards[i].id] = true;
        merged.push(baseCards[i]);
      }
    }
    for (i = 0; i < extraCards.length; i++) {
      if (!seen[extraCards[i].id]) {
        seen[extraCards[i].id] = true;
        merged.push(extraCards[i]);
      }
    }
    return merged;
  }

  function createSpireRunEngine(combatBundle, expansionData, configOpts) {
    configOpts = configOpts || {};
    var allCards = mergeExpansionCards(combatBundle, expansionData);
    var cardMap = {};
    var expansionIdMap = {};
    var i;
    if (expansionData && Array.isArray(expansionData.cards)) {
      for (i = 0; i < expansionData.cards.length; i++) {
        expansionIdMap[expansionData.cards[i].id] = true;
      }
    }
    for (i = 0; i < allCards.length; i++) {
      cardMap[allCards[i].id] = allCards[i];
    }

    var oilMap = (combatBundle && combatBundle.oils) ? combatBundle.oils : {};
    var oilIds = Object.keys(oilMap);
    var blessingsList = (combatBundle && Array.isArray(combatBundle.ancient_blessings)) ? combatBundle.ancient_blessings : [];
    var blessingMap = {};
    for (i = 0; i < blessingsList.length; i++) {
      blessingMap[blessingsList[i].id] = blessingsList[i];
    }

    function normalizeDeckEntry(run, entry) {
      run.nextDeckUid++;
      if (typeof entry === 'string') {
        var up = entry.length > 1 && entry.charAt(entry.length - 1) === '+';
        var cid = up ? entry.slice(0, entry.length - 1) : entry;
        return { uid: 'sd_' + run.nextDeckUid, id: cid, upgraded: up, enchant: null };
      }
      if (entry && typeof entry === 'object' && typeof entry.id === 'string') {
        return {
          uid: entry.uid || ('sd_' + run.nextDeckUid),
          id: entry.id,
          upgraded: !!entry.upgraded,
          enchant: entry.enchant || null
        };
      }
      return null;
    }

    function countCardInDeck(run, cardId) {
      var n = 0;
      for (var k = 0; k < run.deck.length; k++) {
        if (run.deck[k].id === cardId) n++;
      }
      return n;
    }

    function findNode(run, nodeId) {
      for (var k = 0; k < run.nodes.length; k++) {
        if (run.nodes[k].id === nodeId) return run.nodes[k];
      }
      return null;
    }

    function pickEncounterForNode(rng, floor, type, ascension) {
      if (type === 'boss') {
        if (ascension >= 4) return 'clock_sanctum';
        if (ascension >= 2) return pickOne(rng, ['clock_sanctum', 'former_keeper']);
        return pickOne(rng, ['keeper_court', 'clock_sanctum']);
      }
      if (type === 'elite') {
        if (floor <= 4) return pickOne(rng, ['paper_sentry', 'corridor_patrol']);
        return pickOne(rng, ['corridor_patrol', 'vault_ambush']);
      }
      if (type === 'battle') {
        if (floor === 1) return 'ink_moth';
        if (floor <= 4) return pickOne(rng, ['ink_moth', 'lamp_puppet']);
        return pickOne(rng, ['lamp_puppet', 'twin_puppets']);
      }
      return null;
    }

    // 只校正新图。先保留所有合法的奇遇，再按本局已洗好的顺序补位，不额外推进随机流。
    function fitEventFloors(nodes, order, eventMap) {
      if (!eventMap) return; // 旧调用只给编号，保持原分配。
      var reserved = Object.create(null);
      var pending = [];
      function fits(id, floor) {
        var spec = eventMap[id];
        return !spec || ((spec.minFloor == null || floor >= spec.minFloor) &&
                         (spec.maxFloor == null || floor <= spec.maxFloor));
      }
      nodes.forEach(function (node) {
        if (node.type !== 'event') return;
        if (fits(node.eventId, node.floor)) reserved[node.eventId] = true;
        else pending.push(node);
      });
      pending.forEach(function (node) {
        var allowed = order.filter(function (id) { return fits(id, node.floor); });
        if (!allowed.length) throw new RangeError('第 ' + node.floor + ' 层没有符合条件的奇遇');
        var unused = allowed.filter(function (id) { return !reserved[id]; });
        node.eventId = unused.length ? unused[0] : allowed[0];
        reserved[node.eventId] = true;
      });
    }

    // 生成 10 层 × 3 列分支爬塔地图（零孤点、全可达、无交叉边、规则严格对齐契约）
    function buildSpireGraph(rng, ascension, eventPool, eventMap) {
      var nodes = [];
      var edges = [];
      var floorGrid = {}; // floor -> array of nodes
      var shuffledEvents = shuffleCopy(rng, eventPool && eventPool.length ? eventPool : DEFAULT_EVENT_IDS);
      var eventCursor = 0;

      function nextEventId() {
        var id = shuffledEvents[eventCursor % shuffledEvents.length];
        eventCursor++;
        return id;
      }

      // 预先为 2..4 层与 6..8 层分配均衡节点类型，确保游商、精英、奇遇全出现
      var midPoolEarly = shuffleCopy(rng, [
        'battle', 'battle', 'battle',
        'event', 'event', 'event',
        'merchant', 'elite', 'battle'
      ]);
      var midPoolLate = shuffleCopy(rng, [
        'battle', 'battle',
        'elite', 'elite',
        'event', 'event',
        'merchant', 'camp', 'battle'
      ]);
      var earlyIdx = 0;
      var lateIdx = 0;

      for (var floor = 1; floor <= 10; floor++) {
        floorGrid[floor] = [];
        if (floor === 10) {
          var bossNode = {
            id: 'f10_c1',
            floor: 10,
            col: 1,
            type: 'boss',
            encounterId: pickEncounterForNode(rng, 10, 'boss', ascension),
            eventId: null,
            cleared: false,
            visited: false
          };
          nodes.push(bossNode);
          floorGrid[10].push(bossNode);
          continue;
        }

        for (var col = 0; col < 3; col++) {
          var nType;
          if (floor === 1) {
            nType = 'battle';
          } else if (floor === 5) {
            // 第 5 层必现宝箱与营地
            nType = (col === 1) ? 'camp' : 'treasure';
          } else if (floor === 9) {
            nType = 'camp';
          } else if (floor <= 4) {
            nType = midPoolEarly[earlyIdx++];
            // 第 2 层不直接塞精英，避免开局暴毙
            if (floor === 2 && nType === 'elite') nType = 'event';
          } else {
            nType = midPoolLate[lateIdx++];
          }

          var encId = pickEncounterForNode(rng, floor, nType, ascension);
          var evtId = (nType === 'event') ? nextEventId() : null;
          var node = {
            id: 'f' + floor + '_c' + col,
            floor: floor,
            col: col,
            type: nType,
            encounterId: encId,
            eventId: evtId,
            cleared: false,
            visited: false
          };
          nodes.push(node);
          floorGrid[floor].push(node);
        }
      }

      // 保证第 3~4 层至少有 1 个精英与 1 个游商，第 6~8 层至少有 1 个精英与 1 个游商
      function ensureTypeInRange(minF, maxF, reqType) {
        var found = false;
        var candidates = [];
        for (var f = minF; f <= maxF; f++) {
          for (var c = 0; c < floorGrid[f].length; c++) {
            var nd = floorGrid[f][c];
            if (nd.type === reqType) { found = true; break; }
            if (nd.type === 'battle' || nd.type === 'event') candidates.push(nd);
          }
          if (found) break;
        }
        if (!found && candidates.length > 0) {
          var pick = candidates[Math.floor(nextRand(rng) * candidates.length)];
          pick.type = reqType;
          pick.encounterId = pickEncounterForNode(rng, pick.floor, reqType, ascension);
          pick.eventId = (reqType === 'event') ? nextEventId() : null;
        }
      }
      ensureTypeInRange(3, 4, 'elite');
      ensureTypeInRange(2, 4, 'merchant');
      ensureTypeInRange(6, 8, 'elite');
      ensureTypeInRange(6, 8, 'merchant');

      // 建边：1..8 层每层 3 列连向下一层 3 列（保直连 + 非交叉分支边），9 层全收敛到 10 层 Boss
      function hasEdge(fromId, toId) {
        for (var e = 0; e < edges.length; e++) {
          if (edges[e].from === fromId && edges[e].to === toId) return true;
        }
        return false;
      }

      function addEdge(fromId, toId) {
        if (!hasEdge(fromId, toId)) edges.push({ from: fromId, to: toId });
      }

      for (var fl = 1; fl <= 8; fl++) {
        // 先保证主干直连（col -> col），杜绝孤点与不可达
        for (var c0 = 0; c0 < 3; c0++) {
          addEdge('f' + fl + '_c' + c0, 'f' + (fl + 1) + '_c' + c0);
        }
        // 在 (0,1) 与 (1,2) 两个通道各按种子添加 1 条斜向分支边，天然无交叉
        var diagLeft = nextRand(rng) < 0.5
          ? { from: 'f' + fl + '_c0', to: 'f' + (fl + 1) + '_c1' }
          : { from: 'f' + fl + '_c1', to: 'f' + (fl + 1) + '_c0' };
        var diagRight = nextRand(rng) < 0.5
          ? { from: 'f' + fl + '_c1', to: 'f' + (fl + 1) + '_c2' }
          : { from: 'f' + fl + '_c2', to: 'f' + (fl + 1) + '_c1' };
        addEdge(diagLeft.from, diagLeft.to);
        addEdge(diagRight.from, diagRight.to);
      }

      // 第 9 层 3 个营地全部汇聚至第 10 层守层 Boss
      for (var c9 = 0; c9 < 3; c9++) {
        addEdge('f9_c' + c9, 'f10_c1');
      }

      fitEventFloors(nodes, shuffledEvents, eventMap);
      return { nodes: nodes, edges: edges };
    }

    function createRun(opts) {
      opts = opts || {};
      var roleId = (combatBundle && combatBundle.roles && hasOwn.call(combatBundle.roles, opts.roleId))
        ? opts.roleId
        : 'lantern';
      var ascension = Math.max(0, Math.min(5, toInt(opts.ascension, 0)));
      var seedNum = (typeof opts.seed === 'number' && isFinite(opts.seed))
        ? (opts.seed >>> 0)
        : hashSeed(roleId + '|asc' + ascension + '|spire_v110');
      var rng = { state: seedNum || 91011 };

      var graph = buildSpireGraph(rng, ascension, opts.eventIds || configOpts.eventIds || DEFAULT_EVENT_IDS,
        opts.eventMap || configOpts.eventMap);

      var maxHp = Math.max(20, toInt(opts.maxHp, 60));
      var startHp = Math.min(maxHp, Math.max(1, toInt(opts.hp, maxHp)));
      var startOils = [null, null, null];
      if (Array.isArray(opts.oils)) {
        for (var oi = 0; oi < 3; oi++) {
          startOils[oi] = (opts.oils[oi] && hasOwn.call(oilMap, opts.oils[oi])) ? opts.oils[oi] : null;
        }
      }

      var run = {
        schemaVersion: 'foglamp.spire_run.v110',
        runId: 'spire_' + seedNum + '_' + roleId + '_a' + ascension,
        seed: seedNum,
        rngState: rng.state,
        roleId: roleId,
        ascension: ascension,
        status: 'active',
        currentNodeId: null,
        currentFloor: 0,
        visitedPath: [],
        hp: startHp,
        maxHp: maxHp,
        shards: Math.max(0, toInt(opts.shards, 120)),
        nextDeckUid: 0,
        deck: [],
        oils: startOils,
        blessings: Array.isArray(opts.blessings) ? opts.blessings.slice() : [],
        removeCount: 0,
        merchantDiscountPct: 0,
        merchantHaggleUsedByNode: {},
        merchantInventory: null,
        pendingDraft: null,
        nodes: graph.nodes,
        edges: graph.edges,
        stats: {
          battlesWon: 0,
          elitesWon: 0,
          cardsDrafted: 0,
          cardsRemoved: 0,
          shardsSpent: 0,
          eventsResolved: 0
        }
      };

      var rawDeck = (Array.isArray(opts.baseDeck) && opts.baseDeck.length > 0)
        ? opts.baseDeck
        : (combatBundle && combatBundle.roles && combatBundle.roles[roleId] ? combatBundle.roles[roleId].deck : []);
      for (var d = 0; d < rawDeck.length; d++) {
        var norm = normalizeDeckEntry(run, rawDeck[d]);
        if (norm && hasOwn.call(cardMap, norm.id)) run.deck.push(norm);
      }

      return run;
    }

    function runRng(run) {
      return {
        get state() { return run.rngState; },
        set state(v) { run.rngState = v >>> 0; }
      };
    }

    // 石碑只预览答对分支。新牌结算时追加到末尾，预览时只加入这个牌位，不改牌组或本局随机流。
    function eventUpgradeTargets(run, choice) {
      var eff = choice.effects;
      if (eff && eff.triggerEnglishRiddle) eff = eff.triggerEnglishRiddle.onSuccess;
      if (!eff || !(eff.upgradeRandomCard > 0)) return null;
      var slots = [];
      for (var i = 0; i < run.deck.length; i++) {
        var card = run.deck[i];
        if (card && !card.upgraded && cardMap[card.id] && cardMap[card.id].upgrade) slots.push(i);
      }
      if (eff.addCard && cardMap[eff.addCard] && cardMap[eff.addCard].upgrade) slots.push(run.deck.length);
      var key = ['spire-upgrade', run.seed, run.currentNodeId, choice.id].join('|');
      return shuffleCopy({ state: hashSeed(key) }, slots).slice(0, eff.upgradeRandomCard);
    }

    function getReachableNodeIds(run) {
      if (!run || run.status !== 'active') return [];
      if (run.pendingDraft && !run.pendingDraft.resolved) return [];
      if (!run.currentNodeId) {
        var first = [];
        for (var i = 0; i < run.nodes.length; i++) {
          if (run.nodes[i].floor === 1) first.push(run.nodes[i].id);
        }
        return first;
      }
      var cur = findNode(run, run.currentNodeId);
      // 未结算的当前节点仍可重新进入。地图/战斗撤回会保留 currentNodeId，
      // 若这里返回空数组，玩家会失去恢复入口并只能放弃整轮尖塔。
      if (!cur) return [];
      if (!cur.cleared) return [run.currentNodeId];
      var out = [];
      for (var e = 0; e < run.edges.length; e++) {
        if (run.edges[e].from === run.currentNodeId) {
          out.push(run.edges[e].to);
        }
      }
      return out;
    }

    function enterNode(run, nodeId) {
      if (!run || run.status !== 'active') return { ok: false, reason: 'run_not_active' };
      var reachable = getReachableNodeIds(run);
      if (reachable.indexOf(nodeId) < 0) return { ok: false, reason: 'node_not_reachable' };
      var node = findNode(run, nodeId);
      if (!node) return { ok: false, reason: 'node_not_found' };

      // 重新打开被暂离的同一节点时保留商店库存、砍价折扣和已有进度。
      // 战斗/奇遇 UI 会由 app 层按节点重新构建，避免重复推进 visitedPath。
      var isResume = run.currentNodeId === node.id && node.visited && !node.cleared;

      node.visited = true;
      run.currentNodeId = node.id;
      run.currentFloor = node.floor;
      if (!isResume) {
        if (!Array.isArray(run.visitedPath)) run.visitedPath = [];
        run.visitedPath.push(node.id);
        run.pendingDraft = null;
        run.merchantDiscountPct = 0;
        run.merchantInventory = null;
      }

      var battleOpts = null;
      var merchantInventory = null;
      if (node.type === 'battle' || node.type === 'elite' || node.type === 'boss') {
        battleOpts = applyAscensionToBattleOpts(run.ascension, node.encounterId, combatBundle);
      } else if (node.type === 'merchant') {
        merchantInventory = isResume && run.merchantInventory ? run.merchantInventory : buildMerchantInventory(run);
      }

      return {
        ok: true,
        node: node,
        battleOpts: battleOpts,
        merchantInventory: merchantInventory
      };
    }

    function rollRarity(rng, kind) {
      var r = nextRand(rng) * 100;
      if (kind === 'boss') {
        if (r < 40) return 'legendary';
        if (r < 85) return 'epic';
        return 'rare';
      }
      if (kind === 'elite') {
        if (r < 10) return 'legendary';
        if (r < 38) return 'epic';
        if (r < 80) return 'rare';
        return 'common';
      }
      // battle
      if (r < 2) return 'legendary';
      if (r < 12) return 'epic';
      if (r < 45) return 'rare';
      return 'common';
    }

    function eligiblePoolForRole(roleId) {
      var list = [];
      for (var k = 0; k < allCards.length; k++) {
        var c = allCards[k];
        if (c.source === roleId || c.source === 'gacha' || c.source === 'camp' || c.source === 'basic') {
          list.push(c);
        }
      }
      return list;
    }

    function generateCardDraft(run, kind) {
      var draftKind = (kind === 'elite' || kind === 'boss') ? kind : 'battle';
      var rng = runRng(run);
      var pool = eligiblePoolForRole(run.roleId);
      var chosen = [];
      var chosenIds = {};

      function pickByRarity(targetRarity) {
        var primary = [];
        var fallback = [];
        for (var k = 0; k < pool.length; k++) {
          var c = pool[k];
          if (chosenIds[c.id]) continue;
          if ((c.rarity || 'common') === targetRarity) {
            if (c.source === run.roleId || expansionIdMap[c.id]) primary.push(c);
            fallback.push(c);
          }
        }
        // 优先给予本职业高协同卡与 v1.1.0 新卡 60% 权重倾斜
        if (primary.length > 0 && nextRand(rng) < 0.65) {
          return pickOne(rng, primary);
        }
        if (fallback.length > 0) return pickOne(rng, fallback);
        return null;
      }

      for (var slot = 0; slot < 3; slot++) {
        var rarity = rollRarity(rng, draftKind);
        var picked = pickByRarity(rarity);
        if (!picked) {
          var anyLeft = [];
          for (var a = 0; a < pool.length; a++) {
            if (!chosenIds[pool[a].id]) anyLeft.push(pool[a]);
          }
          picked = pickOne(rng, anyLeft);
        }
        if (picked) {
          chosenIds[picked.id] = true;
          var owned = countCardInDeck(run, picked.id);
          // 精英/Boss 战后有概率直接出现已锻造 + 卡
          var preUpgraded = (draftKind === 'boss' && nextRand(rng) < 0.35) || (draftKind === 'elite' && nextRand(rng) < 0.15);
          chosen.push({
            id: picked.id,
            name: (preUpgraded && picked.upgrade && picked.upgrade.name) ? picked.upgrade.name : picked.name,
            rarity: picked.rarity || 'common',
            source: picked.source,
            type: picked.type,
            cost: (preUpgraded && picked.upgrade && typeof picked.upgrade.cost === 'number') ? picked.upgrade.cost : picked.cost,
            description: (preUpgraded && picked.upgrade && picked.upgrade.description) ? picked.upgrade.description : picked.description,
            upgraded: preUpgraded,
            ownedCount: owned,
            isNew: owned === 0,
            isExpansion: !!expansionIdMap[picked.id]
          });
        }
      }

      run.pendingDraft = {
        kind: draftKind,
        choices: chosen,
        resolved: false
      };
      return run.pendingDraft;
    }

    function pickDraftCard(run, cardId) {
      if (!run || !run.pendingDraft || run.pendingDraft.resolved) {
        return { ok: false, reason: 'no_pending_draft' };
      }
      var match = null;
      for (var k = 0; k < run.pendingDraft.choices.length; k++) {
        if (run.pendingDraft.choices[k].id === cardId) {
          match = run.pendingDraft.choices[k];
          break;
        }
      }
      if (!match) return { ok: false, reason: 'card_not_in_draft' };
      var inst = normalizeDeckEntry(run, { id: match.id, upgraded: !!match.upgraded, enchant: null });
      run.deck.push(inst);
      run.pendingDraft.resolved = true;
      run.stats.cardsDrafted++;
      return { ok: true, addedCard: inst, deckSize: run.deck.length };
    }

    function skipDraft(run) {
      if (!run || !run.pendingDraft || run.pendingDraft.resolved) {
        return { ok: false, reason: 'no_pending_draft' };
      }
      run.pendingDraft.resolved = true;
      var bonus = 15;
      run.shards += bonus;
      return { ok: true, skipped: true, bonusShards: bonus, shards: run.shards };
    }

    function refreshMerchantPrices(run) {
      if (!run || !run.merchantInventory) return;
      var inv = run.merchantInventory;
      var disc = toInt(run.merchantDiscountPct, 0);
      inv.discountPct = disc;
      for (var k = 0; k < inv.items.length; k++) {
        inv.items[k].finalPrice = applyDiscount(inv.items[k].basePrice, disc);
      }
      inv.baseRemoveCost = 75 + run.removeCount * 25;
      inv.removeCost = applyDiscount(inv.baseRemoveCost, disc);
    }

    function setMerchantDiscount(run, discountPct) {
      if (!run) return false;
      run.merchantDiscountPct = Math.max(0, Math.min(50, toInt(discountPct, 0)));
      if (run.currentNodeId) run.merchantHaggleUsedByNode[run.currentNodeId] = true;
      refreshMerchantPrices(run);
      return true;
    }

    function buildMerchantInventory(run) {
      var rng = runRng(run);
      var pool = eligiblePoolForRole(run.roleId);
      var items = [];
      var usedCardIds = {};
      var disc = toInt(run.merchantDiscountPct, 0);

      // 4 张卡牌（优先含本职业/扩展新卡 + 高稀有度）
      var cardCandidates = shuffleCopy(rng, pool);
      // 先挑 1 张本职业扩展卡（若存在），再补足到 4 张
      var pickedCards = [];
      for (var e = 0; e < cardCandidates.length && pickedCards.length < 1; e++) {
        if (expansionIdMap[cardCandidates[e].id] && cardCandidates[e].source === run.roleId) {
          pickedCards.push(cardCandidates[e]);
          usedCardIds[cardCandidates[e].id] = true;
        }
      }
      for (var c = 0; c < cardCandidates.length && pickedCards.length < 4; c++) {
        if (!usedCardIds[cardCandidates[c].id] && cardCandidates[c].source !== 'basic') {
          pickedCards.push(cardCandidates[c]);
          usedCardIds[cardCandidates[c].id] = true;
        }
      }
      for (var f = 0; f < cardCandidates.length && pickedCards.length < 4; f++) {
        if (!usedCardIds[cardCandidates[f].id]) {
          pickedCards.push(cardCandidates[f]);
          usedCardIds[cardCandidates[f].id] = true;
        }
      }

      for (var ci = 0; ci < pickedCards.length; ci++) {
        var card = pickedCards[ci];
        var baseP = CARD_BASE_PRICE[card.rarity || 'common'] || 60;
        items.push({
          key: 'card_' + ci,
          kind: 'card',
          id: card.id,
          name: card.name,
          rarity: card.rarity || 'common',
          desc: card.description,
          basePrice: baseP,
          finalPrice: applyDiscount(baseP, disc),
          sold: false
        });
      }

      // 2 瓶雾灯灵油
      var shuffledOils = shuffleCopy(rng, oilIds);
      for (var oi = 0; oi < Math.min(2, shuffledOils.length); oi++) {
        var oil = oilMap[shuffledOils[oi]];
        var oilP = OIL_BASE_PRICE[oil.rarity || 'common'] || 55;
        items.push({
          key: 'oil_' + oi,
          kind: 'oil',
          id: oil.id,
          name: oil.name,
          rarity: oil.rarity || 'common',
          desc: oil.desc,
          basePrice: oilP,
          finalPrice: applyDiscount(oilP, disc),
          sold: false
        });
      }

      // 1 件未拥有古籍圣物
      var unownedBlessings = [];
      for (var bi = 0; bi < blessingsList.length; bi++) {
        if (run.blessings.indexOf(blessingsList[bi].id) < 0) unownedBlessings.push(blessingsList[bi]);
      }
      if (unownedBlessings.length > 0) {
        var rel = pickOne(rng, unownedBlessings);
        items.push({
          key: 'blessing_0',
          kind: 'blessing',
          id: rel.id,
          name: rel.name,
          rarity: 'legendary',
          desc: rel.desc,
          basePrice: 160,
          finalPrice: applyDiscount(160, disc),
          sold: false
        });
      }

      var baseRem = 75 + run.removeCount * 25;
      var inv = {
        nodeId: run.currentNodeId,
        discountPct: disc,
        items: items,
        baseRemoveCost: baseRem,
        removeCost: applyDiscount(baseRem, disc),
        removeUsedThisVisit: false
      };
      run.merchantInventory = inv;
      return inv;
    }

    function buyMerchantItem(run, itemKey) {
      if (!run || !run.merchantInventory) return { ok: false, reason: 'no_merchant_inventory' };
      refreshMerchantPrices(run);
      var inv = run.merchantInventory;
      var item = null;
      for (var k = 0; k < inv.items.length; k++) {
        if (inv.items[k].key === itemKey) { item = inv.items[k]; break; }
      }
      if (!item) return { ok: false, reason: 'item_not_found' };
      if (item.sold) return { ok: false, reason: 'already_sold' };
      var price = item.finalPrice;
      if (run.shards < price) return { ok: false, reason: 'insufficient_shards', needed: price, shards: run.shards };

      if (item.kind === 'oil') {
        var emptySlot = -1;
        for (var s = 0; s < 3; s++) {
          if (!run.oils[s]) { emptySlot = s; break; }
        }
        if (emptySlot < 0) return { ok: false, reason: 'oils_full' };
        run.oils[emptySlot] = item.id;
      } else if (item.kind === 'card') {
        run.deck.push(normalizeDeckEntry(run, item.id));
      } else if (item.kind === 'blessing') {
        if (run.blessings.indexOf(item.id) >= 0) return { ok: false, reason: 'blessing_owned' };
        run.blessings.push(item.id);
      }

      run.shards -= price;
      run.stats.shardsSpent += price;
      item.sold = true;
      return {
        ok: true,
        item: item,
        paid: price,
        remainingShards: run.shards
      };
    }

    function removeDeckCardAtMerchant(run, cardUid) {
      if (!run || !run.merchantInventory) return { ok: false, reason: 'no_merchant_inventory' };
      refreshMerchantPrices(run);
      var inv = run.merchantInventory;
      if (inv.removeUsedThisVisit) return { ok: false, reason: 'remove_already_used' };
      if (run.deck.length <= 4) return { ok: false, reason: 'deck_min_size' };

      var idx = -1;
      for (var k = 0; k < run.deck.length; k++) {
        if (run.deck[k].uid === cardUid) { idx = k; break; }
      }
      if (idx < 0) return { ok: false, reason: 'card_not_found' };

      var price = inv.removeCost;
      if (run.shards < price) return { ok: false, reason: 'insufficient_shards', needed: price, shards: run.shards };

      var removed = run.deck.splice(idx, 1)[0];
      run.shards -= price;
      run.stats.shardsSpent += price;
      run.removeCount++;
      run.stats.cardsRemoved++;
      inv.removeUsedThisVisit = true;
      refreshMerchantPrices(run);

      return {
        ok: true,
        removedCard: removed,
        paid: price,
        nextRemoveCost: inv.removeCost,
        remainingShards: run.shards,
        deckSize: run.deck.length
      };
    }

    function completeNode(run, nodeId, summary) {
      summary = summary || {};
      if (!run || run.status !== 'active') return { ok: false, reason: 'run_not_active' };
      if (run.currentNodeId !== nodeId) return { ok: false, reason: 'not_current_node' };
      var node = findNode(run, nodeId);
      if (!node) return { ok: false, reason: 'node_not_found' };
      if (node.cleared) return { ok: false, reason: 'node_already_cleared' };

      if (typeof summary.hpAfter === 'number' && isFinite(summary.hpAfter)) {
        run.hp = Math.max(0, Math.min(run.maxHp, Math.floor(summary.hpAfter)));
      }
      if (typeof summary.healHp === 'number' && summary.healHp > 0) {
        run.hp = Math.min(run.maxHp, run.hp + Math.floor(summary.healHp));
      }
      if (typeof summary.shardsEarned === 'number' && summary.shardsEarned > 0) {
        run.shards += Math.floor(summary.shardsEarned);
      }

      if (summary.victory === false || run.hp <= 0) {
        node.cleared = false;
        run.status = 'defeat';
        return { ok: true, node: node, status: 'defeat', draft: null, reachableNext: [] };
      }

      node.cleared = true;
      var draft = null;
      var treasureReward = null;

      if (node.type === 'battle') {
        run.stats.battlesWon++;
        if (!summary.skipDraft) draft = generateCardDraft(run, 'battle');
      } else if (node.type === 'elite') {
        run.stats.elitesWon++;
        if (!summary.skipDraft) draft = generateCardDraft(run, 'elite');
      } else if (node.type === 'event') {
        run.stats.eventsResolved++;
      } else if (node.type === 'treasure') {
        var rng = runRng(run);
        var unowned = [];
        for (var b = 0; b < blessingsList.length; b++) {
          if (run.blessings.indexOf(blessingsList[b].id) < 0) unowned.push(blessingsList[b]);
        }
        var bonusShards = 60;
        run.shards += bonusShards;
        if (unowned.length > 0) {
          var rel = pickOne(rng, unowned);
          run.blessings.push(rel.id);
          treasureReward = { blessing: rel, shards: bonusShards };
        } else {
          treasureReward = { blessing: null, shards: bonusShards + 50 };
          run.shards += 50;
        }
      } else if (node.type === 'boss') {
        run.stats.battlesWon++;
        run.status = 'victory';
        if (!summary.skipDraft) draft = generateCardDraft(run, 'boss');
      }

      return {
        ok: true,
        node: node,
        status: run.status,
        draft: draft,
        treasureReward: treasureReward,
        reachableNext: getReachableNodeIds(run)
      };
    }

    return {
      schemaVersion: 'foglamp.spire_run.v110',
      allCards: allCards,
      getCard: function (id) { return cardMap[id] || null; },
      createRun: createRun,
      eventUpgradeTargets: eventUpgradeTargets,
      getReachableNodeIds: getReachableNodeIds,
      enterNode: enterNode,
      completeNode: completeNode,
      generateCardDraft: generateCardDraft,
      pickDraftCard: pickDraftCard,
      skipDraft: skipDraft,
      buildMerchantInventory: buildMerchantInventory,
      refreshMerchantPrices: refreshMerchantPrices,
      setMerchantDiscount: setMerchantDiscount,
      buyMerchantItem: buyMerchantItem,
      removeDeckCardAtMerchant: removeDeckCardAtMerchant,
      applyAscensionToBattleOpts: function (ascension, encounterId) {
        return applyAscensionToBattleOpts(ascension, encounterId, combatBundle);
      },
      ASCENSION_TABLE: ASCENSION_TABLE
    };
  }

  var api = {
    createSpireRunEngine: createSpireRunEngine,
    applyAscensionToBattleOpts: applyAscensionToBattleOpts,
    mergeExpansionCards: mergeExpansionCards,
    ASCENSION_TABLE: ASCENSION_TABLE
  };

  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  } else {
    root.createSpireRunEngine = createSpireRunEngine;
    root.SpireRunAscension = applyAscensionToBattleOpts;
  }
})(typeof window !== 'undefined' ? window : (typeof global !== 'undefined' ? global : this));
