// Carnet de fonte : cache hors ligne
const CACHE='fonte-7.0.1';
const MEDIA_CACHE='fonte-media'; // photos et animations : gardées d'une version à l'autre
const CORE=['./','./index.html','./manifest.webmanifest','./apple-touch-icon.png','./icon-192.png','./icon-512.png','./lib/qrcode.js','./lib/firebase/firebase-app.js','./lib/firebase/firebase-auth.js','./lib/firebase/firebase-firestore.js','./media/logo.svg','./css/app.css?v=7.0.1','./js/data.js?v=7.0.1','./js/app.js?v=7.0.1'];
CORE.push('./js/i18n-en.js?v=7.0.1','./media/fonts/figtree.woff',
  ...['Medium','SemiBold','Bold','ExtraBold'].map(weight=>'./media/fonts/barlow-condensed-'+weight+'.woff'));

async function mediaResponse(request){
  const cache=await caches.open(MEDIA_CACHE);
  const range=request.headers.get('Range');
  let cached=await cache.match(request.url);
  // Les MP4 du catalogue sont courts. Une requête complète permet de les
  // retrouver hors ligne même si le lecteur commence par demander un fragment.
  if(!cached&&range&&new URL(request.url).pathname.includes('/media/anim/')){
    const full=await fetch(request.url);
    if(full.status!==200)return fetch(request);
    await cache.put(request.url,full.clone()).catch(()=>{});
    cached=full
  }
  if(cached){
    if(!range)return cached;
    const match=/^bytes=(\d+)-(\d*)$/.exec(range);
    if(!match)return fetch(request);
    const blob=await cached.blob(),start=Number(match[1]);
    const end=match[2]?Math.min(Number(match[2]),blob.size-1):blob.size-1;
    if(start>end)return new Response(null,{status:416,headers:{'Content-Range':'bytes */'+blob.size}});
    return new Response(blob.slice(start,end+1),{status:206,headers:{
      'Content-Type':blob.type||'video/mp4','Accept-Ranges':'bytes',
      'Content-Length':String(end-start+1),'Content-Range':`bytes ${start}-${end}/${blob.size}`
    }})
  }
  if(range)return fetch(request);
  const response=await fetch(request);
  if(response.ok&&response.status!==206)await cache.put(request,response.clone()).catch(()=>{});
  return response
}
// Un seul fichier manquant faisait échouer toute la mise en cache, donc l'appli hors ligne :
// on les ajoute un par un, et un absent ne condamne plus les autres.
self.addEventListener('install',e=>{e.waitUntil(
  caches.open(CACHE).then(c=>Promise.all(CORE.map(u=>c.add(u).catch(()=>{})))).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{
  e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==CACHE&&x!==MEDIA_CACHE).map(x=>caches.delete(x)))).then(()=>self.clients.claim()))});
self.addEventListener('fetch',e=>{const req=e.request;if(req.method!=='GET')return;if(!req.url.startsWith(self.location.origin))return;
  if(req.mode==='navigate'){e.respondWith(fetch(req).then(r=>{const cp=r.clone();caches.open(CACHE).then(c=>c.put('./index.html',cp));return r}).catch(()=>caches.match('./index.html')));return}
  if(new URL(req.url).pathname.includes('/media/')){e.respondWith(mediaResponse(req));return}
  e.respondWith(caches.match(req).then(hit=>hit||fetch(req).then(r=>{if(r.ok){const cp=r.clone();caches.open(CACHE).then(c=>c.put(req,cp).catch(()=>{}));}return r})))});
