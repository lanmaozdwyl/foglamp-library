# 《雾灯图书馆》v1.1.0 · A 组演出打磨与新卡插画工作包交接

**交付日期**：2026 年 12 月 25 日
**隔离交付目录**：`work_packages_v110/A_cutin_polish/`
**兼容基线**：Android WebView 87（零外链、零 `?.` / `??` / `replaceAll` / `.at()` / `Object.hasOwn` / `structuredClone` / `:has()` / 独立 `scale`/`translate`）

---

## 一、交付文件清单

| 文件 | 导出接口（Browser & CommonJS） | 核心能力 |
| :--- | :--- | :--- |
| `vc_cutin_and_gacha_fx.js` | `window.CutinGachaFx` / `module.exports` | 1. `renderVcCutinHtml(roleId, vcName, vcDesc, portraitSrc, shiftStyle)`：《另一个伊甸》风斜切破框同伴立绘闪切横幅（纯 GPU `transform` 1.15s 动画，`pointer-events: none` 不阻挡操作，三职业专属暖金/海蓝/紫金主题）；<br>2. `renderGachaStageHtml(results, revealedMask, cardArtFn)`：雾灯牌匣开匣翻牌仪式（烫金书灯纹章内联 SVG 卡背 + 稀有度光晕呼吸提示，支持 `data-act="revealGachaCard" data-k="<i>"` 单张翻牌与 `data-act="revealAllGacha"` 一键全开，史诗/传说触发旋转星盘光晕）；<br>3. `renderStatusTooltipHtml(statusId, stacks, extra)`：9 类战斗状态词条点击释义卡片（`strength`/`dexterity`/`vigor`/`thorns`/`vulnerable`/`weak`/`doom`/`ink`/`power`，含精确公式与战术建议）；<br>4. `getCutinGachaStyles()`：配套 WebView 87 安全 CSS 样式表。 |
| `card_art_expansion_v110.js` | `window.renderCardArtV110`, `window.CardArtExpansionV110` / `module.exports` | 为 C 组新增的 6 张流派金卡/能力牌（`lantern_vigil_oath`, `lantern_radiant_bash`, `painter_ink_storm`, `painter_final_chapter`, `clock_chrono_loop`, `clock_split_second`）绘制高精度复古版画双拱门内联 SVG 插画（`viewBox="0 0 180 112"`），与 `src/card_art.js` 100% 视觉同源，未知 ID 返回 `null` 便于无缝链式回退。 |
| `explore_organic_fx.js` | `window.createExploreOrganicFx`, `window.ExploreOrganicFx` / `module.exports` | 彻底替换路面黑杆小蜡烛与后景调试虚线：<br>- `drawOrganicPortalGlow(ctx, x, groundY, zScale, t, kind)`：贴地石阶暖光池 + 轻柔光柱薄雾 + 浮动风标微光；<br>- `drawSecretFireflyTrail(ctx, points, t, activeInBack)`：青金/暖金萤火微光颗粒引路暗道（零虚线）；<br>- `drawZoneAmbientParticles(ctx, zoneId, camX, W, H, t, dt, opts)`：6 大区域差异化自然粒子（`street` 金秋银杏叶、`corridor` 暖金尘埃光斑、`bridge` 细雨与地面水波涟漪、`vault` 发光纸灯水母、`bookbinder` 红丝带与碎纸絮、`hall` 温柔微光尘屑）。 |
| `verify_cutin_polish.js` | Node 离线验证脚本 | 覆盖 WebView 87 静查、3 职业 VC 闪切、翻牌仪式双态、9 类状态浮窗、6 张新卡 SVG、以及离屏模拟 Canvas 探索光池/萤火暗径/6 区域粒子帧推进。 |

---

## 二、总控合装接入建议

1. **换阵 VC 闪切、牌匣翻牌与状态释义**：
   - 将 `CutinGachaFx.getCutinGachaStyles()` 注入页面样式表；
   - 触发换阵 VC 时在战斗顶层插入 `CutinGachaFx.renderVcCutinHtml(...)`（1.2s 后移除 DOM）；
   - 牌匣开匣界面使用 `CutinGachaFx.renderGachaStageHtml(pulls, mask, cardArtFn)` 并监听 `revealGachaCard` / `revealAllGacha` / `closeGachaStage`；
   - 战斗中点击状态徽标弹出 `CutinGachaFx.renderStatusTooltipHtml(statusId, stacks, extra)`。
2. **新卡雕版插画挂载**：
   - 在 `renderCardIllustrationSvg(cardId, roleTag, rarity)` 入口优先尝试 `if (window.renderCardArtV110) { var v = window.renderCardArtV110(cardId, roleTag, rarity); if (v) return v; }` 即可无缝扩展至 36 张全手绘卡面。
3. **探索自然光影与生态粒子替换（`src/world.js`）**：
   - 移除 `renderExplore` 中的黑色细柱小蜡烛与后景调试虚线绘制；
   - 入口提示改调 `organicFx.drawOrganicPortalGlow(...)`，后景隐藏路径改调 `organicFx.drawSecretFireflyTrail(...)`，氛围粒子改调 `organicFx.drawZoneAmbientParticles(...)`。

---

## 三、离线核验记录

运行命令：
```sh
cd "work_packages_v110/A_cutin_polish"
node --check vc_cutin_and_gacha_fx.js card_art_expansion_v110.js explore_organic_fx.js verify_cutin_polish.js
node verify_cutin_polish.js
```

核验结果：
- `node --check` 4/4 全绿；
- WebView 87 静查违规数 `0`；
- 3 职业 VC 闪切、翻牌仪式部分/全开双态、9 类状态词条浮窗、6 张新卡 SVG、6 大区域自然环境粒子与萤火暗径（`debugDashCalls: 0`）全部通过。

严格恪守隔离边界，未触动任何 `src/`、`data/` 或现行发布包。
