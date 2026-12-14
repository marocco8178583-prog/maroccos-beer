// 1.5.22 — הסדנה הקרובה (לחלון הקופץ) וקובץ יומן לסדנה (לעמוד הסדנאות).
// הנתונים מגיעים מ-Supabase, באותן שאילתות שעמוד הסדנאות משתמש בהן. בלי חיבור — לא מציגים כלום.
import { esc } from '../util.js';

const MIN = 60000;

/** תאריך ושעה בשעון ישראל, קצר: "יום ו׳, 8.1, 19:00". */
export function fmtShort(iso) {
  const d = new Date(iso); if (isNaN(d)) return '';
  return d.toLocaleString('he-IL', { timeZone: 'Asia/Jerusalem', weekday: 'short', day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit' });
}

/**
 * הסדנה הפתוחה הקרובה, עם מספר המקומות הפנויים, או null.
 * בלי טוקן של המשתמש (auth:false) — כדי שהחלון הקופץ לא ישנה את מצב ההתחברות.
 */
export async function fetchNextWorkshop(api, { signal, now = Date.now() } = {}) {
  if (!api.isConfigured()) return null;
  const opts = { auth: false, signal };
  const ws = await api.select('workshops', { select: 'id,title,location,starts_at,duration_min,capacity,status', status: 'eq.published', starts_at: `gte.${new Date(now).toISOString()}`, order: 'starts_at.asc', limit: '1' }, opts);
  const w = Array.isArray(ws) && ws[0];
  if (!w) return null;
  let available = null;
  try {
    const seats = await api.rpc('workshop_seats', { p_ids: [w.id] }, opts);
    const s = (seats || []).find((x) => x.workshop_id === w.id);
    if (s && Number.isFinite(s.available)) available = s.available;
  } catch (e) { if (e && e.name === 'AbortError') throw e; /* בלי מספר מקומות — מציגים רק תאריך */ }
  return { ...w, available };
}

/** שורה לחלון הקופץ. '' כשאין סדנה. */
export function nextLineHTML(w) {
  if (!w) return '';
  const when = fmtShort(w.starts_at); if (!when) return '';
  const seats = w.available == null ? '' : w.available > 0 ? ` · ${w.available === 1 ? 'נשאר מקום אחד' : `${w.available} מקומות פנויים`}` : ' · מלא, יש רשימת המתנה';
  return `<a class="cp-next" id="cpNext" href="#/events" data-cp-go><span class="cp-next-k">הסדנה הקרובה:</span> <time datetime="${esc(w.starts_at)}">${esc(when)}</time>${seats}</a>`;
}

const icsDate = (t) => new Date(t).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
const icsText = (s) => String(s ?? '').replace(/[\\;,]/g, (c) => '\\' + c).replace(/\r?\n/g, '\\n');

/** קובץ יומן לסדנה, עם תזכורת יום לפני ושעתיים לפני. */
export function workshopIcs(w, appUrl = 'https://maroccobeer.netlify.app/') {
  const start = Date.parse(w.starts_at);
  const dur = Number(w.duration_min) > 0 ? Number(w.duration_min) : 180;
  const lines = [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Marocco\'s Beer//HE', 'CALSCALE:GREGORIAN',
    'BEGIN:VEVENT',
    `UID:mb-workshop-${icsText(w.id)}@maroccobeer`,
    `DTSTAMP:${icsDate(Date.now())}`,
    `DTSTART:${icsDate(start)}`,
    `DTEND:${icsDate(start + dur * MIN)}`,
    `SUMMARY:${icsText(w.title || 'סדנת בירה — Marocco\'s Beer')}`,
  ];
  if (w.location) lines.push(`LOCATION:${icsText(w.location)}`);
  lines.push(
    `DESCRIPTION:${icsText(`פרטים והרשמה: ${appUrl}#/events`)}`,
    'BEGIN:VALARM', 'ACTION:DISPLAY', 'TRIGGER:-P1D', `DESCRIPTION:${icsText('סדנת הבירה מחר')}`, 'END:VALARM',
    'BEGIN:VALARM', 'ACTION:DISPLAY', 'TRIGGER:-PT2H', `DESCRIPTION:${icsText('סדנת הבירה בעוד שעתיים')}`, 'END:VALARM',
    'END:VEVENT', 'END:VCALENDAR');
  return lines.join('\r\n');
}

export const icsFileName = (w) => `workshop-${String(w.starts_at || '').slice(0, 10) || 'date'}.ics`;
