// 《雾灯图书馆》三职业 30 牌（含抽卡精良/史诗/传说）× 6 敌人 × 5 维属性与 4 槽装备战斗引擎
function createCombatEngine(combatBundle, night3Boss, progCatalog) {
  var cardMap = {};
  for (var i = 0; i < combatBundle.cards.length; i++) {
    var bc = combatBundle.cards[i];
    bc.rarity = bc.rarity || 'common';
    cardMap[bc.id] = bc;
  }
  if (progCatalog && progCatalog.gacha_cards) {
    for (var gi = 0; gi < progCatalog.gacha_cards.length; gi++) {
      cardMap[progCatalog.gacha_cards[gi].id] = progCatalog.gacha_cards[gi];
    }
  }

  var enemies = {};
  var ek = Object.keys(combatBundle.enemies);
  for (var j = 0; j < ek.length; j++) enemies[ek[j]] = combatBundle.enemies[ek[j]];

  enemies.former_keeper = {
    name: night3Boss.name || '上一任守灯人',
    night: 3,
    kind: 'secret_boss',
    hp: night3Boss.max_hp || 72,
    loop_from: 0,
    hint: '每逢第 3 回合照亮一张手牌：不打出并留到回合结束，下轮获得 10 点护盾。',
    cycle: [
      { name: '旧灯引路', hits: [9], armor: 4 },
      { name: '移灯照位（下轮亮牌）', hits: [7], armor: 6, telegraph_lamp: true },
      { name: '借来的灯 · 重叩', hits: [14], lit_slot: true }
    ]
  };

  function getCard(id) { return cardMap[id]; }
  function getAllCards() {
    var out = [], ks = Object.keys(cardMap);
    for (var i = 0; i < ks.length; i++) out.push(cardMap[ks[i]]);
    return out;
  }
  function getEnemy(id) { return enemies[id] || enemies.ink_moth; }

  function nextIntent(b) {
    var en = getEnemy(b.enemyId);
    var cycle = (b.inPhase2 && en.second) ? en.second : en.cycle;
    var idx = b.turn - 1;
    if (idx >= cycle.length) {
      var loopLen = Math.max(1, cycle.length - (en.loop_from || 0));
      idx = (en.loop_from || 0) + ((idx - (en.loop_from || 0)) % loopLen);
    }
    var base = cycle[idx];
    if (b.brokenActive && base.broken) return base.broken;
    return base;
  }

  // opts: { roleId, enemyId, cloakBonus, tempCards, customDeck, startHp, maxHp, stats, perks }
  function startBattle(roleId, enemyId, cloakBonus, tempCards, startHp, extra) {
    extra = extra || {};
    var stats = extra.stats || { lumen: 0, ward: 0, insight: 0, vitality: 0, fortune: 0 };
    var perks = extra.perks || { startBlock: 0, startInk: 0, firstTurnEnergy: 0 };
    var roleCfg = combatBundle.roles[roleId] || combatBundle.roles.lantern;
    var deck = (extra.customDeck && extra.customDeck.length >= 6) ? extra.customDeck.slice() : roleCfg.deck.slice();
    if (tempCards && tempCards.length) {
      for (var i = 0; i < tempCards.length; i++) {
        if (cardMap[tempCards[i]]) deck.unshift(tempCards[i]);
      }
    }
    var en = getEnemy(enemyId);
    var maxHp = extra.maxHp || (40 + (stats.vitality || 0) * 5);
    var b = {
      roleId: roleId,
      enemyId: enemyId,
      enemyName: en.name,
      enemyMaxHp: en.hp,
      enemyHp: en.hp,
      enemyArmor: 0,
      heroMaxHp: maxHp,
      heroHp: Math.min(maxHp, Math.max(1, startHp || maxHp)),
      stats: stats,
      perks: perks,
      block: 0,
      nextTurnBlock: perks.startBlock || 0,
      energy: 3,
      turn: 1,
      ink: perks.startInk || 0,
      cloakBonus: (cloakBonus || 0) + (stats.fortune || 0),
      critChance: Math.min(45, (stats.insight || 0) * 3),
      borrowUsed: false,
      openerDone: false,
      keptCard: null,
      keptBonusReady: false,
      litSlot: -1,
      inPhase2: false,
      breakTarget: 0,
      breakDealt: 0,
      broken: false,
      brokenActive: false,
      resonance: 25,
      lastRelicPulse: [],
      deck: deck,
      cursor: 0,
      hand: [null, null, null, null],
      log: '战局开启 · ' + en.hint,
      result: ''
    };
    beginTurn(b);
    return b;
  }

  function drawCard(b) {
    var id = b.deck[b.cursor % b.deck.length];
    b.cursor++;
    return id;
  }

  function beginTurn(b) {
    var en = getEnemy(b.enemyId);
    // 半血以下自动切换第二阶段意图周期（余烬守书者 / 噬页钟兽）
    if (en.second && b.enemyHp <= Math.floor(b.enemyMaxHp * 0.5)) b.inPhase2 = true;
    // 上一回合蓄力被破势的结果延续至本回合生效，随后清空破势累计
    b.brokenActive = !!b.broken;
    b.broken = false;

    b.energy = 3 + (b.turn === 1 ? (b.perks.firstTurnEnergy || 0) : 0);
    b.block = b.nextTurnBlock || 0;
    b.nextTurnBlock = 0;
    b.openerDone = false;
    b.litSlot = -1;
    b.hand = [null, null, null, null];
    var startSlot = 0;
    if (b.keptCard) {
      b.hand[0] = { id: b.keptCard, fromKept: true };
      b.keptCard = null;
      startSlot = 1;
    }
    for (var s = startSlot; s < 4; s++) {
      b.hand[s] = { id: drawCard(b), fromKept: false };
    }
    var intent = nextIntent(b);
    b.enemyArmor = intent.armor || 0;
    b.breakTarget = intent.break_at || 0;
    b.breakDealt = 0;
    if (intent.lit_slot) b.litSlot = 1;
  }

  function isAttack(card) { return card.tags.indexOf('attack') >= 0; }
  function isGuard(card) { return card.tags.indexOf('guard') >= 0; }

  function previewPlay(b, slot) {
    var entry = b.hand[slot];
    if (!entry) return null;
    var c = getCard(entry.id);
    if (!c) return null;
    var canAfford = b.energy >= c.cost;
    var energyAfter = b.energy - c.cost;
    var hits = c.hits || (c.damage > 0 ? 1 : 0);
    var perHit = c.damage || 0;
    var lumenAdd = hits > 0 ? Math.max(0, Math.floor((b.stats.lumen || 0) / (hits > 1 ? 2 : 1))) : 0;
    var extra = 0;
    if (c.empty_energy_bonus && energyAfter === 0) extra += c.empty_energy_bonus;
    if (c.add_block_to_damage) extra += b.block;
    if (c.kept_damage && entry.fromKept) extra += c.kept_damage;

    var borrowTriggered = false;
    if (b.cloakBonus > 0 && !b.borrowUsed && b.openerDone && isAttack(c)) {
      extra += b.cloakBonus;
      borrowTriggered = true;
    }
    var inkBonus = (isAttack(c) && b.ink > 0) ? b.ink * 4 : 0;
    var totalRaw = hits > 0 ? ((perHit + lumenAdd) * hits + extra + inkBonus) : 0;
    var armorAbsorb = Math.min(b.enemyArmor, totalRaw);
    var hpDmg = Math.max(0, totalRaw - armorAbsorb);

    var wardAdd = isGuard(c) && c.block > 0 ? (b.stats.ward || 0) : 0;
    var gainBlock = (c.block || 0) + wardAdd;
    if (c.kept_block && entry.fromKept) gainBlock += c.kept_block;
    if (c.echo_block && (b.keptBonusReady || entry.fromKept)) gainBlock += c.echo_block;

    var energyGain = c.energy_gain || 0;
    if (c.ink_refund && b.ink > 0) energyGain += c.ink_refund;

    var breakAdd = (hits > 0 && b.breakTarget > 0) ? (hpDmg + (c.break_extra || 0) + (b.stats.insight || 0)) : 0;
    var willBreak = b.breakTarget > 0 && !b.broken && (b.breakDealt + breakAdd >= b.breakTarget);

    return {
      card: c,
      entry: entry,
      canAfford: canAfford,
      hpDmg: hpDmg,
      armorAbsorb: armorAbsorb,
      gainBlock: gainBlock,
      energyGain: energyGain,
      borrowTriggered: borrowTriggered,
      inkConsumed: inkBonus > 0,
      addInk: c.mark || 0,
      willBreak: willBreak,
      isLitSlot: slot === b.litSlot
    };
  }

  function playCard(b, slot) {
    if (b.result) return null;
    var pv = previewPlay(b, slot);
    if (!pv || !pv.canAfford) return null;
    var c = pv.card;
    b.energy = b.energy - c.cost + pv.energyGain;
    b.block += pv.gainBlock;

    // 灵感暴击判定（受心智属性驱动）
    var crit = false;
    var finalDmg = pv.hpDmg;
    if (finalDmg > 0 && b.critChance > 0 && Math.random() * 100 < b.critChance) {
      crit = true;
      finalDmg = Math.round(finalDmg * 1.5);
    }

    if (pv.borrowTriggered) b.borrowUsed = true;
    if (pv.inkConsumed) b.ink = 0;
    if (pv.addInk) b.ink += pv.addInk;

    if (b.roleId === 'lantern' && isGuard(c)) b.openerDone = true;
    if (b.roleId === 'painter' && (c.id === 'precise_strike' || c.id === 'ink_mark' || c.id === 'eighth_pier_scroll')) b.openerDone = true;
    if (b.roleId === 'clockmaker' && pv.entry.fromKept) {
      b.openerDone = true;
      b.keptBonusReady = true;
    }

    if (pv.armorAbsorb > 0) b.enemyArmor -= pv.armorAbsorb;
    if (finalDmg > 0) b.enemyHp = Math.max(0, b.enemyHp - finalDmg);
    var cardHits = c.hits || (c.damage > 0 ? 1 : 0);
    if (b.breakTarget > 0 && !b.broken && cardHits > 0) {
      b.breakDealt += finalDmg + (c.break_extra ? c.break_extra : 0) + (b.stats.insight || 0);
      if (b.breakDealt >= b.breakTarget) b.broken = true;
    }

    b.hand[slot] = null;
    if (slot === b.litSlot) b.litSlot = -1;

    var notes = [];
    var pulses = [];
    if (finalDmg > 0) notes.push((crit ? '★灵感暴击！造成 ' : '造成 ') + finalDmg + ' 伤害');
    if (pv.gainBlock > 0) notes.push('格挡 +' + pv.gainBlock);
    if (pv.borrowTriggered) { notes.push('折星借光 +' + b.cloakBonus); pulses.push('cloak'); }
    if (crit) pulses.push('tool');
    if (b.broken && pv.willBreak) { notes.push('成功破势！'); pulses.push('bookmark'); }
    if (pv.addInk) notes.push('墨痕 +' + pv.addInk);
    if (pv.energyGain > 0) { notes.push('能量 +' + pv.energyGain); pulses.push('relic'); }
    b.lastRelicPulse = pulses;

    // 充能《雾灯图书馆》独有「雾灯共鸣」星盘计量条
    var resGain = 22 + (crit ? 10 : 0) + (pv.willBreak ? 14 : 0) + (c.rarity === 'legendary' ? 12 : 0);
    b.resonance = Math.min(100, (b.resonance || 0) + resGain);
    b.log = '打出「' + c.name + '」：' + (notes.join(' · ') || '完成行动');

    if (b.enemyHp <= 0) {
      b.result = 'win';
      b.log = '击败了 ' + b.enemyName + '！';
    }
    return { pv: pv, crit: crit, finalDmg: finalDmg, pulses: pulses };
  }

  // 《雾灯图书馆》招牌技：雾灯照彻（星盘 100% 共鸣终结技）
  function triggerResonance(b) {
    if (b.result || (b.resonance || 0) < 100) return null;
    b.resonance = 0;
    var rawDmg = 14 + (b.stats.lumen || 0) * 2 + (b.cloakBonus || 0);
    var absorb = Math.min(b.enemyArmor, rawDmg);
    b.enemyArmor -= absorb;
    var finalDmg = Math.max(0, rawDmg - absorb);
    b.enemyHp = Math.max(0, b.enemyHp - finalDmg);
    var gainBlock = 8 + (b.stats.ward || 0);
    b.block += gainBlock;
    b.energy += 1;
    var brokeNow = false;
    if (b.breakTarget > 0 && !b.broken) {
      b.breakDealt = b.breakTarget;
      b.broken = true;
      brokeNow = true;
    }
    b.lastRelicPulse = ['cloak', 'tool', 'bookmark', 'relic'];
    b.log = '★ 释放【雾灯照彻】！星盘纸鲸齐鸣：造成 ' + finalDmg + ' 伤害 · 格挡 +' + gainBlock + ' · 能量 +1' + (brokeNow ? ' · ⚡瞬间破势！' : '');
    if (b.enemyHp <= 0) {
      b.result = 'win';
      b.log = '★ 雾灯照彻终结了 ' + b.enemyName + '！';
    }
    return { finalDmg: finalDmg, gainBlock: gainBlock, broke: brokeNow };
  }

  function endTurn(b, keepSlot) {
    if (b.result) return null;
    if (b.roleId === 'clockmaker' && keepSlot >= 0 && keepSlot < 4 && b.hand[keepSlot]) {
      b.keptCard = b.hand[keepSlot].id;
    }
    var keptLamp = false;
    if (b.litSlot >= 0 && b.hand[b.litSlot]) {
      b.nextTurnBlock += 10;
      keptLamp = true;
    }
    b.keptBonusReady = false;

    var intent = nextIntent(b);
    var totalHurt = 0;
    var hits = intent.hits || [];
    for (var i = 0; i < hits.length; i++) {
      var dmg = hits[i];
      if (intent.shred && b.block > 0) b.block = Math.max(0, b.block - intent.shred);
      var blocked = Math.min(b.block, dmg);
      b.block -= blocked;
      var rem = dmg - blocked;
      if (rem > 0) {
        b.heroHp = Math.max(0, b.heroHp - rem);
        totalHurt += rem;
      }
    }
    if (b.heroHp <= 0) {
      b.result = 'lose';
      b.log = '灯火暂时暗下……在台阶上喘口气即可重新再战。';
      return { intent: intent, totalHurt: totalHurt, keptLamp: keptLamp };
    }

    if (hits.length > 0) b.resonance = Math.min(100, (b.resonance || 0) + 14);
    b.turn++;
    beginTurn(b);
    var hadHits = hits.length > 0;
    b.log = b.enemyName + ' 使用「' + intent.name + '」' + (hadHits ? (totalHurt > 0 ? '（受伤 ' + totalHurt + '）' : '（全部格挡！）') : (b.brokenActive ? '（已被破势削弱！）' : '（完成蓄势）')) + (keptLamp ? ' · 留灯庇佑：本轮获得 10 护盾！' : '');
    return { intent: intent, totalHurt: totalHurt, keptLamp: keptLamp };
  }

  return {
    getCard: getCard,
    getAllCards: getAllCards,
    getEnemy: getEnemy,
    nextIntent: nextIntent,
    startBattle: startBattle,
    previewPlay: previewPlay,
    playCard: playCard,
    triggerResonance: triggerResonance,
    endTurn: endTurn
  };
}
