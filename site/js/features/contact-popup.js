// הודעת "צור קשר" קופצת (1.5.3): 20 שניות אחרי הכניסה לאתר או לאפליקציה, פעם אחת בכל ביקור.
// לא מוצגת בעמודי צור קשר, חשבון, התחברות וניהול, במצב מדריך ובמצב הצגה — מחכה לעמוד מתאים.
import { SITE_CONTACT as C, WHATSAPP_MESSAGE } from '../site-config.js';
import { telHref, waHref, icon } from '../contact-ui.js';
import { esc } from '../util.js';

export const POPUP_DELAY_MS = 20000;
const KEY = 'mb-contact-popup-shown';
const SKIP = /^#\/(contact|login|signup|forgot-password|reset-password|account|manage|journal|admin)\b/;

const seen = () => { try { return sessionStorage.getItem(KEY) === '1'; } catch { return false; } };
const markSeen = () => { try { sessionStorage.setItem(KEY, '1'); } catch { /* */ } };

export function canShowNow(doc = document, hash = location.hash) {
  if (SKIP.test(hash || '')) return false;
  if (doc.body.classList.contains('present')) return false;
  if (doc.querySelector('dialog[open]')) return false;
  return true;
}

export function popupHTML() {
  return `<div class="cp-card">
  <button type="button" class="cp-close" aria-label="סגירה">×</button>
  <h2 id="cpTitle">רוצים לשמוע על הסדנה הבאה?</h2>
  <p id="cpDesc">${esc(C.businessName)} — סדנאות בישול בירה וסיידר. נשמח לענות על כל שאלה.</p>
  <div class="cp-actions">
    <a class="btn wa" href="${waHref(WHATSAPP_MESSAGE)}" target="_blank" rel="noopener noreferrer" data-cp-go>${icon('chat')}<span>WhatsApp</span></a>
    <a class="btn gold" href="${telHref()}" data-cp-go>${icon('phone')}<span>התקשרו</span></a>
    <a class="btn sec" href="#/contact" data-cp-go>לעמוד צור קשר</a>
  </div></div>`;
}

export function showPopup(doc = document) {
  if (doc.getElementById('contactPopup')) return null;
  const el = doc.createElement('div');
  el.id = 'contactPopup'; el.className = 'contact-popup no-print';
  el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'false');
  el.setAttribute('aria-labelledby', 'cpTitle'); el.setAttribute('aria-describedby', 'cpDesc');
  el.innerHTML = popupHTML();
  const win = doc.defaultView || window;
  // פוקוס: נכנס לחלון רק אם המשתמש לא באמצע הקלדה, וחוזר למקום הקודם בסגירה
  const prev = doc.activeElement;
  const typing = prev && prev !== doc.body && /^(INPUT|TEXTAREA|SELECT)$/.test(prev.tagName);
  const close = () => {
    const hadFocus = el.contains(doc.activeElement);
    el.remove(); doc.removeEventListener('keydown', onKey); win.removeEventListener('hashchange', onRoute); doc.body.classList.remove('cp-open');
    if (hadFocus && prev && prev.isConnected && typeof prev.focus === 'function') { try { prev.focus(); } catch { /* */ } }
  };
  const onKey = (e) => { if (e.key === 'Escape') close(); };
  // מעבר לעמוד שבו לא מציגים את ההודעה (צור קשר, חשבון וכו׳) סוגר אותה
  const onRoute = () => { if (!canShowNow(doc)) close(); };
  el.querySelector('.cp-close').addEventListener('click', close);
  el.querySelectorAll('[data-cp-go]').forEach((a) => a.addEventListener('click', () => setTimeout(close, 0)));
  doc.addEventListener('keydown', onKey);
  win.addEventListener('hashchange', onRoute);
  doc.body.appendChild(el); doc.body.classList.add('cp-open');
  if (!typing) { try { el.querySelector('.cp-close').focus({ preventScroll: true }); } catch { /* */ } }
  markSeen();
  return el;
}

export function initContactPopup({ doc = document, win = window, delay = POPUP_DELAY_MS } = {}) {
  if (seen()) return;
  win.setTimeout(() => {
    if (seen()) return;
    if (canShowNow(doc)) { showPopup(doc); return; }
    // העמוד הנוכחי לא מתאים: מציגים במעבר הבא לעמוד מתאים
    const onHash = () => {
      if (seen()) { win.removeEventListener('hashchange', onHash); return; }
      if (canShowNow(doc)) { win.removeEventListener('hashchange', onHash); win.setTimeout(() => { if (!seen() && canShowNow(doc)) showPopup(doc); }, 600); }
    };
    win.addEventListener('hashchange', onHash);
  }, delay);
}
