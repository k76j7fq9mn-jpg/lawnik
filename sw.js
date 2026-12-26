// lib و fonts من الذاكرة على طول. الباقي من النت الأول، ولو النت مقطوع من الذاكرة.
const V='tryon-3',LIB='tryon-lib-1';
const CORE=['./','index.html','style.css','app.js','face.js','fest.webp','data/shades.json','data/skip.json','manifest.webmanifest','icon-192.png','fonts/alexandria-ar.woff2','fonts/alexandria-lat.woff2'];
self.addEventListener('install',e=>e.waitUntil(caches.open(V).then(c=>c.addAll(CORE)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith('tryon-')&&x!==V&&x!==LIB).map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{
  const r=e.request,u=new URL(r.url);if(r.method!=='GET'||u.origin!==location.origin)return;
  const put=(n,res)=>{if(res.ok){const c=res.clone();e.waitUntil(caches.open(n).then(x=>x.put(u.origin+u.pathname,c)).catch(()=>{}))}return res};
  const key=u.origin+u.pathname;
  if(/\/(lib|fonts)\//.test(u.pathname))e.respondWith(caches.match(key).then(m=>m||fetch(r).then(x=>put(LIB,x))));
  else e.respondWith(fetch(r).then(x=>put(V,x)).catch(()=>caches.match(key).then(m=>m||caches.match(new URL('index.html',self.registration.scope).href))));
});
