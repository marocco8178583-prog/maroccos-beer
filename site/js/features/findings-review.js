// Marocco's Beer 1.2.0 — מסך החלטות למדריך על הממצאים ב-data/photo_findings.json.
// מציג את כל הממצאים ברשימה אחת (כולל ממצאים שלא משויכים למתכון) עם אישור / דחייה / הערה,
// ומאפשר ייצוא וייבוא של ההחלטות כקובץ JSON, כך שהחלטות המדריך מגיעות לכל המכשירים בסדנה.
//
// שום דבר כאן לא מאשר ממצא אוטומטית: ברירת המחדל של כל פריט היא "ממתין".
// המודול לא נוגע ב-store ישירות — מקבל adapters (ראו admin.js).

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export const DECISION = { approved: 'אושר', rejected: 'נדחה', pending: 'ממתין' };
const KIND = { conflict: 'סתירה', unverified: 'לא אומת' };
const EXPORT_TYPE = 'mb-findings-decisions';

/** מחלץ את רשימת הממצאים מהקובץ, בלי להניח שם שדה מסוים. */
export function listFindings(json) {
  if (Array.isArray(json)) return json;
  if (!json || typeof json !== 'object') return [];
  return json.findings || json.items || [];
}

const title = (f) => f.title || f.field || f.subject || f.summary || f.id;
const detail = (f) => f.detail || f.text || f.description || f.note || '';
const sources = (f) => [].concat(f.sources || f.photos || f.source || []).filter(Boolean);
const opts = (f) => (Array.isArray(f.options) ? f.options : []);
/** האם צריך לבחור ערך אחד מתוך כמה (סתירה) */
export const needsChoice = (f) => opts(f).length > 1 && !f.all;

/** decisions: { [id]: { decision: 'approved'|'rejected', choice?: string, note?: string, at: ISO } } */
export function summary(findings, decisions) {
  const s = { total: findings.length, approved: 0, rejected: 0, pending: 0 };
  for (const f of findings) s[decisions[f.id]?.decision || 'pending']++;
  return s;
}

export function render(findings, decisions, filter = 'pending', recipeName = () => '') {
  const s = summary(findings, decisions);
  const shown = findings.filter((f) => filter === 'all' || (decisions[f.id]?.decision || 'pending') === filter);
  const tab = (k, label, n) =>
    `<button type="button" class="fr-tab" data-fr-filter="${k}" aria-pressed="${filter === k}">${label} <span class="fr-n">${n}</span></button>`;

  return `
<section class="fr panel" aria-labelledby="fr-h">
  <h2 id="fr-h">החלטות המדריך על הממצאים</h2>
  <p class="fr-lead">כל פריט נשאר "ממתין" עד שהמדריך מחליט. ההחלטות נשמרות במכשיר הזה — כדי להעביר אותן לשאר המכשירים, ייצא קובץ וייבא אותו שם. אישור מתעד את ההחלטה בלבד ואינו משנה את recipes.json.</p>
  <div class="fr-tabs" role="group" aria-label="סינון ממצאים">
    ${tab('pending', 'ממתינים', s.pending)}${tab('approved', 'אושרו', s.approved)}${tab('rejected', 'נדחו', s.rejected)}${tab('all', 'הכל', s.total)}
  </div>
  <ul class="fr-list" tabindex="-1" aria-label="ממצאים">
    ${shown.length ? shown.map((f) => item(f, decisions[f.id], recipeName(f.recipe))).join('') : '<li class="fr-empty">אין פריטים בקטגוריה הזו.</li>'}
  </ul>
  <div class="fr-io">
    <button type="button" class="btn sec" data-fr-act="export">ייצוא החלטות (JSON)</button>
    <label class="btn sec file-btn">ייבוא החלטות<input type="file" accept="application/json,.json" data-fr-act="import" class="sr-only"></label>
  </div>
</section>`;
}

function item(f, d, rname) {
  const state = d?.decision || 'pending';
  const src = sources(f);
  const o = opts(f);
  const id = esc(f.id);
  let values = '';
  if (o.length) {
    if (state === 'pending' && needsChoice(f)) {
      values = `<label class="fr-choice-l">הערך הנכון<select class="fr-choice" data-fr-choice="${id}">${o.map((x) => `<option>${esc(x)}</option>`).join('')}</select></label>`;
    } else {
      values = `<ul class="fr-opts">${o.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>${f.all ? '<p class="fr-src">אישור כמקשה אחת</p>' : ''}`;
    }
  }
  return `
<li class="fr-item" data-state="${state}" data-id="${id}">
  <div class="fr-head">
    <span class="fr-kind fr-kind-${esc(f.kind)}">${KIND[f.kind] || esc(f.kind || '')}</span>
    <h3 class="fr-title">${esc(title(f))}</h3>
    <span class="fr-state">${DECISION[state]}${state === 'approved' && d?.choice ? `: ${esc(d.choice)}` : ''}</span>
  </div>
  <p class="fr-src">${rname ? `מתכון: ${esc(rname)}` : 'כללי — לא משויך למתכון'}</p>
  ${detail(f) ? `<p class="fr-detail">${esc(detail(f))}</p>` : ''}
  ${values}
  ${src.length ? `<p class="fr-src">מקור: ${src.map((x) => `<bdi>${esc(typeof x === 'string' ? x : x.id || x.file || '')}</bdi>`).join(', ')}</p>` : ''}
  <label class="fr-note-l">הערת המדריך<textarea class="fr-note" rows="2" data-fr-note="${id}">${esc(d?.note || '')}</textarea></label>
  <div class="fr-actions">
    <button type="button" class="btn btn-ok" data-fr-act="approved" data-id="${id}" aria-pressed="${state === 'approved'}">אשר</button>
    <button type="button" class="btn sec btn-no" data-fr-act="rejected" data-id="${id}" aria-pressed="${state === 'rejected'}">דחה</button>
    ${state !== 'pending' ? `<button type="button" class="btn sec" data-fr-act="pending" data-id="${id}">החזר לממתין</button>` : ''}
  </div>
</li>`;
}

/** קובץ ייצוא. */
export function exportDecisions(decisions, findings) {
  const ids = new Set(findings.map((f) => f.id));
  const clean = Object.fromEntries(Object.entries(decisions).filter(([id, d]) => ids.has(id) && d && d.decision !== 'pending'));
  return JSON.stringify({ type: EXPORT_TYPE, version: 1, exportedAt: new Date().toISOString(), decisions: clean }, null, 2);
}

/**
 * מיזוג קובץ ייבוא: החלטה חדשה יותר (לפי at) גוברת. ממצאים שלא קיימים בקובץ הנתונים נדחים.
 * @returns {{ decisions: object, added: number, updated: number, skipped: number }}
 */
export function mergeDecisions(current, text, findings) {
  let obj;
  try { obj = JSON.parse(text); } catch { throw new Error('הקובץ אינו JSON תקין.'); }
  if (!obj || obj.type !== EXPORT_TYPE || !obj.decisions || typeof obj.decisions !== 'object') throw new Error('זה לא קובץ החלטות של Marocco\'s Beer.');
  const byId = new Map(findings.map((f) => [f.id, f]));
  const out = { ...current };
  let added = 0, updated = 0, skipped = 0;
  for (const [id, d] of Object.entries(obj.decisions)) {
    const f = byId.get(id);
    if (!f || !d || !['approved', 'rejected'].includes(d.decision)) { skipped++; continue; }
    // בחירה שאינה אחת מהאפשרויות בקובץ הנתונים — לא מקבלים
    if (d.decision === 'approved' && needsChoice(f) && !opts(f).includes(d.choice)) { skipped++; continue; }
    const cur = out[id];
    if (!cur) { out[id] = sanitize(d); added++; }
    else if ((Date.parse(d.at) || 0) > (Date.parse(cur.at) || 0)) { out[id] = sanitize(d); updated++; }
    else skipped++;
  }
  return { decisions: out, added, updated, skipped };
}

const sanitize = (d) => ({ decision: d.decision, choice: typeof d.choice === 'string' ? d.choice.slice(0, 500) : '', note: String(d.note || '').slice(0, 2000), at: d.at || new Date().toISOString() });

/**
 * חיבור אירועים.
 * @param {HTMLElement} root
 * @param {object} a adapters:
 *   findings: array
 *   getDecisions(): object
 *   setDecisions(next: object): void
 *   toast(msg): void
 *   download(filename, text): void
 *   recipeName?(id): string
 * @param {AbortSignal} [signal]
 */
export function mount(root, a, signal) {
  let filter = 'pending';
  const paint = () => { root.innerHTML = render(a.findings, a.getDecisions(), filter, a.recipeName || (() => '')); };
  paint();
  const on = (ev, fn) => root.addEventListener(ev, fn, signal ? { signal } : undefined);

  on('click', (e) => {
    const t = e.target.closest('[data-fr-filter],[data-fr-act]');
    if (!t || t.matches('input')) return;
    if (t.dataset.frFilter) { filter = t.dataset.frFilter; paint(); root.querySelector(`[data-fr-filter="${filter}"]`)?.focus(); return; }
    const act = t.dataset.frAct;
    if (act === 'export') { a.download(`mb-findings-decisions-${new Date().toISOString().slice(0, 10)}.json`, exportDecisions(a.getDecisions(), a.findings)); return; }
    if (['approved', 'rejected', 'pending'].includes(act)) {
      const id = t.dataset.id;
      const f = a.findings.find((x) => x.id === id);
      const next = { ...a.getDecisions() };
      const q = (attr) => root.querySelector(`[${attr}="${CSS.escape(id)}"]`);
      const note = q('data-fr-note')?.value || '';
      if (act === 'pending') delete next[id];
      else {
        const choice = act === 'approved' && f ? (needsChoice(f) ? (q('data-fr-choice')?.value || '') : opts(f).join(' · ')) : '';
        next[id] = { decision: act, choice, note, at: new Date().toISOString() };
      }
      a.setDecisions(next);
      a.toast(act === 'pending' ? 'הפריט הוחזר לממתין' : `הפריט ${DECISION[act]}`);
      paint();
      root.querySelector('.fr-list')?.focus();
    }
  });

  // שמירת הערה בלי לשנות את ההחלטה
  on('change', async (e) => {
    const t = e.target;
    if (t.matches('[data-fr-note]')) {
      const id = t.dataset.frNote;
      const cur = a.getDecisions()[id];
      if (cur) a.setDecisions({ ...a.getDecisions(), [id]: { ...cur, note: t.value } });
      return;
    }
    if (t.matches('[data-fr-act="import"]') && t.files?.[0]) {
      try {
        const r = mergeDecisions(a.getDecisions(), await t.files[0].text(), a.findings);
        a.setDecisions(r.decisions);
        a.toast(`יובאו ${r.added} חדשות, עודכנו ${r.updated}, דולגו ${r.skipped}`);
        paint();
      } catch (err) { a.toast(err.message); }
      t.value = '';
    }
  });
}
