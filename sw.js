"use strict";
// Only immutable application assets, never card data, IndexedDB or encrypted exports.
// The version is checked by test_pwa.cjs; refresh it when any shell asset changes.
const VERSION="4a038b4db189c3265cfc650a";
const BASE=new URL(self.registration.scope);
const PREFIX="card-app-shell:"+BASE.href+":";
const CACHE=PREFIX+VERSION;
const FILES=["index.html","manifest.webmanifest","icon-192.png","icon-512.png"];
const urls=FILES.map(name=>new URL(name,BASE).href);
const index=urls[0];
self.addEventListener("install",event=>{
 event.waitUntil((async()=>{
  const cache=await caches.open(CACHE);
  try{
   for(const url of urls){
    const response=await fetch(url,{cache:"reload",credentials:"same-origin",redirect:"error"});
    if(!response.ok||response.url!==url)throw new Error("Application asset unavailable");
    await cache.put(url,response);
   }
  }catch(error){await caches.delete(CACHE);throw error}
 })());
});
self.addEventListener("activate",event=>{
 event.waitUntil((async()=>{
  for(const key of await caches.keys())if(key.startsWith(PREFIX)&&key!==CACHE)await caches.delete(key);
  await self.clients.claim();
 })());
});
self.addEventListener("fetch",event=>{
 const request=event.request, url=new URL(request.url);
 // Card reading and contact registration the user starts go straight to the network and are never cached.
 if(["https://api.anthropic.com/v1/messages","https://people.googleapis.com/v1/","https://sheets.googleapis.com/v4/spreadsheets/","https://www.googleapis.com/drive/v3/files","https://www.googleapis.com/upload/drive/v3/files"].some(u=>url.href.startsWith(u)))return;
 // Google's sign-in page returns with a fragment; it is never part of a cache key.
 url.hash="";
 const navigation=request.mode==="navigate"&&(url.href===BASE.href||url.href===index);
 if(request.method!=="GET"||url.origin!==BASE.origin||(!navigation&&!urls.includes(url.href))){
  // No pass-through fetch, including query strings, external URLs or unknown paths.
  event.respondWith(Promise.resolve(new Response("Not available",{status:404})));return;
 }
 event.respondWith((async()=>{
  const cache=await caches.open(CACHE);
  const response=await cache.match(navigation?index:url.href);
  return response||new Response("Offline application assets unavailable",{status:503});
 })());
});
