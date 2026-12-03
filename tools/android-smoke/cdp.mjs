import { spawn } from 'node:child_process';
import fs from 'node:fs';
export async function launch(){
  const port=9400+Math.floor(Math.random()*400);
  const ch=spawn('google-chrome',['--headless=new','--no-sandbox','--disable-gpu',`--remote-debugging-port=${port}`,'--user-data-dir=/tmp/t/prof'+port,'about:blank'],{stdio:'ignore'});
  let tabs; for(let i=0;i<50;i++){ try{ tabs=await (await fetch(`http://127.0.0.1:${port}/json`)).json(); if(tabs.length) break;}catch{} await new Promise(r=>setTimeout(r,200)); }
  const ws=new WebSocket(tabs.find(t=>t.type==='page').webSocketDebuggerUrl);
  await new Promise(r=>ws.onopen=r);
  let id=0; const pend=new Map(); const events=[];
  ws.onmessage=(m)=>{const d=JSON.parse(m.data); if(d.id&&pend.has(d.id)){pend.get(d.id)(d);pend.delete(d.id);} else events.push(d);};
  const send=(method,params={})=>new Promise(res=>{const i=++id;pend.set(i,res);ws.send(JSON.stringify({id:i,method,params}));}).then(r=>{if(r.error)throw new Error(method+': '+JSON.stringify(r.error));return r.result;});
  return {send,events,close:()=>{ws.close();ch.kill();}};
}
export const sleep=(ms)=>new Promise(r=>setTimeout(r,ms));
