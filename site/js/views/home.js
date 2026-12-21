import { download } from '../util.js';
import { allRecipes, recipe, measurements, meta, stability } from '../data.js';
import { get } from '../store.js';
import { reminders, homeCard, mount as mountReminders } from '../features/reminders.js';
import { lineupHTML, mountLineup } from '../features/lineup.js';
import { myDueItem } from './mybeer.js';

// אצוות בתסיסה שצריך למדוד: סדנאות של המדריך (עם מדידות, בלי תאריך ביקבוק, לא יציבות),
// ומתכונים שהמדריך מוסיף להם מדידות במצב מדריך ועדיין לא בוקבקו.
export function dueList() {
  const s = get();
  const interval = Number.isFinite(s.settings.stableDays) ? s.settings.stableDays : 2;
  const items = [
    ...s.workshops.map((w) => ({ id: 'ws-' + w.id, name: w.name || recipe(w.recipeId)?.name || 'סדנה', href: `#/admin/workshops/${w.id}`, ms: w.measurements || [], bottled: !!w.bottlingDate })),
    ...allRecipes().filter((r) => (meta(r.id).extraMeasurements || []).length).map((r) => ({ id: 'r-' + r.id, name: r.name, href: `#/recipe/${r.id}`, ms: measurements(r), bottled: !!r.bottling_date })),
    ...[myDueItem()].filter(Boolean)
  ];
  return reminders(items, {
    measurements: (x) => x.ms,
    isActive: (x) => !x.bottled && x.ms.length > 0 && stability(x.ms).status !== 'stable',
    name: (x) => x.name, id: (x) => x.id, href: (x) => x.href, intervalDays: interval
  });
}
let lastDue = [];

// שלבי ההכנה בדף הבית. הקישור מוביל לשלב המתאים בסדנה המודרכת.
const STAGES = [
  ['1-plan', 'הכנה ותכנון', 'מתכון, ציוד וחומרי גלם', 0],
  ['2-mash', 'השריה', 'מיצוי סוכרים וטעם מהגרעינים', 3],
  ['3-boil', 'בישול', 'הוספת כשות, מרירות וארומה', 3],
  ['4-cool', 'קירור', 'הורדת הטמפרטורה לתסיסה', 4],
  ['5-ferment', 'תסיסה', 'הפיכת הסוכרים לאלכוהול', 5],
  ['6-bottle', 'ביקבוק', 'מילוי, סגירה והתבגרות', 6],
  ['7-carbonate', 'הגזה', 'יצירת בועות טבעיות בבקבוק', 6],
  ['8-cheers', 'לחיים!', 'טועמים, נהנים וחוגגים', 7]
];
const CATS = [
  ['recipes', 'מתכונים', 'מתכונים מנוסים ומוצלחים', '#/recipes'],
  ['ingredients', 'חומרי גלם', 'לתת, כשות, שמרים ותוספים', '#/ingredients'],
  ['equipment', 'ציוד', 'כל מה שצריך למבשלה ביתית', '#/equipment'],
  ['flavors', 'טעמים מיוחדים', 'תוספות וגרסאות יצירתיות', '#/flavors']
];
const MUG = '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M5 8h10v11a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2z"/><path d="M15 10h2.5a2.5 2.5 0 0 1 0 5H15"/><path d="M5 8c0-2 1.5-3.5 3.5-3.5.6-1 1.7-1.5 2.8-1.5 1.8 0 3.2 1.4 3.7 3"/><path d="M8.5 12v5M11.5 12v5"/></svg>';

// 1.5.27: כאן יופיעו תמונות מהסדנאות. כרטיסי המתכונים עם התמונות שלהם נמצאים בעמוד המתכונים (#/recipes).
// להוספת תמונה: קובץ ב-assets/photos/workshops/ ושורה ['שם-קובץ.jpg', 'תיאור התמונה'], וגם ב-SHELL של sw.js.
const WORKSHOP_PHOTOS = [];
function workshopPhotos() {
  if (!WORKSHOP_PHOTOS.length) return '';
  return `<section class="ws-photos" aria-labelledby="wsPhotosH">
    <h2 id="wsPhotosH" class="sec-title">מהסדנאות שלנו</h2>
    <div class="grid">${WORKSHOP_PHOTOS.map(([f, alt]) => `<img src="assets/photos/workshops/${f}" alt="${alt}" loading="lazy">`).join('')}</div>
  </section>`;
}

export function home() {
  const s = get().session;
  lastDue = dueList();
  return `${homeCard(lastDue)}
  <section class="hero hero-v2">
    <div class="hero-text">
      <h1>בואו לבשל בירה משלכם<span>סדנאות בירה ביתית של <em class="nw">Marocco's Beer</em></span></h1>
      <div class="divider" aria-hidden="true"><i></i><b>🌾</b><i></i></div>
      <p>מריחים את הלתת, מבשלים יחד סביב הסיר, ואחרי כמה שבועות פותחים בקבוק של בירה שעשיתם בידיים שלכם. לחיים!</p>
      <div class="row hero-cta">
        <a class="btn gold big" href="#/workshop">${s.step > 0 || s.recipeId ? 'המשך הסדנה' : 'לתחילת הסדנה'} <span aria-hidden="true">◀</span></a>
        ${s.recipeId || (s.measurements || []).length || s.workshopId ? '<a class="btn sec big" href="#/my-beer">🍺 הבירה שלי</a>' : ''}
        <a class="hero-link" href="#/recipes">לספריית המתכונים</a>
      </div>
    </div>
    <div class="hero-img"><img src="assets/photos/ui/hero.jpg" alt="כוס בירה של Marocco's עם קצף, לצד כשות, גרעיני לתת ודוודי בישול" width="820" height="336" fetchpriority="high"></div>
  </section>

  <section class="stages-sec" aria-labelledby="stagesH">
    <h2 id="stagesH" class="sec-title">${MUG} שלבי הכנת הבירה</h2>
    <ol class="stages">${STAGES.map(([img, t, sub, step], i) => `<li><a href="#/workshop/${step}" class="stage">
      <span class="stage-img"><img src="assets/photos/ui/stage-${img}.jpg" alt="" loading="lazy" width="190" height="128"></span>
      <span class="stage-num" aria-hidden="true">${i + 1}</span><b>${t}</b><small>${sub}</small></a></li>`).join('')}</ol>
    <p class="small muted">התמונות בדף הבית הן תמונות אווירה להמחשה. הצילומים מהבישולים של Marocco's מופיעים במתכונים ובציוד. בסיידר אין השריה ואין רתיחה עם כשות: מכינים תירוש מרכז פרי, מים וסוכר.</p>
  </section>

  ${lineupHTML()}

  <section class="cats" aria-label="קטגוריות">${CATS.map(([k, t, sub, href]) => `<a class="cat" href="${href}">
    <span class="cat-img"><img src="assets/photos/ui/cat-${k}.jpg" alt="" loading="lazy" width="360" height="108"></span>
    <span class="cat-txt"><b>${t}</b><small>${sub}</small></span><span class="cat-arrow" aria-hidden="true">‹</span></a>`).join('')}</section>

  ${workshopPhotos()}`;
}

export function mount(root, _p, signal) { mountReminders(root, lastDue, download, signal); mountLineup(root, signal); }
