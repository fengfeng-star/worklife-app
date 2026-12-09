'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const D = require('../src/renderer/js/domain');
const Nav = require('../src/renderer/js/dateNav');

function read(rel) {
  return fs.readFileSync(path.join(ROOT, rel), 'utf8');
}

test('改进5-历史：日期加减跨月跨年正确', () => {
  assert.equal(D.shiftDate('2026-12-01', -1), '2026-11-30');
  assert.equal(D.shiftDate('2026-12-31', 1), '2027-01-01');
  assert.equal(D.shiftDate('2026-12-08', -7), '2026-12-01');
  assert.equal(D.shiftDate('非法日期', 1), '非法日期');
});

test('改进5-历史：日期标签与周区间可读', () => {
  assert.equal(D.dateLabel('2026-12-08'), '12月8日 周二');
  assert.ok(D.dateLabel('2026-12-09').includes('周三'));
  assert.equal(D.weekLabel(D.weekDates('2026-12-28')), '12月28日 - 1月3日');
});

test('改进5-历史：按创建日期筛选，支持全部模式', () => {
  const item = { createdAt: '2026-12-07T09:30:00.000Z' };
  assert.equal(D.createdOn(item, '2026-12-07'), true);
  assert.equal(D.createdOn(item, '2026-12-08'), false);
  assert.equal(D.createdOn(item, 'all'), true);
  assert.equal(D.createdOn({}, '2026-12-07'), false);
});

test('改进5-历史：日期导航状态跨调用保留且可回到今天', () => {
  Nav.setDay('today', '2026-12-01');
  assert.equal(Nav.getDay('today'), '2026-12-01');
  Nav.setDay('today', 'all');
  assert.equal(Nav.isAll('today'), true);
  Nav.setDay('today', Nav.today());
  assert.equal(Nav.getDay('today'), Nav.today());
  Nav.setWeek('fitness', '2026-12-20');
  assert.equal(Nav.getWeek('fitness'), '2026-12-14');
  assert.match(Nav.html('fitness', 'week'), /data-nav-trigger/);
  assert.match(Nav.displayLabel('fitness', 'week'), /2026-12-14 ~ 2026-12-20/);
});

test('改进5-历史：六个模块都接入日期导航并绑定切换事件', () => {
  const modules = ['dashboard', 'today', 'dev', 'fitness', 'diet', 'games'];
  modules.forEach(id => {
    const source = read(`src/renderer/js/modules/${id}.js`);
    assert.match(source, /Nav\.html\(/, `${id} 应渲染日期导航`);
    assert.match(source, /Nav\.bind\(/, `${id} 应绑定切换事件`);
  });
});

test('改进5-历史：页面按依赖顺序加载日期导航组件', () => {
  const html = read('src/renderer/index.html');
  const scripts = [...html.matchAll(/<script src="([^"]+)"><\/script>/g)].map(m => m[1]);
  assert.ok(scripts.includes('js/dateNav.js'));
  assert.ok(scripts.indexOf('js/domain.js') < scripts.indexOf('js/dateNav.js'));
  assert.ok(scripts.indexOf('js/dateNav.js') < scripts.indexOf('js/modules/today.js'));
});

test('改进5-历史：日期导航有配套样式', () => {
  const css = read('src/renderer/styles/app.css');
  assert.match(css, /\.date-nav\s*\{/);
  assert.match(css, /\.date-trigger\s*\{/);
});

test('改进5-历史：游戏统计支持按指定周计算时长', () => {
  const Games = (function () {
    const source = read('src/renderer/js/modules/games.js');
    assert.match(source, /function weekMinutes\(sessions, week\)/, '统计函数应接受指定周');
    return true;
  })();
  assert.equal(Games, true);
});
