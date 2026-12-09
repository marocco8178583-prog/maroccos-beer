// רכיבי יצירת קשר משותפים — כולם נגזרים מ-SITE_CONTACT ב-site-config.js
import { SITE_CONTACT as C, WHATSAPP_MESSAGE } from './site-config.js';
import { esc } from './util.js';

export const telHref = () => `tel:${C.phoneE164}`;
export const waHref = (text = '') => `https://wa.me/${C.whatsappNumber}${text ? `?text=${encodeURIComponent(text)}` : ''}`;
export function mailHref({ subject = '', body = '' } = {}) {
  const q = [subject && `subject=${encodeURIComponent(subject)}`, body && `body=${encodeURIComponent(body)}`].filter(Boolean).join('&');
  return `mailto:${C.email}${q ? '?' + q : ''}`;
}

// קישור לרשת חברתית מוצג רק אם הכתובת היא https לדומיין הנכון
const SOCIAL = [
  { key: 'facebookUrl', name: 'Facebook', hosts: ['facebook.com', 'fb.com'], icon: '<path d="M14 8h3V4h-3a4 4 0 0 0-4 4v3H7v4h3v7h4v-7h3l1-4h-4V8z"/>' },
  { key: 'instagramUrl', name: 'Instagram', hosts: ['instagram.com'], icon: '<rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r="1"/>' }
];
export function validSocialUrl(url, hosts) {
  if (typeof url !== 'string' || !url.trim()) return null;
  try {
    const u = new URL(url.trim());
    if (u.protocol !== 'https:') return null;
    const h = u.hostname.toLowerCase();
    return hosts.some((d) => h === d || h.endsWith('.' + d)) ? u.href : null;
  } catch { return null; }
}
export const activeSocials = (cfg = C) => SOCIAL.map((s) => ({ ...s, url: validSocialUrl(cfg[s.key], s.hosts) })).filter((s) => s.url);
export function socialLinksHTML(cfg = C) {
  const list = activeSocials(cfg);
  if (!list.length) return '';
  return `<ul class="social" aria-label="רשתות חברתיות">${list.map((s) => `<li><a href="${esc(s.url)}" target="_blank" rel="noopener noreferrer" aria-label="${s.name} של ${esc(cfg.businessName)} (נפתח בלשונית חדשה)"><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${s.icon}</svg><span>${s.name}</span></a></li>`).join('')}</ul>`;
}

const ICON = {
  phone: '<path d="M5 3h3l2 5-2.5 1.5a11 11 0 0 0 7 7L16 14l5 2v3a2 2 0 0 1-2 2A17 17 0 0 1 3 5a2 2 0 0 1 2-2z"/>',
  chat: '<path d="M4 20l1.5-4A8 8 0 1 1 8 18.5z"/><path d="M9 10h6M9 13h4"/>',
  mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/>'
};
export const icon = (k) => `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${ICON[k]}</svg>`;

// שלושת כפתורי הפעולה (עמוד צור קשר)
export const contactButtonsHTML = () => `<div class="contact-actions">
  <a class="btn gold big" href="${telHref()}">${icon('phone')}<span>התקשרו אלינו</span><small dir="ltr">${esc(C.phoneDisplay)}</small></a>
  <a class="btn wa big" href="${waHref()}" target="_blank" rel="noopener noreferrer">${icon('chat')}<span>שלחו WhatsApp </span><small dir="ltr">${esc(C.phoneDisplay)}</small><span class="sr-only"> (נפתח בלשונית חדשה)</span></a>
  <a class="btn sec big" href="${mailHref()}">${icon('mail')}<span>שלחו אימייל</span><small dir="ltr">${esc(C.email)}</small></a>
</div>`;

export const footerContactHTML = () => `<p class="foot-contact"><b>${esc(C.businessName)}</b>
  <a href="${telHref()}"><bdi dir="ltr">${esc(C.phoneDisplay)}</bdi></a>
  <a href="${waHref()}" target="_blank" rel="noopener noreferrer" aria-label="WhatsApp ${esc(C.phoneDisplay)} (נפתח בלשונית חדשה)">WhatsApp</a>
  <a href="${mailHref()}"><bdi dir="ltr">${esc(C.email)}</bdi></a></p>
  ${socialLinksHTML()}
  <p class="foot-links"><a href="#/about">אודות</a><a href="#/contact">צור קשר</a></p>`;

// footer + כפתור WhatsApp צף. נקרא פעם אחת באתחול.
export function mountContactChrome(doc = document) {
  const fc = doc.getElementById('footerContact');
  if (fc) fc.innerHTML = footerContactHTML();
  if (!doc.getElementById('waFab')) {
    const a = doc.createElement('a');
    a.id = 'waFab'; a.className = 'wa-fab no-print';
    a.href = waHref(WHATSAPP_MESSAGE); a.target = '_blank'; a.rel = 'noopener noreferrer';
    a.setAttribute('aria-label', `שליחת הודעת WhatsApp ל-${C.businessName} (נפתח בלשונית חדשה)`);
    a.innerHTML = `${icon('chat')}<span class="wa-fab-txt">WhatsApp</span>`;
    // בתוך אזור עם שם, כדי שקוראי מסך ימצאו אותו (נגישות, 1.5.13).
    const box = doc.createElement('aside');
    box.setAttribute('aria-label', 'יצירת קשר מהירה');
    box.appendChild(a);
    doc.body.appendChild(box);
  }
}
