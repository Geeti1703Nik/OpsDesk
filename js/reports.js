/**
 * Report data: dashboard figures, chart series and CSV export.
 *
 * Everything respects request visibility: Managers see all requests,
 * Employees only their own (Requests.visibleTo).
 *
 * "Spend" means the estimated cost of APPROVED requests, dated by when they
 * were approved (decidedAt). Pending and rejected requests are not spend.
 */
(function (global) {
  'use strict';

  const pad = (n) => String(n).padStart(2, '0');
  const monthKey = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
  const approvedAt = (r) => new Date(r.decidedAt || r.updatedAt || r.createdAt);

  /** Start date for a period id, or null for all time. */
  function periodStart(period) {
    const now = new Date();
    if (period === '30d') return new Date(now.getFullYear(), now.getMonth(), now.getDate() - 29);
    if (period === '90d') return new Date(now.getFullYear(), now.getMonth(), now.getDate() - 89);
    if (period === '12m') return new Date(now.getFullYear(), now.getMonth() - 11, 1);
    if (period === 'ytd') return new Date(now.getFullYear(), 0, 1);
    return null;
  }

  const PERIODS = [
    ['30d', 'Last 30 days'],
    ['90d', 'Last 90 days'],
    ['12m', 'Last 12 months'],
    ['ytd', 'This year'],
    ['all', 'All time'],
  ];

  const Reports = {
    PERIODS,

    currency() {
      return Store.getSettings().currency;
    },

    /** The six dashboard figures. */
    summary(user) {
      const reqs = Requests.visibleTo(user);
      const now = new Date();
      const thisMonth = monthKey(now);
      const approved = reqs.filter((r) => r.status === 'approved');
      const pending = reqs.filter((r) => r.status === 'pending');
      const vendors = Store.list('vendors');
      const states = vendors.map((v) => Vendors.contractStatus(v).state);
      return {
        totalRequests: reqs.length,
        pending: pending.length,
        pendingForMe: Requests.isManager(user) ? pending.filter((r) => Requests.canDecide(r, user)).length : 0,
        approvedThisMonth: approved.filter((r) => monthKey(approvedAt(r)) === thisMonth).length,
        approvedThisMonthValue: approved
          .filter((r) => monthKey(approvedAt(r)) === thisMonth)
          .reduce((s, r) => s + Number(r.estimatedCost || 0), 0),
        totalSpend: approved.reduce((s, r) => s + Number(r.estimatedCost || 0), 0),
        approvedCount: approved.length,
        lowStock: Inventory.lowStock().length,
        outOfStock: Inventory.list().filter((i) => Inventory.isOut(i)).length,
        expiring: states.filter((s) => s === 'expiring').length,
        expired: states.filter((s) => s === 'expired').length,
      };
    },

    /** Requests visible to the user, created within the period. */
    requestsIn(user, period) {
      const start = periodStart(period);
      const reqs = Requests.visibleTo(user);
      return start ? reqs.filter((r) => new Date(r.createdAt) >= start) : reqs;
    },

    /** Approved spend by vendor within the period (by approval date), largest first. */
    spendByVendor(user, period, limit = 8) {
      const start = periodStart(period);
      const map = new Map();
      Requests.visibleTo(user)
        .filter((r) => r.status === 'approved' && (!start || approvedAt(r) >= start))
        .forEach((r) => {
          const cur = map.get(r.vendor) || { vendor: r.vendor, total: 0, count: 0 };
          cur.total += Number(r.estimatedCost || 0);
          cur.count += 1;
          map.set(r.vendor, cur);
        });
      const rows = [...map.values()].sort((a, b) => b.total - a.total);
      if (rows.length <= limit) return rows;
      // Fold the tail into "Other" rather than inventing more bars.
      const head = rows.slice(0, limit - 1);
      const tail = rows.slice(limit - 1);
      head.push({
        vendor: `Other (${tail.length} vendors)`,
        total: tail.reduce((s, r) => s + r.total, 0),
        count: tail.reduce((s, r) => s + r.count, 0),
      });
      return head;
    },

    byStatus(user, period) {
      const reqs = Reports.requestsIn(user, period);
      return Requests.STATUSES.map((s) => ({ status: s, count: reqs.filter((r) => r.status === s).length }));
    },

    byPriority(user, period) {
      const reqs = Reports.requestsIn(user, period);
      return Requests.PRIORITIES.map((p) => ({ priority: p, count: reqs.filter((r) => r.priority === p).length }));
    },

    /**
     * Approved spend per calendar month. Covers the period (at least the last
     * 6 months so the trend has shape; "all" starts at the first approval).
     */
    monthlySpend(user, period) {
      const approved = Requests.visibleTo(user).filter((r) => r.status === 'approved');
      const now = new Date();
      let start = periodStart(period);
      if (period === 'all') {
        const first = approved.map(approvedAt).sort((a, b) => a - b)[0];
        start = first || new Date(now.getFullYear(), now.getMonth() - 5, 1);
      }
      const sixBack = new Date(now.getFullYear(), now.getMonth() - 5, 1);
      if (!start || start > sixBack) start = sixBack;

      const months = [];
      for (let d = new Date(start.getFullYear(), start.getMonth(), 1); d <= now; d = new Date(d.getFullYear(), d.getMonth() + 1, 1)) {
        months.push({ key: monthKey(d), date: d, total: 0, count: 0 });
      }
      const byKey = new Map(months.map((m) => [m.key, m]));
      approved.forEach((r) => {
        const m = byKey.get(monthKey(approvedAt(r)));
        if (m) {
          m.total += Number(r.estimatedCost || 0);
          m.count += 1;
        }
      });
      return months;
    },

    // ------------------------------------------------------------ CSV
    /**
     * Build CSV text. Cells are quoted, and cells that start with = + - @ or a
     * tab/CR are prefixed with ' so spreadsheet apps don't run them as formulas
     * (CSV injection). A BOM makes Excel read UTF-8 correctly.
     */
    toCSV(headers, rows) {
      const cell = (v) => {
        let s = v == null ? '' : String(v);
        if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
        return '"' + s.replace(/"/g, '""') + '"';
      };
      return '﻿' + [headers, ...rows].map((r) => r.map(cell).join(',')).join('\r\n');
    },

    requestsCSV(user) {
      const iso = (d) => (d ? new Date(d).toISOString().replace('T', ' ').slice(0, 16) : '');
      const inv = new Map(Store.list('inventory').map((i) => [i.id, i.name]));
      const rows = Requests.visibleTo(user).map((r) => [
        r.number,
        r.itemName,
        r.vendor,
        r.quantity,
        Number(r.estimatedCost || 0).toFixed(2),
        r.currency,
        r.priority,
        UI.STATUS[r.status] ? UI.STATUS[r.status].label : r.status,
        r.requesterName,
        r.requesterEmail,
        iso(r.createdAt),
        r.decidedByName || '',
        iso(r.decidedAt),
        r.rejectionReason || '',
        r.reason,
        (r.documents || []).length,
        r.inventoryItemId ? inv.get(r.inventoryItemId) || '(deleted item)' : '',
      ]);
      return Reports.toCSV(
        [
          'Request ID', 'Item', 'Vendor', 'Quantity', 'Estimated Cost', 'Currency', 'Priority', 'Status',
          'Requested By', 'Requester Email', 'Submitted', 'Decided By', 'Decided At', 'Rejection Reason',
          'Reason', 'Documents', 'Inventory Item',
        ],
        rows
      );
    },

    inventoryCSV() {
      const rows = Inventory.list().map((i) => [
        i.name,
        i.category,
        i.currentStock,
        i.minStock,
        i.unit,
        i.location,
        Inventory.isOut(i) && i.minStock > 0 ? 'Out of stock' : Inventory.isLow(i) ? 'Low Stock' : 'In stock',
        Inventory.isLow(i) ? Inventory.suggestedReorder(i) : 0,
        (i.updatedAt || '').replace('T', ' ').slice(0, 16),
      ]);
      return Reports.toCSV(
        ['Item', 'Category', 'Current Stock', 'Minimum Stock', 'Unit', 'Location', 'Status', 'Suggested Reorder', 'Last Updated'],
        rows
      );
    },

    download(filename, text) {
      const blob = new Blob([text], { type: 'text/csv;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1500);
    },

    stamp() {
      const d = new Date();
      return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
    },
  };

  global.Reports = Reports;
})(window);
