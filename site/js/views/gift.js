// שובר מתנה לסדנה (#/gift, 1.8.0).
// המעניק ממלא פרטים ורואה תצוגה מקדימה. ההזמנה נשלחת לבעל העסק בוואטסאפ עם מספר שובר, והתשלום מתואם מולו —
// אין תשלום באתר. השובר המודפס בתוקף רק אחרי אישור ההזמנה, כך שבעל העסק בודק את המספר מול ההודעה שקיבל.
// מחיר, תוקף ומדיניות ביטול בכוונה לא מופיעים: הם נקבעים בשיחה עם בעל העסק.
import { esc, toast } from '../util.js';
import { SITE_CONTACT as C } from '../site-config.js';
import { waHref } from '../contact-ui.js';
import { WORKSHOP } from '../features/workshop-info.js';

const KEY = 'mb-gift-draft';
const MAX_MSG = 200;
export const OCCASIONS = {
  birthday: ['יום הולדת', '🎂'],
  holiday: ['חג', '🎉'],
  thanks: ['תודה', '🙏'],
  couple: ['לזוג', '❤️'],
  team: ['לצוות', '🤝'],
  just: ['סתם כי בא לי', '🍺']
};

// מספר שובר: MB-שנה+חודש-4 תווים (בלי 0/O/1/I שמתבלבלים)
const ABC = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export function voucherCode(now = new Date(), rnd = () => crypto.getRandomValues(new Uint32Array(1))[0]) {
  const ym = `${String(now.getFullYear()).slice(2)}${String(now.getMonth() + 1).padStart(2, '0')}`;
  return `MB-${ym}-${Array.from({ length: 4 }, () => ABC[rnd() % ABC.length]).join('')}`;
}

const blank = () => ({ code: voucherCode(), to: '', from: '', message: '', people: 2, occasion: 'birthday', at: new Date().toISOString() });
function load() { try { const d = JSON.parse(localStorage.getItem(KEY) || 'null'); return d && d.code ? { ...blank(), ...d } : blank(); } catch { return blank(); } }
function save(d) { try { localStorage.setItem(KEY, JSON.stringify(d)); } catch { /* מצב פרטי — התצוגה עובדת גם בלי שמירה */ } }
const clampPeople = (n) => Math.min(WORKSHOP.batchBottles, Math.max(1, Math.floor(Number(n)) || 1));

/** תוכן ההודעה לבעל העסק. */
export function orderText(d) {
  return [
    `שלום, אני רוצה להזמין שובר מתנה לסדנת בירה.`,
    `מספר שובר: ${d.code}`,
    `למי: ${d.to || '—'}`,
    `ממי: ${d.from || '—'}`,
    `משתתפים: ${d.people}`,
    `אירוע: ${OCCASIONS[d.occasion]?.[0] || '—'}`,
    d.message ? `ברכה: ${d.message}` : '',
    `אשמח לפרטים על המחיר והתשלום.`
  ].filter(Boolean).join('\n');
}

export function cardHTML(d) {
  const [occ, emoji] = OCCASIONS[d.occasion] || OCCASIONS.just;
  return `<article class="gift-card" aria-label="תצוגה מקדימה של השובר">
    <div class="gift-top"><img src="assets/photos/ui/logo-mug.jpg" alt="" width="64" height="64"><div><b class="gift-brand">${esc(C.businessName)}</b><small>סדנאות בירה וסיידר ביתי</small></div><span class="gift-emoji" aria-hidden="true">${emoji}</span></div>
    <h2 class="gift-title">שובר מתנה</h2>
    <p class="gift-sub">סדנת בירה ביתית${d.people > 1 ? ` ל-${d.people} משתתפים` : ' למשתתף אחד'} · ${esc(occ)}</p>
    <p class="gift-to"><span>ל:</span> <b>${esc(d.to) || '…'}</b></p>
    ${d.message ? `<p class="gift-msg">${esc(d.message)}</p>` : ''}
    <p class="gift-from"><span>מאת:</span> <b>${esc(d.from) || '…'}</b></p>
    <ul class="gift-facts"><li>${WORKSHOP.duration} של בישול, טעימות ולמידה</li><li>לוקחים הביתה את הבירה שבישלתם</li><li>מגיל ${WORKSHOP.minAge}</li></ul>
    <div class="gift-bottom">
      <div><small>מספר שובר</small><b class="gift-code" dir="ltr">${esc(d.code)}</b>
        <small>לתיאום מועד: <span dir="ltr">${esc(C.phoneDisplay)}</span> (גם בוואטסאפ)</small>
        <small class="gift-valid">השובר בתוקף לאחר אישור ההזמנה על ידי ${esc(C.businessName)}.</small></div>
      <img class="gift-qr" src="assets/qr/events.svg" alt="קוד QR לעמוד הסדנאות" width="84" height="84">
    </div></article>`;
}

export function render() {
  const d = load();
  return `<div class="no-print"><div class="page-hero"><h1>שובר מתנה 🎁</h1>
    <p class="lead">מתנה שזוכרים: סדנת בירה ביתית, עם בירה שלוקחים הביתה. ממלאים את הפרטים, שולחים לנו את ההזמנה בוואטסאפ, ואחרי האישור מדפיסים את השובר.</p></div></div>
  <div class="gift-wrap">
    <form id="giftForm" class="panel gift-form no-print" novalidate>
      <h2>פרטי השובר</h2>
      <label class="f" for="gTo">למי המתנה?</label><input id="gTo" name="to" maxlength="60" value="${esc(d.to)}" placeholder="למשל: דני" autocomplete="off">
      <label class="f" for="gFrom">ממי?</label><input id="gFrom" name="from" maxlength="60" value="${esc(d.from)}" placeholder="למשל: רוני ומיכל" autocomplete="off">
      <label class="f" for="gOcc">לאיזה אירוע?</label><select id="gOcc" name="occasion">${Object.entries(OCCASIONS).map(([k, [l, e]]) => `<option value="${k}"${k === d.occasion ? ' selected' : ''}>${e} ${l}</option>`).join('')}</select>
      <label class="f" for="gPeople">כמה משתתפים?</label><input id="gPeople" name="people" type="number" inputmode="numeric" min="1" max="${WORKSHOP.batchBottles}" value="${d.people}">
      <label class="f" for="gMsg">ברכה אישית (לא חובה)</label><textarea id="gMsg" name="message" maxlength="${MAX_MSG}" rows="3" aria-describedby="gMsgCount">${esc(d.message)}</textarea>
      <p class="small muted" id="gMsgCount">${d.message.length}/${MAX_MSG}</p>
      <div id="gMsgBox" hidden></div>
      <h3>איך ממשיכים</h3>
      <ol class="gift-steps"><li><b>שולחים לנו את ההזמנה</b> בוואטסאפ, עם מספר השובר. נחזור אליכם עם המחיר ואופן התשלום.</li><li><b>אחרי האישור</b> מדפיסים את השובר או שומרים אותו כ-PDF ושולחים.</li><li><b>מקבל המתנה</b> פונה אלינו ומתאם מועד.</li></ol>
      <div class="row cloud-actions"><a class="btn wa" id="gOrder" href="#" target="_blank" rel="noopener noreferrer">שליחת ההזמנה בוואטסאפ</a><button class="btn sec" type="button" data-print="">🖨️ הדפסה / PDF</button></div>
      <p class="small muted">בחלון ההדפסה אפשר לבחור "שמירה כ-PDF" ולשלוח את הקובץ. <button class="linkish" type="button" id="gNew">שובר חדש</button></p>
    </form>
    <div class="gift-preview"><p class="small muted no-print">תצוגה מקדימה</p><div id="gCard">${cardHTML(d)}</div></div>
  </div>`;
}

export function mount(root, _p, signal) {
  const f = root.querySelector('#giftForm'); if (!f) return;
  let d = load(); save(d);
  const order = root.querySelector('#gOrder');
  const paint = () => {
    root.querySelector('#gCard').innerHTML = cardHTML(d);
    root.querySelector('#gMsgCount').textContent = `${d.message.length}/${MAX_MSG}`;
    order.href = waHref(orderText(d));
  };
  paint();
  f.addEventListener('input', () => {
    d = { ...d, to: f.elements.to.value.trim(), from: f.elements.from.value.trim(), message: f.elements.message.value.slice(0, MAX_MSG), occasion: f.elements.occasion.value, people: clampPeople(f.elements.people.value) };
    save(d); paint();
  }, { signal });
  f.elements.people.addEventListener('change', () => { f.elements.people.value = d.people; }, { signal });
  order.addEventListener('click', (e) => {
    const box = root.querySelector('#gMsgBox');
    if (!d.to || !d.from) {
      e.preventDefault();
      box.className = 'alert warn'; box.setAttribute('role', 'alert'); box.textContent = 'נא למלא למי המתנה וממי, כדי שנדע מה לכתוב על השובר.'; box.hidden = false;
      (d.to ? f.elements.from : f.elements.to).focus();
      return;
    }
    box.hidden = true;
    toast(`ההזמנה נפתחה בוואטסאפ. שמרו את מספר השובר: ${d.code}`, 6000);
  }, { signal });
  root.querySelector('#gNew').addEventListener('click', () => {
    if (!confirm('להתחיל שובר חדש? הפרטים שמילאתם יימחקו ויתקבל מספר שובר חדש.')) return;
    d = blank(); save(d);
    f.elements.to.value = ''; f.elements.from.value = ''; f.elements.message.value = ''; f.elements.people.value = d.people; f.elements.occasion.value = d.occasion;
    paint(); toast('נוצר שובר חדש');
  }, { signal });
}
