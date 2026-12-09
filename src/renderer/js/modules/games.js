(function (global) {
  'use strict';

  const D = global.Domain;
  const Nav = global.DateNav;
  let lastPicked = null;
  const running = {};

  const STATUS = {
    notStarted: '未开始',
    playing: '进行中',
    cleared: '已通关'
  };

  function openGameForm(existing) {
    const g = existing || {};
    const mask = document.createElement('div');
    mask.className = 'modal-mask';
    mask.innerHTML = `<div class="modal">
      <h2>${existing ? '编辑游戏' : '添加游戏'}</h2>
      <div class="field"><label>名称</label><input class="input" id="g-name" value="${global.Utils.escapeHtml(g.name || '')}"></div>
      <div class="field"><label>状态</label><select class="select" id="g-status">
        ${Object.keys(STATUS).map(k => `<option value="${k}" ${g.status === k ? 'selected' : ''}>${STATUS[k]}</option>`).join('')}
      </select></div>
      <div class="field"><label>备注</label><input class="input" id="g-note" value="${global.Utils.escapeHtml(g.note || '')}"></div>
      <div class="modal-actions">
        <button class="btn" data-cancel>取消</button>
        <button class="btn btn-primary" data-save>保存</button>
      </div>
    </div>`;
    document.body.appendChild(mask);
    mask.querySelector('[data-cancel]').addEventListener('click', () => mask.remove());
    mask.querySelector('[data-save]').addEventListener('click', async () => {
      const name = mask.querySelector('#g-name').value.trim();
      if (!name) return;
      const fields = {
        name,
        status: mask.querySelector('#g-status').value,
        note: mask.querySelector('#g-note').value.trim()
      };
      await global.Store.commit(d => {
        if (existing) {
          Object.assign(d.games.list.find(x => x.id === existing.id), fields);
        } else {
          d.games.list.push({ id: global.Utils.uid(), createdAt: new Date().toISOString(), ...fields });
        }
      });
      mask.remove();
    });
  }

  function sessionDay(s) {
    return D.dateKey(new Date(s.start || s.date || Date.now()));
  }

  function weekMinutes(sessions, week) {
    const dates = D.weekDates(week || new Date());
    return (sessions || [])
      .filter(s => dates.includes(sessionDay(s)) && s.minutes)
      .reduce((sum, s) => sum + s.minutes, 0);
  }

  function render(container, state) {
    const list = state.games.list || [];
    const allSessions = state.games.sessions || [];
    const selectedWeek = Nav.getWeek('games');
    const weekDates = D.weekDates(selectedWeek);
    const sessions = allSessions.filter(s => weekDates.includes(sessionDay(s)));
    const pending = list.filter(g => g.status !== 'cleared');
    const picked = pending.length ? global.Utils.pickRandom(pending, lastPicked) : null;
    if (picked) lastPicked = picked.id;
    const total = weekMinutes(sessions, selectedWeek);
    const nameOf = id => (list.find(g => g.id === id) || {}).name || '已删除的游戏';

    container.innerHTML = `
      ${Nav.html('games', 'week')}
      <div class="toolbar"><button class="btn btn-primary" id="add-game">+ 添加游戏</button></div>
      <div class="card" style="background:var(--accent-soft)">
        <div class="row" style="align-items:center">
          <div><div class="small muted">今晚玩什么？</div>
            <div style="font-size:18px;font-weight:500;margin-top:4px">${picked ? global.Utils.escapeHtml(picked.name) : '还没有待玩的游戏'}</div></div>
          <button class="btn" id="reroll" style="max-width:100px">换一个</button>
        </div>
      </div>
      <div class="row">
        <div class="card"><h2>游戏清单</h2>
          ${list.length ? list.map(g => {
            const isRunning = !!running[g.id];
            return `<div class="list-item" data-game-id="${g.id}">
              <div><strong>${global.Utils.escapeHtml(g.name)}</strong> <span class="tag">${STATUS[g.status] || g.status}</span>
                <span style="float:right">
                  <button class="btn small" data-game-toggle ${isRunning ? 'data-stop="1"' : ''}>${isRunning ? '结束计时' : '开始计时'}</button>
                  <button class="btn small" data-game-edit>编辑</button>
                  <button class="btn small btn-danger" data-game-del>删除</button>
                </span></div>
              <div class="small muted">${global.Utils.escapeHtml(g.note || '')}${isRunning ? ' · 计时中…' : ''}</div>
            </div>`;
          }).join('') : '<p class="empty">清单是空的，添加一个游戏吧。</p>'}
        </div>
        <div class="card"><h2>游玩统计</h2>
          <div class="stat"><div class="label">本周合计</div><div class="value">${(total / 60).toFixed(1)}</div><div class="small muted">小时</div></div>
          <div style="margin-top:14px" class="small muted">共 ${sessions.length} 次游玩记录</div>
          ${sessions.length ? `<div style="margin-top:10px">${sessions.slice().sort((a, b) => sessionDay(a).localeCompare(sessionDay(b))).map(s => `<div class="list-item"><div class="small"><strong>${global.Utils.escapeHtml(nameOf(s.gameId))}</strong> · ${D.dateLabel(sessionDay(s))} · ${s.minutes || 0} 分钟</div></div>`).join('')}</div>` : '<p class="empty">这一周还没有游玩记录。</p>'}
        </div>
      </div>`;

    Nav.bind(container, 'games', 'week', () => global.App.renderPage());
    container.querySelector('#add-game').addEventListener('click', () => openGameForm());
    container.querySelector('#reroll').addEventListener('click', () => global.App.renderPage());

    container.querySelectorAll('[data-game-id]').forEach(row => {
      const id = row.dataset.gameId;
      const game = list.find(g => g.id === id);
      row.querySelector('[data-game-edit]').addEventListener('click', () => openGameForm(game));
      row.querySelector('[data-game-del]').addEventListener('click', () => {
        global.Store.commit(d => {
          d.games.list = d.games.list.filter(x => x.id !== id);
        });
      });
      row.querySelector('[data-game-toggle]').addEventListener('click', async e => {
        if (e.target.dataset.stop) {
          const start = running[id];
          delete running[id];
          const minutes = global.Utils.minutesBetween(start, new Date().toISOString());
          if (minutes > 0) {
            await global.Store.commit(d => {
              d.games.sessions.push({ id: global.Utils.uid(), gameId: id, start, end: new Date().toISOString(), minutes });
            });
          }
        } else {
          running[id] = new Date().toISOString();
        }
        global.App.renderPage();
      });
    });
  }

  global.Modules = global.Modules || {};
  global.Modules.games = { render, weekMinutes, STATUS };
})(window);
