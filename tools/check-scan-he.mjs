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
process.exit(fail ? 1 : 0);
