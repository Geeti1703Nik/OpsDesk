/**
 * Dashboard: greeting, six summary cards (each opens the matching filtered
 * list), recent request activity and quick actions.
 */
(function () {
  'use strict';

  const { esc } = UI;

  const icon = {
    doc: '<svg viewBox="0 0 24 24"><path d="M6 2h9l5 5v13a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2z"/><path d="M14 2v6h6M8 13h8M8 17h5"/></svg>',
    clock: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
    check: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M8 12.5l2.5 2.5L16 9.5"/></svg>',
    wallet: '<svg viewBox="0 0 24 24"><path d="M20 7H5a2 2 0 0 1 0-4h13v4"/><path d="M3 5v14a2 2 0 0 0 2 2h15V7"/><circle cx="16" cy="14" r="1.5"/></svg>',
    alert: '<svg viewBox="0 0 24 24"><path d="M10.3 3.9L1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/><path d="M12 9v4M12 17h.01"/></svg>',
    calendar: '<svg viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/></svg>',
    vendor: '<svg viewBox="0 0 24 24"><path d="M3 21h18M5 21V8l7-5 7 5v13"/><path d="M9 21v-6h6v6"/></svg>',
    box: '<svg viewBox="0 0 24 24"><path d="M21 8l-9-5-9 5v8l9 5 9-5z"/><path d="M3 8l9 5 9-5M12 13v8"/></svg>',
    globe: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18"/></svg>',
    search: '<svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3"/></svg>',
    chart: '<svg viewBox="0 0 24 24"><path d="M3 3v18h18"/><path d="M7 15l4-4 3 3 5-6"/></svg>',
    arrow: '<svg viewBox="0 0 24 24"><path d="M5 12h14M13 6l6 6-6 6"/></svg>',
  };

  function greeting() {
    const h = new Date().getHours();
    return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
  }

  const plural = (n, one, many) => `${n} ${n === 1 ? one : many || one + 's'}`;

  /**
   * Count a number up from 0. The final value is already in the HTML, so if
   * the tab is hidden or motion is reduced we simply leave it there.
   */
  function countUp(el, to, fmt) {
    if (!to || document.hidden || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const dur = 800;
    const start = performance.now();
    const step = (t) => {
      const p = Math.min(1, (t - start) / dur);
      const v = to * (1 - Math.pow(1 - p, 3));
      el.textContent = fmt(p < 1 ? (Number.isInteger(to) ? Math.round(v) : v) : to);
      if (p < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }

  const ACTION_TEXT = { submitted: 'submitted', approved: 'approved', rejected: 'rejected', commented: 'commented on' };

  function activityHTML(user) {
    const items = Requests.recentActivity(user, 6);
    if (!items.length) {
      return `<div class="empty empty-sm">
        <div class="empty-icon">${icon.clock}</div>
        <p class="muted">No activity yet. New purchase requests and approvals will appear here.</p>
      </div>`;
    }
    return `<ul class="activity">${items
      .map(
        (a, i) => `
      <li style="--i:${i}">
        <button type="button" class="activity-item" data-open-request="${esc(a.request.id)}">
          <span class="act-dot act-${esc(a.action)}"></span>
          <span class="act-body">
            <span><strong>${esc(a.byName)}</strong> ${esc(ACTION_TEXT[a.action] || a.action)} <span class="pr-id">${esc(a.request.number)}</span></span>
            <small class="muted">${a.text ? esc(a.text) : `${esc(a.request.itemName)} · ${esc(UI.money(a.request.estimatedCost, a.request.currency))}`}</small>
          </span>
          <time class="muted" datetime="${esc(a.at)}" title="${esc(UI.dateTime(a.at))}">${esc(UI.timeAgo(a.at))}</time>
        </button>
      </li>`
      )
      .join('')}</ul>`;
  }

  OpsViews.dashboard = {
    title: 'Dashboard',
    crumb: 'Overview',
    render() {
      const user = Auth.current();
      const s = Store.getSettings();
      const sum = Reports.summary(user);
      const cur = Reports.currency();
      const manager = Requests.isManager(user);
      const monthName = new Date().toLocaleDateString(undefined, { month: 'long' });
      const today = new Date().toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' });

      const cards = [
        {
          key: 'total', tone: 'indigo', icon: icon.doc, label: 'Total Requests', value: sum.totalRequests,
          sub: manager ? 'Across the department' : 'Raised by you',
        },
        {
          key: 'pending', tone: 'yellow', icon: icon.clock, label: 'Pending Approvals', value: sum.pending,
          sub: sum.pendingForMe ? `${plural(sum.pendingForMe, 'needs', 'need')} your review` : 'None waiting on you',
          urgent: sum.pendingForMe > 0,
        },
        {
          key: 'approved', tone: 'green', icon: icon.check, label: 'Approved This Month', value: sum.approvedThisMonth,
          sub: `${UI.money(sum.approvedThisMonthValue, cur)} approved in ${monthName}`,
        },
        {
          key: 'spend', tone: 'indigo', icon: icon.wallet, label: 'Total Spend', value: sum.totalSpend, money: true,
          sub: `${plural(sum.approvedCount, 'approved request')}, all time`,
        },
        {
          key: 'low', tone: 'rose', icon: icon.alert, label: 'Low-Stock Items', value: sum.lowStock,
          sub: sum.lowStock ? (sum.outOfStock ? `${sum.outOfStock} out of stock` : 'Below minimum level') : 'All above minimum',
          urgent: sum.lowStock > 0,
        },
        {
          key: 'contracts', tone: 'amber', icon: icon.calendar, label: 'Contracts Expiring Soon', value: sum.expiring,
          sub: `Within ${Vendors.EXPIRY_WARNING_DAYS} days${sum.expired ? ` · ${sum.expired} already expired` : ''}`,
        },
      ].filter((c) => manager || !['pending', 'approved'].includes(c.key)); // approval cards are for managers only

      return `<div class="dash-page">
        <section class="hero reveal">
          <div>
            <span class="hero-date">${esc(today)}</span>
            <h2>${greeting()}, ${esc(user.fullName.split(' ')[0])}</h2>
            <p>Here's what's happening across ${esc(s.companyName)} ${esc(s.department)} today.</p>
          </div>
          <div class="hero-art" aria-hidden="true"><span></span><span></span><span></span></div>
        </section>

        <div class="search dash-search reveal" id="dash-search" role="search" style="--d:40ms">
          ${icon.search}
          <input type="search" placeholder="Search requests, vendors and inventory…" autocomplete="off" maxlength="100"
            role="combobox" aria-label="Search requests, vendors and inventory" aria-autocomplete="list" aria-expanded="false" aria-controls="dash-results" />
          <kbd aria-hidden="true">Ctrl K</kbd>
          <div class="gs-panel" id="dash-results" role="listbox" aria-label="Search results" hidden></div>
        </div>

        <section class="dash-cards ${manager ? '' : 'dash-cards-4'}" aria-label="Summary">
          ${cards
            .map(
              (c, i) => `
            <button type="button" class="card dash-card reveal tone-${c.tone} ${c.urgent ? 'is-urgent' : ''}" data-card="${c.key}" style="--d:${i * 50}ms">
              <span class="dash-card-top">
                <span class="stat-icon">${c.icon}</span>
                <span class="dash-go" aria-hidden="true">${icon.arrow}</span>
              </span>
              <span class="dash-label">${esc(c.label)}</span>
              <span class="dash-value" data-count-to="${c.value}" data-money="${c.money ? 1 : ''}">${c.money ? esc(UI.money(c.value, cur)) : c.value}</span>
              <span class="dash-sub">${esc(c.sub)}</span>
            </button>`
            )
            .join('')}
        </section>

        <section class="grid-2">
          <div class="card reveal" style="--d:320ms">
            <div class="card-head">
              <h3>Recent activity</h3>
              <a class="link small" href="#/purchase-requests">All requests</a>
            </div>
            ${activityHTML(user)}
          </div>
          <div class="card reveal" style="--d:380ms">
            <div class="card-head"><h3>Quick actions</h3></div>
            <div class="quick">
              <button type="button" class="quick-item" data-quick="request">
                <span class="qi tone-indigo">${icon.doc}</span>
                <span><strong>New purchase request</strong><small>Raise a request for approval</small></span>
              </button>
              <a href="#/vendors" class="quick-item">
                <span class="qi tone-teal">${icon.vendor}</span>
                <span><strong>Vendors</strong><small>Contacts, contracts and ratings</small></span>
              </a>
              <button type="button" class="quick-item" data-quick="companies">
                <span class="qi tone-teal">${icon.globe}</span>
                <span><strong>Famous companies</strong><small>Choose from ${Companies.count} and add them as vendors</small></span>
              </button>
              <a href="#/inventory" class="quick-item">
                <span class="qi tone-amber">${icon.box}</span>
                <span><strong>Update stock</strong><small>Record items in or out</small></span>
              </a>
              <a href="#/reports" class="quick-item">
                <span class="qi tone-rose">${icon.chart}</span>
                <span><strong>View reports</strong><small>Spend, status and CSV exports</small></span>
              </a>
            </div>
          </div>
        </section>
      </div>`;
    },

    mount(root, app) {
      const page = root.querySelector('.dash-page');
      OpsSearch.connectDashboard(page.querySelector('#dash-search'));
      const cur = Reports.currency();
      page.querySelectorAll('[data-count-to]').forEach((el) => {
        const money = !!el.dataset.money;
        countUp(el, Number(el.dataset.countTo), (v) => (money ? UI.money(v, cur) : String(v)));
      });

      const go = {
        total: () => (OpsRequests.setFilters({}), (location.hash = '#/purchase-requests')),
        pending: () => (OpsRequests.setFilters({ status: 'pending' }), (location.hash = '#/purchase-requests')),
        approved: () => (OpsRequests.setFilters({ status: 'approved' }), (location.hash = '#/purchase-requests')),
        spend: () => (location.hash = '#/reports'),
        low: () => (OpsInventory.setFilters({ stock: 'low' }), (location.hash = '#/inventory')),
        contracts: () => (OpsVendors.setFilters({ contract: 'expiring' }), (location.hash = '#/vendors')),
      };

      page.addEventListener('click', (e) => {
        const card = e.target.closest('[data-card]');
        if (card) return go[card.dataset.card]();
        const act = e.target.closest('[data-open-request]');
        if (act) return OpsRequests.openDetails(app, act.dataset.openRequest);
        if (e.target.closest('[data-quick="companies"]')) return OpsVendors.openDirectory(app, () => app.render());
        if (e.target.closest('[data-quick="request"]')) {
          OpsRequests.openCreateForm(app, () => {
            app.render();
            app.updateBadges();
          });
        }
      });
    },
  };
})();
