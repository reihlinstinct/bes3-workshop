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
t('advanced gate accepts only the exact phrases', S.advPhraseOk('אני מקבל את התנאים') && S.advPhraseOk('  אני   מקבל את התנאים ') && S.advPhraseOk('I accept the terms') && !S.advPhraseOk('I agree') && !S.advPhraseOk('אני אחראי לבדי') && !S.advPhraseOk('אני מקבל') && !S.advPhraseOk(''));
t('gate has no second language switch (it follows the page selector)', !/advLang|advlang/.test(html) && !/advLang|advlang/.test(js));
t('static HTML has no English warning (Hebrew default only)', !/Warning\./.test(html));
t('a11y: selector is a labelled select built from the strings document, announced via a live region', /id="langHost"/.test(html) && /id="langLive"[^>]*role="status"[^>]*aria-live="polite"/.test(html) && /createElement\('select'\)/.test(js) && /setAttribute\('for', 'langSel'\)/.test(js) && /langChanged/.test(js));
t('a11y: lang and dir on <html> are updated on change', /setAttribute\('lang', m\.lang\)/.test(js) && /setAttribute\('dir', m\.dir\)/.test(js));
t('a11y: skip link, live regions, labelled progress', /class="skip"/.test(html) && /id="errBox" role="alert"/.test(html) && /id="prog"[^>]*role="progressbar"/.test(html));
t('a11y: focus-visible styles and reduced motion', /:focus-visible/.test(html) && /prefers-reduced-motion/.test(html));
t('a11y: decorative svgs hidden from screen readers', !/<svg (?![^>]*aria-hidden)/.test(html));

// 4. Strings document fails to load: the Hebrew markup in the page must stay, no raw keys.
async function failedLoad(fetchImpl) {
  const written = [];
  const mk2 = () => ({ addEventListener() {}, setAttribute() {}, classList: { add() {}, remove() {}, toggle() {}, contains() { return true; } }, style: {}, appendChild() {}, set innerHTML(v) { written.push(v); }, get innerHTML() { return ''; }, set textContent(v) { written.push(v); }, get textContent() { return ''; } });
  const e2 = {};
  const st = { clearTimeout, setTimeout, fetch: fetchImpl, navigator: { userAgent: '', languages: ['en'] }, document: { readyState: 'complete', getElementById: (id) => e2[id] || (e2[id] = mk2()), addEventListener() {}, documentElement: { attrs: {}, setAttribute(k, v) { this.attrs[k] = v; } }, querySelectorAll: () => [], createElement: () => mk2() }, window: {}, location: { search: '' }, localStorage: { getItem() { return null; }, setItem() {} } };
  st.window = st; st.window.Bes3Workshop = { on() {}, state: {} };
  vm.createContext(st); vm.runInContext(js, st);
  await new Promise((r) => setTimeout(r, 50));
  return { st, written };
}
for (const [name, f] of [['rejected fetch', () => Promise.reject(new Error('offline'))], ['http 404', () => Promise.resolve({ ok: false, status: 404 })], ['malformed document', () => Promise.resolve({ ok: true, json: async () => ({}) })]]) {
  const { st, written } = await failedLoad(f);
  t('strings load failure (' + name + '): page markup is not rewritten with raw keys', !written.some((w) => /\b(advWarn|advIntro|step1|advLabel|connect)\b/.test(String(w))) && !written.some((w) => /<li>/.test(String(w))));
  t('strings load failure (' + name + '): html lang/dir stay Hebrew defaults', st.document.documentElement.attrs.lang === undefined && st.document.documentElement.attrs.dir === undefined);
  t('strings load failure (' + name + '): t() returns Hebrew text, never the key', /[\u0590-\u05FF]/.test(st.Bes3Scan.t('advWarn')) && st.Bes3Scan.t('advWarn') !== 'advWarn');
}
process.exit(fail ? 1 : 0);
