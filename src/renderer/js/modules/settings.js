(function (global) {
  'use strict';

  function render(container, state) {
    let dataPath = '读取中…';
    global.api.getDataPath().then(p => { dataPath = p; }).catch(() => {});

    container.innerHTML = `
      <div class="card">
        <h2>本地数据文件</h2>
        <div class="small muted">路径</div>
        <div id="data-path" style="font-family:Consolas,monospace;margin:6px 0 12px">${global.Utils.escapeHtml(dataPath)}</div>
        <button class="btn" id="open-folder">打开所在文件夹</button>
      </div>
      <div class="card">
        <h2>备份与恢复</h2>
        <div class="toolbar">
          <button class="btn" id="export">备份数据（导出副本）</button>
          <button class="btn" id="restore">恢复数据</button>
        </div>
        <p class="small muted">所有改动会即时写入本地文件，无需手动保存。建议定期导出副本。</p>
      </div>
      <div class="card">
        <h2>外观主题</h2>
        <div class="theme-switch">
          <button class="btn ${state.preferences && state.preferences.theme === 'dark' ? '' : 'active'}" id="theme-light">淡黄（浅色）</button>
          <button class="btn ${state.preferences && state.preferences.theme === 'dark' ? 'active' : ''}" id="theme-dark">深色模式</button>
        </div>
        <p class="small muted" style="margin-top:8px">选择会自动保存，重启应用后保持。</p>
      </div>
      <div class="card">
        <h2>每日目标</h2>
        <div class="row">
          <div class="field"><label>热量（千卡）</label><input class="input" type="number" id="goal-cal" value="${state.diet.goals.calories || 2000}"></div>
          <div class="field"><label>饮水（杯）</label><input class="input" type="number" id="goal-water" value="${state.diet.goals.water || 8}"></div>
          <div class="field"><label>游戏时长（分钟）</label><input class="input" type="number" id="goal-game" value="${state.diet.goals.gameMinutes || 300}"></div>
        </div>
        <button class="btn btn-primary" id="save-goals">保存目标</button>
      </div>
      <div class="card">
        <h2>危险操作</h2>
        <p class="small muted">清空后不可恢复，请先备份。</p>
        <button class="btn btn-danger" id="clear">清空数据</button>
      </div>`;

    global.api.getDataPath().then(p => {
      const el = container.querySelector('#data-path');
      if (el) el.textContent = p;
    }).catch(err => {
      const el = container.querySelector('#data-path');
      if (el) el.textContent = '读取失败：' + err.message;
    });

    const markActive = (theme) => {
      container.querySelector('#theme-light').classList.toggle('active', theme !== 'dark');
      container.querySelector('#theme-dark').classList.toggle('active', theme === 'dark');
    };
    container.querySelector('#theme-light').addEventListener('click', async () => {
      await global.App.setTheme('light');
      markActive('light');
    });
    container.querySelector('#theme-dark').addEventListener('click', async () => {
      await global.App.setTheme('dark');
      markActive('dark');
    });

    container.querySelector('#open-folder').addEventListener('click', () => global.api.openFolder());
    container.querySelector('#export').addEventListener('click', async () => {
      const result = await global.api.exportBackup();
      if (result && result.ok) alert('备份已保存到：' + result.filePath);
    });
    container.querySelector('#restore').addEventListener('click', async () => {
      const result = await global.api.restoreBackup();
      if (result && result.ok) {
        const data = await global.api.readData();
        global.Store.setState(data);
        alert('恢复完成。');
      }
    });
    container.querySelector('#save-goals').addEventListener('click', async () => {
      const cal = Number(container.querySelector('#goal-cal').value) || 2000;
      const water = Number(container.querySelector('#goal-water').value) || 8;
      const gameMinutes = Number(container.querySelector('#goal-game').value) || 300;
      await global.Store.commit(d => {
        d.diet.goals.calories = cal;
        d.diet.goals.water = water;
        d.diet.goals.gameMinutes = gameMinutes;
      });
      alert('目标已保存。');
    });
    container.querySelector('#clear').addEventListener('click', async () => {
      const result = await global.api.clearData();
      if (result && result.ok) {
        global.Store.setState(await global.api.readData());
        alert('数据已清空。');
      }
    });
  }

  global.Modules = global.Modules || {};
  global.Modules.settings = { render };
})(window);
