# 《雾灯图书馆》v1.0 第一阶段 · A 组视觉特效与箱庭视差工作包交接

**交付日期**：2026 年 12 月 24 日  
**隔离交付目录**：`/Users/lanmao/Documents/Codex/游戏开发/雾灯图书馆成熟模版/work_packages/A_visual_vfx/`  
**兼容基线**：Android WebView 87（零外链、零 `?.` / `??` / `replaceAll` / `.at()` / `Object.hasOwn` / `structuredClone`）

---

## 一、交付文件清单

| 文件 | 导出接口（Browser 全局 & CommonJS） | 核心能力 |
| :--- | :--- | :--- |
| `combat_vfx_v2.js` | `createCombatVfxV2`, `CombatVfxV2` | 《杀戮尖塔 1/2》×《另一个伊甸》六段式动作级战斗打击反馈引擎（1~3 敌站位、三角色 5 态关键帧姿态、4 类差异化武器特效、金属护甲火花与 `armor_shatter` 晶盾碎裂、`doom_execute` 合拢书页/断头墨刃、三级顿帧 `35/65/95ms`、`40ms` 黑金高反差漫画闪帧、定向震屏、28/38/50px 分级弹跳数字、多目标/AOE 磁吸贝塞尔瞄准线、血条预扣血与 `☠ 斩杀!` 脉冲徽标） |
| `parallax_decor.js` | `createParallaxDecor`, `ParallaxDecor` | 《另一个伊甸》四层箱庭景深视差与前景遮挡绘制模块（覆盖 `hall` / `street` / `corridor` / `vault` / `bridge` / `bookbinder` 6 大区域：`0.20x` 云海钟塔远景 + `0.55x` 中远景窗灯拱影 + `1.28x` 近景铸铁灯柱/垂柳/哥特廊柱/书摞/桥栏/暖金散景光斑 Bokeh；主角靠近前景遮挡物水平范围时平滑插值至 `alpha: 0.42`，离开后恢复至 `0.96`） |
| `status_oil_icons.js` | `StatusOilIcons`, `getStatIconSvg`, `getStatusIconSvg`, `getEnchantIconSvg`, `getOilIconSvg` | 纯内联高清 SVG 矢量图标库：新版五维属性（`atk`/`def`/`vit`/`spd`/`lck`，自动兼容映射旧键 `lumen`/`ward`/`vitality`/`insight`/`fortune`）、7 种尖塔标准状态（`strength`/`dexterity`/`vigor`/`vulnerable`/`weak`/`thorns`/`doom`）、7 款卡牌附魔徽记、4 款雾灯灵油彩绘玻璃瓶（`oil_amber`/`oil_whale`/`oil_fire`/`oil_herb`） |
| `audio_v2.js` | `createAudioV2`, `AudioV2` | 离线 WebAudio 合成音效升级版（完全向后兼容原 `src/audio.js`）：`playComboHit(hitIndex, cfg)` 递进音高 `1.00x → 1.15x → 1.32x → 1.48x`、金属护甲撞击 `armor_hit`、护甲崩碎玻璃音 `armor_shatter`、低频重击 `heavy_impact`、换阵战吼号角和弦 `vc_horn`、终焉斩杀 `doom_execute`、饮用灵油 `potion_drink` |
| `verify_visual_vfx.js` | Node 独立验收脚本 | 离线 WebView 87 静查 + 离屏模拟 Canvas 2D 全事件帧推进 + 前景遮挡插值 + 25 枚 SVG 合法性 + 音频递进音高核验 |

---

## 二、第二阶段（总控合装）接入建议

1. **战斗渲染合装（`src/world.js` & `src/app.js`）**：
   - 初始化：`var vfx = createCombatVfxV2({ width: W, height: H, onAudio: function (id, payload) { audio.sfx(id, payload); } });`
   - 接入 C 组事件流：遍历结算返回的 `events[]` 逐条调用 `vfx.trigger(ev)`；每帧调用 `vfx.step(dt)`，读取 `vfx.getCameraTransform()` 应用定向震屏与缩放，读取 `vfx.getHeroPoseState()` 驱动 `drawHeroRig` 偏移/倾角/缩放/举灯，角色与 1~3 名敌人绘制完成后调用 `vfx.renderOverlay(ctx, t)`。
   - 拖拽瞄准与预扣血：调用 `vfx.drawTargeting(ctx, hoverState, t)`（`targetIndex: 0..2` 或 `-1` 全体分叉）与 `vfx.drawHpPreviewOverlay(ctx, x, y, w, h, hp, maxHp, incomingDmg, doom, t)`。
2. **箱庭视差合装（`src/world.js` `renderExplore`）**：
   - 背景绘制前调用 `parallax.renderFarLayer(ctx, state.zone, camX, W, H, t, { timeOfDay: state.timeOfDay })` 与 `parallax.renderMidFarLayer(...)`；
   - 主角与 NPC 绘制完之后调用 `parallax.renderForegroundLayer(ctx, state.zone, camX, state.x, scale, W, H, t, dt)` 实现前景遮挡自动半透（`0.42`）与暖金散景光斑。
3. **属性 / 状态 / 灵油 UI 与音效替换**：
   - 直接用 `createAudioV2()` 替换 `createAudio()`，原调用 `sfx('slash' / 'crit' / 'block_hit' / ...)` 100% 兼容；
   - UI 面板直接插入 `getStatIconSvg(...)`、`getStatusIconSvg(...)`、`getEnchantIconSvg(...)`、`getOilIconSvg(...)` 输出的内联 SVG。

---

## 三、离线核验记录

运行命令：
```sh
cd "/Users/lanmao/Documents/Codex/游戏开发/雾灯图书馆成熟模版/work_packages/A_visual_vfx"
node --check combat_vfx_v2.js parallax_decor.js status_oil_icons.js audio_v2.js verify_visual_vfx.js
node verify_visual_vfx.js
```

实测结果（全部 PASS）：
- `node --check`：5 份脚本全部通过。
- WebView 87 静查：`webview87Violations: 0`（零高版本语法、零外网 URL）。
- 战斗打击帧推进：`12` 组 `BattleFxEvent`（覆盖 4 类武器、多段连击、护甲碎裂、破势击晕、终焉斩杀、换阵 VC、灵油、共鸣爆发、单体/AOE 瞄准线、`☠ 斩杀!` 预警），共 `141,039` 次离屏 Canvas 2D 调用全部合法。
- 6 大区域视差与前景遮挡：`street_lamp_l` 初始 `alpha = 0.96` → 主角经过遮挡平滑插值至 `0.42` → 主角离开平滑恢复至 `0.96`。
- 内联 SVG 矢量库：`25` 枚图标（5 属性 + 2 旧键映射 + 7 状态 + 7 附魔 + 4 灵油瓶）均非空、结构完整、零外链。
- 音频递进音高：`playComboHit(0 / 1 / 2)` 精确输出 `1.00x → 1.15x → 1.32x`，合成追踪 `44` 条事件零报错。

未改动任何 `src/`、`data/` 或外层发布包，严格恪守隔离边界。
