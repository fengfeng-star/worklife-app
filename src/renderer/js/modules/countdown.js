(function (global) {
  'use strict';

  const D = global.Domain;

  function esc(s) {
    return global.Utils.escapeHtml(String(s == null ? '' : s));
  }

  function openForm(state, existing) {
    const c = existing || {};
    const mask = document.createElement('div');
    mask.className = 'modal-mask';
    mask.innerHTML = `<div class="modal">
      <h2>${existing ? '编辑倒数日' : '添加倒数日'}</h2>
      <div class="field"><label>名称</label><input class="input" id="c-name" value="${esc(c.name)}" placeholder="例如：生日、考试"></div>
      <div class="row">
        <div class="field"><label>日期</label><input class="input" type="date" id="c-date" value="${c.date || D.dateKey(new Date())}"></div>
        <div class="field"><label>年度重复</label><select class="select" id="c-yearly">
          <option value="0" ${!c.yearly ? 'selected' : ''}>不重复</option>
          <option value="1" ${c.yearly ? 'selected' : ''}>每年重复</option>
        </select></div>
      </div>
      <div class="field"><label>备注</label><input class="input" id="c-note" value="${esc(c.note)}" placeholder="可选"></div>
      <div class="modal-actions">
        <button class="btn" data-cancel>取消</button>
        <button class="btn btn-primary" data-save>保存</button>
      </div>
    </div>`;
    document.body.appendChild(mask);
    mask.querySelector('[data-cancel]').addEventListener('click', () => mask.remove());
    mask.querySelector('[data-save]').addEventListener('click', async () => {
      const name = mask.querySelector('#c-name').value.trim();
      const date = mask.querySelector('#c-date').value;
      if (!name) { alert('请输入名称'); return; }
      if (!date) { alert('请选择日期'); return; }
      const payload = {
        id: existing ? existing.id : global.Utils.uid(),
        name,
        date,
        yearly: mask.querySelector('#c-yearly').value === '1',
        note: mask.querySelector('#c-note').value.trim(),
        createdAt: existing ? existing.createdAt : new Date().toISOString()
      };
      await global.Store.commit(d => {
        d.countdowns = d.countdowns || [];
        if (existing) {
          const idx = d.countdowns.findIndex(x => x.id === existing.id);
          if (idx >= 0) d.countdowns[idx] = payload;
        } else {
          d.countdowns.push(payload);
        }
      });
      mask.remove();
    });
  }

  function render(container, state) {
    const list = D.countdownList(state, new Date());
    const upcoming = list.filter(c => c.days >= 0);
    const past = list.filter(c => c.days < 0);
    const nearest = upcoming.length ? upcoming[0] : null;

    container.innerHTML = `
      <div class="toolbar">
        <button class="btn btn-primary" id="add-countdown">+ 添加倒数日</button>
        <span class="muted">按临近程度排序，年度重复会自动滚动到下一年</span>
      </div>
      ${nearest ? `<div class="card hero-countdown">
        <div class="small muted">最近的一个</div>
        <div class="hero-name">${esc(nearest.name)}</div>
        <div class="hero-days">${nearest.days === 0 ? '就是今天' : nearest.days + ' 天'}</div>
        <div class="small muted">${esc(nearest.date)}${nearest.yearly ? ' · 每年重复' : ''}</div>
      </div>` : ''}
      <div class="row">
        <div class="card">
          <h2>即将到来 <span class="small muted">${upcoming.length}</span></h2>
          ${upcoming.length ? upcoming.map(c => `
            <div class="list-item" data-cd-id="${c.id}">
              <div style="display:flex;gap:10px;align-items:center;flex:1">
                <div class="cd-unit-group"><div class="cd-num">${c.days}</div><span class="cd-unit">天后</span></div>
                <div style="flex:1"><strong>${esc(c.name)}</strong>
                  <div class="small muted">${esc(c.date)}${c.yearly ? ' · 每年' : ''}${c.note ? ' · ' + esc(c.note) : ''}</div>
                </div>
              </div>
              <div style="margin-top:4px"><button class="btn small" data-cd-edit>编辑</button> <button class="btn small btn-danger" data-cd-del>删</button></div>
            </div>`).join('') : '<p class="empty">还没有未来的倒数日。</p>'}
        </div>
        <div class="card">
          <h2>已经过去 <span class="small muted">${past.length}</span></h2>
          ${past.length ? past.map(c => `
            <div class="list-item" data-cd-id="${c.id}">
              <div style="display:flex;gap:10px;align-items:center;flex:1">
                <div class="cd-unit-group"><div class="cd-num past">${Math.abs(c.days)}</div><span class="cd-unit">天前</span></div>
                <div style="flex:1"><strong>${esc(c.name)}</strong>
                  <div class="small muted">${esc(c.date)}${c.note ? ' · ' + esc(c.note) : ''}</div>
                </div>
              </div>
              <div style="margin-top:4px"><button class="btn small" data-cd-edit>编辑</button> <button class="btn small btn-danger" data-cd-del>删</button></div>
            </div>`).join('') : '<p class="empty">没有过去的记录。</p>'}
        </div>
      </div>`;

    container.querySelector('#add-countdown').addEventListener('click', () => openForm(state));
    container.querySelectorAll('[data-cd-edit]').forEach(btn => {
      btn.addEventListener('click', () => {
        const id = btn.closest('[data-cd-id]').dataset.cdId;
        const item = (state.countdowns || []).find(c => c.id === id);
        if (item) openForm(state, item);
      });
    });
    container.querySelectorAll('[data-cd-del]').forEach(btn => {
      btn.addEventListener('click', () => {
        const id = btn.closest('[data-cd-id]').dataset.cdId;
        global.Store.commit(d => {
          d.countdowns = (d.countdowns || []).filter(c => c.id !== id);
        });
      });
    });
  }

  global.Modules = global.Modules || {};
  global.Modules.countdown = { render };
})(window);
