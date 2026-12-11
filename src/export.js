import { PDFDocument } from 'pdf-lib';

function save(blob, name) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

export function downloadCSV(name, head, rows) {
  // Cells starting with = + - @ are prefixed so spreadsheets do not run them as formulas.
  const cell = (v) => { let s = String(v ?? ''); if (/^[=+\-@\t\r]/.test(s) && !/^-?\d+(\.\d+)?$/.test(s)) s = "'" + s; return `"${s.replace(/"/g, '""')}"`; };
  const text = [head, ...rows].map((r) => r.map(cell).join(',')).join('\r\n');
  save(new Blob(['﻿' + text], { type: 'text/csv;charset=utf-8' }), name + '.csv');
}

// Pages are drawn on a canvas by the browser, so Bangla text and ৳ render correctly in the PDF.
export async function downloadPDF(name, title, subtitle, head, rows, summary = []) {
  const W = 1684, H = 1191, M = 60, LH = 28;
  const pdf = await PDFDocument.create();
  const probe = document.createElement('canvas').getContext('2d');
  const font = (b, s = 20) => `${b ? '600 ' : ''}${s}px Inter, "Noto Sans Bengali", system-ui, sans-serif`;
  probe.font = font(false);
  const weights = head.map((h, i) => Math.min(380, Math.max(probe.measureText(h).width, ...rows.slice(0, 200).map((r) => probe.measureText(String(r[i] ?? '')).width), 60) + 20));
  const total = weights.reduce((a, b) => a + b, 0);
  const widths = weights.map((w) => (w / total) * (W - 2 * M));
  const wrap = (ctx, text, width) => {
    const lines = []; let line = '';
    for (const word of String(text ?? '').split(/\s+/)) {
      let next = line ? line + ' ' + word : word;
      if (ctx.measureText(next).width <= width) { line = next; continue; }
      if (line) lines.push(line);
      line = '';
      for (const ch of word) { if (ctx.measureText(line + ch).width > width && line) { lines.push(line); line = ''; } line += ch; }
    }
    lines.push(line);
    return lines;
  };
  let canvas, ctx, y;
  const pages = [];
  const row = (cells, bold, bg) => {
    ctx.font = font(bold);
    const wrapped = cells.map((c, i) => wrap(ctx, c, widths[i] - 16));
    const h = Math.max(...wrapped.map((l) => l.length)) * LH + 12;
    if (bg) { ctx.fillStyle = bg; ctx.fillRect(M, y, W - 2 * M, h); }
    ctx.fillStyle = '#0f172a';
    let x = M;
    wrapped.forEach((lines, i) => { lines.forEach((l, j) => ctx.fillText(l, x + 8, y + 26 + j * LH)); x += widths[i]; });
    y += h;
    ctx.fillStyle = '#e2e8f0'; ctx.fillRect(M, y, W - 2 * M, 1);
    return h;
  };
  const newPage = () => {
    canvas = document.createElement('canvas'); canvas.width = W; canvas.height = H; ctx = canvas.getContext('2d');
    pages.push(canvas);
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#059669'; ctx.fillRect(0, 0, W, 12);
    ctx.font = font(true, 32); ctx.fillText('Smart BeatTU Foundation', M, 70);
    ctx.fillStyle = '#0f172a'; ctx.font = font(true, 24); ctx.fillText(title, M, 108);
    ctx.fillStyle = '#64748b'; ctx.font = font(false, 18); ctx.fillText(subtitle, M, 138);
    y = 160;
    row(head, true, '#ecfdf5');
  };
  newPage();
  for (const r of rows) {
    ctx.font = font(false);
    const need = Math.max(...r.map((c, i) => wrap(ctx, c, widths[i] - 16).length)) * LH + 12;
    if (y + need > H - 70) newPage();
    row(r.map((c) => c ?? ''), false);
  }
  if (!rows.length) { ctx.fillStyle = '#64748b'; ctx.fillText('No records for this selection.', M, y + 40); y += 60; }
  for (const [k, v] of summary) {
    if (y + 40 > H - 40) newPage();
    ctx.fillStyle = '#0f172a'; ctx.font = font(true, 22); ctx.fillText(`${k}: ${v}`, M, y + 36); y += 36;
  }
  for (const [i, c] of pages.entries()) {
    const g = c.getContext('2d'); g.fillStyle = '#94a3b8'; g.font = font(false, 16); g.fillText(`Page ${i + 1} of ${pages.length}`, W - M - 110, H - 24);
    const img = await pdf.embedPng(c.toDataURL('image/png'));
    pdf.addPage([842, 595.5]).drawImage(img, { x: 0, y: 0, width: 842, height: 595.5 });
  }
  save(new Blob([await pdf.save()], { type: 'application/pdf' }), name + '.pdf');
}
