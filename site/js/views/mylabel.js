// מחולל תוויות אישיות (#/my-label, 1.9.0): המשתתף מעצב תווית לבקבוקים של הבירה שבישל ומדפיס דף תוויות.
// הפרטים מתמלאים מ"הבירה שלי" (מתכון, אחוז אלכוהול לפי המדידות, תאריך ביקבוק) וניתנים לשינוי.
// התווית נבנית כ-SVG בדפדפן; כל טקסט של המשתמש עובר esc. ההדפסה בגודל אמיתי (ס״מ), כמו התוויות של Marocco's.
import { esc, fmtDate, download } from '../util.js';
import { get } from '../store.js';
import { recipe, ogOf, stability } from '../data.js';
import { safeAbv } from '../features/abv-safe.js';

const KEY = 'mb-label-draft';
export const THEMES = {
  amber: { name: 'ענבר', bg: '#C8641E', bg2: '#7A3410', ink: '#FFF4E0', accent: '#F6C66B' },
  gold: { name: 'זהב', bg: '#E9B824', bg2: '#A8740A', ink: '#2A1A05', accent: '#FFF3C4' },
  green: { name: 'ירוק נענע', bg: '#5E9B3A', bg2: '#2F5A1A', ink: '#F4FFE8', accent: '#CDEB9A' },
  dark: { name: 'שחור', bg: '#242424', bg2: '#0E0E0E', ink: '#F5F1E8', accent: '#D4AF37' },
  red: { name: 'דובדבן', bg: '#C2283F', bg2: '#6E0E1E', ink: '#FFF0F2', accent: '#FFB3BF' },
  blue: { name: 'כחול', bg: '#2F5DD8', bg2: '#132E7A', ink: '#EEF3FF', accent: '#9CC0FF' }
};
export const ICONS = { mug: '🍺', wheat: '🌾', hops: '🌿', apple: '🍏', cherry: '🍒', mango: '🥭', star: '⭐', heart: '❤️' };
export const SIZES = { small: ['5×4 ס״מ', 5, 4], std: ['7×6 ס״מ', 7, 6], big: ['9×7 ס״מ', 9, 7] };

// ברירות מחדל לפי המתכון
const RECIPE_LOOK = { 'amber-ale': ['amber', 'mug'], 'bavarian-wheat': ['gold', 'wheat'], 'wheat-mint': ['green', 'hops'], 'belgian-blond': ['gold', 'star'], 'american-ipa': ['blue', 'hops'], 'apple-cider': ['green', 'apple'], 'cherry-cider': ['red', 'cherry'], 'mango-cider': ['gold', 'mango'] };

/** פרטים מ"הבירה שלי": מתכון, אחוז אלכוהול משוער (OG מול המדידה האחרונה) ותאריך ביקבוק. */
export function fromMyBeer(state = get()) {
  const s = state.session, w = state.workshops.find((x) => x.id === s.workshopId);
  const b = w || s, r = recipe(w?.recipeId || s.recipeId);
  const ms = b.measurements || [], og = ogOf(ms), last = ms.filter((m) => m !== og).slice(-1)[0];
  const a = og && last ? safeAbv(og.sg, last.sg) : null;
  return { recipeId: r?.id || '', name: r?.name || '', abv: a && a.status === 'ok' ? a.value.toFixed(1) : '', abvFinal: ms.length ? stability(ms).status === 'stable' : false, date: b.bottlingDate || '' };
}

function blank() {
  const m = fromMyBeer();
  const [theme, icon] = RECIPE_LOOK[m.recipeId] || ['amber', 'mug'];
  return { title: m.name || 'הבירה שלי', subtitle: '', brewer: '', abv: m.abv, date: m.date, note: '', theme, icon, size: 'std', count: 6, recipeId: m.recipeId };
}
function load() { try { const d = JSON.parse(localStorage.getItem(KEY) || 'null'); return d ? { ...blank(), ...d } : blank(); } catch { return blank(); } }
function save(d) { try { localStorage.setItem(KEY, JSON.stringify(d)); } catch { /* */ } }

// גודל גופן לכותרת לפי האורך, כדי ששם ארוך ייכנס בשורה
const fit = (txt, base, max) => Math.max(26, Math.min(base, Math.floor(max / Math.max(1, [...txt].length) * 1.9)));

/** התווית כ-SVG. viewBox של 700×600 (יחס 7×6); בגדלים אחרים התווית נמתחת לפי היחס שנבחר. */
let gid = 0;
export function labelSVG(d) {
  const g = `lg${++gid}`; // מזהה ייחודי לכל עותק: אחרת בהדפסה כל התוויות לוקחות את הצבע מהתצוגה המקדימה המוסתרת
  const t = THEMES[d.theme] || THEMES.amber;
  const [, wcm, hcm] = SIZES[d.size] || SIZES.std;
  const W = 700, H = Math.round(700 * hcm / wcm);
  const cx = W / 2, title = d.title || 'הבירה שלי';
  const abv = String(d.abv || '').trim();
  const lines = [];
  const y = (f) => Math.round(H * f);
  lines.push(`<text x="${cx}" y="${y(0.13)}" font-size="26" fill="${t.accent}" letter-spacing="3" text-anchor="middle" font-weight="700">BREWED AT HOME · בישול ביתי</text>`);
  lines.push(`<text x="${cx}" y="${y(0.33)}" font-size="70" text-anchor="middle">${ICONS[d.icon] || ''}</text>`);
  lines.push(`<text x="${cx}" y="${y(0.53)}" font-size="${fit(title, 74, 620)}" font-weight="800" fill="${t.ink}" text-anchor="middle" direction="rtl">${esc(title)}</text>`);
  if (d.subtitle) lines.push(`<text x="${cx}" y="${y(0.63)}" font-size="30" fill="${t.accent}" text-anchor="middle" direction="rtl">${esc(d.subtitle)}</text>`);
  if (d.brewer) lines.push(`<text x="${cx}" y="${y(0.74)}" font-size="30" fill="${t.ink}" text-anchor="middle" direction="rtl">בושלה על ידי ${esc(d.brewer)}</text>`);
  const facts = [abv ? `${esc(abv)}% אלכוהול` : '', d.date ? `בוקבקה ${esc(fmtDate(d.date))}` : ''].filter(Boolean).join('  ·  ');
  if (facts) lines.push(`<text x="${cx}" y="${y(0.84)}" font-size="27" fill="${t.ink}" text-anchor="middle" direction="rtl" font-weight="700">${facts}</text>`);
  if (d.note) lines.push(`<text x="${cx}" y="${y(0.92)}" font-size="23" fill="${t.accent}" text-anchor="middle" direction="rtl">${esc(d.note)}</text>`);
  lines.push(`<text x="${cx}" y="${H - 14}" font-size="17" fill="${t.ink}" opacity=".75" text-anchor="middle" direction="ltr" unicode-bidi="embed">Marocco's Beer · 18+</text>`);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" font-family="Heebo, Arial, sans-serif" role="img" aria-label="תווית: ${esc(title)}">
  <defs><radialGradient id="${g}" cx="50%" cy="40%" r="75%"><stop offset="0" stop-color="${t.bg}"/><stop offset="1" stop-color="${t.bg2}"/></radialGradient></defs>
  <rect width="${W}" height="${H}" rx="28" fill="url(#${g})"/>
  <rect x="14" y="14" width="${W - 28}" height="${H - 28}" rx="20" fill="none" stroke="${t.accent}" stroke-width="3"/>
  <rect x="24" y="24" width="${W - 48}" height="${H - 48}" rx="14" fill="none" stroke="${t.accent}" stroke-width="1" opacity=".6"/>
  ${lines.join('\n  ')}
</svg>`;
}

export function render() {
  const d = load(), m = fromMyBeer();
  const opt = (obj, sel, lab = (v) => v.name) => Object.entries(obj).map(([k, v]) => `<option value="${k}"${k === sel ? ' selected' : ''}>${lab(v, k)}</option>`).join('');
  return `<div class="no-print"><div class="page-hero"><h1>התווית שלי 🏷️</h1>
    <p class="lead">מעצבים תווית לבקבוקים של הבירה שבישלתם, ומדפיסים דף תוויות להדבקה.</p></div></div>
  <div class="lbl-wrap">
    <form id="lblForm" class="panel lbl-form no-print" novalidate>
      <h2>פרטי התווית</h2>
      ${m.recipeId ? `<p class="small muted">הפרטים מולאו מ<a href="#/my-beer">הבירה שלי</a>. אפשר לשנות הכול. <button class="linkish" type="button" id="lblRefill">למלא שוב מהבירה שלי</button></p>` : ''}
      <label class="f" for="lTitle">שם הבירה</label><input id="lTitle" name="title" maxlength="28" value="${esc(d.title)}">
      <label class="f" for="lSub">שורת משנה (לא חובה)</label><input id="lSub" name="subtitle" maxlength="34" value="${esc(d.subtitle)}" placeholder="למשל: אצווה מס׳ 1, בירת קיץ">
      <label class="f" for="lBrewer">מי בישל?</label><input id="lBrewer" name="brewer" maxlength="30" value="${esc(d.brewer)}" placeholder="למשל: משפחת כהן">
      <div class="fields">
        <div><label class="f" for="lAbv">אחוז אלכוהול</label><input id="lAbv" name="abv" maxlength="5" inputmode="decimal" dir="ltr" value="${esc(d.abv)}" placeholder="5.2"></div>
        <div><label class="f" for="lDate">תאריך ביקבוק</label><input id="lDate" name="date" type="date" value="${esc(d.date)}"></div>
      </div>
      ${m.abv && !m.abvFinal ? '<p class="small muted">אחוז האלכוהול מחושב לפי המדידה האחרונה, והתסיסה עוד לא הוכחה כגמורה. בסוף התסיסה כדאי למלא שוב.</p>' : ''}
      <label class="f" for="lNote">שורה קטנה בתחתית (לא חובה)</label><input id="lNote" name="note" maxlength="40" value="${esc(d.note)}" placeholder="למשל: לשתות קר · לחיים!">
      <div class="fields">
        <div><label class="f" for="lTheme">צבע</label><select id="lTheme" name="theme">${opt(THEMES, d.theme)}</select></div>
        <div><label class="f" for="lIcon">סמל</label><select id="lIcon" name="icon">${opt(ICONS, d.icon, (v) => v)}</select></div>
      </div>
      <h3>הדפסה</h3>
      <div class="fields">
        <div><label class="f" for="lSize">גודל</label><select id="lSize" name="size">${opt(SIZES, d.size, (v) => v[0])}</select></div>
        <div><label class="f" for="lCount">כמה תוויות</label><input id="lCount" name="count" type="number" min="1" max="24" inputmode="numeric" value="${d.count}"></div>
      </div>
      <p class="small muted">בחלון ההדפסה: גודל "100%", בלי התאמה לעמוד. אפשר להדפיס על נייר מדבקות, או על נייר רגיל ולהדביק בדבק סטיק או בסלוטייפ דו-צדדי.</p>
      <div class="row cloud-actions"><button class="btn gold" type="button" data-print="">🖨️ הדפסת התוויות</button><button class="btn sec" type="button" id="lblSvg">הורדה כקובץ (SVG)</button></div>
    </form>
    <div class="lbl-preview no-print"><p class="small muted">תצוגה מקדימה</p><div id="lblCard" class="lbl-card">${labelSVG(d)}</div></div>
  </div>
  <div class="print-only lbl-sheet-wrap"><ul class="lbl-sheet" id="lblSheet">${sheetHTML(d)}</ul></div>`;
}
function sheetHTML(d) {
  const [, w, h] = SIZES[d.size] || SIZES.std;
  return Array.from({ length: d.count }, () => `<li style="width:${w}cm;height:${h}cm">${labelSVG(d)}</li>`).join('');
}

export function mount(root, _p, signal) {
  const f = root.querySelector('#lblForm'); if (!f) return;
  let d = load();
  const paint = () => { root.querySelector('#lblCard').innerHTML = labelSVG(d); root.querySelector('#lblSheet').innerHTML = sheetHTML(d); };
  const read = () => {
    const abv = f.elements.abv.value.replace(',', '.').replace(/[^\d.]/g, '').slice(0, 5);
    d = { ...d, title: f.elements.title.value.trim(), subtitle: f.elements.subtitle.value.trim(), brewer: f.elements.brewer.value.trim(), abv, date: f.elements.date.value, note: f.elements.note.value.trim(), theme: f.elements.theme.value, icon: f.elements.icon.value, size: f.elements.size.value, count: Math.min(24, Math.max(1, parseInt(f.elements.count.value, 10) || 1)) };
    save(d); paint();
  };
  f.addEventListener('input', read, { signal });
  f.addEventListener('change', read, { signal });
  f.elements.count.addEventListener('change', () => { f.elements.count.value = d.count; }, { signal });
  root.querySelector('#lblRefill')?.addEventListener('click', () => {
    const m = fromMyBeer(); const [theme, icon] = RECIPE_LOOK[m.recipeId] || [d.theme, d.icon];
    Object.assign(d, { title: m.name || d.title, abv: m.abv || d.abv, date: m.date || d.date, theme, icon, recipeId: m.recipeId });
    f.elements.title.value = d.title; f.elements.abv.value = d.abv; f.elements.date.value = d.date; f.elements.theme.value = theme; f.elements.icon.value = icon;
    save(d); paint();
  }, { signal });
  root.querySelector('#lblSvg').addEventListener('click', () => download(`label-${(d.recipeId || 'my-beer')}.svg`, labelSVG(d), 'image/svg+xml'), { signal });
}
