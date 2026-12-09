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
    const nearest = countdownList(state, day)[0] || null;
    return {
      fitness: fitnessWeek(state, day),
      calories: caloriesToday(state, day),
      finance: financeSummary(state, monthKey(day)),
      nearestCountdown: nearest && nearest.days >= 0 ? nearest : null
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

  function sessionSummary(session) {
    if (!session) return '';
    if (session.type === 'running') {
      const bits = [];
      if (session.distance) bits.push(`${session.distance} 公里`);
      if (session.duration) bits.push(`${session.duration} 分钟`);
      return bits.join(' · ') || '跑步';
    }
    const ex = (session.exercises || [])
      .map(e => `${e.name} ${e.sets}×${e.reps}${e.weight ? '×' + e.weight + 'kg' : ''}`)
      .join(' / ');
    return ex || (session.type === 'other' ? '其他训练' : '');
  }

  function fitnessTrends(sessions) {
    const byExercise = {};
    const running = [];
    (sessions || []).forEach(s => {
      if (s.type === 'running') {
        running.push({ date: s.date, distance: Number(s.distance) || 0 });
      }
      (s.exercises || []).forEach(e => {
        if (!e.name) return;
        if (!byExercise[e.name]) byExercise[e.name] = [];
        byExercise[e.name].push({ date: s.date, weight: Number(e.weight) || 0, reps: Number(e.reps) || 0 });
      });
    });
    const byDate = (a, b) => String(a.date).localeCompare(String(b.date));
    Object.keys(byExercise).forEach(k => byExercise[k].sort(byDate));
    running.sort(byDate);
    return { strength: byExercise, running };
  }

  function parseDateKey(key) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(key || ''));
    if (!m) return null;
    return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  }

  function shiftDate(key, delta) {
    const d = parseDateKey(key);
    if (!d) return key;
    d.setDate(d.getDate() + delta);
    return dateKey(d);
  }

  function dateLabel(key) {
    const d = parseDateKey(key);
    if (!d) return String(key || '');
    const names = ['日', '一', '二', '三', '四', '五', '六'];
    return `${d.getMonth() + 1}月${d.getDate()}日 周${names[d.getDay()]}`;
  }

  function weekLabel(dates) {
    if (!dates || !dates.length) return '';
    return `${monthDay(dates[0])} - ${monthDay(dates[dates.length - 1])}`;
  }

  // 记账：按月统计收入、支出与分类占比
  function monthKey(key) {
    return String(key || '').slice(0, 7);
  }

  function financeSummary(state, month) {
    const records = ((state && state.finance && state.finance.records) || []);
    const inMonth = records.filter(r => monthKey(r && r.date) === month);
    const income = inMonth.filter(r => r.type === 'income').reduce((s, r) => s + (Number(r.amount) || 0), 0);
    const expense = inMonth.filter(r => r.type === 'expense').reduce((s, r) => s + (Number(r.amount) || 0), 0);
    const byCategory = {};
    inMonth.filter(r => r.type === 'expense').forEach(r => {
      const c = r.category || '未分类';
      byCategory[c] = (byCategory[c] || 0) + (Number(r.amount) || 0);
    });
    const budget = Number((state && state.finance && state.finance.budget && state.finance.budget[month]) || 0);
    return {
      income,
      expense,
      balance: income - expense,
      byCategory,
      budget,
      budgetUsed: budget > 0 ? Math.round(expense / budget * 100) : 0
    };
  }

  // 倒数日：计算距目标日的天数，支持年度重复
  function daysUntil(target, from, yearly) {
    const base = from instanceof Date ? from : (from ? new Date(from) : new Date());
    const todayNoon = new Date(base.getFullYear(), base.getMonth(), base.getDate(), 12, 0, 0);
    let targetDate = parseDateKey(target);
    if (!targetDate) return null;
    if (yearly) {
      targetDate = new Date(todayNoon.getFullYear(), targetDate.getMonth(), targetDate.getDate(), 12, 0, 0);
      if (targetDate < todayNoon) {
        targetDate = new Date(todayNoon.getFullYear() + 1, targetDate.getMonth(), targetDate.getDate(), 12, 0, 0);
      }
    } else {
      targetDate = new Date(targetDate.getFullYear(), targetDate.getMonth(), targetDate.getDate(), 12, 0, 0);
    }
    const diff = Math.round((targetDate - todayNoon) / 86400000);
    return diff;
  }

  function countdownList(state, from) {
    const items = ((state && state.countdowns) || []).slice();
    return items.map(item => ({ ...item, days: daysUntil(item.date, from, !!item.yearly) }))
      .filter(item => item.days !== null)
      .sort((a, b) => Math.abs(a.days) - Math.abs(b.days));
  }

  // 生成某年某月的日历网格（周一为第一天），便于点击弹出小日历选择日期
  function calendarMonth(year, month) {
    const y = Number(year);
    const m = Number(month);
    const first = new Date(y, m - 1, 1);
    const startDow = first.getDay() === 0 ? 6 : first.getDay() - 1;
    const daysInMonth = new Date(y, m, 0).getDate();
    const prevDays = new Date(y, m - 1, 0).getDate();
    const cells = [];
    for (let i = startDow - 1; i >= 0; i--) {
      const d = prevDays - i;
      cells.push({ key: dateKey(new Date(y, m - 2, d)), day: d, inMonth: false });
    }
    for (let d = 1; d <= daysInMonth; d++) {
      cells.push({ key: dateKey(new Date(y, m - 1, d)), day: d, inMonth: true });
    }
    while (cells.length % 7 !== 0) {
      const nextD = cells.length - (startDow + daysInMonth) + 1;
      cells.push({ key: dateKey(new Date(y, m, nextD)), day: nextD, inMonth: false });
    }
    return { year: y, month: m, cells };
  }

  // 首页“今日状态”：按日期保存的心情选项
  const MOOD_OPTIONS = [
    { id: 'happy', label: '开心', emoji: '😊' },
    { id: 'emo', label: 'emo', emoji: '🥲' },
    { id: 'think', label: '沉思', emoji: '🤔' },
    { id: 'calm', label: '平静', emoji: '😌' },
    { id: 'tired', label: '疲惫', emoji: '😴' },
    { id: 'excited', label: '兴奋', emoji: '🤩' }
  ];

  function moodForDay(state, day) {
    const moods = (state && state.moods) || {};
    const value = moods[day];
    return typeof value === 'string' ? value : '';
  }

  function createdOn(item, day) {
    if (day === 'all') return true;
    if (!item || !item.createdAt) return false;
    return dateKey(new Date(item.createdAt)) === day;
  }

  function sortedNotes(notes) {
    return (notes || []).slice().sort((a, b) => {
      const ta = a && a.createdAt ? new Date(a.createdAt).getTime() : 0;
      const tb = b && b.createdAt ? new Date(b.createdAt).getTime() : 0;
      return tb - ta;
    });
  }

  function noteTime(iso) {
    if (!iso) return '';
    const d = new Date(iso);
    if (isNaN(d.getTime())) return '';
    const pad = n => String(n).padStart(2, '0');
    return `${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
  }

  return {
    dateKey, weekDates, monthDay, resolvePlanDay, tasksForDay, greeting, devDoing, fitnessWeek,
    caloriesToday, pendingGames, summaries, repeatOccurrences, sessionSummary, fitnessTrends,
    sortedNotes, noteTime, parseDateKey, shiftDate, dateLabel, weekLabel, calendarMonth, createdOn,
    monthKey, financeSummary, daysUntil, countdownList,
    MOOD_OPTIONS, moodForDay
  };
});
