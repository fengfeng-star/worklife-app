(function (global) {
  'use strict';

  const D = global.Domain;
  const DEFAULT_CATEGORIES = ['餐饮', '交通', '购物', '居住', '娱乐', '医疗', '其他'];
  const INCOME_CATEGORIES = ['工资', '奖金', '理财', '其他'];

  let currentMonth = null;

  function monthNow() {
    return D.dateKey(new Date()).slice(0, 7);
  }

  function getMonth() {
    return currentMonth || monthNow();
  }

  function esc(s) {
    return global.Utils.escapeHtml(String(s == null ? '' : s));
  }

  // 空数组（默认数据）也视为未配置，回退到内置分类，避免下拉为空
  function categoriesFor(state, type) {
    if (type === 'income') return INCOME_CATEGORIES;
    const custom = state && state.finance && state.finance.categories;
    return Array.isArray(custom) && custom.length > 0 ? custom : DEFAULT_CATEGORIES;
  }

  function openRecordForm(state, existing, defaultDate) {
    const r = existing || {};
    const type = r.type || 'expense';
    const cats = categoriesFor(state, type);
    const mask = document.createElement('div');
    mask.className = 'modal-mask';
    mask.innerHTML = `<div class="modal">
      <h2>${existing ? '编辑记录' : '记一笔'}</h2>
      <div class="row">
        <div class="field"><label>类型</label><select class="select" id="f-type">
          <option value="expense" ${type === 'expense' ? 'selected' : ''}>支出</option>
          <option value="income" ${type === 'income' ? 'selected' : ''}>收入</option>
        </select></div>
        <div class="field"><label>金额（元）</label><input class="input" type="number" step="0.01" id="f-amount" value="${r.amount || ''}" placeholder="0.00"></div>
      </div>
      <div class="row">
        <div class="field"><label>日期</label><input class="input" type="date" id="f-date" value="${r.date || defaultDate || D.dateKey(new Date())}"></div>
        <div class="field"><label>分类</label><select class="select" id="f-category">${cats.map(c => `<option value="${esc(c)}" ${r.category === c ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select></div>
      </div>
      <div class="field"><label>备注</label><input class="input" id="f-note" value="${esc(r.note)}" placeholder="买了什么"></div>
      <div class="modal-actions">
        <button class="btn" data-cancel>取消</button>
        <button class="btn btn-primary" data-save>保存</button>
      </div>
    </div>`;
    document.body.appendChild(mask);

    const typeSel = mask.querySelector('#f-type');
    const catSel = mask.querySelector('#f-category');
    typeSel.addEventListener('change', () => {
      const list = categoriesFor(state, typeSel.value);
      catSel.innerHTML = list.map(c => `<option value="${esc(c)}">${esc(c)}</option>`).join('');
    });
    mask.querySelector('[data-cancel]').addEventListener('click', () => mask.remove());
    mask.querySelector('[data-save]').addEventListener('click', async () => {
      const amount = Number(mask.querySelector('#f-amount').value);
      if (!amount || amount <= 0) { alert('请输入大于 0 的金额'); return; }
      const payload = {
        id: existing ? existing.id : global.Utils.uid(),
        type: typeSel.value,
        amount: Math.round(amount * 100) / 100,
        date: mask.querySelector('#f-date').value,
        category: catSel.value,
        note: mask.querySelector('#f-note').value.trim(),
        createdAt: existing ? existing.createdAt : new Date().toISOString()
      };
      await global.Store.commit(d => {
        d.finance.records = d.finance.records || [];
        if (existing) {
          const idx = d.finance.records.findIndex(x => x.id === existing.id);
          if (idx >= 0) d.finance.records[idx] = payload;
        } else {
          d.finance.records.push(payload);
        }
      });
      mask.remove();
    });
  }

  function openBudgetForm(state) {
    const month = getMonth();
    const current = (state.finance.budget || {})[month] || '';
    const mask = document.createElement('div');
    mask.className = 'modal-mask';
    mask.innerHTML = `<div class="modal">
      <h2>设置 ${month} 月预算</h2>
      <div class="field"><label>预算金额（元）</label><input class="input" type="number" step="0.01" id="b-amount" value="${current}" placeholder="例如 3000"></div>
      <div class="modal-actions">
        <button class="btn" data-cancel>取消</button>
        <button class="btn btn-primary" data-save>保存</button>
      </div>
    </div>`;
    document.body.appendChild(mask);
    mask.querySelector('[data-cancel]').addEventListener('click', () => mask.remove());
    mask.querySelector('[data-save]').addEventListener('click', async () => {
      const value = Number(mask.querySelector('#b-amount').value) || 0;
      await global.Store.commit(d => {
        d.finance.budget = d.finance.budget || {};
        d.finance.budget[month] = value;
      });
      mask.remove();
    });
  }

  function render(container, state) {
    const month = getMonth();
    const summary = D.financeSummary(state, month);
    const records = ((state.finance && state.finance.records) || [])
      .filter(r => D.monthKey(r && r.date) === month)
      .slice()
      .sort((a, b) => String(b.date).localeCompare(String(a.date)));

    const catEntries = Object.keys(summary.byCategory)
      .map(k => ({ name: k, value: summary.byCategory[k] }))
      .sort((a, b) => b.value - a.value);
    const catMax = Math.max(1, ...catEntries.map(c => c.value));

    container.innerHTML = `
      <div class="toolbar">
        <button class="btn small" data-month-prev>‹ 上月</button>
        <input class="input month-input" type="month" id="f-month" value="${month}" aria-label="选择月份">
        <button class="btn small" data-month-next>下月 ›</button>
        <button class="btn small" data-month-now>本月</button>
        <button class="btn" id="edit-budget" style="margin-left:auto">设置预算</button>
        <button class="btn btn-primary" id="add-record">+ 记一笔</button>
      </div>
      <div class="stat-grid">
        <div class="stat"><div class="label">收入</div><div class="value">¥${summary.income.toFixed(2)}</div></div>
        <div class="stat"><div class="label">支出</div><div class="value">¥${summary.expense.toFixed(2)}</div></div>
        <div class="stat"><div class="label">结余</div><div class="value">¥${summary.balance.toFixed(2)}</div></div>
        <div class="stat"><div class="label">预算使用</div><div class="value">${summary.budget > 0 ? summary.budgetUsed + '%' : '未设置'}</div>
          <div class="small muted">${summary.budget > 0 ? '预算 ¥' + summary.budget.toFixed(2) : '点右上角设置'}</div>
        </div>
      </div>
      <div class="row">
        <div class="card">
          <h2>支出分类占比</h2>
          ${catEntries.length ? catEntries.map(c => `
            <div style="margin-bottom:10px">
              <div class="small">${esc(c.name)} · ¥${c.value.toFixed(2)}</div>
              <div class="bar-track" style="margin-top:4px"><div class="bar-fill" style="width:${Math.round(c.value / catMax * 100)}%"></div></div>
            </div>`).join('') : '<p class="empty">本月还没有支出记录。</p>'}
        </div>
        <div class="card">
          <h2>收支流水 <span class="small muted">共 ${records.length} 笔</span></h2>
          ${records.length ? records.map(r => `
            <div class="list-item" data-record-id="${r.id}">
              <div style="display:flex;gap:8px;align-items:center;flex:1">
                <span class="tag ${r.type === 'income' ? 'tag-high' : 'tag-mid'}">${r.type === 'income' ? '收' : '支'}</span>
                <span style="flex:1">${esc(r.category)}${r.note ? ' · ' + esc(r.note) : ''}<div class="small muted">${esc(r.date)}</div></span>
                <span style="font-weight:700;color:${r.type === 'income' ? 'var(--accent-deep)' : 'var(--text)'}">${r.type === 'income' ? '+' : '-'}¥${Number(r.amount).toFixed(2)}</span>
              </div>
              <div style="margin-top:4px"><button class="btn small" data-record-edit>编辑</button> <button class="btn small btn-danger" data-record-del>删</button></div>
            </div>`).join('') : '<p class="empty">本月还没有记录，点“记一笔”开始。</p>'}
        </div>
      </div>`;

    const monthInput = container.querySelector('#f-month');
    const applyMonth = (value) => {
      if (!value) return;
      currentMonth = value;
      global.App.renderPage();
    };
    monthInput.addEventListener('change', () => applyMonth(monthInput.value));
    container.querySelector('[data-month-prev]').addEventListener('click', () => applyMonth(D.shiftDate(month + '-01', -30).slice(0, 7)));
    container.querySelector('[data-month-next]').addEventListener('click', () => applyMonth(D.shiftDate(month + '-01', 32).slice(0, 7)));
    container.querySelector('[data-month-now]').addEventListener('click', () => applyMonth(monthNow()));
    container.querySelector('#add-record').addEventListener('click', () => openRecordForm(state));
    container.querySelector('#edit-budget').addEventListener('click', () => openBudgetForm(state));

    container.querySelectorAll('[data-record-edit]').forEach(btn => {
      btn.addEventListener('click', () => {
        const id = btn.closest('[data-record-id]').dataset.recordId;
        const record = (state.finance.records || []).find(r => r.id === id);
        if (record) openRecordForm(state, record);
      });
    });
    container.querySelectorAll('[data-record-del]').forEach(btn => {
      btn.addEventListener('click', () => {
        const id = btn.closest('[data-record-id]').dataset.recordId;
        global.Store.commit(d => {
          d.finance.records = (d.finance.records || []).filter(r => r.id !== id);
        });
      });
    });
  }

  global.Modules = global.Modules || {};
  global.Modules.finance = { render, categoriesFor };
})(window);
