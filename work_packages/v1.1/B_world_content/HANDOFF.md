# B 包 v1.1 交接单 · 世界扩容与内容（13 区域 / 29 图全量数据）

- **交付目录**：`work_packages/v1.1/B_world_content/`（零冲突隔离交付；未修改本目录外任何文件；未执行任何 git 写操作）
- **数据基线**：`foglamp.natural_map.v3` · 依据《v1.1-接口契约-地图引擎v3》§1 schema 逐字构建；文案全中文，沿用「雾夜 · 守灯人 · 借书人」意象，无现代网络用语
- **自检**：`node verify_content_v3.js` → **ALL CHECKS PASSED (5067 assertions)**（纯 ES5，零第三方依赖，确定性输出）

## 一、交付文件清单

| 文件 | 职责与核心内容 |
| --- | --- |
| `map_topology_v3.json` | 全量世界数据：顶层 `spawnPoints` 注册表（86 个：开局 1 + 每图快传枢纽 29 + 跨图到达 56）+ `zones` 数组（13 区域 / 29 张标准图，id 与名称与契约 §3.1 枚举逐字一致）。每图含 `worldW`（支线 ≥1800，主迷宫 2200-2800）、`groundRoutes`（39 条可见折线 = 29 主道 + 10 支层，scale 0.44-0.66 错落；另有 24 条暗层折线嵌于 hiddenPaths）、`exits`（76 个，全部 `auto:true`：56 跨图 + 20 图内换层，pos.y 与折线线性插值严格对齐）、`hiddenPaths`（24 条可走入暗道：cue/occluder/entry/hidden route/reward/flag 齐全）、`landmarks`（138）、`chests`（34）、`encounters`（48，普通+FEAR 混布，每图 FEAR/Boss ≤1） |
| `story_hooks.json` | 第四夜《留灯的人》三幕大纲（每幕：场景 briefs + 叙事点清单 + 分支对白要点，共 12 叙事点 + 6 分支对白点）；借书人名录 12 位（姓名 + 还书短篇一句话 + 所在图 id + 锚点 landmark id）；群像支线 6 条（摊主父女 / 修灯匠学徒 / 装铺祖母 / 老馆员 / 码头双阵营 / 摆渡纸鸢师）；`world_anchors` 汇总（灯塔高地主线钩子、码头双阵营、水道采集与泛舟） |
| `encounter_additions.json` | 新敌人 6 种（雾芯灯蛾 / 潮页蟹 / 苇纸鹭 / 雾灯游灵 / 锈灯傀儡 / 墨潮水母，均带 hp/atk/三拍意图循环/弱点词，弱点词对接 D 包英文词条库）；区域 Boss 2（灯塔巡夜人·雾潮合像 hp160 / 桥洞水纸影 hp120，含二阶段）；新编队 4；挑战关「雾潮回廊」8 波次表（含波间规则与通关奖励钩子）。所有 id 与 `data/combat_bundle_v3.json` 零冲突 |
| `verify_content_v3.js` | 结构自检：JSON 可解析与 schemaVersion；契约 §3.1 枚举逐字比对；exit 引用存在、toMap/toRoute 互斥、auto 全 true、pos.y 插值一致；27 条契约边双向对称 + 零增删 + 29 图强连通零死路；groundPoints x 单调不减且在 [0,worldW]；「岔路必有奖」铁律；FEAR ≤1；敌人 id 可解析；spawn 注册表完整；story_hooks 与 encounter_additions 结构校验 |

## 二、内容锚点速览

- **第四夜《留灯的人》主线钩子**：`street_west` 续借条最后一行（入口）→ `highland_path` 山道石碑 → `highland_gate` 门环刻字「灯在，人在」→ `highland_ridge` 界木与雾上之灯 → `highland_shrine` 长明的第四盏 → `lighthouse_stair` 三十年潮痕 → `lighthouse_top` 灯室（灯塔守望者 = 最后一位借书人；Boss「雾潮合像」后交付《留灯的人》，解锁 `night4_clear` 与挑战关）。
- **码头旧仓双阵营支线**：`wharf_yard` 双阵营告示（蓝章账房 / 红章工头）→ `wharf_loft` 两本潮账对账，双分支 + 和解分支。
- **水道采集与泛舟**：`river_culvert` 泛舟木牌（boat 出口接 `algae_canal`）→ 沉箱书捆周期采集 → `algae_grotto` 水下灯骸（前任的旧灯）。
- **v2 核心内容继承**（按新 schema 重排坐标）：捧书的孩子与续借条（street_west）、母亲笔迹（corridor_front）、矮柜暗门→隐藏书库（door + `cabinetAligned`）、双轨还书车 / 阅览桌营地（长廊）、桥头铜管门铃「两短一长」（bridge_upper）、试衣灯圈 / 修灯匠学徒 / 三本夜班公簿（workshop_indoor）、装订铺祖母与孙女 / 红织带暗梯→破雾火油（binder）、旧护布与门槛前的铜灯·前任（clock_back）、蓝色纸签·纸码头 / 七盏灯 / 英文封印箱 #1（vault_pier）、琥珀灯油（street_west）、星纹附魔书签（corridor_front 暗道）、锻造星铁与前任笔记（bridge_under 暗道）；v2 三只 FEAR 原位保留（corridor_deep / bridge_upper / clock_back），均配绕避暗道。

## 三、区域亮点

| 区域 | 亮点 |
| --- | --- |
| hall 夜班大厅 | 序幕教学双图；老馆员名录第 1 页（收集线引子） |
| street 雾灯长街 | 西/东/前庭三图枢纽；东段三层（主道 + 灯架巷栈道 + 河岸下街）三向辐射 |
| corridor 旧书长廊 | 标杆迷宫：鲸窗夹层高层 + 矮柜暗门 + 书架裂缝暗道；深处 FEAR 与绕行夹层 |
| vault 隐藏书库 | 书桥 / 纸码头；水镜夹层暗道样板 + 英文封印箱 |
| binder 街尾装订铺 | 竖向三段（铺面→阁楼→钟盘背面）楼梯网；祖母织带暗格 |
| bridge 余烬桥头 | 拱形桥面 + 桥亭瞭望台 + 桥洞水线双层；区域 Boss 桥洞水纸影 |
| riverside 河滩 | 苇丛采集 / 鹭形纸鸢 / 渠顶吊板暗道 / boat 泛舟渡口 |
| highland 三层 | 山麓→山脊→灯塔层层登高（yBase 逐图抬升）；雾林兽径 / 龛后石隙 / 梯井吊格暗道 |
| wharf 码头旧仓 | 货箱迷宫 + 顶层栈道 + 双阵营支线 |
| trial 灯塔回廊 | 挑战关：高窗走台 + 三段波次闸门（权威 8 波表在 encounter_additions） |
| waterway 藻痕水道 | 泛舟水线 + 浅滩涉水双层；沉没书舱暗道 + 水穴藻影 FEAR |

## 四、关键设计决策与契约差异上报（请总控裁定/知悉）

1. **§3.1 计数差异（重要）**：契约表头写「27 张标准图」，但 §3.1 表格实际枚举 **13 区域 / 29 个地图 id**。按「不得增删改名」的字段级要求，本包交付与表格枚举逐字一致的 **29 图**，未增删改名任何 id。verify 已内置该基准表，C/D 请同步口径。
2. **hall 内部衔接边（重要）**：§3.2 未列出 `hall_entry ⇄ hall_annex` 的边，但两图均被 §3.1 枚举且 hall_entry 为开局图——不补边则序幕图不可达、构成死路。本包补充 1 条双向 edge（`ex_hall_entry_right` / `ex_hallannex_left`），并在 verify 中单列为「已报备补充边」（其余 27 条契约边零增删）。
3. **side 语义约定**：依 §1.4 注释「up/down 仅用于图内换层」，所有跨图出口一律 `side=left|right`；§3.2 的 `stairsUP/DOWN`、`slopeUP` 记号映射为 `kind=stairs/slope/ladder` + `anim=climb/descend`。verify 强校验：side∈{up,down} ⇒ toRoute；side∈{left,right} ⇒ toMap。
4. **跨图出口防误触布局**：`street_west` 的上山坡道置于二楼露台（high）末端、`street_east` 的装订铺 edge 在灯架巷栈道（high）末端、下行河岸石阶在河岸下街（low）末端——主路直行不会被跨图出口截走。图内换层对（同 x 上下双出口）共 10 组，全部双向可回。**建议 A 包**：up/down 换层触发加「朝向/短暂停留」意图判定，主路直行不误触；跨图 side=left/right 无此问题。
5. **旗标门**：`night4_unlock` 只加在 street_west 上山端（入口锁），highland_path 折返不锁；`cabinetAligned` 矮柜门保留 v2 原 lockedHint 文案。锁闭出口按契约「提示且不触发」。
6. **区域 Boss 表达**：以 `isFear:true + rewardTier:'boss'` 的遭遇区承载（`boss_lighthouse_tide` @ lighthouse_top、`boss_bridgeunder_paper_tide` @ bridge_under）；挑战关地图用 3 个遭遇区做波次闸门表现层，**权威波次表为 `encounter_additions.trial_corridor_waves`（8 波）**，app 接线时以该表驱动波次战与波间恢复。
7. **保留敌人**：`ember_keeper`（第一夜 Boss）与 `former_keeper`（前任·秘密 Boss）未编入巡逻编组，留给剧情脚本战（clock_back 的「门槛前的铜灯·前任」NPC 即触发锚点）；挑战关第 6/7 波以纸影巡卫、噬页钟兽作前夜回响。
8. **收集线钩子**：12 位借书人名录的锚点地标（`lm_*_borrower`）已布满 12 张不同地图；集齐后 flag `registry_complete` 解锁《第七码头》强化章（奖励数值由 B5/C 定版）。

## 五、给 A / C / D 的接口要点

- **A 引擎**：`exits[].pos` 已按 groundPoints 线性插值对齐（容差 1.6px，verify 断言）；暗道语义 = cue 常驻于 `entry.x`，走入后 occluder alpha 0.35 切 `hidden route`，返回出口 `toRoute:'main'`；`toMap/toSpawn` 与 spawn 注册表 100% 互验。巡逻怪字段沿用 v2 语义（range/startX/speed/chaseSpeed/aggroRadius/sightRange/enemyGroup/rewardTier），可直接接 `attachEcology`。
- **C 世界地图**：每 zone 已带 `layerTag` 与 `accent` 徽记色；每图提供 `<mapId>__hub` 快传出生点；探索度可用 `secret_*` flags + route 走过占比统计。
- **D 验收**：`verify_content_v3.js` 可直接并入总验收（内嵌契约基准表 CONTRACT_ZONES / CONTRACT_EDGES / MAIN_MAZE，便于口径统一）；补充边与 29 图口径见第四节，如总控裁定不同，仅需改基准表两处重跑。

## 六、离线自检结果

```text
$ node verify_content_v3.js
[PASS] verify_content_v3.js 纯 ES5：node --check 通过，无 const/let/箭头/模板串/可选链/空值合并。
[PASS] 4 份 JSON 可解析；schemaVersion：map=foglamp.natural_map.v3 / hooks=foglamp.story_hooks.v1 / additions=foglamp.combat.v3.additions.v1 / combat=foglamp.combat.v3；全数据零 auto:false。
[PASS] 契约 §3.1 枚举逐字一致：13 区域 / 29 个地图 id 与名称全部命中（表头「27 张」与表格枚举数不符，以枚举为准并已报备总控）。
[PASS] 全图结构合规：29 图 / 可见 groundRoutes 39 条（29 主道 + 10 支层）x 单调不减且在 [0,worldW]；pos.y 与折线插值一致；138 地标 / 34 宝箱 / 48 遭遇（9 图布 FEAR/Boss，每图 ≤1）；图内换层全部双向可回；24 条可走入暗道（暗层 route hidden:true 且 occluder/cue/reward/flag 齐全）。
[PASS] 跨图路网与契约 §3.2 逐字对称：27 条契约边双向各一 Exit（kind/side 相对）、跨图出口恰 56 个零增删；另含 1 条已报备的 hall 内部衔接边；29 图从 hall_entry 出发全部可达且均可折返，零死路。
[PASS] spawnPoints 注册表合规：86 个出生点（开局 1 + 快传枢纽 29 + 跨图到达 56），map/route/x/facing 全部有效且覆盖全部 toSpawn 引用。
[PASS] 「岔路必有奖」铁律全绿：10 条非主链 route 尽头落在 chest/landmark（端点窗口 ±280px）+ 24 条暗道均带 reward 实体。
[PASS] 全部巡逻/FEAR/Boss 编队引用的敌人 id 均可解析（combat_bundle_v3 + encounter_additions 并集）；本体涉及 14 种敌人，词表共 16 种，未上场：ember_keeper, former_keeper。
[PASS] story_hooks 合规：第四夜三幕（12 叙事点 + 6 分支对白点，锚点全部命中实体）；借书人名录 12 位散布 12 图；群像支线 6 条（码头双阵营/水道采集泛舟锚点齐备）。
[PASS] encounter_additions 合规：6 新敌人（均带 hp/atk/三拍意图循环/弱点词）+ 2 区域 Boss（灯塔巡夜人·雾潮合像 / 桥洞水纸影，含二阶段）+ 4 编队 + 挑战关「雾潮回廊」8 波次表；与现有词表零 id 冲突。
ALL CHECKS PASSED (5067 assertions).
```