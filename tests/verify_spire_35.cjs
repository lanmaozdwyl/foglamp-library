'use strict';
// F-P1-1。只运行奇遇分支、题目票据和规则，不运行游戏入口、浏览器或战斗。
const assert = require('node:assert/strict');
const vm = require('node:vm');
const { DATA, clone, part, scope, ruleInit } = require('./offline_rules.cjs');
const S = {}, ui = {}, saves = [], answers = [];
const h = scope(DATA, { S, ui, audio: { sfx() {} }, renderModal() {}, toast() {},
  persist() { saves.push(clone(S)); }, recordVocabAnswer(id, correct) { answers.push([id, correct]); } });
vm.runInContext(ruleInit + part('  function spireRiddleRewards(', '  function handleAction('), h);
const choose = vm.runInContext('(function (act, k) {' +
  part("    if (act === 'spireEventChoice'", "    if (act === 'spireFinishEvent'") + '})', h);
const engine = h.spireEngine, events = h.spireEventList;
const effects = c => c.effects.triggerEnglishRiddle ? c.effects.triggerEnglishRiddle.onSuccess : c.effects;
const upgrades = events.flatMap(e => e.choices.filter(c => effects(c).upgradeRandomCard).map(c => [e, c]));
assert.deepEqual(upgrades.map(([, c]) => c.id).sort(), [
  'anvil_double_forge', 'anvil_steady_forge', 'binder_stitch_upgrade', 'bookstall_draw_whale',
  'hourglass_freeze_second', 'stele_clockwork_solve', 'stele_lighthouse_solve', 'wax_buy_piercing'
]);
const summary = { events: 0, choices: {}, successCases: 0, wrongAnswers: 0, blocked: 0, restoredRiddles: 0 };
const deck = ['precise_strike', 'reading_guard+', 'shield_flash',
  { id: 'precise_strike', enchant: 'resonant' }, 'light_path', 'word_insight'];
const seeds = new Map(events.map(e => [e.id, []]));
for (let seed = 1; seed <= 100; seed++) {
  const run = engine.createRun({ seed });
  assert.deepEqual(engine.createRun({ seed }), run);
  for (const n of run.nodes.filter(n => n.type === 'event')) {
    const e = h.spireEventMap[n.eventId];
    assert.ok(n.floor >= e.minFloor && n.floor <= e.maxFloor);
    seeds.get(n.eventId).push(seed);
    summary.events++;
  }
}
assert.equal(summary.events, 520);
function fixture(event, seed, cards = deck) {
  const run = engine.createRun({ seed, baseDeck: cards });
  const n = run.nodes.find(n => n.eventId === event.id);
  Object.assign(run, { currentNodeId: n.id, currentFloor: n.floor, visitedPath: [n.id] });
  n.visited = true;
  if (!cards.length) run.deck = [];
  return run;
}
function open(run, event) {
  // 刷新后重新签发题目票据，保留书签中的题号；不复用进程内的已答状态。
  h.haggleSm2 = h.window.createHaggleSm2Rules(DATA.english, DATA.wordEnchant, DATA.haggleSm2);
  S.spireRun = clone(run);
  S.wordForge = { seals: {} };
  S.vocab = {};
  ui.spireEvent = { nodeId: run.currentNodeId, event, outcomeText: '' };
  saves.length = answers.length = 0;
  assert.ok(engine.enterNode(S.spireRun, run.currentNodeId).ok);
  assert.deepEqual(S.spireRun, run);
  const p = run.pendingRiddle;
  if (p) assert.ok(h.startSpireRiddle(S.spireRun, ui.spireEvent, p.choiceIndex, p.questionId));
}
function check(run, event, c, correct = true) {
  const index = event.choices.indexOf(c), riddle = c.effects.triggerEnglishRiddle, reward = effects(c);
  const eff = correct ? reward : riddle.onFail;
  const old = clone(run), offer = h.spireEventOffer(run, c);
  const slots = run.deck.flatMap((card, i) => !card.upgraded && engine.getCard(card.id) && engine.getCard(card.id).upgrade ? [i] : []);
  if (reward.addCard) slots.push(run.deck.length); // 新牌预占将要追加的位置
  const targets = engine.eventUpgradeTargets(run, c);
  assert.deepEqual(run, old, '只看选项不能消耗随机流或发牌');
  assert.deepEqual(targets, offer.targets);
  assert.deepEqual(engine.eventUpgradeTargets(clone(run), c), targets);
  assert.ok(targets.every(i => slots.includes(i)));
  assert.equal(targets.length, Math.min(slots.length, reward.upgradeRandomCard));
  assert.equal(new Set(targets).size, targets.length);
  const text = offer.label + offer.tag;
  if (!targets.length) {
    assert.match(text, /已无可升级/);
    assert.doesNotMatch(text, /升级\s*[12]\s*张/);
  } else if (targets.length < reward.upgradeRandomCard) {
    assert.match(text, /升级 1 张/);
    assert.ok(text.includes(reward.hpDelta ? '生命 -7' : '残卷 -65'));
  } else assert.match(text, /随机升级/);
  if (reward.addCard) assert.match(text, /新牌也可抽中/);
  const req = c.requires || {};
  const blocked = (run.hp < req.minHp || run.shards < req.minShards ||
    (!targets.length && !reward.grantSeal && !reward.addCard));
  assert.equal(offer.blocked, blocked);
  open(run, event);
  const press = () => choose('spireEventChoice', String(index));
  press();
  if (blocked) {
    assert.deepEqual(S.spireRun, old);
    assert.equal(saves.length, 0);
    if (!targets.length) assert.equal(h.settleSpireEvent(S.spireRun, ui.spireEvent, reward, []), false);
    assert.deepEqual(S.spireRun, old);
    summary.blocked++;
    return;
  }
  const expected = clone(old);
  expected.hp += eff.hpDelta || 0;
  expected.shards += eff.shardsDelta || 0;
  expected.pendingRiddle = null;
  expected.stats.eventsResolved++;
  expected.nodes.find(n => n.id === run.currentNodeId).cleared = true;
  if (eff.addCard) expected.deck.push({ uid: 'sd_ev_' + (++expected.nextDeckUid), id: eff.addCard, upgraded: false, enchant: null });
  if (correct) for (const i of targets) expected.deck[i].upgraded = true;
  const seals = eff.grantSeal ? { [eff.grantSeal]: 1 } : {};
  let repeat = press;
  if (riddle) {
    assert.equal(saves.length, 1);
    const pending = saves[0].spireRun;
    assert.deepEqual(pending.deck, old.deck);
    assert.deepEqual(pending.pendingRiddle, { nodeId: old.currentNodeId, choiceIndex: index, questionId: ui.spireEvent.riddleQuestion.id });
    const q = DATA.english.questions.find(q => q.id === pending.pendingRiddle.questionId);
    assert.deepEqual(ui.spireEvent.riddleTargets, targets);
    assert.ok(offer.label.includes(h.spireRiddleRewards(run, reward, targets)));
    press();
    assert.equal(saves.length, 1);
    open(pending, event);
    assert.equal(ui.spireEvent.riddleQuestion.id, q.id);
    assert.deepEqual(ui.spireEvent.riddleTargets, targets);
    summary.restoredRiddles++;
    repeat = () => choose('spireAnswerRiddle', String((q.answer_index + (correct ? 0 : 1)) % 4));
    repeat();
    if (!correct) summary.wrongAnswers++;
  }
  repeat();
  press();
  assert.equal(saves.length, 1, '重复点击只保存一次结算');
  assert.equal(answers.length, riddle ? 1 : 0);
  if (riddle) assert.equal(answers[0][1], correct);
  assert.deepEqual(clone(S.spireRun), expected, c.id + ' 应保持牌序、附魔、无关字段和随机数');
  assert.deepEqual(S.wordForge.seals, seals);
  assert.deepEqual(saves[0], clone(S));
  const result = ui.spireEvent.outcomeText;
  if (correct) {
    summary.successCases++;
    for (const i of targets) assert.ok(result.includes('第 ' + (i + 1) + ' 张「' + h.combat.getCard(expected.deck[i].id, true).name + '」'));
    if (!targets.length) { assert.match(result, /已无可升级/); assert.doesNotMatch(result, /已升级|升级\s*1/); }
    if (targets.length < reward.upgradeRandomCard) assert.doesNotMatch(result, /两张|升级\s*2\s*张/);
  } else assert.equal(result, eff.outcomeText);
  const saved = clone(saves[0].spireRun);
  assert.equal(engine.enterNode(saved, saved.currentNodeId).ok, false);
  assert.equal(h.settleSpireEvent(saved, ui.spireEvent, eff, correct ? targets : null), false);
  assert.deepEqual(saved, expected);
  return targets;
}
for (const [e, c] of upgrades) {
  const pool = seeds.get(e.id), eff = effects(c), picks = new Set();
  for (const seed of pool) {
    const targets = check(fixture(e, seed), e, c);
    picks.add(targets.slice().sort().join(','));
  }
  assert.ok(picks.size > 1, c.id);
  const make = cards => fixture(e, pool[0], cards);
  // 固定节点与牌组，独立改变种子。两张同名牌、其他未升级牌和新牌均须可选。
  const probe = make(deck), positions = new Set();
  for (let seed = 1; seed <= 128; seed++) {
    const picked = engine.eventUpgradeTargets({ ...probe, seed }, c);
    picked.forEach(i => positions.add(i));
  }
  assert.deepEqual([...positions].sort(), eff.addCard ? [0, 2, 3, 4, 5, 6] : [0, 2, 3, 4, 5], c.id);
  const same = make(['precise_strike', 'reading_guard+', { id: 'precise_strike', enchant: 'resonant' }]);
  assert.notEqual(same.deck[0].uid, same.deck[2].uid);
  const pair = check(same, e, c);
  if (eff.upgradeRandomCard === 2) assert.deepEqual(pair.slice().sort(), [0, 2]);
  const one = make(['precise_strike+', 'reading_guard']);
  if (c.requires) {
    const low = clone(one);
    if (c.requires.minHp) { one.hp = c.requires.minHp; low.hp = one.hp - 1; }
    if (c.requires.minShards) { one.shards = c.requires.minShards; low.shards = one.shards - 1; }
    check(low, e, c);
  }
  check(one, e, c);
  for (const cards of [[], ['precise_strike+', 'reading_guard+']]) {
    const result = check(make(cards), e, c);
    if (eff.addCard) assert.deepEqual(result, [cards.length]);
  }
  if (c.effects.triggerEnglishRiddle) check(make(deck), e, c, false);
  summary.choices[c.id] = { seeds: pool.length, sets: picks.size, fixedNodeSlots: positions.size };
}
for (const e of events) for (const c of e.choices) {
  if (!effects(c).upgradeRandomCard) assert.equal(engine.eventUpgradeTargets(engine.createRun({ seed: 2 }), c), null);
}
console.log(JSON.stringify(summary));
