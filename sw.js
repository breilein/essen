// One complete, versioned app shell per GitHub Pages project scope.
// Increment VERSION whenever the precached files change.
const VERSION='1.1.9';
const SCOPE=self.registration.scope;
const PREFIX='wochenmenue-shell:'+SCOPE+':';
const CACHE=PREFIX+VERSION;
const ASSETS=['./','./index.html','./css/app.css','./js/core.js','./js/suggestions-core.js','./js/inspiration-core.js','./js/shopping-core.js','./js/food-core.js','./js/bring-core.js','./js/shopping-ui.js','./js/sync-core.js','./js/sync-engine.js','./js/retention-core.js','./js/import-core.js','./js/import-ui.js','./js/google-sync.js','./js/sync-ui.js','./js/storage.js','./js/recipe-picker.js','./js/app.js','./js/pwa.js','./manifest.webmanifest','./icons/icon-192.png','./icons/icon-512.png'];
const APP_URL=new URL('./index.html',SCOPE).href;
const ASSET_URLS=new Set(ASSETS.map(path=>new URL(path,SCOPE).href));
self.addEventListener('install',event=>{
  // Do not activate a partially downloaded update and do not auto-skip the previous version.
  event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll([...ASSET_URLS].map(url=>new Request(url,{cache:'reload'})))));
});
self.addEventListener('message',event=>{
  if(event.data?.type==='ACTIVATE_UPDATE')event.waitUntil(self.skipWaiting());
});
self.addEventListener('activate',event=>{
  event.waitUntil((async()=>{
    for(const name of await caches.keys()){
      if(name.startsWith(PREFIX)&&name!==CACHE)await caches.delete(name);
      // v0.1 used an unscoped cache. Remove it only when all its entries are ours.
      if(name==='unser-wochenmenue-v0.1.0'){
        const old=await caches.open(name),entries=await old.keys();
        if(entries.length&&entries.every(req=>req.url.startsWith(SCOPE)))await caches.delete(name);
      }
    }
    await self.clients.claim();
  })());
});
self.addEventListener('fetch',event=>{
  const request=event.request;
  if(request.method!=='GET')return;
  const url=new URL(request.url);
  // Only serve the two actual app entry URLs; never mask other paths/requests.
  if(request.mode==='navigate'&&(url.pathname===new URL(SCOPE).pathname||url.pathname===new URL(APP_URL).pathname)&&url.origin===new URL(SCOPE).origin){
    event.respondWith(caches.open(CACHE).then(cache=>cache.match(APP_URL)).then(cached=>cached||fetch(request)));
    return;
  }
  if(!ASSET_URLS.has(url.href))return;
  event.respondWith(caches.open(CACHE).then(cache=>cache.match(request)).then(cached=>cached||fetch(request)));
});
