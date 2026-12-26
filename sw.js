const CACHE='vp-610-seasons';
const ROOT=new URL('./',self.registration.scope).href;
const HOME=new URL('index.html',ROOT).href;
const ASSETS=['index.html','ui.js','calendar.js','usage.js','indexation.js','income.js','dismissal.js','housing-rates.js','housing.js','insurance.js','payouts.js','ui.css','nunito-latin.woff2','nunito-latin-ext.woff2','nunito-cyrillic.woff2','territories.js','manifest.webmanifest','icon-192.png','icon-512.png','icon-winter.webp','icon-february.webp','icon-march.webp','icon-may.webp'].map(p=>new URL(p,ROOT).href);
self.addEventListener('install',event=>event.waitUntil((async()=>{
 const cache=await caches.open(CACHE);
 await cache.addAll(ASSETS.map(url=>new Request(url,{cache:'reload'})));
 await cache.put(ROOT,(await cache.match(HOME)).clone());
 await self.skipWaiting();
})()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{
 await self.clients.claim();
 await Promise.all((await caches.keys()).filter(k=>k.startsWith('vp-')&&k!==CACHE).map(k=>caches.delete(k)));
})()));
async function refill(cache,url){
 const response=await fetch(url,{cache:'reload'})
 if(response.ok&&!response.redirected){
  try{await cache.put(url,response.clone())}catch{}
 }
 return response
}
self.addEventListener('fetch',event=>{
 const req=event.request;
 if(req.method!=='GET'||!req.url.startsWith(ROOT))return;
 if(req.mode==='navigate'||req.destination==='document'){
  event.respondWith((async()=>{
   const cache=await caches.open(CACHE);
   const saved=await cache.match(HOME)||await cache.match(ROOT);
   if(saved)return saved;
   try{return await refill(cache,HOME)}catch{return new Response('<html lang="ru"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><body style="background:white;color:#192b43;font:18px sans-serif;padding:24px">Нет сохранённой копии приложения. Подключитесь к интернету и откройте приложение повторно.</body></html>',{headers:{'Content-Type':'text/html; charset=utf-8'}})}
  })());return;
 }
 const url=new URL(req.url)
 url.search=''
 if(!ASSETS.includes(url.href))return
 event.respondWith((async()=>{
  const cache=await caches.open(CACHE)
  return await cache.match(url.href)||refill(cache,url.href)
 })());
});
