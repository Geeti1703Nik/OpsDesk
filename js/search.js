/**
 * Global search: purchase requests, vendors and inventory in one list. It's a
 * large bar on the dashboard and a small one in the top bar everywhere else. Results follow the same rules as the pages themselves, so an
 * employee only ever finds their own requests.
 */
(function () {
  'use strict';

  const { esc } = UI;
  const topbar = document.querySelector('.topbar');
  const toggle = document.getElementById('search-btn');
  const PER_GROUP = 5;

  const icon = {
    requests: '<svg viewBox="0 0 24 24"><path d="M6 2h9l5 5v13a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2z"/><path d="M14 2v6h6M8 13h8M8 17h5"/></svg>',
    vendors: '<svg viewBox="0 0 24 24"><path d="M3 21h18M5 21V8l7-5 7 5v13"/><path d="M9 21v-6h6v6"/></svg>',
    inventory: '<svg viewBox="0 0 24 24"><path d="M21 8l-9-5-9 5v8l9 5 9-5z"/><path d="M3 8l9 5 9-5M12 13v8"/></svg>',
  };

  icon.companies = icon.vendors;

  /** Go to a page, or redraw it if we're already there. */
  function goTo(route) {
    if (location.hash === '#/' + route) window.OpsDesk.render();
    else location.hash = '#/' + route;
  }

  const GROUPS = [
    {
      key: 'requests',
      label: 'Purchase requests',
      find: (q, user) => Requests.visibleTo(user).filter((r) => Requests.matches(r, q)),
      title: (r) => r.itemName,
      sub: (r) => `${r.number} · ${r.vendor} · ${r.requesterName}`,
      side: (r) => UI.badge(r.status),
      open: (r) => window.OpsRequests.openDetails(window.OpsDesk, r.id),
      all: (q) => (window.OpsRequests.setFilters({ q }), goTo('purchase-requests')),
    },
    {
      key: 'vendors',
      label: 'Vendors',
      find: (q) => Vendors.list().filter((v) => Vendors.matches(v, q)),
      title: (v) => v.name,
      sub: (v) => [v.category, v.contactPerson, v.city].filter(Boolean).join(' · '),
      side: () => '',
      open: (v) => (window.OpsVendors.setFilters({ q: v.name }), goTo('vendors')),
      all: (q) => (window.OpsVendors.setFilters({ q }), goTo('vendors')),
    },
    {
      key: 'inventory',
      label: 'Inventory',
      find: (q) => Inventory.list().filter((i) => Inventory.matches(i, q)),
      title: (i) => i.name,
      sub: (i) => `${i.currentStock} ${i.unit} · ${i.location}`,
      side: (i) => (Inventory.isLow(i) ? '<span class="gs-low">Low stock</span>' : ''),
      open: (i) => (window.OpsInventory.setFilters({ q: i.name, location: i.location }), goTo('inventory')),
      all: (q) => (window.OpsInventory.setFilters({ q }), goTo('inventory')),
    },
    {
      key: 'companies',
      label: 'Famous companies you can add',
      find: (q) => Companies.available({ q }),
      title: (c) => c.name,
      sub: (c) => `${c.category} · ${Companies.place(c)}`,
      side: () => '',
      open: (c) => window.OpsVendors.openDirectory(window.OpsDesk, () => window.OpsDesk.render(), c.name),
      all: (q) => window.OpsVendors.openDirectory(window.OpsDesk, () => window.OpsDesk.render(), q),
    },
  ];

  /** Escape text and mark the part that matched. */
  function mark(text, q) {
    const s = String(text ?? '');
    const at = s.toLowerCase().indexOf(q.toLowerCase());
    if (at < 0) return esc(s);
    return `${esc(s.slice(0, at))}<mark>${esc(s.slice(at, at + q.length))}</mark>${esc(s.slice(at + q.length))}`;
  }

  /**
   * Connect a search box (an input plus a results panel). `onClear` runs when
   * the search is finished or cancelled. Returns { clear, close, focus, contains }.
   */
  function connect(box, onClear = () => {}) {
    const input = box.querySelector('input');
    const panel = box.querySelector('.gs-panel');
    let options = []; // what each visible option does when chosen
    let active = -1;
    let timer;

    function option(cls, run, html) {
      options.push(run);
      const n = options.length - 1;
      return `<div class="gs-item ${cls}" role="option" id="${panel.id}-${n}" data-opt="${n}" aria-selected="false">${html}</div>`;
    }

    function draw() {
      const user = Auth.current();
      const q = input.value.trim();
      options = [];
      active = -1;
      input.removeAttribute('aria-activedescendant');
      if (!user || !q) return close();

      const html = GROUPS.map((g) => {
        const found = g.find(q, user);
        if (!found.length) return '';
        const items = found.slice(0, PER_GROUP).map((x) =>
          option(
            '',
            () => g.open(x),
            `<span class="gs-icon gs-${g.key}">${icon[g.key]}</span>
             <span class="gs-text"><strong>${mark(g.title(x), q)}</strong><small>${mark(g.sub(x), q)}</small></span>
             ${g.side(x)}`
          )
        );
        if (found.length > PER_GROUP) items.push(option('gs-all', () => g.all(q), `View all ${found.length} in ${esc(g.label)}`));
        return `<div role="group" aria-label="${esc(g.label)}">
          <div class="gs-head" aria-hidden="true"><span>${esc(g.label)}</span><span>${found.length}</span></div>${items.join('')}</div>`;
      }).join('');

      panel.innerHTML = html || `<p class="gs-empty">Nothing found for “${esc(q)}”.</p>`;
      panel.hidden = false;
      panel.scrollTop = 0;
      input.setAttribute('aria-expanded', 'true');
    }

    function close() {
      panel.hidden = true;
      input.setAttribute('aria-expanded', 'false');
      input.removeAttribute('aria-activedescendant');
    }

    /** Empty the box and hide the results. */
    function clear() {
      clearTimeout(timer);
      input.value = '';
      panel.innerHTML = '';
      options = [];
      active = -1;
      close();
      onClear();
    }

    function setActive(n) {
      if (!options.length) return;
      active = (n + options.length) % options.length;
      panel.querySelectorAll('[data-opt]').forEach((el, i) => {
        el.classList.toggle('is-active', i === active);
        el.setAttribute('aria-selected', String(i === active));
        if (i === active) el.scrollIntoView({ block: 'nearest' });
      });
      input.setAttribute('aria-activedescendant', `${panel.id}-${active}`);
    }

    function choose(n) {
      const run = options[n];
      if (!run) return;
      clear();
      input.blur();
      run();
    }

    input.addEventListener('input', () => {
      clearTimeout(timer);
      timer = setTimeout(draw, 120);
    });
    input.addEventListener('focus', () => {
      if (input.value.trim()) draw();
    });
    input.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        if (panel.hidden) draw();
        e.preventDefault();
        if (e.key === 'ArrowDown') setActive(active + 1);
        else setActive(active < 0 ? -1 : active - 1);
      } else if (e.key === 'Enter') {
        e.preventDefault();
        clearTimeout(timer);
        const picked = active;
        if (picked < 0) draw(); // Enter pressed before the results caught up
        choose(picked < 0 ? 0 : picked);
      } else if (e.key === 'Escape') {
        e.preventDefault();
        clear();
        input.blur();
      }
    });

    // Keep focus in the box while clicking a result.
    panel.addEventListener('mousedown', (e) => e.preventDefault());
    panel.addEventListener('click', (e) => {
      const el = e.target.closest('[data-opt]');
      if (el) choose(Number(el.dataset.opt));
    });

    return {
      clear,
      close,
      contains: (el) => box.contains(el),
      focus() {
        input.focus();
        input.select();
      },
    };
  }

  // ---- Top bar (every page except the dashboard) ----
  function showOnMobile(on) {
    topbar.classList.toggle('search-open', on);
    toggle.setAttribute('aria-expanded', String(on));
  }
  const small = connect(document.getElementById('global-search'), () => showOnMobile(false));
  let big = null; // the dashboard's bar, while the dashboard is open

  toggle.addEventListener('click', () => {
    if (topbar.classList.contains('search-open')) return small.clear();
    showOnMobile(true);
    small.focus();
  });

  document.addEventListener('click', (e) => {
    if (!small.contains(e.target) && !toggle.contains(e.target)) {
      small.close();
      showOnMobile(false);
    }
    if (big && !big.contains(e.target)) big.close();
  });

  // Ctrl+K / Cmd+K jumps to search from anywhere (but not over an open dialog).
  document.addEventListener('keydown', (e) => {
    if (!(e.ctrlKey || e.metaKey) || e.altKey || e.key.toLowerCase() !== 'k') return;
    if (document.documentElement.dataset.auth !== 'in' || document.body.classList.contains('modal-open')) return;
    e.preventDefault();
    if (document.documentElement.dataset.page === 'dashboard' && big) return big.focus();
    showOnMobile(true);
    small.focus();
  });

  window.OpsSearch = {
    clear: () => small.clear(),
    /** Connect the large bar each time the dashboard is drawn. */
    connectDashboard(box) {
      big = connect(box);
    },
  };
})();
