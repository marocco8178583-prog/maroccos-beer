// עמוד אודות: טקסט קצר, צילומים מהסדנאות ומהבישולים, והבירות והסיידרים עם התוויות שלהם
import { esc } from '../util.js';
import { allRecipes, shownPhotos, STYLE, labelFor, photosFor } from '../data.js';
import { galleryHTML } from '../components.js';
import { carouselHTML, labelItems, mountCarousel } from '../features/carousel.js';
import { SITE_CONTACT as C } from '../site-config.js';

export function render() {
  const photos = shownPhotos().filter((p) => p.kind === 'process' || p.kind === 'result');
  // צילום אחד לכל מתכון קודם, ואז השאר — עד 8
  const seen = new Set(), pick = [];
  for (const p of photos) if (p.recipe && !seen.has(p.recipe)) { seen.add(p.recipe); pick.push(p); }
  for (const p of photos) if (pick.length < 8 && !pick.includes(p)) pick.push(p);
  const items = allRecipes();
  return `<div class="page-hero ph-about"><h1>הסיפור של ${esc(C.businessName)}</h1>
    <p class="lead">${esc(C.businessName)} נולד מתוך אהבה לבירה טובה, סקרנות ותשוקה ליצירה. אנחנו מבשלים בירות וסיידרים בעבודת יד, מתנסים בטעמים מיוחדים ומשתפים את הידע והחוויה עם כל מי שרוצה להכיר את עולם הבישול הביתי.</p>
    <p>בסדנה עוברים את כל הדרך: חומרי גלם, בישול התירוש, תסיסה ומדידות, ועד הבקבוק — מהמתכון הראשון ועד הכוס.</p>
    <div class="row"><a class="btn gold" href="#/workshop">לסדנת הבישול</a><a class="btn sec" href="#/contact">דברו איתנו</a></div></div>

  <section class="panel" aria-labelledby="abBeers"><h2 id="abBeers">הבירות והסיידרים שלנו — בעבודת יד</h2>
    ${carouselHTML(labelItems(), { id: 'aboutCarousel', title: 'התוויות שלנו', showTitle: false })}
    <p class="small muted">אחוזי האלכוהול והנתונים המדויקים מופיעים בעמוד של כל מתכון, לפי המדידות שתועדו.</p></section>

  <section class="panel" aria-labelledby="abPhotos"><h2 id="abPhotos">מהסדנאות ומהבישולים</h2>${galleryHTML(pick)}</section>`;
}

export function mount(root, _p, signal) { mountCarousel(root, signal); }
