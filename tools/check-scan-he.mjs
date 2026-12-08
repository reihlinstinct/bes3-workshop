// Static checks for the multi-language read-only scan page (scan.html, web/scan-he.js, web/scan-strings.json).
// Run: node tools/check-scan-he.mjs
import fs from 'node:fs';
import vm from 'node:vm';
const js = fs.readFileSync(new URL('../web/scan-he.js', import.meta.url), 'utf8');
const html = fs.readFileSync(new URL('../scan.html', import.meta.url), 'utf8');
const doc = JSON.parse(fs.readFileSync(new URL('../web/scan-strings.json', import.meta.url), 'utf8'));
let fail = 0;
const t = (name, ok) => { console.log((ok ? 'ok   ' : 'FAIL ') + name); if (!ok) fail++; };

// 1. The scan page must never reach a writer.
for (const w of ['Writers', 'runPlan', 'setExperimental', 'clearFaultMemory', 'writeVerified', 'GENERIC_WRITE', 'connectBleMcsp']) {
  t('scan-he.js does not reference ' + w, !js.includes(w));
}
t('scan.html does not load report-pdf / ui.js', !/report-pdf|workshop\/ui\.js/.test(html));
t('scan.html default markup is RTL Hebrew', /lang="he"\s+dir="rtl"/.test(html));
t('scan.html has no external URLs in src/href', !/(?:src|href)="https?:\/\//.test(html));

// 2. Strings document: one source of truth for languages (same pattern as the Ginot site).
const codes = Object.keys(doc.languages);
t('languages are he (default), en, ar, ru, am, fr', doc.default === 'he' && ['he', 'en', 'ar', 'ru', 'am', 'fr'].every((c) => codes.includes(c)) && codes.length === 6);
t('every language has a two-letter label, lang and dir', codes.every((c) => /^[A-Z]{2}$/.test(doc.languages[c].label) && doc.languages[c].lang && ['rtl', 'ltr'].includes(doc.languages[c].dir)));
t('he and ar are rtl, others ltr', doc.languages.he.dir === 'rtl' && doc.languages.ar.dir === 'rtl' && ['en', 'ru', 'am', 'fr'].every((c) => doc.languages[c].dir === 'ltr'));
const keys = Object.keys(doc.strings);
const missing = [];
for (const k of keys) for (const c of codes) if (typeof doc.strings[k][c] !== 'string') missing.push(c + ':' + k);
t('every key has a translation in every language (' + keys.length + ' keys)' + (missing.length ? ' missing ' + missing.slice(0, 5) : ''), missing.length === 0);
const bad = [];
for (const k of keys) for (const c of codes) { const v = doc.strings[k][c] || ''; if (c !== 'he' && k !== 'draftNote' && v === doc.strings[k].he && !/^(comp\.ConnectModule|comp\.AntiLockBrakeSystem|sumPorts)$/.test(k) && /[\u0590-\u05FF]/.test(v)) bad.push(c + ':' + k); }
t('non-Hebrew languages contain no untranslated Hebrew text', bad.length === 0);
t('placeholders match across languages', keys.every((k) => codes.every((c) => JSON.stringify((doc.strings[k][c].match(/\{\w+\}/g) || []).sort()) === JSON.stringify((doc.strings[k].he.match(/\{\w+\}/g) || []).sort()))));
t('[[b]] markers are balanced in every language', keys.every((k) => codes.every((c) => (doc.strings[k][c].match(/\[\[b\]\]/g) || []).length === (doc.strings[k][c].match(/\[\[\/b\]\]/g) || []).length)));
t('25 km/h rule present in the warning in every language', codes.every((c) => /25/.test(doc.strings.advL3[c]) && /2019/.test(doc.strings.advL3[c]) && /250/.test(doc.strings.advL3[c])));
t('non-Hebrew languages carry a machine-translation note, Hebrew none', codes.every((c) => (doc.languages[c].draft === (c !== 'he'))) && codes.filter((c) => c !== 'he').every((c) => doc.strings.draftNote[c].length > 10));

// 3. Runtime (the real code in a stub DOM).
const els = {};
const mk = () => ({ addEventListener() {}, setAttribute() {}, classList: { add() {}, remove() {}, toggle() {}, contains() { return true; } }, style: {}, appendChild() {}, innerHTML: '', textContent: '' });
const stub = { clearTimeout, setTimeout, navigator: { userAgent: '', languages: ['de-DE', 'fr-FR'] }, document: { readyState: 'complete', getElementById: (id) => els[id] || (els[id] = mk()), addEventListener() {}, documentElement: { attrs: {}, setAttribute(k, v) { this.attrs[k] = v; } }, querySelectorAll: () => [] }, window: {}, location: { search: '' }, localStorage: { m: {}, getItem(k) { return this.m[k] || null; }, setItem(k, v) { this.m[k] = String(v); } } };
stub.window = stub; stub.window.Bes3Workshop = { on() {}, state: {} };
vm.createContext(stub); vm.runInContext(js, stub);
const S = stub.Bes3Scan;
S.setStrings(doc);
t('browser language fallback picks the first supported language (fr)', S.getLang() === 'fr');
S.setLang('he', true);
t('selected language is stored and sets html lang and dir', stub.localStorage.m['bes3-workshop-lang'] === 'he' && stub.document.documentElement.attrs.lang === 'he' && stub.document.documentElement.attrs.dir === 'rtl');
S.setLang('ar', true);
t('Arabic sets lang=ar and dir=rtl', stub.document.documentElement.attrs.lang === 'ar' && stub.document.documentElement.attrs.dir === 'rtl');
S.setLang('am', true);
t('Amharic sets lang=am and dir=ltr', stub.document.documentElement.attrs.lang === 'am' && stub.document.documentElement.attrs.dir === 'ltr');
S.setLang('en', true);
t('stored language wins over the browser language', (S.setStrings(doc), S.getLang() === 'en'));
S.setLang('he', false);
const cls = (name, message) => S.classifyError({ name, message }).title;
t('cancel -> not selected', cls('NotFoundError', 'No device selected.').includes('לא נבחר'));
t('claim -> cannot claim', cls('NetworkError', 'Unable to claim interface.').includes('לתפוס'));
t('security -> blocked', cls('SecurityError', 'Access denied.').includes('נחסמה'));
t('ack -> not acknowledged', cls('Error', 'Write not acknowledged').includes('לא מאשרים'));
t('timeout -> no answer', cls('Error', 'timeout: no response').includes('לא ענו'));
t('unknown -> generic', cls('Error', 'weird').includes('נכשל'));
S.setLang('fr', false);
t('errors follow the page language (fr)', cls('Error', 'weird') === 'Échec de la connexion' && S.t('connect') === 'Se connecter et scanner');
S.setLang('he', false);
const env = (ua, usb, secure = true) => { stub.navigator = { userAgent: ua }; if (usb) stub.navigator.usb = {}; stub.isSecureContext = secure; return S.envCheck(); };
t('iOS blocked', !env('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) CriOS/130', false).usable);
t('Firefox blocked', !env('Mozilla/5.0 (Android 14; Mobile; rv:130.0) Gecko/130.0 Firefox/130.0', false).usable);
t('Android Chrome with usb ok', env('Mozilla/5.0 (Linux; Android 14; Pixel 8) Chrome/130.0.0.0 Mobile Safari/537.36', true).usable);
t('Android Chrome without usb blocked', !env('Mozilla/5.0 (Linux; Android 14; Pixel 8) Chrome/130.0.0.0 Mobile Safari/537.36', false).usable);
t('insecure context blocked', !env('Mozilla/5.0 (Linux; Android 14; Pixel 8) Chrome/130.0.0.0 Mobile Safari/537.36', true, false).usable);

// 4. Advanced-mode gate: no direct link to the writing page, exact typed phrase required, follows the page language.
t('scan.html has no direct link to index.html', !/href="index\.html/.test(html) && !/workshop\.html/.test(html));
t('advanced gate has typed input and disabled button', /id="advAck"/.test(html) && /id="advGo"[^>]*disabled/.test(html));
t('advanced gate (he page) accepts only the Hebrew phrase', S.advPhraseOk('אני מקבל את התנאים') && S.advPhraseOk('  אני   מקבל את התנאים ') && !S.advPhraseOk('I accept the terms') && !S.advPhraseOk('I agree') && !S.advPhraseOk('אני אחראי לבדי') && !S.advPhraseOk('אני מקבל') && !S.advPhraseOk(''));
for (const c of ['en', 'ar', 'ru', 'am', 'fr']) {
  S.setLang(c, false);
  t('advanced gate (' + c + ' page) accepts only the English phrase', S.advPhraseOk('I accept the terms') && S.advPhraseOk('  i   ACCEPT the terms ') && !S.advPhraseOk('אני מקבל את התנאים') && !S.advPhraseOk('I agree') && !S.advPhraseOk('I accept') && !S.advPhraseOk(''));
}
S.setLang('he', false);
t('gate has no second language switch (it follows the page selector)', !/advLang|advlang/.test(html) && !/advLang|advlang/.test(js));
t('static HTML has no English warning (Hebrew default only)', !/Warning\./.test(html));
t('a11y: selector is a labelled select built from the strings document, announced via a live region', /id="langHost"/.test(html) && /id="langLive"[^>]*role="status"[^>]*aria-live="polite"/.test(html) && /createElement\('select'\)/.test(js) && /setAttribute\('for', 'langSel'\)/.test(js) && /langChanged/.test(js));
t('a11y: lang and dir on <html> are updated on change', /setAttribute\('lang', m\.lang\)/.test(js) && /setAttribute\('dir', m\.dir\)/.test(js));
t('a11y: skip link, live regions, labelled progress', /class="skip"/.test(html) && /id="errBox" role="alert"/.test(html) && /id="prog"[^>]*role="progressbar"/.test(html));
t('a11y: focus-visible styles and reduced motion', /:focus-visible/.test(html) && /prefers-reduced-motion/.test(html));
t('a11y: decorative svgs hidden from screen readers', !/<svg (?![^>]*aria-hidden)/.test(html));

// 4. Strings document fails to load: realistic DOM built from scan.html, then real rendering paths.
const heStrings = Object.fromEntries(Object.entries(doc.strings).map(([k, v]) => [k, v.he]));
{
  const fb = js.match(/const FALLBACK_HE = (\{[\s\S]*?\n  \});/);
  let fbObj = null; try { fbObj = fb ? vm.runInNewContext('(' + fb[1] + ')') : null; } catch (_) { fbObj = null; }
  t('embedded Hebrew fallback exists and equals the Hebrew column of scan-strings.json (' + Object.keys(heStrings).length + ' keys)', !!fbObj && JSON.stringify(Object.keys(fbObj).sort()) === JSON.stringify(Object.keys(heStrings).sort()) && Object.keys(heStrings).every((k) => fbObj[k] === heStrings[k]));
  const used = [...js.matchAll(/\bt\('([^']+)'/g)].map((m) => m[1]);
  t('every literal t(key) in scan-he.js exists in the strings document', used.filter((k) => !/^(advL|comp\.)$/.test(k)).every((k) => k in heStrings) && [1,2,3,4].every((i) => 'advL' + i in heStrings));
}
// minimal DOM: elements by id and data-i18n from the real scan.html
function realisticDom() {
  const byId = {}; const i18n = []; const aria = [];
  const mkEl = (id, key, ariaKey, text) => ({ id, attrs: {}, _t: text || '', _h: '', style: {}, children: [], className: '', value: '', disabled: false,
    classList: { _s: new Set(), add(c) { this._s.add(c); }, remove(c) { this._s.delete(c); }, toggle(c, f) { if (f === undefined ? !this._s.has(c) : f) this._s.add(c); else this._s.delete(c); }, contains(c) { return this._s.has(c); } },
    addEventListener(ev, fn) { (this.h = this.h || {})[ev] = fn; }, setAttribute(k, v) { this.attrs[k] = v; }, getAttribute(k) { return k === 'data-i18n' ? key : k === 'data-i18n-aria' ? ariaKey : this.attrs[k] === undefined ? null : this.attrs[k]; }, appendChild(c) { this.children.push(c); }, focus() {},
    set textContent(v) { this._t = String(v); }, get textContent() { return this._t; }, set innerHTML(v) { this._h = String(v); }, get innerHTML() { return this._h; } });
  for (const m of html.matchAll(/<(\w+)([^>]*)>([^<]*)/g)) {
    const attrs = m[2]; const id = (attrs.match(/\bid="([^"]+)"/) || [])[1]; const key = (attrs.match(/data-i18n="([^"]+)"/) || [])[1]; const ak = (attrs.match(/data-i18n-aria="([^"]+)"/) || [])[1];
    if (id && !byId[id]) byId[id] = mkEl(id, key, ak, m[3].trim());
    if (key) { const e = id ? byId[id] : mkEl(null, key, ak, m[3].trim()); i18n.push(e); }
    if (ak) { const e = id ? byId[id] : mkEl(null, key, ak, ''); aria.push(e); }
  }
  const root = { attrs: {}, setAttribute(k, v) { this.attrs[k] = v; } };
  const document = { readyState: 'complete', title: '', getElementById: (id) => byId[id] || (byId[id] = mkEl(id)), addEventListener() {}, documentElement: root, createElement: () => mkEl(null), querySelectorAll: (sel) => (sel === '[data-i18n]' ? i18n : sel === '[data-i18n-aria]' ? aria : []) };
  return { document, byId, i18n, aria, root };
}
async function failedLoad(fetchImpl, navigatorOverride) {
  const dom = realisticDom();
  const st = { clearTimeout, setTimeout, fetch: fetchImpl, navigator: navigatorOverride || { userAgent: 'Mozilla/5.0 (Linux; Android 13) Chrome/120.0', languages: ['en'], usb: {} }, document: dom.document, window: {}, location: { search: '' }, localStorage: { getItem() { return null; }, setItem() {} }, isSecureContext: true };
  st.window = st; st.window.Bes3Workshop = { on() {}, state: {}, connect() { return Promise.resolve(); } };
  vm.createContext(st); vm.runInContext(js, st);
  await new Promise((r) => setTimeout(r, 60));
  return { st, dom };
}
const looksLikeKey = (v) => /^[a-zA-Z0-9]+(\.[a-zA-Z0-9]+)*$/.test(String(v).trim()) && String(v).trim() in heStrings;
for (const [name, f] of [['rejected fetch', () => Promise.reject(new Error('offline'))], ['http 404', () => Promise.resolve({ ok: false, status: 404 })], ['malformed document', () => Promise.resolve({ ok: true, json: async () => ({}) })], ['partial document', () => Promise.resolve({ ok: true, json: async () => ({ default: 'he', languages: { he: doc.languages.he }, strings: { title: { he: doc.strings.title.he } } }) })]]) {
  const { st, dom } = await failedLoad(f);
  const S2 = st.Bes3Scan;
  t('strings load failure (' + name + '): every data-i18n element shows its Hebrew string, none a raw key', dom.i18n.length > 5 && dom.i18n.every((e) => { const k = e.getAttribute('data-i18n'); const ok = e.textContent === heStrings[k] && !looksLikeKey(e.textContent); if (!ok) console.log('MISMATCH', k, JSON.stringify(e.textContent).slice(0,60)); return ok; }));
  t('strings load failure (' + name + '): aria labels are Hebrew', dom.aria.every((e) => e.attrs['aria-label'] === heStrings[e.getAttribute('data-i18n-aria')]));
  t('strings load failure (' + name + '): steps list and advanced warning render in Hebrew (not keys)', /<li>/.test(dom.byId.stepsList.innerHTML) && !/\bstep[1-4]\b/.test(dom.byId.stepsList.innerHTML) && dom.byId.advText.innerHTML.includes(heStrings.advWarn) && dom.byId.advLabel.innerHTML.includes('אני מקבל את התנאים'));
  t('strings load failure (' + name + '): html lang/dir are he/rtl and no selector is built', dom.root.attrs.lang === 'he' && dom.root.attrs.dir === 'rtl' && dom.byId.langHost.children.length === 0);
  t('strings load failure (' + name + '): advanced gate status text is Hebrew', /[\u0590-\u05FF]/.test(dom.byId.advStatus.textContent) && !looksLikeKey(dom.byId.advStatus.textContent));
  // generated env alert (no WebUSB) and a classified error block
  const noUsb = await failedLoad(f, { userAgent: 'Mozilla/5.0 (iPhone)', languages: ['en'], maxTouchPoints: 5 });
  t('strings load failure (' + name + '): env alert is Hebrew', noUsb.dom.byId.envAlert.innerHTML.includes(heStrings.envTitle) && noUsb.dom.byId.envAlert.innerHTML.includes(heStrings.envIos));
  S2.showError({ name: 'NotFoundError', message: 'No device selected.' });
  const eh = dom.byId.errBox.innerHTML;
  t('strings load failure (' + name + '): error block renders its Hebrew title, body and steps', typeof heStrings['errNoSel.title'] === 'string' && eh.includes(heStrings['errNoSel.title']));
  // result cards: render() after a failed fetch must show Hebrew labels, never raw keys
  st.Bes3Workshop.state = { values: { 'DriveUnit.PRODUCT_NAME': { status: 'ok', display: 'Drive Unit', value: 'Drive Unit' }, 'DriveUnit.SOFTWARE_VERSION': { status: 'ok', display: '19.54.0', value: '19.54.0' } }, components: { DriveUnit: true }, readAt: Date.now() };
  let renderErr = null; try { S2.render(true); } catch (e) { renderErr = e; }
  const rh = dom.byId.results.innerHTML;
  t('strings load failure (' + name + '): render() runs and result-card labels are Hebrew, no raw keys', !renderErr && ['lightH', 'duH', 'rcH', 'batH', 'portsH', 'issuesH', 'copyBtn', 'again', 'model', 'sw', 'soc', 'cycles'].every((k) => rh.includes(heStrings[k]) && !new RegExp('>' + k + '<').test(rh)));
  t('strings load failure (' + name + '): every key resolves to Hebrew through t()', Object.keys(heStrings).every((k) => S2.t(k) === heStrings[k]));
}

// 5. Update route and shop note (read-only; official links only)
t('update card has a typed-acceptance field and a hidden route container', /id="updAck"/.test(html) && /id="updRoute" class="hidden"/.test(html));
t('Bluetooth warning says it was not tested (all languages)', codes.every((c) => /not been tested|לא נבדק|لم يتم اختبار|не проверялось|не проверялись|አልተፈተነም|n'a pas été testée/.test(doc.strings.updWarnText[c])));
const perLang = (re) => codes.every((c) => re[c].test(doc.strings.updWarnText[c]));
t('Bluetooth warning says the scan page only reads and cannot write or update (all languages)', perLang({ he: /רק קורא/, en: /only reads/, ar: /تقرأ وتعرض الإصدارات فقط/, ru: /только читает/, am: /ብቻ ያነባል/, fr: /se contente de lire/ }));
t('Bluetooth warning names the advanced mode as a separate, experimental, unofficial tool (all languages)', perLang({ he: /נפרד, ניסיוני ולא רשמי/, en: /different tool, experimental and unofficial/, ar: /منفصلة، تجريبية وغير رسمية/, ru: /другой инструмент, экспериментальный и неофициальный/, am: /ሙከራዊና ኦፊሴላዊ ያልሆነ/, fr: /autre outil, expérimental et non officiel/ }));
t('Bluetooth warning says the advanced mode firmware route was not tested (all languages)', perLang({ he: /בו לא נבדקו/, en: /with it has not been tested/, ar: /ولم يتم اختبار.*بواسطته/, ru: /с его помощью не проверялись/, am: /በእሱ.*አልተፈተነም/, fr: /avec lui n'a pas été testée/ }));
t('update explanation makes no unsourced claim that an interrupted update can brick a unit (all languages)', codes.every((c) => !/unusable|ללבנה|תעטל|تعطّل|تعطل|из строя|ያበላሸው|inutilisable|brick/i.test(doc.strings.updWhy[c])));
t('shop note makes no online-catalogue claim (all languages)', codes.every((c) => !/catalogue|catalog|קטלוג|كتالوج|каталог|ካታሎግ|ካታሎጉ|catalogue en ligne/i.test(doc.strings.shopNote[c])));
t('Shimano line does not associate a motor with "V2" (all languages, fallback too)', codes.every((c) => !/V2/.test(doc.strings.updShimano[c])) && !/updShimano": "[^"]*V2/.test(js));
t('update route only links to official hosts', [...js.matchAll(/'(https:\/\/[^']+)'/g)].map((m) => new URL(m[1]).hostname).every((h) => ['help.bosch-ebike.com', 'www.bosch-ebike.com', 'bike.shimano.com', 'www.pedalim.co.il'].includes(h)));
t('shop note does not claim official Bosch service status', codes.every((c) => !/^.*(is an official|רשמית מטעם)/i.test(doc.strings.shopNote[c])));
{
  const { st, dom } = await failedLoad(() => Promise.resolve({ ok: true, json: async () => doc }));
  t('update route stays hidden until the phrase is typed', dom.byId.updRoute.innerHTML === '' && dom.byId.updRoute.classList.contains('hidden'));
  dom.byId.updAck.value = 'I accept the terms'; dom.byId.updAck.h.input();
  t('update route shows official links after the exact phrase', /help\.bosch-ebike\.com/.test(dom.byId.updRoute.innerHTML) && /bike\.shimano\.com/.test(dom.byId.updRoute.innerHTML) && !dom.byId.updRoute.classList.contains('hidden'));
  dom.byId.updAck.value = 'accept'; dom.byId.updAck.h.input();
  t('update route hides again for a wrong phrase', dom.byId.updRoute.innerHTML === '');
  const { st: st2, dom: dom2 } = await failedLoad(() => Promise.reject(new Error('offline')));
  t('shop links render with the embedded fallback', /pedalim\.co\.il\/polygon-kalosi-v3/.test(dom2.byId.shopLinks.innerHTML));
}

process.exit(fail ? 1 : 0);
