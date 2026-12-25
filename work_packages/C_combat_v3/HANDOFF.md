# v1.0 第一阶段 · C 组交付交接单（尖塔 1/2 深度战斗引擎 × 通用直观 RPG 属性）

2026 年 12 月 24 日 · 隔离工作包目录：`/Users/lanmao/Documents/Codex/游戏开发/雾灯图书馆成熟模版/work_packages/C_combat_v3/`

未改动外层 `src/`、`data/`、`打开游戏.html`、`0.11.0.apk` 或其他组工作包，严格遵守阶段一零冲突隔离规范。

---

## 一、交付文件与 SHA-256 摘要

| 文件 | 用途说明 | SHA-256 |
| --- | --- | --- |
| [progression_v2.json](/Users/lanmao/Documents/Codex/游戏开发/雾灯图书馆成熟模版/work_packages/C_combat_v3/progression_v2.json) | 通用五维属性（`atk/def/vit/spd/lck`）定义、迁移映射表、三角色新初始属性、12 件装备（10 旧 ID 全兼容 + 2 新增）与更新版前置手册 | `362cd5542524d5672fb1c7d91e43608aba976a5e26204e59724c7470f57766d5` |
| [combat_bundle_v3.json](/Users/lanmao/Documents/Codex/游戏开发/雾灯图书馆成熟模版/work_packages/C_combat_v3/combat_bundle_v3.json) | `foglamp.combat.v3` 完整战斗数据：30 张牌（含全部 `+` 强化版升级参数）、6 种单卡附魔、3 种手牌灾厄、8 种敌人与 5 组 `1v2/1v3` 前后排编队、3 角色换阵战吼 VC、4 种雾灯灵油、6 项 Boss 古籍圣物 | `7c8f5ead53bd4e3f78d9d6d72d8f5bbd14fe66427cc236c2969fdca0d7f72965` |
| [combat_engine_v3.js](/Users/lanmao/Documents/Codex/游戏开发/雾灯图书馆成熟模版/work_packages/C_combat_v3/combat_engine_v3.js) | Android WebView 87 兼容（ES5 安全语法）的第三代战斗引擎，含 `migrateSaveStats`、`migrateSaveData`、`computeDerivedStats` 与 `createCombatEngineV3` | `5b1914dde338033fd8b4fba85767605841de3f76f54d2fc4d6e66d1ec92c985f` |
| [verify_combat_v3.js](/Users/lanmao/Documents/Codex/游戏开发/雾灯图书馆成熟模版/work_packages/C_combat_v3/verify_combat_v3.js) | 离线全覆盖验收测试套件（8 大测试组 + 165 场全自动模拟对战 + WebView 87 禁令语法静态扫描） | `92fdc6046cb741af52d9b6481c69dc28b325ad4e730757710bc533c1477d4098` |

---

## 二、五大核心能力实现清单

1. **通用直观 RPG 五维属性与无损旧档迁移**
   - `migrateSaveStats(oldStats)`：无损且幂等映射 `lumen → atk`、`ward → def`、`vitality → vit`、`insight → spd`、`fortune → lck`，绝不修改输入对象；另附 `migrateSaveData(saveObj)` 支持整档升级。
   - `computeDerivedStats(rawStats, extra)`：直出 `maxHp`（`48 + vit*6`）、`postBattleHeal`（`8 + vit*3`）、`campHeal`（`12 + vit*3`）、`atkBonus`（每段 `+atk`）、`ultimateDmgBonus`（`+atk*2`）、`defBonus`（`+def`）、`shredResist`（`min(4, floor(def/2))`）、`breakBonus`（`+spd`）、`resonanceEfficiencyPct`（`+spd*3%`）、`firstTurnExtraDraw`（`min(2, floor(spd/5))`）、`critChance`（`min(55, lck*3)`，暴伤 `150%`）、`borrowBonus`（`cloakBonus + lck`）、`shardDropBonusPct`（`+lck*8%`）。
2. **《杀戮尖塔 1 & 2》真·三堆洗牌引擎**
   - 完整实现 `drawPile` → `hand`（动态容量 `4..7`）→ `discardPile` → `exhaustPile` 与常驻 `activePowers`。抽牌堆耗尽时使用确定性种子 Fisher-Yates 洗牌重填。
   - 完整支持过牌（`draw: N`）、保留（`retain: true`）、消耗（`exhaust: true`）、观星滤牌（`scry: N`，同时支持 `interactiveScry: true` + `resolveScry(b, discardIndices)` 与直接传参结算）、能力牌（`type: 'power'`，如 `starlight_ward`、`dawn_twin_lamp`）、全部 30 张牌 `+` 升级（支持 `'card_id+'` 与 `{ id, upgraded: true, enchant }` 格式）以及 6 种附魔（`swift`、`piercing`、`hardened`、`resonant`、`gilded`、`corrupted`）。
3. **标准状态词条 + 手牌灾厄 `Afflictions`**
   - 单位状态：`strength`（力量）、`dexterity`（敏捷）、`vigor`（活力）、`vulnerable`（易伤 +50%）、`weak`（虚弱 -25%）、`thorns`（荆棘反伤）、`doom`（终焉墨印：敌方回合结束时若 `hp <= doom` 无视护甲直接处决斩杀并派发 `doom_execute` 事件）。
   - 手牌灾厄：`ink_lock`（墨封费用 +1）、`fog_burn`（回合末未打出受 3 伤，可被护盾吸收）、`lamp_lit`（保留至下回合并 +10 下轮护盾，兼容第三夜前任守灯人）。
4. **多敌人前后排编队（`1v1` / `1v2` / `1v3`）+ 精确悬停预览 + `BattleFxEvent`**
   - 提供 `corridor_patrol`（1v2）、`twin_puppets`（1v2）、`vault_ambush`（1v3）、`keeper_court`（1v2 Boss）、`clock_sanctum`（1v2 Boss，二阶段召唤 `escort_page` 至 1v3），同时向后兼容直接传单个敌人 ID 开局。
   - `previewPlay(b, slot, targetIdx)` 返回 `targets[]`（逐敌 `projectedHpLoss`、`willShatterArmor`、`willBreak`、`projectedDoom`、`willDoomExecute`、`isLethal`）与汇总字段，与实际非暴击结算 100% 一致。
   - `playCard` / `endTurn` / `swapCompanionVC` / `useOil` / `triggerResonance` 均按跨窗口契约输出结构化 `events[]`（供 A 组六段式打击 VFX 渲染）。
5. **同伴换阵战吼 `VC` + 3 槽雾灯灵油 + Boss 古籍圣物**
   - `swapCompanionVC(b, newRoleId)`（冷却 2 回合，0 费）：提灯人【提灯壁垒】（盾 + 荆棘 + 净虚弱与灼烧）、绘卷师【泼墨破阵】（全体易伤 + 终焉墨印 + 墨痕）、时计师【逆针加速】（抽 2 牌 + 活力 + 保留牌减费）。
   - `useOil(b, oilSlot, targetIdx)`：3 槽腰带，零费消耗，含 `oil_amber_spark`、`oil_star_shield`、`oil_doom_ink`、`oil_crimson_amber`。
   - `offerAncientBlessings(seed, ownedIds)` / `applyAncientBlessing(saveOrRun, blessingId)`：6 项差异化古籍圣物，每次 Boss 战后不重复三选一。

---

## 三、阶段二总控合装接口速查

```js
// 浏览器全局或 Node CommonJS 均可直接加载：
var engine = createCombatEngineV3(combatBundleV3, progressionV2);
var stats = migrateSaveStats(save.allocatedStats);
var panel = computeDerivedStats(stats, {
  roleId: save.hero, includeRoleBase: true, progression: progressionV2,
  equipmentList: equippedItems
});
var b = engine.startBattle(save.hero, 'corridor_patrol', panel.perks.cloakBonus, tempCards, save.hp, {
  stats: stats, includeRoleBase: true, equipmentList: equippedItems,
  oils: save.oils, blessings: save.ancientBlessings
});
var pv = engine.previewPlay(b, slotIdx, targetIdx); // 悬停预览与斩杀预警
var res = engine.playCard(b, slotIdx, targetIdx);   // res.events -> 交 A 组播放 VFX
var vc = engine.swapCompanionVC(b, 'painter');      // 换阵战吼
var oil = engine.useOil(b, 0, targetIdx);           // 3 槽灵油
var ult = engine.triggerResonance(b);               // 100% 共鸣全体终结技
var end = engine.endTurn(b, keepSlot);              // 敌方行动 + 终焉墨印斩杀
```

---

## 四、离线自检结果

复现命令：
```sh
cd "/Users/lanmao/Documents/Codex/游戏开发/雾灯图书馆成熟模版/work_packages/C_combat_v3"
node --check combat_engine_v3.js && node --check verify_combat_v3.js && node verify_combat_v3.js
```

实测结果（全部 `exit 0`）：
- `node --check combat_engine_v3.js` & `verify_combat_v3.js`：零语法报错。
- **8 / 8 测试组全绿通过（0 ERRORS）**：
  1. WebView 87 禁令语法扫描（零 `?.` / `??` / `replaceAll` / `.at()` / `Object.hasOwn` / `structuredClone`）。
  2. 五维迁移（`migrateSaveStats` / `migrateSaveData`）、衍生面板上限与 12 件装备数据校验。
  3. 30 张牌完整 `+` 升级契约与 6 种单卡附魔实战校验（含技能牌洞穿易伤、鎏金击杀 +25 残卷、狂热 1.5x 与自损 2HP）。
  4. 真·三堆洗牌（SPD 5 首轮 5 手牌、能力牌常驻 `activePowers`、消耗牌进 `exhaustPile`、交互式 `scry` 滤牌、抽牌堆耗尽重洗、保留牌跨回合保持与全牌总数守恒）。
  5. 力量/敏捷/活力/易伤/虚弱/荆棘反伤击杀、`doom` 无视 50 护甲处决及 `previewPlay.isLethal` 预判、3 种手牌灾厄（`ink_lock` / `fog_burn` / `lamp_lit`）。
  6. 多敌人编队 `1v2`/`1v3` 单体瞄准后排与全体横扫、护甲击碎、`clock_sanctum` 二阶段召唤至 3 敌。
  7. 3 角色换阵战吼 VC、冷却机制、4 种灵油、满共鸣终结技与 Boss 三选一古籍圣物。
  8. **165 场全自动离线模拟对战**（3 职业 × 11 遭遇 × 5 构筑含裸装基础盘）：`165/165` 正常终局（胜 165 场）、零死锁、零异常、全回合牌堆守恒，累计出牌 490 次、重洗 9 次、换阵 VC 176 次、灵油 297 次、终焉墨印处决 5 次。
