// האזור האישי: פרטים, ההרשמות שלי, סיסמה, ייצוא הנתונים, מחיקת חשבון, התנתקות
import { esc, download, toast } from '../util.js';
import * as api from '../backend/supa.js';
import { notConfiguredHTML, loginNeededHTML, loadingHTML, errorHTML, fmtDateTime, setMsg, busy } from './cloud-ui.js';

const STATUS = { confirmed: ['ok', 'מקום מאושר'], waitlist: ['warn', 'ברשימת המתנה'], cancelled: ['', 'בוטל'] };
const PHONE_RE = /^\+?[0-9][0-9 ()-]{6,19}$/;

export function render() {
  if (!api.isConfigured()) return `<div class="page-hero"><h1>האזור האישי</h1></div>${notConfiguredHTML('האזור האישי')}<p><a class="btn" href="#/journal">ליומן הבישול המקומי</a></p>`;
  if (!api.isLoggedIn()) return `<div class="page-hero"><h1>האזור האישי</h1></div>${loginNeededHTML('#/account', 'כדי לראות את ההרשמות והיומן שלכם')}`;
  return `<div class="page-hero"><h1>האזור האישי</h1><p class="lead" id="acHello" aria-live="polite">טוען…</p></div><div id="acBody">${loadingHTML()}</div>`;
}

export async function mount(root, _p, signal) {
  const body = root.querySelector('#acBody'); if (!body) return;
  try {
    const user = api.currentUser() || await api.refreshUser();
    if (!user) { body.innerHTML = loginNeededHTML('#/account'); return; }
    const [profile, admin] = await Promise.all([api.ensureProfile(), api.isAdmin().catch(() => false)]);
    if (signal.aborted) return;
    root.querySelector('#acHello').textContent = `שלום, ${profile?.display_name || user.email}`;
    body.innerHTML = `
    ${admin ? `<div class="alert info"><strong>חשבון מנהל</strong><a class="btn sm" href="#/manage">לממשק הניהול</a></div>` : ''}
    <section class="panel" aria-labelledby="acBkH"><h2 id="acBkH">ההרשמות שלי לסדנאות</h2><div id="acBookings">${loadingHTML()}</div>
      <p class="small muted">אין עדיין שליחת אימייל אישור אוטומטית. ההרשמה תקפה כשהיא מופיעה כאן כ"מקום מאושר".</p>
      <a class="btn sec sm" href="#/events">לכל הסדנאות</a></section>
    <section class="panel" aria-labelledby="acPrH"><h2 id="acPrH">הפרטים שלי</h2>
      <form id="acProfile" novalidate>
        <label class="f" for="acName">שם להצגה</label><input id="acName" name="display_name" maxlength="80" required value="${esc(profile?.display_name || '')}">
        <label class="f" for="acPhone">טלפון (לא חובה, לתיאום הסדנה)</label><input id="acPhone" name="phone" type="tel" dir="ltr" autocomplete="tel" maxlength="20" value="${esc(profile?.phone || '')}">
        <p class="small muted">אימייל: <span dir="ltr">${esc(user.email || '')}</span></p>
        <div id="acPrMsg" hidden></div>
        <div class="row cloud-actions"><button class="btn gold" type="submit">שמירה</button></div>
      </form></section>
    <section class="panel" aria-labelledby="acPwH"><h2 id="acPwH">שינוי סיסמה</h2>
      <form id="acPw" novalidate>
        <label class="f" for="acPw1">סיסמה חדשה</label><input id="acPw1" name="password" type="password" dir="ltr" autocomplete="new-password" minlength="8" required>
        <div id="acPwMsg" hidden></div>
        <div class="row cloud-actions"><button class="btn sec" type="submit">עדכון סיסמה</button></div>
      </form></section>
    <section class="panel" aria-labelledby="acDataH"><h2 id="acDataH">הנתונים שלי</h2>
      <p class="small">אפשר להוריד את כל המידע שנשמר עליכם בשרת (פרטים, הרשמות, יומן בישול) כקובץ JSON.</p>
      <div class="row cloud-actions"><button class="btn sec" type="button" id="acExport">הורדת הנתונים שלי</button><button class="btn sec" type="button" id="acLogout">התנתקות</button></div>
    </section>
    <section class="panel danger-zone" aria-labelledby="acDelH"><h2 id="acDelH">מחיקת החשבון</h2>
      <p class="small">המחיקה סופית: הפרטים, ההרשמות לסדנאות ויומן הבישול בענן יימחקו. מקום מאושר בסדנה ישוחרר. הנתונים המקומיים במכשיר הזה לא נמחקים.</p>
      <label class="f" for="acDelTxt">כדי לאשר, הקלידו: מחיקה</label><input id="acDelTxt" autocomplete="off">
      <div id="acDelMsg" hidden></div>
      <div class="row cloud-actions"><button class="btn danger" type="button" id="acDel">מחיקת החשבון לצמיתות</button></div>
    </section>`;
    loadBookings(root, signal);
    wire(root, signal, user);
  } catch (err) { if (!signal.aborted) body.innerHTML = err.code === 'session_expired' ? `<div class="alert warn">${api.heError(err)}</div>${loginNeededHTML('#/account')}` : errorHTML(api.heError(err)); }
}

async function loadBookings(root, signal) {
  const box = root.querySelector('#acBookings');
  try {
    const bks = await api.select('workshop_bookings', { ...api.mine(), select: 'id,workshop_id,status,created_at', status: 'neq.cancelled', order: 'created_at.desc' });
    const ws = bks.length ? await api.select('workshops', { select: 'id,title,starts_at,status,location', id: `in.(${bks.map((b) => b.workshop_id).join(',')})` }) : [];
    if (signal.aborted) return;
    const byId = Object.fromEntries(ws.map((w) => [w.id, w]));
    box.innerHTML = bks.length ? `<ul class="cloud-list">${bks.map((b) => { const w = byId[b.workshop_id] || {}; const [cls, label] = STATUS[b.status] || ['', b.status];
      const past = w.starts_at && new Date(w.starts_at) < new Date();
      return `<li class="cloud-item"><div><b>${esc(w.title || 'סדנה')}</b><div class="small">${fmtDateTime(w.starts_at)}${w.location ? ' · ' + esc(w.location) : ''}</div>
        <span class="badge ${cls}">${label}</span>${w.status === 'cancelled' ? ' <span class="badge bad">הסדנה בוטלה</span>' : ''}</div>
        ${!past && w.status === 'published' ? `<button class="btn sec sm" type="button" data-cancel="${esc(b.workshop_id)}">ביטול ההרשמה</button>` : ''}</li>`; }).join('')}</ul>`
      : '<p class="muted">עוד לא נרשמתם לסדנה.</p>';
  } catch (err) { if (!signal.aborted) box.innerHTML = errorHTML(api.heError(err)); }
}

function wire(root, signal, user) {
  root.addEventListener('click', async (e) => {
    const c = e.target.closest('[data-cancel]');
    if (c && confirm('לבטל את ההרשמה לסדנה?')) {
      await busy(c, async () => { try { const r = await api.rpc('cancel_booking', { p_workshop: c.dataset.cancel }); toast('ההרשמה בוטלה' + (r && r.promoted ? '. המקום עבר לממתין הבא.' : '')); loadBookings(root, signal); } catch (err) { toast(api.heError(err), 5000); } });
    }
  }, { signal });

  const pf = root.querySelector('#acProfile');
  pf.addEventListener('submit', async (e) => {
    e.preventDefault(); const msg = pf.querySelector('#acPrMsg'); setMsg(msg);
    const display_name = pf.elements.display_name.value.trim(), phone = pf.elements.phone.value.trim();
    const mark = (el, bad) => (bad ? el.setAttribute('aria-invalid', 'true') : el.removeAttribute('aria-invalid'));
    mark(pf.elements.display_name, !display_name); mark(pf.elements.phone, !!phone && !PHONE_RE.test(phone));
    if (!display_name) return setMsg(msg, 'bad', 'נא להזין שם.');
    if (phone && !PHONE_RE.test(phone)) return setMsg(msg, 'bad', 'מספר הטלפון לא תקין.');
    await busy(pf.querySelector('[type=submit]'), async () => {
      try { await api.patch('profiles', { id: `eq.${user.id}` }, { display_name, phone: phone || null }); setMsg(msg, 'ok', 'נשמר.'); root.querySelector('#acHello').textContent = `שלום, ${display_name}`; }
      catch (err) { setMsg(msg, 'bad', api.heError(err)); }
    });
  }, { signal });

  const pw = root.querySelector('#acPw');
  pw.addEventListener('submit', async (e) => {
    e.preventDefault(); const msg = pw.querySelector('#acPwMsg'); const v = pw.elements.password.value;
    if (v.length < 8) { pw.elements.password.setAttribute('aria-invalid', 'true'); return setMsg(msg, 'bad', 'לפחות 8 תווים.'); }
    pw.elements.password.removeAttribute('aria-invalid');
    await busy(pw.querySelector('[type=submit]'), async () => { try { await api.updatePassword(v); pw.reset(); setMsg(msg, 'ok', 'הסיסמה עודכנה.'); } catch (err) { setMsg(msg, 'bad', api.heError(err)); } });
  }, { signal });

  root.querySelector('#acExport').addEventListener('click', async (e) => {
    await busy(e.currentTarget, async () => {
      try {
        const [profile, bookings, brew_logs] = await Promise.all([api.select('profiles', { id: `eq.${user.id}` }), api.select('workshop_bookings', { ...api.mine(), order: 'created_at.desc' }), api.select('brew_logs', { ...api.mine(), order: 'created_at.desc' })]);
        download(`maroccos-beer-my-data-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify({ app: "Marocco's Beer", exportedAt: new Date().toISOString(), email: user.email, profile: profile[0] || null, bookings, brew_logs }, null, 2));
      } catch (err) { toast(api.heError(err), 5000); }
    });
  }, { signal });

  root.querySelector('#acLogout').addEventListener('click', async () => { await api.signOut(); toast('התנתקתם'); location.hash = '#/'; }, { signal });

  root.querySelector('#acDel').addEventListener('click', async (e) => {
    const msg = root.querySelector('#acDelMsg');
    if (root.querySelector('#acDelTxt').value.trim() !== 'מחיקה') return setMsg(msg, 'bad', 'כדי לאשר יש להקליד: מחיקה');
    if (!confirm('למחוק את החשבון לצמיתות? אי אפשר לבטל את הפעולה.')) return;
    await busy(e.currentTarget, async () => {
      try { await api.rpc('delete_my_account'); await api.signOut().catch(() => {}); toast('החשבון נמחק', 5000); location.hash = '#/'; }
      catch (err) { setMsg(msg, 'bad', api.heError(err)); }
    });
  }, { signal });
}
