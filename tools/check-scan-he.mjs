// Static checks for the Hebrew read-only scan page (scan.html + web/scan-he.js).
// Run: node tools/check-scan-he.mjs
import fs from 'node:fs';
import vm from 'node:vm';
const js = fs.readFileSync(new URL('../web/scan-he.js', import.meta.url), 'utf8');
const html = fs.readFileSync(new URL('../scan.html', import.meta.url), 'utf8');
let fail = 0;
const t = (name, ok) => { console.log((ok ? 'ok   ' : 'FAIL ') + name); if (!ok) fail++; };

// 1. The scan page must never reach a writer.
for (const w of ['Writers', 'runPlan', 'setExperimental', 'clearFaultMemory', 'writeVerified', 'GENERIC_WRITE', 'connectBleMcsp']) {
  t('scan-he.js does not reference ' + w, !js.includes(w));
}
t('scan.html does not load report-pdf / ui.js', !/report-pdf|workshop\/ui\.js/.test(html));
t('scan.html is RTL Hebrew', /lang="he"\s+dir="rtl"/.test(html));
t('scan.html has no external URLs in src/href', !/(?:src|href)="https?:\/\//.test(html));

// 2. Error classification (run the real function in a stub DOM).
const stub = { navigator: { userAgent: '' }, document: { readyState: 'complete', getElementById: () => ({ addEventListener() {}, setAttribute() {}, classList: { add() {}, remove() {} }, style: {} }), addEventListener() {} }, window: {}, location: { search: '' } };
stub.window = stub; stub.window.Bes3Workshop = { on() {}, state: {} };
vm.createContext(stub); vm.runInContext(js, stub);
const S = stub.Bes3Scan;
const cls = (name, message) => S.classifyError({ name, message }).title;
t('cancel -> not selected', cls('NotFoundError', 'No device selected.').includes('לא נבחר'));
t('claim -> cannot claim', cls('NetworkError', 'Unable to claim interface.').includes('לתפוס'));
t('security -> blocked', cls('SecurityError', 'Access denied.').includes('נחסמה'));
t('ack -> not acknowledged', cls('Error', 'Write not acknowledged').includes('לא מאשרים'));
t('timeout -> no answer', cls('Error', 'timeout: no response').includes('לא ענו'));
t('unknown -> generic', cls('Error', 'weird').includes('נכשל'));
const env = (ua, usb, secure = true) => { stub.navigator = { userAgent: ua }; if (usb) stub.navigator.usb = {}; stub.isSecureContext = secure; return S.envCheck(); };
t('iOS blocked', !env('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) CriOS/130', false).usable);
t('Firefox blocked', !env('Mozilla/5.0 (Android 14; Mobile; rv:130.0) Gecko/130.0 Firefox/130.0', false).usable);
t('Android Chrome with usb ok', env('Mozilla/5.0 (Linux; Android 14; Pixel 8) Chrome/130.0.0.0 Mobile Safari/537.36', true).usable);
t('Android Chrome without usb blocked', !env('Mozilla/5.0 (Linux; Android 14; Pixel 8) Chrome/130.0.0.0 Mobile Safari/537.36', false).usable);
t('insecure context blocked', !env('Mozilla/5.0 (Linux; Android 14; Pixel 8) Chrome/130.0.0.0 Mobile Safari/537.36', true, false).usable);
// 3. Advanced-mode gate: no direct link to the writing page, exact typed phrase required.
t('scan.html has no direct link to index.html', !/href="index\.html/.test(html) && !/workshop\.html/.test(html));
t('advanced gate has typed input and disabled button', /id="advAck"/.test(html) && /id="advGo"[^>]*disabled/.test(html));
t('advanced gate accepts only the exact phrase', S.advPhraseOk('אני מקבל את התנאים') && S.advPhraseOk('  אני   מקבל את התנאים ') && !S.advPhraseOk('אני אחראי לבדי') && !S.advPhraseOk('אני מקבל') && !S.advPhraseOk(''));
t('advanced gate mentions the 25 km/h rule (he default, en on switch)', html.includes('25 קמ"ש') && S.ADV_I18N.en.text.includes('25 km/h') && S.ADV_I18N.he.text.includes('25 קמ"ש'));
t('advanced gate shows one language at a time: default he, no English warning in static HTML', !/Warning\./.test(html) && /id="advBody" lang="he" dir="rtl"/.test(html));
t('language switch buttons expose aria-pressed', /id="advLangHe"[^>]*aria-pressed="true"/.test(html) && /id="advLangEn"[^>]*aria-pressed="false"/.test(html));
t('each language sets dir', S.ADV_I18N.he.dir === 'rtl' && S.ADV_I18N.en.dir === 'ltr');
t('gate accepts the English phrase', S.advPhraseOk('I accept the terms') && !S.advPhraseOk('I agree'));
t('a11y: skip link, live regions, labelled progress', /class="skip"/.test(html) && /id="errBox" role="alert"/.test(html) && /id="prog"[^>]*role="progressbar"/.test(html));
t('a11y: focus-visible styles and reduced motion', /:focus-visible/.test(html) && /prefers-reduced-motion/.test(html));
t('a11y: decorative svgs hidden from screen readers', !/<svg (?![^>]*aria-hidden)/.test(html));
t('a11y: English switch label is marked lang=en', /id="advLangEn"[^>]*lang="en"/.test(html));
process.exit(fail ? 1 : 0);
