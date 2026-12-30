// Hält die App offline bereit und sorgt dafür, dass neue Fassungen sicher ankommen.
const C='packliste-v3',CORE=['./','index.html','app.js','firebase.js','config.js'],EXTRA=['manifest.webmanifest','icon-180.png','icon-512.png'];
const fresh=f=>new Request(f,{cache:'reload'});
// Alles frisch laden. Klappt das nicht vollständig, bleibt der bisherige Stand in Betrieb.
self.addEventListener('install',e=>e.waitUntil((async()=>{const c=await caches.open(C);await c.addAll(CORE.map(fresh));await Promise.all(EXTRA.map(f=>c.add(fresh(f)).catch(()=>{})));await self.skipWaiting()})()));
self.addEventListener('activate',e=>e.waitUntil((async()=>{for(const k of await caches.keys())if(k.startsWith('packliste-')&&k!==C)await caches.delete(k);await clients.claim()})()));
self.addEventListener('fetch',e=>{
  const u=new URL(e.request.url);if(e.request.method!=='GET'||!u.href.startsWith(registration.scope))return;
  const work=(async()=>{const c=await caches.open(C),old=await c.match(e.request,{ignoreSearch:true});
    // Die große Firebase-Bibliothek ändert sich nur zusammen mit dieser Datei
    if(old&&u.pathname.endsWith('/firebase.js'))return{first:old};
    const before=old&&/\/(app\.js|index\.html|)$/.test(u.pathname)?old.clone().text():null;let served=false;
    const net=fetch(e.request.url,{cache:'no-cache'}).then(async r=>{if(!r.ok)return old||r;const copy=r.clone(),text=before&&r.clone();await c.put(e.request,copy);
      // Wurde wegen langsamen Netzes schon die alte Fassung gezeigt, der Seite Bescheid geben
      if(served&&before&&await text.text()!==await before)for(const w of await clients.matchAll())w.postMessage('neu');return r});
    if(!old)return{first:await net};
    const first=await Promise.race([net.catch(()=>null),new Promise(r=>setTimeout(r,3000))]);
    if(first)return{first};served=true;return{first:old,rest:net.catch(()=>{})}})();
  e.respondWith(work.then(w=>w.first));e.waitUntil(work.then(w=>w.rest,()=>{}))});
