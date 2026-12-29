/**
 * Small shared UI helpers: HTML escaping, formatting, status badges and an
 * accessible modal that can also slide in from the right as a drawer.
 */
(function (global) {
  'use strict';

  const esc = (s) =>
    String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  const STATUS = {
    pending: { label: 'Pending', cls: 'badge-pending' },
    approved: { label: 'Approved', cls: 'badge-approved' },
    rejected: { label: 'Rejected', cls: 'badge-rejected' },
  };

  function badge(status) {
    const s = STATUS[status] || { label: status, cls: '' };
    return `<span class="badge ${s.cls}"><i></i>${esc(s.label)}</span>`;
  }

  function money(n, currency) {
    try {
      return new Intl.NumberFormat(undefined, { style: 'currency', currency: currency || 'USD' }).format(Number(n) || 0);
    } catch (e) {
      return (Number(n) || 0).toFixed(2) + ' ' + (currency || '');
    }
  }

  function date(iso, opts) {
    if (!iso) return '—';
    const d = new Date(iso.length === 10 ? iso + 'T00:00:00' : iso);
    return d.toLocaleDateString(undefined, opts || { year: 'numeric', month: 'short', day: 'numeric' });
  }

  function dateTime(iso) {
    return new Date(iso).toLocaleString(undefined, {
      year: 'numeric', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit',
    });
  }

  function timeAgo(iso) {
    const s = Math.round((Date.now() - new Date(iso).getTime()) / 1000);
    if (s < 45) return 'just now';
    if (s < 3600) return `${Math.round(s / 60)} min ago`;
    if (s < 86400) return `${Math.round(s / 3600)} h ago`;
    if (s < 604800) {
      const d = Math.round(s / 86400);
      return d === 1 ? 'yesterday' : `${d} days ago`;
    }
    return date(iso);
  }

  const openModals = [];

  /**
   * Open a modal. Options:
   *   title, body (HTML), footer (HTML), variant: 'center' | 'drawer', size: 'sm' | 'md'
   *   onMount(el, close) – attach behaviour; onClose() – called after closing.
   * Returns { el, close }.
   */
  function modal({ title, body, footer = '', variant = 'center', size = 'md', onMount, onClose }) {
    const lastFocus = document.activeElement;
    const wrap = document.createElement('div');
    wrap.className = `modal-layer modal-${variant}`;
    wrap.innerHTML = `
      <div class="modal-backdrop" data-close></div>
      <div class="modal modal-${size}" role="dialog" aria-modal="true" aria-labelledby="modal-title-${openModals.length}">
        <header class="modal-head">
          <h3 id="modal-title-${openModals.length}">${title}</h3>
          <button class="icon-btn icon-btn-sm" data-close aria-label="Close">
            <svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg>
          </button>
        </header>
        <div class="modal-body">${body}</div>
        ${footer ? `<footer class="modal-foot">${footer}</footer>` : ''}
      </div>`;
    document.body.appendChild(wrap);
    document.body.classList.add('modal-open');
    requestAnimationFrame(() => wrap.classList.add('show'));

    let closed = false;
    function close() {
      if (closed) return;
      closed = true;
      openModals.splice(openModals.indexOf(api), 1);
      wrap.classList.remove('show');
      wrap.classList.add('hide');
      setTimeout(() => {
        wrap.remove();
        if (!openModals.length) document.body.classList.remove('modal-open');
        if (lastFocus && lastFocus.focus) lastFocus.focus();
        if (onClose) onClose();
      }, 260);
    }

    wrap.addEventListener('click', (e) => {
      if (e.target.closest('[data-close]')) close();
    });

    const api = { el: wrap, close };
    openModals.push(api);
    if (onMount) onMount(wrap, close);

    // Prefer an explicit [autofocus]; otherwise the first visible field (never a hidden input).
    const focusable =
      wrap.querySelector('[autofocus]') ||
      wrap.querySelector('.modal-body input:not([type="hidden"]), .modal-body textarea, .modal-body select');
    (focusable || wrap.querySelector('.modal-head [data-close]')).focus();
    return api;
  }

  // Escape closes the top-most modal; Tab stays inside it.
  document.addEventListener('keydown', (e) => {
    const top = openModals[openModals.length - 1];
    if (!top) return;
    if (e.key === 'Escape') {
      e.stopPropagation();
      top.close();
    } else if (e.key === 'Tab') {
      const items = [...top.el.querySelectorAll('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])')].filter(
        (x) => !x.disabled && x.offsetParent !== null
      );
      if (!items.length) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        last.focus();
        e.preventDefault();
      } else if (!e.shiftKey && document.activeElement === last) {
        first.focus();
        e.preventDefault();
      }
    }
  });

  /** Show per-field errors ({ field: message }) inside a form using .auth-field/.form-field wrappers. */
  function showFieldErrors(form, errors) {
    form.querySelectorAll('[data-field]').forEach((w) => {
      const msg = errors[w.dataset.field] || '';
      w.classList.toggle('invalid', !!msg);
      const el = w.querySelector('.field-error');
      if (el) el.textContent = msg;
    });
    const firstBad = form.querySelector('.invalid input, .invalid textarea, .invalid select');
    if (firstBad) firstBad.focus();
  }

  function clearFieldErrorOnInput(form) {
    form.addEventListener('input', (e) => {
      const w = e.target.closest('[data-field]');
      if (w) {
        w.classList.remove('invalid');
        const el = w.querySelector('.field-error');
        if (el) el.textContent = '';
      }
    });
  }

  global.UI = { esc, badge, money, date, dateTime, timeAgo, modal, showFieldErrors, clearFieldErrorOnInput, STATUS };
})(window);
