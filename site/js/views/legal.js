// מדיניות פרטיות ותנאי שימוש — טיוטות לאישור בעל העסק (ומומלץ: עורך דין). אינן ייעוץ משפטי.
// דפי תוכן כלליים (#/page/<slug>) מתוך content_pages.
import { esc } from '../util.js';
import { SITE_CONTACT as C } from '../site-config.js';
import * as api from '../backend/supa.js';
import { loadingHTML, errorHTML } from './cloud-ui.js';

const DRAFT = `<div class="alert warn"><strong>טיוטה</strong>הנוסח ממתין לאישור בעל העסק ואינו ייעוץ משפטי.</div>`;

export const privacy = () => `<div class="page-hero"><h1>מדיניות פרטיות</h1></div>${DRAFT}
<section class="panel legal">
  <h2>מי אנחנו</h2><p>${esc(C.businessName)}, סדנאות בירה וסיידר ביתי. לפניות בנושא פרטיות: <a href="mailto:${esc(C.email)}" dir="ltr">${esc(C.email)}</a>.</p>
  <h2>איזה מידע נשמר</h2>
  <ul><li><b>במכשיר שלכם בלבד</b> (בלי חשבון): נתוני הסדנה, מדידות, הערות, יומן בישול מקומי ותמונות שהעליתם. המידע לא נשלח אלינו.</li>
  <li><b>בחשבון</b> (אם נרשמתם): אימייל, שם להצגה, טלפון אם בחרתם להוסיף, ההרשמות שלכם לסדנאות, ויומן הבישול בענן אם בחרתם להשתמש בו.</li></ul>
  <h2>למה אנחנו משתמשים במידע</h2><p>לניהול החשבון, ההרשמה לסדנאות ותיאום מולכם. לא משתמשים במידע לפרסום ולא מוכרים אותו.</p>
  <h2>מי רואה את המידע</h2><p>אתם, ומנהל האתר — רק את פרטי הנרשמים לסדנאות (שם, אימייל, טלפון) לצורך תיאום. יומן הבישול בענן פרטי לכם בלבד. המידע מאוחסן אצל ספק התשתית Supabase.</p>
  <h2>כמה זמן נשמר</h2><p>כל עוד החשבון פעיל. מחיקת החשבון (באזור האישי) מוחקת את הפרטים, ההרשמות ויומן הבישול בענן.</p>
  <h2>הזכויות שלכם</h2><p>לעיין, לתקן, להוריד את כל המידע (באזור האישי: "הורדת הנתונים שלי") ולמחוק את החשבון.</p>
  <h2>עוגיות ואחסון בדפדפן</h2><p>האתר לא משתמש בעוגיות פרסום או בכלי מעקב. הדפדפן שומר נתונים מקומיים לצורך פעולת האתר, ואת פרטי ההתחברות לחשבון.</p>
  <h2>גיל</h2><p>השירות והסדנאות מיועדים לבני 18 ומעלה.</p>
</section>`;

export const terms = () => `<div class="page-hero"><h1>תנאי שימוש</h1></div>${DRAFT}
<section class="panel legal">
  <h2>כללי</h2><p>השימוש באתר ${esc(C.businessName)} כפוף לתנאים אלה. התכנים (מתכונים, הסברים, מחשבונים) ניתנים לצורכי לימוד והעשרה.</p>
  <h2>גיל ושתייה אחראית</h2><p>ההרשמה לסדנאות ולחשבון מגיל 18 בלבד. בסדנאות יש טעימות אלכוהול; יש לשתות באחריות ולא לנהוג לאחר שתייה.</p>
  <h2>הרשמה לסדנאות</h2><p>ההרשמה באתר שומרת מקום בכפוף לקיבולת. כשהסדנה מלאה נכנסים לרשימת המתנה, ומקום שמתפנה עובר אוטומטית לממתין הראשון. מועדים עשויים להשתנות; במקרה של ביטול נעדכן את הנרשמים. תנאי תשלום וביטול ייקבעו מול בעל העסק — אין כרגע תשלום באתר.</p>
  <h2>מכירה</h2><p>אין באתר מכירה, תשלום או משלוח של מוצרים, ובפרט לא של משקאות אלכוהוליים. עמוד "חנות בקרוב" הוא לעיון בלבד.</p>
  <h2>בטיחות</h2><p>בישול ביתי כרוך בעבודה עם נוזלים חמים, לחץ וחומרי ניקוי. יש לפעול לפי הוראות הבטיחות ובאחריות המשתמש.</p>
  <h2>חשבון</h2><p>אתם אחראים לשמירת הסיסמה. אפשר למחוק את החשבון בכל עת מהאזור האישי.</p>
  <h2>יצירת קשר</h2><p>טלפון <a href="tel:${esc(C.phoneE164)}" dir="ltr">${esc(C.phoneDisplay)}</a> · <a href="mailto:${esc(C.email)}" dir="ltr">${esc(C.email)}</a></p>
</section>`;

// ---------- דפי תוכן ----------
export function page() {
  if (!api.isConfigured()) return `<h1>העמוד לא נמצא</h1><p><a href="#/">לדף הבית</a></p>`;
  return `<div id="cpView">${loadingHTML()}</div>`;
}
export async function mountPage(root, params, signal) {
  const box = root.querySelector('#cpView'); if (!box) return;
  const slug = params[0] || '';
  try {
    const rows = /^[a-z0-9][a-z0-9-]{0,59}$/.test(slug) ? await api.select('content_pages', { slug: `eq.${slug}`, published: 'is.true' }, { auth: false, signal }) /* 1.5.29: עמוד ציבורי */ : [];
    if (signal.aborted) return;
    if (!rows.length) { box.innerHTML = `<h1>העמוד לא נמצא</h1><p><a href="#/">לדף הבית</a></p>`; return; }
    const p = rows[0];
    document.title = `${p.title} · Marocco's Beer`;
    box.innerHTML = `<div class="page-hero"><h1>${esc(p.title)}</h1></div><section class="panel cms-body">${esc(p.body).split(/\n{2,}/).map((para) => `<p>${para.replace(/\n/g, '<br>')}</p>`).join('')}</section>`;
  } catch (err) { if (!signal.aborted) box.innerHTML = errorHTML(api.heError(err)); }
}
