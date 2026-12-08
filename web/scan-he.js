// Multi-language (he default, en, ar, ru, am, fr), mobile-first, READ-ONLY scan page for Bosch Smart System (BES3).
// Uses the existing engine's connect() + readAll() and never calls any writer.
(function () {
  'use strict';
  const W = window.Bes3Workshop;
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const NF1 = new Intl.NumberFormat('en-US', { maximumFractionDigits: 1 });
  const NF0 = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });


  // ---------------------------------------------------------- i18n
  // Languages and strings come from one document, web/scan-strings.json (same
  // pattern as the Ginot site): the selector, lang/dir and the fallback all
  // derive from it. Hebrew is the default and the fallback language.
  const LANG_KEY = 'bes3-workshop-lang';
  const STRINGS_URL = 'web/scan-strings.json';
  // Embedded Hebrew fallback: every runtime string in Hebrew, used when web/scan-strings.json
  // cannot be loaded (offline, 404, bad JSON). tools/check-scan-he.mjs fails if this drifts from
  // the Hebrew column of the strings document.
  const FALLBACK_HE = {
    "title": "סריקת בוש Smart System (קריאה בלבד)",
    "skip": "דלג לתוכן",
    "h1": "סריקת מערכת בוש Smart System",
    "sub": "קריאה בלבד. הדף הזה לא כותב דבר לאופניים.",
    "connectH": "חיבור וסריקה",
    "stepsSum": "הוראות חיבור",
    "connect": "התחבר וסרוק",
    "connecting": "מתחבר...",
    "demo": "הדגמה (בלי אופניים)",
    "progAria": "התקדמות הסריקה",
    "resultsAria": "תוצאות הסריקה",
    "reading": "קורא נתונים... {p}%",
    "foot1": "הדף עובד כולו בדפדפן. שום נתון לא נשלח לשרת.",
    "foot2": "מבוסס על קוד קהילתי לא רשמי (bes3-workshop, reihlinstinct). לא קשור ל־Bosch.",
    "advSummary": "אפשרויות מתקדמות",
    "advLabel": "כדי להמשיך הקלד במדויק: [[b]]אני מקבל את התנאים[[/b]]",
    "advStatus": "הכפתור מושבת עד להקלדת הנוסח המדויק.",
    "advStatusOn": "הנוסח תקין. אפשר להמשיך.",
    "advGo": "המשך למצב מתקדם",
    "envTitle": "הדפדפן הזה לא יכול לסרוק",
    "envIos": "אייפון ואייפד לא תומכים בגישת USB מהדפדפן. השתמש בטלפון אנדרואיד עם Chrome, או במחשב עם Chrome או Edge.",
    "envFirefox": "Firefox לא תומך ב־WebUSB. פתח את הדף ב־Chrome (אנדרואיד או מחשב).",
    "envInsecure": "הדף לא נטען בחיבור מאובטח (https). WebUSB עובד רק ב־https או ב־localhost. פתח את הכתובת המלאה שמתחילה ב־https://.",
    "envNoUsb": "הדפדפן הזה לא חושף את WebUSB. השתמש ב־Chrome (לא דפדפן פנימי של אפליקציה כמו וואטסאפ, טלגרם או פייסבוק). אם אתה ב־Chrome, עדכן אותו בחנות Google Play.",
    "envOldChrome": "גרסת Chrome ישנה ({v}). מומלץ לעדכן.",
    "envUnknownOs": "לא זוהתה מערכת הפעלה מוכרת. אם החיבור נכשל, נסה Chrome על אנדרואיד.",
    "errNoSel.title": "לא נבחר מכשיר",
    "errNoSel.body": "סגרת את חלון הבחירה או שהוא היה ריק.",
    "errNoSel.steps": "ודא שהאופניים דולקים והכבל מחובר לבקר ולטלפון לפני הלחיצה.\nודא שהכבל הוא כבל נתונים. כבל טעינה בלבד לא יופיע ברשימה.\nאם החלון ריק: נסה כבל אחר, או מתאם OTG אחר, ולחץ שוב.\nבחלון הבחירה יופיע מכשיר של Bosch. בחר אותו ולחץ \"התחבר\".",
    "errNotFound.title": "לא נמצא מכשיר Bosch",
    "errNotFound.body": "הדפדפן לא מצא התקן USB של Bosch.",
    "errNotFound.steps": "ודא שהאופניים דולקים (נורית על הבקר).\nחבר מחדש את הכבל. אם יש מתאם OTG, בדוק שהוא מחובר היטב.\nנסה כבל נתונים אחר.",
    "errSecurity.title": "הגישה למכשיר נחסמה",
    "errSecurity.body": "אנדרואיד או הדפדפן חסמו את גישת ה־USB.",
    "errSecurity.steps": "כשמופיעה הודעה \"לאפשר ל־Chrome לגשת להתקן USB?\" לחץ אישור.\nבדוק בהגדרות האתר ב־Chrome שהרשאת USB לא חסומה.\nנתק וחבר את הכבל ונסה שוב.",
    "errBusy.title": "לא הצלחתי לתפוס את חיבור ה־USB",
    "errBusy.body": "המכשיר נמצא, אבל הטלפון או אפליקציה אחרת משתמשים בו.",
    "errBusy.steps": "סגור אפליקציות אחרות שעשויות לדבר עם האופניים (Bosch eBike Flow, כלי אבחון).\nנתק את הכבל, חכה כמה שניות, חבר שוב ולחץ \"התחבר\".\nאם זה חוזר, כבה והדלק את האופניים ונסה שוב.",
    "errState.title": "מצב חיבור לא תקין",
    "errState.body": "החיבור הקודם עוד פתוח.",
    "errState.steps": "רענן את הדף, נתק וחבר את הכבל ונסה שוב.",
    "errAck.title": "החיבור נפתח אבל האופניים לא מאשרים",
    "errAck.body": "הטלפון תפס את ה־USB, אבל הבקר לא ענה לפקודות. זה קורה כשהאופניים כבויים או כשהכבל/המתאם לא מעביר נתונים.",
    "errAck.steps": "ודא שהאופניים דולקים (לא רק מחוברים לכבל).\nנסה כבל נתונים אחר או מתאם OTG אחר.\nנתק את הכבל, חכה כמה שניות, חבר שוב ונסה.",
    "errTimeout.title": "האופניים לא ענו",
    "errTimeout.body": "החיבור נפתח אבל לא הגיעה תשובה.",
    "errTimeout.steps": "ודא שהאופניים דולקים ולא במצב שינה.\nחבר מחדש את הכבל ונסה שוב. אם זה נתקע באמצע, נתק וחבר והתחל מחדש.",
    "errGeneric.title": "החיבור נכשל",
    "errGeneric.body": "לא זוהתה סיבה ספציפית.",
    "errGeneric.steps": "הדלק את האופניים, חבר כבל נתונים ונסה שוב.\nרענן את הדף ונסה שוב.\nאם זה לא עוזר, העתק את פרטי השגיאה למטה ושלח אותם לתמיכה.",
    "techDetails": "פרטים טכניים",
    "connLost": "timeout: החיבור לאופניים אבד באמצע הסריקה",
    "comp.DriveUnit": "יחידת הינע",
    "comp.Battery": "סוללה",
    "comp.Battery2": "סוללה שנייה",
    "comp.RemoteControl": "בקר/צג",
    "comp.HeadUnit": "צג",
    "comp.ConnectModule": "ConnectModule",
    "comp.AntiLockBrakeSystem": "ABS",
    "comp.GearShift": "החלפת הילוכים",
    "issuesHead": "קודי תקלה (פרטי התקלה באנגלית, מאתר העזרה של Bosch):",
    "noDesc": "אין תיאור מובנה. פתח את הקישור.",
    "occ": "התרחשויות: ",
    "lastOcc": " · אחרונה: ",
    "unknown": "לא ידוע",
    "yes": "כן",
    "no": "לא",
    "notRead": "לא נקרא",
    "unclear": "לא ברור",
    "active": "פעיל",
    "off": "כבוי",
    "on": "דולק",
    "none": "אין",
    "notScanned": "לא נסרק",
    "demoBanner": "נתוני הדגמה, לא אופניים אמיתיים",
    "lightH": "תאורה (היעד שלך)",
    "lightUnkTitle": "מצב התאורה לא ידוע",
    "lightUnkDesc": "לא הצלחתי לקרוא את דגל התאורה מיחידת ההינע. נסה לסרוק שוב.",
    "lightOkTitle": "יציאת התאורה פתוחה",
    "lightOkDesc": "יחידת ההינע מוגדרת עם תאורה מותקנת. אין צורך לשלם או לכתוב כדי לפתוח אותה.",
    "lightBadTitle": "יציאת התאורה סגורה",
    "lightBadDesc": "יחידת ההינע מדווחת שאין תאורה מותקנת (BIKE_LIGHT_AVAILABLE = כבוי). זה בדיוק מה שצריך לפתוח כדי שפנסים יידלקו.",
    "flag1820": "דגל \"תאורה מותקנת\" (0x1820)",
    "lightNow": "תאורה דולקת כרגע",
    "lightMode": "מצב תאורה (config)",
    "lightPower": "הספק מוגדר לתאורה",
    "lightNote": "הערה: כפתור התאורה בבקר ואייקון המנורה לא מוכיחים שהיציאה פתוחה. הדגל למעלה הוא הבדיקה האמיתית. הדף הזה רק קורא, לא משנה כלום.",
    "duH": "יחידת הינע",
    "model": "דגם",
    "productCode": "קוד מוצר",
    "serial": "מספר סידורי",
    "sw": "תוכנה",
    "hw": "חומרה",
    "speedClass": "מחלקת מהירות",
    "assistCut": "מהירות ניתוק סיוע",
    "legalMax": "מהירות חוקית מקסימלית (לפי הגדרה)",
    "odo": "מרחק כולל",
    "kmh": "קמ\"ש",
    "km": "ק\"מ",
    "rcH": "בקר",
    "batH": "סוללה",
    "soc": "רמת טעינה",
    "soh": "בריאות הסוללה",
    "cycles": "מחזורי טעינה",
    "remE": "אנרגיה נותרת",
    "cap": "קיבולת",
    "temp": "טמפרטורה",
    "bat2": "מזוהה גם סוללה שנייה.",
    "portsH": "יציאות אביזרים (לטעינת טלפון)",
    "portsNote": "ניסיוני: פענוח הערך הזה לא אומת באופן עצמאי. יציאות אלה נפרדות מיציאת התאורה.",
    "issuesH": "תקלות ושירות",
    "issuesActive": "תקלות פעילות/שמורות",
    "serviceSet": "תזכורת שירות מוגדרת",
    "copyBtn": "העתק סיכום לשליחה",
    "again": "סרוק שוב",
    "scanTime": "זמן הסריקה: ",
    "copied": "הועתק",
    "copyFail": "ההעתקה נכשלה",
    "sumTitle": "סריקת Bosch Smart System",
    "sumDemo": " (הדגמה)",
    "sumLight": "תאורה מותקנת (0x1820): ",
    "sumOn": "תאורה דולקת: ",
    "sumMode": "מצב תאורה: ",
    "sumPower": ", הספק: ",
    "sumDu": "יחידת הינע: ",
    "sumRc": "בקר: ",
    "sumBat": "סוללה: ",
    "sumCharge": ", טעינה ",
    "sumHealth": ", בריאות ",
    "sumCycles": ", מחזורים ",
    "sumPorts": "Low/High Power Port: ",
    "sumIssues": "תקלות: ",
    "sumSpeed": "מחלקת מהירות: ",
    "sumAssist": ", ניתוק סיוע: ",
    "sumIssue": "תקלה ",
    "step1": "הדלק את האופניים (סוללה מחוברת, לחיצה על כפתור ההפעלה בבקר).",
    "step2": "פתח את מכסה ה־USB־C מתחת לבקר ה־Purion 200.",
    "step3": "חבר כבל USB־C [[b]]נתונים[[/b]] (לא כבל טעינה בלבד) בין הבקר לטלפון. אם הטלפון עם USB־C, כבל USB־C ל־USB־C מתאים. אחרת השתמש במתאם OTG.",
    "step4": "לחץ על הכפתור למטה ובחר את מכשיר Bosch בחלון שנפתח. אשר גם את בקשת הגישה של אנדרואיד.",
    "advWarn": "אזהרה.",
    "advIntro": "המצב המתקדם (באנגלית) יכול לשלוח פקודות כתיבה למנוע של האופניים. הוא ניסיוני, לא רשמי ולא קשור ל־Bosch. דף הסריקה הזה נשאר לקריאה בלבד.",
    "advL1": "כתיבה לא נכונה עלולה לפגוע במערכת ההנעה או בבקר, ואין ביטול אוטומטי. ייתכן שיידרש תיקון אצל יבואן או Bosch.",
    "advL2": "שינוי הגדרות עלול לבטל את האחריות של היצרן או של היבואן.",
    "advL3": "בישראל נוהל משרד התחבורה ה־02־2019 קובע הספק מרבי של 250 וואט וניתוק הסיוע מעל 25 קמ\"ש. שינוי מהירות, הספק או הגדרות תאורה עלול להוציא את האופניים מהכללים האלה. הרכיבה עליהם אז באחריותך המשפטית בלבד.",
    "advL4": "גם אחרי המעבר, כל כתיבה במצב המתקדם דורשת אישור נפרד.",
    "langLabel": "שפה",
    "langChanged": "השפה שונתה: {name}",
    "draftNote": "",
    "updH": "עדכונים",
    "updWhy": "הדף הזה לא מעדכן קושחה בעצמו. השתמשו בדרך הרשמית של היצרן, כי זו הדרך הנתמכת לעדכון. מה שהדף כן עושה: מציג את גרסאות התוכנה שנקראו מהאופניים ומפנה לדרך הזאת.",
    "updWarnText": "דף הסריקה הזה רק קורא ומציג גרסאות, ואין בו שום פעולת כתיבה או עדכון. המצב המתקדם הוא כלי נפרד, ניסיוני ולא רשמי, וכתיבה או עדכון קושחה דרך בלוטות' בו לא נבדקו. לעדכון השתמשו באפליקציה או בכלי הרשמי של היצרן, או בחנות.",
    "updLabel": "כדי להציג את דרך העדכון הקלד במדויק: [[b]]אני מקבל את התנאים[[/b]]",
    "updStatus": "דרך העדכון מוסתרת עד להקלדת הנוסח המדויק.",
    "updVersions": "גרסאות שנקראו מהאופניים בסריקה האחרונה",
    "updNoScan": "עוד לא בוצעה סריקה, ולכן אין גרסאות להציג. סרקו קודם.",
    "updRouteHead": "דרך העדכון הרשמית",
    "updBoschOta": "Bosch: עדכון דרך האפליקציה eBike Flow (Bosch, מערכת Smart System)",
    "updBoschVer": "Bosch: הגרסאות העדכניות לכל רכיב",
    "updBoschDealer": "Bosch: שירות אצל חנות מורשית",
    "updShimano": "Shimano (למשל DU-E5000): עדכון קושחה בכלי E-TUBE PROJECT הרשמי. הדף הזה לא מזהה או קורא מנוע Shimano.",
    "shopNote": "חנות פדלים בתלפיות (יד חרוצים 16, אזור תעשייה תלפיות, ירושלים, טלפון 02-6729904). בעל החנות אמר ישירות לבעל האתר שהם מוכרים ומטפלים בפנסים. זה דיווח מפיו, ולא אימתנו אותו באתר החנות או של Bosch. לא אימתנו שהחנות היא נקודת שירות מורשית של Bosch. התקשרו וודאו לפני שמגיעים.",
    "shopLink": "האתר של פדלים",
    "shopLinkV3": "עמוד ה־Kalosi V3 אצל פדלים"
  };
  let DOC = { default: 'he', languages: { he: { name: 'עברית', label: 'HE', lang: 'he', dir: 'rtl', locale: 'he-IL', draft: false } }, strings: Object.fromEntries(Object.entries(FALLBACK_HE).map(([k, v]) => [k, { he: v }])) };
  let lang = 'he';
  let announceTimer = 0;
  const langCodes = () => Object.keys(DOC.languages);
  function storedLang() { try { const v = window.localStorage && window.localStorage.getItem(LANG_KEY); return DOC.languages[v] ? v : null; } catch (_) { return null; } }
  function browserLang() {
    const list = (navigator.languages && navigator.languages.length ? navigator.languages : [navigator.language || '']);
    for (const raw of list) { let n = String(raw).toLowerCase().slice(0, 2); if (n === 'iw') n = 'he'; if (DOC.languages[n]) return n; }
    return null;
  }
  const meta = () => DOC.languages[lang] || DOC.languages[DOC.default];
  function t(k, params) {
    const e = DOC.strings[k];
    let v = e ? (e[lang] !== undefined ? e[lang] : e[DOC.default]) : k;
    if (v == null) v = k;
    if (params) Object.keys(params).forEach((p) => { v = v.split('{' + p + '}').join(String(params[p])); });
    return v;
  }
  const rich = (k) => esc(t(k)).replace(/\[\[b\]\]/g, '<b>').replace(/\[\[\/b\]\]/g, '</b>');
  const lines = (k) => t(k).split('\n');
  const fmtDateTime = (d) => { try { return new Date(d).toLocaleString(meta().locale); } catch (_) { return new Date(d).toLocaleString(); } };
  const fmtDate = (d) => { try { return new Date(d).toLocaleDateString(meta().locale); } catch (_) { return new Date(d).toLocaleDateString(); } };

  function setText(id, html) { const el = $(id); if (el) el.innerHTML = html; }
  // Re-render everything that carries text for the current language.
  function applyLang(announce) {
    const m = meta();
    const root = document.documentElement;
    if (root && root.setAttribute) { root.setAttribute('lang', m.lang); root.setAttribute('dir', m.dir); }
    document.title = t('title');
    if (document.querySelectorAll) {
      document.querySelectorAll('[data-i18n]').forEach((el) => { el.textContent = t(el.getAttribute('data-i18n')); });
      document.querySelectorAll('[data-i18n-aria]').forEach((el) => { el.setAttribute('aria-label', t(el.getAttribute('data-i18n-aria'))); });
    }
    setText('stepsList', [1, 2, 3, 4].map((i) => '<li>' + rich('step' + i) + '</li>').join(''));
    setText('advText', '<p id="advTitle"><b>' + esc(t('advWarn')) + '</b> ' + esc(t('advIntro')) + '</p><ul>' + [1, 2, 3, 4].map((i) => '<li>' + esc(t('advL' + i)) + '</li>').join('') + '</ul>');
    setText('advLabel', rich('advLabel'));
    const dn = $('draftNote');
    if (dn) { dn.textContent = m.draft ? t('draftNote') : ''; dn.classList.toggle('hidden', !m.draft); }
    const sel = $('langSel');
    if (sel) {
      sel.setAttribute('aria-label', t('langLabel'));
      sel.value = lang;
    }
    const lb = $('langLabelTxt'); if (lb) lb.textContent = t('langLabel');
    if (!connecting) { const b = $('btnConnect'); if (b) b.textContent = t('connect'); }
    advStatusRefresh();
    updateRender(); shopRender();
    if (envState) showEnv(envState);
    if (lastErr) showError(lastErr);
    const res = $('results');
    if (res && !res.classList.contains('hidden') && W.state && W.state.values) render(true);
    if (announce) {
      const live = $('langLive');
      if (live) { live.textContent = ''; clearTimeout(announceTimer); announceTimer = setTimeout(() => { live.textContent = t('langChanged', { name: m.name }); }, 60); }
    }
  }
  function setLang(l, announce) {
    if (!DOC.languages[l]) return;
    lang = l;
    try { window.localStorage && window.localStorage.setItem(LANG_KEY, l); } catch (_) { /* ignore */ }
    applyLang(announce);
  }
  function buildSelector() {
    const host = $('langHost');
    if (!host || !document.createElement || langCodes().length < 2) return; // one language (fallback): no selector
    host.innerHTML = '';
    const label = document.createElement('label');
    label.id = 'langLabelTxt'; label.setAttribute('for', 'langSel'); label.className = 'langlabel';
    const sel = document.createElement('select');
    sel.id = 'langSel'; sel.className = 'langsel';
    langCodes().forEach((c) => {
      const o = document.createElement('option');
      o.value = c; o.textContent = DOC.languages[c].label; o.setAttribute('lang', DOC.languages[c].lang);
      o.setAttribute('aria-label', DOC.languages[c].name); o.title = DOC.languages[c].name;
      sel.appendChild(o);
    });
    sel.addEventListener('change', () => setLang(sel.value, true));
    host.appendChild(label); host.appendChild(sel);
  }
  async function loadStrings() {
    if (typeof fetch !== 'function') return;
    try {
      const r = await fetch(STRINGS_URL, { cache: 'no-cache' });
      if (!r.ok) throw new Error('http ' + r.status);
      const d = await r.json();
      if (!d || !d.languages || !d.strings) throw new Error('bad strings document');
      // A partial document must not drop the embedded Hebrew fallback: fill every missing key
      // (or a key without its Hebrew string) from FALLBACK_HE, and keep the Hebrew language entry.
      const merged = Object.assign({}, d.strings);
      for (const k of Object.keys(FALLBACK_HE)) {
        const e = merged[k];
        if (!e || typeof e !== 'object') merged[k] = { he: FALLBACK_HE[k] };
        else if (typeof e.he !== 'string') merged[k] = Object.assign({}, e, { he: FALLBACK_HE[k] });
      }
      const langs = d.languages.he ? d.languages : Object.assign({ he: DOC.languages.he }, d.languages);
      DOC = Object.assign({}, d, { default: d.default && langs[d.default] ? d.default : 'he', languages: langs, strings: merged });
    } catch (e) { /* keep the Hebrew markup that is already in the page */ }
  }

  // ---------------------------------------------------------- environment
  function envCheck() {
    const ua = navigator.userAgent || '';
    const isIOS = /iPhone|iPad|iPod/i.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
    const isAndroid = /Android/i.test(ua);
    const isFirefox = /Firefox|FxiOS/i.test(ua);
    const chromeM = ua.match(/(?:Chrome|CriOS|EdgA?)\/(\d+)/);
    const chromeVer = chromeM ? parseInt(chromeM[1], 10) : null;
    const problems = []; // keys into the strings document
    if (isIOS) problems.push('envIos');
    else if (isFirefox) problems.push('envFirefox');
    else if (!window.isSecureContext) problems.push('envInsecure');
    else if (!navigator.usb) problems.push('envNoUsb');
    const warns = []; // [key, params]
    if (!problems.length && isAndroid && chromeVer && chromeVer < 80) warns.push(['envOldChrome', { v: chromeVer }]);
    if (!problems.length && !isAndroid && !/Windows|Mac|Linux|CrOS/i.test(ua)) warns.push(['envUnknownOs']);
    return { isIOS, isAndroid, problems, warns, chromeVer, usable: !problems.length };
  }

  function showEnv(env) {
    const box = $('envAlert');
    let html = '';
    if (env.problems.length) html += '<div class="alert bad"><b>' + esc(t('envTitle')) + '</b>' + env.problems.map((k) => esc(t(k))).join('<br>') + '</div>';
    if (env.warns.length) html += '<div class="alert warn">' + env.warns.map((w) => esc(t(w[0], w[1]))).join('<br>') + '</div>';
    box.innerHTML = html;
    if (!env.usable) $('btnConnect').disabled = true;
  }

  // ---------------------------------------------------------- errors
  function errBlock(prefix, base) { return { ...base, title: t(prefix + '.title'), body: t(prefix + '.body'), steps: lines(prefix + '.steps') }; }
  function classifyError(err) {
    const name = (err && err.name) || '';
    const msg = String((err && err.message) || err || '');
    const low = msg.toLowerCase();
    const base = { code: name || 'Error', raw: msg };
    if (name === 'NotFoundError' && /no device selected|cancel/i.test(msg)) return errBlock('errNoSel', base);
    if (name === 'NotFoundError') return errBlock('errNotFound', base);
    if (name === 'SecurityError' || /access denied|permission/i.test(low)) return errBlock('errSecurity', base);
    if (name === 'NetworkError' || /claim|busy|unable to|interface/i.test(low)) return errBlock('errBusy', base);
    if (name === 'InvalidStateError') return errBlock('errState', base);
    if (/not acknowledged|ack/i.test(low)) return errBlock('errAck', base);
    if (/timeout|timed out|no response|stall/i.test(low)) return errBlock('errTimeout', base);
    return errBlock('errGeneric', base);
  }

  let lastErr = null;
  function showError(err) {
    lastErr = err;
    const c = classifyError(err);
    $('errBox').innerHTML = '<div class="alert bad"><b>' + esc(c.title) + '</b>' + esc(c.body)
      + '<ul>' + c.steps.map((s) => '<li>' + esc(s) + '</li>').join('') + '</ul>'
      + '<details><summary>' + esc(t('techDetails')) + '</summary><code>' + esc(c.code + ': ' + c.raw) + '</code></details></div>';
  }
  function clearError() { lastErr = null; $('errBox').innerHTML = ''; }

  // ---------------------------------------------------------- model
  function model() {
    const S = W.state;
    const V = (k) => S.values[k];
    const ok = (k) => V(k) && V(k).status === 'ok';
    const val = (k) => (ok(k) ? V(k).value : null);
    const disp = (k) => (ok(k) && V(k).display != null && V(k).display !== '' ? String(V(k).display) : null);
    const comp = (key) => ({
      present: !!S.components[key],
      name: disp(key + '.PRODUCT_NAME'),
      code: val(key + '.PRODUCT_CODE'),
      serial: disp(key + '.SERIAL_NUMBER'),
      sw: disp(key + '.SOFTWARE_VERSION'),
      hw: disp(key + '.HARDWARE_VERSION'),
    });
    const odo = val('DriveUnit.ODOMETER') != null ? val('DriveUnit.ODOMETER') : val('DriveUnit.TOTAL_DISTANCE');
    return {
      demo: S.demo === true,
      readAt: S.readAt || new Date(),
      du: comp('DriveUnit'), rc: comp('RemoteControl'), bat: comp('Battery'),
      bat2: S.components.Battery2 ? { soc: val('Battery2.STATE_OF_CHARGE'), soh: val('Battery2.STATE_OF_HEALTH') } : null,
      soc: val('Battery.STATE_OF_CHARGE'), soh: val('Battery.STATE_OF_HEALTH'),
      cycles: val('Battery.NUMBER_OF_FULL_CHARGE_CYCLES'),
      totalWh: val('Battery.TOTAL_ENERGY'), remWh: val('Battery.REMAINING_ENERGY'),
      tNow: val('Battery.PRESENT_PACK_TEMPERATURE'),
      odoKm: odo != null ? odo / 1000 : null,
      light: {
        availableRead: ok('DriveUnit.BIKE_LIGHT_AVAILABLE'),
        available: val('DriveUnit.BIKE_LIGHT_AVAILABLE'),
        on: val('DriveUnit.BIKE_LIGHT'),
        config: val('DriveUnit.BIKE_LIGHT_CONFIGURATION'),
        powerW: val('DriveUnit.BIKE_LIGHT_POWER'),
      },
      ports: {
        low: ok('DriveUnit.LOW_POWER_PORT_ACTIVE') ? V('DriveUnit.LOW_POWER_PORT_ACTIVE') : null,
        high: ok('DriveUnit.HIGH_POWER_PORT_ACTIVE') ? V('DriveUnit.HIGH_POWER_PORT_ACTIVE') : null,
      },
      speedClass: disp('DriveUnit.REGIO_SPEED_CONFIGURATION'),
      issues: Array.isArray(S.issues) ? S.issues.length : null,
      issueList: Array.isArray(S.issues) ? S.issues.map(enrichIssue) : [],
      assistKmh: val('DriveUnit.MAXIMUM_ASSISTANCE_SPEED'),
      legalKmh: val('DriveUnit.MAXIMUM_LEGAL_BIKE_SPEED'),
      issuesScanned: !!S.issuesScanned,
      serviceSet: ok('RemoteControl.SERVICE_DUE'),
    };
  }


  function enrichIssue(i) {
    const I = window.Bes3Issues;
    const info = I && I.lookup ? (I.lookup(i.issueId) || {}) : {};
    const code = info.code || (I && I.code ? I.code(i.issueId) : Number(i.issueId).toString(16).toUpperCase().padStart(6, '0'));
    let when = null;
    try {
      const ts = i.timestamp;
      const sec = ts && typeof ts === 'object' ? (ts.seconds != null ? Number(ts.seconds) : null) : (ts != null ? Number(ts) : null);
      if (sec && sec > 1e9) when = sec * 1000;
    } catch (e) { /* ignore */ }
    return {
      compKey: i.component, code: code, count: i.activationCount, when: when,
      title: info.title || '', severity: info.severity || '', measures: info.measures || '',
      url: info.helpUrl || ('https://help.bosch-ebike.com/en/help-center/error/' + code),
    };
  }
  const compName = (key) => (DOC.strings['comp.' + key] ? t('comp.' + key) : key);
  function issueRows(m) {
    if (!m.issueList || !m.issueList.length) return '';
    let h = '<div class="note" style="margin-top:12px"><b>' + esc(t('issuesHead')) + '</b></div>';
    m.issueList.forEach(function (x) {
      h += '<div class="row" style="flex-direction:column;align-items:flex-start;gap:4px">'
        + '<span class="v" style="direction:ltr;unicode-bidi:plaintext">' + esc(x.code) + ' · ' + esc(compName(x.compKey)) + (x.severity ? ' · ' + esc(x.severity) : '') + '</span>'
        + (x.title ? '<span class="k" lang="en" style="direction:ltr;text-align:left">' + esc(x.title) + '</span>' : '<span class="k">' + esc(t('noDesc')) + '</span>')
        + '<span class="k">' + (x.count != null ? esc(t('occ')) + esc(String(x.count)) : '') + (x.when ? esc(t('lastOcc')) + esc(fmtDate(x.when)) : '') + '</span>'
        + '<a href="' + esc(x.url) + '" target="_blank" rel="noopener" style="direction:ltr">help.bosch-ebike.com/…/' + esc(x.code) + '</a></div>';
    });
    return h;
  }

  // ---------------------------------------------------------- render
  const ICON = {
    bulb: '<svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 18h6M10 21h4"/><path d="M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3Z"/></svg>',
    drive: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3"/></svg>',
    bat: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="7" y="4" width="10" height="18" rx="2"/><path d="M10 2h4"/></svg>',
    ctl: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="7" y="2" width="10" height="20" rx="3"/><circle cx="12" cy="14" r="2"/></svg>',
    plug: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 3v5M15 3v5M6 8h12v3a6 6 0 0 1-12 0Z"/><path d="M12 17v4"/></svg>',
    warn: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3 2 20h20Z"/><path d="M12 10v4M12 17v.5"/></svg>',
  };
  const dash = '–';
  const row = (k, v) => '<div class="row"><span class="k">' + esc(k) + '</span><span class="v">' + (v == null || v === '' ? dash : esc(v)) + '</span></div>';
  const rowHtml = (k, html) => '<div class="row"><span class="k">' + esc(k) + '</span><span class="v">' + html + '</span></div>';
  const pill = (cls, text) => '<span class="pill ' + cls + '">' + esc(text) + '</span>';
  const yn = (b) => (b == null ? pill('na', t('unknown')) : b ? pill('ok', t('yes')) : pill('na', t('no')));

  function portState(p) {
    if (!p) return pill('na', t('notRead'));
    const h = String(p.hex || '').replace(/\s+/g, '').toLowerCase();
    if (p.value === true || /01$/.test(h) && h.length >= 4) return pill('ok', t('active'));
    if (p.value === false || /00$/.test(h) && h.length >= 4) return pill('bad', t('off'));
    return pill('na', p.display ? String(p.display).slice(0, 24) : t('unclear'));
  }

  function lightHero(m) {
    const L = m.light;
    let cls = 'na', title = t('lightUnkTitle'), desc = t('lightUnkDesc'), ico = ICON.bulb;
    if (L.availableRead && L.available === true) { cls = 'ok'; title = t('lightOkTitle'); desc = t('lightOkDesc'); }
    else if (L.availableRead && L.available === false) { cls = 'bad'; title = t('lightBadTitle'); desc = t('lightBadDesc'); }
    const lightOn = L.on == null ? pill('na', t('unknown')) : L.on ? pill('ok', t('on')) : pill('na', t('off'));
    const cfg = L.config == null ? dash : String(L.config);
    const pw = L.powerW == null ? dash : NF1.format(L.powerW) + ' W';
    return '<section class="card hero ' + cls + '" id="lightHero"><h2>' + ICON.bulb.replace('width="34" height="34"', 'width="20" height="20"') + esc(t('lightH')) + '</h2>'
      + '<div class="big"><div class="ico">' + ico + '</div><div><div class="t">' + esc(title) + '</div></div></div>'
      + '<div class="d">' + esc(desc) + '</div>'
      + '<div style="margin-top:10px">'
      + rowHtml(t('flag1820'), L.availableRead ? (L.available ? pill('ok', t('active')) : pill('bad', t('off'))) : pill('na', t('notRead')))
      + rowHtml(t('lightNow'), lightOn)
      + row(t('lightMode'), cfg)
      + row(t('lightPower'), pw)
      + '</div>'
      + '<p class="note">' + esc(t('lightNote')) + '</p></section>';
  }

  function barCls(p) { return p < 30 ? 'low' : p < 60 ? 'mid' : ''; }
  function barBlock(label, pct) {
    if (pct == null) return row(label, null);
    const p = Math.max(0, Math.min(100, pct));
    return '<div style="margin:8px 0"><div style="display:flex;justify-content:space-between"><span class="k" style="color:var(--mute)">' + esc(label) + '</span><b style="direction:ltr">' + NF0.format(p) + '%</b></div><div class="bar"><i class="' + barCls(p) + '" style="width:' + p + '%"></i></div></div>';
  }

  function render(keep) {
    const m = model();
    let h = '';
    if (m.demo) h += '<div class="demo">' + esc(t('demoBanner')) + '</div>';
    h += lightHero(m);

    h += '<section class="card"><h2>' + ICON.drive + esc(t('duH')) + '</h2>'
      + row(t('model'), m.du.name) + row(t('productCode'), m.du.code) + row(t('serial'), m.du.serial)
      + row(t('sw'), m.du.sw) + row(t('hw'), m.du.hw) + row(t('speedClass'), m.speedClass)
      + row(t('assistCut'), m.assistKmh != null ? NF1.format(m.assistKmh) + ' ' + t('kmh') : null)
      + row(t('legalMax'), m.legalKmh != null ? NF1.format(m.legalKmh) + ' ' + t('kmh') : null)
      + row(t('odo'), m.odoKm != null ? NF1.format(m.odoKm) + ' ' + t('km') : null) + '</section>';

    h += '<section class="card"><h2>' + ICON.ctl + esc(t('rcH')) + '</h2>'
      + row(t('model'), m.rc.name) + row(t('productCode'), m.rc.code) + row(t('serial'), m.rc.serial) + row(t('sw'), m.rc.sw) + '</section>';

    h += '<section class="card"><h2>' + ICON.bat + esc(t('batH')) + '</h2>'
      + barBlock(t('soc'), m.soc) + barBlock(t('soh'), m.soh)
      + '<div class="grid2" style="margin-top:10px">'
      + '<div class="tile"><div class="k">' + esc(t('cycles')) + '</div><div class="v">' + (m.cycles != null ? NF0.format(m.cycles) : dash) + '</div></div>'
      + '<div class="tile"><div class="k">' + esc(t('remE')) + '</div><div class="v">' + (m.remWh != null ? NF0.format(m.remWh) + ' Wh' : dash) + '</div></div>'
      + '<div class="tile"><div class="k">' + esc(t('cap')) + '</div><div class="v">' + (m.totalWh != null ? NF0.format(m.totalWh) + ' Wh' : dash) + '</div></div>'
      + '<div class="tile"><div class="k">' + esc(t('temp')) + '</div><div class="v">' + (m.tNow != null ? NF1.format(m.tNow) + ' °C' : dash) + '</div></div>'
      + '</div>' + row(t('model'), m.bat.name) + row(t('serial'), m.bat.serial)
      + (m.bat2 ? '<p class="note">' + esc(t('bat2')) + '</p>' : '') + '</section>';

    h += '<section class="card"><h2>' + ICON.plug + esc(t('portsH')) + '</h2>'
      + rowHtml('Low Power Port', portState(m.ports.low)) + rowHtml('High Power Port', portState(m.ports.high))
      + '<p class="note">' + esc(t('portsNote')) + '</p></section>';

    h += '<section class="card"><h2>' + ICON.warn + esc(t('issuesH')) + '</h2>'
      + rowHtml(t('issuesActive'), m.issues == null ? pill('na', t('notScanned')) : m.issues === 0 ? pill('ok', t('none')) : pill('warn', String(m.issues)))
      + rowHtml(t('serviceSet'), yn(m.serviceSet)) + issueRows(m) + '</section>';

    h += '<section class="card"><button class="btn sec" id="btnCopy" style="margin:0">' + esc(t('copyBtn')) + '</button>'
      + '<button class="btn ghost" id="btnAgain">' + esc(t('again')) + '</button>'
      + '<p class="note">' + esc(t('scanTime')) + esc(fmtDateTime(m.readAt)) + '</p></section>';

    $('results').innerHTML = h;
    updateRender();
    $('results').classList.remove('hidden');
    $('btnCopy').onclick = () => copySummary(m);
    $('btnAgain').onclick = () => doConnect();
    if (keep) return;
    try { $('results').focus({ preventScroll: false }); } catch (_) {}
    const sd = $('stepsD'); if (sd) sd.open = false;
    const hero = $('lightHero');
    if (hero && hero.scrollIntoView) hero.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function summaryText(m) {
    const L = m.light;
    const q = (v) => (v == null ? '?' : v);
    const lines = [
      t('sumTitle') + (m.demo ? t('sumDemo') : ''),
      t('sumLight') + (!L.availableRead ? t('notRead') : L.available ? t('yes') : t('no')),
      t('sumOn') + (L.on == null ? '?' : L.on ? t('yes') : t('no')),
      t('sumMode') + q(L.config) + t('sumPower') + (L.powerW == null ? '?' : L.powerW + ' W'),
      t('sumDu') + (m.du.name || '?') + ' ' + (m.du.code || '') + ' sw ' + (m.du.sw || '?'),
      t('sumRc') + (m.rc.name || '?') + ' ' + (m.rc.code || '') + ' sw ' + (m.rc.sw || '?'),
      t('sumBat') + (m.bat.name || '?') + t('sumCharge') + (m.soc != null ? m.soc + '%' : '?') + t('sumHealth') + (m.soh != null ? m.soh + '%' : '?') + t('sumCycles') + q(m.cycles),
      t('sumPorts') + (m.ports.low ? (m.ports.low.display || '?') : '?') + ' / ' + (m.ports.high ? (m.ports.high.display || '?') : '?'),
      t('sumIssues') + (m.issues == null ? t('notScanned') : m.issues),
      t('sumSpeed') + (m.speedClass || '?') + t('sumAssist') + (m.assistKmh != null ? m.assistKmh : '?') + ' ' + t('kmh'),
    ].concat((m.issueList || []).map(function (x) { return t('sumIssue') + x.code + ' (' + compName(x.compKey) + ')' + (x.count != null ? ' x' + x.count : '') + (x.when ? ' ' + fmtDate(x.when) : '') + (x.title ? ': ' + x.title : ''); }));
    return lines.join('\n');
  }
  async function copySummary(m) {
    const txt = summaryText(m);
    const btn = $('btnCopy');
    try {
      await navigator.clipboard.writeText(txt);
      btn.textContent = t('copied');
    } catch (e) {
      const ta = document.createElement('textarea');
      ta.value = txt; ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select();
      try { document.execCommand('copy'); btn.textContent = t('copied'); } catch (e2) { btn.textContent = t('copyFail'); }
      document.body.removeChild(ta);
    }
    setTimeout(() => { btn.textContent = t('copyBtn'); }, 2000);
  }

  // ---------------------------------------------------------- progress
  W.on('progress', (p) => {
    if (!p || !p.total) return;
    $('prog').classList.remove('hidden');
    $('progLabel').classList.remove('hidden');
    { const pct = Math.min(100, Math.round((p.done / p.total) * 100)); $('progBar').style.width = pct + '%'; $('prog').setAttribute('aria-valuenow', String(pct)); }
    $('progLabel').textContent = t('reading', { p: Math.min(100, Math.round((p.done / p.total) * 100)) });
  });
  W.on('connectionlost', () => {
    showError({ name: 'ConnectionLost', message: t('connLost') });
    busy(false);
  });

  function busy(on) {
    $('btnConnect').disabled = on || !envState.usable;
    $('btnDemo').disabled = on;
    if (!on) { $('prog').classList.add('hidden'); $('progLabel').classList.add('hidden'); $('progBar').style.width = '0'; }
  }

  // Read-only guard: scan page must never reach a writer.
  function assertReadOnly() {
    if (W.state && W.state.log && W.state.log.some((e) => e && e.kind === 'write')) {
      throw new Error('write detected in read-only page');
    }
  }

  // The stock transport filters on four product ids. A Purion 200 may enumerate
  // with another Bosch product id, so ask the browser for any Bosch device.
  function widenUsbFilter() {
    if (!window.Bes3WebUsb) return;
    window.Bes3WebUsb.requestDevice = async function () {
      return navigator.usb.requestDevice({ filters: [{ vendorId: window.Bes3WebUsb.VENDOR_ID }] });
    };
  }

  const envState = envCheck();
  let connecting = false;

  async function doConnect() {
    clearError();
    if (!envState.usable) { showEnv(envState); return; }
    busy(true);
    connecting = true; $('btnConnect').textContent = t('connecting');
    try {
      await W.connect();
      assertReadOnly();
      const anyVal = Object.values(W.state.values || {}).some((v) => v && v.status === 'ok');
      if (!anyVal) throw new Error('timeout: no response from the drive unit (no readable values)');
      render();
    } catch (err) {
      showError(err);
    } finally {
      busy(false);
      connecting = false; $('btnConnect').textContent = t('connect');
    }
  }

  async function doDemo() {
    clearError();
    busy(true);
    try { await W.startDemo(); render(); } catch (err) { showError(err); } finally { busy(false); }
  }

  // Advanced mode gate: no link to the writing page exists until the exact
  // acknowledgment phrase is typed. This page itself never writes. The warning
  // follows the page language (single selector, no second switch). The gate
  // accepts only the phrase the page shows in the current language: Hebrew on
  // the Hebrew page, the English phrase on every other language.
  const ADV_PHRASE_HE = 'אני מקבל את התנאים';
  const ADV_PHRASE_OTHER = 'i accept the terms';
  const advPhraseFor = (l) => (l === 'he' ? ADV_PHRASE_HE : ADV_PHRASE_OTHER);
  function advPhraseOk(v) { const s = String(v || '').replace(/\s+/g, ' ').trim().toLowerCase(); return s === advPhraseFor(lang); }
  function advStatusRefresh() {
    const el = $('advStatus'), inp = $('advAck');
    if (!el || !inp) return;
    el.textContent = advPhraseOk(inp.value) ? t('advStatusOn') : t('advStatus');
    const go = $('advGo'); if (go) go.textContent = t('advGo');
    const sm = $('advSummary'); if (sm) sm.textContent = t('advSummary');
  }
  function initAdvancedGate() {
    const inp = $('advAck'), go = $('advGo');
    if (!inp || !go) return;
    inp.addEventListener('input', () => { const ok = advPhraseOk(inp.value); go.disabled = !ok; go.setAttribute('aria-disabled', ok ? 'false' : 'true'); advStatusRefresh(); });
    go.addEventListener('click', () => { if (advPhraseOk(inp.value)) location.assign('index.html?full=1'); });
  }


  // ---------------------------------------------------------- updates (read-only: shows versions and official routes, never writes)
  const UPDATE_LINKS = [
    ['updBoschOta', 'https://help.bosch-ebike.com/en/help-center/asset-asf-00640'],
    ['updBoschVer', 'https://www.bosch-ebike.com/en/service/software-update'],
    ['updBoschDealer', 'https://www.bosch-ebike.com/en/service/dealer-service'],
  ];
  const SHIMANO_FW_URL = 'https://bike.shimano.com/en-US/e-tube/project/firmware.html';
  const SHOP_URL = 'https://www.pedalim.co.il/';
  const SHOP_V3_URL = 'https://www.pedalim.co.il/polygon-kalosi-v3';
  const extLink = (url, text) => '<a href="' + esc(url) + '" target="_blank" rel="noopener" style="direction:ltr;unicode-bidi:plaintext">' + esc(text) + '</a>';
  function updateRender() {
    const box = $('updRoute'), inp = $('updAck');
    if (!box || !inp) return;
    const lb = $('updLabel'); if (lb) lb.innerHTML = rich('updLabel');
    const ok = advPhraseOk(inp.value);
    const st = $('updStatus'); if (st) st.textContent = ok ? t('advStatusOn') : t('updStatus');
    if (!ok) { box.classList.add('hidden'); box.innerHTML = ''; return; }
    let versions = '';
    try {
      const has = W.state && W.state.values && Object.values(W.state.values).some((v) => v && v.status === 'ok');
      if (has) { const m = model(); versions = row(t('duH'), m.du.sw) + row(t('rcH'), m.rc.sw) + row(t('batH'), m.bat.sw); }
    } catch (_) { versions = ''; }
    let h = '<h3>' + esc(t('updVersions')) + '</h3>' + (versions || '<p class="note">' + esc(t('updNoScan')) + '</p>');
    h += '<h3>' + esc(t('updRouteHead')) + '</h3><ul>'
      + UPDATE_LINKS.map((l) => '<li>' + extLink(l[1], t(l[0])) + '</li>').join('')
      + '<li>' + esc(t('updShimano')) + ' ' + extLink(SHIMANO_FW_URL, 'bike.shimano.com') + '</li></ul>';
    box.innerHTML = h;
    box.classList.remove('hidden');
  }
  function shopRender() {
    const el = $('shopLinks'); if (!el) return;
    el.innerHTML = '<ul><li>' + extLink(SHOP_URL, t('shopLink')) + '</li><li>' + extLink(SHOP_V3_URL, t('shopLinkV3')) + '</li></ul>';
  }
  function initUpdate() {
    const inp = $('updAck'); if (!inp) return;
    inp.addEventListener('input', updateRender);
  }

  function setStrings(doc) { DOC = doc; lang = storedLang() || browserLang() || DOC.default; }
  async function init() {
    await loadStrings();
    lang = storedLang() || browserLang() || DOC.default;
    buildSelector();
    applyLang(false);
    showEnv(envState);
    widenUsbFilter();
    $('btnConnect').addEventListener('click', doConnect);
    $('btnDemo').addEventListener('click', doDemo);
    initAdvancedGate();
    initUpdate();
    if (/[?&]demo=1/.test(location.search)) doDemo();
  }
  window.Bes3Scan = { showEnv, showError, getEnvState: () => envState, advPhraseOk, classifyError, envCheck, summaryText, model, render, t, setStrings, setLang, getLang: () => lang, langCodes, loadDoc: () => DOC };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
