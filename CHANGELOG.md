# 更新日志

## 1.0.0-1

### 新增
- 发布实验版本 `koishi-plugin-qq-chat-agent@1.0.0-1`（分支 `exp/v1.0.0`）：无作用域全家桶薄元包，统一打包 `@nestim/koishi-plugin-qq-group-manager`、`qqgm-sqlite`、`qqgm-webui`、`qqgm-monitor`、`qqgm-chat-style`、`qqgm-meme`、`qqgm-private`。
- 提供三层配置体验：顶部「快速上手」8 个常用项（含去重后的 `Schema` 裁剪）、中间 6 个模块独立开关（默认开启 `sqlite`/`webui`/`monitor`/`enableAiReply`，默认关闭 `enableAiModeration`/`chatStyle`/`meme`/`private`）、底部各子插件原生进阶配置分组。
- 内置 `node:sqlite` 运行时检测与平滑降级逻辑（Node 18/20 不报错，自动回退内置存储），以及对已单独启用的旧版 `@nestim/*` 插件的防重复挂载保护。
- 通过 `ctx.root.set('qqChatAgentSuite', ...)` 向 `qqgm-webui` 暴露套件运行时状态与包解析能力。
