'use strict';
// 只读取当前目录的 JSON 和纯规则。截取源码边界失败时直接报错，不启动应用或构建。
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const read = file => fs.readFileSync(path.resolve(__dirname, '..', file), 'utf8');
const clone = x => JSON.parse(JSON.stringify(x));
const app = read('src/app.js');
function part(start, end, text = app) {
  const a = text.indexOf(start), b = text.indexOf(end, a + start.length);
  assert.ok(a >= 0 && b > a, '源码边界缺失 ' + start + ' … ' + end);
  return text.slice(a, b);
}
// 与实际制作源共用数据装配顺序，不复制合并规则、读取导出物或调用打包命令。
const dataOnly = part('const buildArgs =', 'const css =', read('build_template.cjs'));
function buildData(...args) {
  return clone(vm.runInNewContext(dataOnly + '\nbundle', {
    process: { argv: ['node', 'build_template.cjs', ...args] },
    loadJson(name) { return JSON.parse(read('data/' + name)); }
  }));
}
const DATA = buildData();
const factories = Object.assign({}, require('../src/word_forge_rules.js'),
  require('../src/merchant_haggle_and_sm2.js'), require('../src/spire_run_engine.js'), {
    createCombatEngineV3(...args) {
      const rules = require('../src/combat_engine_v3.js').createCombatEngineV3(...args);
      rules.startBattle = () => assert.fail('离线核对禁止启动战斗');
      return rules;
    }
  });
function scope(data = DATA, globals = {}) {
  return vm.createContext({ window: { ...factories, FOG_DATA: data }, DATA: data, PROG: data.prog, ...globals });
}
const ruleInit = part('  var combat = window.createCombatEngineV3', '  var NaturalNav =') +
  part('  var spireEventList =', '  if (CutinGachaFx &&');
module.exports = { read, clone, part, DATA, buildData, scope, ruleInit };
