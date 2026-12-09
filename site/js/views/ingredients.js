// חומרי גלם וטעמים מיוחדים — נגזרים רק מ-recipes.json (וטיוטת הסיידר המסומנת). לא מומצאות כמויות.
import { esc } from '../util.js';
import { allRecipes, shownPhotos } from '../data.js';
import { recipeCard, unv, galleryHTML } from '../components.js';
import { qtyUnverified } from '../data.js';

const CATS = [
  ['hops', 'כשות', /כשות/, 'נותנת לבירה מרירות, ארומה ויציבות. מוסיפים אותה בזמן הרתיחה, ומה שנכנס מוקדם תורם בעיקר מרירות.'],
  ['yeast', 'שמרים', /שמרי/, 'הופכים את הסוכרים לאלכוהול ולפחמן דו-חמצני, ומשפיעים מאוד על הטעם. את הכמות והטמפרטורה בודקים בהוראות היצרן.'],
  ['sugar', 'סוכרים ודקסטרוז', /סוכר|דקסטרוז/, 'בסיידר הם מקור התסיסה. בבירה דקסטרוז מעלה את אחוז האלכוהול ומשמש גם להגזה בבקבוק.'],
  ['malt', 'לתת', /לתת|גרעיני|פילזנר|פילסנר/, 'הלתת מספק את הסוכרים שהשמרים יתסיסו, ואת הצבע והגוף של הבירה. בסדנה עובדים עם רכז נוזלי, אבקת לתת וגרעינים להשריה.'],
  ['fruit', 'רכזי פרי', /רכז/, 'בסיסו של הסיידר: רכז פרי מדולל במים. רכז בלי חומרים משמרים חשוב כדי שהשמרים יוכלו לעבוד.'],
  ['extra', 'תוספות ותבלינים', /נענע/, 'תוספות שנותנות לכל בירה אופי משלה.'],
  ['water', 'מים', /^מים$/, 'רוב המשקה הוא מים, לכן כדאי להשתמש במים נקיים וטובים לשתייה.']
];

function categorize() {
  const out = Object.fromEntries(CATS.map(([k]) => [k, []]));
  for (const r of allRecipes()) {
    for (const i of r.ingredients || []) {
      const c = CATS.find(([, , re]) => re.test(i.name));
      if (c) out[c[0]].push({ r, i });
    }
  }
  return out;
}

export function render() {
  const cats = categorize();
  const photos = shownPhotos().filter((p) => p.kind === 'ingredient');
  return `<div class="page-hero ph-ingredients"><h1>חומרי גלם</h1><p>כל חומרי הגלם שמופיעים במתכונים של Marocco's, לפי סוג. הכמויות לקוחות מקובץ המתכונים, וכמות שעדיין לא אומתה מסומנת.</p></div>
  <nav class="chips no-print" aria-label="קטגוריות">${CATS.filter(([k]) => cats[k].length).map(([k, n]) => `<a href="#/ingredients" data-jump="cat-${k}" class="chip-link">${n} <span>${cats[k].length}</span></a>`).join('')}</nav>
  ${CATS.filter(([k]) => cats[k].length).map(([k, n, , about]) => `<section class="panel" id="cat-${k}"><h2>${n}</h2><p class="muted">${esc(about)}</p>
    <div class="tbl-wrap" tabindex="0" role="region" aria-label="טבלת ${n} — אפשר לגלול הצידה"><table class="tbl stack-sm"><thead><tr><th>חומר גלם</th><th>כמות</th><th>מתכון</th></tr></thead><tbody>
    ${cats[k].map(({ r, i }) => `<tr><td><b>${esc(i.name)}</b></td><td>${esc(i.quantity)}${qtyUnverified(i.quantity) ? ' ' + unv('דורש אישור') : ''}</td><td><a href="#/recipe/${r.id}">${esc(r.name)}</a>${r.draft ? ' <span class="badge photo">טיוטה</span>' : ''}</td></tr>`).join('')}
    </tbody></table></div></section>`).join('')}
  <div class="alert info"><strong>מתכונים בלי רשימת רכיבים</strong>רשימת הרכיבים של אמבר אייל ושל החיטה הבווארית טרם אומתה, ולכן הם לא מופיעים כאן. ההצעות שזוהו בצילומים מחכות לאישור במצב מדריך.</div>
  <section class="panel"><h2>חומרי הגלם בצילומים</h2>${galleryHTML(photos)}</section>`;
}
document.addEventListener('click', (e) => {
  const j = e.target.closest('[data-jump]'); if (!j) return;
  e.preventDefault(); document.getElementById(j.dataset.jump)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
});

// טעמים מיוחדים: מתכונים עם תוספת פרי או תבלין
const FLAVOR_RE = /נענע|דובדבנ|מנגו|תפוח/;
export function flavors() {
  const list = allRecipes().map((r) => ({ r, f: (r.ingredients || []).find((i) => FLAVOR_RE.test(i.name)) })).filter((x) => x.f);
  return `<div class="page-hero ph-flavors"><h1>טעמים מיוחדים</h1><p>מתכונים שבהם פרי או תבלין נותנים את האופי: בירת חיטה עם נענע טרייה, וסיידרים מרכזי פרי.</p></div>
  <div class="grid">${list.map(({ r, f }) => `<div class="flavor">${recipeCard(r)}<p class="flavor-note"><b>התוספת:</b> ${esc(f.name)} — ${esc(f.quantity)}${qtyUnverified(f.quantity) ? ' ' + unv('דורש אישור') : ''}</p></div>`).join('')}</div>`;
}
