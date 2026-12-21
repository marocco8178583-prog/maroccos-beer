// מצב מדריך: סדנאות, משתתפים, מדידות, מתכונים ואישורים, מלאי, תמונות, גיבוי והגדרות
import { esc, fmtDate, fmtSG, todayISO, uid, toast, download, byDate, $ } from '../util.js';
import { get, update, exportJSON, importJSON, reset, storageAvailable, beforeRestoreInfo, undoRestore, SCHEMA, defaults } from '../store.js';
import { D, allRecipes, recipe, measurements, findingsFor, findingState, stability, STAB_BADGE, photo, scalable, meta } from '../data.js';
import { measurementsTable, stabilityHTML, abvHTML, galleryHTML, typeBadge } from '../components.js';
import { densityChart } from '../chart.js';
import { putFile, delFile, shrink, hydrate, exportFiles, importFiles, exportRaw } from '../photodb.js';
import { makeZip, readZip } from '../zip.js';
import { STEP_TITLES } from './workshop.js';
import { renderDock } from '../timers.js';
import { checkBackup, confirmText } from '../features/import-guard.js';
import { mount as mountFindings } from '../features/findings-review.js';

// מתאם בין מסך הממצאים ({decision, choice, note, at}) למבנה הקיים ב-store ({status, choice, note, at})
const getDecisions = () => Object.fromEntries(Object.entries(get().confirmations || {}).map(([id, c]) => [id, { decision: c.status, choice: c.choice || '', note: c.note || '', at: c.at }]));
const setDecisions = (next) => update((s) => {
  s.confirmations = Object.fromEntries(Object.entries(next).filter(([, d]) => d && (d.decision === 'approved' || d.decision === 'rejected'))
    .map(([id, d]) => [id, { status: d.decision, choice: d.decision === 'approved' ? (d.choice || '') : '', note: d.note || '', at: d.at }]));
});
// מחיקת קבצים מ-IndexedDB: מחזיר כמה נכשלו (הנתונים נמחקים בכל מקרה, אבל המדריך מקבל הודעה)
async function delFiles(ids) { let fail = 0; for (const fid of ids) { try { await delFile(fid); } catch { fail++; } } return fail; }
const delFailMsg = (n) => n ? ` · ${n} קבצי תמונה לא נמחקו מהמכשיר (אפשר לנקות בהגדרות הדפדפן)` : '';

const TABS = [['workshops', 'סדנאות'], ['findings', 'ממצאים'], ['recipes', 'מתכונים ואישורים'], ['inventory', 'מלאי'], ['photos', 'תמונות'], ['backup', 'גיבוי'], ['settings', 'הגדרות']];
const STEPS = [['', '—'], ['brew', 'בישול'], ['yeast', 'שמרים'], ['ferment', 'תסיסה'], ['bottle', 'ביקבוק'], ['summary', 'סיכום']];
const rerender = () => window.dispatchEvent(new Event('hashchange'));
const W = (id) => get().workshops.find((w) => w.id === id);
const recipeOpts = (sel) => allRecipes().map((r) => `<option value="${r.id}" ${r.id === sel ? 'selected' : ''}>${esc(r.name)}${r.draft ? ' (טיוטה)' : ''}</option>`).join('');

export function render([tab = 'workshops', id]) {
  const openCount = D.findings.filter((f) => !findingState(f.id)).length;
  return `<div class="spread"><h1 style="margin:0">מצב מדריך</h1>${storageAvailable() ? '<span class="badge ok">נשמר במכשיר</span>' : '<span class="badge bad">השמירה המקומית חסומה בדפדפן זה</span>'}</div>
  <p class="small muted">מצב מדריך מקומי: מנהל רק נתונים שנשמרים במכשיר הזה, ואינו נותן גישה למידע של משתמשים אחרים. ניהול סדנאות, נרשמים ותוכן באתר נעשה ב<a href="#/manage">ממשק הניהול</a> (מנהלים מורשים בלבד). <a href="#/qr">קודי QR לבקבוקים להדפסה</a>.</p>
  <p class="muted">כל השינויים נשמרים מיד במכשיר וממשיכים אחרי רענון. מומלץ לגבות לקובץ JSON בסוף כל סדנה.</p>
  <div class="tabs" role="tablist">${TABS.map(([k, n]) => `<button role="tab" type="button" aria-selected="${k === tab}" data-tab="${k}">${n}${k === 'findings' && openCount ? ` <span class="badge warn">${openCount}</span>` : ''}</button>`).join('')}</div>
  <div role="tabpanel">${(P[tab] || P.workshops)(id)}</div>`;
}

const P = {
  findings() { return '<div id="frRoot"><p class="muted">טוען ממצאים…</p></div>'; },
  workshops(id) {
    if (id && W(id)) return workshopEdit(W(id));
    const ws = get().workshops;
    return `<section class="panel"><h2>סדנה חדשה</h2><form id="newWs" class="fields" style="align-items:end">
      <div><label class="f" for="nwN">שם הסדנה</label><input id="nwN" type="text" required placeholder="סדנת בירת חיטה"></div>
      <div><label class="f" for="nwD">תאריך</label><input id="nwD" type="date" value="${todayISO()}" required></div>
      <div><label class="f" for="nwR">מתכון</label><select id="nwR">${recipeOpts()}</select></div>
      <div><button class="btn" type="submit">יצירה</button></div></form></section>
    <section class="panel"><h2>סדנאות (${ws.length})</h2>${ws.length ? `<div class="tbl-wrap" tabindex="0" role="region" aria-label="טבלה — אפשר לגלול הצידה"><table class="tbl"><thead><tr><th>סדנה</th><th>תאריך</th><th>מתכון</th><th>משתתפים</th><th>מצב תסיסה</th><th></th></tr></thead><tbody>
      ${ws.map((w) => { const st = stability(w.measurements || []); const [c, l] = STAB_BADGE[st.status]; return `<tr><td><b>${esc(w.name)}</b></td><td>${fmtDate(w.date)}</td><td>${esc(recipe(w.recipeId)?.name || '—')}</td><td>${w.participants.length}</td><td>${(w.measurements || []).length ? `<span class="badge ${c}">${l}</span>` : '—'}</td><td><a class="btn sm" href="#/admin/workshops/${esc(w.id)}">ניהול</a></td></tr>`; }).join('')}
      </tbody></table></div>` : '<p class="muted">עוד אין סדנאות. צרו סדנה ראשונה למעלה.</p>'}</section>`;
  },

  recipes() {
    return allRecipes().map((r) => {
      const m = meta(r.id), fs = findingsFor(r.id), sc = scalable(r);
      const extra = (m.extraMeasurements || []);
      return `<section class="panel" id="r-${r.id}"><div class="spread"><h2 style="margin:0">${esc(r.name)} ${typeBadge(r)} ${r.draft ? '<span class="badge photo">טיוטה</span>' : ''}</h2><a class="btn sec sm" href="#/recipe/${r.id}">לדף המתכון</a></div>
        ${fs.length ? `<h3>ממצאים ואישורים</h3><div class="tbl-wrap" tabindex="0" role="region" aria-label="טבלה — אפשר לגלול הצידה"><table class="tbl stack-sm"><thead><tr><th>שדה</th><th>ערכים</th><th>מקור</th><th>החלטה</th></tr></thead><tbody>${fs.map((f) => {
          const s = findingState(f.id);
          return `<tr><td><b>${esc(f.field)}</b><div class="small muted">${esc(f.text)}</div></td><td>${f.options.map((o) => `<div>• ${esc(o)}</div>`).join('')}${f.all ? '<div class="small muted">אישור כמקשה אחת</div>' : f.options.length > 1 ? '<div class="small muted">בחרו ערך אחד</div>' : ''}</td><td class="small">${esc(f.source)}</td>
          <td style="min-width:200px">${s ? `<span class="badge ${s.status === 'approved' ? 'ok' : 'bad'}">${s.status === 'approved' ? 'אושר' : 'נדחה'}</span>${s.choice ? `<div class="small">${esc(s.choice)}</div>` : ''}<div class="small muted">${new Date(s.at).toLocaleString('he-IL')}</div><button class="btn sec sm" type="button" data-act="fReset" data-id="${f.id}">ביטול החלטה</button>`
            : `<span class="badge warn">${f.kind === 'conflict' ? 'סתירה — ' : ''}דורש אישור</span>${f.options.length > 1 && !f.all ? `<select data-fchoice="${esc(f.id)}" aria-label="בחירת ערך" style="margin:6px 0">${f.options.map((o) => `<option>${esc(o)}</option>`).join('')}</select>` : ''}
              <div class="row" style="margin-top:6px"><button class="btn sm" type="button" data-act="fApprove" data-id="${f.id}">אישור</button><button class="btn sec sm" type="button" data-act="fReject" data-id="${f.id}">דחייה</button></div>`}</td></tr>`;
        }).join('')}</tbody></table></div>` : '<p class="muted small">אין ממצאים פתוחים למתכון זה.</p>'}
        <p class="small muted">אישור ממצא מתעד את ההחלטה; הוא אינו משנה את קובץ המקור recipes.json. לעדכון קבוע — עדכנו את הקובץ לפי ההחלטות (ייצוא בלשונית "גיבוי").</p>
        <h3>אימות המתכון</h3>${r.notes ? `<div class="alert info small"><strong>הערת המקור</strong>${esc(r.notes)}</div>` : ''}<div class="fields" style="align-items:end">
          <label style="display:flex;gap:8px;align-items:center;min-height:44px"><input type="checkbox" data-rver="${r.id}" ${m.verified ? 'checked' : ''} style="width:24px;height:24px"> המתכון מלא ומאומת</label>
          <div><label class="f" for="bv-${r.id}">נפח בסיס (ליטר)</label><input id="bv-${r.id}" data-rvol="${r.id}" type="number" min="1" step="0.5" value="${m.baseVolumeL || ''}" inputmode="decimal"></div></div>
        <p class="small">${sc.ok ? '<span class="badge ok">מחשבון התאמת נפח זמין</span>' : `<span class="badge bad">התאמת נפח לא זמינה</span> <span class="muted">${esc(sc.reasons.join(' · '))}</span>`}</p>
        <h3>מדידות נוספות לאצווה זו</h3><p class="small muted">למשל לסיידרים שעדיין בתסיסה. המדידות המקוריות מ-recipes.json אינן ניתנות למחיקה.</p>
        <form class="fields" data-addm="${r.id}" style="align-items:end"><div><label class="f">תאריך<input type="date" name="d" value="${todayISO()}" required></label></div><div><label class="f">צפיפות<input type="number" name="sg" step="0.001" min="0.98" max="1.2" required inputmode="decimal"></label></div><div><button class="btn sm" type="submit">הוספה</button></div></form>
        ${extra.length ? `<ul>${extra.map((x, i) => `<li>${fmtDate(x.date)} — ${fmtSG(x.sg)} <button class="btn sec sm" type="button" data-act="delExtra" data-r="${r.id}" data-i="${i}">מחיקה</button></li>`).join('')}</ul>` : ''}
        ${stabilityHTML(measurements(r), r)}</section>`;
    }).join('');
  },

  inventory() {
    const inv = get().inventory;
    return `<section class="panel"><h2>מלאי ציוד</h2><p class="small muted">ערכי ההתחלה לקוחים מרשימת "ציוד שברשותי" (IMG_1019). פריטים שמסומנים "מוצע להדגמה" אינם במלאי.</p>
      <div class="tbl-wrap" tabindex="0" role="region" aria-label="טבלה — אפשר לגלול הצידה"><table class="tbl"><thead><tr><th>פריט</th><th>כמות</th><th>מקור</th></tr></thead><tbody>
      ${D.equipment.flatMap((e) => e.stock.map((s) => { const q = inv[s.key] ?? s.qty; return `<tr><td>${esc(s.label)}<div class="small muted">${esc(e.name)}</div></td><td style="width:140px"><input type="number" min="0" data-inv="${s.key}" value="${q}" aria-label="כמות ${esc(s.label)}"></td><td>${q === 0 ? '<span class="badge bad">אזל</span>' : inv[s.key] !== undefined && inv[s.key] !== s.qty ? '<span class="badge info">עודכן</span>' : '<span class="badge">IMG_1019</span>'}</td></tr>`; })).join('')}
      </tbody></table></div><button class="btn sec sm" type="button" data-act="invReset" style="margin-top:10px">איפוס לערכי הרשימה</button>
      <h3 style="margin-top:18px">פריטים מוצעים להדגמה (לא במלאי)</h3><ul>${D.equipment.filter((e) => e.sources.includes('demo')).map((e) => `<li>${esc(e.name)} — <span class="small muted">${esc(e.owned)}</span></li>`).join('')}</ul></section>`;
  },

  photos() {
    const ups = get().uploads;
    return `<section class="panel"><h2>צילומי המקור (${D.photos.length})</h2>
      <p class="small muted">התמונות נשמרות כקבצים בתיקיית <code>assets/photos</code> (מקור + חיתוך ללא ממשק הטלפון) ולא כ-base64 בקוד. כאן אפשר לשנות שיוך למתכון ולשלב, לערוך טקסט חלופי בעברית ולהסתיר תמונה.</p>
      <div class="row"><button class="btn sec sm" type="button" data-act="verify">בדיקת תקינות קבצים (SHA-256)</button><span id="verifyOut" class="small" aria-live="polite"></span></div>
      <div class="tbl-wrap" tabindex="0" role="region" aria-label="טבלה — אפשר לגלול הצידה" style="margin-top:10px"><table class="tbl stack-sm"><thead><tr><th>תמונה</th><th>שיוך</th><th>טקסט חלופי</th></tr></thead><tbody>
      ${D.photos.map((p0) => { const p = photo(p0.id); return `<tr id="ph-${p.id}"><td style="width:110px"><img src="${p.src}" alt="" loading="lazy" style="width:96px;height:120px;object-fit:cover;border-radius:8px" data-zoom="${p.id}"><div class="small"><b>${esc(p.id)}</b></div><div class="small muted">${esc(p.kind)}${p.crop ? ' · חתוך' : ' · מקור בלבד'}</div></td>
        <td style="min-width:180px"><label class="small">מתכון<select data-pm="recipe" data-id="${p.id}"><option value="">—</option>${recipeOpts(p.recipe)}</select></label>
          <label class="small">שלב<select data-pm="step" data-id="${p.id}">${STEPS.map(([k, n]) => `<option value="${k}" ${k === (p.step || '') ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
          ${p.crop ? `<label class="small" style="display:flex;gap:6px;align-items:center;margin-top:6px"><input type="checkbox" data-pm="hidden" data-id="${p.id}" ${p.hidden ? 'checked' : ''}> הסתרה</label>` : `<div class="small muted">${esc(p.use || 'לא מוצג')}</div>`}</td>
        <td><textarea data-pm="alt" data-id="${p.id}" aria-label="טקסט חלופי ל-${esc(p.id)}" style="min-height:70px">${esc(p.alt)}</textarea><a class="small" href="${p.orig}" target="_blank" rel="noopener">צילום המסך המקורי</a></td></tr>`; }).join('')}
      </tbody></table></div></section>
    <section class="panel"><h2>תמונות שהועלו במכשיר (${ups.length})</h2>
      <p class="small muted">נשמרות כקבצים ב-IndexedDB של הדפדפן. הגיבוי ל-JSON כולל את הפרטים בלבד, לא את הקבצים.</p>
      <div class="fields" style="align-items:end"><div><label class="f" for="upR">שיוך למתכון</label><select id="upR"><option value="">—</option>${recipeOpts()}</select></div>
        <div><label class="btn" for="upF" style="cursor:pointer">📷 העלאת תמונות</label><input id="upF" type="file" accept="image/*" multiple class="sr-only"></div></div>
      ${ups.length ? `<div class="tbl-wrap" tabindex="0" role="region" aria-label="טבלה — אפשר לגלול הצידה"><table class="tbl"><tbody>${ups.map((u, i) => `<tr><td style="width:110px"><img data-upload="${esc(u.id)}" alt="${esc(u.alt)}" style="width:96px;height:96px;object-fit:cover;border-radius:8px"></td><td><textarea data-ualt="${i}" aria-label="טקסט חלופי">${esc(u.alt)}</textarea><div class="small muted">${esc(recipe(u.recipe)?.name || '')} ${u.workshopId ? '· ' + esc(W(u.workshopId)?.name || '') : ''}</div></td><td><button class="btn sec sm" type="button" data-act="delUp" data-i="${i}">מחיקה</button></td></tr>`).join('')}</tbody></table></div>` : ''}</section>`;
  },

  backup() {
    const n = get().uploads.length;
    return `<section class="panel"><h2>גיבוי ושחזור</h2>
      <p>הגיבוי כולל סדנאות, משתתפים, מדידות, החלטות אישור, מלאי, שיוך תמונות, הגדרות והתקדמות המשתתף.</p>
      <div class="row"><button class="btn" type="button" data-act="exportZip">⬇️ גיבוי מלא ZIP כולל תמונות${n ? ` (${n})` : ''}</button>
        <button class="btn sec" type="button" data-act="export">⬇️ גיבוי נתונים בלבד (קטן)</button>
        <label class="btn sec" for="impF" style="cursor:pointer">⬆️ שחזור מקובץ</label><input id="impF" type="file" accept=".zip,application/zip,application/json,.json" class="sr-only">${beforeRestoreInfo() ? `<button class="btn sec" type="button" data-act="undoRestore">↩️ ביטול השחזור האחרון</button>` : ''}
        <button class="btn sec" type="button" data-act="exportDecisions">ייצוא החלטות אישור בלבד</button></div>
      <p class="small muted" style="margin-top:10px">גיבוי ה-ZIP כולל את כל הנתונים (<code>backup.json</code>) ואת התמונות שהועלו (<code>photos/</code>), ומתאים למעבר למכשיר אחר. גיבוי הנתונים בלבד הוא קובץ JSON קטן בלי התמונות. השחזור מקבל ZIP או JSON, כולל קבצי גיבוי ישנים.</p>
      <h3 style="margin-top:20px">איפוס</h3><p class="small muted">מוחק את כל הנתונים המקומיים (לא את קבצי התוכן). מומלץ לייצא גיבוי מלא קודם.</p>
      <button class="btn danger" type="button" data-act="reset">איפוס כל הנתונים</button></section>`;
  },

  settings() {
    const s = get().settings;
    return `<section class="panel"><h2>הגדרות</h2><div class="fields">
      <div><label class="f" for="stD">ימים מינימליים בין שתי מדידות יציבות</label><input id="stD" data-set="stableDays" type="number" min="1" max="14" value="${s.stableDays}"></div>
      <div><label class="f" for="stT">סטייה מותרת בין מדידות (SG)</label><input id="stT" data-set="stableTol" type="number" min="0" max="0.005" step="0.0005" value="${s.stableTol}"></div>
      <div><label class="f" for="lng">שפה</label><select id="lng" data-set="lang"><option value="he" selected>עברית</option><option value="en" disabled>English (בקרוב)</option></select></div>
      <label style="display:flex;gap:8px;align-items:center;min-height:44px;align-self:end"><input type="checkbox" data-set="sound" ${s.sound ? 'checked' : ''} style="width:24px;height:24px"> צליל בסיום טיימר</label></div>
      <p class="small muted">כלל היציבות: תסיסה נחשבת יציבה רק כששתי המדידות האחרונות אחרי ה-OG שוות (בטווח הסטייה) והפער ביניהן לפחות מספר הימים שנקבע. גם אז — ההחלטה לבקבק באחריות המדריך.</p></section>`;
  }
};

function workshopEdit(w) {
  const r = recipe(w.recipeId), ms = w.measurements || [];
  const ups = get().uploads.filter((u) => u.workshopId === w.id);
  return `<p><a href="#/admin/workshops">→ כל הסדנאות</a></p>
  <section class="panel"><div class="spread"><h2 style="margin:0">${esc(w.name)}</h2><div class="row"><button class="btn gold sm" type="button" data-act="runWs" data-id="${esc(w.id)}">▶ פתיחה במצב משתתף</button><button class="btn danger sm" type="button" data-act="delWs" data-id="${esc(w.id)}">מחיקה</button></div></div>
    <div class="fields" style="margin-top:10px">
      <div><label class="f" for="wN">שם</label><input id="wN" data-w="name" type="text" value="${esc(w.name)}"></div>
      <div><label class="f" for="wD">תאריך</label><input id="wD" data-w="date" type="date" value="${esc(w.date)}"></div>
      <div><label class="f" for="wR">מתכון</label><select id="wR" data-w="recipeId">${recipeOpts(w.recipeId)}</select></div>
      <div><label class="f" for="wB">תאריך ביקבוק</label><input id="wB" data-w="bottlingDate" type="date" value="${esc(w.bottlingDate || '')}"></div>
      <div><label class="f" for="wDD">מועד שתייה</label><input id="wDD" data-w="drinkDate" type="date" value="${esc(w.drinkDate || '')}"></div></div>
    <label class="f" for="wNo">הערות מדריך</label><textarea id="wNo" data-w="notes">${esc(w.notes || '')}</textarea></section>

  <section class="panel"><h2>משתתפים (${w.participants.length})</h2>
    <form id="addP" class="fields" style="align-items:end"><div><label class="f" for="pN">שם</label><input id="pN" type="text" required></div><div><label class="f" for="pC">טלפון / הערה</label><input id="pC" type="text"></div><div><button class="btn sm" type="submit">הוספה</button></div></form>
    ${w.participants.length ? `<div class="tbl-wrap" tabindex="0" role="region" aria-label="טבלה — אפשר לגלול הצידה"><table class="tbl"><thead><tr><th>שם</th><th>טלפון / הערה</th><th>הגיע/ה</th><th></th></tr></thead><tbody>${w.participants.map((p, i) => `<tr><td>${esc(p.name)}</td><td>${esc(p.contact || '')}</td><td><input type="checkbox" data-pres="${i}" ${p.present ? 'checked' : ''} aria-label="נוכחות ${esc(p.name)}" style="width:24px;height:24px"></td><td><button class="btn sec sm" type="button" data-act="delP" data-i="${i}">הסרה</button></td></tr>`).join('')}</tbody></table></div>` : '<p class="muted small">אין משתתפים עדיין.</p>'}</section>

  <section class="panel"><h2>מדידות OG / FG</h2>
    <form id="addM" class="fields" style="align-items:end"><div><label class="f" for="amD">תאריך</label><input id="amD" type="date" value="${todayISO()}" required></div><div><label class="f" for="amS">צפיפות</label><input id="amS" type="number" step="0.001" min="0.98" max="1.2" required inputmode="decimal" placeholder="1.050"></div><div><label class="f" for="amT">סוג</label><select id="amT"><option value="">ביניים</option><option value="OG">OG</option></select></div><div><label class="f" for="amN">הערה</label><input id="amN" type="text"></div><div><button class="btn sm" type="submit">הוספה</button></div></form>
    ${measurementsTable(ms.map((m, i) => ({ ...m, _idx: i })), { editable: true })}
    ${ms.length ? stabilityHTML(ms, r) + abvHTML(ms) + densityChart([{ name: w.name, points: ms }, ...(r && r.measurements?.length ? [{ name: 'אצווה קודמת: ' + r.name, points: r.measurements }] : [])]) : ''}</section>

  <section class="panel"><h2>קישורים</h2>
    <form id="addL" class="fields" style="align-items:end"><div><label class="f" for="lT">כותרת</label><input id="lT" type="text" required></div><div><label class="f" for="lU">כתובת</label><input id="lU" type="url" required placeholder="https://" dir="ltr"></div><div><button class="btn sm" type="submit">הוספה</button></div></form>
    ${(w.links || []).length ? `<ul>${w.links.map((l, i) => `<li><a href="${esc(l.url)}" target="_blank" rel="noopener noreferrer">${esc(l.title)}</a> <button class="btn sec sm" type="button" data-act="delL" data-i="${i}">הסרה</button></li>`).join('')}</ul>` : '<p class="muted small">אין קישורים.</p>'}</section>

  <section class="panel"><h2>תמונות הסדנה</h2><label class="btn sec" for="wUp" style="cursor:pointer">📷 העלאה</label><input id="wUp" type="file" accept="image/*" multiple class="sr-only">
    ${galleryHTML(ups.map((u) => ({ src: '', upload: u.id, alt: u.alt })), { empty: 'אין תמונות לסדנה זו.' })}</section>`;
}

async function sha256(url) {
  const buf = await (await fetch(url)).arrayBuffer();
  const h = await crypto.subtle.digest('SHA-256', buf);
  return [...new Uint8Array(h)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export function mount(root, [tab = 'workshops', id], signal) {
  hydrate(root);
  const fr = root.querySelector('#frRoot');
  if (fr) mountFindings(fr, { findings: D.findings, getDecisions, setDecisions, toast, download, recipeName: (rid) => (rid ? recipe(rid)?.name || rid : '') }, signal);
  const on = (ev, fn) => root.addEventListener(ev, fn, { signal });
  const ws = () => (id ? W(id) : null);
  const upW = (fn) => update((s) => { const w = s.workshops.find((x) => x.id === id); if (w) fn(w); });

  on('click', async (e) => {
    const tb = e.target.closest('[data-tab]'); if (tb) { location.hash = '#/admin/' + tb.dataset.tab; return; }
    const b = e.target.closest('[data-act]'); if (!b) return;
    const a = b.dataset.act;
    if (a === 'fApprove' || a === 'fReject') {
      const sel = root.querySelector(`[data-fchoice="${b.dataset.id}"]`);
      const f = D.findings.find((x) => x.id === b.dataset.id);
      update((s) => { s.confirmations[b.dataset.id] = { status: a === 'fApprove' ? 'approved' : 'rejected', choice: a === 'fApprove' ? (sel ? sel.value : f.all ? f.options.join(' · ') : f.options[0]) : '', at: new Date().toISOString() }; });
      toast(a === 'fApprove' ? 'הממצא אושר' : 'הממצא נדחה'); rerender();
    }
    if (a === 'fReset') { update((s) => { delete s.confirmations[b.dataset.id]; }); rerender(); }
    if (a === 'delExtra') { update((s) => { s.recipeMeta[b.dataset.r].extraMeasurements.splice(+b.dataset.i, 1); }); rerender(); }
    if (a === 'invReset' && confirm('לאפס את המלאי לערכי הרשימה?')) { update((s) => { s.inventory = {}; }); rerender(); }
    if (a === 'runWs') { update((s) => { s.session = { ...s.session, workshopId: b.dataset.id, recipeId: W(b.dataset.id).recipeId, step: 0, checks: {}, done: {} }; }); location.hash = '#/workshop/0'; }
    if (a === 'delWs' && confirm('למחוק את הסדנה וכל נתוניה, כולל התמונות שהועלו אליה?')) {
      const wid = b.dataset.id;
      const fail = await delFiles(get().uploads.filter((x) => x.workshopId === wid).map((u) => u.id));
      update((s) => { s.workshops = s.workshops.filter((w) => w.id !== wid); s.uploads = s.uploads.filter((x) => x.workshopId !== wid); if (s.session.workshopId === wid) s.session.workshopId = null; });
      toast('הסדנה נמחקה' + delFailMsg(fail), fail ? 6000 : 2600);
      location.hash = '#/admin/workshops';
    }
    if (a === 'delP') { upW((w) => w.participants.splice(+b.dataset.i, 1)); rerender(); }
    if (a === 'delL') { upW((w) => w.links.splice(+b.dataset.i, 1)); rerender(); }
    if (a === 'delUp' && confirm('למחוק את התמונה?')) { const u = get().uploads[+b.dataset.i]; const fail = await delFiles([u.id]); update((s) => s.uploads.splice(+b.dataset.i, 1)); if (fail) toast('התמונה הוסרה מהרשימה, אבל הקובץ לא נמחק מהמכשיר', 5000); rerender(); }
    if (a === 'exportZip') {
      b.disabled = true; toast('מכין גיבוי ZIP…');
      try {
        const { files, missing } = await exportRaw(get().uploads.map((u) => u.id));
        const obj = JSON.parse(exportJSON()); obj.photoFiles = files.map((f) => ({ id: f.id, path: f.name, type: f.type }));
        const zip = makeZip([{ name: 'backup.json', data: JSON.stringify(obj, null, 2) }, ...files.map((f) => ({ name: f.name, data: f.data }))]);
        const url = URL.createObjectURL(zip); const l = document.createElement('a'); l.href = url; l.download = `maroccos-beer-backup-${todayISO()}.zip`; document.body.appendChild(l); l.click();
        setTimeout(() => { URL.revokeObjectURL(url); l.remove(); }, 1000);
        toast(`גיבוי ZIP ירד · ${files.length} תמונות${missing ? ` (${missing} לא נמצאו במכשיר)` : ''}`, 4000);
      } catch (err) { alert('הגיבוי נכשל: ' + err.message); } finally { b.disabled = false; }
    }
    if (a === 'exportFull') {
      b.disabled = true; toast('מכין גיבוי מלא…');
      try {
        const { files, missing } = await exportFiles(get().uploads.map((u) => u.id));
        const obj = JSON.parse(exportJSON()); obj.files = files; obj.full = true;
        download(`maroccos-beer-full-backup-${todayISO()}.json`, JSON.stringify(obj));
        toast(`הגיבוי המלא ירד · ${Object.keys(files).length} תמונות${missing ? ` (${missing} לא נמצאו במכשיר)` : ''}`, 4000);
      } catch (err) { alert('הגיבוי נכשל: ' + err.message); } finally { b.disabled = false; }
    }
    if (a === 'export') { download(`maroccos-beer-backup-${todayISO()}.json`, exportJSON()); toast('הגיבוי ירד'); }
    if (a === 'exportDecisions') {
      const out = D.findings.map((f) => ({ id: f.id, recipe: f.recipe, field: f.field, options: f.options, decision: findingState(f.id) || 'פתוח' }));
      download(`maroccos-beer-decisions-${todayISO()}.json`, JSON.stringify(out, null, 2));
    }
    if (a === 'reset' && confirm('למחוק את כל הנתונים המקומיים, כולל התמונות שהועלו? הפעולה אינה הפיכה. מומלץ להוריד גיבוי ZIP קודם.')) {
      const fail = await delFiles(get().uploads.map((u) => u.id));
      const saved = reset(); renderDock();
      if (saved) toast('הנתונים אופסו' + delFailMsg(fail), fail ? 6000 : 2600);
      else alert('האיפוס לא נשמר במכשיר (האחסון מלא או חסום). אחרי רענון הדף הנתונים הקודמים עלולים לחזור.' + delFailMsg(fail));
      rerender();
    }
    if (a === 'undoRestore' && confirm('להחזיר את הנתונים כפי שהיו לפני השחזור האחרון?')) {
      const r = undoRestore();
      if (r === true) { renderDock(); toast('הנתונים הוחזרו למצב שלפני השחזור'); }
      else if (r === 'unsaved') { renderDock(); alert('הנתונים הוחזרו בתצוגה, אבל לא נשמרו במכשיר (האחסון מלא או חסום). אל תרעננו את הדף; פנו מקום ונסו שוב.'); }
      else toast('אין שחזור לביטול');
      rerender();
    }
    if (a === 'verify') {
      const out = $('#verifyOut'); out.textContent = 'בודק…';
      try {
        let ok = 0, bad = [];
        for (const m of D.manifest) { const h = await sha256('assets/photos/original/' + m.file); if (h === m.sha256) ok++; else bad.push(m.file); }
        const crops = D.photos.filter((p) => p.crop);
        let cropsOk = 0; for (const p of crops) { const r = await fetch('assets/photos/crops/' + p.crop, { method: 'HEAD' }); if (r.ok) cropsOk++; else bad.push(p.crop); }
        out.innerHTML = bad.length ? `<span class="badge bad">${bad.length} שגיאות: ${esc(bad.join(', '))}</span>` : `<span class="badge ok">✓ ${ok}/${D.manifest.length} מקורות תואמים ל-SHA-256 · ${cropsOk}/${crops.length} חיתוכים נטענים</span>`;
      } catch (err) { out.textContent = 'הבדיקה דורשת חיבור מאובטח (https או localhost).'; }
    }
  });

  on('change', async (e) => {
    const t = e.target;
    if (t.dataset.rver) { update((s) => { s.recipeMeta[t.dataset.rver] = { ...(s.recipeMeta[t.dataset.rver] || {}), verified: t.checked }; }); rerender(); }
    if (t.dataset.rvol) { update((s) => { s.recipeMeta[t.dataset.rvol] = { ...(s.recipeMeta[t.dataset.rvol] || {}), baseVolumeL: parseFloat(t.value) || 0 }; }); rerender(); }
    if (t.dataset.inv !== undefined) {
      const q = Math.max(0, parseInt(t.value, 10) || 0); t.value = q;
      update((s) => { s.inventory[t.dataset.inv] = q; });
      const st = D.equipment.flatMap((e) => e.stock).find((x) => x.key === t.dataset.inv);
      const cell = t.closest('tr')?.lastElementChild;
      if (cell) cell.innerHTML = q === 0 ? '<span class="badge bad">אזל</span>' : st && q !== st.qty ? '<span class="badge info">עודכן</span>' : '<span class="badge">IMG_1019</span>';
    }
    if (t.dataset.pm) { update((s) => { const m = s.photoMeta[t.dataset.id] = s.photoMeta[t.dataset.id] || {}; m[t.dataset.pm] = t.type === 'checkbox' ? t.checked : (t.value || null); }); toast('נשמר'); }
    if (t.dataset.ualt !== undefined) update((s) => { s.uploads[+t.dataset.ualt].alt = t.value; });
    if (t.dataset.set) {
      let v = t.type === 'checkbox' ? t.checked : t.type === 'number' ? parseFloat(t.value) : t.value;
      if (t.type === 'number') {
        const min = t.min !== '' ? parseFloat(t.min) : -Infinity, max = t.max !== '' ? parseFloat(t.max) : Infinity;
        if (!Number.isFinite(v) || v < min || v > max) { t.value = get().settings[t.dataset.set]; toast(`ערך לא תקין — נשאר ${t.value}`); return; }
      }
      update((s) => { s.settings[t.dataset.set] = v; }); toast('נשמר');
    }
    if (t.dataset.w) { upW((w) => { w[t.dataset.w] = t.value; }); if (t.dataset.w === 'recipeId') rerender(); }
    if (t.dataset.pres !== undefined) upW((w) => { w.participants[+t.dataset.pres].present = t.checked; });
    if (t.id === 'impF' && t.files[0]) {
      // קריאה ובדיקה של הקובץ לפני שאלת האישור: גיבוי לא תקין נעצר כאן, ואזהרות (גרסה חדשה יותר, שדות שלא יישמרו) מוצגות באישור
      let text, obj, entries = null;
      try {
        const file = t.files[0];
        const head = new Uint8Array(await file.slice(0, 4).arrayBuffer());
        if (head[0] === 0x50 && head[1] === 0x4b) {
          entries = await readZip(await file.arrayBuffer());
          const j = entries.get('backup.json'); if (!j) throw new Error('בקובץ ה-ZIP אין backup.json');
          text = new TextDecoder().decode(j);
        } else text = await file.text();
        try { obj = JSON.parse(text); } catch { throw new Error('הקובץ אינו JSON תקין'); }
      } catch (err) { alert('לא ניתן לקרוא את הקובץ, הנתונים במכשיר לא השתנו: ' + err.message); t.value = ''; return; }
      const chk = checkBackup(obj, { schema: SCHEMA, defaults: defaults() });
      if (!chk.ok) { toast(chk.error, 5000); t.value = ''; return; }
      if (!confirm(confirmText(chk, 'השחזור יחליף את כל הנתונים שבמכשיר בנתונים שבקובץ. עותק של הנתונים הנוכחיים יישמר ואפשר יהיה לבטל. להמשיך?'))) { t.value = ''; return; }
      let dataRestored = false;
      try {
        let n = 0;
        const res = importJSON(text); dataRestored = true;
        if (!res.saved) {
          renderDock(); rerender();
          alert('הנתונים מהקובץ מוצגים, אבל לא נשמרו במכשיר (האחסון מלא או חסום). אחרי רענון הדף יחזרו הנתונים הקודמים. פנו מקום ונסו לשחזר שוב.');
          return;
        }
        const keep = get().uploads.map((u) => u.id);
        if (entries) {
          for (const f of (obj.photoFiles || [])) { const d = entries.get(f.path); if (d && keep.includes(f.id)) { await putFile(f.id, new Blob([d], { type: f.type || 'image/jpeg' })); n++; } }
        } else if (obj && obj.files) n = await importFiles(obj.files, keep);
        renderDock(); toast((n ? `הנתונים ו-${n} תמונות שוחזרו` : 'הנתונים שוחזרו') + (res.undoSaved ? '' : ' · שימו לב: לא היה מקום לשמור עותק לביטול השחזור'), res.undoSaved ? 2600 : 6000); rerender();
      } catch (err) {
        if (dataRestored) { renderDock(); alert('הנתונים שוחזרו, אבל חלק מהתמונות לא שוחזרו: ' + err.message + '\nאפשר לבטל את השחזור בלשונית הגיבוי.'); rerender(); }
        else alert('שחזור נכשל, הנתונים במכשיר לא השתנו: ' + err.message);
      } finally { t.value = ''; }
    }
    if ((t.id === 'upF' || t.id === 'wUp') && t.files.length) {
      let ok = 0, fail = 0;
      for (const file of t.files) {
        try {
          const uidv = uid('up'); await putFile(uidv, await shrink(file));
          update((s) => s.uploads.push({ id: uidv, name: file.name, alt: 'תמונה — ' + file.name, recipe: t.id === 'upF' ? ($('#upR').value || null) : ws()?.recipeId || null, workshopId: t.id === 'wUp' ? id : null, at: new Date().toISOString() }));
          ok++;
        } catch { fail++; }
      }
      toast(fail ? `${ok} תמונות נשמרו, ${fail} נכשלו (ייתכן שאין מספיק מקום במכשיר)` : 'התמונות נשמרו', fail ? 5000 : 2600); rerender();
    }
  });
  on('input', (e) => { const t = e.target; if (t.dataset.w === 'notes' || t.dataset.w === 'name') upW((w) => { w[t.dataset.w] = t.value; }); });

  on('submit', (e) => {
    e.preventDefault();
    const f = e.target;
    if (f.id === 'newWs') {
      const w = { id: uid('ws'), name: $('#nwN').value.trim(), date: $('#nwD').value, recipeId: $('#nwR').value, participants: [], measurements: [], links: [], notes: '', bottlingDate: '', drinkDate: '' };
      if (!w.name) return;
      update((s) => s.workshops.unshift(w)); location.hash = '#/admin/workshops/' + w.id;
    }
    if (f.id === 'addP') { const n = $('#pN').value.trim(); if (!n) return; upW((w) => w.participants.push({ id: uid('p'), name: n, contact: $('#pC').value.trim(), present: false })); rerender(); }
    if (f.id === 'addL') {
      const url = $('#lU').value.trim(); if (!/^https?:\/\//i.test(url)) { toast('כתובת חייבת להתחיל ב-https://'); return; }
      upW((w) => w.links.push({ title: $('#lT').value.trim(), url })); rerender();
    }
    if (f.id === 'addM') {
      const sg = parseFloat($('#amS').value); if (!(sg > 0.98 && sg < 1.2)) { toast('צפיפות לא תקינה'); return; }
      const type = $('#amT').value, note = $('#amN').value.trim();
      upW((w) => { w.measurements.push({ date: $('#amD').value, sg, ...(type ? { type } : {}), ...(note ? { note } : {}) }); w.measurements.sort(byDate); }); rerender();
    }
    if (f.dataset.addm) {
      const rid = f.dataset.addm, sg = parseFloat(f.sg.value); if (!(sg > 0.98 && sg < 1.2)) { toast('צפיפות לא תקינה'); return; }
      update((s) => { const m = s.recipeMeta[rid] = s.recipeMeta[rid] || {}; m.extraMeasurements = m.extraMeasurements || []; m.extraMeasurements.push({ date: f.d.value, sg }); m.extraMeasurements.sort(byDate); }); rerender();
    }
  });
  // מחיקת מדידה מסדנה
  on('click', (e) => { const d = e.target.closest('[data-delm]'); if (d && id && confirm('למחוק את המדידה?')) { upW((w) => w.measurements.splice(+d.dataset.delm, 1)); rerender(); } });
}
