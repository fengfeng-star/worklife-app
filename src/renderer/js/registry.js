(function (root, factory) {
  'use strict';
  const api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Registry = api;
})(typeof window !== 'undefined' ? window : globalThis, function () {
  'use strict';

  const MODULES = [
    { id: 'dashboard', name: '首页总览' },
    { id: 'today', name: '今日计划' },
    { id: 'fitness', name: '健身计划' },
    { id: 'diet', name: '饮食计划' },
    { id: 'finance', name: '记账' },
    { id: 'countdown', name: '倒数日' },
    { id: 'settings', name: '数据与设置' }
  ];

  function findModule(id) {
    return MODULES.find(m => m.id === id) || null;
  }

  function isValidModule(id) {
    return MODULES.some(m => m.id === id);
  }

  return { MODULES, findModule, isValidModule };
});
