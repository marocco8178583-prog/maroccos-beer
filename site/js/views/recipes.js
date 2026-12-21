import { esc, fmtDate } from '../util.js';
import { allRecipes, recipe, measurements, photosFor, STYLE, scalable, openFindingsOn, MEAS_RE, PRIMING_RE, selectRecipe } from '../data.js';
import { recipeCard, ingredientsHTML, measurementsTable, stabilityHTML, abvHTML, findingsHTML, galleryHTML, typeBadge, unv } from '../components.js';
import { densityChart } from '../chart.js';
import { t } from '../i18n.js';
import { update } from '../store.js';
import { openDialog } from '../util.js';
import { labelItems, qrBlockHTML, qrSrc } from '../features/carousel.js';

export function list() {
  return `<div class="page-hero ph-recipes"><h1>ספריית מתכונים</h1>
  <p>לכל מתכון מוצגים רק הנתונים שנמסרו. נתון חסר מסומן ${unv()}, וסתירה בין מקורות מסומנת ${unv(t('needsApproval'))}. <a href="#/flavors">טעמים מיוחדים ←</a></p></div>
  <div class="row no-print" role="group" aria-label="סינון" style="margin-bottom:14px">
    <button class="btn sm" type="button" data-filter="all" aria-pressed="true">הכל</button>
    <button class="btn sec sm" type="button" data-filter="beer" aria-pressed="false">בירות</button>
    <button class="btn sec sm" type="button" data-filter="cider" aria-pressed="false">סיידרים</button></div>
  <h2 class="sr-only">המתכונים</h2><div class="grid" id="rgrid">${allRecipes().map((r) => `<div data-type="${r.type}">${recipeCard(r)}</div>`).join('')}</div>`;
}
export function mountList(root, _p, signal) {
  root.addEventListener('click', (e) => {
    const b = e.target.closest('[data-filter]'); if (!b) return;
    root.querySelectorAll('[data-filter]').forEach((x) => { x.className = 'btn sm' + (x === b ? '' : ' sec'); x.setAttribute('aria-pressed', x === b); });
    root.querySelectorAll('#rgrid>[data-type]').forEach((c) => { c.hidden = b.dataset.filter !== 'all' && c.dataset.type !== b.dataset.filter; });
  }, { signal });
}

export function detail([id]) {
  const r = recipe(id);
  if (!r) return `<h1>המתכון לא נמצא</h1><p><a href="#/recipes">חזרה לספרייה</a></p>`;
  const ms = measurements(r);
  const sc = scalable(r);
  // ערכים שיש עליהם ממצא פתוח מסומנים "ממתין לאישור" — הם מוצגים כפי שהם ב-recipes.json, בלי לאשר את הממצא
  const measPending = openFindingsOn(r.id, MEAS_RE).length;
  const primPending = openFindingsOn(r.id, PRIMING_RE).length;
  return `<p class="no-print"><a href="#/recipes">→ ספריית מתכונים</a></p>
  <div class="spread"><h1 style="margin:0">${esc(r.name)}</h1>
    <div class="row no-print"><button class="btn sec sm" type="button" data-print="">🖨️ ${t('print')}</button><button class="btn sec sm" type="button" id="presentBtn">🖥️ ${t('present')}</button>${labelItems().some((l) => l.id === r.id) ? '<button class="btn sec sm" type="button" id="qrBtn">▦ קוד QR</button>' : ''}<a class="btn sm" href="#/workshop/2" id="useRecipe" data-id="${r.id}">שימוש בסדנה</a></div></div>
  <p class="row">${typeBadge(r)} ${r.draft ? `<span class="badge photo">${t('draft')}</span>` : ''} <span class="muted">${esc(STYLE[r.id] || '')}</span></p>
  ${r.draft ? '<div class="alert warn"><strong>מתכון מתוך הצילומים — טרם אושר</strong>המתכון אינו חלק מ-recipes.json. הוא מוצג כדי שהמדריך יוכל לאשר או לדחות אותו.</div>' : ''}
  ${r.type === 'cider' ? '<div class="alert info">סיידר: אין שלב הרתחת כשות.</div>' : ''}
  <div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(300px,1fr))">
    <section class="panel"><h2>רכיבים</h2>${ingredientsHTML(r)}
      ${r.priming ? `<p><b>סוכר לביקבוק:</b> ${esc(r.priming)}${primPending ? ' ' + unv(t('needsApproval')) : ''}</p>` : ''}
      ${r.bottling_date ? `<p><b>תאריך ביקבוק:</b> ${fmtDate(r.bottling_date)}</p>` : `<p><b>ביקבוק:</b> ${r.type === 'cider' ? 'טרם בוקבק' : unv()}</p>`}
      ${r.bottles ? `<p><b>בקבוקים:</b> ${r.bottles}</p>` : ''}
      ${r.notes ? `<div class="alert info"><strong>הערות</strong>${esc(r.notes)}</div>` : ''}
      <p class="small muted no-print">התאמת נפח: ${sc.ok ? '<a href="#/tools/scale">זמינה במחשבון</a>' : 'לא זמינה — ' + esc(sc.reasons.join(' · '))}</p></section>
    <section class="panel"><h2>מדידות</h2>${measurementsTable(ms, { pendingNote: measPending ? `${measPending === 1 ? 'ממצא פתוח אחד' : measPending + ' ממצאים פתוחים'} על המדידות או התאריכים — ${t('needsApproval')} (פירוט בהמשך העמוד)` : '' })}${abvHTML(ms)}${stabilityHTML(ms, r)}</section>
  </div>
  ${ms.length ? `<section class="panel"><h2>גרף צפיפות</h2>${densityChart([{ name: r.name, points: ms }])}</section>` : ''}
  ${findingsHTML(r.id)}
  <section class="panel no-print"><h2>תמונות</h2>${galleryHTML(photosFor({ recipe: r.id }))}</section>
  ${labelItems().some((l) => l.id === r.id) ? `<p class="print-only"><img src="${qrSrc(r.id)}" alt="" style="width:2.5cm;height:2.5cm"> סרקו לגרסה העדכנית של המתכון</p>` : ''}
  <p class="print-only small">הודפס מ-Marocco's Beer · ${new Date().toLocaleDateString('he-IL')}</p>`;
}
export function mountDetail(root, [id], signal) {
  root.addEventListener('click', (e) => {
    if (e.target.closest('#presentBtn')) document.body.classList.add('present');
    if (e.target.closest('#qrBtn')) {
      const it = labelItems().find((l) => l.id === id);
      if (it) { const d = openDialog(`<h2>${esc(it.name)}</h2><p>מציגים את המסך למשתתפים, והם סורקים ופותחים את המתכון בטלפון שלהם.</p><img class="qr-big" src="${qrSrc(it.id)}" alt="קוד QR למתכון ${esc(it.name)}">${qrBlockHTML(it)}`, { label: 'קוד QR למתכון', cls: 'qr-dialog' });
      d.addEventListener('click', (ev) => { if (ev.target.closest('a[href^="#/"]')) d.close(); }); }
    }
    if (e.target.closest('#useRecipe')) update((s) => { selectRecipe(s.session, id); s.session.workshopId = null; s.session.step = 2; });
  }, { signal });
}
