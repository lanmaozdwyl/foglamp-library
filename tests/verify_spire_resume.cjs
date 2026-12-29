// 从正式入口载入引擎与 SVG 渲染器，避免只测到工作包中的副本。
const assert = require('node:assert/strict');
const { createSpireRunEngine } = require('../src/spire_run_engine.js');
const { renderSpireMapSvg, computeLayout } = require('../src/spire_map_renderer.js');
const combat = require('../data/combat_bundle_v3.json');
const engine = createSpireRunEngine(combat, require('../data/cards_expansion_v110.json'));
const reload = run => JSON.parse(JSON.stringify(run));
const totals = { runs: 0, nodes: 0, shops: 0, picks: 0, skips: 0 };

function checkMap(run) {
  const reachable = engine.getReachableNodeIds(run);
  const svg = renderSpireMapSvg(run, { reachableNodeIds: reachable });
  const buttons = Array.from(svg.matchAll(/data-act="spireNode" data-k="([^"]+)"/g), m => m[1]);
  assert.deepEqual(buttons.sort(), reachable.slice().sort());
  assert.equal(run.visitedPath.length, run.currentFloor);
  return reachable;
}

function checkDraft(run, skip) {
  const id = run.pendingDraft.choices[0].id;
  const next = run.edges.find(edge => edge.from === run.currentNodeId).to;
  const before = reload(run);
  assert.deepEqual(checkMap(run), []);
  assert.equal(engine.enterNode(run, next).ok, false);
  assert.deepEqual(run, before);
  if (skip) {
    assert.ok(engine.skipDraft(run).ok);
    assert.equal(run.shards, before.shards + 15);
    assert.deepEqual(run.deck, before.deck);
    totals.skips++;
  } else {
    assert.ok(engine.pickDraftCard(run, id).ok);
    assert.equal(run.deck.length, before.deck.length + 1);
    assert.equal(run.deck[before.deck.length].id, id);
    assert.equal(run.shards, before.shards);
    totals.picks++;
  }
  const after = reload(run);
  assert.equal(engine.skipDraft(run).ok, false);
  assert.equal(engine.pickDraftCard(run, id).ok, false);
  assert.deepEqual(run, after);
  assert.ok(checkMap(run).includes(next));
}

function traverse(seed, roleId, ascension) {
  let run = engine.createRun({ seed, roleId, ascension, shards: 2000 });
  assert.ok(computeLayout(run).nodes.some(n => n.reachable));
  assert.ok(!computeLayout(run, { reachableNodeIds: [] }).nodes.some(n => n.reachable));
  for (let floor = 1; floor <= 10; floor++) {
    const choices = checkMap(run);
    const id = choices[(seed + floor) % choices.length];
    const { ok, node } = engine.enterNode(run, id);
    assert.ok(ok);
    assert.equal(node.floor, floor);
    if (node.type === 'merchant') {
      engine.setMerchantDiscount(run, 30);
      const card = run.merchantInventory.items.find(item => item.kind === 'card');
      assert.ok(engine.buyMerchantItem(run, card.key).ok);
      totals.shops++;
    }
    // 暂离、序列化、重进同层。路径、随机数、折扣和已购标记都应保持。
    const saved = reload(run);
    run = reload(saved);
    assert.deepEqual(checkMap(run), [id]);
    assert.ok(engine.enterNode(run, id).ok);
    assert.deepEqual(run, saved);

    const result = engine.completeNode(run, id, { victory: true, skipDraft: node.type === 'boss' });
    assert.ok(result.ok);
    const cleared = reload(run);
    run = reload(cleared);
    assert.equal(engine.completeNode(run, id, { hpAfter: 1, shardsEarned: 100 }).ok, false);
    assert.deepEqual(run, cleared);
    if (node.type === 'battle' || node.type === 'elite') checkDraft(run, (seed + floor) % 2 === 0);
    totals.nodes++;
  }
  assert.equal(run.status, 'victory');
  assert.deepEqual(checkMap(run), []);
  assert.equal(new Set(run.visitedPath).size, 10);
  totals.runs++;
}

for (const role of Object.keys(combat.roles)) {
  for (let asc = 0; asc <= 5; asc++) {
    for (let i = 1; i <= 3; i++) traverse(1009 * i + 83 * asc, role, asc);
  }
}
assert.ok(totals.shops && totals.skips && totals.picks);
// 同一节点重进后继续原题。其他碑的题号不可代入，旧票据也不能重复结算。
const { createHaggleSm2Rules } = require('../src/merchant_haggle_and_sm2.js');
const english = require('../data/english_bank_v2.json');
const rules = createHaggleSm2Rules(english, require('../data/word_enchantments.json'),
  require('../data/haggle_and_sm2_data.json'));
for (const spec of rules.getTabletRiddles()) {
  const pool = Object.values(spec.question_pools_by_tier).flat();
  const other = english.questions.find(q => !pool.includes(q.id));
  const wrongPool = rules.startTabletRiddle(spec.id, {}, 'L1', spec.id, other.id);
  assert.ok(pool.includes(wrongPool.question.id));
  const start = rules.startTabletRiddle(spec.id, {}, 'L1', spec.id);
  const resumed = rules.startTabletRiddle(spec.id, {}, 'L3', spec.id, start.question.id);
  assert.deepEqual(resumed.question, start.question);
  assert.ok(rules.submitTabletRiddle(resumed.ticket, 0).ok);
  assert.equal(rules.submitTabletRiddle(start.ticket, 0).reason, 'riddle_node_already_resolved');
  assert.equal(rules.startTabletRiddle(spec.id, {}, 'L1', spec.id).ok, false);
}
console.log('PASS', totals, 'riddles', rules.getTabletRiddles().length);
