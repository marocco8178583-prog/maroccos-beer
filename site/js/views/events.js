// סדנאות קרובות והרשמה (Supabase). בלי חיבור לשרת — העמוד הסטטי של 1.4 עם כפתורי קשר.
import { esc, toast, download } from '../util.js';
import * as api from '../backend/supa.js';
import { contactButtonsHTML } from '../contact-ui.js';
import { loadingHTML, errorHTML, fmtDateTime, busy } from './cloud-ui.js';
import { includedHTML, mountIncluded } from '../features/workshop-info.js';
import { workshopIcs, icsFileName } from '../features/next-workshop.js';

const staticPage = () => `<section class="public-page"><h1>סדנאות בירה</h1><p>רוצים ללמוד להכין בירה ביתית? בסדנה נלמד על חומרי גלם, בישול, תסיסה וביקבוק.</p>
  <p>מועדים ומספר מקומות יפורסמו כאן לאחר הגדרת מערכת הרשמה מאובטחת. בינתיים אפשר לפנות אלינו ישירות.</p>${contactButtonsHTML()}<a class="btn" href="#/workshop">למדריך הסדנה הדיגיטלי</a></section>${includedHTML()}`;

export function render() {
  if (!api.isConfigured()) return staticPage();
  return `<div class="page-hero"><h1>סדנאות קרובות</h1><p class="lead">בוחרים מועד ונרשמים. כשהסדנה מלאה אפשר להצטרף לרשימת ההמתנה, ומקום שמתפנה עובר אוטומטית לממתין הראשון.</p></div>
  <div id="evList">${loadingHTML('טוען סדנאות…')}</div>
  ${includedHTML()}
  <p class="small muted cloud-note">ההרשמה מגיל 18 בלבד. עדיין לא נשלח אימייל אישור אוטומטי: ההרשמה מופיעה באזור האישי. לשאלות: <a href="#/contact">צור קשר</a>.</p>`;
}

export async function mount(root, _p, signal) {
  mountIncluded(root, signal);
  const box = root.querySelector('#evList'); if (!box) return;
  let list = [];
  const load = async () => {
    try {
      // 1.5.29: רשימת הסדנאות והמקומות ציבוריות — נטענות בלי החיבור האישי, כדי שחיבור שפג לא יסתיר אותן
      const pub = { auth: false, signal };
      const ws = await api.select('workshops', { select: 'id,title,description,location,starts_at,duration_min,capacity,status', status: 'in.(published,cancelled)', starts_at: `gte.${new Date().toISOString()}`, order: 'starts_at.asc' }, pub);
      const [seats, mine] = await Promise.all([
        ws.length ? api.rpc('workshop_seats', { p_ids: ws.map((w) => w.id) }, pub) : [],
        api.isLoggedIn() ? api.select('workshop_bookings', { ...api.mine(), select: 'workshop_id,status', status: 'neq.cancelled' }).catch(() => []) : []
      ]);
      if (signal.aborted) return;
      list = ws;
      const S = Object.fromEntries((seats || []).map((s) => [s.workshop_id, s]));
      const M = Object.fromEntries((mine || []).map((b) => [b.workshop_id, b.status]));
      box.innerHTML = ws.length ? `<div class="cloud-cards">${ws.map((w) => card(w, S[w.id], M[w.id])).join('')}</div>`
        : `<div class="alert info"><strong>אין כרגע סדנאות פתוחות להרשמה</strong>מועדים חדשים יפורסמו כאן. אפשר גם <a href="#/contact">לפנות אלינו</a> לתיאום סדנה פרטית.</div>`;
    } catch (err) { if (!signal.aborted) box.innerHTML = errorHTML(api.heError(err)); }
  };
  await load();
  box.addEventListener('click', async (e) => {
    // 1.5.22: "הוסיפו ליומן" — קובץ יומן עם תזכורת יום לפני ושעתיים לפני
    const cal = e.target.closest('[data-ws-ics]');
    if (cal) { const w = list.find((x) => String(x.id) === cal.dataset.wsIcs); if (w) download(icsFileName(w), workshopIcs(w), 'text/calendar'); return; }
    const b = e.target.closest('[data-book],[data-unbook]'); if (!b) return;
    const id = b.dataset.book || b.dataset.unbook;
    if (b.dataset.unbook && !confirm('לבטל את ההרשמה?')) return;
    await busy(b, async () => {
      try {
        if (b.dataset.book) { const r = await api.rpc('book_workshop', { p_workshop: id }); toast(r.status === 'confirmed' ? 'נרשמתם! המקום שלכם שמור.' : 'הסדנה מלאה — נכנסתם לרשימת ההמתנה.', 5000); }
        else { await api.rpc('cancel_booking', { p_workshop: id }); toast('ההרשמה בוטלה'); }
      } catch (err) { toast(api.heError(err), 5000); }
    });
    load();
  }, { signal });
}

function card(w, s, mine) {
  const cancelled = w.status === 'cancelled';
  const avail = s ? s.available : null;
  const seatTxt = cancelled ? '<span class="badge bad">הסדנה בוטלה</span>'
    : avail === null ? '' : avail > 0 ? `<span class="badge ok">${avail} מקומות פנויים מתוך ${w.capacity}</span>` : `<span class="badge warn">מלא${s.waitlist ? ` · ${s.waitlist} ברשימת ההמתנה` : ''}</span>`;
  let action = '';
  if (!cancelled) {
    if (!api.isLoggedIn()) action = `<a class="btn gold" href="#/login?next=${encodeURIComponent('#/events')}">התחברות להרשמה</a>`;
    else if (mine === 'confirmed') action = `<span class="badge ok">אתם רשומים</span> <button class="btn sec sm" type="button" data-unbook="${esc(w.id)}">ביטול</button>`;
    else if (mine === 'waitlist') action = `<span class="badge warn">אתם ברשימת ההמתנה</span> <button class="btn sec sm" type="button" data-unbook="${esc(w.id)}">יציאה מהרשימה</button>`;
    else action = `<button class="btn gold" type="button" data-book="${esc(w.id)}">${avail === 0 ? 'הצטרפות לרשימת ההמתנה' : 'הרשמה'}</button>`;
    action += ` <button class="btn sec sm" type="button" data-ws-ics="${esc(w.id)}" aria-label="הוסיפו ליומן: ${esc(w.title)}">הוסיפו ליומן</button>`;
  }
  return `<article class="cloud-card${cancelled ? ' is-cancelled' : ''}"><h2>${esc(w.title)}</h2>
    <p class="small"><time datetime="${esc(w.starts_at)}">${fmtDateTime(w.starts_at)}</time> · כ-${Math.round(w.duration_min / 60 * 10) / 10} שעות${w.location ? ' · ' + esc(w.location) : ''}</p>
    ${w.description ? `<p class="cloud-desc">${esc(w.description)}</p>` : ''}
    <p>${seatTxt}</p><div class="row cloud-actions">${action}</div></article>`;
}
