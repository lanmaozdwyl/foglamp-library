// 《雾灯图书馆》v1.0 第三代战斗引擎（杀戮尖塔 1/2 深度构筑 × 另一个伊甸换阵 VC × 通用五维属性）
// 严格兼容 Android WebView 87（ES5 安全语法，零 ?./??/replaceAll/.at()/Object.hasOwn/structuredClone）。
(function (root) {
  'use strict';

  var hasOwn = Object.prototype.hasOwnProperty;

  function cloneShallow(obj) {
    var out = {};
    if (!obj || typeof obj !== 'object') return out;
    var keys = Object.keys(obj);
    for (var i = 0; i < keys.length; i++) {
      out[keys[i]] = obj[keys[i]];
    }
    return out;
  }

  function cloneDeep(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function toFiniteInt(val, fallback) {
    if (typeof val === 'number' && isFinite(val)) return Math.floor(val);
    return fallback;
  }

  // 1. 通用五维属性无损迁移：lumen->atk, ward->def, vitality->vit, insight->spd, fortune->lck
  function migrateSaveStats(oldStats) {
    var src = (oldStats && typeof oldStats === 'object') ? oldStats : {};
    function pick(newKey, legacyKey) {
      if (hasOwn.call(src, newKey) && typeof src[newKey] === 'number' && isFinite(src[newKey])) {
        return Math.max(0, Math.floor(src[newKey]));
      }
      if (hasOwn.call(src, legacyKey) && typeof src[legacyKey] === 'number' && isFinite(src[legacyKey])) {
        return Math.max(0, Math.floor(src[legacyKey]));
      }
      return 0;
    }
    return {
      atk: pick('atk', 'lumen'),
      def: pick('def', 'ward'),
      vit: pick('vit', 'vitality'),
      spd: pick('spd', 'insight'),
      lck: pick('lck', 'fortune')
    };
  }

  // 全存档对象无损迁移（兼容 v2 存档）
  function migrateSaveData(saveObj) {
    if (!saveObj || typeof saveObj !== 'object') return null;
    var next = cloneDeep(saveObj);
    if (next.allocatedStats) next.allocatedStats = migrateSaveStats(next.allocatedStats);
    if (next.stats) next.stats = migrateSaveStats(next.stats);
    if (next.characterStats && typeof next.characterStats === 'object') {
      var rk = Object.keys(next.characterStats);
      for (var i = 0; i < rk.length; i++) {
        next.characterStats[rk[i]] = migrateSaveStats(next.characterStats[rk[i]]);
      }
    }
    if (!Array.isArray(next.oils)) next.oils = [null, null, null];
    if (!Array.isArray(next.ancientBlessings)) next.ancientBlessings = [];
    next.statSchemaVersion = 2;
    return next;
  }

  // 衍生战斗面板计算器
  function computeDerivedStats(rawStats, extra) {
    extra = extra || {};
    var base = migrateSaveStats(rawStats);
    var tot = {
      atk: base.atk,
      def: base.def,
      vit: base.vit,
      spd: base.spd,
      lck: base.lck
    };

    var perks = {
      cloakBonus: toFiniteInt(extra.cloakBonus, 0),
      startBlock: toFiniteInt(extra.startBlock, 0),
      startInk: toFiniteInt(extra.startInk, 0),
      firstTurnEnergy: toFiniteInt(extra.firstTurnEnergy, 0),
      doomBonus: toFiniteInt(extra.doomBonus, 0),
      quizShardBonus: toFiniteInt(extra.quizShardBonus, 0),
      startResonanceBonus: toFiniteInt(extra.startResonanceBonus, 0)
    };

    if (extra.includeRoleBase && extra.roleId && extra.progression && extra.progression.character_chronicles) {
      var chr = extra.progression.character_chronicles[extra.roleId];
      if (chr && chr.starting_stats) {
        var rBase = migrateSaveStats(chr.starting_stats);
        tot.atk += rBase.atk;
        tot.def += rBase.def;
        tot.vit += rBase.vit;
        tot.spd += rBase.spd;
        tot.lck += rBase.lck;
      }
    }

    if (Array.isArray(extra.equipmentList)) {
      for (var i = 0; i < extra.equipmentList.length; i++) {
        var eq = extra.equipmentList[i];
        if (!eq) continue;
        if (eq.stats) {
          var es = migrateSaveStats(eq.stats);
          tot.atk += es.atk;
          tot.def += es.def;
          tot.vit += es.vit;
          tot.spd += es.spd;
          tot.lck += es.lck;
        }
        if (eq.cloak_bonus) perks.cloakBonus += toFiniteInt(eq.cloak_bonus, 0);
        if (eq.start_block) perks.startBlock += toFiniteInt(eq.start_block, 0);
        if (eq.start_ink) perks.startInk += toFiniteInt(eq.start_ink, 0);
        if (eq.first_turn_energy) perks.firstTurnEnergy += toFiniteInt(eq.first_turn_energy, 0);
        if (eq.doom_bonus) perks.doomBonus += toFiniteInt(eq.doom_bonus, 0);
        if (eq.quiz_shard_bonus) perks.quizShardBonus += toFiniteInt(eq.quiz_shard_bonus, 0);
        if (eq.start_resonance_bonus) perks.startResonanceBonus += toFiniteInt(eq.start_resonance_bonus, 0);
      }
    }

    var firstTurnExtraDraw = Math.min(2, Math.floor(tot.spd / 5));
    var critChance = Math.min(55, tot.lck * 3);
    var shredResist = Math.min(4, Math.floor(tot.def / 2));

    return {
      stats: tot,
      maxHp: 48 + tot.vit * 6,
      postBattleHeal: 8 + tot.vit * 3,
      campHeal: 12 + tot.vit * 3,
      atkBonus: tot.atk,
      ultimateDmgBonus: tot.atk * 2,
      defBonus: tot.def,
      ultimateBlockBonus: tot.def,
      shredResist: shredResist,
      speed: tot.spd,
      breakBonus: tot.spd,
      resonanceEfficiencyPct: tot.spd * 3,
      resonanceEfficiencyMult: 1 + tot.spd * 0.03,
      firstTurnExtraDraw: firstTurnExtraDraw,
      firstTurnHandSize: 4 + firstTurnExtraDraw,
      critChance: critChance,
      critDamagePct: 150,
      critDamageMult: 1.5,
      borrowBonus: perks.cloakBonus + tot.lck,
      shardDropBonusPct: tot.lck * 8,
      shardDropMult: 1 + tot.lck * 0.08,
      perks: perks
    };
  }

  function createCombatEngineV3(bundle, progressionCatalog) {
    if (!bundle || bundle.schema_version !== 'foglamp.combat.v3') {
      throw new Error('combat_bundle_v3.json with schema_version foglamp.combat.v3 is required');
    }

    var cardMap = {};
    for (var ci = 0; ci < bundle.cards.length; ci++) {
      cardMap[bundle.cards[ci].id] = bundle.cards[ci];
    }

    var blessingMap = {};
    var blessingsList = bundle.ancient_blessings || [];
    for (var bi = 0; bi < blessingsList.length; bi++) {
      blessingMap[blessingsList[bi].id] = blessingsList[bi];
    }

    var oilMap = bundle.oils || {};
    var enchantMap = bundle.enchantment_defs || {};
    var afflictionMap = bundle.affliction_defs || {};

    function nextRand(b) {
      b.rngState = (Math.imul(1664525, b.rngState) + 1013904223) >>> 0;
      return b.rngState / 4294967296;
    }

    function shuffleInPlace(b, arr) {
      for (var i = arr.length - 1; i > 0; i--) {
        var j = Math.floor(nextRand(b) * (i + 1));
        var tmp = arr[i];
        arr[i] = arr[j];
        arr[j] = tmp;
      }
      return arr;
    }

    function hashSeed(str) {
      var h = 2166136261 >>> 0;
      for (var i = 0; i < str.length; i++) {
        h ^= str.charCodeAt(i);
        h = Math.imul(h, 16777619) >>> 0;
      }
      return h >>> 0;
    }

    function emptyStatuses() {
      return {
        strength: 0,
        dexterity: 0,
        vigor: 0,
        vulnerable: 0,
        weak: 0,
        thorns: 0,
        doom: 0
      };
    }

    function parseDeckSpec(item) {
      if (typeof item === 'string') {
        if (item.length > 1 && item.charAt(item.length - 1) === '+') {
          return { id: item.slice(0, item.length - 1), upgraded: true, enchant: null };
        }
        return { id: item, upgraded: false, enchant: null };
      }
      if (item && typeof item === 'object' && typeof item.id === 'string') {
        var id = item.id;
        var up = !!item.upgraded;
        if (id.length > 1 && id.charAt(id.length - 1) === '+') {
          id = id.slice(0, id.length - 1);
          up = true;
        }
        var enc = (typeof item.enchant === 'string' && hasOwn.call(enchantMap, item.enchant)) ? item.enchant : null;
        return { id: id, upgraded: up, enchant: enc };
      }
      return null;
    }

    function getCard(id, upgraded, enchant) {
      var spec = parseDeckSpec(typeof id === 'string' ? { id: id, upgraded: !!upgraded, enchant: enchant || null } : id);
      if (!spec || !hasOwn.call(cardMap, spec.id)) return null;
      var base = cardMap[spec.id];
      var merged = cloneShallow(base);
      merged.tags = base.tags ? base.tags.slice() : [];
      merged.upgraded = !!spec.upgraded;
      merged.enchant = spec.enchant || null;
      if (merged.upgraded && base.upgrade) {
        var uKeys = Object.keys(base.upgrade);
        for (var i = 0; i < uKeys.length; i++) {
          merged[uKeys[i]] = base.upgrade[uKeys[i]];
        }
      }
      return merged;
    }

    function getAllCards() {
      var out = [];
      for (var i = 0; i < bundle.cards.length; i++) {
        out.push(getCard(bundle.cards[i].id, false, null));
      }
      return out;
    }

    function upgradeCardInstance(entry) {
      var spec = parseDeckSpec(entry);
      if (!spec || !hasOwn.call(cardMap, spec.id)) return null;
      if (typeof entry === 'object' && entry !== null) {
        entry.id = spec.id;
        entry.upgraded = true;
        return entry;
      }
      return { id: spec.id, upgraded: true, enchant: spec.enchant };
    }

    function enchantCardInstance(entry, enchantId) {
      if (!hasOwn.call(enchantMap, enchantId)) return null;
      var spec = parseDeckSpec(entry);
      if (!spec || !hasOwn.call(cardMap, spec.id)) return null;
      if (typeof entry === 'object' && entry !== null) {
        entry.id = spec.id;
        entry.upgraded = spec.upgraded;
        entry.enchant = enchantId;
        return entry;
      }
      return { id: spec.id, upgraded: spec.upgraded, enchant: enchantId };
    }

    function isAttackCard(card) {
      return !!(card && card.tags && card.tags.indexOf('attack') >= 0);
    }

    function isGuardCard(card) {
      return !!(card && card.tags && card.tags.indexOf('guard') >= 0);
    }

    function hasBlessing(b, key) {
      return b.blessings.indexOf(key) >= 0;
    }

    function computeEnemyIntent(enemy, turnNum) {
      var cycle = (enemy.inPhase2 && enemy.second) ? enemy.second : enemy.cycle;
      var rawIdx = (turnNum - 1) + (enemy.beatOffset || 0);
      var idx = rawIdx;
      if (idx >= cycle.length) {
        var loopFrom = enemy.loop_from || 0;
        var loopLen = Math.max(1, cycle.length - loopFrom);
        idx = loopFrom + ((idx - loopFrom) % loopLen);
      }
      var move = cycle[idx];
      if (enemy.brokenActive && move.broken) move = move.broken;
      return {
        name: move.name,
        beat: idx,
        phase: enemy.inPhase2 ? 2 : 1,
        broken: !!(enemy.brokenActive && cycle[idx].broken),
        hits: move.hits ? move.hits.slice() : [],
        armor: move.armor || 0,
        shred: move.shred || 0,
        break_at: move.break_at || 0,
        apply_weak: move.apply_weak || 0,
        apply_vulnerable: move.apply_vulnerable || 0,
        afflict: move.afflict || null,
        lit_slot: !!move.lit_slot,
        telegraph_lamp: !!move.telegraph_lamp,
        summon: move.summon || null,
        ally_armor: move.ally_armor || 0,
        ally_strength: move.ally_strength || 0
      };
    }

    function spawnEnemyUnit(b, enemyId, index, opts) {
      opts = opts || {};
      var def = bundle.enemies[enemyId];
      if (!def) def = bundle.enemies.ink_moth;
      var maxHp = toFiniteInt(opts.hp, def.hp);
      var unit = {
        index: index,
        id: enemyId,
        name: def.name,
        kind: def.kind || 'road',
        night: def.night || 1,
        position: opts.position || def.position || 'front',
        maxHp: maxHp,
        hp: maxHp,
        armor: 0,
        alive: true,
        inPhase2: false,
        breakTarget: 0,
        breakDealt: 0,
        broken: false,
        brokenActive: false,
        beatOffset: toFiniteInt(opts.startBeat, 0),
        summonCount: 0,
        statuses: emptyStatuses(),
        cycle: def.cycle,
        second: def.second || null,
        loop_from: def.loop_from || 0,
        intent: null
      };
      return unit;
    }

    function getAliveEnemies(b) {
      var list = [];
      for (var i = 0; i < b.enemies.length; i++) {
        if (b.enemies[i].alive && b.enemies[i].hp > 0) list.push(b.enemies[i]);
      }
      return list;
    }

    function resolveTargetIndex(b, targetIdx) {
      if (typeof targetIdx === 'number' && targetIdx >= 0 && targetIdx < b.enemies.length) {
        if (b.enemies[targetIdx].alive && b.enemies[targetIdx].hp > 0) return targetIdx;
      }
      for (var i = 0; i < b.enemies.length; i++) {
        if (b.enemies[i].alive && b.enemies[i].hp > 0) return i;
      }
      return -1;
    }

    function syncLegacyEnemyFields(b) {
      var idx = resolveTargetIndex(b, 0);
      var primary = idx >= 0 ? b.enemies[idx] : b.enemies[0];
      if (primary) {
        b.enemyId = primary.id;
        b.enemyName = b.encounterName || primary.name;
        b.enemyMaxHp = primary.maxHp;
        b.enemyHp = primary.hp;
        b.enemyArmor = primary.armor;
        b.breakTarget = primary.breakTarget;
        b.breakDealt = primary.breakDealt;
        b.broken = primary.broken;
        b.brokenActive = primary.brokenActive;
      }
    }

    function createCardRuntime(b, spec) {
      b.nextCardUid++;
      return {
        uid: 'c_' + b.nextCardUid,
        id: spec.id,
        upgraded: !!spec.upgraded,
        enchant: spec.enchant || null,
        affliction: null,
        fromKept: false,
        tempCostDelta: 0
      };
    }

    function drawCards(b, count) {
      var drawn = [];
      for (var n = 0; n < count; n++) {
        if (b.hand.length >= b.maxHandSize) {
          b.handFullSkipped++;
          break;
        }
        if (b.drawPile.length === 0) {
          if (b.discardPile.length === 0) break;
          while (b.discardPile.length > 0) {
            b.drawPile.push(b.discardPile.pop());
          }
          shuffleInPlace(b, b.drawPile);
          b.reshuffleCount++;
        }
        var inst = b.drawPile.shift();
        inst.fromKept = false;
        inst.tempCostDelta = 0;
        b.hand.push(inst);
        drawn.push(inst);
      }
      return drawn;
    }

    function peekScry(b, count) {
      var n = Math.min(toFiniteInt(count, 0), b.drawPile.length);
      var out = [];
      for (var i = 0; i < n; i++) out.push(b.drawPile[i]);
      return out;
    }

    function applyScryIndices(b, count, discardIndices) {
      var n = Math.min(toFiniteInt(count, 0), b.drawPile.length);
      if (n <= 0) return { seen: [], discarded: [], kept: [] };
      var top = b.drawPile.splice(0, n);
      var discardMap = {};
      if (Array.isArray(discardIndices)) {
        for (var i = 0; i < discardIndices.length; i++) {
          var idx = discardIndices[i];
          if (typeof idx === 'number' && idx >= 0 && idx < n) discardMap[idx] = true;
        }
      }
      var kept = [];
      var discarded = [];
      for (var k = 0; k < top.length; k++) {
        if (discardMap[k]) {
          b.discardPile.push(top[k]);
          discarded.push(top[k]);
        } else {
          kept.push(top[k]);
        }
      }
      for (var j = kept.length - 1; j >= 0; j--) {
        b.drawPile.unshift(kept[j]);
      }
      return { seen: top, discarded: discarded, kept: kept };
    }

    function resolveScry(b, discardIndices) {
      if (!b.pendingScry) return null;
      var scryTask = b.pendingScry;
      b.pendingScry = null;
      var res = applyScryIndices(b, scryTask.count, discardIndices);
      var drawn = scryTask.drawAfter > 0 ? drawCards(b, scryTask.drawAfter) : [];
      return { seen: res.seen, discarded: res.discarded, kept: res.kept, drawn: drawn };
    }

    function effectiveCardCost(card, entry) {
      var cost = card.cost || 0;
      if (entry.affliction === 'ink_lock') cost += 1;
      if (entry.tempCostDelta) cost += entry.tempCostDelta;
      return Math.max(0, cost);
    }

    function addResonance(b, baseAmount) {
      var gain = Math.round(baseAmount * b.derived.resonanceEfficiencyMult);
      b.resonance = Math.min(100, b.resonance + Math.max(0, gain));
      return gain;
    }

    function checkBattleWin(b) {
      if (getAliveEnemies(b).length === 0) {
        b.result = 'win';
        return true;
      }
      return false;
    }

    function roleWeaponStyle(roleId, isAoe) {
      if (isAoe) return 'aoe_wave';
      var r = bundle.roles[roleId];
      return (r && r.weapon_style) ? r.weapon_style : 'lantern_mace';
    }

    function beginTurn(b) {
      var i, e;
      for (i = 0; i < b.enemies.length; i++) {
        e = b.enemies[i];
        if (!e.alive) continue;
        if (e.second && e.hp <= Math.floor(e.maxHp * 0.5)) e.inPhase2 = true;
        e.brokenActive = !!e.broken;
        e.broken = false;
        e.intent = computeEnemyIntent(e, b.turn);
        e.armor = e.intent.armor || 0;
        e.breakTarget = e.intent.break_at || 0;
        e.breakDealt = 0;
      }

      var baseEnergy = (bundle.rules.turn_energy || 3) + (hasBlessing(b, 'blessing_endless_wick') ? 1 : 0);
      b.energy = baseEnergy + (b.turn === 1 ? (b.perks.firstTurnEnergy || 0) : 0);
      b.block = b.nextTurnBlock || 0;
      b.nextTurnBlock = 0;
      b.openerDone = false;
      b.cardsPlayedThisTurn = 0;
      b.keptBonusReady = false;
      b.litSlot = -1;

      // 常驻能力牌回合开始光环
      var powerExtraDraw = 0;
      for (i = 0; i < b.activePowers.length; i++) {
        var pw = b.activePowers[i];
        if (pw.power_turn_block) b.block += pw.power_turn_block;
        if (pw.power_turn_vigor) b.heroStatuses.vigor += pw.power_turn_vigor;
        if (pw.power_turn_thorns) b.heroStatuses.thorns += pw.power_turn_thorns;
        if (pw.power_turn_draw) powerExtraDraw += pw.power_turn_draw;
      }

      var baseDraw = (bundle.rules.base_hand_size || 4) +
        (b.turn === 1 ? b.derived.firstTurnExtraDraw : 0) +
        (hasBlessing(b, 'blessing_pendulum_heart') ? 1 : 0) +
        powerExtraDraw;

      // 已留存手牌占在手牌前部，再补抽至目标张数（但不低于至少抽 1 张除非满手）
      var needDraw = Math.max(0, baseDraw - b.hand.length);
      if (b.turn > 1 && b.hand.length > 0 && needDraw === 0 && b.hand.length < b.maxHandSize) {
        needDraw = 1;
      }
      drawCards(b, needDraw);

      // 将上轮敌人种下的手牌灾厄（ink_lock / fog_burn）附着至未受灾厄的手牌
      while (b.pendingAfflictions.length > 0) {
        var aff = b.pendingAfflictions.shift();
        for (var h = 0; h < b.hand.length; h++) {
          if (!b.hand[h].affliction) {
            b.hand[h].affliction = aff;
            break;
          }
        }
      }

      // 兼容上一任守灯人「照亮手牌」机制（lamp_lit 灾厄）
      for (i = 0; i < b.enemies.length; i++) {
        e = b.enemies[i];
        if (e.alive && e.intent && e.intent.lit_slot && b.hand.length > 0) {
          var litIdx = Math.min(1, b.hand.length - 1);
          b.hand[litIdx].affliction = 'lamp_lit';
          b.litSlot = litIdx;
          break;
        }
      }

      syncLegacyEnemyFields(b);
    }

    function startBattle(roleId, encounterOrEnemyId, cloakBonus, tempCards, startHp, extra) {
      extra = extra || {};
      var roleKey = hasOwn.call(bundle.roles, roleId) ? roleId : 'lantern';
      var roleCfg = bundle.roles[roleKey];

      var derived = computeDerivedStats(extra.stats || null, {
        roleId: roleKey,
        includeRoleBase: !!extra.includeRoleBase,
        progression: progressionCatalog || null,
        cloakBonus: toFiniteInt(cloakBonus, 0),
        startBlock: extra.perks ? extra.perks.startBlock : 0,
        startInk: extra.perks ? extra.perks.startInk : 0,
        firstTurnEnergy: extra.perks ? extra.perks.firstTurnEnergy : 0,
        doomBonus: extra.perks ? extra.perks.doomBonus : 0,
        quizShardBonus: extra.perks ? extra.perks.quizShardBonus : 0,
        startResonanceBonus: extra.perks ? extra.perks.startResonanceBonus : 0,
        equipmentList: extra.equipmentList || null
      });

      var blessings = Array.isArray(extra.blessings) ? extra.blessings.slice() : [];
      var maxHand = (bundle.rules.max_hand_size || 7) + (blessings.indexOf('blessing_endless_wick') >= 0 ? -1 : 0);
      maxHand = Math.max(4, maxHand);

      var seedNum = (typeof extra.seed === 'number' && isFinite(extra.seed))
        ? (extra.seed >>> 0)
        : hashSeed(roleKey + '|' + encounterOrEnemyId + '|' + (startHp || 0) + '|' + (cloakBonus || 0));

      var oilsInput = Array.isArray(extra.oils) ? extra.oils : [null, null, null];
      var oils = [null, null, null];
      for (var oi = 0; oi < 3; oi++) {
        oils[oi] = (oilsInput[oi] && hasOwn.call(oilMap, oilsInput[oi])) ? oilsInput[oi] : null;
      }

      var maxHp = toFiniteInt(extra.maxHp, derived.maxHp);
      var b = {
        schemaVersion: 'foglamp.combat.v3',
        roleId: roleKey,
        partyRoles: Array.isArray(extra.partyRoles) && extra.partyRoles.length ? extra.partyRoles.slice() : ['lantern', 'painter', 'clockmaker'],
        encounterId: encounterOrEnemyId,
        encounterName: '',
        enemies: [],
        heroMaxHp: maxHp,
        heroHp: Math.min(maxHp, Math.max(1, toFiniteInt(startHp, maxHp))),
        stats: derived.stats,
        derived: derived,
        perks: derived.perks,
        heroStatuses: emptyStatuses(),
        block: 0,
        nextTurnBlock: derived.perks.startBlock || 0,
        energy: 3,
        turn: 1,
        ink: derived.perks.startInk || 0,
        cloakBonus: derived.borrowBonus,
        critChance: derived.critChance,
        disableCrit: !!extra.disableCrit,
        borrowUsed: false,
        openerDone: false,
        keptBonusReady: false,
        cardsPlayedThisTurn: 0,
        attacksPlayedTotal: 0,
        vcCooldown: 0,
        vcUsedCount: 0,
        oils: oils,
        blessings: blessings,
        activePowers: [],
        resonance: Math.min(100, 25 + (derived.perks.startResonanceBonus || 0)),
        bonusShards: 0,
        litSlot: -1,
        maxHandSize: maxHand,
        rngState: seedNum || 1337,
        nextCardUid: 0,
        reshuffleCount: 0,
        handFullSkipped: 0,
        drawPile: [],
        hand: [],
        discardPile: [],
        exhaustPile: [],
        pendingAfflictions: [],
        pendingScry: null,
        lastEvents: [],
        lastRelicPulse: [],
        log: '',
        result: ''
      };

      // 开局圣物赐福生效
      if (hasBlessing(b, 'blessing_astral_quill')) {
        b.heroStatuses.strength += 2;
        b.ink += 1;
      }
      if (hasBlessing(b, 'blessing_iron_binding')) {
        b.heroStatuses.thorns += 3;
        b.heroStatuses.dexterity += 1;
      }

      // 构建敌方编队（支持 encounter_groups 1v2/1v3 或单敌人 ID 1v1）
      var group = (bundle.encounter_groups && hasOwn.call(bundle.encounter_groups, encounterOrEnemyId))
        ? bundle.encounter_groups[encounterOrEnemyId]
        : null;
      if (group) {
        b.encounterName = group.name;
        for (var m = 0; m < group.members.length; m++) {
          var mem = group.members[m];
          b.enemies.push(spawnEnemyUnit(b, mem.enemyId, m, mem));
        }
        b.log = '遭遇【' + group.name + '】· ' + group.hint;
      } else {
        var singleId = hasOwn.call(bundle.enemies, encounterOrEnemyId) ? encounterOrEnemyId : 'ink_moth';
        var singleDef = bundle.enemies[singleId];
        b.encounterName = singleDef.name;
        b.enemies.push(spawnEnemyUnit(b, singleId, 0, {}));
        b.log = '战局开启 · ' + singleDef.hint;
      }

      // 构建真·洗牌抽牌堆
      var deckList = (Array.isArray(extra.customDeck) && extra.customDeck.length >= 4)
        ? extra.customDeck
        : roleCfg.deck;
      for (var di = 0; di < deckList.length; di++) {
        var spec = parseDeckSpec(deckList[di]);
        if (spec && hasOwn.call(cardMap, spec.id)) {
          b.drawPile.push(createCardRuntime(b, spec));
        }
      }
      if (!extra.noInitialShuffle) {
        shuffleInPlace(b, b.drawPile);
      }

      // 营地临时牌置于抽牌堆顶，保证首轮上手
      if (Array.isArray(tempCards) && tempCards.length > 0) {
        for (var ti = tempCards.length - 1; ti >= 0; ti--) {
          var tSpec = parseDeckSpec(tempCards[ti]);
          if (tSpec && hasOwn.call(cardMap, tSpec.id)) {
            b.drawPile.unshift(createCardRuntime(b, tSpec));
          }
        }
      }

      beginTurn(b);
      return b;
    }

    function evaluateTargetDamage(b, card, entry, enemy, energyAfter, borrowTriggered, inkConsumed, isThirdAttackFirstAlive) {
      var hits = card.hits || (card.damage > 0 ? 1 : 0);
      var isAtk = isAttackCard(card) && hits > 0;
      var cardDmg = (card.damage || 0) * ((card.kept_double_damage && entry.fromKept) ? 2 : 1);
      var perHitBase = isAtk ? (cardDmg + b.derived.atkBonus + (b.heroStatuses.strength || 0)) : 0;
      var firstHitExtra = 0;
      if (isAtk) {
        if (b.heroStatuses.vigor > 0) firstHitExtra += b.heroStatuses.vigor;
        if (inkConsumed) firstHitExtra += b.ink * (bundle.rules.ink_bonus || 4);
        if (borrowTriggered) firstHitExtra += b.cloakBonus;
        if (card.empty_energy_bonus && energyAfter === 0) firstHitExtra += card.empty_energy_bonus;
        if (card.kept_damage && entry.fromKept) firstHitExtra += card.kept_damage;
        if (card.add_block_to_damage) firstHitExtra += b.block;
      }

      var remArmor = enemy.armor;
      var remHp = enemy.hp;
      var totalRaw = 0;
      var totalArmorAbsorb = 0;
      var totalHpLoss = 0;
      var hitBreakdown = [];

      for (var h = 0; h < hits; h++) {
        var raw = perHitBase + (h === 0 ? firstHitExtra : 0);
        if (entry.enchant === 'corrupted') raw = Math.round(raw * 1.5);
        if (b.heroStatuses.weak > 0) raw = Math.floor(raw * 0.75);
        if (enemy.statuses.vulnerable > 0) raw = Math.floor(raw * 1.5);
        raw = Math.max(0, raw);

        var absorb = Math.min(remArmor, raw);
        var armorBroke = remArmor > 0 && (remArmor - absorb) === 0;
        remArmor -= absorb;
        var dmgToHp = Math.min(remHp, raw - absorb);
        remHp -= dmgToHp;

        totalRaw += raw;
        totalArmorAbsorb += absorb;
        totalHpLoss += dmgToHp;
        hitBreakdown.push({
          raw: raw,
          dmg: dmgToHp,
          blocked: absorb,
          armorBroke: armorBroke
        });
      }

      var doomAdd = 0;
      if (card.apply_doom) {
        var baseDoom = card.apply_doom * ((card.ink_double_doom && inkConsumed) ? 2 : 1);
        doomAdd += baseDoom + (b.perks.doomBonus || 0);
      }
      if (card.double_doom && enemy.statuses.doom > 0) {
        var doomMult = Math.max(2, card.doom_mult || 2);
        doomAdd += enemy.statuses.doom * (doomMult - 1);
      }
      if (isThirdAttackFirstAlive) doomAdd += 8 + (b.perks.doomBonus || 0);

      var projectedDoom = (enemy.statuses.doom || 0) + doomAdd;
      var willDoomExecute = remHp > 0 && projectedDoom >= remHp;
      var isLethal = remHp <= 0 || willDoomExecute;

      var breakAdd = (isAtk && enemy.breakTarget > 0)
        ? (totalHpLoss + (card.break_extra || 0) + b.derived.breakBonus)
        : 0;
      var willBreak = enemy.breakTarget > 0 && !enemy.broken && (enemy.breakDealt + breakAdd >= enemy.breakTarget);

      var appliedStatuses = {};
      var vulnAdd = (card.apply_vulnerable || 0) + (entry.enchant === 'piercing' ? 1 : 0);
      if (vulnAdd > 0) appliedStatuses.vulnerable = vulnAdd;
      if (card.apply_weak) appliedStatuses.weak = card.apply_weak;
      if (doomAdd > 0) appliedStatuses.doom = doomAdd;

      return {
        enemyIndex: enemy.index,
        enemyId: enemy.id,
        enemyName: enemy.name,
        rawDamage: totalRaw,
        armorAbsorb: totalArmorAbsorb,
        projectedHpLoss: totalHpLoss,
        projectedHpAfter: remHp,
        projectedArmorAfter: remArmor,
        willShatterArmor: enemy.armor > 0 && remArmor === 0,
        willBreak: willBreak,
        breakAdd: breakAdd,
        doomAdd: doomAdd,
        projectedDoom: projectedDoom,
        willDoomExecute: willDoomExecute,
        isLethal: isLethal,
        appliedStatuses: appliedStatuses,
        hitBreakdown: hitBreakdown
      };
    }

    function previewPlay(b, slot, targetIdx) {
      if (!b || b.result || slot < 0 || slot >= b.hand.length) return null;
      var entry = b.hand[slot];
      if (!entry) return null;
      var card = getCard(entry.id, entry.upgraded, entry.enchant);
      if (!card) return null;

      var cost = effectiveCardCost(card, entry);
      var canAfford = b.energy >= cost;
      var isAtk = isAttackCard(card);
      var isGrd = isGuardCard(card);
      var inkConsumed = isAtk && b.ink > 0;
      var energyGain = (card.energy_gain || 0) + ((card.ink_refund && inkConsumed) ? card.ink_refund : 0);
      var energyAfter = canAfford ? (b.energy - cost + energyGain) : b.energy;

      var borrowTriggered = b.cloakBonus > 0 && !b.borrowUsed && b.openerDone && isAtk;

      var gainBlock = 0;
      var hasBaseBlock = (card.block || 0) > 0 || (card.kept_block && entry.fromKept) || (card.echo_block && (b.keptBonusReady || entry.fromKept));
      if (hasBaseBlock || isGrd) {
        gainBlock = (card.block || 0);
        if (card.kept_block && entry.fromKept) gainBlock += card.kept_block;
        if (card.echo_block && (b.keptBonusReady || entry.fromKept)) gainBlock += card.echo_block;
        if (gainBlock > 0) {
          gainBlock += b.derived.defBonus + (b.heroStatuses.dexterity || 0);
        }
      }
      if (entry.enchant === 'hardened') gainBlock += 4;
      gainBlock = Math.max(0, gainBlock);

      var targetMode = card.target || (isAtk ? 'enemy' : 'self');
      var resolvedIdx = -1;
      var targetUnits = [];
      if (targetMode === 'all_enemies') {
        targetUnits = getAliveEnemies(b);
      } else if (targetMode === 'enemy') {
        resolvedIdx = resolveTargetIndex(b, targetIdx);
        if (resolvedIdx >= 0) targetUnits = [b.enemies[resolvedIdx]];
      }

      var willTriggerQuillDoom = isAtk && hasBlessing(b, 'blessing_astral_quill') && ((b.attacksPlayedTotal + 1) % 3 === 0);
      var firstAliveIdx = resolveTargetIndex(b, 0);

      var targets = [];
      var totalHpLoss = 0;
      var totalArmorAbsorb = 0;
      var anyShatter = false;
      var anyBreak = false;
      var anyLethal = false;
      var lethalCount = 0;

      for (var t = 0; t < targetUnits.length; t++) {
        var unit = targetUnits[t];
        var thirdHere = willTriggerQuillDoom && (targetMode === 'all_enemies' ? (unit.index === firstAliveIdx) : (t === 0));
        var proj = evaluateTargetDamage(b, card, entry, unit, energyAfter, borrowTriggered, inkConsumed, thirdHere);
        targets.push(proj);
        totalHpLoss += proj.projectedHpLoss;
        totalArmorAbsorb += proj.armorAbsorb;
        if (proj.willShatterArmor) anyShatter = true;
        if (proj.willBreak) anyBreak = true;
        if (proj.isLethal) {
          anyLethal = true;
          lethalCount++;
        }
      }

      var aliveCount = getAliveEnemies(b).length;
      var drawCount = (card.draw || 0) + (entry.enchant === 'swift' ? 1 : 0);
      var scryCount = card.scry || 0;
      var selfDamage = entry.enchant === 'corrupted' ? 2 : 0;

      return {
        card: card,
        entry: entry,
        slot: slot,
        canAfford: canAfford,
        effectiveCost: cost,
        energyAfter: energyAfter,
        targetMode: targetMode,
        targetIndex: targetMode === 'all_enemies' ? -1 : resolvedIdx,
        targets: targets,
        // 兼容与直出汇总字段
        hpDmg: totalHpLoss,
        projectedHpLoss: totalHpLoss,
        armorAbsorb: totalArmorAbsorb,
        willShatterArmor: anyShatter,
        willBreak: anyBreak,
        isLethal: anyLethal,
        allLethal: aliveCount > 0 && lethalCount >= aliveCount,
        gainBlock: gainBlock,
        energyGain: energyGain,
        drawCount: drawCount,
        scryCount: scryCount,
        selfDamage: selfDamage,
        borrowTriggered: borrowTriggered,
        inkConsumed: inkConsumed,
        addInk: card.mark || 0,
        exhausts: !!card.exhaust,
        isPower: card.type === 'power',
        enchant: entry.enchant,
        affliction: entry.affliction,
        critChance: isAtk ? b.critChance : 0,
        isLitSlot: entry.affliction === 'lamp_lit'
      };
    }

    function playCard(b, slot, targetIdx, opts) {
      opts = opts || {};
      if (!b || b.result) return null;
      var pv = previewPlay(b, slot, targetIdx);
      if (!pv || !pv.canAfford) return null;

      var card = pv.card;
      var entry = pv.entry;
      var isAtk = isAttackCard(card);
      var isGrd = isGuardCard(card);
      var events = [];

      events.push({
        type: 'card_cast',
        actor: 'hero',
        targetIndex: pv.targetIndex,
        weaponStyle: roleWeaponStyle(b.roleId, pv.targetMode === 'all_enemies'),
        hits: [],
        hitstopMs: 35,
        impactFrame: false
      });

      b.energy = pv.energyAfter;
      b.cardsPlayedThisTurn++;
      if (isAtk) b.attacksPlayedTotal++;

      if (pv.gainBlock > 0) {
        b.block += pv.gainBlock;
        events.push({
          type: 'guard_up',
          actor: 'hero',
          targetIndex: -1,
          weaponStyle: roleWeaponStyle(b.roleId, false),
          hits: [{ dmg: 0, blocked: pv.gainBlock, crit: false, armorBroke: false }],
          hitstopMs: 35,
          impactFrame: false
        });
      }

      // 自身增益词条
      if (card.gain_strength) b.heroStatuses.strength += card.gain_strength;
      if (card.gain_dexterity) b.heroStatuses.dexterity += card.gain_dexterity;
      if (card.gain_thorns) b.heroStatuses.thorns += card.gain_thorns;

      // 消耗活力/墨痕/借光
      if (pv.borrowTriggered) b.borrowUsed = true;
      if (pv.inkConsumed) b.ink = 0;
      if (isAtk && b.heroStatuses.vigor > 0) b.heroStatuses.vigor = 0;
      if (card.gain_vigor) b.heroStatuses.vigor += card.gain_vigor;
      if (pv.addInk) b.ink += pv.addInk;

      // 职业借光起手判定 & 留存能力触发
      var retainDrawBonus = 0;
      if (entry.fromKept) {
        for (var pki = 0; pki < b.activePowers.length; pki++) {
          if (b.activePowers[pki].power_retain_vigor) b.heroStatuses.vigor += b.activePowers[pki].power_retain_vigor;
          if (b.activePowers[pki].power_retain_draw) retainDrawBonus += b.activePowers[pki].power_retain_draw;
        }
      }
      if (b.roleId === 'lantern' && isGrd) b.openerDone = true;
      if (b.roleId === 'painter' && (card.id === 'precise_strike' || card.id === 'eighth_pier_scroll')) b.openerDone = true;
      if (b.roleId === 'clockmaker' && entry.fromKept) {
        b.openerDone = true;
        b.keptBonusReady = true;
      }

      // 结算对每个目标的伤害、暴击、破甲、破势与减益
      var anyCrit = false;
      var anyBreak = false;
      var totalFinalDmg = 0;
      var killCount = 0;
      var wStyle = roleWeaponStyle(b.roleId, pv.targetMode === 'all_enemies');
      var critRoll = isAtk && !b.disableCrit && b.critChance > 0 && (nextRand(b) * 100 < b.critChance);

      for (var t = 0; t < pv.targets.length; t++) {
        var tp = pv.targets[t];
        var enemy = b.enemies[tp.enemyIndex];
        if (!enemy || !enemy.alive) continue;

        var hitEvents = [];
        var targetTotalDmg = 0;
        var targetArmorBroke = false;

        for (var h = 0; h < tp.hitBreakdown.length; h++) {
          var hb = tp.hitBreakdown[h];
          var raw = hb.raw;
          var isCrit = critRoll && raw > 0;
          if (isCrit) {
            raw = Math.round(raw * b.derived.critDamageMult);
            anyCrit = true;
          }
          var absorb = Math.min(enemy.armor, raw);
          var brokeArmorNow = enemy.armor > 0 && (enemy.armor - absorb) === 0;
          enemy.armor -= absorb;
          if (brokeArmorNow) targetArmorBroke = true;

          var hpLoss = Math.min(enemy.hp, raw - absorb);
          enemy.hp -= hpLoss;
          targetTotalDmg += hpLoss;
          totalFinalDmg += hpLoss;

          hitEvents.push({
            dmg: hpLoss,
            blocked: absorb,
            crit: isCrit,
            armorBroke: brokeArmorNow
          });
        }

        if (hitEvents.length > 0) {
          var heavy = targetTotalDmg >= 12 || targetArmorBroke;
          events.push({
            type: 'attack_hit',
            actor: 'hero',
            targetIndex: enemy.index,
            weaponStyle: wStyle,
            hits: hitEvents,
            hitstopMs: (anyCrit || enemy.hp <= 0) ? 95 : (heavy ? 65 : 35),
            impactFrame: !!(anyCrit || enemy.hp <= 0)
          });
        }

        if (targetArmorBroke) {
          events.push({
            type: 'armor_shatter',
            actor: 'hero',
            targetIndex: enemy.index,
            weaponStyle: wStyle,
            hits: [],
            hitstopMs: 65,
            impactFrame: false
          });
        }

        // 施加减益与终焉墨印
        if (tp.appliedStatuses.vulnerable) enemy.statuses.vulnerable += tp.appliedStatuses.vulnerable;
        if (tp.appliedStatuses.weak) enemy.statuses.weak += tp.appliedStatuses.weak;
        if (tp.doomAdd > 0) enemy.statuses.doom += tp.doomAdd;

        // 破势累计
        if (isAtk && enemy.breakTarget > 0 && !enemy.broken) {
          enemy.breakDealt += targetTotalDmg + (card.break_extra || 0) + b.derived.breakBonus;
          if (enemy.breakDealt >= enemy.breakTarget) {
            enemy.broken = true;
            anyBreak = true;
            events.push({
              type: 'break_stun',
              actor: 'hero',
              targetIndex: enemy.index,
              weaponStyle: wStyle,
              hits: [],
              hitstopMs: 95,
              impactFrame: true
            });
          }
        }

        if (enemy.hp <= 0) {
          enemy.hp = 0;
          enemy.alive = false;
          killCount++;
          if (entry.enchant === 'gilded') b.bonusShards += 25;
        }
      }

      // 若非攻击/自身牌附魔了洞穿（piercing），同样对目标/首位存活敌人施加 1 层易伤
      if (pv.targets.length === 0 && entry.enchant === 'piercing') {
        var pIdx = resolveTargetIndex(b, targetIdx);
        if (pIdx >= 0 && b.enemies[pIdx].alive) {
          b.enemies[pIdx].statuses.vulnerable += 1;
        }
      }

      // 鎏金公簿圣物触发（暴击或破势）
      if ((anyCrit || anyBreak) && hasBlessing(b, 'blessing_gilded_ledger')) {
        b.heroHp = Math.min(b.heroMaxHp, b.heroHp + 4);
        addResonance(b, 20);
        b.bonusShards += 15;
      }

      // 狂热附魔自损生命
      if (pv.selfDamage > 0) {
        b.heroHp = Math.max(0, b.heroHp - pv.selfDamage);
      }

      // 将打出的牌从手牌移至 能力区 / 消耗堆 / 弃牌堆
      b.hand.splice(slot, 1);
      entry.affliction = null;
      entry.fromKept = false;
      entry.tempCostDelta = 0;

      if (card.type === 'power') {
        b.activePowers.push({
          id: card.id,
          name: card.name,
          upgraded: card.upgraded,
          power_turn_block: card.power_turn_block || 0,
          power_turn_vigor: card.power_turn_vigor || 0,
          power_turn_thorns: card.power_turn_thorns || 0,
          power_turn_draw: card.power_turn_draw || 0,
          power_retain_vigor: card.power_retain_vigor || 0,
          power_retain_draw: card.power_retain_draw || 0
        });
      } else if (card.exhaust) {
        b.exhaustPile.push(entry);
      } else {
        b.discardPile.push(entry);
      }

      // 更新灯位索引
      b.litSlot = -1;
      for (var li = 0; li < b.hand.length; li++) {
        if (b.hand[li].affliction === 'lamp_lit') { b.litSlot = li; break; }
      }

      // 共鸣充能（受速度效率与共鸣附魔加成）
      var baseRes = 18 + (anyCrit ? 10 : 0) + (anyBreak ? 14 : 0) + (card.rarity === 'legendary' ? 10 : 0) + (entry.enchant === 'resonant' ? 12 : 0);
      addResonance(b, baseRes);

      // 观星（Scry）与过牌（Draw）
      var totalDrawNow = pv.drawCount + retainDrawBonus;
      var scryResult = null;
      var drawnCards = [];
      if (pv.scryCount > 0) {
        if (opts.interactiveScry) {
          b.pendingScry = {
            count: pv.scryCount,
            drawAfter: totalDrawNow,
            cards: peekScry(b, pv.scryCount)
          };
        } else {
          scryResult = applyScryIndices(b, pv.scryCount, opts.scryDiscardIndices || []);
          if (totalDrawNow > 0) drawnCards = drawCards(b, totalDrawNow);
        }
      } else if (totalDrawNow > 0) {
        drawnCards = drawCards(b, totalDrawNow);
      }

      if (checkBattleWin(b)) {
        if (b.heroHp <= 0) b.heroHp = 1;
        b.log = '击败了 ' + b.encounterName + '！';
      } else if (b.heroHp <= 0) {
        b.result = 'lose';
        b.log = '狂热反噬耗尽了灯火……';
      } else {
        b.log = '打出「' + card.name + '」' + (totalFinalDmg > 0 ? ('：造成 ' + totalFinalDmg + ' 伤害') : '') + (pv.gainBlock > 0 ? (' · 护盾 +' + pv.gainBlock) : '') + (anyCrit ? ' · ★暴击' : '') + (anyBreak ? ' · ⚡破势' : '');
      }

      syncLegacyEnemyFields(b);
      b.lastEvents = events;
      return {
        pv: pv,
        crit: anyCrit,
        broke: anyBreak,
        finalDmg: totalFinalDmg,
        killCount: killCount,
        drawn: drawnCards,
        scryResult: scryResult,
        events: events
      };
    }

    // 《另一个伊甸》同伴换阵战吼（Valor Chant）
    function swapCompanionVC(b, newRoleId) {
      if (!b || b.result) return null;
      if (!hasOwn.call(bundle.roles, newRoleId) || newRoleId === b.roleId) return null;
      if (b.partyRoles.indexOf(newRoleId) < 0) return null;
      if (b.vcCooldown > 0) return null;

      var prevRole = b.roleId;
      b.roleId = newRoleId;
      b.openerDone = false;
      b.vcUsedCount++;
      b.vcCooldown = hasBlessing(b, 'blessing_echo_lantern') ? 1 : (bundle.rules.vc_cooldown || 2);

      var roleCfg = bundle.roles[newRoleId];
      var vc = roleCfg.valor_chant;
      var events = [{
        type: 'vc_swap',
        actor: 'companion',
        targetIndex: -1,
        weaponStyle: roleCfg.weapon_style || 'aoe_wave',
        hits: [],
        hitstopMs: 65,
        impactFrame: true,
        fromRole: prevRole,
        toRole: newRoleId,
        vcName: vc.name
      }];

      var drawn = [];
      if (vc.block) {
        var vcBlock = vc.block + (vc.def_scale ? b.derived.defBonus * vc.def_scale : 0);
        b.block += vcBlock;
        events.push({
          type: 'guard_up',
          actor: 'companion',
          targetIndex: -1,
          weaponStyle: roleCfg.weapon_style,
          hits: [{ dmg: 0, blocked: vcBlock, crit: false, armorBroke: false }],
          hitstopMs: 35,
          impactFrame: false
        });
      }
      if (vc.thorns) b.heroStatuses.thorns += vc.thorns;
      if (vc.cleanse_weak) b.heroStatuses.weak = 0;
      if (vc.cleanse_fog_burn) {
        for (var h = 0; h < b.hand.length; h++) {
          if (b.hand[h].affliction === 'fog_burn') b.hand[h].affliction = null;
        }
      }

      if (vc.all_vulnerable || vc.all_doom) {
        var alive = getAliveEnemies(b);
        for (var i = 0; i < alive.length; i++) {
          if (vc.all_vulnerable) alive[i].statuses.vulnerable += vc.all_vulnerable;
          if (vc.all_doom) alive[i].statuses.doom += vc.all_doom + (b.perks.doomBonus || 0);
        }
      }
      if (vc.gain_ink) b.ink += vc.gain_ink;
      if (vc.gain_vigor) b.heroStatuses.vigor += vc.gain_vigor;
      if (vc.draw) drawn = drawn.concat(drawCards(b, vc.draw));
      if (vc.discount_retained) {
        for (var r = 0; r < b.hand.length; r++) {
          var rc = getCard(b.hand[r].id, b.hand[r].upgraded, b.hand[r].enchant);
          if (b.hand[r].fromKept || (rc && rc.retain)) {
            b.hand[r].tempCostDelta -= vc.discount_retained;
          }
        }
      }

      // 回响提灯圣物额外收益
      if (hasBlessing(b, 'blessing_echo_lantern')) {
        b.energy += 1;
        drawn = drawn.concat(drawCards(b, 1));
      }

      b.log = '★ 换阵战吼【' + vc.name + '】：' + roleCfg.name + '切入前排！';
      b.lastEvents = events;
      syncLegacyEnemyFields(b);
      return {
        fromRole: prevRole,
        toRole: newRoleId,
        vc: vc,
        drawn: drawn,
        events: events
      };
    }

    // 3 槽雾灯灵油使用（零费战术消耗品）
    function useOil(b, oilSlot, targetIdx) {
      if (!b || b.result) return null;
      if (oilSlot < 0 || oilSlot >= 3 || !b.oils[oilSlot]) return null;
      var oilId = b.oils[oilSlot];
      var oil = oilMap[oilId];
      if (!oil) return null;

      var resolvedIdx = oil.target === 'enemy' ? resolveTargetIndex(b, targetIdx) : -1;
      if (oil.target === 'enemy' && resolvedIdx < 0) return null;

      b.oils[oilSlot] = null;
      var events = [{
        type: 'potion_use',
        actor: 'hero',
        targetIndex: resolvedIdx,
        weaponStyle: 'aoe_wave',
        hits: [],
        hitstopMs: 35,
        impactFrame: false,
        oilId: oilId,
        oilName: oil.name
      }];

      var drawn = [];
      if (oil.energy_gain) b.energy += oil.energy_gain;
      if (oil.draw) drawn = drawCards(b, oil.draw);
      if (oil.block) {
        var blk = oil.block + (oil.def_scale ? b.derived.defBonus * oil.def_scale : 0);
        b.block += blk;
        events.push({
          type: 'guard_up',
          actor: 'hero',
          targetIndex: -1,
          weaponStyle: 'lantern_mace',
          hits: [{ dmg: 0, blocked: blk, crit: false, armorBroke: false }],
          hitstopMs: 35,
          impactFrame: false
        });
      }
      if (oil.cleanse_debuffs) {
        b.heroStatuses.weak = 0;
        b.heroStatuses.vulnerable = 0;
      }
      if (oil.gain_strength) b.heroStatuses.strength += oil.gain_strength;
      if (oil.gain_vigor) b.heroStatuses.vigor += oil.gain_vigor;
      if (oil.heal) b.heroHp = Math.min(b.heroMaxHp, b.heroHp + oil.heal);

      var dmgDealt = 0;
      if (oil.target === 'enemy' && resolvedIdx >= 0) {
        var foe = b.enemies[resolvedIdx];
        if (oil.pierce_damage) {
          dmgDealt = Math.min(foe.hp, oil.pierce_damage);
          foe.hp -= dmgDealt;
          events.push({
            type: 'attack_hit',
            actor: 'hero',
            targetIndex: foe.index,
            weaponStyle: 'ink_slash',
            hits: [{ dmg: dmgDealt, blocked: 0, crit: false, armorBroke: false }],
            hitstopMs: foe.hp <= 0 ? 95 : 65,
            impactFrame: foe.hp <= 0
          });
        }
        if (oil.apply_doom) foe.statuses.doom += oil.apply_doom + (b.perks.doomBonus || 0);
        if (oil.apply_vulnerable) foe.statuses.vulnerable += oil.apply_vulnerable;
        if (foe.hp <= 0) {
          foe.hp = 0;
          foe.alive = false;
        }
      }

      if (checkBattleWin(b)) {
        b.log = '使用【' + oil.name + '】终结了战局！';
      } else {
        b.log = '使用【' + oil.name + '】：' + oil.desc;
      }

      syncLegacyEnemyFields(b);
      b.lastEvents = events;
      return { oil: oil, targetIndex: resolvedIdx, dmgDealt: dmgDealt, drawn: drawn, events: events };
    }

    // 100% 雾灯共鸣终结技【雾灯照彻】（支持多敌人全体打击与全体破势）
    function triggerResonance(b) {
      if (!b || b.result || b.resonance < 100) return null;
      b.resonance = 0;
      var rawDmg = 14 + b.derived.ultimateDmgBonus + b.cloakBonus;
      var gainBlock = 8 + b.derived.ultimateBlockBonus;
      b.block += gainBlock;
      b.energy += 1;

      var events = [];
      var alive = getAliveEnemies(b);
      var totalDmg = 0;
      var brokeAny = false;
      var hitSummaries = [];

      for (var i = 0; i < alive.length; i++) {
        var e = alive[i];
        var dmg = e.statuses.vulnerable > 0 ? Math.floor(rawDmg * 1.5) : rawDmg;
        var absorb = Math.min(e.armor, dmg);
        var armorBroke = e.armor > 0 && (e.armor - absorb) === 0;
        e.armor -= absorb;
        var hpLoss = Math.min(e.hp, dmg - absorb);
        e.hp -= hpLoss;
        totalDmg += hpLoss;
        hitSummaries.push({ dmg: hpLoss, blocked: absorb, crit: false, armorBroke: armorBroke });

        if (e.breakTarget > 0 && !e.broken) {
          e.breakDealt = e.breakTarget;
          e.broken = true;
          brokeAny = true;
        }
        if (e.hp <= 0) {
          e.hp = 0;
          e.alive = false;
        }
      }

      events.push({
        type: 'resonance_burst',
        actor: 'hero',
        targetIndex: -1,
        weaponStyle: 'aoe_wave',
        hits: hitSummaries,
        hitstopMs: 95,
        impactFrame: true
      });

      if (checkBattleWin(b)) {
        b.log = '★ 雾灯照彻终结了 ' + b.encounterName + '！';
      } else {
        b.log = '★ 释放【雾灯照彻】：全体造成 ' + totalDmg + ' 伤害 · 护盾 +' + gainBlock + ' · 能量 +1' + (brokeAny ? ' · ⚡全体破势！' : '');
      }
      syncLegacyEnemyFields(b);
      b.lastEvents = events;
      return { finalDmg: totalDmg, gainBlock: gainBlock, broke: brokeAny, events: events };
    }

    // 回合结束：手牌留存/灾厄结算 → 多敌人依次行动 + 荆棘反伤 → 终焉墨印（Doom）无视护甲斩杀 → 下一回合
    function endTurn(b, keepSlot) {
      if (!b || b.result) return null;
      b.pendingScry = null;
      var events = [];
      var keptLamp = false;
      var fogBurnTotal = 0;
      var canKeepAny = b.roleId === 'clockmaker' || hasBlessing(b, 'blessing_pendulum_heart');
      var validKeepIdx = (canKeepAny && typeof keepSlot === 'number' && keepSlot >= 0 && keepSlot < b.hand.length) ? keepSlot : -1;

      var retained = [];
      for (var h = 0; h < b.hand.length; h++) {
        var inst = b.hand[h];
        var card = getCard(inst.id, inst.upgraded, inst.enchant);

        if (inst.affliction === 'fog_burn') {
          var burnBlocked = Math.min(b.block, 3);
          b.block -= burnBlocked;
          var burnHp = 3 - burnBlocked;
          if (burnHp > 0) {
            b.heroHp = Math.max(0, b.heroHp - burnHp);
            fogBurnTotal += burnHp;
          }
          events.push({
            type: 'attack_hit',
            actor: 'enemy_0',
            targetIndex: -1,
            weaponStyle: 'heavy_crush',
            hits: [{ dmg: burnHp, blocked: burnBlocked, crit: false, armorBroke: false }],
            hitstopMs: 35,
            impactFrame: false
          });
        }

        var isLampLit = inst.affliction === 'lamp_lit';
        if (isLampLit) {
          b.nextTurnBlock += 10;
          keptLamp = true;
        }

        var shouldRetain = isLampLit || (card && card.retain) || h === validKeepIdx;
        if (shouldRetain) {
          inst.fromKept = true;
          inst.affliction = null;
          inst.tempCostDelta = (h === validKeepIdx && b.roleId === 'clockmaker' && hasBlessing(b, 'blessing_pendulum_heart')) ? -1 : 0;
          retained.push(inst);
        } else {
          inst.affliction = null;
          inst.fromKept = false;
          inst.tempCostDelta = 0;
          b.discardPile.push(inst);
        }
      }
      b.hand = retained;

      if (b.heroHp <= 0) {
        b.result = 'lose';
        b.log = '迷雾灼烧熄灭了灯火……';
        b.lastEvents = events;
        return { totalHurt: fogBurnTotal, keptLamp: keptLamp, doomExecutions: [], events: events };
      }

      // 敌方行动与终焉墨印（Doom）处决结算
      var totalHurt = fogBurnTotal;
      var anyEnemyAttacked = false;
      var doomExecutions = [];
      var enemyCountAtTurn = b.enemies.length;

      for (var ei = 0; ei < enemyCountAtTurn; ei++) {
        var foe = b.enemies[ei];
        if (!foe || !foe.alive) continue;
        var intent = foe.intent || computeEnemyIntent(foe, b.turn);

        // 破甲削盾（受防御属性破甲抗性减免）
        if (intent.shred > 0 && b.block > 0) {
          var effShred = Math.max(0, intent.shred - b.derived.shredResist);
          b.block = Math.max(0, b.block - effShred);
        }

        var hits = intent.hits || [];
        var enemyHitList = [];
        for (var hi = 0; hi < hits.length; hi++) {
          if (!foe.alive || b.heroHp <= 0) break;
          anyEnemyAttacked = true;
          var raw = Math.max(0, hits[hi] + (foe.statuses.strength || 0));
          if (foe.statuses.weak > 0) raw = Math.floor(raw * 0.75);
          if (b.heroStatuses.vulnerable > 0) raw = Math.floor(raw * 1.5);

          var blocked = Math.min(b.block, raw);
          b.block -= blocked;
          var rem = raw - blocked;
          if (rem > 0) {
            b.heroHp = Math.max(0, b.heroHp - rem);
            totalHurt += rem;
          }
          enemyHitList.push({ dmg: rem, blocked: blocked, crit: false, armorBroke: false });

          // 荆棘反伤
          if (b.heroStatuses.thorns > 0 && foe.alive) {
            var thDmg = b.heroStatuses.thorns;
            var thAbsorb = Math.min(foe.armor, thDmg);
            foe.armor -= thAbsorb;
            var thHp = Math.min(foe.hp, thDmg - thAbsorb);
            foe.hp -= thHp;
            events.push({
              type: 'attack_hit',
              actor: 'hero',
              targetIndex: foe.index,
              weaponStyle: 'lantern_mace',
              hits: [{ dmg: thHp, blocked: thAbsorb, crit: false, armorBroke: false }],
              hitstopMs: 35,
              impactFrame: false
            });
            if (foe.hp <= 0) {
              foe.hp = 0;
              foe.alive = false;
            }
          }
        }

        if (enemyHitList.length > 0) {
          events.push({
            type: 'attack_hit',
            actor: 'enemy_' + foe.index,
            targetIndex: -1,
            weaponStyle: 'heavy_crush',
            hits: enemyHitList,
            hitstopMs: totalHurt >= 10 ? 65 : 35,
            impactFrame: false
          });
        }

        if (b.heroHp <= 0) {
          b.result = 'lose';
          b.log = '灯火暂时暗下……喘口气即可重新再战。';
          b.lastEvents = events;
          syncLegacyEnemyFields(b);
          return { totalHurt: totalHurt, keptLamp: keptLamp, doomExecutions: doomExecutions, events: events };
        }

        if (foe.alive) {
          if (intent.apply_weak) b.heroStatuses.weak += intent.apply_weak;
          if (intent.apply_vulnerable) b.heroStatuses.vulnerable += intent.apply_vulnerable;
          if (intent.afflict) b.pendingAfflictions.push(intent.afflict);
          if (intent.ally_armor) {
            var alliesA = getAliveEnemies(b);
            for (var aa = 0; aa < alliesA.length; aa++) alliesA[aa].armor += intent.ally_armor;
          }
          if (intent.ally_strength) {
            var alliesS = getAliveEnemies(b);
            for (var as = 0; as < alliesS.length; as++) alliesS[as].statuses.strength += intent.ally_strength;
          }
          if (intent.summon && b.enemies.length < 3 && foe.summonCount < 1) {
            foe.summonCount++;
            var summoned = spawnEnemyUnit(b, intent.summon, b.enemies.length, { position: 'back' });
            summoned.intent = computeEnemyIntent(summoned, b.turn + 1);
            b.enemies.push(summoned);
          }

          // 《杀戮尖塔 2》终焉墨印（Doom）：敌方回合末若 hp <= doom，无视护甲直接处决斩杀！
          if (foe.statuses.doom > 0 && foe.hp <= foe.statuses.doom) {
            var execHp = foe.hp;
            foe.hp = 0;
            foe.alive = false;
            doomExecutions.push({ enemyIndex: foe.index, enemyId: foe.id, enemyName: foe.name, executedHp: execHp, doom: foe.statuses.doom });
            events.push({
              type: 'doom_execute',
              actor: 'hero',
              targetIndex: foe.index,
              weaponStyle: 'ink_slash',
              hits: [{ dmg: execHp, blocked: 0, crit: false, armorBroke: false }],
              hitstopMs: 95,
              impactFrame: true
            });
          }

          if (foe.alive) {
            if (foe.statuses.weak > 0) foe.statuses.weak--;
            if (foe.statuses.vulnerable > 0) foe.statuses.vulnerable--;
          }
        }
      }

      if (checkBattleWin(b)) {
        b.log = doomExecutions.length > 0
          ? ('☠ 终焉墨印爆发！处决了 ' + doomExecutions[0].enemyName + '，赢得胜利！')
          : ('击败了 ' + b.encounterName + '！');
        b.lastEvents = events;
        syncLegacyEnemyFields(b);
        return { totalHurt: totalHurt, keptLamp: keptLamp, doomExecutions: doomExecutions, events: events };
      }

      // 铁脊装帧圣物保留部分未消耗护盾
      if (hasBlessing(b, 'blessing_iron_binding') && b.block > 0) {
        b.nextTurnBlock += Math.min(10, b.block);
      }

      if (b.heroStatuses.weak > 0) b.heroStatuses.weak--;
      if (b.heroStatuses.vulnerable > 0) b.heroStatuses.vulnerable--;
      if (b.vcCooldown > 0) b.vcCooldown--;
      if (anyEnemyAttacked) addResonance(b, 14);

      b.turn++;
      beginTurn(b);
      b.log = '第 ' + b.turn + ' 回合' + (totalHurt > 0 ? (' · 上轮受伤 ' + totalHurt) : ' · 上轮无伤') + (keptLamp ? ' · 留灯庇佑 +10 盾' : '') + (doomExecutions.length > 0 ? (' · ☠终焉斩杀 ' + doomExecutions.length + ' 敌') : '');
      b.lastEvents = events;
      return { totalHurt: totalHurt, keptLamp: keptLamp, doomExecutions: doomExecutions, events: events };
    }

    // Boss 战后三选一古籍圣物抽选
    function offerAncientBlessings(seed, ownedIds) {
      var owned = Array.isArray(ownedIds) ? ownedIds : [];
      var pool = [];
      for (var i = 0; i < blessingsList.length; i++) {
        if (owned.indexOf(blessingsList[i].id) < 0) pool.push(blessingsList[i]);
      }
      var rngBox = { rngState: (typeof seed === 'number' && isFinite(seed)) ? (seed >>> 0) : 7789 };
      shuffleInPlace(rngBox, pool);
      return pool.slice(0, 3);
    }

    function applyAncientBlessing(saveOrRun, blessingId) {
      if (!saveOrRun || !hasOwn.call(blessingMap, blessingId)) return false;
      if (!Array.isArray(saveOrRun.ancientBlessings)) saveOrRun.ancientBlessings = [];
      if (saveOrRun.ancientBlessings.indexOf(blessingId) >= 0) return false;
      saveOrRun.ancientBlessings.push(blessingId);
      return true;
    }

    return {
      schemaVersion: 'foglamp.combat.v3',
      migrateSaveStats: migrateSaveStats,
      migrateSaveData: migrateSaveData,
      computeDerivedStats: computeDerivedStats,
      getCard: getCard,
      getAllCards: getAllCards,
      upgradeCardInstance: upgradeCardInstance,
      enchantCardInstance: enchantCardInstance,
      getEnemy: function (id) { return bundle.enemies[id] || null; },
      getEncounterGroup: function (id) { return (bundle.encounter_groups && bundle.encounter_groups[id]) || null; },
      getOil: function (id) { return oilMap[id] || null; },
      getEnchantment: function (id) { return enchantMap[id] || null; },
      getBlessing: function (id) { return blessingMap[id] || null; },
      offerAncientBlessings: offerAncientBlessings,
      applyAncientBlessing: applyAncientBlessing,
      startBattle: startBattle,
      previewPlay: previewPlay,
      playCard: playCard,
      resolveScry: resolveScry,
      swapCompanionVC: swapCompanionVC,
      useOil: useOil,
      triggerResonance: triggerResonance,
      endTurn: endTurn,
      drawCards: drawCards,
      getAliveEnemies: getAliveEnemies
    };
  }

  var api = {
    createCombatEngineV3: createCombatEngineV3,
    migrateSaveStats: migrateSaveStats,
    migrateSaveData: migrateSaveData,
    computeDerivedStats: computeDerivedStats
  };

  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  } else {
    root.createCombatEngineV3 = createCombatEngineV3;
    root.migrateSaveStats = migrateSaveStats;
    root.migrateSaveData = migrateSaveData;
    root.computeDerivedStats = computeDerivedStats;
  }
})(typeof window !== 'undefined' ? window : (typeof global !== 'undefined' ? global : this));
