"use strict";
const CACHE="impact-atlas-shell-v5";
const SHELL=new URL("./index.html",self.location.href).href;
self.addEventListener("install",event=>event.waitUntil(caches.open(CACHE).then(c=>c.add(new Request(SHELL,{cache:"reload"}))).then(()=>self.skipWaiting())));
self.addEventListener("activate",event=>event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith("impact-atlas-shell-")&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener("fetch",event=>{
 const u=new URL(event.request.url);
 if(event.request.method!=="GET"||event.request.mode!=="navigate"||u.origin!==self.location.origin||![new URL("./",self.location.href).pathname,new URL(SHELL).pathname].includes(u.pathname))return;
 event.respondWith(fetch(event.request).then(async r=>{if(r.ok){let c=await caches.open(CACHE);await c.put(SHELL,r.clone())}return r}).catch(async()=>await caches.match(SHELL)||new Response("Offline shell unavailable",{status:503})));
});