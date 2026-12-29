/**
 * Notification bell in the top bar: shows a count of low-stock items and,
 * when opened, a list of them with a "Raise Request" button on each.
 * Updates whenever stored data changes (this tab or another tab).
 */
(function () {
  'use strict';

  const { esc } = UI;
  const btn = document.getElementById('bell-btn');
  const panel = document.getElementById('bell-panel');
  const countEl = document.getElementById('bell-count');
  let lastCount = 0;

  const icon = {
    alert: '<svg viewBox="0 0 24 24"><path d="M10.3 3.9L1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/><path d="M12 9v4M12 17h.01"/></svg>',
    cart: '<svg viewBox="0 0 24 24"><circle cx="9" cy="20" r="1.5"/><circle cx="18" cy="20" r="1.5"/><path d="M2 3h3l2.7 12.4a2 2 0 0 0 2 1.6h8.6a2 2 0 0 0 2-1.6L22 7H6"/></svg>',
    check: '<svg viewBox="0 0 24 24"><path d="M5 13l4 4L19 7"/></svg>',
    clock: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
  };

  const isOpen = () => !panel.hidden;

  function panelHTML(low) {
    if (!low.length) {
      return `
        <div class="bell-head"><strong>Alerts</strong></div>
        <div class="bell-empty"><span>${icon.check}</span><p>All stock is above minimum levels.</p></div>`;
    }
    return `
      <div class="bell-head">
        <strong>Low-stock alerts</strong>
        <span class="bell-head-count">${low.length}</span>
      </div>
      <ul class="bell-list">
        ${low
          .map((i) => {
            const pending = Inventory.pendingRequest(i);
            const out = Inventory.isOut(i);
            return `
            <li class="bell-item ${out ? 'is-out' : ''}">
              <span class="bell-item-icon">${icon.alert}</span>
              <div class="bell-item-body">
                <strong>${esc(i.name)}</strong>
                <small>${out ? 'Out of stock' : `${esc(i.currentStock)} of min ${esc(i.minStock)} ${esc(i.unit)}`} · ${esc(i.location)}</small>
                ${
                  pending
                    ? `<span class="pending-req">${icon.clock}${esc(pending.number)} pending</span>`
                    : ''
                }
              </div>
              <button class="btn btn-xs btn-raise" data-bell-raise="${esc(i.id)}">${icon.cart}<span>Raise Request</span></button>
            </li>`;
          })
          .join('')}
      </ul>
      <a class="bell-foot" href="#/inventory" data-bell-all>View inventory</a>`;
  }

  function refresh() {
    if (document.documentElement.dataset.auth !== 'in') return;
    const low = Inventory.lowStock();
    countEl.textContent = low.length > 99 ? '99+' : low.length;
    countEl.hidden = low.length === 0;
    btn.classList.toggle('has-alerts', low.length > 0);
    btn.setAttribute('aria-label', low.length ? `Low-stock alerts: ${low.length}` : 'Low-stock alerts: none');
    if (low.length > lastCount) {
      // Ring the bell when a new alert appears.
      btn.classList.remove('ring');
      void btn.offsetWidth;
      btn.classList.add('ring');
    }
    lastCount = low.length;
    if (isOpen()) panel.innerHTML = panelHTML(low);
  }

  function open() {
    panel.innerHTML = panelHTML(Inventory.lowStock());
    panel.hidden = false;
    btn.setAttribute('aria-expanded', 'true');
    requestAnimationFrame(() => panel.classList.add('show'));
  }

  function close() {
    if (!isOpen()) return;
    panel.classList.remove('show');
    btn.setAttribute('aria-expanded', 'false');
    panel.hidden = true;
  }

  btn.addEventListener('click', (e) => {
    e.stopPropagation();
    isOpen() ? close() : open();
  });

  panel.addEventListener('click', (e) => {
    e.stopPropagation();
    const raise = e.target.closest('[data-bell-raise]');
    if (raise) {
      const item = Inventory.get(raise.dataset.bellRaise);
      close();
      if (item) window.OpsInventory.raiseRequest(window.OpsDesk, item);
      return;
    }
    if (e.target.closest('[data-bell-all]')) close();
  });

  document.addEventListener('click', () => close());
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && isOpen()) {
      close();
      btn.focus();
    }
  });

  Store.subscribe(refresh);
  window.OpsBell = { refresh, close };
})();
