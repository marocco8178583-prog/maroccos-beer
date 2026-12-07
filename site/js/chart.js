// גרף צפיפות לפי תאריכים (SVG ללא ספריות חיצוניות)
import { esc } from './util.js';

// צבעי סדרות שקריאים על רקע כהה (וגם בהדפסה)
const COLORS = ['#DE8F3C', '#6FA8DC', '#9CC56B', '#D67FB0', '#D4AF37', '#A0A0F0', '#F08A80'];

export function densityChart(series, { height = 280, title = 'צפיפות לפי תאריך' } = {}) {
  const pts = series.flatMap((s) => s.points);
  if (!pts.length) return '<p class="muted">אין מדידות להצגה.</p>';
  const W = 720, H = height, L = 58, R = 18, T = 30, B = 46;
  const t = (d) => new Date(d + 'T12:00:00').getTime();
  let x0 = Math.min(...pts.map((p) => t(p.date))), x1 = Math.max(...pts.map((p) => t(p.date)));
  if (x0 === x1) { x0 -= 864e5; x1 += 864e5; }
  let y0 = Math.min(...pts.map((p) => p.sg)), y1 = Math.max(...pts.map((p) => p.sg));
  y0 = Math.floor((y0 - 0.004) * 200) / 200; y1 = Math.ceil((y1 + 0.004) * 200) / 200;
  const X = (d) => L + ((t(d) - x0) / (x1 - x0)) * (W - L - R);
  const Y = (v) => T + (1 - (v - y0) / (y1 - y0)) * (H - T - B);
  let g = '';
  const step = (y1 - y0) / 5;
  for (let i = 0; i <= 5; i++) { const v = y0 + step * i, y = Y(v); g += `<line x1="${L}" x2="${W - R}" y1="${y}" y2="${y}" class="grid-line" stroke="#2E2E2E"/><text class="ax-text" x="${L - 8}" y="${y + 4}" text-anchor="end" font-size="12" fill="#B8B2A7">${v.toFixed(3)}</text>`; }
  const dates = [...new Set(pts.map((p) => p.date))].sort();
  const every = Math.max(1, Math.ceil(dates.length / 7));
  dates.forEach((d, i) => { if (i % every) return; const x = X(d); const [yy, mm, dd] = d.split('-'); g += `<line x1="${x}" x2="${x}" y1="${H - B}" y2="${H - B + 5}" class="axis" stroke="#8F897F"/><text class="ax-text" x="${x}" y="${H - B + 20}" text-anchor="middle" font-size="12" fill="#B8B2A7">${+dd}.${+mm}.${yy.slice(2)}</text>`; });
  let lines = '';
  series.forEach((s, i) => {
    const c = s.color || COLORS[i % COLORS.length];
    const ps = [...s.points].sort((a, b) => String(a.date || '').localeCompare(String(b.date || '')));
    lines += `<polyline fill="none" stroke="${c}" stroke-width="3" stroke-linejoin="round" points="${ps.map((p) => `${X(p.date)},${Y(p.sg)}`).join(' ')}"/>`;
    ps.forEach((p) => { lines += `<circle cx="${X(p.date)}" cy="${Y(p.sg)}" r="5" fill="${p.added ? '#111111' : c}" stroke="${c}" stroke-width="2"><title>${esc(s.name)} · ${esc(p.date)} · ${p.sg.toFixed(3)}${p.type ? ' (' + esc(p.type) + ')' : ''}</title></circle>`; });
  });
  const table = `<div class="sr-only"><table><caption>${esc(title)}</caption><tr><th>סדרה</th><th>תאריך</th><th>צפיפות</th></tr>${series.flatMap((s) => s.points.map((p) => `<tr><td>${esc(s.name)}</td><td>${esc(p.date)}</td><td>${p.sg.toFixed(3)}</td></tr>`)).join('')}</table></div>`;
  return `<figure class="chart" style="margin:0"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(title)}" style="direction:ltr">${g}<line x1="${L}" x2="${W - R}" y1="${H - B}" y2="${H - B}" class="axis" stroke="#8F897F"/>${lines}<text class="ax-text" x="12" y="14" font-size="12" fill="#B8B2A7">SG</text></svg>
    <div class="legend">${series.map((s, i) => `<span><i style="background:${s.color || COLORS[i % COLORS.length]}"></i>${esc(s.name)}</span>`).join('')}<span class="muted">○ = מדידה שנוספה במצב מדריך</span></div>${table}</figure>`;
}
