// לקוח Supabase קטן מבוסס fetch (Auth + REST + RPC), בלי ספריות חיצוניות.
// הסשן נשמר ב-localStorage['maroccos-beer:auth'] — לא חלק מגיבוי הנתונים המקומי, ולא נשמר במטמון ה-Service Worker.
// אסור לכתוב טוקנים ללוג.
import { supabaseConfig, isConfigured } from './config.js';

const SESSION_KEY = 'maroccos-beer:auth';
const listeners = new Set();
let session = readSession();
let refreshing = null;

function readSession() {
  try { const s = JSON.parse(localStorage.getItem(SESSION_KEY) || 'null'); return s && s.access_token && s.refresh_token ? s : null; } catch { return null; }
}
function writeSession(s) {
  session = s;
  try { if (s) localStorage.setItem(SESSION_KEY, JSON.stringify(s)); else localStorage.removeItem(SESSION_KEY); } catch { /* מצב פרטי */ }
  listeners.forEach((f) => { try { f(currentUser()); } catch { /* */ } });
}
// שינוי בלשונית אחרת (התחברות/התנתקות)
try { window.addEventListener('storage', (e) => { if (e.key === SESSION_KEY) { session = readSession(); listeners.forEach((f) => f(currentUser())); } }); } catch { /* */ }

export const onAuthChange = (f) => { listeners.add(f); return () => listeners.delete(f); };
export const currentUser = () => (session ? session.user : null);
// 1.5.30: סינון לשורות של המשתמש המחובר בלבד. גם אם ההרשאות במסד נותנות לאדמין לקרוא הכול,
// בעמודים האישיים (החשבון, היומן, ההרשמות שלי) מוצגים רק הנתונים שלו. בלי משתמש — מסנן שלא מחזיר כלום.
export const mine = () => ({ user_id: `eq.${currentUser()?.id || '00000000-0000-0000-0000-000000000000'}` });
export const isLoggedIn = () => !!session;
export { isConfigured };

// ---------- שגיאות ----------
export class ApiError extends Error {
  constructor(message, { status = 0, code = '' } = {}) { super(message); this.status = status; this.code = code; }
}
const HE = {
  invalid_credentials: 'האימייל או הסיסמה שגויים.',
  'Invalid login credentials': 'האימייל או הסיסמה שגויים.',
  email_not_confirmed: 'עוד לא אישרת את כתובת האימייל. בדקו את תיבת הדואר (וגם את הספאם).',
  'Email not confirmed': 'עוד לא אישרת את כתובת האימייל. בדקו את תיבת הדואר (וגם את הספאם).',
  user_already_exists: 'כבר קיים חשבון עם האימייל הזה. אפשר להתחבר או לאפס סיסמה.',
  'User already registered': 'כבר קיים חשבון עם האימייל הזה. אפשר להתחבר או לאפס סיסמה.',
  weak_password: 'הסיסמה חלשה מדי. נדרשים לפחות 8 תווים.',
  over_email_send_rate_limit: 'נשלחו יותר מדי הודעות. נסו שוב בעוד כמה דקות.',
  over_request_rate_limit: 'יותר מדי ניסיונות. נסו שוב בעוד כמה דקות.',
  same_password: 'הסיסמה החדשה זהה לישנה.',
  already_booked: 'כבר נרשמת לסדנה הזו.',
  workshop_unavailable: 'הסדנה לא זמינה להרשמה.',
  workshop_started: 'הסדנה כבר התחילה.',
  no_booking: 'לא נמצאה הרשמה לביטול.',
  forbidden: 'אין הרשאה לפעולה הזו.',
  capacity_below_confirmed: 'אי אפשר להוריד את מספר המקומות מתחת למספר הנרשמים המאושרים.',
  not_authenticated: 'צריך להתחבר כדי לבצע את הפעולה.',
  brew_logs_fg_le_og: 'FG לא יכול להיות גבוה מ-OG.',
  session_expired: 'החיבור פג. נא להתחבר מחדש.'
};
export function heError(err) {
  if (!err) return 'שגיאה לא ידועה.';
  if (err.name === 'TypeError' || err.code === 'network') return 'אין חיבור לשרת. בדקו את החיבור לאינטרנט ונסו שוב.';
  for (const k of [err.code, err.message]) if (k && HE[k]) return HE[k];
  for (const k of Object.keys(HE)) if (err.message && err.message.includes(k)) return HE[k];
  if (err.status === 401 || err.status === 403) return 'אין הרשאה לפעולה הזו.';
  if (err.status >= 500) return 'תקלה בשרת. נסו שוב מאוחר יותר.';
  return err.message || 'שגיאה לא ידועה.';
}

// ---------- בקשות ----------
async function raw(path, { method = 'GET', body, headers = {}, auth = true, signal } = {}) {
  if (!isConfigured()) throw new ApiError('השירות עוד לא הוגדר.', { code: 'not_configured' });
  const { url, anonKey } = supabaseConfig();
  const h = { apikey: anonKey, ...headers };
  if (body !== undefined) h['Content-Type'] = 'application/json';
  if (auth) {
    const had = !!session;
    const tok = await accessToken();
    // הסשן פג ולא חודש: לא ממשיכים כאורח בשקט
    if (had && !tok) throw new ApiError('session_expired', { status: 401, code: 'session_expired' });
    // מפתח publishable חדש (sb_publishable_...) אינו JWT ולא נשלח ב-Authorization: בלי סשן שולחים רק apikey.
    // מפתח anon ישן (JWT, מתחיל ב-eyJ) נשלח גם ב-Authorization, כמו ב-supabase-js.
    if (tok) h.Authorization = `Bearer ${tok}`;
    else if (/^eyJ/.test(anonKey)) h.Authorization = `Bearer ${anonKey}`;
  }
  let res;
  try { res = await fetch(url + path, { method, headers: h, body: body === undefined ? undefined : JSON.stringify(body), signal, cache: 'no-store', credentials: 'omit' }); }
  catch (e) { if (e.name === 'AbortError') throw e; throw new ApiError('network', { code: 'network' }); }
  const text = await res.text();
  let data = null; try { data = text ? JSON.parse(text) : null; } catch { data = text; }
  if (!res.ok) {
    const code = (data && (data.error_code || data.code || data.error)) || '';
    const msg = (data && (data.msg || data.message || data.error_description || data.error)) || res.statusText;
    if (res.status === 401 && auth && session && /jwt|token/i.test(String(msg))) { writeSession(null); throw new ApiError('session_expired', { status: 401, code: 'session_expired' }); }
    throw new ApiError(String(msg), { status: res.status, code: String(code) });
  }
  return data;
}

function store(tok) {
  const expires_at = tok.expires_at || Math.floor(Date.now() / 1000) + (tok.expires_in || 3600);
  writeSession({ access_token: tok.access_token, refresh_token: tok.refresh_token, expires_at, user: slimUser(tok.user) });
}
const slimUser = (u) => (u ? { id: u.id, email: u.email, email_confirmed_at: u.email_confirmed_at || u.confirmed_at || null, display_name: (u.user_metadata && u.user_metadata.display_name) || '' } : null);

async function accessToken() {
  if (!session) return null;
  if (session.expires_at - 60 > Date.now() / 1000) return session.access_token;
  if (!refreshing) {
    refreshing = (async () => {
      try {
        const tok = await raw('/auth/v1/token?grant_type=refresh_token', { method: 'POST', body: { refresh_token: session.refresh_token }, auth: false });
        store(tok);
      } catch (e) { if (e.code !== 'network') writeSession(null); }
      finally { refreshing = null; }
    })();
  }
  await refreshing;
  return session ? session.access_token : null;
}

// כתובת החזרה מקישורי אימייל: שורש האתר (ה-hash router מטופל ב-consumeAuthRedirect)
const redirectTo = () => location.origin + location.pathname;

// ---------- Auth ----------
export async function signUp({ email, password, displayName }) {
  const data = await raw(`/auth/v1/signup?redirect_to=${encodeURIComponent(redirectTo())}`, { method: 'POST', body: { email, password, data: { display_name: displayName } }, auth: false });
  // כשאימות אימייל מופעל (ברירת המחדל) אין סשן עד שהמשתמש לוחץ על הקישור
  if (data && data.access_token) { store(data); return { confirmed: true }; }
  // Supabase מחזיר משתמש "מזויף" בלי identities כשהאימייל כבר רשום (כדי לא לחשוף) — מציגים אותה הודעה
  return { confirmed: false };
}
export async function signIn({ email, password }) {
  const tok = await raw('/auth/v1/token?grant_type=password', { method: 'POST', body: { email, password }, auth: false });
  store(tok);
  return currentUser();
}
export async function signOut() {
  try { if (session) await raw('/auth/v1/logout', { method: 'POST' }); } catch { /* מתנתקים מקומית בכל מקרה */ }
  writeSession(null);
}
export const resendConfirmation = (email) => raw(`/auth/v1/resend?redirect_to=${encodeURIComponent(redirectTo())}`, { method: 'POST', body: { type: 'signup', email }, auth: false });
export const requestPasswordReset = (email) => raw(`/auth/v1/recover?redirect_to=${encodeURIComponent(redirectTo())}`, { method: 'POST', body: { email }, auth: false });
export async function updatePassword(password) { await raw('/auth/v1/user', { method: 'PUT', body: { password } }); }
export async function refreshUser() {
  if (!session) return null;
  try { const u = await raw('/auth/v1/user'); if (session) writeSession({ ...session, user: slimUser(u) }); }
  catch (e) { if (e.code === 'session_expired') return null; }
  return currentUser();
}

// קישור מהאימייל (אימות הרשמה / איפוס סיסמה) מגיע כ-#access_token=...&type=... או #error=...
// נקרא לפני הניתוב: שומר סשן, מנקה את הטוקנים מהכתובת ומחזיר לאן לנווט.
export function consumeAuthRedirect() {
  const h = location.hash.replace(/^#\/?/, '');
  if (!/(^|&)(access_token|error|error_code)=/.test(h)) return null;
  const p = new URLSearchParams(h);
  let result;
  if (p.get('error') || p.get('error_code')) {
    const code = p.get('error_code') || p.get('error');
    result = { route: '#/login', error: code === 'otp_expired' ? 'הקישור פג תוקף או כבר נוצל. אפשר לבקש קישור חדש.' : (p.get('error_description') || 'הקישור לא תקין.').replace(/\+/g, ' ') };
  } else {
    const type = p.get('type');
    store({ access_token: p.get('access_token'), refresh_token: p.get('refresh_token'), expires_in: Number(p.get('expires_in')) || 3600, expires_at: Number(p.get('expires_at')) || 0, user: null });
    result = type === 'recovery' ? { route: '#/reset-password', message: 'אפשר לבחור סיסמה חדשה.' } : { route: '#/account', message: 'כתובת האימייל אומתה. ברוכים הבאים!' };
  }
  history.replaceState(null, '', location.pathname + location.search + result.route);
  return result;
}

// ---------- REST / RPC ----------
const q = (params) => Object.entries(params).filter(([, v]) => v !== undefined && v !== null).map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`).join('&');
export const select = (table, params = {}, opts) => raw(`/rest/v1/${table}?${q({ select: '*', ...params })}`, opts);
export const insert = (table, rows, opts) => raw(`/rest/v1/${table}`, { method: 'POST', body: rows, headers: { Prefer: 'return=representation' }, ...opts });
export const upsert = (table, rows, opts) => raw(`/rest/v1/${table}`, { method: 'POST', body: rows, headers: { Prefer: 'return=representation,resolution=merge-duplicates' }, ...opts });
export const patch = (table, filter, values, opts) => raw(`/rest/v1/${table}?${q(filter)}`, { method: 'PATCH', body: values, headers: { Prefer: 'return=representation' }, ...opts });
export const remove = (table, filter, opts) => raw(`/rest/v1/${table}?${q(filter)}`, { method: 'DELETE', headers: { Prefer: 'return=representation' }, ...opts });
export const rpc = (fn, args = {}, opts) => raw(`/rest/v1/rpc/${fn}`, { method: 'POST', body: args, ...opts });

// ---------- עזרים ----------
let adminCache = { uid: null, v: false };
export async function isAdmin() {
  const u = currentUser(); if (!u) return false;
  if (adminCache.uid === u.id) return adminCache.v;
  const rows = await select('user_roles', { select: 'role', user_id: `eq.${u.id}` });
  adminCache = { uid: u.id, v: Array.isArray(rows) && rows.some((r) => r.role === 'admin') };
  return adminCache.v;
}
onAuthChange(() => { adminCache = { uid: null, v: false }; });

// פרופיל: נוצר בצד הלקוח אחרי ההתחברות הראשונה (בלי טריגר על auth.users)
export async function ensureProfile() {
  const u = currentUser(); if (!u) return null;
  const rows = await select('profiles', { id: `eq.${u.id}` });
  if (rows && rows[0]) return rows[0];
  const name = (u.display_name || (u.email || '').split('@')[0] || 'משתמש').slice(0, 80);
  try { const r = await insert('profiles', { id: u.id, display_name: name }); return r && r[0]; }
  catch (e) { if (e.status === 409) { const again = await select('profiles', { id: `eq.${u.id}` }); return again && again[0]; } throw e; }
}
