Headless Chrome smoke test that emulates Android Chrome (touch, 412x915, Android UA) with a mocked `navigator.usb`.
Serve the repo root (`python3 -m http.server 8765`), then `node tools/android-smoke/smoke.mjs`. Needs google-chrome on PATH and Node 22.
It checks: no-WebUSB, iOS, picker cancelled, claim failure, silent bridge, and demo results render. It cannot test a real OTG connection.
