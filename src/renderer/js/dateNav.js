(function (root, factory) {
  'use strict';
  let D;
  if (typeof module !== 'undefined' && module.exports) D = require('./domain');
  else D = root.Domain;
  const api = factory(D);
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.DateNav = api;
})(typeof window !== 'undefined' ? window : globalThis, function (D) {
  'use strict';

  // 每个模块的当前查看日期，跨渲染保留（不写入数据文件，仅本次运行内有效）
  const state = {};

  function today() {
    return D.dateKey(new Date());
  }

  function getDay(moduleId) {
    const item = state[moduleId];
    return (item && item.day) || today();
  }

  function setDay(moduleId, day) {
    state[moduleId] = state[moduleId] || {};
    state[moduleId].day = day;
  }

  function getWeek(moduleId) {
    const item = state[moduleId];
    return (item && item.week) || D.weekDates(today())[0];
  }

  function setWeek(moduleId, dayInWeek) {
    state[moduleId] = state[moduleId] || {};
    state[moduleId].week = D.weekDates(dayInWeek)[0];
  }

  function isAll(moduleId) {
    return !!(state[moduleId] && state[moduleId].day === 'all');
  }

  function initDay(moduleId, day) {
    if (!state[moduleId]) state[moduleId] = {};
    if (!state[moduleId].day) state[moduleId].day = day;
  }

  function html(moduleId, kind, opts) {
    const options = opts || {};
    const all = isAll(moduleId);
    const day = getDay(moduleId);
    const week = getWeek(moduleId);
    const dates = D.weekDates(week);
    const value = kind === 'week' ? week : (all ? today() : day);
    const label = kind === 'week'
      ? `${D.weekLabel(dates)}（${dates.filter(d => D.dateKey(new Date()) === d).length ? '本周' : '历史'}）`
      : (all ? '全部日期' : D.dateLabel(day));

    return `<div class="date-nav" data-datenav="${moduleId}" data-kind="${kind}">
      <button class="btn small" data-nav-prev title="${kind === 'week' ? '上一周' : '前一天'}">‹ ${kind === 'week' ? '上一周' : '前一天'}</button>
      <input type="date" class="input date-nav-input" data-nav-date value="${value}" aria-label="选择日期">
      <button class="btn small" data-nav-next title="${kind === 'week' ? '下一周' : '后一天'}">${kind === 'week' ? '下一周' : '后一天'} ›</button>
      <button class="btn small" data-nav-today>回到今天</button>
      ${options.allowAll ? `<button class="btn small ${all ? 'btn-primary' : ''}" data-nav-all>全部</button>` : ''}
      <span class="date-nav-label small muted">${label}</span>
    </div>`;
  }

  function bind(container, moduleId, kind, onChange) {
    const nav = container.querySelector(`[data-datenav="${moduleId}"]`);
    if (!nav) return;
    const step = kind === 'week' ? 7 : 1;
    const change = (value) => {
      if (kind === 'week') setWeek(moduleId, value);
      else setDay(moduleId, value);
      onChange();
    };
    nav.querySelector('[data-nav-prev]').addEventListener('click', () => {
      const from = kind === 'week' ? getWeek(moduleId) : getDay(moduleId);
      change(D.shiftDate(from, -step));
    });
    nav.querySelector('[data-nav-next]').addEventListener('click', () => {
      const from = kind === 'week' ? getWeek(moduleId) : getDay(moduleId);
      change(D.shiftDate(from, step));
    });
    const input = nav.querySelector('[data-nav-date]');
    input.addEventListener('change', () => {
      if (input.value) change(input.value);
    });
    nav.querySelector('[data-nav-today]').addEventListener('click', () => {
      if (kind === 'week') setWeek(moduleId, today());
      else setDay(moduleId, today());
      onChange();
    });
    const allBtn = nav.querySelector('[data-nav-all]');
    if (allBtn) {
      allBtn.addEventListener('click', () => {
        setDay(moduleId, isAll(moduleId) ? today() : 'all');
        onChange();
      });
    }
  }

  return { today, getDay, setDay, getWeek, setWeek, isAll, initDay, html, bind };
});
