/**
 * Small dependency-free chart helpers (HTML + SVG), following one set of
 * mark specs: bars ≤ 24px thick with a 4px rounded data end, 2px lines,
 * ≥ 8px markers with a 2px surface ring, hairline grid, text in text colors
 * (never the series color), a hover/focus tooltip on every mark, and a
 * "View as table" fallback so no value depends on hovering or on color.
 *
 * Colors come from CSS custom properties (--viz-*), defined for light and dark.
 */
(function (global) {
  'use strict';

  const { esc } = UI;
  const SVG_NS = 'http://www.w3.org/2000/svg';

  // ------------------------------------------------------------ Number helpers
  /** Round an axis maximum up to a clean value and return evenly spaced ticks. */
  function niceTicks(max, count = 4) {
    if (!(max > 0)) return [0, 1];
    const rough = max / count;
    const pow = Math.pow(10, Math.floor(Math.log10(rough)));
    const step = [1, 2, 2.5, 5, 10].map((m) => m * pow).find((s) => s >= rough) || 10 * pow;
    const top = Math.ceil(max / step) * step;
    const ticks = [];
    for (let v = 0; v <= top + step / 2; v += step) ticks.push(Math.round(v * 100) / 100);
    return ticks;
  }

  /** Compact money for axes and tight labels: $950, $12.4K, $1.2M. */
  function compactMoney(n, currency) {
    try {
      return new Intl.NumberFormat(undefined, {
        style: 'currency',
        currency: currency || 'USD',
        notation: Math.abs(n) >= 10000 ? 'compact' : 'standard',
        maximumFractionDigits: Math.abs(n) >= 10000 ? 1 : 0,
      }).format(n);
    } catch (e) {
      return String(Math.round(n));
    }
  }

  // ------------------------------------------------------------ Tooltip
  /**
   * One tooltip per chart card. Marks carry data-tip-title / data-tip-value /
   * data-tip-sub; the tooltip is built with textContent (names are user data).
   */
  function bindTooltip(card) {
    let tip = card.querySelector('.viz-tip');
    if (!tip) {
      tip = document.createElement('div');
      tip.className = 'viz-tip';
      tip.setAttribute('role', 'status');
      tip.hidden = true;
      card.appendChild(tip);
    }

    const show = (mark, x, y) => {
      tip.replaceChildren();
      const v = document.createElement('strong');
      v.textContent = mark.dataset.tipValue || '';
      const t = document.createElement('span');
      t.textContent = mark.dataset.tipTitle || '';
      tip.append(v, t);
      if (mark.dataset.tipSub) {
        const s = document.createElement('small');
        s.textContent = mark.dataset.tipSub;
        tip.append(s);
      }
      tip.hidden = false;
      place(x, y);
    };
    const place = (x, y) => {
      const box = card.getBoundingClientRect();
      const w = tip.offsetWidth;
      const h = tip.offsetHeight;
      let left = x - box.left + 14;
      let top = y - box.top - h - 12;
      if (left + w > box.width - 6) left = x - box.left - w - 14;
      if (top < 4) top = y - box.top + 16;
      tip.style.left = Math.max(6, left) + 'px';
      tip.style.top = top + 'px';
    };
    const hide = () => (tip.hidden = true);

    card.addEventListener('pointermove', (e) => {
      const mark = e.target.closest('[data-tip-title]');
      if (mark && card.contains(mark)) show(mark, e.clientX, e.clientY);
      else if (!e.target.closest('.viz-line-hit')) hide();
    });
    card.addEventListener('pointerleave', hide);
    card.addEventListener('focusin', (e) => {
      const mark = e.target.closest('[data-tip-title]');
      if (!mark) return;
      const r = mark.getBoundingClientRect();
      show(mark, r.left + r.width / 2, r.top);
    });
    card.addEventListener('focusout', hide);
    return { show, hide, place, tip };
  }

  const tipAttrs = (title, value, sub) =>
    `data-tip-title="${esc(title)}" data-tip-value="${esc(value)}"${sub ? ` data-tip-sub="${esc(sub)}"` : ''}`;

  // ------------------------------------------------------------ Horizontal bars
  /**
   * Ranked horizontal bars, one hue. rows: [{ label, value, valueText, sub }]
   * Value printed at the bar tip (one number), name on the left.
   */
  function hbars(rows) {
    const max = Math.max(...rows.map((r) => r.value), 0) || 1;
    return `<div class="viz-hbars" role="list">
      ${rows
        .map(
          (r, i) => `
        <div class="viz-hbar" role="listitem" tabindex="0" ${tipAttrs(r.label, r.valueText, r.sub)} style="--i:${i}"
             aria-label="${esc(r.label)}: ${esc(r.valueText)}">
          <span class="viz-hbar-label" title="${esc(r.label)}">${esc(r.label)}</span>
          <span class="viz-hbar-track">
            <span class="viz-hbar-fill" style="--w:${Math.max(0.6, (r.value / max) * 100)}%"></span>
            <span class="viz-hbar-value">${esc(r.valueText)}</span>
          </span>
        </div>`
        )
        .join('')}
    </div>`;
  }

  // ------------------------------------------------------------ Columns
  /** Vertical columns on one baseline. rows: [{ label, value, valueText, sub }] */
  function columns(rows) {
    const ticks = niceTicks(Math.max(...rows.map((r) => r.value), 0) * 1.15, 4); // headroom for the cap label
    const top = ticks[ticks.length - 1] || 1;
    return `<div class="viz-cols">
      <div class="viz-cols-grid" aria-hidden="true">
        ${ticks
          .slice()
          .reverse()
          .map((t) => `<span style="--y:${(t / top) * 100}%"><em>${t}</em></span>`)
          .join('')}
      </div>
      <div class="viz-cols-plot">
        ${rows
          .map(
            (r, i) => `
          <div class="viz-col" tabindex="0" ${tipAttrs(r.label, r.valueText, r.sub)} aria-label="${esc(r.label)}: ${esc(r.valueText)}" style="--i:${i}">
            <span class="viz-col-bar" style="--h:${(r.value / top) * 100}%"><b>${esc(r.value)}</b></span>
          </div>`
          )
          .join('')}
      </div>
      <div class="viz-cols-labels">${rows.map((r) => `<span>${esc(r.label)}</span>`).join('')}</div>
    </div>`;
  }

  // ------------------------------------------------------------ Donut
  /**
   * Donut for one whole split into a few parts. segments: [{ label, value, color, sub }]
   * 2px surface gap between parts; total in the middle; legend lists name, count and share.
   */
  function donut(segments, { centerValue, centerLabel }) {
    const total = segments.reduce((s, x) => s + x.value, 0);
    const size = 180;
    const r = 72;
    const stroke = 26;
    const c = 2 * Math.PI * r;
    let offset = 0;
    const arcs = segments
      .filter((s) => s.value > 0)
      .map((s) => {
        const len = (s.value / total) * c;
        const pct = Math.round((s.value / total) * 100);
        const arc = `<circle class="viz-arc" cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none"
            style="stroke:${s.color}" stroke-width="${stroke}"
            stroke-dasharray="${Math.max(0, len)} ${c}" stroke-dashoffset="${-offset}"
            tabindex="0" ${tipAttrs(s.label, `${s.value} (${pct}%)`, s.sub)}
            aria-label="${esc(s.label)}: ${s.value}, ${pct}%"></circle>`;
        offset += len;
        return arc;
      });
    // Surface-colored separators at each boundary (the 2px gap), only when 2+ parts show.
    let gaps = '';
    if (arcs.length > 1) {
      let acc = 0;
      gaps = segments
        .filter((s) => s.value > 0)
        .map((s) => {
          const a = (acc / total) * 2 * Math.PI - Math.PI / 2;
          acc += s.value;
          const x1 = size / 2 + (r - stroke / 2 - 1) * Math.cos(a);
          const y1 = size / 2 + (r - stroke / 2 - 1) * Math.sin(a);
          const x2 = size / 2 + (r + stroke / 2 + 1) * Math.cos(a);
          const y2 = size / 2 + (r + stroke / 2 + 1) * Math.sin(a);
          return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" class="viz-gap" />`;
        })
        .join('');
    }
    return `<div class="viz-donut">
      <svg viewBox="0 0 ${size} ${size}" width="${size}" height="${size}" role="img" aria-label="${esc(centerLabel)}: ${total}">
        <circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" class="viz-donut-track" stroke-width="${stroke}"></circle>
        <g transform="rotate(-90 ${size / 2} ${size / 2})">${arcs.join('')}</g>
        ${gaps}
        <text x="50%" y="48%" text-anchor="middle" class="viz-donut-value">${esc(centerValue)}</text>
        <text x="50%" y="62%" text-anchor="middle" class="viz-donut-label">${esc(centerLabel)}</text>
      </svg>
      <ul class="viz-legend">
        ${segments
          .map((s) => {
            const pct = total ? Math.round((s.value / total) * 100) : 0;
            return `<li><i style="background:${s.color}"></i><span>${esc(s.label)}</span><strong>${s.value}</strong><em>${pct}%</em></li>`;
          })
          .join('')}
      </ul>
    </div>`;
  }

  // ------------------------------------------------------------ Line
  /**
   * Single-series line with a hairline grid, end-value label and a crosshair
   * tooltip. Drawn to the container's width; call again on resize.
   * points: [{ label, longLabel, value, valueText, sub }]
   */
  function line(host, points, { format, currency }) {
    const width = Math.max(280, host.clientWidth);
    const height = 220;
    const pad = { t: 16, r: 18, b: 28, l: 56 };
    const w = width - pad.l - pad.r;
    const h = height - pad.t - pad.b;
    const ticks = niceTicks(Math.max(...points.map((p) => p.value), 0), 4);
    const top = ticks[ticks.length - 1] || 1;
    const x = (i) => pad.l + (points.length === 1 ? w / 2 : (i / (points.length - 1)) * w);
    const y = (v) => pad.t + h - (v / top) * h;
    const every = Math.ceil(points.length / Math.max(2, Math.floor(w / 56)));

    const grid = ticks
      .map(
        (t) => `<line x1="${pad.l}" x2="${width - pad.r}" y1="${y(t)}" y2="${y(t)}" class="${t === 0 ? 'viz-axis' : 'viz-gridline'}"/>
        <text x="${pad.l - 8}" y="${y(t) + 4}" text-anchor="end" class="viz-tick">${esc(compactMoney(t, currency))}</text>`
      )
      .join('');
    const xl = points
      .map((p, i) =>
        i % every === 0 || i === points.length - 1
          ? `<text x="${x(i)}" y="${height - 8}" text-anchor="middle" class="viz-tick">${esc(p.label)}</text>`
          : ''
      )
      .join('');
    const path = points.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(p.value).toFixed(1)}`).join(' ');
    const area = `${path} L${x(points.length - 1).toFixed(1)},${y(0)} L${x(0).toFixed(1)},${y(0)} Z`;
    const last = points[points.length - 1];
    const lastX = x(points.length - 1);

    host.innerHTML = `
      <svg class="viz-line" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img"
           aria-label="Monthly approved spend, ${esc(points[0].longLabel)} to ${esc(last.longLabel)}">
        ${grid}${xl}
        <path d="${area}" class="viz-area"/>
        <path d="${path}" class="viz-path" pathLength="1"/>
        <line class="viz-cross" y1="${pad.t}" y2="${pad.t + h}" x1="0" x2="0" hidden/>
        <circle class="viz-dot viz-hover-dot" r="5" cx="0" cy="0" hidden/>
        <circle class="viz-dot" r="5" cx="${lastX}" cy="${y(last.value)}"/>
        <text x="${Math.min(lastX, width - pad.r)}" y="${y(last.value) - 12}" text-anchor="end" class="viz-end-label">${esc(format(last.value))}</text>
        <rect class="viz-line-hit" x="${pad.l}" y="${pad.t}" width="${w}" height="${h}" fill="transparent" tabindex="0"
              aria-label="Move across the chart to read each month"/>
      </svg>`;

    const svg = host.querySelector('svg');
    const cross = svg.querySelector('.viz-cross');
    const dot = svg.querySelector('.viz-hover-dot');
    const card = host.closest('.viz-card');
    const tipApi = card && card._tip;
    let idx = points.length - 1;

    const showAt = (i, clientX, clientY) => {
      idx = Math.max(0, Math.min(points.length - 1, i));
      const p = points[idx];
      cross.setAttribute('x1', x(idx));
      cross.setAttribute('x2', x(idx));
      cross.removeAttribute('hidden');
      dot.setAttribute('cx', x(idx));
      dot.setAttribute('cy', y(p.value));
      dot.removeAttribute('hidden');
      if (tipApi) {
        const fake = { dataset: { tipTitle: p.longLabel, tipValue: p.valueText, tipSub: p.sub || '' } };
        const r = svg.getBoundingClientRect();
        tipApi.show(fake, clientX ?? r.left + x(idx), clientY ?? r.top + y(p.value));
      }
    };
    const hideAll = () => {
      cross.setAttribute('hidden', '');
      dot.setAttribute('hidden', '');
      if (tipApi) tipApi.hide();
    };
    const hit = svg.querySelector('.viz-line-hit');
    hit.addEventListener('pointermove', (e) => {
      const r = svg.getBoundingClientRect();
      const px = ((e.clientX - r.left) / r.width) * width;
      const i = points.length === 1 ? 0 : Math.round(((px - pad.l) / w) * (points.length - 1));
      showAt(i, e.clientX, e.clientY);
    });
    hit.addEventListener('pointerleave', hideAll);
    hit.addEventListener('focus', () => showAt(idx));
    hit.addEventListener('blur', hideAll);
    hit.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        e.preventDefault();
        showAt(idx + (e.key === 'ArrowRight' ? 1 : -1));
      }
    });
  }

  // ------------------------------------------------------------ Table view
  /** Accessible table fallback. cols: [{ label, num }], rows: [[cell, ...]] */
  function table(cols, rows) {
    return `<div class="table-wrap"><table class="table viz-table">
      <thead><tr>${cols.map((c) => `<th class="${c.num ? 'num' : ''}">${esc(c.label)}</th>`).join('')}</tr></thead>
      <tbody>${rows
        .map((r) => `<tr>${r.map((cell, i) => `<td class="${cols[i].num ? 'num' : ''}">${esc(cell)}</td>`).join('')}</tr>`)
        .join('')}</tbody>
    </table></div>`;
  }

  /**
   * A chart card: title, subtitle, chart/table toggle and an empty state.
   * Returns HTML; call Charts.mountCards(root) afterwards to wire it up.
   */
  function card({ id, title, subtitle, chart, tableHTML, empty, cls = '' }) {
    return `
      <section class="card viz-card reveal ${cls}" id="${id}" aria-labelledby="${id}-t">
        <header class="viz-head">
          <div>
            <h3 id="${id}-t">${esc(title)}</h3>
            ${subtitle ? `<p class="muted">${esc(subtitle)}</p>` : ''}
          </div>
          ${empty ? '' : `<button class="btn btn-ghost btn-xs viz-toggle" type="button" aria-pressed="false" data-viz-toggle>View as table</button>`}
        </header>
        ${
          empty
            ? `<div class="viz-empty"><p class="muted">${esc(empty)}</p></div>`
            : `<div class="viz-body">${chart}</div><div class="viz-table-wrap" hidden>${tableHTML}</div>`
        }
      </section>`;
  }

  function mountCards(root) {
    root.querySelectorAll('.viz-card').forEach((c) => {
      c._tip = bindTooltip(c);
      const btn = c.querySelector('[data-viz-toggle]');
      if (!btn) return;
      btn.addEventListener('click', () => {
        const showTable = btn.getAttribute('aria-pressed') !== 'true';
        btn.setAttribute('aria-pressed', String(showTable));
        btn.textContent = showTable ? 'View as chart' : 'View as table';
        c.querySelector('.viz-body').hidden = showTable;
        c.querySelector('.viz-table-wrap').hidden = !showTable;
        c._tip.hide();
      });
    });
  }

  global.Charts = { niceTicks, compactMoney, hbars, columns, donut, line, table, card, mountCards, SVG_NS };
})(window);
