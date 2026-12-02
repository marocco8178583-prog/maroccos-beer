// Marocco's Beer 1.2.0 — פתיחת "צילום המסך המקורי" כשאין אינטרנט.
// תמונות ב-assets/photos/original/ לא נשמרות במטמון מראש (גדולות מדי), לכן בלי רשת הקישור נכשל.
// הפונקציה בודקת לפני הפתיחה ומציגה הודעה במקום דף שגיאה.

/** @returns {Promise<boolean>} true אם נפתח */
export async function openOriginal(url, toast) {
  let cached = false;
  try { cached = !!(await caches.match(url)); } catch { /* אין Cache API */ }
  if (!navigator.onLine && !cached) {
    toast('צילום המקור זמין רק עם אינטרנט. התמונה המוקטנת שמורה במכשיר.');
    return false;
  }
  window.open(url, '_blank', 'noopener');
  return true;
}

/** יירוט קישורי מקור: <a data-original href="..."> או קישור לתיקיית original */
export function interceptOriginalLinks(root, toast) {
  root.addEventListener('click', (e) => {
    const a = e.target.closest('a[data-original], a[href*="photos/original/"]');
    if (!a || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey) return;
    // עם רשת — משאירים לדפדפן את ההתנהגות הרגילה (פתיחה בלשונית חדשה)
    if (navigator.onLine) return;
    e.preventDefault();
    openOriginal(a.href, toast);
  });
}
