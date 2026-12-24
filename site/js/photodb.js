// אחסון תמונות שהועלו במכשיר: קבצים (Blob) ב-IndexedDB — לא base64 בקוד.
const DB = 'maroccos-beer-photos', ST = 'files';
let dbp = null;
function db() {
  if (dbp) return dbp;
  dbp = new Promise((res, rej) => {
    try {
      const r = indexedDB.open(DB, 1);
      r.onupgradeneeded = () => r.result.createObjectStore(ST);
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
    } catch (e) { rej(e); }
  });
  const mine = dbp;
  mine.catch(() => { if (dbp === mine) dbp = null; }); // כשל בפתיחה — הניסיון הבא ינסה שוב
  return dbp;
}
async function tx(mode, fn) {
  const d = await db();
  return new Promise((res, rej) => { const t = d.transaction(ST, mode); const r = fn(t.objectStore(ST)); t.oncomplete = () => res(r && r.result); t.onerror = () => rej(t.error); t.onabort = () => rej(t.error || new Error('פעולת מסד התמונות בוטלה')); });
}
export const putFile = (id, blob) => tx('readwrite', (s) => s.put(blob, id));
export const delFile = (id) => tx('readwrite', (s) => s.delete(id));
export async function getURL(id) {
  try { const b = await tx('readonly', (s) => s.get(id)); return b ? URL.createObjectURL(b) : null; } catch { return null; }
}
// הקטנת תמונה לפני שמירה כדי לחסוך מקום
export async function shrink(file, max = 1600) {
  try {
    const bmp = await createImageBitmap(file);
    const k = Math.min(1, max / Math.max(bmp.width, bmp.height));
    const c = document.createElement('canvas'); c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
    c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
    return await new Promise((r) => c.toBlob((b) => r(b || file), 'image/jpeg', 0.85));
  } catch { return file; }
}
export async function hydrate(root = document) {
  for (const img of root.querySelectorAll('img[data-upload]')) {
    const u = await getURL(img.dataset.upload);
    if (u) { img.addEventListener('load', () => URL.revokeObjectURL(u), { once: true }); img.src = u; } else img.alt = 'התמונה אינה זמינה במכשיר זה';
  }
}

// גיבוי מלא: קבצי התמונות שהועלו כ-data URL בתוך קובץ ה-JSON
export async function getBlob(id) { try { return await tx('readonly', (s) => s.get(id)); } catch { return null; } }
const toDataURL = (blob) => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = () => rej(r.error); r.readAsDataURL(blob); });
export async function exportFiles(ids) {
  const files = {}; let missing = 0;
  for (const id of ids) { const b = await getBlob(id); if (b) files[id] = await toDataURL(b); else missing++; }
  return { files, missing };
}
function dataURLtoBlob(url) {
  const i = url.indexOf(','); const head = url.slice(5, i); const body = url.slice(i + 1);
  const type = head.split(';')[0] || 'application/octet-stream';
  if (!/;base64/i.test(head)) return new Blob([decodeURIComponent(body)], { type });
  const bin = atob(body); const a = new Uint8Array(bin.length);
  for (let k = 0; k < bin.length; k++) a[k] = bin.charCodeAt(k);
  return new Blob([a], { type });
}
export async function importFiles(files = {}, ids = null) {
  let n = 0;
  for (const [id, url] of Object.entries(files)) {
    if (ids && !ids.includes(id)) continue;
    if (typeof url !== 'string' || !url.startsWith('data:image/')) continue;
    const blob = dataURLtoBlob(url); // 1.5.29: לא fetch — מדיניות האבטחה (CSP) חוסמת fetch של data:
    await putFile(id, blob); n++;
  }
  return n;
}

// לגיבוי ZIP: קבצים גולמיים
export async function exportRaw(ids) {
  const out = []; let missing = 0;
  for (const id of ids) { const b = await getBlob(id); if (!b) { missing++; continue; } const ext = (b.type.split('/')[1] || 'jpg').replace('jpeg', 'jpg'); out.push({ id, name: `photos/${id}.${ext}`, type: b.type || 'image/jpeg', data: new Uint8Array(await b.arrayBuffer()) }); }
  return { files: out, missing };
}
