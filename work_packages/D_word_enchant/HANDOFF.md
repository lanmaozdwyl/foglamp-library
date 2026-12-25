# D 组交付交接 · v1.0 第一阶段（真言词缀附魔 × 营地书卷锻造 × 雾灯博物图鉴）

2026 年 12 月 24 日 · 隔离目录：`work_packages/D_word_enchant/` · 对齐蓝图：`设计文档/v1.0-尖塔x伊甸深度进化计划表.md`

**已完成并通过全量离线静态与确定性核验，等待总控阶段二合装。** 本工作包严格限定在 `work_packages/D_word_enchant/` 内新建，未修改 `src/`、`data/`、`打开游戏.html` 或其他分组目录。全部 JS 源码采用纯 ES5 语法，兼容 **Android WebView 87**（零 `?.`、`??`、`replaceAll`、`.at()`、`Object.hasOwn`、`structuredClone`），`node --check` 与 `verify_word_enchant.js` 6/6 全绿。

## 一、交付文件清单

| 文件 | 用途 | SHA-256 |
| --- | --- | --- |
| `word_enchantments.json` | 6 大真言词根学派、150 词全覆盖语义映射、火漆印解锁与营地锻造配置 | `c013e5a37077c84006ad42a8d883dc3580b24996f7ece5b30383ce9cdd216df3` |
| `bestiary_lexicon.json` | 12 条目双语雾灯博物图鉴（普通/精英 + 3 双怪编队 + 3 FEAR + 3 夜班 Boss）及 24 组单练关键词 | `61799e1d1c741a15da8793ee1ac2219a4934720af5fae156ab726e0f6bb80647` |
| `word_forge_rules.js` | 纯 ES5/WebView 87 规则引擎（火漆印同步/封印箱领印/卡牌附魔改镶/营地精读锻造/博物图鉴查询） | `e5dddbef7e62f5a4496e233c267286c1f64ae4642ea03f221b03643f1f5a4077` |
| `verify_word_enchant.js` | 离线全量静态扫描与 6 大场景正反例验收脚本 | `89f630c0712c1f365e28e2e58db2a5f904ddf2d141c754e989c883eaea0f8490` |
| `HANDOFF.md` | 本交接与总控合装接入说明 | — |

## 二、6 大真言词根学派与 150 词分布（`word_enchantments.json`）

原 `data/english_bank_v2.json` 的 150 道英文词条（`id` 与题面 100% 保持原样向后兼容）已全部按语义意象无遗漏、无重复映射到 6 大真言学派：

| 学派 ID | 名称 | 词根语义主题 | 适用卡牌标签 | 战斗附魔效果（对齐蓝图第三节） | 总词数（L1 / L2 / L3） | 里程碑上限 |
| --- | --- | --- | --- | --- | ---: | ---: |
| `swift` | 迅捷真言 · Swift | 动作与流转 | 全牌（attack/guard/skill） | 打出时额外 **抽 1 张牌** | 27（12 / 10 / 5） | 9 枚 |
| `piercing` | 洞穿真言 · Piercing | 锋锐与洞察 | 攻击牌（attack） | 命中时施加 **1 层易伤（+50% 受攻伤）** | 26（5 / 12 / 9） | 8 枚 |
| `hardened` | 坚韧真言 · Hardened | 守护与建筑 | 全牌（attack/guard/skill） | 打出时额外获得 **+4 护盾** | 25（14 / 7 / 4） | 8 枚 |
| `resonant` | 共鸣真言 · Resonant | 光影与声音 | 全牌（attack/guard/skill） | 打出时额外充能 **+12% 雾灯共鸣** | 24（9 / 9 / 6） | 8 枚 |
| `gilded` | 鎏金真言 · Gilded | 珍宝与契约 | 全牌（attack/guard/skill） | 击杀或通关时额外获 **+25 星页残卷** | 27（10 / 12 / 5） | 8 枚 |
| `corrupted` | 狂热禁言 · Corrupted | 暗影与险境（纯 L3 挑战词） | 攻击牌（attack） | 攻击伤害 **+50%**，每次打出 **自损 2 HP** | 21（0 / 0 / 21） | 7 枚 |
| **合计** | | | | | **150（50 / 50 / 50）** | **48 枚** |

- **解锁与防重刷**：每在某学派掌握（`mastered`）3 词即发放 1 枚「真言火漆印」，按回执 `seal/mastery/<schoolId>/<milestone>` 严格幂等（即使词条答错降级后再重新掌握，也不会重复刷印）。
- **英文封印箱联动**：解封 3 只封印箱凭合法只读凭证（`collection_id + receipt_id`）各额外获 1 枚真言火漆印（`seal/box/<boxId>` 幂等防重领）：
  - `box_hidden_vault_01`（七灯书签）→ `resonant`
  - `box_corridor_alcove_02`（鲸尾铜夹）→ `swift`
  - `box_bridge_atelier_03`（两短一长音叉）→ `corrupted`
- **自由镶嵌与改镶**：支持将火漆印镶嵌到兼容卡牌的 `enchant` 槽；更换或卸下附魔时**无损退回原火漆印**，鼓励玩家在工坊/牌组中自由构筑。

## 三、阅览桌营地「书卷精读锻造（Tome Smithing）」

1. 玩家在营地选定未升级卡牌（`!card.upgraded`），调用 `startTomeSmithing(state, campId, card, notebookEntries, preferredTier)`。
2. 优先按难度抽取 1 道**未掌握的情景短阅读题**（`reading_choice > context_choice > definition_choice`，未见 > 错题 > 学习中；全档掌握后优雅回退不死锁），返回纯英文题面与 4 选项（严格不泄露答案/解析）。
3. 提交作答 `submitTomeSmithing(state, ticket, selectedIndex, card, heroState)`：
   - **答对**：免费将目标牌升格为 `upgraded: true`（`+` 强化版），额外奖励星页残卷（L1 `+20` / L2 `+25` / L3 `+30`），并返回 `notebookEvent` 供单词本记账与触发火漆印同步。
   - **答错（正向不挫败）**：自动产出 `needs_review: true` 错题事件并展示完整中文精讲，同时签发 `fallbackTicket` 供玩家二选一调用 `applyFallbackSmithing`：
     - `comfort_heal`：免费温习小憩回血 **`+25%` Max HP（保底 +10 HP）**；
     - `shard_smith`：消耗 **`35` 星页残卷** 完成保底 `+` 锻造（若残卷不足则拒绝且保留会话，玩家仍可改选回血）。

## 四、《另一个伊甸》风「雾灯博物图鉴」（`bestiary_lexicon.json`）

共收录 **12 条完整条目**，每条均含分类、五维基础属性（对齐旧库 HP 基线）、招牌技能循环与破势弱点建议、稀有掉落、中英双语风味短记，以及 **2 个全图鉴互不重复的地道英文核心关键词**（共 24 词，全部严格对齐 `english_bank_v2.json` 与 `word_enchantments.json`，调用 `getBestiaryTrainingQuestion(enemyId, 0|1)` 即可零剧透直跳单练）：

- **普通 / 精英（3）**：`ink_moth`（长廊墨蚀蛾）、`paper_sentry`（纸影巡卫）、`lamp_puppet`（灯影傀儡）
- **新增双怪编队（3）**：`duo_moth_pair`（双翼墨蛾群）、`duo_sentry_moth`（纸卫护蛾阵）、`duo_puppet_weaver`（剪影双偶班）
- **3 大 FEAR 巡游强敌（3）**：`fear_bell_warden`（钟廊巡鸣铁卫）、`fear_tidelock_hound`（潮锁铜犬）、`fear_archive_specter`（错页编目灵）
- **3 大夜班 Boss（3）**：`ember_keeper`（余烬守书者）、`page_beast`（噬页钟兽）、`former_keeper`（上一任守灯人）

## 五、总控与各组接入指引

1. **打包嵌入**：`build_template.cjs` 可将 `word_enchantments.json` 与 `bestiary_lexicon.json` 挂入 `window.FOG_DATA`（例如 `FOG_DATA.wordEnchant` / `FOG_DATA.bestiary`），并将 `word_forge_rules.js` 拼入 `jsCode`（浏览器环境自动暴露 `window.createWordForgeRules`，Node 环境导出 `module.exports.createWordForgeRules`）。
2. **初始化**：
   ```js
   var wordForge = createWordForgeRules(FOG_DATA.english, FOG_DATA.wordEnchant, FOG_DATA.bestiary, allCards);
   var forgeState = wordForge.createInitialState(saveData.wordForge);
   ```
3. **C 组战斗结算联调**：在出牌/命中/击杀节点调用 `wordForge.resolveEnchantTrigger(card.enchant, cardDef)` 即可直接获取 `{ draw, applyVulnerable, bonusBlock, resonanceGain, killShardBonus, damageMultiplier, selfHpCost }` 结构化增量。
4. **离线复跑验收命令**：
   ```sh
   cd /Users/lanmao/Documents/Codex/游戏开发/雾灯图书馆成熟模版/work_packages/D_word_enchant
   node --check word_forge_rules.js && node --check verify_word_enchant.js && node verify_word_enchant.js
   ```
