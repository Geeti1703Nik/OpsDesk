/**
 * Approved purchase request as a printable A4 document.
 *
 * Each page is drawn on a canvas, then either printed or wrapped in a small
 * PDF file. Drawing it ourselves needs no library, and any name, language or
 * currency symbol the browser can show appears correctly in the PDF.
 */
(function (global) {
  'use strict';

  // A4 in PDF points; the canvas is drawn at 3x (216 dpi) so print stays sharp.
  const W = 595;
  const H = 842;
  const SCALE = 3;
  const M = 48;
  const BOTTOM = H - 64;
  const FONT = "Inter, system-ui, 'Segoe UI', Roboto, sans-serif";
  const C = { text: '#0f172a', soft: '#475569', muted: '#64748b', line: '#e2e8f0', brand: '#4f46e5', green: '#15803d', greenBg: '#e8f6ed' };

  /** Split text into lines that fit `width`, keeping line breaks and breaking very long words. */
  function wrap(ctx, text, width) {
    const lines = [];
    String(text ?? '').split(/\r?\n/).forEach((para) => {
      let line = '';
      para.split(/\s+/).filter(Boolean).forEach((word) => {
        const next = line ? line + ' ' + word : word;
        if (ctx.measureText(next).width <= width) {
          line = next;
          return;
        }
        if (line) lines.push(line);
        line = '';
        for (const ch of word) {
          if (line && ctx.measureText(line + ch).width > width) {
            lines.push(line);
            line = '';
          }
          line += ch;
        }
      });
      lines.push(line);
    });
    return lines;
  }

  async function renderPages(r) {
    if (!r || r.status !== 'approved') throw new Error('Only approved requests can be printed or downloaded.');
    if (document.fonts && document.fonts.load) {
      // Offline, the fallback font is used instead.
      await Promise.all([400, 600, 700].map((w) => document.fonts.load(`${w} 12px Inter`))).catch(() => {});
    }

    const s = Store.getSettings();
    const pages = [];
    let ctx;
    let y;

    const font = (size, weight = 400, color = C.text) => {
      ctx.font = `${weight} ${size}px ${FONT}`;
      ctx.fillStyle = color;
    };
    const rule = (atY) => {
      ctx.fillStyle = C.line;
      ctx.fillRect(M, atY, W - 2 * M, 1);
    };
    const newPage = () => {
      const canvas = document.createElement('canvas');
      canvas.width = W * SCALE;
      canvas.height = H * SCALE;
      ctx = canvas.getContext('2d');
      ctx.scale(SCALE, SCALE);
      ctx.textBaseline = 'alphabetic';
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, W, H);
      pages.push({ canvas, ctx });
      y = M;
      if (pages.length > 1) {
        font(9, 600, C.muted);
        ctx.fillText(`${r.number} (continued)`, M, y + 8);
        rule(y + 18);
        y += 40;
      }
    };
    const need = (h) => {
      if (y + h > BOTTOM) newPage();
    };
    const heading = (text) => {
      need(44);
      font(9, 700, C.muted);
      ctx.fillText(text.toUpperCase(), M, y + 9);
      y += 24;
    };
    const paragraph = (text, x = M, width = W - 2 * M) => {
      font(10.5, 400, C.text);
      wrap(ctx, text, width).forEach((line) => {
        need(16);
        font(10.5, 400, C.text); // a new page starts with fresh settings
        ctx.fillText(line, x, y + 10);
        y += 16;
      });
    };

    newPage();

    // Header
    font(18, 700, C.brand);
    ctx.fillText('OpsDesk', M, y + 16);
    font(9.5, 400, C.muted);
    ctx.fillText(wrap(ctx, `${s.companyName} ${s.department}`, 250)[0], M, y + 32);
    ctx.textAlign = 'right';
    font(14, 700);
    ctx.fillText(r.number, W - M, y + 14);
    font(9.5, 400, C.muted);
    ctx.fillText('Purchase request', W - M, y + 32);
    ctx.textAlign = 'left';
    y += 48;
    rule(y);
    y += 26;

    // Item + status
    font(16, 700);
    wrap(ctx, r.itemName, W - 2 * M - 100).forEach((line, i) => {
      font(16, 700);
      ctx.fillText(line, M, y + 14);
      if (i === 0) {
        ctx.fillStyle = C.greenBg;
        ctx.fillRect(W - M - 82, y - 2, 82, 22);
        font(10, 700, C.green);
        ctx.textAlign = 'center';
        ctx.fillText('APPROVED', W - M - 41, y + 12.5);
        ctx.textAlign = 'left';
      }
      y += 21;
    });
    y += 14;

    // Facts, two per row
    const facts = [
      ['Quantity', String(r.quantity)],
      ['Estimated cost', UI.money(r.estimatedCost, r.currency)],
      ['Vendor', r.vendor],
      ['Priority', r.priority],
      ['Requested by', `${r.requesterName} (${r.requesterRole})`],
      ['Submitted', UI.dateTime(r.createdAt)],
    ];
    const colW = (W - 2 * M) / 2;
    for (let i = 0; i < facts.length; i += 2) {
      font(11, 600);
      const cells = facts.slice(i, i + 2).map(([label, value]) => ({ label, lines: wrap(ctx, value, colW - 20) }));
      const h = 26 + Math.max(...cells.map((c) => c.lines.length)) * 15;
      need(h);
      rule(y);
      cells.forEach((c, k) => {
        const x = M + k * colW;
        font(8.5, 600, C.muted);
        ctx.fillText(c.label.toUpperCase(), x, y + 16);
        font(11, 600);
        c.lines.forEach((line, n) => ctx.fillText(line, x, y + 31 + n * 15));
      });
      y += h + 8;
    }
    rule(y);
    y += 24;

    heading('Reason');
    paragraph(r.reason);
    y += 18;

    heading('Approval');
    paragraph(`Approved by ${r.decidedByName || 'a manager'}${r.decidedAt ? ` on ${UI.dateTime(r.decidedAt)}` : ''}`);
    const approval = (r.history || []).filter((h) => h.action === 'approved').pop();
    if (approval && approval.note) paragraph(`Comment: ${approval.note}`);
    y += 18;

    const docs = r.documents || [];
    if (docs.length) {
      heading('Attached documents');
      docs.forEach((d) => paragraph(`•  ${d.name} (${Docs.formatSize(d.size)})`));
    }

    // Footers, once the page count is known
    const made = `Generated from OpsDesk on ${UI.dateTime(new Date().toISOString())}`;
    pages.forEach((p, i) => {
      ctx = p.ctx;
      rule(H - 46);
      font(8.5, 400, C.muted);
      ctx.fillText(made, M, H - 30);
      ctx.textAlign = 'right';
      ctx.fillText(`Page ${i + 1} of ${pages.length}`, W - M, H - 30);
      ctx.textAlign = 'left';
    });
    return pages.map((p) => p.canvas);
  }

  const jpeg = (canvas) =>
    new Promise((resolve, reject) =>
      canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Could not create the page image.'))), 'image/jpeg', 0.92)
    );

  /** PDF text string as UTF-16 hex, safe for any characters. */
  const pdfText = (s) =>
    '<FEFF' + [...Array(s.length).keys()].map((i) => s.charCodeAt(i).toString(16).padStart(4, '0')).join('') + '>';

  /** Wrap page images in a minimal PDF 1.4 file. */
  async function buildPDF(canvases, title) {
    const enc = new TextEncoder();
    const parts = [];
    const offsets = [];
    let size = 0;
    const add = (data) => {
      const bytes = typeof data === 'string' ? enc.encode(data) : data;
      parts.push(bytes);
      size += bytes.length;
    };
    const object = (id, dict, stream) => {
      offsets[id] = size;
      add(`${id} 0 obj\n${dict}\n`);
      if (stream) {
        add('stream\n');
        add(stream);
        add('\nendstream\n');
      }
      add('endobj\n');
    };

    add('%PDF-1.4\n');
    add(new Uint8Array([0x25, 0xe2, 0xe3, 0xcf, 0xd3, 0x0a])); // marks the file as binary
    const pageId = (i) => 4 + i * 3;
    object(1, '<< /Type /Catalog /Pages 2 0 R >>');
    object(2, `<< /Type /Pages /Count ${canvases.length} /Kids [${canvases.map((_, i) => `${pageId(i)} 0 R`).join(' ')}] >>`);
    object(3, `<< /Title ${pdfText(title)} /Producer (OpsDesk) >>`);
    for (let i = 0; i < canvases.length; i++) {
      const id = pageId(i);
      const image = new Uint8Array(await (await jpeg(canvases[i])).arrayBuffer());
      const draw = enc.encode(`q ${W} 0 0 ${H} 0 0 cm /Im0 Do Q`);
      object(id, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${W} ${H}] /Resources << /XObject << /Im0 ${id + 2} 0 R >> >> /Contents ${id + 1} 0 R >>`);
      object(id + 1, `<< /Length ${draw.length} >>`, draw);
      object(
        id + 2,
        `<< /Type /XObject /Subtype /Image /Width ${canvases[i].width} /Height ${canvases[i].height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${image.length} >>`,
        image
      );
    }
    const xref = size;
    const count = offsets.length;
    add(`xref\n0 ${count}\n0000000000 65535 f \n`);
    for (let id = 1; id < count; id++) add(`${String(offsets[id]).padStart(10, '0')} 00000 n \n`);
    add(`trailer\n<< /Size ${count} /Root 1 0 R /Info 3 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
    return new Blob(parts, { type: 'application/pdf' });
  }

  global.RequestPDF = {
    /** Returns { blob, name } for an approved request. */
    async create(r) {
      const pages = await renderPages(r);
      return { blob: await buildPDF(pages, `${r.number} ${r.itemName}`), name: `${r.number}-approved.pdf` };
    },

    /** Open the browser's print dialog with the same pages. */
    async print(r) {
      const pages = await renderPages(r);
      const old = document.getElementById('print-root');
      if (old) old.remove();
      const root = document.createElement('div');
      root.id = 'print-root';
      const urls = [];
      for (const [i, canvas] of pages.entries()) {
        const img = new Image();
        img.alt = `${r.number}, page ${i + 1}`;
        img.src = URL.createObjectURL(await jpeg(canvas));
        urls.push(img.src);
        root.appendChild(img);
        await img.decode();
      }
      document.body.appendChild(root);
      document.body.classList.add('printing-request');
      const title = document.title;
      document.title = `${r.number}-approved`; // suggested name for "Save as PDF"
      window.addEventListener(
        'afterprint',
        () => {
          document.body.classList.remove('printing-request');
          document.title = title;
          root.remove();
          urls.forEach((u) => URL.revokeObjectURL(u));
        },
        { once: true }
      );
      window.print();
    },
  };
})(window);
