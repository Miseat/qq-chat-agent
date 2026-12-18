const PKG = require('../package.json');
const {
  QUICK_MAIN_KEYS,
  MODULES,
  MODULE_CONFIG_KEYS,
  createDefaultLoader,
  stripQuickKeysFromSchema,
  buildMainConfig,
  buildSubConfig,
} = require('./modules');

function readRoot(ctx, key) {
  try {
    if (ctx && ctx.root && typeof ctx.root.get === 'function') {
      const value = ctx.root.get(key);
      if (value !== undefined) return value;
    }
  } catch { /* ignore */ }
  try {
    if (ctx && typeof ctx.get === 'function') {
      return ctx.get(key);
    }
  } catch { /* ignore */ }
  return undefined;
}

function writeRoot(ctx, key, value) {
  try {
    if (ctx && ctx.root && typeof ctx.root.set === 'function') {
      ctx.root.set(key, value);
      return true;
    }
  } catch { /* ignore */ }
  try {
    if (ctx && typeof ctx.set === 'function') {
      ctx.set(key, value);
      return true;
    }
  } catch { /* ignore */ }
  return false;
}

function isModuleToggledOn(config, mod) {
  if (!mod.toggleKey) return true;
  if (config && typeof config[mod.toggleKey] === 'boolean') {
    return config[mod.toggleKey];
  }
  return Boolean(mod.defaultEnabled);
}

function subConfigSchema(Schema, loader, pkgName, fallbackDesc) {
  const mod = loader.loadModule(pkgName);
  const schema = mod && mod.Config ? mod.Config : Schema.object({});
  return fallbackDesc ? schema.description(fallbackDesc) : schema;
}

function createConfig(Schema, loader = createDefaultLoader()) {
  const mainMod = loader.loadModule('@nestim/koishi-plugin-qq-group-manager');

  const quickGroup = Schema.object({
    enableAiReply: Schema.boolean().default(true)
      .description('启用群聊 AI 回复（全家桶默认开启；可在下方 main.groupRules 按群覆盖）。'),
    aiProvider: Schema.union([
      Schema.const('openai-compatible').description('OpenAI 兼容接口（DeepSeek / OpenAI / 火山引擎 / OneAPI 等）'),
      Schema.const('gemini').description('Gemini 原生接口（Google Generative Language API）'),
    ]).role('radio').default('openai-compatible')
      .description('AI 服务提供方式。'),
    aiBaseUrl: Schema.string().default('https://api.deepseek.com')
      .description('接口基础地址（DeepSeek 默认 https://api.deepseek.com；OpenAI 兼容通常以 /v1 结尾；Gemini 模式可留默认）。'),
    aiApiKey: Schema.string().role('secret').default('')
      .description('AI 接口密钥（API Key）。填入后即可开始对话。'),
    aiModel: Schema.string().default('deepseek-chat')
      .description('模型名称，如 deepseek-chat / gpt-4o-mini / gemini-2.0-flash。'),
    aiAgentName: Schema.string().default('bot')
      .description('默认智能体自称（群友喊这个名字时会忽略消息阈值直接回应）。'),
    aiSystemPrompt: Schema.string().role('textarea')
      .default('你是群聊中的友好机器人，请简洁、自然、符合中文互联网语境地回复。')
      .description('默认系统提示词（决定群聊人格与说话方式）。'),
    enableAiModeration: Schema.boolean().default(false)
      .description('启用 AI 自动群消息管控（默认关闭以省 Token；开启后对本地规则漏过的消息做语义审群与自动撤回/禁言/踢人审批）。'),
  }).description('快速上手');

  const modulesGroup = Schema.object({
    enableSqlite: Schema.boolean().default(true)
      .description('启用统一数据库（qqgm-sqlite）：统一存储记忆库、黑名单与违禁词库（需 Node 22.5+）。'),
    enableWebui: Schema.boolean().default(true)
      .description('启用独立 WebUI 管理台（qqgm-webui）：默认挂载在 /qqgm，提供监控看板、记忆库与可视化配置（需 Koishi server 插件与 Node 22.5+）。'),
    enableMonitor: Schema.boolean().default(true)
      .description('启用 AI 调用监控（qqgm-monitor）：统计 Token、费用、延迟 P50/P95/P99 与重试情况（需 Node 22.5+）。'),
    enableChatStyle: Schema.boolean().default(false)
      .description('启用聊天风格（qqgm-chat-style）：主风格 + 追加加味卡 + 黑话池；请先准备好 data/chat-styles 目录再开启。'),
    enableMeme: Schema.boolean().default(false)
      .description('启用 AI 表情包（qqgm-meme）：请先在 data/memes 下放入图库后再开启。'),
    enablePrivate: Schema.boolean().default(false)
      .description('启用私聊回复与定时主动私发（qqgm-private）：建议先在下方 private.allowedUsers 配好 QQ 白名单再开启。'),
  }).description('功能模块开关');

  const advancedGroup = Schema.object({
    main: stripQuickKeysFromSchema(Schema, mainMod && mainMod.Config)
      .description('主插件进阶配置（分群规则、违禁词、记忆归纳、联网搜索、娱乐互动、权限等）。'),
    sqlite: subConfigSchema(Schema, loader, '@nestim/koishi-plugin-qqgm-sqlite', '统一数据库配置（qqgm-sqlite）'),
    webui: subConfigSchema(Schema, loader, '@nestim/koishi-plugin-qqgm-webui', '独立 WebUI 配置（qqgm-webui）'),
    monitor: subConfigSchema(Schema, loader, '@nestim/koishi-plugin-qqgm-monitor', 'AI 调用监控与计费配置（qqgm-monitor）'),
    chatStyle: subConfigSchema(Schema, loader, '@nestim/koishi-plugin-qqgm-chat-style', '聊天风格配置（qqgm-chat-style）'),
    meme: subConfigSchema(Schema, loader, '@nestim/koishi-plugin-qqgm-meme', '表情包配置（qqgm-meme）'),
    private: subConfigSchema(Schema, loader, '@nestim/koishi-plugin-qqgm-private', '私聊与主动私发配置（qqgm-private）'),
  }).description('进阶与子插件配置');

  return Schema.intersect([quickGroup, modulesGroup, advancedGroup]);
}

function createApply(loader = createDefaultLoader()) {
  return function apply(ctx, config = {}) {
    const logger = typeof ctx.logger === 'function' ? ctx.logger('qq-chat-agent') : console;
    const sqliteSupported = Boolean(loader.hasNodeSqlite());
    const activeModules = {};
    const packages = [];

    for (const modMeta of MODULES) {
      const pkgJson = loader.loadPackageJson(modMeta.packageName);
      if (pkgJson) {
        packages.push({ name: modMeta.packageName, packageJson: pkgJson });
      }
      activeModules[modMeta.packageName] = {
        id: modMeta.id,
        configKey: modMeta.configKey,
        enabled: false,
        reason: 'pending',
      };
    }

    const suite = {
      version: PKG.version,
      packageName: PKG.name,
      quickMainKeys: [...QUICK_MAIN_KEYS],
      moduleConfigKeys: { ...MODULE_CONFIG_KEYS },
      modules: activeModules,
      packages,
      sqliteSupported,
      loadPackage: (pkg) => loader.loadModule(pkg),
      loadPackageJson: (pkg) => loader.loadPackageJson(pkg),
    };
    writeRoot(ctx, 'qqChatAgentSuite', suite);

    if (typeof ctx.on === 'function') {
      ctx.on('dispose', () => {
        if (readRoot(ctx, 'qqChatAgentSuite') === suite) {
          writeRoot(ctx, 'qqChatAgentSuite', null);
        }
      });
    }

    const mark = (pkgName, enabled, reason) => {
      activeModules[pkgName] = {
        ...activeModules[pkgName],
        enabled: Boolean(enabled),
        reason,
      };
    };

    const warn = (msg) => (logger && typeof logger.warn === 'function' ? logger.warn(msg) : null);
    const info = (msg) => (logger && typeof logger.info === 'function' ? logger.info(msg) : null);

    // 1. 统一数据库（必须先于主插件同步挂载，主插件会在 ready 时探测 qqgmDb）
    let sqliteActive = false;
    const sqliteMeta = MODULES.find((m) => m.id === 'sqlite');
    if (isModuleToggledOn(config, sqliteMeta)) {
      if (!sqliteSupported) {
        warn('当前 Node 版本不支持内置 node:sqlite（需 Node 22.5+），已自动跳过 qqgm-sqlite 并回退为主插件内置 MD 存储');
        mark(sqliteMeta.packageName, false, 'no-node-sqlite');
      } else if (readRoot(ctx, 'qqgmDb')) {
        warn('检测到已单独启用 @nestim/koishi-plugin-qqgm-sqlite，跳过重复挂载');
        mark(sqliteMeta.packageName, true, 'external');
        sqliteActive = true;
      } else {
        const sqliteMod = loader.loadModule(sqliteMeta.packageName);
        if (!sqliteMod) {
          warn('未能加载 @nestim/koishi-plugin-qqgm-sqlite，已跳过并回退为主插件内置存储');
          mark(sqliteMeta.packageName, false, 'load-failed');
        } else {
          ctx.plugin(sqliteMod, buildSubConfig(config.sqlite, true));
          mark(sqliteMeta.packageName, true, 'mounted');
          sqliteActive = true;
        }
      }
    } else {
      mark(sqliteMeta.packageName, false, 'disabled');
    }

    // 2. 主插件
    const mainMeta = MODULES.find((m) => m.id === 'main');
    if (readRoot(ctx, 'qqgmSdk')) {
      warn('检测到已单独启用 @nestim/koishi-plugin-qq-group-manager，跳过重复挂载');
      mark(mainMeta.packageName, true, 'external');
    } else {
      const mainMod = loader.loadModule(mainMeta.packageName);
      if (!mainMod) {
        warn('未能加载核心主插件 @nestim/koishi-plugin-qq-group-manager');
        mark(mainMeta.packageName, false, 'load-failed');
      } else {
        ctx.plugin(mainMod, buildMainConfig(config, {
          sqliteActive,
          hasSqlite: sqliteSupported,
        }));
        mark(mainMeta.packageName, true, 'mounted');
      }
    }

    // 3. 同步型附属插件：monitor / chatStyle / meme / private
    for (const id of ['monitor', 'chatStyle', 'meme', 'private']) {
      const meta = MODULES.find((m) => m.id === id);
      if (!isModuleToggledOn(config, meta)) {
        mark(meta.packageName, false, 'disabled');
        continue;
      }
      if (meta.requiresSqlite && !sqliteSupported) {
        warn(`当前 Node 版本不支持内置 node:sqlite（需 Node 22.5+），已跳过 ${meta.packageName}`);
        mark(meta.packageName, false, 'no-node-sqlite');
        continue;
      }
      const mod = loader.loadModule(meta.packageName);
      if (!mod) {
        warn(`未能加载附属插件 ${meta.packageName}`);
        mark(meta.packageName, false, 'load-failed');
        continue;
      }
      ctx.plugin(mod, buildSubConfig(config[meta.configKey], true));
      mark(meta.packageName, true, 'mounted');
    }

    // 4. WebUI（按需等待 server 服务就绪后再挂载，避免未启用 server 时卡死主套件）
    const webuiMeta = MODULES.find((m) => m.id === 'webui');
    if (!isModuleToggledOn(config, webuiMeta)) {
      mark(webuiMeta.packageName, false, 'disabled');
    } else if (!sqliteSupported) {
      warn('当前 Node 版本不支持内置 node:sqlite（需 Node 22.5+），已跳过 qqgm-webui');
      mark(webuiMeta.packageName, false, 'no-node-sqlite');
    } else {
      const webuiMod = loader.loadModule(webuiMeta.packageName);
      if (!webuiMod) {
        warn('未能加载 @nestim/koishi-plugin-qqgm-webui');
        mark(webuiMeta.packageName, false, 'load-failed');
      } else {
        const mountWebui = (targetCtx) => {
          if (readRoot(targetCtx, 'qqgmWebui')) {
            warn('检测到已单独启用 @nestim/koishi-plugin-qqgm-webui，跳过重复挂载');
            mark(webuiMeta.packageName, true, 'external');
            return;
          }
          targetCtx.plugin(webuiMod, buildSubConfig(config.webui, true));
          mark(webuiMeta.packageName, true, 'mounted');
        };

        if (typeof ctx.inject === 'function') {
          mark(webuiMeta.packageName, true, 'waiting-server');
          ctx.inject(['server'], (serverCtx) => {
            mountWebui(serverCtx);
          });
        } else {
          mountWebui(ctx);
        }
      }
    }

    const enabledList = MODULES
      .filter((m) => activeModules[m.packageName] && activeModules[m.packageName].enabled)
      .map((m) => m.id);
    info(`v${PKG.version} 已加载 | 模块: ${enabledList.join(', ') || '无'}`);
  };
}

module.exports = {
  createConfig,
  createApply,
};
