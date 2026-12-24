import { esc, $, fmtSG } from '../util.js';
import { allRecipes, recipe, measurements, abv, scalable, meta, stability, STAB_BADGE } from '../data.js';
import { densityChart } from '../chart.js';
import { allTimersHTML } from '../timers.js';
import { get } from '../store.js';

const TABS = [['abv', 'אחוז אלכוהול'], ['chart', 'גרף צפיפות'], ['scale', 'התאמת נפח'], ['timers', 'טיימרים']];

export function render([tab = 'abv']) {
  return `<h1>מחשבונים וכלים</h1>
  <div class="tabs" role="tablist">${TABS.map(([k, n]) => `<button role="tab" type="button" aria-selected="${k === tab}" data-tab="${k}">${n}</button>`).join('')}</div>
  <section class="panel" role="tabpanel">${(PANELS[tab] || PANELS.abv)()}</section>`;
}

const PANELS = {
  abv: () => `<h2>מחשבון אחוז אלכוהול (בקירוב)</h2>
    <form id="abvF" class="fields" style="align-items:end">
      <div><label class="f" for="og">OG — צפיפות התחלתית</label><input id="og" type="number" step="0.001" min="0.98" max="1.2" value="1.050" inputmode="decimal"></div>
      <div><label class="f" for="fg">FG — צפיפות נוכחית/סופית</label><input id="fg" type="number" step="0.001" min="0.98" max="1.2" value="1.010" inputmode="decimal"></div>
      <div><label style="display:flex;gap:8px;align-items:center;min-height:44px"><input id="stable" type="checkbox" style="width:24px;height:24px"> ה-FG יציב בשתי מדידות</label></div></form>
    <div id="abvOut" aria-live="polite" style="margin-top:14px"></div>
    <p class="small muted">נוסחה: (OG − FG) × 131.25. זהו קירוב מקובל; אינו כולל את הסוכר שמוסף לביקבוק. ה-FG נחשב מדידה סופית רק אחרי יציבות מוכחת — אחרת זו הערכת ביניים.</p>`,
  chart: () => {
    const rs = allRecipes().filter((r) => measurements(r).length);
    return `<h2>גרף צפיפות לפי תאריכים</h2><fieldset><legend>מתכונים להצגה</legend><div class="row">${rs.map((r, i) => `<label style="display:flex;gap:6px;align-items:center;min-height:40px"><input type="checkbox" data-cr="${r.id}" ${i < 3 ? 'checked' : ''} style="width:24px;height:24px"> ${esc(r.name)}</label>`).join('')}</div>
      ${get().workshops.length ? `<div class="row">${get().workshops.map((w) => `<label style="display:flex;gap:6px;align-items:center;min-height:40px"><input type="checkbox" data-cw="${w.id}" style="width:24px;height:24px"> סדנה: ${esc(w.name)}</label>`).join('')}</div>` : ''}</fieldset>
      <p class="small muted">כל סדרה מוצגת על ציר התאריכים האמיתי שלה; כשמשווים אצוות מתקופות שונות הציר רחב.</p>
      <div id="chartOut"></div><div class="tbl-wrap" tabindex="0" role="region" aria-label="טבלה — אפשר לגלול הצידה" id="stabOut"></div>`;
  },
  scale: () => {
    const rs = allRecipes();
    return `<h2>התאמת נפח מתכון</h2>
      <p>המחשבון פועל רק למתכונים מלאים ומאומתים: כל הרכיבים בכמויות ודאיות, אין ממצאים פתוחים, והמדריך סימן את המתכון כמאומת והגדיר נפח בסיס (במצב מדריך ← מתכונים ואישורים).</p>
      <div class="tbl-wrap" tabindex="0" role="region" aria-label="טבלה — אפשר לגלול הצידה"><table class="tbl"><thead><tr><th>מתכון</th><th>זמין?</th><th>סיבה</th></tr></thead><tbody>${rs.map((r) => { const s = scalable(r); return `<tr><td>${esc(r.name)}</td><td>${s.ok ? '<span class="badge ok">כן</span>' : '<span class="badge bad">לא</span>'}</td><td class="small">${s.ok ? 'נפח בסיס: ' + meta(r.id).baseVolumeL + ' ליטר' : esc(s.reasons.join(' · '))}</td></tr>`; }).join('')}</tbody></table></div>
      ${rs.some((r) => scalable(r).ok) ? `<form id="scF" class="fields" style="align-items:end;margin-top:14px">
        <div><label class="f" for="scR">מתכון</label><select id="scR">${rs.filter((r) => scalable(r).ok).map((r) => `<option value="${r.id}">${esc(r.name)}</option>`).join('')}</select></div>
        <div><label class="f" for="scV">נפח יעד (ליטר)</label><input id="scV" type="number" min="1" step="0.5" value="10" inputmode="decimal"></div></form><div id="scOut"></div>` : '<div class="alert warn" style="margin-top:14px"><strong>אין כרגע מתכון מאומת לחישוב</strong>אף מתכון לא עומד בתנאים. החישוב לא יוצג כדי לא להמציא כמויות.</div>'}`;
  },
  timers: () => `<h2>טיימרים</h2><p>הטיימרים נשמרים גם אחרי רענון, מופיעים בפינת המסך בכל עמוד, ומתריעים בהכרזה לקורא מסך, צליל, רטט (בנייד) ובהתראת מערכת אם אושרה.</p>
    <fieldset><legend>טיימר חדש</legend><div class="fields">
      <div><label class="f" for="tL">שם</label><input id="tL" type="text" placeholder="רתיחה"></div>
      <div><label class="f" for="tM">דקות</label><input id="tM" type="number" min="0.1" step="0.5" inputmode="decimal"></div>
      <div style="align-self:end"><button class="btn" type="button" data-tact="new" data-input="tM" data-label-input="tL" data-target="timerBox">הפעלה</button></div></div>
      <p class="small muted" style="margin-top:8px">ב-iPhone: התראות מערכת זמינות רק כשהאתר מותקן למסך הבית (iOS 16.4 ומעלה). השאירו את המסך פתוח בזמן הבישול.</p></fieldset>
    <div id="timerBox">${allTimersHTML()}</div>`
};

function parseQty(q) {
  const m = /^\s*(\d+(?:\.\d+)?)\s*(.*)$/.exec(q || '');
  return m ? { n: parseFloat(m[1]), rest: m[2] } : null;
}

export function mount(root, [tab = 'abv'], signal) {
  root.addEventListener('click', (e) => { const b = e.target.closest('[data-tab]'); if (b) location.hash = '#/tools/' + b.dataset.tab; }, { signal });
  if (tab === 'abv') {
    const calc = () => {
      // 1.5.29: גם כתיב "נקודות" (1050 במקום 1.050) מתקבל ומומר
      const pts = (v) => (v >= 980 && v < 1200 ? v / 1000 : v);
      const og = pts(parseFloat($('#og').value)), fg = pts(parseFloat($('#fg').value)), st = $('#stable').checked;
      const out = $('#abvOut');
      if (!(og > 0.98 && og < 1.2 && fg > 0.98 && fg < 1.2)) { out.innerHTML = '<p class="alert warn">הזינו ערכים תקינים (לדוגמה 1.050).</p>'; return; }
      if (fg > og) { out.innerHTML = '<p class="alert warn">ה-FG גבוה מה-OG — בדקו את המדידות.</p>'; return; }
      out.innerHTML = `<div class="kpis"><div class="kpi"><b>≈ ${abv(og, fg).toFixed(2)}%</b><span>${st ? 'אלכוהול משוער (FG יציב)' : 'הערכת ביניים — FG לא הוכח כסופי'}</span></div></div>`;
    };
    root.addEventListener('input', calc, { signal }); calc();
  }
  if (tab === 'chart') {
    const draw = () => {
      const series = [...root.querySelectorAll('[data-cr]:checked')].map((c) => { const r = recipe(c.dataset.cr); return { name: r.name, points: measurements(r), r }; })
        .concat([...root.querySelectorAll('[data-cw]:checked')].map((c) => { const w = get().workshops.find((x) => x.id === c.dataset.cw); return { name: 'סדנה: ' + w.name, points: w.measurements || [] }; }));
      $('#chartOut').innerHTML = series.length ? densityChart(series) : '<p class="muted">בחרו לפחות סדרה אחת.</p>';
      $('#stabOut').innerHTML = series.length ? `<table class="tbl" style="margin-top:12px"><thead><tr><th>סדרה</th><th>מדידה אחרונה</th><th>מצב</th></tr></thead><tbody>${series.map((s) => { const st = stability(s.points); const last = s.points[s.points.length - 1]; const [c, l] = STAB_BADGE[st.status]; return `<tr><td>${esc(s.name)}</td><td>${last ? fmtSG(last.sg) : '—'}</td><td><span class="badge ${c}">${l}</span></td></tr>`; }).join('')}</tbody></table>` : '';
    };
    root.addEventListener('change', draw, { signal }); draw();
  }
  if (tab === 'scale' && $('#scF')) {
    const calc = () => {
      const r = recipe($('#scR').value), v = parseFloat($('#scV').value), base = meta(r.id).baseVolumeL;
      if (!(v > 0)) { $('#scOut').innerHTML = ''; return; }
      const k = v / base;
      $('#scOut').innerHTML = `<table class="tbl" style="margin-top:12px"><thead><tr><th>רכיב</th><th>מקור (${base} ל׳)</th><th>מותאם (${v} ל׳)</th></tr></thead><tbody>${r.ingredients.map((i) => { const q = parseQty(i.quantity); return `<tr><td>${esc(i.name)}</td><td>${esc(i.quantity)}</td><td>${q ? `${+(q.n * k).toFixed(2)} ${esc(q.rest)}` : esc(i.quantity)}</td></tr>`; }).join('')}</tbody></table>
        <p class="small muted">התאמה לינארית. שמרים — לפי הוראות היצרן לנפח החדש. זמני בישול וכשות עשויים לדרוש התאמה של המדריך.</p>`;
    };
    root.addEventListener('input', calc, { signal }); calc();
  }
}
