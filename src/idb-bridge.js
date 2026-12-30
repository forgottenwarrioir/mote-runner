// IndexedDB-backed persistence bridge for Mote Runner.
// Hydrates localStorage from IndexedDB on load, migrates existing localStorage
// entries into IndexedDB, and mirrors subsequent localStorage writes so the
// existing game code keeps working while saves persist in IndexedDB.
(function () {
  const DB_NAME = 'mote-runner';
  const STORE = 'kv';
  const DB_VERSION = 1;

  function openDB() {
    return new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE);
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }

  async function readAll(db) {
    return new Promise((resolve) => {
      const tx = db.transaction(STORE, 'readonly');
      const store = tx.objectStore(STORE);
      const out = {};
      const cursorReq = store.openCursor();
      cursorReq.onsuccess = (e) => {
        const c = e.target.result;
        if (c) { out[c.key] = c.value; c.continue(); }
        else resolve(out);
      };
      cursorReq.onerror = () => resolve(out);
    });
  }

  async function put(db, key, value) {
    return new Promise((resolve) => {
      const tx = db.transaction(STORE, 'readwrite');
      tx.objectStore(STORE).put(value, key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
  }

  async function del(db, key) {
    return new Promise((resolve) => {
      const tx = db.transaction(STORE, 'readwrite');
      tx.objectStore(STORE).delete(key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
  }

  async function clearStore(db) {
    return new Promise((resolve) => {
      const tx = db.transaction(STORE, 'readwrite');
      tx.objectStore(STORE).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
  }

  (async function init() {
    if (!('indexedDB' in window)) return;
    let db;
    try { db = await openDB(); } catch (e) { return; }

    // 1. Hydrate localStorage from IndexedDB.
    const stored = await readAll(db);
    for (const k in stored) {
      try { if (localStorage.getItem(k) === null) localStorage.setItem(k, stored[k]); } catch (e) {}
    }

    // 2. Migrate any existing localStorage entries into IndexedDB (one-time).
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k !== null && !(k in stored)) {
          await put(db, k, localStorage.getItem(k));
        }
      }
    } catch (e) {}

    // 3. Mirror subsequent writes.
    const origSet = localStorage.setItem.bind(localStorage);
    const origRemove = localStorage.removeItem.bind(localStorage);
    const origClear = localStorage.clear.bind(localStorage);
    localStorage.setItem = function (k, v) {
      origSet(k, v);
      put(db, k, String(v));
    };
    localStorage.removeItem = function (k) {
      origRemove(k);
      del(db, k);
    };
    localStorage.clear = function () {
      origClear();
      clearStore(db);
    };

    window.__idbReady = true;
    // Now load the game.
    const s = document.createElement('script');
    s.type = 'module';
    s.src = './src/main.js';
    document.head.appendChild(s);
  })();
})();
EOF