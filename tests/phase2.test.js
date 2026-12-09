'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');

const Registry = require('../src/renderer/js/registry');

const HTML_PATH = path.join(__dirname, '..', 'src', 'renderer', 'index.html');

test('阶段2：注册表模块顺序正确（移除游戏与开发，新增记账与倒数日）', () => {
  assert.equal(Registry.MODULES.length, 7);
  assert.deepEqual(Registry.MODULES.map(m => m.id), [
    'dashboard', 'today', 'fitness', 'diet', 'finance', 'countdown', 'settings'
  ]);
});

test('阶段2：每个模块都有中文名称', () => {
  Registry.MODULES.forEach(m => {
    assert.ok(m.name && /[\u4e00-\u9fa5]/.test(m.name), `${m.id} 应有中文名`);
  });
});

test('阶段2：isValidModule 正确校验', () => {
  assert.equal(Registry.isValidModule('dashboard'), true);
  assert.equal(Registry.isValidModule('settings'), true);
  assert.equal(Registry.isValidModule('unknown'), false);
  assert.equal(Registry.isValidModule('dev'), false, '开发工作已移除');
  assert.equal(Registry.isValidModule('games'), false, '游戏娱乐已移除');
  assert.equal(Registry.findModule('nope'), null);
});

test('阶段2：页面按依赖顺序加载全部脚本', () => {
  const html = fs.readFileSync(HTML_PATH, 'utf8');
  const scripts = [...html.matchAll(/<script src="([^"]+)"><\/script>/g)].map(m => m[1]);
  assert.ok(scripts.includes('js/utils.js'));
  assert.ok(scripts.includes('js/registry.js'));
  assert.ok(scripts.includes('js/state.js'));
  assert.ok(scripts.includes('js/app.js'));
  ['dashboard', 'today', 'fitness', 'diet', 'finance', 'countdown', 'settings'].forEach(id => {
    assert.ok(scripts.includes(`js/modules/${id}.js`), `${id} 脚本应被加载`);
  });
  assert.ok(!scripts.includes('js/modules/dev.js'), 'dev 脚本不应再加载');
  assert.ok(!scripts.includes('js/modules/games.js'), 'games 脚本不应再加载');
  assert.ok(scripts.indexOf('js/registry.js') < scripts.indexOf('js/app.js'));
  assert.ok(scripts.indexOf('js/app.js') === scripts.length - 1, 'app.js 必须最后加载');
});

test('阶段2：外壳包含侧边栏与内容容器节点', () => {
  const source = fs.readFileSync(path.join(__dirname, '..', 'src', 'renderer', 'js', 'app.js'), 'utf8');
  assert.match(source, /id="nav"/);
  assert.match(source, /id="page"/);
  assert.match(source, /id="page-title"/);
  assert.match(source, /class="sidebar"/);
  assert.match(source, /class="content"/);
});
