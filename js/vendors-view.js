/**
 * Vendors page: summary stats, search and filters, vendor table with
 * contract-expiry warnings, add/edit form with star rating, delete confirm.
 *
 * Replaces the placeholder view registered in views.js.
 */
(function () {
  'use strict';

  const { esc } = UI;

  const icon = {
    plus: '<svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>',
    vendor: '<svg viewBox="0 0 24 24"><path d="M3 21h18M5 21V8l7-5 7 5v13"/><path d="M9 21v-6h6v6"/></svg>',
    edit: '<svg viewBox="0 0 24 24"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/></svg>',
    trash: '<svg viewBox="0 0 24 24"><path d="M3 6h18M8 6V4h8v2M6 6l1 15h10l1-15"/></svg>',
    star: '<svg viewBox="0 0 24 24"><path d="M12 2.5l2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.4l-5.9 3.1 1.2-6.5L2.5 9.4l6.6-.9z"/></svg>',
    phone: '<svg viewBox="0 0 24 24"><path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8 9.8a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2z"/></svg>',
    mail: '<svg viewBox="0 0 24 24"><rect x="2" y="4" width="20" height="16" rx="2"/><path d="M22 6l-10 7L2 6"/></svg>',
    alert: '<svg viewBox="0 0 24 24"><path d="M10.3 3.9L1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/><path d="M12 9v4M12 17h.01"/></svg>',
    info: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 8v4M12 16h.01"/></svg>',
    search: '<svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3"/></svg>',
    x: '<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg>',
    calendar: '<svg viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/></svg>',
  };

  icon.globe = '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18"/></svg>';

  const filters = { q: '', category: '', contract: '' };
  const CONTRACT_FILTERS = { expiring: 'Ending within 60 days', expired: 'Expired', active: 'Active' };

  // ------------------------------------------------------------ Small pieces
  function stars(n) {
    return `<span class="stars" role="img" aria-label="${n} out of 5 stars">${[1, 2, 3, 4, 5]
      .map((i) => `<span class="${i <= n ? 'on' : ''}">${icon.star}</span>`)
      .join('')}</span>`;
  }

  function contractBadge(v) {
    const { state, days } = Vendors.contractStatus(v);
    if (state === 'expired')
      return `<span class="cbadge cbadge-expired" title="Contract ended ${esc(UI.date(v.contractEnd))}">${icon.alert}Expired</span>`;
    if (state === 'expiring') {
      const label = days === 0 ? 'Ends today' : days === 1 ? 'Ends tomorrow' : `Ends in ${days} days`;
      return `<span class="cbadge cbadge-expiring" title="Contract ends within ${Vendors.EXPIRY_WARNING_DAYS} days">${icon.alert}${label}</span>`;
    }
    return '';
  }

  function applyFilters(list) {
    const q = filters.q.trim().toLowerCase();
    return list.filter((v) => {
      if (filters.category && v.category !== filters.category) return false;
      if (filters.contract && Vendors.contractStatus(v).state !== filters.contract) return false;
      if (q && !Vendors.matches(v, q)) return false;
      return true;
    });
  }

  const activeFilterCount = () => ['category', 'contract'].filter((k) => filters[k]).length + (filters.q.trim() ? 1 : 0);

  function shake(el) {
    el.classList.remove('shake');
    void el.offsetWidth;
    el.classList.add('shake');
  }

  // ------------------------------------------------------------ Stats + table
  function statsHTML(all) {
    const states = all.map((v) => Vendors.contractStatus(v).state);
    const expiring = states.filter((s) => s === 'expiring').length;
    const expired = states.filter((s) => s === 'expired').length;
    const rated = all.filter((v) => Number(v.rating) > 0);
    const avg = rated.length ? rated.reduce((s, v) => s + Number(v.rating), 0) / rated.length : 0;
    const tile = (tone, ic, value, label, filter, i) => `
      <button type="button" class="card stat reveal tone-${tone} ${filter && filters.contract === filter ? 'is-active' : ''}"
        ${filter ? `data-stat-filter="${filter}"` : 'data-stat-filter=""'} style="--d:${i * 50}ms">
        <span class="stat-icon">${ic}</span>
        <span class="stat-body"><span class="stat-value">${value}</span><span class="stat-label">${label}</span></span>
      </button>`;
    return `<section class="stats vendor-stats">
      ${tile('indigo', icon.vendor, all.length, 'Total vendors', '', 0)}
      ${tile('amber', icon.alert, expiring, `Contracts ending ≤ ${Vendors.EXPIRY_WARNING_DAYS} days`, 'expiring', 1)}
      ${tile('rose', icon.calendar, expired, 'Expired contracts', 'expired', 2)}
      ${tile('teal', icon.star, avg ? avg.toFixed(1) : '–', 'Average rating', '', 3)}
    </section>`;
  }

  function tableHTML() {
    const all = Vendors.list();
    if (!all.length) {
      return `
        <div class="card empty reveal">
          <div class="empty-icon">${icon.vendor}</div>
          <h3>No vendors added</h3>
          <p class="muted">Add your suppliers here. They'll appear in the Vendor dropdown when someone raises a purchase request.</p>
          <div class="empty-actions">
            <button class="btn btn-primary" data-browse>${icon.globe}<span>Choose famous companies</span></button>
            <button class="btn btn-ghost" data-add-vendor>${icon.plus}<span>Add vendor</span></button>
          </div>
        </div>`;
    }
    const list = applyFilters(all);
    return `
      <div class="card table-card reveal" style="--d:160ms">
        <div class="table-meta">
          <span><strong>${list.length}</strong> of ${all.length} vendor${all.length === 1 ? '' : 's'}</span>
        </div>
        ${
          list.length
            ? `<div class="table-wrap"><table class="table vendor-table">
                <thead><tr><th>Vendor</th><th>Contact</th><th>City</th><th>Contract ends</th><th>Rating</th><th><span class="sr-only">Actions</span></th></tr></thead>
                <tbody>${list
                  .map(
                    (v, i) => `
                  <tr data-id="${esc(v.id)}" tabindex="0" style="--i:${Math.min(i, 12)}" aria-label="Edit ${esc(v.name)}"
                      class="${Vendors.contractStatus(v).state === 'expiring' ? 'row-warn' : Vendors.contractStatus(v).state === 'expired' ? 'row-expired' : ''}">
                    <td class="cell-main"><strong>${esc(v.name)}</strong><span class="cat-chip">${esc(v.category)}</span></td>
                    <td class="contact">
                      ${
                        v.contactPerson || v.phone || v.email
                          ? `<span>${esc(v.contactPerson)}</span>
                      <small class="muted">${icon.phone}${esc(v.phone)}</small>
                      <small class="muted">${icon.mail}${esc(v.email)}</small>`
                          : `<button type="button" class="link link-btn" data-edit="${esc(v.id)}">Add contact details</button>`
                      }
                    </td>
                    <td>${esc(v.city)}</td>
                    <td class="nowrap"><span class="contract-date">${v.contractEnd ? esc(UI.date(v.contractEnd)) : '<span class="muted">Not set</span>'}</span>${contractBadge(v)}</td>
                    <td>${Number(v.rating) ? stars(Number(v.rating)) : '<span class="muted">Not rated</span>'}</td>
                    <td class="row-actions">
                      <button class="icon-btn icon-btn-sm" data-edit="${esc(v.id)}" aria-label="Edit ${esc(v.name)}" title="Edit">${icon.edit}</button>
                      <button class="icon-btn icon-btn-sm icon-btn-danger" data-delete="${esc(v.id)}" aria-label="Delete ${esc(v.name)}" title="Delete">${icon.trash}</button>
                    </td>
                  </tr>`
                  )
                  .join('')}</tbody></table></div>`
            : `<div class="empty empty-sm">
                <div class="empty-icon">${icon.search}</div>
                <p class="muted">No vendors match these filters.</p>
                <button class="btn btn-ghost btn-sm" data-clear-filters style="margin-top:12px">Clear filters</button>
              </div>`
        }
      </div>`;
  }

  function toolbarHTML() {
    const opt = (v, label, cur) => `<option value="${esc(v)}" ${v === cur ? 'selected' : ''}>${esc(label)}</option>`;
    const n = activeFilterCount();
    return `
      <div class="filters card reveal" style="--d:100ms" role="search">
        <div class="search search-inline">
          ${icon.search}
          <input type="search" id="vf-q" placeholder="Search name, contact, city, email or phone…" value="${esc(filters.q)}" aria-label="Search vendors" />
        </div>
        <label class="filter"><span>Category</span>
          <select id="vf-category">${opt('', 'All', filters.category)}${Vendors.CATEGORIES.map((c) => opt(c, c, filters.category)).join('')}</select>
        </label>
        <label class="filter"><span>Contract</span>
          <select id="vf-contract">${opt('', 'All', filters.contract)}${Object.entries(CONTRACT_FILTERS).map(([k, l]) => opt(k, l, filters.contract)).join('')}</select>
        </label>
        <button class="btn btn-ghost btn-sm clear-btn" data-clear-filters ${n ? '' : 'hidden'}>${icon.x}<span>Clear (${n})</span></button>
      </div>`;
  }

  // ------------------------------------------------------------ Add / edit form
  function field(name, label, control, hint = '') {
    return `
      <div class="form-field" data-field="${name}">
        <label for="v-${name}">${label}</label>
        ${control}
        ${hint ? `<p class="field-hint">${hint}</p>` : ''}
        <p class="field-error" role="alert"></p>
      </div>`;
  }

  function openForm(app, existing, onSaved) {
    const v = existing || { rating: 0 };
    const val = (k) => esc(v[k] || '');
    const body = `
      <form id="vendor-form" novalidate>
        <div class="form-alert" role="alert" hidden>${icon.info}<span></span></div>
        ${field('name', 'Vendor name', `<input id="v-name" name="name" maxlength="80" value="${val('name')}" placeholder="e.g. BoxCo Packaging" autofocus />`)}
        <div class="form-row">
          ${field(
            'category',
            'Category',
            `<select id="v-category" name="category" class="select">
              <option value="" ${v.category ? '' : 'selected'} disabled>Choose a category</option>
              ${Vendors.CATEGORIES.map((c) => `<option ${c === v.category ? 'selected' : ''}>${esc(c)}</option>`).join('')}
            </select>`
          )}
          ${field('city', 'City', `<input id="v-city" name="city" maxlength="60" value="${val('city')}" placeholder="e.g. Sydney" />`)}
        </div>
        ${field('contactPerson', 'Contact person', `<input id="v-contactPerson" name="contactPerson" maxlength="60" value="${val('contactPerson')}" placeholder="Full name" />`)}
        <div class="form-row">
          ${field('phone', 'Phone', `<input id="v-phone" name="phone" type="tel" maxlength="20" value="${val('phone')}" placeholder="+61 2 9000 0000" />`)}
          ${field('email', 'Email', `<input id="v-email" name="email" type="email" maxlength="120" value="${val('email')}" placeholder="orders@vendor.com" />`)}
        </div>
        <div class="form-row">
          ${field('contractEnd', 'Contract end date', `<input id="v-contractEnd" name="contractEnd" type="date" value="${val('contractEnd')}" />`, `You'll see a warning ${Vendors.EXPIRY_WARNING_DAYS} days before it ends`)}
          <div class="form-field" data-field="rating">
            <span class="label" id="rating-label">Rating</span>
            <div class="star-input" data-value="${Number(v.rating) || 0}" role="radiogroup" aria-labelledby="rating-label">
              ${[1, 2, 3, 4, 5]
                .map(
                  (n) => `<label title="${n} star${n > 1 ? 's' : ''}"><input type="radio" name="rating" value="${n}" ${Number(v.rating) === n ? 'checked' : ''} aria-label="${n} star${n > 1 ? 's' : ''}" />${icon.star}</label>`
                )
                .join('')}
              <span class="star-text">${v.rating ? `${v.rating} / 5` : 'Not rated'}</span>
            </div>
            <p class="field-error" role="alert"></p>
          </div>
        </div>
      </form>`;
    const footer = `
      <button class="btn btn-ghost" data-close type="button">Cancel</button>
      <button class="btn btn-primary" type="submit" form="vendor-form">${existing ? 'Save changes' : `${icon.plus}<span>Add vendor</span>`}</button>`;

    UI.modal({
      title: existing ? `Edit ${esc(existing.name)}` : 'Add vendor',
      body,
      footer,
      onMount(el, close) {
        const form = el.querySelector('#vendor-form');
        const alertBox = el.querySelector('.form-alert');
        const starBox = el.querySelector('.star-input');
        const starText = starBox.querySelector('.star-text');
        UI.clearFieldErrorOnInput(form);

        const showStars = (n, hover) => {
          starBox.dataset.value = n;
          starBox.classList.toggle('hovering', !!hover);
        };
        starBox.addEventListener('change', (e) => {
          const n = Number(e.target.value);
          showStars(n);
          starText.textContent = `${n} / 5`;
        });
        starBox.addEventListener('mouseover', (e) => {
          const input = e.target.closest('label')?.querySelector('input');
          if (input) showStars(Number(input.value), true);
        });
        starBox.addEventListener('mouseleave', () => {
          const checked = form.querySelector('input[name="rating"]:checked');
          showStars(checked ? Number(checked.value) : 0);
        });

        form.addEventListener('submit', (e) => {
          e.preventDefault();
          alertBox.hidden = true;
          const data = Object.fromEntries(new FormData(form).entries());
          try {
            const user = Auth.current();
            const saved = existing ? Vendors.update(existing.id, data, user) : Vendors.create(data, user);
            close();
            app.toast(existing ? `${saved.name} updated` : `${saved.name} added`, 'success');
            onSaved();
          } catch (err) {
            const errors = err.errors || { _form: 'Something went wrong. Please try again.' };
            if (!err.errors) console.error(err);
            UI.showFieldErrors(form, errors);
            if (errors._form) {
              alertBox.querySelector('span').textContent = errors._form;
              alertBox.hidden = false;
            }
            shake(el.querySelector('.modal'));
          }
        });
      },
    });
  }

  function confirmDelete(app, v, onDeleted) {
    const used = Vendors.requestCount(v.id);
    UI.modal({
      title: 'Delete vendor?',
      size: 'sm',
      body: `
        <p>Delete <strong>${esc(v.name)}</strong> from your vendor list? This can't be undone.</p>
        ${
          used
            ? `<p class="note">${icon.info}<span>${used} purchase request${used === 1 ? '' : 's'} use${used === 1 ? 's' : ''} this vendor. ${used === 1 ? 'It' : 'They'}'ll keep the vendor's name, but the vendor won't be available for new requests.</span></p>`
            : ''
        }`,
      footer: `
        <button class="btn btn-ghost" data-close type="button">Cancel</button>
        <button class="btn btn-danger-solid" data-confirm type="button">${icon.trash}<span>Delete vendor</span></button>`,
      onMount(el, close) {
        el.querySelector('[data-confirm]').addEventListener('click', () => {
          Vendors.remove(v.id);
          close();
          app.toast(`${v.name} deleted`, 'info');
          onDeleted();
        });
      },
    });
  }

  /** Pick any number of famous companies and add them as vendors. */
  function openDirectory(app, onAdded, q = '') {
    const chosen = new Set();
    UI.modal({
      title: 'Choose famous companies',
      body: `
        <div class="dir-tools">
          <div class="search search-inline">${icon.search}<input type="search" id="dir-q" value="${esc(q)}" maxlength="100" placeholder="Search company, city or country…" aria-label="Search companies" autofocus /></div>
          <select id="dir-category" class="select" aria-label="Category">
            <option value="">All categories</option>
            ${Companies.CATEGORIES.map((c) => `<option>${esc(c)}</option>`).join('')}
          </select>
        </div>
        <p class="dir-count muted" id="dir-count" role="status"></p>
        <div class="dir-list" id="dir-list"></div>
        <p class="muted small dir-note">Names and head-office cities only. Add your own contact, contract and rating after choosing a company.</p>`,
      footer: `
        <button class="btn btn-ghost" data-close type="button">Cancel</button>
        <button class="btn btn-primary" id="dir-add" type="button" disabled></button>`,
      onMount(el, close) {
        const search = el.querySelector('#dir-q');
        const category = el.querySelector('#dir-category');
        const list = el.querySelector('#dir-list');
        const add = el.querySelector('#dir-add');
        const drawButton = () => {
          add.disabled = !chosen.size;
          add.innerHTML = `${icon.plus}<span>${chosen.size ? `Add ${chosen.size} vendor${chosen.size === 1 ? '' : 's'}` : 'Add vendors'}</span>`;
        };
        const draw = () => {
          const found = Companies.available({ q: search.value, category: category.value });
          el.querySelector('#dir-count').textContent = `${found.length} ${found.length === 1 ? 'company' : 'companies'} to choose from`;
          list.innerHTML = found.length
            ? found
                .map(
                  (c) => `
                <label class="dir-item"><input type="checkbox" value="${esc(c.name)}" ${chosen.has(c.name) ? 'checked' : ''} />
                  <span class="dir-text"><strong>${esc(c.name)}</strong><small class="muted">${esc(Companies.place(c))}</small></span>
                  <span class="cat-chip">${esc(c.category)}</span></label>`
                )
                .join('')
            : '<p class="dir-empty muted">No company to add matches. It may already be in your vendor list.</p>';
          list.scrollTop = 0;
        };
        search.addEventListener('input', draw);
        category.addEventListener('change', draw);
        list.addEventListener('change', (e) => {
          if (e.target.checked) chosen.add(e.target.value);
          else chosen.delete(e.target.value);
          drawButton();
        });
        add.addEventListener('click', () => {
          try {
            const user = Auth.current();
            const added = [...chosen].map((name) => Vendors.addCompany(name, user));
            close();
            app.toast(added.length === 1 ? `${added[0].name} added` : `${added.length} vendors added`, 'success');
            onAdded();
          } catch (err) {
            if (!err.errors) console.error(err);
            app.toast(err.errors ? err.message : 'The companies could not be added. Please try again.', 'error');
          }
        });
        draw();
        drawButton();
      },
    });
  }

  window.OpsVendors = {
    openDirectory,
    setFilters(f) {
      Object.keys(filters).forEach((k) => (filters[k] = ''));
      Object.assign(filters, f);
    },
  };

  // ------------------------------------------------------------ View
  OpsViews.vendors = {
    title: 'Vendors',
    crumb: 'Operations',
    render() {
      const all = Vendors.list();
      return `<div class="vendors-page">
        <div class="page-head reveal">
          <div>
            <h2>Vendors</h2>
            <p class="muted">Supplier contacts, contracts and ratings. Vendors added here appear in purchase requests.</p>
          </div>
          <div class="page-actions">
            <button class="btn btn-ghost" data-browse>${icon.globe}<span>Famous companies</span></button>
            <button class="btn btn-primary" data-add-vendor>${icon.plus}<span>Add vendor</span></button>
          </div>
        </div>
        ${all.length ? statsHTML(all) + toolbarHTML() : ''}
        <div id="v-table">${tableHTML()}</div>
      </div>`;
    },

    mount(root, app) {
      // Handlers live on .vendors-page, which is replaced on every render.
      const page = root.querySelector('.vendors-page');
      const tableEl = page.querySelector('#v-table');
      const rerenderAll = () => {
        app.render();
        app.updateBadges();
      };
      const redrawTable = () => {
        tableEl.innerHTML = tableHTML();
        const n = activeFilterCount();
        const clear = page.querySelector('.filters [data-clear-filters]');
        if (clear) {
          clear.hidden = !n;
          clear.querySelector('span').textContent = `Clear (${n})`;
        }
        page.querySelectorAll('[data-stat-filter]').forEach((b) =>
          b.classList.toggle('is-active', !!b.dataset.statFilter && b.dataset.statFilter === filters.contract)
        );
      };

      const q = page.querySelector('#vf-q');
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
      [
        ['#vf-category', 'category'],
        ['#vf-contract', 'contract'],
      ].forEach(([sel, key]) => {
        const el = page.querySelector(sel);
        if (el)
          el.addEventListener('change', () => {
            filters[key] = el.value;
            redrawTable();
          });
      });

      const openEdit = (id) => {
        const v = Vendors.get(id);
        if (!v) return app.toast('That vendor no longer exists', 'error');
        openForm(app, v, rerenderAll);
      };

      page.addEventListener('click', (e) => {
        if (e.target.closest('[data-browse]')) return openDirectory(app, rerenderAll);
        if (e.target.closest('[data-add-vendor]')) return openForm(app, null, rerenderAll);
        if (e.target.closest('[data-clear-filters]')) {
          Object.keys(filters).forEach((k) => (filters[k] = ''));
          return rerenderAll();
        }
        const stat = e.target.closest('[data-stat-filter]');
        if (stat) {
          const f = stat.dataset.statFilter;
          filters.contract = f && filters.contract !== f ? f : '';
          const sel = page.querySelector('#vf-contract');
          if (sel) sel.value = filters.contract;
          return redrawTable();
        }
        const del = e.target.closest('[data-delete]');
        if (del) {
          const v = Vendors.get(del.dataset.delete);
          return v && confirmDelete(app, v, rerenderAll);
        }
        const edit = e.target.closest('[data-edit]') || e.target.closest('tr[data-id]');
        if (edit) openEdit(edit.dataset.edit || edit.dataset.id);
      });
      page.addEventListener('keydown', (e) => {
        const row = e.target.closest('tr[data-id]');
        if (row && e.target === row && (e.key === 'Enter' || e.key === ' ')) {
          e.preventDefault();
          openEdit(row.dataset.id);
        }
      });
    },
  };
})();
