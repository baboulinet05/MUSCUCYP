// Carnet de fonte : cache hors ligne
const CACHE='fonte-7.5.3';
const MEDIA_CACHE='fonte-media'; // photos et animations : gardées d'une version à l'autre
// CORE = ce dont l'appli a besoin pour s'ouvrir, et rien d'autre.
// Le SDK Firebase et la traduction anglaise en sont volontairement absents :
// ils ne servent qu'à une partie des utilisateurs, et le gestionnaire « fetch »
// plus bas les met en cache dès le premier usage réel. Les pré-charger coûtait
// 1,7 Mo (SDK) + 1,2 Mo (anglais) à l'installation, pour des fichiers que la
// plupart des installations n'ouvrent jamais.
const CORE=['./','./index.html','./manifest.webmanifest','./apple-touch-icon.png','./icon-192.png','./icon-512.png','./lib/qrcode.js','./media/logo.svg','./css/app.css?v=7.5.3','./js/data.js?v=7.5.3','./js/base.js?v=7.5.3','./js/ui.js?v=7.5.3','./js/cloud.js?v=7.5.3','./js/bilans.js?v=7.5.3','./js/programmes.js?v=7.5.3','./js/app.js?v=7.5.3'];
CORE.push('./media/fonts/figtree.woff',
  ...['Medium','SemiBold','Bold','ExtraBold'].map(weight=>'./media/fonts/barlow-condensed-'+weight+'.woff'));
// Un réseau joignable mais très lent bloquait l'ouverture : la page attendait
// la réponse indéfiniment au lieu de se servir du cache. On laisse sa chance au
// réseau, puis on bascule sur la version en cache.
const NAV_DELAI=3000;
function isAccueil(req){
  const u=new URL(req.url),base=new URL('./',self.location).pathname;
  return u.origin===self.location.origin&&(u.pathname===base||u.pathname===base+'index.html')}
function navResponse(req){
  const reseau=fetch(req).then(r=>{
    // On ne mémorise que l'accueil, et seulement si la réponse est valide : une page d'erreur,
    // un portail Wi-Fi ou la page de confidentialité ne doivent jamais remplacer index.html.
    if(r.ok&&r.type==='basic'&&isAccueil(req)){const cp=r.clone();caches.open(CACHE).then(c=>c.put('./index.html',cp))}
    return r});
  const secours=caches.match('./index.html');
  return Promise.race([reseau,new Promise(r=>setTimeout(r,NAV_DELAI)).then(()=>secours.then(c=>c||reseau))])
    .catch(()=>secours.then(c=>c||Response.error()))}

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
// Les illustrations (media/repdb) ont été refaites en 7.5.2 : le cache média garde les
// fichiers d'une version à l'autre, donc les anciens (fond bleu clair, contours pointillés)
// resteraient affichés. On les purge une seule fois par révision ; les vidéos et photos restent.
const REPDB_REV='3';
async function purgeRepdb(){
  const c=await caches.open(MEDIA_CACHE),marque=new Request('./repdb-rev-'+REPDB_REV);
  if(await c.match(marque))return;
  for(const r of await c.keys()){if(r.url.includes('/media/repdb/'))await c.delete(r)}
  for(const r of await c.keys()){if(r.url.includes('/repdb-rev-'))await c.delete(r)}
  await c.put(marque,new Response('ok'))
}
self.addEventListener('activate',e=>{
  e.waitUntil(Promise.all([purgeRepdb().catch(()=>{}),caches.keys().then(k=>Promise.all(k.filter(x=>x!==CACHE&&x!==MEDIA_CACHE).map(x=>caches.delete(x))))]).then(()=>self.clients.claim()))});
self.addEventListener('fetch',e=>{const req=e.request;if(req.method!=='GET')return;if(!req.url.startsWith(self.location.origin))return;
  if(req.mode==='navigate'){e.respondWith(navResponse(req));return}
  if(new URL(req.url).pathname.includes('/media/')){e.respondWith(mediaResponse(req));return}
  e.respondWith(caches.match(req).then(hit=>hit||fetch(req).then(r=>{if(r.ok){const cp=r.clone();caches.open(CACHE).then(c=>c.put(req,cp).catch(()=>{}));}return r})))});
