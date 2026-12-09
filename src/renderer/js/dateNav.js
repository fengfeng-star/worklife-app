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

  const state = {};
  const WEEK_NAMES = ['日', '一', '二', '三', '四', '五', '六'];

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

  // 顶部只展示可读日期，用户点击后展开小日历
  function displayLabel(moduleId, kind) {
    if (kind === 'week') {
      const dates = D.weekDates(getWeek(moduleId));
      const isCurrentWeek = dates.includes(today());
      return `${dates[0]} ~ ${dates[6]}（${isCurrentWeek ? '本周' : '其他周'}）`;
    }
    if (isAll(moduleId)) return '全部日期';
    const day = getDay(moduleId);
    const d = D.parseDateKey(day);
    if (!d) return String(day || '');
    return `${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日`;
  }

  function html(moduleId, kind, opts) {
    const options = opts || {};
    const all = isAll(moduleId);
    const value = kind === 'week' ? getWeek(moduleId) : (all ? today() : getDay(moduleId));
    return `<div class="date-nav" data-datenav="${moduleId}" data-kind="${kind}">
      <button type="button" class="date-trigger" data-nav-trigger title="点击选择日期">
        <span class="date-trigger-icon">▦</span>
        <span class="date-trigger-text">${displayLabel(moduleId, kind)}</span>
        <span class="date-trigger-caret">▾</span>
      </button>
      ${options.allowAll ? `<button type="button" class="btn small ${all ? 'btn-primary' : ''}" data-nav-all>全部</button>` : ''}
      <input type="hidden" class="date-nav-input" data-nav-date value="${value}" aria-label="当前日期">
      <div class="calendar-pop" data-nav-pop hidden></div>
    </div>`;
  }

  function calendarHtml(selectedKey) {
    const selected = D.parseDateKey(selectedKey) || new Date();
    const grid = D.calendarMonth(selected.getFullYear(), selected.getMonth() + 1);
    const cells = grid.cells.map(cell => {
      const classes = ['cal-cell'];
      if (!cell.inMonth) classes.push('cal-out');
      if (cell.key === selectedKey) classes.push('cal-selected');
      if (cell.key === today()) classes.push('cal-today');
      return `<button type="button" class="${classes.join(' ')}" data-cal-date="${cell.key}">${cell.day}</button>`;
    }).join('');
    return `<div class="cal-head">
        <button type="button" class="cal-arrow" data-cal-prev>‹</button>
        <span class="cal-title">${grid.year}年${grid.month}月</span>
        <button type="button" class="cal-arrow" data-cal-next>›</button>
      </div>
      <div class="cal-week">${['一', '二', '三', '四', '五', '六', '日'].map(w => `<span>${w}</span>`).join('')}</div>
      <div class="cal-grid">${cells}</div>
      <div class="cal-foot"><button type="button" class="btn small" data-cal-today>回到今天</button></div>`;
  }

  function bind(container, moduleId, kind, onChange) {
    const nav = container.querySelector(`[data-datenav="${moduleId}"]`);
    if (!nav) return;
    const pop = nav.querySelector('[data-nav-pop]');
    const hiddenInput = nav.querySelector('[data-nav-date]');
    const triggerText = nav.querySelector('.date-trigger-text');

    const currentValue = () => kind === 'week' ? getWeek(moduleId) : (isAll(moduleId) ? today() : getDay(moduleId));

    const refresh = () => {
      hiddenInput.value = currentValue();
      if (triggerText) triggerText.textContent = displayLabel(moduleId, kind);
    };

    const close = () => { pop.hidden = true; };

    const choose = (value) => {
      if (kind === 'week') setWeek(moduleId, value);
      else setDay(moduleId, value);
      refresh();
      close();
      onChange();
    };

    nav.querySelector('[data-nav-trigger]').addEventListener('click', (e) => {
      e.stopPropagation();
      if (!pop.hidden) { close(); return; }
      pop.innerHTML = calendarHtml(currentValue());
      pop.hidden = false;
    });

    pop.addEventListener('click', (e) => {
      e.stopPropagation();
      const dayBtn = e.target.closest('[data-cal-date]');
      if (dayBtn) { choose(dayBtn.getAttribute('data-cal-date')); return; }

      const arrow = e.target.closest('[data-cal-prev],[data-cal-next]');
      if (arrow) {
        const cur = D.parseDateKey(currentValue()) || new Date();
        const delta = arrow.hasAttribute('data-cal-prev') ? -1 : 1;
        const target = new Date(cur.getFullYear(), cur.getMonth() + delta, 1);
        pop.innerHTML = calendarHtml(D.dateKey(target));
        return;
      }

      if (e.target.closest('[data-cal-today]')) {
        choose(today());
      }
    });

    const allBtn = nav.querySelector('[data-nav-all]');
    if (allBtn) {
      allBtn.addEventListener('click', () => {
        setDay(moduleId, isAll(moduleId) ? today() : 'all');
        refresh();
        onChange();
      });
    }

    refresh();
  }

  return {
    today, getDay, setDay, getWeek, setWeek, isAll, initDay,
    html, bind, displayLabel, calendarHtml
  };
});
