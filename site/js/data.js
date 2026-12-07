// טעינת נתוני התוכן ופונקציות חישוב
import { get } from './store.js';
import { daysBetween, byDate } from './util.js';

export const D = { recipes: [], equipmentList: [], equipment: [], photos: [], findings: [], drafts: [], manifest: [] };

async function j(url) {
  const r = await fetch(url, { cache: 'no-cache' });
  if (!r.ok) throw new Error('שגיאה בטעינת ' + url);
  return r.json();
}

export async function loadData() {
  const [recipes, equipmentList, eq, photos, findings, manifest] = await Promise.all([
    j('data/recipes.json'), j('data/equipment.json'), j('data/equipment_details.json'),
    j('data/photos.json'), j('data/photo_findings.json'), j('data/photos_manifest.json')
  ]);
  D.recipes = recipes.map((r) => ({ ...r, draft: false }));
  D.drafts = findings.draftRecipes || [];
  D.equipmentList = equipmentList;
  D.equipment = eq.items;
  D.photos = photos.photos;
  D.findings = findings.findings;
  D.manifest = manifest;
}

// סגנונות — תיאור כללי בלבד, ללא כמויות
export const STYLE = {
  'amber-ale': 'אייל בצבע נחושת-ענבר, עם מתיקות לתתית ונגיעות קרמל.',
  'bavarian-wheat': 'בירת חיטה עכורה בסגנון גרמני; השמרים מוסיפים ארומות של בננה וציפורן.',
  'wheat-mint': 'בירת חיטה בהירה עם תוספת נענע טרייה בסוף הרתיחה.',
  'belgian-blond': 'אייל בהיר וחזק יחסית, עם שמרים בלגיים בעלי אופי פירותי ומתובל.',
  'cherry-cider': 'משקה תסוס מרכז דובדבנים, מים וסוכר — ללא הרתחת כשות.',
  'mango-cider': 'משקה תסוס מרכז מנגו טבעי, מים וסוכר — ללא הרתחת כשות.',
  'apple-cider': 'סיידר מרכז תפוחים ללא סוכר וחומרים משמרים — ללא הרתחת כשות.',
  'american-ipa': 'אייל ענברי-אדמדם בסגנון אמריקאי, עם כשות פירותית (Citra ו-Galaxy) ומרירות מאוזנת.'
};
export const ORDER = ['amber-ale', 'bavarian-wheat', 'wheat-mint', 'belgian-blond', 'cherry-cider', 'mango-cider', 'apple-cider', 'american-ipa'];

export function allRecipes({ includeDrafts = true } = {}) {
  const list = [...D.recipes, ...(includeDrafts ? D.drafts.map((d) => ({ ...d, draft: true })) : [])];
  return list.sort((a, b) => ORDER.indexOf(a.id) - ORDER.indexOf(b.id));
}
export const recipe = (id) => allRecipes().find((r) => r.id === id) || null;
// בחירת מתכון למשתתף. סימוני "נשקל ומוכן" של הרכיבים (מפתחות 2:k ו-3:k) שייכים למתכון, ולכן מתאפסים כשהוא מתחלף.
export function selectRecipe(session, id) {
  if (session.recipeId !== id) for (const k of Object.keys(session.checks)) if (/^[23]:/.test(k)) delete session.checks[k];
  session.recipeId = id;
}
export const meta = (id) => get().recipeMeta[id] || {};

export const abv = (og, fg) => (og - fg) * 131.25;

export function measurements(r) {
  const extra = (meta(r.id).extraMeasurements || []).map((m) => ({ ...m, added: true }));
  return [...(r.measurements || []), ...extra].sort(byDate);
}
// רק מדידה שסומנה במפורש כ-OG. בלי OG מסומן לא מחשבים אלכוהול ולא יציבות.
export const ogOf = (ms) => ms.find((m) => m.type === 'OG') || null;

// יציבות: שתי מדידות אחרונות אחרי ה-OG, בהפרש ימים מינימלי ובסטייה מותרת
export function stability(ms, settings = get().settings) {
  const og = ogOf(ms);
  if (!og && ms.length) return { status: 'insufficient', text: 'לא סומנה מדידת OG — יש לסמן את המדידה שנלקחה לפני הוספת השמרים.' };
  const after = ms.filter((m) => m !== og);
  if (after.length < 2) return { status: 'insufficient', text: 'פחות משתי מדידות אחרי ה-OG — לא ניתן לקבוע סיום תסיסה.' };
  const [a, b] = after.slice(-2);
  // מדידה בלי ערך צפיפות תקין (ריק / NaN / מגיבוי פגום) לא נחשבת "יציבה"
  if (!Number.isFinite(a.sg) || !Number.isFinite(b.sg)) return { status: 'insufficient', text: 'באחת משתי המדידות האחרונות אין ערך צפיפות תקין — יש לתקן או למדוד שוב.' };
  const diff = Math.abs(a.sg - b.sg);
  const days = daysBetween(a.date, b.date);
  const tol = Number.isFinite(settings.stableTol) ? settings.stableTol : 0.001;
  if (diff > tol + 1e-9) return { status: 'changing', text: `הצפיפות ${b.sg > a.sg ? 'עלתה' : 'ירדה'} בין שתי המדידות האחרונות (${a.sg.toFixed(3)} ← ${b.sg.toFixed(3)}). לא הוכח סיום תסיסה.`, a, b };
  const minDays = Number.isFinite(settings.stableDays) ? settings.stableDays : 2;
  // תאריך חסר או לא תקין: אי אפשר לדעת כמה ימים עברו, ולכן לא מכריזים על יציבות
  if (!Number.isFinite(days)) return { status: 'insufficient', text: 'לאחת משתי המדידות האחרונות אין תאריך תקין. יש לתקן את התאריך.', a, b };
  if (days < minDays) return { status: 'too-close', text: `שתי מדידות זהות, אך רק ${days} ימים ביניהן (נדרשים לפחות ${minDays}).`, a, b };
  return { status: 'stable', text: `שתי מדידות יציבות (${b.sg.toFixed(3)}) בהפרש ${days} ימים. ניתן לשקול ביקבוק — באישור המדריך.`, a, b };
}
export const STAB_BADGE = { insufficient: ['warn', 'לא הוכחה יציבות'], changing: ['bad', 'בתסיסה'], 'too-close': ['warn', 'נדרשת מדידה נוספת'], stable: ['ok', 'יציבה בשתי מדידות'] };

const UNVERIFIED_RE = /לאמת|יש לאמת|לפי צילום|לפי התמונה|לפי תיעוד/;
export const qtyUnverified = (q) => UNVERIFIED_RE.test(q || '');

// מתכון מלא ומאומת: יש רכיבים, אין כמויות שדורשות אימות, אינו טיוטה, אין ממצאים פתוחים, והמדריך אישר + הגדיר נפח בסיס
export function scalable(r) {
  const m = meta(r.id);
  const reasons = [];
  if (r.draft) reasons.push('המתכון הוא טיוטה מתוך הצילומים');
  if (!r.ingredients || !r.ingredients.length) reasons.push('רשימת הרכיבים טרם אומתה');
  if ((r.ingredients || []).some((i) => qtyUnverified(i.quantity))) reasons.push('יש כמויות שמסומנות לאימות');
  const open = openFindings(r.id);
  if (open.length) reasons.push(`${open.length} ממצאים פתוחים שדורשים אישור`);
  if (!m.verified) reasons.push('המדריך לא סימן את המתכון כמאומת');
  if (!(m.baseVolumeL > 0)) reasons.push('נפח הבסיס של המתכון לא הוגדר');
  return { ok: reasons.length === 0, reasons };
}

export const findingsFor = (rid) => D.findings.filter((f) => f.recipe === rid);
export const findingState = (fid) => get().confirmations[fid] || null;
export const openFindings = (rid) => findingsFor(rid).filter((f) => !findingState(f.id));
// ממצאים פתוחים של מתכון שהשדה שלהם תואם לביטוי (למשל מדידות / סוכר לביקבוק), לסימון "ממתין לאישור" ליד הערך המוצג
export const openFindingsOn = (rid, re) => openFindings(rid).filter((f) => re.test(f.field || ''));
export const MEAS_RE = /מדיד|תאריך|OG/;
export const PRIMING_RE = /ביקבוק|דקסטרוז|נפח/;

// תמונות
export function photo(id) {
  const p = D.photos.find((x) => x.id === id);
  if (!p) return null;
  const o = get().photoMeta[id] || {};
  return { ...p, ...o, src: p.crop ? `assets/photos/crops/${p.crop}` : `assets/photos/original/${p.file}`, orig: `assets/photos/original/${p.file}` };
}
export const shownPhotos = () => D.photos.filter((p) => p.crop).map((p) => photo(p.id)).filter((p) => !p.hidden);
export const photosFor = ({ recipe: rid, step, equipment } = {}) => shownPhotos().filter((p) =>
  (rid === undefined || p.recipe === rid) && (step === undefined || p.step === step) && (equipment === undefined || (p.equipment || []).includes(equipment)));
export const labelFor = (rid) => shownPhotos().find((p) => p.kind === 'label' && p.recipe === rid) || null;
