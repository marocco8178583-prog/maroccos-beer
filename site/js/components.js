// רכיבי תצוגה משותפים
import { esc, fmtDate, fmtSG, openDialog } from './util.js';
import { D, STYLE, measurements, ogOf, abv, stability, STAB_BADGE, qtyUnverified, findingsFor, findingState, photosFor, labelFor, meta, photo } from './data.js';
import { t } from './i18n.js';
import { get } from './store.js';
import { abvCell, safeAbv, risingReadings, ABV_MSG } from './features/abv-safe.js';
import { getURL } from './photodb.js';

export const typeBadge = (r) => `<span class="badge ${r.type}">${r.type === 'beer' ? '🍺 ' + t('beer') : '🍏 ' + t('cider')}</span>`;
export const unv = (txt = t('unverified')) => `<span class="unverified">${esc(txt)}</span>`;

export function recipeCard(r, { href = `#/recipe/${r.id}`, selectable = false, selected = false } = {}) {
  const ms = measurements(r), og = ogOf(ms), st = stability(ms);
  // אצווה שכבר בוקבקה לא מוצגת "בתסיסה" — רק מציינים שהיציבות לא תועדה במדידות שנמסרו
  const [cls, lbl] = r.bottling_date && st.status !== 'stable' ? ['info', 'בוקבק · יציבות לא תועדה'] : STAB_BADGE[st.status];
  const img = labelFor(r.id) || photosFor({ recipe: r.id }).find((p) => p.kind !== 'label');
  const tag = selectable ? 'button' : 'a';
  const attrs = selectable ? `type="button" data-pick="${r.id}" aria-pressed="${selected}"` : `href="${href}"`;
  return `<${tag} class="card link" ${attrs} style="display:block;text-align:right;font:inherit;width:100%;${selected ? 'outline:3px solid var(--amber)' : ''}">
    <div class="thumb${img?.kind === 'label' ? ' logo' : ''}">${img ? `<img src="${img.src}" alt="${esc(img.alt)}" loading="lazy">` : ''}</div>
    <div class="row" style="margin-bottom:6px">${typeBadge(r)}${r.draft ? `<span class="badge photo">${t('draft')}</span>` : ''}<span class="badge ${cls}">${lbl}</span></div>
    <h3>${esc(r.name)}</h3>
    <p class="small muted">${esc(STYLE[r.id] || '')}</p>
    <p class="small">OG: ${og ? `<bdi dir="ltr">${fmtSG(og.sg)}</bdi>` : unv()} · רכיבים: ${r.ingredients?.length ? r.ingredients.length : unv()}</p>
  </${tag}>`;
}

export function ingredientsHTML(r, { check = null } = {}) {
  if (!r.ingredients || !r.ingredients.length) {
    const f = findingsFor(r.id).find((x) => x.field === 'רכיבים' && findingState(x.id)?.status === 'approved');
    if (f) return `<div class="alert ok"><strong>רכיבים שאושרו ע״י המדריך (מקור: ${esc(f.source)})</strong><ul style="margin:0;padding-inline-start:18px">${f.options.map((o) => `<li>${esc(o)}</li>`).join('')}</ul></div>`;
  }
  if (!r.ingredients || !r.ingredients.length) return `<div class="alert warn"><strong>רשימת הרכיבים ${t('unverified')}</strong>${esc(r.notes || '')}</div>`;
  return `<ul class="checklist">${r.ingredients.map((i, k) => {
    const flag = qtyUnverified(i.quantity) ? ' ' + unv(t('needsApproval')) : '';
    const body = `<span><b>${esc(i.name)}</b> — ${esc(i.quantity)}${flag}</span>`;
    return `<li>${check ? `<label><input type="checkbox" data-check="${check}:${k}" ${get().session.checks[`${check}:${k}`] ? 'checked' : ''}>${body}</label>` : `<div style="padding:8px 4px">${body}</div>`}</li>`;
  }).join('')}</ul>`;
}

export function measurementsTable(ms, { editable = false, pendingNote = '' } = {}) {
  if (!ms.length) return `<p class="muted">אין מדידות. ${unv()}</p>`;
  const og = ogOf(ms);
  const rising = og ? risingReadings(og.sg, ms) : [];
  return `${pendingNote ? `<p class="alert warn small" role="note">${esc(pendingNote)}</p>` : ''}${rising.length ? `<p class="abv-alert" role="note"><strong>${rising.length === 1 ? 'מדידה אחת גבוהה' : `${rising.length} מדידות גבוהות`} מה-OG.</strong> ${ABV_MSG.rise}. האלכוהול לא חושב לשורות האלה.</p>` : ''}<div class="tbl-wrap" tabindex="0" role="region" aria-label="טבלה — אפשר לגלול הצידה"><table class="tbl"><thead><tr><th>תאריך</th><th>צפיפות</th><th>סוג</th><th>אלכוהול משוער עד כה</th>${editable ? '<th></th>' : ''}</tr></thead><tbody>
  ${ms.map((m, i) => `<tr><td>${fmtDate(m.date)}</td><td style="direction:ltr;text-align:right">${fmtSG(m.sg)}</td><td>${m.type === 'OG' ? 'OG' : 'ביניים'}${m.added && m._idx === undefined ? ' <span class="badge info">נוסף במצב מדריך</span>' : ''}${m.note ? `<div class="small muted">${esc(m.note)}</div>` : ''}</td><td>${og && m !== og ? abvCell(og.sg, m.sg) : '—'}</td>${editable && m._idx !== undefined ? `<td><button class="btn sec sm" data-delm="${m._idx}" type="button" aria-label="מחיקת מדידה">מחיקה</button></td>` : editable ? '<td></td>' : ''}</tr>`).join('')}
  </tbody></table></div>`;
}

export function stabilityHTML(ms, r) {
  const st = stability(ms);
  const cls = st.status === 'stable' ? 'ok' : st.status === 'changing' ? 'bad' : 'warn';
  let extra = '';
  if (r && r.type === 'cider' && st.status !== 'stable') extra = '<p style="margin:6px 0 0">סיידר שתסיסתו לא הסתיימה <b>אין לבקבק</b>: הסוכר שנותר ימשיך לתסוס בבקבוק וייצור לחץ יתר. סיידר מתוק מבוקבק רק בשיטה מבוקרת למניעת תסיסה חוזרת, בהנחיית המדריך.</p>';
  return `<div class="alert ${cls}" role="status"><strong>מצב התסיסה: ${STAB_BADGE[st.status][1]}</strong>${esc(st.text)}
    <p class="small" style="margin:6px 0 0">סיום תסיסה לא נקבע לפי מספר ימים או היעדר בועות בנשם — רק לפי שתי מדידות צפיפות יציבות. גם אז ההחלטה באחריות המדריך.</p>${extra}</div>`;
}

export function abvHTML(ms) {
  const og = ogOf(ms); const after = ms.filter((m) => m !== og);
  if (!og || !after.length) return `<p>אחוז אלכוהול משוער: ${unv()}</p>`;
  const last = after[after.length - 1]; const st = stability(ms);
  const a = safeAbv(og.sg, last.sg);
  return `<div class="kpis"><div class="kpi"><b dir="ltr">${fmtSG(og.sg)}</b><span>OG — צפיפות התחלתית</span></div>
    <div class="kpi"><b dir="ltr">${fmtSG(last.sg)}</b><span>${st.status === 'stable' ? 'FG — מדידה סופית יציבה' : 'מדידה אחרונה (לא סופית)'}</span></div>
    <div class="kpi"><b dir="ltr">${a.status === 'ok' ? `≈ ${a.value.toFixed(1)}%` : '—'}</b><span>${a.status === 'ok' ? `אלכוהול משוער${st.status === 'stable' ? '' : ' — הערכת ביניים'}` : esc(ABV_MSG[a.status])}</span></div></div>
    <p class="small muted">חישוב בקירוב: (OG − FG) × 131.25. ה-FG הוא מדידה סופית רק אחרי יציבות מוכחת; לא כולל סוכר שמוסף לביקבוק.</p>`;
}

export function findingsHTML(rid, { admin = false } = {}) {
  const fs = findingsFor(rid);
  if (!fs.length) return '';
  return `<div class="panel"><h3>ממצאים מהצילומים ${admin ? '' : '<span class="badge warn">' + t('needsApproval') + '</span>'}</h3>
    <p class="small muted">פרטים שזוהו בצילומי המסך ואינם תואמים או חסרים בקובץ המתכונים. הם מוצגים לידיעה בלבד ואינם משנים את המתכון עד לאישור המדריך.</p>
    <ul style="padding-inline-start:18px">${fs.map((f) => {
      const s = findingState(f.id);
      const st = s ? (s.status === 'approved' ? `<span class="badge ok">אושר${s.choice ? ': ' + esc(s.choice) : ''}</span>` : '<span class="badge bad">נדחה</span>') : `<span class="badge warn">${f.kind === 'conflict' ? 'סתירה — ' : ''}${t('needsApproval')}</span>`;
      return `<li style="margin-bottom:8px"><b>${esc(f.field)}:</b> ${f.options.map(esc).join(' / ')} ${st}<div class="small muted">${esc(f.text)} · מקור: ${esc(f.source)}</div></li>`;
    }).join('')}</ul></div>`;
}

export function galleryHTML(list, { empty = 'אין תמונות משויכות.' } = {}) {
  if (!list.length) return `<p class="muted small">${empty}</p>`;
  return `<div class="gallery">${list.map((p) => `<figure><img ${p.src ? `src="${p.src}" ` : ''}alt="${esc(p.alt)}" loading="lazy" data-zoom="${p.id || ''}"${p.upload ? ` data-upload="${p.upload}"` : ''}><figcaption>${esc(p.alt)}</figcaption></figure>`).join('')}</div>
    <p class="src-note">תמונות מתוך צילומי מסך של תיעוד ביתי — לא צילומי מוצר.</p>`;
}
document.addEventListener('click', async (e) => {
  const im = e.target.closest('img[data-zoom]'); if (!im) return;
  const p = im.dataset.zoom ? photo(im.dataset.zoom) : null;
  // 1.5.29: תמונה שהועלתה במכשיר — כתובת ה-blob של התמונה הקטנה כבר בוטלה, לכן יוצרים חדשה להגדלה
  let src = im.src;
  if (im.dataset.upload && src.startsWith('blob:')) { const u = await getURL(im.dataset.upload); if (u) src = u; }
  openDialog(`<img src="${src}" alt="${esc(im.alt)}"><p>${esc(im.alt)}${p ? ` · <a href="${p.orig}" target="_blank" rel="noopener" style="color:#f4d77a">צילום המסך המקורי</a>` : ''}</p>`, { cls: 'lightbox', label: im.alt });
});

export const SAFETY = [
  ['🧼', 'ניקוי לפני חיטוי', 'כל מה שנוגע בתירוש אחרי הקירור — נקי ואחר כך מחוטא, בחומר המתאים למזון ולפי הוראות היצרן.'],
  ['🔥', 'נוזל רותח', 'להיזהר מנוזלים רותחים ולא להזיז סיר מלא.'],
  ['🧪', 'חומרי חיטוי', 'לפי הוראות היצרן, באוורור טוב, בלי לערבב חומרים שונים.'],
  ['🍽️', 'רק ציוד למזון', 'דליים, צינורות וכפות שמיועדים למגע עם מזון בלבד. לא פלסטיק לא מסומן ולא כלים ששימשו לחומרים אחרים.'],
  ['📏', 'סיום תסיסה = שתי מדידות', 'לא לפי ימים ולא לפי בועות. שתי מדידות צפיפות יציבות בהפרש ימים — ורק אז שוקלים ביקבוק.'],
  ['💥', 'לחץ בבקבוקים', 'בקבוק ממשקה שלא סיים לתסוס או עם עודף סוכר עלול להתפוצץ. הגזה בארגז סגור, במקום מוצל ורחוק מאנשים.']
];
export const safetyHTML = () => `<div class="grid sm">${SAFETY.map(([i, h, p]) => `<div class="card"><div style="font-size:1.8rem" aria-hidden="true">${i}</div><h3>${h}</h3><p class="small">${p}</p></div>`).join('')}</div>`;

// מפת התהליך — צילומים אמיתיים מתוך התיעוד (חיתוכים ריבועיים של assets/photos/crops)
export const PROCESS = [
  ['brew', 'בישול', 'השריה, רתיחה וכשות', 'IMG_1023'],
  ['ferment', 'תסיסה', 'שמרים ומדידות', 'IMG_1020'],
  ['bottle', 'ביקבוק', 'אחרי יציבות מוכחת', 'IMG_1044'],
  ['carbonate', 'הגזה', 'בקבוקים סגורים', 'IMG_1045'],
  ['cheers', 'לחיים', 'טעימה אחראית', 'IMG_1049']
];
export const processHTML = () => `<ol class="process" aria-label="מפת התהליך">${PROCESS.map(([i, b, s, src]) => `<li><div class="ic stage-photo"><img src="assets/photos/stages/${i}.jpg" alt="" width="160" height="160" loading="lazy" title="צילום מהתיעוד · ${src}"></div><b>${b}</b><span>${s}</span></li>`).join('')}</ol>
  <p class="small muted">צילומים מתוך התיעוד של Marocco's. קירור התירוש נשאר חלק מהוראות הבישול המודרך, אך אינו מופיע כשלב נפרד במפה. בסיידר מכינים תירוש מפירות או תרכיז ללא הרתחת כשות.</p>`;

export const sourceBadges = (srcs) => srcs.map((s) => s === 'photo' ? '<span class="badge photo">📷 בצילום</span>' : s === 'owned' ? '<span class="badge ok">✓ ברשימת הציוד שברשותי</span>' : '<span class="badge info">💡 מוצע להדגמה</span>').join(' ');

export function equipmentDialog(id) {
  const e = D.equipment.find((x) => x.id === id); if (!e) return;
  const ph = e.photos.map((p) => photo(p)).filter(Boolean);
  openDialog(`<h2>${esc(e.name)}</h2><p class="row">${sourceBadges(e.sources)}</p><p class="small muted">${esc(e.owned)}</p>
    <p>${esc(e.what)}</p>
    <h3>שימוש מעשי</h3><ol>${e.use.map((u) => `<li>${esc(u)}</li>`).join('')}</ol>
    <h3>בטיחות</h3><div class="alert warn"><ul style="margin:0;padding-inline-start:18px">${e.safety.map((u) => `<li>${esc(u)}</li>`).join('')}</ul></div>
    ${e.clean !== '—' ? `<h3>ניקוי</h3><p>${esc(e.clean)}</p><h3>חיטוי</h3><p>${esc(e.sanitize)}</p>` : ''}
    ${ph.length ? '<h3>בצילומים</h3>' + galleryHTML(ph) : '<p class="muted small">אין צילום של פריט זה בחבילה.</p>'}`, { label: e.name });
}
document.addEventListener('click', (ev) => { const b = ev.target.closest('[data-eq]'); if (b) equipmentDialog(b.dataset.eq); });

export function equipmentCards(list = D.equipment) {
  return `<div class="grid sm">${list.map((e) => {
    const p = e.photos.length ? photo(e.photos[0]) : null;
    return `<button class="card link" data-eq="${e.id}" type="button" style="text-align:right;font:inherit">
      <div class="thumb">${p ? `<img src="${p.src}" alt="${esc(p.alt)}" loading="lazy">` : `<div class="no-photo" aria-hidden="true"><span>📷</span><small>עדיין אין צילום של הפריט</small></div>`}</div>
      <h3>${esc(e.name)}</h3><div class="row">${sourceBadges(e.sources)}</div></button>`;
  }).join('')}</div>`;
}
export { meta };
