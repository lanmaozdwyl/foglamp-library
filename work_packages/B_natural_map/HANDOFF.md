# B 组 v1.0 第一阶段交接单 · 《另一个伊甸》自然箱庭地图与巡逻生态

- **交付目录**：`work_packages/B_natural_map/`（零冲突隔离交付，未修改任何外层 `src/`、`data/`、`打开游戏.html` 或其他分组目录）
- **版本与兼容性**：`foglamp.natural_map.v2` · 严格兼容 **Android WebView 87**（零 `?.` / `??` / `replaceAll` / `.at()` / `Object.hasOwn`，全量通过 `node --check`）

## 一、交付文件清单

| 文件 | 职责与核心内容 |
| --- | --- |
| `map_topology_v2.json` | 6 大区域（共 9 个主/子场景）自然起伏地形折线 `groundPoints`、前后双层纵深路线（`main` / `back`）、12 条边缘无缝过图 `edgeExits`、8 处贴地实景门廊 `doorways`（彻底清理半空悬浮蓝光球）、4 条核心环境叙事隐藏道路 + 2 条深处/钟盘绕敌暗廊、3 只可见普通巡逻怪 + 3 只可见 **FEAR 巡游强敌**、以及手绘立体连通世界地图节点与路线图 `worldMapGraph` |
| `natural_navigation.js` | 纯逻辑导航引擎（同时支持 `window.NaturalNav` 与 CommonJS `require`）：平滑余弦曲线地形插值 `getGroundY` / `getGroundSlope`、边缘过图判定 `checkEdgeExit`、隐藏路检索与纵深平滑过渡 `computeLaneTransition`、**三人小队跟随队列 `createPartyTrain`**（环形轨迹缓冲、`-78px / -148px` 自然间距、拱桥上下/后景切层跟随、急停与 `onBlur` 后绝对 `Δx === 0` 零漂移、剧情解绑站定）、以及 **巡逻与 FEAR 生态状态机 `createEncounterEcology`**（`patrol` / `turn_pause` / `alert` / `chase` / `return` / `engaged` / `defeated`，严格纵深层隔离） |
| `minimap_renderer.js` | 同时支持 `window.MinimapRenderer` 与 CommonJS `require`：<br>1. `renderMinimapSvg` / `drawMinimapCanvas`：右上角半透明横版地形小地图雷达（默认 `248×94` 安全框，绘出起伏主路、隐藏虚线路、左右橙色过图箭头、门廊拱标、玩家绿点/小队同伴、NPC 蓝点、主线 `!` 金星、宝箱与封印箱、FEAR 实时红色压迫波纹）；<br>2. `renderWorldMapSvg` & `computeZoneProgress`：《另一个伊甸》时空地图风手绘立体连通世界地图 SVG（`1000×520`，含实线主干 + 垂直石阶 + 虚线隐藏支线、区域探索完成度 `%`、宝箱与封印箱进度、FEAR 讨伐徽记，节点自带 `data-act="fastTravel" data-k="<zoneId>"` 直接复用现行事件委托） |
| `verify_map_v2.js` | 一键离线确定性校验脚本（`node verify_map_v2.js`），1977 条断言全绿通过 |

## 二、6 大区域与 4 条核心隐藏道路速览

1. **雾灯钟楼长街（`street`）** — `street_alley_terrace`（书摊后窄巷石阶 → 二楼露台 `back` 层，`cue: lantern_drip_steps`，藏有秘宝 **`oil_amber` 琥珀灯油**）
2. **旧书长廊（`corridor` 前段 + `deep` 深处）** — `corridor_shelf_gap`（书架微光裂缝，纸蛾引路 `cue: moth_crack`，藏有 **`enchant_bookmark_rare` 星纹附魔书签**）与 `corridor_deep_shelf_bypass`（深处夹层暗廊，可从 `back` 层无伤绕开前排 FEAR 强敌）
3. **余烬桥头与工坊（`bridge` 拱桥 + `indoor` 室内）** — 拱桥主道平滑拱起（桥顶抬升 `42px`），搭配 `bridge_underpass_bank`（桥侧下行河滩桥洞暗路 `cue: river_echo_steps`，`zOrder: behind_bridge`，藏有 **`star_iron_note` 锻造星铁与前任笔记**，同时可从桥下绕开桥面 FEAR 强敌）
4. **街尾装订铺与钟盘背面（`bookbinder` + `clockBack`）** — `bookbinder_attic_ladder`（阁楼织带暗梯 `cue: red_ribbon_ladder`，藏有 **`oil_fogbreaker` 破雾火油** 与第三夜补充叙事）与 `clockback_gear_catwalk`（钟盘齿轮检修暗廊，可绕避钟盘 FEAR 强敌）
5. **夜班大厅（`hall`）** & **隐藏书库 · 纸码头（`vault`）** — 均配有平滑起伏地面折线与双向无缝边缘过图，全图 6 区 9 子场景 100% 强连通、零死胡同。

## 三、3 只可见 FEAR 巡游高危精英清单

| ID | 位置 | 编队 `enemyGroup` | 绕行方式 |
| --- | --- | --- | --- |
| `fear_corridor_warden` | 旧书长廊深处（`corridor:deep`, `main`） | `["paper_sentry", "ink_moth"]` | 经深处书架微光裂缝切入 `back` 暗廊无伤绕过，或观察 `turn_pause` 时机 |
| `fear_bridge_sentinel` | 余烬拱桥桥面（`bridge:main`, `main`） | `["lamp_puppet", "paper_sentry"]` | 经桥西麻绳下至 `back` 河滩桥洞暗路从桥下穿过 |
| `fear_clock_phantom` | 钟盘背面暗路（`bookbinder:clockBack`, `main`） | `["page_beast", "lamp_puppet"]` | 经钟盘后景齿轮检修栈道 `back` 层潜行绕避 |

> 所有敌人 ID 已与 `data/combat_bundle_v2.json` 交叉校验，可在第二阶段无缝对接 C 组 `combat_bundle_v3.json` 多敌人编队战。

## 四、第二阶段总控合装接入指南

1. **挂载数据与模块**：在 `build_template.cjs` 中将 `map_topology_v2.json` 挂入 `window.FOG_DATA.mapV2`，并引入 `natural_navigation.js`（暴露 `window.NaturalNav`）与 `minimap_renderer.js`（暴露 `window.MinimapRenderer`）。
2. **替换平坦 `groundY` 与过图光球**：
   - 在 `src/world.js` 的 `renderExplore` 中用 `NaturalNav.getGroundY(DATA.mapV2, state.zone, state.lane, x, subStage)` 计算主角、同伴、NPC 与巡逻怪脚底 Y；
   - 按 `lane === 'back'` 使用 `NaturalNav.getLaneConfig(...).scale` 与 `tint` 微缩柔化后景人物；切层过渡使用 `NaturalNav.computeLaneTransition(...)`；
   - 在 `src/app.js` 的探索帧循环调用 `NaturalNav.checkEdgeExit(...)` 实现边缘自然迈步过图，并在 `stopMotion()` 与 `window.blur` 时调用 `partyTrain.stopImmediately()` / `partyTrain.onBlur()` 保证零漂移。
3. **接入右上角小地图与立体世界地图**：
   - 在 `renderHud()` 右上/左上安全容器内嵌入 `MinimapRenderer.renderMinimapSvg(DATA.mapV2, mmState, { width: 248, height: 94 })`；
   - 在 `renderModal()` 的 `m === 'map'` 分支直接用 `MinimapRenderer.renderWorldMapSvg(DATA.mapV2, progress)` 替换原 6 张平铺网格卡片（卡片自带 `data-act="fastTravel" data-k="<zoneId>"`，无需改点击委托）。

## 五、离线自检结果

```text
$ node verify_map_v2.js
[PASS] Android WebView 87 syntax & node --check verified for all JS modules.
[PASS] 6 zones (9 stages), 12 seamless edgeExits, 8 ground-contact doorways: 100% strongly connected, zero dead ends.
[PASS] 6 secret paths (all 4 core narrative routes verified) valid in both main/back lane bounds.
[PASS] PartyTrain: arch-bridge grounding, back-lane following, detach/reattach, and stop->blur 60-frame Δx === 0 zero drift verified.
[PASS] 3 FEAR elite patrols: turn-pause timing, 180-tick back-lane overlap ZERO false aggro, and main-lane engagement verified.
[PASS] Minimap radar SVG/Canvas (all 6 zones) & stereoscopic connected world map SVG verified.
ALL CHECKS PASSED (1977 assertions).
```
