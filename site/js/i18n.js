// מחרוזות ממשק — עברית כברירת מחדל; מבנה מוכן להוספת אנגלית בעתיד (STR.en).
import { get } from './store.js';
export const STR = {
  he: {
    unverified: 'טרם אומת', needsApproval: 'דורש אישור', prev: 'הקודם', next: 'הבא', markDone: 'סימון השלמת שלב',
    present: 'מסך גדול', print: 'הדפסה', save: 'שמירה', beer: 'בירה', cider: 'סיידר', draft: 'טיוטה מהצילומים'
  },
  en: {}
};
export const t = (k) => (STR[get().settings.lang] || {})[k] || STR.he[k] || k;
