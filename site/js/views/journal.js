// יומן בישול: מקומי (כמו ב-1.4, באותו מפתח) + יומן בענן למשתמש מחובר, עם העברה מבוקרת מהמקומי לענן.
// הנתונים המקומיים לעולם לא נמחקים בהעברה. כל העברה מקבלת import_batch, ואפשר לבטל אותה.
import { esc, download, toast, todayISO, openDialog, uid } from '../util.js';
import * as api from '../backend/supa.js';
import { safeAbv } from '../features/abv-safe.js';
import { loadingHTML, errorHTML, setMsg, busy } from './cloud-ui.js';

export const LOCAL_KEY = 'maroccos_personal_journal_v1';   // המפתח של 1.4 — לא לשנות
const LAST_BATCH = 'maroccos-beer:journal-import';
const LIMITS = { og: [0.99, 1.2], fg: [0.99, 1.2], vol: [0.5, 1000] };

export function localEntries() { try { const x = JSON.parse(localStorage.getItem(LOCAL_KEY) || '[]'); return Array.isArray(x) ? x.slice(0, 100) : []; } catch { return []; } }
const num = (v) => { const n = parseFloat(String(v ?? '').replace(',', '.')); return Number.isFinite(n) ? n : null; };
const inRange = (n, [a, b]) => n !== null && n >= a && n <= b;
const abvTxt = (og, fg) => { const r = safeAbv(og, fg); return r.status === 'ok' ? `<span dir="ltr">≈ ${r.value.toFixed(1)}%</span>` : '—'; };
const sg = (v) => (v == null ? '—' : `<span dir="ltr">${Number(v).toFixed(3)}</span>`);

// בדיקת ערכים משותפת לשני היומנים
export function validateEntry({ title, og, fg, vol, date }) {
  const errs = [];
  if (!title || title.length > 100) errs.push(['title', 'נא להזין שם (עד 100 תווים).']);
  if (og !== null && !inRange(og, LIMITS.og)) errs.push(['og', 'OG צריך להיות בין 0.990 ל-1.200.']);
  if (fg !== null && !inRange(fg, LIMITS.fg)) errs.push(['fg', 'FG צריך להיות בין 0.990 ל-1.200.']);
  if (og !== null && fg !== null && fg > og) errs.push(['fg', 'FG לא יכול להיות גבוה מ-OG.']);
  if (vol !== null && !inRange(vol, LIMITS.vol)) errs.push(['batch_volume_l', 'נפח בין 0.5 ל-1000 ליטר.']);
  if (date && !/^\d{4}-\d{2}-\d{2}$/.test(date)) errs.push(['started_at', 'תאריך לא תקין.']);
  return errs;
}

// תכנון העברה: מה ייובא, מה כפול (שם + תאריך), ואילו ערכים יושמטו כי הם מחוץ לטווח
export function planMigration(local, cloud) {
  const key = (t, d) => `${String(t || '').trim().toLowerCase()}|${d || ''}`;
  const have = new Set(cloud.map((c) => key(c.title, c.started_at)));
  const seen = new Set();
  const rows = [], dup = [], dropped = [];
  for (const e of local) {
    const title = String(e.name || '').trim().slice(0, 100);
    if (!title) { dropped.push({ entry: e, why: 'בלי שם' }); continue; }
    const date = /^\d{4}-\d{2}-\d{2}$/.test(e.date || '') ? e.date : null;
    const k = key(title, date);
    if (have.has(k) || seen.has(k)) { dup.push(e); continue; }
    seen.add(k);
    let og = num(e.og), fg = num(e.fg); const notes = [];
    if (og !== null && !inRange(og, LIMITS.og)) { notes.push(`OG ${e.og}`); og = null; }
    if (fg !== null && !inRange(fg, LIMITS.fg)) { notes.push(`FG ${e.fg}`); fg = null; }
    if (og !== null && fg !== null && fg > og) { notes.push(`FG ${e.fg} > OG`); fg = null; }
    if (notes.length) dropped.push({ entry: e, why: 'ערכים מחוץ לטווח הושמטו: ' + notes.join(', ') });
    rows.push({ title, started_at: date, og, fg, notes: String(e.notes || '').slice(0, 4000) });
  }
  return { rows, dup, dropped };
}

export function render() {
  const cloud = api.isConfigured() && api.isLoggedIn();
  return `<div class="page-hero"><h1>יומן הבישול שלי</h1><p class="lead">${cloud ? 'היומן בענן זמין מכל מכשיר שבו תתחברו. היומן המקומי נשאר במכשיר הזה.' : 'הנתונים נשמרים בדפדפן הזה בלבד. לפני החלפת מכשיר מומלץ לייצא את היומן.'}</p></div>
  ${cloud ? `<section class="panel" aria-labelledby="jcH"><h2 id="jcH">היומן בענן</h2><div id="jCloud">${loadingHTML()}</div></section>` : (api.isConfigured() ? `<div class="alert info"><strong>יומן בענן</strong><a href="#/login?next=${encodeURIComponent('#/journal')}">התחברו</a> כדי לשמור את היומן בחשבון ולגשת אליו מכל מכשיר.</div>` : '')}
  <section class="panel" aria-labelledby="jlH"><h2 id="jlH">${cloud ? 'היומן המקומי (במכשיר הזה)' : 'הבישולים שלי'}</h2>
    <form id="journalForm" class="public-form" novalidate>
      <label>שם הבישול <input name="name" required maxlength="100"></label>
      <label>תאריך <input type="date" name="date" required value="${todayISO()}"></label>
      <label>OG <input name="og" type="number" min="0.99" max="1.2" step="0.001" placeholder="1.050" dir="ltr"></label>
      <label>FG <input name="fg" type="number" min="0.99" max="1.2" step="0.001" placeholder="1.010" dir="ltr"></label>
      <label>הערות <textarea name="notes" maxlength="1000" rows="3"></textarea></label>
      <div id="jlMsg" hidden></div>
      <button class="btn" type="submit">שמור בישול</button>
    </form>
    <div class="row cloud-actions"><button class="btn sec" id="journalExport" type="button">ייצוא יומן JSON</button>${cloud ? '<button class="btn gold" id="jMigrate" type="button">העברת היומן המקומי לענן…</button>' : ''}</div>
    <div id="journalEntries">${renderLocal()}</div>
  </section>`;
}
function renderLocal() {
  return localEntries().map((x) => `<article class="public-card"><h3>${esc(x.name)}</h3><p><bdi>${esc(x.date)}</bdi> · OG <bdi dir="ltr">${esc(x.og || '—')}</bdi> · FG <bdi dir="ltr">${esc(x.fg || '—')}</bdi> · ABV <bdi>${abvTxt(num(x.og), num(x.fg))}</bdi></p><p>${esc(x.notes || '')}</p></article>`).join('') || '<p class="muted">עדיין לא נשמרו בישולים.</p>';
}

export function mount(root, _p, signal) {
  // ---- מקומי ----
  const f = root.querySelector('#journalForm');
  f?.addEventListener('submit', (e) => {
    e.preventDefault(); const msg = f.querySelector('#jlMsg'); setMsg(msg);
    const v = { title: f.elements.name.value.trim(), og: num(f.elements.og.value), fg: num(f.elements.fg.value), vol: null, date: f.elements.date.value };
    const errs = validateEntry(v).map(([k, m]) => [k === 'title' ? 'name' : k, m]);
    ['name', 'og', 'fg'].forEach((k) => f.elements[k].removeAttribute('aria-invalid'));
    errs.forEach(([k]) => f.elements[k]?.setAttribute('aria-invalid', 'true'));
    if (!f.elements.date.value) errs.push(['date', 'נא לבחור תאריך.']);
    if (errs.length) return setMsg(msg, 'bad', errs.map((x) => x[1]).join(' '));
    const item = { name: v.title, date: f.elements.date.value, og: f.elements.og.value, fg: f.elements.fg.value, notes: f.elements.notes.value };
    const a = localEntries(); a.unshift(item);
    try { localStorage.setItem(LOCAL_KEY, JSON.stringify(a.slice(0, 100))); root.querySelector('#journalEntries').innerHTML = renderLocal(); f.reset(); f.elements.date.value = todayISO(); }
    catch { setMsg(msg, 'bad', 'לא ניתן לשמור. בדקו שיש מקום פנוי בדפדפן.'); }
  }, { signal });
  root.querySelector('#journalExport')?.addEventListener('click', () => download('maroccos-brewing-journal.json', JSON.stringify(localEntries(), null, 2)), { signal });

  // ---- ענן ----
  const box = root.querySelector('#jCloud'); if (!box) return;
  let cloud = [];
  const load = async () => {
    try {
      cloud = await api.select('brew_logs', { ...api.mine(), order: 'started_at.desc.nullslast,created_at.desc' });
      if (signal.aborted) return;
      const last = lastBatch();
      box.innerHTML = `${cloudForm()}
        <div class="row cloud-actions"><button class="btn sec sm" type="button" id="jcExport">ייצוא היומן בענן JSON</button>${last && cloud.some((c) => c.import_batch === last.id) ? `<button class="btn sec sm" type="button" id="jUndo">ביטול ההעברה האחרונה (${last.count})</button>` : ''}</div>
        ${cloud.length ? `<div class="tbl-wrap" tabindex="0" role="region" aria-label="טבלה — אפשר לגלול הצידה"><table class="tbl"><caption class="sr-only">היומן בענן</caption><thead><tr><th scope="col">שם</th><th scope="col">תאריך</th><th scope="col">סגנון</th><th scope="col">נפח</th><th scope="col">OG</th><th scope="col">FG</th><th scope="col">ABV</th><th scope="col"><span class="sr-only">פעולות</span></th></tr></thead><tbody>
          ${cloud.map((c) => `<tr><td>${esc(c.title)}${c.notes ? `<div class="small muted">${esc(c.notes)}</div>` : ''}</td><td>${esc(c.started_at || '—')}</td><td>${esc(c.style || '—')}</td><td>${c.batch_volume_l == null ? '—' : esc(c.batch_volume_l) + ' ל׳'}</td><td>${sg(c.og)}</td><td>${sg(c.fg)}</td><td>${abvTxt(c.og == null ? null : Number(c.og), c.fg == null ? null : Number(c.fg))}</td>
            <td><div class="tbl-actions"><button class="btn sec sm" type="button" data-jedit="${esc(c.id)}">עריכה</button> <button class="btn sec sm" type="button" data-jdel="${esc(c.id)}">מחיקה</button></div></td></tr>`).join('')}</tbody></table></div>`
        : '<p class="muted">היומן בענן ריק.</p>'}`;
      wireForm();
    } catch (err) { if (!signal.aborted) box.innerHTML = errorHTML(api.heError(err)); }
  };
  const cloudForm = (c = {}) => `<form id="jcForm" class="cloud-form" novalidate data-id="${esc(c.id || '')}">
    <h3>${c.id ? 'עריכת בישול' : 'בישול חדש'}</h3>
    <div class="fields">
      <div><label class="f" for="jcT">שם</label><input id="jcT" name="title" maxlength="100" required value="${esc(c.title || '')}"></div>
      <div><label class="f" for="jcS">סגנון</label><input id="jcS" name="style" maxlength="80" value="${esc(c.style || '')}"></div>
      <div><label class="f" for="jcD">תאריך התחלה</label><input id="jcD" name="started_at" type="date" value="${esc(c.started_at || todayISO())}"></div>
      <div><label class="f" for="jcV">נפח (ליטר)</label><input id="jcV" name="batch_volume_l" type="number" min="0.5" max="1000" step="0.1" dir="ltr" value="${c.batch_volume_l ?? ''}"></div>
      <div><label class="f" for="jcO">OG</label><input id="jcO" name="og" type="number" min="0.99" max="1.2" step="0.001" dir="ltr" placeholder="1.050" value="${c.og ?? ''}"></div>
      <div><label class="f" for="jcF">FG</label><input id="jcF" name="fg" type="number" min="0.99" max="1.2" step="0.001" dir="ltr" placeholder="1.010" value="${c.fg ?? ''}"></div>
    </div>
    <label class="f" for="jcN">הערות</label><textarea id="jcN" name="notes" maxlength="4000" rows="3">${esc(c.notes || '')}</textarea>
    <p class="small muted" id="jcAbv" aria-live="polite"></p>
    <div id="jcMsg" hidden></div>
    <div class="row cloud-actions"><button class="btn gold" type="submit">${c.id ? 'שמירת שינויים' : 'הוספה ליומן בענן'}</button>${c.id ? '<button class="btn sec" type="button" id="jcCancel">ביטול עריכה</button>' : ''}</div>
  </form>`;
  const wireForm = () => {
    const cf = box.querySelector('#jcForm');
    const upd = () => { const og = num(cf.elements.og.value), fg = num(cf.elements.fg.value); cf.querySelector('#jcAbv').innerHTML = og && fg ? `ABV משוער: ${abvTxt(og, fg)} (נוסחה: (OG−FG)×131.25)` : ''; };
    cf.addEventListener('input', upd); upd();
    cf.querySelector('#jcCancel')?.addEventListener('click', () => { cf.outerHTML = cloudForm(); wireForm(); });
    cf.addEventListener('submit', async (e) => {
      e.preventDefault(); const msg = cf.querySelector('#jcMsg'); setMsg(msg);
      const v = { title: cf.elements.title.value.trim(), style: cf.elements.style.value.trim(), date: cf.elements.started_at.value, vol: num(cf.elements.batch_volume_l.value), og: num(cf.elements.og.value), fg: num(cf.elements.fg.value), notes: cf.elements.notes.value };
      const errs = validateEntry(v);
      ['title', 'og', 'fg', 'batch_volume_l', 'started_at'].forEach((k) => cf.elements[k].removeAttribute('aria-invalid'));
      errs.forEach(([k]) => cf.elements[k]?.setAttribute('aria-invalid', 'true'));
      if (errs.length) return setMsg(msg, 'bad', errs.map((x) => x[1]).join(' '));
      const row = { title: v.title, style: v.style, started_at: v.date || null, batch_volume_l: v.vol, og: v.og, fg: v.fg, notes: v.notes };
      await busy(cf.querySelector('[type=submit]'), async () => {
        try { if (cf.dataset.id) await api.patch('brew_logs', { id: `eq.${cf.dataset.id}` }, row); else await api.insert('brew_logs', row); toast('נשמר ביומן בענן'); await load(); }
        catch (err) { setMsg(msg, 'bad', api.heError(err)); }
      });
    });
  };
  load();

  root.addEventListener('click', async (e) => {
    const ed = e.target.closest('[data-jedit]');
    if (ed) { const c = cloud.find((x) => x.id === ed.dataset.jedit); const cf = box.querySelector('#jcForm'); if (c && cf) { cf.outerHTML = cloudForm(c); wireForm(); box.querySelector('#jcT').focus(); } return; }
    const del = e.target.closest('[data-jdel]');
    if (del && confirm('למחוק את הרשומה מהיומן בענן? היומן המקומי לא מושפע.')) {
      await busy(del, async () => { try { await api.remove('brew_logs', { id: `eq.${del.dataset.jdel}` }); toast('נמחק'); load(); } catch (err) { toast(api.heError(err), 5000); } });
      return;
    }
    if (e.target.closest('#jcExport')) { download(`maroccos-beer-cloud-journal-${todayISO()}.json`, JSON.stringify(cloud, null, 2)); return; }
    if (e.target.closest('#jUndo')) {
      const last = lastBatch(); if (!last) return;
      if (!confirm(`לבטל את ההעברה האחרונה? ${last.count} הרשומות שהועברו יימחקו מהענן (היומן המקומי לא מושפע).`)) return;
      try { await api.remove('brew_logs', { ...api.mine(), import_batch: `eq.${last.id}` }); try { localStorage.removeItem(LAST_BATCH); } catch { /* */ } toast('ההעברה בוטלה'); load(); } catch (err) { toast(api.heError(err), 5000); }
      return;
    }
    if (e.target.closest('#jMigrate')) migrate();
  }, { signal });

  async function migrate() {
    const local = localEntries();
    if (!local.length) { toast('אין רשומות ביומן המקומי'); return; }
    let current;
    try { current = await api.select('brew_logs', { ...api.mine(), select: 'title,started_at' }); } catch (err) { toast(api.heError(err), 5000); return; }
    const plan = planMigration(local, current);
    const d = openDialog(`<h2>העברת היומן המקומי לענן</h2>
      <ul><li>ביומן המקומי: <b>${local.length}</b> רשומות</li><li>יועברו: <b>${plan.rows.length}</b></li><li>כבר קיימות בענן (אותו שם ותאריך) ולא יועברו שוב: <b>${plan.dup.length}</b></li></ul>
      ${plan.dropped.length ? `<div class="alert warn"><strong>שימו לב</strong><ul>${plan.dropped.map((x) => `<li>${esc(x.entry.name || '(בלי שם)')}: ${esc(x.why)}</li>`).join('')}</ul></div>` : ''}
      ${plan.rows.length ? `<div class="tbl-wrap" tabindex="0" role="region" aria-label="טבלה — אפשר לגלול הצידה"><table class="tbl"><thead><tr><th>שם</th><th>תאריך</th><th>OG</th><th>FG</th></tr></thead><tbody>${plan.rows.map((r) => `<tr><td>${esc(r.title)}</td><td>${esc(r.started_at || '—')}</td><td>${sg(r.og)}</td><td>${sg(r.fg)}</td></tr>`).join('')}</tbody></table></div>` : ''}
      <p class="small">היומן המקומי לא יימחק. אחרי ההעברה אפשר לבטל אותה בכפתור "ביטול ההעברה האחרונה".</p>
      <div id="jmMsg" hidden></div>
      <div class="row cloud-actions">${plan.rows.length ? '<button class="btn gold" type="button" id="jmGo">העברה</button>' : ''}<button class="btn sec" type="button" id="jmNo">סגירה</button></div>`, { label: 'העברת היומן לענן' });
    d.querySelector('#jmNo').addEventListener('click', () => d.close());
    d.querySelector('#jmGo')?.addEventListener('click', async (ev) => {
      const batch = crypto.randomUUID ? crypto.randomUUID() : uid('b').replace(/[^a-f0-9]/g, '').padEnd(32, '0').replace(/(.{8})(.{4})(.{4})(.{4})(.{12}).*/, '$1-$2-4$3-a$4-$5').slice(0, 36);
      await busy(ev.currentTarget, async () => {
        try {
          const ins = await api.insert('brew_logs', plan.rows.map((r) => ({ ...r, import_batch: batch })));
          // אימות: כל הרשומות נשמרו בשרת לפני שמסמנים הצלחה
          const check = await api.select('brew_logs', { ...api.mine(), select: 'id', import_batch: `eq.${batch}` });
          if (!Array.isArray(check) || check.length !== plan.rows.length) throw new Error(`נשמרו ${check?.length || 0} מתוך ${plan.rows.length}`);
          try { localStorage.setItem(LAST_BATCH, JSON.stringify({ id: batch, count: ins.length, at: new Date().toISOString() })); } catch { /* */ }
          d.close(); toast(`${ins.length} רשומות הועברו לענן. היומן המקומי נשמר.`, 5000); load();
        } catch (err) { setMsg(d.querySelector('#jmMsg'), 'bad', 'ההעברה נכשלה: ' + api.heError(err) + '. היומן המקומי לא השתנה.'); }
      });
    });
  }
}
function lastBatch() { try { const o = JSON.parse(localStorage.getItem(LAST_BATCH) || 'null'); return o && o.id ? o : null; } catch { return null; } }
