import { D } from '../data.js';
import { equipmentCards, safetyHTML } from '../components.js';

export function render() {
  return `<div class="page-hero ph-equipment"><h1>הציוד</h1>
  <p>לחצו על פריט להסבר מלא: מה הוא עושה, שימוש מעשי, בטיחות, ניקוי וחיטוי. הכרטיסים מציגים צילומים של הציוד של Marocco's.</p></div>
  <div class="alert info"><strong>מקור כל פריט</strong>
    <span class="badge photo">📷 בצילום</span> מופיע בצילומי התיעוד ·
    <span class="badge ok">✓ ברשימת הציוד שברשותי</span> מופיע ברשימת הציוד של המפעיל ·
    <span class="badge info">💡 מוצע להדגמה</span> הצעה בלבד — לא בהכרח בבעלות המפעיל.</div>
  <div class="row no-print" role="group" aria-label="סינון ציוד" style="margin-bottom:14px">
    <button class="btn sm" type="button" data-ef="all" aria-pressed="true">הכל (${D.equipment.length})</button>
    <button class="btn sec sm" type="button" data-ef="photo" aria-pressed="false">בצילום</button>
    <button class="btn sec sm" type="button" data-ef="owned" aria-pressed="false">ברשותי</button>
    <button class="btn sec sm" type="button" data-ef="demo" aria-pressed="false">מוצע להדגמה</button></div>
  <h2 class="sr-only">פריטי הציוד</h2><div id="eqGrid">${equipmentCards()}</div>
  <section class="panel" style="margin-top:24px"><h2>בטיחות, ניקוי וחיטוי</h2>${safetyHTML()}</section>`;
}
export function mount(root, _p, signal) {
  root.addEventListener('click', (e) => {
    const b = e.target.closest('[data-ef]'); if (!b) return;
    root.querySelectorAll('[data-ef]').forEach((x) => { x.className = 'btn sm' + (x === b ? '' : ' sec'); x.setAttribute('aria-pressed', x === b); });
    const f = b.dataset.ef;
    const list = f === 'all' ? D.equipment : D.equipment.filter((x) => x.sources.includes(f));
    root.querySelector('#eqGrid').innerHTML = equipmentCards(list);
  }, { signal });
}
