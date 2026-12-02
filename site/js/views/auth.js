// התחברות, הרשמה, שכחתי סיסמה, איפוס סיסמה (Supabase Auth)
import { esc } from '../util.js';
import * as api from '../backend/supa.js';
import { notConfiguredHTML, safeNext, setMsg, busy, routeQuery } from './cloud-ui.js';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MIN_PW = 8;
const nextQS = () => { const n = routeQuery().get('next'); return n ? `?next=${encodeURIComponent(safeNext())}` : ''; };

function invalid(f, name, on) { const el = f.elements[name]; if (el) { if (on) el.setAttribute('aria-invalid', 'true'); else el.removeAttribute('aria-invalid'); } }
function check(f, rules) {
  const errs = [];
  for (const [name, ok, msg] of rules) { invalid(f, name, !ok); if (!ok) errs.push(msg); }
  if (errs.length) { const first = rules.find(([, ok]) => !ok); f.elements[first[0]]?.focus(); }
  return errs;
}

// ---------- התחברות ----------
export function login() {
  if (!api.isConfigured()) return `<div class="page-hero"><h1>התחברות</h1></div>${notConfiguredHTML('החשבון האישי')}`;
  if (api.isLoggedIn()) return `<div class="page-hero"><h1>התחברות</h1></div><div id="liMsg" hidden></div><div class="alert ok"><strong>כבר מחוברים</strong><a href="#/account">לאזור האישי</a></div>`;
  return `<div class="page-hero"><h1>התחברות</h1><p class="lead">התחברו כדי להירשם לסדנאות ולשמור את יומן הבישול בענן.</p></div>
  <section class="panel auth-panel">
    <form id="loginForm" novalidate>
      <label class="f" for="liEmail">אימייל</label><input id="liEmail" name="email" type="email" dir="ltr" autocomplete="email" inputmode="email" required>
      <label class="f" for="liPw">סיסמה</label><input id="liPw" name="password" type="password" dir="ltr" autocomplete="current-password" required>
      <div id="liMsg" hidden></div>
      <div class="row cloud-actions"><button class="btn gold" type="submit">התחברות</button><button class="btn sec" type="button" id="liResend" hidden>שליחת אימייל אימות מחדש</button></div>
    </form>
    <p class="small"><a href="#/forgot-password">שכחתי סיסמה</a> · אין לכם חשבון? <a href="#/signup${nextQS()}">הרשמה</a></p>
  </section>`;
}
export function mountLogin(root, _p, signal) {
  // הודעה מקישור אימייל שנכשל (פג תוקף וכו')
  let flash = null; try { flash = sessionStorage.getItem('mb-auth-flash'); sessionStorage.removeItem('mb-auth-flash'); } catch { /* */ }
  if (flash) setMsg(root.querySelector('#liMsg'), 'bad', flash);
  const f = root.querySelector('#loginForm'); if (!f) return;
  const msg = f.querySelector('#liMsg'), resend = f.querySelector('#liResend');
  f.addEventListener('submit', async (e) => {
    e.preventDefault(); setMsg(msg); resend.hidden = true;
    const email = f.elements.email.value.trim(), password = f.elements.password.value;
    const errs = check(f, [['email', EMAIL_RE.test(email), 'כתובת אימייל לא תקינה.'], ['password', !!password, 'נא להזין סיסמה.']]);
    if (errs.length) return setMsg(msg, 'bad', errs.join(' '));
    await busy(f.querySelector('[type=submit]'), async () => {
      try { await api.signIn({ email, password }); await api.ensureProfile().catch(() => {}); location.hash = safeNext(); }
      catch (err) { setMsg(msg, 'bad', api.heError(err)); if (/confirm/i.test(err.code + err.message)) resend.hidden = false; }
    });
  }, { signal });
  resend.addEventListener('click', async () => {
    const email = f.elements.email.value.trim(); if (!EMAIL_RE.test(email)) return setMsg(msg, 'bad', 'נא להזין את כתובת האימייל.');
    await busy(resend, async () => { try { await api.resendConfirmation(email); setMsg(msg, 'info', 'אם החשבון קיים ועוד לא אומת, נשלח אליו קישור אימות חדש.'); } catch (err) { setMsg(msg, 'bad', api.heError(err)); } });
  }, { signal });
}

// ---------- הרשמה ----------
export function signup() {
  if (!api.isConfigured()) return `<div class="page-hero"><h1>יצירת חשבון</h1></div>${notConfiguredHTML('יצירת חשבון')}`;
  return `<div class="page-hero"><h1>יצירת חשבון</h1><p class="lead">חשבון מאפשר הרשמה לסדנאות ויומן בישול בענן. אנחנו שומרים רק שם, אימייל וטלפון אם תבחרו להוסיף.</p></div>
  <section class="panel auth-panel">
    <form id="signupForm" novalidate>
      <label class="f" for="suName">שם להצגה</label><input id="suName" name="name" autocomplete="name" maxlength="80" required>
      <label class="f" for="suEmail">אימייל</label><input id="suEmail" name="email" type="email" dir="ltr" autocomplete="email" inputmode="email" required>
      <label class="f" for="suPw">סיסמה</label><input id="suPw" name="password" type="password" dir="ltr" autocomplete="new-password" minlength="${MIN_PW}" required aria-describedby="suPwHelp">
      <p class="small muted" id="suPwHelp">לפחות ${MIN_PW} תווים.</p>
      <label class="f" for="suPw2">אימות סיסמה</label><input id="suPw2" name="password2" type="password" dir="ltr" autocomplete="new-password" required>
      <label class="check"><input type="checkbox" name="adult" required> <span>אני בן/בת 18 ומעלה (בסדנאות יש טעימות אלכוהול)</span></label>
      <label class="check"><input type="checkbox" name="consent" required> <span>קראתי את <a href="#/privacy" target="_blank" rel="noopener">מדיניות הפרטיות</a> ואת <a href="#/terms" target="_blank" rel="noopener">תנאי השימוש</a> ומסכים/ה להם</span></label>
      <div id="suMsg" hidden></div>
      <div class="row cloud-actions"><button class="btn gold" type="submit">יצירת חשבון</button></div>
    </form>
    <div id="suDone" hidden></div>
    <p class="small">כבר יש לכם חשבון? <a href="#/login${nextQS()}">התחברות</a></p>
  </section>`;
}
export function mountSignup(root, _p, signal) {
  const f = root.querySelector('#signupForm'); if (!f) return;
  const msg = f.querySelector('#suMsg'), done = root.querySelector('#suDone');
  f.addEventListener('submit', async (e) => {
    e.preventDefault(); setMsg(msg);
    const v = { name: f.elements.name.value.trim(), email: f.elements.email.value.trim(), pw: f.elements.password.value, pw2: f.elements.password2.value };
    const errs = check(f, [
      ['name', v.name.length >= 1 && v.name.length <= 80, 'נא להזין שם.'],
      ['email', EMAIL_RE.test(v.email), 'כתובת אימייל לא תקינה.'],
      ['password', v.pw.length >= MIN_PW, `הסיסמה צריכה לפחות ${MIN_PW} תווים.`],
      ['password2', v.pw === v.pw2 && !!v.pw2, 'הסיסמאות לא זהות.'],
      ['adult', f.elements.adult.checked, 'ההרשמה מגיל 18 בלבד.'],
      ['consent', f.elements.consent.checked, 'יש לאשר את מדיניות הפרטיות ותנאי השימוש.']
    ]);
    if (errs.length) return setMsg(msg, 'bad', errs.join(' '));
    await busy(f.querySelector('[type=submit]'), async () => {
      try {
        const r = await api.signUp({ email: v.email, password: v.pw, displayName: v.name });
        if (r.confirmed) { await api.ensureProfile().catch(() => {}); location.hash = safeNext(); return; }
        f.hidden = true;
        done.innerHTML = `<div class="alert ok" role="status"><strong>כמעט סיימנו</strong>שלחנו קישור אימות אל <b dir="ltr">${esc(v.email)}</b>. לחצו עליו כדי להפעיל את החשבון, ואז התחברו. לא הגיע? בדקו בתיקיית הספאם.</div>
          <div class="row cloud-actions"><button class="btn sec" type="button" id="suResend">שליחה מחדש</button><a class="btn" href="#/login${nextQS()}">להתחברות</a></div><div id="suResendMsg" hidden></div>`;
        done.hidden = false;
        done.querySelector('#suResend').addEventListener('click', async (ev) => {
          await busy(ev.currentTarget, async () => { try { await api.resendConfirmation(v.email); setMsg(done.querySelector('#suResendMsg'), 'info', 'נשלח קישור חדש.'); } catch (err) { setMsg(done.querySelector('#suResendMsg'), 'bad', api.heError(err)); } });
        }, { signal });
      } catch (err) { setMsg(msg, 'bad', api.heError(err)); }
    });
  }, { signal });
}

// ---------- שכחתי סיסמה ----------
export function forgot() {
  if (!api.isConfigured()) return `<div class="page-hero"><h1>שחזור סיסמה</h1></div>${notConfiguredHTML('שחזור סיסמה')}`;
  return `<div class="page-hero"><h1>שחזור סיסמה</h1><p class="lead">נשלח אליכם קישור לבחירת סיסמה חדשה.</p></div>
  <section class="panel auth-panel"><form id="forgotForm" novalidate>
    <label class="f" for="fpEmail">אימייל</label><input id="fpEmail" name="email" type="email" dir="ltr" autocomplete="email" inputmode="email" required>
    <div id="fpMsg" hidden></div>
    <div class="row cloud-actions"><button class="btn gold" type="submit">שליחת קישור</button></div>
  </form><p class="small"><a href="#/login">חזרה להתחברות</a></p></section>`;
}
export function mountForgot(root, _p, signal) {
  const f = root.querySelector('#forgotForm'); if (!f) return;
  const msg = f.querySelector('#fpMsg');
  f.addEventListener('submit', async (e) => {
    e.preventDefault(); setMsg(msg);
    const email = f.elements.email.value.trim();
    if (check(f, [['email', EMAIL_RE.test(email), 'x']]).length) return setMsg(msg, 'bad', 'כתובת אימייל לא תקינה.');
    await busy(f.querySelector('[type=submit]'), async () => {
      // אותה הודעה גם כשהאימייל לא רשום — כדי לא לחשוף מי רשום באתר
      try { await api.requestPasswordReset(email); setMsg(msg, 'ok', 'אם קיים חשבון עם הכתובת הזו, נשלח אליה קישור לאיפוס הסיסמה. הקישור תקף לזמן מוגבל.'); }
      catch (err) { setMsg(msg, 'bad', api.heError(err)); }
    });
  }, { signal });
}

// ---------- איפוס סיסמה (אחרי לחיצה על הקישור באימייל) ----------
export function reset() {
  if (!api.isConfigured()) return `<div class="page-hero"><h1>סיסמה חדשה</h1></div>${notConfiguredHTML('איפוס סיסמה')}`;
  if (!api.isLoggedIn()) return `<div class="page-hero"><h1>סיסמה חדשה</h1></div><div class="alert warn"><strong>הקישור לא פעיל</strong>פתחו את הקישור מהאימייל שוב, או <a href="#/forgot-password">בקשו קישור חדש</a>.</div>`;
  return `<div class="page-hero"><h1>סיסמה חדשה</h1></div>
  <section class="panel auth-panel"><form id="resetForm" novalidate>
    <label class="f" for="rpPw">סיסמה חדשה</label><input id="rpPw" name="password" type="password" dir="ltr" autocomplete="new-password" minlength="${MIN_PW}" required>
    <label class="f" for="rpPw2">אימות סיסמה</label><input id="rpPw2" name="password2" type="password" dir="ltr" autocomplete="new-password" required>
    <div id="rpMsg" hidden></div>
    <div class="row cloud-actions"><button class="btn gold" type="submit">שמירת סיסמה</button></div>
  </form></section>`;
}
export function mountReset(root, _p, signal) {
  const f = root.querySelector('#resetForm'); if (!f) return;
  const msg = f.querySelector('#rpMsg');
  f.addEventListener('submit', async (e) => {
    e.preventDefault(); setMsg(msg);
    const pw = f.elements.password.value, pw2 = f.elements.password2.value;
    const errs = check(f, [['password', pw.length >= MIN_PW, `לפחות ${MIN_PW} תווים.`], ['password2', pw === pw2, 'הסיסמאות לא זהות.']]);
    if (errs.length) return setMsg(msg, 'bad', errs.join(' '));
    await busy(f.querySelector('[type=submit]'), async () => {
      try { await api.updatePassword(pw); f.reset(); setMsg(msg, 'ok', 'הסיסמה עודכנה.'); setTimeout(() => { location.hash = '#/account'; }, 900); }
      catch (err) { setMsg(msg, 'bad', api.heError(err)); }
    });
  }, { signal });
}
