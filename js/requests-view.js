/**
 * Purchase Requests page: list with search and filters, "New request" form
 * with document upload, and a details drawer to view/download documents.
 *
 * Replaces the placeholder view registered in views.js.
 */
(function () {
  'use strict';

  const { esc } = UI;

  const icon = {
    plus: '<svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>',
    doc: '<svg viewBox="0 0 24 24"><path d="M6 2h9l5 5v13a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2z"/><path d="M14 2v6h6M8 13h8M8 17h5"/></svg>',
    image: '<svg viewBox="0 0 24 24"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="M21 15l-5-5L5 21"/></svg>',
    clip: '<svg viewBox="0 0 24 24"><path d="M21 11l-8.6 8.6a5 5 0 0 1-7-7L14 4a3.3 3.3 0 0 1 4.7 4.7l-8.6 8.6a1.7 1.7 0 0 1-2.4-2.4l8-8"/></svg>',
    upload: '<svg viewBox="0 0 24 24"><path d="M12 16V4M7 9l5-5 5 5"/><path d="M4 16v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3"/></svg>',
    download: '<svg viewBox="0 0 24 24"><path d="M12 3v12M7 10l5 5 5-5M5 21h14"/></svg>',
    eye: '<svg viewBox="0 0 24 24"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8S1 12 1 12z"/><circle cx="12" cy="12" r="3"/></svg>',
    x: '<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg>',
    search: '<svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3"/></svg>',
    alert: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 8v4M12 16h.01"/></svg>',
    check: '<svg viewBox="0 0 24 24"><path d="M5 13l4 4L19 7"/></svg>',
    chat: '<svg viewBox="0 0 24 24"><path d="M21 12a8 8 0 0 1-8 8H4l2-3.5A8 8 0 1 1 21 12z"/></svg>',
    send: '<svg viewBox="0 0 24 24"><path d="M21 3L10 14M21 3l-7 18-4-7-7-4z"/></svg>',
    print: '<svg viewBox="0 0 24 24"><path d="M6 9V3h12v6M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><path d="M6 14h12v7H6z"/></svg>',
  };

  // Filters survive moving between pages during this visit.
  const filters = { q: '', status: '', priority: '', from: '', to: '' };

  /** Local calendar date (YYYY-MM-DD) of an ISO timestamp, for date filtering. */
  function localDay(iso) {
    const d = new Date(iso);
    const p = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
  }

  function priorityBadge(p) {
    return `<span class="prio prio-${esc(String(p).toLowerCase())}">${esc(p)}</span>`;
  }

  function applyFilters(list) {
    const q = filters.q.trim().toLowerCase();
    return list.filter((r) => {
      if (filters.status && r.status !== filters.status) return false;
      if (filters.priority && r.priority !== filters.priority) return false;
      const day = localDay(r.createdAt);
      if (filters.from && day < filters.from) return false;
      if (filters.to && day > filters.to) return false;
      if (q && !Requests.matches(r, q)) return false;
      return true;
    });
  }

  const activeFilterCount = () => ['status', 'priority', 'from', 'to'].filter((k) => filters[k]).length + (filters.q.trim() ? 1 : 0);

  /** Comment count for a table row, highlighted while there is something new to read. */
  function commentChip(r) {
    const total = (r.comments || []).length;
    if (!total) return '';
    const unread = Requests.unreadComments(r, Auth.current());
    const label = `${total} comment${total === 1 ? '' : 's'}${unread ? `, ${unread} new` : ''}`;
    return `<span class="clip ${unread ? 'clip-new' : ''}" title="${label}" aria-label="${label}">${icon.chat}${unread ? `${unread} new` : total}</span>`;
  }

  // ------------------------------------------------------------ Table
  function rowsHTML(list, showRequester) {
    return list
      .map(
        (r, i) => `
        <tr data-id="${esc(r.id)}" tabindex="0" style="--i:${Math.min(i, 12)}" aria-label="Open ${esc(r.number)}: ${esc(r.itemName)}">
          <td><span class="pr-id">${esc(r.number)}</span></td>
          <td class="cell-main">
            <strong>${esc(r.itemName)}</strong>
            ${(r.documents || []).length ? `<span class="clip" title="${r.documents.length} document(s)">${icon.clip}${r.documents.length}</span>` : ''}
            ${commentChip(r)}
          </td>
          <td>${UI.badge(r.status)}</td>
          <td>${priorityBadge(r.priority)}</td>
          <td>${esc(r.vendor)}</td>
          <td class="num">${esc(r.quantity)}</td>
          <td class="num">${esc(UI.money(r.estimatedCost, r.currency))}</td>
          ${showRequester ? `<td>${esc(r.requesterName)}</td>` : ''}
          <td class="nowrap muted">${esc(UI.date(r.createdAt))}</td>
        </tr>`
      )
      .join('');
  }

  function tableHTML(user) {
    const all = Requests.visibleTo(user);
    if (!all.length) {
      return `
        <div class="card empty reveal">
          <div class="empty-icon">${icon.doc}</div>
          <h3>No purchase requests yet</h3>
          <p class="muted">${
            Requests.isManager(user)
              ? 'When your team raises a request it will show up here with its status, cost and documents.'
              : 'Raise your first request and attach the quotation or invoice. It will show up here with its status.'
          }</p>
          <button class="btn btn-primary" data-new-request style="margin-top:18px">${icon.plus}<span>New request</span></button>
        </div>`;
    }

    const list = applyFilters(all);
    const showRequester = Requests.isManager(user);
    const pending = all.filter((r) => r.status === 'pending').length;

    return `
      <div class="card table-card reveal" style="--d:120ms">
        <div class="table-meta">
          <span><strong>${list.length}</strong> of ${all.length} request${all.length === 1 ? '' : 's'}</span>
          <span class="muted">${pending} pending</span>
        </div>
        ${
          list.length
            ? `<div class="table-wrap">
                <table class="table">
                  <thead><tr>
                    <th>Request ID</th><th>Item</th><th>Status</th><th>Priority</th><th>Vendor</th>
                    <th class="num">Qty</th><th class="num">Est. cost</th>${showRequester ? '<th>Requested by</th>' : ''}<th>Date</th>
                  </tr></thead>
                  <tbody>${rowsHTML(list, showRequester)}</tbody>
                </table>
              </div>`
            : `<div class="empty empty-sm">
                <div class="empty-icon">${icon.search}</div>
                <p class="muted">No requests match these filters.</p>
                <button class="btn btn-ghost btn-sm" data-clear-filters style="margin-top:12px">Clear filters</button>
              </div>`
        }
      </div>`;
  }

  function toolbarHTML() {
    const opt = (v, label, cur) => `<option value="${esc(v)}" ${v === cur ? 'selected' : ''}>${esc(label)}</option>`;
    const n = activeFilterCount();
    return `
      <div class="filters card reveal" style="--d:60ms" role="search">
        <div class="search search-inline">
          ${icon.search}
          <input type="search" id="pr-q" placeholder="Search by ID, item, vendor or requester…" value="${esc(filters.q)}" aria-label="Search requests" />
        </div>
        <label class="filter"><span>Status</span>
          <select id="pr-status">${opt('', 'All', filters.status)}${Requests.STATUSES.map((s) => opt(s, UI.STATUS[s].label, filters.status)).join('')}</select>
        </label>
        <label class="filter"><span>Priority</span>
          <select id="pr-priority">${opt('', 'All', filters.priority)}${Requests.PRIORITIES.map((p) => opt(p, p, filters.priority)).join('')}</select>
        </label>
        <label class="filter"><span>From</span><input type="date" id="pr-from" value="${esc(filters.from)}" ${filters.to ? `max="${esc(filters.to)}"` : ''} /></label>
        <label class="filter"><span>To</span><input type="date" id="pr-to" value="${esc(filters.to)}" ${filters.from ? `min="${esc(filters.from)}"` : ''} /></label>
        <button class="btn btn-ghost btn-sm clear-btn" data-clear-filters ${n ? '' : 'hidden'}>${icon.x}<span>Clear (${n})</span></button>
      </div>`;
  }

  // ------------------------------------------------------------ New request form
  /** Vendor <select> built from the Vendors page. Expiring/expired contracts are flagged. */
  /** Searchable vendor field: saved vendors first, then the directory of famous companies. */
  function vendorPicker() {
    return `
      <div class="vpick">
        <input id="f-vendorId" type="text" role="combobox" autocomplete="off" maxlength="100" placeholder="Search or choose from ${Companies.count} famous companies"
          aria-autocomplete="list" aria-expanded="false" aria-controls="vpick-list" />
        <input type="hidden" name="vendorId" /><input type="hidden" name="company" />
        <div class="vpick-list" id="vpick-list" role="listbox" aria-label="Vendors" hidden></div>
      </div>`;
  }

  function mountVendorPicker(form) {
    const input = form.querySelector('#f-vendorId');
    const list = form.querySelector('#vpick-list');
    let options = [];
    let active = -1;

    const pick = (o) => {
      form.elements.vendorId.value = o && o.id ? o.id : '';
      form.elements.company.value = o && !o.id ? o.name : '';
      if (o) input.value = o.name;
    };
    const close = () => {
      list.hidden = true;
      input.setAttribute('aria-expanded', 'false');
      input.removeAttribute('aria-activedescendant');
    };
    const draw = (q) => {
      options = [];
      active = -1;
      input.removeAttribute('aria-activedescendant');
      const row = (o, sub) => {
        options.push(o);
        const n = options.length - 1;
        return `<div class="vpick-item" role="option" id="vpick-${n}" data-pick="${n}" aria-selected="false"><strong>${esc(o.name)}</strong><small>${esc(sub)}</small></div>`;
      };
      const group = (label, rows) => (rows.length ? `<div role="group" aria-label="${esc(label)}"><div class="vpick-head" aria-hidden="true">${esc(label)}</div>${rows.join('')}</div>` : '');

      const saved = Vendors.list().filter((v) => !q || Vendors.matches(v, q));
      const found = Companies.available({ q });
      let html = group(
        'Your vendors',
        saved.map((v) => {
          const st = Vendors.contractStatus(v).state;
          return row({ id: v.id, name: v.name }, v.category + (st === 'expired' ? ' · contract expired' : st === 'expiring' ? ' · contract ending soon' : ''));
        })
      );
      Companies.CATEGORIES.forEach((cat) => {
        html += group(`Famous companies: ${cat}`, found.filter((c) => c.category === cat).map((c) => row({ name: c.name }, Companies.place(c))));
      });
      list.innerHTML = html || `<p class="vpick-empty">No company matches “${esc(q)}”. You can add it on the <a href="#/vendors" data-close class="link">Vendors page</a>.</p>`;
      list.hidden = false;
      list.scrollTop = 0;
      input.setAttribute('aria-expanded', 'true');
    };
    const setActive = (n) => {
      if (!options.length) return;
      active = (n + options.length) % options.length;
      list.querySelectorAll('[data-pick]').forEach((el, i) => {
        el.classList.toggle('is-active', i === active);
        el.setAttribute('aria-selected', String(i === active));
        if (i === active) el.scrollIntoView({ block: 'nearest' });
      });
      input.setAttribute('aria-activedescendant', `vpick-${active}`);
    };
    const choose = (n) => {
      if (!options[n]) return;
      pick(options[n]);
      close();
      input.dispatchEvent(new Event('change', { bubbles: true }));
      const wrap = input.closest('[data-field]');
      wrap.classList.remove('invalid');
      wrap.querySelector('.field-error').textContent = '';
    };

    input.addEventListener('input', () => {
      pick(null);
      draw(input.value.trim());
    });
    // Opening the list again shows everything, so a choice is easy to change.
    input.addEventListener('click', () => list.hidden && draw(''));
    input.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        if (list.hidden) draw('');
        setActive(e.key === 'ArrowDown' ? active + 1 : active < 0 ? -1 : active - 1);
      } else if (e.key === 'Enter' && !list.hidden) {
        e.preventDefault();
        choose(active < 0 ? 0 : active);
      } else if (e.key === 'Escape' && !list.hidden) {
        e.preventDefault();
        e.stopPropagation(); // close the list, not the whole form
        close();
      }
    });
    list.addEventListener('mousedown', (e) => e.preventDefault()); // keep focus in the field
    list.addEventListener('click', (e) => {
      const el = e.target.closest('[data-pick]');
      if (el) choose(Number(el.dataset.pick));
    });
    input.addEventListener('blur', () => {
      // A full name typed by hand counts as choosing it.
      if (!form.elements.vendorId.value && !form.elements.company.value) {
        const typed = input.value.trim().toLowerCase();
        const exact = typed && options.find((o) => o.name.toLowerCase() === typed);
        if (exact) pick(exact);
      }
      close();
    });
  }

  function field(name, label, control, hint = '') {
    return `
      <div class="form-field" data-field="${name}">
        <label for="f-${name}">${label}</label>
        ${control}
        ${hint ? `<p class="field-hint">${hint}</p>` : ''}
        <p class="field-error" role="alert"></p>
      </div>`;
  }

  /**
   * Open the "New purchase request" form. `prefill` (optional) can set
   * itemName, quantity, priority, reason, inventoryItemId and a `source` note
   * shown at the top, e.g. when raised from a low-stock inventory item.
   */
  function openCreateForm(app, rerender, prefill = {}) {
    const user = Auth.current();
    const currency = Store.getSettings().currency;
    const pre = (k) => esc(prefill[k] ?? '');
    const prefilled = !!prefill.itemName;
    const priority = Requests.PRIORITIES.includes(prefill.priority) ? prefill.priority : 'Medium';
    let files = [];

    const body = `
      <form id="pr-form" novalidate>
        ${prefill.source ? `<div class="prefill-note">${icon.check}<span>${esc(prefill.source)}</span></div>` : ''}
        <div class="form-alert" role="alert" hidden>${icon.alert}<span></span></div>
        ${prefill.inventoryItemId ? `<input type="hidden" name="inventoryItemId" value="${pre('inventoryItemId')}" />` : ''}
        ${field('itemName', 'Item name', `<input id="f-itemName" name="itemName" maxlength="120" value="${pre('itemName')}" placeholder="e.g. Corrugated shipping boxes (large)" ${prefilled ? '' : 'autofocus'} />`)}
        <div class="form-row">
          ${field('quantity', 'Quantity', `<input id="f-quantity" name="quantity" type="number" min="1" step="1" inputmode="numeric" value="${pre('quantity')}" placeholder="0" />`, prefill.quantityHint ? esc(prefill.quantityHint) : '')}
          ${field('estimatedCost', `Estimated cost (${esc(currency)})`, `<input id="f-estimatedCost" name="estimatedCost" type="number" min="0.01" step="0.01" inputmode="decimal" placeholder="0.00" ${prefilled ? 'autofocus' : ''} />`, 'Total for all units')}
        </div>
        ${field('vendorId', 'Vendor', vendorPicker())}
        <div class="form-field" data-field="priority">
          <span class="label" id="prio-label">Priority</span>
          <div class="segmented" role="radiogroup" aria-labelledby="prio-label">
            ${Requests.PRIORITIES.map(
              (p) => `<label class="seg seg-${p.toLowerCase()}"><input type="radio" name="priority" value="${p}" ${p === priority ? 'checked' : ''} /><span>${p}</span></label>`
            ).join('')}
          </div>
          <p class="field-error" role="alert"></p>
        </div>
        ${field('reason', 'Reason', `<textarea id="f-reason" name="reason" rows="3" maxlength="1000" placeholder="Why is this purchase needed?">${pre('reason')}</textarea>`)}
        <div class="form-field" data-field="documents">
          <span class="label">Documents <span class="muted">(optional)</span></span>
          <label class="dropzone" id="dropzone">
            <input type="file" id="f-documents" accept="${Docs.ACCEPT}" multiple />
            <span class="dz-icon">${icon.upload}</span>
            <span><strong>Click to upload</strong> or drag files here</span>
            <small class="muted">Quotation or invoice: PDF, PNG, JPG or WEBP, up to ${Docs.formatSize(Docs.MAX_BYTES)} each, max ${Docs.MAX_FILES} files</small>
          </label>
          <ul class="file-list" id="file-list"></ul>
          <p class="field-error" role="alert"></p>
        </div>
      </form>`;

    const footer = `
      <button class="btn btn-ghost" data-close type="button">Cancel</button>
      <button class="btn btn-primary" type="submit" form="pr-form" id="pr-submit"><span class="spinner"></span><span>Submit request</span></button>`;

    UI.modal({
      title: 'New purchase request',
      body,
      footer,
      size: 'md',
      onMount(el, close) {
        const form = el.querySelector('#pr-form');
        const input = el.querySelector('#f-documents');
        const listEl = el.querySelector('#file-list');
        const dz = el.querySelector('#dropzone');
        const alertBox = el.querySelector('.form-alert');
        const docField = el.querySelector('[data-field="documents"]');
        UI.clearFieldErrorOnInput(form);
        mountVendorPicker(form);

        const setDocError = (msg) => {
          docField.classList.toggle('invalid', !!msg);
          docField.querySelector('.field-error').textContent = msg;
        };

        const drawFiles = () => {
          listEl.innerHTML = files
            .map(
              (f, i) => `
              <li class="file-item">
                <span class="file-icon ${Docs.isImage(f.type) ? 'is-img' : ''}">${Docs.isImage(f.type) ? icon.image : icon.doc}</span>
                <span class="file-name" title="${esc(f.name)}">${esc(f.name)}</span>
                <span class="muted small">${Docs.formatSize(f.size)}</span>
                <button type="button" class="icon-btn icon-btn-sm" data-remove="${i}" aria-label="Remove ${esc(f.name)}">${icon.x}</button>
              </li>`
            )
            .join('');
        };

        const addFiles = async (incoming) => {
          const next = [...files];
          for (const f of incoming) {
            if (!next.some((x) => x.name === f.name && x.size === f.size)) next.push(f);
          }
          const msg = await Docs.validate(next);
          if (msg) {
            setDocError(msg);
          } else {
            setDocError('');
            files = next;
            drawFiles();
          }
        };

        input.addEventListener('change', () => {
          addFiles([...input.files]);
          input.value = ''; // allow picking the same file again after removing it
        });
        listEl.addEventListener('click', (e) => {
          const b = e.target.closest('[data-remove]');
          if (!b) return;
          files.splice(Number(b.dataset.remove), 1);
          setDocError('');
          drawFiles();
        });
        ['dragenter', 'dragover'].forEach((t) =>
          dz.addEventListener(t, (e) => {
            e.preventDefault();
            dz.classList.add('drag');
          })
        );
        ['dragleave', 'drop'].forEach((t) => dz.addEventListener(t, () => dz.classList.remove('drag')));
        dz.addEventListener('drop', (e) => {
          e.preventDefault();
          addFiles([...e.dataTransfer.files]);
        });

        form.addEventListener('submit', async (e) => {
          e.preventDefault();
          const btn = el.querySelector('#pr-submit');
          if (btn.disabled) return;
          alertBox.hidden = true;
          btn.disabled = true;
          btn.classList.add('loading');
          try {
            const data = Object.fromEntries(new FormData(form).entries());
            const r = await Requests.create(data, user, files);
            close();
            app.toast(`${r.number} submitted. Status: Pending`, 'success');
            rerender();
            app.updateBadges();
          } catch (err) {
            const errors = err.errors || { _form: 'Something went wrong. Please try again.' };
            if (!err.errors) console.error(err);
            UI.showFieldErrors(form, errors);
            if (errors._form) {
              alertBox.querySelector('span').textContent = errors._form;
              alertBox.hidden = false;
            }
            el.querySelector('.modal').classList.remove('shake');
            void el.offsetWidth;
            el.querySelector('.modal').classList.add('shake');
          } finally {
            btn.disabled = false;
            btn.classList.remove('loading');
          }
        });
      },
    });
  }

  // ------------------------------------------------------------ Details drawer
  const ACTIONS = { submitted: 'Submitted', approved: 'Approved', rejected: 'Rejected' };

  /** Banner at the top of the drawer: the decision, or what this manager can/can't do. */
  function decisionBanner(r, user) {
    if (r.status === 'approved') {
      return `<div class="decision decision-approved">${icon.check}<div><strong>Approved by ${esc(r.decidedByName || "a manager")}</strong><small>${r.decidedAt ? esc(UI.dateTime(r.decidedAt)) : ""}</small></div></div>`;
    }
    if (r.status === 'rejected') {
      return `<div class="decision decision-rejected">${icon.x}<div><strong>Rejected by ${esc(r.decidedByName || "a manager")}</strong><small>${r.decidedAt ? esc(UI.dateTime(r.decidedAt)) : ""}</small></div></div>`;
    }
    if (Requests.isManager(user)) {
      const blocker = Requests.decisionBlocker(r, user);
      return blocker
        ? `<div class="decision decision-info">${icon.alert}<div><strong>You can't decide on this request</strong><small>${esc(blocker)}</small></div></div>`
        : `<div class="decision decision-pending">${icon.alert}<div><strong>Waiting for your decision</strong><small>Approve or reject this request using the buttons below.</small></div></div>`;
    }
    return `<div class="decision decision-pending">${icon.alert}<div><strong>Waiting for a manager's decision</strong><small>You'll see the outcome here once it's reviewed.</small></div></div>`;
  }

  /** The conversation, oldest first, with the user's own messages on the right. */
  function commentsHTML(r, user) {
    const list = r.comments || [];
    if (!list.length) {
      return `<p class="chat-empty muted">No comments yet. ${
        r.requesterId === user.id ? 'Ask the manager a question or add details here.' : `Ask ${esc(r.requesterName)} a question here.`
      }</p>`;
    }
    return list
      .map((c) => {
        const mine = c.byId === user.id;
        return `
        <div class="chat-msg ${mine ? 'is-mine' : ''}">
          <div class="chat-meta"><strong>${mine ? 'You' : esc(c.byName)}</strong> <span class="tl-role">${esc(c.byRole)}</span></div>
          <div class="chat-bubble">${esc(c.text)}</div>
          <time class="muted" datetime="${esc(c.at)}">${esc(UI.dateTime(c.at))}</time>
        </div>`;
      })
      .join('');
  }

  function detailsHTML(r, user) {
    const docs = r.documents || [];
    return `
      ${decisionBanner(r, user)}
      <div class="detail-top">
        ${UI.badge(r.status)} ${priorityBadge(r.priority)}
      </div>
      <h4 class="detail-title" tabindex="-1" autofocus>${esc(r.itemName)}</h4>
      <dl class="facts">
        <div><dt>Quantity</dt><dd>${esc(r.quantity)}</dd></div>
        <div><dt>Estimated cost</dt><dd>${esc(UI.money(r.estimatedCost, r.currency))}</dd></div>
        <div><dt>Vendor</dt><dd>${esc(r.vendor)}</dd></div>
        <div><dt>Requested by</dt><dd>${esc(r.requesterName)}<small class="muted">${esc(r.requesterRole)}</small></dd></div>
        <div><dt>Submitted</dt><dd>${esc(UI.dateTime(r.createdAt))}</dd></div>
        <div><dt>Request ID</dt><dd class="pr-id">${esc(r.number)}</dd></div>
      </dl>

      <section class="detail-sec">
        <h5>Reason</h5>
        <p class="reason">${esc(r.reason)}</p>
      </section>

      ${
        r.status === 'rejected' && r.rejectionReason
          ? `<section class="detail-sec"><h5>Rejection reason</h5><p class="reason reason-rejected">${esc(r.rejectionReason)}</p></section>`
          : ''
      }

      <section class="detail-sec">
        <h5>Documents <span class="muted">(${docs.length})</span></h5>
        ${
          docs.length
            ? `<ul class="doc-list">${docs
                .map(
                  (d) => `
                <li class="file-item">
                  <span class="file-icon ${Docs.isImage(d.type) ? 'is-img' : ''}">${Docs.isImage(d.type) ? icon.image : icon.doc}</span>
                  <span class="file-name" title="${esc(d.name)}">${esc(d.name)}<small class="muted">${Docs.formatSize(d.size)}</small></span>
                  <button class="btn btn-ghost btn-sm" data-view-doc="${esc(d.id)}">${icon.eye}<span>View</span></button>
                  <button class="btn btn-ghost btn-sm" data-download-doc="${esc(d.id)}" aria-label="Download ${esc(d.name)}">${icon.download}</button>
                </li>`
                )
                .join('')}</ul>`
            : '<p class="muted">No documents were attached.</p>'
        }
      </section>

      <section class="detail-sec">
        <h5>History</h5>
        <ol class="timeline">
          ${(r.history || [])
            .map(
              (h) => `
            <li class="tl-${esc(h.action)}">
              <strong>${esc(ACTIONS[h.action] || h.action)}</strong> by ${esc(h.byName)} <span class="tl-role">${esc(h.byRole)}</span>
              <small class="muted">${esc(UI.dateTime(h.at))}</small>
              ${h.note ? `<p class="tl-note">${h.action === 'rejected' ? 'Reason: ' : 'Comment: '}${esc(h.note)}</p>` : ''}
            </li>`
            )
            .join('')}
        </ol>
      </section>

      <section class="detail-sec">
        <h5>Comments <span class="muted" data-chat-count>(${(r.comments || []).length})</span></h5>
        <div class="chat" data-chat role="log" aria-label="Comments" tabindex="0">${commentsHTML(r, user)}</div>
        <form class="chat-form form-field" data-chat-form data-field="comment" novalidate>
          <div class="chat-row">
            <textarea name="comment" rows="1" maxlength="${Requests.MAX_COMMENT}" aria-label="Write a comment" placeholder="Write a comment…"></textarea>
            <button class="btn btn-primary" type="submit" aria-label="Send comment">${icon.send}<span>Send</span></button>
          </div>
          <p class="field-hint">Enter to send, Shift + Enter for a new line.</p>
          <p class="field-error" role="alert"></p>
        </form>
      </section>`;
  }

  async function loadDoc(app, requestId, docId) {
    try {
      const rec = await Requests.getDocument(requestId, docId, Auth.current());
      if (!rec || !rec.blob) {
        app.toast('This document is not available in this browser', 'error');
        return null;
      }
      return rec;
    } catch (e) {
      console.error(e);
      app.toast('Could not open the document', 'error');
      return null;
    }
  }

  function downloadBlob(blob, name) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  }

  function openPreview(app, rec) {
    const url = URL.createObjectURL(rec.blob);
    const body = Docs.isImage(rec.type)
      ? `<div class="preview"><img src="${url}" alt="${esc(rec.name)}" /></div>`
      : `<div class="preview preview-pdf"><iframe src="${url}" title="${esc(rec.name)}"></iframe></div>`;
    UI.modal({
      title: esc(rec.name),
      body,
      size: 'lg',
      footer: `<button class="btn btn-ghost" data-close>Close</button><button class="btn btn-primary" data-dl>${icon.download}<span>Download</span></button>`,
      onMount(el) {
        el.querySelector('[data-dl]').addEventListener('click', () => downloadBlob(rec.blob, rec.name));
      },
      onClose() {
        URL.revokeObjectURL(url);
      },
    });
  }

  /**
   * Confirm dialog for a decision. Rejecting requires a reason; approving
   * takes an optional comment. Calls onDone(updatedRequest) on success.
   */
  function openDecision(app, r, kind, onDone) {
    const reject = kind === 'reject';
    const body = `
      <form id="decision-form" novalidate>
        <div class="form-alert" role="alert" hidden>${icon.alert}<span></span></div>
        <p class="decision-summary">
          <span class="pr-id">${esc(r.number)}</span> · ${esc(r.itemName)}<br />
          <span class="muted">${esc(UI.money(r.estimatedCost, r.currency))} from ${esc(r.vendor)}, requested by ${esc(r.requesterName)}</span>
        </p>
        <div class="form-field" data-field="${reject ? 'reason' : 'comment'}">
          <label for="d-note">${reject ? 'Reason for rejection' : 'Comment <span class="muted">(optional)</span>'}</label>
          <textarea id="d-note" name="note" rows="3" maxlength="500" autofocus placeholder="${
            reject ? 'Explain why so the requester knows what to change' : 'Add a note for the requester'
          }"></textarea>
          ${reject ? '<p class="field-hint">Required. The requester will see this reason.</p>' : ''}
          <p class="field-error" role="alert"></p>
        </div>
      </form>`;
    const footer = `
      <button class="btn btn-ghost" data-close type="button">Cancel</button>
      <button class="btn ${reject ? 'btn-reject' : 'btn-approve'}" type="submit" form="decision-form" id="d-submit">
        <span class="spinner"></span>${reject ? icon.x : icon.check}<span>${reject ? 'Reject request' : 'Approve request'}</span>
      </button>`;

    UI.modal({
      title: reject ? 'Reject purchase request' : 'Approve purchase request',
      body,
      footer,
      size: 'sm',
      onMount(el, close) {
        const form = el.querySelector('#decision-form');
        const alertBox = el.querySelector('.form-alert');
        UI.clearFieldErrorOnInput(form);
        form.addEventListener('submit', (e) => {
          e.preventDefault();
          alertBox.hidden = true;
          const note = form.note.value;
          try {
            const user = Auth.current();
            const updated = reject ? Requests.reject(r.id, user, note) : Requests.approve(r.id, user, note);
            close();
            app.toast(`${updated.number} ${reject ? 'rejected' : 'approved'}`, reject ? 'error' : 'success');
            onDone(updated);
          } catch (err) {
            const errors = err.errors || { _form: 'Something went wrong. Please try again.' };
            if (!err.errors) console.error(err);
            UI.showFieldErrors(form, errors);
            if (errors._form) {
              alertBox.querySelector('span').textContent = errors._form;
              alertBox.hidden = false;
            }
            const m = el.querySelector('.modal');
            m.classList.remove('shake');
            void m.offsetWidth;
            m.classList.add('shake');
          }
        });
      },
    });
  }

  /** Drawer buttons: approve/reject while it's pending, print/PDF once it's approved. */
  const drawerFooter = (r, user) =>
    r.status === 'approved'
      ? `<button class="btn btn-ghost" data-print-request>${icon.print}<span>Print</span></button>
         <button class="btn btn-primary" data-pdf-request>${icon.download}<span>Download PDF</span></button>`
      : Requests.canDecide(r, user)
      ? `<button class="btn btn-reject" data-decide="reject">${icon.x}<span>Reject</span></button>
         <button class="btn btn-approve" data-decide="approve">${icon.check}<span>Approve</span></button>`
      : '';

  function openDetails(app, id) {
    const user = Auth.current();
    const r = Requests.get(id, user);
    if (!r) {
      app.toast('That request could not be found', 'error');
      return;
    }
    let current = r;
    let unsubscribe = () => {};
    // Reading or writing comments changes the list behind the drawer; redraw it on closing.
    let listChanged = Requests.unreadComments(r, user) > 0;
    UI.modal({
      title: `<span class="pr-id">${esc(r.number)}</span>`,
      body: detailsHTML(r, user),
      footer: drawerFooter(r, user),
      variant: 'drawer',
      onMount(el) {
        const toLatest = () => {
          const chat = el.querySelector('[data-chat]');
          chat.scrollTop = chat.scrollHeight;
        };
        const drawComments = () => {
          const fresh = Requests.get(r.id, user);
          if (!fresh) return;
          el.querySelector('[data-chat]').innerHTML = commentsHTML(fresh, user);
          el.querySelector('[data-chat-count]').textContent = `(${(fresh.comments || []).length})`;
          toLatest();
        };

        toLatest();
        Requests.markCommentsRead(r.id, user);
        // Show comments added elsewhere (e.g. in another tab) while the drawer is open.
        let shown = (r.comments || []).length;
        unsubscribe = Store.subscribe(() => {
          const fresh = Requests.get(r.id, user);
          const n = fresh ? (fresh.comments || []).length : shown;
          if (n === shown) return;
          shown = n;
          listChanged = true;
          drawComments();
          Requests.markCommentsRead(r.id, user);
        });

        el.addEventListener('submit', (e) => {
          const form = e.target.closest('[data-chat-form]');
          if (!form) return;
          e.preventDefault();
          const error = form.querySelector('.field-error');
          try {
            Requests.addComment(r.id, Auth.current(), form.comment.value);
            form.reset();
            form.classList.remove('invalid');
            error.textContent = '';
          } catch (err) {
            if (!err.errors) console.error(err);
            form.classList.add('invalid');
            error.textContent = (err.errors && (err.errors.comment || err.errors._form)) || 'Your comment could not be sent. Please try again.';
          }
          form.comment.focus();
        });
        el.addEventListener('keydown', (e) => {
          if (e.target.name !== 'comment' || e.key !== 'Enter' || e.shiftKey || e.isComposing) return;
          e.preventDefault();
          e.target.form.requestSubmit();
        });
        UI.clearFieldErrorOnInput(el);

        // Redraw the drawer in place after a decision, and refresh the list behind it.
        const refresh = (updated) => {
          current = updated;
          const draft = el.querySelector('[data-chat-form] textarea').value;
          el.querySelector('.modal-body').innerHTML = detailsHTML(updated, user);
          el.querySelector('[data-chat-form] textarea').value = draft;
          toLatest();
          const foot = el.querySelector('.modal-foot');
          if (foot) foot.remove();
          const buttons = drawerFooter(updated, user);
          if (buttons) el.querySelector('.modal').insertAdjacentHTML('beforeend', `<footer class="modal-foot">${buttons}</footer>`);
          el.querySelector('.modal-body').classList.add('flash');
          app.render();
        };

        el.addEventListener('click', async (e) => {
          const decide = e.target.closest('[data-decide]');
          if (decide) {
            // Re-read in case another manager decided in another tab meanwhile.
            const fresh = Requests.get(current.id, user);
            if (!fresh || !Requests.canDecide(fresh, user)) {
              app.toast(fresh ? Requests.decisionBlocker(fresh, user) : 'This request no longer exists', 'error');
              if (fresh) refresh(fresh);
              return;
            }
            return openDecision(app, fresh, decide.dataset.decide, refresh);
          }

          const output = e.target.closest('[data-print-request], [data-pdf-request]');
          if (output) {
            output.disabled = true;
            try {
              const fresh = Requests.get(current.id, user);
              if (output.matches('[data-print-request]')) await RequestPDF.print(fresh);
              else {
                const file = await RequestPDF.create(fresh);
                downloadBlob(file.blob, file.name);
                app.toast(`${file.name} downloaded`, 'success');
              }
            } catch (err) {
              console.error(err);
              app.toast('The document could not be created. Please try again.', 'error');
            }
            output.disabled = false;
            return;
          }

          const view = e.target.closest('[data-view-doc]');
          const dl = e.target.closest('[data-download-doc]');
          if (!view && !dl) return;
          const btn = view || dl;
          btn.disabled = true;
          const rec = await loadDoc(app, r.id, btn.dataset.viewDoc || btn.dataset.downloadDoc);
          btn.disabled = false;
          if (!rec) return;
          if (view) openPreview(app, rec);
          else downloadBlob(rec.blob, rec.name);
        });
      },
      onClose() {
        unsubscribe();
        if (listChanged && Auth.current()) app.render();
      },
    });
  }

  // ------------------------------------------------------------ View
  // Let other pages (Inventory, the notification bell) open a pre-filled request form.
  window.OpsRequests = {
    openCreateForm,
    openDetails,
    /** Replace the list filters (e.g. { status: 'pending' }) before navigating here. */
    setFilters(f) {
      Object.keys(filters).forEach((k) => (filters[k] = ''));
      Object.assign(filters, f);
    },
  };

  OpsViews['purchase-requests'] = {
    title: 'Purchase Requests',
    crumb: 'Operations',
    render() {
      const user = Auth.current();
      const hasAny = Requests.visibleTo(user).length > 0;
      return `<div class="pr-page">
        <div class="page-head reveal">
          <div>
            <h2>Purchase Requests</h2>
            <p class="muted">${
              Requests.isManager(user)
                ? 'All requests raised across the department.'
                : 'Requests you have raised and their status.'
            }</p>
          </div>
          <div class="page-actions">
            <button class="btn btn-primary" data-new-request>${icon.plus}<span>New request</span></button>
          </div>
        </div>
        ${hasAny ? toolbarHTML() : ''}
        <div id="pr-table">${tableHTML(user)}</div>
      </div>`;
    },

    mount(root, app) {
      const user = Auth.current();
      const tableEl = root.querySelector('#pr-table');
      const redrawTable = () => {
        tableEl.innerHTML = tableHTML(user);
        const n = activeFilterCount();
        const clear = root.querySelector('.filters [data-clear-filters]');
        if (clear) {
          clear.hidden = !n;
          clear.querySelector('span').textContent = `Clear (${n})`;
        }
      };
      // After the first request, the toolbar appears too, so redraw the whole page.
      const rerenderAll = () => app.render();

      const q = root.querySelector('#pr-q');
      if (q) {
        let t;
        q.addEventListener('input', () => {
          clearTimeout(t);
          t = setTimeout(() => {
            filters.q = q.value;
            redrawTable();
          }, 150);
        });
      }
      const bind = (sel, key, after) => {
        const el = root.querySelector(sel);
        if (!el) return;
        el.addEventListener('change', () => {
          filters[key] = el.value;
          if (after) after();
          redrawTable();
        });
      };
      bind('#pr-status', 'status');
      bind('#pr-priority', 'priority');
      bind('#pr-from', 'from', () => (root.querySelector('#pr-to').min = filters.from));
      bind('#pr-to', 'to', () => (root.querySelector('#pr-from').max = filters.to));

      // Listen on .pr-page, which is replaced on every render, so handlers never pile up
      // on the long-lived #view container (that would open one drawer per past render).
      const page = root.querySelector('.pr-page');
      page.addEventListener('click', (e) => {
        if (e.target.closest('[data-new-request]')) return openCreateForm(app, rerenderAll);
        if (e.target.closest('[data-clear-filters]')) {
          Object.keys(filters).forEach((k) => (filters[k] = ''));
          return rerenderAll();
        }
        const row = e.target.closest('tr[data-id]');
        if (row) openDetails(app, row.dataset.id);
      });
      page.addEventListener('keydown', (e) => {
        const row = e.target.closest('tr[data-id]');
        if (row && (e.key === 'Enter' || e.key === ' ')) {
          e.preventDefault();
          openDetails(app, row.dataset.id);
        }
      });
    },
  };
})();
