'use strict';
/* ================= Compte Google (Firebase) =================
   Connexion Google, sauvegarde de toutes les données dans Firestore (users/{uid}, découpée en morceaux),
   profil du classement dans profiles/{uid}. Le SDK n'est chargé que si on s'en sert. */
const FB_CFG={apiKey:"AIzaSyB0fistX1NNnG_HcausCgfNKbSyRd13eZo",authDomain:"carnet-de-fonte-472c8.firebaseapp.com",projectId:"carnet-de-fonte-472c8",storageBucket:"carnet-de-fonte-472c8.firebasestorage.app",messagingSenderId:"812422167533",appId:"1:812422167533:web:3897c46ed8f069cc4a05e4"};
const FB_V='13.1.0',FB_CHUNK=300000;
let fbSession=0;
let FB=null,fbUser=null,fbTimer=null,fbBusy=false,fbPending=false,fbReady=null;
// L'ancien indicateur "1" permet de retrouver la session 6.4, jamais d'autoriser
// une écriture. L'accord reste sur cet appareil, séparé du contenu des sauvegardes.
function fbBinding(){try{return localStorage.getItem('fonte-fb')||''}catch(e){return ''}}
function fbWanted(){const key=fbBinding();return key==='1'||key.startsWith('uid:')}
function fbFlag(v){
  try{
    if(v)localStorage.setItem('fonte-fb','uid:'+S.settings.fbUid);
    else localStorage.removeItem('fonte-fb')
  }catch(e){if(v)throw new Error('Impossible de mémoriser le compte sur cet appareil.')}
}
const fbOn=()=>!!(fbUser&&fbUser.uid===S.settings.fbUid&&fbBinding()==='uid:'+fbUser.uid);
function fbSessionChanged(u){
  if(fbUser?.uid!==u?.uid){
    fbSession++;lbFriends={};lbRequests=[];
    clearTimeout(fbTimer);fbTimer=null;fbPending=false
  }
  fbUser=u||null
}
/* Le SDK est d'abord cherché chez nous : une appli installée n'arrive pas toujours à
   charger un module servi par un autre domaine, et un filtrage DNS ou un bloqueur
   suffisait à rendre la connexion Google impossible. Les deux hébergeurs publics
   restent en secours, le temps que lib/firebase soit en place. */
/* attention : dans un script classique, import() se résout par rapport au script
   lui-même (donc /js/), pas par rapport à la page — d'où le chemin absolu calculé. */
const FB_LOCAL=new URL('lib/firebase/',document.baseURI).href;
const FB_SRC=[FB_LOCAL,
  `https://www.gstatic.com/firebasejs/${FB_V}/`,
  `https://cdn.jsdelivr.net/npm/firebase@${FB_V}/`];
/* Journal du chargement : sans lui, un echec ne disait pas quelle source avait ete
   tentee ni pourquoi elle avait lache, et le diagnostic tournait en rond. */
let FB_LOG=[];
const fbNom=b=>b===FB_LOCAL?'copie locale':(b.split('/')[2]||b);
/* WKWebView n'arrive pas a charger un module ES servi par le schema capacitor:// :
   l'import ne renvoie jamais rien, meme pas une erreur. L'appli installee charge donc
   d'abord le SDK en script classique, qui lui passe sans probleme. */
const FB_CLASSIQUE=new URL('lib/firebase/firebase-classique.js',document.baseURI).href;
function fbClassique(){return new Promise((ok,ko)=>{
  if(globalThis.FBSDK)return ok(globalThis.FBSDK);
  const e=document.createElement('script');e.src=FB_CLASSIQUE;
  e.onload=()=>globalThis.FBSDK?ok(globalThis.FBSDK):ko(new Error('script charge mais FBSDK absent'));
  e.onerror=()=>ko(new Error('script introuvable'));document.head.appendChild(e)})}
/* Une source qui reste muette bloquerait tout le budget : on borne chacune. */
const fbBorne=(p,ms)=>Promise.race([p,new Promise((_,ko)=>setTimeout(()=>ko(new Error('aucune reponse en '+ms+' ms')),ms))]);
async function fbMods(){let der;FB_LOG=[];
  const essais=[{nom:'script classique',go:()=>fbClassique().then(g=>[g.app,g.auth,g.firestore])}];
  for(const b of FB_SRC)essais.push({nom:fbNom(b),go:()=>Promise.all([import(b+'firebase-app.js'),import(b+'firebase-auth.js'),import(b+'firebase-firestore.js')])});
  /* sur le web les modules marchent tres bien : on garde l'ordre d'origine et le script
     classique ne sert que de dernier recours. */
  if(!NATIVE)essais.push(essais.shift());
  for(const it of essais){const t0=Date.now();
    try{const m=await fbBorne(it.go(),8000);FB_LOG.push(it.nom+' : ok en '+(Date.now()-t0)+' ms');return m}
    catch(e){der=e;FB_LOG.push(it.nom+' : '+((e&&e.message)||'echec').slice(0,90))}}
  throw der||new Error('indisponible')}
function fbLoad(){if(fbReady)return fbReady;
  fbReady=fbMods().then(([ap,au,fs])=>{const t0=Date.now();const app=ap.initializeApp(FB_CFG);
    /* getAuth() choisit IndexedDB pour garder la session. Dans l'appli installee, sous le
       schema capacitor://, cette initialisation peut ne jamais aboutir : onAuthStateChanged
       ne se declenche alors jamais et la connexion reste bloquee. On impose donc le stockage
       local, qui lui fonctionne, et on garde getAuth() sur le web ou il va tres bien. */
    let A;
    try{A=(NATIVE&&au.initializeAuth)?au.initializeAuth(app,{persistence:au.browserLocalPersistence}):au.getAuth(app)}
    catch(e){A=au.getAuth(app)}
    FB={au,fs,A,D:fs.getFirestore(app)};try{FB.A.languageCode='fr'}catch(e){}
    /* Et quoi qu'il arrive, on n'attend pas indefiniment le premier etat d'authentification :
       « pas connecte » est un etat normal, il ne doit pas empecher d'ouvrir la fenetre Google. */
    return new Promise(ok=>{let first=true;
      const fini=raison=>{if(!first)return;first=false;FB_LOG.push('auth : '+raison+' en '+(Date.now()-t0)+' ms');ok(FB)};
      const t=setTimeout(()=>fini('pas d\'etat initial'),4000);
      au.onAuthStateChanged(FB.A,u=>{fbSessionChanged(u);clearTimeout(t);fini('pret');if(ui.tab==='reglages')renderMain()})})})
    .catch(e=>{fbReady=null;throw new Error('Impossible de joindre Google. Vérifie ta connexion, un bloqueur de publicités ou un filtrage DNS.')});return fbReady}
const NATIVE_G=()=>!!(NATIVE&&CP.FirebaseAuthentication);
async function fbNativeCred(){const r=await CP.FirebaseAuthentication.signInWithGoogle();const t=r&&r.credential&&r.credential.idToken;if(!t)throw new Error('Connexion Google annulée.');return FB.au.GoogleAuthProvider.credential(t)}
/* Une étape peut rester bloquée sans jamais échouer (fenêtre Google qui ne revient pas vers l'appli,
   SDK injoignable) : on borne chaque étape, sinon le bouton tourne dans le vide sans rien afficher. */
function fbStep(p,ms,label){let t;return Promise.race([Promise.resolve(p).finally(()=>clearTimeout(t)),
  new Promise((_,ko)=>{t=setTimeout(()=>{const e=new Error('Étape bloquée.');e.code='delai-'+label;ko(e)},ms)})])}
async function fbSignIn(){const b=document.querySelector('[data-act="fb-login"]');
  if(NATIVE_G()){if(b){b.disabled=true;b.textContent='Connexion…'}try{await fbStep(fbLoad(),25000,'sdk');const c=await fbStep(fbNativeCred(),150000,'google');const r=await fbStep(FB.au.signInWithCredential(FB.A,c),30000,'firebase');await fbAfterLogin(r.user)}catch(e){fbLoginErr(e)}return}
  /* iPhone : la fenêtre Google doit s'ouvrir directement au toucher, sinon Safari la bloque sans rien dire */
  if(FB)return fbPopup();
  if(b){b.disabled=true;b.textContent='Préparation…'}
  try{await fbLoad()}catch(e){return fbLoginErr(e)}
  if(b){b.disabled=false;b.textContent='Se connecter avec Google'}
  openDlg({title:'Connexion Google',html:'<p class="dtext">Tout est prêt. Touche le bouton pour choisir ton compte Google.</p>',buttons:[{label:'Continuer avec Google',kind:'primary',fn:()=>{fbPopup()}},{label:'Annuler',kind:'soft'}]})}
function fbPopup(){const p=new FB.au.GoogleAuthProvider();p.setCustomParameters({prompt:'select_account'});
  FB.au.signInWithPopup(FB.A,p).then(cred=>fbAfterLogin(cred.user)).catch(e=>{
    if(/popup-blocked/.test(e.code||''))return openDlg({title:'Fenêtre bloquée',html:'<p class="dtext">Ton téléphone a bloqué la fenêtre Google. Touche à nouveau le bouton.</p>',buttons:[{label:'Continuer avec Google',kind:'primary',fn:()=>{fbPopup()}},{label:'Annuler',kind:'soft'}]});
    fbLoginErr(e)})}
function fbLoginErr(e){const b=document.querySelector('[data-act="fb-login"]');if(b){b.disabled=false;b.textContent='Se connecter avec Google'}renderMain();if(/popup-closed|cancelled-popup/.test(e&&e.code||''))return;
  openDlg({title:'Connexion impossible',html:`<p class="dtext" style="white-space:pre-line">${esc(fbErr(e))}</p><p class="muted" style="font-size:12px">${esc((e&&e.code)||'')}</p>`,buttons:[{label:'OK',kind:'primary'}]})}
function fbErr(e){const c=e&&e.code||'';if(/unauthorized-domain/.test(c))return'Ce site n\'est pas autorisé dans Firebase : ajoute baboulinet05.github.io dans Authentication → Paramètres → Domaines autorisés.';
  if(/operation-not-allowed/.test(c))return'La connexion Google n\'est pas activée dans Firebase (Authentication → Sign-in method → Google).';if(/permission-denied/.test(c))return'Firebase a refusé l\'accès : vérifie les règles Firestore.';
  if(/delai-sdk/.test(c))return'Le SDK Google n\'a pas pu être chargé.\n\nVersion '+APP_VERSION+(NATIVE?' (appli installée)':' (web)')+'\n'+(FB_LOG.length?FB_LOG.join('\n'):'aucune source n\'a répondu dans le temps imparti');
  if(/delai-google/.test(c))return'La fenêtre Google ne revient pas vers l\'appli : le schéma d\'URL de retour n\'est pas reconnu.';
  if(/delai-firebase/.test(c))return'Google a répondu, mais Firebase n\'a pas validé la connexion.';
  if(/network/.test(c))return'Pas de connexion internet.';return(e&&e.message)||'Erreur inconnue.'}
// Seule une action explicite crée une suppression. Une liste incomplète ne suffit pas.
function forgetWorkout(id){
  S.restoreRequests=(S.restoreRequests||[]).filter(([key])=>key!==id);
  S.deletedWorkouts=[...new Set([...(S.deletedWorkouts||[]),id])];
  S.history=S.history.filter(w=>w.id!==id)
}
// Deux routines 6.4 de même identifiant peuvent déjà diverger. On mémorise
// leur contenu initial exact une fois, puis les éditions utilisent des identifiants.
function revisionOf(item,routines){
  return item.revision||(routines?'6.4:'+JSON.stringify(item):'legacy')
}
function trackList(items,known,routines=false){
  const next=revisionIndex(items);
  for(const item of items){
    const previous=known.get(item.id);
    if(previous&&previous!==next.get(item.id)){
      const old=JSON.parse(previous);
      item.parents=[...(old.parents||[]),revisionOf(old,routines)];
      item.revision=uid();next.set(item.id,JSON.stringify(item))
    }
  }
  return next
}
function trackEdits(){
  knownHistory=trackList(S.history,knownHistory);
  knownRoutines=trackList(S.routines,knownRoutines,true)
}
function rememberVersions(){
  knownHistory=historyIndex(S);knownRoutines=revisionIndex(S.routines)
}
// Les marqueurs 6.5 d'origine correspondent à la génération zéro. Une restauration
// volontaire ouvre une nouvelle génération. Une suppression ultérieure reste prioritaire
// dans cette génération, même si un appareil resté hors ligne renvoie sa vieille copie.
function generations(a,b){
  const out=new Map(a.workoutEpochs||[]);
  for(const [id,n] of b.workoutEpochs||[])out.set(id,Math.max(n,out.get(id)||0));
  return out
}
function restoredState(d,onlyMissing=false){
  const current=new Set(S.history.map(w=>w.id)),removed=new Set(S.deletedWorkouts||[]);
  const epochs=new Map(S.workoutEpochs||[]),incoming=new Map(d.workoutEpochs||[]),requests=new Map(S.restoreRequests||[]);
  const rows=new Set(d.history.map(w=>w.id));
  if(!onlyMissing){
    for(const id of requests.keys())if(!rows.has(id))requests.delete(id)
  }
  for(const id of rows){
    if(onlyMissing&&current.has(id))continue;
    const n=Math.max(epochs.get(id)||0,incoming.get(id)||0);
    if(removed.delete(id))epochs.set(id,n+1);
    else if(n)epochs.set(id,n);
    // Conserver l'intention localement jusqu'à la lecture transactionnelle des
    // suppressions encore inconnues de cet appareil. Jamais dans les exports.
    requests.set(id,uid())
  }
  return{deletedWorkouts:[...removed],workoutEpochs:[...epochs],restoreRequests:[...requests]}
}
function mergeVersions(first,second,removed,routines=false){
  const rows=new Map();
  for(const item of [...first,...second]){
    if(removed.has(item.id))continue;
    const prev=rows.get(item.id);
    if(!prev){rows.set(item.id,item);continue}
    if(JSON.stringify(prev)===JSON.stringify(item))continue;
    const left=revisionOf(prev,routines),right=revisionOf(item,routines);
    if((prev.parents||[]).includes(right))continue;
    if((item.parents||[]).includes(left)){rows.set(item.id,item);continue}
    // Deux branches indépendantes. Le document principal acquitte les deux révisions
    // pour que le prochain passage d'un appareil ancien ne crée pas une autre copie.
    const content=({revision,parents,...rest})=>JSON.stringify(rest);
    if(content(prev)!==content(item)){
      const copy={...item,id:uid()};
      if(routines)copy.name=(item.name||'Routine')+' '+TR('(conflit)');
      rows.set(copy.id,copy)
    }
    rows.set(item.id,{...prev,revision:uid(),parents:[...new Set([...(prev.parents||[]),...(item.parents||[]),left,right])]})
  }
  return [...rows.values()]
}
function mergeSessions(local,remote){
  const a=new Map(local.workoutEpochs||[]),b=new Map(remote.workoutEpochs||[]);
  const epochs=generations(local,remote),removed=new Set();
  const requested=new Map(local.restoreRequests||[]);
  const remoteDeleted=new Set(remote.deletedWorkouts||[]);
  for(const {id} of local.history){
    if(requested.has(id)&&remoteDeleted.has(id)&&(a.get(id)||0)<=(b.get(id)||0)){
      const next=(b.get(id)||0)+1;
      a.set(id,next);epochs.set(id,next)
    }
  }
  const eligible=(map,id)=>(map.get(id)||0)===(epochs.get(id)||0);
  for(const [state,map] of [[local,a],[remote,b]]){
    for(const id of state.deletedWorkouts||[])if(eligible(map,id))removed.add(id)
  }
  const history=mergeVersions(remote.history.filter(w=>eligible(b,w.id)),local.history.filter(w=>eligible(a,w.id)),removed);
  return{history:history.sort((x,y)=>y.start-x.start),deletedWorkouts:[...removed],workoutEpochs:[...epochs]}
}
const record=x=>!!x&&typeof x==='object'&&!Array.isArray(x);
const safeId=x=>typeof x==='string'&&!!x&&!Object.prototype.hasOwnProperty.call(Object.prototype,x);
function checkedBackup(d){
  const item=x=>record(x)&&safeId(x.id);
  const workout=x=>item(x)&&(x.parents===undefined||Array.isArray(x.parents)&&x.parents.every(safeId))&&
    (x.revision===undefined||safeId(x.revision))&&Array.isArray(x.exercises)&&x.exercises.every(e=>record(e)&&safeId(e.exId)&&Array.isArray(e.sets)&&e.sets.every(record));
  if(!record(d)||!Array.isArray(d.history)||!Array.isArray(d.routines)||
    !d.history.every(w=>workout(w)&&Number.isFinite(w.start))||
    !d.routines.every(workout)||new Set(d.routines.map(r=>r.id)).size!==d.routines.length||
    (d.workoutEpochs!=null&&(!Array.isArray(d.workoutEpochs)||!d.workoutEpochs.every(p=>Array.isArray(p)&&p.length===2&&safeId(p[0])&&Number.isSafeInteger(p[1])&&p[1]>=0)))||new Set(d.history.map(w=>w.id)).size!==d.history.length||
    ['custom','body','measures','friends'].some(k=>d[k]!=null&&(!Array.isArray(d[k])||!d[k].every(item)))||
    (d.custom||[]).some(x=>typeof x.name!=='string')||
    ['deletedWorkouts','fav','removedItems'].some(k=>d[k]!=null&&(!Array.isArray(d[k])||!d[k].every(safeId)))||
    (d.badges!=null&&!Array.isArray(d.badges))||
    (d.programs!=null&&!pgValide(d.programs))||
    (d.collections!=null&&!colValide(d.collections))||
    (d.active!=null&&(!record(d.active)||!Array.isArray(d.active.exercises)||!d.active.exercises.every(e=>record(e)&&safeId(e.exId)&&Array.isArray(e.sets)&&e.sets.every(record))))||
    ['settings','plan','goals','vids'].some(k=>d[k]!=null&&!record(d[k])))throw new Error('Sauvegarde incomplète ou illisible.');
  return d
}
function unpack(txt){
  const j=JSON.parse(txt);
  if(j&&j.app&&j.app!=='carnet-fonte')throw new Error('Format inconnu.');
  const d=checkedBackup(j?.data??j);delete d.restoreRequests;return d
}
function chunks(txt){
  // Trois octets UTF-8 maximum par unité UTF-16. Ne jamais couper une paire.
  const parts=[];
  for(let i=0;i<txt.length;){
    let end=Math.min(i+FB_CHUNK,txt.length);
    if(end<txt.length&&/[\uD800-\uDBFF]/.test(txt[end-1]))end--;
    parts.push(txt.slice(i,end));i=end
  }
  return parts
}
async function readSnapshot(tx,path,meta){
  const {fs,D}=FB,{n,sessions}=meta;
  if(!Number.isInteger(n)||n<1||n>499)throw new Error('Nombre de fragments invalide.');
  const parts=await Promise.all(Array.from({length:n},async(_,i)=>{
    const snap=await tx.get(fs.doc(D,...path,'chunks',String(i)));
    if(!snap.exists()||typeof snap.data().d!=='string'||!snap.data().d)throw new Error('Fragment manquant.');
    return snap.data().d
  }));
  const d=unpack(parts.join(''));
  if(sessions!=null&&sessions!==d.history.length)throw new Error('Historique incomplet.');
  return d
}
/* Collections d'exercices : listes nommées, fusionnées par identifiant (la plus récente l'emporte),
   avec trace de suppression « collections/<id> » comme pour les programmes et les routines. */
const colList=()=>Array.isArray(S.collections)?S.collections.filter(c=>c&&typeof c.id==='string'&&Array.isArray(c.ids)):[];
const colById=id=>colList().find(c=>c.id===id);
function colValide(a){return Array.isArray(a)&&a.length<=200&&a.every(c=>c&&typeof c==='object'&&safeId(c.id)&&typeof c.name==='string'&&c.name.length<=60&&Array.isArray(c.ids)&&c.ids.length<=2000&&c.ids.every(safeId))&&new Set(a.map(c=>c.id)).size===a.length}
function colFusion(l,r,supprimes){
  const m=new Map();
  for(const c of [...(Array.isArray(l)?l:[]),...(Array.isArray(r)?r:[])]){
    if(!c||typeof c.id!=='string'||supprimes.has(c.id))continue;
    const p=m.get(c.id);
    if(!p){m.set(c.id,c);continue}
    const a=+p.updated||0,b=+c.updated||0;
    if(b>a||(b===a&&JSON.stringify(c)>JSON.stringify(p)))m.set(c.id,c)}
  return[...m.values()]}
function colSave(){S.collections=colList();save()}
function colNouvelle(nom,exId){
  nom=String(nom||'').trim().slice(0,40);if(!nom)return null;
  const c={id:uid(),name:nom,ids:exId?[exId]:[],updated:Date.now()};S.collections=[...colList(),c];save();return c}
function colBascule(cid,exId){
  const c=colById(cid);if(!c)return;const has=c.ids.includes(exId);
  S.collections=colList().map(x=>x.id===cid?{...x,ids:has?x.ids.filter(i=>i!==exId):[...x.ids,exId],updated:Date.now()}:x);save()}
function colSupprimer(cid){
  S.removedItems=[...(S.removedItems||[]),'collections/'+cid];S.collections=colList().filter(c=>c.id!==cid);
  if(ui.xMuscle==='col~'+cid)ui.xMuscle='Tous';save()}
function colDlg(exId){
  const L=colList();
  openDlg({title:'Collections',html:(L.length?L.map(c=>`<label class="ck"><input type="checkbox" data-f="col-in:${c.id}:${esc(exId)}" ${c.ids.includes(exId)?'checked':''}><span>${esc(c.name)}</span></label>`).join(''):'<p class="dtext">Tu n\'as pas encore de collection. Crées-en une pour regrouper tes exercices.</p>')+
    `<label class="fld"><span>Nouvelle collection</span><input id="col-n" type="text" maxlength="40" placeholder="ex. Jour jambes"></label>`,
    buttons:[{label:'Créer et ajouter',kind:'primary',fn:()=>{const c=colNouvelle(($('#col-n')||{}).value,exId);if(c)flash('Ajouté à « '+c.name+' »');renderXList()}},{label:'Terminer',kind:'soft',fn:()=>{renderXList()}}]})}
/* Préférences d'affichage synchronisées : la plus récemment modifiée l'emporte (prefsAt), valeur par valeur
   validée. Le reste des réglages reste propre à chaque appareil. */
const PREF_KEYS=['homeOrder','homeHide','kpis','theme','rest'];
function prefOK(k,v){
  if(k==='homeOrder'||k==='homeHide'||k==='kpis')return Array.isArray(v)&&v.length<=20&&v.every(x=>typeof x==='string'&&x.length<=20);
  if(k==='theme')return v==='auto'||v==='light'||v==='dark';
  if(k==='rest')return Number.isFinite(+v)&&+v>=0&&+v<=1800;
  return false}
function touchPrefs(){S.settings.prefsAt=Date.now()}
function mergePrefs(ls,rs){
  ls=ls||{};rs=rs||{};if(!((+rs.prefsAt||0)>(+ls.prefsAt||0)))return ls;
  const out={...ls,prefsAt:+rs.prefsAt};
  for(const k of PREF_KEYS){if(k in rs&&prefOK(k,rs[k]))out[k]=rs[k];else if(!(k in rs))delete out[k]}
  return out}
function adoptPrefs(src){
  const m=mergePrefs(S.settings,src);if(m===S.settings)return false;
  for(const k of PREF_KEYS){if(k in m)S.settings[k]=m[k];else delete S.settings[k]}
  S.settings.prefsAt=m.prefsAt;applyTheme();return true}
function combineData(local,remote){
  const combined={...local,...mergeSessions(local,remote)};
  const deleted=new Set([...(local.removedItems||[]),...(remote.removedItems||[])]);
  const removedRoutines=new Set([...deleted].filter(k=>k.startsWith('routines/')).map(k=>k.slice(9)));
  combined.routines=mergeVersions(remote.routines||[],local.routines||[],removedRoutines,true);
  // Ne pas perdre les définitions ou relevés propres au second appareil.
  for(const k of ['custom','body','measures']){
    const ids=new Set((local[k]||[]).map(x=>x.id));
    combined[k]=[...(local[k]||[]),...(remote[k]||[]).filter(x=>!ids.has(x.id)&&!(local.removedItems||[]).includes(k+'/'+x.id))]
  }
  combined.removedItems=[...deleted];
  for(const k of ['custom','body','measures'])combined[k]=combined[k].filter(x=>!deleted.has(k+'/'+x.id));
  combined.badges=[...new Set([...(local.badges||[]),...(remote.badges||[])])];
  combined.programs=pgFusion(local.programs,remote.programs,pgSupprimes(deleted));
  combined.collections=colFusion(local.collections,remote.collections,new Set([...deleted].filter(k=>k.startsWith('collections/')).map(k=>k.slice(12))));
  combined.settings=mergePrefs(local.settings,remote.settings);
  return combined
}
// L'authentification SDK ne vaut pas accord pour envoyer le carnet de ce téléphone.
async function fbAfterLogin(u){
  if(!u)return;
  // Sur mobile, la réponse explicite peut précéder le rappel de l'observateur.
  if(FB.A.currentUser?.uid===u.uid)fbSessionChanged(u);
  if(fbUser?.uid!==u.uid)return;
  if(fbOn())return fbConnect(u);
  clearTimeout(fbTimer);clearTimeout(cloudTimer);fbTimer=cloudTimer=null;fbPending=false;
  fbFlag(false);renderMain();
  const target=u.uid,session=fbSession;
  const valid=()=>fbSession===session&&fbUser?.uid===target&&(!('currentUser' in FB.A)||FB.A.currentUser?.uid===target);
  openDlg({title:'Autoriser la synchronisation ?',html:'<p class="dtext">Compte Google choisi : <b>'+esc(u.email||target)+'</b>.</p>'+
    '<p class="dtext">Ce téléphone contient '+S.history.length+' séance(s) et '+S.routines.length+' routine(s). En confirmant, tu autorises le transfert et la fusion de tout le carnet local avec ce compte, y compris les mesures, les données des anciens comptes et les sauvegardes automatiques futures. Le classement ne sera pas activé sur un nouveau compte.</p>',
    buttons:[{label:'Annuler',kind:'soft',fn:()=>{if(valid())return fbSignOut()}},
      {label:'Autoriser et synchroniser',kind:'danger',fn:async()=>{
        if(!valid())return;
        try{await fbConnect(u,true)}catch(e){if(valid())fbLoginErr(e)}
      }}]})
}
async function fbConnect(u,approved=false){
  if(fbUser?.uid!==u.uid||(!approved&&!fbOn()))return;
  if(approved){if(S.settings.fbUid!==u.uid)S.settings.lbFb=false;S.settings.lastSync=0}
  Object.assign(S.settings,{fbUid:u.uid,fbEmail:u.email||'',fbName:u.displayName||''});
  fbFlag(true);save(false);clearTimeout(fbTimer);clearTimeout(cloudTimer);fbTimer=cloudTimer=null;
  const d=await fbRead();
  if(!fbOn()||fbUser.uid!==u.uid)return;
  if(!d){if(await fbPush(true)){renderMain();flash('Compte Google connecté')}return}
  if(!S.history.length&&!S.deletedWorkouts?.length)return applyCloud(d,u.uid);
  if(approved)return fbPush('merge');
  fbConflict(d.history.length)
}
function fbConflict(n){
  openDlg({title:'Sauvegarde Google trouvée',html:'<p class="dtext">Google contient '+n+' séance(s). Fusionner conserve les séances des deux appareils et respecte les suppressions confirmées.</p>',
    buttons:[{label:'Fusionner',kind:'primary',fn:()=>fbPush('merge')},{label:'Plus tard',kind:'soft'}]})
}
async function fbRead(){
  await fbLoad();if(!fbOn())throw new Error('Connexion requise');
  const {fs,D}=FB,path=['users',fbUser.uid];
  return fs.runTransaction(D,async tx=>{
    const ref=await tx.get(fs.doc(D,...path));
    return ref.exists()?readSnapshot(tx,path,ref.data()):null
  })
}
async function fbPush(manual){
  if(!fbOn())return false;
  if(fbBusy){fbPending=true;return false}
  fbBusy=true;clearTimeout(fbTimer);fbTimer=null;
  const {fs,D}=FB,owner=fbUser.uid,path=['users',owner],ref=fs.doc(D,...path);
  const session=fbSession,current=()=>fbOn()&&fbUser.uid===owner&&session===fbSession;
  try{
    trackEdits();
    const before=JSON.stringify(S),local=checkedBackup(JSON.parse(before));
    const result=await fs.runTransaction(D,async tx=>{
      const snap=await tx.get(ref),meta=snap.exists()?snap.data():null;
      const remote=meta?await readSnapshot(tx,path,meta):null;
      if(!current())throw new Error('Compte modifié.');
      const data=remote?combineData(local,remote):local;
      if(remote&&!local.history.length&&data.history.length&&manual!=='merge')return{ask:data.history.length};
      const parts=chunks(cloudPayload(data));
      parts.forEach((d,i)=>tx.set(fs.doc(D,...path,'chunks',String(i)),{d}));
      for(let i=parts.length;i<(meta?.n||0);i++)tx.delete(fs.doc(D,...path,'chunks',String(i)));
      tx.set(ref,{schema:2,n:parts.length,saved:Date.now(),ver:APP_VERSION,sessions:data.history.length});
      return{data}
    });
    if(!current())return false;
    if(result.ask){fbConflict(result.ask);return false}
    // Une saisie a pu intervenir pendant la transaction. Repartir du nouvel état.
    if(before!==JSON.stringify(S)){fbPending=true;return false}
    const changed=JSON.stringify(result.data)!==before;
    if(changed){
      const {history,deletedWorkouts,workoutEpochs,removedItems,badges,custom,routines,body,measures,programs,collections}=result.data;
      const actifAvant=(pgActif()||{}).id;
      Object.assign(S,{history,deletedWorkouts,workoutEpochs,removedItems,badges,custom,routines,body,measures,programs,collections});
      // un autre appareil a change de programme actif : le planning suit, comme a l'activation
      if(((pgActif()||{}).id)!==actifAvant)pgAppliquerPlan(pgActif());
      adoptPrefs(result.data.settings);
      rememberVersions()
    }
    delete S.restoreRequests;
    Object.assign(S.settings,{lastSync:Date.now(),syncFail:0,syncErr:''});
    save(false);
    if(changed){rebuildIndex();if(!S.active)renderAll()}
    if(manual===true&&ui.tab==='reglages')renderMain();
    if(manual==='flash'||manual==='merge')flash('Synchronisation terminée');
    return true
  }catch(e){
    if(current()){
      S.settings.syncFail=Date.now();S.settings.syncErr=fbErr(e);save(false);
      if(manual)openDlg({title:'Sauvegarde impossible',html:'<p class="dtext">'+esc(fbErr(e))+'</p>',buttons:[{label:'OK',kind:'primary'}]})
    }
    return false
  }finally{fbBusy=false;if(fbPending){fbPending=false;fbTimer=setTimeout(()=>fbPush(),3000)}}
}
window.addEventListener('online',()=>{
  if(fbOn()&&S.settings.syncFail&&!fbBusy)fbPush()
});
async function fbDeleteAccount(){if(!fbOn())return flash('Connecte-toi d\'abord avec Google');const{fs,D,au,A}=FB,uid=fbUser.uid;
  try{await lbLeave();const m=await fs.getDoc(fs.doc(D,'users',uid));const n=m.exists()?(m.data().n||0):0;const bt=fs.writeBatch(D);for(let i=0;i<Math.max(n,8);i++)bt.delete(fs.doc(D,'users',uid,'chunks',String(i)));
    try{const L=await fs.getDocs(fs.collection(D,'users',uid,'days'));for(const d of L.docs){const n2=d.data().n||0;for(let i=0;i<Math.max(n2,8);i++)bt.delete(fs.doc(D,'users',uid,'days',d.id,'chunks',String(i)));bt.delete(fs.doc(D,'users',uid,'days',d.id))}}catch(e){}
    bt.delete(fs.doc(D,'users',uid));bt.delete(fs.doc(D,'profiles',uid));await bt.commit();
    for(const f of S.friends||[])try{await fs.deleteDoc(fs.doc(D,'invites',f.id,'from',uid))}catch(e){}
    try{const L=await fs.getDocs(fs.collection(D,'invites',uid,'from'));for(const d of L.docs)try{await fs.deleteDoc(fs.doc(D,'invites',uid,'from',d.id))}catch(e){}}catch(e){}
    try{await au.deleteUser(fbUser)}catch(e){if(!/requires-recent-login/.test(e.code||''))throw e;
      const c=NATIVE_G()?await fbNativeCred():null;if(c)await au.reauthenticateWithCredential(fbUser,c);else{const p=new au.GoogleAuthProvider();await au.reauthenticateWithPopup(fbUser,p)}await au.deleteUser(fbUser)}
    S.settings.lbFb=false;await fbSignOut();openDlg({title:'Compte supprimé',html:'<p class="dtext">Ton compte et toutes tes données en ligne (sauvegarde et profil du classement) ont été supprimés. Tes séances restent sur ce téléphone : utilise <b>Tout effacer</b> si tu veux aussi les retirer.</p>',buttons:[{label:'OK',kind:'primary'}]})}
  catch(e){openDlg({title:'Suppression impossible',html:`<p class="dtext">${esc(fbErr(e))}</p>`,buttons:[{label:'OK',kind:'primary'}]})}}
async function fbSignOut(){fbSession++;fbFlag(false);clearTimeout(fbTimer);fbTimer=null;fbPending=false;try{await fbLoad();await FB.au.signOut(FB.A)}catch(e){}try{if(NATIVE_G())await CP.FirebaseAuthentication.signOut()}catch(e){}fbUser=null;lbRequests=[];lbFriends={};S.settings.lbFb=false;S.settings.fbUid='';S.settings.fbEmail='';S.settings.fbName='';fbFlag(false);save();renderMain()}
/* au démarrage : retrouver la session Google et finir une connexion par redirection */
if((!NATIVE||NATIVE_G())&&fbWanted())setTimeout(()=>{fbLoad().then(async()=>{try{const r=await FB.au.getRedirectResult(FB.A);if(r&&r.user)return await fbAfterLogin(r.user)}catch(e){}
  if(fbUser&&!fbOn())return fbAfterLogin(fbUser);
  if(fbOn()&&(S.settings.syncFail||!S.settings.lastSync||Date.now()-S.settings.lastSync>6*36e5))fbPush();if(fbOn())setTimeout(fbBackupDaily,5000)}).catch(()=>{})},1200);


/* ================= Accueil guidé : 4 questions → un programme ================= */
const ONB_Q=[
 ['goal','Ton objectif ?',[['muscle','💪 Prendre du muscle'],['force','🏋️ Gagner en force'],['seche','🔥 Perdre du gras'],['forme','🌿 Garder la forme']]],
 ['lvl','Ton niveau ?',[['deb','Débutant · moins de 6 mois'],['inter','Intermédiaire · 6 mois à 2 ans'],['conf','Confirmé · plus de 2 ans']]],
 ['where','Où t\'entraînes-tu ?',[['salle','Salle de sport complète'],['maison','Maison avec haltères'],['pdc','Au poids du corps']]],
 ['days','Combien de séances par semaine ?',[['2','2 séances'],['3','3 séances'],['4','4 séances'],['5','5 séances'],['6','6 séances']]]];
const ONB_EQ={salle:GEN_EQ.map(x=>x[0]),maison:['Haltères','Poids du corps','Élastique','Kettlebell'],pdc:['Poids du corps','Élastique']};
const ONB_DAYS={2:[0,3],3:[0,2,4],4:[0,1,3,4],5:[0,1,2,4,5],6:[0,1,2,3,4,5]};
function onbSplit(n,lvl){if(n<=2)return[['Full body A','full'],['Full body B','full']];if(n===3)return lvl==='deb'?[['Full body A','full'],['Full body B','full'],['Full body C','full']]:[['Haut du corps','haut'],['Bas du corps','bas'],['Full body','full']];
  if(n===4)return[['Haut A','haut'],['Bas A','bas'],['Haut B','haut'],['Bas B','bas']];if(n===5)return[['Push','push'],['Pull','pull'],['Jambes','jambes'],['Haut du corps','haut'],['Bas du corps','bas']];
  return[['Push A','push'],['Pull A','pull'],['Jambes A','jambes'],['Push B','push'],['Pull B','pull'],['Jambes B','jambes']]}
function onbProgram(o){const n=+o.days,eq=ONB_EQ[o.where],dur=o.lvl==='deb'?45:o.lvl==='inter'?60:75;
  const reps={force:[5,8,180,90],muscle:[8,12,150,75],seche:[12,15,75,45],forme:[10,12,90,60]}[o.goal];
  return onbSplit(n,o.lvl).map(([name,zone])=>{const W=genWorkout({dur,zone,eq});W.exercises.forEach(e=>{const X=ex(e.exId),comp=COMPOUND.test(norm(X.name));
      const nS=o.lvl==='deb'?3:comp&&o.goal==='force'?5:comp?4:3;e.rest=comp?reps[2]:reps[3];e.sets=Array.from({length:nS},()=>({t:'n',a:'',b:X.type==='t'?'40':String(comp?reps[0]:reps[1])}))});
    return{id:uid(),name,exercises:W.exercises}})}
function onbShouldShow(){if(S.settings.onboarded)return false;if(S.history.length||S.custom.length||S.routines.some(r=>!/· exemple$/.test(r.name))){S.settings.onboarded=1;save();return false}return true}
function onbHTML(){const o=ui.onb||(ui.onb={step:0,a:{}});const top=`<div class="sheet-head"><button class="btn-ghost" data-act="onb-skip">Passer</button><div class="sh-title">${o.step&&o.step<=ONB_Q.length?`${o.step} / ${ONB_Q.length}`:''}</div><span style="width:70px"></span></div>`;
  if(o.step===0)return top+`<div class="sheet-body"><div class="wrapx dwrap onb"><div class="onb-hero"><img src="media/logo.svg" alt="" class="onb-logo"><h1>Carnet de fonte</h1><p>Ton carnet de muscu : <span class="notr">${nbExercices()}</span> exercices, tes records, ta progression. Gratuit, sans pub, sans abonnement.</p></div>
    <p class="dtext">Réponds à 4 questions et je te prépare un programme complet, avec ton planning de la semaine.</p>
    <button class="btn btn-primary block lg" data-act="onb-next">C'est parti</button><button class="btn btn-soft block" data-act="onb-restore">J'ai déjà une sauvegarde</button></div></div>`;
  if(o.step<=ONB_Q.length){const[k,q,opts]=ONB_Q[o.step-1];return top+`<div class="sheet-body"><div class="wrapx dwrap onb"><div class="wu-prog">${ONB_Q.map((_,i)=>`<i class="${i<o.step-1?'on':i===o.step-1?'cur':''}"></i>`).join('')}</div><h2 class="onb-q">${q}</h2>
    <div class="onb-opts">${opts.map(([v,l])=>`<button class="onb-opt ${o.a[k]===v?'on':''}" data-act="onb-pick:${k}:${v}">${l}</button>`).join('')}</div>
    ${o.step===ONB_Q.length?`<label class="fld"><span>Ton poids (facultatif, pour les calories)</span><input id="onb-kg" type="text" inputmode="decimal" placeholder="ex. 78" value="${esc(o.a.kg||'')}"></label><button class="btn btn-primary block lg" data-act="onb-build" ${o.a.days?'':'disabled'}>Créer mon programme</button>`:''}
    ${o.step>1?'<button class="btn-ghost" data-act="onb-back" style="align-self:flex-start">Retour</button>':''}</div></div>`}
  const R=o.prog||[];const d=ONB_DAYS[R.length]||[];
  return top+`<div class="sheet-body"><div class="wrapx dwrap onb"><h2 class="onb-q">Ton programme est prêt</h2><p class="dtext">${R.length} séances par semaine. Tu peux tout modifier ensuite dans tes routines.</p>
    ${R.map((r,i)=>`<section class="card onb-r"><div class="onb-rh"><b>${esc(r.name)}</b><span class="muted">${DAYS[d[i]]||''}</span></div><p class="rc-ex">${esc(r.exercises.map(e=>ex(e.exId).name).join(' · '))}</p><span class="rc-meta">${r.exercises.length} exercices · ${r.exercises[0]?r.exercises[0].sets.length+' × '+r.exercises[0].sets[0].b:''}</span></section>`).join('')}
    <button class="btn btn-primary block lg" data-act="onb-go">${icon('play')}Démarrer ma première séance</button><button class="btn btn-soft block" data-act="onb-done">Voir mes routines</button><button class="btn-ghost" data-act="onb-build" style="align-self:center">${icon('refresh')}Proposer d'autres exercices</button></div></div>`}
function onbSave(){const o=ui.onb,R=o.prog||[];S.routines=S.routines.filter(r=>!/· exemple$/.test(r.name)).concat(R);S.plan={};(ONB_DAYS[R.length]||[]).forEach((d,i)=>{if(R[i])S.plan[d]=R[i].id});
  S.settings.weekGoal=R.length;S.settings.onboarded=1;S.settings.profile={goal:o.a.goal,lvl:o.a.lvl,where:o.a.where};if(S.settings.profile.goal==='force'){S.settings.repLo=3;S.settings.repHi=6}else if(S.settings.profile.goal==='seche'){S.settings.repLo=12;S.settings.repHi=15}
  const kg=num(o.a.kg);if(kg>30&&kg<300)S.body=(S.body||[]).concat([{id:uid(),t:Date.now(),kg}]);save()}
function onbStart(){ui.onb={step:0,a:{}};pushDetail({kind:'onb'})}


/* ================= Semaine de décharge =================
   Proposée après 6 semaines d'affilée d'entraînement, ou quand 3 exercices ou plus stagnent. */
const deloadOn=()=>!!(S.settings.deloadUntil&&Date.now()<S.settings.deloadUntil);
function deloadWhy(){if(deloadOn()||(S.settings.deloadSnooze||0)>Date.now()||S.history.length<12)return null;
  const last=S.settings.deloadLast||0;if(Date.now()-last<35*864e5)return null;
  const ids=[...new Set(S.history.slice(0,25).flatMap(w=>w.exercises.map(e=>e.exId)))];const stuck=ids.filter(id=>plateauFor(id)).length;
  const run=weekStreaks().cur;if(stuck>=3)return{t:'stuck',n:stuck};if(run>=6&&Date.now()-last>42*864e5)return{t:'run',n:run};return null}
function deloadCardHTML(){if(S.active)return'';if(deloadOn()){const d=Math.ceil((S.settings.deloadUntil-Date.now())/864e5);
    return`<section class="card dlc on"><div><b>Semaine de décharge</b><span>Encore ${d} jour${d>1?'s':''} : charges proposées allégées d'environ 15 %, garde de la marge sur chaque série.</span></div><button class="btn-ghost" data-act="dl-stop">Arrêter</button></section>`}
  const w=deloadWhy();if(!w)return'';
  return`<section class="card dlc"><div><b>Une semaine plus légère ?</b><span>${w.t==='stuck'?`${w.n} exercices ne progressent plus depuis plusieurs séances.`:`Tu t'entraînes depuis ${w.n} semaines d'affilée.`} Une semaine à charges réduites aide à récupérer et à repartir plus fort.</span></div>
    <div class="btnrow"><button class="btn btn-primary sm" data-act="dl-start">Lancer la décharge</button><button class="btn btn-soft sm" data-act="dl-later">Plus tard</button></div></section>`}


/* ================= Sauvegardes datées (7 jours) =================
   Une copie par jour sur le téléphone (IndexedDB), et sur le compte Google si connecté.
   Une copie est aussi faite juste avant une opération qui remplace les données. */
const BK_DB='fonte-backups',BK_KEEP=7;
const dayKey=(t=Date.now())=>{const d=new Date(t);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')};
function bkOpen(){return new Promise((ok,ko)=>{try{const r=indexedDB.open(BK_DB,2);r.onupgradeneeded=()=>{const db=r.result;
    if(!db.objectStoreNames.contains('snap'))db.createObjectStore('snap');
    if(!db.objectStoreNames.contains('live'))db.createObjectStore('live')};r.onsuccess=()=>ok(r.result);r.onerror=()=>ko(r.error)}catch(e){ko(e)}})}
async function bkAll(){try{const db=await bkOpen();return await new Promise(ok=>{const out=[];const c=db.transaction('snap').objectStore('snap').openCursor();c.onsuccess=()=>{const r=c.result;if(r){out.push({k:r.key,...r.value,data:undefined});r.continue()}else ok(out.sort((a,b)=>b.t-a.t))};c.onerror=()=>ok([])})}catch(e){return[]}}
async function bkGet(k){const db=await bkOpen();return new Promise((ok,ko)=>{const r=db.transaction('snap').objectStore('snap').get(k);r.onsuccess=()=>ok(r.result);r.onerror=()=>ko(r.error)})}
async function bkSave(tag){if(!tag&&!S.history.length&&!S.routines.length&&!S.body.length&&!S.measures.length&&!S.custom.length)return false;try{const db=await bkOpen();const k=tag?dayKey()+' '+tag+' '+uid():dayKey();
    const c=portable(S);const v={t:Date.now(),n:S.history.length,r:S.routines.length,tag:tag||'',data:JSON.stringify(c)};
    await new Promise((ok,ko)=>{const tx=db.transaction('snap','readwrite');tx.objectStore('snap').put(v,k);tx.oncomplete=ok;tx.onabort=()=>ko(tx.error);tx.onerror=()=>ko(tx.error)});
    const all=await bkAll();const days=[...new Set(all.map(x=>x.k.slice(0,10)))].sort().reverse();const old=all.filter(x=>!days.slice(0,BK_KEEP).includes(x.k.slice(0,10)));
    if(old.length)await new Promise(ok=>{const tx=db.transaction('snap','readwrite');old.forEach(x=>tx.objectStore('snap').delete(x.k));tx.oncomplete=ok;tx.onerror=ok});return true}catch(e){return false}}
async function bkOfferEmpty(){if(S.history.length||S.deletedWorkouts?.length||MODAL)return;const L=(await bkAll()).filter(x=>x.n>0);if(!L.length||S.history.length||MODAL)return;const x=L.sort((a,b)=>b.n-a.n||b.t-a.t)[0];
  openDlg({title:'Tes séances sont là',html:`<p class="dtext">Ce téléphone n'a plus de séances, mais une copie du <b>${esc(bkLabel(x))}</b> en contient <b>${x.n}</b>.</p>`,buttons:[{label:'Restaurer cette copie',kind:'primary',fn:()=>bkRestore('l',x.k)},{label:'Voir toutes les copies',kind:'soft',fn:()=>setTimeout(restoreDlg,50)},{label:'Non merci',kind:'soft'}]})}
async function bkDaily(){const all=await bkAll();if(!all.some(x=>x.k===dayKey()))await bkSave();if(fbOn())fbBackupDaily()}
async function fbBackupDaily(){
  if(!fbOn()||!S.history.length)return;
  try{
    const {fs,D}=FB,uid=fbUser.uid,k=dayKey(),ref=fs.doc(D,'users',uid,'days',k);
    const parts=chunks(cloudPayload(checkedBackup(S))),sessions=S.history.length;
    const created=await fs.runTransaction(D,async tx=>{
      if((await tx.get(ref)).exists()||!fbOn()||fbUser?.uid!==uid)return false;
      parts.forEach((d,i)=>tx.set(fs.doc(D,'users',uid,'days',k,'chunks',String(i)),{d}));
      tx.set(ref,{n:parts.length,t:Date.now(),sessions});return true
    });
    if(!created)return;
    const L=await fs.getDocs(fs.collection(D,'users',uid,'days'));const keys=L.docs.map(d=>d.id).sort().reverse();
    for(const old of keys.slice(BK_KEEP)){const m=(L.docs.find(d=>d.id===old).data().n)||0;const b2=fs.writeBatch(D);for(let i=0;i<m;i++)b2.delete(fs.doc(D,'users',uid,'days',old,'chunks',String(i)));b2.delete(fs.doc(D,'users',uid,'days',old));await b2.commit()}}catch(e){}}
async function fbBackups(){if(!fbOn())return[];try{const{fs,D}=FB,uid=fbUser.uid;const L=await fs.getDocs(fs.collection(D,'users',uid,'days'));return L.docs.map(d=>({k:d.id,...d.data()})).sort((a,b)=>b.t-a.t)}catch(e){return[]}}
async function fbBackupRead(k){
  if(!fbOn())throw new Error('Connexion requise');
  const {fs,D}=FB,path=['users',fbUser.uid,'days',k];
  return fs.runTransaction(D,async tx=>{
    const ref=await tx.get(fs.doc(D,...path));
    if(!ref.exists())throw new Error('Copie introuvable.');
    return readSnapshot(tx,path,ref.data())
  })
}
function bkLabel(x){const d=new Date(x.t);return`${cap(d.toLocaleDateString(LOC,{weekday:'long',day:'numeric',month:'long'}))} · ${fmtHour(x.t)}`}
async function restoreDlg(){openDlg({title:'Revenir en arrière',html:'<p class="dtext">Chargement des sauvegardes…</p>',buttons:[{label:'Fermer',kind:'soft'}]});
  const L=await bkAll(),C=fbOn()?await fbBackups():[];if(!MODAL||MODAL.title!=='Revenir en arrière')return;
  const row=(x,src)=>`<button class="bk-row" data-act="bk-pick:${src}:${encodeURIComponent(x.k)}"><span><b>${esc(bkLabel(x))}</b><span class="muted">${x.n??x.sessions} séance${(x.n??x.sessions)>1?'s':''}${x.tag?' · avant '+esc(x.tag):''}</span></span>${icon('chevr')}</button>`;
  MODAL.html=`<p class="dtext">Tes données sont copiées automatiquement chaque jour (7 derniers jours gardés), et juste avant un import ou un effacement.</p>
    ${L.length?`<p class="bk-h">Sur ce téléphone</p>${L.map(x=>row(x,'l')).join('')}`:'<p class="dtext">Pas encore de copie sur ce téléphone : la première sera faite aujourd\'hui.</p>'}
    ${C.length?`<p class="bk-h">Sur ton compte Google</p>${C.map(x=>row(x,'c')).join('')}`:''}`;renderDialog()}
async function bkRestore(src,k){try{const owner=S.settings.fbUid;const d=src==='c'?await fbBackupRead(k):JSON.parse((await bkGet(k)).data);checkedBackup(d);if(!await checkpoint('restauration')||owner!==S.settings.fbUid||(src==='c'&&!fbOn()))return;
    const pgr=pgRestaurer(d,S.removedItems);S={...defaultState(),...d,...restoredState(d),...pgr,active:S.active||d.active||null,settings:localSettings(d)};
    rebuildIndex();save();ui.editorOpen=false;ui.picker=null;ui.detail=[];renderAll();flash('Données restaurées')}
  catch(e){openDlg({title:'Restauration impossible',html:`<p class="dtext">${esc(e&&e.message||'Copie illisible')}</p>`,buttons:[{label:'OK',kind:'primary'}]})}}

/* ================= Classement entre potes =================
   Chacun publie un petit profil public (stats de la semaine, régularité, records) dans son compte Google (Firebase).
   Les potes s'ajoutent par lien ou QR code, après accord mutuel. Aucune séance détaillée n'est partagée. */
const LIFTS=[['Développé couché',['developpe-couche-barre','developpe-couche-powerlifting']],['Squat',['squat-barre-haute','squat-barre-basse']],['Soulevé de terre',['souleve-de-terre','souleve-de-terre-sumo','souleve-de-terre-trap-bar']],['Développé militaire',['developpe-militaire-debout','developpe-militaire-barre','developpe-militaire-assis']]];
function lbAgg(L){const sets=w=>w.exercises.reduce((a,e)=>a+e.sets.filter(s=>s.t!=='w'&&s.done!==false).length,0);
  return{n:L.length,vol:Math.round(L.reduce((a,w)=>a+wVolume(w),0)),kcal:Math.round(L.reduce((a,w)=>a+kcalFor(w),0)),min:Math.round(L.reduce((a,w)=>a+Math.max(0,(w.end||w.start)-w.start),0)/6e4),sets:L.reduce((a,w)=>a+sets(w),0)}}
function lbProfile(){const wk=monday(Date.now()),H=S.history,W=H.filter(w=>w.start>=wk),mk=mStart(mKey(Date.now())),M=H.filter(w=>w.start>=mk);
  const best={};for(const[n,ids]of LIFTS){let b=0;for(const w of H)for(const e of w.exercises)if(ids.includes(e.exId))for(const s of e.sets)if(s.t!=='w'&&s.done!==false&&+s.a>0&&+s.b>0)b=Math.max(b,e1rm(+s.a,+s.b));if(b)best[n]=Math.round(b)}
  return{app:'carnet-fonte-profil',v:1,name:(S.settings.lbName||'Moi').slice(0,24),updated:Date.now(),week:wk,
    w:lbAgg(W),m:lbAgg(M),
    streak:weekStreaks().cur,total:H.length,best}}
let lbFriends={},lbBusy=false,lbLast=0;
const lbMyId=()=>S.settings.lbFb?S.settings.fbUid:'';
const lbOn=()=>!!S.settings.lbFb;
async function lbPublish(){if(!S.settings.lbFb||!fbOn())return;try{await FB.fs.setDoc(FB.fs.doc(FB.D,'profiles',fbUser.uid),lbProfile())}catch(e){}}
async function lbFetch(id){await fbLoad();if(!fbOn()||!S.settings.lbFb)throw new Error('connecte-toi avec Google');const d=await FB.fs.getDoc(FB.fs.doc(FB.D,'profiles',id));if(!d.exists())throw new Error('introuvable');const p=d.data();if(p.app!=='carnet-fonte-profil')throw new Error('pas un profil');return p}
async function lbRefresh(force){if(lbBusy||(!force&&Date.now()-lbLast<60000))return;lbBusy=true;lbLast=Date.now();try{await fbLoad()}catch(e){}await lbPublish();await lbInbox();
  await Promise.all((S.friends||[]).map(f=>lbFetch(f.id).then(p=>{lbFriends[f.id]={p}}).catch(e=>{lbFriends[f.id]={err:e.message}})));lbBusy=false;
  if(ui.detail.length&&ui.detail[ui.detail.length-1].kind==='lb')renderDetail()}
function lbLinkFor(id,n){return SHARE_BASE+'#ami='+id+(n?'.'+n:'')}
function lbLink(){return SHARE_BASE+'#ami='+lbMyId()+'.'+b64e(S.settings.lbName||S.settings.fbName||'')}

async function lbEnable(){const name=($('#lb-name')||{}).value;S.settings.lbName=String(name||S.settings.fbName||'').trim().slice(0,24)||'Moi';save();
  try{if(fbOn()){S.settings.lbFb=true;save();await FB.fs.setDoc(FB.fs.doc(FB.D,'profiles',fbUser.uid),lbProfile())}
    else throw new Error('Connecte-toi avec Google pour activer le classement.');
    closeDlg();renderDetail();lbRefresh(true);flash('Classement activé')}
  catch(e){if(S.settings.lbFb){S.settings.lbFb=false;save()}const er=$('#lb-err');if(er){er.textContent=fbErr(e);er.hidden=false}}}

function lbSetupDlg(){if(!fbOn())return openDlg({title:'Classement entre potes',html:`<p class="dtext">Pour comparer vos stats, connecte-toi d'abord avec ton compte Google dans <b>Réglages → Synchro cloud</b>. Ça sauvegarde aussi tes séances.</p>`,buttons:[{label:'Aller aux réglages',kind:'primary',fn:()=>{ui.detail=[];renderDetail();ui.tab='reglages';renderMain()}},{label:'Annuler',kind:'soft'}]});
  openDlg({title:'Rejoindre le classement',html:`<p class="dtext">Ton pseudo et ces stats seront visibles après accord mutuel entre potes : séances et volume de la semaine et du mois, semaines d'affilée, total de séances et 1RM estimés (couché, squat, soulevé de terre, militaire). <b>Rien d'autre</b> : ni tes séances détaillées, ni ton poids, ni ton e-mail.</p><label class="fld"><span>Pseudo</span><input id="lb-name" type="text" maxlength="24" value="${esc(S.settings.lbName||S.settings.fbName||'')}" autofocus></label><p class="derr" id="lb-err" hidden></p>`,
  buttons:[{label:'Activer',kind:'primary',fn:()=>{lbEnable();return false}},{label:'Annuler',kind:'soft'}]})}

const IS_IOS=/iPhone|iPad|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
const IN_SAFARI=IS_IOS&&!NATIVE&&!((window.matchMedia&&matchMedia('(display-mode: standalone)').matches)||navigator.standalone);
function grantRef(owner,peer){return FB.fs.doc(FB.D,'grants',owner,'friends',peer)}
function inviteRef(to,from){return FB.fs.doc(FB.D,'invites',to,'from',from)}
async function lbNotify(id,accept=false){
  if(!fbOn()||!S.settings.lbFb)return false;
  const me=fbUser.uid,b=FB.fs.writeBatch(FB.D);
  b.set(grantRef(me,id),{accepted:true});
  if(accept)b.delete(inviteRef(me,id));
  else b.set(inviteRef(id,me),{name:String(S.settings.lbName||'Pote').slice(0,24),t:Date.now()});
  await b.commit();return true
}
function revokePair(batch,me,id){
  batch.delete(grantRef(me,id));batch.delete(grantRef(id,me));
  batch.delete(inviteRef(me,id));batch.delete(inviteRef(id,me))
}
async function lbLeave(){
  if(!fbOn())throw new Error('Connexion requise');
  const me=fbUser.uid,{fs,D}=FB;
  const grants=await fs.getDocs(fs.collection(D,'grants',me,'friends'));
  const b=fs.writeBatch(D);
  grants.docs.forEach(d=>revokePair(b,me,d.id));
  b.delete(fs.doc(D,'profiles',me));await b.commit();
  lbFriends={};lbRequests=[]
}
let lbRequests=[];
async function lbInbox(){
  if(!fbOn()||!S.settings.lbFb)return;
  const me=fbUser.uid;
  try{
    const L=await FB.fs.getDocs(FB.fs.collection(FB.D,'invites',me,'from'));
    if(!fbOn()||me!==fbUser.uid)return;
    lbRequests=L.docs.filter(d=>/^[A-Za-z0-9]{20,40}$/.test(d.id)&&d.id!==me)
      .map(d=>({id:d.id,name:String(d.data().name||'Pote').slice(0,24)}))
  }catch(e){lbRequests=[]}
}
async function lbAnswer(id,accept){
  const req=lbRequests.find(f=>f.id===id);
  if(!req||!fbOn())return;
  try{
    if(accept){
      if(!await lbNotify(id,true))return;
      if(!S.friends.some(f=>f.id===id))S.friends.push(req);
      save()
    }else{
      const b=FB.fs.writeBatch(FB.D);revokePair(b,fbUser.uid,id);await b.commit()
    }
    lbRequests=lbRequests.filter(f=>f.id!==id);renderDetail();lbRefresh(true)
  }catch(e){flash('Réponse non enregistrée. Réessaie.')}
}
function lbAddFriend(id,name){id=String(id||'').trim().replace(/^.*#ami=/,'').split('.')[0].replace(/[^A-Za-z0-9]/g,'');if(!/^[A-Za-z0-9]{20,40}$/.test(id))return'Code invalide : colle le lien complet envoyé par ton pote.';
  if(id===lbMyId()||id===S.settings.fbUid)return'C\'est ton propre code.';S.friends=S.friends||[];if(S.friends.some(f=>f.id===id))return'Ce pote est déjà dans ta liste.';
  S.friends.push({id,name:String(name||'').slice(0,24)});save();lbNotify(id).catch(()=>flash('Invitation non envoyée'));lbFetch(id).then(p=>{lbFriends[id]={p};const f=S.friends.find(f=>f.id===id);if(f&&p.name){f.name=p.name;save()}renderDetail()}).catch(e=>{lbFriends[id]={err:e.message};renderDetail()});return null}
function lbAddDlg(){const err=t=>{const e=$('#lba-err');e.textContent=t;e.hidden=false;return false};openDlg({title:'Ajouter un pote',html:`<p class="dtext">Colle le lien ou le code que ton pote t'a envoyé (Classement → Inviter).</p><input id="lba" class="ta" style="height:48px" autocomplete="off" autocapitalize="off" spellcheck="false" autofocus><p class="derr" id="lba-err" hidden></p>`,
  buttons:[...(navigator.clipboard&&navigator.clipboard.readText?[{label:'Coller le lien',kind:'soft',fn:()=>{navigator.clipboard.readText().then(t=>{const i=$('#lba');if(i){i.value=(t||'').trim();const e=lbAddFriend(i.value);if(e)err(e);else{closeDlg();flash('Pote ajouté');renderDetail()}}}).catch(()=>err('Colle le lien dans la case (appui long → Coller).'));return false}}]:[]),{label:'Ajouter',kind:'primary',fn:()=>{const e=lbAddFriend($('#lba').value);if(e)return err(e);flash('Pote ajouté')}},{label:'Annuler',kind:'soft'}]})}
function lbInviteDlg(){const link=lbLink();openDlg({title:'Inviter un pote',html:`<p class="dtext">Envoie ce lien à ton pote. Dans son appli : <b>Classement → Ajouter un pote → Coller le lien</b>. Avec Google, accepte ensuite sa demande pour partager vos stats.</p><div class="qrbox" id="qrbox"><span class="muted">QR code…</span></div><textarea class="ta" rows="3" readonly id="lbl">${esc(link)}</textarea>`,
  buttons:[...(navigator.share?[{label:'Envoyer…',kind:'primary',fn:()=>{navigator.share({text:'Ajoute-moi dans Carnet de fonte 💪 Copie ce lien, puis dans l\'appli : Classement → Ajouter un pote → Coller le lien.\n'+link}).catch(()=>{});return false}}]:[]),{label:'Copier',kind:navigator.share?'soft':'primary',fn:()=>{try{navigator.clipboard.writeText(link).then(()=>flash('Lien copié'))}catch(e){}return false}},{label:'Fermer',kind:'soft'}]});
  loadQR().then(()=>{const b=$('#qrbox');if(b)b.innerHTML=qrSVG(link)}).catch(()=>{const b=$('#qrbox');if(b)b.remove()})}
function lbCrit(tab){const f=k=>(p,c)=>c&&c[k]!=null?c[k]:(c?0:0),pl=(n,w)=>n+' '+w+(n>1?'s':'');
  const min=v=>v>=60?Math.floor(v/60)+' h '+String(v%60).padStart(2,'0'):v+' min';
  const sub=(p,c)=>c?`${pl(c.n,'séance')} · ${fmtVol(c.vol)}`:'Rien pour l\'instant';
  if(tab==='w'||tab==='m')return[['n','Séances',(p,c)=>c?c.n*1e9+(c.vol||0):0,v=>pl(Math.floor(Math.max(0,v)/1e9),'séance'),(p,c)=>c?fmtVol(c.vol):'0 kg'],
    ['vol','Volume',f('vol'),v=>fmtVol(v),sub],['min','Temps',f('min'),min,sub],['sets','Séries',f('sets'),v=>pl(v,'série'),sub],['kcal','Calories',f('kcal'),v=>v.toLocaleString(LOC)+' kcal',sub]];
  if(tab==='s')return[['st','Semaines d\'affilée',p=>p.streak*1e6+p.total,v=>Math.floor(v/1e6)+' sem.',p=>pl(p.total,'séance')+' au total'],['tot','Total séances',p=>p.total,v=>pl(v,'séance'),p=>p.streak+' sem. d\'affilée']];
  const B=p=>p.best||{};const lifts=p=>LIFTS.map(([n])=>B(p)[n]?n.split(' ')[0].slice(0,4)+'. '+B(p)[n]:'').filter(Boolean).join(' · ')||'Aucun des 4 mouvements';
  return[['t','Total',p=>Object.values(B(p)).reduce((a,b)=>a+b,0),v=>v+' kg',lifts],...LIFTS.map(([n],i)=>['l'+i,n.replace('Développé','Dév.').replace('Soulevé de terre','Soulevé'),p=>B(p)[n]||0,v=>v+' kg',p=>B(p)[n]?'1RM estimé':'Pas encore fait'])]}
function lbHTML(){const on=lbOn(),me=lbProfile(),wk=monday(Date.now());const tab=ui.lbTab||'w';
  const rows=[{me:true,p:me,id:'moi'}].concat((S.friends||[]).map(f=>({id:f.id,name:f.name,...(lbFriends[f.id]||{})})));
  if(!ui.lbSort)try{ui.lbSort=JSON.parse(localStorage.getItem('fonte-lbsort')||'{}')}catch(e){ui.lbSort={}}
  const crit=lbCrit(tab),C=crit.find(c=>c[0]===ui.lbSort[tab])||crit[0];
  const cur=p=>tab==='w'?(p.week===wk?p.w:null):tab==='m'?(mKey(p.updated)===mKey(Date.now())?p.m:null):null;
  const num=p=>{if(!p)return-1;return C[2](p,cur(p))};
  const val=r=>num(r.p);
  rows.sort((a,b)=>val(b)-val(a));
  const show=r=>{const p=r.p;if(!p)return`<span class="muted">${r.err?(/introuvable/.test(r.err)?'Pas encore inscrit au classement':/connecte/.test(r.err)?'Connecte-toi avec Google':'Profil indisponible'):'Chargement…'}</span>`;
    const v=num(p);return`<b>${v>0||C[0]==='n'?C[3](v):'—'}</b><span class="muted">${C[4]?C[4](p,cur(p)):''}</span>`};
  const T=[['w','Semaine'],['m','Mois'],['s','Régularité'],['b','Force']];
  return`<div class="sheet-head"><button class="btn-ghost" data-act="d-close">${icon('chev-down')}Fermer</button><div class="sh-title">Classement</div><span style="width:70px"></span></div>
  <div class="sheet-body"><div class="wrapx dwrap">
  ${on?`<div class="chips">${T.map(([k,l])=>`<button class="chip ${tab===k?'on':''}" data-act="lb-tab:${k}">${l}</button>`).join('')}</div>
    <div class="chips lb-crit">${crit.map(c=>`<button class="chip sm ${c===C?'on':''}" data-act="lb-sort:${tab}:${c[0]}">${c[1]}</button>`).join('')}</div>
    ${lbRequests.map(f=>`<p class="dtext">${esc(f.name)} souhaite comparer vos stats.</p><div class="btnrow"><button class="btn btn-primary" data-act="lb-accept:${f.id}">Accepter</button><button class="btn btn-soft" data-act="lb-decline:${f.id}">Refuser</button></div>`).join('')}
    <ol class="lb">${rows.map((r,i)=>`<li class="${r.me?'me':''}"><span class="rk">${r.p&&val(r)>0&&i<3?['🥇','🥈','🥉'][i]:i+1}</span><span class="nm">${esc(r.me?(me.name+' (toi)'):(r.p&&r.p.name)||r.name||'Pote')}</span><span class="vl">${show(r)}</span>${r.me?'':`${!r.p?`<button class="btn-ghost" data-act="lb-request:${esc(r.id)}">Inviter</button>`:""}<button class="icon-btn" data-act="lb-del:${esc(r.id)}" aria-label="Retirer ce pote">${icon('x')}</button>`}</li>`).join('')}</ol>
    ${(S.friends||[]).length?'':`<p class="dtext">Ajoute tes potes pour vous comparer. Chacun doit avoir l'appli et activer le classement.</p>`}
    <p class="dtext" style="font-size:13px">${tab==='b'?(C[0]==='t'?'Somme des 1RM estimés (formule d\'Epley) sur les 4 grands mouvements.':'1RM estimé (formule d\'Epley) sur ce mouvement.'):tab==='s'?'Semaines d\'affilée avec au moins une séance.':'Remis à zéro chaque '+(tab==='w'?'lundi':'1er du mois')+'.'} Mis à jour quand chacun ouvre son appli.</p>
    <div class="btnrow"><button class="btn btn-primary" data-act="lb-invite">${icon('share')}Inviter</button><button class="btn btn-soft" data-act="lb-add">${icon('plus')}Ajouter un pote</button><button class="btn btn-soft" data-act="lb-refresh">Actualiser</button></div>
    <button class="btn-ghost danger" data-act="lb-off" style="align-self:flex-start">Quitter le classement</button>`
  :`<div class="empty">${icon('crown')}<b>Compare-toi à tes potes</b>Séances de la semaine, volume du mois, régularité et force : un classement rien qu'entre vous.</div><button class="btn btn-primary block" data-act="lb-setup">Rejoindre le classement</button>`}
  </div></div>`}
function checkFriendLink(){const h=location.hash;const m=h.match(/^#ami=([A-Za-z0-9]{20,40})(?:\.([A-Za-z0-9_-]*))?/);if(!m)return;try{history.replaceState(null,'',location.pathname+location.search)}catch(e){}
  let nm='';try{nm=m[2]?b64d(m[2]):''}catch(e){}
  const link=lbLinkFor(m[1],m[2]);
  if(!NATIVE&&/Android/i.test(navigator.userAgent))return openDlg({title:'Ajouter un pote',html:`<p class="dtext">Tu as l'appli <b>Carnet de fonte</b> sur ce téléphone ? Ouvre l'invitation de <b>${esc(nm||'ton pote')}</b> directement dedans.</p>`,
    buttons:[{label:'Ouvrir dans l\'appli',kind:'primary',fn:()=>{location.href=`intent://ami/${m[1]}${m[2]?'.'+m[2]:''}#Intent;scheme=carnetdefonte;package=fr.carnetdefonte.app;end`}},{label:'Ajouter ici (navigateur)',kind:'soft',fn:()=>{const e=lbAddFriend(m[1],nm);flash(e||'Pote ajouté')}},{label:'Plus tard',kind:'soft'}]});
  if(IN_SAFARI)return openDlg({title:'Ajouter un pote',html:`<p class="dtext">Ce lien s'est ouvert dans Safari. Si Carnet de fonte est sur ton écran d'accueil, ajoute <b>${esc(nm||'ce pote')}</b> depuis l'appli :</p><ol class="steps"><li>Touche <b>Copier le lien</b>.</li><li>Ouvre <b>Carnet de fonte</b> depuis ton écran d'accueil.</li><li><b>Classement → Ajouter un pote → Coller le lien</b>.</li></ol>`,
    buttons:[{label:'Copier le lien',kind:'primary',fn:()=>{try{navigator.clipboard.writeText(link).then(()=>flash('Lien copié : ouvre l\'appli'))}catch(e){}}},{label:'Ajouter ici (dans Safari)',kind:'soft',fn:()=>{const e=lbAddFriend(m[1],nm);flash(e||'Pote ajouté')}}]});
  openDlg({title:'Ajouter un pote',html:`<p class="dtext">Ajouter <b>${esc(nm||'ce pote')}</b> à ton classement ?</p>`,buttons:[{label:'Ajouter',kind:'primary',fn:()=>{const e=lbAddFriend(m[1],nm);flash(e||'Pote ajouté');if(!e){ui.tab='historique';renderMain();pushDetail({kind:'lb'});lbRefresh(true)}}},{label:'Plus tard',kind:'soft'}]})}
window.addEventListener('hashchange',checkFriendLink);
