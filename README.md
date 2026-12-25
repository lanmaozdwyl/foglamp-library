# 雾灯图书馆 · 守灯人的夜班

面向桌面与手机浏览器的 2.5D 横版叙事卡牌 RPG 与英文分层实战学习游戏模版。

## 在线试玩

- GitHub Pages：https://lanmaozdwyl.github.io/foglamp-library/

> 推送到 `main` 分支后，GitHub Actions（[pages.yml](.github/workflows/pages.yml)）会自动重新构建 `打开游戏.html` 并发布到 GitHub Pages。

## 目录结构

| 路径 | 说明 |
| --- | --- |
| `src/` | 游戏前端源码（渲染、战斗引擎、地图导航、词锻造规则、音效、样式） |
| `data/` | 三夜剧本、卡牌/敌人配置、英文分层题库、地图拓扑、词缀与骨骼动画数据 |
| `assets/` | 图片与矢量美术资源（`.webp` / `.svg`） |
| `设计文档/` | 成熟模版总体设计与进化计划文档 |
| `work_packages/` | 模块分工工作包与校验脚本 |
| `build_template.cjs` | 单文件网页构建与 Android WebView 87 兼容性静态校验脚本 |
| `build_template_apk.sh` | 本机 Android APK 打包脚本（需本机 Android SDK 与外部横屏壳工程） |
| `打开游戏.html` | 由 `build_template.cjs` 生成的网页入口文件 |

## 本地构建

仅依赖 Node.js 内置模块，无需安装第三方 npm 包：

```bash
node build_template.cjs
```

脚本会校验 Android WebView 87 CSS/JS 兼容性与外部网络引用，并重新生成 `打开游戏.html`（引用同级 `assets/` 目录下的资源）。

## 同步说明

- 本仓库已配置 `.gitignore`，排除本机 `android_build/`、`*.apk`、`*.idsig`、签名密钥以及体积较大的 `验收报告/`（约 230 MB）。
- `build_template_apk.sh` 仅用于本机配合 Android SDK 和外部壳工程打包 APK，不在 GitHub Actions 中运行。
