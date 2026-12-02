// חיבור ל-Supabase (פרויקט נפרד ל-Marocco's Beer).
// ממלאים אחרי יצירת הפרויקט: Project Settings → API → Project URL ו-anon/publishable key.
// המפתח הזה ציבורי בכוונה (ההגנה היא RLS במסד). אסור לשים כאן service_role או כל סוד אחר.
// הוגדר ב-24.11.2026: פרויקט maroccos-beer בחשבון Supabase נפרד. כשהשדות ריקים, מסכי הענן (התחברות, סדנאות, יומן בענן, ניהול) מציגים "לא זמין עדיין", ושאר האתר עובד כרגיל.
export const SUPABASE = {
  url: 'https://lycyafkordmisnutyhak.supabase.co',
  anonKey: 'sb_publishable_blnENilU6_vRPMdmFQLbWg_lG3bUgtQ'   // publishable key (ציבורי)
};

// בדיקות מקומיות בלבד: אפשר לעקוף דרך localStorage['maroccos-beer:supabase-dev'] = '{"url":"...","anonKey":"..."}'
// (עובד רק ב-localhost, כדי שלא ניתן יהיה להפנות את האתר החי לשרת אחר)
export function supabaseConfig() {
  try {
    if (/^(localhost|127\.0\.0\.1)$/.test(location.hostname)) {
      const dev = JSON.parse(localStorage.getItem('maroccos-beer:supabase-dev') || 'null');
      if (dev && dev.disabled) return { url: '', anonKey: '' }; // בדיקות: מצב "לא מוגדר"
      if (dev && dev.url && dev.anonKey) return { url: String(dev.url).replace(/\/+$/, ''), anonKey: String(dev.anonKey) };
    }
  } catch { /* */ }
  return { url: SUPABASE.url.replace(/\/+$/, ''), anonKey: SUPABASE.anonKey };
}
export const isConfigured = () => { const c = supabaseConfig(); return /^https?:\/\//.test(c.url) && !!c.anonKey; };
