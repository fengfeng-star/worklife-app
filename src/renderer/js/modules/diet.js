(function (global) {
  'use strict';

  const D = global.Domain;
  const Nav = global.DateNav;
  const MEALS = [
    { key: 'breakfast', name: '早餐' },
    { key: 'lunch', name: '午餐' },
    { key: 'dinner', name: '晚餐' },
    { key: 'snack', name: '加餐' }
  ];

  function openMealForm(state, existing, defaultDay) {
    const m = existing || {};
    const templates = state.diet.foodTemplates || [];
    const mask = document.createElement('div');
    mask.className = 'modal-mask';
    mask.innerHTML = `<div class="modal">
      <h2>${existing ? '编辑餐食' : '记一餐'}</h2>
      <div class="row">
        <div class="field"><label>日期</label><input class="input" type="date" id="m-date" value="${m.date || defaultDay || D.dateKey(new Date())}"></div>
        <div class="field"><label>餐次</label><select class="select" id="m-type">
          ${MEALS.map(x => `<option value="${x.key}" ${m.type === x.key ? 'selected' : ''}>${x.name}</option>`).join('')}
        </select></div>
      </div>
      <div class="field"><label>食物</label><input class="input" id="m-food" value="${global.Utils.escapeHtml(m.food || '')}" placeholder="燕麦鸡蛋"></div>
      <div class="field"><label>热量（千卡）</label><input class="input" type="number" id="m-cal" value="${m.calories || 0}"></div>
      <div class="field"><label>备注</label><input class="input" id="m-note" value="${global.Utils.escapeHtml(m.note || '')}"></div>
      ${templates.length ? `<div class="field"><label>常用模板</label><div>
        ${templates.map(t => `<button class="btn small" data-template data-food="${global.Utils.escapeHtml(t.name)}" data-cal="${t.calories}" style="margin:0 6px 6px 0">${global.Utils.escapeHtml(t.name)} ${t.calories}</button>`).join('')}
      </div></div>` : ''}
      <label class="small"><input type="checkbox" id="m-save-template"> 存为常用模板</label>
      <div class="modal-actions">
        <button class="btn" data-cancel>取消</button>
        <button class="btn btn-primary" data-save>保存</button>
      </div>
    </div>`;
    document.body.appendChild(mask);
    mask.querySelectorAll('[data-template]').forEach(btn => {
      btn.addEventListener('click', () => {
        mask.querySelector('#m-food').value = btn.dataset.food;
        mask.querySelector('#m-cal').value = btn.dataset.cal;
      });
    });
    mask.querySelector('[data-cancel]').addEventListener('click', () => mask.remove());
    mask.querySelector('[data-save]').addEventListener('click', async () => {
      const food = mask.querySelector('#m-food').value.trim();
      if (!food) return;
      const payload = {
        date: mask.querySelector('#m-date').value,
        type: mask.querySelector('#m-type').value,
        food,
        calories: Number(mask.querySelector('#m-cal').value) || 0,
        note: mask.querySelector('#m-note').value.trim()
      };
      const saveTemplate = mask.querySelector('#m-save-template').checked;
      await global.Store.commit(d => {
        if (existing) {
          Object.assign(d.diet.meals.find(x => x.id === existing.id), payload);
        } else {
          d.diet.meals.push({ id: global.Utils.uid(), ...payload });
        }
        if (saveTemplate && !d.diet.foodTemplates.some(t => t.name === food)) {
          d.diet.foodTemplates.push({ id: global.Utils.uid(), name: food, calories: payload.calories });
        }
      });
      mask.remove();
    });
  }

  function render(container, state) {
    const day = Nav.getDay('diet');
    const today = D.dateKey(new Date());
    const goals = state.diet.goals || {};
    const calories = D.caloriesToday(state, day);
    const cups = (state.diet.water || {})[day] || 0;
    const meals = (state.diet.meals || []).filter(m => m.date === day);

    container.innerHTML = `
      ${Nav.html('diet', 'day')}
      <div class="toolbar">
        <button class="btn btn-primary" id="add-meal">+ 记一餐</button>
        <button class="btn" id="edit-goals">设置每日目标</button>
      </div>
      <div class="row">
        <div class="card">
          <div class="label small muted">${day === today ? '今日' : '当日'}摄入</div>
          <div style="font-size:24px;font-weight:500;margin:6px 0">${calories} <span class="small muted">/ ${goals.calories || 2000} 千卡</span></div>
          <div class="bar-track"><div class="bar-fill" style="width:${Math.min(100, Math.round(calories / (goals.calories || 2000) * 100))}%"></div></div>
        </div>
        <div class="card">
          <div class="label small muted">饮水</div>
          <div style="font-size:24px;font-weight:500;margin:6px 0">${cups} <span class="small muted">/ ${goals.water || 8} 杯</span></div>
          <div class="toolbar">
            <button class="btn" id="water-minus">- 一杯</button>
            <button class="btn btn-primary" id="water-plus">+ 一杯</button>
          </div>
        </div>
      </div>
      <div class="card">${day === today ? '<h2>今日餐食</h2>' : `<h2>${D.dateLabel(day)} 餐食</h2>`}
        ${meals.length ? meals.map(m => `<div class="list-item" data-meal-id="${m.id}">
          <div><strong>${MEALS.find(x => x.key === m.type) ? MEALS.find(x => x.key === m.type).name : m.type}</strong> · ${global.Utils.escapeHtml(m.food)}
            <span style="float:right">${m.calories} 千卡
              <button class="btn small" data-meal-edit style="margin-left:6px">编辑</button>
              <button class="btn small btn-danger" data-meal-del>删除</button></span></div>
        </div>`).join('') : `<p class="empty">${day === today ? '今天' : '这天'}还没有记录餐食。</p>`}
      </div>`;

    Nav.bind(container, 'diet', 'day', () => global.App.renderPage());
    container.querySelector('#add-meal').addEventListener('click', () => openMealForm(state, null, day));
    container.querySelector('#water-plus').addEventListener('click', () => {
      global.Store.commit(d => { d.diet.water[day] = (d.diet.water[day] || 0) + 1; });
    });
    container.querySelector('#water-minus').addEventListener('click', () => {
      global.Store.commit(d => { d.diet.water[day] = Math.max(0, (d.diet.water[day] || 0) - 1); });
    });
    container.querySelector('#edit-goals').addEventListener('click', () => {
      const mask = document.createElement('div');
      mask.className = 'modal-mask';
      mask.innerHTML = `<div class="modal"><h2>每日目标</h2>
        <div class="row">
          <div class="field"><label>热量（千卡）</label><input class="input" type="number" id="g-cal" value="${goals.calories || 2000}"></div>
          <div class="field"><label>饮水（杯）</label><input class="input" type="number" id="g-water" value="${goals.water || 8}"></div>
        </div>
        <div class="modal-actions"><button class="btn" data-cancel>取消</button><button class="btn btn-primary" data-save>保存</button></div>
      </div>`;
      document.body.appendChild(mask);
      mask.querySelector('[data-cancel]').addEventListener('click', () => mask.remove());
      mask.querySelector('[data-save]').addEventListener('click', async () => {
        await global.Store.commit(d => {
          d.diet.goals.calories = Number(mask.querySelector('#g-cal').value) || 2000;
          d.diet.goals.water = Number(mask.querySelector('#g-water').value) || 8;
        });
        mask.remove();
      });
    });
    container.querySelectorAll('[data-meal-id]').forEach(row => {
      const id = row.dataset.mealId;
      const meal = meals.find(m => m.id === id);
      row.querySelector('[data-meal-edit]').addEventListener('click', () => openMealForm(state, meal));
      row.querySelector('[data-meal-del]').addEventListener('click', () => {
        global.Store.commit(d => { d.diet.meals = d.diet.meals.filter(x => x.id !== id); });
      });
    });
  }

  global.Modules = global.Modules || {};
  global.Modules.diet = { render, MEALS };
})(window);
