// טיימרים מתמשכים (שורדים רענון), עם התראות נגישות: הכרזה לקורא מסך, צליל, רטט, התראת מערכת וטוסט.
import { get, update } from './store.js';
import { esc, uid, announce, toast } from './util.js';

let ctx = null;
function unlockAudio() {
  try { if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)(); if (ctx.state === 'suspended') ctx.resume(); } catch { /* אין שמע */ }
}
['pointerdown', 'keydown', 'touchstart'].forEach((e) => window.addEventListener(e, unlockAudio, { once: false, passive: true }));

function beep() {
  if (!get().settings.sound || !ctx) return;
  try {
    const t0 = ctx.currentTime;
    [0, 0.35, 0.7].forEach((d) => {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = 'sine'; o.frequency.value = 880;
      g.gain.setValueAtTime(0.0001, t0 + d); g.gain.exponentialRampToValueAtTime(0.4, t0 + d + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t0 + d + 0.28);
      o.connect(g).connect(ctx.destination); o.start(t0 + d); o.stop(t0 + d + 0.3);
    });
  } catch { /* ignore */ }
}

export const timers = () => get().timers;
export const leftMs = (t) => (t.done ? 0 : t.endAt ? Math.max(0, t.endAt - Date.now()) : t.pausedLeft);

export function createTimer(label, minutes, { start = true } = {}) {
  const total = Math.round(minutes * 60000);
  const t = { id: uid('t'), label, total, endAt: start ? Date.now() + total : null, pausedLeft: total, done: false };
  update((s) => s.timers.push(t));
  unlockAudio();
  if (start) announce(`טיימר "${label}" הופעל ל-${minutes} דקות`);
  askNotify();
  renderDock();
  return t.id;
}
const find = (id) => get().timers.find((t) => t.id === id);
export function toggle(id) {
  // טיימר שהזמן שלו כבר עבר אבל ה-tick עוד לא רץ: מסיימים אותו (עם התראה) במקום להשהות על 00:00 בלי צפצוף
  const cur = find(id);
  if (cur && !cur.done && cur.endAt && Date.now() >= cur.endAt) { tick(); return; }
  update(() => {
    const t = find(id); if (!t || t.done) return;
    if (t.endAt) { t.pausedLeft = Math.max(0, t.endAt - Date.now()); t.endAt = null; announce(`טיימר "${t.label}" הושהה`); }
    else { t.endAt = Date.now() + t.pausedLeft; announce(`טיימר "${t.label}" ממשיך`); }
  });
  tick();
}
export function resetTimer(id) { update(() => { const t = find(id); if (t) { t.done = false; t.endAt = null; t.pausedLeft = t.total; } }); tick(); }
export function removeTimer(id) { update((s) => { s.timers = s.timers.filter((t) => t.id !== id); }); renderDock(); tick(); }

function askNotify() {
  try { if ('Notification' in window && Notification.permission === 'default') Notification.requestPermission().catch(() => {}); } catch { /* iOS ללא תמיכה */ }
}
// התראת מערכת: דרך ה-Service Worker (חובה בכרום לאנדרואיד, שם new Notification זורק שגיאה), ואם אין — ישירות
function sysNotify(t, msg) {
  try {
    if (!('Notification' in window) || Notification.permission !== 'granted' || !document.hidden) return;
    const opts = { body: msg, icon: 'assets/icons/icon-192.png', badge: 'assets/icons/icon-192.png', tag: 'mb-timer-' + t.id, renotify: true, vibrate: [300, 150, 300, 150, 300], data: { url: './#/tools/timers' } };
    const direct = () => { try { new Notification("Marocco's Beer", opts); } catch { /* אין תמיכה */ } };
    if (navigator.serviceWorker && navigator.serviceWorker.controller) {
      navigator.serviceWorker.getRegistration().then((r) => (r ? r.showNotification("Marocco's Beer", opts) : direct())).catch(direct);
    } else direct();
  } catch { /* ignore */ }
}
// הבהוב כותרת הלשונית. כמה טיימרים שמסתיימים יחד חולקים הבהוב אחד, כך שהכותרת המקורית תמיד חוזרת.
let flashIv = null, flashBase = '';
function flashTitle(label) {
  if (flashIv) clearInterval(flashIv); else flashBase = document.title;
  let n = 0;
  flashIv = setInterval(() => {
    document.title = n++ % 2 ? flashBase : '⏰ ' + label;
    if (n > 10) { clearInterval(flashIv); flashIv = null; document.title = flashBase; }
  }, 700);
}
function fire(t) {
  const msg = `⏰ הטיימר "${t.label}" הסתיים`;
  announce(msg, true); toast(msg, 6000); beep();
  try { navigator.vibrate && navigator.vibrate([300, 150, 300, 150, 300]); } catch { /* ignore */ }
  sysNotify(t, msg);
  flashTitle(t.label);
}

export const fmt = (ms) => { const s = Math.ceil(ms / 1000); const m = Math.floor(s / 60); const h = Math.floor(m / 60); const p = (x) => String(x).padStart(2, '0'); return h ? `${h}:${p(m % 60)}:${p(s % 60)}` : `${p(m)}:${p(s % 60)}`; };

// HTML של טיימר מלא לשימוש בתצוגות
export function timerHTML(t) {
  const left = leftMs(t), pct = 100 - (left / t.total) * 100;
  return `<div class="timer${t.done ? ' done' : ''}" data-tid="${esc(t.id)}" role="timer" aria-label="${esc(t.label)}">
    <div class="spread"><b>${esc(t.label)}</b><span class="t">${fmt(left)}</span></div>
    <div class="progress" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(pct)}" aria-label="התקדמות"><i style="width:${pct}%"></i></div>
    <div class="row" style="margin-top:8px">
      <button class="btn gold sm" data-tact="toggle" data-id="${esc(t.id)}" type="button">${t.done ? 'הסתיים' : t.endAt ? 'השהה' : 'הפעל'}</button>
      <button class="btn sec sm" data-tact="reset" data-id="${esc(t.id)}" type="button">איפוס</button>
      <button class="btn sec sm" data-tact="remove" data-id="${esc(t.id)}" type="button">הסרה</button>
    </div></div>`;
}
export const allTimersHTML = () => timers().length ? timers().map(timerHTML).join('') : '<p class="muted small">אין טיימרים פעילים.</p>';

document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-tact]'); if (!b) return;
  const id = b.dataset.id;
  if (b.dataset.tact === 'toggle') toggle(id);
  else if (b.dataset.tact === 'reset') resetTimer(id);
  else if (b.dataset.tact === 'remove') { removeTimer(id); document.querySelectorAll(`.timer[data-tid="${id}"]`).forEach((el) => el.remove()); }
  else if (b.dataset.tact === 'new') {
    const min = parseFloat(b.dataset.min || document.getElementById(b.dataset.input)?.value);
    if (!(min > 0)) { toast('יש להזין מספר דקות'); return; }
    createTimer(b.dataset.label || document.getElementById(b.dataset.labelInput)?.value || `טיימר ${min} דק׳`, min);
    const box = document.getElementById(b.dataset.target || 'timerBox'); if (box) box.innerHTML = allTimersHTML();
  }
  if (b.dataset.tact !== 'new') { document.querySelectorAll(`.timer[data-tid="${id}"]`).forEach((el) => { const t = find(id); if (t) el.outerHTML = timerHTML(t); }); }
});

export function renderDock() {
  const dock = document.getElementById('dock'); if (!dock) return;
  dock.innerHTML = timers().map((t) => `<button class="chip${t.done ? ' done' : ''}" data-dock="${esc(t.id)}" type="button" aria-label="טיימר ${esc(t.label)}"><span>⏱</span><span class="dt" style="direction:ltr">${fmt(leftMs(t))}</span><span class="small">${esc(t.label)}</span></button>`).join('');
}
document.addEventListener('click', (e) => { const c = e.target.closest('[data-dock]'); if (c) location.hash = '#/tools/timers'; });

export function tick() {
  let changed = false;
  for (const t of timers()) {
    if (!t.done && t.endAt && Date.now() >= t.endAt) { t.done = true; t.endAt = null; t.pausedLeft = 0; changed = true; fire(t); }
    document.querySelectorAll(`.timer[data-tid="${t.id}"]`).forEach((el) => {
      const left = leftMs(t), pct = 100 - (left / t.total) * 100;
      el.querySelector('.t').textContent = fmt(left);
      el.querySelector('.progress i').style.width = pct + '%';
      el.querySelector('.progress').setAttribute('aria-valuenow', Math.round(pct));
      el.classList.toggle('done', t.done);
      const btn = el.querySelector('[data-tact="toggle"]'); if (btn) btn.textContent = t.done ? 'הסתיים' : t.endAt ? 'השהה' : 'הפעל';
    });
    const chip = document.querySelector(`[data-dock="${esc(t.id)}"]`);
    if (chip) { chip.querySelector('.dt').textContent = fmt(leftMs(t)); chip.classList.toggle('done', t.done); }
  }
  if (changed) update(() => {});
  syncWakeLock();
}

// מסך דלוק בזמן שטיימר רץ (Screen Wake Lock), כדי שהטלפון לא יירדם באמצע רתיחה וההתראה תישמע.
// משתחרר כשאין טיימר פעיל. בדפדפן בלי תמיכה — אין שינוי.
let wakeLock = null, wakeBusy = false;
async function syncWakeLock() {
  if (!('wakeLock' in navigator) || wakeBusy) return;
  const running = timers().some((t) => !t.done && t.endAt);
  try {
    if (running && !wakeLock && document.visibilityState === 'visible') {
      wakeBusy = true;
      wakeLock = await navigator.wakeLock.request('screen');
      wakeLock.addEventListener('release', () => { wakeLock = null; });
    } else if (!running && wakeLock) {
      wakeBusy = true;
      await wakeLock.release(); wakeLock = null;
    }
  } catch { wakeLock = null; } finally { wakeBusy = false; }
}
export function startTicker() { renderDock(); tick(); setInterval(tick, 500); document.addEventListener('visibilitychange', tick); }
