import {launch,sleep} from './cdp.mjs';
import fs from 'node:fs';
const ANDROID='Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Mobile Safari/537.36';
const IOS='Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/130.0.0.0 Mobile/15E148 Safari/604.1';
const URL='http://localhost:8765/scan.html';
const mocks={
 none:`delete Navigator.prototype.usb; try{Object.defineProperty(navigator,'usb',{value:undefined,configurable:true})}catch(e){}`,
 cancel:`Object.defineProperty(navigator,'usb',{configurable:true,value:{requestDevice:async()=>{throw new DOMException('No device selected.','NotFoundError')},addEventListener(){}}})`,
 claim:`Object.defineProperty(navigator,'usb',{configurable:true,value:{addEventListener(){},requestDevice:async()=>({productName:'Mock',open:async()=>{},close:async()=>{},claimInterface:async()=>{throw new DOMException('Unable to claim interface.','NetworkError')}})}})`,
 silent:`Object.defineProperty(navigator,'usb',{configurable:true,value:{addEventListener(){},requestDevice:async()=>({productName:'Mock',open:async()=>{},close:async()=>{},claimInterface:async()=>{},selectConfiguration:async()=>{},controlTransferIn:async()=>({status:'ok',data:new DataView(new ArrayBuffer(1))}),controlTransferOut:async()=>({status:'ok',bytesWritten:0}),transferOut:async(e,d)=>({status:'ok',bytesWritten:d.byteLength}),transferIn:async()=>{await new Promise(r=>setTimeout(r,300));return {status:'ok',data:new DataView(new ArrayBuffer(0))}},releaseInterface:async()=>{},reset:async()=>{}})}})`,
};
async function scenario(name,ua,mock,steps,shot){
  const c=await launch();
  const {send}=c; const errs=[];
  await send('Page.enable'); await send('Runtime.enable');
  await send('Emulation.setDeviceMetricsOverride',{width:412,height:915,deviceScaleFactor:2,mobile:true});
  await send('Emulation.setTouchEmulationEnabled',{enabled:true});
  await send('Network.setUserAgentOverride',{userAgent:ua});
  if(mock) await send('Page.addScriptToEvaluateOnNewDocument',{source:mock});
  await send('Page.navigate',{url:URL+(steps.query||'')});
  await sleep(1500);
  const ev=async(e)=>{const r=await send('Runtime.evaluate',{expression:e,awaitPromise:true,returnByValue:true});return r.result.value;};
  for(const s of steps.do||[]){ await ev(s); await sleep(steps.wait||1500);} 
  const text=await ev('document.body.innerText');
  const info=await ev('JSON.stringify({btnDisabled:document.getElementById("btnConnect").disabled,hscroll:document.documentElement.scrollWidth>document.documentElement.clientWidth,dir:document.documentElement.dir})');
  for(const e of c.events){ if(e.method==='Runtime.exceptionThrown') errs.push(e.params.exceptionDetails.exception?.description||e.params.exceptionDetails.text); }
  if(shot){ const r=await send('Page.captureScreenshot',{format:'png',captureBeyondViewport:!!steps.full}); fs.writeFileSync(shot,Buffer.from(r.data,'base64')); }
  console.log('=== '+name,info,'\nJS errors:',errs.length?errs:'none','\n'+text.split('\n').filter(x=>x.trim()).slice(0,steps.lines||14).join(' | ').slice(0,900));
  c.close();
}
const click=`document.getElementById('btnConnect').click()`;
await scenario('android-no-usb',ANDROID,mocks.none,{},'/tmp/s_nousb.png');
await scenario('ios',IOS,null,{},'/tmp/s_ios.png');
await scenario('android-cancel',ANDROID,mocks.cancel,{do:[click]},'/tmp/s_cancel.png');
await scenario('android-claim-fail',ANDROID,mocks.claim,{do:[click]},'/tmp/s_claim.png');
await scenario('android-silent-bridge',ANDROID,mocks.silent,{do:[click],wait:25000},'/tmp/s_silent.png');
await scenario('android-demo',ANDROID,mocks.cancel,{do:[`document.getElementById('btnDemo').click()`],lines:60,full:true},'/tmp/s_demo.png');
process.exit(0);
