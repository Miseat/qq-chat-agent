# 更新日志

## 1.0.0

首个正式版：`koishi-plugin-qq-chat-agent` QQ 群聊 / 私聊 AI Agent 全家桶元包。

### 新增
- 一键纳入 7 个 `@nestim/*` 官方插件（主插件、`qqgm-sqlite`、`qqgm-webui`、`qqgm-monitor`、`qqgm-chat-style`、`qqgm-meme`、`qqgm-private`），零代码复制；
- 提供三层配置体验：顶部「快速上手」8 个常用项（并在 `main` 进阶 Schema 中去重）、中间 6 个模块总开关、底部各子插件原生进阶配置分组；
- 默认开启 `enableAiReply`、`enableSqlite`、`enableWebui`、`enableMonitor`；默认关闭 `enableAiModeration`、`enableChatStyle`、`enableMeme`、`enablePrivate`；
- 内置 `node:sqlite` 运行时检测与平滑降级（Node 18/20 回退内置存储不崩溃）及旧版独立插件防重复挂载保护；
- 暴露 `qqChatAgentSuite` 运行时契约，配合 `@nestim/koishi-plugin-qqgm-webui@^1.2.1` 实现嵌套配置与状态识别的完整打通。

## 1.0.0-1

### 新增
- 发布实验版本 `koishi-plugin-qq-chat-agent@1.0.0-1`（分支 `exp/v1.0.0`）：无作用域全家桶薄元包，统一打包 `@nestim/koishi-plugin-qq-group-manager`、`qqgm-sqlite`、`qqgm-webui`、`qqgm-monitor`、`qqgm-chat-style`、`qqgm-meme`、`qqgm-private`。
- 提供三层配置体验：顶部「快速上手」8 个常用项（含去重后的 `Schema` 裁剪）、中间 6 个模块独立开关（默认开启 `sqlite`/`webui`/`monitor`/`enableAiReply`，默认关闭 `enableAiModeration`/`chatStyle`/`meme`/`private`）、底部各子插件原生进阶配置分组。
- 内置 `node:sqlite` 运行时检测与平滑降级逻辑（Node 18/20 不报错，自动回退内置存储），以及对已单独启用的旧版 `@nestim/*` 插件的防重复挂载保护。
- 通过 `ctx.root.set('qqChatAgentSuite', ...)` 向 `qqgm-webui` 暴露套件运行时状态与包解析能力。
