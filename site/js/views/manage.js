// ממשק ניהול בענן (#/manage): סדנאות ונרשמים, דפי תוכן, קטלוג מוצרים.
// ההגנה האמיתית היא במסד (RLS + is_admin()): גם אם מישהו פותח את המסך הזה, השרת דוחה כל פעולה של מי שאינו מנהל.
// "מצב מדריך" הישן (#/admin) נשאר מקומי בלבד — הוא מנהל רק נתונים במכשיר הזה.
import { esc, download, toast } from '../util.js';
import * as api from '../backend/supa.js';
import { notConfiguredHTML, loginNeededHTML, loadingHTML, errorHTML, fmtDateTime, toLocalInput, fromLocalInput, setMsg, busy } from './cloud-ui.js';

const TABS = [['workshops', 'סדנאות'], ['content', 'דפי תוכן'], ['products', 'קטלוג']];
const WS_STATUS = { draft: 'טיוטה', published: 'פורסם', cancelled: 'בוטל' };

export function render(params) {
  if (!api.isConfigured()) return `<div class="page-hero"><h1>ניהול</h1></div>${notConfiguredHTML('ממשק הניהול')}`;
  if (!api.isLoggedIn()) return `<div class="page-hero"><h1>ניהול</h1></div>${loginNeededHTML('#/manage')}`;
  const tab = TABS.some(([k]) => k === params[0]) ? params[0] : 'workshops';
  return `<div class="page-hero"><h1>ניהול</h1><p class="lead">סדנאות, נרשמים, תוכן וקטלוג. השינויים נשמרים בשרת ומוצגים לכל המבקרים.</p></div>
  <div class="tabs" role="tablist" aria-label="אזורי ניהול">${TABS.map(([k, l]) => `<button type="button" role="tab" aria-selected="${k === tab}" data-mtab="${k}">${l}</button>`).join('')}</div>
  <div id="mBody" role="tabpanel">${loadingHTML()}</div>`;
}

export async function mount(root, params, signal) {
  const body = root.querySelector('#mBody'); if (!body) return;
  root.querySelector('.tabs').addEventListener('click', (e) => { const b = e.target.closest('[data-mtab]'); if (b) location.hash = '#/manage/' + b.dataset.mtab; }, { signal });
  try {
    if (!(await api.isAdmin())) { body.innerHTML = `<div class="alert warn"><strong>אין הרשאת ניהול</strong>החשבון הזה אינו חשבון מנהל. הרשאת מנהל ניתנת רק בהגדרה ידנית בשרת.</div>`; return; }
  } catch (err) { body.innerHTML = errorHTML(api.heError(err)); return; }
  const tab = TABS.some(([k]) => k === params[0]) ? params[0] : 'workshops';
  ({ workshops, content, products })[tab](body, signal);
}

// ---------- סדנאות ----------
async function workshops(body, signal) {
  let list = [], seats = {};
  const load = async () => {
    try {
      list = await api.select('workshops', { order: 'starts_at.desc' });
      seats = Object.fromEntries((list.length ? await api.rpc('workshop_seats', { p_ids: list.map((w) => w.id) }) : []).map((s) => [s.workshop_id, s]));
      if (signal.aborted) return;
      body.innerHTML = `${wsForm()}<h2>כל הסדנאות</h2>${list.length ? `<div class="tbl-wrap" tabindex="0" role="region" aria-label="טבלה — אפשר לגלול הצידה"><table class="tbl"><caption class="sr-only">סדנאות</caption><thead><tr><th scope="col">סדנה</th><th scope="col">מועד</th><th scope="col">סטטוס</th><th scope="col">מקומות</th><th scope="col"><span class="sr-only">פעולות</span></th></tr></thead><tbody>
        ${list.map((w) => { const s = seats[w.id] || { confirmed: 0, waitlist: 0 }; return `<tr><td><b>${esc(w.title)}</b>${w.location ? `<div class="small muted">${esc(w.location)}</div>` : ''}</td><td>${fmtDateTime(w.starts_at)}</td><td><span class="badge ${w.status === 'published' ? 'ok' : w.status === 'cancelled' ? 'bad' : ''}">${WS_STATUS[w.status]}</span></td>
          <td>${s.confirmed}/${w.capacity}${s.waitlist ? ` · ${s.waitlist} ממתינים` : ''}</td>
          <td><div class="tbl-actions"><button class="btn sec sm" type="button" data-wedit="${esc(w.id)}">עריכה</button> <button class="btn sec sm" type="button" data-watt="${esc(w.id)}">נרשמים</button></div></td></tr>`; }).join('')}</tbody></table></div>` : '<p class="muted">עוד אין סדנאות.</p>'}<div id="mAtt"></div>`;
      wire();
    } catch (err) { if (!signal.aborted) body.innerHTML = errorHTML(api.heError(err)); }
  };
  const wsForm = (w = {}) => `<form id="wsForm" class="panel cloud-form" novalidate data-id="${esc(w.id || '')}"><h2>${w.id ? 'עריכת סדנה' : 'סדנה חדשה'}</h2>
    <div class="fields">
      <div><label class="f" for="wsT">שם הסדנה</label><input id="wsT" name="title" maxlength="120" required value="${esc(w.title || '')}"></div>
      <div><label class="f" for="wsW">מועד (שעון ישראל)</label><input id="wsW" name="starts_at" type="datetime-local" required value="${esc(toLocalInput(w.starts_at))}"></div>
      <div><label class="f" for="wsDur">משך (דקות)</label><input id="wsDur" name="duration_min" type="number" min="30" max="720" step="15" value="${w.duration_min ?? 180}"></div>
      <div><label class="f" for="wsCap">מספר מקומות</label><input id="wsCap" name="capacity" type="number" min="1" max="50" required value="${w.capacity ?? 10}"></div>
      <div><label class="f" for="wsLoc">מקום</label><input id="wsLoc" name="location" maxlength="200" value="${esc(w.location || '')}"></div>
      <div><label class="f" for="wsSt">סטטוס</label><select id="wsSt" name="status">${Object.entries(WS_STATUS).map(([k, l]) => `<option value="${k}"${(w.status || 'draft') === k ? ' selected' : ''}>${l}</option>`).join('')}</select></div>
    </div>
    <label class="f" for="wsDesc">תיאור</label><textarea id="wsDesc" name="description" maxlength="4000" rows="4">${esc(w.description || '')}</textarea>
    <p class="small muted">טיוטה לא מוצגת למבקרים. סדנה שבוטלה מוצגת עם סימון "בוטלה" והרשמה אליה חסומה. אי אפשר להוריד את מספר המקומות מתחת למספר הנרשמים המאושרים.</p>
    <div id="wsMsg" hidden></div>
    <div class="row cloud-actions"><button class="btn gold" type="submit">${w.id ? 'שמירה' : 'יצירת סדנה'}</button>${w.id ? '<button class="btn sec" type="button" id="wsNew">סדנה חדשה</button>' : ''}</div></form>`;
  const wire = () => {
    const f = body.querySelector('#wsForm');
    f.querySelector('#wsNew')?.addEventListener('click', () => { f.outerHTML = wsForm(); wire(); });
    f.addEventListener('submit', async (e) => {
      e.preventDefault(); const msg = f.querySelector('#wsMsg'); setMsg(msg);
      const row = { title: f.elements.title.value.trim(), starts_at: fromLocalInput(f.elements.starts_at.value), duration_min: parseInt(f.elements.duration_min.value, 10), capacity: parseInt(f.elements.capacity.value, 10), location: f.elements.location.value.trim(), status: f.elements.status.value, description: f.elements.description.value };
      const errs = [];
      if (!row.title) errs.push(['title', 'נא להזין שם.']);
      if (!row.starts_at) errs.push(['starts_at', 'נא לבחור מועד.']);
      if (!(row.capacity >= 1 && row.capacity <= 50)) errs.push(['capacity', 'מספר מקומות בין 1 ל-50.']);
      if (!(row.duration_min >= 30 && row.duration_min <= 720)) errs.push(['duration_min', 'משך בין 30 ל-720 דקות.']);
      ['title', 'starts_at', 'capacity', 'duration_min'].forEach((k) => f.elements[k].removeAttribute('aria-invalid'));
      errs.forEach(([k]) => f.elements[k].setAttribute('aria-invalid', 'true'));
      if (errs.length) return setMsg(msg, 'bad', errs.map((x) => x[1]).join(' '));
      if (f.dataset.id && row.status === 'cancelled' && list.find((w) => w.id === f.dataset.id)?.status !== 'cancelled' && !confirm('לבטל את הסדנה? הנרשמים יראו שהסדנה בוטלה. כדאי לעדכן אותם גם בטלפון.')) return;
      await busy(f.querySelector('[type=submit]'), async () => {
        try { if (f.dataset.id) await api.patch('workshops', { id: `eq.${f.dataset.id}` }, row); else await api.insert('workshops', row); toast('נשמר'); await load(); }
        catch (err) { setMsg(msg, 'bad', api.heError(err)); }
      });
    });
  };
  body.addEventListener('click', async (e) => {
    const ed = e.target.closest('[data-wedit]');
    if (ed) { const w = list.find((x) => x.id === ed.dataset.wedit); body.querySelector('#wsForm').outerHTML = wsForm(w); wire(); body.querySelector('#wsT').focus(); window.scrollTo(0, body.offsetTop); return; }
    const at = e.target.closest('[data-watt]');
    if (at) {
      const box = body.querySelector('#mAtt'); box.innerHTML = loadingHTML();
      try {
        const w = list.find((x) => x.id === at.dataset.watt);
        const rows = await api.rpc('admin_workshop_attendees', { p_workshop: at.dataset.watt });
        const st = { confirmed: 'מאושר', waitlist: 'ממתין', cancelled: 'ביטל' };
        box.innerHTML = `<section class="panel" aria-labelledby="attH"><h2 id="attH" tabindex="-1">נרשמים: ${esc(w.title)}</h2>
          ${rows.length ? `<div class="tbl-wrap" tabindex="0" role="region" aria-label="טבלה — אפשר לגלול הצידה"><table class="tbl"><thead><tr><th scope="col">שם</th><th scope="col">אימייל</th><th scope="col">טלפון</th><th scope="col">סטטוס</th><th scope="col">נרשם</th></tr></thead><tbody>${rows.map((r) => `<tr><td>${esc(r.display_name || '—')}</td><td dir="ltr">${esc(r.email)}</td><td dir="ltr">${esc(r.phone || '—')}</td><td>${st[r.status] || esc(r.status)}</td><td>${fmtDateTime(r.created_at)}</td></tr>`).join('')}</tbody></table></div>
          <button class="btn sec sm" type="button" id="attCsv">הורדת CSV</button>` : '<p class="muted">אין נרשמים עדיין.</p>'}
          <p class="small muted">המידע האישי של הנרשמים מיועד לתיאום הסדנה בלבד.</p></section>`;
        box.querySelector('#attH').focus();
        box.querySelector('#attCsv')?.addEventListener('click', () => {
          // 1.5.29: מספר טלפון (‎+972…) נשאר כמו שהוא; נוסחה (= + - @, טאב, ירידת שורה בהתחלה) מנוטרלת
          const cell = (v) => { let s = String(v ?? ''); if (/^[=+\-@\t\r]/.test(s) && !/^\+?[\d\s()-]{6,}$/.test(s)) s = "'" + s; return `"${s.replace(/"/g, '""')}"`; };
          const csv = '﻿' + [['שם', 'אימייל', 'טלפון', 'סטטוס', 'נרשם'], ...rows.map((r) => [r.display_name, r.email, r.phone, st[r.status], r.created_at])].map((r) => r.map(cell).join(',')).join('\n');
          download(`attendees-${w.starts_at.slice(0, 10)}.csv`, csv, 'text/csv;charset=utf-8');
        });
      } catch (err) { box.innerHTML = errorHTML(api.heError(err)); }
    }
  }, { signal });
  load();
}

// ---------- דפי תוכן ----------
async function content(body, signal) {
  let list = [];
  const form = (p = {}) => `<form id="cpForm" class="panel cloud-form" novalidate data-slug="${esc(p.slug || '')}"><h2>${p.slug ? 'עריכת דף' : 'דף חדש'}</h2>
    <div class="fields"><div><label class="f" for="cpSlug">כתובת (אנגלית קטנה, מספרים ומקפים)</label><input id="cpSlug" name="slug" dir="ltr" maxlength="60" pattern="[a-z0-9][a-z0-9-]*" required value="${esc(p.slug || '')}"${p.slug ? ' readonly' : ''}></div>
    <div><label class="f" for="cpTitle">כותרת</label><input id="cpTitle" name="title" maxlength="120" required value="${esc(p.title || '')}"></div></div>
    <label class="f" for="cpBody">תוכן (טקסט פשוט; שורה ריקה = פסקה חדשה)</label><textarea id="cpBody" name="body" rows="8" maxlength="20000">${esc(p.body || '')}</textarea>
    <label class="check"><input type="checkbox" name="published"${p.published ? ' checked' : ''}> <span>מפורסם (גלוי לכולם בכתובת #/page/…)</span></label>
    <div id="cpMsg" hidden></div><div class="row cloud-actions"><button class="btn gold" type="submit">שמירה</button>${p.slug ? '<button class="btn sec" type="button" id="cpNew">דף חדש</button>' : ''}</div></form>`;
  const load = async () => {
    try {
      list = await api.select('content_pages', { order: 'slug.asc' }); if (signal.aborted) return;
      body.innerHTML = `${form()}<h2>דפים</h2>${list.length ? `<ul class="cloud-list">${list.map((p) => `<li class="cloud-item"><div><b>${esc(p.title)}</b> <span class="small muted" dir="ltr">#/page/${esc(p.slug)}</span> <span class="badge ${p.published ? 'ok' : ''}">${p.published ? 'מפורסם' : 'טיוטה'}</span></div><div><button class="btn sec sm" type="button" data-cedit="${esc(p.slug)}">עריכה</button> <button class="btn sec sm" type="button" data-cdel="${esc(p.slug)}">מחיקה</button></div></li>`).join('')}</ul>` : '<p class="muted">אין דפים.</p>'}`;
      wire();
    } catch (err) { if (!signal.aborted) body.innerHTML = errorHTML(api.heError(err)); }
  };
  const wire = () => {
    const f = body.querySelector('#cpForm');
    f.querySelector('#cpNew')?.addEventListener('click', () => { f.outerHTML = form(); wire(); });
    f.addEventListener('submit', async (e) => {
      e.preventDefault(); const msg = f.querySelector('#cpMsg'); setMsg(msg);
      const row = { slug: f.elements.slug.value.trim(), title: f.elements.title.value.trim(), body: f.elements.body.value, published: f.elements.published.checked };
      if (!/^[a-z0-9][a-z0-9-]{0,59}$/.test(row.slug)) { f.elements.slug.setAttribute('aria-invalid', 'true'); return setMsg(msg, 'bad', 'כתובת לא תקינה: אותיות אנגליות קטנות, מספרים ומקפים.'); }
      if (!row.title) { f.elements.title.setAttribute('aria-invalid', 'true'); return setMsg(msg, 'bad', 'נא להזין כותרת.'); }
      await busy(f.querySelector('[type=submit]'), async () => {
        try { if (f.dataset.slug) await api.patch('content_pages', { slug: `eq.${f.dataset.slug}` }, { title: row.title, body: row.body, published: row.published }); else await api.insert('content_pages', row); toast('נשמר'); await load(); }
        catch (err) { setMsg(msg, 'bad', err.status === 409 ? 'כבר קיים דף בכתובת הזו.' : api.heError(err)); }
      });
    });
  };
  body.addEventListener('click', async (e) => {
    const ed = e.target.closest('[data-cedit]'); if (ed) { body.querySelector('#cpForm').outerHTML = form(list.find((p) => p.slug === ed.dataset.cedit)); wire(); body.querySelector('#cpTitle').focus(); return; }
    const del = e.target.closest('[data-cdel]');
    if (del && confirm('למחוק את הדף?')) { try { await api.remove('content_pages', { slug: `eq.${del.dataset.cdel}` }); toast('נמחק'); load(); } catch (err) { toast(api.heError(err), 5000); } }
  }, { signal });
  load();
}

// ---------- קטלוג ----------
async function products(body, signal) {
  let list = [];
  const form = (p = {}) => `<form id="prForm" class="panel cloud-form" novalidate data-id="${esc(p.id || '')}"><h2>${p.id ? 'עריכת פריט' : 'פריט חדש בקטלוג'}</h2>
    <div class="alert info"><strong>אין מכירה באתר</strong>הקטלוג מוצג לעיון בלבד. מכירה ותשלום (ובפרט מכירת אלכוהול) חסומים במסד הנתונים עד אישור עסקי, משפטי ורגולטורי. אין להזין מחירים או מלאי.</div>
    <div class="fields"><div><label class="f" for="prT">שם</label><input id="prT" name="title" maxlength="120" required value="${esc(p.title || '')}"></div>
    <div><label class="f" for="prC">קטגוריה</label><input id="prC" name="category" maxlength="60" value="${esc(p.category || '')}"></div>
    <div><label class="f" for="prI">כתובת תמונה (https)</label><input id="prI" name="image_url" type="url" dir="ltr" maxlength="500" value="${esc(p.image_url || '')}"></div></div>
    <label class="f" for="prD">תיאור</label><textarea id="prD" name="description" rows="3" maxlength="2000">${esc(p.description || '')}</textarea>
    <label class="check"><input type="checkbox" name="published"${p.published ? ' checked' : ''}> <span>מוצג בעמוד "חנות בקרוב"</span></label>
    <div id="prMsg" hidden></div><div class="row cloud-actions"><button class="btn gold" type="submit">שמירה</button>${p.id ? '<button class="btn sec" type="button" id="prNew">פריט חדש</button>' : ''}</div></form>`;
  const load = async () => {
    try {
      list = await api.select('products', { order: 'created_at.desc' }); if (signal.aborted) return;
      body.innerHTML = `${form()}<h2>פריטים</h2>${list.length ? `<ul class="cloud-list">${list.map((p) => `<li class="cloud-item"><div><b>${esc(p.title)}</b> <span class="small muted">${esc(p.category)}</span> <span class="badge ${p.published ? 'ok' : ''}">${p.published ? 'מוצג' : 'מוסתר'}</span> <span class="badge">לא למכירה</span></div><div><button class="btn sec sm" type="button" data-pedit="${esc(p.id)}">עריכה</button> <button class="btn sec sm" type="button" data-pdel="${esc(p.id)}">מחיקה</button></div></li>`).join('')}</ul>` : '<p class="muted">הקטלוג ריק.</p>'}`;
      wire();
    } catch (err) { if (!signal.aborted) body.innerHTML = errorHTML(api.heError(err)); }
  };
  const wire = () => {
    const f = body.querySelector('#prForm');
    f.querySelector('#prNew')?.addEventListener('click', () => { f.outerHTML = form(); wire(); });
    f.addEventListener('submit', async (e) => {
      e.preventDefault(); const msg = f.querySelector('#prMsg'); setMsg(msg);
      const row = { title: f.elements.title.value.trim(), category: f.elements.category.value.trim(), image_url: f.elements.image_url.value.trim() || null, description: f.elements.description.value, published: f.elements.published.checked };
      if (!row.title) { f.elements.title.setAttribute('aria-invalid', 'true'); return setMsg(msg, 'bad', 'נא להזין שם.'); }
      if (row.image_url && !/^https:\/\//.test(row.image_url)) { f.elements.image_url.setAttribute('aria-invalid', 'true'); return setMsg(msg, 'bad', 'כתובת התמונה חייבת להתחיל ב-https://'); }
      await busy(f.querySelector('[type=submit]'), async () => {
        try { if (f.dataset.id) await api.patch('products', { id: `eq.${f.dataset.id}` }, row); else await api.insert('products', row); toast('נשמר'); await load(); }
        catch (err) { setMsg(msg, 'bad', api.heError(err)); }
      });
    });
  };
  body.addEventListener('click', async (e) => {
    const ed = e.target.closest('[data-pedit]'); if (ed) { body.querySelector('#prForm').outerHTML = form(list.find((p) => p.id === ed.dataset.pedit)); wire(); body.querySelector('#prT').focus(); return; }
    const del = e.target.closest('[data-pdel]');
    if (del && confirm('למחוק את הפריט?')) { try { await api.remove('products', { id: `eq.${del.dataset.pdel}` }); toast('נמחק'); load(); } catch (err) { toast(api.heError(err), 5000); } }
  }, { signal });
  load();
}
