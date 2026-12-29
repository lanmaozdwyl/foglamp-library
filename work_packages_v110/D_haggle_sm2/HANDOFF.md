# D 组交付交接 · v1.1.0（游商英文砍价试炼 × 奇遇石碑英文谜题 × SM-2 间隔复习与学习看板）

2026 年 12 月 25 日 · 隔离目录：`work_packages_v110/D_haggle_sm2/` · 对齐蓝图：`设计文档/v1.1-尖塔试炼与全手绘演出升级蓝图.md`

**已完成并通过全量离线静态与确定性核验，等待总控合装。** 本工作包严格限定在 `work_packages_v110/D_haggle_sm2/` 内新建，未修改外层 `src/`、`data/` 或其他分组目录。全部 JS 采用纯 ES5 语法，兼容 **Android WebView 87**（零 `?.`、`??`、`replaceAll`、`.at()`、`Object.hasOwn`、`structuredClone`），`node --check` 与 `verify_haggle_sm2.js` 6/6 全绿通过。

## 一、交付文件清单

| 文件 | 用途 | SHA-256 |
| --- | --- | --- |
| `haggle_and_sm2_data.json` | 游商 7 折砍价商贸优先题池（36 题）、3 组奇遇英文石碑谜题配置（36 题）与 SM-2 轻量参数配置 | `8981cef2820d3e7e83c11f543411f9ff5279e8b88734ab2c2ab2d0b081e63eec` |
| `merchant_haggle_and_sm2.js` | 纯 ES5 / WebView 87 规则引擎（同时导出 `window.createHaggleSm2Rules` 与 `module.exports`） | `c9e620e04a59fafaf889a85bf0bdc9a783f3abab767a6c92c626734a291e5cee` |
| `verify_haggle_sm2.js` | WebView 87 静态扫描 + 6 大场景确定性单测验收脚本 | `d8f51885880cfc9bfed0bed450c27b34ee51b663ce980fe5c1f020a040ebfc1a` |
| `HANDOFF.md` | 本交接与总控 / B / C 组接入说明 | — |

## 二、核心能力与接口契约

初始化方式：
```js
var haggleSm2 = createHaggleSm2Rules(FOG_DATA.english, FOG_DATA.wordEnchant, FOG_DATA.haggleSm2);
```

### 1. 游商英文砍价试炼（供 C 组游商书摊调用）
- `createInitialHaggleState(saved)`：初始化/规范化游商砍价状态（可随爬塔 `run` 存读）。
- `startMerchantHaggle(haggleState, shopNodeId, vocabState, preferredTier)`：
  - 按 `preferredTier` 优先从 36 道纯英文商贸/日常情景题中挑选未掌握题（全掌握后自动回退不死锁），返回 `view.question`（**零答案/解析泄露**）与一次性 `ticket`。
  - 同一 `shopNodeId` 严格限一次，重复调用返回 `{ ok: false, reason: 'shop_already_haggled' }`。
- `submitMerchantHaggle(haggleState, ticket, selectedIndex)`：
  - **答对**：签发 `discountPct: 30` 折扣券（`voucher = { shopNodeId, discountPct: 30, receiptId: 'haggle/' + shopNodeId }`）+ `notebookEvent`（`result: 'correct'`）+ 中文精讲 `feedback`。
  - **答错**：`discountPct: 0`、`allowFullPrice: true`（仍可原价购物不卡关），自动产出 `notebookEvent`（`needs_review: true`）并附中文精讲。
- `applyHaggleDiscount(basePrice, discountPct)`：计算折后价（例如删牌基础 `✦75` 经 7 折为 `✦53`）。

### 2. 3 组奇遇石碑英文谜题（供 B 组 `?` 奇遇事件调用）
- `getTabletRiddles()` / `getTabletRiddleById(riddleId)`：返回 3 组主题石碑：
  - `riddle_bell_inscription`（钟楼铭文石碑）：答对奖 `resonant` 火漆印 ×1 + `✦25` 残卷；答错入错题本并拾得 `✦10` 残卷。
  - `riddle_harbor_ledger`（旧港契约石碑）：答对奖免费升 `+` + `gilded` 火漆印 ×1 + `✦20` 残卷；答错入错题本并拾得 `✦10` 残卷。
  - `riddle_clock_archive`（钟盘密档石碑）：答对奖稀有 `corrupted` 火漆印 ×1 + 免费升 `+` + `✦35` 残卷；答错入错题本并拾得 `✦15` 残卷。
- `startTabletRiddle(riddleId, vocabState, preferredTier, eventNodeId?)`：抽取该石碑对应档位纯英文题并签发一次性票据（支持可选 `eventNodeId` 做节点防重刷）。
- `submitTabletRiddle(ticket, selectedIndex)`：校验一次性票据并消费（非法选项下标不误毁票据），返回 `reward`（答对）或 `consolation`（答错）、`feedback` 与 `notebookEvent`。

### 3. SM-2 轻量间隔复习与学习数据看板（100% 兼容现行 `S.vocab` 存档）
- `updateSm2Record(prevRec, correct, nowMs)`：
  - 纯函数，不修改原对象；完全保留现行 `S.vocab[qid]` 的 `{ seen, right, wrong, streak, status }` 语义（`streak >= 2 -> 'mastered'`，答错 -> `'wrong'`），并无损附加 `{ ease, intervalDays, nextReviewAt, lastReviewedAt, wrongStreak, lastResult, proficiency }`。
  - 规则：初始 `ease = 2.5`（区间 `[1.3, 3.0]`）；首对间隔 `1` 天、二连对 `3` 天、此后 `round(interval * ease)`（上限 `60` 天）；答错重置间隔为 `0`（立即可复习）、`ease - 0.25` 且连错额外降权 `0.10`。
- `pickSm2ReviewQueue(vocabState, count, preferredTier, nowMs)`：
  - 确定性排序（与对象键序无关）：**错题（含连错次高者）最优先 → 超期天数多的到期词 → `learning` 优先于 `mastered` → `ease` 更低者 → `questionId` 升序**；未见词与未到期未来词不强塞队列。兼容不含 `nextReviewAt` 的 `v1.0.0` 旧档。
- `getStudyDashboard(vocabState, nowMs)`：
  - 返回全库 150 词严格守恒统计：`counts`（`mastered + learning + wrong + unseen === 150`）、`proficiencyBreakdown`（5 档和 `=== 150`）、`overallMasteryPct`、`byTier`（`L1/L2/L3` 各自掌握率% 与到期数）、`bySchool`（6 大真言学派掌握率%、已解里程碑与距下枚火漆印差值）、`dueReviewCount`、`reviewedTodayCount`、`masteredTodayCount` 及今日评级 `dailyGrade`（`S / A / B / C`）。

## 三、离线复跑验证命令

```sh
cd work_packages_v110/D_haggle_sm2
node --check merchant_haggle_and_sm2.js && node --check verify_haggle_sm2.js && node verify_haggle_sm2.js
```
