(function (global) {
  'use strict';

  const D = global.Domain;
  const Nav = global.DateNav;
  Nav.initDay('dev', 'all');
  const STATUSES = [
    { key: 'todo', name: '待办' },
    { key: 'doing', name: '进行中' },
    { key: 'done', name: '完成' }
  ];

  function card(t) {
    return `<div class="board-card" draggable="true" data-id="${t.id}" data-status="${t.status}">
      <div>${global.Utils.escapeHtml(t.title)}</div>
      <div class="small muted" style="margin-top:6px">${global.Utils.escapeHtml(t.description || '')}</div>
      <div style="margin-top:8px">
        <button class="btn small" data-edit>编辑</button>
        <button class="btn small btn-danger" data-del>删除</button>
      </div>
    </div>`;
  }

  function openTaskForm(container, existing) {
    const t = existing || {};
    const mask = document.createElement('div');
    mask.className = 'modal-mask';
    mask.innerHTML = `<div class="modal">
      <h2>${existing ? '编辑任务' : '新建任务'}</h2>
      <div class="field"><label>标题</label><input class="input" id="d-title" value="${global.Utils.escapeHtml(t.title || '')}"></div>
      <div class="field"><label>描述</label><textarea class="textarea" id="d-desc">${global.Utils.escapeHtml(t.description || '')}</textarea></div>
      <div class="field"><label>状态</label><select class="select" id="d-status">
        ${STATUSES.map(s => `<option value="${s.key}" ${t.status === s.key ? 'selected' : ''}>${s.name}</option>`).join('')}
      </select></div>
      <div class="modal-actions">
        <button class="btn" data-cancel>取消</button>
        <button class="btn btn-primary" data-save>保存</button>
      </div>
    </div>`;
    document.body.appendChild(mask);
    mask.querySelector('[data-cancel]').addEventListener('click', () => mask.remove());
    mask.querySelector('[data-save]').addEventListener('click', async () => {
      const title = mask.querySelector('#d-title').value.trim();
      if (!title) return;
      const fields = {
        title,
        description: mask.querySelector('#d-desc').value.trim(),
        status: mask.querySelector('#d-status').value
      };
      await global.Store.commit(d => {
        if (existing) {
          const target = d.dev.tasks.find(x => x.id === existing.id);
          Object.assign(target, fields);
        } else {
          d.dev.tasks.push({ id: global.Utils.uid(), createdAt: new Date().toISOString(), ...fields });
        }
      });
      mask.remove();
    });
  }

  function openNoteForm(container, existing) {
    const n = existing || {};
    const mask = document.createElement('div');
    mask.className = 'modal-mask';
    mask.innerHTML = `<div class="modal">
      <h2>${existing ? '编辑笔记' : '新增踩坑笔记'}</h2>
      <div class="field"><label>标题</label><input class="input" id="n-title" value="${global.Utils.escapeHtml(n.title || '')}"></div>
      <div class="field"><label>内容</label><textarea class="textarea" id="n-content" style="min-height:160px">${global.Utils.escapeHtml(n.content || '')}</textarea></div>
      <div class="modal-actions">
        <button class="btn" data-cancel>取消</button>
        <button class="btn btn-primary" data-save>保存</button>
      </div>
    </div>`;
    document.body.appendChild(mask);
    mask.querySelector('[data-cancel]').addEventListener('click', () => mask.remove());
    mask.querySelector('[data-save]').addEventListener('click', async () => {
      const title = mask.querySelector('#n-title').value.trim();
      if (!title) return;
      const fields = { title, content: mask.querySelector('#n-content').value };
      await global.Store.commit(d => {
        if (existing) {
          const target = d.dev.notes.find(x => x.id === existing.id);
          Object.assign(target, fields);
        } else {
          d.dev.notes.push({ id: global.Utils.uid(), createdAt: new Date().toISOString(), ...fields });
        }
      });
      mask.remove();
    });
  }

  function render(container, state) {
    const day = Nav.getDay('dev');
    const allTasks = state.dev.tasks || [];
    const allNotes = state.dev.notes || [];
    const tasks = allTasks.filter(t => D.createdOn(t, day));
    const notes = allNotes.filter(n => D.createdOn(n, day));
    const columns = STATUSES.map(s => {
      const list = tasks.filter(t => t.status === s.key);
      return `<div class="board-col" data-status="${s.key}">
        <h3>${s.name} ${list.length}</h3>
        ${list.map(card).join('') || '<p class="small muted">暂无任务</p>'}
      </div>`;
    }).join('');

    container.innerHTML = `
      ${Nav.html('dev', 'day', { allowAll: true })}
      <div class="toolbar">
        <button class="btn btn-primary" id="new-task">+ 新建任务</button>
        <span class="muted">${Nav.isAll('dev') ? '全部日期 · 共 ' + allTasks.length + ' 个任务' : D.dateLabel(day) + ' 创建'} · 拖动卡片可改变状态</span>
      </div>
      <div class="board">${columns}</div>
      <div class="card" style="margin-top:18px">
        <h2>踩坑笔记 <button class="btn small" id="new-note" style="float:right">+ 新增</button></h2>
        ${notes.length ? notes.map(n => `<div class="list-item" data-note-id="${n.id}">
          <div><strong>${global.Utils.escapeHtml(n.title)}</strong>
          <button class="btn small" data-note-edit style="float:right">编辑</button>
          <button class="btn small btn-danger" data-note-del style="float:right;margin-right:6px">删除</button></div>
          <div class="small muted">${global.Utils.escapeHtml(n.content.slice(0, 80))}</div>
        </div>`).join('') : '<p class="empty">还没有笔记。</p>'}
      </div>`;

    Nav.bind(container, 'dev', 'day', () => global.App.renderPage());
    container.querySelector('#new-task').addEventListener('click', () => openTaskForm(container));
    container.querySelector('#new-note').addEventListener('click', () => openNoteForm(container));

    container.querySelectorAll('.board-card').forEach(el => {
      const id = el.dataset.id;
      const task = tasks.find(t => t.id === id);
      el.addEventListener('dragstart', e => e.dataTransfer.setData('text/plain', id));
      el.querySelector('[data-edit]').addEventListener('click', () => openTaskForm(container, task));
      el.querySelector('[data-del]').addEventListener('click', () => {
        global.Store.commit(d => { d.dev.tasks = d.dev.tasks.filter(x => x.id !== id); });
      });
    });

    container.querySelectorAll('.board-col').forEach(col => {
      col.addEventListener('dragover', e => e.preventDefault());
      col.addEventListener('drop', e => {
        e.preventDefault();
        const id = e.dataTransfer.getData('text/plain');
        const status = col.dataset.status;
        if (id && status) {
          global.Store.commit(d => {
            const t = d.dev.tasks.find(x => x.id === id);
            if (t) t.status = status;
          });
        }
      });
    });

    container.querySelectorAll('[data-note-id]').forEach(row => {
      const id = row.dataset.noteId;
      const note = notes.find(n => n.id === id);
      row.querySelector('[data-note-edit]').addEventListener('click', () => openNoteForm(container, note));
      row.querySelector('[data-note-del]').addEventListener('click', () => {
        global.Store.commit(d => { d.dev.notes = d.dev.notes.filter(x => x.id !== id); });
      });
    });
  }

  global.Modules = global.Modules || {};
  global.Modules.dev = { render, STATUSES };
})(window);
