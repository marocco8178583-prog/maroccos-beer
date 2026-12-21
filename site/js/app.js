// נקודת כניסה: ניתוב, טעינת נתונים, שמירת מצב, PWA
import { load, get, update, recoveredCorruptKey, unsavedCorruptData, releaseCorrupt, flush } from './store.js';
import { loadData } from './data.js';
import { $, $$, esc, toast, download } from './util.js';
import { startTicker } from './timers.js';
import { interceptOriginalLinks } from './features/offline-original.js';
import { notifyDue } from './features/reminders.js';
import * as home from './views/home.js';
import * as workshop from './views/workshop.js';
import * as recipes from './views/recipes.js';
import * as equipment from './views/equipment.js';
import * as tools from './views/tools.js';
import * as admin from './views/admin.js';
import * as ingredients from './views/ingredients.js';
import * as contact from './views/contact.js';
import * as about from './views/about.js';
import * as publicViews from './views/public.js';
import { mountContactChrome } from './contact-ui.js';
import { initContactPopup } from './features/contact-popup.js';
import * as auth from './views/auth.js';
import * as account from './views/account.js';
import * as events from './views/events.js';
import * as journal from './views/journal.js';
import * as manage from './views/manage.js';
import * as legal from './views/legal.js';
import * as mybeer from './views/mybeer.js';
import * as qr from './views/qr.js';
import * as gift from './views/gift.js';
import * as mylabel from './views/mylabel.js';
import { faqPage } from './features/workshop-info.js';
import * as api from './backend/supa.js';

const ROUTES = {
  '': { nav: 'home', title: 'בית', render: home.home, mount: home.mount },
  workshop: { nav: 'workshop', title: 'סדנה', render: workshop.render, mount: workshop.mount },
  // 1.6.0: עמוד אישי למשתתף אחרי הסדנה
  'my-label': { nav: 'mybeer', title: 'התווית שלי', render: mylabel.render, mount: mylabel.mount },
  'my-beer': { nav: 'mybeer', title: 'הבירה שלי', render: mybeer.render, mount: mybeer.mount },
  recipes: { nav: 'recipes', title: 'מתכונים', render: recipes.list, mount: recipes.mountList },
  recipe: { nav: 'recipes', title: 'מתכון', render: recipes.detail, mount: recipes.mountDetail },
  equipment: { nav: 'equipment', title: 'ציוד', render: equipment.render, mount: equipment.mount },
  tools: { nav: 'tools', title: 'מחשבונים', render: tools.render, mount: tools.mount },
  admin: { nav: 'admin', title: 'מצב מדריך', render: admin.render, mount: admin.mount },
  ingredients: { nav: 'ingredients', title: 'חומרי גלם', render: ingredients.render },
  flavors: { nav: 'recipes', title: 'טעמים מיוחדים', render: ingredients.flavors },
  contact: { nav: 'contact', title: 'צור קשר', render: contact.render, mount: contact.mount },
  about: { nav: 'about', title: 'אודות', render: about.render, mount: about.mount },
  // עמודים מגרסה 1.4.0 — מקושרים מה-footer ומעמוד אודות
  beers: { nav: 'about', title: 'הבירות שלנו', render: publicViews.beersPage, mount: publicViews.mountBeers },
  gift: { nav: 'events', title: 'שובר מתנה', render: gift.render, mount: gift.mount },
  qr: { nav: 'about', title: 'קודי QR לבקבוקים', render: qr.render, mount: qr.mount },
  shop: { nav: 'about', title: 'חנות בקרוב', render: publicViews.shop, mount: publicViews.mountShop },
  // 1.5.0: חשבונות, סדנאות, יומן בענן, ניהול (Supabase). בלי הגדרת שרת — כל עמוד מסביר שהשירות עוד לא זמין.
  events: { nav: 'events', title: 'סדנאות', render: events.render, mount: events.mount },
  journal: { nav: 'account', title: 'יומן בישול', render: journal.render, mount: journal.mount },
  account: { nav: 'account', title: 'האזור האישי', render: account.render, mount: account.mount },
  login: { nav: 'account', title: 'התחברות', render: auth.login, mount: auth.mountLogin },
  signup: { nav: 'account', title: 'יצירת חשבון', render: auth.signup, mount: auth.mountSignup },
  'forgot-password': { nav: 'account', title: 'שחזור סיסמה', render: auth.forgot, mount: auth.mountForgot },
  'reset-password': { nav: 'account', title: 'סיסמה חדשה', render: auth.reset, mount: auth.mountReset },
  manage: { nav: 'account', title: 'ניהול', render: manage.render, mount: manage.mount },
  faq: { nav: 'events', title: 'שאלות נפוצות', render: faqPage },
  privacy: { nav: 'about', title: 'מדיניות פרטיות', render: legal.privacy },
  terms: { nav: 'about', title: 'תנאי שימוש', render: legal.terms },
  accessibility: { nav: 'about', title: 'הצהרת נגישות', render: legal.accessibility },
  page: { nav: 'about', title: 'עמוד', render: legal.page, mount: legal.mountPage }
};

let ctrl = null, lastHash = null;
function route() {
  const hash = location.hash || '#/';
  // כתובת עם קידוד שבור (למשל %E0%A4%A) לא מפילה את האפליקציה — מוצג "העמוד לא נמצא"
  let name = null, params = [];
  // החלק שאחרי "?" (למשל #/login?next=...) הוא פרמטרים, לא חלק משם העמוד
  try { [name, ...params] = hash.replace(/^#\/?/, '').split('?')[0].split('/').map(decodeURIComponent); } catch { name = null; params = []; }
  const r = (name !== null && Object.prototype.hasOwnProperty.call(ROUTES, name)) ? ROUTES[name] : null;
  document.body.dataset.route = r ? r.nav : '';
  const root = $('#app');
  const same = hash === lastHash; const y = window.scrollY;
  if (ctrl) ctrl.abort();
  ctrl = new AbortController();
  window.__wsKeys = null;
  if (!r) {
    root.innerHTML = `<h1>העמוד לא נמצא</h1><p><a href="#/">לדף הבית</a></p>`; lastHash = hash;
    $$('.nav a').forEach((a) => a.removeAttribute('aria-current'));
    setMenu(false);
    return;
  }
  try {
    root.innerHTML = r.render(params);
    r.mount && r.mount(root, params, ctrl.signal);
  } catch (err) {
    console.error(err);
    root.innerHTML = `<div class="alert bad"><strong>אירעה שגיאה בהצגת העמוד</strong>${esc(err.message)}</div>`;
  }
  const navKey = name === 'admin' && params[0] === 'settings' ? 'settings' : r.nav;
  $$('.nav a').forEach((a) => { if (a.dataset.r === navKey) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
  $('#navMoreW').classList.toggle('has-current', !!$('#navMore [aria-current="page"]'));
  $('#navMoreW').classList.remove('open'); $('#navMoreBtn').setAttribute('aria-expanded', 'false'); // 1.5.19: close "עוד" on every page change (also Back/Forward)
  document.title = `${r.title} · Marocco's Beer`;
  setMenu(false);
  if (same) window.scrollTo(0, y); else { window.scrollTo(0, 0); root.focus({ preventScroll: true }); }
  lastHash = hash;
  // 1.5.26: save only when the page changed (a save on every render ping-ponged between two open tabs)
  if (!/^#\/(login|signup|forgot-password|reset-password)/.test(hash) && get().ui.lastRoute !== hash) update((s) => { s.ui.lastRoute = hash; });
}

async function boot() {
  load();
  try { await loadData(); }
  catch (err) {
    $('#app').innerHTML = `<div class="alert bad"><strong>לא ניתן לטעון את קובצי הנתונים</strong>${esc(err.message)}. יש להפעיל את האתר דרך שרת (ראו README), לא בפתיחת הקובץ ישירות.</div>`;
    return;
  }
  // קישור מאימייל של Supabase (אימות / איפוס סיסמה) — לפני הניתוב, כדי שהטוקן לא ייחשב כעמוד
  let authFlash = null;
  try { authFlash = api.consumeAuthRedirect(); } catch { /* */ }
  if (authFlash && authFlash.error) { try { sessionStorage.setItem('mb-auth-flash', authFlash.error); } catch { /* */ } }
  if (!location.hash && get().ui.lastRoute && get().ui.lastRoute !== '#/') history.replaceState(null, '', get().ui.lastRoute);
  window.addEventListener('hashchange', route);
  // הטיימרים מופעלים לפני הניתוב, כדי ששגיאה בעמוד לא תעצור את ההתראות
  startTicker();
  route();
  updateAccountNav();
  // כשהחיבור נגמר (התנתקות בלשונית אחרת או סשן שפג) בזמן שעמוד חשבון פתוח — מציגים אותו מחדש במצב "צריך להתחבר"
  let wasIn = api.isLoggedIn();
  api.onAuthChange(() => {
    updateAccountNav();
    const nowIn = api.isLoggedIn();
    if (wasIn && !nowIn && /^#\/(account|manage|journal|reset-password)/.test(location.hash)) setTimeout(route, 0);
    wasIn = nowIn;
  });
  if (authFlash && authFlash.message) toast(authFlash.message, 5000);
  if (api.isConfigured() && api.isLoggedIn()) {
    // אחרי חזרה מקישור אימייל אין עדיין פרטי משתמש: טוענים אותם ויוצרים פרופיל אם צריך
    api.refreshUser().then((u) => { if (u) { api.ensureProfile().catch(() => {}); if (authFlash && /account/.test(location.hash)) route(); } updateAccountNav(); });
  }
  try { notifyDue(home.dueList(), { get: (k) => localStorage.getItem(k), set: (k, v) => localStorage.setItem(k, v) }); } catch { /* התראות לא זמינות */ }
  if (unsavedCorruptData() !== null) {
    // לא היה מקום לשמור עותק של הנתונים הפגומים: השמירה נעולה עד שיורד עותק, כדי לא לדרוס אותם
    if (confirm('הנתונים השמורים במכשיר פגומים, ולא היה מקום לשמור להם עותק. כדי לא למחוק אותם, השמירה במכשיר מושבתת.\n\nלהוריד עכשיו קובץ עם הנתונים הפגומים (למסירה למדריך) ולהמשיך לעבוד כרגיל?')) {
      download(`maroccos-beer-corrupt-${new Date().toISOString().slice(0, 10)}.txt`, unsavedCorruptData(), 'text/plain');
      releaseCorrupt();
      if (flush()) toast('הקובץ ירד. השמירה במכשיר פעילה שוב.', 6000);
      else alert('הקובץ ירד, אבל השמירה במכשיר עדיין לא מצליחה (האחסון מלא או חסום). פנו מקום במכשיר ורעננו את הדף.');
    } else toast('השמירה במכשיר מושבתת עד שיורד עותק של הנתונים הפגומים או עד שחזור/איפוס במצב מדריך.', 8000);
  }
  if (recoveredCorruptKey()) toast('הנתונים השמורים במכשיר היו פגומים ולא נטענו. עותק שלהם נשמר — פנו למדריך לפני שממשיכים.', 8000);
}

// קישור "התחברות" / "האזור שלי" בתפריט
function updateAccountNav() {
  const a = document.getElementById('navAccount'); if (!a) return;
  if (!api.isConfigured()) { a.hidden = true; return; }
  a.hidden = false;
  const inn = api.isLoggedIn();
  a.setAttribute('href', inn ? '#/account' : '#/login');
  a.querySelector('span').textContent = inn ? 'האזור שלי' : 'התחברות';
}
mountContactChrome();
initContactPopup();
// כפתורי הדפסה (במקום onclick בתוך ה-HTML, כדי שמדיניות CSP תוכל לחסום סקריפטים מוטמעים)
document.addEventListener('click', (e) => { if (e.target.closest('[data-print]')) window.print(); });
// 1.5.18: the "עוד" (more) menu in the desktop nav
const navMoreW = $('#navMoreW'), navMoreBtn = $('#navMoreBtn');
function setNavMore(o) { navMoreW.classList.toggle('open', o); navMoreBtn.setAttribute('aria-expanded', String(o)); }
navMoreBtn.addEventListener('click', () => setNavMore(!navMoreW.classList.contains('open')));
document.addEventListener('click', (e) => { if (!e.target.closest('#navMoreW')) setNavMore(false); });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && navMoreW.classList.contains('open')) { setNavMore(false); navMoreBtn.focus(); } });
navMoreW.addEventListener('click', (e) => { if (e.target.closest('a')) setNavMore(false); });
// 1.5.19: close "עוד" when keyboard focus leaves it (Tab out)
// 1.5.20: only when focus moves to another element outside it; a click on empty space inside (relatedTarget null) keeps it open, outside clicks are handled by the document click handler
navMoreW.addEventListener('focusout', (e) => { if (e.relatedTarget && !navMoreW.contains(e.relatedTarget)) setNavMore(false); });
// 1.5.26: the phone menu (☰) closes with Escape and with a tap outside it, and its button shows ✕ while it is open
function setMenu(o) { const b = $('#menuBtn'); $('#nav').classList.toggle('open', o); b.setAttribute('aria-expanded', String(o)); b.textContent = o ? '✕' : '☰'; }
$('#menuBtn').addEventListener('click', () => setMenu(!$('#nav').classList.contains('open')));
document.addEventListener('click', (e) => { if ($('#nav').classList.contains('open') && !e.target.closest('#nav, #menuBtn')) setMenu(false); });
document.addEventListener('keydown', (e) => {
  // a popup or dialog that is open closes first
  if (e.key !== 'Escape' || !$('#nav').classList.contains('open') || document.body.classList.contains('cp-open') || document.querySelector('dialog[open]')) return;
  setMenu(false); $('#menuBtn').focus();
});
$('#exitPresent').addEventListener('click', () => document.body.classList.remove('present'));
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && document.body.classList.contains('present') && !document.querySelector('dialog[open]')) document.body.classList.remove('present');
  if (window.__wsKeys) window.__wsKeys(e);
});

if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => { /* PWA לא זמין בסביבה זו */ }));
  // גרסה חדשה השתלטה על הדף (אחרי פריסה): הדף עדיין מציג את הקוד הישן עד רענון
  if (navigator.serviceWorker.controller) {
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (document.getElementById('swUpdate')) return;
      const bar = document.createElement('div');
      bar.id = 'swUpdate'; bar.className = 'sw-update'; bar.setAttribute('role', 'status');
      bar.innerHTML = '<span>הותקנה גרסה חדשה של האתר.</span><button class="btn gold sm" type="button">רענון</button>';
      bar.querySelector('button').addEventListener('click', () => location.reload());
      document.body.appendChild(bar);
    }, { once: true });
  }
}
boot().catch((err) => {
  console.error(err);
  const app = $('#app');
  if (app) app.innerHTML = `<div class="alert bad"><strong>אירעה שגיאה בטעינת האפליקציה</strong>${esc(err && err.message || err)}. נסו לרענן את הדף.</div>`;
});
interceptOriginalLinks(document, toast);

// v1.0.3: image fallback for genuinely missing media; do not overwrite source images.
document.addEventListener('error', (event) => {
  const img = event.target;
  if (!(img instanceof HTMLImageElement) || img.dataset.photoError || !img.getAttribute('src') || img.src.startsWith('blob:')) return;
  img.dataset.photoError = 'true';
  img.src = 'assets/illustrations/photo-unavailable.svg';
  img.alt = (img.alt || 'תמונה') + ' — התמונה אינה זמינה';
}, true);
