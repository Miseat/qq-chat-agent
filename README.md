# QQ Chat Agent (`koishi-plugin-qq-chat-agent`)

一站式轻量 **QQ 群聊 / 私聊 AI Agent 全家桶**（Koishi 元包）。  
只需安装这一个插件，即可直接集齐核心对话、长期记忆、联网搜索、自主群管、聊天风格、表情包、AI 调用监控与独立 WebUI 管理台，并支持通过总开关按需启停。

> **定位**：轻度、开箱即用的「会管群的 QQ 群聊 Agent」——平时像群友一样接话、记梗、发图、查资料；需要时也能按群规自动审核、禁言、撤回或发起踢人审批。

---

## 目录

- [包含组件](#包含组件)
- [环境要求](#环境要求)
- [从零上手教程](#从零上手教程)
- [独立 WebUI 管理台与 Token 密令说明](#独立-webui-管理台与-token-密令说明)
- [常用群内指令速查](#常用群内指令速查)
- [进阶模块开启指南](#进阶模块开启指南)
- [从旧版分散安装迁移](#从旧版分散安装迁移)
- [常见问题排查（FAQ）](#常见问题排查faq)
- [更新日志（Changelog）](#更新日志changelog)
- [许可协议](#许可协议)

---

## 包含组件

已全部自动纳入依赖，安装本包后无需逐个手动安装：

| 配置开关 | 对应功能与子包 | 默认状态 | 说明 |
| :--- | :--- | :---: | :--- |
| 核心内置 | `@nestim/koishi-plugin-qq-group-manager` | 常驻 | AI 群聊单次决策（`<pass/>` 自主沉默）、长期记忆、联网搜索、网页正文读取、群娱乐互动、规则/语义群管 |
| `enableSqlite` | `@nestim/koishi-plugin-qqgm-sqlite` | **开启** | 统一 SQLite 数据库（记忆库 / 黑名单 / 违禁词库），需 Node 22.5+ |
| `enableWebui` | `@nestim/koishi-plugin-qqgm-webui` | **开启** | 独立 Web 管理台（默认 `/qqgm`），含总览、监控看板、记忆库、处置复盘、分群与可视化配置、实时日志，需 `server` 插件与 Node 22.5+ |
| `enableMonitor` | `@nestim/koishi-plugin-qqgm-monitor` | **开启** | AI 调用监控（Token、成本估算、KV Cache 命中率、P50/P95/P99 延迟、重试统计与余额快照），需 Node 22.5+ |
| `enableChatStyle` | `@nestim/koishi-plugin-qqgm-chat-style` | 关闭 | 主风格 + 独立概率追加风格 + 黑话池（请先准备 `data/chat-styles` 目录再开启） |
| `enableMeme` | `@nestim/koishi-plugin-qqgm-meme` | 关闭 | 表情包语义选图与自动补图（请先准备 `data/memes` 图库再开启） |
| `enablePrivate` | `@nestim/koishi-plugin-qqgm-private` | 关闭 | 私聊 AI 自动回复 + 定时主动私发（建议先配置 `private.allowedUsers` 白名单） |

---

## 环境要求

- **Koishi**：`>= 4.18.7`
- **QQ 协议端**：任一 OneBot 适配器（如 NeroNet / NapCat / LLOneBot），确保 Koishi 已启用 `adapter-onebot` 并成功连接机器人账号。
- **WebUI 前置**：需启用 Koishi 内置的 `server` 插件（默认监听 `5140` 端口）。
- **Node.js 版本**：
  - **推荐 Node 22.5+**（Koishi 官方 Docker 镜像已内置 Node 24）：完整启用 `sqlite`、`webui`、`monitor` 全部能力。
  - **Node 18 / 20 环境**：启动时会自动检测 `node:sqlite` 支持情况；若不支持，自动跳过 `sqlite` / `webui` / `monitor` 并平滑回退到内置 Markdown 存储，**核心 AI 聊天与群管不受影响，不会报错崩溃**。

---

## 从零上手教程

### 第 1 步：安装并启用插件

- **方式 A（Koishi 插件市场）**：在控制台「插件市场」搜索 `qq-chat-agent`，安装后在插件列表启用 `qq-chat-agent`。
- **方式 B（命令行）**：
  ```bash
  npm install koishi-plugin-qq-chat-agent
  ```

### 第 2 步：填写「快速上手」配置

打开 `qq-chat-agent` 配置页，在顶部 **「快速上手」** 分组填写：

| 配置项 | 推荐/示例值 | 说明 |
| :--- | :--- | :--- |
| `enableAiReply` | `true` | 群聊 AI 回复总开关（可在 `main.groupRules` 按群覆盖） |
| `aiProvider` | `openai-compatible` | 可选 `openai-compatible`（DeepSeek / OpenAI / 火山引擎 / OneAPI 等）或 `gemini` 原生接口 |
| `aiBaseUrl` | `https://api.deepseek.com` | DeepSeek 留默认；其他 OpenAI 兼容服务通常以 `/v1` 结尾；Gemini 模式可留默认 |
| `aiApiKey` | `sk-...` | 你的大模型 API Key（必填，填入后即可对话） |
| `aiModel` | `deepseek-chat` | 模型名，如 `deepseek-chat` / `gpt-4o-mini` / `gemini-2.0-flash` |
| `aiAgentName` | `大肥鱼` | 机器人自称；群友 `@` 或喊此名字会忽略消息阈值直接回应 |
| `aiSystemPrompt` | 自定义人设描述 | 系统提示词，决定机器人性格与说话方式 |
| `enableAiModeration` | `false`（默认关闭） | AI 自动语义审群开关；建议先调好群规与违禁词再开启，以防误伤并节省 Token |

> **提示**：默认建议先在 `main.groupRules` 中按群号单独开启或调整 `aiMessageThreshold`（消息阈值）、`aiRandomReplyProbability`（随机接话概率）与 `aiMinReplyIntervalSeconds`（最短冷却秒数），避免新群一上来刷屏。

### 第 3 步：配置独立 WebUI 与访问密令

`enableWebui` 默认开启，建议顺手配置 `webui.allowRemote` 与 `webui.token`（详见下一节）。

### 第 4 步：保存、重载并验证

1. 保存配置并重载插件（或重启 Koishi）；日志看到 `qq-chat-agent v... 已加载 | 模块: ...` 即表示成功。
2. 在已启用的 QQ 群中：
   - 发送 `[bot]`：应返回英文/数字指令菜单；
   - `@机器人 你好`：应收到自然口语回复。

---

## 独立 WebUI 管理台与 Token 密令说明

`qqgm-webui` 提供比原生 Koishi 配置页更直观的图形化管理台，包含：**运行总览、调用与金额趋势监控、记忆库检索、处置复盘与策略回滚、分群可视化配置、主/附属插件配置、实时日志**。

### 1. 默认访问地址

- 默认路径由 `webui.route` 控制（默认值 `/qqgm`）。
- 本机访问地址：
  ```text
  http://127.0.0.1:5140/qqgm
  ```

### 2. 远程 / 公网访问与访问密令（重要）

| 配置项（位于 `webui.*`） | 默认值 | 说明 |
| :--- | :--- | :--- |
| `webui.enabled` | `true` | 是否启用 WebUI |
| `webui.route` | `/qqgm` | 挂载路径，必须以 `/` 开头 |
| `webui.allowRemote` | `false` | 是否允许非本机 IP 访问；**局域网 / 云服务器公网访问必须设为 `true`** |
| `webui.token` | `""`（空） | 访问密令；**公网环境务必设置为高强度随机字符串**，否则存在未授权读写配置风险 |
| `webui.allowInstall` | `true` | 是否允许在页面内一键安装 `@nestim` 附属插件 |
| `webui.logLines` | `2000` | 进程内实时日志保留条数（50–10000） |
| `webui.monitorAutoExport` | `true` | 是否每日自动导出 7/30 天监控 CSV（目录 `webui.monitorExportDir`，默认 `data/qqgm-monitor-exports`） |

### 3. 如何携带 Token 密令访问

设置 `webui.token` 后，支持两种鉴权方式：

- **浏览器直接访问（Query 参数）**：
  ```text
  http://<你的IP或域名>:5140/qqgm?token=<你的token密令>
  ```
  *(示例：若你的密令为 `my-secret-2026`，则访问 `http://124.x.x.x:5140/qqgm?token=my-secret-2026`)*
- **API / 反向代理 / 脚本调用（HTTP Header）**：
  ```text
  Authorization: Bearer <你的token密令>
  ```

> **安全提醒**：请勿将真实 `token` 密令提交到公开 Git 仓库、发到群聊或未经打码截图分享；修改 `webui.token` 后请使用新密令重新打开页面。

### 4. 修改配置如何生效

- 在 WebUI 的「分群配置 / 主插件配置 / 附属插件配置」保存后，会自动先备份 `koishi.yml` 并尝试热重载（配合支持热重载的 WebUI 版本）。
- 如遇到未自动生效的情况，可点击 WebUI 右上角刷新/重载按钮或重启 Koishi 容器。

---

## 常用群内指令速查

默认前缀如下（均可在 `main.*` 中自定义）：

| 类别 | 指令 | 说明 |
| :--- | :--- | :--- |
| 基础 | `[bot]` / `[Version]` | 查看命令菜单 / 当前版本与项目信息 |
| 记忆 | `[memory] <内容>` | 手动写入长期记忆（管理员/群主/主人） |
| 记忆 | `[memory] search <关键词>` | 检索本群长期记忆 |
| 记忆 | `[memory] summarize` / `[memory] organize` | 立即归纳近期聊天 / 合并压缩同类自动记忆 |
| 监控 | `[stats]` / `[stats] group <群号>` / `[stats] mod [群号]` | 查看调用、费用、缓存命中率与管控记录 |
| 群管 | `[mute]` / `[unmute]` / `[kick]` | 禁言 / 解禁 / 踢人（支持 `@某人` 或 QQ 号） |
| 群管 | `[ban]` / `[unban]` / `[banlist]` | 黑名单拉黑 / 解封 / 查询 |
| 审批 | `[approve]` / `[reject]` | 审批或驳回 AI 发起的踢人审批单（`#Kxxx`） |
| 回滚 | `[undo]` / `[recall]` | 撤销处置决策 / 撤回消息 |
| 扩展 | `[member]` / `[groupinfo]` / `[notice]` / `[wholeban]` / `[essence]` / `[card]` / `[groupname]` / `[title]` | 成员查询、群信息、公告、全体禁言、精华、名片、群名、头衔 |
| 娱乐 | `[react]` / `[poke]` / `[like]` | 贴表情、戳一戳、资料卡点赞（受 `enableFunInteractionTools` 控制） |

*(具备群主 / 管理员 / 插件主人权限的用户，也可以直接用自然语言对话让 Agent 调用上述受控工具。)*

---

## 进阶模块开启指南

1. **聊天风格（`enableChatStyle`）**
   - 在 Koishi 数据目录准备 `data/chat-styles/<风格名>/SKILL.md`（也可参考社区风格 skill）；
   - 开启开关后在 `chatStyle.primaryStyle` 填写主风格目录名；支持在 `chatStyle.groups` 中按群关闭主风格或彻底停用风格。
2. **表情包（`enableMeme`）**
   - 在 `data/memes/<图库名>/` 下放置图片与索引后开启 `enableMeme`；
   - 可在 `meme.*` 中调整触发模式（`hybrid` 等）、追加概率与每小时上限。
3. **私聊与主动私发（`enablePrivate`）**
   - 强烈建议先在 `private.allowedUsers` 中填写允许互动的 QQ 号白名单后再开启；
   - 默认开启 `proactiveRequireReply`，对方未回复时不会跨天重复追发。
4. **独立记忆归纳模型（`main.memoryLearn*`）**
   - 若希望后台自动记忆归纳/整理使用更便宜的模型或独立接口，可在 `main.memoryLearnProvider`（非 `inherit`）/ `memoryLearnBaseUrl` / `memoryLearnApiKey` 中单独配置。

---

## 从旧版分散安装迁移

如果你之前已经手动安装并启用了 `@nestim/koishi-plugin-qq-group-manager` 等独立插件：

- 全家桶启动时会自动探测 `qqgmDb` / `qqgmSdk` / `qqgmWebui`；
- 若检测到已有独立实例在运行，会打印告警并**跳过重复挂载**，防止消息重复回复或端口冲突；
- 建议确认无误后在 Koishi 控制台停用旧的单独实例，统一由 `qq-chat-agent` 接管（原有 `data/*.sqlite`、`Memory*.md` 与 `banMember*.md` 数据文件完全通用，无需搬迁）。

---

## 常见问题排查（FAQ）

- **打开 `/qqgm` 返回 `403 forbidden: set allowRemote=true and token`**：你正在从非本机 IP 访问，请将 `webui.allowRemote` 设为 `true` 并配置 `webui.token`，重启后使用 `?token=<密令>` 访问。
- **打开 `/qqgm` 返回 `401 unauthorized`**：已设置 `webui.token` 但 URL 未携带正确的 `?token=...` 或请求头缺少 `Authorization: Bearer <token>`。
- **机器人突然不回复消息**：先在 WebUI 监控页或日志查看是否出现 `Insufficient Balance`（API 余额不足）、`401`（Key 错误）或当前群触发阈值/冷却过长。
- **提示不支持 `node:sqlite`**：说明 Node 版本低于 22.5；可升级到 Node 22.5+/24 以启用完整监控、WebUI 与统一 SQLite 数据库，核心聊天仍会正常工作。
- **WebUI 修改了回复频率但群里行为没变化**：确认当前 `qqgm-webui` 已触发热重载或重启一次 Koishi 容器，同时检查该群是否在 `main.groupRules` 里被单独覆盖。

---

## 更新日志（Changelog）

完整版本记录请查看 [CHANGELOG.md](./CHANGELOG.md)。

### 1.0.1（当前正式版）

- 完善 README 从零上手教程、独立 WebUI 与 `allowRemote` / `token` 密令说明、常用指令速查、进阶模块开启指南、迁移说明、FAQ 及更新日志章节；
- 升级核心子插件依赖至 `@nestim/koishi-plugin-qq-group-manager@^2.0.2`、`@nestim/koishi-plugin-qqgm-sqlite@^1.2.1`、`@nestim/koishi-plugin-qqgm-webui@^1.2.2`。

### 1.0.0

- 一键纳入 7 个 `@nestim/*` 官方插件（主插件、`qqgm-sqlite`、`qqgm-webui`、`qqgm-monitor`、`qqgm-chat-style`、`qqgm-meme`、`qqgm-private`），零代码复制；
- 提供三层配置体验：顶部「快速上手」8 个常用项、中间 6 个模块总开关、底部各子插件原生进阶配置分组；
- 默认开启 `enableAiReply`、`enableSqlite`、`enableWebui`、`enableMonitor`；默认关闭 `enableAiModeration`、`enableChatStyle`、`enableMeme`、`enablePrivate`；
- 内置 `node:sqlite` 运行时检测与平滑降级（Node 18/20 回退内置存储不崩溃）及旧版独立插件防重复挂载保护；
- 暴露 `qqChatAgentSuite` 运行时契约，配合 `@nestim/koishi-plugin-qqgm-webui@^1.2.1` 实现嵌套配置与状态识别打通。

---

## 许可协议

MIT
