(function (global) {
  'use strict';

  const D = global.Domain;
  const Nav = global.DateNav;
  const WEEK = ['一', '二', '三', '四', '五', '六', '日'];

  function openPlanForm(existing, defaultDay) {
    const p = existing || {};
    const selectedDay = D.resolvePlanDay(existing, defaultDay, new Date());
    const mask = document.createElement('div');
    mask.className = 'modal-mask';
    mask.innerHTML = `<div class="modal">
      <h2>${existing ? '编辑训练安排' : '设置训练安排'}</h2>
      <div class="field"><label>星期</label><select class="select" id="p-day">
        ${WEEK.map((w, i) => `<option value="${i + 1}" ${selectedDay === i + 1 ? 'selected' : ''}>周${w}</option>`).join('')}
      </select></div>
      <div class="field"><label>训练内容</label><input class="input" id="p-content" value="${global.Utils.escapeHtml(p.content || '')}" placeholder="上肢 / 下肢 / 有氧"></div>
      <div class="modal-actions">
        ${existing ? '<button class="btn btn-danger" data-del style="margin-right:auto">删除</button>' : ''}
        <button class="btn" data-cancel>取消</button>
        <button class="btn btn-primary" data-save>保存</button>
      </div>
    </div>`;
    document.body.appendChild(mask);
    mask.querySelector('[data-cancel]').addEventListener('click', () => mask.remove());
    if (existing) {
      mask.querySelector('[data-del]').addEventListener('click', async () => {
        await global.Store.commit(d => {
          d.fitness.weeklyPlan = d.fitness.weeklyPlan.filter(x => x.id !== existing.id);
        });
        mask.remove();
      });
    }
    mask.querySelector('[data-save]').addEventListener('click', async () => {
      const content = mask.querySelector('#p-content').value.trim();
      const day = Number(mask.querySelector('#p-day').value);
      if (!content) return;
      await global.Store.commit(d => {
        if (existing) {
          const t = d.fitness.weeklyPlan.find(x => x.id === existing.id);
          Object.assign(t, { day, content });
        } else {
          d.fitness.weeklyPlan.push({ id: global.Utils.uid(), day, content });
        }
      });
      mask.remove();
    });
  }

  function openSessionForm(existing) {
    const s = existing || { exercises: [] };
    const exercises = JSON.parse(JSON.stringify(s.exercises || []));
    const mask = document.createElement('div');
    mask.className = 'modal-mask';
    mask.innerHTML = `<div class="modal">
      <h2>${existing ? '编辑训练记录' : '记录一次训练'}</h2>
      <div class="field"><label>训练类型</label><select class="select" id="s-type">
        <option value="strength">力量训练</option>
        <option value="running">跑步</option>
        <option value="other">其他</option>
      </select></div>
      <div class="row">
        <div class="field"><label>日期</label><input class="input" type="date" id="s-date" value="${s.date || D.dateKey(new Date())}"></div>
        <div class="field"><label>训练名称</label><input class="input" id="s-name" value="${global.Utils.escapeHtml(s.name || '')}" placeholder="上肢 / 晨跑"></div>
      </div>
      <div id="strength-fields">
        <div class="field"><label>动作列表</label><div id="ex-list"></div>
          <button class="btn small" id="add-ex">+ 添加动作</button>
        </div>
      </div>
      <div id="running-fields" style="display:none">
        <div class="row">
          <div class="field"><label>距离（公里）</label><input class="input" id="s-distance" type="number" step="0.1" min="0" value="${s.distance || 0}"></div>
          <div class="field"><label>时长（分钟）</label><input class="input" id="s-duration" type="number" min="0" value="${s.duration || 0}"></div>
        </div>
      </div>
      <div class="modal-actions">
        <button class="btn" data-cancel>取消</button>
        <button class="btn btn-primary" data-save>保存</button>
      </div>
    </div>`;
    document.body.appendChild(mask);

    const typeSel = mask.querySelector('#s-type');
    typeSel.value = s.type || 'strength';
    function syncType() {
      const isRunning = typeSel.value === 'running';
      mask.querySelector('#strength-fields').style.display = isRunning ? 'none' : '';
      mask.querySelector('#running-fields').style.display = isRunning ? '' : 'none';
    }
    typeSel.addEventListener('change', syncType);
    syncType();

    const listEl = mask.querySelector('#ex-list');
    function renderExercises() {
      listEl.innerHTML = exercises.map((ex, i) => `<div class="row" data-ex="${i}" style="align-items:flex-end">
        <div class="field" style="flex:2"><label>动作</label><input class="input ex-name" value="${global.Utils.escapeHtml(ex.name || '')}"></div>
        <div class="field"><label>组</label><input class="input ex-sets" type="number" value="${ex.sets || 0}"></div>
        <div class="field"><label>次</label><input class="input ex-reps" type="number" value="${ex.reps || 0}"></div>
        <div class="field"><label>重量kg</label><input class="input ex-weight" type="number" value="${ex.weight || 0}"></div>
        <button class="btn small btn-danger" data-remove-ex="${i}" style="margin-bottom:12px">删</button>
      </div>`).join('');
      listEl.querySelectorAll('[data-remove-ex]').forEach(btn => {
        btn.addEventListener('click', () => {
          collectExercises();
          exercises.splice(Number(btn.dataset.removeEx), 1);
          renderExercises();
        });
      });
    }
    function collectExercises() {
      listEl.querySelectorAll('[data-ex]').forEach(row => {
        const i = Number(row.dataset.ex);
        exercises[i] = {
          name: row.querySelector('.ex-name').value.trim(),
          sets: Number(row.querySelector('.ex-sets').value) || 0,
          reps: Number(row.querySelector('.ex-reps').value) || 0,
          weight: Number(row.querySelector('.ex-weight').value) || 0
        };
      });
    }
    renderExercises();
    mask.querySelector('#add-ex').addEventListener('click', () => {
      collectExercises();
      exercises.push({ name: '', sets: 0, reps: 0, weight: 0 });
      renderExercises();
    });
    mask.querySelector('[data-cancel]').addEventListener('click', () => mask.remove());
    mask.querySelector('[data-save]').addEventListener('click', async () => {
      collectExercises();
      const type = typeSel.value;
      const isRunning = type === 'running';
      const payload = {
        date: mask.querySelector('#s-date').value,
        name: mask.querySelector('#s-name').value.trim(),
        type,
        distance: isRunning ? (Number(mask.querySelector('#s-distance').value) || 0) : 0,
        duration: isRunning ? (Number(mask.querySelector('#s-duration').value) || 0) : 0,
        exercises: isRunning ? [] : exercises.filter(e => e.name)
      };
      await global.Store.commit(d => {
        if (existing) {
          Object.assign(d.fitness.sessions.find(x => x.id === existing.id), payload);
        } else {
          d.fitness.sessions.push({ id: global.Utils.uid(), ...payload });
        }
      });
      mask.remove();
    });
  }

  function trend(state) {
    return D.fitnessTrends((state && state.fitness && state.fitness.sessions) || []);
  }

  function render(container, state) {
    const plan = state.fitness.weeklyPlan || [];
    const allSessions = state.fitness.sessions || [];
    const selectedWeek = Nav.getWeek('fitness');
    const dates = D.weekDates(selectedWeek);
    const sessions = allSessions.filter(s => dates.includes(s.date));
    const today = D.dateKey(new Date());
    const todayDow = dates.includes(today) ? (new Date().getDay() === 0 ? 7 : new Date().getDay()) : 0;
    const doneDates = sessions.map(s => s.date);

    const weekCells = WEEK.map((w, i) => {
      const dow = i + 1;
      const p = plan.find(x => Number(x.day) === dow);
      const done = dates[dow - 1] && doneDates.includes(dates[dow - 1]);
      return `<div class="week-cell ${p ? 'filled' : ''} ${done ? 'filled' : ''} ${dow === todayDow ? 'today' : ''}" data-plan-day="${dow}">
        <div>周${w}</div>
        <div class="small muted">${D.monthDay(dates[dow - 1])}</div>
        <div class="small" style="margin-top:4px">${p ? global.Utils.escapeHtml(p.content) : '休息'}</div>
        <div class="small" style="margin-top:4px">${done ? '已打卡' : ''}</div>
      </div>`;
    }).join('');

    const trendData = D.fitnessTrends(sessions);
    const trendParts = [];
    if (trendData.running.length) {
      const runMax = Math.max(0.1, ...trendData.running.map(p => p.distance));
      const runLast = trendData.running[trendData.running.length - 1].distance;
      trendParts.push(`<div style="margin-bottom:12px">
        <div class="small">跑步距离 · 最远 ${runMax} 公里</div>
        <div class="bar-track" style="margin-top:4px"><div class="bar-fill" style="width:${Math.round(runLast / runMax * 100)}%"></div></div>
      </div>`);
    }
    Object.keys(trendData.strength).forEach(name => {
      const points = trendData.strength[name];
      const max = Math.max(1, ...points.map(p => p.weight));
      trendParts.push(`<div style="margin-bottom:10px">
        <div class="small">${global.Utils.escapeHtml(name)} · 最高 ${max}kg</div>
        <div class="bar-track" style="margin-top:4px"><div class="bar-fill" style="width:${Math.round(points[points.length - 1].weight / max * 100)}%"></div></div>
      </div>`);
    });
    const trendHtml = trendParts.length
      ? trendParts.join('')
      : '<p class="empty">记录训练后这里显示重量与距离趋势。</p>';

    container.innerHTML = `
      ${Nav.html('fitness', 'week')}
      <div class="toolbar">
        <button class="btn" id="set-plan">设置周计划</button>
        <button class="btn btn-primary" id="add-session">+ 记录训练</button>
      </div>
      <div class="card">
        <h2>本周训练安排</h2>
        <div class="week-grid">${weekCells}</div>
      </div>
      <div class="row">
        <div class="card"><h2>训练记录</h2>
          ${sessions.length ? sessions.map(s => `<div class="list-item" data-session-id="${s.id}">
            <div><strong>${global.Utils.escapeHtml(s.name)}</strong> · ${s.date}
              <button class="btn small" data-session-edit style="float:right">编辑</button>
              <button class="btn small btn-danger" data-session-del style="float:right;margin-right:6px">删除</button></div>
            <div class="small muted">${global.Utils.escapeHtml(D.sessionSummary(s))}</div>
          </div>`).join('') : '<p class="empty">还没有训练记录。</p>'}
        </div>
        <div class="card"><h2>进步趋势</h2>${trendHtml}</div>
      </div>`;

    Nav.bind(container, 'fitness', 'week', () => global.App.renderPage());
    container.querySelector('#set-plan').addEventListener('click', () => openPlanForm());
    container.querySelector('#add-session').addEventListener('click', () => openSessionForm());
    container.querySelectorAll('[data-plan-day]').forEach(cell => {
      cell.addEventListener('click', () => {
        const dow = Number(cell.dataset.planDay);
        const existing = plan.find(p => Number(p.day) === dow);
        openPlanForm(existing, dow);
      });
    });
    container.querySelectorAll('[data-session-id]').forEach(row => {
      const id = row.dataset.sessionId;
      const session = sessions.find(s => s.id === id);
      row.querySelector('[data-session-edit]').addEventListener('click', () => openSessionForm(session));
      row.querySelector('[data-session-del]').addEventListener('click', () => {
        global.Store.commit(d => { d.fitness.sessions = d.fitness.sessions.filter(x => x.id !== id); });
      });
    });
  }

  global.Modules = global.Modules || {};
  global.Modules.fitness = { render, trend };
})(window);
