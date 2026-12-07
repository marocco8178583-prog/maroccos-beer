// "הבירה שלי" (1.6.0): עמוד אישי למשתתף אחרי הסדנה — איפה הבירה עומדת, מה הצעד הבא ומתי.
// הנתונים הם אותם נתונים של הסדנה המודרכת (המכשיר הזה בלבד): המתכון, המדידות, תאריך הביקבוק ומועד השתייה.
// כשנבחרה סדנה של המדריך, הנתונים נשמרים בסדנה; אחרת — בסשן האישי. כך שני העמודים תמיד מציגים אותו דבר.
import { esc, fmtDate, todayISO, daysBetween, toast, announce, download, byDate } from '../util.js';
import { get, update } from '../store.js';
import { recipe, ogOf, stability } from '../data.js';
import { typeBadge, stabilityHTML, abvHTML, measurementsTable } from '../components.js';
import { densityChart } from '../chart.js';
import { reminders, ics, toTime } from '../features/reminders.js';
import { BOTTLE_LABELS, labelSrc } from '../features/carousel.js';

const ws = () => get().workshops.find((w) => w.id === get().session.workshopId) || null;
const batch = () => ws() || get().session;
const cur = () => recipe(ws()?.recipeId || get().session.recipeId);
const setBatch = (fn) => update((s) => { const w = s.workshops.find((x) => x.id === s.session.workshopId); fn(w || s.session); });
const interval = () => (Number.isFinite(get().settings.stableDays) ? get().settings.stableDays : 2);

const STAGES = [
  ['brew', 'בישול', '🔥'],
  ['ferment', 'תסיסה', '🫧'],
  ['bottle', 'ביקבוק', '🍾'],
  ['carbonate', 'הגזה', '⏳'],
  ['cheers', 'לחיים!', '🍻']
];

/** השלב הנוכחי של האצווה, לפי המדידות והתאריכים שנרשמו. */
export function stageOf(b, today = todayISO()) {
  const ms = b.measurements || [];
  if (b.bottlingDate && b.drinkDate && b.drinkDate <= today) return 'cheers';
  if (b.bottlingDate) return 'carbonate';
  if (ms.length && stability(ms).status === 'stable') return 'bottle';
  if (ogOf(ms)) return 'ferment';
  return 'brew';
}

/** תזכורת המדידה הבאה (או null): אותו חישוב כמו בכרטיס בדף הבית. */
function measureReminder(b, name) {
  const ms = b.measurements || [];
  if (b.bottlingDate || !ms.length || stability(ms).status === 'stable') return null;
  return reminders([{ ms }], { measurements: (x) => x.ms, isActive: () => true, name: () => name, id: () => 'my-beer', href: () => '#/my-beer', intervalDays: interval() })[0] || null;
}
const whenText = (r) => (r.status === 'overdue' ? `באיחור של ${-r.days === 1 ? 'יום' : `${-r.days} ימים`}` : r.status === 'today' ? 'היום' : r.status === 'soon' ? 'מחר' : `בעוד ${r.days} ימים`);

function timelineHTML(stage, b) {
  const at = STAGES.findIndex(([k]) => k === stage);
  const og = ogOf(b.measurements || []);
  const ms = [...(b.measurements || [])].sort(byDate);
  const dates = { brew: og?.date, ferment: ms.length > 1 ? ms[ms.length - 1].date : '', bottle: b.bottlingDate, carbonate: '', cheers: b.drinkDate };
  return `<ol class="mb-timeline" aria-label="שלבי הבירה">${STAGES.map(([k, label, ic], i) => {
    const state = i < at ? 'done' : i === at ? 'now' : 'next';
    return `<li class="mb-step ${state}"${i === at ? ' aria-current="step"' : ''}><span class="mb-dot" aria-hidden="true">${i < at ? '✓' : ic}</span><b>${label}</b><small>${dates[k] ? fmtDate(dates[k]) : i === at ? 'עכשיו' : ''}</small><span class="sr-only">${state === 'done' ? ' — הושלם' : state === 'now' ? ' — השלב הנוכחי' : ''}</span></li>`;
  }).join('')}</ol>`;
}

function measureForm(ogDefault) {
  return `<form id="mbForm" class="fields" style="align-items:end">
    <div><label class="f" for="mbDate">תאריך</label><input id="mbDate" type="date" value="${todayISO()}" required></div>
    <div><label class="f" for="mbSG">צפיפות (SG)</label><input id="mbSG" type="number" step="0.001" min="0.98" max="1.2" placeholder="1.050" inputmode="decimal" required></div>
    <div><label class="f" for="mbType">סוג</label><select id="mbType"><option value="">ביניים</option><option value="OG"${ogDefault ? ' selected' : ''}>OG — לפני שמרים</option></select></div>
    <div><button class="btn" type="submit">הוספת מדידה</button></div></form>`;
}

function nextStepHTML(stage, b, r) {
  const name = r ? r.name : 'הבירה שלי';
  if (stage === 'brew') return `<h2>הצעד הבא: מדידת OG</h2>
    <p>עוד לא נרשמה מדידת <b>OG</b>, הצפיפות ההתחלתית. מודדים אותה לפני הוספת השמרים. בלעדיה אי אפשר לחשב אלכוהול או לדעת מתי התסיסה הסתיימה.</p>${measureForm(true)}`;
  if (stage === 'ferment') {
    const rem = measureReminder(b, name);
    return `<h2>הצעד הבא: מדידה</h2>
    ${rem ? `<p class="mb-due mb-${rem.status}"><b>המדידה הבאה: ${whenText(rem)}</b> · ${new Date(rem.due).toLocaleDateString('he-IL', { weekday: 'long', day: 'numeric', month: 'numeric' })}</p>
      <div class="row"><button class="btn sec sm" type="button" data-mb-ics="measure">📅 הוספת המדידה ליומן</button></div>` : ''}
    <p class="small muted">מודדים כל ${interval()} ימים, באותה שעה ובאותה טמפרטורה. כששתי מדידות רצופות זהות בהפרש של ${interval()} ימים לפחות — התסיסה הסתיימה.</p>
    ${measureForm(false)}`;
  }
  if (stage === 'bottle') return `<h2>הצעד הבא: ביקבוק</h2>
    <div class="alert ok"><strong>הצפיפות יציבה</strong>מדברים עם המדריך: הוא מאשר את הביקבוק ואת כמות הסוכר להגזה.${r?.priming ? ` במתכון: ${esc(r.priming)}.` : ''}</div>
    <p>אחרי הביקבוק רושמים כאן את התאריך:</p>
    <div class="fields" style="align-items:end"><div><label class="f" for="mbBottle">תאריך ביקבוק</label><input id="mbBottle" type="date" value="${todayISO()}"></div><div><button class="btn gold" type="button" data-mb-act="bottled">בוקבק!</button></div></div>`;
  if (stage === 'carbonate') {
    const left = b.drinkDate ? daysBetween(todayISO(), b.drinkDate) : null;
    return `<h2>הצעד הבא: מחכים להגזה</h2>
    <p>הבקבוקים יוצרים עכשיו בועות. שומרים אותם בארגז סגור, במקום מוצל ורחוק מאנשים, ולא פותחים לפני הזמן.</p>
    ${left != null ? `<div class="kpis"><div class="kpi"><b>${left}</b><span>${left === 1 ? 'יום' : 'ימים'} עד שהבירה מוכנה</span></div><div class="kpi"><b>${fmtDate(b.drinkDate)}</b><span>מועד שתייה</span></div></div>
      <div class="row"><button class="btn sec sm" type="button" data-mb-ics="drink">📅 תזכורת ביומן ליום שהבירה מוכנה</button></div>`
      : `<p>המדריך יקבע מתי הבירה מוכנה, לפי סוג הבירה. כשיש תאריך, רושמים אותו כאן:</p>`}
    <div class="fields" style="align-items:end;margin-top:10px"><div><label class="f" for="mbDrink">מועד שתייה</label><input id="mbDrink" type="date" value="${esc(b.drinkDate || '')}" min="${esc(b.bottlingDate)}"></div></div>`;
  }
  return `<h2>הבירה מוכנה! 🥂</h2>
    <p>מקררים בקבוק, מוזגים בעדינות לכוס ומשאירים את המשקע בתחתית הבקבוק. לחיים!</p>
    <p class="small muted">השתייה מגיל 18 בלבד. שותים באחריות ולא נוהגים אחרי שתייה.</p>
    <div class="row"><a class="btn gold" href="#/events">לסדנה הבאה</a><a class="btn sec" href="#/contact">לספר לנו איך יצא</a></div>`;
}

export function render() {
  const b = batch(), r = cur(), ms = b.measurements || [];
  if (!r && !ms.length) return `<div class="page-hero"><h1>הבירה שלי</h1><p class="lead">כאן תראו איפה הבירה שלכם עומדת אחרי הסדנה: מתי למדוד, מתי לבקבק ומתי אפשר לשתות.</p></div>
    <div class="alert info"><strong>עוד לא נבחרה בירה</strong>מתחילים בסדנה המודרכת ובוחרים מתכון. כל מה שתרשמו שם יופיע כאן.</div>
    <div class="row"><a class="btn gold" href="#/workshop/2">לבחירת מתכון</a><a class="btn sec" href="#/recipes">לספריית המתכונים</a></div>`;
  const stage = stageOf(b);
  const label = r && BOTTLE_LABELS.some((l) => l.id === r.id) ? labelSrc(r.id, 'front') : '';
  return `<div class="mb-head">
    ${label ? `<img class="mb-label" src="${label}" alt="תווית ${esc(r.name)}" width="120" height="150">` : ''}
    <div><h1 style="margin:0">הבירה שלי</h1>
      <p class="row" style="margin:6px 0 0">${r ? `${typeBadge(r)} <b>${esc(r.name)}</b>` : '<b>לא נבחר מתכון</b>'}${ws() ? ` <span class="muted">· ${esc(ws().name)}</span>` : ''}</p></div></div>
  ${timelineHTML(stage, b)}
  <section class="panel mb-next" aria-live="polite">${nextStepHTML(stage, b, r)}</section>
  <section class="panel"><h2>המדידות</h2>
    ${ms.length ? measurementsTable(ms.map((m, i) => ({ ...m, _idx: i })), { editable: true }) + abvHTML(ms) + stabilityHTML(ms, r) + densityChart([{ name: r ? r.name : 'הבירה שלי', points: ms }]) : '<p class="muted">עוד לא נרשמו מדידות.</p>'}
  </section>
  <details class="panel"><summary><b>עריכת תאריכים</b></summary>
    <div class="fields" style="margin-top:10px">
      <div><label class="f" for="mbB2">תאריך ביקבוק</label><input id="mbB2" data-mb-date="bottlingDate" type="date" value="${esc(b.bottlingDate || '')}"></div>
      <div><label class="f" for="mbD2">מועד שתייה</label><input id="mbD2" data-mb-date="drinkDate" type="date" value="${esc(b.drinkDate || '')}"></div></div>
    <p class="small muted">אם נרשם תאריך בטעות, אפשר למחוק אותו כאן. הנתונים נשמרים במכשיר הזה בלבד.</p></details>
  <div class="row no-print"><a class="btn gold" href="#/my-label">🏷️ עיצוב תווית לבקבוקים</a><a class="btn sec" href="#/workshop/7">לסיכום הסדנה, תמונות והערות</a>${r ? `<a class="btn sec" href="#/recipe/${esc(r.id)}">למתכון</a>` : ''}<button class="btn sec" type="button" data-print="">🖨️ הדפסה</button></div>`;
}

export function mount(root, _p, signal) {
  const rerender = () => window.dispatchEvent(new Event('hashchange'));
  const name = () => cur()?.name || 'הבירה שלי';
  root.addEventListener('submit', (e) => {
    if (e.target.id !== 'mbForm') return;
    e.preventDefault();
    const sg = parseFloat(root.querySelector('#mbSG').value), date = root.querySelector('#mbDate').value, type = root.querySelector('#mbType').value;
    if (!(sg > 0.98 && sg < 1.2) || !date) { toast('צפיפות לא תקינה (לדוגמה 1.050)'); return; }
    setBatch((b) => { b.measurements = b.measurements || []; b.measurements.push({ date, sg, ...(type ? { type } : {}) }); b.measurements.sort(byDate); });
    announce(`נרשמה מדידה ${sg.toFixed(3)}`); toast('המדידה נשמרה');
    rerender();
  }, { signal });
  root.addEventListener('click', (e) => {
    const del = e.target.closest('[data-delm]');
    if (del && confirm('למחוק את המדידה?')) { setBatch((b) => b.measurements.splice(+del.dataset.delm, 1)); rerender(); return; }
    const act = e.target.closest('[data-mb-act="bottled"]');
    if (act) {
      const d = root.querySelector('#mbBottle').value; if (!d) { toast('נא לבחור תאריך'); return; }
      setBatch((b) => { b.bottlingDate = d; }); toast('הביקבוק נרשם. עכשיו מחכים להגזה.'); rerender(); return;
    }
    const c = e.target.closest('[data-mb-ics]');
    if (c) {
      const b = batch();
      if (c.dataset.mbIcs === 'measure') {
        const r = measureReminder(b, name()); if (!r) return;
        download('measure-my-beer.ics', ics(r), 'text/calendar');
      } else if (b.drinkDate) {
        download('my-beer-ready.ics', ics({ id: 'my-beer-ready', name: name(), due: toTime(b.drinkDate), href: '#/my-beer', summary: `הבירה מוכנה — ${name()} 🍻`, description: 'מקררים בקבוק, מוזגים לכוס ומשאירים את המשקע בבקבוק. לחיים!', alarm: 'הבירה מוכנה היום' }), 'text/calendar');
      }
    }
  }, { signal });
  root.addEventListener('change', (e) => {
    const t = e.target;
    if (t.id === 'mbDrink') { setBatch((b) => { b.drinkDate = t.value; }); toast('נשמר'); rerender(); }
    if (t.dataset.mbDate) { setBatch((b) => { b[t.dataset.mbDate] = t.value; }); toast('נשמר'); rerender(); }
  }, { signal });
}

// לכרטיס בדף הבית ולהתראות: המדידה הבאה של המשתתף (כשאין סדנה של המדריך — אחרת היא כבר ברשימת הסדנאות)
export function myDueItem() {
  const s = get().session;
  if (s.workshopId && ws()) return null;
  const ms = s.measurements || [];
  if (!ms.length || s.bottlingDate) return null;
  return { id: 'my-beer', name: 'הבירה שלי' + (cur() ? ` · ${cur().name}` : ''), href: '#/my-beer', ms, bottled: false };
}
