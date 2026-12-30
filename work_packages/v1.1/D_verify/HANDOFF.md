# HANDOFF —— D 包（验收与发布）v1.1 交付

> 交付包：`work_packages/v1.1/D_verify/`
> 角色：质量与验收工程师（子智能体 D / 工程 D）。本文面向总控（主工程）与后续集成者。

---

## 1. 交付物清单

| 文件 | 说明 |
| --- | --- |
| `schema_validator.js` | foglamp.natural_map.v3 拓扑纯函数校验器。`validateTopologyV3(topology) → { ok, errors:[{code,path,msg}], warnings:[…], stats, ruleCount }`；CommonJS + 浏览器全局（`FoglampSchemaValidator`）双导出；纯 ES5、零依赖、确定性。附带导出：`RULES`（规则注册表）、`groundYAt`（折线插值）、`OPPOSITE_SIDE`、`ruleCount()` |
| `verify_map_v3.js` | Node 验收 runner。`node verify_map_v3.js [topology.json 路径]`；无参数使用内置迷你 3 图 fixture；自动探测 B 包 `map_topology_v3.json`；输出 `[PASS]/[FAIL]/[SKIP]` 行 + `ALL CHECKS PASSED/FAILED` + 退出码 0/1 |
| `integration_plan.md` | 总控合装手册：app.js v2→v3 接线点清单（travelTo/doorways/secretPaths/openBattle 行号级映射）、存档 v3→v4 迁移要点、回归清单、双分辨率与 WebView87 检查项 |
| `HANDOFF.md` | 本文件 |

## 2. 校验器规则总数

**53 条 error 规则 + 11 条 warning 规则 = 64 条**（注册表 `RULES`，code 无重复）。

- 任务要求的全部断言均已覆盖并加码：schemaVersion、顶层/图级必填字段、全局 id 唯一、groundPoints 单调不减/覆盖 [0,worldW]/y 合理范围/坡度 ≤1.2、出口完整性（toMap 存在、跨图成对且 side 相对、toMap 与 toRoute 互斥、spawn 引用存在、**exit.auto !== true 即 error**）、图连通性（hall_entry BFS 全图可达 + 可返回起点）、无死路（非主链 route 与暗道终点需 landmark/chest/exit/hiddenPath 之一；hiddenPath 必有 reward；locked 出口必有 lockedHint）、encounter route 引用与 range 区间、FEAR sightRange ≤ range 长度一半。
- 纯函数按严重程度分别返回 `errors` 和 `warnings`。`ok` 只表示没有错误。发布命令会额外要求两份地图均无告警。

## 3. 首次独立交付记录（历史内置样本）

```
[PASS] G1 校验器契约（导出/注册表/退化输入/ES5 与确定性禁语扫描）
[PASS] G2 内置 fixture 全量校验（零错误零告警 + 确定性）
[PASS] G3 fixture 专项（换层往返对称/暗道 reward/双向边 side 相对/spawn 注册表）
[PASS] G4 负样本检出（17 个破坏性变体逐一命中预期规则码）
[SKIP] B 包内容 map_topology_v3.json 尚未产出（B_world_content/ 目录为空）
[PASS] G5 外部内容校验（CLI 参数 + B 包 map_topology_v3.json 探测）
[PASS] G6 规则码闭环（无孤儿码）
ALL CHECKS PASSED (245 assertions, 1 skipped).   // 退出码 0
```

- fixture：3 图（hall_entry ⇄ gallery_mid ⇄ vault_end）、5 route（+1 暗道 embedded）、12 出口（全部 auto:true）、1 暗道（含 reward/flag/双向返回出口）、6 landmark、1 chest、2 encounter（含 1 FEAR，sightRange 240 ≤ range 600 的一半）、5 spawn 注册表项；stairs 上层（main⇄sky）、locked hatch（requiresFlag + lockedHint）、跨图边全部 side 相对。
- 负样本矩阵：T002 / M002 / R004 / R007 / R005 / E007 / E006 / E008 / E012 / E013 / H002 / E011 / N004 / N002 / G001 / G003 / SP002 共 17 个变体全部被对应规则码拦截。
- 早期脚本在传入路径缺失时也会跳过。现在发布命令缺少任一输入都会失败，见 §4。

## 4. B 包与主工程地图签收（2026-12-29）

总控在 `main@fb49917` 上复核 [地图契约](../../../设计文档/v1.1-接口契约-地图引擎v3.md) §1.2、§1.4、§3.1 和 [集成手册](integration_plan.md) §6。由仓库根目录运行以下命令。

```bash
node work_packages/v1.1/B_world_content/verify_content_v3.js
node work_packages/v1.1/D_verify/verify_map_v3.js data/map_topology_v3.json
node tests/verify_map_navigation.cjs
```

两份数据各有 13 区、29 图和 100 个出口，原先各报相同的 44 条告警。修正 D 规则和内置测试样本后，各自均为 `errors=0 warnings=0`。D 发布命令通过 257 项断言，含 21 个破坏性变体。

| 原告警 | 数量 | 受影响位置 | 裁定依据 |
| --- | ---: | --- | --- |
| W-E009 | 24 | 24 条暗道各一个返回坡道 | 从暗层回同图明层，`toRoute` 为 26 px |
| W-E009 | 4 | `street_east`、`algae_canal` 各两处主道与低层间的坡道 | 两个方向都走 `toRoute`，为 26 px |
| W-E009 | 8 | `clocktower_plaza ↔ corridor_front`、`street_east ↔ bridge_upper`、`binder_shop ↔ binder_attic`、`highland_shrine ↔ lighthouse_stair` | 四对楼梯均走 `toMap`，为 30 px |
| W-M004 | 6 | `vault_gallery`、`workshop_indoor`、`river_culvert`、`lighthouse_top`、`wharf_loft`、`algae_grotto` | 均为非主迷宫，宽 1800，达到下限 |
| W-M004 | 2 | `hall_entry`、`vault_pier` | 均为非主迷宫，宽 1900，超过下限 |

主迷宫 16 图仍须满足 2200–2800，非主迷宫宽度小于 1800 报 `M004`、超过 2800 报 `W-M004`。边界出口 `edge` 保持 36 px。触发距离只取数值 26、30、36，其他值报 `E009`。三种值用错出口报 `W-E009`。发布时错误和告警均会阻断，未过滤历史告警码。

[导航回归](../../../tests/verify_map_navigation.cjs) 对两份数据各跑一次。从每图枢纽规划到出口，再从出口前 60 px 逐帧走入，核对实际触发的出口、落点、朝向、换层及暗道离开事件。两份均通过 100/100。缺少旗标时，B 包的上山与矮柜两处均拦截，主工程还拦截灯塔试炼，共 3/3。反向替换全部出口的触发距离后检出 100 个不同位置。

B 包压缩归档与其明文逐字节一致。主工程保留从馆藏回廊返回大厅时的 `x=1740` 和朝左方向，以及 `ex_lamptop_trial` 的 `night4_clear` 锁与提示。两份地图不能互相覆盖。此轮未修改正式或 B 包地图、导航和存档数据。

## 5. 裁定记录（实现取舍，供总控复核）

1. **id 唯一性作用域**：契约 §1.3/§1.4 明示 route id 与 exit id「图内唯一」，故 route/exit 按**图内唯一**校验（含 hiddenPath.exits 与图级 exits 共享命名空间）；map id（M002）、zone/landmark/chest/encounter/hiddenPath id 与 hiddenPath flag（GID001）按**全局唯一**校验——chest/hiddenPath 键直接落存档（openedChests/discoveredSecrets），全局唯一是存档安全红线。
2. **spawn id 命名空间独立**：spawn 注册表键不与实体 id 混检（fixture 中 spawn `hall_entry` 与 map `hall_entry` 合法并存，对应契约 §3.1 起点图）。
3. **覆盖性检查范围**：groundPoints 覆盖 [0, worldW] 为 error 的对象是**图级 groundRoutes**；暗道 embedded route 本质是局部夹层，只检查折线不越出 [0, worldW]（H005）+ 单调/坡度/y 域，不做全宽覆盖要求——否则契约每图 0-1 条暗道的设计必然全量误报。
4. **exit.pos.y 容差**：契约要求 pos.y = route 在 pos.x 处的插值地面 y；手工数据允许偏差 —— 偏差 >12px 告警（W-E005）、>60px 报错（E005）。
5. **跨图配对池**：E012/E013 的回边搜索包含目标图的 hiddenPath.exits（契约允许暗道口直连跨图边）。
6. **up/down 仅限图内换层**：side 为 up/down 且 toMap 跨图 → E003 报错（契约 §1.4「up/down 仅用于图内换层」）。
7. **换层强连通**：图内 route 有向图非强连通（可能单向跳落）记 **warning（W-G005）** 而非 error——单向坠落属合法 JRPG 设计，由总控按图裁定；fixture 专项断言则要求自身数据严格对称。
8. **死路容差**：G003 端点特征搜索半径 140px（覆盖 triggerMargin 36 + 门体宽 90 + 余量）；主链豁免定义为「图级 route 且 level===1 且 hidden===false」。
9. **chest reward 枚举超集**：契约 §1.6 chest 示例出现 `enchant_item`，而 §1.5 暗道 reward 枚举为 shards|oil|card|material|lore；chest 校验按超集（含 enchant_item）放行、超集外告警（W-C001），暗道 reward 严格按枚举报错（H007）。
10. **B 包 verify_content_v3.js 的职责边界**：enemyGroup 引用 combat_bundle 的敌方 id 存在性属 B 包内容自检（与战斗数据耦合），拓扑校验器只保证 enemyGroup 为非空字符串数组（N003），不做跨包引用检查。
11. **JSON 重复键**：JSON.parse 对重复键静默取后者，校验器无法探测；由 B 包自检与 code review 兜底。

## 6. 集成注意事项（给 A/B/C 三包的一句话约束）

- **A**：一切出口 auto:true 零点击；`resolveGraph()/walkSimulate()` 输出直接供 C/D 使用；事件流类型以契约 §2 为准（exit/levelChange/hiddenEnter/hiddenExit/discovery/locked）。
- **B**：spawn 注册表必须含 `hall_entry` 且指向起点图；所有跨图边两端各写一个 Exit（side 相对）；hiddenPath.flag 全局唯一；exit.pos.y 与折线插值对齐（>12px 会收告警）。
- **C**：fastTravel 节点键用 mapId；世界地图边线数据取 `resolveGraph().edgeList`；未发现区域蒙雾由 discovery 存档字段驱动。

## 7. 原始工作包交付边界（历史）

- 后续若出现 E012/E013（漏写回边）或 G001（孤图），先排查出口与回边。当前地图数量和签收顺序以 §4 及 [Pages 工作流](../../../.github/workflows/pages.yml) 为准。
- 本包未执行任何 git 写操作；未写入 D_verify 目录之外的任何文件；B/C/A 包文件均只读。
