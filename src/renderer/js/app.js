(function (global) {
  'use strict';

  const { MODULES, findModule, isValidModule } = global.Registry;
  let current = 'dashboard';

  function applyTheme(theme) {
    document.body.classList.toggle('theme-dark', theme === 'dark');
  }

  async function setTheme(theme) {
    applyTheme(theme);
    await global.Store.commit(d => {
      d.preferences = d.preferences || {};
      d.preferences.theme = theme;
    });
  }

  function renderNav() {
    const nav = document.getElementById('nav');
    nav.innerHTML = MODULES
      .map(m => `<button class="nav-item ${m.id === current ? 'active' : ''}" data-id="${m.id}">${m.name}</button>`)
      .join('');
    nav.querySelectorAll('.nav-item').forEach(btn => {
      btn.addEventListener('click', () => navigate(btn.dataset.id));
    });
  }

  function renderPage() {
    const mod = findModule(current);
    const titleEl = document.getElementById('page-title');
    titleEl.textContent = mod.name;
    const container = document.getElementById('page');
    const moduleImpl = global.Modules && global.Modules[current];
    if (moduleImpl && typeof moduleImpl.renderTitle === 'function') {
      const control = moduleImpl.renderTitle(global.Store.getState());
      if (control) titleEl.appendChild(control);
    }
    if (moduleImpl && typeof moduleImpl.render === 'function') {
      moduleImpl.render(container, global.Store.getState());
    } else {
      container.innerHTML = `<div class="card"><h2>${mod.name}</h2><p class="muted">该模块尚未实现。</p></div>`;
    }
  }

  function navigate(id) {
    if (!isValidModule(id)) return false;
    current = id;
    renderNav();
    renderPage();
    return true;
  }

  async function boot() {
    document.getElementById('app').innerHTML = `
      <aside class="sidebar">
        <h1><img class="brand-logo" src="assets/pompompurin-cutout.png" alt="布丁狗">个人工作台</h1>
        <nav id="nav"></nav>
      </aside>
      <main class="content">
        <h2 class="page-title" id="page-title"></h2>
        <p class="page-sub" id="page-sub"></p>
        <div id="page"></div>
      </main>`;
    renderNav();
    try {
      const data = await global.api.readData();
      global.Store.setState(data);
      applyTheme(data.preferences && data.preferences.theme);
    } catch (err) {
      document.getElementById('page').innerHTML =
        `<div class="card"><h2>数据读取失败</h2><p class="muted">${global.Utils.escapeHtml(err.message)}</p></div>`;
      return;
    }
    global.Store.subscribe(() => renderPage());
    renderPage();
  }

  global.App = { MODULES, navigate, boot, renderPage, applyTheme, setTheme, getCurrent: () => current };
  document.addEventListener('DOMContentLoaded', boot);
})(window);
