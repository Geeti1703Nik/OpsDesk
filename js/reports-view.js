/**
 * Reports page: a period filter, four charts (spend by vendor, requests by
 * status, monthly spend trend, requests by priority) and CSV exports.
 */
(function () {
  'use strict';

  const { esc } = UI;
  let period = '12m';

  const icon = {
    download: '<svg viewBox="0 0 24 24"><path d="M12 3v12M7 10l5 5 5-5M5 21h14"/></svg>',
    doc: '<svg viewBox="0 0 24 24"><path d="M6 2h9l5 5v13a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2z"/><path d="M14 2v6h6"/></svg>',
    box: '<svg viewBox="0 0 24 24"><path d="M21 8l-9-5-9 5v8l9 5 9-5z"/><path d="M3 8l9 5 9-5M12 13v8"/></svg>',
    info: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 8v4M12 16h.01"/></svg>',
  };

  // Status colors are the fixed status palette, paired with names + counts in the legend.
  const STATUS_COLOR = { pending: 'var(--viz-warning)', approved: 'var(--viz-good)', rejected: 'var(--viz-critical)' };

  const periodLabel = () => Reports.PERIODS.find(([k]) => k === period)[1].toLowerCase();

  function vendorCard(user, cur) {
    const rows = Reports.spendByVendor(user, period);
    return Charts.card({
      id: 'r-vendor',
      title: 'Spending by vendor',
      subtitle: `Approved requests, ${periodLabel()}`,
      empty: rows.length ? '' : 'No approved requests in this period yet.',
      chart: Charts.hbars(
        rows.map((r) => ({
          label: r.vendor,
          value: r.total,
          valueText: UI.money(r.total, cur),
          sub: `${r.count} approved request${r.count === 1 ? '' : 's'}`,
        }))
      ),
      tableHTML: Charts.table(
        [{ label: 'Vendor' }, { label: 'Approved requests', num: true }, { label: 'Spend', num: true }],
        rows.map((r) => [r.vendor, r.count, UI.money(r.total, cur)])
      ),
    });
  }

  function statusCard(user) {
    const rows = Reports.byStatus(user, period);
    const total = rows.reduce((s, r) => s + r.count, 0);
    return Charts.card({
      id: 'r-status',
      title: 'Requests by status',
      subtitle: `Raised ${periodLabel()}`,
      empty: total ? '' : 'No requests in this period yet.',
      chart: Charts.donut(
        rows.map((r) => ({ label: UI.STATUS[r.status].label, value: r.count, color: STATUS_COLOR[r.status] })),
        { centerValue: String(total), centerLabel: total === 1 ? 'request' : 'requests' }
      ),
      tableHTML: Charts.table(
        [{ label: 'Status' }, { label: 'Requests', num: true }, { label: 'Share', num: true }],
        rows.map((r) => [UI.STATUS[r.status].label, r.count, total ? Math.round((r.count / total) * 100) + '%' : '0%'])
      ),
    });
  }

  function trendCard(user, cur, months) {
    const any = months.some((m) => m.total > 0);
    return Charts.card({
      id: 'r-trend',
      title: 'Monthly spending trend',
      subtitle: 'Approved spend by month approved',
      cls: 'viz-wide',
      empty: any ? '' : 'No approved spend yet. The trend appears once requests are approved.',
      chart: '<div class="viz-line-host" id="trend-host"></div>',
      tableHTML: Charts.table(
        [{ label: 'Month' }, { label: 'Approved requests', num: true }, { label: 'Spend', num: true }],
        months.map((m) => [m.date.toLocaleDateString(undefined, { month: 'long', year: 'numeric' }), m.count, UI.money(m.total, cur)])
      ),
    });
  }

  function priorityCard(user) {
    const rows = Reports.byPriority(user, period);
    const total = rows.reduce((s, r) => s + r.count, 0);
    return Charts.card({
      id: 'r-priority',
      title: 'Requests by priority',
      subtitle: `Raised ${periodLabel()}`,
      empty: total ? '' : 'No requests in this period yet.',
      chart: Charts.columns(
        rows.map((r) => ({
          label: r.priority,
          value: r.count,
          valueText: `${r.count} request${r.count === 1 ? '' : 's'}`,
          sub: total ? `${Math.round((r.count / total) * 100)}% of requests` : '',
        }))
      ),
      tableHTML: Charts.table(
        [{ label: 'Priority' }, { label: 'Requests', num: true }],
        rows.map((r) => [r.priority, r.count])
      ),
    });
  }

  OpsViews.reports = {
    title: 'Reports',
    crumb: 'Insights',
    render() {
      const user = Auth.current();
      const cur = Reports.currency();
      const months = Reports.monthlySpend(user, period);
      const manager = Requests.isManager(user);
      return `<div class="reports-page">
        <div class="page-head reveal">
          <div>
            <h2>Reports</h2>
            <p class="muted">${manager ? 'Spend and request insights across the department.' : 'Insights from the requests you have raised.'}</p>
          </div>
          <div class="page-actions wrap">
            <button class="btn btn-ghost" data-export="requests">${icon.download}<span>Requests CSV</span></button>
            <button class="btn btn-ghost" data-export="inventory">${icon.download}<span>Inventory CSV</span></button>
          </div>
        </div>

        ${OpsAIInsights.panelHTML(user)}

        <div class="report-filters card reveal" style="--d:40ms">
          <div class="seg-tabs" role="radiogroup" aria-label="Period">
            ${Reports.PERIODS.map(
              ([k, label]) => `<button type="button" role="radio" aria-checked="${k === period}" class="${k === period ? 'on' : ''}" data-period="${k}">${esc(label)}</button>`
            ).join('')}
          </div>
          <p class="muted small report-note">${icon.info}<span>Spend = estimated cost of approved requests.${manager ? '' : ' Only your own requests are included.'}</span></p>
        </div>

        <div class="viz-grid">
          ${vendorCard(user, cur)}
          ${statusCard(user)}
          ${trendCard(user, cur, months)}
          ${priorityCard(user)}
        </div>
      </div>`;
    },

    mount(root, app) {
      const page = root.querySelector('.reports-page');
      const user = Auth.current();
      const cur = Reports.currency();
      Charts.mountCards(page);
      OpsAIInsights.mount(page, app);

      // Line chart is drawn to its container's width; redraw when that changes.
      const host = page.querySelector('#trend-host');
      if (host) {
        const months = Reports.monthlySpend(user, period);
        const points = months.map((m) => ({
          label: m.date.toLocaleDateString(undefined, { month: 'short' }),
          longLabel: m.date.toLocaleDateString(undefined, { month: 'long', year: 'numeric' }),
          value: m.total,
          valueText: UI.money(m.total, cur),
          sub: `${m.count} approved request${m.count === 1 ? '' : 's'}`,
        }));
        const draw = () => Charts.line(host, points, { format: (v) => Charts.compactMoney(v, cur), currency: cur });
        draw();
        let lastW = host.clientWidth;
        const ro = new ResizeObserver(() => {
          if (!host.isConnected) return ro.disconnect();
          if (Math.abs(host.clientWidth - lastW) > 4) {
            lastW = host.clientWidth;
            draw();
          }
        });
        ro.observe(host);
      }

      page.addEventListener('click', (e) => {
        const p = e.target.closest('[data-period]');
        if (p) {
          period = p.dataset.period;
          return app.render();
        }
        const ex = e.target.closest('[data-export]');
        if (!ex) return;
        if (ex.dataset.export === 'requests') {
          const n = Requests.visibleTo(user).length;
          if (!n) return app.toast('There are no purchase requests to export yet', 'info');
          Reports.download(`opsdesk-purchase-requests-${Reports.stamp()}.csv`, Reports.requestsCSV(user));
          app.toast(`Exported ${n} purchase request${n === 1 ? '' : 's'}`, 'success');
        } else {
          const n = Inventory.list().length;
          if (!n) return app.toast('There are no inventory items to export yet', 'info');
          Reports.download(`opsdesk-inventory-${Reports.stamp()}.csv`, Reports.inventoryCSV());
          app.toast(`Exported ${n} inventory item${n === 1 ? '' : 's'}`, 'success');
        }
      });
    },
  };
})();
