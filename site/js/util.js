// כלים כלליים
export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];

const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ESC[c]);

export const uid = (p = 'id') => p + '-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

export function fmtDate(iso) {
  if (!iso) return '—';
  const d = new Date(iso + (iso.length === 10 ? 'T12:00:00' : ''));
  if (isNaN(d)) return esc(iso);
  return d.toLocaleDateString('he-IL', { day: 'numeric', month: 'numeric', year: 'numeric' });
}
export const todayISO = () => {
  const d = new Date(); d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 10);
};
export const daysBetween = (a, b) => Math.round((new Date(b + 'T12:00:00') - new Date(a + 'T12:00:00')) / 864e5);
// מיון מדידות לפי תאריך (מדידה בלי תאריך — בהתחלה)
export const byDate = (a, b) => String(a.date || '').localeCompare(String(b.date || ''));
export const fmtSG = (v) => (v == null || isNaN(v) ? '—' : Number(v).toFixed(3));

export function toast(msg, ms = 2600) {
  const t = document.createElement('div');
  t.className = 'toast'; t.setAttribute('role', 'status'); t.textContent = msg;
  document.body.appendChild(t);
  setTimeout(() => t.remove(), ms);
}
export function announce(msg, assertive = false) {
  const el = document.getElementById(assertive ? 'live' : 'polite');
  if (!el) return;
  el.textContent = '';
  setTimeout(() => { el.textContent = msg; }, 50);
}
export function download(name, text, type = 'application/json') {
  const blob = new Blob([text], { type });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = name;
  document.body.appendChild(a); a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
}

// דיאלוג כללי
export function openDialog(html, { cls = '', label = 'חלון' } = {}) {
  const d = document.createElement('dialog');
  d.className = cls;
  d.setAttribute('aria-label', label);
  d.innerHTML = `<div class="d-in"><button class="x" type="button" aria-label="סגירה">✕</button>${html}</div>`;
  document.body.appendChild(d);
  d.querySelector('.x').addEventListener('click', () => d.close());
  d.addEventListener('click', (e) => { if (e.target === d) d.close(); });
  d.addEventListener('close', () => d.remove());
  if (d.showModal) d.showModal(); else d.setAttribute('open', '');
  return d;
}
