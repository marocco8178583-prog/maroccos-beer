// Marocco's Beer 1.2.0 — חישוב אלכוהול בטוח לטבלת המדידות ולכרטיסי ה-KPI.
// מדידה שעלתה מעל ה-OG (טעות הקלדה / תוספת סוכר / טמפרטורה) לא מוצגת כאחוז שלילי.
// מודול טהור, בלי תלויות: אותה נוסחה כמו data.js → abv().

export const ABV_FACTOR = 131.25;

const isSG = (x) => typeof x === 'number' && Number.isFinite(x) && x > 0.98 && x < 1.2;

/**
 * @returns {{ value: number|null, status: 'ok'|'rise'|'invalid'|'no-og' }}
 */
export function safeAbv(og, sg) {
  if (og == null) return { value: null, status: 'no-og' };
  if (!isSG(og) || !isSG(sg)) return { value: null, status: 'invalid' };
  if (sg > og) return { value: null, status: 'rise' };
  return { value: Math.round((og - sg) * ABV_FACTOR * 100) / 100, status: 'ok' };
}

export const ABV_MSG = {
  rise: 'המדידה גבוהה מה-OG — לבדוק הקלדה, טמפרטורה או תוספת סוכר',
  invalid: 'ערך לא תקין',
  'no-og': 'אין מדידה שסומנה OG',
};

/** HTML לתא בטבלה. מחזיר "—" עם הסבר נגיש במקום מספר שגוי. */
export function abvCell(og, sg) {
  const r = safeAbv(og, sg);
  if (r.status === 'ok') return `<span dir="ltr">≈ ${r.value.toFixed(1)}%</span>`;
  const m = ABV_MSG[r.status];
  return `<span class="abv-warn" title="${m}"><span aria-hidden="true">—</span><span class="sr-only">${m}</span></span>`;
}

/** מדידות שעלו מעל ה-OG, להצגת אזהרה אחת מעל הטבלה. */
export function risingReadings(og, measurements) {
  if (!isSG(og) || !Array.isArray(measurements)) return [];
  return measurements.filter((m) => m && m.type !== 'OG' && isSG(m.sg) && m.sg > og);
}
