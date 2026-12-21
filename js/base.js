'use strict';
/* ================= Langue (français par défaut, anglais si le téléphone est en anglais) ================= */
const EN=window.FONTE_LANG==='en'&&typeof I18N_EN!=='undefined';
const LOC=EN?'en-GB':'fr-FR';
const TR=(()=>{if(!EN)return s=>s;const U=I18N_EN.ui,cache=new Map(),units={min:'min',h:'h',jour:'day',jours:'days',semaine:'week',semaines:'weeks',mois:'months'};
  const keys=Object.keys(U).filter(k=>k.length>=3).sort((a,b)=>b.length-a.length),rx=s=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
  const re=new RegExp('(?<![\\p{L}])(?:'+keys.map(rx).join('|')+')(?![\\p{L}])','gu');
  return s=>{if(!s||!/[A-Za-zÀ-ÿ]/.test(s))return s;const c=cache.get(s);if(c!==undefined)return c;const t=s.trim();let r;
    if(U[t]!==undefined)r=s.replace(t,U[t]);
    else r=s.replace(/il y a (\d+) ?(min|h|jours?|semaines?|mois)(?![\p{L}])/gu,(m,n,u)=>n+' '+(units[u]||u)+' ago').replace(re,m=>U[m]).replace(/(\d+) sur (\d+)/g,'$1 of $2').replace(/(^|\s)sur (\d+)/g,'$1out of $2').replace(/(\d+) jours?(?![\p{L}])/gu,(m,n)=>n+(n==1?' day':' days')).replace(/(\d+) semaines?(?![\p{L}])/gu,(m,n)=>n+(n==1?' week':' weeks'));
    if(cache.size>8000)cache.clear();cache.set(s,r);return r}})();
function trCtx(x){if(EN){const f=x.fillText.bind(x),m=x.measureText.bind(x);x.fillText=(t,...a)=>f(TR(String(t)),...a);x.measureText=t=>m(TR(String(t)))}return x}
function trDom(root){if(!EN||!root)return;if(root.nodeType===3){const v=root.data,t=TR(v);if(t!==v)root.data=t;return}if(root.nodeType!==1)return;
  if(root.closest&&root.closest('textarea,[contenteditable],.notr'))return;
  const w=document.createTreeWalker(root,NodeFilter.SHOW_TEXT,{acceptNode:n=>n.parentElement&&n.parentElement.closest('textarea,script,style,.notr')?NodeFilter.FILTER_REJECT:NodeFilter.FILTER_ACCEPT});let n;while((n=w.nextNode())){const v=n.data,t=TR(v);if(t!==v)n.data=t}
  const els=root.querySelectorAll?[root,...root.querySelectorAll('[placeholder],[aria-label],[title],[alt]')]:[];for(const e of els)for(const a of['placeholder','aria-label','title','alt']){const v=e.getAttribute&&e.getAttribute(a);if(v){const t=TR(v);if(t!==v)e.setAttribute(a,t)}}}
if(EN){const mo=new MutationObserver(L=>{for(const m of L){if(m.type==='characterData')trDom(m.target);else m.addedNodes.forEach(trDom)}});
  document.addEventListener('DOMContentLoaded',()=>{trDom(document.body);mo.observe(document.body,{childList:true,subtree:true,characterData:true})});
  if(document.body){trDom(document.body);mo.observe(document.body,{childList:true,subtree:true,characterData:true})}}

const IMG='img/';
const MEDIA_MODE='webp';
function packOf(id){let h=0;for(const c of id)h=(h*31+c.charCodeAt(0))>>>0;return h%8}
const packCache={},packLoading={};
function loadPack(n){if(packCache[n])return Promise.resolve(packCache[n]);if(!packLoading[n])packLoading[n]=fetch('media/'+n+'.json').then(r=>r.json()).then(d=>(packCache[n]=d)).catch(()=>{delete packLoading[n];return null});return packLoading[n]}
function imgAttr(id,f,thumb){if(MEDIA_MODE==='webp')return`src="media/${thumb?'thumb':'img'}/${encodeURIComponent(id)}-${f}.webp"`;if(MEDIA_MODE==='files')return`src="${IMG}${encodeURIComponent(id)}-${f}.jpg"`;return`data-m="${thumb?'thumbs':'p'+packOf(id)}|${esc(id)}-${f}"`}
function hydrate(){if(MEDIA_MODE!=='packs')return;document.querySelectorAll('img[data-m]:not([src])').forEach(img=>{if(img.dataset.busy)return;img.dataset.busy='1';const[p,k]=img.dataset.m.split('|');loadPack(p).then(d=>{if(d&&d[k])img.src=d[k];else{const w=img.classList.contains('f0')&&img.closest('.media-wrap');w?w.remove():img.remove()}})})}
const MUSCLES=['Pectoraux','Dos','Épaules','Trapèzes','Biceps','Triceps','Avant-bras','Abdos','Lombaires','Quadriceps','Ischios','Fessiers','Adducteurs','Mollets','Corps entier','Cardio','Mobilité'];
const ABBR={'Pectoraux':'PEC','Dos':'DOS','Épaules':'ÉPA','Trapèzes':'TRA','Biceps':'BIC','Triceps':'TRI','Avant-bras':'AVB','Abdos':'ABS','Lombaires':'LOM','Quadriceps':'QUA','Ischios':'ISC','Fessiers':'FES','Adducteurs':'ADD','Mollets':'MOL','Corps entier':'FULL','Cardio':'CAR','Mobilité':'MOB'};
const EQUIP=['Barre','Haltères','Machine','Poulie','Poids du corps','Barre EZ','Smith','Kettlebell','Élastique','Autre'];
const TYPES={w:{a:'kg',b:'reps',label:'Poids et répétitions'},b:{a:'+kg',b:'reps',label:'Poids du corps (lest optionnel)'},t:{a:'+kg',b:'sec',label:'Durée (lest optionnel)'},c:{a:'km',b:'min',label:'Cardio : distance et durée'}};
const ALIAS={'technogym':'','selection':'','pure strength':'','biostrength':'','chest press':'developpe machine','pectoral':'pec deck','shoulder press':'developpe epaules machine','lat machine':'tirage vertical','vertical traction':'tirage vertical machine','arm curl':'curl machine','arm extension':'extension triceps machine','abductor':'abduction','adductor':'adduction','rotary torso':'rotation du buste','abdominal crunch':'crunch machine','lower back':'extension lombaire','assisted dip':'dips assistes','assisted chin':'tractions assistees','skillrun':'tapis','skillbike':'velo','skillrow':'rameur','group cycle':'biking','synchro':'elliptique','vario':'elliptique','excite':'','stretch':'etirement','foam roller':'rouleau','bench':'developpe couche','sdt':'souleve de terre','deadlift':'souleve de terre','rdl':'roumain','ohp':'developpe militaire','pull up':'tractions','pullup':'tractions','chin up':'tractions supination','lat pulldown':'tirage vertical','pulldown':'tirage vertical','leg press':'presse a cuisses','calf':'mollets','fly':'ecarte','lateral raise':'elevations laterales','row':'rowing','squat bulgare':'bulgare','bss':'bulgare','hip':'hip thrust','press':'developpe','abs':'abdos','gainage':'planche'};

/* ================= Utilitaires ================= */
const $=(s,r=document)=>r.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const norm=s=>String(s).normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase();
const slugify=s=>norm(s).replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
const slug=s=>norm(s).replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,7);
const clone=o=>JSON.parse(JSON.stringify(o));
const num=v=>{if(v===''||v==null)return NaN;const n=parseFloat(String(v).replace(',','.'));return isFinite(n)?n:NaN};
const fmt=n=>{n=+n;if(!isFinite(n))return'';return(Math.round(n*100)/100).toString().replace('.',',')};
const fmtVol=n=>Math.round(n).toLocaleString(LOC)+' kg';
const fmtNum=n=>Number(n).toLocaleString(LOC);
const fmtDur=ms=>{const s=Math.max(0,Math.floor(ms/1000)),h=Math.floor(s/3600),m=Math.floor(s%3600/60),x=s%60;return h?`${h}:${String(m).padStart(2,'0')}:${String(x).padStart(2,'0')}`:`${m}:${String(x).padStart(2,'0')}`};
const fmtDurLong=ms=>{const m=Math.max(1,Math.round(ms/60000));return m<60?m+' min':Math.floor(m/60)+' h '+String(m%60).padStart(2,'0')};
const fmtSec=s=>{s=Math.round(+s||0);return s<60?s+' s':Math.floor(s/60)+':'+String(s%60).padStart(2,'0')};
const fmtRest=o=>o<60?o+' s':(o%60?`${Math.floor(o/60)} min ${o%60}`:`${o/60} min`);
const fmtDay=t=>new Date(t).toLocaleDateString(LOC,{weekday:'long',day:'numeric',month:'long'});
const fmtShort=t=>new Date(t).toLocaleDateString(LOC,{day:'numeric',month:'short'});
const fmtHour=t=>new Date(t).toLocaleTimeString(LOC,{hour:'2-digit',minute:'2-digit'});
const e1rm=(a,b)=>b<=1?a:a*(1+b/30);
const cap=s=>s.charAt(0).toUpperCase()+s.slice(1);

const IC={zap:'M13 2L4 14h7l-1 8 9-12h-7z',refresh:'M20 11a8 8 0 0 0-14.9-3M4 4v4h4M4 13a8 8 0 0 0 14.9 3M20 20v-4h-4',flame:'M12 3c1 3 4 4.5 4 9a4 4 0 0 1-8 0c0-2 1-3 2-4 0 2 1 3 2 3 0-3-1-5 0-8zM12 21a6 6 0 0 0 6-6',crown:'M3 8l4 4 5-7 5 7 4-4-2 11H5z',users:'M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM2 21v-1a6 6 0 0 1 12 0v1M16 3.1a4 4 0 0 1 0 7.8M22 21v-1a6 6 0 0 0-4-5.6',cal:'M4 5h16v16H4zM4 10h16M8 3v4M16 3v4',chevl:'M15 6l-6 6 6 6',chevr:'M9 6l6 6-6 6',grip:'M9 6h.01M15 6h.01M9 12h.01M15 12h.01M9 18h.01M15 18h.01',cloud:'M7 18a4.5 4.5 0 0 1-.5-9 6 6 0 0 1 11.6 1.5A4 4 0 0 1 17.5 18z',medal:'M12 15a5 5 0 1 0 0-10a5 5 0 1 0 0 10zM8.5 13.5L7 21l5-3 5 3-1.5-7.5',chart:'M4 20V10M10 20V4M16 20v-7M22 20H2',book:'M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2zM4 19V5M8 7h7',trend:'M3 17l6-6 4 4 8-8M15 7h6v6',share:'M12 3v12M7 8l5-5 5 5M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6',ruler:'M3 17L17 3l4 4L7 21zM7 13l2 2M10 10l2 2M13 7l2 2',plus:'M12 5v14M5 12h14',check:'M5 12.5l4.5 4.5L19 7',search:'M11 4a7 7 0 1 0 0 14a7 7 0 1 0 0-14zM20 20l-4.2-4.2',x:'M6 6l12 12M18 6L6 18',dots:'M5 12h.01M12 12h.01M19 12h.01','chev-down':'M6 9l6 6 6-6','chev-right':'M9 6l6 6-6 6','chev-left':'M15 6l-6 6 6 6',target:'M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18zM12 7a5 5 0 1 0 0 10a5 5 0 1 0 0-10zM12 11a1 1 0 1 0 0 2a1 1 0 1 0 0-2z',link:'M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1',play:'M8 5.5v13l10.5-6.5z',clock:'M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18zM12 7.5v4.5l3 2',list:'M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01',dumbbell:'M6.5 6.5v11M17.5 6.5v11M3.5 9v6M20.5 9v6M6.5 12h11',sliders:'M4 7h9M17 7h3M4 17h3M11 17h9M15 5v4M9 15v4',trophy:'M8 4h8v5a4 4 0 0 1-8 0zM8 6H5.5a2.5 2.5 0 0 0 2.6 4M16 6h2.5a2.5 2.5 0 0 1-2.6 4M12 13v4M8.5 20h7',timer:'M12 21a8 8 0 1 0 0-16a8 8 0 1 0 0 16zM12 9.5v3.5M10 2.5h4',weight:'M6 8h12l2 12H4zM9.5 8a2.5 2.5 0 1 1 5 0',layers:'M12 4l8 4-8 4-8-4zM4 12l8 4 8-4M4 16l8 4 8-4',check2:'M20 6L9 17l-5-5',info:'M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18zM12 11v5M12 7.5h.01',film:'M4 5h16v14H4zM8 5v14M16 5v14M4 9h4M4 15h4M16 9h4M16 15h4'};
const icon=n=>`<svg class="i" viewBox="0 0 24 24" aria-hidden="true"${n==='dots'?' style="stroke-width:3.2"':''}><path d="${IC[n]}"${n==='play'?' fill="currentColor"':''}/></svg>`;

/* ================= Données ================= */
const BUILTIN=[];
(()=>{let m='';for(const line of RAW.split('\n')){const l=line.trim();if(!l)continue;if(l[0]==='#'){m=l.slice(1).trim();continue}const[name,equip,t]=l.split('|');const type=t||(m==='Cardio'?'c':m==='Mobilité'?'t':equip==='Poids du corps'?'b':'w');BUILTIN.push({id:slug(name),name,muscle:m,equip,type})}})();
(()=>{for(const[id,name,muscle,equip,type,k,en,s,r]of EDB){const has=!!(REPDB[id]||(INFO[id]&&INFO[id].img)||(typeof OEIMG!=='undefined'&&OEIMG[id]));BUILTIN.push({id,name,muscle,equip,type,en,edb:1,rare:!!r||!has});INFO[id]=Object.assign(INFO[id]||{},{s})}
  for(const id in EDB_STEPS)if(!INFO[id])INFO[id]={s:EDB_STEPS[id]};
  for(const id in REPDB){const[k,one]=REPDB[id].split(':');if(INFO[id])INFO[id].rp=k;else INFO[id]={s:[],rp:k};INFO[id].rp1=!!one}
  if(EN){const N=I18N_EN.names,St=I18N_EN.steps;for(const X of BUILTIN){if(N[X.id])X.name=N[X.id];const I=INFO[X.id];if(I){I.s=St[X.id]||[];delete I.tip}else if(St[X.id])INFO[X.id]={s:St[X.id]}}}
  if(typeof OEIMG!=='undefined')for(const id in OEIMG){const[k,one]=OEIMG[id].split(':');const I=INFO[id]||(INFO[id]={s:[]});if(I.img||I.rp)continue;I.oe=k;I.oe1=!!one}})();

const KEY='carnet-fonte-v1';
const APP_VERSION='7.5.4';
/* ================= Appli Android (Capacitor) ================= */
const NATIVE=!!(window.Capacitor&&window.Capacitor.isNativePlatform&&window.Capacitor.isNativePlatform());
const CP=NATIVE?window.Capacitor.Plugins:{};
async function nativeExport(txt){const name=`carnet-fonte-${new Date().toISOString().slice(0,10)}.json`;
  try{const r=await CP.Filesystem.writeFile({path:name,data:txt,directory:'CACHE',encoding:'utf8'});await CP.Share.share({title:'Sauvegarde Carnet de fonte',files:[r.uri],dialogTitle:'Enregistrer la sauvegarde'});markExport()}
  catch(e){if(!/cancel/i.test(String(e&&e.message)))flash('Enregistrement impossible : utilise Copier')}}
/* notification de fin de repos, programmée seulement quand l'appli passe en arrière-plan */
let notifAsked=false;
async function askNotif(){if(!NATIVE||notifAsked||!CP.LocalNotifications)return;notifAsked=true;const LN=CP.LocalNotifications;
  try{await LN.createChannel({id:'repos',name:'Fin du repos',description:'Prévient quand le temps de repos est écoulé',importance:5,vibration:true,visibility:1})}catch(e){}
  try{const p=await LN.checkPermissions();if(p.display!=='granted')await LN.requestPermissions()}catch(e){}
  notifWarn()}
/* Android ignore une notification refusée sans rien dire : le minuteur de repos et le rappel
   de séance deviennent muets sans que personne comprenne pourquoi. On le signale une fois. */
async function notifWarn(){const F=FONTE();if(!F||S.settings.notifWarned)return;
  let st;try{st=await F.notifState()}catch(e){return}
  if(st.allowed&&st.exact)return;
  S.settings.notifWarned=1;save();
  const quoi=!st.allowed?'Les notifications sont refusées pour Carnet de fonte : le minuteur de repos ne s\'affichera pas sur l\'écran verrouillé, et tu n\'auras aucun rappel de séance oubliée.'
    :'Les alarmes exactes sont refusées : la fin du repos pourra sonner avec plusieurs minutes de retard quand l\'écran est éteint.';
  setTimeout(()=>openDlg({title:'Rappels désactivés',html:`<p class="dtext">${quoi}</p><p class="dtext">Ça se change dans les réglages Android de l'application.</p>`,
    buttons:[{label:'J\'ai compris',kind:'primary'}]}),900)}
const FONTE=()=>NATIVE&&CP.Fonte;
/* avis sur le Play Store : une seule fois, après 5 séances et une séance terminée */
/* rapports de plantage (Firebase Crashlytics, appli Android seulement) */
function crashSetup(){if(!NATIVE||!CP.FirebaseCrashlytics)return;try{CP.FirebaseCrashlytics.setEnabled({enabled:!S.settings.noCrash})}catch(e){}}
let crashN=0;
function crashReport(msg,stack){if(!NATIVE||!CP.FirebaseCrashlytics||S.settings.noCrash||crashN++>20)return;try{CP.FirebaseCrashlytics.recordException({message:String(msg).slice(0,500)+(stack?'\n'+String(stack).slice(0,1500):'')})}catch(e){}}
if(NATIVE){window.addEventListener('error',e=>crashReport(e.message+' @'+(e.filename||'').split('/').pop()+':'+e.lineno,e.error&&e.error.stack));window.addEventListener('unhandledrejection',e=>{const r=e.reason;if(r&&/cancel|annul|popup-closed/i.test(String(r.message||r)))return;crashReport('Promesse : '+(r&&r.message||r),r&&r.stack)})}
/* liens carnetdefonte://ami/<code> (invitations du classement ouvertes depuis un autre appli) */
function deepLink(u){const m=String(u||'').match(/ami[=\/]([A-Za-z0-9]{20,40}(?:\.[A-Za-z0-9_-]*)?)/);if(m){location.hash='ami='+m[1];checkFriendLink()}}
if(NATIVE&&CP.App){try{CP.App.addListener('appUrlOpen',e=>deepLink(e&&e.url));CP.App.getLaunchUrl&&CP.App.getLaunchUrl().then(r=>{if(r&&r.url)setTimeout(()=>deepLink(r.url),900)}).catch(()=>{})}catch(e){}}
if(NATIVE)setTimeout(()=>{crashSetup();widgetSync();remindSync();restSync()},1500);
async function askReview(){if(!NATIVE||!CP.InAppReview||S.settings.reviewAsked||S.history.length<5||MODAL)return;S.settings.reviewAsked=Date.now();save();try{await CP.InAppReview.requestReview()}catch(e){}}
/* widget d'écran d'accueil */
let widgetT=null;
function widgetSync(){if(!FONTE())return;clearTimeout(widgetT);widgetT=setTimeout(()=>{try{const i=dow(Date.now()),rid=(S.plan||{})[i],R=rid&&S.routines.find(r=>r.id===rid);
  const wk=monday(Date.now()),n=S.history.filter(w=>w.start>=wk).length,g=S.settings.weekGoal,doneToday=S.history.some(w=>dayKey(w.start)===dayKey(Date.now())),st=weekStreaks().cur;
  const title=S.active?'Séance en cours':doneToday?'Séance faite ✔':R?R.name:'Repos';
  const line1=S.active?(S.active.name||'Séance'):R?`${R.exercises.length} exercice${R.exercises.length>1?'s':''} · ${n}${g?' / '+g:''} séance${(g||n)>1?'s':''} cette semaine`:`${n}${g?' / '+g:''} séance${(g||n)>1?'s':''} cette semaine`;
  CP.Fonte.widget({title:TR(title),line1:TR(line1),line2:TR(st?`🔥 ${st} semaine${st>1?'s':''} d'affilée`:'')})}catch(e){}},800)}
/* rappels d'entraînement : notification les jours du planning */
async function remindSync(){if(!NATIVE||!CP.LocalNotifications)return;const LN=CP.LocalNotifications,R=S.settings.remind||{};
  try{await LN.cancel({notifications:[0,1,2,3,4,5,6].map(i=>({id:100+i}))})}catch(e){}
  if(!R.on)return;try{await LN.createChannel({id:'rappels',name:'Rappels d\'entraînement',description:'Les jours prévus dans ton planning',importance:3})}catch(e){}
  const [h,m]=(R.at||'18:00').split(':').map(Number),N=[];
  for(let i=0;i<7;i++){const rid=(S.plan||{})[i],r=rid&&S.routines.find(x=>x.id===rid);if(!r)continue;
    N.push({id:100+i,title:EN?`${r.name} today 💪`:`${r.name} aujourd'hui 💪`,body:EN?`${r.exercises.length} exercises planned. Let's go?`:`${r.exercises.length} exercices au programme. On y va ?`,channelId:'rappels',schedule:{on:{weekday:((i+1)%7)+1,hour:h,minute:m},allowWhileIdle:true}})}
  if(N.length)try{await LN.schedule({notifications:N})}catch(e){}}
const VIBS={tap:15,heavy:45,end:[200,100,200],pr:[60,40,60,40,160]};
function vib(t){try{if(FONTE()){CP.Fonte.haptic({type:t});return}if(navigator.vibrate)navigator.vibrate(VIBS[t]||15)}catch(e){}}
/* minuteur de repos natif : compte à rebours sur l'écran verrouillé, boutons +30 s / Passer */
function restSync(){if(!FONTE())return;const r=S.active&&S.active.rest;try{if(r&&r.end>Date.now()+500)CP.Fonte.restStart({end:r.end,total:r.total,title:TR('Repos')+' · '+(S.active.name||TR('Séance')),body:restNext()});else CP.Fonte.restStop()}catch(e){}}
function restNext(){try{const A=S.active;for(const e of A.exercises){const k=e.sets.findIndex(s=>!s.done&&s.t!=='w');if(k>=0)return TR('Ensuite :')+' '+ex(e.exId).name+' · '+TR('série')+' '+(k+1)}}catch(e){}return TR('À la série suivante !')}
function restFromNative(e){if(!S.active)return;if(e.action==='plus'&&S.active.rest){S.active.rest.end=e.end;S.active.rest.total=e.total||S.active.rest.total+30}else if(e.action==='skip'||e.action==='end')S.active.rest=null;save();renderRestBar();renderResume();tick()}
async function restResume(){if(!FONTE()||!S.active||!S.active.rest)return;try{const n=await CP.Fonte.restGet();if(!n.end)S.active.rest=null;else if(Math.abs(n.end-S.active.rest.end)>900){S.active.rest.end=n.end;S.active.rest.total=n.total||S.active.rest.total}save();renderRestBar();renderResume()}catch(e){}}
if(NATIVE)setTimeout(()=>{if(!FONTE())return;try{CP.Fonte.addListener('rest',restFromNative)}catch(e){}document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')restResume()})},0);
async function restNotif(){if(!NATIVE||!CP.LocalNotifications||FONTE())return;const LN=CP.LocalNotifications;try{await LN.cancel({notifications:[{id:1}]})}catch(e){}
  const r=S.active&&S.active.rest;if(!r||document.visibilityState!=='hidden'||r.end<=Date.now()+1000)return;
  try{await LN.schedule({notifications:[{id:1,title:'Repos terminé',body:'Série suivante : '+(S.active.name||'séance'),channelId:'repos',schedule:{at:new Date(r.end),allowWhileIdle:true}}]})}catch(e){}}
if(NATIVE){document.addEventListener('visibilitychange',restNotif);
  if(CP.App)CP.App.addListener('backButton',()=>{if(MODAL)return closeDlg();if(ui.detail.length){ui.detail.pop();renderDetail();renderRestBar();return}
    if(ui.picker)return ACTS['p-close']();if(ui.editorOpen)return ACTS['ed-min']();if(ui.tab!=='seance'){ui.tab='seance';renderMain();return}CP.App.minimizeApp()})}
function exampleRoutines(){
  const R=(name,list)=>({id:uid(),name,exercises:list.map(([n,k])=>({exId:slug(n),rest:90,sets:Array.from({length:k},()=>({t:'n',a:'',b:''}))}))});
  return[
    R('Push · exemple',[['Développé couché barre',4],['Développé incliné haltères',3],['Élévations latérales haltères',3],['Extension triceps corde',3],['Dips',3]]),
    R('Pull · exemple',[['Tractions pronation',4],['Rowing barre buste penché',3],['Tirage vertical prise serrée',3],['Face pull',3],['Curl incliné haltères',3]]),
    R('Legs · exemple',[['Squat barre haute',4],['Soulevé de terre roumain barre',3],['Presse à cuisses',3],['Leg curl assis',3],['Mollets debout machine',4]])
  ];
}
const defaultSettings=()=>({deloadUntil:0,deloadLast:0,deloadSnooze:0,onboarded:0,profile:null,fbUid:'',fbEmail:'',fbName:'',lbFb:false,accent:'rouge',lastReport:'',lbName:'',showRare:false,mediaOffline:0,theme:'auto',gistId:'',ghLogin:'',lastSync:0,rest:90,sound:true,weekGoal:0,suggest:true,repLo:8,repHi:12,savedAt:0,lastExport:0,backupSnooze:0,syncFail:0,syncErr:'',syncNag:0});
const defaultState=()=>({v:1,settings:defaultSettings(),fav:[],friends:[],plan:{},vids:{},custom:[],routines:exampleRoutines(),history:[],active:null,body:[],goals:{},measures:[],programs:[],collections:[]});
function load(){let r=null;try{r=localStorage.getItem(KEY);if(r){const d=JSON.parse(r);if(d&&Array.isArray(d.history))return{...defaultState(),...d,settings:{...defaultSettings(),...(d.settings||{})}}}}catch(e){}
  if(r)try{localStorage.setItem(KEY+'-illisible-'+Date.now(),r)}catch(e){}return null}
let S=load()||defaultState();
function historyIndex(data){return revisionIndex(data.history)}
function revisionIndex(items){return new Map(items.filter(Boolean).map(x=>[x.id,JSON.stringify(x)]))}
let knownHistory=historyIndex(S),knownRoutines=revisionIndex(S.routines);
/* Fige l'horodatage tel que le miroir le portait au demarrage : un save() precoce le
   bousculerait en memoire et idbAdopt() croirait le miroir a jour. */
const BOOT_SAVED=(S.settings&&S.settings.savedAt)||0;
let storageOK=true;
/* localStorage est plafonne a environ 5 Mo : avec quelques annees d'historique, il finit
   par refuser d'enregistrer. IndexedDB n'a pas cette limite, mais il est asynchrone, et
   le demarrage de l'appli, lui, est synchrone. On garde donc localStorage comme miroir
   pour un demarrage instantane, et IndexedDB comme stockage de reference : si le miroir
   sature, les donnees sont quand meme la, et idbAdopt() les reprend au demarrage suivant. */
function save(sync=true){trackEdits();if(sync&&S.active)S.active.last=Date.now();
  S.settings.savedAt=Date.now();
  const txt=JSON.stringify(S);
  try{localStorage.setItem(KEY,txt);storageOK=true}catch(e){storageOK=false;try{storageFull()}catch(e2){}}
  idbWrite(txt,S.settings.savedAt);
  try{if(typeof widgetSync==='function')widgetSync()}catch(e){}try{if(sync&&typeof cloudDirty==='function')cloudDirty()}catch(e){}try{openSync()}catch(e){}}

/* Le stockage du navigateur est plafonné (environ 5 Mo). On prévient avant la saturation :
   une fois la limite atteinte, plus aucune séance ne peut être enregistrée. */
let fullWarn=0,nearWarn=0,idbT=null,idbDer='',idbDerT=0,idbDerN=0,idbPret=false;
function idbWrite(txt,t){idbDer=txt;clearTimeout(idbT);
  /* on temporise : une serie validee declenche plusieurs save() d'affilee */
  idbDerT=t;idbDerN=S.history.length;idbT=setTimeout(idbFlush,400)}
async function idbFlush(){const v=idbDer,t=idbDerT,n=idbDerN;
  /* Rien ne part avant qu'idbAdopt() ait tranche : au demarrage, un save() precoce
     est construit sur le miroir, donc plus recent mais potentiellement plus pauvre
     que la copie de reference — il l'ecraserait. */
  if(!idbPret||!v)return;idbDer='';
  try{const db=await bkOpen();await new Promise((ok,ko)=>{const tx=db.transaction('live','readwrite');
    tx.objectStore('live').put({t,n,data:v},'S');tx.oncomplete=ok;tx.onerror=()=>ko(tx.error)})}catch(e){}}
/* Au demarrage, si la copie IndexedDB est plus recente que le miroir, c'est que
   localStorage a refuse une ecriture : on reprend la copie complete. */
async function idbAdopt(){try{const db=await bkOpen();
    const rec=await new Promise((ok,ko)=>{const r=db.transaction('live').objectStore('live').get('S');r.onsuccess=()=>ok(r.result);r.onerror=()=>ko(r.error)});
    if(!rec||!rec.data)return;const vu=BOOT_SAVED;
    if(rec.t<=vu)return;const d=JSON.parse(rec.data);if(!d||!Array.isArray(d.history))return;
    const avant=S.history.length;
    S={...defaultState(),...d,settings:{...defaultSettings(),...(d.settings||{})}};rememberVersions();
    rebuildIndex();applyTheme();renderAll();
    const gagne=S.history.length-avant;
    /* Une ecriture mise en attente avant la reprise est construite sur l'etat perime :
       la laisser partir ecraserait la copie qu'on vient justement de recuperer. */
    idbDer='';clearTimeout(idbT);
    if(gagne>0)flash(`${gagne} séance${gagne>1?'s':''} récupérée${gagne>1?'s':''} du stockage local`);
    idbPret=true;save();return}
  catch(e){}
  finally{idbPret=true;clearTimeout(idbT);idbT=setTimeout(idbFlush,50)}}
function storageSize(){try{return (localStorage.getItem(KEY)||'').length}catch(e){return 0}}
function storageDlg(title,html){openDlg({title,html,buttons:[{label:'Aller aux réglages',kind:'primary',fn:()=>{ui.tab='reglages';ui.editorOpen=false;renderAll()}},{label:'Plus tard',kind:'soft'}]})}
function storageFull(){if(Date.now()-fullWarn<36e5)return;fullWarn=Date.now();
  setTimeout(()=>storageDlg('Stockage rapide plein','<p class="dtext">La mémoire rapide de ton téléphone est pleine. Tes données restent enregistrées, dans un stockage sans limite, et seront reprises au prochain démarrage.</p><p class="dtext">Pour être tranquille, exporte une sauvegarde et active la sauvegarde Google.</p>'),60)}
function storageCheck(){const n=storageSize();if(n<4e6||MODAL||Date.now()-nearWarn<6048e5)return;nearWarn=Date.now();
  storageDlg('Beaucoup de données',`<p class="dtext">Tes données occupent ${(n/1048576).toFixed(1)} Mo. Au-delà d'environ 5 Mo, l'appli bascule sur un stockage sans limite : rien n'est perdu, le démarrage est juste un peu plus lent.</p><p class="dtext">Une sauvegarde Google active reste la meilleure sécurité.</p>`)}

/* Séance laissée ouverte : l'appli ne la clôture jamais à la place de l'utilisateur, elle la lui
   rappelle. Sans ça une séance oubliée reste ouverte indéfiniment et bloque la suivante. */
const STALE=3*36e5;
let staleShown=0;
function activeIdle(){const A=S.active;return A?Date.now()-(A.last||A.start):0}
function activeStale(){const A=S.active;if(!A||MODAL||ui.editorOpen)return;
  const idle=activeIdle();if(idle<STALE||Date.now()-staleShown<18e5)return;staleShown=Date.now();
  let done=0;for(const e of A.exercises)for(const s of e.sets)if(s.done)done++;
  openDlg({title:'Séance encore ouverte',
    html:`<p class="dtext">« ${esc(A.name||'Séance')} » est ouverte depuis ${fmtDurLong(Date.now()-A.start)}, sans rien de nouveau depuis ${fmtDurLong(idle)}.</p>
      <p class="dtext">${done?`${done} série${done>1?'s':''} validée${done>1?'s':''} : tu peux la terminer maintenant, elle sera enregistrée.`:'Aucune série validée : il n\'y a rien à enregistrer.'}</p>`,
    buttons:[{label:'Reprendre',kind:'primary',fn:()=>ACTS.resume()},
      ...(done?[{label:'La terminer',kind:'soft',fn:()=>finishWorkout()}]:[]),
      {label:'La supprimer',kind:'danger',fn:()=>{discardWorkout();flash('Séance supprimée')}},
      {label:'Plus tard',kind:'soft'}]})}

/* Notification « séance toujours en cours » (Android et iPhone natif). Reprogrammée à chaque
   action, donc sans cesse repoussée : elle ne sonne que si la séance a vraiment été abandonnée. */
const OPEN_ID=7;
let openT=null;
function openSync(){if(!NATIVE||!CP.LocalNotifications)return;clearTimeout(openT);openT=setTimeout(openGo,1200)}
async function openGo(){const LN=CP.LocalNotifications;
  try{await LN.cancel({notifications:[{id:OPEN_ID}]})}catch(e){}
  const A=S.active;if(!A)return;
  try{await LN.createChannel({id:'seance',name:'Séance en cours',description:'Rappelle une séance laissée ouverte',importance:3})}catch(e){}
  const at=new Date((A.last||A.start)+STALE);if(at.getTime()<Date.now()+6e4)return;
  try{await LN.schedule({notifications:[{id:OPEN_ID,channelId:'seance',
    title:EN?'Workout still open':'Séance toujours en cours',
    body:(A.name||(EN?'Workout':'Séance'))+(EN?' — tap to finish or resume it.':' — touche pour la terminer ou la reprendre.'),
    schedule:{at,allowWhileIdle:true}}]})}catch(e){}}
let saveT=null;function saveSoon(){clearTimeout(saveT);saveT=setTimeout(save,300)}
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden')save()});

let EXI={};
function rebuildIndex(){EXI={};for(const e of BUILTIN)EXI[e.id]=e;for(const e of S.custom)EXI[e.id]={...e,custom:true}}
/* exercices perso devenus des exercices de l'annuaire : fusion */
(function migrateCustom(){try{const key=s=>norm(s).replace(/[^a-z0-9]+/g,' ').trim();const B={};for(const e of BUILTIN)if(!e.edb)B[key(e.name)]=e.id;const map={};
  S.custom=S.custom.filter(c=>{const b=B[key(c.name)];if(b){map[c.id]=b;return false}return true});if(!Object.keys(map).length)return;
  const fix=list=>list.forEach(e=>{if(map[e.exId])e.exId=map[e.exId]});S.history.forEach(w=>fix(w.exercises));S.routines.forEach(r=>fix(r.exercises));if(S.active)fix(S.active.exercises);
  for(const k in map)if(S.goals&&S.goals[k]){S.goals[map[k]]=S.goals[k];delete S.goals[k]}save()}catch(e){}})();
/* exercices ExerciseDB fusionnés avec un exercice de l'annuaire : on suit le nouvel identifiant */
(function migrateRedir(){try{let ch=false;const R=id=>{if(EDB_REDIR[id]){ch=true;return EDB_REDIR[id]}return id};const fix=list=>(list||[]).forEach(e=>{e.exId=R(e.exId)});
  S.history.forEach(w=>fix(w.exercises));S.routines.forEach(r=>fix(r.exercises));if(S.active)fix(S.active.exercises);
  if(S.goals)for(const k in S.goals)if(EDB_REDIR[k]){if(!S.goals[EDB_REDIR[k]])S.goals[EDB_REDIR[k]]=S.goals[k];delete S.goals[k];ch=true}
  if(Array.isArray(S.fav))S.fav=[...new Set(S.fav.map(R))];if(ch)save()}catch(e){}})();
rebuildIndex();
const ex=id=>EXI[id]||{id,name:'Exercice supprimé',muscle:'—',equip:'—',type:'w'};
const allEx=()=>Object.values(EXI);
/* Le nombre d'exercices était écrit en dur dans l'accueil ("1 600") et il avait
   vieilli : le catalogue en compte bien plus. On le compte, il ne mentira plus. */
const nbExercices=()=>BUILTIN.length.toLocaleString(EN?'en-US':'fr-FR');

/* ================= UI state ================= */
const ui={calMonth:null,mediaSplit:false,tab:'seance',editorOpen:false,edMode:'workout',draft:null,picker:null,detail:[],xq:'',xMuscle:'Tous',xEquip:''};
let MODAL=null;
const edTarget=()=>ui.edMode==='workout'?S.active:ui.draft;
const findE=u=>{const T=edTarget();return T?T.exercises.find(e=>e.uid===u):null};
const defaultName=()=>{const h=new Date().getHours();return h<12?'Séance du matin':h<18?"Séance de l'après-midi":'Séance du soir'};

/* ================= Calculs ================= */
function prevMatch(E,i){const P=prevSets(E.exId);if(!P.length)return null;const s=E.sets[i];const isW=s.t==='w';
  let k=0;for(let j=0;j<i;j++)if((E.sets[j].t==='w')===isW)k++;const same=P.filter(p=>(p.t==='w')===isW);return same[k]||null}
const INC={'Barre':2.5,'Smith':2.5,'Barre EZ':2.5,'Machine':2.5,'Poulie':2.5,'Haltères':2,'Kettlebell':4,'Élastique':0,'Autre':2.5,'Poids du corps':0};
function suggestFor(E,i){const p=prevMatch(E,i);if(!p)return null;const X=ex(E.exId);const s=E.sets[i];const a=+p.a||0,b=+p.b||0;
  if(!S.settings.suggest||s.t==='w')return{a,b,up:0};
  if(deloadOn()&&X.type==='w'){const inc=INC[X.equip]||2.5;return{a:a>0?Math.max(inc,Math.round(a*.85/inc)*inc):a,b,up:0,dl:1}}
  if(X.type==='w'){const lo=S.settings.repLo||8,hi=S.settings.repHi||12,inc=INC[X.equip]??2.5,rir=p.rir!=null&&p.rir!==''?+p.rir:null;
    if(a>0&&b>0&&b<lo-1&&inc)return{a:Math.max(inc,a-inc),b:lo,up:-inc,down:1};
    if(a>0&&b>=hi&&inc){const big=rir!=null&&rir>=3&&inc;return{a:a+(big?inc*2:inc),b:lo,up:big?inc*2:inc}}
    if(a>0&&b>0&&b<hi){if(rir===0)return{a,b,up:0,hold:1};return{a,b:b+(rir!=null&&rir>=3?2:1),up:0,rep:1}}return{a,b,up:0}}
  if(X.type==='b'){if(b>0)return{a,b:b+1,up:0,rep:1};return{a,b,up:0}}
  if(X.type==='t'){if(b>0)return{a,b:b+5,up:0,rep:1};return{a,b,up:0}}
  return{a,b,up:0}}
/* stagnation : nombre de séances sans battre le meilleur score */
function plateauFor(exId){const X=ex(exId);if(X.type==='c')return null;const ses=sessionsFor(exId).slice().reverse();if(ses.length<4)return null;
  if(Date.now()-ses[ses.length-1].w.start>45*864e5)return null;
  let best=0,since=0,top=0;for(const s of ses){const v=score(X.type,s.sets);if(v>best+1e-6){best=v;since=0}else since++;if(X.type==='w')top=Math.max(top,maxA(s.sets))}
  if(since<3)return null;const inc=INC[X.equip]||2.5;const dl=X.type==='w'&&top>0?Math.round(top*.9/inc)*inc:0;return{n:since,dl}}
function prevSets(exId){for(const w of S.history){const e=w.exercises.filter(e=>e.exId===exId);if(e.length)return e.flatMap(x=>x.sets)}return[]}
function setStr(s,type,short){const a=+s.a||0,b=+s.b||0;
  if(type==='w')return`${fmt(a)} kg × ${b}`;
  if(type==='b')return a?`+${fmt(a)} kg × ${b}`:`${b} reps`;
  if(type==='t')return fmtSec(b)+(a?` · +${fmt(a)} kg`:'');
  return[a?fmt(a)+' km':'',b?fmt(b)+' min':''].filter(Boolean).join(' · ')||'—'}
function setVol(s,type){if(s.t==='w')return 0;if(type==='w'||type==='b')return(num(s.a)||0)*(num(s.b)||0);return 0}
function wVolume(w){let v=0;for(const e of w.exercises){const T=ex(e.exId).type;for(const s of e.sets)if(s.done!==false)v+=setVol(s,T)}return v}
/* calories estimées : MET × poids × durée (muscu ≈ 5 MET, cardio ≈ 7,5 MET) */
function bodyAt(t){const B=bodySorted();if(!B.length)return 0;let k=B[0].kg;for(const b of B)if(b.t<=t)k=b.kg;return +k||0}
function kcalFor(w){const kg=bodyAt(w.start)||75,T=Math.max(0,(w.end-w.start)/36e5);let cm=0;for(const e of w.exercises)if(ex(e.exId).type==='c')for(const s of e.sets)if(s.done!==false)cm+=+s.b||0;
  const ch=Math.min(T,cm/60);return Math.round(kg*((T-ch)*5+ch*7.5))}
const fmtKcal=n=>'≈ '+Math.round(n).toLocaleString(LOC)+' kcal';
function wSets(w){let n=0;for(const e of w.exercises)for(const s of e.sets)if(s.done!==false&&s.t!=='w')n++;return n}
function activeStats(){let v=0,n=0;for(const e of S.active.exercises){const T=ex(e.exId).type;for(const s of e.sets)if(s.done){v+=setVol(s,T);if(s.t!=='w')n++}}return{v,n}}
function score(type,sets){let best=0;for(const s of sets){if(s.t==='w')continue;const a=+s.a||0,b=+s.b||0;
  if(type==='w'){if(a>0&&b>0)best=Math.max(best,e1rm(a,b))}else if(type==='b'||type==='t')best=Math.max(best,b);else best=Math.max(best,a||b)}return best}
function maxA(sets){let m=0;for(const s of sets)if(s.t!=='w'&&(+s.b||0)>0)m=Math.max(m,+s.a||0);return m}
function sessionsFor(id){return S.history.map(w=>{const sets=w.exercises.filter(e=>e.exId===id).flatMap(e=>e.sets);return sets.length?{w,sets}:null}).filter(Boolean)}
function usesMap(){const m={};for(const w of S.history)for(const e of w.exercises)m[e.exId]=(m[e.exId]||0)+1;return m}
/* Le "includes" dans la boucle rendait le cout quadratique : 5,8 ms a 600
   seances contre 0,2 ms a 90. Un Set garde l'ordre d'apparition sans le cout. */
function recentIds(){const vus=new Set();for(const w of S.history)for(const e of w.exercises)vus.add(e.exId);return [...vus]}
function computePRs(rec){const prs=[],seen=new Set();for(const e of rec.exercises){if(seen.has(e.exId))continue;seen.add(e.exId);const X=ex(e.exId);
  const old=S.history.flatMap(w=>w.exercises.filter(x=>x.exId===e.exId).flatMap(x=>x.sets));if(!old.length)continue;
  const now=rec.exercises.filter(x=>x.exId===e.exId).flatMap(x=>x.sets);
  if(X.type==='w'){const na=maxA(now),oa=maxA(old);if(na>oa)prs.push({exId:e.exId,label:'Poids max',value:fmt(na)+' kg'});const ns=score('w',now),os=score('w',old);if(ns>os+0.05)prs.push({exId:e.exId,label:'1RM estimé',value:Math.round(ns)+' kg'})}
  else{const ns=score(X.type,now),os=score(X.type,old);if(ns>os)prs.push({exId:e.exId,label:X.type==='b'?'Reps max':X.type==='t'?'Durée max':'Distance max',value:X.type==='b'?ns+' reps':X.type==='t'?fmtSec(ns):fmt(ns)+(X.type==='c'?' km':'')})}}
  return prs}
const monday=t=>{const d=new Date(t);d.setHours(0,0,0,0);d.setDate(d.getDate()-((d.getDay()+6)%7));return d.getTime()};

const exerciseSearchIndex=new WeakMap();
function searchText(x){
  if(!exerciseSearchIndex.has(x))exerciseSearchIndex.set(x,norm([x.name,x.muscle,x.equip,x.en||""].join(" ")));
  return exerciseSearchIndex.get(x)
}
function filterEx(q,muscle,equip){
  let L;
  if(muscle==='Récents')L=recentIds().map(ex).filter(x=>EXI[x.id]);
  else if(muscle==='Favoris')L=(S.fav||[]).map(ex).filter(x=>EXI[x.id]);
  else if(typeof muscle==='string'&&muscle.startsWith('col~'))L=((colById(muscle.slice(4))||{}).ids||[]).map(ex).filter(x=>x&&EXI[x.id]);
  else{L=allEx();if(muscle&&muscle!=='Tous')L=L.filter(x=>x.muscle===muscle)}
  if(equip)L=L.filter(x=>x.equip===equip);
  if(!S.settings.showRare&&muscle!=='Favoris'&&muscle!=='Récents'&&!String(muscle).startsWith('col~')){const U=usesMap(),F=new Set(S.fav||[]);L=L.filter(x=>!x.rare||U[x.id]||F.has(x.id))}
  if(q&&q.trim()){let nq=norm(q.trim());const sub=[];for(const k of Object.keys(ALIAS).sort((x,y)=>y.length-x.length))if(nq.includes(k)){nq=nq.replace(k,'{'+sub.length+'}');sub.push(ALIAS[k])}nq=nq.replace(/\{(\d+)\}/g,(_,n)=>' '+sub[n]+' ');const toks=nq.split(/\s+/).filter(Boolean);const raw=norm(q.trim()).split(/\s+/).filter(Boolean);L=L.filter(x=>{const h=searchText(x);return toks.every(t=>h.includes(t))||raw.every(t=>h.includes(t))})}
  if(muscle!=='Récents'){const F=new Set(S.fav||[]);L.sort((a,b)=>(F.has(b.id)-F.has(a.id))||a.name.localeCompare(b.name,'fr'))}
  return L}

/* ================= Import Hevy ================= */
const HEVY_MAP={"bench press barbell":"developpe-couche-barre","bench press dumbbell":"developpe-couche-halteres","bench press smith machine":"developpe-couche-smith","bench press close grip barbell":"developpe-couche-prise-serree","close grip bench press":"developpe-couche-prise-serree","incline bench press barbell":"developpe-incline-barre","incline bench press dumbbell":"developpe-incline-halteres","incline bench press smith machine":"developpe-incline-smith","decline bench press barbell":"developpe-decline-barre","decline bench press dumbbell":"developpe-decline-halteres","floor press barbell":"developpe-sol-floor-press","chest press machine":"developpe-couche-machine","incline chest press machine":"developpe-incline-machine","iso lateral chest press machine":"presse-pectorale-convergente","chest fly dumbbell":"ecarte-couche-halteres","incline chest fly dumbbell":"ecarte-incline-halteres","chest fly machine":"pec-deck-butterfly","butterfly pec deck":"pec-deck-butterfly","cable fly crossovers":"ecarte-poulie-vis-a-vis-milieu","low cable fly crossovers":"ecarte-poulie-vis-a-vis-basse","high cable fly crossovers":"ecarte-poulie-vis-a-vis-haute","chest fly cable":"ecarte-poulie-vis-a-vis-milieu","seated chest flys cable":"ecarte-poulie-vis-a-vis-milieu","pullover dumbbell":"pull-over-haltere","push up":"pompes","push up weighted":"pompes-lestees","incline push ups":"pompes-inclinees","decline push up":"pompes-declinees","diamond push up":"pompes-diamant","ring push up":"pompes-sur-anneaux","pike pushup":"pompes-piquees-pike-push-up","handstand push up":"pompes-en-equilibre-handstand-push-up","chest dip":"dips-buste-penche-pectoraux","chest dip weighted":"dips-buste-penche-pectoraux","triceps dip":"dips","triceps dip weighted":"dips","bench dip":"dips-entre-deux-bancs","seated dip machine":"dips-machine","pull up":"tractions-pronation","pull up weighted":"tractions-pronation","wide pull up":"tractions-prise-large","chin up":"tractions-supination","chin up weighted":"tractions-supination","pull up assisted":"tractions-assistees-machine","chin up assisted":"tractions-assistees-machine","lat pulldown cable":"tirage-vertical-prise-large","lat pulldown machine":"tirage-vertical-machine","lat pulldown close grip cable":"tirage-vertical-prise-serree","reverse grip lat pulldown cable":"tirage-vertical-supination","single arm lat pulldown":"tirage-vertical-unilateral","straight arm lat pulldown cable":"tirage-bras-tendus-poulie","rope straight arm pulldown":"pull-over-poulie","bent over row barbell":"rowing-barre-buste-penche","bent over row dumbbell":"rowing-halteres-buste-penche","dumbbell row":"rowing-haltere-unilateral","pendlay row barbell":"rowing-pendlay","yates row":"rowing-yates-supination","t bar row":"rowing-t-bar","meadows rows barbell":"meadows-row","seal row":"seal-row","chest supported incline row dumbbell":"rowing-poitrine-appuyee-halteres","seated cable row v grip cable":"rowing-assis-poulie-prise-serree","seated cable row bar wide grip":"rowing-assis-poulie-prise-large","seated cable row bar grip":"rowing-assis-poulie-prise-large","single arm cable row":"rowing-unilateral-poulie","seated row machine":"rowing-machine-convergente","iso lateral row machine":"rowing-machine-convergente","iso lateral high row machine":"high-row-machine","inverted row":"rowing-inverse","deadlift barbell":"souleve-de-terre","sumo deadlift":"souleve-de-terre-sumo","deadlift trap bar":"souleve-de-terre-trap-bar","trap bar deadlift":"souleve-de-terre-trap-bar","rack pull":"rack-pull","romanian deadlift barbell":"souleve-de-terre-roumain-barre","romanian deadlift dumbbell":"souleve-de-terre-roumain-halteres","single leg romanian deadlift":"souleve-de-terre-roumain-unilateral","straight leg deadlift":"souleve-de-terre-jambes-tendues","good morning barbell":"good-morning","back extension hyperextension":"extension-lombaire-banc-45","back extension":"extension-lombaire-banc-45","back extension machine":"extension-lombaire-machine","back extension weighted hyperextension":"extension-lombaire-banc-45","reverse hyperextension":"hyperextension-inversee","superman":"superman","overhead press barbell":"developpe-militaire-debout","seated overhead press barbell":"developpe-militaire-assis","shoulder press dumbbell":"developpe-halteres-assis","seated shoulder press dumbbell":"developpe-halteres-assis","standing military press dumbbell":"developpe-halteres-debout","seated shoulder press machine":"developpe-epaules-machine","shoulder press machine plates":"developpe-epaules-machine","overhead press smith machine":"developpe-epaules-smith","arnold press dumbbell":"developpe-arnold","push press":"push-press","landmine press":"landmine-press","lateral raise dumbbell":"elevations-laterales-halteres","seated lateral raise dumbbell":"elevations-laterales-assis","lateral raise cable":"elevations-laterales-poulie","single arm lateral raise cable":"elevations-laterales-poulie","lateral raise machine":"elevations-laterales-machine","lateral raise band":"elevations-laterales-elastique","front raise dumbbell":"elevations-frontales-halteres","front raise cable":"elevations-frontales-poulie","plate front raise":"elevations-frontales-disque","rear delt reverse fly dumbbell":"oiseau-halteres","rear delt reverse fly cable":"oiseau-poulie","rear delt reverse fly machine":"reverse-pec-deck","face pull":"face-pull","face pull cable":"face-pull","upright row barbell":"rowing-menton-barre","upright row cable":"rowing-menton-poulie","shrug barbell":"shrug-barre","shrug dumbbell":"shrug-halteres","shrug machine":"shrug-machine","shrug smith machine":"shrug-smith","shrug cable":"shrug-poulie","bicep curl barbell":"curl-barre-droite","ez bar biceps curl":"curl-barre-ez","bicep curl dumbbell":"curl-halteres-simultane","bicep curl cable":"curl-poulie-basse","bicep curl machine":"curl-machine","hammer curl dumbbell":"curl-marteau","hammer curl cable":"curl-marteau-corde","rope cable curl":"curl-marteau-corde","seated incline curl dumbbell":"curl-incline-halteres","preacher curl barbell":"curl-pupitre-barre-ez-larry-scott","preacher curl dumbbell":"curl-pupitre-haltere","preacher curl machine":"curl-pupitre-machine","concentration curl":"curl-concentre","spider curl dumbbell":"curl-araignee-spider-curl","zottman curl dumbbell":"curl-zottman","drag curl":"curl-drag","21s bicep curl":"curl-21","behind the back bicep wrist curl barbell":"curl-poignets-barre","behind the back curl cable":"curl-bayesien-poulie-derriere","overhead curl cable":"curl-poulie-haute-double-biceps","reverse curl barbell":"curl-inverse-barre-ez","reverse curl dumbbell":"curl-inverse-barre-ez","triceps pushdown":"extension-triceps-poulie-barre","triceps rope pushdown":"extension-triceps-corde","single arm triceps pushdown cable":"extension-triceps-unilaterale-poulie","triceps extension cable":"extension-au-dessus-de-la-tete-poulie","overhead triceps extension cable":"extension-au-dessus-de-la-tete-poulie","triceps extension dumbbell":"extension-nuque-haltere","triceps extension barbell":"extension-nuque-barre-ez","triceps extension machine":"extension-triceps-machine","skullcrusher barbell":"barre-au-front-skull-crusher","skullcrusher dumbbell":"barre-au-front-halteres","triceps kickback dumbbell":"kickback-haltere","triceps kickback cable":"kickback-poulie","jm press barbell":"jm-press","wrist curl barbell":"curl-poignets-barre","wrist curl dumbbell":"curl-poignets-haltere","reverse wrist curl barbell":"curl-poignets-inverse","dead hang":"suspension-a-la-barre-dead-hang","farmers walk":"farmer-walk","plate pinch":"pince-disque-plate-pinch","squat barbell":"squat-barre-haute","full squat":"squat-barre-haute","pause squat barbell":"squat-pause","box squat barbell":"box-squat","front squat":"front-squat","front squat barbell":"front-squat","zercher squat":"zercher-squat","squat smith machine":"squat-smith","hack squat":"hack-squat","hack squat machine":"hack-squat","pendulum squat machine":"pendulum-squat","belt squat machine":"belt-squat","leg press machine":"presse-a-cuisses","leg press horizontal machine":"presse-a-cuisses","single leg press machine":"presse-a-cuisses-unilaterale","leg extension machine":"leg-extension","single leg extensions":"leg-extension-unilateral","goblet squat":"squat-goblet-haltere","squat dumbbell":"squat-goblet-haltere","lunge dumbbell":"fentes-avant-halteres","lunge barbell":"fentes-barre","reverse lunge dumbbell":"fentes-arriere-halteres","walking lunge dumbbell":"fentes-marchees-halteres","lateral lunge":"fente-laterale","bulgarian split squat":"squat-bulgare-halteres","split squat dumbbell":"squat-bulgare-halteres","step up":"step-up-halteres","step up dumbbell":"step-up-halteres","sissy squat weighted":"sissy-squat","squat bodyweight":"squat-poids-du-corps","air squats":"squat-poids-du-corps","jump squat":"squat-saute","pistol squat":"pistol-squat","wall sit":"chaise-contre-le-mur","lying leg curl machine":"leg-curl-allonge","seated leg curl machine":"leg-curl-assis","standing leg curls":"leg-curl-debout-unilateral","nordic hamstrings curls":"nordic-curl","glute ham raise":"glute-ham-raise","hip thrust barbell":"hip-thrust-barre","hip thrust machine":"hip-thrust-machine","hip thrust smith machine":"hip-thrust-smith","single leg hip thrust":"hip-thrust-unilateral","glute bridge":"pont-fessier","glute kickback machine":"kickback-fessier-machine","glute kickback on machine":"kickback-fessier-machine","cable kickback":"kickback-fessier-poulie","hip abduction machine":"abduction-machine","hip adduction machine":"adduction-machine","cable pull through":"pull-through-poulie","lateral band walks":"marche-laterale-elastique","frog pumps dumbbell":"frog-pump","sumo squat dumbbell":"squat-sumo-haltere","standing calf raise machine":"mollets-debout-machine","standing calf raise":"mollets-poids-du-corps","standing calf raise smith":"mollets-smith","standing calf raise dumbbell":"mollets-unilateral-haltere","single leg standing calf raise":"mollets-unilateral-haltere","seated calf raise":"mollets-assis-machine","calf press machine":"mollets-a-la-presse","donkey calf raise":"mollets-donkey","crunch":"crunch","crunch weighted":"crunch","cable crunch":"crunch-poulie","crunch machine":"crunch-machine","decline crunch":"crunch-decline","reverse crunch":"crunch-inverse","sit up":"sit-up","bicycle crunch":"bicycle-crunch","hanging leg raise":"releves-de-jambes-suspendu","hanging knee raise":"releves-de-genoux-suspendu","knee raise parallel bars":"releves-de-jambes-chaise-romaine","leg raise parallel bars":"releves-de-jambes-chaise-romaine","lying leg raise":"releves-de-jambes-au-sol","toes to bar":"toes-to-bar","v up":"v-up","dragon flag":"dragon-flag","ab wheel":"roue-abdominale","russian twist weighted":"russian-twist","russian twist bodyweight":"russian-twist","mountain climber":"mountain-climbers","dead bug":"dead-bug","plank":"planche-gainage","side plank":"gainage-lateral","hollow rock":"hollow-hold","l sit hold":"l-sit","cable core palloff press":"pallof-press","cable twist up to down":"woodchopper-poulie","cable twist down to up":"woodchopper-poulie","clean":"epaule-power-clean","power clean":"epaule-power-clean","hang clean":"hang-clean","clean and jerk":"epaule-jete","snatch":"arrache","thruster barbell":"thruster-barre","thruster dumbbell":"thruster-halteres","kettlebell swing":"swing-kettlebell","kettlebell snatch":"snatch-kettlebell","kettlebell turkish get up":"turkish-get-up","wall ball":"wall-ball","burpee":"burpees","sled push":"poussee-de-traineau","treadmill":"tapis-de-course","running":"course-a-pied-exterieur","walking":"marche-inclinee-tapis","cycling":"velo-exterieur","spinning":"velo-stationnaire","rowing machine":"rameur","elliptical trainer":"elliptique","stair machine":"stairmaster","air bike":"assault-bike","ski erg":"skierg","swimming":"natation","jump rope":"corde-a-sauter","curl biceps poulie":"curl-poulie-basse","curl biceps machine":"curl-machine","curl biceps barre":"curl-barre-droite","curl biceps haltere":"curl-halteres-simultane","extension triceps corde":"extension-triceps-corde","developpe couche incline machine smith":"developpe-incline-smith","developpe couche machine smith":"developpe-couche-smith","developpe couche barre":"developpe-couche-barre","developpe couche haltere":"developpe-couche-halteres","developpe couche incline barre":"developpe-incline-barre","developpe couche incline haltere":"developpe-incline-halteres","curl marteau poulie":"curl-marteau-corde","curl marteau haltere":"curl-marteau","curl pupitre machine":"curl-pupitre-machine","oiseau machine":"reverse-pec-deck","tirage poitrine machine":"tirage-vertical-machine","tirage poitrine poulie":"tirage-vertical-prise-large","tirage poitrine prise serree poulie":"tirage-vertical-prise-serree","tirage poitrine prise inversee poulie":"tirage-vertical-supination","curl derriere le dos cable":"curl-bayesien-poulie-derriere","curl derriere le dos poulie":"curl-bayesien-poulie-derriere","chest press convergent machine":"presse-pectorale-convergente","chest press incline machine":"developpe-incline-machine","tirage bas iso lateral":"rowing-machine-convergente","tirage assis a la poulie prise en v poulie":"rowing-assis-poulie-prise-serree","rowing poulie assis prise en v":"rowing-assis-poulie-prise-serree","elevation laterale a un bras cable":"elevations-laterales-poulie","elevation laterale un bras poulie":"elevations-laterales-poulie","elevation laterale haltere":"elevations-laterales-halteres","elevation laterale machine":"elevations-laterales-machine","dips triceps":"dips","extension triceps au dessus de la tete poulie":"extension-au-dessus-de-la-tete-poulie","extension des triceps au dessus de la tete cable":"extension-au-dessus-de-la-tete-poulie","extension unilaterale des triceps a la poulie":"extension-triceps-unilaterale-poulie","presse epaules assis machine":"developpe-epaules-machine","tractions":"tractions-pronation","abduction hanche":"abduction-machine","adduction hanche":"adduction-machine","leg curl assis":"leg-curl-assis","leg curl allonge machine":"leg-curl-allonge","ecartes poulie":"ecarte-poulie-vis-a-vis-milieu","ecartes poulie basse":"ecarte-poulie-vis-a-vis-basse","presse a cuisses":"presse-a-cuisses","curl incline assis haltere":"curl-incline-halteres","kickbacks fessier machine":"kickback-fessier-machine","extension dos hyperextension lestee":"extension-lombaire-banc-45","tirage vers visage":"face-pull","crunch decline":"crunch-decline","rowing barre t buste appuye":"rowing-t-bar-machine","rowing penche haltere":"rowing-halteres-buste-penche","rowing penche barre":"rowing-barre-buste-penche","shrug poulie":"shrug-poulie","extension mollets machine":"mollets-a-la-presse","squat barre":"squat-barre-haute","souleve de terre barre":"souleve-de-terre","souleve de terre roumain barre":"souleve-de-terre-roumain-barre","developpe couche decline machine":"+Développé décliné machine|Pectoraux|Machine","ecarte machine":"+Écarté machine|Pectoraux|Machine","extension triceps assis":"+Extension triceps assis|Triceps|Machine","tirage machine convergente":"+Tirage machine convergente|Dos|Machine","traction verticale machine":"+Traction verticale machine|Dos|Machine","curl inverse poulie":"+Curl inversé poulie|Avant-bras|Poulie","curl inverse cable":"+Curl inversé poulie|Avant-bras|Poulie","presse epaules machine a plaques":"+Développé épaules machine à disques|Épaules|Machine","developpe epaules machine a disques":"+Développé épaules machine à disques|Épaules|Machine","presse a cuisses horizontal":"+Presse à cuisses horizontale|Quadriceps|Machine","rangee de mines terrestres":"+Rowing landmine|Dos|Barre"};
const hkey=s=>norm(s).replace(/[^a-z0-9]+/g,' ').trim();
function parseCSV(txt){txt=txt.replace(/^\ufeff/,'');const first=txt.slice(0,txt.indexOf('\n'));const D=(first.split(';').length>first.split(',').length)?';':',';
  const rows=[];let row=[],f='',q=false;for(let i=0;i<txt.length;i++){const c=txt[i];
    if(q){if(c==='"'){if(txt[i+1]==='"'){f+='"';i++}else q=false}else f+=c}
    else if(c==='"')q=true;else if(c===D){row.push(f);f=''}else if(c==='\n'||c==='\r'){if(c==='\r'&&txt[i+1]==='\n')i++;row.push(f);f='';if(row.length>1||row[0]!=='')rows.push(row);row=[]}else f+=c}
  if(f!==''||row.length){row.push(f);rows.push(row)}return rows}
const MONTHS={jan:0,janv:0,feb:1,fev:1,févr:1,fevr:1,mar:2,mars:2,apr:3,avr:3,may:4,mai:4,jun:5,juin:5,jul:6,juil:6,aug:7,aout:7,sep:8,sept:8,oct:9,nov:10,dec:11};
function parseHevyDate(str){if(!str)return NaN;const t=norm(str).trim();
  let m=t.match(/^(\d{1,2})\s+([a-z]+)\.?\s+(\d{4}),?\s+(\d{1,2})[:h](\d{2})/);if(m&&MONTHS[m[2]]!=null)return new Date(+m[3],MONTHS[m[2]],+m[1],+m[4],+m[5]).getTime();
  m=t.match(/^([a-z]+)\.?\s+(\d{1,2}),?\s+(\d{4}),?\s+(\d{1,2}):(\d{2})/);if(m&&MONTHS[m[1]]!=null)return new Date(+m[3],MONTHS[m[1]],+m[2],+m[4],+m[5]).getTime();
  m=t.match(/^(\d{4})-(\d{2})-(\d{2})[ t](\d{2}):(\d{2})/);if(m)return new Date(+m[1],+m[2]-1,+m[3],+m[4],+m[5]).getTime();
  m=t.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4}),?\s+(\d{1,2}):(\d{2})/);if(m)return new Date(+m[3],+m[2]-1,+m[1],+m[4],+m[5]).getTime();
  const d=Date.parse(str);return isNaN(d)?NaN:d}
function guessMuscle(n){const t=norm(n);const R=[[/mollet|calf/,'Mollets'],[/shrug|trapez/,'Trapèzes'],[/leg curl|ischio|hamstring|roumain|romanian/,'Ischios'],[/fess|glute|hip thrust|kickback.*(fess|glute)|abduct/,'Fessiers'],[/adduct/,'Adducteurs'],[/squat|presse a cuisse|leg press|fente|lunge|leg extension|quadri/,'Quadriceps'],[/crunch|abdo|\babs?\b|gainage|plank|planche|sit up|leg raise|releve/,'Abdos'],[/lombaire|back extension|extension dos|hyperext/,'Lombaires'],[/poignet|wrist|avant bras|forearm|curl invers|reverse curl/,'Avant-bras'],[/triceps|skull|kickback|dips|pushdown|barre au front/,'Triceps'],[/curl|biceps/,'Biceps'],[/lateral|laterale|epaule|shoulder|militaire|overhead press|arnold|oiseau|rear delt|face pull|visage|frontale|front raise/,'Épaules'],[/tirage|traction|pull|row|rowing|lat |dorsa|\bdos\b|back/,'Dos'],[/couche|bench|pec|chest|ecarte|fly|butterfly|pompe|push up|dip/,'Pectoraux'],[/course|run|velo|bike|cycl|rameur|rowing machine|elliptique|tapis|treadmill|natation|swim|corde a sauter|jump rope|marche|walk/,'Cardio']];
  for(const[r,m]of R)if(r.test(t))return m;return'Corps entier'}
function guessEquip(n){const t=norm(n);const R=[[/smith/,'Smith'],[/haltere|dumbbell/,'Haltères'],[/ez/,'Barre EZ'],[/barre|barbell/,'Barre'],[/poulie|cable|cablee|corde|rope/,'Poulie'],[/machine|disques|plaques|plate/,'Machine'],[/kettlebell/,'Kettlebell'],[/elastique|band/,'Élastique'],[/poids du corps|bodyweight|pompe|traction|dips|pull up|push up/,'Poids du corps']];for(const[r,e]of R)if(r.test(t))return e;return'Autre'}
/* export Strong → même forme que l'export Hevy */
function strongDur(t){t=String(t||'').trim();let m=t.match(/^(\d+):(\d{2})(?::(\d{2}))?$/);if(m)return m[3]!=null?(+m[1]*3600+ +m[2]*60+ +m[3]):(+m[1]*60+ +m[2]);
  let sec=0;for(const[,n,u]of t.matchAll(/(\d+(?:[.,]\d+)?)\s*(h|m|min|s)\b/gi))sec+=num(n)*(/^h/i.test(u)?3600:/^m/i.test(u)?60:1);if(sec)return sec;const n=num(t);return n>0?n:0}
function strongRows(rows){const H=rows[0].map(h=>norm(h).trim());const c=n=>H.indexOf(n);
  const ci={date:c('date'),wn:c('workout name'),dur:c('duration'),ex:c('exercise name'),so:c('set order'),w:c('weight'),unit:c('weight unit'),reps:c('reps'),dist:c('distance'),dunit:c('distance unit'),sec:c('seconds'),note:c('notes'),wnote:c('workout notes'),rpe:c('rpe')};
  const out=[['title','start_time','end_time','description','exercise_title','superset_id','exercise_notes','set_type','weight_kg','reps','distance_km','duration_seconds','rpe']];
  const pad=n=>String(n).padStart(2,'0'),iso=t=>{const d=new Date(t);return`${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`};
  for(let i=1;i<rows.length;i++){const r=rows[i],g=k=>ci[k]>=0&&ci[k]<r.length?r[ci[k]].trim():'';const st=parseHevyDate(g('date'));if(isNaN(st))continue;
    const d=strongDur(g('dur'));const so=norm(g('so'));const lbs=/lb/i.test(g('unit'));const mi=/mi/i.test(g('dunit'));const w=num(g('w')),dist=num(g('dist'));
    out.push([g('wn')||'Séance',iso(st),iso(st+(d>0?d*1000:3600e3)),g('wnote'),g('ex'),'',g('note'),so==='w'?'warmup':so==='d'?'dropset':so==='f'?'failure':'normal',w>0?String(lbs?w*0.453592:w):'',g('reps'),dist>0?String(mi?dist*1.60934:dist):'',g('sec'),g('rpe')])}
  return out}
function analyzeHevy(txt){let rows=parseCSV(txt);if(rows.length<2)throw new Error('Fichier vide');let src='Hevy';
  {const h0=rows[0].map(h=>norm(h).trim());if(h0.includes('exercise name')&&(h0.includes('workout name')||h0.includes('date'))){rows=strongRows(rows);src='Strong'}}
  const H=rows[0].map(h=>norm(h).trim());const col=n=>H.indexOf(n);
  const ci={title:col('title'),start:col('start_time'),end:col('end_time'),desc:col('description'),ex:col('exercise_title'),ss:col('superset_id'),note:col('exercise_notes'),type:col('set_type'),kg:col('weight_kg'),lbs:col('weight_lbs'),reps:col('reps'),km:col('distance_km'),mi:col('distance_miles'),sec:col('duration_seconds'),rpe:col('rpe')};
  if(ci.title<0||ci.start<0||ci.ex<0)throw new Error("Ce fichier ne ressemble pas à un export Hevy ou Strong.");
  const nameIdx={};for(const X of allEx())nameIdx[hkey(X.name)]=X.id;
  const resolved={},creates={};
  function resolve(name,stat){const k=hkey(name);if(k in resolved)return resolved[k];let id=null,plan=null;const m=HEVY_MAP[k];
    if(m&&m[0]!=='+'&&EXI[m])id=m;else if(nameIdx[k])id=nameIdx[k];
    else{let nm=name,mu,eq;if(m&&m[0]==='+'){[nm,mu,eq]=m.slice(1).split('|')}else{mu=guessMuscle(name);eq=guessEquip(name)}
      const ex2=allEx().find(x=>hkey(x.name)===hkey(nm));if(ex2)id=ex2.id;else{const ck=hkey(nm);plan=creates[ck]||(creates[ck]={id:'c-'+uid(),name:nm,muscle:mu,equip:eq,stat:{w:0,r:0,d:0,s:0}});id=plan.id}}
    return resolved[k]=id}
  const W=new Map();
  for(let i=1;i<rows.length;i++){const r=rows[i];const g=c=>c>=0&&c<r.length?r[c].trim():'';
    const start=parseHevyDate(g(ci.start));if(isNaN(start))continue;const title=g(ci.title)||'Séance';const key=title+'|'+start;
    let w=W.get(key);if(!w){const end=parseHevyDate(g(ci.end));w={id:uid(),name:title,start,end:isNaN(end)||end<start?start+3600e3:end,routineId:null,exercises:[],prs:[],hevy:true,src};W.set(key,w)}
    const exName=g(ci.ex);if(!exName)continue;const id=resolve(exName);
    const kg=ci.kg>=0?num(g(ci.kg)):(ci.lbs>=0?num(g(ci.lbs))*0.453592:NaN);const reps=num(g(ci.reps));const km=ci.km>=0?num(g(ci.km)):(ci.mi>=0?num(g(ci.mi))*1.60934:NaN);const sec=num(g(ci.sec));
    const pl=Object.values(creates).find(p=>p.id===id);if(pl){if(kg>0)pl.stat.w++;if(reps>0)pl.stat.r++;if(km>0)pl.stat.d++;if(sec>0)pl.stat.s++}
    const st=norm(g(ci.type));const t=st.startsWith('warm')?'w':st.startsWith('drop')?'d':st.startsWith('fail')?'f':'n';
    const ssid=g(ci.ss);const last=w.exercises[w.exercises.length-1];
    let E=last&&last.exId===id&&last._name===exName?last:null;
    if(!E){E={exId:id,_name:exName,ss:ssid?'h'+w.id+ssid:null,rest:S.settings.rest,note:g(ci.note),sets:[]};w.exercises.push(E)}
    const rpe=num(g(ci.rpe));E.sets.push({t,_kg:kg,_reps:reps,_km:km,_sec:sec,_rir:rpe>0?Math.max(0,Math.min(3,Math.round(10-rpe))):null})}
  for(const p of Object.values(creates)){const s=p.stat;p.type=s.d>0?'c':(s.s>0&&!s.r)?'t':(s.w>0?'w':(s.r>0?'b':'w'))}
  const typeOf=id=>{const p=Object.values(creates).find(x=>x.id===id);return p?p.type:ex(id).type};
  const list=[...W.values()].filter(w=>w.exercises.length);
  for(const w of list){for(const E of w.exercises){const T=typeOf(E.exId);E.sets=E.sets.map(x=>{const a=T==='c'?(x._km||0):(x._kg||0);const b=T==='c'?((x._sec||0)/60):T==='t'?(x._sec||0):(x._reps||0);const o={t:x.t,a:Math.round(a*100)/100,b:Math.round(b*100)/100};if(x._rir!=null)o.rir=x._rir;return o}).filter(x=>x.a>0||x.b>0);delete E._name}
    w.exercises=w.exercises.filter(E=>E.sets.length);ssClean(w)}
  const fresh=list.filter(w=>w.exercises.length&&!S.history.some(h=>Math.abs(h.start-w.start)<90e3&&h.name===w.name));
  const used=new Set(fresh.flatMap(w=>w.exercises.map(e=>e.exId)));
  for(const w of fresh){delete w.hevy;w.imp=src}
  return{src,workouts:fresh,dupes:list.length-fresh.length,creates:Object.values(creates).filter(p=>used.has(p.id)),matched:[...used].filter(id=>EXI[id]).length,used:used.size}}
function hevyImport(txt){let r;try{r=analyzeHevy(txt)}catch(e){return openDlg({title:'Import impossible',html:`<p class="dtext">${esc(e.message||'Fichier illisible.')}</p>`,buttons:[{label:'OK',kind:'primary'}]})}
  if(!r.workouts.length)return openDlg({title:'Rien de nouveau',html:`<p class="dtext">${r.dupes?`Les ${r.dupes} séances de ce fichier sont déjà dans ton historique.`:'Aucune séance trouvée dans ce fichier.'}</p>`,buttons:[{label:'OK',kind:'primary'}]});
  const W=r.workouts.slice().sort((a,b)=>a.start-b.start);const nSets=W.reduce((a,w)=>a+w.exercises.reduce((b,e)=>b+e.sets.length,0),0);
  openDlg({title:'Importer depuis '+r.src,html:`<div class="sum"><div><span class="k">Séances</span><span class="v">${W.length}</span></div><div><span class="k">Séries</span><span class="v">${nSets.toLocaleString(LOC)}</span></div><div><span class="k">Exercices</span><span class="v">${r.used}</span></div></div>
    <p class="dtext">Du ${fmtShort(W[0].start)} ${new Date(W[0].start).getFullYear()} au ${fmtShort(W[W.length-1].start)} ${new Date(W[W.length-1].start).getFullYear()}.${r.dupes?` ${r.dupes} séance${r.dupes>1?'s':''} déjà présente${r.dupes>1?'s':''} ser${r.dupes>1?'ont':'a'} ignorée${r.dupes>1?'s':''}.`:''}</p>
    <p class="dtext">${r.matched} exercice${r.matched>1?'s':''} reconnu${r.matched>1?'s':''} dans l'annuaire${r.creates.length?`, ${r.creates.length} ajouté${r.creates.length>1?'s':''} comme exercice${r.creates.length>1?'s':''} perso : ${esc(r.creates.map(c=>c.name).join(', '))}.`:'.'}</p>`,
  buttons:[{label:`Importer ${W.length} séance${W.length>1?'s':''}`,kind:'primary',fn:()=>{
      for(const c of r.creates)S.custom.push({id:c.id,name:c.name,muscle:c.muscle,equip:c.equip,type:c.type});rebuildIndex();
      S.history.push(...W);S.history.sort((a,b)=>b.start-a.start);save();ui.tab='historique';ui.calMonth=null;renderAll();flash(`${W.length} séances importées`)}},{label:'Annuler',kind:'soft'}]})}

/* ================= Échauffement & disques ================= */
function workWeight(E){for(let i=0;i<E.sets.length;i++){const s=E.sets[i];if(s.t==='w')continue;const v=num(s.a);if(v>0)return v;const g=ui.edMode==='workout'?suggestFor(E,i):null;if(g&&g.a)return g.a;const t=num(s.ta);if(t>0)return t}return 0}
const r25=v=>Math.max(0,Math.round(v/2.5)*2.5);
function addWarmup(E){const X=ex(E.exId);const w=workWeight(E);if(!(w>0))return openDlg({title:'Charge de travail inconnue',html:'<p class="dtext">Indique d\'abord le poids de ta première série, puis relance l\'échauffement.</p>',buttons:[{label:'OK',kind:'primary'}]});
  const bar=['Barre','Smith'].includes(X.equip)?20:X.equip==='Barre EZ'?10:0;const W=ui.edMode==='workout';
  const plan=[[.5,10],[.7,5],[.85,3]].map(([p,r])=>({a:Math.max(bar,r25(w*p)),b:r})).filter((x,i,a)=>x.a<w&&(i===0||x.a!==a[i-1].a));
  E.sets=E.sets.filter(s=>!(s.t==='w'&&!s.done&&s.a===''&&s.b===''));
  const ws=plan.map(x=>W?{t:'w',a:'',b:'',done:false,ta:fmt(x.a),tb:String(x.b)}:{t:'w',a:fmt(x.a),b:String(x.b)});
  E.sets.unshift(...ws);save();renderEditor();flash(`${ws.length} séries d'échauffement ajoutées`)}
const PLATES=[25,20,15,10,5,2.5,1.25];const PCOL={25:'var(--fail)',20:'var(--drop)',15:'var(--warm)',10:'var(--done-ink)',5:'var(--fg)',2.5:'var(--muted)',1.25:'var(--muted)'};
function platesFor(total,bar){let side=(total-bar)/2;const out=[];if(side<0)return null;for(const p of PLATES){while(side>=p-1e-9){out.push(p);side-=p}}return{out,rest:Math.round(side*2*100)/100}}
function plateHTML(total,bar){const r=platesFor(total,bar);if(!(total>0))return'<p class="dtext">Entre un poids.</p>';if(!r)return`<p class="derr">Le poids est inférieur à la barre (${fmt(bar)} kg).</p>`;
  const H={25:72,20:66,15:58,10:50,5:40,2.5:32,1.25:26};
  return`<div class="pl-vis" aria-hidden="true"><span class="pl-bar"></span>${r.out.map(p=>`<span class="pl" style="height:${H[p]}px;background:${PCOL[p]}"></span>`).join('')}<span class="pl-end"></span></div>
  <p class="pl-txt"><b>De chaque côté :</b> ${r.out.length?Object.entries(r.out.reduce((m,p)=>(m[p]=(m[p]||0)+1,m),{})).sort((a,b)=>b[0]-a[0]).map(([p,n])=>`${n} × ${fmt(p)} kg`).join(' + '):'rien, la barre seule'}</p>${r.rest?`<p class="dtext">Il manque ${fmt(r.rest)} kg pour tomber juste avec ces disques.</p>`:''}`}
function plateDlg(w,bar){openDlg({title:'Calculateur de disques',html:`<div class="pl-in"><label class="fld"><span>Poids total (kg)</span><input id="pl-w" type="text" inputmode="decimal" value="${w?fmt(w):''}" placeholder="ex. 87,5"></label><label class="fld"><span>Barre</span><select id="pl-b">${[[20,'Olympique 20 kg'],[15,'Femme 15 kg'],[10,'EZ / courte 10 kg'],[0,'Smith / sans barre']].map(([v,l])=>`<option value="${v}" ${v===bar?'selected':''}>${l}</option>`).join('')}</select></label></div><div id="pl-out">${plateHTML(w,bar)}</div>`,buttons:[{label:'Fermer',kind:'primary'}]})}
document.addEventListener('input',e=>{if(e.target.id==='pl-w'||e.target.id==='pl-b'){const o=$('#pl-out');if(o)o.innerHTML=plateHTML(num($('#pl-w').value),+$('#pl-b').value)}});
document.addEventListener('change',e=>{if(e.target.id==='pl-b'){const o=$('#pl-out');if(o)o.innerHTML=plateHTML(num($('#pl-w').value),+$('#pl-b').value)}});

/* ================= Séries par muscle ================= */
const MAIN_M=['Pectoraux','Dos','Épaules','Biceps','Triceps','Quadriceps','Ischios','Fessiers','Mollets','Abdos','Trapèzes','Avant-bras','Lombaires','Adducteurs'];
function muscleWeek(off){const end=Date.now()-off*7*864e5,start=end-7*864e5;const m={};for(const k of MAIN_M)m[k]=0;
  for(const w of S.history){if(w.start<start||w.start>=end)continue;for(const e of w.exercises){const X=ex(e.exId);if(!(X.muscle in m))continue;m[X.muscle]+=e.sets.filter(s=>s.t!=='w').length}}return m}
function muscleHTML(){const off=ui.mOff||0;const m=muscleWeek(off);const L=MAIN_M.map(k=>[k,m[k]]).sort((a,b)=>b[1]-a[1]);const mx=Math.max(20,...L.map(x=>x[1]));
  const zone=v=>v===0?['z0','aucune']:v<6?['z1','faible']:v<=20?['z2','bon']:['z3','élevé'];
  return`<section class="card msc"><div class="cal-h"><button class="icon-btn" data-act="m-nav:1" aria-label="Semaine précédente">${icon('chev-left')}</button><div class="cal-t"><b>Séries par muscle</b><span class="s">${off?`du ${fmtShort(Date.now()-(off+1)*7*864e5)} au ${fmtShort(Date.now()-off*7*864e5-864e5)}`:'7 derniers jours'}</span></div><button class="icon-btn" data-act="m-nav:-1" ${off?'':'disabled'} aria-label="Semaine suivante">${icon('chev-right')}</button></div>
  <div class="mbars">${L.map(([k,v])=>{const z=zone(v);return`<div class="mrow ${z[0]}"><span class="mn">${k}</span><span class="mt"><span class="mf" style="width:${Math.max(v?3:0,v/mx*100)}%"></span><span class="mband" style="left:${10/mx*100}%;width:${10/mx*100}%"></span></span><b class="num">${v}</b></div>`}).join('')}</div>
  <p class="mleg"><span class="lg z1"></span>moins de 6 <span class="lg z2"></span>6 à 20 <span class="lg z3"></span>plus de 20 · zone grisée : 10 à 20 séries, la fourchette souvent conseillée pour progresser.</p></section>`}

/* ================= Mensurations ================= */
const MEAS=['Bras','Avant-bras','Poitrine','Épaules','Taille','Hanches','Cuisse','Mollet','Cou'];
function measDlg(kind){const d=new Date();const iso=`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
  openDlg({title:'Nouvelle mesure',html:`<label class="fld"><span>Zone</span><select id="ms-k">${MEAS.map(k=>`<option ${k===kind?'selected':''}>${k}</option>`).join('')}</select></label><div class="fld-row"><label class="fld"><span>Tour (cm)</span><input id="ms-v" type="text" inputmode="decimal" autofocus placeholder="ex. 38,5"></label><label class="fld"><span>Date</span><input id="ms-d" type="date" value="${iso}" max="${iso}"></label></div><p class="derr" id="ms-err" hidden></p>`,
  buttons:[{label:'Enregistrer',kind:'primary',fn:()=>{const v=num($('#ms-v').value);if(!(v>5&&v<300)){const e=$('#ms-err');e.textContent='Indique une mesure entre 5 et 300 cm.';e.hidden=false;return false}
    const[y,m,dd]=($('#ms-d').value||iso).split('-').map(Number);S.measures=S.measures||[];S.measures.push({id:uid(),k:$('#ms-k').value,t:new Date(y,m-1,dd,12).getTime(),v});save();renderMain();renderDetail();flash('Mesure enregistrée')}},{label:'Annuler',kind:'soft'}]})}
function measLast(){const out={};for(const x of (S.measures||[]).slice().sort((a,b)=>a.t-b.t)){(out[x.k]=out[x.k]||[]).push(x)}return out}
function measCardHTML(){const M=measLast();const ks=MEAS.filter(k=>M[k]);
  return`<section class="card bodyc"><div class="bc-top"><div class="mini"><span class="k">Mensurations</span>${ks.length?'':'<span class="s">Tour de bras, taille, cuisse…</span>'}</div><button class="btn btn-soft sm" data-act="meas-add">${icon('plus')}Mesure</button></div>
  ${ks.length?`<div class="mgrid">${ks.map(k=>{const L=M[k],l=L[L.length-1],f=L[0],d=l.v-f.v;return`<button class="mcell" data-act="meas-open:${k}"><span class="k">${k}</span><span class="v">${fmt(l.v)} cm</span><span class="s ${d>0?'pos':d<0?'neg':''}">${L.length>1?`${d>0?'+':d<0?'−':''}${fmt(Math.abs(d))} cm`:'1re mesure'}</span></button>`}).join('')}</div>`:''}</section>`}
function measDetailHTML(k){const L=(measLast()[k]||[]);
  return`<div class="sheet-head"><button class="btn-ghost" data-act="d-close">${icon('chev-down')}Fermer</button><div class="sh-title">${esc(k)}</div><button class="btn-ghost" data-act="meas-add:${k}">${icon('plus')}Mesure</button></div>
  <div class="sheet-body"><div class="wrapx dwrap"><section class="card dsec"><span class="k">Évolution (cm)</span>${chartSVG(L.map(x=>({t:x.t,v:x.v})),'cm')}</section>
  <section class="dsec"><h2>Mesures</h2>${L.slice().reverse().map(x=>`<div class="bw-row"><span>${esc(cap(fmtDay(x.t)))}</span><b class="num">${fmt(x.v)} cm</b><button class="icon-btn" data-act="meas-del:${x.id}" aria-label="Supprimer la mesure">${icon('x')}</button></div>`).join('')||'<p class="dtext">Aucune mesure.</p>'}</section></div></div>`}

/* ================= Image à partager ================= */
function shareImage(w){openSheet('Partager ta séance',[{label:'Story Instagram (vertical)',fn:()=>shareImageGo(w,'story')},{label:'Publication (carré 4:5)',fn:()=>shareImageGo(w,'post')}])}
async function shareImageGo(w,fmt){try{await document.fonts.ready}catch(e){}
    const cv=document.createElement('canvas');cv.width=1080;cv.height=1350;const x=trCtx(cv.getContext('2d'));
  if(fmt!=='story'){x.fillStyle='#0E1012';x.fillRect(0,0,1080,1350)}
  const red=accentHex('d'),fg='#ECEEF0',mu='#8F98A1',ln='#2A2F35';const D='"Barlow Condensed","Arial Narrow",sans-serif',B='"Figtree",system-ui,sans-serif';
  [[red,150],['#6A97F2',130],['#E5AE22',110],['#55C985',90]].forEach(([c,h],i)=>{x.fillStyle=c;x.beginPath();x.roundRect(80+i*30,80+(150-h)/2,20,h,5);x.fill()});
  x.fillStyle=mu;x.font=`600 30px ${B}`;x.fillText(cap(fmtDay(w.start)).toUpperCase(),220,130);
  x.fillStyle=fg;x.font=`700 76px ${D}`;let title=w.name.toUpperCase();while(x.measureText(title).width>780&&title.length>4)title=title.slice(0,-2);if(title!==w.name.toUpperCase())title+='…';x.fillText(title,220,205);
  const st=[['DURÉE',fmtDurLong(w.end-w.start)],['VOLUME',fmtVol(wVolume(w))],['SÉRIES',String(wSets(w))],['CALORIES','≈ '+Math.round(kcalFor(w))]];
  st.forEach(([k,v],i)=>{const X0=80+i*232;x.fillStyle='#171A1E';x.beginPath();x.roundRect(X0,290,216,150,24);x.fill();x.fillStyle=mu;x.font=`600 24px ${B}`;x.fillText(k,X0+24,345);x.fillStyle=fg;let fs=54;x.font=`700 ${fs}px ${D}`;while(x.measureText(v).width>176&&fs>30){fs-=2;x.font=`700 ${fs}px ${D}`}x.fillText(v,X0+24,415)});
  let y=520;const exs=w.exercises.slice(0,8);x.font=`700 34px ${D}`;x.fillStyle=red;x.fillText('EXERCICES',80,y);y+=20;
  for(const e of exs){const X=ex(e.exId);const work=e.sets.filter(s=>s.t!=='w');let best=work[0];for(const s of work)if((+s.a||0)*(+s.b||1)>(+best.a||0)*(+best.b||1))best=s;
    y+=62;x.strokeStyle=ln;x.lineWidth=2;x.beginPath();x.moveTo(80,y-44);x.lineTo(1000,y-44);x.stroke();
    x.fillStyle=fg;x.font=`600 34px ${B}`;let n=X.name;while(x.measureText(n).width>600&&n.length>4)n=n.slice(0,-2);if(n!==X.name)n+='…';x.fillText(n,80,y);
    x.fillStyle=mu;x.font=`500 30px ${B}`;const r=`${work.length} × ${best?setStr(best,X.type):''}`;x.textAlign='right';x.fillText(r,1000,y);x.textAlign='left'}
  if(w.exercises.length>8){y+=56;x.fillStyle=mu;x.font=`500 28px ${B}`;x.fillText(`+ ${w.exercises.length-8} autres exercices`,80,y)}
  if(w.prs&&w.prs.length){y=Math.min(y+90,1180);x.fillStyle=accentHex('sd');x.beginPath();x.roundRect(80,y-50,920,80,20);x.fill();x.fillStyle=red;x.font=`700 38px ${D}`;x.fillText(`🏆 ${w.prs.length} RECORD${w.prs.length>1?'S':''} BATTU${w.prs.length>1?'S':''}`,110,y+5)}
  let out;
  if(fmt==='story'){const ch=Math.min(1350,y+80);out=document.createElement('canvas');out.width=1080;out.height=1920;const o=trCtx(out.getContext('2d'));
    const g=o.createRadialGradient(540,0,80,540,300,1500);g.addColorStop(0,'#262B33');g.addColorStop(.55,'#0E1012');g.addColorStop(1,'#0E1012');o.fillStyle=g;o.fillRect(0,0,1080,1920);
    const top=Math.max(170,Math.round((1920-ch-260)/2));o.drawImage(cv,0,0,1080,ch,0,top,1080,ch);
    try{const L=await new Promise((ok,ko)=>{const im=new Image();im.onload=()=>ok(im);im.onerror=ko;im.src='media/logo.svg'});o.drawImage(L,80,1920-230,110,110)}catch(e){}
    o.fillStyle=fg;o.font=`800 54px ${D}`;o.fillText('CARNET DE FONTE',214,1920-158);o.fillStyle=mu;o.font=`500 28px ${B}`;o.fillText('Carnet de muscu gratuit · sans pub',214,1920-116)}
  else{const Hf=Math.min(1350,Math.max(1080,y+170));out=document.createElement('canvas');out.width=1080;out.height=Hf;const o=trCtx(out.getContext('2d'));o.drawImage(cv,0,0);
    o.fillStyle=mu;o.font=`600 26px ${B}`;o.fillText('CARNET DE FONTE',80,Hf-60)}
  const blob=await new Promise(r=>out.toBlob(r,'image/png'));const url=URL.createObjectURL(blob);
  if(NATIVE&&CP.Filesystem&&CP.Share){try{const b64=await new Promise(ok=>{const fr=new FileReader();fr.onload=()=>ok(String(fr.result).split(',')[1]);fr.readAsDataURL(blob)});
    const f=await CP.Filesystem.writeFile({path:'seance-carnet-de-fonte.png',data:b64,directory:'CACHE'});await CP.Share.share({title:'Ma séance',files:[f.uri],dialogTitle:'Partager ta séance'});return}catch(e){if(/cancel/i.test(String(e&&e.message)))return}}
  try{const f=new File([blob],'seance.png',{type:'image/png'});if(navigator.canShare&&navigator.canShare({files:[f]})){await navigator.share({files:[f]});return}}catch(e){if(e&&e.name==='AbortError')return}
  openDlg({title:'Ta séance en image',html:`<img src="${url}" alt="Résumé de la séance" class="shimg"><p class="dtext">Appuie longuement sur l'image pour l'enregistrer ou la partager.</p>`,buttons:[{label:'Fermer',kind:'primary'}]})}

/* ================= Rappel de sauvegarde ================= */
function backupDue(){const st=S.settings;if(fbWanted()&&st.fbUid&&st.lastSync&&Date.now()-st.lastSync<7*864e5)return false;if(S.history.length<3)return false;const now=Date.now();if(st.backupSnooze&&now<st.backupSnooze)return false;return!st.lastExport||now-st.lastExport>14*864e5}

/* ================= Supersets ================= */
const SSC=['var(--drop)','var(--warm)','var(--done-ink)','var(--accent)'];
function ssLetters(list){const m={};let n=0;list.forEach((e,i)=>{if(e.ss&&!(e.ss in m)){const cnt=list.filter(x=>x.ss===e.ss).length;if(cnt>1)m[e.ss]=n++}});return m}
function ssClean(T){const c={};T.exercises.forEach(e=>{if(e.ss)c[e.ss]=(c[e.ss]||0)+1});T.exercises.forEach((e,i)=>{if(e.ss&&(c[e.ss]<2))e.ss=null});
  /* keep groups contiguous */T.exercises.forEach((e,i)=>{if(!e.ss)return;const first=T.exercises.findIndex(x=>x.ss===e.ss);for(let k=first;k<i;k++)if(T.exercises[k].ss!==e.ss){e.ss=null;break}});
  const c2={};T.exercises.forEach(e=>{if(e.ss)c2[e.ss]=(c2[e.ss]||0)+1});T.exercises.forEach(e=>{if(e.ss&&c2[e.ss]<2)e.ss=null})}
function ssChip(e,letters){if(!e.ss||!(e.ss in letters))return'';const k=letters[e.ss];return`<span class="sschip" style="--ssc:${SSC[k%4]}">Superset ${String.fromCharCode(65+k)}</span>`}

/* ================= Objectifs ================= */
const GOAL_UNIT={w:'kg',b:'reps',t:'s',c:'km'};
const GOAL_LABEL={w:'Poids à soulever (kg)',b:'Répétitions en une série',t:'Durée tenue (secondes)',c:'Distance en une séance (km)'};
function bestFor(id){const X=ex(id);const sets=S.history.flatMap(w=>w.exercises.filter(e=>e.exId===id).flatMap(e=>e.sets)).filter(s=>s.t!=='w');
  if(X.type==='w')return maxA(sets);if(X.type==='c')return Math.max(0,...sets.map(s=>+s.a||0));return Math.max(0,...sets.map(s=>+s.b||0))}
function goalVal(type,v){return type==='t'?fmtSec(v):fmt(v)+' '+GOAL_UNIT[type]}
function goalBar(id){const g=S.goals[id];if(!g)return'';const X=ex(id),b=bestFor(id),p=Math.max(0,Math.min(1,b/g.v)),done=b>=g.v;
  return`<div class="goal ${done?'ok':''}"><div class="g-top"><span>${done?icon('trophy')+'Objectif atteint':'Objectif'}</span><b class="num">${b?goalVal(X.type,b):'—'} / ${goalVal(X.type,g.v)}</b></div><div class="g-track"><div class="g-fill" style="width:${Math.round(p*100)}%"></div></div></div>`}
function goalDlg(id){const X=ex(id),g=S.goals[id],b=bestFor(id);
  openDlg({title:'Objectif',html:`<p class="dtext">${esc(X.name)}${b?` · record actuel : ${goalVal(X.type,b)}`:''}</p><label class="fld"><span>${GOAL_LABEL[X.type]}</span><input id="g-v" type="text" inputmode="decimal" autofocus value="${g?fmt(g.v):''}" placeholder="${b?fmt(X.type==='w'?Math.ceil((b*1.1)/2.5)*2.5:Math.ceil(b*1.2)):''}"></label><p class="derr" id="g-err" hidden></p>`,
  buttons:[{label:'Enregistrer l\'objectif',kind:'primary',fn:()=>{const v=num($('#g-v').value);if(!(v>0)){const e=$('#g-err');e.textContent='Indique une valeur supérieure à 0.';e.hidden=false;return false}S.goals[id]={v,created:Date.now()};save();renderDetail();renderMain();flash('Objectif enregistré')}},
    ...(g?[{label:'Retirer l\'objectif',kind:'danger',fn:()=>{delete S.goals[id];save();renderDetail();renderMain()}}]:[]),{label:'Annuler',kind:'soft'}]})}

/* ================= Poids du corps ================= */
function bodySorted(){return(S.body||[]).slice().sort((a,b)=>a.t-b.t)}
function bodyDlg(){const last=bodySorted().pop();const d=new Date();const iso=`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
  openDlg({title:'Nouvelle pesée',html:`<div class="fld-row"><label class="fld"><span>Poids (kg)</span><input id="bw-kg" type="text" inputmode="decimal" autofocus placeholder="${last?fmt(last.kg):'ex. 78,5'}"></label><label class="fld"><span>Date</span><input id="bw-d" type="date" value="${iso}" max="${iso}"></label></div><p class="derr" id="bw-err" hidden></p>`,
  buttons:[{label:'Enregistrer',kind:'primary',fn:()=>{const kg=num($('#bw-kg').value);const dv=$('#bw-d').value;if(!(kg>20&&kg<400)){const e=$('#bw-err');e.textContent='Indique un poids entre 20 et 400 kg.';e.hidden=false;return false}
    const [y,m,dd]=(dv||iso).split('-').map(Number);const t=new Date(y,m-1,dd,12).getTime();for(const b of S.body||[])if(new Date(b.t).toDateString()===new Date(t).toDateString())S.removedItems=[...(S.removedItems||[]),'body/'+b.id];S.body=(S.body||[]).filter(b=>monday(b.t)!==monday(t)||new Date(b.t).toDateString()!==new Date(t).toDateString());S.body.push({id:uid(),t,kg});save();renderMain();renderDetail();flash('Pesée enregistrée')}},{label:'Annuler',kind:'soft'}]})}
function bodyCardHTML(){const B=bodySorted();
  if(!B.length)return`<section class="card bodyc"><div class="bc-top"><div class="mini"><span class="k">Poids du corps</span><span class="v">—</span></div><button class="btn btn-soft sm" data-act="body-add">${icon('plus')}Pesée</button></div><p class="dtext" style="font-size:14px">Note ton poids une fois par semaine, le matin à jeun, pour suivre son évolution.</p></section>`;
  const last=B[B.length-1];const ref=B.filter(b=>b.t<=last.t-27*864e5).pop()||B[0];const dlt=last.kg-ref.kg;
  const pts=B.slice(-20).map(b=>({t:b.t,v:b.kg}));
  return`<section class="card bodyc"><div class="bc-top"><button class="mini bc-open" data-act="body-open"><span class="k">Poids du corps</span><span class="v">${fmt(last.kg)} kg</span><span class="s">${ref!==last?`${dlt>0?'+':dlt<0?'−':''}${fmt(Math.abs(dlt))} kg depuis le ${fmtShort(ref.t)}`:'Première pesée le '+fmtShort(last.t)}</span></button><button class="btn btn-soft sm" data-act="body-add">${icon('plus')}Pesée</button></div>${pts.length>1?chartSVG(pts,'poids (kg)'):''}</section>`}
function bodyDetailHTML(){const B=bodySorted();
  return`<div class="sheet-head"><button class="btn-ghost" data-act="d-close">${icon('chev-down')}Fermer</button><div class="sh-title">Poids du corps</div><button class="btn-ghost" data-act="body-add">${icon('plus')}Pesée</button></div>
  <div class="sheet-body"><div class="wrapx dwrap">
    <section class="card dsec"><span class="k">Évolution (kg)</span>${chartSVG(B.map(b=>({t:b.t,v:b.kg})),'poids (kg)')}</section>
    <section class="dsec"><h2>Pesées</h2>${B.length?B.slice().reverse().map(b=>`<div class="bw-row"><span>${esc(cap(fmtDay(b.t)))}</span><b class="num">${fmt(b.kg)} kg</b><button class="icon-btn" data-act="body-del:${b.id}" aria-label="Supprimer la pesée">${icon('x')}</button></div>`).join(''):'<p class="dtext">Aucune pesée pour l\'instant.</p>'}</section>
  </div></div>`}

/* ================= Calendrier ================= */
function calendarHTML(){const H=S.history;const now=new Date();const m0=ui.calMonth?new Date(ui.calMonth):new Date(now.getFullYear(),now.getMonth(),1);
  const y=m0.getFullYear(),mo=m0.getMonth();const first=new Date(y,mo,1),days=new Date(y,mo+1,0).getDate(),lead=(first.getDay()+6)%7;
  const byDay={};for(const w of H){const d=new Date(w.start);if(d.getFullYear()===y&&d.getMonth()===mo)(byDay[d.getDate()]=byDay[d.getDate()]||[]).push(w)}
  const cnt=Object.values(byDay).reduce((a,l)=>a+l.length,0);const today=now.getFullYear()===y&&now.getMonth()===mo?now.getDate():0;
  let cells='';for(let i=0;i<lead;i++)cells+='<span></span>';
  for(let d=1;d<=days;d++){const has=byDay[d];cells+=has?`<button class="cd on ${d===today?'td':''}" data-act="cal-day:${y}-${mo}-${d}" aria-label="${d} : ${has.length} séance${has.length>1?'s':''}">${d}</button>`:`<span class="cd ${d===today?'td':''}">${d}</span>`}
  const isCur=y===now.getFullYear()&&mo===now.getMonth();
  return`<section class="card cal"><div class="cal-h"><button class="icon-btn" data-act="cal-nav:-1" aria-label="Mois précédent">${icon('chev-left')}</button><div class="cal-t"><b>${esc(cap(first.toLocaleDateString(LOC,{month:'long',year:'numeric'})))}</b><span class="s">${cnt} séance${cnt>1?'s':''}</span></div><button class="icon-btn" data-act="cal-nav:1" ${isCur?'disabled':''} aria-label="Mois suivant">${icon('chev-right')}</button></div>
  <div class="cal-g"><span class="cw">L</span><span class="cw">M</span><span class="cw">M</span><span class="cw">J</span><span class="cw">V</span><span class="cw">S</span><span class="cw">D</span>${cells}</div></section>`}
