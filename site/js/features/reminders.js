// Marocco's Beer 1.2.0 — תזכורת למדידה הבאה בזמן התסיסה.
// אחרי כל מדידה מחשבים מתי המדידה הבאה, מציגים כרטיס במסך הבית,
// ומאפשרים להוסיף אותה ליומן (קובץ .ics עם התראה) — זה עובד גם כשהאפליקציה סגורה.
//
// מגבלה: אתר סטטי בלי שרת לא יכול לשלוח התראה כשהאפליקציה סגורה.
// התראה בדפדפן (Notification) מוצגת רק כשהאפליקציה נפתחת ויש מדידה שהגיע זמנה.
// לכן קובץ היומן הוא הדרך האמינה.

const DAY = 86400000;
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/** תאריך YYYY-MM-DD או ISO → מילישניות. תאריך בלי שעה = 09:00 מקומית. */
export function toTime(d) {
  if (d instanceof Date) return d.getTime();
  if (typeof d === 'number') return d;
  if (/^\d{4}-\d{2}-\d{2}$/.test(d || '')) { const [y, m, dd] = d.split('-').map(Number); return new Date(y, m - 1, dd, 9, 0).getTime(); }
  const t = Date.parse(d);
  return Number.isFinite(t) ? t : NaN;
}

/** זמן המדידה הבאה, או null כשאין מדידות. ברירת מחדל: יומיים (כלל היציבות). */
export function nextDue(measurements, intervalDays = 2) {
  const times = (measurements || []).map((m) => toTime(m?.date)).filter(Number.isFinite);
  if (!times.length) return null;
  return Math.max(...times) + intervalDays * DAY;
}

/**
 * @param {Array} workshops
 * @param {object} a adapters: measurements(ws), isActive(ws), name(ws), id(ws), href?(ws), intervalDays?, now?
 * @returns {Array<{id,name,href,due,status:'overdue'|'today'|'soon'|'later', days:number}>}
 */
export function reminders(workshops, a) {
  const now = a.now ?? Date.now();
  const startOfToday = new Date(now); startOfToday.setHours(0, 0, 0, 0);
  const t0 = startOfToday.getTime();
  const out = [];
  for (const ws of workshops || []) {
    if (!a.isActive(ws)) continue;
    const due = nextDue(a.measurements(ws), a.intervalDays ?? 2);
    if (due == null) continue;
    const days = Math.floor((due - t0) / DAY);
    const status = days < 0 ? 'overdue' : days === 0 ? 'today' : days === 1 ? 'soon' : 'later';
    out.push({ id: a.id(ws), name: a.name(ws), href: a.href ? a.href(ws) : '#/workshop', due, status, days });
  }
  return out.sort((x, y) => x.due - y.due);
}

const fmt = (t) => new Date(t).toLocaleDateString('he-IL', { weekday: 'long', day: 'numeric', month: 'numeric' });
const LABEL = {
  overdue: (r) => `באיחור של ${-r.days === 1 ? 'יום' : `${-r.days} ימים`}`,
  today: () => 'היום',
  soon: () => 'מחר',
  later: (r) => `בעוד ${r.days} ימים`,
};

/** כרטיס למסך הבית. מחזיר '' כשאין אצווה פעילה. */
export function homeCard(list) {
  if (!list.length) return '';
  const urgent = list.filter((r) => r.status === 'overdue' || r.status === 'today');
  return `
<section class="rem panel" aria-labelledby="rem-h">
  <h2 id="rem-h">${urgent.length ? 'הגיע הזמן למדוד' : 'המדידה הבאה'}</h2>
  <ul class="rem-list">
    ${list.slice(0, 4).map((r) => `
    <li class="rem-item rem-${r.status}">
      <a href="${esc(r.href || '#/workshop')}"><strong>${esc(r.name)}</strong></a>
      <span class="rem-when">${LABEL[r.status](r)} · ${fmt(r.due)}</span>
      <button type="button" class="btn sec sm" data-rem-ics="${esc(r.id)}" aria-label="הוספת המדידה של ${esc(r.name)} ליומן">הוסף ליומן</button>
    </li>`).join('')}
  </ul>
  <p class="rem-tip">מודדים באותה שעה ובאותה טמפרטורה. שתי מדידות זהות בהפרש של יומיים = התסיסה הסתיימה (באישור המדריך).</p>
</section>`;
}

const icsDate = (t) => new Date(t).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
const icsText = (s) => String(s).replace(/[\\;,]/g, (c) => '\\' + c).replace(/\n/g, '\\n');

/** קובץ יומן עם התראה שעה לפני. ברירת המחדל: מדידה; summary / description / alarm משנים את הטקסט (למשל "הבירה מוכנה"). */
export function ics(r, appUrl = 'https://maroccobeer.netlify.app/') {
  const now = icsDate(Date.now());
  return [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Marocco\'s Beer//HE', 'CALSCALE:GREGORIAN',
    'BEGIN:VEVENT',
    `UID:mb-${icsText(r.id)}-${icsDate(r.due)}@maroccobeer`,
    `DTSTAMP:${now}`,
    `DTSTART:${icsDate(r.due)}`,
    `DTEND:${icsDate(r.due + 15 * 60000)}`,
    `SUMMARY:${icsText(r.summary || `מדידת הידרומטר — ${r.name}`)}`,
    `DESCRIPTION:${icsText(`${r.description || 'למדוד כוח משיכה ולרשום באפליקציה:'} ${appUrl}${r.href || ''}`)}`,
    'BEGIN:VALARM', 'ACTION:DISPLAY', 'TRIGGER:-PT60M', `DESCRIPTION:${icsText(r.alarm || 'מדידה בעוד שעה')}`, 'END:VALARM',
    'END:VEVENT', 'END:VCALENDAR',
  ].join('\r\n');
}

const localDay = (t = Date.now()) => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

// התראת מערכת: דרך ה-Service Worker (בכרום לאנדרואיד new Notification זורק שגיאה), ואם אין SW שולט — ישירות.
// מחזירה false אם ההתראה בוודאות לא נשלחה.
function showNotice(title, opts) {
  try {
    const sw = typeof navigator !== 'undefined' && navigator.serviceWorker;
    if (sw && sw.controller) {
      sw.getRegistration().then((reg) => (reg ? reg.showNotification(title, opts) : new Notification(title, opts))).catch(() => {});
      return true;
    }
    new Notification(title, opts); return true;
  } catch { return false; }
}

/**
 * התראה בפתיחת האפליקציה, פעם ביום לכל אצווה.
 * @param {Array} list  פלט של reminders()
 * @param {{get(k):string|null,set(k,v):void}} mem
 */
export function notifyDue(list, mem) {
  if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return 0;
  const today = localDay();
  let n = 0;
  for (const r of list) {
    if (r.status !== 'overdue' && r.status !== 'today') continue;
    const k = `mb-rem:${r.id}`;
    try { if (mem.get(k) === today) continue; } catch { /* storage חסום — מציגים בכל זאת */ }
    if (!showNotice('הגיע הזמן למדוד', { body: r.name, tag: k, lang: 'he', dir: 'rtl', icon: 'assets/icons/icon-192.png', data: { url: './#/' } })) continue;
    try { mem.set(k, today); } catch { /* */ } // מסמנים "הוצג היום" רק אחרי שההתראה נשלחה
    n++;
  }
  return n;
}

/** חיבור כפתורי "הוסף ליומן". */
export function mount(root, list, download, signal) {
  root.addEventListener('click', (e) => {
    const b = e.target.closest('[data-rem-ics]');
    if (!b) return;
    const r = list.find((x) => String(x.id) === b.dataset.remIcs);
    if (r) download(`measure-${String(r.id).replace(/[^\w-]/g, '_')}.ics`, ics(r), 'text/calendar');
  }, signal ? { signal } : undefined);
}
