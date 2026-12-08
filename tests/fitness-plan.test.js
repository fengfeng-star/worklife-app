'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');

const Domain = require('../src/renderer/js/domain');
const source = fs.readFileSync(
  path.join(__dirname, '..', 'src', 'renderer', 'js', 'modules', 'fitness.js'), 'utf8'
);

const TUESDAY = new Date(2026, 11, 8, 12, 0, 0);
const SUNDAY = new Date(2026, 11, 6, 12, 0, 0);

test('改进2-日期：monthDay 把日期键转成中文月日', () => {
  assert.equal(Domain.monthDay('2026-12-08'), '12月8日');
  assert.equal(Domain.monthDay('2027-01-01'), '1月1日');
  assert.equal(Domain.monthDay(''), '');
  assert.equal(Domain.monthDay('非法值'), '');
});

test('改进2-日期：本周七天显示真实月日，跨月也正确', () => {
  const dates = Domain.weekDates('2026-12-28');
  assert.equal(dates.length, 7);
  assert.equal(Domain.monthDay(dates[0]), '12月28日');
  assert.equal(Domain.monthDay(dates[6]), '1月3日');
});

test('改进2-定位：点击周四时默认选中周四而不是周一', () => {
  assert.equal(Domain.resolvePlanDay(null, 4, TUESDAY), 4);
  assert.notEqual(Domain.resolvePlanDay(null, 4, TUESDAY), 1);
});

test('改进2-定位：编辑已有安排时保留原来的星期', () => {
  assert.equal(Domain.resolvePlanDay({ day: 5 }, 4, TUESDAY), 5);
});

test('改进2-定位：直接点“设置周计划”时默认定位到今天', () => {
  assert.equal(Domain.resolvePlanDay(null, null, TUESDAY), 2);
  assert.equal(Domain.resolvePlanDay(null, null, SUNDAY), 7);
});

test('改进2-集成：周历渲染日期，并把所点星期传给表单', () => {
  assert.match(source, /D\.monthDay\(dates\[dow - 1\]\)/, '格子应显示具体月日');
  assert.match(source, /openPlanForm\(existing, dow\)/, '点击格子应传入对应星期');
  assert.match(source, /D\.resolvePlanDay\(existing, defaultDay/, '表单应使用定位逻辑');
  assert.match(source, /dow === todayDow \? 'today' : ''/, '当天应添加高亮类');
  const css = fs.readFileSync(path.join(__dirname, '..', 'src', 'renderer', 'styles', 'app.css'), 'utf8');
  assert.match(css, /\.week-cell\.today/, '高亮类应有对应样式');
});
