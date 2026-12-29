# v1.1.0 · C 组交付交接单（钟楼分支爬塔试炼引擎 × 6 张高协同新卡扩展）

2026 年 12 月 25 日 · 隔离工作包目录：`work_packages_v110/C_spire_mode/`

严格遵守零冲突隔离原则：仅写入本目录，未修改外层 `src/`、`data/`、`打开游戏.html` 或其他组工作包。

---

## 一、交付文件与 SHA-256 摘要

| 文件 | 说明 | SHA-256 |
| --- | --- | --- |
| [cards_expansion_v110.json](cards_expansion_v110.json) | 6 张高协同流派新卡（每职业 2 张，全补齐 `+` 强化版，合并 `combat_bundle_v3.json` 后全卡池 30 → 36 张） | `d0669ce93f6b976d50547d7b4bbb845ed4fb617595e1197549c9301ee6b5635f` |
| [spire_run_engine.js](spire_run_engine.js) | Android WebView 87（ES5 安全语法）钟楼分支爬塔引擎，导出 `window.createSpireRunEngine` 与 CommonJS `module.exports` | `5df874b6e8340a8f0317ad5af342bd90a7d001e9be9c918329f758c5e0e84ac2` |
| [verify_spire_mode.js](verify_spire_mode.js) | 离线全路径校验套件（WebView 87 禁令扫描 + 6 新卡 + 50 种子拓扑连通 + 3 选 1 + 游商 7 折与删牌 + 进阶 0~5 + 18 场 10 层实战模拟） | `5dd455196bc89ffbc4e2592fc9f0a3ea1cb16d77cba918374658d26e79b37999` |

---

## 二、6 张高协同新卡清单（30 → 36 张）

| 职业 | 卡牌 ID | 名称 | 稀有度 / 类型 | 费用 | 核心效果与 `+` 强化版 |
| --- | --- | --- | --- | --- | --- |
| 提灯人 | `lantern_vigil_oath` | 守灯誓约 | 史诗 · 能力牌 | 1 | 立刻 +4 盾 +2 荆棘；每回合初 +4 盾 +1 荆棘（`+`：+6 盾 +3 荆棘 / 每回合 +6 盾 +2 荆棘） |
| 提灯人 | `lantern_radiant_bash` | 辉光重叩 | 精良 · 攻击牌 | 2 | 12 伤 + 2 虚弱 + 2 易伤 + 8 额外破势（`+`：16 伤 + 3 虚弱 + 3 易伤 + 12 额外破势） |
| 绘卷师 | `painter_ink_storm` | 墨潮涌笔 | 史诗 · 全体 AOE | 2 | 全体 8 伤 + 8 终焉墨印；消耗墨痕时施加的终焉墨印翻倍（`+`：11 伤 + 12 墨印，墨痕下 +24） |
| 绘卷师 | `painter_final_chapter` | 终章批注 | 传说 · 技艺牌 | 1 | 目标当前终焉墨印 ×2、抽 1 牌、消耗（`+`：终焉墨印 ×3、抽 2 牌、消耗） |
| 时计师 | `clock_chrono_loop` | 齿轮回环 | 史诗 · 能力牌 | 1 (`+`: 0) | 立刻 +3 盾；每回合初 +3 活力 +1 抽牌；每打出留存牌额外 +2 活力 +1 抽牌（`+` 降为 0 费且数值强化） |
| 时计师 | `clock_split_second` | 刹那分针 | 精良 · 攻击牌 | 0 | 保留 · 观星 2 + 5 伤；从上轮留存打出时基础伤害翻倍（`+`：观星 3 + 8 伤，留存翻倍） |

---

## 三、总控合装 `src/combat_engine_v3.js` 极简增量补丁（~25 行）

为激活 6 张新卡中的 `power_turn_thorns`、`power_turn_draw`、`power_retain_vigor`、`power_retain_draw`、`ink_double_doom`、`double_doom`/`doom_mult`、`kept_double_damage`（并自动兼容悬停预览 `previewPlay` 的 `isLethal` 终焉斩杀预判），总控在阶段二合装时按以下 4 处锚点直接贴入 `src/combat_engine_v3.js`：

1. **`beginTurn` 常驻能力牌循环（约第 517 行）**：
```js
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
```

2. **`evaluateTargetDamage`（约第 704 行与第 746 行）**：
```js
      // 第 704 行：支持 clock_split_second 留存伤害翻倍
      var cardDmg = (card.damage || 0) * ((card.kept_double_damage && entry.fromKept) ? 2 : 1);
      var perHitBase = isAtk ? (cardDmg + b.derived.atkBonus + (b.heroStatuses.strength || 0)) : 0;

      // 第 746 行：支持 painter_ink_storm 墨痕双倍墨印 与 painter_final_chapter 终焉墨印翻倍/三倍
      var doomAdd = 0;
      if (card.apply_doom) {
        var baseDoom = card.apply_doom * ((card.ink_double_doom && inkConsumed) ? 2 : 1);
        doomAdd += baseDoom + (b.perks.doomBonus || 0);
      }
      if (card.double_doom && enemy.statuses.doom > 0) {
        var mult = Math.max(2, card.doom_mult || 2);
        doomAdd += enemy.statuses.doom * (mult - 1);
      }
      if (isThirdAttackFirstAlive) doomAdd += 8 + (b.perks.doomBonus || 0);
```

3. **`playCard` 留存触发与能力入池（约第 946 行与第 1077 行）**：
```js
      // 第 946 行附近：clock_chrono_loop 留存牌打出时触发活力与抽牌
      var retainDrawBonus = 0;
      if (entry.fromKept) {
        for (var pi = 0; pi < b.activePowers.length; pi++) {
          if (b.activePowers[pi].power_retain_vigor) b.heroStatuses.vigor += b.activePowers[pi].power_retain_vigor;
          if (b.activePowers[pi].power_retain_draw) retainDrawBonus += b.activePowers[pi].power_retain_draw;
        }
      }
      // 随后抽牌处将 pv.drawCount 替换为 (pv.drawCount + retainDrawBonus)

      // 第 1077 行：activePowers.push 追加 4 个字段
      b.activePowers.push({
        id: card.id, name: card.name, upgraded: card.upgraded,
        power_turn_block: card.power_turn_block || 0,
        power_turn_vigor: card.power_turn_vigor || 0,
        power_turn_thorns: card.power_turn_thorns || 0,
        power_turn_draw: card.power_turn_draw || 0,
        power_retain_vigor: card.power_retain_vigor || 0,
        power_retain_draw: card.power_retain_draw || 0
      });
```

---

## 四、`spire_run_engine.js` 接口速查（供总控 / B / D 联调）

- `createRun({ roleId, ascension, seed, baseDeck, maxHp, hp, shards, oils, blessings, eventIds })`：确定性生成 28 节点（第 1 层 3 普通战、第 5 层宝箱+营地、第 9 层 3 营地、第 10 层单守层 Boss）及无交叉连通边表 `edges[]`。
- `getReachableNodeIds(run)` / `enterNode(run, nodeId)` / `completeNode(run, nodeId, summary)`：进入游商自动建货架，进入战斗/精英/Boss 返回 `battleOpts`，结算战后自动生成三选一选牌 `draft`。
- `generateCardDraft(run, kind)` / `pickDraftCard(run, cardId)` / `skipDraft(run)`：按 `battle`/`elite`/`boss` 调整稀有度权重（Boss 必出精良及以上），含 6 张 v1.1.0 扩展新卡；跳过获 +15 残卷。
- `buildMerchantInventory(run)` / `setMerchantDiscount(run, 30)` / `buyMerchantItem(run, key)` / `removeDeckCardAtMerchant(run, cardUid)`：4 卡 + 2 灵油 + 1 未拥有圣物 + 递增删牌（`75 + removeCount * 25`）；支持直接改 `run.merchantDiscountPct = 30` 实时按 7 折结算。
- `applyAscensionToBattleOpts(ascension, encounterId)`：0~5 阶敌人血量倍率、力量加成、开局护甲、A3+ 开局灾厄与残卷奖励倍率，附带 `applyToBattle(b)` 直接注入战斗对象。

---

## 五、离线验收结果

复现命令：
```sh
cd "work_packages_v110/C_spire_mode"
node --check spire_run_engine.js && node --check verify_spire_mode.js && node verify_spire_mode.js
```

结果（`exit 0`）：
- `node --check` 零语法报错，WebView 87 禁令语法扫描 0 违规。
- **7 / 7 测试组全绿通过（0 ERRORS）**：
  1. WebView 87 禁令扫描通过；
  2. 6 张新卡契约与 36 卡合并池、`+` 升级全绿；
  3. 50 组随机种子 10 层路线图正反向 BFS 全连通（28/28 节点零孤点、零跨列交叉、1/5/9/10 层硬规则 100% 满足、同种子逐字节复现）；
  4. 战后三选一权重分布、新卡命中、防重复选与跳过 +15 残卷通过；
  5. 游商 4 卡 + 2 油 + 1 圣物、直接设 `run.merchantDiscountPct = 30` 实时 7 折与删牌费用 `75 → 100` 递增通过；
  6. 进阶 0~5 单调递增与 `applyToBattle(b)` 注入通过；
  7. **18 趟完整 10 层爬塔通关模拟**（3 职业 × 进阶 0~5，串联真实 `combat_engine_v3`，累计通行 180 节点、实战 97 场）18/18 胜利、零异常。
