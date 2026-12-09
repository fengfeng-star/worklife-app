(function (global) {
  'use strict';

  const D = global.Domain;
  const Nav = global.DateNav;

  function priorityTag(p) {
    if (p === 'high') return '<span class="tag tag-high">高</span>';
    if (p === 'mid') return '<span class="tag tag-mid">中</span>';
    return '<span class="tag tag-low">低</span>';
  }

  function renderTask(task) {
    const time = task.timeRange ? `<span class="small muted"> · ${global.Utils.escapeHtml(task.timeRange)}</span>` : '';
    return `<div class="list-item" data-task-id="${task.id}">
      <label style="display:flex;gap:8px;align-items:center;cursor:pointer">
        <input type="checkbox" data-toggle-task ${task.completed ? 'checked' : ''}>
        <span class="${task.completed ? 'done' : ''}" style="flex:1">${global.Utils.escapeHtml(task.title)}${time}</span>
        ${priorityTag(task.priority)}
      </label>
    </div>`;
  }

  function render(container, state) {
    const day = Nav.getDay('dashboard');
    const today = D.dateKey(new Date());
    const tasks = D.tasksForDay(state, day);
    const s = D.summaries(state, day);
    const notes = D.sortedNotes(state.quickNotes);

    container.innerHTML = `
      ${Nav.html('dashboard', 'day')}
      <p class="page-sub">${day === today ? D.greeting(new Date()) : '往日回顾'} · ${D.dateLabel(day)}</p>
      <div class="row">
        <div class="card">
          <h2>今日计划 <button class="btn small" data-goto="today" style="float:right">查看全部</button></h2>
          <div>${tasks.length ? tasks.map(renderTask).join('') : '<p class="empty">今天还没有安排，去添加一条吧。</p>'}</div>
        </div>
        <div class="card">
          <h2>快速备忘 <span class="small muted">共 ${notes.length} 条</span></h2>
          <input class="input" id="quick-note" placeholder="随手写点什么，回车保存…">
          <p class="small muted" style="margin-top:6px">备忘按时间统一记录，切换日期可查看当天计划与摘要。</p>
          <div class="note-list">
            ${notes.length ? notes.map(n => `<div class="note-item" data-note-id="${n.id}">
              <span class="note-text">${global.Utils.escapeHtml(n.text)}</span>
              <span class="note-time">${D.noteTime(n.createdAt)}</span>
              <button class="btn small btn-danger" data-note-del>删</button>
            </div>`).join('') : '<p class="empty">还没有备忘，随手写一条吧。</p>'}
          </div>
        </div>
      </div>
      <div class="stat-grid">
        <div class="stat" data-goto="fitness" style="cursor:pointer"><div class="label">健身计划</div><div class="value">${s.fitness.done} / ${s.fitness.planned}</div><div class="small muted">本周已完成</div></div>
        <div class="stat" data-goto="diet" style="cursor:pointer"><div class="label">饮食计划</div><div class="value">${s.calories}</div><div class="small muted">当日摄入千卡</div></div>
        <div class="stat" data-goto="finance" style="cursor:pointer"><div class="label">本月支出</div><div class="value">¥${s.finance.expense.toFixed(0)}</div><div class="small muted">记账 · 预算 ¥${s.finance.budget.toFixed(0)}</div></div>
        <div class="stat" data-goto="countdown" style="cursor:pointer"><div class="label">最近倒数日</div><div class="value">${s.nearestCountdown ? s.nearestCountdown.days : '—'}</div><div class="small muted">${s.nearestCountdown ? global.Utils.escapeHtml(s.nearestCountdown.name) : '点此添加'}</div></div>
      </div>`;

    Nav.bind(container, 'dashboard', 'day', () => global.App.renderPage());

    container.querySelectorAll('[data-goto]').forEach(el => {
      el.addEventListener('click', () => global.App.navigate(el.dataset.goto));
    });

    container.querySelectorAll('[data-toggle-task]').forEach(box => {
      box.addEventListener('change', async () => {
        const id = box.closest('[data-task-id]').dataset.taskId;
        await global.Store.commit(d => {
          const t = d.todayTasks.find(x => x.id === id);
          if (t) t.completed = box.checked;
        });
      });
    });

    const input = container.querySelector('#quick-note');
    input.addEventListener('keydown', async (e) => {
      if (e.key !== 'Enter') return;
      const text = input.value.trim();
      if (!text) return;
      await global.Store.commit(d => {
        d.quickNotes.push({ id: global.Utils.uid(), text, createdAt: new Date().toISOString() });
      });
      input.value = '';
    });

    container.querySelectorAll('[data-note-del]').forEach(btn => {
      btn.addEventListener('click', () => {
        const id = btn.closest('[data-note-id]').dataset.noteId;
        global.Store.commit(d => {
          d.quickNotes = (d.quickNotes || []).filter(n => n.id !== id);
        });
      });
    });

  }

  // 标题栏里的今日状态：只显示表情 + 下拉箭头，点击展开选择
  function renderTitle(state) {
    const day = Nav.getDay('dashboard');
    const mood = D.moodForDay(state, day);
    const current = D.MOOD_OPTIONS.find(o => o.id === mood);
    const wrap = document.createElement('span');
    wrap.className = 'mood-select';
    wrap.innerHTML = `
      <button type="button" class="mood-trigger" title="选择今日状态">
        <span class="mood-face">${current ? current.emoji : '🙂'}</span><span class="mood-caret">▾</span>
      </button>
      <div class="mood-pop" hidden>
        ${D.MOOD_OPTIONS.map(o => `<button type="button" class="mood-option ${mood === o.id ? 'active' : ''}" data-mood-option="${o.id}"><span class="mood-emoji">${o.emoji}</span><span>${o.label}</span></button>`).join('')}
      </div>`;
    const trigger = wrap.querySelector('.mood-trigger');
    const pop = wrap.querySelector('.mood-pop');
    trigger.addEventListener('click', () => { pop.hidden = !pop.hidden; });
    pop.querySelectorAll('[data-mood-option]').forEach(btn => {
      btn.addEventListener('click', async () => {
        const value = btn.dataset.moodOption;
        await global.Store.commit(d => {
          d.moods = d.moods || {};
          if (d.moods[day] === value) delete d.moods[day];
          else d.moods[day] = value;
        });
        pop.hidden = true;
      });
    });
    return wrap;
  }

  global.Modules = global.Modules || {};
  global.Modules.dashboard = { render, renderTitle };
})(window);
