'use strict';
/* ================= Glisser : supprimer une série, réordonner ================= */
let lastDeleted=null;
(function(){let st=null;
  document.addEventListener('touchstart',e=>{const row=e.target.closest&&e.target.closest('#ed .srow:not(.shead)');if(!row||e.touches.length>1)return;st={row,x:e.touches[0].clientX,y:e.touches[0].clientY,dx:0,on:false}},{passive:true});
  document.addEventListener('touchmove',e=>{if(!st)return;const dx=e.touches[0].clientX-st.x,dy=e.touches[0].clientY-st.y;if(!st.on){if(Math.abs(dx)>12&&Math.abs(dx)>Math.abs(dy)*1.5&&dx<0){st.on=true;st.row.classList.add('swiping')}else if(Math.abs(dy)>12){st=null;return}}
    if(st&&st.on){st.dx=Math.max(-140,Math.min(0,dx));st.row.style.transform=`translateX(${st.dx}px)`;st.row.classList.toggle('arm',st.dx<-90)}},{passive:true});
  document.addEventListener('touchend',()=>{if(!st)return;const{row,dx,on}=st;st=null;if(!on)return;row.classList.remove('swiping','arm');
    if(dx<-90){const[u,i]=row.dataset.row.split(/-(?=\d+$)/);const E=findE(u);if(E){lastDeleted={u,i:+i,set:E.sets[+i]};E.sets.splice(+i,1);save();renderEditor();updateStats();flash('Série supprimée',{label:'Annuler',act:'undo-set'})}}
    else row.style.transform=''},{passive:true});
})();
(function(){let d=null;
  document.addEventListener('pointerdown',e=>{const h=e.target.closest&&e.target.closest('[data-drag]');if(!h)return;e.preventDefault();const card=h.closest('.excard');const cards=[...document.querySelectorAll('#ed .excard')];
    d={u:h.dataset.drag,card,cards,y0:e.clientY,from:cards.indexOf(card),to:cards.indexOf(card),rects:cards.map(c=>c.getBoundingClientRect())};card.classList.add('dragging');try{h.setPointerCapture(e.pointerId)}catch(_){}try{navigator.vibrate&&navigator.vibrate(10)}catch(_){}});
  document.addEventListener('pointermove',e=>{if(!d)return;const dy=e.clientY-d.y0;d.card.style.transform=`translateY(${dy}px)`;const mid=d.rects[d.from].top+d.rects[d.from].height/2+dy;
    let to=d.from;d.rects.forEach((r,i)=>{if(i<d.from&&mid<r.top+r.height/2)to=Math.min(to,i);if(i>d.from&&mid>r.top+r.height/2)to=Math.max(to,i)});
    if(to!==d.to){d.to=to;const sh=d.rects[d.from].height+14;d.cards.forEach((c,i)=>{if(c===d.card)return;let y=0;if(d.from<to&&i>d.from&&i<=to)y=-sh;if(d.from>to&&i<d.from&&i>=to)y=sh;c.style.transform=y?`translateY(${y}px)`:''})}});
  const end=()=>{if(!d)return;const{u,from,to}=d;d.cards.forEach(c=>{c.style.transform='';c.classList.remove('dragging')});d=null;if(from!==to){const T=edTarget();const[m]=T.exercises.splice(from,1);T.exercises.splice(to,0,m);ssClean(T);save()}renderEditor()};
  document.addEventListener('pointerup',end);document.addEventListener('pointercancel',end);
})();

/* ================= Synchro cloud (Google) ================= */
function portable(data){
  const copy=JSON.parse(JSON.stringify(data));
  delete copy.restoreRequests;
  for(const key of ['fbUid','fbName','fbEmail','ghLogin','gistId','lbGist','lbFb','syncErr','lastSync','gistPaused'])delete copy.settings[key];
  return copy
}
function cloudPayload(data=S){
  const copy=portable(data);copy.active=null;
  return JSON.stringify({app:'carnet-fonte',saved:Date.now(),data:copy})
}
function localSettings(d){
  const settings={...defaultSettings(),...d.settings};
  for(const k of ['fbUid','fbName','fbEmail','ghLogin','gistId','lbGist','lbFb','gistPaused','lastSync'])settings[k]=S.settings[k];
  return settings
}
async function checkpoint(tag){
  if(await bkSave(tag))return true;
  flash('Copie de sécurité impossible. Opération annulée.');
  return false
}
async function applyCloud(d,googleOwner=null){
  checkedBackup(d);
  const owner=S.settings.fbUid;
  if(!await checkpoint('synchro')||owner!==S.settings.fbUid)return false;
  if(googleOwner&&(!fbOn()||fbUser.uid!==googleOwner))return false;
  const fresh=!S.history.length&&!S.active&&!S.custom.length&&!S.body.length&&!S.measures.length;
  const merged=combineData(S,d);
  if(fresh){
    for(const k of ['plan','goals','vids'])merged[k]={...d[k],...S[k]};
    merged.fav=[...new Set([...S.fav,...(d.fav||[])])];
    if(S.routines.every(r=>/· exemple$/.test(r.name))&&d.routines.length)merged.routines=merged.routines.filter(r=>!S.routines.includes(r));
    if(!S.friends.length)merged.friends=d.friends||[]
  }
  S={...defaultState(),...d,...merged,settings:fresh?localSettings(d):merged.settings,active:S.active};
  rememberVersions();rebuildIndex();save();applyTheme();renderAll();flash('Données récupérées');
  return true
}
let cloudTimer=null,cloudBusy=false,cloudPending=false;
/* Après une séance, on ne compte pas sur la temporisation de 15 s : si l'appli est
   fermée avant, la séance ne part jamais. On envoie tout de suite. */
function syncNow(){try{clearTimeout(fbTimer)}catch(e){}try{clearTimeout(cloudTimer)}catch(e){}
  try{if(fbOn())fbPush()}catch(e){}
}
/* Prévenir quand rien n'est parti depuis plusieurs jours alors que le compte est connecté. */
const SYNC_RETARD=3*864e5;
/* on se fie au compte enregistré, pas à une session vivante : une session Google
   expirée est précisément une des raisons pour lesquelles plus rien ne part. */
function syncLate(){if(!S.settings.fbUid)return 0;const st=S.settings;if(!st.lastSync)return 0;if(st.syncNag&&Date.now()<st.syncNag)return 0;
  const d=Date.now()-st.lastSync;return d>SYNC_RETARD?Math.floor(d/864e5):0}
function cloudDirty(){if(fbOn()){clearTimeout(fbTimer);fbTimer=setTimeout(()=>fbPush(),15000)}}
function cloudCardHTML(){const ago=t=>{const m=Math.round((Date.now()-t)/6e4);return m<1?'à l\'instant':m<60?`il y a ${m} min`:m<1440?`il y a ${Math.round(m/60)} h`:`il y a ${Math.round(m/1440)} j`};
  const last=`Dernière sauvegarde : ${S.settings.lastSync?ago(S.settings.lastSync):'jamais'}.`;
  if(NATIVE&&!NATIVE_G())return`<section class="card setc"><h3>Synchro cloud</h3><p class="dtext">La connexion Google arrive bientôt dans l'appli Android. En attendant, utilise Exporter pour sauvegarder tes données.</p></section>`;
  const fbW=fbWanted()&&S.settings.fbUid&&(!fbUser||fbOn());
  const gg=`<svg class="i" viewBox="0 0 24 24" aria-hidden="true" style="stroke:none"><path fill="#4285F4" d="M21.6 12.2c0-.7-.1-1.4-.2-2H12v3.8h5.4a4.6 4.6 0 0 1-2 3v2.5h3.2c1.9-1.7 3-4.3 3-7.3z"/><path fill="#34A853" d="M12 22c2.7 0 5-.9 6.6-2.4l-3.2-2.5c-.9.6-2 1-3.4 1-2.6 0-4.8-1.8-5.6-4.1H3.1v2.6A10 10 0 0 0 12 22z"/><path fill="#FBBC05" d="M6.4 14a6 6 0 0 1 0-3.9V7.5H3.1a10 10 0 0 0 0 9z"/><path fill="#EA4335" d="M12 6c1.5 0 2.8.5 3.8 1.5l2.8-2.8A10 10 0 0 0 3.1 7.5L6.4 10C7.2 7.8 9.4 6 12 6z"/></svg>`;
  return`<section class="card setc"><h3>Synchro cloud</h3>${fbW?`<p class="okline">${gg}${esc(S.settings.fbEmail||'Compte Google')}${fbUser?'':' <span class="muted">(connexion…)</span>'}</p><p class="dtext">Sauvegarde automatique après chaque modification. ${last}</p>
    <div class="btnrow"><button class="btn btn-primary" data-act="fb-push">Sauvegarder maintenant</button><button class="btn btn-soft" data-act="fb-pull">Récupérer la sauvegarde</button></div><div class="btnrow"><button class="btn-ghost danger" data-act="fb-off">Se déconnecter de Google</button><button class="btn-ghost danger" data-act="fb-delete">Supprimer mon compte</button></div>`
    :`<p class="dtext">Sauvegarde automatique de tes séances sur ton compte Google. Pratique si tu changes de téléphone, et nécessaire pour le classement entre potes.</p><button class="btn btn-google" data-act="fb-login">${gg}Se connecter avec Google</button>`}</section>`}

document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden'&&cloudTimer){clearTimeout(cloudTimer)}if(document.visibilityState==='hidden'&&fbTimer){clearTimeout(fbTimer);fbPush()}});

/* ================= Clavier iOS : garder la fenêtre visible ================= */
(function(){const vv=window.visualViewport;if(!vv)return;const fit=()=>{const d=document.getElementById('dlg');if(!d)return;d.style.top=vv.offsetTop+'px';d.style.height=vv.height+'px';d.style.bottom='auto'};vv.addEventListener('resize',fit);vv.addEventListener('scroll',fit);fit()})();
document.addEventListener('focusin',e=>{if(e.target.closest&&e.target.closest('#dlg')&&e.target.matches('input,select,textarea'))setTimeout(()=>{try{e.target.scrollIntoView({block:'center',behavior:'smooth'})}catch(_){}},300)});

/* ================= Invitation à installer ================= */
let deferredInstall=null;
window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();deferredInstall=e;maybeInstallPrompt()});
const isStandalone=()=>!!(navigator.standalone||(window.matchMedia&&matchMedia('(display-mode: standalone)').matches));
const isIOS=()=>/iPhone|iPad|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
const SHARE_SVG='<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v12M8 7l4-4 4 4"/><path d="M6 11H5a1 1 0 0 0-1 1v8a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-8a1 1 0 0 0-1-1h-1"/></svg>';
const ADD_SVG='<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><rect x="4" y="4" width="16" height="16" rx="3"/><path d="M12 8v8M8 12h8"/></svg>';
function installSnoozed(){try{return +localStorage.getItem('fonte-install-later')>Date.now()}catch(e){return false}}
function snoozeInstall(days){try{localStorage.setItem('fonte-install-later',String(Date.now()+days*864e5))}catch(e){}}
let installShown=false;
function maybeInstallPrompt(force){if(NATIVE||isStandalone()||!document.querySelector('link[rel="manifest"]'))return;if(!force&&(installShown||installSnoozed()||MODAL))return;
  const ios=isIOS();if(!ios&&!deferredInstall&&!force)return;installShown=true;
  const other=ios&&/CriOS|FxiOS|EdgiOS/.test(navigator.userAgent);
  const steps=ios?`<ol class="inst">
      <li><span class="ib">${SHARE_SVG}</span><span>Touche <b>Partager</b>${other?' (dans la barre d\'adresse)':' en bas de Safari'}</span></li>
      <li><span class="ib">${ADD_SVG}</span><span>Fais défiler et choisis <b>Sur l'écran d'accueil</b></span></li>
      <li><span class="ib inst-ok">${icon('check')}</span><span>Touche <b>Ajouter</b>, puis ouvre l'app depuis son icône</span></li></ol>`
    :`<p class="dtext">Ajoute-la à ton téléphone : elle s'ouvrira en plein écran, comme une vraie application.</p>`;
  openDlg({title:'Installe Carnet de fonte',html:`<div class="inst-top"><img src="apple-touch-icon.png" alt="" class="inst-ic" onerror="this.remove()"><p class="dtext">Ajoute l'app à ton écran d'accueil : plein écran, hors ligne, et <b>tes séances restent en sécurité</b> (dans Safari, iOS peut les effacer).</p></div>${steps}`,
    buttons:[...(deferredInstall&&!ios?[{label:'Installer l\'application',kind:'primary',fn:async()=>{try{deferredInstall.prompt();await deferredInstall.userChoice}catch(e){}deferredInstall=null}}]:[{label:'J\'ai compris',kind:'primary',fn:()=>snoozeInstall(3)}]),{label:'Plus tard',kind:'soft',fn:()=>snoozeInstall(7)}]})}

/* ================= Démarrage ================= */
function fitScreen(){try{const st=navigator.standalone||(window.matchMedia&&matchMedia('(display-mode: standalone)').matches);if(!st)return;
  const portrait=window.innerHeight>=window.innerWidth;const full=portrait?Math.max(screen.height,screen.width):Math.min(screen.height,screen.width);
  const h=/iPhone|iPad|iPod/.test(navigator.userAgent)?Math.max(full,window.innerHeight):window.innerHeight;
  document.documentElement.style.setProperty('--app-h',h+'px')}catch(e){}}
fitScreen();window.addEventListener('resize',fitScreen);window.addEventListener('orientationchange',()=>setTimeout(fitScreen,300));
if(S.active&&S.active.rest&&S.active.rest.end<Date.now())S.active.rest=null;
if(S.active){ui.edMode='workout';ui.editorOpen=true}
applyTheme();renderAll();save();
setTimeout(()=>maybeInstallPrompt(),1200);
if(MEDIA_MODE==='packs'){new MutationObserver(hydrate).observe(document.body,{childList:true,subtree:true});hydrate()}
setTimeout(idbAdopt,180);setTimeout(()=>{try{pgSyncRecup()}catch(e){}},900);setTimeout(()=>{if(!location.hash&&onbShouldShow())onbStart()},250);setTimeout(checkShareLink,300);setTimeout(startShortcut,450);setTimeout(checkFriendLink,320);setTimeout(checkMonthReport,1200);setTimeout(checkYearReport,2200);setTimeout(()=>checkBadges(true),1500);setTimeout(bkDaily,4000);setTimeout(bkOfferEmpty,2500);setTimeout(activeStale,2800);setTimeout(storageCheck,5000);
/* l'appli installée n'est pas rechargée entre deux ouvertures : on revérifie au retour au premier plan */
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')setTimeout(()=>{activeStale();storageCheck()},700)});
if('serviceWorker'in navigator&&!NATIVE&&document.querySelector('link[rel="manifest"]')){navigator.serviceWorker.register('sw.js').catch(()=>{})}
