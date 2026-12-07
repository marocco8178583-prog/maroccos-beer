// דף מדבקות QR להדפסה (#/qr, 1.7.0): קוד לכל בירה, להדבקה על הבקבוק, על התווית או על שולחן הסדנה.
import { esc } from '../util.js';
import { labelItems, qrSrc, qrTarget } from '../features/carousel.js';

export function render() {
  const items = labelItems();
  return `<div class="no-print"><div class="page-hero"><h1>קודי QR לבקבוקים</h1>
    <p class="lead">מדפיסים, גוזרים ומדביקים על הבקבוק או ליד התווית. סריקה בטלפון פותחת את המתכון של הבירה, עם המדידות ואחוז האלכוהול.</p></div>
    <div class="row" style="margin-bottom:14px"><button class="btn gold" type="button" data-print="">🖨️ הדפסה</button>
      <label class="check" style="margin:0"><input type="checkbox" id="qrNames" checked> <span>שם הבירה מתחת לקוד</span></label>
      <label class="f" for="qrSize" style="margin:0 8px 0 0">גודל</label><select id="qrSize" style="width:auto"><option value="3">3 ס״מ</option><option value="4" selected>4 ס״מ</option><option value="5">5 ס״מ</option></select></div>
    <p class="small muted">בחלון ההדפסה: גודל "100%" (בלי התאמה לעמוד), כדי שהקודים יצאו בגודל שנבחר. קוד של 3 ס״מ ומעלה נסרק בקלות.</p></div>
  <ul class="qr-sheet" id="qrSheet" style="--qr:4cm">${items.map((it) => `<li class="qr-card"><img src="${qrSrc(it.id)}" alt="קוד QR: ${esc(it.name)}"><b class="qr-name">${esc(it.name)}</b><small class="qr-url" dir="ltr">${esc(qrTarget(it).replace('https://', ''))}</small></li>`).join('')}</ul>`;
}

export function mount(root, _p, signal) {
  const sheet = root.querySelector('#qrSheet');
  root.querySelector('#qrSize').addEventListener('change', (e) => sheet.style.setProperty('--qr', e.target.value + 'cm'), { signal });
  root.querySelector('#qrNames').addEventListener('change', (e) => sheet.classList.toggle('no-names', !e.target.checked), { signal });
}
