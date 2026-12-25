# A 包 HANDOFF —— 地图引擎 v3（foglamp.natural_map.v3）

> 契约基准：`设计文档/v1.1-接口契约-地图引擎v3.md`（§1 schema / §2 API / §4 文件归属）
> 自测：`node verify_engine_v3.js` → 192 PASS / 0 FAIL / 退出码 0

## 交付物
| 文件 | 说明 |
| --- | --- |
| natural_nav_v3.js | 引擎主体，`createNavV3(topology, hooks, opts?)`，CommonJS + window 全局双导出，约 500 行 |
| nav_v3_ecology.js | 巡逻怪适配器 `attachEcology(navSession, entities, hooks?)`，双导出 |
| fixture_v3.json | 1 张 3 层测试图（low 暗道 / main / high），7 类出口全覆盖 + 1 暗道 + 普通/FEAR 遭遇各 1 |
| verify_engine_v3.js | Node 纯 ES5 自测（T1-T17），零依赖 |

## 引擎要点（集成方必读）
- `update(dt, input?)` 返回 Event[]：`exit / levelChange / hiddenEnter / hiddenExit / discovery / locked`；hooks 同步回调。
- **零点击**：一切出口 auto；`edge` 需朝向 side 且在带内行进；`stairs/slope/ladder` 带 0.5s 过渡（期间冻结输入）后换层/过图；`door/hatch/boat` 入热区即触发。触发一次后须离开热区重新武装，不重复。
- **跨图自动过图**：`toMap` 存在于拓扑内 → 事件后自动 `loadMap(toSpawn)`；目标图缺失（如 fixture 引用 B 全量图）→ 只派发事件不传送，由上层接管。
- **locked**：`requiresFlag` 未满足 → `locked` 事件 + `onLockedExit(exit)`，不传送不换层；flag 由 `nav.setFlag()` / `opts.flags` 提供。
- **暗道**：走入 `entry.x±30` 且在行进 → `discovery`（会话仅一次，写 flag）+ `hiddenEnter`，遮挡 alpha 缓动至 0.35、切层；暗道出口回明层 → `hiddenExit`。**暗道层与明层出口互不可见（按 routeId 过滤）**。
- **移动**：x 沿 groundPoints 折线推进、y 线性插值；坡度 >0.45 强制 `gait='walk'`（110px/s），平地 run 170px/s；摄像机 y 以 0.2s 缓动跟随当前层 yBase。
- `resolveGraph()` 纯函数：`maps[].exits` 含暗道出口；`edgeList` 为跨图有向边 `[from,to,kind]`（目标图暂缺也记录）。
- `walkSimulate(mapId, spawnId, exitId)`：确定性模拟（固定 1/60 步长，同实时速规则），locked 出口视为不可达；不扰动实时会话。
- 双导出：Node `module.exports = createNavV3`（另挂 `.createNavV3`）；浏览器 `window.createNavV3 / window.FoglampNavV3`。

## 生态适配器要点
- 状态机 `patrol → alert(0.6s) → chase → engaged`；`markDefeated(id)` 后永久 `defeated`；`resume(id)` 战后恢复巡逻。
- 触发链：`dist<sightRange 且同 route` → alert；`dist<aggroRadius` → `onEncounter`（怪冻结，由上层暂停行走开战斗）；脱钩 leash = 巡逻范围 ±110。
- **层隔离硬红线**：实体 route 与玩家 routeId 必须相等，暗道层与 main 永不互相触发（T16 已验证）。
- isFear 默认值更大（aggro 88 / sight 165 / chaseSpeed 86），fixture 内已显式给值。

## 给 B / C / D 的接口约定
- B：地图字段严格按 fixture 同构；每条跨图边两端各写一个 Exit（side 相反）；暗道层 route 需带 occluder。
- C：`resolveGraph()` 直接驱动世界地图版式与探索度蒙雾；`state().camY / occluderAlpha` 供渲染插值。
- D：`verify_map_v3.js` 可用 `walkSimulate` 批量验证 §3.2 路网可达性（locked 边需注入 flag 后复测）。

## 已知边界
- 出口热区以 `pos.x ± triggerMargin` 计；出口 pos 应落在所属 route 的 groundPoints 覆盖区间内（越界会被 walkSimulate 判为 exit_out_of_route）。
- `transition_fx.js`（契约 §4 提及的过场特效）不在本子任务交付清单内，由总控另行排期。