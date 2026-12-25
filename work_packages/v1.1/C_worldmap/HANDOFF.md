# HANDOFF — C 包《手绘插画风世界地图 + 地形微缩图》接线说明（foglamp.natural_map.v3）

> 交付模块：`worldmap_illustrated.js` / `minimap_terrain.js` / `style_worldmap.css` / `verify_worldmap.js`
> 自测命令：在本目录执行 `node verify_worldmap.js` → 63 项全部 `[PASS]` + `ALL CHECKS PASSED`。
> 兼容性：纯 ES5、CommonJS + window 双导出、确定性输出（无 Math.random/Date.now）、SVG 仅用属性 transform、CSS 动画仅 opacity/stroke-dashoffset —— Android WebView 87 直接可用。

---

## 1. 全局导出

```js
window.WorldMapIllustrated = {
  renderWorldMap(data, discovery, opts) -> svgString,   // viewBox 1000x520
  worldMapHitTest(containerEl, handler) -> detachFn,    // 已发现节点点击 -> handler(zoneId)
  WORLD_NODES,                                          // 契约 §3.3 的 13 节点坐标（D 包可直接引用）
  DEFAULT_EDGES                                         // §3.2 聚合出的 12 条跨区域边
};
window.MinimapTerrain = {
  renderMinimapTerrain(mapData, state) -> svgString     // 固定 236x86，可直接塞进 #minimap-dock
};
```

`renderWorldMap` 入参：
- `data.zones`：B 包 map_topology_v3 的 zones（只需 id/name/layerTag/accent，多余字段忽略；accent 缺省走内置配色）。
- `data.nodes`（可选）：`{ zoneId:[x,y] }`，不传则用内置 WORLD_NODES（契约 §3.3 原坐标）。
- `data.edges`（可选）：`[{from,to,kind}]`，不传则用内置 DEFAULT_EDGES（hall⇄street … riverside⇄waterway boat 共 12 条）。kind 为 `secret|boat` → 虚线，其余 → 石板双线实线。
- `discovery`：`{ zoneId: true/false }`。未发现 zone：整块羽化雾罩 + 「？？」，无名称/徽记/热区，相邻边压暗（data-dim="1"）。
- `opts.currentZone`：当前 zoneId（缺省无灯火）。当前位置替换为灯火徽记（脉动由 CSS `.worldmap-stage .wm-lamp` 驱动）。

`renderMinimapTerrain` 入参：
- `mapData`：v3 的 MapData（`name / groundRoutes / exits / hiddenPaths` 原样透传即可）。
- `state`：`{ routeId, x, dir, flags }`；`flags` 兼容传存档的 `S.flags` 或旧版 `S.discoveredSecrets`。
- 规则：`level 2=高地(y30带) / 1=主道(y52带) / 0=低层(y72带)` 错落显示；hidden route 需 `route.flag`（或 hiddenPaths 内按 route.id 匹配的 `flag`）在 flags 中为真才显示；其上的 exits 随之隐藏；`requiresFlag` 未满足的出口箭头降暗（opacity .42）。

## 2. app.js 替换点清单（旧 v2 调用 → v3）

| # | 位置（现 v1.0 行号） | 现状 | 改法 |
| --- | --- | --- | --- |
| 1 | `src/app.js:80` | `var MinimapRenderer = window.MinimapRenderer;` | 追加 `var WorldMapIllustrated = window.WorldMapIllustrated; var MinimapTerrain = window.MinimapTerrain;`（`MinimapRenderer` 迁移完成前可保留） |
| 2 | `src/app.js:1326-1357` `renderMinimapNow()` | `dock.innerHTML = MinimapRenderer.renderMinimapSvg(DATA.mapV2, {...}, {width:236,height:86})` | 整体替换为 `dock.innerHTML = MinimapTerrain.renderMinimapTerrain(currentMapData(), { routeId: S.route || 'main', x: S.x, dir: S.dir, flags: S.flags || S.discoveredSecrets });`，其中 `currentMapData()` 来自 A 包 `navSession.currentMap()`（含 groundRoutes/exits/hiddenPaths）。**保留 0.14s 节流逻辑不动** |
| 3 | `src/app.js:1387` | `#minimap-dock` 按钮壳 | 不动（236×86 容器复用）；仅把 title 改为「点击展开雾灯屿航图」 |
| 4 | `src/app.js:1886-1900` modal `'map'` 分支 | `MinimapRenderer.renderWorldMapSvg(DATA.mapV2, {...})` | 替换为：`var wmSvg = WorldMapIllustrated.renderWorldMap({ zones: DATA.mapV3.zones }, discoveryOf(), { currentZone: S.zone });`，`.worldmap-stage` 容器样式已由 style_worldmap.css 增强，无需改 DOM 结构 |
| 5 | `src/app.js:2775` | `if (act === 'fastTravel') return travelTo(k);` | **无需改动**：v3 节点自带 `data-act="fastTravel" data-k="<zoneId>"`，走既有事件委托。可选增强：在 modal 打开后再挂 `WorldMapIllustrated.worldMapHitTest(document.querySelector('.worldmap-stage'), function(zid){ travelTo(zid); });`，返回的 detach 函数在 closeModal 时调用 |
| 6 | `src/app.js:1244` / `:2367` | worldMap 解锁逻辑 | 不动；v3 未发现 zone 不可点由渲染器保证（无 data-zone-hit） |

## 3. discovery 存档字段建议（存档 v3→v4 迁移）

```js
// v4 新增（zone 级）
S.mapDiscovery = { hall: true, street: true, ... };   // renderWorldMap 第二参直接透传
// 迁移规则：v3 的 S.visitedZones ∪ S.unlockedZones（为 true 者）→ 全部并入 mapDiscovery；
// 新 zone 初见即点亮（onDiscovery 钩子写 S.mapDiscovery[id] = true 并整包重绘 modal map）。

// 暗道 flag（map 级，供 MinimapTerrain）：继续沿用 hiddenPath.flag 键名写入 S.flags
// （若沿用旧 S.discoveredSecrets，模块已兼容读取：state.flags || state.discoveredSecrets）。
```

注意：世界地图雾罩只看 `mapDiscovery`（zone 级）；暗道虚线只在 MinimapTerrain 里按 flag 显示，两层互不依赖，D 包验收时可分开断言。

## 4. build_template.cjs / 页面装配

- `build_template.cjs` 第 43 行附近的 src js 清单：在 `'minimap_renderer.js'` 之后追加 `'worldmap_illustrated.js', 'minimap_terrain.js'`（旧 minimap_renderer.js 建议迁移完成后从清单移除，文件本身保留）。
- CSS：在 `style.css` 之后追加拼接 `'style_worldmap.css'`（style_worldmap.css 只做增量覆写，重复定义 .worldmap-stage/.minimap-dock 时以后加载者为准）。

## 5. 样式类契约（style_worldmap.css 提供）

- 世界地图：`.wm-svg` `.wm-layer-*` `.wm-node` `[data-zone-hit]`（cursor/hover）`.wm-emblem-ring` `.wm-zname/.wm-ztag/.wm-unknown` `.wm-lamp`（灯火脉动）`.wm-lamp-flame` `.wm-fog/.wm-fog-blur`（雾呼吸）`.wm-edge-secret`（虚线流动）。
- 微缩图：`.mm-terrain-svg` `.mm-route(-L0/-L1/-L2/-cur/-hidden)` `.mm-arrow(-left/-right/-door/-boat)` `.mm-lvl(-up/-down)` `.mm-pos(-pulse)` `.mm-pos-dir`。
- 动画全部只用 `opacity` 与 `stroke-dashoffset`，无 :has、无 aspect-ratio、无独立 translate/rotate/scale 属性。

## 6. 已知设计取舍（供总控裁定）

1. 钟楼剪影放在 corridor（旧书长廊）节点旁 —— 长廊位于钟楼内部（clocktower_plaza 进门即石阶）；如需改挂 street/binder，改 `BUILDING_POS` 一处即可。
2. 灯塔剪影放 highland_top 节点左下（避免顶出 1000×520 视界），灯塔灯火穿雾常亮。
3. 边的曲线弯向由 zoneId 字符串哈希决定（确定性）；若 B/总控想固定某条边的走向，可在 data.edges 项上加 `bow` 数值覆盖（当前版本暂未实现该覆盖点，需要时再提）。
4. 未发现区域的边仍以 0.2 左右透明度隐约可见（雾下隐路），若要求「完全不可见」把 `renderEdges` 里 dim 分支整段不绘即可。

## 7. 验证口径（与 D 包对齐）

- `renderWorldMap` 输出含 `class="wm-node"` ×13、`class="wm-edge ` ×12、`class="wm-bldg"` ×6、`class="wm-fog"` = 未发现数、`data-zone-hit=` = 已发现数、`data-dim="1"` = 两端至少一端未发现的边数。
- `renderMinimapTerrain` 输出含 `data-route="<routeId>"`、`class="mm-route-L<level>"`、`class="mm-arrow`（每个可见出口 1~2 个元素）、`class="mm-pos mm-pos-pulse"`。
- 两渲染器对相同入参输出逐字节一致（确定性）；`node verify_worldmap.js` 必须全绿后方可合入。