(function (global) {
  'use strict';

  let state = null;
  let listeners = [];

  function getState() {
    return state;
  }

  function setState(next) {
    state = next;
    listeners.forEach(fn => fn(state));
  }

  function subscribe(fn) {
    listeners.push(fn);
    return function unsubscribe() {
      listeners = listeners.filter(x => x !== fn);
    };
  }

  async function commit(mutator) {
    const draft = JSON.parse(JSON.stringify(state || {}));
    const result = mutator(draft);
    if (result === false) return false;
    await global.api.writeData(draft);
    setState(draft);
    return true;
  }

  global.Store = { getState, setState, subscribe, commit };
})(window);
