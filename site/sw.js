// Service Worker — עבודה לא מקוונת אחרי הביקור הראשון.
// צילומי המסך המקוריים נשמרים במטמון רק כשנצפים (לא מראש), כדי לחסוך מקום בנייד.
const VERSION = 'mb-v1.10.2';
const SHELL = [
  'js/features/carousel.js',
  'js/features/lineup.js',
  'js/views/mybeer.js',
  'js/views/qr.js',
  'js/views/gift.js',
  'js/views/mylabel.js',
  'assets/qr/events.svg',
  'assets/qr/amber-ale.svg',
  'assets/qr/bavarian-wheat.svg',
  'assets/qr/wheat-mint.svg',
  'assets/qr/belgian-blond.svg',
  'assets/qr/american-ipa.svg',
  'assets/qr/double-neipa.svg',
  'assets/qr/apple-cider.svg',
  'assets/qr/cherry-cider.svg',
  'assets/qr/mango-cider.svg',
  'assets/labels/amber-ale-front.webp',
  'assets/labels/bavarian-wheat-front.webp',
  'assets/labels/wheat-mint-front.webp',
  'assets/labels/belgian-blond-front.webp',
  'assets/labels/american-ipa-front.webp',
  'assets/labels/double-neipa-front.webp',
  'assets/labels/apple-cider-front.webp',
  'assets/labels/cherry-cider-front.webp',
  'assets/labels/mango-cider-front.webp',
  'js/features/contact-popup.js', 'js/features/workshop-info.js', 'js/features/next-workshop.js',
  'js/site-config.js',
  'js/contact-ui.js',
  'js/views/contact.js',
  'js/views/about.js',
  'js/views/public.js',
  'js/backend/config.js',
  'js/backend/supa.js',
  'js/views/cloud-ui.js',
  'js/views/auth.js',
  'js/views/account.js',
  'js/views/events.js',
  'js/views/journal.js',
  'js/views/manage.js',
  'js/views/legal.js',
"./",
"index.html",
"manifest.webmanifest",
"css/styles.css",
"js/app.js",
"js/chart.js",
"js/components.js",
"js/data.js",
"js/i18n.js",
"js/photodb.js",
"js/store.js",
"js/timers.js",
"js/util.js",
"js/zip.js",
"js/features/abv-safe.js",
"js/features/findings-review.js",
"js/features/import-guard.js",
"js/features/offline-original.js",
"js/features/reminders.js",
"js/views/admin.js",
"js/views/equipment.js",
"js/views/home.js",
"js/views/recipes.js",
"js/views/tools.js",
"js/views/workshop.js",
"data/equipment.json",
"data/equipment_details.json",
"data/photo_findings.json",
"data/photos.json",
"data/photos_manifest.json",
"data/recipes.json",
"assets/icons/apple-touch-icon.png",
"assets/illustrations/photo-unavailable.svg",
"assets/photos/ui/cat-equipment.jpg",
"assets/photos/ui/cat-flavors.jpg",
"assets/photos/ui/cat-ingredients.jpg",
"assets/photos/ui/cat-recipes.jpg",
"assets/photos/ui/hero.jpg",
"assets/photos/ui/logo-mug.jpg",
"assets/photos/ui/stage-1-plan.jpg",
"assets/photos/ui/stage-2-mash.jpg",
"assets/photos/ui/stage-3-boil.jpg",
"assets/photos/ui/stage-4-cool.jpg",
"assets/photos/ui/stage-5-ferment.jpg",
"assets/photos/ui/stage-6-bottle.jpg",
"assets/photos/ui/stage-7-carbonate.jpg",
"assets/photos/ui/stage-8-cheers.jpg",
"js/views/ingredients.js",
"assets/photos/stages/brew.jpg",
"assets/photos/stages/ferment.jpg",
"assets/photos/stages/bottle.jpg",
"assets/photos/stages/carbonate.jpg",
"assets/photos/stages/cheers.jpg",
"assets/photos/stages/equipment.jpg",
"assets/icons/icon-192.png",
"assets/icons/icon-512.png",
"assets/icons/maskable-512.png",
"assets/photos/crops/IMG_1008.jpg",
"assets/photos/crops/IMG_1010.jpg",
"assets/photos/crops/IMG_1012.jpg",
"assets/photos/crops/IMG_1013.jpg",
"assets/photos/crops/IMG_1014.jpg",
"assets/photos/crops/IMG_1015.jpg",
"assets/photos/crops/IMG_1016.jpg",
"assets/photos/crops/IMG_1017.jpg",
"assets/photos/crops/IMG_1018.jpg",
"assets/photos/crops/IMG_1020.jpg",
"assets/photos/crops/IMG_1021.jpg",
"assets/photos/crops/IMG_1022.jpg",
"assets/photos/crops/IMG_1023.jpg",
"assets/photos/crops/IMG_1024.jpg",
"assets/photos/crops/IMG_1025.jpg",
"assets/photos/crops/IMG_1026.jpg",
"assets/photos/crops/IMG_1027.jpg",
"assets/photos/crops/IMG_1028.jpg",
"assets/photos/crops/IMG_1029.jpg",
"assets/photos/crops/IMG_1030.jpg",
"assets/photos/crops/IMG_1032.jpg",
"assets/photos/crops/IMG_1033.jpg",
"assets/photos/crops/IMG_1034a.jpg",
"assets/photos/crops/IMG_1034b.jpg",
"assets/photos/crops/IMG_1035a.jpg",
"assets/photos/crops/IMG_1035b.jpg",
"assets/photos/crops/IMG_1040.jpg",
"assets/photos/crops/IMG_1043.jpg",
"assets/photos/crops/IMG_1044.jpg",
"assets/photos/crops/IMG_1045.jpg",
"assets/photos/crops/IMG_1049.jpg",
"assets/photos/crops/IMG_1050.jpg",
"assets/photos/crops/IMG_1051.jpg",
"assets/photos/crops/IMG_20261214.jpg",
"assets/photos/crops/IPA_20261215.jpg"
];
// גופן Heebo (מקומי). נשמר במטמון בנפרד: אם קובץ חסר, ההתקנה לא נכשלת והאתר עובר לגופן הגיבוי.
const FONTS = ['assets/fonts/heebo-hebrew-wght-normal.woff2', 'assets/fonts/heebo-latin-wght-normal.woff2'];
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then(async (c) => {
    await c.addAll(SHELL);
    await Promise.all(FONTS.map((f) => fetch(f).then((r) => (r.ok ? c.put(f, r) : null)).catch(() => null)));
  }).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const req = e.request;
  const u = new URL(req.url);
  if (req.method !== 'GET' || u.origin !== location.origin) return;
  // נתוני חשבון לעולם לא נשמרים במטמון (Supabase נמצא בדומיין אחר ולכן לא מגיע לכאן בכלל; זו הגנה נוספת לפרוקסי באותו דומיין)
  if (/^\/(auth|rest|storage|functions)\/v1\//.test(u.pathname) || req.headers.has('authorization')) return;
  // נתונים: רשת קודם, מטמון כגיבוי. שאר הקבצים: מטמון קודם ועדכון ברקע.
  const isData = req.url.includes('/data/');
  e.respondWith(caches.open(VERSION).then(async (c) => {
    const hit = await c.match(req, { ignoreSearch: true });
    const net = fetch(req).then((r) => { if (r && r.ok) c.put(req, r.clone()); return r; }).catch(() => null);
    e.waitUntil(net.then(() => {})); // העדכון ברקע נשמר גם אחרי שהתשובה מהמטמון כבר נשלחה
    if (isData) { const r = await net; return (r && r.ok ? r : null) || hit || r || Response.error(); }
    return hit || (await net) || Response.error();
  }));
});

// לחיצה על התראת טיימר: פותחים את האפליקציה (או מתמקדים בלשונית פתוחה) בעמוד הטיימרים
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const url = new URL((e.notification.data && e.notification.data.url) || './', self.registration.scope).href;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((cs) => {
    const c = cs.find((x) => x.url.startsWith(self.registration.scope));
    if (c) { if ('navigate' in c) c.navigate(url).catch(() => {}); return c.focus(); }
    return self.clients.openWindow(url);
  }));
});
