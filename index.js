/**
 * koishi-plugin-qq-chat-agent：QQ 群聊/私聊 AI Agent 全家桶元包。
 *
 * 将核心主插件与 6 个官方附属插件整合为单一入口：
 *   - 快速上手：AI 接口、人设与回复/审群开关
 *   - 模块总开关：按需启停数据库、WebUI、监控、风格、表情包、私聊
 *   - 进阶配置：完整透传各模块原生 Config Schema，零代码复制
 */
const { Schema } = require('koishi');
const { createConfig, createApply } = require('./lib/apply');
const { createDefaultLoader } = require('./lib/modules');

const name = 'qq-chat-agent';
const inject = [];

const loader = createDefaultLoader();
const Config = createConfig(Schema, loader);
const apply = createApply(loader);

module.exports = {
  name,
  inject,
  Config,
  apply,
};
