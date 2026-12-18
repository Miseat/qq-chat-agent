import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import Module, { createRequire } from 'node:module';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const siblingNodeModules = path.resolve(__dirname, '../../nestim-qq-group-manager/node_modules');
if (!process.env.NODE_PATH) {
  process.env.NODE_PATH = siblingNodeModules;
  Module._initPaths();
}
const req = createRequire(import.meta.url);

const {
  QUICK_MAIN_KEYS,
  MODULES,
  stripQuickKeysFromSchema,
  buildMainConfig,
  buildSubConfig,
} = req('../lib/modules');
const { createConfig, createApply } = req('../lib/apply');

const koishiPkg = req('koishi');
const { Schema } = koishiPkg;

const siblingMap = {
  '@nestim/koishi-plugin-qq-group-manager': path.resolve(__dirname, '../../nestim-qq-group-manager'),
  '@nestim/koishi-plugin-qqgm-sqlite': path.resolve(__dirname, '../../qqgm-sqlite'),
  '@nestim/koishi-plugin-qqgm-webui': path.resolve(__dirname, '../../qqgm-webui'),
  '@nestim/koishi-plugin-qqgm-monitor': path.resolve(__dirname, '../../qqgm-monitor'),
  '@nestim/koishi-plugin-qqgm-chat-style': path.resolve(__dirname, '../../qqgm-chat-style'),
  '@nestim/koishi-plugin-qqgm-meme': path.resolve(__dirname, '../../qqgm-meme'),
  '@nestim/koishi-plugin-qqgm-private': path.resolve(__dirname, '../../qqgm-private'),
};

function makeRealSiblingLoader({ hasSqlite = true } = {}) {
  return {
    hasNodeSqlite: () => hasSqlite,
    loadModule: (pkg) => req(siblingMap[pkg]),
    loadPackageJson: (pkg) => req(path.join(siblingMap[pkg], 'package.json')),
  };
}

function makeFakeLoader({ hasSqlite = true, failPkgs = [] } = {}) {
  const failSet = new Set(failPkgs);
  const fakeMods = Object.fromEntries(
    MODULES.map((m) => [
      m.packageName,
      {
        name: m.id,
        Config: Schema.object({ enabled: Schema.boolean().default(true) }),
        apply: () => {},
      },
    ]),
  );
  return {
    hasNodeSqlite: () => hasSqlite,
    loadModule: (pkg) => (failSet.has(pkg) ? null : fakeMods[pkg] || null),
    loadPackageJson: (pkg) => (failSet.has(pkg) ? null : { name: pkg, version: '1.0.0' }),
  };
}

function makeMockCtx(initialRoot = {}) {
  const rootMap = new Map(Object.entries(initialRoot));
  const mounted = [];
  const logs = { info: [], warn: [] };
  const disposeHandlers = [];
  const injectCalls = [];

  const root = {
    get: (k) => rootMap.get(k),
    set: (k, v) => {
      if (v === null) rootMap.delete(k);
      else rootMap.set(k, v);
    },
  };

  const makeScope = (via = 'root') => ({
    root,
    get: (k) => rootMap.get(k),
    set: (k, v) => root.set(k, v),
    logger: () => ({
      info: (m) => logs.info.push(String(m)),
      warn: (m) => logs.warn.push(String(m)),
    }),
    on: (ev, fn) => {
      if (ev === 'dispose') disposeHandlers.push(fn);
    },
    plugin: (mod, cfg) => {
      mounted.push({ via, name: mod.name || mod, cfg });
    },
    inject: (deps, cb) => {
      injectCalls.push({ deps, cb });
    },
  });

  const ctx = makeScope('root');
  return {
    ctx,
    rootMap,
    mounted,
    logs,
    dispose: () => disposeHandlers.forEach((fn) => fn()),
    triggerInject: () => {
      for (const item of injectCalls) {
        item.cb(makeScope(`inject:${item.deps.join(',')}`));
      }
    },
  };
}

test('real sibling Config Schema: defaults, quick keys deduplicated from main', () => {
  const loader = makeRealSiblingLoader();
  const Config = createConfig(Schema, loader);
  const parsed = Config({});

  assert.equal(parsed.enableAiReply, true);
  assert.equal(parsed.enableAiModeration, false);
  assert.equal(parsed.enableSqlite, true);
  assert.equal(parsed.enableWebui, true);
  assert.equal(parsed.enableMonitor, true);
  assert.equal(parsed.enableChatStyle, false);
  assert.equal(parsed.enableMeme, false);
  assert.equal(parsed.enablePrivate, false);
  assert.equal(parsed.aiProvider, 'openai-compatible');
  assert.equal(parsed.aiModel, 'deepseek-chat');

  const mainMod = loader.loadModule('@nestim/koishi-plugin-qq-group-manager');
  const stripped = stripQuickKeysFromSchema(Schema, mainMod.Config);
  const strippedKeys = new Set();
  for (const g of stripped.list) {
    for (const k of Object.keys(g.dict || {})) strippedKeys.add(k);
  }
  for (const qk of QUICK_MAIN_KEYS) {
    assert.equal(strippedKeys.has(qk), false, `main schema should not duplicate ${qk}`);
  }
  assert.equal(strippedKeys.has('enableMemory'), true);
  assert.equal(strippedKeys.has('groupRules'), true);
  assert.equal(strippedKeys.has('aiWebSearchEnabled'), true);

  // 确认整套嵌套 Schema 可被 Koishi 控制台正常序列化
  const serialized = JSON.stringify(Config);
  assert.ok(serialized && serialized.includes('enableAiReply') && serialized.includes('enableSqlite'));
});

test('buildMainConfig merges quick keys and links sqlite backend automatically', () => {
  const mergedOn = buildMainConfig({
    enableAiReply: true,
    aiModel: 'deepseek-chat',
    main: { aiTemperature: 0.7, databaseBackend: 'builtin', aiModel: 'old' },
  }, { sqliteActive: true, hasSqlite: true });

  assert.equal(mergedOn.aiTemperature, 0.7);
  assert.equal(mergedOn.aiModel, 'deepseek-chat');
  assert.equal(mergedOn.databaseBackend, 'qqgm-sqlite');

  const degraded = buildMainConfig({
    main: { databaseBackend: 'qqgm-sqlite', memoryBackend: 'sqlite' },
  }, { sqliteActive: false, hasSqlite: false });

  assert.equal(degraded.databaseBackend, 'builtin');
  assert.equal(degraded.memoryBackend, 'md');
});

test('buildSubConfig preserves user config and forces enabled flag', () => {
  const cfg = buildSubConfig({ route: '/admin', enabled: false }, true);
  assert.equal(cfg.route, '/admin');
  assert.equal(cfg.enabled, true);
});

test('apply mounts default modules in order (sqlite -> main -> monitor -> inject(server) webui)', () => {
  const loader = makeFakeLoader({ hasSqlite: true });
  const apply = createApply(loader);
  const mock = makeMockCtx();

  apply(mock.ctx, {
    enableSqlite: true,
    enableWebui: true,
    enableMonitor: true,
    enableChatStyle: false,
    enableMeme: false,
    enablePrivate: false,
    aiApiKey: 'sk-test',
  });

  // 同步挂载顺序：sqlite -> main -> monitor
  assert.deepEqual(
    mock.mounted.map((m) => m.name),
    ['sqlite', 'main', 'monitor'],
  );
  assert.equal(mock.mounted[1].cfg.databaseBackend, 'qqgm-sqlite');
  assert.equal(mock.mounted[1].cfg.aiApiKey, 'sk-test');

  // server 就绪后才挂载 webui
  mock.triggerInject();
  assert.deepEqual(
    mock.mounted.map((m) => m.name),
    ['sqlite', 'main', 'monitor', 'webui'],
  );

  const suite = mock.rootMap.get('qqChatAgentSuite');
  assert.ok(suite);
  assert.equal(suite.modules['@nestim/koishi-plugin-qqgm-sqlite'].enabled, true);
  assert.equal(suite.modules['@nestim/koishi-plugin-qqgm-chat-style'].enabled, false);
  assert.equal(suite.packages.length, 7);

  mock.dispose();
  assert.equal(mock.rootMap.get('qqChatAgentSuite'), undefined);
});

test('apply enables all 7 modules when all toggles are true', () => {
  const loader = makeFakeLoader({ hasSqlite: true });
  const apply = createApply(loader);
  const mock = makeMockCtx();

  apply(mock.ctx, {
    enableSqlite: true,
    enableWebui: true,
    enableMonitor: true,
    enableChatStyle: true,
    enableMeme: true,
    enablePrivate: true,
  });
  mock.triggerInject();

  assert.deepEqual(
    mock.mounted.map((m) => m.name),
    ['sqlite', 'main', 'monitor', 'chatStyle', 'meme', 'private', 'webui'],
  );
});

test('apply gracefully degrades when node:sqlite is unavailable', () => {
  const loader = makeFakeLoader({ hasSqlite: false });
  const apply = createApply(loader);
  const mock = makeMockCtx();

  apply(mock.ctx, {
    enableSqlite: true,
    enableWebui: true,
    enableMonitor: true,
    enableChatStyle: true,
  });
  mock.triggerInject();

  assert.deepEqual(
    mock.mounted.map((m) => m.name),
    ['main', 'chatStyle'],
  );
  assert.equal(mock.mounted[0].cfg.databaseBackend, 'builtin');
  assert.ok(mock.logs.warn.some((w) => w.includes('node:sqlite')));

  const suite = mock.rootMap.get('qqChatAgentSuite');
  assert.equal(suite.modules['@nestim/koishi-plugin-qqgm-sqlite'].reason, 'no-node-sqlite');
  assert.equal(suite.modules['@nestim/koishi-plugin-qqgm-webui'].reason, 'no-node-sqlite');
  assert.equal(suite.modules['@nestim/koishi-plugin-qqgm-monitor'].reason, 'no-node-sqlite');
});

test('apply skips duplicate mount when standalone @nestim/* services already exist', () => {
  const loader = makeFakeLoader({ hasSqlite: true });
  const apply = createApply(loader);
  const mock = makeMockCtx({
    qqgmDb: { existing: true },
    qqgmSdk: { existing: true },
    qqgmWebui: { existing: true },
  });

  apply(mock.ctx, {
    enableSqlite: true,
    enableWebui: true,
    enableMonitor: false,
  });
  mock.triggerInject();

  assert.deepEqual(mock.mounted, []);
  assert.equal(mock.logs.warn.filter((w) => w.includes('跳过重复挂载')).length, 3);
  const suite = mock.rootMap.get('qqChatAgentSuite');
  assert.equal(suite.modules['@nestim/koishi-plugin-qqgm-sqlite'].reason, 'external');
  assert.equal(suite.modules['@nestim/koishi-plugin-qq-group-manager'].reason, 'external');
  assert.equal(suite.modules['@nestim/koishi-plugin-qqgm-webui'].reason, 'external');
});
