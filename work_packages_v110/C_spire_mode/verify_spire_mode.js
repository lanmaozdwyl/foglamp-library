// 《雾灯图书馆》v1.1.0 钟楼尖塔分支爬塔试炼引擎离线全覆盖校验（WebView 87 / ES5 安全语法）
'use strict';

var fs = require('fs');
var path = require('path');
var assert = require('assert');

var DIR = __dirname;
var ROOT = path.resolve(DIR, '../..');

var combatBundleV3 = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/combat_bundle_v3.json'), 'utf8'));
var progressionV2 = JSON.parse(fs.readFileSync(path.join(ROOT, 'work_packages/C_combat_v3/progression_v2.json'), 'utf8'));
var expansionV110 = JSON.parse(fs.readFileSync(path.join(DIR, 'cards_expansion_v110.json'), 'utf8'));

var combatMod = require(path.join(ROOT, 'src/combat_engine_v3.js'));
var spireMod = require(path.join(DIR, 'spire_run_engine.js'));

var spireEngine = spireMod.createSpireRunEngine(combatBundleV3, expansionV110);
var mergedBundle = JSON.parse(JSON.stringify(combatBundleV3));
mergedBundle.cards = spireMod.mergeExpansionCards(combatBundleV3, expansionV110);
var combatEngine = combatMod.createCombatEngineV3(mergedBundle, progressionV2);

var passed = [];

function section(name, fn) {
  fn();
  passed.push(name);
  console.log('PASS [' + passed.length + '] ' + name);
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
    assert.strictEqual(forbidden[i].re.test(stripped), false, path.basename(filePath) + ' has forbidden syntax: ' + forbidden[i].name);
  }
}

// 1. WebView 87 语法红线扫描
section('WebView 87 禁令语法静态扫描', function () {
  checkWebView87Source(path.join(DIR, 'spire_run_engine.js'));
  checkWebView87Source(path.join(DIR, 'verify_spire_mode.js'));
});

// 2. 6 张高协同新卡契约与 36 卡合并校验
section('6 张高协同新卡契约校验（全卡池 30 → 36 张，均含 + 强化版）', function () {
  assert.strictEqual(expansionV110.schema_version, 'foglamp.cards_expansion.v110');
  assert.strictEqual(expansionV110.cards.length, 6);
  assert.strictEqual(mergedBundle.cards.length, 36, 'merged pool must be 36 unique cards');

  var expectedIds = [
    'lantern_vigil_oath',
    'lantern_radiant_bash',
    'painter_ink_storm',
    'painter_final_chapter',
    'clock_chrono_loop',
    'clock_split_second'
  ];
  var byRole = { lantern: 0, painter: 0, clockmaker: 0 };
  for (var i = 0; i < expectedIds.length; i++) {
    var c = spireEngine.getCard(expectedIds[i]);
    assert(c, 'missing expansion card: ' + expectedIds[i]);
    assert(byRole[c.source] !== undefined, 'unexpected source: ' + c.source);
    byRole[c.source]++;
    assert(c.upgrade && typeof c.upgrade.name === 'string' && c.upgrade.name.indexOf('+') >= 0, 'missing + upgrade: ' + c.id);
    assert(Array.isArray(c.tags) && c.tags.length > 0);
    // 验证能在 combat_engine_v3 中无错解析基础版与 + 升级版
    var baseInst = combatEngine.getCard(c.id, false);
    var upInst = combatEngine.getCard(c.id + '+', false);
    assert(baseInst && upInst && upInst.upgraded === true);
  }
  assert.deepStrictEqual(byRole, { lantern: 2, painter: 2, clockmaker: 2 });

  // 验证特定核心字段
  assert.strictEqual(spireEngine.getCard('lantern_vigil_oath').power_turn_block, 4);
  assert.strictEqual(spireEngine.getCard('lantern_vigil_oath').gain_thorns, 2);
  assert.strictEqual(spireEngine.getCard('painter_ink_storm').target, 'all_enemies');
  assert.strictEqual(spireEngine.getCard('painter_ink_storm').ink_double_doom, true);
  assert.strictEqual(spireEngine.getCard('painter_final_chapter').double_doom, true);
  assert.strictEqual(spireEngine.getCard('painter_final_chapter').exhaust, true);
  assert.strictEqual(spireEngine.getCard('clock_chrono_loop').type, 'power');
  assert.strictEqual(spireEngine.getCard('clock_split_second').cost, 0);
  assert.strictEqual(spireEngine.getCard('clock_split_second').kept_double_damage, true);
});

// 3. 10 层 × 3 列分支爬塔路线图连通性、无孤点、无交叉边、规则必现校验（50 个种子）
section('50 组随机种子 10 层分支路线图拓扑连通性与无孤点校验', function () {
  var roles = ['lantern', 'painter', 'clockmaker'];
  for (var s = 0; s < 50; s++) {
    var run = spireEngine.createRun({
      roleId: roles[s % 3],
      ascension: s % 6,
      seed: 202600 + s * 17
    });
    assert.strictEqual(run.nodes.length, 28, '9*3 + 1 boss = 28 nodes');

    var nodeById = {};
    var floorMap = {};
    for (var i = 0; i < run.nodes.length; i++) {
      var n = run.nodes[i];
      nodeById[n.id] = n;
      if (!floorMap[n.floor]) floorMap[n.floor] = [];
      floorMap[n.floor].push(n);
      assert(n.floor >= 1 && n.floor <= 10);
      assert(n.col >= 0 && n.col <= 2);
      if (n.type === 'battle' || n.type === 'elite' || n.type === 'boss') {
        assert(typeof n.encounterId === 'string' && n.encounterId.length > 0);
      }
      if (n.type === 'event') {
        assert(typeof n.eventId === 'string' && n.eventId.length > 0);
      }
    }

    // 第 1 层普通战
    assert.strictEqual(floorMap[1].length, 3);
    for (var f1 = 0; f1 < 3; f1++) assert.strictEqual(floorMap[1][f1].type, 'battle');

    // 第 5 层含宝箱与营地
    var hasTreasure5 = false, hasCamp5 = false;
    for (var f5 = 0; f5 < floorMap[5].length; f5++) {
      var t5 = floorMap[5][f5].type;
      assert(t5 === 'treasure' || t5 === 'camp', 'floor 5 must be treasure or camp');
      if (t5 === 'treasure') hasTreasure5 = true;
      if (t5 === 'camp') hasCamp5 = true;
    }
    assert(hasTreasure5 && hasCamp5, 'floor 5 must have both treasure and camp');

    // 第 9 层营地，第 10 层 Boss
    for (var f9 = 0; f9 < floorMap[9].length; f9++) assert.strictEqual(floorMap[9][f9].type, 'camp');
    assert.strictEqual(floorMap[10].length, 1);
    assert.strictEqual(floorMap[10][0].type, 'boss');

    // 正向 BFS（从第 1 层出发到达全部 28 节点）& 反向 BFS（从第 10 层 Boss 反推覆盖全部 28 节点）
    var fwdAdj = {}, revAdj = {};
    for (var e = 0; e < run.edges.length; e++) {
      var ed = run.edges[e];
      var a = nodeById[ed.from], b = nodeById[ed.to];
      assert(a && b && b.floor === a.floor + 1, 'edges must advance exactly 1 floor');
      assert(Math.abs(a.col - b.col) <= 1, 'edges must connect adjacent columns');
      if (!fwdAdj[ed.from]) fwdAdj[ed.from] = [];
      if (!revAdj[ed.to]) revAdj[ed.to] = [];
      fwdAdj[ed.from].push(ed.to);
      revAdj[ed.to].push(ed.from);
    }

    var seenFwd = {}, qF = ['f1_c0', 'f1_c1', 'f1_c2'];
    for (var qi = 0; qi < qF.length; qi++) {
      var cur = qF[qi];
      if (seenFwd[cur]) continue;
      seenFwd[cur] = true;
      var nx = fwdAdj[cur] || [];
      for (var k = 0; k < nx.length; k++) qF.push(nx[k]);
    }
    assert.strictEqual(Object.keys(seenFwd).length, 28, 'all 28 nodes must be reachable from floor 1');

    var seenRev = {}, qR = ['f10_c1'];
    for (var ri = 0; ri < qR.length; ri++) {
      var curR = qR[ri];
      if (seenRev[curR]) continue;
      seenRev[curR] = true;
      var pv = revAdj[curR] || [];
      for (var m = 0; m < pv.length; m++) qR.push(pv[m]);
    }
    assert.strictEqual(Object.keys(seenRev).length, 28, 'all 28 nodes must have a path to floor 10 boss');

    // 确定性复现校验
    if (s === 0) {
      var runDup = spireEngine.createRun({ roleId: roles[0], ascension: 0, seed: 202600 });
      assert.deepStrictEqual(runDup.nodes, run.nodes);
      assert.deepStrictEqual(runDup.edges, run.edges);
    }
  }
});

// 4. 战后三选一选牌构筑（含稀有度权重、新卡扩展池、选牌与跳过）
section('战后经典三选一选牌（权重分布、新卡池覆盖、选牌与跳过）', function () {
  var run = spireEngine.createRun({ roleId: 'painter', ascension: 2, seed: 7777 });
  var expansionHits = 0;
  var bossCommonCount = 0;
  var bossHighCount = 0;

  for (var i = 0; i < 60; i++) {
    var dBattle = spireEngine.generateCardDraft(run, 'battle');
    assert.strictEqual(dBattle.choices.length, 3);
    assert(dBattle.choices[0].id !== dBattle.choices[1].id && dBattle.choices[1].id !== dBattle.choices[2].id && dBattle.choices[0].id !== dBattle.choices[2].id);
    for (var j = 0; j < 3; j++) {
      if (dBattle.choices[j].isExpansion) expansionHits++;
    }
    var dBoss = spireEngine.generateCardDraft(run, 'boss');
    for (var k = 0; k < 3; k++) {
      if (dBoss.choices[k].rarity === 'common') bossCommonCount++;
      if (dBoss.choices[k].rarity === 'epic' || dBoss.choices[k].rarity === 'legendary') bossHighCount++;
    }
  }
  assert(expansionHits > 0, 'v1.1.0 expansion cards must appear in card drafts');
  assert.strictEqual(bossCommonCount, 0, 'boss drafts must never offer common cards');
  assert(bossHighCount >= 120, 'boss drafts should heavily favor epic/legendary cards');

  var draft = spireEngine.generateCardDraft(run, 'elite');
  var pickId = draft.choices[0].id;
  var sizeBefore = run.deck.length;
  var picked = spireEngine.pickDraftCard(run, pickId);
  assert.strictEqual(picked.ok, true);
  assert.strictEqual(run.deck.length, sizeBefore + 1);
  // 禁止重复选同一轮三选一
  assert.strictEqual(spireEngine.pickDraftCard(run, draft.choices[1].id).ok, false);

  // 跳过选牌获得 +15 残卷
  spireEngine.generateCardDraft(run, 'battle');
  var shardsBefore = run.shards;
  var skipped = spireEngine.skipDraft(run);
  assert.strictEqual(skipped.ok, true);
  assert.strictEqual(run.shards, shardsBefore + 15);
});

// 5. 游商货架、英语砍价 7 折实时折后价与递增删牌服务
section('游商货架（4 卡 + 2 油 + 1 圣物）、英语砍价 7 折与递增删牌服务', function () {
  var run = spireEngine.createRun({ roleId: 'clockmaker', ascension: 1, seed: 8888, shards: 600 });
  var inv = spireEngine.buildMerchantInventory(run);
  var cardCount = 0, oilCount = 0, blessingCount = 0;
  for (var i = 0; i < inv.items.length; i++) {
    if (inv.items[i].kind === 'card') cardCount++;
    if (inv.items[i].kind === 'oil') oilCount++;
    if (inv.items[i].kind === 'blessing') blessingCount++;
  }
  assert.strictEqual(cardCount, 4, 'merchant must offer 4 cards');
  assert.strictEqual(oilCount, 2, 'merchant must offer 2 oils');
  assert.strictEqual(blessingCount, 1, 'merchant must offer 1 unowned blessing');
  assert.strictEqual(inv.baseRemoveCost, 75);
  assert.strictEqual(inv.removeCost, 75);

  // 模拟 D 组英语砍价成功：直接设置 run.merchantDiscountPct = 30，验证实时 7 折结算！
  run.merchantDiscountPct = 30;
  var firstCard = inv.items[0];
  var expectedDiscountPrice = Math.round(firstCard.basePrice * 0.7);
  var shardsBefore = run.shards;
  var buyRes = spireEngine.buyMerchantItem(run, firstCard.key);
  assert.strictEqual(buyRes.ok, true);
  assert.strictEqual(buyRes.paid, expectedDiscountPrice, 'must charge exact 30% discounted price');
  assert.strictEqual(run.shards, shardsBefore - expectedDiscountPrice);
  assert.strictEqual(spireEngine.buyMerchantItem(run, firstCard.key).reason, 'already_sold');

  // 购买灵油与圣物
  var oilBuy = spireEngine.buyMerchantItem(run, 'oil_0');
  assert.strictEqual(oilBuy.ok, true);
  assert(run.oils[0] !== null);
  var relBuy = spireEngine.buyMerchantItem(run, 'blessing_0');
  assert.strictEqual(relBuy.ok, true);
  assert.strictEqual(run.blessings.length, 1);

  // 7 折付费删牌：75 * 0.7 = 52.5 -> 53
  var deckBefore = run.deck.length;
  var targetUid = run.deck[0].uid;
  var remRes = spireEngine.removeDeckCardAtMerchant(run, targetUid);
  assert.strictEqual(remRes.ok, true);
  assert.strictEqual(remRes.paid, Math.round(75 * 0.7));
  assert.strictEqual(run.deck.length, deckBefore - 1);
  assert.strictEqual(run.removeCount, 1);
  // 同一游商限删一次
  assert.strictEqual(spireEngine.removeDeckCardAtMerchant(run, run.deck[0].uid).reason, 'remove_already_used');

  // 下次遇游商（无折扣）基础删牌价递增至 100
  run.merchantDiscountPct = 0;
  var inv2 = spireEngine.buildMerchantInventory(run);
  assert.strictEqual(inv2.baseRemoveCost, 100);
  assert.strictEqual(inv2.removeCost, 100);
});

// 6. 进阶 0~5 难度修饰与战斗注入校验
section('进阶 0~5 难度倍率与 combat_engine_v3 战斗状态注入校验', function () {
  var prevHpMult = 0;
  var prevReward = 0;
  for (var a = 0; a <= 5; a++) {
    var opts = spireEngine.applyAscensionToBattleOpts(a, 'clock_sanctum');
    assert.strictEqual(opts.ascension, a);
    assert.strictEqual(opts.encounterKind, 'boss');
    assert(opts.enemyHpMult >= prevHpMult, 'HP mult must be monotonic');
    assert(opts.shardRewardMult >= prevReward, 'reward mult must be monotonic');
    prevHpMult = opts.enemyHpMult;
    prevReward = opts.shardRewardMult;

    if (a >= 3) assert(opts.startAffliction !== null, 'A3+ bosses should inject startAffliction');
  }

  var b = combatEngine.startBattle('lantern', 'paper_sentry', 3, [], 60, { seed: 555, disableCrit: true });
  var baseHp = b.enemies[0].maxHp;
  var a5 = spireEngine.applyAscensionToBattleOpts(5, 'paper_sentry');
  a5.applyToBattle(b);
  assert.strictEqual(b.enemies[0].maxHp, Math.round(baseHp * 1.55));
  assert.strictEqual(b.enemies[0].statuses.strength, 4);
  assert(b.enemies[0].armor >= 6);
  var hasAfflict = b.hand.some(function (c) { return c.affliction === 'fog_burn'; });
  assert(hasAfflict, 'A5 should inject fog_burn affliction on opening hand');
});

// 7. 18 场完整 10 层爬塔通关模拟（3 职业 × 进阶 0~5，串联真实 combat_engine_v3 战斗结算）
section('18 场完整 10 层钟楼爬塔全流程模拟（3 职业 × 进阶 0~5，串联真实战斗引擎）', function () {
  var roles = ['lantern', 'painter', 'clockmaker'];
  var totalClearedRuns = 0;
  var totalNodesVisited = 0;
  var totalBattlesFought = 0;

  for (var ri = 0; ri < roles.length; ri++) {
    for (var asc = 0; asc <= 5; asc++) {
      var run = spireEngine.createRun({
        roleId: roles[ri],
        ascension: asc,
        seed: 9000 + ri * 100 + asc * 13,
        maxHp: 90,
        hp: 90,
        shards: 220,
        oils: ['oil_star_shield', 'oil_doom_ink', null]
      });

      var safety = 0;
      while (run.status === 'active' && safety < 15) {
        safety++;
        var choices = spireEngine.getReachableNodeIds(run);
        assert(choices.length > 0, 'active run must always have reachable next nodes');
        // 优先走游商/宝箱/奇遇/精英以覆盖所有节点类型
        var chosenId = choices[0];
        for (var ci = 0; ci < choices.length; ci++) {
          var cand = null;
          for (var ni = 0; ni < run.nodes.length; ni++) {
            if (run.nodes[ni].id === choices[ci]) { cand = run.nodes[ni]; break; }
          }
          if (cand && (cand.type === 'merchant' || cand.type === 'treasure' || cand.type === 'elite')) {
            chosenId = cand.id;
            break;
          }
        }

        var enter = spireEngine.enterNode(run, chosenId);
        assert.strictEqual(enter.ok, true);
        totalNodesVisited++;
        var node = enter.node;

        if (node.type === 'battle' || node.type === 'elite' || node.type === 'boss') {
          var b = combatEngine.startBattle(run.roleId, node.encounterId, 3, [], run.hp, {
            seed: run.seed + node.floor * 31,
            includeRoleBase: true,
            stats: { atk: 5 + asc, def: 5 + asc, vit: 4 + asc, spd: 5, lck: 5 },
            customDeck: run.deck,
            oils: run.oils,
            blessings: run.blessings
          });
          enter.battleOpts.applyToBattle(b);

          // 简明自动战斗代理
          var tGuard = 0;
          while (!b.result && tGuard < 25) {
            tGuard++;
            if (b.resonance >= 100) combatEngine.triggerResonance(b);
            if (b.result) break;
            if (b.vcCooldown === 0 && b.turn % 2 === 1) {
              var nextR = roles[(roles.indexOf(b.roleId) + 1) % 3];
              combatEngine.swapCompanionVC(b, nextR);
            }
            for (var p = 0; p < 8 && !b.result; p++) {
              var alive = combatEngine.getAliveEnemies(b);
              if (!alive.length) break;
              var played = false;
              for (var s = 0; s < b.hand.length; s++) {
                var pv = combatEngine.previewPlay(b, s, alive[0].index);
                if (pv && pv.canAfford && !pv.isLitSlot) {
                  combatEngine.playCard(b, s, alive[0].index);
                  played = true;
                  break;
                }
              }
              if (!played) break;
            }
            if (!b.result) combatEngine.endTurn(b, 0);
          }

          totalBattlesFought++;
          assert.strictEqual(b.result, 'win', 'simulated battle should win on floor ' + node.floor + ' asc ' + asc);
          var comp = spireEngine.completeNode(run, node.id, {
            victory: true,
            hpAfter: Math.min(run.maxHp, b.heroHp + 10),
            shardsEarned: Math.round(45 * enter.battleOpts.shardRewardMult)
          });
          assert.strictEqual(comp.ok, true);
          if (comp.draft && !comp.draft.resolved) {
            spireEngine.pickDraftCard(run, comp.draft.choices[0].id);
          }
        } else if (node.type === 'merchant') {
          spireEngine.setMerchantDiscount(run, 30);
          spireEngine.buyMerchantItem(run, 'card_0');
          if (run.deck.length > 5 && run.shards >= run.merchantInventory.removeCost) {
            spireEngine.removeDeckCardAtMerchant(run, run.deck[0].uid);
          }
          spireEngine.completeNode(run, node.id, {});
        } else if (node.type === 'camp') {
          spireEngine.completeNode(run, node.id, { healHp: 20 });
        } else if (node.type === 'event') {
          spireEngine.completeNode(run, node.id, { shardsEarned: 30 });
        } else if (node.type === 'treasure') {
          var tr = spireEngine.completeNode(run, node.id, {});
          assert(tr.treasureReward !== null);
        }
      }

      assert.strictEqual(run.status, 'victory', 'run must finish with victory on floor 10');
      assert.strictEqual(run.visitedPath.length, 10, 'must traverse exactly 10 floors');
      totalClearedRuns++;
    }
  }

  assert.strictEqual(totalClearedRuns, 18);
  console.log('  -> 爬塔全流程汇总: ' + totalClearedRuns + ' 趟 10 层通关（3 职业 × 进阶 0~5），累计通行 ' + totalNodesVisited + ' 节点、实战 ' + totalBattlesFought + ' 场，零异常。');
});

console.log('ALL ' + passed.length + ' SPIRE MODE TEST SUITES PASSED (0 ERRORS).');
