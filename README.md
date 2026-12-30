# 雾灯图书馆 · 守灯人的夜班

面向桌面与手机浏览器的 2.5D 横版叙事卡牌 RPG 与英文分层实战学习游戏模版。

参与协作请先读[开工与交接](#开工与交接)，再查[工作包索引](#工作包索引)。旧候选包的手机复验记录见[候选 30](#候选-30)。

## 1.4.0（36）· 灯影戏台

本版合入修订 35 的尖塔、旧档迁移、键盘焦点与布局修复。下载源码后可在浏览器中打开 [打开游戏.html](打开游戏.html)，保留同目录的 `assets/`。从旧版本继续游戏前请先读[存档与安装说明](怎么玩.md)。

本轮把街坊委托、四幕纸偶戏和主线夜班接成一条可重复游玩的支线。夜班簿、续借条和街角新出现的灯影戏台都能进入同一套戏票。每幕三场，每场都有独立战局、可撤回的试排纸带和一张收好后的票。

- [纸偶戏谱](src/shadow_plays.js) 提供十二场横屏小戏，真实复用 v3 战斗引擎、职业牌组、同伴换阵、灵油、观星和终焉墨印。试演中的出牌会写入当前书签，胜利后才封存最佳纸带。
- [票背台词](src/shadow_lines.js) 与 [双语连演](src/shadow_reading.js) 把每场的三档英文句子接到现有词本。新词或到期词的首次独立作答会进入复习记录，提示和重读不重复记分。每张票各补一句，三张可连演本幕，十二张可连演四幕。
- [街角戏台](src/shadow_booth.js) 会随四幕进度改变布景。完成一幕并完成对应街坊委托后，回信会送到摊边。回信既能从街角拆开，也能在夜班簿的委托页重读。
- [试排纸带](src/turn_draft.js) 可在正式战斗中打开。它保存目标、出牌顺序、留牌、灵油、观星和撤回点，实时提示下一张牌与预估目标。战局发生偏差时旧提示会收起，不会继续指向错误目标。
- [横屏台面样式](src/shadow.css) 和 [戏台渲染](src/shadow_views.js) 保持 1280×720 的桌面布局，同时为触控、键盘焦点和减少动态效果提供同一套入口。
- [怎么玩.md](怎么玩.md) 介绍扉页的「灯影戏台」、第一场《别让蓝布淋湿》、续演、回信和尖塔升级。
- [1.4.0 收口交接](HANDOFF-v1.4.0.md) 记录当前分支、实际导出、静态状态和主创试玩待办。验收报告目录按本机规则保留在工作区，不作为本轮提交内容。

离线回归覆盖各版本合成存档、三枚书签、戏台与尖塔。真实设备上的覆盖安装和存档恢复仍需主创核实。

## 1.3.0 本地制作版 · 夜航书局

扉页右上角「夜航书局」可直接选一卷诗出航。第一次可从《宿建德江》开始，找到前后两联，抵达渡口后选择「安静靠岸」，织好第一道纹，用带回的金线修月窗。主线夜数和尖塔进度分别保留。想先看看，可以从扉页的设置打开「自由体验 → 试读夜航」。

- [四卷诗与雾灵](data/river_books.json) 和 [十二位读者](data/river_readers.json) 由 [打包入口](build_template.cjs) 收入本地数据。正文、释义、问答、两条航道、装备附页和战斗配置按卷对应。
- [航行规则](src/river_rules.js) 记录水位、诗页、词瓶、遗物和各航道最短的完整航迹。[书局操作](src/river_stage.js) 与 [界面](src/river_views.js) 共用规则。回放只看历史步骤，完整航迹需两联诗和金线，最多记录 512 桨，超出后仍可通关。
- [借阅台](src/river_lending.js) 收两种回笺，按人发印，集齐同卷三枚印后强化对应附页。[回笺合订册](src/river_album.js) 按卷展示 24 张回笺和四处折角批注。十二位读者各回一封信后，可在「第十三位读者」选一句题笺，这句话会影响主线封底。
- [雾灵手记](src/river_fieldnotes.js) 展示两阶段招式和逆航同伴。[随行牌谱](src/loadouts.js) 为各职业保存三套牌组和全队装备搭配，换装仅影响新开的战斗。
- [应用入口](src/app.js) 管理书签、词本、夜航和塔战的接续。扉页「值夜档案」可将上次保存的完整进度誊入另一枚空白书签。离线网页换文件路径后可能使用另一份浏览器存储。新旧网页和 Android 版都应保留各自原档。

### 四夜故事与钟楼尖塔

从扉页「接住蓝皮书」进入四夜故事，点左上角目标可翻到下一段路线。钟楼尖塔也能从扉页单独进入。三枚书签各自保留夜班、读信与攀塔进度。设置里的「自由体验」不写入书签。

- [领队借书证和对白回看](src/first_night.js) 展示起始牌搭配与本次对话。演出中按 P 自动翻页，按 L 回看最近的对白与已做出的选择。
- 主线与支线见 [夜班簿](src/night_desk.js)、[四夜过场](src/night_stories.js)、[街坊委托](src/lantern_errands.js) 和 [英文信笺](data/story_readings.json)。前三夜的主线信笺能夹好后续读，第四封在灯塔故事后收进「回忆」。
- [同伴夜话](src/keeper_letters.js) 的选择和回信会带来六张职业牌，可以在 [牌匣](src/deck_case.js) 中换入出战牌组。战斗时点回合数查看 [本回合战况](src/turn_notes.js)，长按手牌可以放大并比较不同目标。
- 第四夜后可补齐十二位借书人的名录，回还书口拆信，挑战回廊八潮，再和孩子画完 [第八码头与封底](src/last_page.js)。封底跟随当前书签的选择和委托更新。

### 正式版与独立复验

网页和 Android 各自默认使用 `FogLamp/mature-template/v2`。正式 APK 沿用 `org.foglamp.library.widepreview.nightshift`，版本码 36。它与已核对的 1.2.0、1.3.0 和原版 1.4.0 夜班包同包名同签名。请先备份再原位升级。1.0 完整模版的包名不同，虽使用相同存档键，安装本包不会自动导入其数据。网页也需保留原站点、浏览器和文件位置。

从仓库根目录导出到一个新目录。没有本机队列工具的环境可从每行的 `env` 开始执行。

```sh
out="$(mktemp -d ../foglamp-1.4.0-36.XXXXXX)"
"$HOME/.local/bin/mac-heavy" run -- env FOG_STANDALONE=1 FOG_WEB_OUT="$out" node build_template.cjs
"$HOME/.local/bin/mac-heavy" run -- env FOG_APK_OUT="$out" /bin/zsh ./build_template_apk.sh --story
```

若要复验空白书签，在网页命令末尾加 `--isolated`，安卓命令将 `--story` 换成 `--isolated`。复验版使用 `FogLamp/retest36/v1` 和 `org.foglamp.library.widepreview.retest36`。正式、复验及历史独立包之间不会复制书签。

## 在线试玩

- [在 GitHub Pages 打开游戏](https://lanmaozdwyl.github.io/foglamp-library/)

[Pages 工作流](.github/workflows/pages.yml) 在 Node 22 上依次运行五套核心回归、12 个工作包的校验和正式导航检查，再构建并检查网页。任一步失败都会阻止发布。

| 触发方式 | 执行动作 |
| --- | --- |
| Pull request 或手动运行 | 校验和构建，只有仓库读取权限，不上传发布包 |
| 推送到 `main` | 全部检查通过后上传本次构建，独立的部署任务发布同一份文件 |

## 目录结构

| 路径 | 说明 |
| --- | --- |
| `src/` | 游戏前端源码（渲染、战斗引擎、地图导航、词锻造规则、音效、样式） |
| `data/` | 四夜故事、三档英文信笺、卡牌/敌人配置、英文分层题库、地图拓扑、词缀与骨骼动画数据 |
| `assets/` | 图片与矢量美术资源（`.webp` / `.svg`） |
| `设计文档/` | 成熟模版总体设计与进化计划文档 |
| `work_packages/` | 模块分工工作包与校验脚本（v1.0 及 v1.1 地图引擎 v3） |
| `work_packages_v110/` | v1.1 尖塔试炼与全手绘演出工作包 |
| `tests/` | 五套核心回归、地图导航与网页产物检查、共用规则读取工具 |
| `build_template.cjs` | 单文件网页构建与 Android WebView 87 兼容性静态校验脚本 |
| `build_template_apk.sh` | 本机 Android APK 打包脚本（需本机 Android SDK 与外部横屏壳工程） |
| `打开游戏.html` | 由 `build_template.cjs` 生成的网页入口文件 |

## 本地构建

在仓库根目录用 Node.js 22 复跑核心回归、地图和网页检查，无需安装 npm 依赖。全部工作包的命令见 [pages.yml](.github/workflows/pages.yml)。

```bash
node tests/verify_shadow_reading.cjs
node tests/verify_retest_storage.cjs
node tests/verify_spire_35.cjs
node tests/verify_save_migration.cjs
node tests/verify_spire_resume.cjs
node work_packages/v1.1/B_world_content/verify_content_v3.js
node work_packages/v1.1/D_verify/verify_map_v3.js data/map_topology_v3.json
node tests/verify_map_navigation.cjs
node build_template.cjs
node tests/verify_pages_build.cjs
```

构建脚本执行 WebView 87 的 CSS/JS 静态检查，重新生成 `打开游戏.html`。[网页检查](tests/verify_pages_build.cjs) 继续核对正式存档键、内嵌地图、样式回退、同级 `assets/` 的 68 份素材和 HTML/SVG 中的外部资源引用。

在 Mac 上，APK 构建默认与 `--story` 相同，使用正式夜班包名。需要 Android SDK 36、Build Tools 36.1.0、JDK 17、原调试签名密钥及同级横屏壳工程。可用 `FOG_WRAP_SRC` 指定壳工程，`FOG_KEYSTORE` 指定兼容的本机密钥。Android 构建从源码在临时目录重建网页，不使用已有 HTML。

### 地图契约与历史告警

2026-12-29 对齐 [B 包数据规则](work_packages/v1.1/B_world_content/verify_content_v3.js) 与 [D 校验器](work_packages/v1.1/D_verify/schema_validator.js)。两份地图各自从 44 条告警降至 **0 错误、0 告警**，未改动坐标、图宽或触发距离。指定主工程地图后，D 会同时校验主工程和 B 包。缺少文件、JSON 无效、校验报错或出现告警都会阻止发布。

| 原告警 | 涉及位置 | 现行规则 |
| --- | --- | --- |
| `W-E009` 36 条 | 24 个暗道返回口、4 个图内坡道、8 个跨图楼梯 | `edge` 固定 36 px，其余出口按目标区分，`toRoute` 26 px、`toMap` 30 px |
| `W-M004` 8 条 | 非主迷宫 6 张宽 1800、2 张宽 1900 | 主迷宫 16 张宽 2200–2800，其他地图下限 1800，超过 2800 仍告警 |

[导航测试](tests/verify_map_navigation.cjs) 先从各图枢纽规划路线，再从出口前 60 px 逐帧走入，主工程与 B 包各通过 100/100。未解锁时主工程拦截 3/3，B 包拦截 2/2。B 包压缩归档与其明文一致。正式版保留大厅返回点的坐标和朝向，以及灯塔试炼的解锁条件和提示。详见 [D 包裁定记录](work_packages/v1.1/D_verify/HANDOFF.md)。

## 同步说明

- 本仓库已配置 `.gitignore`，排除本机 `android_build/`、`*.apk`、`*.idsig`、签名密钥以及体积较大的 `验收报告/`。
- `build_template_apk.sh` 仅用于本机配合 Android SDK 和外部壳工程打包 APK，不在 GitHub Actions 中运行。

## 多窗口协作统一入口（试点）

### 开工与交接

1. **开工**　先读本节、对应蓝图或契约和包内 `HANDOFF.md`。用 `git status -sb -uall`、`git worktree list` 核对分支、目录和已有改动。各组只改约定包目录，主工程改动交给总控。
2. **交接**　负责人在本包 `HANDOFF.md` 末尾追加本轮记录，保留前人的结论。可直接套用这一行，未跑或跳过的检查写明原因。

   > 日期 · 负责人 ｜ 分支@起点 / worktree ｜ 实改文件 ｜ 状态与依赖 ｜ 验证命令与结果 ｜ 下一步及接手人

3. **整合**　总控对照交接，分别看 `git diff --cached`（已暂存）和 `git diff`（未暂存），用 `git ls-files -u` 查冲突。两个 diff 都不含 `??` 文件，需另查构建依赖。同名文件先比差异，保留双方改动。复跑相关校验后由总控更新索引，避免多人同时改 README。

### 工作包索引

本次收口包括下表 12 个工作包、各自的交接和校验脚本。下表及后续旧候选记录保留 2026-12-25 当时的分工、依赖与验证数据，当前状态见[1.4.0 交接](HANDOFF-v1.4.0.md)。

- [v1.0 蓝图](设计文档/v1.0-尖塔x伊甸深度进化计划表.md) · `work_packages/`
- [v1.1 地图契约](设计文档/v1.1-接口契约-地图引擎v3.md) · `work_packages/v1.1/`
- [v1.1 尖塔蓝图](设计文档/v1.1-尖塔试炼与全手绘演出升级蓝图.md) · `work_packages_v110/`

| 批次 · 负责人及交接 | 包内范围 / 主工程对接点 | 离线验证 | 依赖与下一步 |
| --- | --- | --- | --- |
| v1.0 · [A 视觉音效](work_packages/A_visual_vfx/HANDOFF.md) | 战斗特效、视差、图标、音频 | `verify_visual_vfx.js` 兼容性违规 0 | 合并前保留主工程 `parallax_decor.js` 的前景调整 |
| v1.0 · [B 自然地图](work_packages/B_natural_map/HANDOFF.md) | v2 拓扑、导航、小地图 | `verify_map_v2.js` 1977 项 | 构建仍读取 v2，核对包内拓扑和小地图的暂存修改 |
| v1.0 · [C 战斗](work_packages/C_combat_v3/HANDOFF.md) | 战斗引擎、卡池、成长数据 | `verify_combat_v3.js` 8/8 组 | 与尖塔 C 核对 `combat_engine_v3.js` 的新卡效果 |
| v1.0 · [D 词缀图鉴](work_packages/D_word_enchant/HANDOFF.md) | 附魔、图鉴、词锻造 | `verify_word_enchant.js` 6/6 组 | 保留 `word_forge_rules.js` 的旧档计数迁移 |
| 地图 · [A 导航](work_packages/v1.1/A_engine_v2/HANDOFF.md) | v3 移动、巡逻 | `verify_engine_v3.js` 192 项 | 保留主工程 `natural_nav_v3.js` 的换层防回弹逻辑，过场特效尚未交付 |
| 地图 · [B 世界内容](work_packages/v1.1/B_world_content/HANDOFF.md) | 拓扑、剧情钩子、遭遇 | `verify_content_v3.js` 5072 项 | 按契约 R-5 对齐 13 区 29 图，与 D 复核告警 |
| 地图 · [C 世界地图](work_packages/v1.1/C_worldmap/HANDOFF.md) | 世界图、小地图、样式 | `verify_worldmap.js` 63 项 | 按 B 拓扑与探索存档复核蒙雾、快传 |
| 地图 · [D 校验](work_packages/v1.1/D_verify/HANDOFF.md) | 拓扑校验器、[集成手册](work_packages/v1.1/D_verify/integration_plan.md) | `verify_map_v3.js` 默认 248 项 | 加验主工程数据见下方，按手册 §6 记录告警处理理由 |
| 尖塔 · [A 演出](work_packages_v110/A_cutin_polish/HANDOFF.md) | 换阵、翻牌、卡图、粒子 | `verify_cutin_polish.js` 兼容性违规 0 | 按尖塔 C 的 6 张新卡核对插画 |
| 尖塔 · [B 奇遇](work_packages_v110/B_events_map_polish/HANDOFF.md) | 事件库、分支地图 | `verify_spire_events.js` 1415 项 | 联调 C 的节点与 D 的 3 组石碑题 |
| 尖塔 · [C 试炼](work_packages_v110/C_spire_mode/HANDOFF.md) | 爬塔引擎、扩展卡 | `verify_spire_mode.js` 7/7 组 | 依赖主工程战斗引擎，复核选牌、商店与结算 |
| 尖塔 · [D 英语学习](work_packages_v110/D_haggle_sm2/HANDOFF.md) | 砍价、石碑题、SM-2 | `verify_haggle_sm2.js` 6/6 组 | 与 B、C 核对题目映射、折扣与旧词本 |

### 本地合装交接（2026-12-25）

**本次交接时的暂存区无法单独构建 v1.1。** 两个构建脚本、`src/app.js`、`src/world.js`、`src/style.css` 和 `打开游戏.html` 均为 `MM`，暂存后又有修改。APK 脚本的 `versionCode` 当时暂存为 27，工作区为 28。

- **交付范围**　暂存版构建脚本引用了 9 个未跟踪文件，工作区版累计 17 个（源码和样式 11 个、数据 6 个）。两版网页另引用 4 张未跟踪的 WebP。总控可用 `git show :build_template.cjs` 对照工作区脚本和 `git ls-files --others --exclude-standard -- src data assets` 核对遗漏。
- **版本差异**　暂存网页缺少解锁横幅、巡逻蛾和图鉴计数的修复。送验前核对网页与源码版本，并确认 4 份尖塔交接及蓝图是否随包交付。
- **专职验收**　本机 `验收报告/` 中的 v1.0.0 终审通过，采用桌面 Chrome 无头测试。v1.1.0 Phase 3 终审已形成 本机记录 `验收报告/v1.1.0-实机终审报告.md`，结论为 REJECT，列出 3 项 P1 和 5 项 P2。截图目录与报告分开保留，不能用截图替代终审报告。首次并行返修只改源码与样式，当时未重建网页或 APK。后续进展见[候选 29 复验](#候选-29-复验)。若 APK 或截图在验收任务中轮换，以任务最终回执为准。

当时 D 包通过 249 项断言，留下 44 条告警。2026-12-29 的逐类裁定见[地图契约与历史告警](#地图契约与历史告警)。

### Phase 3 返修并行轮（2026-12-25）

- **P1 流程与存档**　尖塔未结算节点恢复入口、刷新后待选牌恢复、塔内灵油与主档隔离已接入 `src/app.js` 与 `src/spire_run_engine.js`。重新进入同一节点不会重复写入路径，游商库存和折扣继续保留。
- **P2 视觉与一致性**　5/6 张手牌悬停抬升、弹窗提示层级、探索标记避让、A1 预览上限和英文石碑奖励题面已接入 `src/style.css` 与 `src/app.js`。石碑题面奖励直接取奇遇事件成功结算文案。
- **离线验证**　12 个现有验收脚本均以 0 退出，`node --check`、`git diff --check` 和 WebView 87 静态扫描通过。地图校验保留既有 44 条建议性 warning，没有新增 error。
- **当轮交接**　由整合者先分别核对 `git diff --cached`、`git diff` 与未跟踪文件，再重建唯一候选 HTML/APK，按终审报告优先复跑 3 项 P1、5 项 P2 和 Android 真机路径。当前工作树仍保留未提交修改，未执行 commit、push、pull 或分支切换。

### 候选 29 复验

2026-12-25 · 总控 · `main@847aff3` 主工作树（含未提交工作）。独立调试包 `29 / 1.1.0-template.17` 与配套网页、散列及本轮补丁保存在本机 `验收报告/v1.1.0-返修29/`。根目录的旧网页、28 号 APK 和打包脚本均保留原样。

- **接入**　`src/app.js`、`src/style.css`、`src/spire_run_engine.js`、`src/spire_map_renderer.js`、`src/merchant_haggle_and_sm2.js`。封面续塔保留主档，待选牌会拦住下一层。游商、营地及石碑可续答，奇遇在发奖时完成节点。
- **复验**　运行 `node tests/verify_spire_resume.cjs` 可复查 54 局、540 个节点及 3 座石碑。12 个离线验收脚本通过。桌面 Chrome 在 1280×720 与 1600×720 复查 3 项 P1、5 项 P2 及两条 A1 登顶路线。详见本机同目录的 `复验记录.md`。
- **后续**　29 号留作对照，Android WebView 触控及退后台复验转至 30 号。27 号原签名包仍缺失，原终审结论保留。该轮遗留的地图告警已在 [1.4.0 收口交接](HANDOFF-v1.4.0.md) 中更新。

### 候选 30

2026-12-26 · 总控 · `main@847aff3` 主工作树。独立复验包 `30 / 1.1.0-template.18` 使用 `org.foglamp.library.widepreview.retest30`。本机 `验收报告/v1.1.0-返修30/` 内有独立 APK、配套网页、复验记录、重跑脚本及差异补丁。

- **改动**　`build_template_apk.sh` 在构建副本中修正 Android 返回键的封面判断。`src/app.js` 在探索切后台时停止移动、保存位置，发现其他窗口已改档则跳过本次自动写入。
- **验证**　标准包和独立包的程序、网页、68 项素材字节一致。取出包内脚本在桌面 Chrome 回归了返回、暂停、重载、选牌和交易。ZTE Android 10 真机已安装并启动独立包，完成标题、开场、街区、尖塔地图、系统返回关闭弹窗、Home 后恢复和进程重启后继续检查。现场证据与包信息保存在 `验收报告/v1.1.0-返修30/证据/真机/`。旧版网页、28 号 APK 和 29 号归档均保留。
- **待接手**　真机塔内中断与战后三选一重载仍需人工补测。验收前保留原终审结论。
