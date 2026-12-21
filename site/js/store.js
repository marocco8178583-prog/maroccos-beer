// שמירת מצב מקומית (localStorage) + גיבוי/שחזור JSON.
// אין backend בפרויקט; אם יתווסף — יש להחליף את load/save כאן בלבד.
const KEY = 'maroccos-beer:v1';
export const SCHEMA = 1;

export const defaults = () => ({
  schema: SCHEMA,
  settings: { stableDays: 2, stableTol: 0.001, lang: 'he', sound: true },
  session: { workshopId: null, recipeId: null, step: 0, checks: {}, done: {}, notes: '', measurements: [], bottlingDate: '', drinkDate: '' },
  workshops: [],
  confirmations: {},     // findingId -> {status:'approved'|'rejected', choice, note, at}
  recipeMeta: {},        // recipeId -> {verified, baseVolumeL, extraMeasurements:[], drinkDate}
  inventory: {},         // stockKey -> qty
  photoMeta: {},         // photoId -> {alt, recipe, step, hidden}
  uploads: [],           // [{id, name, alt, recipe, step, workshopId, at}] (הקבצים ב-IndexedDB)
  timers: [],            // [{id,label,total,endAt,pausedLeft,done}]
  ui: { lastRoute: '#/' }
});

let state = null;
const subs = new Set();
let storageOK = true;
let recoveredKey = null; // מפתח שבו נשמר עותק של נתונים פגומים שלא ניתן היה לקרוא
// נתונים פגומים שלא הצלחנו לשמור להם עותק: השמירה נעולה כדי לא לדרוס אותם, עד שהמדריך מוריד עותק / משחזר / מאפס
let corruptRaw = null;

// מיזוג נתונים שמורים לתוך ברירות המחדל.
// אובייקט עם שדות ידועים (settings, session) ממוזג שדה-שדה; אובייקט-מילון שברירת המחדל שלו ריקה
// (checks, done, confirmations, recipeMeta, inventory, photoMeta) מועתק כולו — אחרת הנתונים נמחקים בכל רענון.
function merge(base, data) {
  if (!data || typeof data !== 'object' || Array.isArray(data)) return base;
  for (const k of Object.keys(base)) {
    const v = data[k], b = base[k];
    if (v === undefined || v === null) continue;
    if (b && typeof b === 'object' && !Array.isArray(b)) {
      if (typeof v !== 'object' || Array.isArray(v)) continue;
      base[k] = Object.keys(b).length ? merge(b, v) : { ...v };
    } else if (Array.isArray(b)) { if (Array.isArray(v)) base[k] = v; }
    else base[k] = v;
  }
  return base;
}

export function load() {
  let raw = null;
  try { raw = localStorage.getItem(KEY); } catch { storageOK = false; }
  let parsed = null;
  try { parsed = raw ? JSON.parse(raw) : null; }
  catch {
    parsed = null;
    // לא דורסים בשקט: שומרים עותק של המחרוזת הפגומה לפני שברירות המחדל ייכתבו מעליה
    recoveredKey = `${KEY}:corrupt-${new Date().toISOString().replace(/[:.]/g, '-')}`;
    try { localStorage.setItem(recoveredKey, raw); }
    catch { recoveredKey = null; corruptRaw = raw; storageOK = false; } // אין עותק: לא כותבים מעל המקור
  }
  state = merge(defaults(), parsed);
  return state;
}
export const recoveredCorruptKey = () => recoveredKey;
// המחרוזת הפגומה כשלא נשמר לה עותק (null אם אין בעיה). כל עוד היא קיימת — השמירה נעולה.
export const unsavedCorruptData = () => corruptRaw;
export function releaseCorrupt() { corruptRaw = null; }
export const get = () => state || load();
export const storageAvailable = () => storageOK;

let saveTimer = null;
// בזמן הצגה מחדש בעקבות שמירה בלשונית אחרת לא כותבים: אחרת שתי לשוניות כותבות זו לזו בלי סוף
let muted = false;
export function save() {
  clearTimeout(saveTimer);
  if (!muted) saveTimer = setTimeout(flush, 120);
  subs.forEach((f) => f(state));
}
// מחזירה true אם הנתונים נשמרו במכשיר בפועל
export function flush() {
  clearTimeout(saveTimer);
  if (corruptRaw !== null) { storageOK = false; return false; }
  try { localStorage.setItem(KEY, JSON.stringify(state)); storageOK = true; }
  catch { storageOK = false; }
  return storageOK;
}
export function update(fn) { fn(state); save(); }
export function subscribe(f) { subs.add(f); return () => subs.delete(f); }

export function exportJSON() {
  return JSON.stringify({ app: "Marocco's Beer", exportedAt: new Date().toISOString(), data: state }, null, 2);
}
const BEFORE_RESTORE = KEY + ':before-restore';
export function importJSON(text) {
  const obj = JSON.parse(text);
  const data = obj && obj.data ? obj.data : obj;
  if (!data || typeof data !== 'object' || !('workshops' in data)) throw new Error('הקובץ אינו גיבוי של Marocco\'s Beer');
  // עותק של המצב הנוכחי לפני השחזור, כדי שאפשר יהיה לבטל
  let undoSaved = false;
  try { localStorage.setItem(BEFORE_RESTORE, JSON.stringify({ at: new Date().toISOString(), data: state })); undoSaved = true; } catch { /* אין מקום — ממשיכים, והקורא מתריע */ }
  state = merge(defaults(), data);
  releaseCorrupt(); // שחזור מכוון מחליף גם נתונים פגומים
  const saved = flush(); subs.forEach((f) => f(state));
  return { saved, undoSaved };
}
export function beforeRestoreInfo() {
  try { const o = JSON.parse(localStorage.getItem(BEFORE_RESTORE)); return o && o.data ? o : null; } catch { return null; }
}
export function undoRestore() {
  const o = beforeRestoreInfo(); if (!o) return false;
  state = merge(defaults(), o.data); const saved = flush(); subs.forEach((f) => f(state));
  // את עותק הביטול מוחקים רק אם המצב המשוחזר נשמר בפועל
  if (saved) { try { localStorage.removeItem(BEFORE_RESTORE); } catch { /* */ } }
  return saved ? true : 'unsaved';
}
// מחזירה true אם האיפוס נשמר במכשיר
export function reset() { state = defaults(); releaseCorrupt(); const saved = flush(); subs.forEach((f) => f(state)); return saved; }
window.addEventListener('pagehide', () => flush());
// שתי לשוניות פתוחות: כשלשונית אחרת שומרת, טוענים את המצב שלה במקום לדרוס אותו בשמירה הבאה
window.addEventListener('storage', (e) => {
  if (e.key !== KEY || !e.newValue) return;
  // 1.5.26: lastRoute belongs to this tab. Taking the other tab's value made both tabs rewrite it on every render, so two open tabs re-rendered each other endlessly (about 4 times a second).
  try { const parsed = JSON.parse(e.newValue); clearTimeout(saveTimer); const mine = state && state.ui && state.ui.lastRoute; state = merge(defaults(), parsed); if (mine) state.ui.lastRoute = mine; subs.forEach((f) => f(state));
    muted = true; try { window.dispatchEvent(new Event('hashchange')); } finally { muted = false; } }
  catch { /* ערך לא תקין מלשונית אחרת — מתעלמים */ }
});
