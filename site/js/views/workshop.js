// מצב משתתף — 8 שלבים מודרכים
import { esc, fmtDate, fmtSG, todayISO, daysBetween, toast, announce, $, $$ } from '../util.js';
import { get, update } from '../store.js';
import { allRecipes, recipe, measurements as recipeMs, ogOf, abv, stability, photosFor, D, openFindingsOn, PRIMING_RE } from '../data.js';
import { recipeCard, ingredientsHTML, measurementsTable, stabilityHTML, abvHTML, galleryHTML, processHTML, safetyHTML, equipmentCards, unv, typeBadge } from '../components.js';
import { allTimersHTML } from '../timers.js';
import { densityChart } from '../chart.js';
import { putFile, shrink, hydrate } from '../photodb.js';
import { uid } from '../util.js';
import { t } from '../i18n.js';

export const STEP_TITLES = ['היכרות ומפת התהליך', 'ציוד והסברים', 'בחירת מתכון', 'בישול מודרך', 'קירור וחיטוי', 'שמרים ותסיסה', 'ביקבוק והגזה', 'סיכום ומעקב'];
const CIDER_TITLES = { 3: 'הכנת התירוש' };

// תוכניות בישול — נגזרות רק מהנתונים שנמסרו. כל זמן שאינו ב-recipes.json מסומן "דורש אישור".
const PLAN = {
  'wheat-mint': [{ label: 'נענע — 10 הדקות האחרונות של הרתיחה', min: 10, src: 'recipes.json', ok: true }],
  'belgian-blond': [
    { label: 'השריית גרעינים ב-67°C', min: 45, temp: '67°C', src: 'הערת צילום IMG_1011', ok: false },
    { label: 'שאר הרכז הנוזלי — 10 הדקות האחרונות', min: 10, src: 'IMG_1011', ok: false },
    { label: 'כשות Saaz — 5 הדקות האחרונות', min: 5, src: 'IMG_1011', ok: false }],
  'bavarian-wheat': [
    { label: 'השריית פילסנר ב-68°C', min: 30, temp: '68°C', src: 'IMG_1041', ok: false },
    { label: 'כשות שנייה — 5 הדקות האחרונות', min: 5, src: 'IMG_1041', ok: false }]
};

const S = () => get().session;
const ws = () => get().workshops.find((w) => w.id === S().workshopId) || null;
const cur = () => recipe(ws()?.recipeId || S().recipeId);
const batchMs = () => (ws() ? ws().measurements : S().measurements) || [];
const setBatch = (fn) => update((s) => { const w = s.workshops.find((x) => x.id === s.session.workshopId); fn(w ? w : s.session); });

const CHECKS = {
  0: ['אני מכיר את שלבי הסדנה', 'אני יודע מתי נשתמש בציוד חם', 'הבנתי שהמשקה מיועד לגיל 18 ומעלה'],
  1: ['כל הציוד נוקה במים וספוג רך', 'תמיסת חיטוי הוכנה לפי הוראות היצרן', 'ההידרומטר והמבחנה שלמים', 'הברז והנשם מורכבים ואינם דולפים'],
  4: { beer: ['התירוש קורר לטווח הטמפרטורה שבהוראות השמרים', 'מכל התסיסה, המכסה, הברז והנשם חוטאו', 'התירוש הועבר למכל בלי להתיז', 'כל כלי שנוגע בתירוש מעכשיו — מחוטא'],
       cider: ['מכל התסיסה, המכסה, הברז והנשם חוטאו', 'אם הסוכר הומס במים חמים — התערובת בטמפרטורה שבהוראות השמרים', 'כל כלי שנוגע בתירוש — מחוטא'] },
  5: ['נלקחה מדידת OG לפני הוספת השמרים ונרשמה', 'השמרים הוספו לפי הוראות היצרן', 'הנשם מולא והמכסה סגור', 'המכל במקום מוצל ויציב, ומדבקת המדחום נבדקת'],
  6: ['שתי מדידות יציבות בהפרש ימים נרשמו ואושרו ע״י המדריך', 'בקבוקים ופקקים נבדקו וחוטאו', 'כמות הסוכר לביקבוק אושרה ע״י המדריך', 'הבקבוקים אוחסנו בארגז סגור, מוצל ורחוק מאנשים'],
  7: ['צילמתי ותיעדתי את האצווה', 'נקבע מועד שתייה', 'הציוד נוקה ויובש']
};
const checksFor = (i, r) => { const c = CHECKS[i]; if (!c) return []; return Array.isArray(c) ? c : c[r?.type || 'beer']; };

function checklist(i, r) {
  const items = checksFor(i, r); if (!items.length) return '';
  return `<h3>צ׳קליסט</h3><ul class="checklist">${items.map((txt, k) => `<li><label><input type="checkbox" data-check="${i}:${k}" ${S().checks[`${i}:${k}`] ? 'checked' : ''}><span>${esc(txt)}</span></label></li>`).join('')}</ul>`;
}

function timerTools(prefix = 'w') {
  return `<fieldset><legend>טיימר מותאם</legend><div class="fields">
    <div><label class="f" for="${prefix}L">שם</label><input id="${prefix}L" type="text" placeholder="למשל: רתיחה"></div>
    <div><label class="f" for="${prefix}M">דקות</label><input id="${prefix}M" type="number" min="0.1" step="0.5" inputmode="decimal"></div>
    <div style="align-self:end"><button class="btn" type="button" data-tact="new" data-input="${prefix}M" data-label-input="${prefix}L" data-target="timerBox">הפעלת טיימר</button></div></div></fieldset>
    <div id="timerBox" aria-live="off">${allTimersHTML()}</div>`;
}

function measureForm(ogDefault = false) {
  return `<form id="mForm" class="fields" style="align-items:end">
    <div><label class="f" for="mDate">תאריך</label><input id="mDate" type="date" value="${todayISO()}" required></div>
    <div><label class="f" for="mSG">צפיפות (SG)</label><input id="mSG" type="number" step="0.001" min="0.98" max="1.2" placeholder="1.050" inputmode="decimal" required></div>
    <div><label class="f" for="mType">סוג</label><select id="mType"><option value="">ביניים</option><option value="OG"${ogDefault ? ' selected' : ''}>OG — לפני שמרים</option></select></div>
    <div><button class="btn" type="submit">הוספת מדידה</button></div></form>`;
}

const steps = [
  // 0 היכרות
  (r) => `<h2>ברוכים הבאים לסדנה</h2>
    <p>היום נעבור את כל הדרך: מבישול התירוש, דרך תסיסה ומדידות, ועד ביקבוק. חלק מהשלבים נמשכים ימים ושבועות — האפליקציה תשמור את ההתקדמות במכשיר שלכם.</p>
    ${get().workshops.length ? `<fieldset><legend>הסדנה שלי</legend><label class="f" for="wsPick">בחרו סדנה (הוגדרה ע״י המדריך)</label><select id="wsPick"><option value="">ללא סדנה — תרגול עצמאי</option>${get().workshops.map((w) => `<option value="${w.id}" ${w.id === S().workshopId ? 'selected' : ''}>${esc(w.name)} · ${fmtDate(w.date)}</option>`).join('')}</select></fieldset>` : ''}
    <h3>מפת התהליך</h3>${processHTML()}
    <h3>בטיחות</h3>${safetyHTML()}${checklist(0, r)}`,
  // 1 ציוד
  (r) => `<h2>הציוד והסברים</h2><p>לחצו על כל פריט לפירוט: מה הוא עושה, שימוש מעשי, בטיחות, ניקוי וחיטוי. התגיות מבחינות בין ציוד שמופיע בצילומים, ציוד שברשות המפעיל, וציוד שמוצע להדגמה בלבד.</p>
    ${equipmentCards()}${checklist(1, r)}`,
  // 2 בחירת מתכון
  (r) => `<h2>בחירת מתכון</h2>${ws() ? `<div class="alert info">המתכון נקבע ע״י המדריך לסדנה "${esc(ws().name)}".</div>` : ''}
    <div class="grid">${allRecipes().map((x) => recipeCard(x, { selectable: !ws(), selected: x.id === r?.id })).join('')}</div>
    ${r ? `<div class="panel" style="margin-top:18px"><div class="spread"><h3>${esc(r.name)} ${typeBadge(r)}</h3><a class="btn sec sm" href="#/recipe/${r.id}">לדף המתכון</a></div>
      ${r.draft ? '<div class="alert warn"><strong>טיוטה מתוך הצילומים</strong>המתכון טרם אושר ע״י המדריך.</div>' : ''}
      <h3>רכיבים — סמנו כשהרכיב נשקל ומוכן</h3>${ingredientsHTML(r, { check: 2 })}
      ${r.notes ? `<p class="small muted">הערה: ${esc(r.notes)}</p>` : ''}</div>` : '<p class="alert info">בחרו מתכון כדי להמשיך.</p>'}`,
  // 3 בישול מודרך / הכנת תירוש
  (r) => {
    if (!r) return '<p class="alert warn">יש לבחור מתכון בשלב 3.</p>';
    if (r.type === 'cider') return `<h2>הכנת התירוש — ללא הרתחת כשות</h2>
      <div class="alert info"><strong>סיידר ≠ בירה</strong>בסיידר אין השריית גרעינים ואין רתיחה עם כשות. מערבבים רכז פרי, מים וסוכר במכל מחוטא.</div>
      <h3>רכיבים</h3>${ingredientsHTML(r, { check: 3 })}
      <ol><li>לחטא את מכל התסיסה ואת כף הערבוב.</li><li>להמיס את הסוכר היטב (המדריך יציג את השיטה).</li><li>להוסיף את רכז הפרי והמים לפי המתכון, ולערבב.</li><li>לבדוק טמפרטורה לפני הוספת השמרים — לפי הוראות היצרן.</li></ol>
      ${timerTools()}`;
    const plan = PLAN[r.id] || [];
    return `<h2>בישול מודרך</h2>
      <div class="alert bad"><strong>⚠️ נוזל רותח</strong>להיזהר מנוזל רותח. לא להזיז סיר מלא ולהשגיח בזמן הרתיחה כדי למנוע גלישה.</div>
      <h3>זמנים וטמפרטורות מהמתכון</h3>
      ${plan.length ? `<div class="grid sm">${plan.map((p) => `<div class="card"><h3>${esc(p.label)}</h3><p>${p.min} דקות${p.temp ? ` · ${esc(p.temp)}` : ''}</p><p class="small muted">מקור: ${esc(p.src)} ${p.ok ? '' : unv(t('needsApproval'))}</p><button class="btn gold sm" type="button" data-tact="new" data-min="${p.min}" data-label="${esc(p.label)}" data-target="timerBox">הפעלת טיימר ${p.min} דק׳</button></div>`).join('')}</div>`
        : `<p>${unv()} — לא נמסרו זמנים או טמפרטורות למתכון זה. המדריך יגדיר אותם; אפשר להפעיל טיימר מותאם.</p>`}
      <p class="small muted">אורך הרתיחה הכולל ${unv()} בכל המתכונים — המדריך קובע ומפעיל טיימר מותאם.</p>
      <h3>רכיבים לפי סדר ההוספה</h3>${ingredientsHTML(r, { check: 3 })}
      ${timerTools()}
      ${galleryHTML(photosFor({ recipe: r.id, step: 'brew' }), { empty: '' })}`;
  },
  // 4 קירור וחיטוי
  (r) => `<h2>${r?.type === 'cider' ? 'חיטוי והעברה למכל' : 'קירור וחיטוי'}</h2>
    ${r?.type !== 'cider' ? `<p>מקררים את התירוש מהר ככל האפשר — בצ׳ילר טבילה או באמבט מי קרח — כדי לקצר את הזמן שבו חיידקים יכולים להתפתח. לא מוזגים נוזל רותח לדלי פלסטיק.</p>
      <div class="alert warn"><strong>מעכשיו — הכל מחוטא</strong>אחרי הקירור התירוש כבר לא מעוקר על ידי החום. כל כלי שנוגע בו: נקי ואחר כך מחוטא.</div>` : `<p>בסיידר אין שלב קירור אחרי רתיחה, אבל אם הסוכר הומס במים חמים — מחכים שהתערובת תגיע לטמפרטורה שבהוראות השמרים.</p>`}
    <div class="row"><button class="btn sec" type="button" data-eq="sanitizer">חומרי ניקוי וחיטוי</button>${r?.type !== 'cider' ? '<button class="btn sec" type="button" data-eq="chiller">צ׳ילר טבילה</button>' : ''}<button class="btn sec" type="button" data-eq="thermometer">מדחום</button></div>
    ${checklist(4, r)}${timerTools()}`,
  // 5 שמרים ותסיסה
  (r) => {
    const ms = batchMs();
    const yeast = (r?.ingredients || []).find((i) => /שמר/.test(i.name));
    return `<h2>הוספת שמרים ותסיסה</h2>
    <p>לפני הוספת השמרים לוקחים דגימה ומודדים <b>OG</b> — הצפיפות ההתחלתית. ${yeast ? `שמרים: <b>${esc(yeast.name)}</b> — ${esc(yeast.quantity)}.` : ''} את טווח הטמפרטורה לתסיסה בודקים בהוראות היצרן.</p>
    <div class="row"><button class="btn sec" type="button" data-eq="hydrometer">איך מודדים עם הידרומטר</button><button class="btn sec" type="button" data-eq="fermenter">מכל התסיסה</button></div>
    <h3>המדידות של האצווה ${ws() ? `(סדנה: ${esc(ws().name)})` : ''}</h3>
    ${measureForm(!batchMs().some((m) => m.type === 'OG'))}
    <div id="msBox">${batchView(ms, r)}</div>
    ${checklist(5, r)}
    ${r ? `<details style="margin-top:12px"><summary>מדידות מאצווה קודמת של "${esc(r.name)}" (להשוואה)</summary>${measurementsTable(recipeMs(r))}</details>` : ''}
    ${galleryHTML(photosFor({ step: 'ferment' }).slice(0, 6), { empty: '' })}`;
  },
  // 6 ביקבוק והגזה
  (r) => {
    const ms = batchMs(); const st = stability(ms);
    const prior = r?.bottling_date && ogOf(recipeMs(r)) ? `<p class="small muted">באצווה הקודמת: ביקבוק ב-${fmtDate(r.bottling_date)}${r.bottles ? `, ${r.bottles} בקבוקים` : ''}.</p>` : '';
    return `<h2>ביקבוק והגזה</h2>
    ${stabilityHTML(ms, r)}
    ${st.status !== 'stable' ? `<div class="alert bad"><strong>🚫 אין לבקבק בשלב זה</strong>ביקבוק לפני סיום התסיסה עלול ליצור לחץ יתר ולנפץ בקבוקים. ${r?.type === 'cider' ? 'בסיידר מתוק — רק בשיטה מבוקרת למניעת תסיסה חוזרת, בהנחיית המדריך.' : ''} המשיכו למדוד.</div>`
      : `<div class="alert ok"><strong>ניתן לשקול ביקבוק — באישור המדריך</strong>גם כשהצפיפות יציבה, המדריך מאשר את ההחלטה ואת כמות הסוכר לביקבוק.</div>`}
    <h3>סוכר לביקבוק (הגזה)</h3>
    ${r?.priming ? `<p>${esc(r.priming)} <span class="small muted">(מתוך recipes.json)</span>${openFindingsOn(r.id, PRIMING_RE).length ? ' ' + unv(t('needsApproval')) : ''}</p>` : `<p>${unv()} — הכמות תיקבע ע״י המדריך.</p>`}
    <div class="alert warn"><strong>לחץ יתר</strong>עודף סוכר או משקה שלא סיים לתסוס — מסוכנים. לא מוסיפים סוכר "ליתר ביטחון". בזמן ההגזה: ארגז סגור, מקום מוצל, רחוק מאנשים.</div>
    ${prior}
    <h3>תהליך</h3><ol><li>לחטא בקבוקים, פקקים, צינור וברז מילוי.</li><li>להוסיף את הסוכר לביקבוק לפי הנחיית המדריך ולערבב בעדינות.</li><li>למלא מלמטה עם ברז מילוי קפיצי, ולהשאיר מרווח אוויר אחיד.</li><li>לפקוק מיד עם הפוקק השולחני.</li></ol>
    <div class="row"><button class="btn sec" type="button" data-eq="bottles">בקבוקים ופקקים</button><button class="btn sec" type="button" data-eq="capper">פוקק שולחני</button><button class="btn sec" type="button" data-eq="transfer">צינור וברז מילוי</button></div>
    <fieldset><legend>תאריך ביקבוק</legend><input id="bDate" type="date" value="${esc((ws() || S()).bottlingDate || '')}" aria-label="תאריך ביקבוק"></fieldset>
    ${checklist(6, r)}
    ${galleryHTML(photosFor({ step: 'bottle' }).slice(0, 6), { empty: '' })}`;
  },
  // 7 סיכום
  (r) => {
    const ms = batchMs(); const b = ws() || S();
    const dd = b.drinkDate; const left = dd ? daysBetween(todayISO(), dd) : null;
    const ups = get().uploads.filter((u) => (ws() ? u.workshopId === ws().id : !u.workshopId));
    return `<h2>סיכום, תמונות ומעקב</h2>
    ${r ? `<p class="row">${typeBadge(r)} <b>${esc(r.name)}</b></p>` : ''}
    ${abvHTML(ms)}
    <div class="kpis"><div class="kpi"><b>${b.bottlingDate ? fmtDate(b.bottlingDate) : '—'}</b><span>ביקבוק</span></div>
      <div class="kpi"><b>${dd ? fmtDate(dd) : '—'}</b><span>מועד שתייה</span></div>
      <div class="kpi"><b>${left == null ? '—' : left > 0 ? left + ' ימים' : 'הגיע!'}</b><span>${left == null ? 'לא נקבע מועד' : left > 0 ? 'נותרו עד לשתייה' : 'לחיים 🥂'}</span></div></div>
    <fieldset><legend>מועד שתייה</legend><p class="small muted">נקבע ע״י המדריך לפי סיום ההגזה. לדוגמה, באצוות קודמות: חיטה ונענע — ביקבוק 18.6, מוכנה 1.7 (לפי הפתק); סיידר תפוחים — ביקבוק 17.6, מוכן 30.6 (טיוטה). <b style="color:var(--warn)">התאריכים מהצילומים טרם אושרו ע״י המדריך.</b></p><input id="dDate" type="date" value="${esc(dd || '')}" aria-label="מועד שתייה"></fieldset>
    ${ms.length ? '<h3>גרף צפיפות</h3>' + densityChart([{ name: 'האצווה שלי', points: ms }]) : ''}
    <h3>התמונות שלי</h3>
    <label class="btn sec" for="upl" style="cursor:pointer">📷 הוספת תמונה</label><input id="upl" type="file" accept="image/*" multiple class="sr-only">
    <div id="myPhotos">${galleryHTML(ups.map((u) => ({ src: '', upload: u.id, alt: u.alt || u.name })), { empty: 'עוד לא נוספו תמונות.' })}</div>
    <h3>הערות</h3><textarea id="notes" aria-label="הערות אישיות">${esc(S().notes || '')}</textarea>
    <div class="row" style="margin-top:12px"><button class="btn sec" type="button" data-print="">🖨️ הדפסת סיכום</button>${r ? `<a class="btn sec" href="#/recipe/${r.id}">למתכון</a>` : ''}</div>`;
  }
];

function batchView(ms, r) {
  if (!ms.length) return `<p class="muted">עוד לא נרשמו מדידות.</p>`;
  const rows = ms.map((m, i) => ({ ...m, _idx: i }));
  return `${measurementsTable(rows, { editable: true })}${stabilityHTML(ms, r)}${abvHTML(ms)}${densityChart([{ name: 'האצווה שלי', points: ms }])}`;
}

export function render(params) {
  const s = S();
  let i = params && params[0] != null && !isNaN(+params[0]) ? Math.min(7, Math.max(0, +params[0])) : s.step;
  if (i !== s.step) update((st) => { st.session.step = i; });
  const r = cur();
  const done = Object.keys(s.done).filter((k) => s.done[k]).length;
  const title = (r?.type === 'cider' && CIDER_TITLES[i]) || STEP_TITLES[i];
  return `<div class="spread no-print"><h1 style="margin:0">סדנה · שלב ${i + 1} מתוך 8</h1>
    <div class="row"><button class="btn sec sm" type="button" id="presentBtn">🖥️ ${t('present')}</button></div></div>
    <p class="muted" style="margin:4px 0 10px">${esc(title)}${r ? ' · ' + esc(r.name) : ''}</p>
    <div class="progress" role="progressbar" aria-label="התקדמות הסדנה" aria-valuemin="0" aria-valuemax="8" aria-valuenow="${done}"><i style="width:${(done / 8) * 100}%"></i></div>
    <nav class="stepper no-present" aria-label="שלבי הסדנה">${STEP_TITLES.map((n, k) => `<button type="button" data-go="${k}" class="${k === i ? 'cur' : s.done[k] ? 'done' : ''}" ${k === i ? 'aria-current="step"' : ''}>${s.done[k] ? '✓ ' : ''}${k + 1}. ${esc((r?.type === 'cider' && CIDER_TITLES[k]) || n)}</button>`).join('')}</nav>
    <section class="panel" id="stepBody">${steps[i](r)}</section>
    <div class="step-nav"><div class="spread">
      <button class="btn sec" type="button" data-go="${i - 1}" ${i === 0 ? 'disabled' : ''}>→ ${t('prev')}</button>
      <button class="btn ${s.done[i] ? 'sec' : 'gold'}" type="button" id="doneBtn" aria-pressed="${!!s.done[i]}">${s.done[i] ? '✓ השלב הושלם' : t('markDone')}</button>
      <button class="btn" type="button" data-go="${i + 1}" ${i === 7 ? 'disabled' : ''}>${t('next')} ←</button></div></div>`;
}

export function mount(root, params, signal) {
  const i = S().step;
  hydrate(root);
  root.addEventListener('click', onClick, { signal });
  root.addEventListener('change', onChange, { signal });
  const f = $('#mForm', root);
  if (f) f.addEventListener('submit', (e) => {
    e.preventDefault();
    const sg = parseFloat($('#mSG').value), date = $('#mDate').value, type = $('#mType').value;
    if (!(sg > 0.98 && sg < 1.2) || !date) { toast('צפיפות לא תקינה (לדוגמה 1.050)'); return; }
    setBatch((b) => { b.measurements = b.measurements || []; b.measurements.push({ date, sg, ...(type ? { type } : {}) }); b.measurements.sort((a, c) => a.date.localeCompare(c.date)); });
    $('#msBox').innerHTML = batchView(batchMs(), cur()); $('#mSG').value = '';
    if (type === 'OG') $('#mType').value = '';
    announce(`נרשמה מדידה ${sg.toFixed(3)}`); toast('המדידה נשמרה');
  });
  const notes = $('#notes', root); if (notes) notes.addEventListener('input', () => update((s) => { s.session.notes = notes.value; }));
  const upl = $('#upl', root);
  if (upl) upl.addEventListener('change', async () => {
    let ok = 0, fail = 0;
    for (const file of upl.files) {
      try {
        const id = uid('up'); await putFile(id, await shrink(file));
        update((s) => s.uploads.push({ id, name: file.name, alt: 'תמונה מהסדנה — ' + file.name, workshopId: s.session.workshopId || null, recipe: (ws()?.recipeId || s.session.recipeId) || null, at: new Date().toISOString() }));
        ok++;
      } catch { fail++; }
    }
    upl.value = '';
    toast(fail ? `${ok} תמונות נשמרו, ${fail} נכשלו (ייתכן שאין מספיק מקום במכשיר)` : 'התמונות נשמרו במכשיר', fail ? 5000 : 2600);
    window.dispatchEvent(new Event('hashchange'));
  });
  window.__wsKeys = (e) => {
    if (/INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName)) return;
    if (e.key === 'ArrowLeft' && i < 7) go(i + 1); else if (e.key === 'ArrowRight' && i > 0) go(i - 1);
  };
}

function go(k) { if (k < 0 || k > 7) return; update((s) => { s.session.step = k; }); location.hash = '#/workshop/' + k; }

function onClick(e) {
  const g = e.target.closest('[data-go]'); if (g && !g.disabled) { go(+g.dataset.go); return; }
  if (e.target.closest('#doneBtn')) {
    const i = S().step; update((s) => { s.session.done[i] = !s.session.done[i]; });
    announce(S().done[i] ? `שלב ${i + 1} סומן כהושלם` : `סימון שלב ${i + 1} בוטל`);
    if (S().done[i] && i < 7) go(i + 1); else window.dispatchEvent(new Event('hashchange'));
    return;
  }
  const p = e.target.closest('[data-pick]');
  if (p) { update((s) => { if (s.session.recipeId !== p.dataset.pick) clearIngredientChecks(s.session); s.session.recipeId = p.dataset.pick; }); window.dispatchEvent(new Event('hashchange')); announce('נבחר מתכון: ' + recipe(p.dataset.pick).name); return; }
  const dm = e.target.closest('[data-delm]');
  if (dm && confirmDel()) { setBatch((b) => b.measurements.splice(+dm.dataset.delm, 1)); $('#msBox').innerHTML = batchView(batchMs(), cur()); }
  if (e.target.closest('#presentBtn')) { document.body.classList.add('present'); announce('מצב מסך גדול. Escape ליציאה'); }
}
// סימוני "נשקל ומוכן" של רכיבים (שלבים 3 ו-4) שייכים למתכון מסוים: מנקים אותם כשהמתכון מתחלף
function clearIngredientChecks(session) { for (const k of Object.keys(session.checks)) if (/^[23]:/.test(k)) delete session.checks[k]; }
const confirmDel = () => window.confirm('למחוק את המדידה?');

function onChange(e) {
  const c = e.target.closest('[data-check]');
  if (c) { update((s) => { s.session.checks[c.dataset.check] = c.checked; }); return; }
  if (e.target.id === 'wsPick') {
    const id = e.target.value || null;
    update((s) => { s.session.workshopId = id; const w = s.workshops.find((x) => x.id === id); if (w && w.recipeId) { if (s.session.recipeId !== w.recipeId) clearIngredientChecks(s.session); s.session.recipeId = w.recipeId; } });
    toast(id ? 'הסדנה נבחרה' : 'תרגול עצמאי');
  }
  if (e.target.id === 'bDate') setBatch((b) => { b.bottlingDate = e.target.value; });
  if (e.target.id === 'dDate') { setBatch((b) => { b.drinkDate = e.target.value; }); window.dispatchEvent(new Event('hashchange')); }
}
