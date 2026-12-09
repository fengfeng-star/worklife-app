(function (global) {
  'use strict';

  const D = global.Domain;
  const Nav = global.DateNav;
  let selectedDay = D.dateKey(new Date());

  function tag(p) {
    if (p === 'high') return '<span class="tag tag-high">高</span>';
    if (p === 'mid') return '<span class="tag tag-mid">中</span>';
    return '<span class="tag tag-low">低</span>';
  }

  function taskRow(t) {
    const module = t.module ? `<span class="small muted"> · ${global.Utils.escapeHtml(t.module)}</span>` : '';
    const time = t.timeRange ? `<span class="small muted"> · ${global.Utils.escapeHtml(t.timeRange)}</span>` : '';
    return `<div class="list-item" data-id="${t.id}">
      <div style="display:flex;gap:8px;align-items:center">
        <input type="checkbox" data-toggle ${t.completed ? 'checked' : ''}>
        <span style="flex:1" class="${t.completed ? 'done' : ''}">${global.Utils.escapeHtml(t.title)}${time}${module}</span>
        ${tag(t.priority)}
        <button class="btn small" data-edit>编辑</button>
        <button class="btn small btn-danger" data-del>删除</button>
      </div>
    </div>`;
  }

  function openForm(container, existing) {
    const t = existing || {};
    const mask = document.createElement('div');
    mask.className = 'modal-mask';
    mask.innerHTML = `<div class="modal">
      <h2>${existing ? '编辑任务' : '新增任务'}</h2>
      <div class="field"><label>标题</label><input class="input" id="f-title" value="${global.Utils.escapeHtml(t.title || '')}"></div>
      <div class="row">
        <div class="field"><label>日期</label><input class="input" type="date" id="f-date" value="${t.date || selectedDay}"></div>
        <div class="field"><label>时间段</label><input class="input" id="f-time" placeholder="09:00-11:00" value="${global.Utils.escapeHtml(t.timeRange || '')}"></div>
      </div>
      <div class="row">
        <div class="field"><label>优先级</label><select class="select" id="f-priority">
          <option value="low" ${t.priority === 'low' ? 'selected' : ''}>低</option>
          <option value="mid" ${t.priority === 'mid' ? 'selected' : ''}>中</option>
          <option value="high" ${t.priority === 'high' ? 'selected' : ''}>高</option>
        </select></div>
        <div class="field"><label>所属模块</label><select class="select" id="f-module">
          <option value="">无</option>
          ${global.App.MODULES.filter(m => m.id !== 'today' && m.id !== 'dashboard').map(m =>
            `<option value="${m.id}" ${t.module === m.id ? 'selected' : ''}>${m.name}</option>`).join('')}
        </select></div>
      </div>
      <div class="field"><label>重复</label><select class="select" id="f-repeat">
        <option value="none" ${!t.repeat || t.repeat === 'none' ? 'selected' : ''}>不重复</option>
        <option value="daily" ${t.repeat === 'daily' ? 'selected' : ''}>每天</option>
        <option value="weekly" ${t.repeat === 'weekly' ? 'selected' : ''}>每周</option>
      </select></div>
      <div class="modal-actions">
        <button class="btn" data-cancel>取消</button>
        <button class="btn btn-primary" data-save>保存</button>
      </div>
    </div>`;
    document.body.appendChild(mask);

    mask.querySelector('[data-cancel]').addEventListener('click', () => mask.remove());
    mask.querySelector('[data-save]').addEventListener('click', async () => {
      const title = mask.querySelector('#f-title').value.trim();
      if (!title) return;
      const fields = {
        title,
        date: mask.querySelector('#f-date').value || selectedDay,
        timeRange: mask.querySelector('#f-time').value.trim(),
        priority: mask.querySelector('#f-priority').value,
        module: mask.querySelector('#f-module').value,
        repeat: mask.querySelector('#f-repeat').value
      };
      await global.Store.commit(d => {
        if (existing) {
          const target = d.todayTasks.find(x => x.id === existing.id);
          Object.assign(target, fields);
        } else {
          d.todayTasks.push({ id: global.Utils.uid(), completed: false, createdAt: new Date().toISOString(), ...fields });
        }
      });
      mask.remove();
    });
  }

  function render(container, state) {
    selectedDay = Nav.getDay('today');
    const tasks = D.tasksForDay(state, selectedDay);
    const doneCount = tasks.filter(t => t.completed).length;

    container.innerHTML = `
      ${Nav.html('today', 'day')}
      <div class="toolbar">
        <button class="btn btn-primary" id="add-task">+ 添加任务</button>
        <span class="muted">${doneCount} / ${tasks.length} 已完成</span>
      </div>
      <div class="card">
        ${tasks.length ? tasks.map(taskRow).join('') : '<p class="empty">这一天还没有任务。</p>'}
      </div>`;

    Nav.bind(container, 'today', 'day', () => global.App.renderPage());
    container.querySelector('#add-task').addEventListener('click', () => openForm(container));

    container.querySelectorAll('[data-id]').forEach(row => {
      const id = row.dataset.id;
      const task = tasks.find(t => t.id === id);
      row.querySelector('[data-toggle]').addEventListener('change', e => {
        global.Store.commit(d => {
          const t = d.todayTasks.find(x => x.id === id);
          if (t) t.completed = e.target.checked;
        });
      });
      row.querySelector('[data-edit]').addEventListener('click', () => openForm(container, task));
      row.querySelector('[data-del]').addEventListener('click', () => {
        global.Store.commit(d => {
          d.todayTasks = d.todayTasks.filter(x => x.id !== id);
        });
      });
    });
  }

  global.Modules = global.Modules || {};
  global.Modules.today = { render };
})(window);
