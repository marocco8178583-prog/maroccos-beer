// עמוד צור קשר. הטופס פותח הודעת אימייל (mailto) — אין שרת שמקבל פניות, ולכן לא מוצג "ההודעה נשלחה".
import { SITE_CONTACT as C } from '../site-config.js';
import { esc, announce } from '../util.js';
import { contactButtonsHTML, mailHref, socialLinksHTML } from '../contact-ui.js';

const TOPICS = ['שאלה על הסדנאות', 'הרשמה לסדנה', 'שאלה על בישול בירה או סיידר', 'אחר'];
const MAX_MSG = 1500; // קישור mailto ארוך מדי לא נפתח בחלק מתוכנות האימייל
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_RE = /^[+\d][\d\s\-()]{6,}$/;

export function render() {
  return `<div class="page-hero ph-contact"><h1>צור קשר</h1>
    <p class="lead">יש לכם שאלה על בישול בירה או על הסדנאות שלנו? נשמח לשמוע מכם.</p></div>
  ${contactButtonsHTML()}
  ${socialLinksHTML()}
  <section class="panel contact-form-sec" aria-labelledby="cfH">
    <h2 id="cfH">טופס פנייה</h2>
    <p class="small muted">לחיצה על "פתיחת הודעת אימייל" פותחת את תוכנת האימייל שלכם עם הפנייה מוכנה. ההודעה נשלחת רק אחרי שלוחצים "שלח" שם.</p>
    <form id="contactForm" novalidate>
      <div class="cf-grid">
        <div><label class="f" for="cfName">שם <span aria-hidden="true">*</span></label><input id="cfName" name="name" autocomplete="name" required aria-required="true" maxlength="80"></div>
        <div><label class="f" for="cfEmail">אימייל</label><input id="cfEmail" name="email" type="email" dir="ltr" autocomplete="email" inputmode="email" maxlength="120"></div>
        <div><label class="f" for="cfPhone">טלפון</label><input id="cfPhone" name="phone" type="tel" dir="ltr" autocomplete="tel" inputmode="tel" maxlength="20"></div>
        <div><label class="f" for="cfTopic">נושא</label><select id="cfTopic" name="topic">${TOPICS.map((t) => `<option>${esc(t)}</option>`).join('')}</select></div>
      </div>
      <label class="f" for="cfMsg">הודעה <span aria-hidden="true">*</span></label>
      <textarea id="cfMsg" name="message" required aria-required="true" maxlength="${MAX_MSG}" rows="6" aria-describedby="cfCount"></textarea>
      <p class="small muted" id="cfCount">עד ${MAX_MSG} תווים</p>
      <div id="cfErr" class="alert bad" role="alert" hidden></div>
      <div class="row"><button class="btn gold" type="submit">פתיחת הודעת אימייל</button></div>
      <div id="cfDone" class="alert info" role="status" hidden></div>
    </form>
  </section>`;
}

export function buildMail({ name, email, phone, topic, message }) {
  const subject = `פנייה מהאתר: ${topic} — ${name}`;
  // שדות רשות ריקים לא נכנסים בכלל; השורה הריקה לפני ההודעה נשמרת
  const body = [`שם: ${name}`, email ? `אימייל: ${email}` : null, phone ? `טלפון: ${phone}` : null, `נושא: ${topic}`, '', message].filter((x) => x != null).join('\n');
  return mailHref({ subject, body });
}

export function validate(v) {
  const errs = [];
  if (!v.name) errs.push(['cfName', 'נא למלא שם.']);
  if (!v.message) errs.push(['cfMsg', 'נא לכתוב הודעה.']);
  if (v.email && !EMAIL_RE.test(v.email)) errs.push(['cfEmail', 'כתובת האימייל לא תקינה.']);
  if (v.phone && !PHONE_RE.test(v.phone)) errs.push(['cfPhone', 'מספר הטלפון לא תקין.']);
  return errs;
}

export function mount(root, _p, signal) {
  const f = root.querySelector('#contactForm'); if (!f) return;
  const msg = f.querySelector('#cfMsg'), count = f.querySelector('#cfCount');
  msg.addEventListener('input', () => { count.textContent = `${msg.value.length} / ${MAX_MSG} תווים`; }, { signal });
  f.addEventListener('submit', (e) => {
    e.preventDefault();
    const v = Object.fromEntries(['name', 'email', 'phone', 'topic', 'message'].map((k) => [k, (f.elements[k].value || '').trim()]));
    const err = f.querySelector('#cfErr'), done = f.querySelector('#cfDone');
    f.querySelectorAll('[aria-invalid]').forEach((x) => x.removeAttribute('aria-invalid'));
    const errs = validate(v);
    if (errs.length) {
      err.hidden = false; done.hidden = true;
      err.innerHTML = `<strong>יש לתקן את הטופס</strong><ul>${errs.map(([, m]) => `<li>${esc(m)}</li>`).join('')}</ul>`;
      errs.forEach(([id]) => f.querySelector('#' + id).setAttribute('aria-invalid', 'true'));
      f.querySelector('#' + errs[0][0]).focus();
      return;
    }
    err.hidden = true;
    const href = buildMail(v);
    done.hidden = false;
    done.innerHTML = `<strong>תוכנת האימייל אמורה להיפתח עכשיו</strong>ההודעה עדיין לא נשלחה — יש ללחוץ "שלח" בתוכנת האימייל. אם שום דבר לא נפתח, אפשר לכתוב ישירות אל <a href="mailto:${esc(C.email)}"><bdi dir="ltr">${esc(C.email)}</bdi></a> או בוואטסאפ.`;
    announce('נפתחת הודעת אימייל. ההודעה תישלח רק אחרי לחיצה על שלח בתוכנת האימייל.');
    window.location.href = href;
  }, { signal });
}
