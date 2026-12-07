// מידע על הסדנה (1.5.5): בלוק "מה מקבלים בסדנה" לעמוד הסדנאות, ועמוד שאלות נפוצות (#/faq).
// הפרטים נמסרו על ידי בעל העסק ב-27.11.2026. מדיניות ביטול ומחיר — בכוונה לא מפורסמים כרגע.
import { contactButtonsHTML } from '../contact-ui.js';

export const WORKSHOP = {
  duration: '3–4 שעות',
  batchBottles: 60,
  minAge: 18
};

/** כמה בקבוקים לכל משתתף מתוך אצווה אחת. */
export function bottlesPerPerson(people, total = WORKSHOP.batchBottles) {
  const n = Math.floor(Number(people));
  if (!Number.isFinite(n) || n < 1) return 0;
  return Math.floor(total / n);
}

export function includedHTML() {
  const B = WORKSHOP.batchBottles;
  return `<section class="panel ws-included" aria-labelledby="wsIncTitle">
  <h2 id="wsIncTitle">מה מקבלים בסדנה</h2>
  <ul class="ws-facts">
    <li><b>משך</b><span>${WORKSHOP.duration}</span></li>
    <li><b>איפה</b><span>מתואם מראש — אפשר גם אצלכם</span></li>
    <li><b>לוקחים הביתה</b><span>אצווה של כ-${B} בקבוקים, מתחלקת בין המשתתפים</span></li>
    <li><b>גיל</b><span>הרשמה וטעימות מגיל ${WORKSHOP.minAge}</span></li>
  </ul>
  <h3>מה עושים בסדנה</h3>
  <ol class="ws-steps">
    <li>מכירים את חומרי הגלם: לתת, כשות ושמרים</li>
    <li>מבשלים את התירוש ביחד, שלב אחרי שלב</li>
    <li>לומדים על תסיסה ומדידות, וממשיכים לעקוב באתר</li>
    <li>מבקבקים — מהמתכון הראשון ועד הכוס</li>
  </ol>
  <div class="ws-calc">
    <label for="wsPeople">כמה משתתפים תהיו?</label>
    <input id="wsPeople" type="number" inputmode="numeric" min="1" max="${B}" value="6">
    <output id="wsPer" for="wsPeople" aria-live="polite">${bottlesPerPerson(6)} בקבוקים לכל משתתף</output>
  </div>
  <p class="small muted">המחיר נקבע לפי מספר המשתתפים והמיקום — <a href="#/contact">דברו איתנו</a>. יש שאלות? <a href="#/faq">שאלות נפוצות</a> · רוצים לתת במתנה? <a href="#/gift">שובר מתנה 🎁</a></p>
</section>`;
}

export function mountIncluded(root, signal) {
  const inp = root.querySelector('#wsPeople'), out = root.querySelector('#wsPer');
  if (!inp || !out) return;
  inp.addEventListener('input', () => {
    const n = Math.floor(Number(inp.value));
    const per = bottlesPerPerson(inp.value);
    if (Number.isFinite(n) && n > WORKSHOP.batchBottles) out.textContent = `מעל ${WORKSHOP.batchBottles} משתתפים — צרו קשר ונתאים את הסדנה`;
    else if (per === 1) out.textContent = 'בקבוק אחד לכל משתתף';
    else out.textContent = per > 0 ? `${per} בקבוקים לכל משתתף` : 'הזינו מספר משתתפים';
  }, signal ? { signal } : undefined);
}

export const FAQ = [
  ['צריך ניסיון קודם?', 'לא. בסדנה עוברים את כל הדרך מההתחלה: חומרי גלם, בישול, תסיסה ומדידות, ועד הבקבוק.'],
  ['כמה זמן נמשכת הסדנה?', `${WORKSHOP.duration}.`],
  ['איפה מתקיימת הסדנה?', 'המיקום מתואם מראש. אפשר לקיים את הסדנה גם אצלכם — בבית, במשרד או באירוע.'],
  ['כמה בירה לוקחים הביתה?', `אצווה אחת נותנת כ-${WORKSHOP.batchBottles} בקבוקים, והם מתחלקים בין המשתתפים. למשל: 6 משתתפים — 10 בקבוקים לכל אחד; 10 משתתפים — 6 בקבוקים לכל אחד.`],
  ['מתי הבירה מוכנה לשתייה?', 'אחרי הבישול הבירה צריכה תסיסה ואחר כך הגזה בבקבוק, וזה לוקח כמה שבועות. הזמנים המדויקים לכל בירה מופיעים בעמוד המתכון.'],
  ['מאיזה גיל אפשר להשתתף?', `ההרשמה והטעימות מגיל ${WORKSHOP.minAge} בלבד.`],
  ['כמה עולה סדנה?', 'המחיר נקבע לפי מספר המשתתפים והמיקום. כתבו לנו בוואטסאפ או בטלפון ונחזור אליכם עם הצעה.'],
  ['אפשר לתת סדנה במתנה?', 'כן. בעמוד "שובר מתנה" ממלאים למי המתנה וממי, מוסיפים ברכה ושולחים לנו את ההזמנה בוואטסאפ. אחרי האישור מדפיסים את השובר או שולחים אותו כ-PDF.'],
  ['אפשר להזמין סדנה פרטית לקבוצה?', 'כן — לחברים, למשפחה או לצוות בעבודה. פנו אלינו לתיאום מועד.'],
  ['אפשר להמשיך לבשל בבית אחרי הסדנה?', 'בהחלט. באתר יש מתכונים, טיימרים, מחשבון אחוז אלכוהול ויומן בישול שעוזרים להמשיך לבד.']
];

export function faqPage() {
  return `<div class="page-hero"><h1>שאלות נפוצות</h1><p class="lead">כל מה שרציתם לדעת לפני סדנת בירה.</p></div>
  <section class="panel faq-list">${FAQ.map(([q, a]) => `<details class="faq-item"><summary>${q}</summary><p>${a}</p></details>`).join('')}</section>
  <section class="panel"><h2>לא מצאתם תשובה?</h2>${contactButtonsHTML()}<p><a class="btn sec" href="#/events">לסדנאות הקרובות</a></p></section>`;
}
