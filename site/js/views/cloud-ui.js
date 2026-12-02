// רכיבים משותפים למסכי הענן (התחברות, אזור אישי, סדנאות, יומן, ניהול)
import { esc } from '../util.js';
import { isConfigured } from '../backend/supa.js';

// פרמטרים אחרי "?" ב-hash, למשל #/login?next=%23%2Fevents
export function routeQuery() {
  const h = location.hash; const i = h.indexOf('?');
  return new URLSearchParams(i >= 0 ? h.slice(i + 1) : '');
}
// יעד חזרה בטוח: רק נתיב פנימי באתר
export function safeNext(fallback = '#/account') {
  const n = routeQuery().get('next') || '';
  return /^#\/[a-z-]*(\/[\w-]*)*$/i.test(n) ? n : fallback;
}

export const notConfiguredHTML = (what) => `<div class="alert info" role="status"><strong>${esc(what)} עוד לא זמין</strong>
  החיבור לשרת המאובטח עוד לא הוגדר באתר, ולכן אין כרגע חשבונות, הרשמה מקוונת או שמירה בענן. כל שאר האתר עובד כרגיל, והנתונים המקומיים נשמרים במכשיר.</div>`;

export const loginNeededHTML = (next, what = 'כדי להמשיך') => `<div class="alert info"><strong>צריך להתחבר</strong>${esc(what)} יש להתחבר לחשבון.
  <div class="row cloud-actions"><a class="btn gold" href="#/login?next=${encodeURIComponent(next)}">התחברות</a><a class="btn sec" href="#/signup?next=${encodeURIComponent(next)}">יצירת חשבון</a></div></div>`;

export const loadingHTML = (txt = 'טוען…') => `<p class="muted cloud-loading" role="status" aria-live="polite">${esc(txt)}</p>`;
export const errorHTML = (msg) => `<div class="alert bad" role="alert"><strong>שגיאה</strong>${esc(msg)}</div>`;

// תאריך ושעה בשעון ישראל
export function fmtDateTime(iso) {
  if (!iso) return '—';
  const d = new Date(iso); if (isNaN(d)) return esc(iso);
  return d.toLocaleString('he-IL', { timeZone: 'Asia/Jerusalem', weekday: 'short', day: 'numeric', month: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}
// datetime-local (שעון ישראל) ⇄ ISO
export function toLocalInput(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jerusalem', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(d).map((p) => [p.type, p.value]));
  return `${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}`;
}
export function fromLocalInput(v) {
  if (!v) return null;
  // מחשבים את ההפרש של אזור הזמן של ישראל לאותו רגע (כולל שעון קיץ)
  const guess = new Date(v + 'Z');
  const asIL = new Date(new Date(guess).toLocaleString('en-US', { timeZone: 'Asia/Jerusalem' }));
  const asUTC = new Date(new Date(guess).toLocaleString('en-US', { timeZone: 'UTC' }));
  return new Date(guess.getTime() - (asIL - asUTC)).toISOString();
}

// הודעת שגיאה/הצלחה בתוך טופס
export function setMsg(el, kind, text) {
  if (!el) return;
  if (!text) { el.hidden = true; el.textContent = ''; return; }
  el.className = `alert ${kind}`; el.setAttribute('role', kind === 'bad' ? 'alert' : 'status');
  el.textContent = text; el.hidden = false;
}
// כפתור בזמן שליחה
export async function busy(btn, fn) {
  const t = btn ? btn.textContent : '';
  if (btn) { btn.disabled = true; btn.setAttribute('aria-busy', 'true'); btn.textContent = 'רגע…'; }
  try { return await fn(); } finally { if (btn) { btn.disabled = false; btn.removeAttribute('aria-busy'); btn.textContent = t; } }
}
export { isConfigured };
