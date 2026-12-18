# QQ Chat Agent (`koishi-plugin-qq-chat-agent`)

一站式轻量 **QQ 群聊 / 私聊 AI Agent 全家桶**（Koishi 元包）。  
只需安装这一个插件，即可直接集齐核心对话、长期记忆、联网搜索、自主群管、聊天风格、表情包、AI 调用监控与独立 WebUI 管理台，并支持通过总开关按需启停。

> **定位**：轻度、开箱即用的「会管群的 QQ 群聊 Agent」——平时像群友一样接话、记梗、发图、查资料；需要时也能按群规自动审核、禁言、撤回或发起踢人审批。

---

## 包含组件（已自动纳入依赖，无需单独安装）

| 模块开关 | 对应功能与包 | 默认状态 | 说明 |
| :--- | :--- | :---: | :--- |
| 核心内置 | `@nestim/koishi-plugin-qq-group-manager` | 常驻 | AI 群聊单次决策（`<pass/>` 自主沉默）、长期记忆、联网搜索、网页正文读取、群娱乐互动、规则/语义群管 |
| `enableSqlite` | `@nestim/koishi-plugin-qqgm-sqlite` | **开启** | 统一 SQLite 数据库（记忆库 / 黑名单 / 违禁词），需 Node 22.5+ |
| `enableWebui` | `@nestim/koishi-plugin-qqgm-webui` | **开启** | 独立 Web 管理台（默认 `/qqgm`），含概览、监控看板、记忆库、处置复盘、可视化配置与日志，需 `server` 插件与 Node 22.5+ |
| `enableMonitor` | `@nestim/koishi-plugin-qqgm-monitor` | **开启** | AI 调用监控（Token、成本估算、P50/P95/P99 延迟、重试统计与账户余额），需 Node 22.5+ |
| `enableChatStyle` | `@nestim/koishi-plugin-qqgm-chat-style` | 关闭 | 主风格 + 追加加味卡 + 黑话池（请先准备好 `data/chat-styles` 目录再开启） |
| `enableMeme` | `@nestim/koishi-plugin-qqgm-meme` | 关闭 | 表情包语义选图与自动补图（请先准备好 `data/memes` 图库再开启） |
| `enablePrivate` | `@nestim/koishi-plugin-qqgm-private` | 关闭 | 私聊 AI 自动回复 + 定时主动私发（建议先在 `private.allowedUsers` 配好白名单再开启） |

---

## 3 步快速上手

1. **安装并启用 `qq-chat-agent`**（同时确保 Koishi 已启用 OneBot 适配器，如需 WebUI 请启用 `server`）。
2. 在插件配置顶部的 **「快速上手」** 中填写：
   - `aiProvider`：`openai-compatible`（DeepSeek / OpenAI / OneAPI 等）或 `gemini`
   - `aiBaseUrl`：默认 `https://api.deepseek.com`
   - `aiApiKey`：你的 API Key
   - `aiModel`：默认 `deepseek-chat`
   - `aiAgentName` / `aiSystemPrompt`：机器人自称与人设
3. 保存配置并重载插件即可在群内对话；默认情况下，访问 `http://<你的Koishi地址>/qqgm` 即可打开独立 WebUI 管理台。

> 提示：为了防止未调好群规前误伤群友并控制 Token 消耗，**`enableAiModeration`（AI 语义自动审群）默认关闭**；需要 AI 自动抓谐音/变体违规时，在顶部打开即可。

---

## Node 版本兼容说明

- **推荐 Node 22.5+（当前 Koishi 官方镜像已包含 Node 24）**：完整启用 `sqlite`、`webui`、`monitor` 全部能力。
- **Node 18 / 20 环境**：全家桶会自动检测 `node:sqlite` 支持情况；若不支持，会自动跳过 `sqlite` / `webui` / `monitor` 并平滑回退到内置 Markdown 存储，**核心 AI 聊天与群管不受影响，不会启动报错**。

---

## 从旧版分散安装迁移

如果你之前已经手动安装并启用了 `@nestim/koishi-plugin-qq-group-manager` 等独立插件：
- 全家桶启动时会自动探测 `qqgmDb` / `qqgmSdk` / `qqgmWebui`；
- 若检测到已有独立实例在运行，会打印告警并**跳过重复挂载**，防止消息重复回复或端口冲突；
- 建议确认无误后在 Koishi 控制台停用旧的单独实例，统一由 `qq-chat-agent` 接管（原有 `data/*.sqlite`、`Memory*.md` 与 `banMember*.md` 数据文件完全通用，无需搬迁）。

---

## 许可协议

MIT
