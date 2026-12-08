(function (global) {
  'use strict';

  function pad(n) { return String(n).padStart(2, '0'); }

  function dateKey(date) {
    const d = date instanceof Date ? date : new Date(date);
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  }

  function weekdayKey(date) {
    const d = date instanceof Date ? date : new Date(date);
    return ['日', '一', '二', '三', '四', '五', '六'][d.getDay()];
  }

  function uid() {
    if (global.crypto && global.crypto.randomUUID) return global.crypto.randomUUID();
    return 'id-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10);
  }

  function escapeHtml(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function sumCalories(meals, day) {
    return (meals || [])
      .filter(m => !day || m.date === day)
      .reduce((total, m) => total + (Number(m.calories) || 0), 0);
  }

  function minutesBetween(start, end) {
    if (!start || !end) return 0;
    const diff = new Date(end).getTime() - new Date(start).getTime();
    if (!isFinite(diff) || diff <= 0) return 0;
    return Math.round(diff / 60000);
  }

  function pickRandom(items, exclude) {
    const list = (items || []).filter(x => x !== exclude);
    const pool = list.length ? list : (items || []);
    if (!pool.length) return null;
    return pool[Math.floor(Math.random() * pool.length)];
  }

  const Utils = { pad, dateKey, weekdayKey, uid, escapeHtml, sumCalories, minutesBetween, pickRandom };

  global.Utils = Utils;
  if (typeof module !== 'undefined' && module.exports) module.exports = Utils;
})(typeof window !== 'undefined' ? window : globalThis);
