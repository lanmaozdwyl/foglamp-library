# v1.1 总控合装手册 —— app.js v2→v3 接线 / 存档迁移 / 回归清单（D 包 · 验收与发布）

> 适用对象：总控（主工程）。本文是 A/B/C 三包产物合入 `src/` 后的接线与回归操作手册。
> 契约依据：`设计文档/v1.1-接口契约-地图引擎v3.md`；验收工具：`work_packages/v1.1/D_verify/`（schema_validator.js + verify_map_v3.js）。
> 行号基准：`src/app.js` @ v1.0（2987 行）。合入 A/B/C 后行号会漂移，以「函数名 + 调用特征」为锚定位。

---

## 1. 集成门禁使用方式

```bash
# 1) 引擎自检（A 包交付后）
node work_packages/v1.1/A_engine_v2/verify_engine_v3.js

# 2) 拓扑门禁（B 包 map_topology_v3.json 交付后必跑；verify_map_v3 会自动探测该文件）
node work_packages/v1.1/D_verify/verify_map_v3.js
node work_packages/v1.1/D_verify/verify_map_v3.js work_packages/v1.1/B_world_content/map_topology_v3.json

# 3) 合装后回归（全部退出码必须为 0）
node work_packages/A_visual_vfx/verify_visual_vfx.js
node work_packages/B_natural_map/verify_map_v2.js
node work_packages/C_combat_v3/verify_combat_v3.js
node work_packages/D_word_enchant/verify_word_enchant.js
node work_packages/v1.1/D_verify/verify_map_v3.js
```

校验器签名（纯函数，可在浏览器控制台直接调用排查）：

```js
var res = FoglampSchemaValidator.validateTopologyV3(topology);
// res = { ok, errors:[{code,path,msg}], warnings:[...], stats:{...}, ruleCount:{total,error,warning} }
// 规则总数：53 条 error + 11 条 warning = 64 条（注册表见 schema_validator.js 的 RULES）
```

---

## 2. app.js v2→v3 接线点清单

v2 核心差异：`zone + subStage 布尔(indoorWorkshop/atClockBack/deepCorridor) + lane(main/back) + 手写传送门实体`
→ v3 改为 `mapId + spawnId + routeId`，由 `DATA.mapV3`（foglamp.natural_map.v3）驱动，所有过图/换层/暗道由 **auto 出口零点击**承担。

### 2.1 传送函数 travelTo

| 位置 | v2 现状 | v3 方案 |
| --- | --- | --- |
| `travelTo` 定义 L697-719 | `travelTo(zoneId, spawnX, opts)`；opts 携带 `indoorWorkshop/atClockBack/deepCorridor/lane`；用 `NaturalNav.getLaneConfig(DATA.mapV2, zone, lane, subStage)` 取 minX/maxX 手工夹紧 spawnX | 签名升级为 `travelTo(mapId, spawnId, opts)`：内部改调 `nav.loadMap(mapId, spawnId)`；删除 subStage 三布尔与 laneCfg 夹紧（spawn 由注册表定位，已在拓扑校验器 SP002 保证在界）；`S.zone → S.mapId`、`S.lane → S.routeId`；`ui.edgeCooldown` 由引擎 exit 触发的内置冷却替代 |
| L584 序幕进长街 | `travelTo('street', 888, { lane: 'main' })` | `travelTo('street_west', '<B 包 spawnId>')`（查 map_topology_v3.json 的 spawnPoints） |
| L998-1020 interactEntity 门户路由表 | 15 个手写 id→travelTo 映射（to_hall / to_street_from_hall / to_corridor / enter_corridor_deep / exit_corridor_deep / to_street_from_corridor / to_bridge / to_street_from_bridge / enter_workshop_indoor / exit_workshop_indoor / to_bookbinder / to_street_from_bookbinder / enter_clock_back / exit_clock_back / to_corridor_from_vault） | **整段删除**。v3 中这些全部由契约 §3.2 边表的 auto 出口承担（edge/stairs/door），玩家走入热区即触发 `onExit(toMap, toSpawn)` → `travelTo(toMap, toSpawn)`。仅保留锁定提示：接 `onLockedExit(exit)` hook，把 `exit.lockedHint` 转为 openDialogue |
| L1000-1005 to_corridor 剧情锁 | `!S.signed && S.night===1` 时拦截并提示门廊老馆员台词 | 改为出口 `requiresFlag: 'flag_signed'`（B 包在 clocktower_plaza→corridor_front 边上声明），lockedHint 沿用原台词；hook 内不再手写剧情条件 |
| L1011-1014 enter_workshop_indoor | 进门时 `unlockSystem('equip', …)` | 首次进入解锁逻辑移到 `onExit` 的 afterTravel 回调（按 `S.unlockedMaps['workshop_indoor']` 判首访），不再挂在传送门 id 上 |
| L1077 corridor_cabinet → vault | `S.cabinetAligned ? travelTo('vault',260) : openPuzzle('cabinet')` | 契约 §3.2 已把该边定义为 `corridor_front door(hidden)⇄vault_gallery L`：出口 `requiresFlag: 'flag_cabinet_aligned'`；openPuzzle 由解谜系统在 flag 未满足时自行触发（onLockedExit 转发） |
| L1146 / L1188 / L1227 / L1259 剧情·Boss·结局后位移 | 战斗/过场回调内手写 travelTo(zone, x) | 逐一替换为 `travelTo(mapId, spawnId)`；注意 L1259 隐藏结局后的 `travelTo('street', 780)` 对应 street_west 的东段 spawn |
| L2387 startGame 续档 | `travelTo(S.zone, S.x, { indoorWorkshop… })` | `travelTo(S.mapId, S.spawnId)`；未知 mapId 时回落 `street_west` 主 spawn（见 §3 迁移要点） |
| L2755 / L2768 解锁对话后位移 | `travelTo('vault', 260)` / `travelTo('bridge', 260, { indoorWorkshop: true })` | 替换为 `travelTo('vault_gallery', …)` / `travelTo('workshop_indoor', …)` |
| L2775 fastTravel | `travelTo(k)`（k 为 zone 键） | 世界地图节点键改为 mapId（C 包 `worldmap_illustrated.js` 的 fastTravel 节点直接用地图 id）；快达目标必须是 spawnPoints 注册过的图（校验器 W-G004 会提示无 spawn 的图） |
| L2924-2936 边缘无缝过图 | 每帧调 `NaturalNav.checkEdgeExit(DATA.mapV2, S.zone, laneNow, S.x, moveDir, sub, ui.edgeCooldown)`，命中即 travelTo | **整段删除**。v3 移动循环改为：`var events = nav.update(dt)`，遍历事件 `type==='exit'` → `travelTo(ev.toMap, ev.toSpawn)`（触发 walkoff 过场由 A 包 transition_fx.js 承担）；`type==='levelChange'` → 引擎内部换 route，app 只需播放镜头 y 缓动 |

### 2.2 暗道（secretPaths）与实体注入

| 位置 | v2 现状 | v3 方案 |
| --- | --- | --- |
| L653-677 buildZoneEntities 注入暗道实体 | `NaturalNav.getStageSecretPaths(DATA.mapV2, zone, sub)` 生成 入口/出口/返回A/返回B 四类 kind:'secret' 实体 | **删除注入**。v3 hiddenPath 的 cue 常驻渲染、`onHiddenEnter/onHiddenExit/onDiscovery` 全部由引擎事件驱动；app.js 只在 `onDiscovery(id)` hook 里写 `S.discoveredSecrets[hiddenPath.flag] = true; persist(); showUnlock('★ 发现隐藏路径：' + name)` |
| L956-972 interactEntity secret 分支 | 点击实体切 lane，`ui.laneTrans` 动画 | 删除。暗道进入是走入式（entry.x 附近沿主道行进触发），不再是点击交互 |
| L680-690 暗道秘匣注入 | `zDef.chests` 过滤 subStage 注入实体 | 改读 `map.chests`（MapData 顶层字段）；`S.openedChests[ch.id]` 键不变（校验器 GID001 已保证 chest id 全局唯一） |
| L975-989 interactEntity chest 分支 | grantReward + 秘匣油品特判 | 保留，但 `rewardId` 改为 `ch.reward.ref`；B 包 encounter_additions.json 中新增的 chest 奖励类型走通用 grantReward 分支 |
| L2958-2960 hasSec 探索态 | 遍历 secretPaths 判断 discoveredSecrets | 改为遍历 `map.hiddenPaths` 以 `flag` 为键判断；minimap 徽记数据源同步替换 |

### 2.3 战斗接线 openBattle

| 位置 | v2 现状 | v3 方案 |
| --- | --- | --- |
| L840-870 openBattle 定义 | `combat.startBattle(S.hero, encounterId, …)` | **签名不变**（encounterId 语义沿用）。v3 仅改触发来源 |
| L920-948 startRoamingBattle | ecology 触发 → openBattle(trigger.encounterId) | 保留；ecology 实例改由 A 包 `attachEcology(navSession, entities)` 构建（原 `NaturalNav.createEncounterEcology(DATA.mapV2, zone, sub, defeated)` L412-428 整段替换），触发事件改从 `nav.update(dt)` 的 `encounter` 事件或 ecology.update 兼容层读取 |
| L1094 / L1105 / L1115 / L1125 / L1163 / L1173 / L1215 剧情战斗 | 手写实体 id → openBattle('ink_moth' 等) | v1.1 沿用 encounter_additions.json；实体由 `map.encounters`（EncounterZone，route+range 驻留）替代手写坐标实体，点击接战改 `isRoaming/isFear` 分支（L992-996 保留） |
| L2939-2943 每帧 ecology.update | `ecoRes.triggered && roamCooldown<=0 → startRoamingBattle` | 保留结构；`ecology.update(dt, { x, lane, subStage })` 参数改为 `{ x, routeId, mapId }`；`ui.roamCooldown` 语义不变 |
| L2727 battleRetry | 重开 ui.battle.encounterId | 不变 |

### 2.4 渲染与派生数据

| 位置 | v2 现状 | v3 方案 |
| --- | --- | --- |
| L294-299 currentSubStage | zone+布尔 → 'deep'/'indoor'/'clockBack' | **删除**。v3 子场景即独立 mapId（corridor_deep / workshop_indoor / clock_back），B 包全量数据已按 §3.1 拆图 |
| L412-428 partyTrain / ecology 初始化 | `NaturalNav.createPartyTrain(DATA.mapV2, …)` | 改 `createNavV3(topology, hooks)` 会话内创建：partyTrain 跟随 `nav.state()` 的 y/scale； ecology 用 attachEcology |
| L712-718 laneCfg 夹紧 | getLaneConfig(DATA.mapV2,…).minX/maxX | 删除（spawn 注册表已保证）；需要 x 边界时用 `nav.currentMap().groundRoutes` 中当前 route 的 groundPoints 首尾 x |
| L1410-1418 主角/实体贴地投影 | `NaturalNav.getGroundY(DATA.mapV2, zone, lane, x, sub)` + `getLaneConfig().scale` | 改用 `nav.state()`（引擎已按折线插值返回 y/scale/gait）；世界渲染层（A 包）负责绘制 |
| L1327-1342 minimap dock | `MinimapRenderer.renderMinimapSvg(DATA.mapV2, …)` | 改传 C 包 `minimap_terrain.js`：数据源 `nav.resolveGraph()` + `nav.currentMap()`；渲染参数 lane→routeId |
| L1888-1896 世界地图 | `renderWorldMapSvg(DATA.mapV2, progress)` | 改 C 包 `worldmap_illustrated.js`；版式坐标用契约 §3.3（viewBox 1000×520）；discovery 驱动蒙雾 |
| L2092-2093 结局清单计数 | `discoveredSecrets.length '/ 6'`、`defeatedFears '/ 3'` 硬编码 | 改为从拓扑统计：`topo.hiddenPaths 总数`、`isFear encounter 总数`（B 包全量后为 32 图上限值）；避免新增暗道后文案失效 |
| L2962-2968 renderExplore | `world.renderExplore({ …, mapV2: DATA.mapV2 })` | 数据源换 `DATA.mapV3` + `nav.currentMap()`；bgLayers/parallax/ambient 字段名与 v3 §1.2 对齐 |

### 2.5 全局数据装配

- `DATA.mapV2 → DATA.mapV3`：`build_template.cjs` 数据装配更新（契约 §5 顺位 4），产物注入 `map_topology_v3.json` 全量 JSON。
- `NaturalNav`（v2 单文件）退役：`createNavV3`（A 包 natural_nav_v3.js）+ `transition_fx.js` 接管；`MinimapRenderer` 拆分为 C 包两件套。
- 兼容策略建议：过渡期同时保留 `DATA.mapV2`（B 包 verify_map_v2.js 回归仍需要），app.js 通过 `USE_NAV_V3` 开关切换，四套 v1.0 回归通过后再移除 v2 路径。

---

## 3. 存档 v3→v4 迁移要点（向后兼容）

### 3.1 版本链

- `freshSave()` L201-259：`v: 3 → 4`；新增字段全部在 freshSave 给默认值，沿用 L268-272 的「基线键合并」模式（旧档缺键自动补默认）。
- `loadSave()` L261-289：版本白名单 `(v!==2 && v!==3 && v!==4) → freshSave()`；迁移链 `combat.migrateSaveData`（v2→v3）之后追加 **`migrateSaveV3toV4(parsed)`**（建议放 app.js 存档区或独立 `save_migrate_v4.js`，纯 ES5）。
- `persist()` L292 不变（整包 JSON.stringify(S)）。

### 3.2 键位更替（v3 存档 → v4）

| v3 键 | v4 键 | 迁移规则 |
| --- | --- | --- |
| `S.zone`（zone 级） | `S.mapId`（图级）+ `S.zoneId`（派生） | 按 B 包 zone→maps 映射表换算；`zoneId = topo 查 mapId.zoneId` 供世界地图聚合。未知 zone 回落 `street_west` |
| `S.x`（数字坐标） | `S.spawnId`（注册表定位） | 迁移时取「旧 x 最近邻的注册 spawn」；查不到用该图第一个 spawn |
| `S.lane`（'main'/'back'） | `S.routeId` | `main→主链 route id（level 1 非 hidden）`；`back→暗道 route id`；若旧档在暗道中，迁移后置为所在图的 hiddenPath flag 已发现状态 |
| `S.indoorWorkshop / S.atClockBack / S.deepCorridor`（三布尔） | 删除（mapId 直接表达） | 为 true 时 mapId 分别映射 `workshop_indoor / clock_back / corridor_deep` |
| `S.visitedZones`（zone 粒度） | 保留 + 新增 `S.visitedMaps{}` | visitedZones 由 `visitedMaps → mapId.zoneId` 归并派生（向后兼容 C 包世界地图徽记）；**探索度 = visitedMaps ∪ discoveredSecrets ∪ openedChests ∪ defeatedFears 归一化** |
| `S.discoveredSecrets`（v2 secret path id 键） | 键改为 `hiddenPath.flag` | 迁移映射表由 B 包 `story_hooks.json` 提供（`legacySecretKey → v3Flag`）；旧键保留只读不删（防旧结局清单回退） |
| `S.openedChests / S.defeatedFears / S.defeatedRoaming` | 键不变 | chest/encounter id 全局唯一已由校验器 GID001 门禁，无需迁移 |
| `S.unlockedZones` | 保留 + 新增 `S.unlockedMaps{}` | 剧情解锁语义不变；fastTravel（L2775）改为按 mapId 判定 |

### 3.3 兼容红线

1. 旧档内任何 v2 zone 键（hall/street/corridor/vault/bridge/bookbinder）都不得静默丢弃——逐键映射，映射失败的项保留在 `S.legacyV3` 只读对象里。
2. `loadSave` 对 `parsed.v===4` 不做 migrate，直接走基线合并（`freshSave()` 键集合 ≥ v4 全字段）。
3. 探索度统计函数（C 包调用）必须对 v3/v4 存档同时可用：v3 缺 `visitedMaps` 时由 `visitedZones` 近似展开。

---

## 4. 回归清单

### 4.1 v1.0 四套验收脚本（合装后全部重跑，退出码必须为 0）

| 脚本 | 覆盖 |
| --- | --- |
| `work_packages/A_visual_vfx/verify_visual_vfx.js` | 视觉表现层 |
| `work_packages/B_natural_map/verify_map_v2.js` | v2 拓扑/暗道/小队跟随/FEAR 生态/小地图（USE_NAV_V3 过渡期仍需通过） |
| `work_packages/C_combat_v3/verify_combat_v3.js` | 战斗引擎 |
| `work_packages/D_word_enchant/verify_word_enchant.js` | 单词附魔 |

### 4.2 v1.1 新增验收

| 脚本 | 覆盖 |
| --- | --- |
| `work_packages/v1.1/A_engine_v2/verify_engine_v3.js`（A 包） | createNavV3 事件流/walkSimulate |
| `work_packages/v1.1/B_world_content/verify_content_v3.js`（B 包） | 内容自检 |
| `work_packages/v1.1/C_worldmap/verify_worldmap.js`（C 包） | 世界地图渲染 |
| `work_packages/v1.1/D_verify/verify_map_v3.js`（本包，门禁） | 拓扑 schema 64 条规则 + fixture 专项 + 17 负样本变体 |

### 4.3 D 门禁新增断言清单（verify_map_v3.js 六组）

1. G1 校验器契约：导出签名、64 条规则注册表无重复、null/空对象退化输入不抛异常、ES5 与确定性禁语扫描（校验器代码骨架）。
2. G2 内置 fixture 全量校验：零错误零告警；stats 断言（3 图/12 出口/1 暗道/5 spawn）；两次调用输出逐字节一致。
3. G3 fixture 专项：**换层往返对称**（图内 route 有向图强连通 + stairs 上下行 60px 内成对）、**暗道 reward 存在**（type/ref/flag）、**双向边 side 相对** + toSpawn 注册表核对。
4. G4 负样本检出：17 个破坏性变体逐一命中预期规则码（T002/M002/R004/R007/R005/E007/E006/E008/E012/E013/H002/E011/N004/N002/G001/G003/SP002）。
5. G5 外部内容：CLI 文件存在→全量校验；不存在→[SKIP]；B 包 map_topology_v3.json 自动探测复跑。
6. G6 规则码闭环：任何产出的 code 必须登记在册（禁止孤儿码）。

### 4.4 合装后手工回归（真机 WebView 87）

1. **零点击连穿**：夜班大厅 → 长街 → 钟楼前庭 → 旧书长廊深处 → 灯塔山脊，全程不点击任何传送点（契约零点击红线）。
2. 换层往返：corridor_mid 上层⇄主层、wharf_yard⇄wharf_loft 阁梯，往返路径均可达。
3. 暗道：进入 → cue 视觉 → occluder 降透明 → 奖励领取 → 返回主道；探索度计数 +1。
4. 锁定出口：flag 未满足时锁定提示弹出且不触发过图。
5. 存档续档：v3 旧档升级 v4 后原地图原位置恢复；杀掉 WebView 进程重启不丢档。
6. 泛舟水道：boat 出口进出 algae_canal/algae_grotto。

---

## 5. 双分辨率与 WebView 87 检查项

### 5.1 分辨率

- 逻辑视口固定 `viewH: 720`（校验器 M004 强制）；宽屏横版 1280×720 与窄屏/平板 16:10 适配：世界渲染按 `worldW` 横向卷轴，摄像机 x 跟随、y 按当前层 0.2s 缓动（契约 §2）。
- 世界地图 viewBox 固定 1000×520（契约 §3.3），缩放用容器宽度百分比 + `preserveAspectRatio`，禁止 `aspect-ratio`。
- 触控热区：`triggerMargin`（edge 36 / stairs 26 / 其他 30）在 DPR 缩放下按逻辑坐标计算，不做物理像素换算；摇杆/点击双输入并行（沿用 v2 双输入层）。
- 小地图 dock（L1387）在窄屏折叠为按钮态，展开浮层不遮挡摇杆区。

### 5.2 Android WebView 87（Chrome 87）禁用特性

| 类别 | 禁用 | 替代 |
| --- | --- | --- |
| CSS | `:has()`、`aspect-ratio`、独立 `transform` 属性写法（rotate/scale 单属性）、`inset` | 双 transform `-webkit-` 前缀合成、padding-top 占位比、top/left 定位 |
| JS | `?.`、`??`、`replaceAll`、`.at()`、`Object.hasOwn`、`const/let`、箭头函数、模板串、解构 | 三元 + `||`、`split/join`、下标访问、`var`、字符串拼接 |
| API | `structuredClone`、`Array.flat`、`globalThis`、`OffscreenCanvas`（87 不完整） | JSON 深拷贝、手写 flatten、`window/self` |
| 确定性 | 断言/校验逻辑禁 `Date.now`、`Math.random`（构建期已由 D 包扫描把关） | 注入的种子参数 |

- 检查手段：`node --check` 全部 JS + D 包禁语扫描（verify_map_v3 G1 已内置对校验器自体扫描；C 包 CSS 由 verify_worldmap 扫描）。
- 真机清单：WebView 87 实测拖动摇杆连穿 32 图、SVG 世界地图蒙雾过渡、Canvas 小地图 248×94 绘制、字体回退（中文文案「雾夜·守灯人·借书人」意象字形不缺字）。

---

## 6. 集成顺位对照（契约 §5）与签收

1. A 引擎合入 src/ → **D 校验器跑 B 全量数据**（`node verify_map_v3.js`，errors 必须为 0，warnings 逐条裁定）→ 修正差异；
2. C 渲染器接 `resolveGraph()` 与探索度存档字段（§3.2 visitedMaps）；
3. app.js 接线（本文 §2 清单逐项替换 + §3 存档迁移）；
4. build_template.cjs 数据装配更新 → 回归 §4.1 四套 v1.0 + §4.2 新验收 → 部署。

**门禁签收标准**：`node verify_map_v3.js` 输出 `ALL CHECKS PASSED` 且退出码 0；B 包全量数据 errors=0；warnings 存留项必须在 HANDOFF 中逐条写明裁定理由（建议项除外：W-E009/W-E010/W-R006 等提示性告警可由总控签字豁免）。