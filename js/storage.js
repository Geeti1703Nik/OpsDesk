/**
 * OpsDesk storage layer.
 * All data lives in the browser's localStorage under a single versioned key,
 * so the app needs no backend and works as a static site (e.g. on Netlify).
 */
(function (global) {
  'use strict';

  const KEY = 'opsdesk:v1';
  const COLLECTIONS = ['purchaseRequests', 'vendors', 'inventory'];

  const DEFAULTS = {
    version: 1,
    createdAt: null,
    settings: {
      theme: 'light',
      companyName: 'SwiftSupply',
      department: 'Operations',
      currency: 'USD',
    },
    purchaseRequests: [],
    vendors: [],
    inventory: [],
  };

  const listeners = new Set();

  function clone(v) {
    return JSON.parse(JSON.stringify(v));
  }

  function load() {
    try {
      const raw = localStorage.getItem(KEY);
      if (!raw) return null;
      const data = JSON.parse(raw);
      // Merge with defaults so new fields added later are always present.
      return {
        ...clone(DEFAULTS),
        ...data,
        settings: { ...DEFAULTS.settings, ...(data.settings || {}) },
      };
    } catch (e) {
      console.warn('[OpsDesk] Could not read saved data, starting fresh.', e);
      return null;
    }
  }

  let state = load();
  if (!state) {
    state = clone(DEFAULTS);
    state.createdAt = new Date().toISOString();
    persist();
  }

  function persist() {
    try {
      localStorage.setItem(KEY, JSON.stringify(state));
    } catch (e) {
      console.error('[OpsDesk] Could not save data (storage full or blocked).', e);
    }
    listeners.forEach((fn) => fn(state));
  }

  function uid(prefix) {
    return (prefix || 'id') + '_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  }

  function assertCollection(name) {
    if (!COLLECTIONS.includes(name)) throw new Error('Unknown collection: ' + name);
  }

  const Store = {
    KEY,
    COLLECTIONS,

    /** Read-only snapshot of everything. */
    getState() {
      return clone(state);
    },

    // ---- Settings ----
    getSettings() {
      return { ...state.settings };
    },
    updateSettings(patch) {
      state.settings = { ...state.settings, ...patch };
      persist();
      return Store.getSettings();
    },

    // ---- Generic CRUD for collections ----
    list(collection) {
      assertCollection(collection);
      return clone(state[collection]);
    },
    get(collection, id) {
      assertCollection(collection);
      const item = state[collection].find((x) => x.id === id);
      return item ? clone(item) : null;
    },
    create(collection, data) {
      assertCollection(collection);
      const now = new Date().toISOString();
      const item = { id: uid(collection.slice(0, 2)), createdAt: now, updatedAt: now, ...data };
      state[collection].push(item);
      persist();
      return clone(item);
    },
    update(collection, id, patch) {
      assertCollection(collection);
      const i = state[collection].findIndex((x) => x.id === id);
      if (i === -1) return null;
      state[collection][i] = { ...state[collection][i], ...patch, id, updatedAt: new Date().toISOString() };
      persist();
      return clone(state[collection][i]);
    },
    remove(collection, id) {
      assertCollection(collection);
      const before = state[collection].length;
      state[collection] = state[collection].filter((x) => x.id !== id);
      if (state[collection].length !== before) persist();
      return state[collection].length !== before;
    },
    count(collection) {
      assertCollection(collection);
      return state[collection].length;
    },

    // ---- Backup / restore ----
    exportJSON() {
      return JSON.stringify(state, null, 2);
    },
    importJSON(text) {
      const data = JSON.parse(text);
      if (typeof data !== 'object' || !data) throw new Error('Invalid backup file');
      COLLECTIONS.forEach((c) => {
        if (data[c] && !Array.isArray(data[c])) throw new Error('Invalid data for ' + c);
      });
      state = {
        ...clone(DEFAULTS),
        ...data,
        settings: { ...DEFAULTS.settings, ...(data.settings || {}) },
      };
      persist();
    },
    reset() {
      const theme = state.settings.theme;
      state = clone(DEFAULTS);
      state.settings.theme = theme;
      state.createdAt = new Date().toISOString();
      persist();
    },

    /** Approximate bytes used by OpsDesk in localStorage. */
    sizeBytes() {
      const raw = localStorage.getItem(KEY) || '';
      return new Blob([raw]).size;
    },

    subscribe(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
  };

  // Keep multiple open tabs in sync.
  window.addEventListener('storage', (e) => {
    if (e.key !== KEY) return;
    const next = load();
    if (next) {
      state = next;
      listeners.forEach((fn) => fn(state));
    }
  });

  global.Store = Store;
})(window);
