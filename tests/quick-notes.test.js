'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');

const Domain = require('../src/renderer/js/domain');
const ROOT = path.join(__dirname, '..');

test('改进4-备忘：多条记录按时间倒序，最新在前且不改动原数组', () => {
  const notes = [
    { id: 'a', text: '最早', createdAt: '2026-12-08T09:00:00' },
    { id: 'b', text: '最新', createdAt: '2026-12-08T11:00:00' },
    { id: 'c', text: '中间', createdAt: '2026-12-08T10:00:00' }
  ];
  const result = Domain.sortedNotes(notes);
  assert.deepEqual(result.map(n => n.id), ['b', 'c', 'a']);
  assert.deepEqual(notes.map(n => n.id), ['a', 'b', 'c'], '不应改动原数组');
});

test('改进4-备忘：空列表与缺少时间的历史记录不报错', () => {
  assert.deepEqual(Domain.sortedNotes(null), []);
  assert.deepEqual(Domain.sortedNotes([{ id: 'x', text: '旧备忘' }]).map(n => n.id), ['x']);
});

test('改进4-备忘：每条记录显示简短时间', () => {
  assert.equal(Domain.noteTime('2026-12-08T09:05:00'), '12-08 09:05');
  assert.equal(Domain.noteTime(''), '');
  assert.equal(Domain.noteTime('无效'), '');
});

test('改进4-备忘：首页渲染全部条目并支持逐条删除', () => {
  const src = fs.readFileSync(path.join(ROOT, 'src', 'renderer', 'js', 'modules', 'dashboard.js'), 'utf8');
  assert.match(src, /D\.sortedNotes\(state\.quickNotes\)/, '应取全部备忘');
  assert.match(src, /notes\.map\(/, '应逐条渲染');
  assert.match(src, /data-note-id=/);
  assert.match(src, /data-note-del/);
  assert.match(src, /d\.quickNotes\s*=\s*\(d\.quickNotes \|\| \[\]\)\.filter/, '删除应按 id 过滤');
  assert.doesNotMatch(src, /lastNote/, '不应只保留最后一条');
});

test('改进4-备忘：列表样式在淡粉主题内可滚动', () => {
  const css = fs.readFileSync(path.join(ROOT, 'src', 'renderer', 'styles', 'app.css'), 'utf8');
  assert.match(css, /\.note-list\s*\{[^}]*overflow-y/, '多条时应可滚动');
  assert.match(css, /\.note-item\s*\{[^}]*border-bottom/, '每条应有分隔');
});
