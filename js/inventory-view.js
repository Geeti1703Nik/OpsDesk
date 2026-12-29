/**
 * Inventory page: stock table with low-stock highlighting, Stock In / Stock Out,
 * add/edit/delete items, and "Raise Request" for low-stock items.
 *
 * Also exposes window.OpsInventory.raiseRequest(app, item) for the notification bell.
 */
(function () {
  'use strict';

  const { esc } = UI;

  const icon = {
    plus: '<svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>',
    box: '<svg viewBox="0 0 24 24"><path d="M21 8l-9-5-9 5v8l9 5 9-5z"/><path d="M3 8l9 5 9-5M12 13v8"/></svg>',
    in: '<svg viewBox="0 0 24 24"><path d="M12 4v12M7 11l5 5 5-5"/><path d="M4 20h16"/></svg>',
    out: '<svg viewBox="0 0 24 24"><path d="M12 20V8M7 13l5-5 5 5"/><path d="M4 4h16"/></svg>',
    edit: '<svg viewBox="0 0 24 24"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/></svg>',
    trash: '<svg viewBox="0 0 24 24"><path d="M3 6h18M8 6V4h8v2M6 6l1 15h10l1-15"/></svg>',
    alert: '<svg viewBox="0 0 24 24"><path d="M10.3 3.9L1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/><path d="M12 9v4M12 17h.01"/></svg>',
    info: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 8v4M12 16h.01"/></svg>',
    cart: '<svg viewBox="0 0 24 24"><circle cx="9" cy="20" r="1.5"/><circle cx="18" cy="20" r="1.5"/><path d="M2 3h3l2.7 12.4a2 2 0 0 0 2 1.6h8.6a2 2 0 0 0 2-1.6L22 7H6"/></svg>',
    pin: '<svg viewBox="0 0 24 24"><path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/></svg>',
    search: '<svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3"/></svg>',
    x: '<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg>',
    check: '<svg viewBox="0 0 24 24"><path d="M5 13l4 4L19 7"/></svg>',
    clock: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
  };

  const filters = { q: '', category: '', location: '', stock: '' };

  function shake(el) {
    el.classList.remove('shake');
    void el.offsetWidth;
    el.classList.add('shake');
  }

  function field(name, label, control, hint = '') {
    return `
      <div class="form-field" data-field="${name}">
        <label for="i-${name}">${label}</label>
        ${control}
        ${hint ? `<p class="field-hint">${hint}</p>` : ''}
        <p class="field-error" role="alert"></p>
      </div>`;
  }

  /** Show errors from a ValidationError (or an unexpected error) in a modal form. */
  function showErrors(el, form, err) {
    const errors = err.errors || { _form: 'Something went wrong. Please try again.' };
    if (!err.errors) console.error(err);
    UI.showFieldErrors(form, errors);
    const alertBox = el.querySelector('.form-alert');
    if (alertBox && errors._form) {
      alertBox.querySelector('span').textContent = errors._form;
      alertBox.hidden = false;
    }
    shake(el.querySelector('.modal'));
  }

  // ------------------------------------------------------------ Raise Request
  /** Open a purchase request form pre-filled for a (usually low-stock) item. */
  function raiseRequest(app, item) {
    const fresh = Inventory.get(item.id) || item;
    const qty = Inventory.suggestedReorder(fresh);
    const out = Inventory.isOut(fresh);
    window.OpsRequests.openCreateForm(
      app,
      () => {
        app.render();
        app.updateBadges();
      },
      {
        itemName: fresh.name,
        quantity: qty,
        priority: out ? 'High' : 'Medium',
        inventoryItemId: fresh.id,
        reason:
          `${out ? 'Out of stock' : 'Low stock'}: ${fresh.currentStock} ${fresh.unit} left at ${fresh.location} ` +
          `(minimum level ${fresh.minStock} ${fresh.unit}). Restock requested from Inventory.`,
        quantityHint: `Suggested: brings stock to ${fresh.currentStock + qty} ${fresh.unit} (2× the minimum)`,
        source: `Pre-filled from Inventory: ${fresh.name} at ${fresh.location}. Choose a vendor and add the estimated cost.`,
      }
    );
  }

  // ------------------------------------------------------------ Table pieces
  function stockBar(item) {
    const min = Number(item.minStock);
    const cur = Number(item.currentStock);
    // Bar is full at 2× the minimum level; the tick marks the minimum.
    const scale = Math.max(min * 2, cur, 1);
    const pct = Math.min(100, Math.round((cur / scale) * 100));
    const minPct = Math.min(100, Math.round((min / scale) * 100));
    return `<span class="stock-bar" aria-hidden="true"><i style="width:${pct}%"></i>${min ? `<b style="left:${minPct}%"></b>` : ''}</span>`;
  }

  function statusBadge(item) {
    if (Inventory.isOut(item) && Number(item.minStock) > 0) return `<span class="sbadge sbadge-out">${icon.alert}Out of stock</span>`;
    if (Inventory.isLow(item)) return `<span class="sbadge sbadge-low">${icon.alert}Low Stock</span>`;
    return `<span class="sbadge sbadge-ok">${icon.check}In stock</span>`;
  }

  function applyFilters(list) {
    const q = filters.q.trim().toLowerCase();
    return list.filter((i) => {
      if (filters.category && i.category !== filters.category) return false;
      if (filters.location && i.location !== filters.location) return false;
      if (filters.stock === 'low' && !Inventory.isLow(i)) return false;
      if (filters.stock === 'ok' && Inventory.isLow(i)) return false;
      if (q && ![i.name, i.category, i.location, i.unit].join(' ').toLowerCase().includes(q)) return false;
      return true;
    });
  }

  const activeFilterCount = () => ['category', 'location', 'stock'].filter((k) => filters[k]).length + (filters.q.trim() ? 1 : 0);

  function rowHTML(item, i) {
    const low = Inventory.isLow(item);
    const pending = low ? Inventory.pendingRequest(item) : null;
    return `
      <tr data-id="${esc(item.id)}" class="${low ? 'row-low' : ''}" style="--i:${Math.min(i, 12)}">
        <td class="cell-main">
          <strong>${esc(item.name)}</strong>
          <span class="cat-chip">${esc(item.category)}</span>
          <span class="loc">${icon.pin}${esc(item.location)}</span>
        </td>
        <td class="stock-cell">
          <span class="stock-num"><strong>${esc(item.currentStock)}</strong> ${esc(item.unit)} <small class="muted">· min ${esc(item.minStock)}</small></span>
          ${stockBar(item)}
        </td>
        <td>
          ${statusBadge(item)}
          ${pending ? `<span class="pending-req" title="A purchase request for this item is waiting for approval">${icon.clock}${esc(pending.number)} pending</span>` : ''}
        </td>
        <td class="row-actions">
          <div class="stock-btns">
            ${low ? `<button class="btn btn-xs btn-raise" data-raise="${esc(item.id)}">${icon.cart}<span>Raise Request</span></button>` : ''}
            <button class="btn btn-ghost btn-xs btn-in" data-stock-in="${esc(item.id)}" title="Stock In">${icon.in}<span>In</span></button>
            <button class="btn btn-ghost btn-xs btn-out" data-stock-out="${esc(item.id)}" title="Stock Out" ${Number(item.currentStock) <= 0 ? 'disabled' : ''}>${icon.out}<span>Out</span></button>
            <button class="icon-btn icon-btn-sm" data-edit="${esc(item.id)}" aria-label="Edit ${esc(item.name)}" title="Edit">${icon.edit}</button>
            <button class="icon-btn icon-btn-sm icon-btn-danger" data-delete="${esc(item.id)}" aria-label="Delete ${esc(item.name)}" title="Delete">${icon.trash}</button>
          </div>
        </td>
      </tr>`;
  }

  function tableHTML() {
    const all = Inventory.list();
    if (!all.length) {
      return `
        <div class="card empty reveal">
          <div class="empty-icon">${icon.box}</div>
          <h3>Inventory is empty</h3>
          <p class="muted">Add items to track stock levels. You'll get a Low Stock alert when an item drops below its minimum level.</p>
          <button class="btn btn-primary" data-add-item style="margin-top:18px">${icon.plus}<span>Add item</span></button>
        </div>`;
    }
    const list = applyFilters(all);
    // Low-stock items first so they can't be missed.
    list.sort((a, b) => Number(Inventory.isLow(b)) - Number(Inventory.isLow(a)));
    return `
      <div class="card table-card reveal" style="--d:160ms">
        <div class="table-meta">
          <span><strong>${list.length}</strong> of ${all.length} item${all.length === 1 ? '' : 's'}</span>
          <span class="muted">Low-stock items are listed first</span>
        </div>
        ${
          list.length
            ? `<div class="table-wrap"><table class="table inv-table">
                <thead><tr><th>Item / location</th><th>Stock / minimum</th><th>Status</th><th><span class="sr-only">Actions</span></th></tr></thead>
                <tbody>${list.map(rowHTML).join('')}</tbody>
              </table></div>`
            : `<div class="empty empty-sm">
                <div class="empty-icon">${icon.search}</div>
                <p class="muted">No items match these filters.</p>
                <button class="btn btn-ghost btn-sm" data-clear-filters style="margin-top:12px">Clear filters</button>
              </div>`
        }
      </div>`;
  }

  function alertBannerHTML() {
    const low = Inventory.lowStock();
    if (!low.length) return '';
    const names = low.slice(0, 3).map((i) => `<strong>${esc(i.name)}</strong>`).join(', ');
    const more = low.length > 3 ? ` and ${low.length - 3} more` : '';
    return `
      <div class="low-alert reveal" role="alert">
        <span class="low-alert-icon">${icon.alert}</span>
        <div>
          <strong>Low Stock: ${low.length} item${low.length === 1 ? ' is' : 's are'} below the minimum level</strong>
          <p>${names}${more}. Raise a purchase request to restock.</p>
        </div>
        <button class="btn btn-sm btn-ghost" data-show-low>Show only low stock</button>
      </div>`;
  }

  function statsHTML(all) {
    const low = all.filter(Inventory.isLow).length;
    const out = all.filter((i) => Inventory.isOut(i)).length;
    const locs = new Set(all.map((i) => i.location)).size;
    const tile = (tone, ic, value, label, filter, i) => `
      <button type="button" class="card stat reveal tone-${tone} ${filter && filters.stock === filter ? 'is-active' : ''}" data-stat-filter="${filter}" style="--d:${i * 50}ms">
        <span class="stat-icon">${ic}</span>
        <span class="stat-body"><span class="stat-value">${value}</span><span class="stat-label">${label}</span></span>
      </button>`;
    return `<section class="stats vendor-stats">
      ${tile('indigo', icon.box, all.length, 'Items tracked', '', 0)}
      ${tile('rose', icon.alert, low, 'Low stock', 'low', 1)}
      ${tile('amber', icon.out, out, 'Out of stock', '', 2)}
      ${tile('teal', icon.pin, locs, `Location${locs === 1 ? '' : 's'}`, '', 3)}
    </section>`;
  }

  function toolbarHTML() {
    const opt = (v, label, cur) => `<option value="${esc(v)}" ${v === cur ? 'selected' : ''}>${esc(label)}</option>`;
    const n = activeFilterCount();
    return `
      <div class="filters card reveal" style="--d:100ms" role="search">
        <div class="search search-inline">
          ${icon.search}
          <input type="search" id="if-q" placeholder="Search item, category or location…" value="${esc(filters.q)}" aria-label="Search inventory" />
        </div>
        <label class="filter"><span>Category</span>
          <select id="if-category">${opt('', 'All', filters.category)}${Inventory.CATEGORIES.map((c) => opt(c, c, filters.category)).join('')}</select>
        </label>
        <label class="filter"><span>Location</span>
          <select id="if-location">${opt('', 'All', filters.location)}${Inventory.locations().map((l) => opt(l, l, filters.location)).join('')}</select>
        </label>
        <label class="filter"><span>Stock</span>
          <select id="if-stock">${opt('', 'All', filters.stock)}${opt('low', 'Low stock', filters.stock)}${opt('ok', 'In stock', filters.stock)}</select>
        </label>
        <button class="btn btn-ghost btn-sm clear-btn" data-clear-filters ${n ? '' : 'hidden'}>${icon.x}<span>Clear (${n})</span></button>
      </div>`;
  }

  // ------------------------------------------------------------ Item form
  function openItemForm(app, existing, onSaved) {
    const v = existing || {};
    const val = (k) => esc(v[k] ?? '');
    const sel = (name, list, cur, placeholder) => `
      <select id="i-${name}" name="${name}">
        <option value="" ${cur ? '' : 'selected'} disabled>${placeholder}</option>
        ${list.map((x) => `<option ${x === cur ? 'selected' : ''}>${esc(x)}</option>`).join('')}
      </select>`;
    const body = `
      <form id="item-form" novalidate>
        <div class="form-alert" role="alert" hidden>${icon.info}<span></span></div>
        ${field('name', 'Item name', `<input id="i-name" name="name" maxlength="100" value="${val('name')}" placeholder="e.g. Shipping boxes (large)" autofocus />`)}
        <div class="form-row">
          ${field('category', 'Category', sel('category', Inventory.CATEGORIES, v.category, 'Choose a category'))}
          ${field('unit', 'Unit', sel('unit', Inventory.UNITS, v.unit, 'Choose a unit'))}
        </div>
        ${field(
          'location',
          'Location (warehouse)',
          `<input id="i-location" name="location" maxlength="60" value="${val('location')}" list="loc-list" placeholder="e.g. Warehouse A – Sydney" autocomplete="off" />
           <datalist id="loc-list">${Inventory.locations().map((l) => `<option value="${esc(l)}"></option>`).join('')}</datalist>`
        )}
        <div class="form-row">
          ${
            existing
              ? `<div class="form-field"><span class="label">Current stock</span><p class="readonly-val">${esc(v.currentStock)} ${esc(v.unit)}</p><p class="field-hint">Use Stock In / Stock Out to change it.</p></div>`
              : field('currentStock', 'Current stock', `<input id="i-currentStock" name="currentStock" type="number" min="0" step="1" inputmode="numeric" placeholder="0" />`)
          }
          ${field('minStock', 'Minimum stock level', `<input id="i-minStock" name="minStock" type="number" min="0" step="1" inputmode="numeric" value="${val('minStock')}" placeholder="0" />`, 'Low Stock alert when stock drops below this')}
        </div>
      </form>`;
    UI.modal({
      title: existing ? `Edit ${esc(existing.name)}` : 'Add inventory item',
      body,
      footer: `
        <button class="btn btn-ghost" data-close type="button">Cancel</button>
        <button class="btn btn-primary" type="submit" form="item-form">${existing ? 'Save changes' : `${icon.plus}<span>Add item</span>`}</button>`,
      onMount(el, close) {
        const form = el.querySelector('#item-form');
        UI.clearFieldErrorOnInput(form);
        form.addEventListener('submit', (e) => {
          e.preventDefault();
          el.querySelector('.form-alert').hidden = true;
          try {
            const data = Object.fromEntries(new FormData(form).entries());
            const user = Auth.current();
            const saved = existing ? Inventory.update(existing.id, data, user) : Inventory.create(data, user);
            close();
            app.toast(existing ? `${saved.name} updated` : `${saved.name} added`, 'success');
            if (Inventory.isLow(saved)) app.toast(`Low Stock: ${saved.name} is below its minimum level`, 'error');
            onSaved();
          } catch (err) {
            showErrors(el, form, err);
          }
        });
      },
    });
  }

  // ------------------------------------------------------------ Stock In / Out
  function openStockForm(app, item, type, onSaved) {
    const isIn = type === 'in';
    const body = `
      <form id="stock-form" novalidate>
        <div class="form-alert" role="alert" hidden>${icon.info}<span></span></div>
        <div class="stock-summary">
          <div><span class="muted">Item</span><strong>${esc(item.name)}</strong><small class="muted">${esc(item.location)}</small></div>
          <div><span class="muted">In stock now</span><strong>${esc(item.currentStock)} ${esc(item.unit)}</strong><small class="muted">Minimum ${esc(item.minStock)}</small></div>
        </div>
        ${field(
          'qty',
          `Quantity to ${isIn ? 'add' : 'remove'} (${esc(item.unit)})`,
          `<input id="i-qty" name="qty" type="number" min="1" step="1" inputmode="numeric" placeholder="0" ${isIn ? '' : `max="${esc(item.currentStock)}"`} autofocus />`
        )}
        <p class="stock-preview" id="stock-preview" aria-live="polite"></p>
        ${field('note', `Note <span class="muted">(optional)</span>`, `<input id="i-note" name="note" maxlength="200" placeholder="${isIn ? 'e.g. Delivery from BoxCo, PO 4471' : 'e.g. Issued to dispatch team'}" />`)}
      </form>`;
    UI.modal({
      title: isIn ? 'Stock In' : 'Stock Out',
      size: 'sm',
      body,
      footer: `
        <button class="btn btn-ghost" data-close type="button">Cancel</button>
        <button class="btn ${isIn ? 'btn-approve' : 'btn-primary'}" type="submit" form="stock-form">${isIn ? icon.in : icon.out}<span>${isIn ? 'Add stock' : 'Remove stock'}</span></button>`,
      onMount(el, close) {
        const form = el.querySelector('#stock-form');
        const preview = el.querySelector('#stock-preview');
        UI.clearFieldErrorOnInput(form);
        form.qty.addEventListener('input', () => {
          const q = Number(form.qty.value);
          if (!form.qty.value || !Number.isInteger(q) || q < 1) {
            preview.textContent = '';
            preview.className = 'stock-preview';
            return;
          }
          const after = isIn ? item.currentStock + q : item.currentStock - q;
          if (after < 0) {
            preview.textContent = `Only ${item.currentStock} ${item.unit} in stock.`;
            preview.className = 'stock-preview is-bad';
            return;
          }
          const low = after < item.minStock;
          preview.innerHTML = `New stock level: <strong>${after} ${esc(item.unit)}</strong>${low ? ' (below the minimum: Low Stock)' : ''}`;
          preview.className = `stock-preview ${low ? 'is-low' : 'is-ok'}`;
        });
        form.addEventListener('submit', (e) => {
          e.preventDefault();
          el.querySelector('.form-alert').hidden = true;
          try {
            const user = Auth.current();
            const wasLow = Inventory.isLow(Inventory.get(item.id) || item);
            const saved = isIn ? Inventory.stockIn(item.id, form.qty.value, form.note.value, user) : Inventory.stockOut(item.id, form.qty.value, form.note.value, user);
            close();
            const q = Number(form.qty.value);
            app.toast(`${isIn ? 'Added' : 'Removed'} ${q} ${saved.unit} ${isIn ? 'to' : 'from'} ${saved.name}. Now ${saved.currentStock}.`, 'success');
            if (Inventory.isLow(saved) && !wasLow) app.toast(`Low Stock: ${saved.name} dropped below ${saved.minStock} ${saved.unit}`, 'error');
            if (!Inventory.isLow(saved) && wasLow) app.toast(`${saved.name} is back above its minimum level`, 'info');
            onSaved();
          } catch (err) {
            showErrors(el, form, err);
          }
        });
      },
    });
  }

  function confirmDelete(app, item, onDeleted) {
    UI.modal({
      title: 'Delete item?',
      size: 'sm',
      body: `<p>Delete <strong>${esc(item.name)}</strong> (${esc(item.currentStock)} ${esc(item.unit)} at ${esc(item.location)}) and its stock history? This can't be undone.</p>`,
      footer: `
        <button class="btn btn-ghost" data-close type="button">Cancel</button>
        <button class="btn btn-danger-solid" data-confirm type="button">${icon.trash}<span>Delete item</span></button>`,
      onMount(el, close) {
        el.querySelector('[data-confirm]').addEventListener('click', () => {
          Inventory.remove(item.id);
          close();
          app.toast(`${item.name} deleted`, 'info');
          onDeleted();
        });
      },
    });
  }

  // ------------------------------------------------------------ View
  OpsViews.inventory = {
    title: 'Inventory',
    crumb: 'Operations',
    render() {
      const all = Inventory.list();
      return `<div class="inv-page">
        <div class="page-head reveal">
          <div>
            <h2>Inventory</h2>
            <p class="muted">Stock levels by location. Items below their minimum level are flagged as Low Stock.</p>
          </div>
          <div class="page-actions">
            <button class="btn btn-primary" data-add-item>${icon.plus}<span>Add item</span></button>
          </div>
        </div>
        ${alertBannerHTML()}
        ${all.length ? statsHTML(all) + toolbarHTML() : ''}
        <div id="inv-table">${tableHTML()}</div>
      </div>`;
    },

    mount(root, app) {
      // Handlers live on .inv-page, which is replaced on every render.
      const page = root.querySelector('.inv-page');
      const tableEl = page.querySelector('#inv-table');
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
          b.classList.toggle('is-active', !!b.dataset.statFilter && b.dataset.statFilter === filters.stock)
        );
      };
      const setStockFilter = (val) => {
        filters.stock = val;
        const s = page.querySelector('#if-stock');
        if (s) s.value = val;
        redrawTable();
      };

      const q = page.querySelector('#if-q');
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
        ['#if-category', 'category'],
        ['#if-location', 'location'],
        ['#if-stock', 'stock'],
      ].forEach(([sel, key]) => {
        const el = page.querySelector(sel);
        if (el)
          el.addEventListener('change', () => {
            filters[key] = el.value;
            redrawTable();
          });
      });

      const withItem = (id, fn) => {
        const item = Inventory.get(id);
        if (!item) return app.toast('That item no longer exists', 'error');
        fn(item);
      };

      page.addEventListener('click', (e) => {
        const t = e.target;
        if (t.closest('[data-add-item]')) return openItemForm(app, null, rerenderAll);
        if (t.closest('[data-show-low]')) return setStockFilter('low');
        if (t.closest('[data-clear-filters]')) {
          Object.keys(filters).forEach((k) => (filters[k] = ''));
          return rerenderAll();
        }
        const stat = t.closest('[data-stat-filter]');
        if (stat) {
          const f = stat.dataset.statFilter;
          if (f) setStockFilter(filters.stock === f ? '' : f);
          return;
        }
        let b;
        if ((b = t.closest('[data-stock-in]'))) return withItem(b.dataset.stockIn, (i) => openStockForm(app, i, 'in', rerenderAll));
        if ((b = t.closest('[data-stock-out]'))) return withItem(b.dataset.stockOut, (i) => openStockForm(app, i, 'out', rerenderAll));
        if ((b = t.closest('[data-raise]'))) return withItem(b.dataset.raise, (i) => raiseRequest(app, i));
        if ((b = t.closest('[data-edit]'))) return withItem(b.dataset.edit, (i) => openItemForm(app, i, rerenderAll));
        if ((b = t.closest('[data-delete]'))) return withItem(b.dataset.delete, (i) => confirmDelete(app, i, rerenderAll));
      });
    },
  };

  window.OpsInventory = {
    raiseRequest,
    setFilters(f) {
      Object.keys(filters).forEach((k) => (filters[k] = ''));
      Object.assign(filters, f);
    },
  };
})();
