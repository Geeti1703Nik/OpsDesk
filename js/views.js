/**
 * OpsDesk view registry. Each view has a title, a crumb and a render() that
 * returns HTML, plus an optional mount(root, app) to attach behaviour.
 *
 * Settings lives here; the other pages register themselves from their own
 * files (dashboard-view.js, requests-view.js, vendors-view.js,
 * inventory-view.js, reports-view.js).
 */
(function (global) {
  'use strict';

  const icon = {
    plus: '<svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>',
    doc: '<svg viewBox="0 0 24 24"><path d="M6 2h9l5 5v13a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2z"/><path d="M14 2v6h6M8 13h8M8 17h5"/></svg>',
    vendor: '<svg viewBox="0 0 24 24"><path d="M3 21h18M5 21V8l7-5 7 5v13"/><path d="M9 21v-6h6v6"/></svg>',
    box: '<svg viewBox="0 0 24 24"><path d="M21 8l-9-5-9 5v8l9 5 9-5z"/><path d="M3 8l9 5 9-5M12 13v8"/></svg>',
    alert: '<svg viewBox="0 0 24 24"><path d="M10.3 3.9L1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/><path d="M12 9v4M12 17h.01"/></svg>',
    chart: '<svg viewBox="0 0 24 24"><path d="M3 3v18h18"/><path d="M7 15l4-4 3 3 5-6"/></svg>',
    filter: '<svg viewBox="0 0 24 24"><path d="M3 5h18l-7 8v6l-4 2v-8z"/></svg>',
    download: '<svg viewBox="0 0 24 24"><path d="M12 3v12M7 10l5 5 5-5M5 21h14"/></svg>',
    upload: '<svg viewBox="0 0 24 24"><path d="M12 21V9M7 14l5-5 5 5M5 3h14"/></svg>',
    trash: '<svg viewBox="0 0 24 24"><path d="M3 6h18M8 6V4h8v2M6 6l1 15h10l1-15"/></svg>',
    spark: '<svg viewBox="0 0 24 24"><path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/><path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z"/></svg>',
    eye: '<svg viewBox="0 0 24 24"><path d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7S1 12 1 12z"/><circle cx="12" cy="12" r="3"/></svg>',
    eyeOff: '<svg viewBox="0 0 24 24"><path d="M17.9 17.9A10.4 10.4 0 0 1 12 19c-7 0-11-7-11-7a18.5 18.5 0 0 1 5.1-5.9M9.9 4.2A9.6 9.6 0 0 1 12 4c7 0 11 7 11 7a18.6 18.6 0 0 1-2.2 3.2M1 1l22 22"/><path d="M14.1 14.1a3 3 0 1 1-4.2-4.2"/></svg>',
    clock: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
  };

  const esc = (s) =>
    String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  function pageHeader(title, subtitle, actions = '') {
    return `
      <div class="page-head reveal">
        <div>
          <h2>${title}</h2>
          <p class="muted">${subtitle}</p>
        </div>
        <div class="page-actions">${actions}</div>
      </div>`;
  }

  /** Settings card for the user's own Gemini API key (stored only in this browser). */
  function aiCard(user) {
    const key = AI.getKey(user);
    return `
      <form class="card reveal ai-key-card" id="ai-key-form" style="--d:180ms" novalidate autocomplete="off">
        <div class="card-head">
          <h3><span class="ai-spark">${icon.spark}</span>AI Insights</h3>
          ${key ? `<span class="chip chip-ok">Key saved · ${esc(AI.maskKey(key))}</span>` : '<span class="chip">Not set up</span>'}
        </div>
        <p class="muted">Paste your Google Gemini API key to use <strong>Generate AI Insights</strong> on the Reports page (model: ${esc(AI.MODEL_LABEL)}).
          You can create a key in <a class="link" href="https://aistudio.google.com/app/apikey" target="_blank" rel="noopener noreferrer">Google AI Studio</a>.</p>
        <div class="form-field">
          <label for="ai-key">Gemini API key</label>
          <div class="input-wrap">
            <input id="ai-key" name="apiKey" type="password" spellcheck="false" autocapitalize="off" autocomplete="off"
                   placeholder="${key ? 'Paste a new key to replace the saved one' : 'Paste your API key'}" aria-describedby="ai-key-help" />
            <button type="button" class="pw-toggle" id="ai-key-show" aria-label="Show key">${icon.eye}</button>
          </div>
          <p class="field-error" data-error-for="apiKey" role="alert"></p>
          <p class="field-hint" id="ai-key-help">Saved only in this browser, for your account. It isn't part of the app's code or backups, and it is sent only to Google when you generate insights.</p>
        </div>
        <div class="form-actions wrap">
          <button class="btn btn-primary" type="submit" id="ai-save">Save key</button>
          ${key ? `<button class="btn btn-ghost" type="button" id="ai-test">Test key</button>
                   <button class="btn btn-danger" type="button" id="ai-remove">${icon.trash}<span>Remove key</span></button>` : ''}
        </div>
      </form>`;
  }

  function mountAiCard(root, app) {
    const form = root.querySelector('#ai-key-form');
    const input = form.querySelector('#ai-key');
    const errEl = form.querySelector('[data-error-for="apiKey"]');
    const user = Auth.current();
    const setError = (msg) => {
      errEl.textContent = msg;
      form.querySelector('.form-field').classList.toggle('invalid', !!msg);
      input.setAttribute('aria-invalid', msg ? 'true' : 'false');
    };
    input.addEventListener('input', () => setError(''));

    form.querySelector('#ai-key-show').addEventListener('click', (e) => {
      const show = input.type === 'password';
      input.type = show ? 'text' : 'password';
      e.currentTarget.innerHTML = show ? icon.eyeOff : icon.eye;
      e.currentTarget.setAttribute('aria-label', show ? 'Hide key' : 'Show key');
    });

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const err = AI.validateKey(input.value);
      if (err) {
        setError(err);
        input.focus();
        return;
      }
      AI.setKey(user, input.value);
      input.value = '';
      app.toast('Gemini API key saved in this browser', 'success');
      app.render();
    });

    const test = form.querySelector('#ai-test');
    if (test) {
      test.addEventListener('click', async () => {
        test.disabled = true;
        test.textContent = 'Testing…';
        try {
          await AI.testKey(AI.getKey(user));
          app.toast(`Key works: ${AI.MODEL_LABEL} is available`, 'success');
        } catch (err) {
          app.toast(err.message || 'Key test failed', 'error');
        } finally {
          test.disabled = false;
          test.textContent = 'Test key';
        }
      });
    }

    const remove = form.querySelector('#ai-remove');
    if (remove) {
      remove.addEventListener('click', () => {
        if (!confirm('Remove your Gemini API key from this browser? You can paste it again any time.')) return;
        AI.clearKey(user);
        app.toast('Gemini API key removed', 'success');
        app.render();
      });
    }
  }

  // ---------------------------------------------------------------- Views
  const views = {
    settings: {
      title: 'Settings',
      crumb: 'Insights',
      render() {
        const s = Store.getSettings();
        const user = Auth.current() || {};
        const counts = Store.COLLECTIONS.map((c) => Store.count(c));
        const kb = (Store.sizeBytes() / 1024).toFixed(1);
        const joined = user.createdAt
          ? new Date(user.createdAt).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' })
          : '';
        return (
          pageHeader('Settings', 'Manage your workspace preferences and locally stored data.') +
          `<section class="settings">
            <div class="card reveal" style="--d:0ms">
              <div class="card-head"><h3>Your account</h3><span class="role-pill" data-role="${esc((user.role || '').toLowerCase())}">${esc(user.role)}</span></div>
              <div class="account-row">
                <div class="avatar avatar-lg">${esc(Auth.initials(user.fullName))}</div>
                <div>
                  <strong>${esc(user.fullName)}</strong>
                  <p class="muted">${esc(user.email)}</p>
                  <p class="muted small">Member since ${esc(joined)}</p>
                </div>
              </div>
            </div>

            <form class="card reveal" id="profile-form" style="--d:60ms">
              <div class="card-head"><h3>Workspace</h3></div>
              <div class="form-grid">
                <label class="field"><span>Company</span><input name="companyName" value="${esc(s.companyName)}" maxlength="60" required /></label>
                <label class="field"><span>Department</span><input name="department" value="${esc(s.department)}" maxlength="60" required /></label>
                <label class="field"><span>Currency</span>
                  <select name="currency">
                    ${['USD', 'EUR', 'GBP', 'CAD', 'AUD', 'AED', 'INR']
                      .map((c) => `<option ${c === s.currency ? 'selected' : ''}>${c}</option>`)
                      .join('')}
                  </select>
                </label>
              </div>
              <div class="form-actions"><button class="btn btn-primary" type="submit">Save changes</button></div>
            </form>

            <div class="card reveal" style="--d:120ms">
              <div class="card-head"><h3>Appearance</h3></div>
              <div class="setting-row">
                <div><strong>Dark mode</strong><p class="muted">Easier on the eyes in low light.</p></div>
                <label class="switch"><input type="checkbox" id="dark-toggle" ${s.theme === 'dark' ? 'checked' : ''} /><span></span></label>
              </div>
            </div>

            ${aiCard(user)}

            <div class="card reveal" style="--d:240ms">
              <div class="card-head"><h3>Data &amp; storage</h3><span class="chip">${kb} KB used</span></div>
              <p class="muted">All OpsDesk data is stored only in this browser (localStorage). Clearing your browser data or switching devices will not carry it over, so export a backup regularly. Uploaded documents are stored separately in this browser and are not included in backups.</p>
              <div class="data-counts">
                <div><span>${counts[0]}</span>Purchase requests</div>
                <div><span>${counts[1]}</span>Vendors</div>
                <div><span>${counts[2]}</span>Inventory items</div>
              </div>
              <div class="form-actions wrap">
                <button class="btn btn-ghost" id="export-btn">${icon.download}<span>Export backup</span></button>
                <label class="btn btn-ghost">${icon.upload}<span>Import backup</span><input type="file" id="import-file" accept="application/json,.json" hidden /></label>
                <button class="btn btn-danger" id="reset-btn">${icon.trash}<span>Reset all data</span></button>
              </div>
            </div>
          </section>`
        );
      },
      mount(root, app) {
        mountAiCard(root, app);
        root.querySelector('#profile-form').addEventListener('submit', (e) => {
          e.preventDefault();
          const data = Object.fromEntries(new FormData(e.target).entries());
          Object.keys(data).forEach((k) => (data[k] = String(data[k]).trim()));
          Store.updateSettings(data);
          app.toast('Settings saved', 'success');
        });

        root.querySelector('#dark-toggle').addEventListener('change', (e) => {
          app.setTheme(e.target.checked ? 'dark' : 'light');
        });

        root.querySelector('#export-btn').addEventListener('click', () => {
          const blob = new Blob([Store.exportJSON()], { type: 'application/json' });
          const a = document.createElement('a');
          a.href = URL.createObjectURL(blob);
          a.download = `opsdesk-backup-${new Date().toISOString().slice(0, 10)}.json`;
          a.click();
          setTimeout(() => URL.revokeObjectURL(a.href), 1000);
          app.toast('Backup downloaded', 'success');
        });

        root.querySelector('#import-file').addEventListener('change', async (e) => {
          const file = e.target.files[0];
          if (!file) return;
          try {
            Store.importJSON(await file.text());
            app.applyTheme();
            app.toast('Backup restored', 'success');
            app.render();
          } catch (err) {
            app.toast('That file is not a valid OpsDesk backup', 'error');
          }
        });

        root.querySelector('#reset-btn').addEventListener('click', () => {
          if (!confirm('Delete all purchase requests, uploaded documents, vendors, inventory and workspace settings stored in this browser? User accounts are kept. This cannot be undone.')) return;
          Store.reset();
          Docs.clear().catch((err) => console.warn('[OpsDesk] Could not clear documents', err));
          app.toast('All data has been reset', 'success');
          app.render();
        });
      },
    },
  };

  global.OpsViews = views;
})(window);
