// קרוסלת תוויות (1.5.3): שלוש תוויות בכל פעם, גלילה ימינה ושמאלה בחצים, בהחלקה באצבע או במקלדת.
// לחיצה על תווית פותחת חלון עם הצד הקדמי והאחורי, וקישור למתכון אם יש.
import { esc } from '../util.js';
import { allRecipes } from '../data.js';

// תוויות הבקבוקים שהבעלים שלח (PNG → WebP). ה-id תואם ל-id המתכון כשיש מתכון.
export const BOTTLE_LABELS = [
  { id: 'amber-ale', name: 'אמבר אייל', en: 'Amber Ale' },
  { id: 'bavarian-wheat', name: 'בירת חיטה בווארית', en: 'Bavarian Wheat Beer' },
  { id: 'wheat-mint', name: 'בירת חיטה ונענע', en: 'Wheat & Mint' },
  { id: 'belgian-blond', name: 'בלונד אייל בלגי', en: 'Belgian Blond Ale',
    print: [{ side: 'front', size: '7×6 ס״מ', file: 'belgian-blond-front-7x6cm.pdf' }, { side: 'back', size: '10×8 ס״מ', file: 'belgian-blond-back-10x8cm.pdf' }] },
  { id: 'american-ipa', name: 'אמריקן IPA', en: 'American IPA' },
  { id: 'double-neipa', name: 'דאבל ניפה', en: 'Double NEIPA' },
  { id: 'apple-cider', name: 'סיידר תפוחים', en: 'Apple Cider' },
  { id: 'cherry-cider', name: 'סיידר דובדבנים', en: 'Cherry Cider' },
  { id: 'mango-cider', name: 'סיידר מנגו', en: 'Mango Cider' }
];
export const labelSrc = (id, side) => `assets/labels/${id}-${side}.webp`;
// קודי QR (1.7.0): קובצי SVG שנוצרים מראש ב-ops/tools/make_qr.py. כל קוד פותח את עמוד המתכון, ובירה בלי מתכון — את עמוד הבירות.
export const SITE_URL = 'https://maroccobeer.netlify.app/';
export const qrSrc = (id) => `assets/qr/${id}.svg`;
export const qrTarget = (it) => SITE_URL + (it.recipe ? `#/recipe/${it.id}` : '#/beers');
export const qrBlockHTML = (it) => `<div class="qr-block"><img src="${qrSrc(it.id)}" alt="קוד QR ל${it.recipe ? 'מתכון' : 'עמוד הבירות'}: ${esc(it.name)}" width="132" height="132">
  <div><b>סורקים ומגיעים ${it.recipe ? 'למתכון' : 'לעמוד הבירות'}</b><p class="small muted" dir="ltr">${esc(qrTarget(it).replace('https://', ''))}</p>
  <a class="btn sec sm" href="${qrSrc(it.id)}" download="qr-${esc(it.id)}.svg">הורדת הקוד (SVG)</a> <a class="btn sec sm" href="#/qr">דף מדבקות להדפסה</a></div></div>`;

export function labelItems() {
  const recipes = new Map(allRecipes().map((r) => [r.id, r]));
  return BOTTLE_LABELS.map((l) => ({ ...l, name: recipes.get(l.id)?.name || l.name, recipe: recipes.has(l.id) }));
}

export function carouselHTML(items, { id = 'labelsCarousel', title = 'התוויות שלנו', showTitle = true } = {}) {
  if (!items.length) return '';
  return `<section class="carousel" id="${id}" aria-roledescription="קרוסלה" aria-label="${esc(title)}">
  <div class="carousel-head">${showTitle ? `<h2>${esc(title)}</h2>` : '<span></span>'}
    <div class="carousel-nav">
      <button type="button" class="carousel-btn" data-dir="prev" aria-label="התוויות הקודמות" aria-controls="${id}-track"><span aria-hidden="true">›</span></button>
      <button type="button" class="carousel-btn" data-dir="next" aria-label="התוויות הבאות" aria-controls="${id}-track"><span aria-hidden="true">‹</span></button>
    </div></div>
  <ul class="carousel-track" id="${id}-track" tabindex="0" aria-label="${esc(title)} — אפשר לגלול ימינה ושמאלה">
    ${items.map((it, i) => `<li class="carousel-item" aria-roledescription="שקופית" aria-label="${i + 1} מתוך ${items.length}: ${esc(it.name)}">
      <button type="button" data-label="${esc(it.id)}" aria-haspopup="dialog">
        <span class="carousel-img is-label"><img src="${labelSrc(it.id, 'front')}" alt="תווית ${esc(it.name)} (${esc(it.en)}) — צד קדמי" loading="lazy"></span>
        <b>${esc(it.name)}</b>
      </button></li>`).join('')}
  </ul>
  <dialog class="label-dialog" aria-labelledby="${id}-dlgTitle">
    <div class="label-dialog-head"><h2 id="${id}-dlgTitle"></h2><button type="button" class="cp-close" data-close aria-label="סגירה">×</button></div>
    <div class="label-dialog-body"></div>
    <p class="small muted">המספרים על התווית הם חלק מהעיצוב. הנתונים המדודים של כל אצווה מופיעים בעמוד המתכון.</p>
    <p class="label-dialog-link"></p>
  </dialog></section>`;
}

// חצים: גלילה של "עמוד" (שלוש תוויות). בעברית (RTL) "הבא" זז שמאלה.
export function mountCarousel(root, signal) {
  root.querySelectorAll('.carousel').forEach((c) => {
    const track = c.querySelector('.carousel-track');
    const prev = c.querySelector('[data-dir="prev"]'), next = c.querySelector('[data-dir="next"]');
    if (!track || !prev || !next) return;
    const rtl = getComputedStyle(track).direction === 'rtl';
    const step = () => track.clientWidth;
    const go = (dir) => track.scrollBy({ left: (dir === 'next' ? 1 : -1) * (rtl ? -1 : 1) * step(), behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    const sync = () => {
      const max = track.scrollWidth - track.clientWidth;
      const pos = Math.abs(track.scrollLeft); // ב-RTL scrollLeft שלילי
      prev.disabled = pos <= 2;
      next.disabled = pos >= max - 2;
      c.classList.toggle('static', max <= 2);
    };
    prev.addEventListener('click', () => go('prev'), { signal });
    next.addEventListener('click', () => go('next'), { signal });
    track.addEventListener('keydown', (e) => {
      if (e.target !== track) return;
      if (e.key === 'ArrowLeft') { e.preventDefault(); go(rtl ? 'next' : 'prev'); }
      if (e.key === 'ArrowRight') { e.preventDefault(); go(rtl ? 'prev' : 'next'); }
    }, { signal });
    track.addEventListener('scroll', sync, { passive: true, signal });
    window.addEventListener('resize', sync, { signal });
    sync();
    track.querySelectorAll('img').forEach((im) => im.addEventListener('load', sync, { once: true, signal }));

    // חלון תווית: קדמי + אחורי
    const dlg = c.querySelector('.label-dialog');
    const items = new Map(labelItems().map((it) => [it.id, it]));
    track.addEventListener('click', (e) => {
      const b = e.target.closest('[data-label]'); if (!b || !dlg) return;
      const it = items.get(b.dataset.label); if (!it) return;
      dlg.querySelector('h2').textContent = it.name;
      dlg.querySelector('.label-dialog-body').innerHTML = ['front', 'back'].map((s) =>
        `<figure><img src="${labelSrc(it.id, s)}" alt="תווית ${esc(it.name)} — צד ${s === 'front' ? 'קדמי' : 'אחורי'}"><figcaption>${s === 'front' ? 'צד קדמי' : 'צד אחורי'}</figcaption></figure>`).join('');
      // קובצי הדפסה (PDF) — רק לתוויות שיש להן קובץ מהבעלים (1.5.10)
      const prints = (it.print || []).map((p) => `<a class="btn sec sm" href="assets/labels/print/${esc(p.file)}" download aria-label="הורדת קובץ PDF להדפסה, צד ${p.side === 'front' ? 'קדמי' : 'אחורי'}, ${esc(p.size)}">PDF להדפסה · ${p.side === 'front' ? 'קדמי' : 'אחורי'} <bdi dir="ltr">${esc(p.size.replace(" ס״מ", ""))}</bdi> ס״מ</a>`).join(' ');
      dlg.querySelector('.label-dialog-link').innerHTML = (it.recipe ? `<a class="btn gold" href="#/recipe/${esc(it.id)}">למתכון ולמדידות</a>` : '<span class="small muted">המתכון עוד לא נוסף לאתר.</span>') + (prints ? ` ${prints}` : '') + qrBlockHTML(it);
      dlg.showModal();
    }, { signal });
    if (dlg) {
      dlg.querySelector('[data-close]').addEventListener('click', () => dlg.close(), { signal });
      dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); }, { signal });
      dlg.querySelector('.label-dialog-link').addEventListener('click', (e) => { if (e.target.closest('a')) dlg.close(); }, { signal });
    }
  });
}
