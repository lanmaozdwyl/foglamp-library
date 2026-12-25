// 《雾灯图书馆》v1.0 C 组战斗引擎离线全覆盖校验脚本（兼容 Android WebView 87 / ES5 语法）
'use strict';

var fs = require('fs');
var path = require('path');
var assert = require('assert');

var DIR = __dirname;
var prog = JSON.parse(fs.readFileSync(path.join(DIR, 'progression_v2.json'), 'utf8'));
var bundle = JSON.parse(fs.readFileSync(path.join(DIR, 'combat_bundle_v3.json'), 'utf8'));
var engineMod = require(path.join(DIR, 'combat_engine_v3.js'));

var migrateSaveStats = engineMod.migrateSaveStats;
var migrateSaveData = engineMod.migrateSaveData;
var computeDerivedStats = engineMod.computeDerivedStats;
var engine = engineMod.createCombatEngineV3(bundle, prog);

var passedSections = [];

function section(name, fn) {
  fn();
  passedSections.push(name);
  console.log('PASS [' + passedSections.length + '] ' + name);
}

function checkWebView87Source(filePath) {
  var raw = fs.readFileSync(filePath, 'utf8');
  var stripped = raw.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '');
  var forbidden = [
    { name: 'optional chaining', re: new RegExp('\\?' + '\\.') },
    { name: 'nullish coalescing', re: new RegExp('\\?' + '\\?') },
    { name: 'replaceAll', re: new RegExp('\\.replace' + 'All\\s*\\(') },
    { name: 'Array.prototype.at', re: new RegExp('\\.a' + 't\\s*\\(') },
    { name: 'Object.hasOwn', re: new RegExp('Object\\.has' + 'Own\\s*\\(') },
    { name: 'structuredClone', re: new RegExp('structured' + 'Clone\\s*\\(') }
  ];
  for (var i = 0; i < forbidden.length; i++) {
    assert.strictEqual(forbidden[i].re.test(stripped), false, path.basename(filePath) + ' contains forbidden WebView 87 syntax: ' + forbidden[i].name);
  }
}

function assertValidEvents(events) {
  var allowedTypes = {
    card_cast: true, attack_hit: true, armor_shatter: true, break_stun: true,
    doom_execute: true, guard_up: true, vc_swap: true, potion_use: true, resonance_burst: true
  };
  var allowedStyles = {
    lantern_mace: true, ink_slash: true, clock_pierce: true, aoe_wave: true, heavy_crush: true
  };
  assert(Array.isArray(events), 'events must be array');
  for (var i = 0; i < events.length; i++) {
    var ev = events[i];
    assert(allowedTypes[ev.type], 'unexpected event type: ' + ev.type);
    assert(typeof ev.actor === 'string' && ev.actor.length > 0, 'invalid actor');
    assert(typeof ev.targetIndex === 'number' && ev.targetIndex >= -1 && ev.targetIndex <= 2, 'invalid targetIndex: ' + ev.targetIndex);
    assert(allowedStyles[ev.weaponStyle], 'unexpected weaponStyle: ' + ev.weaponStyle);
    assert(Array.isArray(ev.hits), 'hits must be array');
    assert(ev.hitstopMs === 35 || ev.hitstopMs === 65 || ev.hitstopMs === 95, 'invalid hitstopMs: ' + ev.hitstopMs);
    assert(typeof ev.impactFrame === 'boolean', 'impactFrame must be boolean');
  }
}

function assertPileConservation(b, expectedTotal) {
  var count = b.drawPile.length + b.hand.length + b.discardPile.length + b.exhaustPile.length + b.activePowers.length;
  assert.strictEqual(count, expectedTotal, 'card conservation violated: ' + count + ' !== ' + expectedTotal);
  assert(b.hand.length <= b.maxHandSize, 'hand exceeded maxHandSize');
  assert(b.heroHp >= 0 && b.heroHp <= b.heroMaxHp, 'heroHp out of bounds: ' + b.heroHp);
  assert(b.block >= 0, 'negative block');
  assert(b.energy >= 0, 'negative energy');
  assert(b.resonance >= 0 && b.resonance <= 100, 'resonance out of bounds');
}

// 1. WebView 87 兼容静态检查
section('WebView 87 语法红线静态检查', function () {
  checkWebView87Source(path.join(DIR, 'combat_engine_v3.js'));
  checkWebView87Source(path.join(DIR, 'verify_combat_v3.js'));
});

// 2. 属性迁移与衍生面板校验
section('通用五维属性迁移（migrateSaveStats / migrateSaveData）与衍生面板计算', function () {
  assert.strictEqual(prog.schema_version, 'foglamp.progression.v2');
  assert.strictEqual(prog.stat_defs.length, 5);
  assert(prog.equipment_catalog.length >= 12, 'equipment_catalog should have >= 12 items');

  var legacy = { lumen: 5, ward: 4, vitality: 3, insight: 10, fortune: 7 };
  var snapshot = JSON.stringify(legacy);
  var migrated = migrateSaveStats(legacy);
  assert.strictEqual(JSON.stringify(legacy), snapshot, 'migrateSaveStats must not mutate input');
  assert.deepStrictEqual(migrated, { atk: 5, def: 4, vit: 3, spd: 10, lck: 7 });
  assert.deepStrictEqual(migrateSaveStats(migrated), migrated, 'idempotent on v2 keys');
  assert.deepStrictEqual(migrateSaveStats(null), { atk: 0, def: 0, vit: 0, spd: 0, lck: 0 });

  var saveV2 = { version: 2, allocatedStats: { lumen: 2, ward: 3, vitality: 1, insight: 5, fortune: 4 }, hp: 45 };
  var saveV3 = migrateSaveData(saveV2);
  assert.strictEqual(saveV3.statSchemaVersion, 2);
  assert.deepStrictEqual(saveV3.allocatedStats, { atk: 2, def: 3, vit: 1, spd: 5, lck: 4 });
  assert(Array.isArray(saveV3.oils) && saveV3.oils.length === 3);

  var panel = computeDerivedStats(legacy, { cloakBonus: 3 });
  assert.strictEqual(panel.maxHp, 48 + 3 * 6);
  assert.strictEqual(panel.postBattleHeal, 8 + 3 * 3);
  assert.strictEqual(panel.campHeal, 12 + 3 * 3);
  assert.strictEqual(panel.atkBonus, 5);
  assert.strictEqual(panel.ultimateDmgBonus, 10);
  assert.strictEqual(panel.defBonus, 4);
  assert.strictEqual(panel.shredResist, 2);
  assert.strictEqual(panel.breakBonus, 10);
  assert.strictEqual(panel.resonanceEfficiencyPct, 30);
  assert.strictEqual(panel.firstTurnExtraDraw, 2);
  assert.strictEqual(panel.firstTurnHandSize, 6);
  assert.strictEqual(panel.critChance, 21);
  assert.strictEqual(panel.critDamageMult, 1.5);
  assert.strictEqual(panel.borrowBonus, 10);
  assert.strictEqual(panel.shardDropBonusPct, 56);

  var capped = computeDerivedStats({ atk: 1, def: 20, vit: 1, spd: 25, lck: 30 });
  assert.strictEqual(capped.critChance, 55, 'critChance cap 55%');
  assert.strictEqual(capped.firstTurnExtraDraw, 2, 'firstTurnExtraDraw cap +2');
  assert.strictEqual(capped.shredResist, 4, 'shredResist cap 4');

  // 校验所有 3 角色起始属性与 12 件装备已切至新五维
  var roleKeys = ['lantern', 'painter', 'clockmaker'];
  for (var r = 0; r < roleKeys.length; r++) {
    var st = prog.character_chronicles[roleKeys[r]].starting_stats;
    assert(typeof st.atk === 'number' && typeof st.def === 'number' && typeof st.vit === 'number' && typeof st.spd === 'number' && typeof st.lck === 'number');
  }
  for (var e = 0; e < prog.equipment_catalog.length; e++) {
    var eq = prog.equipment_catalog[e];
    assert(!eq.stats.lumen && !eq.stats.ward && !eq.stats.vitality && !eq.stats.insight && !eq.stats.fortune, 'legacy stat key left in ' + eq.id);
  }
});

// 3. 30 张卡牌数据契约、+ 锻造升级与 6 种附魔校验
section('30 张卡牌完整 + 升级契约与 6 种单卡附魔实战校验', function () {
  assert.strictEqual(bundle.cards.length, 30, 'must have exactly 30 cards');
  var seenIds = {};
  for (var i = 0; i < bundle.cards.length; i++) {
    var c = bundle.cards[i];
    assert(!seenIds[c.id], 'duplicate card id: ' + c.id);
    seenIds[c.id] = true;
    assert(c.upgrade && typeof c.upgrade.name === 'string' && c.upgrade.name.indexOf('+') >= 0, 'missing upgrade for ' + c.id);
    var base = engine.getCard(c.id, false);
    var up = engine.getCard(c.id + '+', false);
    assert.strictEqual(up.upgraded, true);
    assert.notStrictEqual(up.name, base.name);
  }

  // 测试 6 种附魔（swift / piercing / hardened / resonant / gilded / corrupted）
  var b = engine.startBattle('painter', 'ink_moth', 0, [], 48, {
    seed: 101,
    disableCrit: true,
    noInitialShuffle: true,
    customDeck: [
      { id: 'precise_strike', upgraded: true, enchant: 'swift' },
      { id: 'word_insight', upgraded: false, enchant: 'piercing' },
      { id: 'reading_guard', upgraded: false, enchant: 'hardened' },
      { id: 'counter_note', upgraded: false, enchant: 'resonant' },
      { id: 'precise_strike', upgraded: true, enchant: 'gilded' },
      { id: 'precise_strike', upgraded: false, enchant: 'corrupted' }
    ]
  });
  // 手牌前 4 张为 swift, piercing, hardened, resonant
  var resSwift = engine.playCard(b, 0, 0);
  assert.strictEqual(resSwift.drawn.length, 1, 'swift enchantment should draw 1 card');
  assertValidEvents(resSwift.events);

  // 第 2 张 word_insight (now at slot 0) has piercing -> enemy vulnerable +1 (already had 1 from precise_strike+)
  var resPierce = engine.playCard(b, 0, 0);
  assert(b.enemies[0].statuses.vulnerable >= 2, 'piercing should apply vulnerable');
  assertValidEvents(resPierce.events);

  // 第 3 张 reading_guard (now at slot 0) has hardened -> 6 + 4 = 10 block
  var resHard = engine.playCard(b, 0, 0);
  assert.strictEqual(b.block, 10, 'hardened should add +4 block');
  assertValidEvents(resHard.events);

  // 单独测试 resonant / gilded / corrupted
  var b2 = engine.startBattle('lantern', 'ink_moth', 0, [], 48, {
    seed: 202,
    disableCrit: true,
    noInitialShuffle: true,
    customDeck: [
      { id: 'precise_strike', upgraded: false, enchant: 'corrupted' }, // 6 * 1.5 = 9 dmg, -2 HP
      { id: 'precise_strike', upgraded: true, enchant: 'gilded' },     // 9 dmg -> kills 18 HP moth -> +25 shards
      { id: 'reading_guard', upgraded: false, enchant: 'resonant' },
      { id: 'reading_guard', upgraded: false, enchant: null }
    ]
  });
  var resBefore = b2.resonance;
  var rRes = engine.playCard(b2, 2, 0); // resonant guard
  assert(b2.resonance - resBefore >= 30, 'resonant should grant extra +12 resonance');
  assertValidEvents(rRes.events);

  var rCorr = engine.playCard(b2, 0, 0); // corrupted strike: 9 dmg, heroHp 48 -> 46
  assert.strictEqual(rCorr.finalDmg, 9, 'corrupted deals +50% damage');
  assert.strictEqual(b2.heroHp, 46, 'corrupted deals 2 self damage');

  var rGild = engine.playCard(b2, 0, 0); // gilded strike+ kills remaining 9 HP -> +25 shards
  assert.strictEqual(b2.result, 'win');
  assert.strictEqual(b2.bonusShards, 25, 'gilded kill should grant +25 shards');

  // 技能牌附魔 piercing 同样可对敌方挂易伤
  var b3 = engine.startBattle('lantern', 'paper_sentry', 0, [], 48, {
    seed: 203, disableCrit: true, noInitialShuffle: true,
    customDeck: [{ id: 'reading_guard', upgraded: false, enchant: 'piercing' }, 'reading_guard', 'reading_guard', 'reading_guard']
  });
  engine.playCard(b3, 0, 0);
  assert.strictEqual(b3.enemies[0].statuses.vulnerable, 1, 'piercing on self skill should still apply vulnerable');
});

// 4. 真·三堆洗牌、耗尽重洗、消耗堆、保留、观星与能力牌常驻
section('真·三堆洗牌（重洗/过牌/保留/消耗/观星/能力牌常驻）', function () {
  var b = engine.startBattle('clockmaker', 'page_beast', 0, [], 60, {
    seed: 303,
    disableCrit: true,
    noInitialShuffle: true,
    stats: { spd: 5 }, // 首回合额外多抽 1 张（手牌 5 张）
    customDeck: [
      'starlight_ward',  // power: Dex+2, Thorns+2, +6 block -> activePowers
      'dawn_twin_lamp',  // power: Str+2, Dex+1, turnStartBlock+3 -> activePowers
      'last_spark',      // exhaust: true -> exhaustPile
      'adjust_time',     // 0 cost, scry 2, draw 1
      'stop_hand',       // retain: true
      'precise_strike',
      'reading_guard',
      'word_insight'
    ]
  });
  assert.strictEqual(b.hand.length, 5, 'SPD 5 should draw 5 cards on turn 1');
  assertPileConservation(b, 8);

  // 打出 2 张能力牌
  engine.playCard(b, 0, 0); // starlight_ward
  assert.strictEqual(b.activePowers.length, 1);
  assert.strictEqual(b.heroStatuses.dexterity, 2);
  assert.strictEqual(b.heroStatuses.thorns, 2);

  engine.playCard(b, 0, 0); // dawn_twin_lamp (cost 1)
  assert.strictEqual(b.activePowers.length, 2);
  assert.strictEqual(b.heroStatuses.strength, 2);
  assert.strictEqual(b.heroStatuses.dexterity, 3);

  // 打出消耗牌 last_spark (cost 1) -> 进入 exhaustPile
  engine.playCard(b, 0, 0);
  assert.strictEqual(b.exhaustPile.length, 1);
  assert.strictEqual(b.exhaustPile[0].id, 'last_spark');

  // 交互式观星：adjust_time (0 cost, scry 2, draw 1)
  var scryPlay = engine.playCard(b, 0, 0, { interactiveScry: true });
  assert(b.pendingScry && b.pendingScry.count === 2 && b.pendingScry.drawAfter === 1);
  // 弃掉抽牌堆顶第 0 张（precise_strike），保留第 1 张（reading_guard）并立刻抽到它
  var scryDone = engine.resolveScry(b, [0]);
  assert.strictEqual(scryDone.discarded.length, 1);
  assert.strictEqual(scryDone.discarded[0].id, 'precise_strike');
  assert.strictEqual(scryDone.drawn.length, 1);
  assert.strictEqual(scryDone.drawn[0].id, 'reading_guard');
  assertPileConservation(b, 8);

  // 结束回合：stop_hand 自动 retain，dawn_twin_lamp 下回合自动触发 +3 盾，抽牌耗尽触发重洗
  engine.endTurn(b, -1);
  assert(b.block >= 3, 'dawn_twin_lamp activePower should grant turn-start block');
  assert(b.reshuffleCount >= 1, 'drawPile exhaustion should reshuffle discardPile');
  var hasRetainedStop = false;
  for (var h = 0; h < b.hand.length; h++) {
    if (b.hand[h].id === 'stop_hand' && b.hand[h].fromKept) hasRetainedStop = true;
  }
  assert(hasRetainedStop, 'retain card stop_hand must remain in hand with fromKept=true');
  // 确认消耗牌与能力牌从未回到抽牌/手牌/弃牌堆
  assert.strictEqual(b.exhaustPile.length, 1);
  assert.strictEqual(b.activePowers.length, 2);
  assertPileConservation(b, 8);
});

// 5. 状态词条（力量/敏捷/活力/易伤/虚弱/荆棘/终焉墨印 Doom）与手牌灾厄（ink_lock/fog_burn/lamp_lit）
section('标准状态词条、终焉墨印（Doom）无视护甲斩杀与 3 种手牌灾厄', function () {
  // 终焉墨印无视护甲处决 + 精准预览 isLethal
  var b = engine.startBattle('painter', 'paper_sentry', 0, [], 60, {
    seed: 404,
    disableCrit: true,
    noInitialShuffle: true,
    customDeck: ['ink_mark+', 'reading_guard', 'reading_guard', 'reading_guard']
  });
  // 给巡卫挂 50 护甲但压低到 13 血（ink_mark+ 施加 13 层 doom）
  b.enemies[0].hp = 13;
  b.enemies[0].armor = 50;
  var pv = engine.previewPlay(b, 0, 0);
  assert.strictEqual(pv.targets[0].projectedHpLoss, 0, 'armor 50 blocks 6 raw dmg');
  assert.strictEqual(pv.targets[0].projectedDoom, 13);
  assert.strictEqual(pv.targets[0].willDoomExecute, true, 'preview must predict Doom lethal even through 50 armor');
  assert.strictEqual(pv.isLethal, true);

  engine.playCard(b, 0, 0);
  assert.strictEqual(b.enemies[0].hp, 13, 'still alive before enemy turn end');
  assert.strictEqual(b.enemies[0].statuses.doom, 13);
  var endRes = engine.endTurn(b, -1);
  assert.strictEqual(b.enemies[0].alive, false, 'Doom must execute enemy ignoring 44 remaining armor');
  assert.strictEqual(b.result, 'win');
  assert.strictEqual(endRes.doomExecutions.length, 1);
  var hasDoomEv = false;
  for (var i = 0; i < endRes.events.length; i++) {
    if (endRes.events[i].type === 'doom_execute') hasDoomEv = true;
  }
  assert(hasDoomEv, 'must emit doom_execute BattleFxEvent');
  assertValidEvents(endRes.events);

  // 测试力量/虚弱/易伤/活力与手牌灾厄（ink_lock / fog_burn / lamp_lit）
  var b2 = engine.startBattle('lantern', 'former_keeper', 0, [], 60, {
    seed: 505,
    disableCrit: true,
    noInitialShuffle: true,
    customDeck: ['precise_strike', 'reading_guard', 'word_insight', 'counter_note']
  });
  b2.heroStatuses.strength = 2;
  b2.heroStatuses.vigor = 4;
  b2.heroStatuses.weak = 1;
  b2.enemies[0].statuses.vulnerable = 1;
  b2.enemies[0].armor = 0;
  // precise_strike: (6 + 2 + 4) = 12 -> weak floor(12*0.75)=9 -> vuln floor(9*1.5)=13
  var pv2 = engine.previewPlay(b2, 0, 0);
  assert.strictEqual(pv2.targets[0].projectedHpLoss, 13);
  var r2 = engine.playCard(b2, 0, 0);
  assert.strictEqual(r2.finalDmg, 13);
  assert.strictEqual(b2.heroStatuses.vigor, 0, 'vigor consumed on attack');

  // 手牌灾厄测试
  b2.hand[0].affliction = 'ink_lock'; // reading_guard cost 1 -> 2
  var pvLock = engine.previewPlay(b2, 0, 0);
  assert.strictEqual(pvLock.effectiveCost, 2, 'ink_lock increases cost by +1');

  b2.hand[1].affliction = 'fog_burn'; // unplayed -> 3 dmg at endTurn
  b2.hand[2].affliction = 'lamp_lit'; // unplayed -> retain + 10 nextTurnBlock
  b2.block = 0;
  b2.enemies[0].intent.hits = []; // isolate fog_burn damage
  var hpBeforeBurn = b2.heroHp;
  var end2 = engine.endTurn(b2, -1);
  assert.strictEqual(hpBeforeBurn - b2.heroHp, 3, 'fog_burn deals 3 damage at endTurn');
  assert.strictEqual(end2.keptLamp, true);
  assert.strictEqual(b2.block, 10, 'lamp_lit grants +10 nextTurnBlock');

  // 荆棘反伤击杀攻击者
  var bt = engine.startBattle('lantern', 'ink_moth', 0, [], 48, { seed: 506, disableCrit: true });
  bt.heroStatuses.thorns = 6;
  bt.enemies[0].hp = 5;
  bt.enemies[0].armor = 0;
  engine.endTurn(bt, -1);
  assert.strictEqual(bt.enemies[0].alive, false, 'thorns should kill low-HP attacker on hit');
  assert.strictEqual(bt.result, 'win');
});

// 6. 多敌人 1v2 / 1v3 编队、单体/全体精确预览与 Boss 召唤
section('多敌人编队（1v2/1v3）、精准单体/AOE 预览与 Boss 召唤', function () {
  var b = engine.startBattle('painter', 'vault_ambush', 0, [], 60, {
    seed: 606,
    disableCrit: true,
    noInitialShuffle: true,
    customDeck: ['whale_sweep', 'precise_strike', 'reading_guard', 'word_insight']
  });
  assert.strictEqual(b.enemies.length, 3, 'vault_ambush is 1v3 formation');
  // 瞄准后排 2 号位（fog_wisp）单体精准打击
  var pvSingle = engine.previewPlay(b, 1, 2);
  assert.strictEqual(pvSingle.targetMode, 'enemy');
  assert.strictEqual(pvSingle.targetIndex, 2);
  assert.strictEqual(pvSingle.targets.length, 1);
  assert.strictEqual(pvSingle.targets[0].enemyId, 'fog_wisp');

  // 全体横扫 whale_sweep（2 费）预览所有 3 个敌人，且前排 paper_sentry 护甲 5 被击碎
  var pvAoe = engine.previewPlay(b, 0, 0);
  assert.strictEqual(pvAoe.targetMode, 'all_enemies');
  assert.strictEqual(pvAoe.targets.length, 3);
  assert.strictEqual(pvAoe.targets[0].willShatterArmor, true, 'front sentry armor 5 shattered by 11 dmg');
  assert.strictEqual(pvAoe.targets[0].projectedHpLoss, 6);
  assert.strictEqual(pvAoe.targets[1].projectedHpLoss, 11);
  assert.strictEqual(pvAoe.targets[2].projectedHpLoss, 11);

  var aoeRes = engine.playCard(b, 0, 0);
  assert.strictEqual(aoeRes.finalDmg, 6 + 11 + 11);
  assert.strictEqual(b.enemies[0].armor, 0);
  assertValidEvents(aoeRes.events);

  // 测试 clock_sanctum 二阶段噬页钟兽召唤护卫残页至 3 敌
  var bs = engine.startBattle('lantern', 'clock_sanctum', 0, [], 80, { seed: 607, disableCrit: true });
  assert.strictEqual(bs.enemies.length, 2);
  bs.enemies[0].hp = 40; // <= half HP -> phase 2 on next turn
  bs.turn = 3; // turn 4 -> beat 0 (吞页唤页 summon: escort_page)
  engine.endTurn(bs, -1); // enters turn 4, phase 2 beat 0
  assert.strictEqual(bs.enemies[0].inPhase2, true);
  assert.strictEqual(bs.enemies[0].intent.summon, 'escort_page');
  engine.endTurn(bs, -1); // executes summon
  assert.strictEqual(bs.enemies.length, 3, 'page_beast phase 2 should summon escort_page up to 3 enemies');
});

// 7. 同伴换阵战吼 VC、3 槽雾灯灵油、共鸣终结技与 Boss 古籍圣物
section('同伴换阵战吼 VC、3 槽灵油、雾灯照彻终结技与 Boss 三选一古籍圣物', function () {
  var b = engine.startBattle('lantern', 'corridor_patrol', 3, [], 60, {
    seed: 707,
    disableCrit: true,
    stats: { atk: 4, def: 4, vit: 2, spd: 5, lck: 3 },
    oils: ['oil_amber_spark', 'oil_doom_ink', 'oil_crimson_amber'],
    blessings: ['blessing_echo_lantern']
  });
  // 切换绘卷师 VC：全体易伤 +2、终焉墨印 +10、墨痕 +1，且回响提灯额外 +1 能 +1 抽，冷却 1
  var vc1 = engine.swapCompanionVC(b, 'painter');
  assert(vc1 && b.roleId === 'painter');
  assert.strictEqual(b.vcCooldown, 1, 'blessing_echo_lantern reduces VC cooldown to 1');
  assert.strictEqual(b.enemies[0].statuses.vulnerable, 2);
  assert.strictEqual(b.enemies[1].statuses.doom, 10);
  assert.strictEqual(b.ink, 1);
  assertValidEvents(vc1.events);
  // 冷却中不可再切
  assert.strictEqual(engine.swapCompanionVC(b, 'clockmaker'), null);

  // 使用 3 瓶灵油（零费）
  var eBefore = b.energy;
  var o0 = engine.useOil(b, 0); // oil_amber_spark: +2 energy, +2 draw
  assert(o0 && b.energy === eBefore + 2 && b.oils[0] === null);
  assertValidEvents(o0.events);

  var o1 = engine.useOil(b, 1, 1); // oil_doom_ink on back ink_moth (16 HP -> 8 HP, doom 10+18=28 -> lethal on endTurn!)
  assert(o1 && b.enemies[1].hp === 8 && b.enemies[1].statuses.doom === 28);
  assertValidEvents(o1.events);

  b.heroHp = 40;
  var o2 = engine.useOil(b, 2); // oil_crimson_amber: Str+3, Vigor+6, Heal+10
  assert(o2 && b.heroStatuses.strength === 3 && b.heroStatuses.vigor === 6 && b.heroHp === 50);

  // 结束回合后冷却归 0，且后排墨蚀蛾被终焉斩杀
  var end1 = engine.endTurn(b, -1);
  assert.strictEqual(b.enemies[1].alive, false, 'back ink_moth executed by Doom');
  assert.strictEqual(b.vcCooldown, 0);

  // 切时计师 VC：抽 2 牌 + 活力 +5 + 保留减费
  var vc2 = engine.swapCompanionVC(b, 'clockmaker');
  assert(vc2 && b.roleId === 'clockmaker' && b.heroStatuses.vigor >= 5);

  // 满共鸣释放【雾灯照彻】
  b.resonance = 100;
  var ult = engine.triggerResonance(b);
  assert(ult && ult.finalDmg > 0 && ult.gainBlock === 8 + 4);
  assertValidEvents(ult.events);

  // 再测提灯人 VC 清除虚弱与 fog_burn
  var b3 = engine.startBattle('painter', 'ink_moth', 0, [], 50, { seed: 708, disableCrit: true });
  b3.heroStatuses.weak = 2;
  b3.hand[0].affliction = 'fog_burn';
  var vcL = engine.swapCompanionVC(b3, 'lantern');
  assert(vcL && b3.heroStatuses.weak === 0 && b3.hand[0].affliction === null && b3.block >= 10 && b3.heroStatuses.thorns === 2);

  // Boss 战后三选一古籍圣物
  var offers = engine.offerAncientBlessings(999, []);
  assert.strictEqual(offers.length, 3);
  assert(offers[0].id !== offers[1].id && offers[1].id !== offers[2].id && offers[0].id !== offers[2].id);
  var runObj = {};
  assert.strictEqual(engine.applyAncientBlessing(runObj, offers[0].id), true);
  assert.strictEqual(engine.applyAncientBlessing(runObj, offers[0].id), false, 'no duplicate blessing');
  var offers2 = engine.offerAncientBlessings(999, runObj.ancientBlessings);
  assert.strictEqual(offers2.length, 3);
  assert(offers2.every(function (x) { return x.id !== offers[0].id; }));
});

// 8. 165 场全自动离线对战压力模拟（3 职业 × 11 遭遇 × 5 构筑配置 = 165 场，零异常/零死锁）
section('165 场全自动离线模拟对战压力测试（含裸装基础盘 × 全遭遇 × 三职业，零异常）', function () {
  var roles = ['lantern', 'painter', 'clockmaker'];
  var encounters = [
    'ink_moth', 'paper_sentry', 'ember_keeper', 'lamp_puppet', 'page_beast', 'former_keeper',
    'corridor_patrol', 'twin_puppets', 'vault_ambush', 'keeper_court', 'clock_sanctum'
  ];
  var builds = [
    { name: 'bare_base', stats: { atk: 0, def: 0, vit: 0, spd: 0, lck: 0 }, cloak: 0, oils: [null, null, null], blessings: [], upgrade: false },
    { name: 'starter', stats: { atk: 2, def: 2, vit: 2, spd: 2, lck: 2 }, cloak: 3, oils: ['oil_star_shield', null, null], blessings: [], upgrade: false },
    { name: 'upgraded', stats: { atk: 4, def: 4, vit: 4, spd: 5, lck: 4 }, cloak: 3, oils: ['oil_amber_spark', 'oil_doom_ink', null], blessings: ['blessing_astral_quill'], upgrade: true },
    { name: 'enchanted', stats: { atk: 5, def: 5, vit: 4, spd: 6, lck: 6 }, cloak: 6, oils: ['oil_crimson_amber', 'oil_star_shield', 'oil_doom_ink'], blessings: ['blessing_iron_binding', 'blessing_echo_lantern'], upgrade: true },
    { name: 'endgame', stats: { atk: 6, def: 6, vit: 6, spd: 10, lck: 8 }, cloak: 6, oils: ['oil_amber_spark', 'oil_doom_ink', 'oil_crimson_amber'], blessings: ['blessing_endless_wick', 'blessing_pendulum_heart', 'blessing_gilded_ledger'], upgrade: true }
  ];

  var totalMatches = 0;
  var wins = 0;
  var totalPlays = 0;
  var totalReshuffles = 0;
  var totalDoomExecs = 0;
  var totalVCs = 0;
  var totalOils = 0;

  for (var ri = 0; ri < roles.length; ri++) {
    for (var ei = 0; ei < encounters.length; ei++) {
      for (var bi = 0; bi < builds.length; bi++) {
        var roleId = roles[ri];
        var encId = encounters[ei];
        var cfg = builds[bi];
        var baseDeck = bundle.roles[roleId].deck.slice();
        var customDeck = [];
        var enchants = ['swift', 'piercing', 'hardened', 'resonant', 'gilded', 'corrupted'];
        for (var d = 0; d < baseDeck.length; d++) {
          customDeck.push({
            id: baseDeck[d],
            upgraded: cfg.upgrade && (d % 2 === 0),
            enchant: (cfg.name === 'enchanted' || cfg.name === 'endgame') ? enchants[d % enchants.length] : null
          });
        }
        if (cfg.upgrade) {
          customDeck.push({ id: 'starlight_ward', upgraded: true, enchant: null });
          customDeck.push({ id: 'dawn_twin_lamp', upgraded: false, enchant: null });
        }

        var b = engine.startBattle(roleId, encId, cfg.cloak, [], 999, {
          seed: 1000 + totalMatches * 37,
          includeRoleBase: true,
          stats: cfg.stats,
          customDeck: customDeck,
          oils: cfg.oils,
          blessings: cfg.blessings
        });
        var deckTotal = customDeck.length;
        var guardTurns = 0;

        while (!b.result && guardTurns < 30) {
          guardTurns++;
          assertPileConservation(b, deckTotal);

          // 危急血量或蓄力时使用灵油
          for (var os = 0; os < 3; os++) {
            if (b.result || !b.oils[os]) continue;
            if (b.turn === 1 || b.heroHp < b.heroMaxHp * 0.6) {
              var oilRes = engine.useOil(b, os, 0);
              if (oilRes) { totalOils++; assertValidEvents(oilRes.events); }
            }
          }
          if (b.result) break;

          // 冷却就绪时轮换同伴 VC
          if (b.vcCooldown === 0 && b.turn % 2 === 1) {
            var nextRole = roles[(roles.indexOf(b.roleId) + 1) % roles.length];
            var vcRes = engine.swapCompanionVC(b, nextRole);
            if (vcRes) { totalVCs++; assertValidEvents(vcRes.events); }
          }

          // 共鸣满则放终结技
          if (b.resonance >= 100 && !b.result) {
            var uRes = engine.triggerResonance(b);
            if (uRes) assertValidEvents(uRes.events);
          }
          if (b.result) break;

          // 贪心选牌出牌（优先能力牌/斩杀/高价值，避开 lamp_lit）
          var safetyPlays = 0;
          while (!b.result && safetyPlays < 12) {
            safetyPlays++;
            var bestSlot = -1;
            var bestTarget = 0;
            var bestScore = -9999;
            var alive = engine.getAliveEnemies(b);
            if (alive.length === 0) break;

            for (var s = 0; s < b.hand.length; s++) {
              for (var ai = 0; ai < alive.length; ai++) {
                var pv = engine.previewPlay(b, s, alive[ai].index);
                if (!pv || !pv.canAfford) continue;
                if (pv.isLitSlot) continue;
                var sc = pv.projectedHpLoss * 2 + pv.gainBlock * 1.4 + (pv.isPower ? 25 : 0) +
                  (pv.isLethal ? 40 : 0) + (pv.willBreak ? 30 : 0) + (pv.drawCount * 6) + (pv.energyGain * 8) - pv.selfDamage * 2;
                if (sc > bestScore) {
                  bestScore = sc;
                  bestSlot = s;
                  bestTarget = alive[ai].index;
                }
                if (pv.targetMode !== 'enemy') break;
              }
            }
            if (bestSlot < 0) break;
            var pRes = engine.playCard(b, bestSlot, bestTarget);
            assert(pRes !== null);
            assertValidEvents(pRes.events);
            totalPlays++;
            assertPileConservation(b, deckTotal);
          }
          if (b.result) break;

          var keepSlot = b.hand.length > 0 ? 0 : -1;
          var eRes = engine.endTurn(b, keepSlot);
          assert(eRes !== null);
          assertValidEvents(eRes.events);
          totalDoomExecs += eRes.doomExecutions.length;
        }

        assert(b.result === 'win' || b.result === 'lose', 'battle did not terminate within 30 turns: ' + roleId + '/' + encId + '/' + cfg.name);
        totalMatches++;
        if (b.result === 'win') wins++;
        totalReshuffles += b.reshuffleCount;
      }
    }
  }

  assert.strictEqual(totalMatches, 165);
  assert(wins >= 140, 'expected high win rate across 165 battles, got ' + wins + '/' + totalMatches);
  assert(totalReshuffles >= 8, 'reshuffles must occur robustly across simulations, got ' + totalReshuffles);
  assert(totalDoomExecs > 0, 'doom executions must occur across simulations');
  console.log('  -> 模拟汇总: ' + totalMatches + ' 场完成（胜 ' + wins + ' 场），累计出牌 ' + totalPlays + ' 次，重洗 ' + totalReshuffles + ' 次，换阵 VC ' + totalVCs + ' 次，灵油 ' + totalOils + ' 次，终焉墨印处决 ' + totalDoomExecs + ' 次。');
});

console.log('ALL ' + passedSections.length + ' TEST SUITES PASSED (0 ERRORS).');
