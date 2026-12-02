// Marocco's Beer 1.2.0 — בדיקת קובץ גיבוי לפני שחזור.
// נקרא ב-admin.js לפני ה-confirm של השחזור (ולפני importJSON),
// כדי להזהיר כשהגיבוי מגרסה חדשה יותר או כשיש בו שדות שיימחקו בשקט ב-merge().

/**
 * @param {any} obj           התוכן של backup.json אחרי JSON.parse
 * @param {{schema:number, defaults?:object}} opts
 * @returns {{ ok: boolean, error?: string, warnings: string[], fromSchema: number|null }}
 */
export function checkBackup(obj, { schema, defaults }) {
  const warnings = [];
  if (!obj || typeof obj !== 'object') return { ok: false, error: 'הקובץ אינו גיבוי תקין.', warnings, fromSchema: null };
  const data = obj.data && typeof obj.data === 'object' ? obj.data : obj;
  if (!Array.isArray(data.workshops) && (typeof data.workshops !== 'object' || data.workshops === null)) {
    return { ok: false, error: 'בקובץ אין נתוני סדנאות — זה לא גיבוי של Marocco\'s Beer.', warnings, fromSchema: null };
  }

  const raw = obj.schema ?? data.schema ?? null;
  const fromSchema = raw !== null && Number.isFinite(Number(raw)) ? Number(raw) : null;
  if (fromSchema === null) warnings.push('לא מצוינת בקובץ גרסת נתונים — ייתכן שזה גיבוי ישן מאוד.');
  else if (fromSchema > schema) warnings.push(`הגיבוי נוצר בגרסה חדשה יותר של האפליקציה (נתונים ${fromSchema}, כאן ${schema}). חלק מהמידע עלול לא להישמר. מומלץ לעדכן את האפליקציה קודם.`);

  if (defaults && typeof defaults === 'object') {
    const known = new Set(Object.keys(defaults));
    const unknown = Object.keys(data).filter((k) => !known.has(k) && k !== 'schema');
    if (unknown.length) warnings.push(`השדות האלה לא מוכרים בגרסה הזו ולא יישמרו: ${unknown.join(', ')}`);
  }
  return { ok: true, warnings, fromSchema };
}

/** טקסט ל-confirm: האזהרות + שאלת האישור הקיימת. */
export function confirmText(result, baseQuestion) {
  if (!result.warnings.length) return baseQuestion;
  return `שים לב:\n• ${result.warnings.join('\n• ')}\n\n${baseQuestion}`;
}
