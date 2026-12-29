'use strict';
// F-P1-2。以产品版本命名合成档。格式号由 app.js 的 v2/v3/v4 分支决定。
// 不读取玩家文件，不调用启动入口。只在内存中模拟旧键与独立键、写入和重新打开。
const assert = require('node:assert/strict');
const vm = require('node:vm');
const { read, clone, part, DATA, buildData, scope } = require('./offline_rules.cjs');
const retest = buildData('--isolated');
const root = 'FogLamp/mature-template/v2', isolated = retest.retestStorage;
assert.ok(!Object.hasOwn(DATA, 'retestStorage'), '正式构建必须直接使用默认键');
assert.equal(isolated, 'FogLamp/retest36/v1');
const clock = 1800000000000;
const slotKey = (key, i) => key + (i ? '/bookmark-' + i : '');
const scripts = ['night_desk', 'river_lending', 'river_rules', 'shadow_plays', 'shadow_lines',
  'shadow_rules', 'keeper_letters', 'deck_case', 'loadouts', 'story_readings'].map(name =>
  new vm.Script(read('src/' + name + '.js'), { filename: name + '.js' }));
const code = new vm.Script(part('  var DATA = window.FOG_DATA;', '  var wrap =') +
  part('  var combat = window.createCombatEngineV3', '  if (CutinGachaFx &&') +
  part('  var ROLES =', '  var ROLE_NAMES =') +
  part('  var Q_ALL =', '  function addOilToBelt(') +
  part('  function spireBookmark(', '  function rememberBattle(') +
  part('  function makeNavigation()', '  function createPartyTrainV3()') +
  part('  function wrongVocabCount()', '  var borrowerEntries ='), { filename: 'app.save.js' });
function open(storage, useIsolated = false) {
  const data = useIsolated ? retest : DATA;
  const ctx = scope(data, { ui: null, Date: class extends Date { static now() { return clock; } } });
  ctx.window.localStorage = {
    getItem: k => storage.has(k) ? storage.get(k) : null,
    setItem: (k, v) => storage.set(k, String(v))
  };
  ctx.window.createNavV3 = require('../src/natural_nav_v3.js');
  for (const script of scripts) script.runInContext(ctx);
  code.runInContext(ctx);
  return ctx;
}
function finite(obj, label = 'save') {
  if (typeof obj === 'number') assert.ok(Number.isFinite(obj), label + ' 出现非有限数');
  if (obj && typeof obj === 'object') for (const [k, v] of Object.entries(obj)) finite(v, label + '.' + k);
}
const h = open(new Map());
const [q1, q2, q3] = DATA.english.questions.map(q => q.id);
const simple = {
  [q1]: { seen: 4, right: 3, wrong: 1, streak: 2, status: 'mastered' },
  [q2]: { seen: 2, right: 1, wrong: 1, streak: 0, status: 'wrong' }
};
const vocab = { ...simple, [q3]: h.haggleSm2.updateSm2Record(null, true, clock - 45000) };
const base = { started: true, onboardingDone: true, hero: 'painter', signer: 'painter', level: 6,
  xp: 111, shards: 317, hp: 40, night: 2, tier: 'L2', signed: true, cabinetAligned: true,
  visitedZones: { hall: true, street: true, corridor: true }, unlockedZones: { bridge: true, corridor: true },
  discoveredSecrets: { corridor_shelf_gap: true }, openedChests: { chest_corridor_enchant_bookmark: true },
  wordForge: { seals: { swift: 2, piercing: 1 } }, vocab: simple,
  allocatedStats: { atk: 1, def: 2, vit: 3, spd: 4, lck: 5 }, dir: -1, x: 980, lane: 'main' };
const results = { versions: {}, roundTrips: 0, legacyHiddenRoutes: 0, positionChecks: 0, reentryChecks: 0,
  activeSlots: [], protectedReads: 0 };
function roundTrip(label, raw, slot = 0, isolatedKey = false) {
  const prefix = isolatedKey ? isolated : root, key = slotKey(prefix, slot);
  const other = isolatedKey ? root : isolated;
  const stored = new Map([[prefix + '/active', String(slot)], [other + '/active', '2']]);
  for (let i = 0; i < 3; i++) {
    stored.set(slotKey(other, i), JSON.stringify({ v: 4, shards: 900 + i }));
    stored.set(slotKey(prefix, i), JSON.stringify({ v: 4, shards: 800 + i }));
  }
  stored.set(key, JSON.stringify(raw));
  const original = new Map(stored);
  const c = open(stored, isolatedKey), s = c.S;
  assert.equal(c.readBlocked, false, label + ' 读取受阻 ' + c.saveWarning);
  assert.equal(c.SAVE_ROOT, prefix);
  assert.equal(c.STORAGE_KEY, key);
  if (raw.onboardingDone) {
    const info = c.listBookmarks()[slot];
    assert.ok(info.played && info.detail.startsWith(c.V3_MAP_BY_ID[s.mapId].name), label + ' 首次存档前的书签地点');
  }
  assert.deepEqual(stored, original, label + ' 只读不得回写');
  assert.equal(s.v, 4);
  for (const name of ['night', 'level', 'xp', 'shards', 'hero', 'signer', 'hp', 'dir', 'tier', 'signed', 'cabinetAligned']) {
    if (name in raw) assert.equal(s[name], raw[name], label + ' 字段 ' + name);
  }
  assert.ok(c.V3_MAP_BY_ID[s.mapId] && s.zoneId === c.V3_MAP_BY_ID[s.mapId].zoneId);
  assert.ok(s.visitedMaps[s.mapId] && s.unlockedMaps[s.mapId] && s.mapDiscovery[s.zoneId]);
  const loc = c.makeNavigation().state();
  assert.equal(loc.mapId, s.mapId);
  assert.equal(loc.routeId, s.routeId);
  assert.equal(loc.x, s.x);
  const dash = c.haggleSm2.getStudyDashboard(s.vocab, clock);
  assert.equal(dash.totalWords, 150);
  assert.equal(c.wrongVocabCount(), dash.counts.wrong);
  assert.equal(dash.seenTotal, Object.keys(s.vocab).length);
  if (raw.vocab) for (const [id, rec] of Object.entries(raw.vocab)) {
    if (rec != null) assert.deepEqual(clone(s.vocab[id]), clone(rec), '保留词本 ' + id);
  }
  if (raw.wordForge) assert.equal(s.wordForge.seals.swift, raw.wordForge.seals.swift);
  if (raw.spireRun) assert.deepEqual(clone(s.spireRun), clone({ oils: s.oils, ...raw.spireRun }));
  if (!raw.theatre) assert.deepEqual(clone(c.window.FogTheatreRules.tally(s.theatre)), { done: 0, gold: 0, active: 0 });
  assert.equal(s.theatre.entries.length, 12);
  finite(s);
  finite(loc);
  finite(dash);
  finite(c.computeTotalStats());
  assert.equal(c.persist(), true, label + ' 回写失败');
  assert.equal(stored.size, original.size, '迁移不可另开新键');
  for (const [k, value] of original) if (k !== key) assert.equal(stored.get(k), value, label + ' 串档 ' + k);
  const serialized = JSON.parse(stored.get(key));
  assert.deepEqual(serialized, clone(s));
  const again = open(stored, isolatedKey);
  assert.equal(again.readBlocked, false);
  assert.deepEqual(clone(again.S), serialized, label + ' 二次打开后丢字段或重复结算');
  assert.ok(again.listBookmarks()[slot].played);
  assert.equal(again.persist(), true);
  assert.deepEqual(JSON.parse(stored.get(key)), serialized, label + ' 二次写入应幂等');
  results.roundTrips++;
  return again;
}
// 1.0 的 v3 主线，以及仍可进入同一迁移链的更早 v2 五维属性。
const original = { ...base, v: 3, zone: 'corridor', deepCorridor: true,
  customDecks: { painter: ['precise_strike+', { id: 'ink_mark', uid: 'ink_named', enchant: 'swift' }] } };
const first = roundTrip('1.0', original);
assert.equal(first.S.mapId, 'corridor_deep');
assert.deepEqual(clone(first.S.legacyV3), { zone: 'corridor', lane: 'main', x: 980 });
assert.equal(first.S.customDecks.painter[0].upgraded, true);
assert.equal(first.S.customDecks.painter[1].uid, 'ink_named');
assert.equal(first.S.customDecks.painter[1].enchant, 'swift');
assert.ok(first.S.flags.night4_unlock && first.S.flags.cabinetAligned && first.S.mapDiscovery.bridge);
assert.ok(first.S.openedChests.chest_corridor_enchant_bookmark && first.S.openedChests.hp_rw_hp_corridor_shelf_gap);
const reviewed = first.haggleSm2.updateSm2Record(first.S.vocab[q2], true, clock);
assert.equal(reviewed.seen, 3);
assert.equal(reviewed.right, 2);
assert.equal(reviewed.wrong, 1);
finite(reviewed);
results.versions['1.0'] = 'v3 -> v4';
const v2 = roundTrip('v2', { ...base, v: 2, zone: 'bridge', indoorWorkshop: true,
  allocatedStats: { lumen: 1, ward: 2, vitality: 3, insight: 4, fortune: 5 } });
assert.deepEqual(clone(v2.S.allocatedStats), base.allocatedStats);
assert.equal(v2.S.mapId, 'workshop_indoor');
assert.deepEqual(clone(v2.S.oils), [null, null, null]);

// 主线层、子地图、明确的新版地图编号优先，未知区域仍保留旧坐标和原区域名。
for (const [zone, opt, expected] of [
  ['hall', {}, 'hall_entry'], ['street', {}, 'street_west'], ['corridor', {}, 'corridor_front'],
  ['vault', {}, 'vault_pier'], ['bookbinder', {}, 'binder_shop'], ['bridge', {}, 'bridge_upper'],
  ['binder', { atClockBack: true }, 'clock_back'], ['bookbinder', { atClockBack: true }, 'clock_back'],
  ['corridor', { mapId: 'hall_annex', lane: 'back' }, 'hall_annex'], ['unknown', {}, 'street_west']
]) {
  const c = roundTrip('主线 ' + expected, { ...base, v: 3, zone, ...opt });
  assert.equal(c.S.legacyV3.zone, zone);
  assert.equal(c.S.mapId, expected);
  assert.equal(c.S.routeId, 'main');
  assert.equal(c.S.x, base.x);
}
// 只运行导航规则。验证旧箱子已领、未领和奖励种类改变时，重进暗道是否仍发发现事件。
function checkReentry(c, hp, expected) {
  const nav = c.makeNavigation();
  for (const count of [expected, 0]) {
    nav.setPosition(hp.entry.route, hp.entry.x, 1);
    const events = nav.enterHidden(hp.id);
    assert.equal(nav.state().hiddenActive, hp.id);
    assert.equal(events.filter(e => e.type === 'discovery' && e.id === hp.id).length, count);
    results.reentryChecks++;
  }
}
// 后景暗路在 v3 沿用区域名；新地图上的同一路段按原区间比例还原，并保留旧记录。
for (const [zone, stage, oldId, map, hidden, chest] of [
  ['street', {}, 'street_alley_terrace', 'street_west', 'hp_street_alley', 'chest_street_terrace_oil'],
  ['corridor', {}, 'corridor_shelf_gap', 'corridor_front', 'hp_corridor_shelf_gap', 'chest_corridor_enchant_bookmark'],
  ['corridor', { deepCorridor: true }, 'corridor_deep_shelf_bypass', 'corridor_deep', 'hp_corridor_deep_bypass'],
  ['bridge', {}, 'bridge_underpass_bank', 'bridge_under', 'hp_bridge_pier_shrine', 'chest_bridge_underpass_iron'],
  ['bookbinder', {}, 'bookbinder_attic_ladder', 'binder_attic', 'hp_binder_attic_ladder', 'chest_bookbinder_attic_oil'],
  ['bookbinder', { atClockBack: true }, 'clockback_gear_catwalk', 'clock_back', 'hp_clockback_gear_catwalk']
]) {
  const path = DATA.mapV2.zones[zone].secretPaths.find(p => p.id === oldId);
  const x = (path.entryX + path.exitX) / 2, hp = h.V3_HIDDEN_BY_ID[hidden];
  const fixture = { ...base, v: 3, zone, ...stage, lane: 'back', x, discoveredSecrets: { [oldId]: true }, openedChests: {} };
  const r = roundTrip(oldId, fixture);
  assert.equal(r.S.mapId, map);
  assert.equal(r.S.routeId, hp.route.id);
  assert.equal(r.makeNavigation().state().hiddenActive, hidden);
  assert.equal(r.S.legacyV3.x, x);
  assert.equal(r.S.legacyV3.lane, 'back');
  assert.equal(r.S.discoveredSecrets[oldId], true);
  const points = hp.route.groundPoints;
  assert.equal(r.S.x, Math.round((points[0][0] + points[points.length - 1][0]) / 2));
  const left = points[0][0], right = points[points.length - 1][0];
  for (const [t, expected] of [[-1, left], [0, left], [0.25, (3*left+right)/4], [0.75, (left+3*right)/4], [1, right], [2, right]]) {
    const pos = r.legacySavePosition({ ...fixture, x: path.entryX + t * (path.exitX - path.entryX) });
    assert.deepEqual(clone(pos), { mapId: map, routeId: hp.route.id, x: Math.round(expected) });
    results.positionChecks++;
  }
  assert.equal(r.S.openedChests['hp_rw_' + hidden], undefined, '只发现不算开箱');
  assert.equal(r.S.flags[hp.flag], undefined, '未领的奖励必须还能触发');
  checkReentry(r, hp, 1);
  if (chest) {
    const c = roundTrip(oldId + ' 已领取', { ...fixture, openedChests: { [chest]: true } });
    assert.ok(c.S.openedChests[chest]);
    if (zone === 'street') {
      assert.ok(c.S.openedChests.chest_street_terrace);
      assert.equal(c.S.flags[hp.flag], undefined, '琥珀灯油不能抵扣新暗道的残卷');
    } else {
      assert.ok(c.S.flags[hp.flag] && c.S.openedChests['hp_rw_' + hidden]);
    }
    checkReentry(c, hp, zone === 'street' ? 1 : 0);
  }
  results.legacyHiddenRoutes++;
}

// 1.2 起沿用 v4 地图，旧尖塔的节点、卡牌和随机数不可重新生成。
function tower(kind) {
  const e = h.spireEngine;
  const r = e.createRun({ seed: 32, roleId: 'painter', ascension: 2, hp: 42, shards: 500 });
  const n = r.nodes.find(n => n.type === (kind === 'shop' ? 'merchant' : 'battle'));
  Object.assign(r, { currentNodeId: n.id, currentFloor: n.floor, visitedPath: [n.id] });
  n.visited = true;
  if (kind === 'draft') { n.cleared = true; e.generateCardDraft(r, 'battle'); }
  if (kind === 'shop') {
    e.buildMerchantInventory(r);
    e.setMerchantDiscount(r, 30);
    assert.ok(e.buyMerchantItem(r, r.merchantInventory.items[0].key).ok);
  }
  if (kind === 'bookmark') {
    r.battleBookmark = { nodeId: n.id, targetIdx: 0, battle: { schemaVersion: 'foglamp.combat.v3',
      encounterId: n.encounterId, turn: 3, enemies: [{ hp: 8 }], derived: {}, heroStatuses: {},
      hand: [{ id: 'reading_guard' }], drawPile: [], discardPile: [], exhaustPile: [], oils: r.oils.slice() } };
  }
  return r;
}
const modern = { ...base, v: 4, vocab, mapId: 'bridge_upper', zoneId: 'bridge', zone: 'bridge',
  spawnId: 'bridge_upper__hub', routeId: 'main', mapDiscovery: { bridge: true, vault: true },
  visitedMaps: { bridge_upper: true, vault_pier: true }, unlockedMaps: { bridge_upper: true, vault_pier: true },
  flags: { shelf_note: true }, borrowersFound: { lm_hallannex_borrower: true }, spireClears: 2, spireMaxAscension: 3,
  spireRun: tower('draft'), oils: ['oil_amber_spark', null, 'oil_doom_ink'] };
const v12 = roundTrip('1.2', modern, 1);
assert.equal(v12.S.legacyV3, null);
assert.ok(v12.S.visitedMaps.vault_pier && v12.S.borrowersFound.lm_hallannex_borrower && v12.S.flags.shelf_note);
assert.equal(v12.S.spireClears, 2);
assert.equal(v12.S.spireMaxAscension, 3);
assert.equal(v12.S.spireRun.pendingDraft.choices.length, 3);
assert.deepEqual(v12.spireEngine.getReachableNodeIds(v12.S.spireRun), []);
assert.match(v12.listBookmarks()[1].detail, /待选牌/);
results.versions['1.2'] = 'v4 + spire draft';
// 旧引擎过渡期的 v3 尖塔档未带独立油槽时才从主线补齐。
const legacyTower = tower('shop');
delete legacyTower.oils;
const early = roundTrip('v3 尖塔', { ...original, spireRun: legacyTower, oils: modern.oils });
assert.deepEqual(clone(early.S.spireRun.oils), modern.oils);
assert.notEqual(early.S.spireRun.oils, early.S.oils);

// 1.3 夜航、尖塔库存和词本在同一枚书签内共存。
const river = h.riverRules.normalize();
river.thread = 12;
river.records[0].runs = 2;
river.records[0].routes = ['0243', ''];
river.records[0].stitch = { stat: 'vit', value: 2 };
river.loans.notes[DATA.river.readers[0].anchor] = { out: false, ready: false, read: 1 };
river.trip = h.riverRules.trip(0, false, 'painter', q1, 817);
Object.assign(river.trip, { steps: 1, path: '0', pos: 15, tide: 1 });
const voyage = { ...modern, river: clone(river), spireRun: tower('shop') };
const v13 = roundTrip('1.3', voyage, 2);
assert.deepEqual(clone(v13.S.river), voyage.river);
assert.match(v13.listBookmarks()[2].detail, /归架 1\/4.*系船/);
const shop = v13.S.spireRun;
assert.ok(v13.spireEngine.enterNode(shop, shop.currentNodeId).ok);
assert.deepEqual(clone(shop), voyage.spireRun);
assert.equal(v13.spireEngine.buyMerchantItem(shop, shop.merchantInventory.items[0].key).reason, 'already_sold');
assert.equal(shop.merchantDiscountPct, 30);
results.versions['1.3'] = 'v4 + voyage + shop';

// 原版 1.4 保存的戏票、最佳纸带、待续动作、已计分台词、回信、牌谱和塔内回合书签。
const theatre = h.window.FogTheatreRules.normalize();
Object.assign(theatre, { index: 1, guided: false, post: 1, trim: 1, lineTier: 1 });
for (const entry of theatre.entries.slice(0, 3)) entry.done = true;
Object.assign(theatre.entries[0], { gold: true, best: [['card', 2, 0], ['card', 0, 0]], trail: [['card', 2, 0]], track: 1 });
theatre.entries[0].lines[1] = { done: true, miss: 4, hint: false, scored: -1 };
const cards = DATA.combat.roles.painter.deck.map((id, i) => ({ uid: 'old_' + i, id, upgraded: i === 0, enchant: i === 1 ? 'swift' : null }));
const gear = clone(h.S.equippedGear);
const preset = { cards: cards.map(({ id, uid }) => ({ id, uid })), gear };
const complete = { ...voyage, spireRun: tower('bookmark'), theatre: clone(theatre), customDecks: { painter: cards },
  loadouts: { painter: [preset] }, deckShelves: { painter: [{ uid: 'aside', id: 'precise_strike', enchant: 'swift', upgraded: true }] } };
for (const testRoot of [false, true]) for (const i of [0, 1, 2]) {
  const current = roundTrip('1.4 原版字段', complete, i, testRoot);
  assert.deepEqual(clone(current.S.theatre), complete.theatre);
  assert.deepEqual(clone(current.S.river), voyage.river);
  assert.deepEqual(clone(current.S.customDecks.painter), cards);
  assert.deepEqual(clone(current.S.loadouts.painter[0]), preset);
  assert.deepEqual(clone(current.S.deckShelves.painter), complete.deckShelves.painter);
  assert.equal(current.spireBookmark(current.S.spireRun).battle.turn, 3);
  assert.match(current.listBookmarks()[i].detail, /回合 3.*归架 1\/4.*戏票 3\/12.*可续演/);
  if (!testRoot) results.activeSlots.push(i);
}
results.versions['1.4.0'] = 'v4 + theatre + loadout + tower bookmark';

// 1.0 的旧存储只有主键，没有 /active 或额外的书签槽。首次读写不得要求先选书签。
const single = new Map([[root, JSON.stringify(original)]]);
const earlyBook = open(single);
assert.equal(earlyBook.activeSlot, 0);
assert.equal(earlyBook.STORAGE_KEY, root);
assert.equal(earlyBook.S.mapId, 'corridor_deep');
assert.equal(earlyBook.persist(), true);
assert.deepEqual([...single.keys()], [root]);
assert.deepEqual(clone(open(single).S), clone(earlyBook.S));

// 08A–08C 的离线对照。只模拟最后一击的战斗结果，封票、序列化和重新载入走实际规则。
function finishFirstTicket(c) {
  const rules = c.window.FogTheatreRules;
  const { engine } = rules;
  const frame = { stats: { cards: 1, lost: 0, multi: 0 }, b: {
    roleId: 'lantern', heroHp: 9, turn: 1, block: 6, hand: [{ id: 'shield_flash' }],
    enemies: [{ alive: true, hp: 9, armor: 0, statuses: { doom: 0 } }]
  } };
  const show = { pos: 1, frames: [null, frame], tape: [['card', 2, 0]], review: false };
  const { previewPlay, playCard } = engine;
  try {
    engine.previewPlay = () => ({ canAfford: true, card: engine.getCard('shield_flash'), targetMode: 'enemy', targetIndex: 0 });
    engine.playCard = b => {
      Object.assign(b.enemies[0], { hp: 0, alive: false });
      b.result = 'win';
      return { killCount: 1, finalDmg: 9, drawn: [] };
    };
    const outcome = rules.move(c.S.theatre, 0, show, ['card', 0, 0]);
    assert.equal(outcome.newTicket, true);
    assert.equal(outcome.newGold, true);
  } finally {
    Object.assign(engine, { previewPlay, playCard });
  }
}
const upgrade = { root, source: 'synthetic 1.3', slots: [], simulatedFinalHit: true };
for (const slot of [0, 1, 2]) {
  const key = slotKey(root, slot);
  const memory = new Map([[root + '/active', String(slot)]]);
  for (const i of [0, 1, 2]) memory.set(slotKey(root, i), JSON.stringify({ ...voyage, shards: 330 + i }));
  for (const other of ['FogLamp/retest34/v2', 'FogLamp/retest35/v1', isolated]) {
    memory.set(other + '/active', '1');
    for (const i of [0, 1, 2]) memory.set(slotKey(other, i), JSON.stringify({ ...complete, shards: 1000 + i }));
  }
  // 08A 记录同一键下的旧位置、词本、行程和其余书签。
  const snapshot = new Map(memory), before = JSON.parse(snapshot.get(key));
  assert.equal(before.theatre, undefined);
  // 08B 不做键名替换或数据预处理，首次只读后确认各系统及新戏台。
  const c = open(memory);
  assert.equal(c.readBlocked, false);
  assert.equal(c.STORAGE_KEY, key);
  assert.deepEqual(memory, snapshot);
  assert.equal(c.window.FogTheatreRules.tally(c.S.theatre).done, 0);
  const compareProgress = loaded => {
    assert.equal(loaded.activeSlot, slot);
    assert.equal(loaded.STORAGE_KEY, key);
    for (const name of ['night', 'hero', 'shards', 'mapId', 'routeId', 'x', 'vocab', 'river', 'spireRun']) {
      assert.deepEqual(clone(loaded.S[name]), before[name], '升级需保留 ' + name);
    }
    assert.equal(loaded.makeNavigation().state().mapId, before.mapId);
  };
  compareProgress(c);
  // 08C 封票后完全重建内存环境，确认新票留存且其他所有键不变。
  finishFirstTicket(c);
  assert.equal(c.persist(), true);
  const reopened = open(memory);
  compareProgress(reopened);
  assert.equal(reopened.window.FogTheatreRules.tally(reopened.S.theatre).done, 1);
  assert.deepEqual(clone(reopened.S.theatre.entries[0].best), [['card', 2, 0], ['card', 0, 0]]);
  assert.equal(memory.size, snapshot.size);
  for (const [k, v] of snapshot) if (k !== key) assert.equal(memory.get(k), v, '误写 ' + k);
  upgrade.slots.push(slot);
}
results.sameKeyUpgrade = upgrade;

// 空词本与空占位符不应使错词数、奖励或下一轮复习崩溃。无法识别的输入不回写。
for (const raw of [null, [], { [q1]: null, [q2]: simple[q2] }]) {
  const c = roundTrip('词本占位', { ...original, vocab: raw });
  assert.deepEqual(clone(c.S.vocab), raw && raw[q2] ? { [q2]: simple[q2] } : {});
}
for (const raw of ['{broken', '{"v":7}', '{"v":4,"vocab":"bad"}', '{"v":3,"vocab":[{"seen":2}]}']) {
  const memory = new Map([[root, raw]]);
  const c = open(memory);
  assert.equal(c.readBlocked, true);
  assert.equal(c.persist(), false);
  assert.equal(memory.get(root), raw);
  results.protectedReads++;
}
const oldOnly = new Map([[root, JSON.stringify(voyage)]]);
const separate = open(oldOnly, true);
assert.equal(separate.S.started, false);
assert.equal(separate.S.spireRun, null);
assert.equal(separate.persist(), true);
assert.deepEqual(JSON.parse(oldOnly.get(root)), voyage);
assert.ok(oldOnly.has(isolated));
results.isolatedDoesNotImport = true;
console.log(JSON.stringify(results));
