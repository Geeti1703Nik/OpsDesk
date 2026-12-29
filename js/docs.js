/**
 * Document storage for uploaded files (quotations, invoices).
 *
 * Files are kept in the browser's IndexedDB, not localStorage: localStorage
 * holds only ~5 MB of text in total, which a couple of PDFs would fill.
 * IndexedDB stores the file bytes as Blobs and is still browser-only,
 * so OpsDesk keeps working as a static site with no server.
 *
 * Purchase requests store only small metadata ({ id, name, type, size });
 * the bytes are fetched from here by id when someone views or downloads.
 */
(function (global) {
  'use strict';

  const DB_NAME = 'opsdesk-files';
  const STORE = 'files';
  const MAX_BYTES = 5 * 1024 * 1024; // 5 MB per file
  const MAX_FILES = 5;

  /** Allowed types, checked by MIME type, extension AND the file's first bytes. */
  const TYPES = {
    'application/pdf': { ext: ['pdf'], label: 'PDF', sig: (b) => ascii(b, 0, 4) === '%PDF' },
    'image/png': { ext: ['png'], label: 'PNG', sig: (b) => b[0] === 0x89 && ascii(b, 1, 4) === 'PNG' },
    'image/jpeg': { ext: ['jpg', 'jpeg'], label: 'JPG', sig: (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff },
    'image/webp': { ext: ['webp'], label: 'WEBP', sig: (b) => ascii(b, 0, 4) === 'RIFF' && ascii(b, 8, 12) === 'WEBP' },
  };
  const ACCEPT = '.pdf,.png,.jpg,.jpeg,.webp,application/pdf,image/png,image/jpeg,image/webp';

  function ascii(bytes, from, to) {
    return String.fromCharCode(...bytes.slice(from, to));
  }

  const extOf = (name) => (String(name).split('.').pop() || '').toLowerCase();

  function formatSize(n) {
    if (n < 1024) return n + ' B';
    if (n < 1024 * 1024) return (n / 1024).toFixed(0) + ' KB';
    return (n / 1024 / 1024).toFixed(1) + ' MB';
  }

  let dbPromise = null;
  function db() {
    if (!global.indexedDB) return Promise.reject(new Error('File storage is not available in this browser.'));
    if (!dbPromise) {
      dbPromise = new Promise((resolve, reject) => {
        const req = indexedDB.open(DB_NAME, 1);
        req.onupgradeneeded = () => req.result.createObjectStore(STORE, { keyPath: 'id' });
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => {
          dbPromise = null;
          reject(req.error || new Error('Could not open file storage.'));
        };
      });
    }
    return dbPromise;
  }

  async function tx(mode, fn) {
    const d = await db();
    return new Promise((resolve, reject) => {
      const t = d.transaction(STORE, mode);
      const result = fn(t.objectStore(STORE));
      t.oncomplete = () => resolve(result && 'result' in result ? result.result : undefined);
      t.onerror = () => reject(t.error);
      t.onabort = () => reject(t.error || new Error('File storage was blocked or is full.'));
    });
  }

  const Docs = {
    ACCEPT,
    MAX_BYTES,
    MAX_FILES,
    formatSize,
    isImage: (type) => String(type).startsWith('image/'),

    /**
     * Check files before saving. Returns an error message, or '' if all are OK.
     * Reads each file's first bytes so a renamed .exe can't pass as a .pdf.
     */
    async validate(files) {
      if (files.length > MAX_FILES) return `You can attach up to ${MAX_FILES} files.`;
      for (const f of files) {
        const t = TYPES[f.type];
        if (!t || !t.ext.includes(extOf(f.name)))
          return `"${f.name}" isn't supported. Upload a PDF or an image (PNG, JPG or WEBP).`;
        if (f.size === 0) return `"${f.name}" is empty.`;
        if (f.size > MAX_BYTES) return `"${f.name}" is ${formatSize(f.size)}. Files must be ${formatSize(MAX_BYTES)} or smaller.`;
        const head = new Uint8Array(await f.slice(0, 12).arrayBuffer());
        if (!t.sig(head)) return `"${f.name}" doesn't look like a real ${t.label} file.`;
      }
      return '';
    },

    /** Save files; returns their metadata. If any save fails, none are kept. */
    async saveAll(files, requestId) {
      const metas = files.map((f) => ({
        id: 'doc_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 9),
        name: String(f.name).slice(0, 150),
        type: f.type,
        size: f.size,
      }));
      await tx('readwrite', (s) => {
        metas.forEach((m, i) => s.put({ ...m, requestId, blob: files[i], createdAt: new Date().toISOString() }));
      });
      return metas;
    },

    /** The stored record { id, name, type, size, blob }, or null. */
    async get(id) {
      return (await tx('readonly', (s) => s.get(id))) || null;
    },

    async removeMany(ids) {
      if (!ids.length) return;
      await tx('readwrite', (s) => ids.forEach((id) => s.delete(id)));
    },

    async clear() {
      await tx('readwrite', (s) => s.clear());
    },
  };

  global.Docs = Docs;
})(window);
