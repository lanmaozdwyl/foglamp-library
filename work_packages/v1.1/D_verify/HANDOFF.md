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
- warning 只做提示不阻断（worldW 建议带、triggerMargin/anim 配对偏离、startX 出界、2 条暗道提示、无 spawn 图、换层非强连通等）。

## 3. 运行结果摘要（内置 fixture）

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
- CLI 路径实测：非法 JSON 内容 → 逐条 `[ERR] code @ path :: msg` → exit 1；文件不存在 → `[SKIP]` 优雅跳过 → exit 0。

## 4. B 包内容校验状态

**跳过**：`work_packages/v1.1/B_world_content/` 当前为空目录，`map_topology_v3.json` 尚未产出。
B 交付后无需改动任何脚本，直接复跑：

```bash
node work_packages/v1.1/D_verify/verify_map_v3.js
# 或显式传参
node work_packages/v1.1/D_verify/verify_map_v3.js work_packages/v1.1/B_world_content/map_topology_v3.json
```

runner 会自动探测并全量校验，报告 stats + 错误/告警逐条明细。**门禁标准：errors=0；warnings 逐条裁定（integration_plan.md §6）。**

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

## 7. 已知边界与后续动作

- B 全量数据（27 图 + ≤5 暗道内图）落地后：复跑本 runner，若出现 E012/E013（漏写回边）或 G001（孤图）属高发项，优先修 B 数据而非放宽校验。
- 建议总控在 CI/合装脚本中固定执行顺序：A verify_engine_v3 → D verify_map_v3（B 全量）→ C verify_worldmap → app.js 接线 → 四套 v1.0 回归。
- 本包未执行任何 git 写操作；未写入 D_verify 目录之外的任何文件；B/C/A 包文件均只读。