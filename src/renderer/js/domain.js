(function (root, factory) {
  'use strict';
  const api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Domain = api;
})(typeof window !== 'undefined' ? window : globalThis, function () {
  'use strict';

  function dateKey(date) {
    const d = date instanceof Date ? date : new Date(date);
    const pad = n => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  }

  function monthDay(key) {
    if (!key) return '';
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(key));
    if (!m) return '';
    return `${Number(m[2])}月${Number(m[3])}日`;
  }

  function resolvePlanDay(existing, defaultDay, todayDate) {
    if (existing && existing.day) return Number(existing.day);
    if (defaultDay) return Number(defaultDay);
    if (!todayDate) return 1;
    const d = todayDate instanceof Date ? todayDate : new Date(todayDate);
    return d.getDay() === 0 ? 7 : d.getDay();
  }

  function weekDates(date) {
    const d = date instanceof Date ? new Date(date) : new Date(date);
    const day = d.getDay() === 0 ? 7 : d.getDay();
    const monday = new Date(d);
    monday.setDate(d.getDate() - day + 1);
    const result = [];
    for (let i = 0; i < 7; i++) {
      const cur = new Date(monday);
      cur.setDate(monday.getDate() + i);
      result.push(dateKey(cur));
    }
    return result;
  }

  function tasksForDay(state, day) {
    return (state && state.todayTasks || []).filter(t => t.date === day);
  }

  function greeting(date) {
    const h = (date instanceof Date ? date : new Date(date)).getHours();
    if (h < 6) return '夜深了';
    if (h < 11) return '早上好';
    if (h < 14) return '中午好';
    if (h < 18) return '下午好';
    return '晚上好';
  }

  function devDoing(state) {
    return ((state && state.dev && state.dev.tasks) || []).filter(t => t.status === 'doing').length;
  }

  function fitnessWeek(state, day) {
    const dates = weekDates(day);
    const plan = ((state && state.fitness && state.fitness.weeklyPlan) || []).filter(p => p && p.content);
    const sessions = (state && state.fitness && state.fitness.sessions) || [];
    const done = sessions.filter(s => dates.includes(s.date)).length;
    return { done, planned: plan.length };
  }

  function caloriesToday(state, day) {
    const meals = (state && state.diet && state.diet.meals) || [];
    return meals.filter(m => m.date === day).reduce((sum, m) => sum + (Number(m.calories) || 0), 0);
  }

  function pendingGames(state) {
    return ((state && state.games && state.games.list) || []).filter(g => g.status !== 'cleared').length;
  }

  function summaries(state, day) {
    return {
      devDoing: devDoing(state),
      fitness: fitnessWeek(state, day),
      calories: caloriesToday(state, day),
      pendingGames: pendingGames(state)
    };
  }

  function repeatOccurrences(task, from, to) {
    if (!task || !task.repeat || task.repeat === 'none') return [];
    const start = new Date(from);
    const end = new Date(to);
    const result = [];
    const cur = new Date(start);
    let guard = 0;
    while (cur <= end && guard < 366) {
      result.push(dateKey(cur));
      if (task.repeat === 'daily') cur.setDate(cur.getDate() + 1);
      else cur.setDate(cur.getDate() + 7);
      guard++;
    }
    return result;
  }

  return {
    dateKey, weekDates, monthDay, resolvePlanDay, tasksForDay, greeting, devDoing, fitnessWeek,
    caloriesToday, pendingGames, summaries, repeatOccurrences
  };
});
