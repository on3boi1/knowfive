// Measure the permanent origin's transfer size and HTTP timings, independent of browser rendering.
import {gzipSync} from 'node:zlib';
const origin='https://knowfive.pages.dev';
const get=async path=>{const at=performance.now(),r=await fetch(new URL(path,origin));if(!r.ok)throw Error('HTTP '+r.status);return {body:await r.text(),ms:Math.round(performance.now()-at)}};
const home=await get('/');const entry=home.body.match(/<script\b[^>]*\bsrc="([^"]+)"/)?.[1],css=home.body.match(/<link\b[^>]*\brel="stylesheet"[^>]*href="([^"]+)"/)?.[1];
const result={at:new Date().toISOString(),entryGzip:entry?gzipSync((await get(entry)).body).length:0,cssGzip:css?gzipSync((await get(css)).body).length:0,homeMs:[],sessionMs:[]};
for(let i=0;i<5;i++){result.homeMs.push((await get('/')).ms);result.sessionMs.push((await get('/api/me')).ms)}
console.log(JSON.stringify(result));

