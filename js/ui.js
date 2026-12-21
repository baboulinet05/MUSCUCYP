'use strict';
/* ================= Rendu principal ================= */
function renderAll(){renderMain();renderEditor();renderPicker(true);renderDetail();renderRestBar();renderDialog()}
let lastTab=null;
function renderMain(){if(ui.tab==='reglages'&&!NATIVE&&!FB&&!fbReady)setTimeout(()=>fbLoad().catch(()=>{}),0);
  const m=$('#main');const st=lastTab===ui.tab?m.scrollTop:0;
  m.innerHTML=ui.tab==='seance'?seanceView():ui.tab==='historique'?histView():ui.tab==='exercices'?exView():setView();
  m.scrollTop=st;
  if(lastTab!==ui.tab){m.classList.remove('tabin');void m.offsetWidth;m.classList.add('tabin')}
  lastTab=ui.tab;
  const tabs=[['seance','dumbbell','Séance'],['historique','clock','Historique'],['exercices','list','Exercices'],['reglages','sliders','Réglages']];
  $('#tabbar').innerHTML=tabs.map(([k,i,l])=>`<button class="tab ${ui.tab===k?'on':''}" data-act="tab:${k}" aria-current="${ui.tab===k?'page':'false'}">${icon(i)}<span>${l}</span></button>`).join('');
  renderResume()}
function renderResume(){const r=$('#resume');
  if(!S.active||(ui.editorOpen&&ui.edMode==='workout')){r.hidden=true;r.innerHTML='';return}
  r.hidden=false;const rest=S.active.rest;
  r.innerHTML=`<button class="resume" data-act="resume"><span class="dot"></span><span class="rn">${esc(S.active.name)} · <span class="num" data-elapsed>${fmtDur(Date.now()-S.active.start)}</span>${rest?` · repos <span class="num" data-restleft>${fmtDur(rest.end-Date.now()+999)}</span>`:''}</span><span class="go">Reprendre</span></button>`}

function platesHTML(){return`<div class="plates" aria-hidden="true"><i style="height:34px;background:var(--fail)"></i><i style="height:30px;background:var(--drop)"></i><i style="height:26px;background:var(--warm)"></i><i style="height:22px;background:var(--done-ink)"></i></div>`}

function homeNext(){
  /* Quand un programme est en cours, c'est lui qui dit la prochaine seance : il sait
     ce qui est deja fait, ce qui a ete reporte et ce qui est en retard. La semaine
     type ne sert que s'il n'y a pas de programme. */
  const P=pgActif();
  if(P){const n=pgProchaine(P);
    if(n&&n.routine)return{routine:n.routine,day:cap(fmtDay(new Date(n.quand))),retard:!!n.enRetard,recup:!!n.recup};
    if(n===null)return null}
  const now=new Date(),today=dow(now);
  for(let offset=0;offset<=7;offset++){
    const id=(S.plan||{})[(today+offset)%7],routine=S.routines.find(r=>r.id===id);
    if(!routine||(!offset&&doneOn(now).length))continue;
    const date=new Date(now);date.setDate(now.getDate()+offset);
    return {routine,day:cap(fmtDay(date))}
  }
  return null
}
function homeHero(){
  const next=homeNext(),active=S.active;
  return `<section class="home-hero" aria-labelledby="home-next"><p class="eyebrow">${active?TR("En cours"):TR("Prochaine séance")}</p>
    <h2 id="home-next">${esc(active?.name||next?.routine.name||TR("À toi de jouer"))}</h2>
    ${next&&!active?`<p>${esc(next.day)} · ${next.routine.exercises.length} ${TR("exercices")}${next.retard?` · <b>${TR("en retard")}</b>`:""}${next.recup?` · ${TR("récupération")}`:""}</p>`:""}
    <div class="btnrow"><button class="btn btn-primary" data-act="${active?"resume":next?"start-routine:"+esc(next.routine.id):"start-empty"}">${icon("play")}${active?"Reprendre":next?"Démarrer":"Démarrer une séance vide"}</button>
    <button class="btn btn-soft" data-act="plan-open">${icon("cal")}Planning</button></div></section>`
}
/* Accueil personnalisable : ordre des blocs, blocs masquables et deux indicateurs au choix.
   Les réglages par défaut reproduisent l'accueil d'origine ; rien n'est caché tant qu'on ne touche à rien. */
const HOME_BLOCKS=[['stats','Statistiques de la semaine',1],['plan','Prochaine séance et planning',0],['tools','Échauffement et générateur',1],['recup','Récupération musculaire',1],['routines','Routines',0],['neglect','Muscles à ne pas oublier',1],['goals','Objectifs',1],['body','Corps et mesures',1]];
const HOME_KPIS={sem:'Séances de la semaine',vol:'Volume de la semaine',mois:'Séances du mois',temps:'Temps de la semaine'};
function homeOrder(){const known=HOME_BLOCKS.map(b=>b[0]),o=(S.settings.homeOrder||[]).filter(k=>known.includes(k));return[...new Set([...o,...known.filter(k=>!o.includes(k))])]}
function homeHidden(k){const b=HOME_BLOCKS.find(x=>x[0]===k);return!!(b&&b[2]&&(S.settings.homeHide||[]).includes(k))}
function homeKpis(){const k=(S.settings.kpis||[]).filter(x=>x in HOME_KPIS);return[k[0]||'sem',k[1]||'vol']}
function homeKpi(k,thisWeek){
  if(k==='sem')return`<div class="mini"><span class="k">Cette semaine</span><span class="v">${S.settings.weekGoal?`${thisWeek.length} / ${S.settings.weekGoal} séances`:`${thisWeek.length} séance${thisWeek.length>1?'s':''}`}</span>${S.settings.weekGoal?`<span class="wkbar" aria-hidden="true">${Array.from({length:S.settings.weekGoal},(_,i)=>`<i class="${i<thisWeek.length?'on':''}"></i>`).join('')}</span>`:''}</div>`;
  if(k==='vol')return`<div class="mini"><span class="k">Volume semaine</span><span class="v">${fmtVol(thisWeek.reduce((a,w)=>a+wVolume(w),0))}</span></div>`;
  if(k==='mois'){const n=S.history.filter(w=>w.start>=mStart(mKey(Date.now()))).length;return`<div class="mini"><span class="k">Séances du mois</span><span class="v">${n}</span></div>`}
  const min=Math.round(thisWeek.reduce((a,w)=>a+Math.max(0,(w.end||w.start)-w.start),0)/6e4);
  return`<div class="mini"><span class="k">Temps de la semaine</span><span class="v">${min>=60?Math.floor(min/60)+' h '+String(min%60).padStart(2,'0'):min+' min'}</span></div>`}
function seanceView(){
  const wk=monday(Date.now());const thisWeek=S.history.filter(w=>w.start>=wk);
  const R=S.routines;
  const B={
    stats:()=>S.history.length?`<div class="today-line">${homeKpis().map(k=>homeKpi(k,thisWeek)).join('')}</div>`:'',
    plan:()=>`${!S.active&&homeNext()?`<button class="btn btn-soft block" data-act="start-empty">${icon('plus')}Démarrer une séance vide</button>`:''}${planCardHTML()||nextHTML()}`,
    tools:()=>`${S.active?'':`<div class="btnrow two"><button class="btn btn-soft" data-act="wu-start">${icon('flame')}Échauffement</button><button class="btn btn-soft" data-act="gen-open">${icon('zap')}Générer</button></div>`}
  ${deloadCardHTML()}`,
    recup:()=>`${recCardHTML()}`,
    routines:()=>`  <div class="sec-head"><h2>Routines</h2><button class="icon-btn" data-act="new-routine" aria-label="Nouvelle routine" title="Nouvelle routine">${icon('plus')}</button></div>
  <div class="sec-tools"><button class="btn-ghost" data-act="import-routine">${icon('link')}Importer</button><button class="btn-ghost" data-act="plan-open">${icon('cal')}Planning</button><button class="btn-ghost" data-act="programs">${icon('layers')}Programmes</button></div>
  ${R.length?`<div class="rgrid">${R.map(r=>{const n=r.exercises.reduce((a,e)=>a+e.sets.length,0);return`<article class="card rcard">
    <div class="rc-top"><h3>${esc(r.name)}</h3><button class="icon-btn" data-act="routine-menu:${r.id}" aria-label="Options de la routine">${icon('dots')}</button></div>
    <p class="rc-ex">${esc(r.exercises.map(e=>ex(e.exId).name).join(', '))||'Aucun exercice'}</p>
    <div class="rc-meta num">${r.exercises.length} exercice${r.exercises.length>1?'s':''} · ${n} séries</div>
    <button class="btn btn-soft block" data-act="start-routine:${r.id}">${icon('play')}Démarrer</button></article>`}).join('')}</div>`
  :`<div class="empty">${platesHTML()}<b>Pas encore de routine</b>Crée ta première routine ou enregistre une séance terminée comme routine.</div>`}`,
    neglect:()=>`${neglectHTML()}`,
    goals:()=>`${Object.keys(S.goals||{}).length?`<div class="sec-head"><h2>Objectifs</h2></div><div class="goals">${Object.keys(S.goals).map(id=>{const X=ex(id);return`<button class="card grow" data-act="ex-open:${id}">${avHTML(X,'sm')}<span class="gr-m"><span class="t">${esc(X.name)}</span>${goalBar(id)}</span></button>`}).join('')}</div>`:''}`,
    body:()=>`  <div class="sec-head"><h2>Corps</h2></div>
  ${bodyCardHTML()}
  ${measCardHTML()}`};
  return`<div class="wrap">
  <header class="vh"><div><p class="eyebrow">${esc(cap(fmtDay(Date.now())))}</p><h1>Séance</h1></div></header>
  ${homeHero()}
  ${S.history.length?'':`<div class="hello"><b>Première séance</b><span>Démarre une séance vide et ajoute tes exercices au fur et à mesure, ou crée une routine pour les retrouver d'un seul coup la prochaine fois.</span></div>`}
  ${syncLate()?`<div class="bkp" data-sync-late="1"><p><b>Sauvegarde en ligne en retard</b>Rien n'est parti sur ton compte Google depuis <b>${syncLate()} jours</b>. ${S.settings.syncErr?esc(S.settings.syncErr)+' ':''}Tes séances ne sont que sur ce téléphone.</p><div class="btnrow"><button class="btn btn-warn sm" data-act="sync-retry">Réessayer</button><button class="btn btn-soft sm" data-act="sync-later">Plus tard</button></div></div>`:''}
  ${backupDue()?`<div class="bkp"><p><b>Sauvegarde tes données</b>${S.settings.lastExport?`Dernier export il y a ${Math.floor((Date.now()-S.settings.lastExport)/864e5)} jours.`:'Tu n\'as encore jamais exporté.'} Tout est stocké sur ce téléphone.</p><div class="btnrow"><button class="btn btn-warn sm" data-act="export">Exporter</button><button class="btn btn-soft sm" data-act="bkp-later">Plus tard</button></div></div>`:''}
  ${homeOrder().filter(k=>!homeHidden(k)).map(k=>B[k]()).join('')}
  ${!storageOK?`<p class="derr">Le stockage du navigateur est bloqué : tes données ne seront pas gardées. Ouvre l'app hors navigation privée.</p>`:''}
  </div>`}

function histView(){
  const H=S.history;
  const head=`<header class="vh"><div><p class="eyebrow">${H.length} séance${H.length>1?'s':''} au total</p><h1>Historique</h1></div>${H.length?`<span class="btnrow" style="flex:none;gap:6px"><button class="btn btn-soft sm" data-act="month:${mKey(Date.now())}">${icon('cal')}Bilan</button><button class="btn btn-soft sm" data-act="records">${icon('trophy')}Records</button></span>`:''}</header>${(()=>{
    /* la rétrospective reste atteignable toute l'année, pas seulement en janvier */
    const an=new Date().getFullYear(),y=yearStats(an).n?an:(yearStats(an-1).n?an-1:0);
    return y?`<button class="btn btn-soft block" data-act="year:${y}" style="margin:0 0 12px">${icon('trophy')}Rétrospective ${y}</button>`:''})()}`;
  if(!H.length)return`<div class="wrap">${head}<div class="empty">${platesHTML()}<b>Aucune séance pour l'instant</b>Termine ta première séance : elle apparaîtra ici avec sa durée, son volume et tes records.</div></div>`;
  const wk=monday(Date.now());const thisWeek=H.filter(w=>w.start>=wk);
  const weeks=[];for(let k=7;k>=0;k--){const d=new Date(wk);d.setDate(d.getDate()-7*k);weeks.push(d.getTime())}
  const counts=weeks.map((s,i)=>{const e=i<7?weeks[i+1]:Infinity;return H.filter(w=>w.start>=s&&w.start<e).length});
  const maxC=Math.max(3,...counts),W=330,Hh=104,top=16,bot=18,step=(W-20)/8,bw=Math.min(26,step-10);
  const bars=counts.map((c,i)=>{const h=c?Math.max(4,c/maxC*(Hh-top-bot)):3;const x=10+i*step+(step-bw)/2,y=Hh-bot-h;const d=new Date(weeks[i]);
    return`<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${bw}" height="${h.toFixed(1)}" rx="4" class="${i===7?'b-on':'b-off'}"/>${c?`<text x="${(x+bw/2).toFixed(1)}" y="${(y-4).toFixed(1)}" text-anchor="middle" class="tv">${c}</text>`:''}<text x="${(x+bw/2).toFixed(1)}" y="${Hh-4}" text-anchor="middle" class="tx">${String(d.getDate()).padStart(2,'0')}/${String(d.getMonth()+1).padStart(2,'0')}</text>`}).join('');
  let html='',cur='';
  for(const w of H){const mk=new Date(w.start).toLocaleDateString(LOC,{month:'long',year:'numeric'});if(mk!==cur){cur=mk;html+=`<div class="month">${esc(mk)}</div>`}
    const exs=[];for(const e of w.exercises){const last=exs[exs.length-1];if(last&&last.id===e.exId)last.n+=e.sets.length;else exs.push({id:e.exId,n:e.sets.length})}
    html+=`<button class="card hcard" data-act="hist-open:${w.id}"><div class="hc-top"><h3>${esc(w.name)}</h3><span class="hc-date">${esc(cap(fmtShort(w.start)))}</span></div>
    <div class="hc-stats num"><span>${icon('clock')}${fmtDurLong(w.end-w.start)}</span><span>${icon('weight')}${fmtVol(wVolume(w))}</span><span>${icon('layers')}${wSets(w)} série${wSets(w)>1?'s':''}</span><span>${icon('flame')}${Math.round(kcalFor(w))} kcal</span>${w.prs&&w.prs.length?`<span class="pr">${icon('trophy')}${w.prs.length} record${w.prs.length>1?'s':''}</span>`:''}</div>
    <ul class="hc-ex">${exs.slice(0,4).map(e=>`<li><b>${e.n} ×</b>${esc(ex(e.id).name)}</li>`).join('')}${exs.length>4?`<li class="muted">+ ${exs.length-4} autre${exs.length>5?'s':''}</li>`:''}</ul></button>`}
  return`<div class="wrap">${head}
  <section class="card wk"><div class="wk-stats"><div class="mini"><span class="k">Cette semaine</span><span class="v">${thisWeek.length} séance${thisWeek.length>1?'s':''}</span></div><div class="mini"><span class="k">Volume</span><span class="v">${fmtVol(thisWeek.reduce((a,w)=>a+wVolume(w),0))}</span></div><div class="mini"><span class="k">Durée</span><span class="v">${thisWeek.length?fmtDurLong(thisWeek.reduce((a,w)=>a+(w.end-w.start),0)):'0 min'}</span></div></div>
  <svg class="chart" viewBox="0 0 ${W} ${Hh}" role="img" aria-label="Séances par semaine sur 8 semaines">${bars}</svg></section>
  ${badgesCardHTML()}
  <button class="card lbcard" data-act="lb-open">${icon('crown')}<span><b>Classement entre potes</b><span class="muted">${lbOn()?((S.friends||[]).length?(S.friends.length+' pote'+(S.friends.length>1?'s':'')):'Ajoute tes potes'):'Compare-toi à tes amis'}</span></span>${icon('chevr')}</button>
  ${statsHTML()}
  ${muscleHTML()}
  ${calendarHTML()}
  ${html}</div>`}

function equipSelect(f,val){return`<select class="sel" data-f="${f}" aria-label="Équipement"><option value="">Tout équipement</option>${EQUIP.map(e=>`<option ${e===val?'selected':''}>${e}</option>`).join('')}</select>`}
function chipsHTML(act,val){return`<div class="chips">${['Tous','Récents','Favoris',...colList().map(c=>'col~'+c.id),...MUSCLES].map(m=>`<button class="chip ${m===val?'on':''}" data-act="${act}:${m}" aria-pressed="${m===val}">${m.startsWith('col~')?esc((colById(m.slice(4))||{}).name||''):m}</button>`).join('')}</div>`}
function avHTML(X,cls){const inf=INFO[X.id];return`<span class="av ${cls||''}">${ABBR[X.muscle]||'•'}${(S.fav||[]).includes(X.id)?'<span class="star" aria-label="favori">★</span>':''}${AANIM(X.id)?`<img src="media/anim-t/${encodeURIComponent(X.id)}.webp" alt="" loading="lazy" decoding="async" onerror="this.remove()">`:inf&&inf.img?`<img ${imgAttr(inf.img,0,true)} alt="" loading="lazy" decoding="async" onerror="this.remove()">`:inf&&inf.rp?`<img src="media/repdb/${inf.rp}-t.webp" alt="" loading="lazy" decoding="async" onerror="this.remove()">`:inf&&inf.oe?`<img src="media/oei/${inf.oe}-t.webp" alt="" loading="lazy" decoding="async" onerror="this.remove()">`:''}</span>`}
function exItem(X,mode,selected,uses){const body=`${avHTML(X)}<span class="xt"><span class="t">${esc(X.name)}</span><span class="s">${esc(X.muscle)} · ${esc(X.equip)}${X.custom?' · perso':''}${uses?` · ${uses}×`:''}</span></span>`;
  if(mode!=='pick')return`<button class="xi" data-act="x-open:${X.id}">${body}${icon('chev-right')}</button>`;
  return`<div class="xi"><button class="xi-main" data-act="p-toggle:${X.id}">${body}<span class="tick ${selected?'on':''}">${selected?icon('check'):''}</span></button><button class="icon-btn" data-act="p-info:${X.id}" aria-label="Voir la fiche de ${esc(X.name)}">${icon('info')}</button></div>`}
function exView(){return`<div class="wrap catalogue"><header class="vh"><div><p class="eyebrow">${allEx().length} exercices</p><h1>Exercices</h1></div><button class="btn btn-soft sm" data-act="x-create">${icon('plus')}Créer</button></header>
  <div class="catalogue-search"><label class="search">${icon('search')}<input id="catalogue-query" type="search" data-f="xq" value="${esc(ui.xq)}" placeholder="Rechercher un exercice" autocomplete="off" aria-label="Rechercher"></label><button class="btn btn-soft" data-act="x-reset">Réinitialiser</button></div>
  ${chipsHTML('x-muscle',ui.xMuscle)}${String(ui.xMuscle).startsWith('col~')&&colById(ui.xMuscle.slice(4))?`<div class="sec-tools"><button class="btn-ghost" data-act="col-ren:${ui.xMuscle.slice(4)}">Renommer</button><button class="btn-ghost" data-act="col-del:${ui.xMuscle.slice(4)}">Supprimer la collection</button></div>`:''}${equipSelect('xequip',ui.xEquip)}<select class="sel" data-f="xanimation" aria-label="Disponibilité d’une animation">${[['','Tous les médias'],['yes','Avec animation 3D'],['no','Sans animation 3D']].map(([value,label])=>`<option value="${value}" ${(ui.xAnimation||'')===value?'selected':''}>${label}</option>`).join('')}</select><div id="xlist">${xlistHTML()}</div></div>`}
function xlistHTML(){const L=filterEx(ui.xq,ui.xMuscle,ui.xEquip).filter(x=>!ui.xAnimation||AANIM(x.id)===(ui.xAnimation==='yes')),U=usesMap();
  if(!L.length)return`<div class="empty"><b>Aucun résultat</b>${ui.xMuscle==='Favoris'?'Touche l\'étoile d\'un exercice pour le retrouver ici.':String(ui.xMuscle).startsWith('col~')?'Ajoute des exercices depuis leur fiche, bouton « Collections ».':ui.xMuscle==='Récents'?'Les exercices que tu fais apparaîtront ici.':'Essaie un autre mot ou crée ton propre exercice.'}<div style="margin-top:12px"><button class="btn btn-soft sm" data-act="x-create">${icon('plus')}Créer « ${esc(ui.xq||'un exercice')} »</button></div></div>`;
  return`<div class="count-line" role="status">${L.length} exercice${L.length>1?'s':''}</div>`+L.map(X=>exItem(X,'browse',false,U[X.id])).join('')}
function renderXList(){const l=$('#xlist');if(l)l.innerHTML=xlistHTML()}

function setView(){
  const standalone=(window.matchMedia&&matchMedia('(display-mode: standalone)').matches)||navigator.standalone;
  const opts=[0,30,45,60,75,90,120,150,180,240,300];
  return`<div class="wrap"><header class="vh"><div><p class="eyebrow">Carnet de fonte</p><h1>Réglages</h1></div></header>
  <section class="card setc"><h3>Objectif hebdomadaire</h3>
    <div class="setrow"><span>Séances par semaine</span><select class="sel" data-f="weekgoal">${[0,1,2,3,4,5,6,7].map(o=>`<option value="${o}" ${(S.settings.weekGoal||0)===o?'selected':''}>${o?o+' séance'+(o>1?'s':''):'Aucun'}</option>`).join('')}</select></div></section>
  ${NATIVE?`<section class="card setc"><h3>Rappels</h3>
    <div class="setrow"><span>Me rappeler les jours de séance</span><button class="toggle ${(S.settings.remind||{}).on?'on':''}" data-act="toggle-remind" role="switch" aria-checked="${!!(S.settings.remind||{}).on}" aria-label="Rappels d'entraînement"></button></div>
    ${(S.settings.remind||{}).on?`<div class="setrow"><span>Heure du rappel</span><input type="time" class="sel" data-f="remindat" value="${esc((S.settings.remind||{}).at||'18:00')}"></div>`:''}
    <p class="dtext" style="font-size:13px">${Object.keys(S.plan||{}).length?'Une notification les jours prévus dans ton planning (onglet Séance → Planning).':'Remplis d\'abord ton planning de la semaine (onglet Séance → Planning) : les rappels suivent les jours prévus.'}</p></section>`:''}
  <section class="card setc"><h3>Progression</h3>
    <div class="setrow"><span>Suggérer la charge suivante</span><button class="toggle ${S.settings.suggest?'on':''}" data-act="toggle-suggest" role="switch" aria-checked="${!!S.settings.suggest}" aria-label="Suggérer la charge suivante"></button></div>
    <div class="setrow"><span>Fourchette de répétitions</span><span class="btnrow" style="flex:none;gap:6px"><select class="sel" data-f="replo" aria-label="Minimum">${[3,4,5,6,8,10,12,15].map(o=>`<option ${S.settings.repLo===o?'selected':''}>${o}</option>`).join('')}</select><select class="sel" data-f="rephi" aria-label="Maximum">${[5,6,8,10,12,15,20].map(o=>`<option ${S.settings.repHi===o?'selected':''}>${o}</option>`).join('')}</select></span></div>
    <p class="dtext" style="font-size:13px">Quand tu atteins le haut de la fourchette sur une série, l'app propose +2,5 kg (+2 kg aux haltères) et repart du bas. Sinon elle vise 1 rep de plus.</p>
    <button class="btn btn-soft" data-act="plates">${icon('weight')}Calculateur de disques</button></section>
  <section class="card setc"><h3>Minuteur de repos</h3>
    <div class="setrow"><span>Repos par défaut</span><select class="sel" data-f="defrest">${opts.map(o=>`<option value="${o}" ${S.settings.rest===o?'selected':''}>${o?fmtRest(o):'Désactivé'}</option>`).join('')}</select></div>
    <div class="setrow"><span>Son à la fin du repos</span><button class="toggle ${S.settings.sound?'on':''}" data-act="toggle-sound" role="switch" aria-checked="${S.settings.sound}" aria-label="Son à la fin du repos"></button></div>
    ${/iPhone|iPad/.test(navigator.userAgent)&&!NATIVE?`<p class="dtext" style="font-size:13px">Sur iPhone, le son et la vibration ne marchent que si l'app est ouverte à l'écran.</p>`:''}</section>
  <section class="card setc"><h3>Apparence</h3>
    <div class="setrow"><span>Langue</span><select class="sel" data-f="lang">${[['auto','Automatique (langue du téléphone)'],['fr','Français'],['en','English']].map(([v,l])=>`<option value="${v}" ${(S.settings.lang||'auto')===v?'selected':''}>${l}</option>`).join('')}</select></div>
    <div class="setrow"><span>Thème</span><select class="sel" data-f="theme">${[['auto','Automatique (selon le téléphone)'],['light','Clair'],['dark','Sombre']].map(([v,l])=>`<option value="${v}" ${(S.settings.theme||'auto')===v?'selected':''}>${l}</option>`).join('')}</select></div></section>
    <div class="setrow"><span>Accueil</span><button class="btn btn-soft sm" data-act="home-edit">Personnaliser</button></div>
  <section class="card setc"><h3>Annuaire d'exercices</h3>
    <div class="setrow"><span>Afficher tout l'annuaire<br><span class="muted" style="font-size:13px">ajoute les exercices sans illustration et les variantes rares (swiss ball, Bosu…)</span></span><button class="toggle ${S.settings.showRare?'on':''}" data-act="toggle-rare" role="switch" aria-checked="${!!S.settings.showRare}" aria-label="Afficher les variantes rares"></button></div>
    ${NATIVE?'':`<div class="setrow"><span>Images hors connexion<br><span class="muted" style="font-size:13px">${S.settings.mediaOffline?'Téléchargées le '+fmtShort(S.settings.mediaOffline):'Chargées au fil de l\'eau (environ 60 Mo pour tout)'}</span></span><button class="btn btn-soft sm" data-act="dl-media" id="dl-lbl">${dlBusy?'Téléchargement…':S.settings.mediaOffline?'Mettre à jour':'Tout télécharger'}</button></div>`}</section>
  ${cloudCardHTML()}
  <section class="card setc"><h3>Sauvegarde</h3>
    <p class="dtext">Tes données restent sur ce téléphone. Exporte-les de temps en temps pour ne rien perdre.</p>
    <button class="btn btn-soft block" data-act="restore">${icon('clock')}Revenir à une version précédente</button>
    <div class="btnrow"><button class="btn btn-primary" data-act="export">Exporter</button><button class="btn btn-soft" data-act="import-file">Importer un fichier</button><button class="btn btn-soft" data-act="import-paste">Coller une sauvegarde</button></div><p class="dtext" style="font-size:13px"><a href="confidentialite.html" target="_blank" rel="noopener">Politique de confidentialité</a></p></section>
  <section class="card setc"><h3>Importer depuis Hevy ou Strong</h3>
    <ol class="steps"><li>Dans <b>Hevy</b> : Profil → Réglages → Exporter et importer des données → Exporter les données.<br>Dans <b>Strong</b> : Profil → ⚙️ → Exporter les données (Export Strong Data).</li><li>Enregistre le fichier CSV dans Fichiers.</li><li>Choisis-le ici : l'appli reconnaît toute seule Hevy ou Strong. Tes séances arrivent dans l'historique, avec la colonne « Précédent » et les records.</li></ol>
    <button class="btn btn-primary" data-act="hevy-file">Choisir le fichier CSV</button></section>
  <section class="card setc" ${NATIVE?'hidden':''}><h3>Installer sur l'iPhone</h3>
    ${standalone?`<p class="okline">${icon('check')}L'app est installée sur ton écran d'accueil.</p>`:`<button class="btn btn-soft" data-act="install-help" style="align-self:flex-start">Afficher le mode d'emploi</button><ol class="steps"><li>Ouvre l'app dans <b>Safari</b>.</li><li>Touche <b>Partager</b>, puis <b>Sur l'écran d'accueil</b>.</li><li>Lance-la depuis l'icône : elle s'ouvre en plein écran et marche hors ligne.</li></ol>`}</section>
  <section class="card setc"><h3>Données</h3>
    <div class="setrow"><span class="muted">Version de l'app</span><b class="num">${APP_VERSION}</b></div>
    ${NATIVE&&CP.FirebaseCrashlytics?`<div class="setrow"><span>Envoyer les rapports de plantage</span><button class="toggle ${S.settings.noCrash?'':'on'}" data-act="toggle-crash" role="switch" aria-checked="${!S.settings.noCrash}" aria-label="Rapports de plantage"></button></div>`:''}
    <div class="setrow"><span class="muted">Séances</span><b class="num">${S.history.length}</b></div>
    <div class="setrow"><span class="muted">Routines</span><b class="num">${S.routines.length}</b></div>
    <div class="setrow"><span class="muted">Exercices perso</span><b class="num">${S.custom.length}</b></div>
    <details class="credits"><summary>Crédits</summary><p class="dtext" style="font-size:13px">Photos : <a href="https://github.com/yuhonas/free-exercise-db" target="_blank" rel="noopener">Free Exercise DB</a> (domaine public).<br>Illustrations : <a href="https://repdb.co" target="_blank" rel="noopener">Exercise data by RepDB (repdb.co)</a>.<br>Illustrations : <a href="https://github.com/hitmanrepo/open-exercise-illustrations" target="_blank" rel="noopener">Open Exercise Illustrations</a> (CC0).<br>Animations : <a href="https://github.com/AbanoubAmir/open-exercise-figures" target="_blank" rel="noopener">Open Exercise Figures</a> (CC0).<br>Noms et étapes d'une partie des exercices : exercises-dataset (MIT).<br>QR codes : qrcode-generator (MIT), © Kazuhiko Arase.</p></details>
    <button class="btn btn-soft block" data-act="onb-redo">Refaire le questionnaire (nouveau programme)</button>
    <button class="btn btn-danger block" data-act="wipe">Tout effacer</button></section>
  </div>`}

/* ================= Éditeur (séance / routine) ================= */
function renderEditor(){const el=$('#ed');const T=ui.editorOpen?edTarget():null;
  if(!T){el.hidden=true;el.innerHTML='';return}
  const b=el.querySelector('.sheet-body');const st=b?b.scrollTop:0;
  el.hidden=false;el.innerHTML=editorHTML(T);
  const nb=el.querySelector('.sheet-body');if(nb)nb.scrollTop=st;
  el.querySelectorAll('.ex-note').forEach(autosize)}
function expressHTML(workout){
  const next=workout.exercises.find(e=>e.sets.some(s=>!s.done));
  const index=next?.sets.findIndex(s=>!s.done);
  return `<div class="sheet-head"><button class="btn-ghost" data-act="ed-min">Réduire</button>
    <div class="ed-clock"><span data-elapsed>${fmtDur(Date.now()-workout.start)}</span></div>
    <button class="btn btn-primary sm" data-act="ed-finish">Terminer</button></div>
    <div class="sheet-body"><div class="wrapx ed-wrap">
    <h2>Mode séance express</h2><p aria-live="polite">${next?esc(ex(next.exId).name)+' · '+TR('Série')+' '+(index+1):TR('Toutes les séries sont validées.')}</p>
    ${next?`<div class="express-card">${exCardHTML(next,true,{},index)}</div>`:''}
    </div></div><div class="express-actions">
    ${next?`<button class="btn btn-primary block" data-act="set-done:${next.uid}:${index}">Valider la série ${index+1}</button>`:''}
    <button class="btn btn-soft block" data-act="express-toggle">Revenir à la séance complète</button></div>`
}
function editorHTML(T){const W=ui.edMode==='workout';
  if(W&&T.express)return expressHTML(T);
  let stats='';if(W){const{v,n}=activeStats();stats=`<div class="ed-stats"><div><span class="k">Volume</span><span class="v" id="st-vol">${fmtVol(v)}</span></div><div><span class="k">Séries</span><span class="v" id="st-sets">${n}</span></div><div><span class="k">Début</span><span class="v">${fmtHour(T.start)}</span></div></div>`}
  return`<div class="sheet-head">
    <button class="btn-ghost" data-act="ed-min">${W?icon('chev-down')+'Réduire':'Annuler'}</button>
    ${W?`<div class="ed-clock">${icon('clock')}<span data-elapsed>${fmtDur(Date.now()-T.start)}</span></div>`:`<div class="sh-title">${ui.draft.id?'Modifier la routine':'Nouvelle routine'}</div>`}
    <button class="btn btn-primary sm" data-act="ed-finish">${W?'Terminer':'Enregistrer'}</button></div>
  <div class="sheet-body"><div class="wrapx ed-wrap">${W&&!T.exercises.some(e=>e.sets.some(s=>s.done))?`<button class="btn btn-soft block" data-act="wu-start">${icon('flame')}Échauffement guidé (5 min)</button>`:''}
    <input class="ed-name" id="ed-name" data-f="ename" value="${esc(T.name)}" placeholder="${W?'Nom de la séance':'Nom de la routine'}" aria-label="Nom">
    ${W&&T.prevNote?`<p class="prevnote">${icon('book')}<span><b>La dernière fois :</b> ${esc(T.prevNote)}</span></p>`:''}
    ${W?`<textarea class="ex-note wnote" data-f="wnote" rows="1" placeholder="Note de séance : forme, sommeil, douleur…">${esc(T.note||'')}</textarea>`:''}
    ${stats}
    ${W&&T.exercises.length?`<button class="btn btn-soft block" data-act="express-toggle">Mode séance express</button>`:''}
    ${T.exercises.length?(()=>{const L=ssLetters(T.exercises);return T.exercises.map(E=>exCardHTML(E,W,L)).join('')})():`<div class="empty">${platesHTML()}<b>${W?'Séance vide':'Routine vide'}</b>Ajoute tes exercices depuis l'annuaire.</div>`}
    <button class="btn btn-soft block" data-act="ed-add-ex">${icon('plus')}Ajouter des exercices</button>
    ${W?`<button class="btn-ghost block danger" data-act="ed-cancel">Abandonner la séance</button>`:''}
  </div></div>`}
function ph(E,i){const s=E.sets[i];if(s.t==='w'&&(s.ta||s.tb))return{a:s.ta||'',b:s.tb||''};const g=suggestFor(E,i);
  return{a:g&&g.a?fmt(g.a):(s.ta||''),b:g&&g.b?fmt(g.b):(s.tb||'')}}
function exCardHTML(E,W,L,onlySet=null){L=L||{};const ssOn=E.ss&&(E.ss in L);
  const X=ex(E.exId),T=TYPES[X.type];let n=0;let upDl=0,upDown=0,upInc=0,upRep=0;
  const rows=E.sets.map((s,i)=>{const lab=s.t==='n'?String(++n):s.t==='w'?'É':s.t==='d'?'D':'F';
    if(onlySet!==null&&i!==onlySet)return '';
    const ia=`<input class="sin" data-f="a" data-u="${E.uid}" data-i="${i}" inputmode="decimal" enterkeyhint="next" autocomplete="off" value="${esc(s.a)}" placeholder="${W?esc(ph(E,i).a):'—'}" aria-label="${T.a} série ${i+1}">`;
    const ib=`<input class="sin" data-f="b" data-u="${E.uid}" data-i="${i}" inputmode="${X.type==='c'?'decimal':'numeric'}" enterkeyhint="done" autocomplete="off" value="${esc(s.b)}" placeholder="${W?esc(ph(E,i).b):'—'}" aria-label="${T.b} série ${i+1}">`;
    const lb=`<button class="slabel ${s.t}" data-act="set-type:${E.uid}:${i}" aria-label="Type de série ${i+1}">${lab}${s.rir!=null&&s.rir!==''?`<i>R${s.rir}</i>`:''}</button>`;
    if(W&&!s.done){const g=suggestFor(E,i);if(g&&g.dl)upDl=1;else if(g&&g.down)upDown=g.up;else if(g&&g.up>0)upInc=g.up;else if(g&&g.rep)upRep=1}
    if(!W)return`<div class="srow r" data-row="${E.uid}-${i}">${lb}${ia}${ib}</div>`;
    const pv=prevMatch(E,i);
    return`<div class="srow ${s.done?'done':''} ${s.done&&s.pr?'pr':''}" data-row="${E.uid}-${i}">${lb}<button class="prev" data-act="prev-copy:${E.uid}:${i}" ${pv?'':'disabled'} aria-label="Reprendre la série précédente">${pv?esc(setStr(pv,X.type)):'—'}</button>${ia}${ib}<button class="chk" data-act="set-done:${E.uid}:${i}" aria-label="Valider la série ${i+1}" aria-pressed="${!!s.done}">${icon('check')}</button></div>`});
  const opts=[0,30,45,60,75,90,120,150,180,240,300];if(!opts.includes(+E.rest))opts.push(+E.rest),opts.sort((a,b)=>a-b);
  return`<section class="excard ${ssOn?'ss':''}" ${ssOn?`style="--ssc:${SSC[L[E.ss]%4]}"`:''}>
    ${ssChip(E,L)}
    <div class="ex-head"><button class="ex-name" data-act="ex-open:${X.id}">${avHTML(X,'sm')}<span><span class="t">${esc(X.name)}</span><span class="s">${esc(X.muscle)} · ${esc(X.equip)}</span></span></button><button class="icon-btn grip" data-drag="${E.uid}" aria-label="Glisser pour déplacer">${icon('grip')}</button><button class="icon-btn" data-act="ex-menu:${E.uid}" aria-label="Options de l'exercice">${icon('dots')}</button></div>
    ${W?`<textarea class="ex-note" data-f="note" data-u="${E.uid}" rows="1" placeholder="${esc(lastExNote(E.exId)?'Dernière fois : '+lastExNote(E.exId):'Ajouter une note')}">${esc(E.note||'')}</textarea>`:''}
    ${W&&S.settings.suggest&&!E.sets.some(x=>x.done)?(p=>p?`<p class="sugg plat">${icon('trend')}Pas de record depuis ${p.n} séances${p.dl?` : essaie une séance allégée à ${fmt(p.dl)} kg puis remonte`:' : change de variante ou de fourchette de reps'}</p>`:'')(plateauFor(E.exId)):''}
    ${W&&upDl?`<p class="sugg">${icon('trend')}Semaine de décharge : charges allégées d'environ 15 %</p>`:''}${W&&S.settings.suggest&&upDown&&!upDl?`<p class="sugg plat">${icon('trend')}Trop dur la dernière fois : on retire ${fmt(-upDown)} kg pour bien remonter</p>`:''}${W&&S.settings.suggest&&!upDl&&!upDown&&(upInc||upRep)&&!(!E.sets.some(x=>x.done)&&plateauFor(E.exId))?`<p class="sugg">${icon('trend')}${upInc?`Tu as atteint ${S.settings.repHi} reps : passe à +${fmt(upInc)} kg`:`Objectif : 1 rep de plus que la dernière fois`}</p>`:''}
    <label class="ex-rest">${icon('timer')}<span>Repos</span><select data-f="rest" data-u="${E.uid}" aria-label="Temps de repos">${opts.map(o=>`<option value="${o}" ${+E.rest===o?'selected':''}>${o?fmtRest(o):'désactivé'}</option>`).join('')}</select></label>
    <div class="sets"><div class="srow shead ${W?'':'r'}"><span>Série</span>${W?'<span>Précédent</span>':''}<span>${T.a}</span><span>${T.b}</span>${W?`<span class="c">${icon('check')}</span>`:''}</div>${rows.join('')}</div>
    ${W&&X.type==='t'&&E.sets.some(z=>!z.done)?`<button class="btn btn-primary block sm" data-act="chrono:${E.uid}">${icon('timer')}Lancer le chrono</button>`:''}
    <button class="btn btn-soft block sm" data-act="set-add:${E.uid}">${icon('plus')}Ajouter une série</button></section>`}
function autosize(t){t.style.height='auto';t.style.height=t.scrollHeight+'px'}
function updateStats(){if(ui.edMode!=='workout'||!S.active)return;const{v,n}=activeStats();const a=$('#st-vol'),b=$('#st-sets');if(a)a.textContent=fmtVol(v);if(b)b.textContent=n}
function validSet(s,type){const a=num(s.a),b=num(s.b);if(s.a!==''&&isNaN(a))return false;if(type==='c')return a>0||b>0;if(!(b>0))return false;if(type==='w')return a>=0;return true}
function toggleDone(u,i){const E=findE(u);if(!E)return;const s=E.sets[i];const X=ex(E.exId);
  if(s.done){s.done=false;save();renderEditor();updateStats();return}
  const p=ph(E,i);if(s.a===''&&p.a!=='')s.a=p.a;if(s.b===''&&p.b!=='')s.b=p.b;
  if(!validSet(s,X.type)){const row=document.querySelector(`[data-row="${u}-${i}"]`);if(row){row.classList.remove('shake');void row.offsetWidth;row.classList.add('shake')}flash(X.type==='w'?'Indique le poids et les répétitions':X.type==='c'?'Indique une distance ou une durée':'Indique les '+TYPES[X.type].b);return}
  s.done=true;vib('tap')
  if(ui.edMode==='workout'){const r=checkRecord(E,i);s.pr=!!r;if(r)setTimeout(()=>celebrate(X,r),120)}
  const T=edTarget();const grp=E.ss?T.exercises.filter(x=>x.ss===E.ss):[];
  if(grp.length>1&&grp[grp.length-1]!==E){/* superset : enchaîner sans repos */}
  else startRest(+E.rest||0);
  save();renderEditor();renderResume();setTimeout(()=>pulseRow(`${u}-${i}`,'ok-pop'),0)}
/* un geste validé doit se voir : la ligne clignote une fois, sans bloquer la suite */
function pulseRow(key,cls){const row=document.querySelector(`[data-row="${key}"]`);
  if(!row)return;row.classList.remove(cls);void row.offsetWidth;row.classList.add(cls);
  setTimeout(()=>row.classList.remove(cls),1600)}
/* après le repos, on montre où reprendre plutôt que de laisser chercher */
function pulseNext(){const T=typeof edTarget==='function'&&edTarget();if(!T||!T.exercises)return;
  for(const E of T.exercises){const i=E.sets.findIndex(s=>!s.done);
    if(i>=0)return pulseRow(`${E.uid}-${i}`,'next-up')}}
function newEx(id){const W=ui.edMode==='workout';const prev=W?prevSets(id):[];
  const base=prev.length?prev.map(p=>({t:p.t||'n'})):[{t:'n'},{t:'n'},{t:'n'}];
  return{uid:uid(),exId:id,rest:S.settings.rest,note:'',sets:base.map(b=>W?{t:b.t,a:'',b:'',done:false,ta:'',tb:''}:{t:b.t,a:'',b:''})}}

function lastExNote(id){for(const w of S.history){const e=w.exercises.find(e=>e.exId===id&&e.note);if(e)return e.note.length>70?e.note.slice(0,68)+'…':e.note;if(w.exercises.some(e=>e.exId===id))return''}return''}
function startFrom(tpl,routineId){
  const pw=S.history.find(w=>(routineId&&w.routineId===routineId)||w.name===tpl.name);
  S.active={id:uid(),name:tpl.name||defaultName(),start:Date.now(),routineId:routineId||null,rest:null,note:'',prevNote:pw&&pw.note||'',
    exercises:(tpl.exercises||[]).map(e=>({uid:uid(),exId:e.exId,ss:e.ss||null,rest:e.rest??S.settings.rest,note:'',
      sets:(e.sets&&e.sets.length?e.sets:[{t:'n'}]).map(s=>({t:s.t||'n',a:'',b:'',done:false,ta:s.a!==''&&s.a!=null&&+s.a?fmt(s.a):'',tb:s.b!==''&&s.b!=null&&+s.b?fmt(s.b):''}))}))};
  ui.edMode='workout';ui.editorOpen=true;ui.detail=[];ui.picker=null;save();renderAll();wake(true);askNotif()}
function ensureNoActive(fn){if(!S.active)return fn();
  openDlg({title:'Séance déjà en cours',html:`<p class="dtext">« ${esc(S.active.name)} » est toujours ouverte.</p>`,buttons:[{label:'Reprendre la séance',kind:'primary',fn:()=>ACTS.resume()},{label:'Abandonner et démarrer',kind:'danger',fn:()=>{S.active=null;fn()}},{label:'Annuler',kind:'soft'}]})}

function finishWorkout(){const A=S.active;if(!A)return;let done=0,filled=0;
  for(const e of A.exercises)for(const s of e.sets){if(s.done)done++;else if(s.a!==''||s.b!=='')filled++}
  if(!done&&!filled)return openDlg({title:'Aucune série validée',html:'<p class="dtext">Valide au moins une série avec le bouton ✓ pour enregistrer ta séance.</p>',buttons:[{label:'Continuer la séance',kind:'primary'},{label:'Abandonner la séance',kind:'danger',fn:discardWorkout}]});
  if(filled)return openDlg({title:'Séries non validées',html:`<p class="dtext">${filled} série${filled>1?'s sont remplies mais pas validées':' est remplie mais pas validée'}.</p>`,buttons:[{label:'Les valider et terminer',kind:'primary',fn:()=>commit(true)},{label:'Les ignorer et terminer',kind:'soft',fn:()=>commit(false)},{label:'Retour à la séance',kind:'soft'}]});
  openDlg({title:'Terminer la séance ?',html:`<p class="dtext">${done} série${done>1?'s':''} validée${done>1?'s':''} en ${fmtDurLong(Date.now()-A.start)}.</p>`,buttons:[{label:'Terminer',kind:'primary',fn:()=>commit(false)},{label:'Retour à la séance',kind:'soft'}]})}
function commit(includeFilled){const A=S.active;
  const rec={id:A.id,name:(A.name||'').trim()||defaultName(),start:A.start,end:Date.now(),routineId:A.routineId,note:(A.note||'').trim(),exercises:[]};
  for(const e of A.exercises){const X=ex(e.exId);const sets=e.sets.filter(s=>s.done||(includeFilled&&(s.a!==''||s.b!=='')&&validSet(s,X.type))).map(s=>{const o={t:s.t,a:num(s.a)||0,b:num(s.b)||0};if(s.rir!=null&&s.rir!=='')o.rir=s.rir;return o});
    if(sets.length)rec.exercises.push({exId:e.exId,ss:e.ss||null,rest:e.rest,note:(e.note||'').trim(),sets})}
  ssClean(rec);
  if(!rec.exercises.length){discardWorkout();flash('Aucune série valide : séance non enregistrée');return}
  rec.goalsHit=Object.keys(S.goals||{}).filter(id=>rec.exercises.some(e=>e.exId===id)&&bestFor(id)<S.goals[id].v);
  rec.prs=computePRs(rec);try{pgAuto(rec.routineId)}catch(e){}S.history.unshift(rec);S.history.sort((a,b)=>b.start-a.start);rec.goalsHit=rec.goalsHit.filter(id=>bestFor(id)>=S.goals[id].v);
  S.active=null;ui.editorOpen=false;ui.picker=null;save();wake(false);ui.tab='historique';renderAll();summaryDlg(rec);checkBadges();restSync();widgetSync();setTimeout(askReview,4000);setTimeout(bkDaily,1500);setTimeout(lbPublish,2000);syncNow()}
function discardWorkout(){S.active=null;ui.editorOpen=false;ui.picker=null;save();wake(false);renderAll();restSync()}
function summaryDlg(rec){const n=rec.prs.length;
  const hasR=rec.routineId&&S.routines.some(r=>r.id===rec.routineId);
  openDlg({title:'Séance enregistrée',html:`<div class="sum"><div><span class="k">Durée</span><span class="v">${fmtDurLong(rec.end-rec.start)}</span></div><div><span class="k">Volume</span><span class="v">${fmtVol(wVolume(rec))}</span></div><div><span class="k">Séries</span><span class="v">${wSets(rec)}</span></div></div>
  <p class="kcal-line">${icon('flame')}${fmtKcal(kcalFor(rec))} <span class="muted">· estimation</span></p>
  ${n?`<div class="prs"><p class="prs-h">${icon('trophy')}${n} record${n>1?'s':''} battu${n>1?'s':''}</p><ul>${rec.prs.map(p=>`<li><span>${esc(ex(p.exId).name)}</span><b>${esc(p.label)} · ${esc(p.value)}</b></li>`).join('')}</ul></div>`:''}
  ${(rec.goalsHit||[]).length?`<div class="prs goalhit"><p class="prs-h">${icon('target')}Objectif atteint !</p><ul>${rec.goalsHit.map(id=>`<li><span>${esc(ex(id).name)}</span><b>${goalVal(ex(id).type,S.goals[id].v)}</b></li>`).join('')}</ul></div>`:''}`,
  buttons:[{label:'Partager en image',kind:'soft',fn:()=>{shareImage(rec);return false}},hasR?{label:'Mettre à jour la routine',kind:'soft',fn:()=>{updateRoutineFrom(rec);flash('Routine mise à jour')}}:{label:'Enregistrer comme routine',kind:'soft',fn:()=>{routineFrom(rec);flash('Routine créée')}},{label:'Fermer',kind:'primary'}]})}
const routineEx=w=>w.exercises.map(e=>({exId:e.exId,ss:e.ss||null,rest:e.rest??S.settings.rest,sets:e.sets.map(s=>({t:s.t,a:s.a||'',b:s.b||''}))}));
function routineFrom(w){S.routines.push({id:uid(),name:w.name,exercises:routineEx(w)});save();renderMain()}
function updateRoutineFrom(w){const r=S.routines.find(r=>r.id===w.routineId);if(r){r.exercises=routineEx(w);save();renderMain()}}
function editRoutine(r){ui.draft={id:r.id,base:JSON.stringify(r),name:r.name,exercises:r.exercises.map(e=>({uid:uid(),exId:e.exId,ss:e.ss||null,rest:e.rest??S.settings.rest,note:'',sets:e.sets.map(s=>({t:s.t||'n',a:s.a===''||s.a==null?'':fmt(s.a),b:s.b===''||s.b==null?'':fmt(s.b)}))}))};ui.edMode='routine';ui.editorOpen=true;renderAll()}
function saveDraft(){const D=ui.draft;if(!D.exercises.length)return openDlg({title:'Routine vide',html:'<p class="dtext">Ajoute au moins un exercice avant d\'enregistrer.</p>',buttons:[{label:'OK',kind:'primary'}]});
  const r={id:D.id||uid(),name:D.name.trim()||'Ma routine',exercises:D.exercises.map(e=>({exId:e.exId,ss:e.ss||null,rest:e.rest,sets:e.sets.map(s=>({t:s.t,a:isNaN(num(s.a))?'':num(s.a),b:isNaN(num(s.b))?'':num(s.b)}))}))};
  let i=S.routines.findIndex(x=>x.id===r.id);
  if(D.id&&D.base&&JSON.stringify(S.routines[i])!==D.base){
    // L'autre appareil a changé ou supprimé la routine pendant l'édition.
    r.id=uid();r.name+=' '+TR('(conflit)');i=-1
  }
  if(i>=0&&S.routines[i].prog)r.prog=S.routines[i].prog;if(i>=0)S.routines[i]=r;else S.routines.push(r);
  ui.draft=null;ui.editorOpen=false;ui.edMode='workout';save();ui.tab='seance';renderAll();flash('Routine enregistrée')}
function closeDraft(){ui.draft=null;ui.editorOpen=false;ui.edMode='workout';renderAll()}

/* ================= Sélecteur d'exercices ================= */
function openPicker(mode,u){ui.picker={mode,uid:u||null,sel:[],q:'',muscle:'Tous',equip:''};renderPicker(true);renderRestBar()}
function renderPicker(full){const el=$('#picker');const P=ui.picker;
  if(!P){el.hidden=true;el.innerHTML='';return}
  if(full||!el.innerHTML){el.hidden=false;
    el.innerHTML=`<div class="sheet-head"><button class="btn-ghost" data-act="p-close">Fermer</button><div class="sh-title">${P.mode==='replace'?'Remplacer':'Ajouter'}</div><button class="btn-ghost" data-act="p-create">${icon('plus')}Créer</button></div>
    <div class="pk-tools wrapx"><label class="search">${icon('search')}<input type="search" id="pq" data-f="pq" value="${esc(P.q)}" placeholder="Rechercher parmi ${allEx().length} exercices" autocomplete="off" aria-label="Rechercher"></label>${chipsHTML('p-muscle',P.muscle)}${equipSelect('pequip',P.equip)}</div>
    <div class="sheet-body"><div class="wrapx" id="plist"></div></div><div id="pfoot"></div>`}
  const L=filterEx(P.q,P.muscle,P.equip),U=usesMap();
  const SG=P.mode==='replace'&&P.from&&!P.q?suggestReplace(P.from):[];
  $('#plist').innerHTML=(SG.length?`<div class="sugg"><p class="sugg-h">${icon('zap')}Suggestions pour remplacer ${esc(ex(P.from).name)}</p>${SG.map(X=>exItem(X,'pick',false,U[X.id])).join('')}</div>`:'')+(L.length?`<div class="count-line">${L.length} exercice${L.length>1?'s':''}${P.sel.length?` · ${P.sel.length} sélectionné${P.sel.length>1?'s':''}`:''}</div>`+L.map(X=>exItem(X,'pick',P.sel.includes(X.id),U[X.id])).join('')
    :`<div class="empty" style="margin-top:16px"><b>Aucun résultat</b>Cet exercice n'est pas dans l'annuaire.<div style="margin-top:12px"><button class="btn btn-soft sm" data-act="p-create">${icon('plus')}Créer « ${esc(P.q||'un exercice')} »</button></div></div>`);
  $('#pfoot').innerHTML=P.mode==='add'?`<div class="pk-foot"><button class="btn btn-primary block" data-act="p-confirm" ${P.sel.length?'':'disabled'}>${P.sel.length?`Ajouter ${P.sel.length} exercice${P.sel.length>1?'s':''}`:'Sélectionne des exercices'}</button></div>`:''}
function replaceWith(id){const E=findE(ui.picker.uid);if(E){E.exId=id;E.sets.forEach(s=>{s.a='';s.b='';if('done'in s){s.done=false;s.ta='';s.tb=''}})}ui.picker=null;save();renderAll()}

/* ================= Fiches détail ================= */
function pushDetail(d){ui.detail.push(d);renderDetail();renderRestBar()}
function renderDetail(){const el=$('#detail');const d=ui.detail[ui.detail.length-1];
  if(!d){el.hidden=true;el.innerHTML='';return}
  if(d.kind==='w'&&!S.history.some(w=>w.id===d.id)){ui.detail.pop();return renderDetail()}
  el.hidden=false;el.innerHTML=d.kind==='ex'?exDetailHTML(d.id):d.kind==='body'?bodyDetailHTML():d.kind==='meas'?measDetailHTML(d.id):d.kind==='records'?recordsHTML():d.kind==='programs'?programsHTML():d.kind==='pg'?pgDetailHTML(d.id):d.kind==='tb'?tbHTML():d.kind==='month'?monthHTML(d.id):d.kind==='year'?yearHTML(d.id):d.kind==='onb'?onbHTML():d.kind==='warm'?warmHTML():d.kind==='rec'?recHTML():d.kind==='plan'?planHTML():d.kind==='badges'?badgesHTML():d.kind==='lb'?lbHTML():wDetailHTML(d.id);el.querySelector('.sheet-body').scrollTop=0}
function slines(sets,type){let n=0;return`<div class="slist">${sets.map(s=>{const l=s.t==='n'?String(++n):s.t==='w'?'É':s.t==='d'?'D':'F';return`<div class="sline"><span class="l ${s.t}">${l}</span><span>${esc(setStr(s,type))}${s.rir!=null?` <em class="rir">RIR ${s.rir}</em>`:''}</span><span class="e">${type==='w'&&s.t!=='w'&&s.a&&s.b?'1RM ~'+Math.round(e1rm(s.a,s.b)):''}</span></div>`}).join('')}</div>`}
/* Tendance et projection.
 *
 * Une barre de progression dit où on en est, pas si on y va. Une régression linéaire
 * sur les dernières semaines répond à la seule question qui intéresse : à ce rythme,
 * quand ? On ne l'affiche que si les points sont assez nombreux, assez étalés et
 * assez alignés — sinon on annoncerait une date tirée du bruit.
 */
function trendOf(pts,semaines){
  const a=Date.now()-(semaines||16)*7*864e5;
  const P=pts.filter(p=>p.t>=a&&p.v>0).sort((x,y)=>x.t-y.t);
  if(P.length<4)return null;
  const S0=P[0].t,etal=(P[P.length-1].t-S0)/(7*864e5);
  if(etal<3)return null;
  const xs=P.map(p=>(p.t-S0)/(7*864e5)),ys=P.map(p=>p.v),n=P.length;
  const mx=xs.reduce((s,v)=>s+v,0)/n,my=ys.reduce((s,v)=>s+v,0)/n;
  let sxy=0,sxx=0,syy=0;
  for(let i=0;i<n;i++){const dx=xs[i]-mx,dy=ys[i]-my;sxy+=dx*dy;sxx+=dx*dx;syy+=dy*dy}
  if(!sxx||!syy)return null;
  return{parSem:sxy/sxx,r2:(sxy*sxy)/(sxx*syy),n,etal,moy:my};
}
const TREND_R2=0.25;   /* en dessous, les points sont trop dispersés pour conclure */
function trendHTML(pts,unit){
  const T=trendOf(pts);if(!T||T.r2<TREND_R2)return'';
  const sem=Math.round(T.etal),tot=T.parSem*T.etal;
  const net=Math.abs(tot)>=Math.max(T.moy*0.02,0.5);
  if(!net)return`<p class="trend">Stable sur les ${sem} dernières semaines.</p>`;
  const up=tot>0;
  return`<p class="trend ${up?'up':'down'}">${up?'En progression':'En recul'} :
    ${up?'+':'−'}${fmt(Math.abs(T.parSem))} ${esc(unit)} par semaine sur les ${sem} dernières semaines.</p>`;
}
/* « à ce rythme, quand ? » — la projection reste prudente et dit quand elle ne sait pas. */
function goalEta(id,pts){
  const g=S.goals&&S.goals[id];if(!g)return'';
  const b=bestFor(id);if(b>=g.v)return'';
  const T=trendOf(pts);if(!T||T.r2<TREND_R2)return'';
  if(T.parSem<=0)return`<p class="trend">Au rythme des dernières semaines, l'objectif ne se rapproche pas.</p>`;
  const sem=(g.v-b)/T.parSem;
  if(sem>78)return`<p class="trend">Au rythme des dernières semaines, l'objectif reste encore loin.</p>`;
  const d=new Date(Date.now()+sem*7*864e5);
  return`<p class="trend up">Au rythme des dernières semaines, objectif atteint vers
    <b>${esc(d.toLocaleDateString(LOC,{month:'long',year:'numeric'}))}</b>.</p>`;
}
function chartSVG(pts,unit){
  if(pts.length<2)return`<p class="dtext" style="font-size:14px">Le graphique de progression apparaît après deux séances avec cet exercice.</p>`;
  const W=330,H=160,L=38,R=12,T=14,B=24;const vs=pts.map(p=>p.v);let lo=Math.min(...vs),hi=Math.max(...vs);if(lo===hi){lo-=1;hi+=1}const pad=(hi-lo)*.12;lo=Math.max(0,lo-pad);hi+=pad;
  const raw=(hi-lo)/3,mag=10**Math.floor(Math.log10(raw)),step=[1,2,2.5,5,10].map(m=>m*mag).find(s=>s>=raw);const t0=Math.floor(lo/step)*step,t1=Math.ceil(hi/step)*step;const ticks=[];for(let t=t0;t<=t1+1e-9;t+=step)ticks.push(+t.toFixed(4));lo=t0;hi=t1;
  const x=i=>L+i/(pts.length-1)*(W-L-R),y=v=>T+(1-(v-lo)/(hi-lo))*(H-T-B);
  const line=pts.map((p,i)=>`${i?'L':'M'}${x(i).toFixed(1)},${y(p.v).toFixed(1)}`).join('');
  const area=`${line}L${x(pts.length-1).toFixed(1)},${H-B}L${L},${H-B}Z`;
  const d=t=>{const z=new Date(t);return`${String(z.getDate()).padStart(2,'0')}/${String(z.getMonth()+1).padStart(2,'0')}`};
  return`<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Progression ${esc(unit)}">
  ${ticks.map(t=>`<line x1="${L}" x2="${W-R}" y1="${y(t).toFixed(1)}" y2="${y(t).toFixed(1)}" class="grid"/><text x="${L-6}" y="${(y(t)+3.5).toFixed(1)}" text-anchor="end" class="tx">${fmt(t)}</text>`).join('')}
  <path d="${area}" class="ar"/><path d="${line}" class="ln"/>
  ${pts.map((p,i)=>`<circle cx="${x(i).toFixed(1)}" cy="${y(p.v).toFixed(1)}" r="${i===pts.length-1?4.5:3}" class="pt ${i===pts.length-1?'end':''}"/>`).join('')}
  <text x="${L}" y="${H-6}" class="tx">${d(pts[0].t)}</text><text x="${W-R}" y="${H-6}" text-anchor="end" class="tx">${d(pts[pts.length-1].t)}</text></svg>`}
const AANIM=id=>{try{return typeof ANIM!=='undefined'&&ANIM.has(id)}catch(e){return false}};
function mediaFrame(X,kind,content,credit,controls=""){
  return `<figure class="media-wrap exercise-media" data-exercise="${esc(X.id)}" data-kind="${kind}">
    <div class="exercise-stage">${content}</div>
    <figcaption class="exercise-caption"><span class="media-kind">${TR(kind==="video"?"Animation 3D":kind==="still"?"Illustration":"Repère musculaire")}</span>
      ${controls}<span class="credit">${credit}</span></figcaption></figure>`
}
function mediaHTML(X,allowAnimation=true,allowStill=true){
  const inf=INFO[X.id]||{},id=encodeURIComponent(X.id);
  if(allowAnimation&&AANIM(X.id))return mediaFrame(X,"video",
    `<div class="media anim" id="media"><video class="f0" data-src="media/anim/${id}.mp4" poster="media/anim-t/${id}.webp"
      loop muted playsinline preload="none" aria-label="${esc(X.name)}" onerror="exerciseMediaFallback(this)"></video>
      <button class="btn btn-primary media-play" data-act="anim-play">${icon("play")}Lire l’animation</button></div>`,
    `<a href="https://github.com/AbanoubAmir/open-exercise-figures" target="_blank" rel="noopener">Open Exercise Figures · CC0</a>`,
    `<button class="btn-ghost anim-speed" data-act="anim-speed" aria-pressed="false">Ralenti ½×</button>`);
  if(allowStill&&(inf.img||inf.rp||inf.oe)){
    const source=inf.img?"photo":inf.rp?"rp":"oe";
    const single=source==="rp"?inf.rp1:source==="oe"&&inf.oe1;
    const credit={photo:"Photos : Free Exercise DB",rp:`<a href="https://repdb.co" target="_blank" rel="noopener">Exercise data by RepDB (repdb.co)</a>`,oe:"Open Exercise Illustrations · CC0"}[source];
    const attrs=i=>{
      if(source==="photo")return imgAttr(inf.img,i);
      const key=source==="rp"?inf.rp:inf.oe;
      const suffix=single?(source==="rp"?"main":"hold"):i?(source==="rp"?"peak":"end"):"start";
      return `src="media/${source==="rp"?"repdb":"oei"}/${encodeURIComponent(key)}-${suffix}.webp"`
    };
    const classes=[source==="photo"?"":source,single?"gifonly":ui.mediaSplit?"split":""].join(" ");
    const image=(i,alt)=>`<img class="f${i}" ${attrs(i)} decoding="async" alt="${esc(alt)}" onerror="exerciseMediaFallback(this)">`;
    const controls=single?"":`<button class="btn-ghost" data-act="media-mode">${icon("film")}<span id="media-lbl">${ui.mediaSplit?"Voir l’animation":"Voir les 2 positions"}</span></button>`;
    const still=image(0,single?X.name:X.name+" · "+TR("position de départ"));
    return mediaFrame(X,"still",`<div class="media ${classes}" id="media">${still}${single?"":image(1,X.name+" · "+TR("position d’arrivée"))}</div>`,credit,controls)
  }
  const label=`${TR("Muscle travaillé")} · ${esc(X.muscle)}`;
  return mediaFrame(X,"diagram",`<div class="musmap" role="img" aria-label="${label}">${MAIN_M.includes(X.muscle)?bodySVG({},m=>m===X.muscle?"rs-target":"rs-n"):`<span aria-hidden="true">${esc(X.muscle)}</span>`}</div>`,label)
}
function exerciseMediaFallback(element){
  const frame=element.closest(".exercise-media");
  if(!frame)return;
  const moveFocus=frame.contains(document.activeElement);
  const target=ex(frame.dataset.exercise);
  const replacement=mediaHTML(target,false,frame.dataset.kind==="video");
  frame.insertAdjacentHTML("afterend",replacement);
  const next=frame.nextElementSibling;frame.remove();hydrate();
  if(moveFocus&&next){next.tabIndex=-1;next.focus()}
}
function playExerciseAnimation(){
  const video=$("#media video"),button=$("[data-act=anim-play]");
  if(!video||!button)return;
  if(!video.getAttribute("src"))video.src=video.dataset.src;
  video.play().then(()=>{
    if(!button.isConnected)return;
    video.controls=true;
    if(document.activeElement===button){video.tabIndex=0;video.focus()}
    button.hidden=true
  }).catch(error=>{if(error.name!=="AbortError"&&video.isConnected&&video.error)exerciseMediaFallback(video)})
}
function howHTML(X){const inf=INFO[X.id];if(!inf||!inf.s||!inf.s.length)return'';
  return`<section class="how"><h2>Comment faire</h2><ol class="howl">${inf.s.map(t=>`<li>${esc(t)}</li>`).join('')}</ol>${inf.tip?`<p class="tip"><b>Conseil</b>${esc(inf.tip)}</p>`:''}</section>`}
function exDetailHTML(id){const X=ex(id),T=X.type,ses=sessionsFor(id),all=ses.flatMap(s=>s.sets).filter(s=>s.t!=='w');
  let rec='',unit='';
  if(T==='w'){let best=null,bestV=null;for(const s of all){if(!(s.b>0))continue;if(!best||s.a>best.a||(s.a===best.a&&s.b>best.b))best=s;if(!bestV||s.a*s.b>bestV.a*bestV.b)bestV=s}
    rec=`<div><span class="k">Poids max</span><span class="v">${best?fmt(best.a)+' kg':'—'}</span><span class="sub">${best?'× '+best.b+' reps':'Pas encore de série'}</span></div><div><span class="k">1RM estimé</span><span class="v">${all.length?Math.round(score('w',all))+' kg':'—'}</span><span class="sub">Formule d'Epley</span></div><div><span class="k">Meilleure série</span><span class="v">${bestV?fmt(bestV.a)+' × '+bestV.b:'—'}</span><span class="sub">${bestV?fmtVol(bestV.a*bestV.b):'Volume d\'une série'}</span></div><div><span class="k">Séances</span><span class="v">${ses.length}</span><span class="sub">${ses.length?'Dernière : '+fmtShort(ses[0].w.start):'Jamais fait'}</span></div>`;unit='1RM estimé (kg)'}
  else if(T==='b'||T==='t'){const mb=Math.max(0,...all.map(s=>s.b)),ma=Math.max(0,...all.map(s=>s.a)),tot=all.reduce((a,s)=>a+s.b,0);
    rec=`<div><span class="k">${T==='b'?'Reps max':'Durée max'}</span><span class="v">${mb?(T==='b'?mb:fmtSec(mb)):'—'}</span></div><div><span class="k">Lest max</span><span class="v">${ma?'+'+fmt(ma)+' kg':'—'}</span></div><div><span class="k">${T==='b'?'Total reps':'Durée totale'}</span><span class="v">${tot?(T==='b'?tot:fmtSec(tot)):'—'}</span></div><div><span class="k">Séances</span><span class="v">${ses.length}</span></div>`;unit=T==='b'?'reps max':'durée max (s)'}
  else{const ma=Math.max(0,...all.map(s=>s.a)),mb=Math.max(0,...all.map(s=>s.b)),tot=all.reduce((a,s)=>a+s.a,0);
    rec=`<div><span class="k">Distance max</span><span class="v">${ma?fmt(ma)+' km':'—'}</span></div><div><span class="k">Durée max</span><span class="v">${mb?fmt(mb)+' min':'—'}</span></div><div><span class="k">Distance totale</span><span class="v">${tot?fmt(tot)+' km':'—'}</span></div><div><span class="k">Séances</span><span class="v">${ses.length}</span></div>`;unit='distance (km)'}
  const pts=ses.slice().reverse().map(s=>({t:s.w.start,v:score(T,s.sets)})).filter(p=>p.v>0);
  return`<div class="sheet-head"><button class="btn-ghost" data-act="d-close">${icon('chev-down')}Fermer</button><div class="sh-title">Exercice</div><button class="btn-ghost fav-btn ${(S.fav||[]).includes(id)?'on':''}" data-act="fav:${id}" aria-pressed="${(S.fav||[]).includes(id)}" aria-label="Favori"><svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z"/></svg>Favori</button></div>
  <div class="sheet-body"><div class="wrapx dwrap">
    <h2 style="font-size:28px">${esc(X.name)}</h2>
    <div class="tags"><span class="tag">${esc(X.muscle)}</span><span class="tag">${esc(X.equip)}</span><span class="tag">${esc(TYPES[T].label)}</span>${X.custom?'<span class="tag">Perso</span>':''}</div>
    <button class="btn btn-soft sm" data-act="col-open:${esc(id)}" style="margin:4px 0 8px">${icon('layers')}Collections${colList().filter(c=>c.ids.includes(id)).length?' ('+colList().filter(c=>c.ids.includes(id)).length+')':''}</button>
    ${mediaHTML(X)}${videoHTML(X)}${S.settings.suggest?nextTargetHTML(id):''}
    ${howHTML(X)}
    <section class="dsec">${S.goals[id]?goalBar(id)+goalEta(id,pts):''}<button class="btn ${S.goals[id]?'btn-soft':'btn-primary'} block" data-act="goal-set:${id}">${icon('target')}${S.goals[id]?'Modifier l\'objectif':'Fixer un objectif'}</button></section>
    <div class="rec">${rec}</div>
    ${(p=>p?`<section class="plat-c"><b>Stagnation</b><p class="dtext">Pas de nouveau record depuis ${p.n} séances.${p.dl?` Fais une séance allégée à <b class="num">${fmt(p.dl)} kg</b> (−10 %), puis reprends ta progression normale.`:' Change de variante, de fourchette de reps ou de temps de repos pour relancer la progression.'} Vérifie aussi ton sommeil et ta récupération.</p></section>`:'')(plateauFor(id))}
    ${T==='w'&&all.length&&score('w',all)>0?(()=>{const m=score('w',all),inc=INC[X.equip]||2.5,r=v=>Math.max(0,Math.round(v/inc)*inc);return`<section class="card dsec"><span class="k">Charges estimées selon le nombre de reps</span><div class="pct">${[1,3,5,6,8,10,12,15].map(n=>`<div><span class="k">${n} rep${n>1?'s':''}</span><span class="v">${fmt(r(n<=1?m:m/(1+n/30)))}</span></div>`).join('')}</div><p class="dtext" style="font-size:13px">Calculé à partir de ton 1RM estimé (${Math.round(m)} kg). Ce sont des charges max : enlève 5 à 10 % pour garder 1 ou 2 reps en réserve.</p></section>`})():''}
    <section class="card dsec"><span class="k">Progression · ${esc(unit)}</span>${chartSVG(pts,unit)}${trendHTML(pts,unit)}</section>
    <section class="dsec"><h2>Historique</h2>${ses.length?ses.map(s=>`<div class="dex"><div class="dex-h"><span class="t" style="color:var(--fg)">${esc(cap(fmtDay(s.w.start)))}</span><span class="s">${esc(s.w.name)}</span></div>${slines(s.sets,T)}</div>`).join(''):'<p class="dtext">Tu n\'as pas encore fait cet exercice.</p>'}</section>
    ${X.custom?`<button class="btn btn-danger block" data-act="x-del:${X.id}">Supprimer cet exercice perso</button>`:''}
  </div></div>`}

function nextTargetHTML(id){const X=ex(id);if(!['w','b','t'].includes(X.type))return'';const P=prevSets(id).filter(s=>s.t!=='w');if(!P.length)return'';
  const E={exId:id,sets:P.map(s=>({t:s.t||'n'}))};const G=P.map((_,i)=>suggestFor(E,i)).filter(Boolean);if(!G.length)return'';
  const best=G.reduce((m,g)=>(+g.a||0)>(+m.a||0)||((+g.a||0)===(+m.a||0)&&(+g.b||0)>(+m.b||0))?g:m,G[0]);
  const why=best.dl?'semaine de décharge':best.down?'on allège un peu':best.up>0?`+${fmt(best.up)} kg`:best.rep?'une rep de plus':'confirme ta dernière séance';
  return`<section class="card nxt"><span class="k">Prochaine séance</span><span class="v">${esc(setStr({a:best.a,b:best.b},X.type))}</span><span class="s">${G.length} série${G.length>1?'s':''} · ${why}</span></section>`}
function wDetailHTML(id){const w=S.history.find(w=>w.id===id);
  return`<div class="sheet-head"><button class="btn-ghost" data-act="d-close">${icon('chev-down')}Fermer</button><div class="sh-title">Séance</div><span style="width:70px"></span></div>
  <div class="sheet-body"><div class="wrapx dwrap">
    <div><p class="eyebrow">${esc(cap(fmtDay(w.start)))} · ${fmtHour(w.start)}</p><h2 style="font-size:28px;margin-top:4px">${esc(w.name)}</h2></div>
    ${w.note?`<p class="prevnote">${icon('book')}<span>${esc(w.note)}</span></p>`:''}
    <div class="sum"><div><span class="k">Durée</span><span class="v">${fmtDurLong(w.end-w.start)}</span></div><div><span class="k">Volume</span><span class="v">${fmtVol(wVolume(w))}</span></div><div><span class="k">Séries</span><span class="v">${wSets(w)}</span></div></div>
    <p class="kcal-line">${icon('flame')}${fmtKcal(kcalFor(w))} <span class="muted">· estimation${bodySorted().length?'':' pour 75 kg (ajoute ta pesée pour plus de précision)'}</span></p>
    ${w.prs&&w.prs.length?`<div class="prs"><p class="prs-h">${icon('trophy')}Records</p><ul>${w.prs.map(p=>`<li><span>${esc(ex(p.exId).name)}</span><b>${esc(p.label)} · ${esc(p.value)}</b></li>`).join('')}</ul></div>`:''}
    <section>${(()=>{const L=ssLetters(w.exercises);return w.exercises.map(e=>{const X=ex(e.exId);return`<div class="dex">${ssChip(e,L)}<div class="dex-h"><button class="t" data-act="ex-open:${X.id}">${esc(X.name)}</button><span class="s">${esc(X.muscle)}</span></div>${e.note?`<p class="note-txt">${esc(e.note)}</p>`:''}${slines(e.sets,X.type)}</div>`}).join('')})()}</section>
    <button class="btn btn-soft block" data-act="w-share:${w.id}">${icon('share')}Partager en image</button>
    <button class="btn btn-primary block" data-act="w-redo:${w.id}">${icon('play')}Refaire cette séance</button>
    <button class="btn btn-soft block" data-act="w-routine:${w.id}">Enregistrer comme routine</button>
    <button class="btn-ghost block danger" data-act="w-del:${w.id}">Supprimer la séance</button>
  </div></div>`}

/* ================= Minuteur de repos ================= */
function startRest(sec){if(!S.active||!sec)return;askNotif();S.active.rest={end:Date.now()+sec*1000,total:sec};renderRestBar();restSync()}
function renderRestBar(){const el=$('#restbar');const r=S.active&&S.active.rest;
  const show=r&&ui.editorOpen&&ui.edMode==='workout'&&!ui.picker&&!ui.detail.length;
  if(!show){el.hidden=true;el.innerHTML='';return}
  el.hidden=false;const left=r.end-Date.now();
  el.innerHTML=`<div class="rb-track"><div class="rb-fill" data-restfill style="transform:scaleX(${Math.max(0,Math.min(1,left/(r.total*1000)))})"></div></div>
  <div class="rb-row"><button class="btn btn-soft sm" data-act="rest-adj:-15">−15 s</button><div class="rb-time"><span class="k">Repos</span><span data-restleft>${fmtDur(left+999)}</span></div><button class="btn btn-soft sm" data-act="rest-adj:15">+15 s</button><button class="btn btn-primary sm" data-act="rest-skip">Passer</button></div>`}
let actx=null;
function ensureAudio(){try{if(!actx){const C=window.AudioContext||window.webkitAudioContext;if(C)actx=new C()}if(actx&&actx.state==='suspended')actx.resume()}catch(e){}}
document.addEventListener('pointerdown',ensureAudio,{passive:true});
function beep(){if(!S.settings.sound||!actx)return;try{const t0=actx.currentTime;[0,.24,.48].forEach((d,i)=>{const o=actx.createOscillator(),g=actx.createGain();o.type='sine';o.frequency.value=i===2?1175:880;g.gain.setValueAtTime(.0001,t0+d);g.gain.exponentialRampToValueAtTime(.4,t0+d+.012);g.gain.exponentialRampToValueAtTime(.0001,t0+d+.2);o.connect(g).connect(actx.destination);o.start(t0+d);o.stop(t0+d+.22)})}catch(e){}}
function tick(){if(!S.active)return;
  const t=fmtDur(Date.now()-S.active.start);document.querySelectorAll('[data-elapsed]').forEach(e=>{if(e.textContent!==t)e.textContent=t});
  const r=S.active.rest;if(!r)return;const left=r.end-Date.now();
  if(left<=0){S.active.rest=null;save();beep();vib('end');restSync();renderRestBar();renderResume();flash('Repos terminé, série suivante !');setTimeout(pulseNext,80);return}
  const txt=fmtDur(left+999);document.querySelectorAll('[data-restleft]').forEach(e=>{if(e.textContent!==txt)e.textContent=txt});
  document.querySelectorAll('[data-restfill]').forEach(e=>e.style.transform=`scaleX(${Math.max(0,Math.min(1,left/(r.total*1000)))})`)}
setInterval(tick,250);
let wl=null;
async function wake(on){try{if(on&&!wl&&navigator.wakeLock){wl=await navigator.wakeLock.request('screen');wl.addEventListener('release',()=>{wl=null})}else if(!on&&wl){await wl.release();wl=null}}catch(e){}}
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'){if(S.active&&ui.editorOpen)wake(true);tick()}});

/* ================= Dialogues ================= */
function openSheet(title,items){MODAL={kind:'sheet',title,items};renderDialog()}
let dlgFrom=null;
function openDlg(o){if(!MODAL)dlgFrom=document.activeElement;MODAL={kind:'dlg',...o};renderDialog();
  setTimeout(()=>{const f=$('#dlg [autofocus]')||$('#dlg .btn-primary')||$('#dlg button');if(f)f.focus()},60)}
/* le focus revient au bouton d'origine, sinon la navigation au clavier repart du haut de la page */
function closeDlg(){MODAL=null;renderDialog();const f=dlgFrom;dlgFrom=null;
  try{if(f&&f.isConnected&&f.focus)f.focus()}catch(e){}}
function confirmDlg(title,text,ok,fn){openDlg({title,html:`<p class="dtext">${esc(text)}</p>`,buttons:[{label:ok,kind:'danger',fn},{label:'Annuler',kind:'soft'}]})}
function renderDialog(){const el=$('#dlg');if(!MODAL){el.hidden=true;el.innerHTML='';return}el.hidden=false;const m=MODAL;
  const b=m.kind==='sheet'?m.items.map((it,i)=>`<button class="sh-item ${it.danger?'danger':''}" data-act="modal:${i}">${esc(it.label)}</button>`).join('')+`<button class="sh-item cancel" data-act="modal-close">Annuler</button>`
    :m.buttons.map((x,i)=>`<button class="btn block ${x.kind==='danger'?'btn-danger':x.kind==='primary'?'btn-primary':'btn-soft'}" data-act="modal:${i}">${esc(x.label)}</button>`).join('');
  el.innerHTML=`<div class="scrim" data-act="modal-close"></div><div class="dlg" role="dialog" aria-modal="true" aria-label="${esc(m.title||'Options')}">${m.title?`<h3 class="dtitle">${esc(m.title)}</h3>`:''}${m.html||''}<div class="dbtns k-${m.kind}">${b}</div></div>`}
let flashT=null;
function flash(msg,action){const t=$('#toast');t.innerHTML='';t.append(msg);if(action){const b=document.createElement('button');b.className='toast-act';b.dataset.act=action.act;b.textContent=action.label;t.append(b)}t.style.pointerEvents=action?'auto':'none';t.hidden=false;t.classList.remove('show');void t.offsetWidth;t.classList.add('show');clearTimeout(flashT);flashT=setTimeout(()=>{t.hidden=true},action?4200:2300)}
function createExerciseDlg(prefill,muscle){
  openDlg({title:'Nouvel exercice',html:`<label class="fld"><span>Nom</span><input id="ce-name" type="text" autofocus value="${esc(prefill||'')}" placeholder="ex. Rowing landmine" autocomplete="off"></label>
  <label class="fld"><span>Muscle principal</span><select id="ce-m">${MUSCLES.map(m=>`<option ${m===muscle?'selected':''}>${m}</option>`).join('')}</select></label>
  <label class="fld"><span>Équipement</span><select id="ce-e">${EQUIP.map(e=>`<option>${e}</option>`).join('')}</select></label>
  <label class="fld"><span>Ce que tu notes</span><select id="ce-t">${Object.entries(TYPES).map(([k,v])=>`<option value="${k}">${v.label}</option>`).join('')}</select></label>
  <p class="derr" id="ce-err" hidden></p>`,
  buttons:[{label:'Créer l\'exercice',kind:'primary',fn:()=>{const name=$('#ce-name').value.trim();
    if(!name){const er=$('#ce-err');er.textContent='Donne un nom à ton exercice.';er.hidden=false;return false}
    if(allEx().some(x=>norm(x.name)===norm(name))){const er=$('#ce-err');er.textContent='Un exercice porte déjà ce nom. Cherche-le dans l\'annuaire.';er.hidden=false;return false}
    const id='c-'+uid();S.custom.push({id,name,muscle:$('#ce-m').value,equip:$('#ce-e').value,type:$('#ce-t').value});rebuildIndex();save();flash('Exercice créé');
    if(ui.picker){if(ui.picker.mode==='replace'){replaceWith(id);return}ui.picker.sel.push(id);ui.picker.q='';ui.picker.muscle='Tous';renderPicker(true)}else{ui.xq='';renderMain()}}},{label:'Annuler',kind:'soft'}]})}
function markExport(){S.settings.lastExport=Date.now();save();renderMain()}
function copyText(txt){try{navigator.clipboard.writeText(txt).then(()=>{flash('Copié dans le presse-papiers');markExport()},()=>{const ta=$('#exp');if(ta){ta.focus();ta.select()}flash('Sélectionné : copie-le manuellement')})}catch(e){const ta=$('#exp');if(ta){ta.focus();ta.select()}}}
async function download(txt){const name=`carnet-fonte-${new Date().toISOString().slice(0,10)}.json`;try{const f=new File([txt],name,{type:'application/json'});if(navigator.canShare&&navigator.canShare({files:[f]})){await navigator.share({files:[f]});markExport();return}}catch(e){if(e&&e.name==='AbortError')return}try{const b=new Blob([txt],{type:'application/json'});const a=document.createElement('a');a.href=URL.createObjectURL(b);a.download=`carnet-fonte-${new Date().toISOString().slice(0,10)}.json`;document.body.appendChild(a);a.click();markExport();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},1500)}catch(e){flash('Téléchargement impossible ici : utilise Copier')}}
function applyImport(txt){let d;try{d=JSON.parse(txt)}catch(e){return flash('Ce texte n\'est pas une sauvegarde valide')}
  try{checkedBackup(d)}catch(e){return flash(e.message)}
  const n=`${d.history.length} séance(s) et ${d.routines.length} routine(s)`;
  openDlg({title:'Importer cette sauvegarde',
    html:`<p class="dtext">Elle contient ${n}.</p>
      <p class="dtext"><b>Fusionner</b> ajoute ce qui manque et ne supprime rien : c'est le bon choix quand tu as utilisé deux appareils chacun de son côté.</p>
      <p class="dtext"><b>Remplacer</b> efface tes données actuelles au profit de celles-ci.</p>`,
    buttons:[
      {label:'Fusionner',kind:'primary',fn:async()=>{if(!await checkpoint('fusion'))return;mergeImport(d)}},
      {label:'Remplacer',kind:'danger',fn:async()=>{if(!await checkpoint('import'))return;const pgr=pgRestaurer(d,S.removedItems);S={...defaultState(),...d,...restoredState(d),...pgr,settings:localSettings(d),active:S.active||d.active};rebuildIndex();save();ui.tab='historique';renderAll();flash('Sauvegarde importée')}},
      {label:'Annuler',kind:'soft'}]})}

/* Fusion de deux sauvegardes. Rien n'est jamais supprimé : on ajoute ce qui manque,
   les routines divergentes utilisent le même suivi de révisions que la synchro.
   Sans ça, travailler sur le téléphone puis sur le web fait perdre un des deux côtés. */
function mergeImport(d){
  const cle=(a,k)=>new Map((a||[]).filter(x=>x&&x[k]!=null).map(x=>[x[k],x]));
  const ajout=(loc,inc,k)=>{const m=cle(loc,k);let n=0;
    for(const x of (inc||[])) if(x&&x[k]!=null&&!m.has(x[k])){m.set(x[k],x);n++}
    return[[...m.values()],n]};
  let add={};
  Object.assign(S,restoredState(d,true));
  [S.history,add.h]=ajout(S.history,d.history,'id');
  S.history.sort((a,b)=>b.start-a.start);
  const before=S.routines.length;
  S.routines=mergeVersions(S.routines,d.routines||[],new Set(),true);
  add.r=S.routines.length-before;
  knownRoutines=revisionIndex(S.routines);
  const avantP=pgListe().length;
  S.programs=pgFusion(S.programs,d.programs);
  add.p=S.programs.length-avantP;
  const avantC=colList().length;
  S.collections=colFusion(S.collections,d.collections,new Set());
  add.col=colList().length-avantC;
  [S.custom,add.c]=ajout(S.custom,d.custom,'id');
  [S.body,add.b]=ajout(S.body,d.body,'id');
  [S.measures,add.m]=ajout(S.measures,d.measures,'id');
  const f=new Set([...(S.fav||[]),...(d.fav||[])]);S.fav=[...f];
  S.badges=[...new Set([...(S.badges||[]),...(d.badges||[])])];
  for(const o of ['goals','plan','vids'])
    S[o]={...(d[o]||{}),...(S[o]||{})};   // en cas de conflit, l'appareil courant gagne
  rebuildIndex();save();ui.tab='historique';renderAll();
  const bouts=[[add.h,'séance'],[add.r,'routine'],[add.p,'programme'],[add.c,'exercice perso'],[add.b,'pesée'],[add.m,'mesure']]
    .filter(([n])=>n>0).map(([n,l])=>`${n} ${l}${n>1?'s':''}`);
  openDlg({title:'Fusion terminée',
    html:`<p class="dtext">${bouts.length?'Ajouté : '+bouts.join(', ')+'.':'Rien de nouveau : cette sauvegarde était déjà entièrement présente.'}</p>
      <p class="dtext">Tes données d'avant la fusion ont été mises de côté : tu peux y revenir par « Restaurer une copie locale ».</p>`,
    buttons:[{label:'Parfait',kind:'primary'}]})}

/* ================= Actions ================= */
const ACTS={
  'anim-play'(){playExerciseAnimation()},
  'gym-manage'(){gymManage()},
  'col-open'(id){colDlg(id)},
  'col-ren'(cid){const c=colById(cid);if(!c)return;openDlg({title:'Renommer la collection',html:`<label class="fld"><span>Nom</span><input id="col-r" type="text" maxlength="40" value="${esc(c.name)}"></label>`,buttons:[{label:'Enregistrer',kind:'primary',fn:()=>{const n=String(($('#col-r')||{}).value||'').trim().slice(0,40);if(n){S.collections=colList().map(x=>x.id===cid?{...x,name:n,updated:Date.now()}:x);save();renderMain()}}},{label:'Annuler',kind:'soft'}]})},
  'col-del'(cid){const c=colById(cid);if(!c)return;confirmDlg('Supprimer cette collection ?',`« ${c.name} » sera supprimée. Les exercices eux-mêmes ne changent pas.`,'Supprimer',()=>{colSupprimer(cid);renderMain()})},
  'home-edit'(){homeEdit()},
  'home-mv'(k,d){const o=homeOrder(),i=o.indexOf(k),j=i+(+d);if(i<0||j<0||j>=o.length)return;[o[i],o[j]]=[o[j],o[i]];S.settings.homeOrder=o;touchPrefs();save();renderMain();homeEdit()},
  'home-tg'(k){const h=new Set(S.settings.homeHide||[]);h.has(k)?h.delete(k):h.add(k);S.settings.homeHide=[...h];touchPrefs();save();renderMain();homeEdit()},
  'home-reset'(){delete S.settings.homeOrder;delete S.settings.homeHide;delete S.settings.kpis;touchPrefs();save();renderMain()},
  'gym-edit'(id){gymEdit(id)},
  'express-toggle'(){
    if(!S.active)return;
    S.active.express=!S.active.express;save();renderEditor()
  },
  'anim-speed'(){
    const video=$('#media video'),button=$('[data-act="anim-speed"]');
    if(!video||!button)return;
    const slow=video.playbackRate===1;
    video.playbackRate=slow?0.5:1;button.setAttribute('aria-pressed',String(slow))
  },
  tab(t){ui.tab=t;renderMain()},
  'start-empty'(){ensureNoActive(()=>startFrom({name:defaultName(),exercises:[]},null))},
  'start-routine'(id){const r=S.routines.find(r=>r.id===id);if(r)ensureNoActive(()=>startFrom(r,r.id))},
  'routine-menu'(id){const i=S.routines.findIndex(r=>r.id===id),r=S.routines[i];if(!r)return;
    openSheet(r.name,[{label:'Modifier la routine',fn:()=>editRoutine(r)},{label:'Partager avec un collègue',fn:()=>shareRoutine(r)},{label:'Dupliquer',fn:()=>{S.routines.splice(i+1,0,{...clone(r),id:uid(),name:r.name+' (copie)',prog:undefined});save();renderMain()}},
      {label:'Supprimer',danger:true,fn:()=>confirmDlg('Supprimer la routine ?',`« ${r.name} » sera supprimée. Ton historique ne change pas.`,'Supprimer',()=>{S.removedItems=[...(S.removedItems||[]),'routines/'+id];S.routines=S.routines.filter(x=>x.id!==id);save();renderMain()})}])},
  'import-routine'(){importRoutineDlg()},
  chrono(u){const E=findE(u);if(!E)return;const i=E.sets.findIndex(z=>!z.done);if(i<0)return flash('Toutes les séries sont validées : ajoute une série');chronoStart(u,i)},
  'neg-open'(m){ui.tab='exercices';ui.xMuscle=m;ui.xq='';ui.xEquip='';renderMain()},
  'new-routine'(){ui.draft={id:null,name:'',exercises:[]};ui.edMode='routine';ui.editorOpen=true;renderAll();setTimeout(()=>{const n=$('#ed-name');if(n)n.focus()},80)},
  resume(){if(!S.active)return;ui.edMode='workout';ui.editorOpen=true;ui.draft=null;renderAll();wake(true)},
  'ed-min'(){if(ui.edMode==='routine'){if(ui.draft.exercises.length)return confirmDlg('Quitter sans enregistrer ?','Les modifications de la routine seront perdues.','Quitter',closeDraft);return closeDraft()}
    ui.editorOpen=false;save();wake(false);renderAll()},
  'ed-finish'(){ui.edMode==='workout'?finishWorkout():saveDraft()},
  'ed-cancel'(){confirmDlg('Abandonner la séance ?','Les séries saisies ne seront pas enregistrées.','Abandonner',discardWorkout)},
  'ed-add-ex'(){openPicker('add')},
  'ex-menu'(u){const T=edTarget(),i=T.exercises.findIndex(e=>e.uid===u),E=T.exercises[i];if(!E)return;
    const X=ex(E.exId);const items=[{label:'Remplacer (même muscle)',fn:()=>{openPicker('replace',u);ui.picker.muscle=X.muscle;ui.picker.from=X.id;renderPicker(true)}}];
    if(X.type==='w')items.push({label:'Ajouter l\'échauffement',fn:()=>addWarmup(E)});
    if(X.type==='w'&&['Barre','Smith','Barre EZ'].includes(X.equip))items.push({label:'Calculer les disques',fn:()=>plateDlg(workWeight(E),X.equip==='Barre EZ'?10:X.equip==='Smith'?0:20)});
    const nx=T.exercises[i+1];
    if(nx&&!(E.ss&&nx.ss===E.ss))items.push({label:'Superset avec « '+ex(nx.exId).name+' »',fn:()=>{const id=E.ss||nx.ss||uid();const old=nx.ss;T.exercises.forEach(x=>{if(old&&x.ss===old)x.ss=id});E.ss=id;nx.ss=id;ssClean(T);save();renderEditor();flash('Superset créé : le repos démarre après le dernier exercice')}});
    if(E.ss)items.push({label:'Retirer du superset',fn:()=>{E.ss=null;ssClean(T);save();renderEditor()}});
    if(i>0)items.push({label:'Monter',fn:()=>{T.exercises.splice(i,1);T.exercises.splice(i-1,0,E);ssClean(T);save();renderEditor()}});
    if(i<T.exercises.length-1)items.push({label:'Descendre',fn:()=>{T.exercises.splice(i,1);T.exercises.splice(i+1,0,E);ssClean(T);save();renderEditor()}});
    items.push({label:'Retirer l\'exercice',danger:true,fn:()=>{T.exercises.splice(i,1);ssClean(T);save();renderEditor();updateStats()}});
    openSheet(ex(E.exId).name,items)},
  'set-type'(u,i){const E=findE(u);if(!E)return;i=+i;const s=E.sets[i];const set=t=>()=>{s.t=t;save();renderEditor();updateStats()};
    const rir=v=>()=>{s.rir=v;save();renderEditor()};
    openSheet('Série',[{label:(s.t==='n'?'✓ ':'')+'Série normale',fn:set('n')},{label:(s.t==='w'?'✓ ':'')+'Échauffement (É)',fn:set('w')},{label:(s.t==='d'?'✓ ':'')+'Drop set (D)',fn:set('d')},{label:(s.t==='f'?'✓ ':'')+'Jusqu\'à l\'échec (F)',fn:set('f')},
      ...(s.t!=='w'?[0,1,2,3].map(v=>({label:(s.rir===v?'✓ ':'')+`Reps en réserve : ${v===3?'3 ou plus':v}`+(v===0?' (échec)':''),fn:rir(v)})):[]),
      ...(s.rir!=null&&s.rir!==''?[{label:'Effacer les reps en réserve',fn:rir(null)}]:[]),
      {label:'Supprimer la série',danger:true,fn:()=>{E.sets.splice(i,1);save();renderEditor();updateStats()}}])},
  'set-done'(u,i){toggleDone(u,+i)},
  'set-add'(u){const E=findE(u);if(!E)return;const l=E.sets[E.sets.length-1];
    E.sets.push(ui.edMode==='workout'?{t:'n',a:'',b:'',done:false,ta:l?(l.a||l.ta||''):'',tb:l?(l.b||l.tb||''):''}:{t:'n',a:l?l.a:'',b:l?l.b:''});save();renderEditor()},
  'prev-copy'(u,i){const E=findE(u);if(!E)return;const s=E.sets[+i],p=prevMatch(E,+i);if(!p||s.done)return;s.a=+p.a?fmt(p.a):'';s.b=+p.b?fmt(p.b):'';save();renderEditor()},
  'ex-open'(id){pushDetail({kind:'ex',id})},
  'p-toggle'(id){const P=ui.picker;if(P.mode==='replace')return replaceWith(id);const k=P.sel.indexOf(id);k>=0?P.sel.splice(k,1):P.sel.push(id);renderPicker(false)},
  'p-muscle'(m){ui.picker.muscle=m;renderPicker(true);const c=$('#picker .chip.on');if(c)c.scrollIntoView({inline:'center',block:'nearest'})},
  'p-confirm'(){const T=edTarget();for(const id of ui.picker.sel)T.exercises.push(newEx(id));ui.picker=null;save();renderAll();const b=$('#ed .sheet-body');if(b)b.scrollTop=b.scrollHeight},
  'p-close'(){ui.picker=null;renderPicker();renderRestBar()},
  'p-create'(){const P=ui.picker;createExerciseDlg(P.q,MUSCLES.includes(P.muscle)?P.muscle:'')},
  'p-info'(id){pushDetail({kind:'ex',id})},
  'media-mode'(){ui.mediaSplit=!ui.mediaSplit;const m=$('#media'),l=$('#media-lbl');if(m)m.classList.toggle('split',ui.mediaSplit);if(l)l.textContent=ui.mediaSplit?"Voir l'animation":'Voir les 2 positions'},
  'x-reset'(){ui.xq='';ui.xEquip='';ui.xAnimation='';ui.xMuscle='Tous';renderMain();$('#catalogue-query')?.focus()},
  'x-muscle'(m){ui.xMuscle=m;renderMain();const c=$('#main .chip.on');if(c)c.scrollIntoView({inline:'center',block:'nearest'})},
  'x-open'(id){pushDetail({kind:'ex',id})},
  'x-create'(){createExerciseDlg(ui.xq,MUSCLES.includes(ui.xMuscle)?ui.xMuscle:'')},
  'x-del'(id){confirmDlg('Supprimer cet exercice ?','Il disparaîtra de l\'annuaire. Les séances passées gardent leurs séries.','Supprimer',()=>{S.removedItems=[...(S.removedItems||[]),'custom/'+id];S.custom=S.custom.filter(x=>x.id!==id);rebuildIndex();save();ui.detail.pop();renderAll()})},
  'hist-open'(id){pushDetail({kind:'w',id})},
  'goal-set'(id){goalDlg(id)},
  'toggle-suggest'(){S.settings.suggest=!S.settings.suggest;save();renderMain()},
  plates(){plateDlg(0,20)},
  'm-nav'(d){ui.mOff=Math.max(0,(ui.mOff||0)+(+d));renderMain()},
  'meas-add'(k){measDlg(k||'Bras')},
  'meas-open'(k){pushDetail({kind:'meas',id:k})},
  'meas-del'(id){confirmDlg('Supprimer cette mesure ?','Elle sera retirée de ton suivi.','Supprimer',()=>{S.removedItems=[...(S.removedItems||[]),'measures/'+id];S.measures=S.measures.filter(x=>x.id!==id);save();renderDetail();renderMain()})},
  'w-share'(id){const w=S.history.find(w=>w.id===id);if(w)shareImage(w)},
  'install-help'(){installShown=false;maybeInstallPrompt(true)},
  'undo-set'(){const L=lastDeleted;if(!L)return;const E=findE(L.u);if(E){E.sets.splice(Math.min(L.i,E.sets.length),0,L.set);save();renderEditor();updateStats()}lastDeleted=null;$('#toast').hidden=true},
  records(){ui.rq='';pushDetail({kind:'records'})},
  programs(){pushDetail({kind:'programs'})},
  'prog-add'(i){const P=PROGRAMS[+i];const R=progRoutines(P);S.routines.push(...R);save();ui.detail=[];renderAll();ui.tab='seance';renderMain();flash(R.length>1?`${R.length} routines ajoutées`:'Routine ajoutée')},
  'onb-next'(){ui.onb.step++;renderDetail()},'onb-back'(){ui.onb.step--;renderDetail()},
  'onb-pick'(k,v){ui.onb.a[k]=v;if(ui.onb.step<ONB_Q.length){ui.onb.step++;renderDetail()}else renderDetail()},
  'onb-build'(){const kg=$('#onb-kg');if(kg)ui.onb.a.kg=kg.value;const a=ui.onb.a;if(!a.goal||!a.lvl||!a.where||!a.days){flash('Réponds à toutes les questions');return}ui.onb.prog=onbProgram(a);ui.onb.step=ONB_Q.length+1;renderDetail()},
  'onb-go'(){onbSave();const r=S.routines.find(r=>r.id===ui.onb.prog[0].id);ui.detail=[];renderDetail();ui.tab='seance';renderMain();if(r)startFrom(r,r.id)},
  'onb-done'(){onbSave();ui.detail=[];renderDetail();ui.tab='seance';renderMain();flash('Programme enregistré')},
  'onb-skip'(){S.settings.onboarded=1;save();ui.detail=[];renderDetail()},
  'onb-restore'(){S.settings.onboarded=1;save();ui.detail=[];renderDetail();ui.tab='reglages';renderMain()},
  'onb-redo'(){onbStart()},
  'fb-login'(){fbSignIn()},'fb-push'(){if(!fbOn()){flash('Connexion à Google en cours, réessaie dans un instant');return}fbPush('flash')},
  async 'fb-pull'(){
    if(!fbOn())return flash('Connexion requise');
    const owner=fbUser.uid;
    try{
      const data=await fbRead();
      if(!fbOn()||fbUser.uid!==owner)return;
      if(!data)return flash('Aucune sauvegarde sur ce compte.');
      fbConflict(data.history.length)
    }catch(e){flash(fbErr(e))}
  },
  'fb-delete'(){confirmDlg('Supprimer ton compte ?','Ta sauvegarde en ligne et ton profil du classement seront définitivement supprimés. Tes séances restent sur ce téléphone.','Supprimer définitivement',()=>fbDeleteAccount())},
  'fb-off'(){confirmDlg('Se déconnecter de Google ?','Ta sauvegarde reste sur ton compte. Ce téléphone arrêtera simplement de se synchroniser.','Se déconnecter',()=>fbSignOut())},
  'sync-retry'(){flash('Envoi en cours…');fbPush('flash')},
  'sync-later'(){S.settings.syncNag=Date.now()+2*864e5;save();renderMain()},
  'bkp-later'(){S.settings.backupSnooze=Date.now()+3*864e5;save();renderMain()},
  'body-add'(){bodyDlg()},
  'body-open'(){pushDetail({kind:'body'})},
  'body-del'(id){confirmDlg('Supprimer cette pesée ?','Elle sera retirée de ton suivi.','Supprimer',()=>{S.removedItems=[...(S.removedItems||[]),'body/'+id];S.body=S.body.filter(b=>b.id!==id);save();renderDetail();renderMain()})},
  'cal-nav'(d){const now=new Date();const m=ui.calMonth?new Date(ui.calMonth):new Date(now.getFullYear(),now.getMonth(),1);m.setMonth(m.getMonth()+(+d));ui.calMonth=m.getTime();renderMain()},
  'cal-day'(k){const[y,mo,d]=k.split('-').map(Number);const L=S.history.filter(w=>{const x=new Date(w.start);return x.getFullYear()===y&&x.getMonth()===mo&&x.getDate()===d});
    if(L.length===1)return pushDetail({kind:'w',id:L[0].id});openSheet(cap(fmtDay(new Date(y,mo,d).getTime())),L.map(w=>({label:`${w.name} · ${fmtHour(w.start)}`,fn:()=>pushDetail({kind:'w',id:w.id})})))},
  'd-close'(){ui.detail.pop();renderDetail();renderRestBar()},
  'w-redo'(id){const w=S.history.find(w=>w.id===id);if(w)ensureNoActive(()=>startFrom({name:w.name,exercises:w.exercises},null))},
  'w-routine'(id){const w=S.history.find(w=>w.id===id);if(w){routineFrom(w);flash('Routine créée')}},
  'w-del'(id){confirmDlg('Supprimer la séance ?','Elle sera retirée de ton historique et de tes records.','Supprimer',()=>{forgetWorkout(id);save();ui.detail.pop();renderAll()})},
  'rest-adj'(d){const r=S.active&&S.active.rest;if(!r)return;d=+d;r.end+=d*1000;r.total=Math.max(1,r.total+d);if(r.end<=Date.now())S.active.rest=null;save();renderRestBar();tick();restSync()},
  'rest-skip'(){if(S.active)S.active.rest=null;save();renderRestBar();renderResume();restSync()},
  'month-pdf'(k){monthPdf(k)},
  year(y){y=+y;if(ui.detail.length&&ui.detail[ui.detail.length-1].kind==='year')ui.detail.pop();pushDetail({kind:'year',id:y})},
  'year-share'(y){yearShare(+y)},
  'year-story'(y){yearStory(+y)},
  'month'(k){if(ui.detail.length&&ui.detail[ui.detail.length-1].kind==='month'){ui.detail[ui.detail.length-1].id=k;renderDetail()}else pushDetail({kind:'month',id:k})},
  'wu-start'(){warmStart()},'wu-pause'(){if(!WU)return;WU.paused=!WU.paused;renderDetail();warmDraw()},'wu-go'(d){warmGo(+d)},
  'wu-close'(){if(WU)clearInterval(WU.t);WU=null;ui.detail=ui.detail.filter(x=>x.kind!=='warm');renderDetail();renderRestBar()},
  'vid-set'(id){vidDlg(id)},
  'restore'(){restoreDlg()},
  'bk-pick'(src,k){k=decodeURIComponent(k);confirmDlg('Revenir à cette version ?','Tes données actuelles seront remplacées par celles de cette copie. Une copie de la version actuelle est faite avant, au cas où.','Restaurer',()=>bkRestore(src,k))},
  'dl-start'(){S.settings.deloadUntil=Date.now()+7*864e5;S.settings.deloadLast=Date.now();save();renderMain();flash('Semaine de décharge lancée')},
  'dl-stop'(){S.settings.deloadUntil=0;save();renderMain()},'dl-later'(){S.settings.deloadSnooze=Date.now()+14*864e5;save();renderMain()},
  'rec-open'(){pushDetail({kind:'rec'})},'badges-open'(){pushDetail({kind:'badges'})},'plan-open'(){pushDetail({kind:'plan'})},
  'plan-clear'(){S.plan={};save();renderDetail();renderMain()},
  'tb-open'(){pushDetail({kind:'tb'})},
  'tb-per'(k){tbEtat().per=k;renderDetail()},
  'tb-quoi'(k){tbEtat().quoi=k;renderDetail()},
  'tb-share'(){const E=tbEtat(),t=tbBilan(E.per,E.perso);
    if(navigator.share)navigator.share({text:t}).catch(()=>{});
    else if(navigator.clipboard)navigator.clipboard.writeText(t).then(()=>flash('Bilan copié')).catch(()=>flash('Copie impossible'));
    else flash('Partage indisponible')},
  'tb-csv'(){const E=tbEtat(),b=tbBornes(E.per,E.perso);
    const blob=new Blob(['\ufeff'+tbCSV(b.de,b.a)],{type:'text/csv;charset=utf-8'});
    const a=document.createElement('a');a.href=URL.createObjectURL(blob);
    a.download='carnet-de-fonte-'+new Date().toISOString().slice(0,10)+'.csv';
    document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),4000);flash('Export CSV')},
  'pg-open'(){const p=pgActif();if(p)pushDetail({kind:'pg',id:p.id});else pushDetail({kind:'programs'})},
  'pg-new'(){pgNewDlg()},
  'pg-detail'(id){pushDetail({kind:'pg',id})},
  'pg-dup'(id){const p=pgDupliquer(id);if(p){flash('Programme dupliqué');ui.detail=[];pushDetail({kind:'pg',id:p.id});renderMain()}},
  'pg-del'(id){const p=pgListe().find(x=>x.id===id);if(!p)return;
    confirmDlg('Supprimer ce programme ?',`« ${p.name} » sera supprimé sur tous tes appareils. Tes séances faites et tes routines ne changent pas.`,'Supprimer',()=>pgSupprimer(id))},
  'pg-statut'(id,st){pgStatut(id,st);renderDetail();renderMain();flash(st==='actif'?'Programme repris':st==='suspendu'?'Programme suspendu':'Programme archivé')},
  'pg-move'(id,cle){pgMoveDlg(id,cle)},
  'gen-open'(z){closeDlg();genDlg(z&&GEN_ZONES[z]?z:null)},
  'gen-swap'(i){const W=ui.gen;if(!W)return;i=+i;const e=W.exercises[i];if(!e||!ui.genOptions)return;const used=new Set(W.exercises.map(x=>x.exId));const allowed=generatorEquipment(ui.genOptions);const alt=suggestReplace(e.exId,6,x=>allowed.has(x.equip)&&!used.has(x.id));if(!alt.length){flash('Pas d\'autre exercice équivalent');return}
    const X=alt[Math.floor(Math.random()*Math.min(3,alt.length))];e.exId=X.id;genShow(ui.genOptions,W)},
  'rp-pick'(id){replaceWith(id)},
  'lb-setup'(){lbSetupDlg()},'lb-add'(){lbAddDlg()},'lb-invite'(){lbInviteDlg()},'lb-refresh'(){lbRefresh(true);flash('Actualisation…')},
  'lb-tab'(k){ui.lbTab=k;renderDetail()},'lb-sort'(t,k){ui.lbSort=Object.assign({},ui.lbSort,{[t]:k});try{localStorage.setItem('fonte-lbsort',JSON.stringify(ui.lbSort))}catch(e){}renderDetail()},
  'lb-del'(id){const f=(S.friends||[]).find(f=>f.id===id);confirmDlg('Retirer ce pote ?',`${(lbFriends[id]&&lbFriends[id].p&&lbFriends[id].p.name)||(f&&f.name)||'Ce pote'} ne sera plus dans ton classement.`,'Retirer',async()=>{if(!fbOn())return flash('Connexion requise');try{const b=FB.fs.writeBatch(FB.D);revokePair(b,fbUser.uid,id);await b.commit()}catch(e){return flash('Retrait non enregistré')}delete lbFriends[id];S.friends=S.friends.filter(f=>f.id!==id);save();renderDetail()})},
  'lb-off'(){confirmDlg('Quitter le classement ?','Ton profil sera supprimé et tes potes ne verront plus tes stats.','Quitter',async()=>{if(S.settings.lbFb)try{await lbLeave()}catch(e){return flash('Retrait non enregistré')}S.settings.lbFb=false;save();renderDetail();flash('Tu as quitté le classement')})},
  'lb-open'(){pushDetail({kind:'lb'});lbRefresh()},
  'lb-accept'(id){lbAnswer(id,true)},'lb-decline'(id){lbAnswer(id,false)},'lb-request'(id){lbNotify(id).then(ok=>flash(ok?'Invitation envoyée':'Connexion requise')).catch(()=>flash('Envoi impossible'))},

  'toggle-rare'(){S.settings.showRare=!S.settings.showRare;save();renderMain()},
  'dl-media'(){downloadMedia();const e=$('#dl-lbl');if(e)e.textContent='Téléchargement…'},
  'fav'(id){const i=S.fav.indexOf(id);if(i<0)S.fav.push(id);else S.fav.splice(i,1);save();renderDetail();if(ui.tab==='exercices')renderXList();flash(i<0?'Ajouté aux favoris':'Retiré des favoris')},
  'toggle-remind'(){const R=S.settings.remind=Object.assign({at:'18:00'},S.settings.remind);R.on=!R.on;save();renderMain();if(R.on)askNotif();remindSync();if(R.on)flash('Rappels activés')},
  'toggle-crash'(){S.settings.noCrash=!S.settings.noCrash;save();renderMain();crashSetup()},
  'toggle-sound'(){S.settings.sound=!S.settings.sound;save();renderMain();if(S.settings.sound){ensureAudio();beep()}},
  export(){const txt=JSON.stringify(portable(S));openDlg({title:'Exporter mes données',html:`<p class="dtext">Garde ce texte ou ce fichier en lieu sûr. Il contient tes séances, routines et exercices perso.</p><textarea id="exp" class="ta" readonly rows="5">${esc(txt)}</textarea>`,
    buttons:[{label:'Copier',kind:'primary',fn:()=>{copyText(txt);return false}},...(NATIVE?[{label:'Enregistrer le fichier',kind:'soft',fn:()=>{nativeExport(txt);return false}}]:document.querySelector('link[rel="manifest"]')?[{label:'Télécharger le fichier',kind:'soft',fn:()=>{download(txt);return false}}]:[]),{label:'Fermer',kind:'soft'}]})},
  'import-file'(){$('#fileIn').click()},
  'hevy-file'(){$('#hevyIn').click()},
  'import-paste'(){openDlg({title:'Coller une sauvegarde',html:`<p class="dtext">Colle ici le texte exporté depuis l'app.</p><textarea id="imp" class="ta" rows="6" autofocus></textarea>`,buttons:[{label:'Importer',kind:'primary',fn:()=>{const v=$('#imp').value.trim();if(!v)return false;applyImport(v)}},{label:'Annuler',kind:'soft'}]})},
  wipe(){confirmDlg('Tout effacer ?','Séances, routines et exercices perso seront supprimés de ce téléphone. Exporte d\'abord si tu veux les garder.','Tout effacer',async()=>{if(!await checkpoint('effacement'))return;S=defaultState();rebuildIndex();save();ui.editorOpen=false;ui.picker=null;ui.detail=[];renderAll();flash('Données effacées')})},
  modal(i){const m=MODAL;if(!m)return;const it=(m.kind==='sheet'?m.items:m.buttons)[+i];if(!it)return;if(m.kind==='sheet'){closeDlg();it.fn&&it.fn();return}const r=it.fn?it.fn():undefined;if(r!==false&&MODAL===m)closeDlg()},
  'modal-close'(){closeDlg()}
};
document.addEventListener('click',e=>{const el=e.target.closest('[data-act]');if(!el||el.disabled)return;const[a,...args]=el.dataset.act.split(':');const fn=ACTS[a];if(fn){e.preventDefault();fn(...args)}});
document.addEventListener('input',e=>{const el=e.target,f=el.dataset&&el.dataset.f;if(!f||el.tagName==='SELECT')return;
  if(f==='a'||f==='b'){const E=findE(el.dataset.u);if(!E)return;const s=E.sets[+el.dataset.i];if(!s)return;s[f]=el.value.replace(/[^0-9.,]/g,'');if(s[f]!==el.value)el.value=s[f];saveSoon();updateStats()}
  else if(f==='note'){const E=findE(el.dataset.u);if(E){E.note=el.value;saveSoon()}autosize(el)}
  else if(f==='wnote'){if(S.active){S.active.note=el.value;saveSoon()}autosize(el)}
  else if(f==='rq'){ui.rq=el.value;const L=$('#detail');if(L){const pos=el.selectionStart;renderDetail();const n=$('#rq');if(n){n.focus();try{n.setSelectionRange(pos,pos)}catch(e){}}}}
  else if(f==='ename'){const T=edTarget();if(T){T.name=el.value;saveSoon()}}
  else if(f==='pq'){ui.picker.q=el.value;renderPicker(false)}
  else if(f==='xq'){ui.xq=el.value;renderXList()}});
document.addEventListener('change',e=>{const el=e.target,f=el.dataset&&el.dataset.f;
  if(f==='rest'){const E=findE(el.dataset.u);if(E){E.rest=+el.value;save()}}
  else if(f==='pequip'){ui.picker.equip=el.value;renderPicker(false)}
  else if(f==='xequip'){ui.xEquip=el.value;renderXList()}
  else if(f==='xanimation'){ui.xAnimation=el.value;renderXList()}
  else if(f==='defrest'){S.settings.rest=+el.value;touchPrefs();save()}
  else if(f==='replo'){S.settings.repLo=+el.value;if(S.settings.repHi<=S.settings.repLo)S.settings.repHi=S.settings.repLo+2;save();renderMain()}
  else if(f==='rephi'){S.settings.repHi=+el.value;if(S.settings.repLo>=S.settings.repHi)S.settings.repLo=Math.max(1,S.settings.repHi-2);save();renderMain()}
  else if(f==='theme'){S.settings.theme=el.value;touchPrefs();save();applyTheme()}
  else if(f.startsWith('col-in:')){const[,cid,eid]=f.split(':');colBascule(cid,eid);renderXList()}
  else if(f.startsWith('kpi:')){const k=homeKpis();k[+f.slice(4)]=el.value;S.settings.kpis=k;touchPrefs();save();renderMain()}
  else if(f==='tb-de'||f==='tb-a'){const E=tbEtat();E.perso[f==='tb-de'?'de':'a']=el.value;renderDetail()}
  else if(f&&f.startsWith('pg-done:')){const[,id,sem,j]=f.split(':');pgCocher(id,sem+':'+j,el.checked);renderDetail();renderMain()}
  else if(f&&f.startsWith('pg-kind:')){const p=pgListe().find(x=>x.id===f.slice(8));if(p){p.prog=Object.assign({},p.prog,{kind:el.value});save();renderDetail();renderMain()}}
  else if(f&&f.startsWith('pg-step:')){const p=pgListe().find(x=>x.id===f.slice(8));if(p){p.prog=Object.assign({},p.prog,{step:num(el.value)||0});save();renderMain()}}
  else if(f&&f.startsWith('plan:')){S.plan=S.plan||{};const i=+f.slice(5);if(el.value)S.plan[i]=el.value;else delete S.plan[i];save();renderMain();remindSync()}
  else if(f==='weekgoal'){S.settings.weekGoal=+el.value;save()}
  else if(f==='lang'){S.settings.lang=el.value;save();setTimeout(()=>location.reload(),100)}
  else if(f==='remindat'){S.settings.remind=Object.assign({on:true},S.settings.remind,{at:el.value||'18:00'});save();remindSync()}
  else if(el.id==='hevyIn'){const file=el.files&&el.files[0];el.value='';if(!file)return;const r=new FileReader();r.onload=()=>hevyImport(String(r.result));r.onerror=()=>flash('Lecture du fichier impossible');r.readAsText(file)}
  else if(el.id==='fileIn'){const file=el.files&&el.files[0];el.value='';if(!file)return;const r=new FileReader();r.onload=()=>applyImport(String(r.result));r.onerror=()=>flash('Lecture du fichier impossible');r.readAsText(file)}});
document.addEventListener('keydown',e=>{if(e.key==='Escape'){if(MODAL)closeDlg();else if(ui.detail.length)ACTS['d-close']();else if(ui.picker)ACTS['p-close']()}
  if(e.key==='Enter'&&e.target.classList&&e.target.classList.contains('sin')){e.preventDefault();const all=[...document.querySelectorAll('#ed .sin')];const k=all.indexOf(e.target);if(k>=0&&all[k+1])all[k+1].focus();else e.target.blur()}});

/* ================= Thème ================= */
const ACCENTS={rouge:{n:'Rouge',l:'#C62F2A',d:'#EE4B3F',sl:'#F7E2E0',sd:'#3A1D1B'},bleu:{n:'Bleu',l:'#2563C9',d:'#5B8DEF',sl:'#E1EAF8',sd:'#1A2740'},
  vert:{n:'Vert',l:'#1E8A4C',d:'#3FBF73',sl:'#DFF1E6',sd:'#16301F'},orange:{n:'Orange',l:'#C45F12',d:'#F08A3C',sl:'#F8E6D7',sd:'#3A2516'},
  violet:{n:'Violet',l:'#7041C4',d:'#A07BF0',sl:'#EAE2F8',sd:'#2A2140'},rose:{n:'Rose',l:'#C2336F',d:'#F06AA0',sl:'#F8E0EA',sd:'#3A1B28'},
  cyan:{n:'Turquoise',l:'#0E7F8C',d:'#2FC0CF',sl:'#DDF1F3',sd:'#15303A'}};
/* L'appli n'a plus qu'une identité : noir et rouge. On ignore un accent choisi
   avant la 6.2 plutôt que de le supprimer, pour pouvoir revenir en arrière. */
const accentHex=k=>ACCENTS.rouge[k];
function isDark(){const t=S.settings.theme||'auto';return t==='dark'||(t==='auto'&&matchMedia('(prefers-color-scheme: dark)').matches)}
function applyAccent(){const r=document.documentElement.style,A=ACCENTS[S.settings.accent];if(!A||S.settings.accent==='rouge'){r.removeProperty('--accent');r.removeProperty('--accent-soft');r.removeProperty('--accent-text');return}
  const d=isDark();r.setProperty('--accent',d?A.d:A.l);r.setProperty('--accent-soft',d?A.sd:A.sl);r.setProperty('--accent-text',d?A.d:A.l)}
try{matchMedia('(prefers-color-scheme: dark)').addEventListener('change',applyAccent)}catch(e){}
function applyTheme(){const t=S.settings.theme||'auto';const r=document.documentElement;if(t==='auto')delete r.dataset.theme;else r.dataset.theme=t;applyAccent();
  document.querySelectorAll('meta[name="theme-color"]').forEach(m=>{if(t==='auto'){m.content=m.media&&m.media.includes('dark')?'#0E1012':'#F1F3F5'}else m.content=t==='dark'?'#0E1012':'#F1F3F5'})}

/* ================= Records en direct ================= */
function histBest(exId,excludeE,excludeI){const X=ex(exId);const sets=S.history.flatMap(w=>w.exercises.filter(e=>e.exId===exId).flatMap(e=>e.sets)).filter(s=>s.t!=='w');
  const live=S.active?S.active.exercises.filter(e=>e.exId===exId).flatMap(e=>e.sets.filter((s,i)=>s.done&&s.t!=='w'&&!(e===excludeE&&i===excludeI)).map(s=>({a:num(s.a)||0,b:num(s.b)||0}))):[];
  return{hist:sets.length,all:sets.concat(live),type:X.type}}
function checkRecord(E,i){const s=E.sets[i];if(s.t==='w')return null;const{hist,all,type}=histBest(E.exId,E,i);if(!hist)return null;const a=num(s.a)||0,b=num(s.b)||0;
  if(type==='w'){if(!(a>0&&b>0))return null;const ma=Math.max(0,...all.filter(x=>(+x.b||0)>0).map(x=>+x.a||0));const me=Math.max(0,...all.filter(x=>(+x.a||0)>0&&(+x.b||0)>0).map(x=>e1rm(+x.a,+x.b)));
    if(a>ma)return{kind:'Poids max',val:`${fmt(a)} kg × ${b}`};if(e1rm(a,b)>me+0.05)return{kind:'1RM estimé',val:`${Math.round(e1rm(a,b))} kg (${fmt(a)} × ${b})`};return null}
  if(type==='c'){const m=Math.max(0,...all.map(x=>+x.a||0));return a>m?{kind:'Distance max',val:fmt(a)+' km'}:null}
  const m=Math.max(0,...all.map(x=>+x.b||0));return b>m?{kind:type==='t'?'Durée max':'Reps max',val:type==='t'?fmtSec(b):b+' reps'}:null}
function celebrate(X,r){vib('pr');
  if(S.settings.sound&&actx){try{const t0=actx.currentTime;[523,659,784,1047].forEach((f,i)=>{const o=actx.createOscillator(),g=actx.createGain();o.type='triangle';o.frequency.value=f;g.gain.setValueAtTime(.0001,t0+i*.09);g.gain.exponentialRampToValueAtTime(.35,t0+i*.09+.02);g.gain.exponentialRampToValueAtTime(.0001,t0+i*.09+.35);o.connect(g).connect(actx.destination);o.start(t0+i*.09);o.stop(t0+i*.09+.4)})}catch(e){}}
  const old=$('#prfx');if(old)old.remove();const box=document.createElement('div');box.id='prfx';box.setAttribute('role','status');
  box.innerHTML=`<canvas></canvas><div class="prbanner"><span class="prb-ic">${icon('trophy')}</span><span><b>Nouveau record&nbsp;!</b><span>${esc(X.name)}</span><em>${esc(r.kind)} · ${esc(r.val)}</em></span></div>`;document.body.appendChild(box);
  const reduce=window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches;
  if(!reduce){const cv=box.querySelector('canvas'),c=cv.getContext('2d');const W=cv.width=innerWidth*devicePixelRatio,H=cv.height=innerHeight*devicePixelRatio;const cols=['#EE4B3F','#6A97F2','#E5AE22','#55C985','#ECEEF0'];
    const P=Array.from({length:140},()=>({x:W/2+(Math.random()-.5)*W*.3,y:H*.35,vx:(Math.random()-.5)*18*devicePixelRatio,vy:(-Math.random()*16-6)*devicePixelRatio,r:Math.random()*Math.PI,vr:(Math.random()-.5)*.3,w:(6+Math.random()*6)*devicePixelRatio,h:(10+Math.random()*8)*devicePixelRatio,c:cols[Math.floor(Math.random()*5)]}));
    const t0=performance.now();(function f(t){const k=(t-t0)/1000;c.clearRect(0,0,W,H);for(const p of P){p.vy+=.55*devicePixelRatio;p.vx*=.99;p.x+=p.vx;p.y+=p.vy;p.r+=p.vr;c.save();c.translate(p.x,p.y);c.rotate(p.r);c.globalAlpha=Math.max(0,1-k/2.2);c.fillStyle=p.c;c.fillRect(-p.w/2,-p.h/2,p.w,p.h);c.restore()}if(k<2.3&&box.isConnected)requestAnimationFrame(f)})(t0)}
  setTimeout(()=>box.classList.add('out'),2600);setTimeout(()=>box.remove(),3100)}

/* ================= Page records ================= */
function recordsList(){const out=[];const ids=new Set(S.history.flatMap(w=>w.exercises.map(e=>e.exId)));
  for(const id of ids){const X=ex(id);let best=null,bt=0,e1=0,et=0,mb=0;
    for(const w of S.history)for(const e of w.exercises){if(e.exId!==id)continue;for(const s of e.sets){if(s.t==='w')continue;const a=+s.a||0,b=+s.b||0;
      if(X.type==='w'){if(b>0&&(!best||a>best.a||(a===best.a&&b>best.b))){best={a,b};bt=w.start}if(a>0&&b>0&&e1rm(a,b)>e1){e1=e1rm(a,b);et=w.start}}
      else{const v=X.type==='c'?a:b;if(v>mb){mb=v;bt=w.start}}}}
    if(X.type==='w'&&best)out.push({X,main:`${fmt(best.a)} kg × ${best.b}`,sub:e1?`1RM ~${Math.round(e1)} kg`:'',t:bt,sort:e1||best.a});
    else if(mb)out.push({X,main:X.type==='t'?fmtSec(mb):X.type==='c'?fmt(mb)+' km':mb+' reps',sub:'',t:bt,sort:mb})}
  return out}
function recordsHTML(){const L=recordsList();const q=hkey(ui.rq||'');const F=q?L.filter(r=>hkey(r.X.name+' '+r.X.muscle).includes(q)):L;const by={};for(const r of F)(by[r.X.muscle]=by[r.X.muscle]||[]).push(r);
  const order=MUSCLES.filter(m=>by[m]);const recent=L.slice().sort((a,b)=>b.t-a.t).slice(0,4);
  return`<div class="sheet-head"><button class="btn-ghost" data-act="d-close">${icon('chev-down')}Fermer</button><div class="sh-title">Mes records</div><span style="width:70px"></span></div>
  <div class="sheet-body"><div class="wrapx dwrap">
  ${L.length?`<section class="dsec"><span class="k">Derniers records</span><div class="rec">${recent.map(r=>`<button class="rcell" data-act="ex-open:${r.X.id}"><span class="k">${esc(r.X.name)}</span><span class="v">${esc(r.main)}</span><span class="sub">${esc(cap(fmtShort(r.t)))}</span></button>`).join('')}</div></section>
  <label class="search">${icon('search')}<input type="search" id="rq" data-f="rq" value="${esc(ui.rq||'')}" placeholder="Rechercher un exercice" autocomplete="off" aria-label="Rechercher"></label>
  <div id="rlist">${order.map(m=>`<section class="dsec"><h2>${esc(m)}</h2>${by[m].sort((a,b)=>a.X.name.localeCompare(b.X.name,'fr')).map(r=>`<button class="xi" data-act="ex-open:${r.X.id}">${avHTML(r.X,'sm')}<span class="xt"><span class="t">${esc(r.X.name)}</span><span class="s">${esc(r.sub?r.sub+' · ':'')}${esc(fmtShort(r.t))} ${new Date(r.t).getFullYear()}</span></span><b class="num rmain">${esc(r.main)}</b></button>`).join('')}</section>`).join('')||'<p class="dtext">Aucun résultat.</p>'}</div>`
  :'<div class="empty"><b>Pas encore de record</b>Termine une séance pour voir tes meilleures performances ici.</div>'}
  </div></div>`}

/* ================= Statistiques ================= */
function weekStreaks(){const wk=new Set(S.history.map(w=>monday(w.start)));if(!wk.size)return{cur:0,best:0};const W=7*864e5;let best=0,run=0,prev=null;
  for(const m of [...wk].sort((a,b)=>a-b)){run=prev!==null&&Math.abs(m-prev-W)<36e5*2?run+1:1;best=Math.max(best,run);prev=m}
  let cur=0,m=monday(Date.now());if(!wk.has(m))m-=W;while([...wk].some(x=>Math.abs(x-m)<36e5*2)){cur++;m-=W}return{cur,best}}
function statsHTML(){const H=S.history;if(!H.length)return'';const vol=H.reduce((a,w)=>a+wVolume(w),0),dur=H.reduce((a,w)=>a+(w.end-w.start),0);const st=weekStreaks();
  const now=new Date();const months=[];for(let k=5;k>=0;k--){const d=new Date(now.getFullYear(),now.getMonth()-k,1);months.push(d)}
  const data=months.map((d,i)=>{const e=new Date(d.getFullYear(),d.getMonth()+1,1).getTime();const L=H.filter(w=>w.start>=d.getTime()&&w.start<e);return{d,n:L.length,v:L.reduce((a,w)=>a+wVolume(w),0)}});
  const mx=Math.max(1,...data.map(x=>x.v)),Wd=330,Hd=120,top=18,bot=20,step=(Wd-10)/6,bw=Math.min(34,step-12);
  const bars=data.map((x,i)=>{const h=x.v?Math.max(4,x.v/mx*(Hd-top-bot)):3;const X0=5+i*step+(step-bw)/2,y=Hd-bot-h;return`<rect x="${X0.toFixed(1)}" y="${y.toFixed(1)}" width="${bw}" height="${h.toFixed(1)}" rx="5" class="${i===5?'b-on':'b-off'}"/>${x.n?`<text x="${(X0+bw/2).toFixed(1)}" y="${(y-5).toFixed(1)}" text-anchor="middle" class="tv">${x.n}</text>`:''}<text x="${(X0+bw/2).toFixed(1)}" y="${Hd-5}" text-anchor="middle" class="tx">${esc(x.d.toLocaleDateString(LOC,{month:'short'}))}</text>`}).join('');
  return`<section class="card stats"><div class="sec-in"><b class="sth">Statistiques</b><button class="btn-ghost" data-act="tb-open">Tableau de bord</button></div>
  <div class="stg"><div><span class="k">Séances</span><span class="v">${H.length}</span></div><div><span class="k">Volume total</span><span class="v">${vol>=1e5?fmt(Math.round(vol/100)/10)+' t':fmtVol(vol)}</span></div><div><span class="k">Temps total</span><span class="v">${Math.round(dur/36e5)} h</span></div>
  <div><span class="k">Semaines d'affilée</span><span class="v">${st.cur}</span></div><div><span class="k">Record d'affilée</span><span class="v">${st.best} sem.</span></div><div><span class="k">Moyenne / sem.</span><span class="v">${fmt(Math.round(H.length/Math.max(1,(Date.now()-H[H.length-1].start)/(7*864e5))*10)/10)}</span></div></div>
  <span class="k">Volume par mois (nombre de séances au-dessus)</span><svg class="chart" viewBox="0 0 ${Wd} ${Hd}" role="img" aria-label="Volume par mois sur 6 mois">${bars}</svg></section>`}



/* ================= Tableau de bord : periodes et agregats =================
   Rien n'est recalcule a partir de zero : on s'appuie sur wVolume, bestFor, plateauFor,
   trendOf, weekStreaks et bodySVG, deja en place. Ici on ne fait que decouper le temps
   et agreger. Les estimations restent presentees comme des reperes, jamais comme des
   certitudes : c'est une regle de l'appli, pas un detail de redaction. */
const TB_PER = {
  semaine:   {nom: 'Semaine',     jours: 7},
  mois:      {nom: 'Mois',        jours: 30},
  trimestre: {nom: 'Trimestre',   jours: 91},
  annee:     {nom: 'Année',       jours: 365},
  perso:     {nom: 'Personnalisée', jours: 0}
};

/* Bornes de la periode courante et de la precedente, pour la comparaison. */
function tbBornes(cle, perso) {
  const fin = Date.now();
  if (cle === 'perso' && perso && perso.de && perso.a) {
    /* les champs date rendent « AAAA-MM-JJ » : on convertit ici, l'interface garde le texte */
    const de = new Date(perso.de + 'T00:00:00').getTime();
    const a = new Date(perso.a + 'T00:00:00').getTime() + 864e5 - 1;
    if (!(de > 0) || !(a > de)) return tbBornes('mois');
    const d = Math.max(864e5, a - de);
    return {de, a, avDe: de - d, avA: de - 1, jours: Math.round(d / 864e5)};
  }
  /* « personnalisee » sans dates valides n'a pas de duree : on retombe sur le mois
     plutot que de calculer une periode vide. */
  const j = (cle === 'perso' ? TB_PER.mois : (TB_PER[cle] || TB_PER.mois)).jours, d = j * 864e5;
  return {de: fin - d, a: fin, avDe: fin - 2 * d, avA: fin - d - 1, jours: j};
}
const tbSeances = (de, a) => S.history.filter(w => w.start >= de && w.start <= a);

/* Les trois mesures suivies : volume, repetitions, charge maximale. */
function tbMesures(L) {
  let vol = 0, reps = 0, top = 0, series = 0, duree = 0;
  for (const w of L) {
    vol += wVolume(w); duree += (w.end - w.start);
    for (const e of w.exercises) for (const x of e.sets) {
      series++;
      if (x.t !== 'w') reps += (+x.b || 0);
      top = Math.max(top, +x.a || 0);
    }
  }
  return {n: L.length, vol, reps, top, series, duree};
}

/* Une variation n'a de sens que si la periode precedente existe vraiment. */
function tbEcart(ap, av) {
  if (!av) return null;
  return Math.round((ap - av) / av * 100);
}

/* Volume par groupe musculaire : sert au tableau et a la carte anatomique. */
function tbParMuscle(L) {
  const m = {};
  for (const w of L) for (const e of w.exercises) {
    const X = ex(e.exId); if (!X) continue;
    let v = 0;
    for (const x of e.sets) v += (+x.a || 0) * (+x.b || 0) || (+x.b || 0);
    m[X.muscle] = (m[X.muscle] || 0) + v;
  }
  return m;
}

/* Regularite : combien de semaines de la periode ont au moins une seance. */
function tbRegularite(de, a) {
  const sem = new Set(tbSeances(de, a).map(w => monday(w.start)));
  const total = Math.max(1, Math.round((a - de) / (7 * 864e5)));
  return {faites: sem.size, total, pct: Math.min(100, Math.round(sem.size / total * 100))};
}

/* Serie temporelle pour les graphiques : un point par semaine ou par mois. */
function tbSerie(de, a, quoi) {
  const jours = (a - de) / 864e5, parMois = jours > 120;
  const pts = [], curseur = new Date(de);
  if (parMois) curseur.setDate(1);
  let t = parMois ? curseur.getTime() : monday(de);
  while (t <= a) {
    const suiv = parMois ? new Date(new Date(t).getFullYear(), new Date(t).getMonth() + 1, 1).getTime() : t + 7 * 864e5;
    const M = tbMesures(tbSeances(t, Math.min(suiv - 1, a)));
    pts.push({t, v: quoi === 'reps' ? M.reps : quoi === 'charge' ? M.top : M.vol,
      l: parMois ? new Date(t).toLocaleDateString(LOC, {month: 'short'}) : fmtShort(t)});
    t = suiv;
  }
  return pts;
}

/* Stagnations : on reutilise plateauFor, applique aux exercices vraiment pratiques.
   Le message explique sur quoi il se fonde et ce qu'on peut faire — rien d'automatique. */
function tbStagnations(limite) {
  const vus = {}, out = [];
  for (const w of S.history.slice(0, 60)) for (const e of w.exercises) vus[e.exId] = (vus[e.exId] || 0) + 1;
  for (const id of Object.keys(vus)) {
    if (vus[id] < 4) continue;
    const pl = plateauFor(id); if (!pl) continue;
    const X = ex(id); if (!X) continue;
    out.push({id, nom: X.name, n: pl.n, dl: pl.dl});
  }
  out.sort((a, b) => b.n - a.n);
  return out.slice(0, limite || 4);
}

/* Bilan partageable : un texte court, sans jargon, que l'utilisateur relit avant d'envoyer. */
function tbBilan(cle, perso) {
  const b = tbBornes(cle, perso), M = tbMesures(tbSeances(b.de, b.a)), A = tbMesures(tbSeances(b.avDe, b.avA));
  const e = tbEcart(M.vol, A.vol), r = tbRegularite(b.de, b.a);
  const L = [`Carnet de fonte · ${TB_PER[cle] ? TB_PER[cle].nom.toLowerCase() : 'période'}`,
    `${M.n} séance${M.n > 1 ? 's' : ''} · ${fmtVol(M.vol)} soulevés · ${M.series} séries`];
  if (e !== null) L.push(`Volume ${e >= 0 ? '+' : ''}${e} % par rapport à la période précédente`);
  L.push(`Régularité : ${r.faites} semaine${r.faites > 1 ? 's' : ''} sur ${r.total}`);
  const P = (S.history.filter(w => w.start >= b.de).flatMap(w => w.prs || [])).length;
  if (P) L.push(`${P} record${P > 1 ? 's' : ''} personnel${P > 1 ? 's' : ''}`);
  return L.join('\n');
}

/* Export : un CSV lisible dans un tableur, a cote de l'export JSON complet deja present. */
function tbCSV(de, a) {
  const L = [['date', 'seance', 'exercice', 'muscle', 'serie', 'charge_kg', 'repetitions', 'volume'].join(';')];
  for (const w of tbSeances(de, a).slice().reverse()) {
    const d = new Date(w.start).toISOString().slice(0, 10);
    for (const e of w.exercises) {
      const X = ex(e.exId);
      e.sets.forEach((x, i) => L.push([d, (w.name || '').replace(/[;\n]/g, ' '),
        (X ? X.name : e.exId).replace(/[;\n]/g, ' '), X ? X.muscle : '', i + 1,
        (+x.a || 0), (+x.b || 0), ((+x.a || 0) * (+x.b || 0)) || 0].join(';')));
    }
  }
  return L.join('\n');
}


/* ================= Tableau de bord ================= */
function tbEtat() {
  ui.tb = ui.tb || {per: 'mois', quoi: 'volume', cmp: true, perso: {de: '', a: ''}};
  return ui.tb;
}
function tbTuile(k, v, ecart, suffixe) {
  const fl = ecart === null || ecart === undefined ? '' :
    `<span class="tb-d ${ecart > 0 ? 'up' : ecart < 0 ? 'down' : ''}">${ecart > 0 ? '+' : ''}${ecart} %</span>`;
  return `<div class="tb-tuile"><span class="k">${k}</span><span class="v">${v}${suffixe || ''}</span>${fl}</div>`;
}
function tbChartHTML(pts, unite) {
  if (pts.length < 2) return `<p class="dtext" style="font-size:14px">Deux périodes au moins sont nécessaires pour tracer une courbe.</p>`;
  return chartSVG(pts.map(x => ({t: x.t, v: x.v})), unite);
}
/* Carte anatomique des muscles travailles : on reutilise bodySVG en lui passant une
   classe calculee sur le volume de la periode plutot que sur la fatigue. */
function tbCorpsHTML(parMuscle) {
  const mx = Math.max(1, ...Object.values(parMuscle));
  const cls = m => {const v = parMuscle[m] || 0; return v <= 0 ? 'tb-m0' : v / mx > .66 ? 'tb-m3' : v / mx > .33 ? 'tb-m2' : 'tb-m1';};
  return bodySVG(parMuscle, cls);
}
function tbHTML() {
  const E = tbEtat(), b = tbBornes(E.per, E.perso);
  const L = tbSeances(b.de, b.a), A = tbSeances(b.avDe, b.avA);
  const M = tbMesures(L), P = tbMesures(A);
  const reg = tbRegularite(b.de, b.a), parM = tbParMuscle(L);
  const muscles = Object.entries(parM).sort((x, y) => y[1] - x[1]);
  const totalM = muscles.reduce((a, x) => a + x[1], 0) || 1;
  const stag = tbStagnations(4);
  const objs = Object.keys(S.goals || {});
  const prs = L.flatMap(w => (w.prs || []).map(r => ({w, r})));
  const corps = (S.body || []).filter(x => x.t >= b.de && x.t <= b.a).sort((x, y) => x.t - y.t);

  const perBoutons = Object.entries(TB_PER).map(([k, v]) =>
    `<button class="tb-per ${E.per === k ? 'on' : ''}" data-act="tb-per:${k}">${v.nom}</button>`).join('');
  const quoiBoutons = [['volume', 'Volume'], ['reps', 'Répétitions'], ['charge', 'Charge max']].map(([k, l]) =>
    `<button class="tb-per ${E.quoi === k ? 'on' : ''}" data-act="tb-quoi:${k}">${l}</button>`).join('');

  return `<div class="sheet-head"><button class="btn-ghost" data-act="d-close">${icon('chev-down')}Fermer</button><div class="sh-title">Progression</div><span style="width:70px"></span></div>
  <div class="sheet-body"><div class="wrapx dwrap tb">
    <div class="tb-bar" role="group" aria-label="Période">${perBoutons}</div>
    ${E.per === 'perso' ? `<div class="tb-dates"><label class="fld"><span>Du</span><input type="date" data-f="tb-de" value="${esc(E.perso.de || '')}"></label><label class="fld"><span>Au</span><input type="date" data-f="tb-a" value="${esc(E.perso.a || '')}"></label></div>` : ''}

    ${L.length ? `<section class="card tb-c"><div class="tb-grille">
      ${tbTuile('Séances', M.n, tbEcart(M.n, P.n))}
      ${tbTuile('Volume', fmtVol(M.vol), tbEcart(M.vol, P.vol))}
      ${tbTuile('Séries', M.series, tbEcart(M.series, P.series))}
      ${tbTuile('Répétitions', fmtNum(M.reps), tbEcart(M.reps, P.reps))}
      ${tbTuile('Charge max', fmt(M.top), tbEcart(M.top, P.top), ' kg')}
      ${tbTuile('Temps', Math.round(M.duree / 36e5), null, ' h')}</div>
      <p class="dtext tb-note">Comparé à la période précédente${A.length ? '' : ' — aucune séance sur celle-ci, la comparaison n’est donc pas affichée'}.</p></section>

    <section class="card tb-c"><div class="sec-in"><b class="sth">Progression</b></div>
      <div class="tb-bar sm">${quoiBoutons}</div>
      ${tbChartHTML(tbSerie(b.de, b.a, E.quoi), E.quoi === 'charge' ? 'kg' : E.quoi === 'reps' ? 'répétitions' : 'kg soulevés')}</section>

    <section class="card tb-c"><div class="sec-in"><b class="sth">Muscles travaillés</b><span class="s">${muscles.length} groupe${muscles.length > 1 ? 's' : ''}</span></div>
      ${tbCorpsHTML(parM)}
      ${muscles.slice(0, 8).map(([m, v]) => `<div class="tb-m"><span>${esc(m)}</span><div class="tb-mb"><i style="width:${Math.round(v / totalM * 100)}%"></i></div><b>${Math.round(v / totalM * 100)} %</b></div>`).join('')}</section>

    <section class="card tb-c"><div class="sec-in"><b class="sth">Régularité</b></div>
      <div class="pg-bar"><i style="width:${reg.pct}%"></i></div>
      <span class="pg-pct">${reg.faites} semaine${reg.faites > 1 ? 's' : ''} avec séance sur ${reg.total}</span></section>

    ${prs.length ? `<section class="card tb-c"><div class="sec-in"><b class="sth">Records de la période</b><span class="s">${prs.length}</span></div>
      <table class="tb-tab"><tbody>${prs.slice(0, 10).map(({w, r}) => {const X = ex(r.exId); return `<tr><td>${esc(X ? X.name : r.exId)}</td><td class="num">${esc(setStr({a: r.a, b: r.b}, X ? X.type : 'w'))}</td><td class="num muted">${fmtShort(w.start)}</td></tr>`}).join('')}</tbody></table>
      <button class="btn-ghost" data-act="records">Tous mes records</button></section>` : ''}

    ${objs.length ? `<section class="card tb-c"><div class="sec-in"><b class="sth">Mes objectifs</b></div>${objs.map(id => goalBar(id)).join('')}</section>` : ''}

    ${corps.length > 1 ? `<section class="card tb-c"><div class="sec-in"><b class="sth">Poids corporel</b></div>
      ${chartSVG(corps.map(x => ({t: x.t, v: x.kg})), 'kg')}</section>` : ''}

    ${stag.length ? `<section class="card tb-c"><div class="sec-in"><b class="sth">À surveiller</b></div>
      <p class="dtext">Ces exercices n’ont pas progressé depuis plusieurs séances. Ce ne sont que des pistes : à toi de juger, rien n’est modifié tout seul.</p>
      ${stag.map(x => `<div class="tb-stag"><b>${esc(x.nom)}</b><span class="s">Aucun record depuis ${x.n} séances${x.dl ? ` · tu pourrais redescendre vers ${fmt(x.dl)} kg puis remonter` : ' · essaie une répétition de plus, ou plus de repos'}</span>
        <button class="btn-ghost sm" data-act="ex:${esc(x.id)}">Ouvrir</button></div>`).join('')}</section>` : ''}

    <section class="card tb-c"><div class="sec-in"><b class="sth">Bilan</b></div>
      <pre class="tb-bilan">${esc(tbBilan(E.per, E.perso))}</pre>
      <div class="btnrow"><button class="btn btn-primary" data-act="tb-share">${icon('share')}Partager</button><button class="btn btn-soft" data-act="tb-csv">Exporter en CSV</button></div></section>`
    : `<section class="card tb-c"><p class="dtext">Aucune séance sur cette période.</p></section>`}
  </div></div>`;
}

/* ================= Récupération musculaire =================
   Chaque série de travail charge le muscle principal ; la charge redescend linéairement sur 72 h. */
const REC_H=72;
function fatigue(){const f={};for(const m of MAIN_M)f[m]=0;const now=Date.now();
  for(const w of S.history){const h=(now-w.end)/36e5;if(h>REC_H)break;if(h<0)continue;const k=1-h/REC_H;
    for(const e of w.exercises){const X=ex(e.exId);if(!(X.muscle in f))continue;const n=e.sets.filter(s=>s.t!=='w'&&s.done!==false).length;f[X.muscle]+=n*k}}return f}
const recState=v=>v>=6?'tired':v>=2.5?'mid':'ok';
const REC_LBL={tired:'Fatigué',mid:'En récupération',ok:'Prêt'};
function readyIn(m){const now=Date.now();let t=0;for(let h=0;h<=REC_H;h+=3){let v=0;for(const w of S.history){const hh=(now-w.end)/36e5+h;if(hh>REC_H)break;if(hh<0)continue;for(const e of w.exercises){const X=ex(e.exId);if(X.muscle!==m)continue;v+=e.sets.filter(s=>s.t!=='w'&&s.done!==false).length*(1-hh/REC_H)}}if(v<2.5){t=h;break}t=h}return t}
function bodySVG(f,cls){const st=m=>cls?cls(m):`rs-${recState(f[m]||0)}`;
  const fig=(cx,back)=>{const L=[];const E=(m,x,y,rx,ry)=>L.push(`<ellipse class="${m?st(m):'rs-n'}" cx="${cx+x}" cy="${y}" rx="${rx}" ry="${ry}"><title>${m||''}</title></ellipse>`);
    const R=(m,x,y,w,h,r)=>L.push(`<rect class="${m?st(m):'rs-n'}" x="${cx+x}" y="${y}" width="${w}" height="${h}" rx="${r}"><title>${m||''}</title></rect>`);
    L.push(`<circle class="rs-n" cx="${cx}" cy="16" r="10"/><rect class="rs-n" x="${cx-4}" y="25" width="8" height="7" rx="2"/>`);
    for(const sx of[-1,1]){E('Épaules',sx*20,40,8,7);E(back?'Triceps':'Biceps',sx*25,60,5,11);E('Avant-bras',sx*28,84,4.5,12);
      if(back){E('Fessiers',sx*8.5,104,9,8);E('Ischios',sx*9,130,7.5,17);E('Mollets',sx*9,170,6,14)}
      else{E('Pectoraux',sx*9.5,49,10,8);E('Quadriceps',sx*10,128,7.5,19);E(null,sx*9,170,5,14)}}
    if(back){L.push(`<path class="${st('Trapèzes')}" d="M${cx-14} 33 L${cx+14} 33 L${cx+8} 46 L${cx-8} 46 Z"><title>Trapèzes</title></path>`);
      L.push(`<path class="${st('Dos')}" d="M${cx-17} 46 Q${cx} 42 ${cx+17} 46 L${cx+12} 80 Q${cx} 84 ${cx-12} 80 Z"><title>Dos</title></path>`);R('Lombaires',-9,82,18,13,4)}
    else{R('Abdos',-8.5,59,17,36,6);E('Adducteurs',-3.5,116,3,10);E('Adducteurs',3.5,116,3,10);L.push(`<rect class="rs-n" x="${cx-13}" y="95" width="26" height="8" rx="3"/>`)}
    return L.join('')};
  return`<svg class="bodymap" viewBox="0 0 210 196" role="img" aria-label="Récupération des muscles, de face et de dos">${fig(52,false)}${fig(158,true)}<text x="52" y="194" text-anchor="middle" class="tx">Face</text><text x="158" y="194" text-anchor="middle" class="tx">Dos</text></svg>`}
function recCardHTML(){if(!S.history.length)return'';const f=fatigue();const tired=MAIN_M.filter(m=>recState(f[m])==='tired'),ready=MAIN_M.filter(m=>recState(f[m])==='ok'&&['Pectoraux','Dos','Épaules','Quadriceps','Ischios','Fessiers','Biceps','Triceps'].includes(m));
  return`<button class="card recc" data-act="rec-open"><div class="recc-in"><div><span class="k">Récupération</span><span class="v">${tired.length?`${tired.length} muscle${tired.length>1?'s':''} fatigué${tired.length>1?'s':''}`:'Tout est récupéré'}</span><span class="s">${ready.length?'Prêts : '+ready.slice(0,4).map(esc).join(', ')+(ready.length>4?'…':''):'Laisse souffler un peu'}</span></div>${bodySVG(f)}</div></button>`}
function recHTML(){const f=fatigue();const L=MAIN_M.map(m=>[m,f[m],recState(f[m])]).sort((a,b)=>b[1]-a[1]);
  return`<div class="sheet-head"><button class="btn-ghost" data-act="d-close">${icon('chev-down')}Fermer</button><div class="sh-title">Récupération</div><span style="width:70px"></span></div>
  <div class="sheet-body"><div class="wrapx dwrap">${bodySVG(f)}
  <div class="rlegend"><span><i class="rs-tired"></i>Fatigué</span><span><i class="rs-mid"></i>En récupération</span><span><i class="rs-ok"></i>Prêt</span></div>
  <ul class="mlist">${L.map(([m,v,st])=>{const h=st==='ok'?0:readyIn(m);return`<li><span><i class="dot rs-${st}"></i>${esc(m)}</span><b>${st==='ok'?'Prêt':`${REC_LBL[st]} · prêt dans ${h<24?h+' h':Math.round(h/24)+' j'}`}</b></li>`}).join('')}</ul>
  <p class="dtext" style="font-size:13px">Estimation à partir des séries faites ces 3 derniers jours : un muscle bien travaillé récupère en 48 à 72 h. Écoute aussi tes sensations.</p>
  <button class="btn btn-primary block" data-act="gen-open:auto">${icon('zap')}Générer une séance avec les muscles prêts</button></div></div>`}

/* ================= Remplacements suggérés ================= */
const firstWord=n=>norm(n).split(/[\s(:]/)[0];
function suggestReplace(id,n=4,allowed=()=>true){const X=ex(id);if(!X||!X.muscle)return[];const U=usesMap(),F=new Set(S.fav||[]),fw=firstWord(X.name);
  return allEx().filter(y=>y.id!==id&&y.muscle===X.muscle&&!y.rare&&y.type===X.type&&allowed(y)).map(y=>{let sc=0;if(firstWord(y.name)===fw)sc+=3;if(U[y.id])sc+=2+Math.min(2,U[y.id]/5);if(F.has(y.id))sc+=2;if(y.equip!==X.equip)sc+=1;if(!y.edb)sc+=.5;return[sc,y]})
    .sort((a,b)=>b[0]-a[0]||a[1].name.localeCompare(b[1].name,'fr')).slice(0,n).map(x=>x[1])}

/* ================= Générateur de séance ================= */
const GEN_ZONES={auto:['Selon ma récup',null],full:['Corps entier',['Quadriceps','Pectoraux','Dos','Épaules','Ischios','Fessiers','Biceps','Triceps','Abdos']],
  haut:['Haut du corps',['Pectoraux','Dos','Épaules','Pectoraux','Dos','Biceps','Triceps','Épaules']],bas:['Bas du corps',['Quadriceps','Ischios','Fessiers','Quadriceps','Mollets','Adducteurs','Abdos']],
  push:['Push (pecs, épaules, triceps)',['Pectoraux','Épaules','Pectoraux','Triceps','Épaules','Triceps','Pectoraux']],pull:['Pull (dos, biceps)',['Dos','Dos','Trapèzes','Biceps','Dos','Biceps','Avant-bras']],
  jambes:['Jambes',['Quadriceps','Ischios','Fessiers','Quadriceps','Mollets','Ischios','Abdos']],bras:['Bras',['Biceps','Triceps','Biceps','Triceps','Avant-bras','Biceps','Triceps']],abdos:['Abdos et gainage',['Abdos','Abdos','Lombaires','Abdos','Abdos','Lombaires']]};
const GEN_EQ=[['Barre',['Barre','Barre EZ','Smith']],['Haltères',['Haltères']],['Machines et poulies',['Machine','Poulie']],['Poids du corps',['Poids du corps']],['Kettlebell',['Kettlebell']],['Élastique',['Élastique']]];
const HYBRID=/squat|fente|step-up|burpee|planche|pont|tirage vertical|thruster/;const LEGS=new Set(['Quadriceps','Ischios','Fessiers','Mollets','Adducteurs']);
const COMPOUND=/^(developpe|squat|souleve|rowing|tractions|dips|presse|fentes?|hip thrust|tirage|good morning|epaule|arrache|thruster|hack|pompes)/;
function generatorEquipment(o){return new Set(o.equipment||GEN_EQ.filter(([l])=>(o.eq||[]).includes(l)).flatMap(x=>x[1]))}
function genWorkout(o){const n={30:4,45:5,60:6,75:7,90:8}[o.dur]||5;const eq=generatorEquipment(o);const U=usesMap(),F=new Set(S.fav||[]);
  let slots;if(o.zone==='auto'){const f=fatigue();const big=['Quadriceps','Dos','Pectoraux','Ischios','Épaules','Fessiers','Biceps','Triceps','Mollets','Abdos'];const ready=big.filter(m=>recState(f[m])!=='tired').sort((a,b)=>f[a]-f[b]);
    slots=[];for(let i=0;slots.length<n&&i<20;i++)slots.push((ready.length?ready:big)[i%Math.max(1,(ready.length?ready:big).length)])}else slots=GEN_ZONES[o.zone][1];
  while(slots.length<n)slots=slots.concat(slots);slots=slots.slice(0,n);
  const used=new Set(),words=new Set(),out=[];
  slots.forEach((m,i)=>{const wantC=i<Math.ceil(n/2);let C=allEx().filter(x=>x.muscle===m&&eq.has(x.equip)&&!used.has(x.id)&&!x.rare&&x.type!=='c'&&x.type!=='t'||(x.muscle===m&&m==='Abdos'&&x.type==='t'&&eq.has(x.equip)&&!used.has(x.id)&&!x.rare));
    if(!C.length)return;const sc=x=>{let v=Math.random()*2.5;if(COMPOUND.test(norm(x.name))===wantC)v+=3;if(U[x.id])v+=2+Math.min(3,U[x.id]/4);if(F.has(x.id))v+=2.5;if(!x.edb)v+=3;if(words.has(firstWord(x.name)))v-=2.5;if(HYBRID.test(norm(x.name))&&!LEGS.has(m))v-=6;return v};
    C=C.map(x=>[sc(x),x]).sort((a,b)=>b[0]-a[0]);const X=C[0][1];used.add(X.id);words.add(firstWord(X.name));
    const comp=COMPOUND.test(norm(X.name));const reps=X.type==='t'?'45':comp?'8':'12';out.push({exId:X.id,rest:comp?150:75,sets:Array.from({length:comp&&n<=6?4:3},()=>({t:'n',a:'',b:reps}))})});
  return{name:'Séance générée · '+(o.zone==='auto'?'récup':GEN_ZONES[o.zone][0].split(' (')[0].toLowerCase()),exercises:out}}
/* Raccourcis de l'écran d'accueil du téléphone (?start=vide ou ?start=derniere) :
   démarrent une séance sans passer par les menus, et jamais par-dessus une séance en cours. */
function startShortcut(){
  let w='';try{w=new URLSearchParams(location.search).get('start')||''}catch(e){}
  if(!w)return;try{history.replaceState(null,'',location.pathname+location.hash)}catch(e){}
  if(S.active)return;
  if(w==='vide')ACTS['start-empty']();
  else if(w==='derniere'){const last=S.history[0],r=last&&S.routines.find(x=>x.name===last.name)||S.routines[0];if(r)ACTS['start-routine'](r.id);else ACTS['start-empty']()}
}
function homeEdit(){
  const o=homeOrder(),K=homeKpis();
  const rows=o.map((k,i)=>{const b=HOME_BLOCKS.find(x=>x[0]===k),hid=homeHidden(k);
    return`<div class="setrow home-row"><span style="${hid?'opacity:.55':''}">${esc(b[1])}</span><span class="btnrow" style="flex:none;gap:4px">
      ${b[2]?`<button class="btn btn-soft sm" data-act="home-tg:${k}" aria-pressed="${!hid}" aria-label="${hid?'Afficher':'Masquer'} : ${esc(b[1])}">${hid?'Afficher':'Masquer'}</button>`:''}
      <button class="btn btn-soft sm" data-act="home-mv:${k}:-1" aria-label="Monter : ${esc(b[1])}" ${i===0?'disabled':''}>↑</button>
      <button class="btn btn-soft sm" data-act="home-mv:${k}:1" aria-label="Descendre : ${esc(b[1])}" ${i===o.length-1?'disabled':''}>↓</button></span></div>`}).join('');
  const sel=n=>`<select class="sel" data-f="kpi:${n}" aria-label="Indicateur ${n+1}">${Object.entries(HOME_KPIS).map(([k,l])=>`<option value="${k}" ${K[n]===k?'selected':''}>${esc(l)}</option>`).join('')}</select>`;
  openDlg({title:'Personnaliser l\'accueil',html:`<p class="dtext">Change l'ordre des blocs et masque ceux dont tu n'as pas besoin. Rien n'est supprimé.</p>${rows}<h3 style="margin:14px 0 6px">Mes deux indicateurs</h3><div class="btnrow">${sel(0)}${sel(1)}</div>`,
    buttons:[{label:'Terminer',kind:'primary'},{label:'Tout remettre par défaut',kind:'soft',fn:()=>ACTS['home-reset']()}]})
}
function gymManage(){
  const gyms=S.settings.gyms||[];
  openDlg({title:'Mes salles',html:gyms.map(g=>`<button class="btn btn-soft block gym-row" data-act="gym-edit:${esc(g.id)}">${esc(g.name)} · ${g.equipment.length}</button>`).join(''),
    buttons:[{label:'Ajouter une salle',kind:'primary',fn:()=>gymEdit()},{label:'Retour au générateur',kind:'soft',fn:()=>genDlg()}]})
}
function gymEdit(id){
  const gyms=S.settings.gyms||[],gym=gyms.find(g=>g.id===id);
  openDlg({title:gym?'Modifier la salle':'Ajouter une salle',
    html:`<label class="fld"><span>Nom de la salle</span><input id="gym-name" maxlength="60" value="${esc(gym?.name||'')}"></label>
    <fieldset class="gen-eq"><legend>Équipement</legend>${EQUIP.map(e=>`<label class="ck"><input type="checkbox" value="${esc(e)}" ${(gym?.equipment||['Poids du corps']).includes(e)?'checked':''}>${esc(e)}</label>`).join('')}</fieldset><p class="derr" id="gym-error" role="alert"></p>`,
    buttons:[{label:'Enregistrer',kind:'primary',fn:()=>{
      const name=$('#gym-name').value.trim(),equipment=[...document.querySelectorAll('#dlg .gen-eq input:checked')].map(e=>e.value);
      if(!name||!equipment.length){$('#gym-error').textContent='Indique un nom et au moins un équipement.';return false}
      const updated={id:gym?.id||uid(),name,equipment};
      S.settings.gyms=gym?gyms.map(g=>g.id===id?updated:g):[...gyms,updated];
      S.settings.gymId=updated.id;save();gymManage()
    }},...(gym?[{label:'Supprimer la salle',kind:'danger',fn:()=>confirmDlg('Supprimer la salle ?',gym.name,'Supprimer',()=>{
      S.settings.gyms=gyms.filter(g=>g.id!==id);if(S.settings.gymId===id)S.settings.gymId='';save();gymManage()
    })}]:[]),{label:'Annuler',kind:'soft',fn:()=>gymManage()}]})
}
function genDlg(zone){const g={...(S.settings.gen||{dur:60,zone:'full',eq:GEN_EQ.map(x=>x[0])})};if(zone)g.zone=zone;
  openDlg({title:'Générer une séance',html:`<label class="fld"><span>Durée</span><select class="sel" id="g-dur">${[30,45,60,75,90].map(d=>`<option value="${d}" ${g.dur==d?'selected':''}>${d} min</option>`).join('')}</select></label>
    <label class="fld"><span>Zone</span><select class="sel" id="g-zone">${Object.entries(GEN_ZONES).map(([k,[l]])=>`<option value="${k}" ${g.zone===k?'selected':''}>${l}</option>`).join('')}</select></label>
    <label class="fld"><span>Salle</span><select class="sel" id="g-gym"><option value="">Matériel manuel</option>${(S.settings.gyms||[]).map(gym=>`<option value="${esc(gym.id)}" ${S.settings.gymId===gym.id?'selected':''}>${esc(gym.name)}</option>`).join('')}</select></label>
    <button class="btn btn-soft block" data-act="gym-manage">Gérer mes salles</button>
    <div class="fld"><span>Matériel disponible en mode manuel</span><div class="gen-eq">${GEN_EQ.map(([l])=>`<label class="ck"><input type="checkbox" value="${esc(l)}" ${g.eq.includes(l)?'checked':''}>${esc(l)}</label>`).join('')}</div></div><p class="derr" id="g-err" hidden></p>`,
  buttons:[{label:'Générer',kind:'primary',fn:()=>{const o={dur:+$('#g-dur').value,zone:$('#g-zone').value,eq:[...document.querySelectorAll('.gen-eq input:checked')].map(i=>i.value)};
    const gym=(S.settings.gyms||[]).find(g=>g.id===$('#g-gym').value);
    if(gym)o.equipment=gym.equipment;
    if(!gym&&!o.eq.length){const e=$('#g-err');e.textContent='Coche au moins un matériel.';e.hidden=false;return false}S.settings.gymId=gym?.id||'';S.settings.gen={dur:o.dur,zone:o.zone,eq:o.eq};save();genShow(o,genWorkout(o))}},{label:'Annuler',kind:'soft'}]})}
function genShow(o,W){if(!W.exercises.length)return openDlg({title:'Aucun exercice trouvé',html:'<p class="dtext">Avec ce matériel, je ne trouve rien pour cette zone. Coche plus de matériel.</p>',buttons:[{label:'Modifier',kind:'primary',fn:()=>{genDlg();return false}},{label:'Fermer',kind:'soft'}]});
  ui.genOptions={...o,equipment:[...generatorEquipment(o)]};ui.gen=W;openDlg({title:W.name,html:`<ol class="genl">${W.exercises.map((e,i)=>{const X=ex(e.exId);return`<li>${avHTML(X)}<span class="xt"><span class="t">${esc(X.name)}</span><span class="s">${e.sets.length} × ${e.sets[0].b}${X.type==='t'?' s':' reps'} · ${esc(X.muscle)}</span></span><button class="icon-btn" data-act="gen-swap:${i}" aria-label="Changer cet exercice">${icon('refresh')}</button></li>`}).join('')}</ol><p class="dtext" style="font-size:13px">Touche ↻ pour changer un exercice.</p>`,
  buttons:[{label:'Démarrer',kind:'primary',fn:()=>{ensureNoActive(()=>startFrom(ui.gen,null))}},{label:'Enregistrer comme routine',kind:'soft',fn:()=>{S.routines.push({id:uid(),name:ui.gen.name.replace('Séance générée · ','Générée · '),exercises:clone(ui.gen.exercises)});save();renderMain();flash('Routine enregistrée')}},{label:'Régénérer',kind:'soft',fn:()=>{const options=ui.genOptions;genShow(options,genWorkout(options));return false}},{label:'Fermer',kind:'soft'}]})}

/* ================= Planning de la semaine ================= */
const DAYS=['Lundi','Mardi','Mercredi','Jeudi','Vendredi','Samedi','Dimanche'];
const dow=t=>(new Date(t).getDay()+6)%7;
function planToday(){const id=(S.plan||{})[dow(Date.now())];return id&&S.routines.find(r=>r.id===id)||null}
function doneOn(d){const a=new Date(d);a.setHours(0,0,0,0);const b=a.getTime()+864e5;return S.history.filter(w=>w.start>=a.getTime()&&w.start<b)}
function pgEnteteHTML(){
  const p = pgActif(); if (!p) return '';
  const sem = pgSemaine(p), av = pgAvance(p), n = pgProchaine(p), sug = pgSuggestion(p, sem);
  const quand = n ? (n.quand <= monday(Date.now()) + dow(Date.now()) * 864e5 ? (n.enRetard ? 'en retard' : "aujourd'hui") : DAYS[dow(n.quand)].toLowerCase()) : '';
  return `<div class="pg-head"><div class="pg-ht"><b>${esc(p.name)}</b><span class="tag">Semaine ${sem} / ${p.weeks}${pgRecup(p, sem) ? ' · récup' : ''}</span></div>
    <div class="pg-bar" role="img" aria-label="Avancement ${av} %"><i style="width:${av}%"></i></div><span class="pg-pct">${av} % du programme</span>
    ${n ? '' : '<p class="okline">Programme terminé</p>'}
    ${sug ? `<p class="sugg${sug.recup ? ' plat' : ''}">${icon('trend')}${esc(sug.texte)}</p>` : ''}
    <button class="btn-ghost" data-act="pg-open">Voir le programme</button></div>`}
function planCardHTML(){if(S.active)return'';const P=S.plan||{};const has=Object.values(P).some(Boolean);if(!has&&!pgActif())return'';const wk=monday(Date.now()),today=dow(Date.now());
  const strip=DAYS.map((d,i)=>{const t=wk+i*864e5,r=S.routines.find(r=>r.id===P[i]),done=doneOn(t).length,past=i<today;
    return`<div class="pd ${i===today?'today':''} ${done?'done':r&&past?'miss':''}"><span class="pd-d notr">${EN?"MTWTFSS"[i]:d.slice(0,1)}</span><span class="pd-r">${done?'✓':r?esc(r.name.split(/[\s·\-]/)[0].slice(0,6)):'–'}</span></div>`}).join('');
  const r=planToday(),doneToday=doneOn(Date.now()).length;
  return`<section class="card planc">${pgEnteteHTML()}<div class="sec-in"><b class="sth">Ma semaine</b><button class="btn-ghost" data-act="plan-open">Modifier</button></div><div class="pstrip">${strip}</div>
  ${r&&!doneToday?`<div class="mini"><span class="k">Aujourd'hui</span><span class="v">${esc(r.name)}</span><span class="s">${r.exercises.length} exercice${r.exercises.length>1?'s':''}</span></div><button class="btn btn-primary block" data-act="start-routine:${r.id}">${icon('play')}Démarrer</button>`
   :doneToday?`<p class="okline">${icon('check')}Séance du jour faite</p>`:`<p class="dtext" style="font-size:14px">Jour de repos.${(()=>{for(let k=1;k<7;k++){const i=(today+k)%7,rr=S.routines.find(r=>r.id===P[i]);if(rr)return` Prochaine : <b>${esc(rr.name)}</b> ${k===1?'demain':DAYS[i].toLowerCase()}.`}return''})()}</p>`}</section>`}
function planHTML(){const P=S.plan||{};
  return`<div class="sheet-head"><button class="btn-ghost" data-act="d-close">${icon('chev-down')}Fermer</button><div class="sh-title">Planning</div><span style="width:70px"></span></div>
  <div class="sheet-body"><div class="wrapx dwrap"><p class="dtext">Choisis la routine de chaque jour. La séance du jour s'affiche en haut de l'accueil.</p>
  ${S.routines.length?DAYS.map((d,i)=>`<div class="setrow"><span>${d}</span><select class="sel" data-f="plan:${i}"><option value="">Repos</option>${S.routines.map(r=>`<option value="${r.id}" ${P[i]===r.id?'selected':''}>${esc(r.name)}</option>`).join('')}</select></div>`).join('')
   :'<div class="empty"><b>Pas encore de routine</b>Crée d\'abord une routine, ou génère une séance et enregistre-la.</div>'}
  ${Object.values(P).some(Boolean)?'<button class="btn-ghost danger" data-act="plan-clear" style="align-self:flex-start">Vider le planning</button>':''}</div></div>`}

/* ================= Badges ================= */
function badgeDefs(){const H=S.history.slice().sort((a,b)=>a.start-b.start);const out=[];const add=(id,ic,name,desc,ok,t)=>out.push({id,ic,name,desc,ok:!!ok,t:t||0});
  const nth=k=>H[k-1]?H[k-1].start:0;for(const k of[1,10,25,50,100,250,500])add('n'+k,k>=100?'🏆':k>=25?'🥇':'🎖️',k===1?'Première séance':k+' séances',k===1?'Terminer ta première séance':`Terminer ${k} séances`,H.length>=k,nth(k));
  let cum=0,tv={};for(const w of H){cum+=wVolume(w);for(const k of[10,50,100,500,1000])if(cum>=k*1000&&!tv[k])tv[k]=w.start}
  for(const k of[10,50,100,500,1000])add('v'+k,'🏋️',`${k} tonnes`,`Soulever ${k} tonnes au total`,cum>=k*1000,tv[k]);
  const st=weekStreaks();for(const k of[4,8,12,26,52])add('s'+k,'🔥',`${k} semaines d'affilée`,`S'entraîner ${k} semaines de suite`,st.best>=k);
  const pr=H.reduce((a,w)=>a+(w.prs||[]).length,0);for(const k of[10,50,100])add('p'+k,'⭐',`${k} records`,`Battre ${k} records personnels`,pr>=k);
  const mx=ids=>{let m=0;for(const w of H)for(const e of w.exercises)if(ids.includes(e.exId))for(const s of e.sets)if(s.t!=='w'&&s.done!==false&&+s.b>0)m=Math.max(m,+s.a||0);return m};
  const lifts=[['bench','Couché',LIFTS[0][1],[60,80,100,120,140]],['squat','Squat',LIFTS[1][1],[60,100,140,180]],['dl','Soulevé de terre',LIFTS[2][1],[100,140,180,220]]];
  for(const[k,n,ids,steps]of lifts){const m=mx(ids);for(const v of steps)add(k+v,'💪',`${n} ${v} kg`,`Faire au moins une rep à ${v} kg au ${n.toLowerCase()}`,m>=v)}
  const bigS=H.find(w=>wVolume(w)>=10000);add('big','🦍','Grosse séance','Soulever 10 tonnes en une seule séance',bigS,bigS&&bigS.start);
  const early=H.find(w=>new Date(w.start).getHours()<7);add('early','🌅','Lève-tôt','Commencer une séance avant 7 h',early,early&&early.start);
  const late=H.find(w=>new Date(w.start).getHours()>=22);add('late','🌙','Noctambule','Commencer une séance après 22 h',late,late&&late.start);
  const longS=H.find(w=>w.end-w.start>=2*36e5);add('long','⏱️','Marathonien','Faire une séance de plus de 2 h',longS,longS&&longS.start);
  const nb=new Set(H.flatMap(w=>w.exercises.map(e=>e.exId))).size;for(const k of[25,50,100])add('x'+k,'🧭',`${k} exercices`,`Essayer ${k} exercices différents`,nb>=k);
  const wkMax=(()=>{const c={};for(const w of H){const m=monday(w.start);c[m]=(c[m]||0)+1}return Math.max(0,...Object.values(c))})();add('w5','⚡','Semaine de feu','Faire 5 séances dans la même semaine',wkMax>=5);
  add('friends','🤝','En équipe','Ajouter un pote au classement',(S.friends||[]).length>0);
  return out}
function badgesCardHTML(){if(!S.history.length)return'';const B=badgeDefs(),ok=B.filter(b=>b.ok);const last=ok.slice().sort((a,b)=>b.t-a.t)[0];
  return`<button class="card lbcard" data-act="badges-open"><span class="bdg-ic">${last?last.ic:'🎖️'}</span><span><b>Badges</b><span class="muted">${ok.length} sur ${B.length} débloqués${last?' · dernier : '+esc(last.name):''}</span></span>${icon('chevr')}</button>`}
function badgesHTML(){const B=badgeDefs();const ok=B.filter(b=>b.ok).length;
  return`<div class="sheet-head"><button class="btn-ghost" data-act="d-close">${icon('chev-down')}Fermer</button><div class="sh-title">Badges</div><span style="width:70px"></span></div>
  <div class="sheet-body"><div class="wrapx dwrap"><p class="dtext"><b>${ok} sur ${B.length}</b> débloqués.</p><div class="bgrid">${B.map(b=>`<div class="bdg ${b.ok?'on':''}"><span class="bi">${b.ok?b.ic:'🔒'}</span><b>${esc(b.name)}</b><span>${esc(b.desc)}</span>${b.ok&&b.t?`<em>${esc(fmtShort(b.t))} ${new Date(b.t).getFullYear()}</em>`:''}</div>`).join('')}</div></div></div>`}
function checkBadges(silent){const B=badgeDefs().filter(b=>b.ok).map(b=>b.id);if(!Array.isArray(S.badges)){S.badges=B;save();return[]}
  const nw=B.filter(id=>!S.badges.includes(id));if(!nw.length)return[];S.badges=S.badges.concat(nw);save();if(silent)return nw;
  const D=badgeDefs().filter(b=>nw.includes(b.id));setTimeout(()=>{if(MODAL&&MODAL.title==='Séance enregistrée'){const d=$('#dlg .dlg');if(d){const el=document.createElement('div');el.className='prs bdgnew';el.innerHTML=`<p class="prs-h">🎉 Nouveau badge${D.length>1?'s':''}</p><ul>${D.map(b=>`<li><span>${b.ic} ${esc(b.name)}</span><b>${esc(b.desc)}</b></li>`).join('')}</ul>`;d.querySelector('.dbtns').before(el)}}else flash(`🎉 Nouveau badge : ${D[0].name}`)},400);return nw}


/* ================= Échauffement guidé ================= */
const WARM={gen:[['Jumping jacks',45,'Saute en écartant bras et jambes, puis reviens. Rythme régulier, respire.','saut-jumping-jack'],
  ['Montées de genoux sur place',30,'Monte les genoux à hauteur de hanches, bras qui accompagnent.','haut-genou-mur']],
 haut:[['Cercles de bras',30,'Bras tendus sur les côtés : 15 s de petits cercles vers l\'avant, 15 s vers l\'arrière, de plus en plus grands.','cercles-de-bras'],
  ['Rotations d\'épaules',30,'Haussements puis rotations lentes des épaules vers l\'arrière, nuque relâchée.',null],
  ['Chat-vache',40,'À quatre pattes : creuse le dos en inspirant, arrondis-le en expirant, lentement.','chat-vache'],
  ['Pompes inclinées lentes',40,'Mains sur un banc : 8 à 10 pompes en 3 s de descente, sans forcer.','pompes-inclinees'],
  ['Ouverture thoracique',40,'À quatre pattes, une main derrière la tête : ouvre le coude vers le plafond en suivant du regard. Change de côté à mi-temps.',null],
  ['Y-T-W au sol',40,'Allongé sur le ventre, bras tendus : lève-les en Y, puis en T, puis en W, 2 s en haut à chaque fois.',null],
  ['Rotation externe élastique',40,'Coude collé au corps, fais pivoter l\'avant-bras vers l\'extérieur. 12 reps par bras.','rotation-externe-elastique']],
 bas:[['Squats lents au poids du corps',40,'Descends en 3 s, poitrine haute, genoux dans l\'axe des pieds. 10 à 12 reps.','squat-poids-du-corps'],
  ['Balancier de jambe',40,'Appuyé au mur, balance une jambe d\'avant en arrière puis de côté. Change de jambe à mi-temps.','balancier-de-jambe-lateral'],
  ['Fentes arrière alternées',40,'Grand pas en arrière, genou arrière proche du sol, buste droit.','fentes-arriere-halteres'],
  ['Meilleur étirement du monde',40,'Fente avant, main au sol, coude vers la cheville puis rotation du buste bras au ciel. Alterne.','world-s-greatest-stretch'],
  ['Pont fessier',40,'Allongé, pieds à plat : monte le bassin en serrant les fessiers, 2 s en haut. 12 reps.','pont-fessier'],
  ['Cercles de chevilles',20,'Sur une jambe, fais tourner la cheville dans un sens puis dans l\'autre. Change de pied.','cercles-ankle']],
 tronc:[['Bird dog',40,'À quatre pattes, tends bras et jambe opposés, 2 s, puis change. Dos plat.','bird-dog'],
  ['Dead bug',40,'Sur le dos, bas du dos plaqué au sol : descends bras et jambe opposés lentement.','dead-bug']]};
const ZONE_OF={Pectoraux:'haut',Dos:'haut',Épaules:'haut',Trapèzes:'haut',Biceps:'haut',Triceps:'haut','Avant-bras':'haut',Quadriceps:'bas',Ischios:'bas',Fessiers:'bas',Mollets:'bas',Adducteurs:'bas',Abdos:'tronc',Lombaires:'tronc'};
function warmTarget(){const src=S.active||planToday()||(nextRoutine()||{}).r||null;const z={haut:0,bas:0,tronc:0};
  if(src)for(const e of src.exercises){const k=ZONE_OF[ex(e.exId).muscle];if(k)z[k]+=1}
  if(!z.haut&&!z.bas)z.haut=z.bas=1;return{src,z}}
function warmPlan(){const{src,z}=warmTarget();const pick=(L,n)=>L.slice(0,n);const tot=z.haut+z.bas||1;
  let nh=z.haut?Math.round(5*z.haut/tot):0,nb=z.bas?5-nh:0;if(z.haut&&!nh){nh=1;nb--}if(z.bas&&!nb){nb=1;nh--}
  const L=[...WARM.gen,...pick(WARM.haut,nh),...pick(WARM.bas,nb),...(z.tronc||(nh&&nb)?[WARM.tronc[0]]:[])];
  const pool=[...(nh?WARM.haut.slice(nh):[]),...(nb?WARM.bas.slice(nb):[]),...WARM.tronc.filter(x=>!L.includes(x))];let sec=L.reduce((a,x)=>a+x[1],0);while(sec<285&&pool.length){const x=pool.shift();if(!L.includes(x)){L.push(x);sec+=x[1]}}
  return{title:src?'Échauffement · '+src.name:'Échauffement complet',zone:nh&&nb?'haut et bas du corps':nh?'haut du corps':'bas du corps',moves:L.map(([n,sec,how,id])=>({n,sec,how,id}))}}
let WU=null;
function warmStart(){WU={...warmPlan(),i:0,left:0,paused:false,t:null};WU.left=WU.moves[0].sec;pushDetail({kind:'warm'});warmTick(true)}
function warmTick(first){clearInterval(WU&&WU.t);if(!WU)return;WU.t=setInterval(()=>{if(!WU||WU.paused)return;WU.left--;
  if(WU.left<=3&&WU.left>0)vib('tap');
  if(WU.left<=0){try{if(S.settings.sound){ensureAudio();beep()}}catch(e){}vib('heavy');warmGo(1);return}warmDraw()},1000);warmDraw()}
function warmGo(d){if(!WU)return;WU.i+=d;if(WU.i<0)WU.i=0;if(WU.i>=WU.moves.length){clearInterval(WU.t);WU.done=true;renderDetail();return}WU.left=WU.moves[WU.i].sec;renderDetail();warmTick()}
function warmDraw(){const c=$('#wu-left'),r=$('#wu-ring');if(!WU||!c)return;const m=WU.moves[WU.i];c.textContent=WU.left;if(r)r.style.strokeDashoffset=String(289*(1-WU.left/m.sec))}
function warmHTML(){if(!WU)return'';const head=`<div class="sheet-head"><button class="btn-ghost" data-act="wu-close">${icon('chev-down')}Fermer</button><div class="sh-title">Échauffement</div><span style="width:70px"></span></div>`;
  if(WU.done)return head+`<div class="sheet-body"><div class="wrapx dwrap"><div class="empty">${icon('check')}<b>Échauffement terminé</b>Fais ensuite 1 ou 2 séries légères du premier exercice avant les séries de travail.</div>
    ${S.active?`<button class="btn btn-primary block" data-act="wu-close">${icon('play')}Retour à la séance</button>`:planToday()&&!doneOn(Date.now()).length?`<button class="btn btn-primary block" data-act="start-routine:${planToday().id}">${icon('play')}Démarrer ${esc(planToday().name)}</button>`:''}</div></div>`;
  const m=WU.moves[WU.i],nx=WU.moves[WU.i+1],X=m.id&&EXI[m.id]?ex(m.id):null,tot=WU.moves.reduce((a,x)=>a+x.sec,0);
  return head+`<div class="sheet-body"><div class="wrapx dwrap wu">
    <p class="eyebrow">${esc(WU.title)} · ${Math.round(tot/60)} min · ${esc(WU.zone)}</p>
    <div class="wu-prog">${WU.moves.map((x,i)=>`<i class="${i<WU.i?'on':i===WU.i?'cur':''}"></i>`).join('')}</div>
    <h2 class="wu-name">${esc(m.n)}</h2>
    <div class="wu-row">${X?mediaHTML(X).replace(/<figcaption>[\s\S]*?<\/figcaption>/,''):''}
      <svg class="wu-timer" viewBox="0 0 100 100" aria-label="Temps restant"><circle cx="50" cy="50" r="46" class="wu-bg"/><circle id="wu-ring" cx="50" cy="50" r="46" class="wu-fg" style="stroke-dasharray:289;stroke-dashoffset:${289*(1-WU.left/m.sec)}"/><text x="50" y="58" text-anchor="middle" id="wu-left">${WU.left}</text></svg></div>
    <p class="dtext">${esc(m.how)}</p>
    ${nx?`<p class="wu-next">Ensuite : <b>${esc(nx.n)}</b> · ${nx.sec} s</p>`:'<p class="wu-next">Dernier mouvement</p>'}
    <div class="btnrow wu-btns"><button class="btn btn-soft" data-act="wu-go:-1" ${WU.i?'':'disabled'}>Précédent</button><button class="btn btn-primary" data-act="wu-pause">${WU.paused?'Reprendre':'Pause'}</button><button class="btn btn-soft" data-act="wu-go:1">Suivant</button></div>
  </div></div>`}

/* ================= Vidéos de démonstration ================= */
function videoUrl(X){const own=(S.vids||{})[X.id];if(own)return own;const q=X.name.replace(/\s*\(.*?\)/g,'')+' exercice musculation technique';return'https://www.youtube.com/results?search_query='+encodeURIComponent(q)}
function videoHTML(X){if(!X||!X.name||X.name==='Exercice supprimé')return'';const own=(S.vids||{})[X.id];
  return`<div class="vidrow"><a class="btn btn-soft" href="${esc(videoUrl(X))}" target="_blank" rel="noopener">${icon('play')}${own?'Ma vidéo de démo':'Voir des démos vidéo'}</a><button class="btn-ghost" data-act="vid-set:${X.id}">${own?'Changer':'Lier ma vidéo'}</button></div>`}
function vidDlg(id){const X=ex(id),cur=(S.vids||{})[id]||'';openDlg({title:'Vidéo de démo',html:`<p class="dtext">Colle le lien d'une vidéo YouTube (ou autre) qui montre bien <b>${esc(X.name)}</b>. Elle s'ouvrira à la place de la recherche.</p><input id="vid-u" class="ta" style="height:48px" inputmode="url" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="https://youtu.be/…" value="${esc(cur)}" autofocus><p class="derr" id="vid-err" hidden></p>`,
  buttons:[{label:'Enregistrer',kind:'primary',fn:()=>{const v=$('#vid-u').value.trim();if(v&&!/^https?:\/\/\S+\.\S+/.test(v)){const e=$('#vid-err');e.textContent='Colle un lien complet qui commence par https://';e.hidden=false;return false}
    S.vids=S.vids||{};if(v)S.vids[id]=v;else delete S.vids[id];save();renderDetail();flash(v?'Vidéo liée':'Vidéo retirée')}},...(cur?[{label:'Retirer ma vidéo',kind:'danger',fn:()=>{delete S.vids[id];save();renderDetail()}}]:[]),{label:'Annuler',kind:'soft'}]})}

