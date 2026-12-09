// "הבירות שלנו" בדף הבית (1.5.11): כרטיס לכל בירה וסיידר, בהשראת אתרי מבשלות.
// לכל כרטיס: התווית הקדמית על רקע בצבע הבירה, כפתור להפיכה לצד האחורי, שם, סגנון,
// אחוז אלכוהול לפי התווית, תיאור קצר וקישור למתכון. מעל הכרטיסים: סינון בירות/סיידרים.
import { esc } from '../util.js';
import { allRecipes, STYLE } from '../data.js';
import { BOTTLE_LABELS, labelSrc } from './carousel.js';

// אחוז האלכוהול וטעם בקצרה — כפי שכתובים על התוויות שהבעלים שלח.
// הנתונים המדודים של כל אצווה מופיעים בעמוד המתכון.
const INFO = {
  'amber-ale': { kind: 'beer', abv: '5.2%', color: '#E0662A', taste: 'ענברי עמוק, קרמל, טופי ולחם קלוי' },
  'bavarian-wheat': { kind: 'beer', abv: '5.2%', color: '#E9B824', taste: 'חיטה בווארית קלילה ורעננה' },
  'wheat-mint': { kind: 'beer', abv: '5.2%', color: '#7DB343', taste: 'חיטה עדינה עם רעננות של נענע' },
  'belgian-blond': { kind: 'beer', abv: '6.6%', color: '#F0B429', taste: 'זהובה, פירותית, עם נגיעות לתת' },
  'american-ipa': { kind: 'beer', abv: '6.6%', color: '#3D6BFF', taste: 'ענברי-אדמדם, כשות פירותית ומרירות מאוזנת' },
  'double-neipa': { kind: 'beer', abv: '6.6%', color: '#A35BF0', taste: 'עכורה, גוף מלא וכשות פירותית' },
  'apple-cider': { kind: 'cider', abv: '9.2%', color: '#6FAF3A', taste: 'תפוחים טריים, רענן ומאוזן' },
  'cherry-cider': { kind: 'cider', abv: '9.2%', color: '#E5394F', taste: 'דובדבנים, מתוק-חמצמץ' },
  'mango-cider': { kind: 'cider', abv: '~7.0%', color: '#F59E0B', taste: 'מנגו טרופי, מתוק-חמצמץ' }
};

export function lineupItems() {
  const recipes = new Map(allRecipes().map((r) => [r.id, r]));
  return BOTTLE_LABELS.filter((l) => INFO[l.id]).map((l) => {
    const r = recipes.get(l.id);
    return { ...l, ...INFO[l.id], name: r?.name || l.name, recipe: !!r, style: STYLE[l.id] || '' };
  });
}

export function lineupHTML() {
  const items = lineupItems();
  if (!items.length) return '';
  const n = { all: items.length, beer: items.filter((i) => i.kind === 'beer').length, cider: items.filter((i) => i.kind === 'cider').length };
  return `<section class="lineup" aria-labelledby="lineupH">
  <div class="spread"><h2 id="lineupH" class="sec-title">הבירות שלנו</h2><a href="#/beers">לכל הבירות והתוויות ←</a></div>
  <p class="muted lineup-lead">כל בירה וסיידר מקבלים תווית משלהם. לחצו על התווית או על "הצד האחורי" כדי לראות מה כתוב מאחור.</p>
  <div class="chips lineup-filter" role="group" aria-label="סינון">
    <button type="button" class="chip-btn" data-filter="all" aria-pressed="true">הכול <span>${n.all}</span></button>
    <button type="button" class="chip-btn" data-filter="beer" aria-pressed="false">🍺 בירות <span>${n.beer}</span></button>
    <button type="button" class="chip-btn" data-filter="cider" aria-pressed="false">🍏 סיידרים <span>${n.cider}</span></button>
  </div>
  <ul class="lineup-grid">${items.map((it) => `
    <li class="beer-card" data-kind="${it.kind}" style="--beer:${it.color}">
      <div class="beer-label">
        <img class="face front" src="${labelSrc(it.id, 'front')}" alt="תווית ${esc(it.name)} — צד קדמי" loading="lazy">
        <img class="face back" src="${labelSrc(it.id, 'back')}" alt="תווית ${esc(it.name)} — צד אחורי" loading="lazy" hidden>
      </div>
      <button type="button" class="beer-flip" data-flip aria-pressed="false" aria-label="הצגת הצד האחורי של התווית — ${esc(it.name)}">↻ <span>הצד האחורי</span></button>
      <div class="beer-body">
        <div class="beer-meta"><span class="beer-kind">${it.kind === 'beer' ? 'בירה' : 'סיידר'}</span><span class="beer-abv"><bdi dir="ltr">${esc(it.abv)}</bdi> אלכוהול</span></div>
        <h3>${esc(it.name)} <small lang="en" dir="ltr">${esc(it.en)}</small></h3>
        <p class="beer-taste">${esc(it.taste)}</p>
        ${it.style ? `<p class="small muted">${esc(it.style)}</p>` : ''}
        ${it.recipe ? `<a class="btn sec sm" href="#/recipe/${esc(it.id)}">למתכון ולמדידות</a>` : '<span class="badge">המתכון בקרוב</span>'}
      </div>
    </li>`).join('')}
  </ul>
  <p class="small muted">אחוזי האלכוהול הם לפי התווית. הנתונים המדודים של כל אצווה מופיעים בעמוד המתכון.</p>
</section>`;
}

export function mountLineup(root, signal) {
  const sec = root.querySelector('.lineup'); if (!sec) return;
  sec.addEventListener('click', (e) => {
    const f = e.target.closest('[data-filter]');
    if (f) {
      sec.querySelectorAll('[data-filter]').forEach((b) => b.setAttribute('aria-pressed', String(b === f)));
      sec.querySelectorAll('.beer-card').forEach((c) => { c.hidden = f.dataset.filter !== 'all' && c.dataset.kind !== f.dataset.filter; });
      return;
    }
    // לחיצה על התווית עצמה הופכת אותה, כמו הכפתור שמתחתיה (1.5.13).
    const b = e.target.closest('[data-flip]') || e.target.closest('.beer-label')?.closest('.beer-card')?.querySelector('[data-flip]');
    if (!b) return;
    const card = b.closest('.beer-card');
    const back = b.getAttribute('aria-pressed') !== 'true';
    b.setAttribute('aria-pressed', String(back));
    b.querySelector('span').textContent = back ? 'הצד הקדמי' : 'הצד האחורי';
    b.setAttribute('aria-label', b.getAttribute('aria-label').replace(back ? 'האחורי' : 'הקדמי', back ? 'הקדמי' : 'האחורי'));
    card.querySelector('.face.front').hidden = back;
    card.querySelector('.face.back').hidden = !back;
  }, { signal });
}
