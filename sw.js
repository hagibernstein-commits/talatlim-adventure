// Family gatekeeper: network first, cached copy so installed games can start offline.
self.addEventListener('fetch',e=>{if(new URL(e.request.url).pathname==='/family-hub/gatekeeper.js'){e.respondWith(fetch(e.request,{cache:'reload'}).then(r=>{if(r.ok){const cp=r.clone();caches.open('fc-gatekeeper').then(c=>c.put(e.request,cp));}return r;}).catch(()=>caches.open('fc-gatekeeper').then(c=>c.match(e.request))));return;}});
const CACHE='talatlim-6.36.0b-family6';
const ROOT=new URL('./',self.location.href).href;
const ASSETS=['./','./index.html','./game6.js','./manifest.webmanifest','./arena-stadium.svg','./tl63.js'].map(p=>new URL(p,ROOT).href);
self.addEventListener('install',e=>{self.skipWaiting();e.waitUntil(caches.open(CACHE).then(c=>c.addAll(ASSETS.map(url=>new Request(url,{cache:'reload'})))))});
self.addEventListener('activate',e=>e.waitUntil(Promise.all([caches.keys().then(ks=>Promise.all(ks.filter(k=>k.startsWith('talatlim-')&&k!==CACHE).map(k=>caches.delete(k)))),self.clients.claim()])));
self.addEventListener('fetch',e=>{if(e.request.method!=='GET')return;const u=new URL(e.request.url);if(u.origin!==self.location.origin||!u.href.startsWith(ROOT))return;
 if(e.request.mode==='navigate'||u.pathname.endsWith('/manifest.webmanifest')){e.respondWith(fetch(e.request).then(r=>{if(r.ok){const copy=r.clone();caches.open(CACHE).then(c=>c.put((e.request.mode==='navigate'?new URL('./index.html',ROOT).href:e.request.url),copy))}return r}).catch(()=>caches.match(e.request.mode==='navigate'?new URL('./index.html',ROOT).href:e.request.url)));return}
 e.respondWith(caches.match(e.request,{ignoreSearch:true}).then(r=>r||fetch(e.request)))
});
