// Réseau d'abord ; la copie enregistrée ne sert que sans connexion, et elle est marquée comme telle.
const C='bera-v3',BASE=['./','index.html','app.js','carte.json','style.css','manifest.webmanifest','icone-192.png'];
self.addEventListener('install',e=>e.waitUntil(caches.open(C).then(c=>c.addAll(BASE)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==C).map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{
  if(e.request.method!=='GET'||new URL(e.request.url).origin!==location.origin)return;
  e.respondWith((async()=>{const c=await caches.open(C);
    try{const r=await fetch(e.request,{cache:'no-cache',signal:AbortSignal.timeout(8000)});if(r.ok)e.waitUntil(c.put(e.request,r.clone()));return r}
    catch(err){const r=await c.match(e.request,{ignoreSearch:true})||(e.request.mode==='navigate'&&await c.match('./'));if(!r)throw err;
      const h=new Headers(r.headers);h.set('x-hors-ligne','1');return new Response(await r.blob(),{status:200,headers:h})}
  })())});
