'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const D = require('../src/renderer/js/domain');
const Nav = require('../src/renderer/js/dateNav');

test('日历1：月历网格包含整月且按周一开头', () => {
  const grid = D.calendarMonth(2026, 12);
  assert.equal(grid.year, 2026);
  assert.equal(grid.month, 12);
  assert.equal(grid.cells.length % 7, 0);
  const inMonth = grid.cells.filter(c => c.inMonth);
  assert.equal(inMonth.length, 31);
  assert.equal(inMonth[0].key, '2026-12-01');
  assert.equal(inMonth[30].key, '2026-12-31');
  // 12月1日是周二，故首格为周一的 11月30日
  assert.equal(grid.cells[0].key, '2026-11-30');
});

test('日历2：跨年月份网格正确', () => {
  const grid = D.calendarMonth(2027, 1);
  const inMonth = grid.cells.filter(c => c.inMonth);
  assert.equal(inMonth[0].key, '2027-01-01');
  assert.equal(inMonth[30].key, '2027-01-31');
  assert.equal(grid.cells.length % 7, 0);
});

test('日历3：顶部只显示可读日期，可点击展开', () => {
  Nav.setDay('dashboard', '2026-12-09');
  const label = Nav.displayLabel('dashboard', 'day');
  assert.equal(label, '2026年12月9日');

  const html = Nav.html('dashboard', 'day');
  assert.match(html, /data-nav-trigger/, '应有可点击触发器');
  assert.match(html, /2026年12月9日/);
  assert.match(html, /data-nav-pop/, '应有小日历容器');
  assert.doesNotMatch(html, /data-nav-prev|data-nav-next|回到今天<\/button>/, '不应再有翻页按钮');
  Nav.setDay('dashboard', Nav.today());
});

test('日历4：弹出日历内容含标题、星期、日期格与回今天', () => {
  const html = Nav.calendarHtml('2026-12-09');
  assert.match(html, /2026年12月/);
  assert.match(html, /data-cal-prev/);
  assert.match(html, /data-cal-next/);
  assert.match(html, /data-cal-date="2026-12-09"/);
  assert.match(html, /cal-selected/);
  assert.match(html, /data-cal-today/);
  const dayCells = (html.match(/data-cal-date=/g) || []).length;
  assert.equal(dayCells, D.calendarMonth(2026, 12).cells.length);
});

test('日历5：日期状态仍可保持，且显示标签跟随更新', () => {
  Nav.setDay('today', '2026-12-01');
  assert.equal(Nav.getDay('today'), '2026-12-01');
  assert.equal(Nav.displayLabel('today', 'day'), '2026年12月1日');
  Nav.setDay('today', Nav.today());
});

test('日历6：周视图显示区间且仍可定位到历史周', () => {
  Nav.setWeek('fitness', '2026-12-20');
  assert.equal(Nav.getWeek('fitness'), '2026-12-14');
  assert.match(Nav.displayLabel('fitness', 'week'), /2026-12-14 ~ 2026-12-20/);
  const html = Nav.html('fitness', 'week');
  assert.match(html, /data-nav-trigger/);
  Nav.setWeek('fitness', Nav.today());
});

test('日历7：样式表提供日历弹层样式', () => {
  const css = fs.readFileSync(path.join(ROOT, 'src/renderer/styles/app.css'), 'utf8');
  assert.match(css, /\.date-trigger\s*\{/);
  assert.match(css, /\.calendar-pop\s*\{/);
  assert.match(css, /\.cal-grid\s*\{/);
  assert.match(css, /\.cal-cell\.cal-selected\s*\{/);
});
