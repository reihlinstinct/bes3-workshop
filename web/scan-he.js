// Hebrew, mobile-first, READ-ONLY scan page for Bosch Smart System (BES3).
// Uses the existing engine's connect() + readAll() and never calls any writer.
(function () {
  'use strict';
  const W = window.Bes3Workshop;
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const NF1 = new Intl.NumberFormat('en-US', { maximumFractionDigits: 1 });
  const NF0 = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });

  // ---------------------------------------------------------- environment
  function envCheck() {
    const ua = navigator.userAgent || '';
    const isIOS = /iPhone|iPad|iPod/i.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
    const isAndroid = /Android/i.test(ua);
    const isFirefox = /Firefox|FxiOS/i.test(ua);
    const chromeM = ua.match(/(?:Chrome|CriOS|EdgA?)\/(\d+)/);
    const chromeVer = chromeM ? parseInt(chromeM[1], 10) : null;
    const problems = [];
    if (isIOS) {
      problems.push('אייפון ואייפד לא תומכים בגישת USB מהדפדפן. השתמש בטלפון אנדרואיד עם Chrome, או במחשב עם Chrome או Edge.');
    } else if (isFirefox) {
      problems.push('Firefox לא תומך ב־WebUSB. פתח את הדף ב־Chrome (אנדרואיד או מחשב).');
    } else if (!window.isSecureContext) {
      problems.push('הדף לא נטען בחיבור מאובטח (https). WebUSB עובד רק ב־https או ב־localhost. פתח את הכתובת המלאה שמתחילה ב־https://.');
    } else if (!navigator.usb) {
      problems.push('הדפדפן הזה לא חושף את WebUSB. השתמש ב־Chrome (לא דפדפן פנימי של אפליקציה כמו וואטסאפ, טלגרם או פייסבוק). אם אתה ב־Chrome, עדכן אותו בחנות Google Play.');
    }
    const warns = [];
    if (!problems.length && isAndroid && chromeVer && chromeVer < 80) warns.push('גרסת Chrome ישנה (' + chromeVer + '). מומלץ לעדכן.');
    if (!problems.length && !isAndroid && !/Windows|Mac|Linux|CrOS/i.test(ua)) warns.push('לא זוהתה מערכת הפעלה מוכרת. אם החיבור נכשל, נסה Chrome על אנדרואיד.');
    return { isIOS, isAndroid, problems, warns, chromeVer, usable: !problems.length };
  }

  function showEnv(env) {
    const box = $('envAlert');
    let html = '';
    if (env.problems.length) {
      html += '<div class="alert bad"><b>הדפדפן הזה לא יכול לסרוק</b>' + env.problems.map(esc).join('<br>') + '</div>';
    }
    if (env.warns.length) {
      html += '<div class="alert warn">' + env.warns.map(esc).join('<br>') + '</div>';
    }
    box.innerHTML = html;
    if (!env.usable) $('btnConnect').disabled = true;
  }

  // ---------------------------------------------------------- errors
  function classifyError(err) {
    const name = (err && err.name) || '';
    const msg = String((err && err.message) || err || '');
    const low = msg.toLowerCase();
    const base = { code: name || 'Error', raw: msg };
    if (name === 'NotFoundError' && /no device selected|cancel/i.test(msg)) {
      return { ...base, title: 'לא נבחר מכשיר', body: 'סגרת את חלון הבחירה או שהוא היה ריק.', steps: [
        'ודא שהאופניים דולקים והכבל מחובר לבקר ולטלפון לפני הלחיצה.',
        'ודא שהכבל הוא כבל נתונים. כבל טעינה בלבד לא יופיע ברשימה.',
        'אם החלון ריק: נסה כבל אחר, או מתאם OTG אחר, ולחץ שוב.',
        'בחלון הבחירה יופיע מכשיר של Bosch. בחר אותו ולחץ "התחבר".'] };
    }
    if (name === 'NotFoundError') {
      return { ...base, title: 'לא נמצא מכשיר Bosch', body: 'הדפדפן לא מצא התקן USB של Bosch.', steps: [
        'ודא שהאופניים דולקים (נורית על הבקר).',
        'חבר מחדש את הכבל. אם יש מתאם OTG, בדוק שהוא מחובר היטב.',
        'נסה כבל נתונים אחר.'] };
    }
    if (name === 'SecurityError' || /access denied|permission/i.test(low)) {
      return { ...base, title: 'הגישה למכשיר נחסמה', body: 'אנדרואיד או הדפדפן חסמו את גישת ה־USB.', steps: [
        'כשמופיעה הודעה "לאפשר ל־Chrome לגשת להתקן USB?" לחץ אישור.',
        'בדוק בהגדרות האתר ב־Chrome שהרשאת USB לא חסומה.',
        'נתק וחבר את הכבל ונסה שוב.'] };
    }
    if (name === 'NetworkError' || /claim|busy|unable to|interface/i.test(low)) {
      return { ...base, title: 'לא הצלחתי לתפוס את חיבור ה־USB', body: 'המכשיר נמצא, אבל הטלפון או אפליקציה אחרת משתמשים בו.', steps: [
        'סגור אפליקציות אחרות שעשויות לדבר עם האופניים (Bosch eBike Flow, כלי אבחון).',
        'נתק את הכבל, חכה כמה שניות, חבר שוב ולחץ "התחבר".',
        'אם זה חוזר, כבה והדלק את האופניים ונסה שוב.'] };
    }
    if (name === 'InvalidStateError') {
      return { ...base, title: 'מצב חיבור לא תקין', body: 'החיבור הקודם עוד פתוח.', steps: ['רענן את הדף, נתק וחבר את הכבל ונסה שוב.'] };
    }
    if (/not acknowledged|ack/i.test(low)) {
      return { ...base, title: 'החיבור נפתח אבל האופניים לא מאשרים', body: 'הטלפון תפס את ה־USB, אבל הבקר לא ענה לפקודות. זה קורה כשהאופניים כבויים או כשהכבל/המתאם לא מעביר נתונים.', steps: [
        'ודא שהאופניים דולקים (לא רק מחוברים לכבל).',
        'נסה כבל נתונים אחר או מתאם OTG אחר.',
        'נתק את הכבל, חכה כמה שניות, חבר שוב ונסה.'] };
    }
    if (/timeout|timed out|no response|stall/i.test(low)) {
      return { ...base, title: 'האופניים לא ענו', body: 'החיבור נפתח אבל לא הגיעה תשובה.', steps: [
        'ודא שהאופניים דולקים ולא במצב שינה.',
        'חבר מחדש את הכבל ונסה שוב. אם זה נתקע באמצע, נתק וחבר והתחל מחדש.'] };
    }
    return { ...base, title: 'החיבור נכשל', body: 'לא זוהתה סיבה ספציפית.', steps: [
      'הדלק את האופניים, חבר כבל נתונים ונסה שוב.',
      'רענן את הדף ונסה שוב.',
      'אם זה לא עוזר, העתק את פרטי השגיאה למטה ושלח אותם לתמיכה.'] };
  }

  function showError(err) {
    const c = classifyError(err);
    $('errBox').innerHTML = '<div class="alert bad"><b>' + esc(c.title) + '</b>' + esc(c.body)
      + '<ul>' + c.steps.map((s) => '<li>' + esc(s) + '</li>').join('') + '</ul>'
      + '<details><summary>פרטים טכניים</summary><code>' + esc(c.code + ': ' + c.raw) + '</code></details></div>';
  }
  function clearError() { $('errBox').innerHTML = ''; }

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

  const COMP_HE = { DriveUnit: 'יחידת הינע', Battery: 'סוללה', Battery2: 'סוללה שנייה', RemoteControl: 'בקר/צג', HeadUnit: 'צג', ConnectModule: 'ConnectModule', AntiLockBrakeSystem: 'ABS', GearShift: 'החלפת הילוכים' };
  function enrichIssue(i) {
    const I = window.Bes3Issues;
    const info = I && I.lookup ? (I.lookup(i.issueId) || {}) : {};
    const code = info.code || (I && I.code ? I.code(i.issueId) : Number(i.issueId).toString(16).toUpperCase().padStart(6, '0'));
    let when = null;
    try {
      const t = i.timestamp;
      const sec = t && typeof t === 'object' ? (t.seconds != null ? Number(t.seconds) : null) : (t != null ? Number(t) : null);
      if (sec && sec > 1e9) when = new Date(sec * 1000).toLocaleDateString('he-IL');
    } catch (e) { /* ignore */ }
    return {
      component: COMP_HE[i.component] || i.component, code: code, count: i.activationCount, when: when,
      title: info.title || '', severity: info.severity || '', measures: info.measures || '',
      url: info.helpUrl || ('https://help.bosch-ebike.com/en/help-center/error/' + code),
    };
  }
  function issueRows(m) {
    if (!m.issueList || !m.issueList.length) return '';
    let h = '<div class="note" style="margin-top:12px"><b>קודי תקלה (פרטי התקלה באנגלית, מאתר העזרה של Bosch):</b></div>';
    m.issueList.forEach(function (x) {
      h += '<div class="row" style="flex-direction:column;align-items:flex-start;gap:4px">'
        + '<span class="v" style="direction:ltr;unicode-bidi:plaintext">' + esc(x.code) + ' · ' + esc(x.component) + (x.severity ? ' · ' + esc(x.severity) : '') + '</span>'
        + (x.title ? '<span class="k" style="direction:ltr;text-align:left">' + esc(x.title) + '</span>' : '<span class="k">אין תיאור מובנה. פתח את הקישור.</span>')
        + '<span class="k">' + (x.count != null ? 'התרחשויות: ' + esc(String(x.count)) : '') + (x.when ? ' · אחרונה: ' + esc(x.when) : '') + '</span>'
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
  const yn = (b) => (b == null ? pill('na', 'לא ידוע') : b ? pill('ok', 'כן') : pill('na', 'לא'));

  function portState(p) {
    if (!p) return pill('na', 'לא נקרא');
    const h = String(p.hex || '').replace(/\s+/g, '').toLowerCase();
    if (p.value === true || /01$/.test(h) && h.length >= 4) return pill('ok', 'פעיל');
    if (p.value === false || /00$/.test(h) && h.length >= 4) return pill('bad', 'כבוי');
    return pill('na', p.display ? String(p.display).slice(0, 24) : 'לא ברור');
  }

  function lightHero(m) {
    const L = m.light;
    let cls = 'na', title = 'מצב התאורה לא ידוע', desc = 'לא הצלחתי לקרוא את דגל התאורה מיחידת ההינע. נסה לסרוק שוב.', ico = ICON.bulb;
    if (L.availableRead && L.available === true) {
      cls = 'ok'; title = 'יציאת התאורה פתוחה';
      desc = 'יחידת ההינע מוגדרת עם תאורה מותקנת. אין צורך לשלם או לכתוב כדי לפתוח אותה.';
    } else if (L.availableRead && L.available === false) {
      cls = 'bad'; title = 'יציאת התאורה סגורה';
      desc = 'יחידת ההינע מדווחת שאין תאורה מותקנת (BIKE_LIGHT_AVAILABLE = כבוי). זה בדיוק מה שצריך לפתוח כדי שפנסים יידלקו.';
    }
    const lightOn = L.on == null ? pill('na', 'לא ידוע') : L.on ? pill('ok', 'דולק') : pill('na', 'כבוי');
    const cfg = L.config == null ? dash : String(L.config);
    const pw = L.powerW == null ? dash : NF1.format(L.powerW) + ' W';
    return '<section class="card hero ' + cls + '" id="lightHero"><h2>' + ICON.bulb.replace('width="34" height="34"', 'width="20" height="20"') + 'תאורה (היעד שלך)</h2>'
      + '<div class="big"><div class="ico">' + ico + '</div><div><div class="t">' + esc(title) + '</div></div></div>'
      + '<div class="d">' + esc(desc) + '</div>'
      + '<div style="margin-top:10px">'
      + rowHtml('דגל "תאורה מותקנת" (0x1820)', L.availableRead ? (L.available ? pill('ok', 'פעיל') : pill('bad', 'כבוי')) : pill('na', 'לא נקרא'))
      + rowHtml('תאורה דולקת כרגע', lightOn)
      + row('מצב תאורה (config)', cfg)
      + row('הספק מוגדר לתאורה', pw)
      + '</div>'
      + '<p class="note">הערה: כפתור התאורה בבקר ואייקון המנורה לא מוכיחים שהיציאה פתוחה. הדגל למעלה הוא הבדיקה האמיתית. הדף הזה רק קורא, לא משנה כלום.</p></section>';
  }

  function barCls(p) { return p < 30 ? 'low' : p < 60 ? 'mid' : ''; }
  function barBlock(label, pct) {
    if (pct == null) return row(label, null);
    const p = Math.max(0, Math.min(100, pct));
    return '<div style="margin:8px 0"><div style="display:flex;justify-content:space-between"><span class="k" style="color:var(--mute)">' + esc(label) + '</span><b style="direction:ltr">' + NF0.format(p) + '%</b></div><div class="bar"><i class="' + barCls(p) + '" style="width:' + p + '%"></i></div></div>';
  }

  function render() {
    const m = model();
    let h = '';
    if (m.demo) h += '<div class="demo">נתוני הדגמה, לא אופניים אמיתיים</div>';
    h += lightHero(m);

    h += '<section class="card"><h2>' + ICON.drive + 'יחידת הינע</h2>'
      + row('דגם', m.du.name) + row('קוד מוצר', m.du.code) + row('מספר סידורי', m.du.serial)
      + row('תוכנה', m.du.sw) + row('חומרה', m.du.hw) + row('מחלקת מהירות', m.speedClass)
      + row('מהירות ניתוק סיוע', m.assistKmh != null ? NF1.format(m.assistKmh) + ' קמ"ש' : null)
      + row('מהירות חוקית מקסימלית (לפי הגדרה)', m.legalKmh != null ? NF1.format(m.legalKmh) + ' קמ"ש' : null)
      + row('מרחק כולל', m.odoKm != null ? NF1.format(m.odoKm) + ' ק"מ' : null) + '</section>';

    h += '<section class="card"><h2>' + ICON.ctl + 'בקר</h2>'
      + row('דגם', m.rc.name) + row('קוד מוצר', m.rc.code) + row('מספר סידורי', m.rc.serial) + row('תוכנה', m.rc.sw) + '</section>';

    h += '<section class="card"><h2>' + ICON.bat + 'סוללה</h2>'
      + barBlock('רמת טעינה', m.soc) + barBlock('בריאות הסוללה', m.soh)
      + '<div class="grid2" style="margin-top:10px">'
      + '<div class="tile"><div class="k">מחזורי טעינה</div><div class="v">' + (m.cycles != null ? NF0.format(m.cycles) : dash) + '</div></div>'
      + '<div class="tile"><div class="k">אנרגיה נותרת</div><div class="v">' + (m.remWh != null ? NF0.format(m.remWh) + ' Wh' : dash) + '</div></div>'
      + '<div class="tile"><div class="k">קיבולת</div><div class="v">' + (m.totalWh != null ? NF0.format(m.totalWh) + ' Wh' : dash) + '</div></div>'
      + '<div class="tile"><div class="k">טמפרטורה</div><div class="v">' + (m.tNow != null ? NF1.format(m.tNow) + ' °C' : dash) + '</div></div>'
      + '</div>' + row('דגם', m.bat.name) + row('מספר סידורי', m.bat.serial)
      + (m.bat2 ? '<p class="note">מזוהה גם סוללה שנייה.</p>' : '') + '</section>';

    h += '<section class="card"><h2>' + ICON.plug + 'יציאות אביזרים (לטעינת טלפון)</h2>'
      + rowHtml('Low Power Port', portState(m.ports.low)) + rowHtml('High Power Port', portState(m.ports.high))
      + '<p class="note">ניסיוני: פענוח הערך הזה לא אומת באופן עצמאי. יציאות אלה נפרדות מיציאת התאורה.</p></section>';

    h += '<section class="card"><h2>' + ICON.warn + 'תקלות ושירות</h2>'
      + rowHtml('תקלות פעילות/שמורות', m.issues == null ? pill('na', 'לא נסרק') : m.issues === 0 ? pill('ok', 'אין') : pill('warn', String(m.issues)))
      + rowHtml('תזכורת שירות מוגדרת', yn(m.serviceSet)) + issueRows(m) + '</section>';

    h += '<section class="card"><button class="btn sec" id="btnCopy" style="margin:0">העתק סיכום לשליחה</button>'
      + '<button class="btn ghost" id="btnAgain">סרוק שוב</button>'
      + '<p class="note">זמן הסריקה: ' + esc(new Date(m.readAt).toLocaleString('he-IL')) + '</p></section>';

    $('results').innerHTML = h;
    $('results').classList.remove('hidden');
    try { $('results').focus({ preventScroll: false }); } catch (_) {}
    const sd = $('stepsD'); if (sd) sd.open = false;
    $('btnCopy').onclick = () => copySummary(m);
    $('btnAgain').onclick = () => doConnect();
    const hero = $('lightHero');
    if (hero && hero.scrollIntoView) hero.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function summaryText(m) {
    const L = m.light;
    const lines = [
      'סריקת Bosch Smart System' + (m.demo ? ' (הדגמה)' : ''),
      'תאורה מותקנת (0x1820): ' + (!L.availableRead ? 'לא נקרא' : L.available ? 'כן' : 'לא'),
      'תאורה דולקת: ' + (L.on == null ? '?' : L.on ? 'כן' : 'לא'),
      'מצב תאורה: ' + (L.config == null ? '?' : L.config) + ', הספק: ' + (L.powerW == null ? '?' : L.powerW + ' W'),
      'יחידת הינע: ' + (m.du.name || '?') + ' ' + (m.du.code || '') + ' sw ' + (m.du.sw || '?'),
      'בקר: ' + (m.rc.name || '?') + ' ' + (m.rc.code || '') + ' sw ' + (m.rc.sw || '?'),
      'סוללה: ' + (m.bat.name || '?') + ', טעינה ' + (m.soc != null ? m.soc + '%' : '?') + ', בריאות ' + (m.soh != null ? m.soh + '%' : '?') + ', מחזורים ' + (m.cycles != null ? m.cycles : '?'),
      'Low/High Power Port: ' + (m.ports.low ? (m.ports.low.display || '?') : '?') + ' / ' + (m.ports.high ? (m.ports.high.display || '?') : '?'),
      'תקלות: ' + (m.issues == null ? 'לא נסרק' : m.issues),
      'מחלקת מהירות: ' + (m.speedClass || '?') + ', ניתוק סיוע: ' + (m.assistKmh != null ? m.assistKmh : '?') + ' קמ"ש',
    ].concat((m.issueList || []).map(function (x) { return 'תקלה ' + x.code + ' (' + x.component + ')' + (x.count != null ? ' x' + x.count : '') + (x.when ? ' ' + x.when : '') + (x.title ? ': ' + x.title : ''); }));
    return lines.join('\n');
  }
  async function copySummary(m) {
    const t = summaryText(m);
    const btn = $('btnCopy');
    try {
      await navigator.clipboard.writeText(t);
      btn.textContent = 'הועתק';
    } catch (e) {
      const ta = document.createElement('textarea');
      ta.value = t; ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select();
      try { document.execCommand('copy'); btn.textContent = 'הועתק'; } catch (e2) { btn.textContent = 'ההעתקה נכשלה'; }
      document.body.removeChild(ta);
    }
    setTimeout(() => { btn.textContent = 'העתק סיכום לשליחה'; }, 2000);
  }

  // ---------------------------------------------------------- progress
  W.on('progress', (p) => {
    if (!p || !p.total) return;
    $('prog').classList.remove('hidden');
    $('progLabel').classList.remove('hidden');
    { const pct = Math.min(100, Math.round((p.done / p.total) * 100)); $('progBar').style.width = pct + '%'; $('prog').setAttribute('aria-valuenow', String(pct)); }
    $('progLabel').textContent = 'קורא נתונים... ' + Math.min(100, Math.round((p.done / p.total) * 100)) + '%';
  });
  W.on('connectionlost', () => {
    showError({ name: 'ConnectionLost', message: 'timeout: החיבור לאופניים אבד באמצע הסריקה' });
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

  async function doConnect() {
    clearError();
    if (!envState.usable) { showEnv(envState); return; }
    busy(true);
    $('btnConnect').textContent = 'מתחבר...';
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
      $('btnConnect').textContent = 'התחבר וסרוק';
    }
  }

  async function doDemo() {
    clearError();
    busy(true);
    try { await W.startDemo(); render(); } catch (err) { showError(err); } finally { busy(false); }
  }

  // Advanced mode gate: no link to the writing page exists until the exact
  // acknowledgment phrase is typed. This page itself never writes.
  const ADV_PHRASES = ['אני אחראי לבדי', 'i agree that this is on my sole responsibility'];
  function advPhraseOk(v) { const s = String(v || '').replace(/\s+/g, ' ').trim().toLowerCase(); return ADV_PHRASES.indexOf(s) !== -1; }
  const ADV_I18N = {
    he: { dir: 'rtl', summary: 'אפשרויות מתקדמות',
      text: '<p id="advTitle"><b>אזהרה.</b> המצב המתקדם (באנגלית) יכול לשלוח פקודות כתיבה למנוע של האופניים. הוא ניסיוני, לא רשמי ולא קשור ל־Bosch. דף הסריקה הזה נשאר לקריאה בלבד.</p><ul><li>כתיבה לא נכונה עלולה לפגוע במערכת ההנעה או בבקר, ואין ביטול אוטומטי. ייתכן שיידרש תיקון אצל יבואן או Bosch.</li><li>שינוי הגדרות עלול לבטל את האחריות של היצרן או של היבואן.</li><li>בישראל נוהל משרד התחבורה ה־02־2019 קובע הספק מרבי של 250 וואט וניתוק הסיוע מעל 25 קמ"ש. שינוי מהירות, הספק או הגדרות תאורה עלול להוציא את האופניים מהכללים האלה. הרכיבה עליהם אז באחריותך המשפטית בלבד.</li><li>גם אחרי המעבר, כל כתיבה במצב המתקדם דורשת אישור נפרד.</li></ul>',
      label: 'כדי להמשיך הקלד במדויק: <b>אני אחראי לבדי</b>',
      status: 'הכפתור מושבת עד להקלדת הנוסח המדויק.', statusOn: 'הנוסח תקין. אפשר להמשיך.', go: 'המשך למצב מתקדם' },
    en: { dir: 'ltr', summary: 'Advanced options',
      text: '<p id="advTitle"><b>Warning.</b> Advanced mode can send write commands to the bike\'s motor. It is experimental, unofficial and not affiliated with Bosch. This scan page stays read-only.</p><ul><li>A wrong write can damage the drive unit or controller. There is no automatic undo. A repair by the importer or Bosch may be needed.</li><li>Changing settings can void the manufacturer or importer warranty.</li><li>In Israel, Transport Ministry procedure H-02-2019 sets a 250 W maximum and assist cut-off above 25 km/h. Changing speed, power or light settings can take the bike outside these rules. Riding it is then your sole legal responsibility.</li><li>Even after continuing, every write in advanced mode needs a separate confirmation.</li></ul>',
      label: 'To continue, type exactly: <b>I agree that this is on my sole responsibility</b>',
      status: 'The button stays disabled until the exact text is typed.', statusOn: 'Text accepted. You can continue.', go: 'Continue to advanced mode' }
  };
  let advLang = 'he';
  function setAdvLang(l) {
    if (!ADV_I18N[l]) return;
    advLang = l;
    const d = ADV_I18N[l], body = $('advBody');
    body.setAttribute('lang', l); body.setAttribute('dir', d.dir);
    $('advSummary').textContent = d.summary;
    $('advText').innerHTML = d.text;
    $('advLabel').innerHTML = d.label;
    $('advGo').textContent = d.go;
    advStatusRefresh();
    $('advLangHe').setAttribute('aria-pressed', l === 'he' ? 'true' : 'false');
    $('advLangEn').setAttribute('aria-pressed', l === 'en' ? 'true' : 'false');
  }
  function advStatusRefresh() {
    const d = ADV_I18N[advLang];
    $('advStatus').textContent = advPhraseOk($('advAck').value) ? d.statusOn : d.status;
  }
  function initAdvancedGate() {
    const inp = $('advAck'), go = $('advGo');
    if (!inp || !go) return;
    inp.addEventListener('input', () => { const ok = advPhraseOk(inp.value); go.disabled = !ok; go.setAttribute('aria-disabled', ok ? 'false' : 'true'); advStatusRefresh(); });
    ['advLangHe', 'advLangEn'].forEach((id) => { const b = $(id); if (b) b.addEventListener('click', () => setAdvLang(b.getAttribute('data-lang'))); });
    go.addEventListener('click', () => { if (advPhraseOk(inp.value)) location.assign('index.html?full=1'); });
  }

  function init() {
    showEnv(envState);
    widenUsbFilter();
    $('btnConnect').addEventListener('click', doConnect);
    $('btnDemo').addEventListener('click', doDemo);
    initAdvancedGate();
    if (/[?&]demo=1/.test(location.search)) doDemo();
  }
  window.Bes3Scan = { advPhraseOk, ADV_I18N, classifyError, envCheck, summaryText, model, render };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
