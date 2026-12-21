// עמודים ציבוריים מגרסה 1.4.0: הבירות שלנו וחנות בקרוב. סדנאות, אזור אישי ויומן עברו ב-1.5.0 ל-events.js, account.js ו-journal.js.
// עמודי אודות וצור קשר עברו ל-views/about.js ו-views/contact.js.
import { esc } from '../util.js';
import { allRecipes } from '../data.js';
import { recipeCard } from '../components.js';
import * as api from '../backend/supa.js';
import { carouselHTML, labelItems, mountCarousel } from '../features/carousel.js';
const types=[['ערכות בישול למתחילים','תכנון ערכה לבישול הראשון'],['ערכות All Grain','ציוד וחומרי גלם לבישול מגרעינים'],['ציוד תסיסה וביקבוק','מכלים, הידרומטרים ובקבוקים'],['לתת, כשות ושמרים','חומרי גלם לבישול ביתי'],['סיידר ותמד','רעיונות לערכות פירות ודבש'],['שוברי סדנה','חוויה משותפת של בישול בירה'],['בירות וסיידרים','מוצרים עתידיים בכפוף להיתרים']];
export const shop=()=>`<section class="public-page"><h1>החנות שלנו — בקרוב</h1><p>אנחנו בונים קטלוג של ערכות, ציוד וחומרי גלם לבישול ביתי. כרגע אין באתר רכישה, מלאי או תשלום פעילים, ואין מכירת משקאות אלכוהוליים.</p><div class="public-grid" id="shopGrid">${types.map(([a,b])=>`<article class="public-card"><h2>${a}</h2><p>${b}</p><span class="small">בקרוב</span></article>`).join('')}</div><p><a class="btn" href="#/contact">התעניינות ופרטים</a></p></section>`;
// קטלוג מהשרת (רק פריטים שפורסמו). אם אין חיבור או שהקטלוג ריק — נשארת הרשימה הכללית.
export async function mountShop(root,_p,signal){
  if(!api.isConfigured())return;
  try{
    const rows=await api.select('products',{select:'id,title,category,description,image_url',order:'created_at.asc'});
    if(signal.aborted||!rows.length)return;
    root.querySelector('#shopGrid').innerHTML=rows.map((p)=>`<article class="public-card">${p.image_url&&/^https:\/\//.test(p.image_url)?`<img src="${esc(p.image_url)}" alt="" loading="lazy" class="shop-img">`:''}<h2>${esc(p.title)}</h2>${p.category?`<p class="small muted">${esc(p.category)}</p>`:''}<p>${esc(p.description)}</p><span class="small">בקרוב · לא למכירה באתר</span></article>`).join('');
  }catch{/* נשארת הרשימה הכללית */}
}
export const beersPage=()=>`<section class="public-page"><h1>הבירות והסיידרים שלנו</h1><p>סדרת הבישולים של Marocco’s Beer. פרטי מוצר ואחוזי אלכוהול כפופים לאימות לפני מכירה או פרסום מסחרי.</p>${carouselHTML(labelItems())}<p><a class="btn sec sm" href="#/qr">▦ קודי QR לבקבוקים — דף להדפסה</a></p><h2>כל המתכונים</h2><div class="grid">${allRecipes().map((r)=>recipeCard(r)).join('')}</div></section>`;

export function mountBeers(root,_p,signal){mountCarousel(root,signal);}
