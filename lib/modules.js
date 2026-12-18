/**
 * qq-chat-agent 模块注册表、Schema 裁剪与配置合并工具。
 */

const QUICK_MAIN_KEYS = [
  'enableAiReply',
  'aiProvider',
  'aiBaseUrl',
  'aiApiKey',
  'aiModel',
  'aiAgentName',
  'aiSystemPrompt',
  'enableAiModeration',
];

const QUICK_MAIN_KEY_SET = new Set(QUICK_MAIN_KEYS);

const MODULES = [
  {
    id: 'main',
    packageName: '@nestim/koishi-plugin-qq-group-manager',
    configKey: 'main',
    toggleKey: null,
    defaultEnabled: true,
    requiresSqlite: false,
    requiresServer: false,
    rootGuardKey: 'qqgmSdk',
    title: '主插件（AI 对话 / 记忆 / 自主群管）',
  },
  {
    id: 'sqlite',
    packageName: '@nestim/koishi-plugin-qqgm-sqlite',
    configKey: 'sqlite',
    toggleKey: 'enableSqlite',
    defaultEnabled: true,
    requiresSqlite: true,
    requiresServer: false,
    rootGuardKey: 'qqgmDb',
    title: '统一数据库（记忆 / 黑名单 / 词库）',
  },
  {
    id: 'webui',
    packageName: '@nestim/koishi-plugin-qqgm-webui',
    configKey: 'webui',
    toggleKey: 'enableWebui',
    defaultEnabled: true,
    requiresSqlite: true,
    requiresServer: true,
    rootGuardKey: 'qqgmWebui',
    title: '独立 WebUI 管理台',
  },
  {
    id: 'monitor',
    packageName: '@nestim/koishi-plugin-qqgm-monitor',
    configKey: 'monitor',
    toggleKey: 'enableMonitor',
    defaultEnabled: true,
    requiresSqlite: true,
    requiresServer: false,
    rootGuardKey: null,
    title: 'AI 调用与成本监控',
  },
  {
    id: 'chatStyle',
    packageName: '@nestim/koishi-plugin-qqgm-chat-style',
    configKey: 'chatStyle',
    toggleKey: 'enableChatStyle',
    defaultEnabled: false,
    requiresSqlite: false,
    requiresServer: false,
    rootGuardKey: null,
    title: '聊天风格加味与黑话池',
  },
  {
    id: 'meme',
    packageName: '@nestim/koishi-plugin-qqgm-meme',
    configKey: 'meme',
    toggleKey: 'enableMeme',
    defaultEnabled: false,
    requiresSqlite: false,
    requiresServer: false,
    rootGuardKey: null,
    title: 'AI 表情包补图',
  },
  {
    id: 'private',
    packageName: '@nestim/koishi-plugin-qqgm-private',
    configKey: 'private',
    toggleKey: 'enablePrivate',
    defaultEnabled: false,
    requiresSqlite: false,
    requiresServer: false,
    rootGuardKey: null,
    title: '私聊回复与定时主动私发',
  },
];

const MODULE_CONFIG_KEYS = Object.fromEntries(
  MODULES.map((m) => [m.packageName, m.configKey]),
);

function hasNodeSqlite() {
  try {
    const sqlite = require('node:sqlite');
    return Boolean(sqlite && typeof sqlite.DatabaseSync === 'function');
  } catch {
    return false;
  }
}

function createDefaultLoader() {
  const modCache = new Map();
  const pkgCache = new Map();

  const loadModule = (pkgName) => {
    if (modCache.has(pkgName)) return modCache.get(pkgName);
    try {
      const mod = require(pkgName);
      modCache.set(pkgName, mod);
      return mod;
    } catch {
      return null;
    }
  };

  const loadPackageJson = (pkgName) => {
    if (pkgCache.has(pkgName)) return pkgCache.get(pkgName);
    try {
      const pkg = require(`${pkgName}/package.json`);
      pkgCache.set(pkgName, pkg);
      return pkg;
    } catch {
      return null;
    }
  };

  return {
    hasNodeSqlite,
    loadModule,
    loadPackageJson,
  };
}

/**
 * 从主插件 Config Schema 中剔除已在顶层「快速上手」暴露的 8 个字段，
 * 避免同一参数在控制台和 koishi.yml 中出现两个冲突配置项。
 */
function stripQuickKeysFromSchema(Schema, mainConfigSchema) {
  if (!mainConfigSchema) {
    return Schema.object({}).description('主插件进阶配置（未加载到主插件 Schema）');
  }
  if (Array.isArray(mainConfigSchema.list)) {
    const groups = [];
    for (const group of mainConfigSchema.list) {
      const dict = (group && group.dict) || {};
      const nextDict = {};
      for (const [key, field] of Object.entries(dict)) {
        if (!QUICK_MAIN_KEY_SET.has(key)) nextDict[key] = field;
      }
      if (!Object.keys(nextDict).length) continue;
      const obj = Schema.object(nextDict);
      const desc = group && group.meta && group.meta.description;
      groups.push(desc ? obj.description(desc) : obj);
    }
    return groups.length
      ? Schema.intersect(groups)
      : Schema.object({});
  }
  if (mainConfigSchema.dict) {
    const nextDict = {};
    for (const [key, field] of Object.entries(mainConfigSchema.dict)) {
      if (!QUICK_MAIN_KEY_SET.has(key)) nextDict[key] = field;
    }
    return Schema.object(nextDict);
  }
  return mainConfigSchema;
}

/**
 * 合并「快速上手」顶层配置与 `config.main` 进阶配置，并联动 sqlite 后端状态。
 */
function buildMainConfig(config, options = {}) {
  const src = config && typeof config === 'object' ? config : {};
  const adv = src.main && typeof src.main === 'object' ? { ...src.main } : {};
  for (const key of QUICK_MAIN_KEYS) {
    if (src[key] !== undefined) adv[key] = src[key];
  }
  const sqliteActive = Boolean(options.sqliteActive);
  const hasSqlite = options.hasSqlite !== false;
  if (sqliteActive) {
    if (adv.databaseBackend == null || adv.databaseBackend === 'builtin') {
      adv.databaseBackend = 'qqgm-sqlite';
    }
  } else {
    if (!hasSqlite && (adv.databaseBackend == null || adv.databaseBackend === 'qqgm-sqlite')) {
      adv.databaseBackend = 'builtin';
    }
    if (!hasSqlite && adv.memoryBackend === 'sqlite') {
      adv.memoryBackend = 'md';
    }
  }
  return adv;
}

function buildSubConfig(subRaw, enabled = true) {
  const base = subRaw && typeof subRaw === 'object' ? { ...subRaw } : {};
  return { ...base, enabled };
}

module.exports = {
  QUICK_MAIN_KEYS,
  QUICK_MAIN_KEY_SET,
  MODULES,
  MODULE_CONFIG_KEYS,
  hasNodeSqlite,
  createDefaultLoader,
  stripQuickKeysFromSchema,
  buildMainConfig,
  buildSubConfig,
};
