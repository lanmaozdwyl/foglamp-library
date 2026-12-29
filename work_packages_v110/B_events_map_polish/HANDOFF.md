# B 组 v1.1.0 交接单 · 12 个雾夜奇遇事件库与 10 层横屏爬塔地图渲染器

- **隔离交付目录**：`work_packages_v110/B_events_map_polish/`（未触碰任何外层 `src/`、`data/`、`打开游戏.html` 或其他分组目录）
- **兼容性**：严格兼容 **Android WebView 87**（零 `?.` / `??` / `replaceAll` / `.at()` / `Object.hasOwn` / `structuredClone`，`node --check` 全绿）

## 一、交付清单

| 文件 | 职责与核心内容 |
| --- | --- |
| `spire_events.json` | 12 个《杀戮尖塔》风雾夜奇遇事件（共 38 个抉择项），融合《雾灯图书馆》温情悬疑文学质感与真实策略风险/收益博弈。每个选项均带规范 `effects`（`hpDelta` / `shardsDelta` / `addCard` / `upgradeRandomCard` / `grantOil` / `grantSeal` / `grantBlessing` / `triggerEnglishRiddle` / `startBattle` / `outcomeText`），且每桩事件均保留至少 1 个零门槛稳妥选项防低血/零残卷卡死 |
| `spire_map_renderer.js` | 同时导出 `window.SpireMapRenderer` 与 `module.exports`：提供 `renderSpireMapSvg(run, opts)` 与 `computeLayout(run, opts)`，绘制 `viewBox="0 0 960 420"` 手绘羊皮纸 10 层横向分支爬塔地图（第 1 层 → 第 10 层守层 Boss 钟楼尖顶），区分已走亮金实线、当前可选青金发光路、未到达暗金虚线，7 类节点图标（`⚔ / 🔥 / ? / 🛒 / ⛺ / 🎁 / 👑`），当前可选节点带 SVG 呼吸金环与 `data-act="spireNode" data-k="<nodeId>"` 事件委托绑定，兼容 `run.edges` 与 `node.next`、0-based / 1-based 楼层号 |
| `verify_spire_events.js` | 离线确定性校验脚本（`node verify_spire_events.js`），1415 条断言全绿通过 |

## 二、12 个雾夜奇遇事件总览

| # | 事件 ID | 标题 | 核心策略主题 |
| --- | --- | --- | --- |
| 1 | `event_blood_lantern_altar` | 血色油灯祭坛 | 以血换圣物（`blessing_astral_quill`）/ 传说牌（`star_beacon`）vs 借余温回血 |
| 2 | `event_anvil_of_borrowed_pages` | 余烬铸字台 | 以血急锻免费升 2 牌 / 稳手免费升 1 牌 / 搜刮残卷与 `oil_amber_spark` |
| 3 | `event_wax_seal_altar` | 真言火漆祭坛 | 狂热火漆（扣血）/ 洞穿火漆+升级（花残卷）/ 坚韧火漆（零代价） |
| 4 | `event_stele_lighthouse` | 古老英文石碑 · 潮雾灯塔 | **英文石碑谜题 #1**（`riddle_stele_lighthouse`，L1）→ `resonant` 火漆 + 免费升级 |
| 5 | `event_stele_ledger` | 古老英文石碑 · 无名公簿 | **英文石碑谜题 #2**（`riddle_stele_ledger`，L2）→ `piercing` 火漆 + 110 残卷 + `oil_doom_ink` |
| 6 | `event_stele_clockwork` | 古老英文石碑 · 逆针齿轮 | **英文石碑谜题 #3**（`riddle_stele_clockwork`，L2）→ `swift` 火漆 + `pocket_chime` + 免费升级 |
| 7 | `event_nameless_gamble_table` | 雾夜无名赌桌 | 豪赌传说 0 费卡 `rewind_watch` / 搏战油残卷 / 掀桌迎战 `twin_puppets` 夺 `blessing_gilded_ledger` |
| 8 | `event_former_keeper_pages` | 前任守灯人的旧页 | 以血换圣物 `blessing_pendulum_heart` / 临摹传说牌 `eighth_pier_scroll` / 温情回血 |
| 9 | `event_lost_blue_bookstall` | 失落的蓝皮书摊 | 续画鲸尾得 `ink_whale_surge` + 升级 / 取 `starlight_ward` + 护油 / 写晚安得 `swift` 火漆 |
| 10 | `event_clocktower_hourglass` | 钟楼逆流漏沙 | 扣血取 `frozen_second` + 升级 / 残卷换 `blessing_echo_lantern` / 闭目高额回血 |
| 11 | `event_whispering_bookbinder` | 雾中补书匠 | 迎战 `corridor_patrol` 夺 `blessing_iron_binding` / 红线精装双升级 / 购 `dawn_twin_lamp` |
| 12 | `event_seven_lamp_reflection` | 七灯水镜 | 捞传说群攻 `borrowed_dawn` / 换核心圣物 `blessing_endless_wick` / 稳取灵油与残卷 |

> 全部引用的卡牌、灵油、火漆学派、古籍圣物与遭遇编队 ID 均已与 `data/combat_bundle_v3.json` 及 `data/word_enchantments.json` 逐项交叉核验通过。

## 三、总控合装接入要点

1. 将 `spire_events.json` 挂入 `window.FOG_DATA.spireEvents`，引入 `spire_map_renderer.js`（全局 `window.SpireMapRenderer`）。
2. 在爬塔地图弹窗中直接调用 `SpireMapRenderer.renderSpireMapSvg(run, { reachableNodeIds: spireEngine.getReachableNodeIds(run) })`，点击带 `data-act="spireNode" data-k="<nodeId>"` 的节点直接委托给 `handleAction('spireNode', nodeId)`。
3. 在 `?` 奇遇事件选项结算时，按 `choice.effects` 字段依次应用变更；若含 `triggerEnglishRiddle`，调用 D 组石碑谜题界面，答对结算 `triggerEnglishRiddle.onSuccess`，答错结算 `triggerEnglishRiddle.onFail` 并收入错题本。

## 四、离线自检结果

```text
$ node verify_spire_events.js
[PASS] Android WebView 87 syntax & node --check verified.
[PASS] 12 spire events (38 choices, 3 English stele riddles): all cards/oils/seals/blessings/battles cross-verified.
[PASS] SpireMapRenderer (960x420, 10F x 3R + Boss): min node distance = 85.0px (>= 48px), zero label overlap, all 7 icons & 3 edge states verified.
ALL CHECKS PASSED (1415 assertions).
```
