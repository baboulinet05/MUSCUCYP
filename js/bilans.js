'use strict';
/* ================= Bilan du mois ================= */
const mKey=t=>{const d=new Date(t);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')};
const mStart=k=>{const[y,m]=k.split('-').map(Number);return new Date(y,m-1,1).getTime()};
const mShift=(k,n)=>{const[y,m]=k.split('-').map(Number);return mKey(new Date(y,m-1+n,1))};
const mLabel=k=>new Date(mStart(k)).toLocaleDateString(LOC,{month:'long',year:'numeric'});
function monthStats(k){const a=mStart(k),b=mStart(mShift(k,1));const H=S.history.filter(w=>w.start>=a&&w.start<b);
  const mus={},exs={};let vol=0,dur=0,kcal=0,sets=0,prs=[];
  for(const w of H){vol+=wVolume(w);dur+=w.end-w.start;kcal+=kcalFor(w);sets+=wSets(w);prs=prs.concat((w.prs||[]).map(p=>({...p,t:w.start})));
    for(const e of w.exercises){const X=ex(e.exId),n=e.sets.filter(s=>s.t!=='w'&&s.done!==false).length;if(MAIN_M.includes(X.muscle))mus[X.muscle]=(mus[X.muscle]||0)+n;exs[e.exId]=(exs[e.exId]||0)+1}}
  const weeks=new Set(H.map(w=>monday(w.start))).size,days=Math.round((Math.min(b,Date.now())-a)/864e5);
  const topM=Object.entries(mus).sort((x,y)=>y[1]-x[1]),topE=Object.entries(exs).sort((x,y)=>y[1]-x[1]).slice(0,3);
  return{k,H,n:H.length,vol,dur,kcal,sets,prs,weeks,days,topM,topE,missing:MAIN_M.filter(m=>!mus[m]&&['Pectoraux','Dos','Épaules','Quadriceps','Ischios','Fessiers','Mollets','Abdos','Biceps','Triceps'].includes(m))}}
function pct(a,b){if(!b)return'';const p=Math.round((a-b)/b*100);return`<span class="dl ${p>=0?'up':'down'}">${p>=0?'+':''}${p} %</span>`}
function monthHTML(k){const M=monthStats(k),Pm=monthStats(mShift(k,-1)),cur=k===mKey(Date.now()),first=S.history.length?mKey(S.history[S.history.length-1].start):k;
  const tile=(lab,v,prev)=>`<div><span class="k">${lab}</span><span class="v">${v}</span>${prev||''}</div>`;
  return`<div class="sheet-head"><button class="btn-ghost" data-act="d-close">${icon('chev-down')}Fermer</button><div class="sh-title">Bilan</div><span style="width:70px"></span></div>
  <div class="sheet-body"><div class="wrapx dwrap">
    <div class="mnav"><button class="icon-btn" data-act="month:${mShift(k,-1)}" ${k<=first?'disabled':''} aria-label="Mois précédent">${icon('chevl')}</button><h2>${esc(cap(mLabel(k)))}</h2><button class="icon-btn" data-act="month:${mShift(k,1)}" ${cur?'disabled':''} aria-label="Mois suivant">${icon('chevr')}</button></div>
    ${cur?`<p class="dtext" style="font-size:14px">Mois en cours : ${M.days} jour${M.days>1?'s':''} écoulé${M.days>1?'s':''}.</p>`:''}
    ${M.n?`<div class="sum sum4">${tile('Séances',M.n,pct(M.n,Pm.n))}${tile('Volume',M.vol>=1e5?fmt(Math.round(M.vol/100)/10)+' t':fmtVol(M.vol),pct(M.vol,Pm.vol))}${tile('Temps',Math.round(M.dur/36e5)+' h',pct(M.dur,Pm.dur))}${tile('Calories','≈ '+Math.round(M.kcal).toLocaleString(LOC),'')}</div>
    <p class="dtext" style="font-size:13px">Les pourcentages comparent au mois précédent${cur?' entier':''}.</p>
    <section class="dsec"><h2>Régularité</h2><p class="dtext">Tu t'es entraîné <b>${M.weeks} semaine${M.weeks>1?'s':''}</b> sur ${Math.max(1,Math.ceil(M.days/7))}, avec ${M.sets} séries au total.</p></section>
    <section class="dsec"><h2>${icon('trophy')}Records battus</h2>${M.prs.length?`<ul class="mlist">${M.prs.slice(0,8).map(p=>`<li><span>${esc(ex(p.exId).name)}</span><b>${esc(p.label)} · ${esc(p.value)}</b></li>`).join('')}</ul>${M.prs.length>8?`<p class="dtext" style="font-size:13px">+ ${M.prs.length-8} autres</p>`:''}`:'<p class="dtext">Pas de record ce mois-ci.</p>'}</section>
    <section class="dsec"><h2>Muscles</h2>${M.topM.length?`<ul class="mlist">${M.topM.slice(0,5).map(([m,n])=>`<li><span>${esc(m)}</span><b>${n} séries</b></li>`).join('')}</ul>`:''}${M.missing.length?`<p class="dtext" style="font-size:14px">Pas travaillé ce mois : <b>${M.missing.map(esc).join(', ')}</b>.</p>`:''}</section>
    <section class="dsec"><h2>Exercices les plus faits</h2><ul class="mlist">${M.topE.map(([id,n])=>`<li><span>${esc(ex(id).name)}</span><b>${n} séance${n>1?'s':''}</b></li>`).join('')}</ul></section>`
    :'<div class="empty"><b>Aucune séance ce mois-là</b></div>'}
    ${M.n?`<button class="btn btn-soft block" data-act="month-pdf:${k}">${icon('share')}Exporter le bilan en PDF</button>`:''}
  </div></div>`}
/* ================= Bilan du mois en PDF (pages dessinées puis assemblées en PDF, sans bibliothèque) ================= */
function pdfFromJpegs(pages){const enc=new TextEncoder(),parts=[],offs=[];let len=0;const push=x=>{const b=typeof x==='string'?enc.encode(x):x;parts.push(b);len+=b.length};
  const obj=(n,body)=>{offs[n]=len;push(`${n} 0 obj\n`);for(const b of[].concat(body))push(b);push('\nendobj\n')};
  const W=595.28,H=841.89,N=pages.length;push('%PDF-1.4\n%\xE2\xE3\n');
  obj(1,'<< /Type /Catalog /Pages 2 0 R >>');obj(2,`<< /Type /Pages /Count ${N} /Kids [${pages.map((_,i)=>`${3+i*3} 0 R`).join(' ')}] >>`);
  pages.forEach((pg,i)=>{const o=3+i*3,c=`q ${W} 0 0 ${H} 0 0 cm /Im0 Do Q`;
    obj(o,`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${W} ${H}] /Resources << /XObject << /Im0 ${o+1} 0 R >> >> /Contents ${o+2} 0 R >>`);
    obj(o+1,[`<< /Type /XObject /Subtype /Image /Width ${pg.w} /Height ${pg.h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${pg.data.length} >>\nstream\n`,pg.data,'\nendstream']);
    obj(o+2,`<< /Length ${c.length} >>\nstream\n${c}\nendstream`)});
  const xref=len,n=3+N*3;push(`xref\n0 ${n}\n0000000000 65535 f \n`);for(let i=1;i<n;i++)push(String(offs[i]).padStart(10,'0')+' 00000 n \n');
  push(`trailer\n<< /Size ${n} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`);return new Blob(parts,{type:'application/pdf'})}
async function monthPdf(k){flash('Création du PDF…');try{await document.fonts.ready}catch(e){}
  const M=monthStats(k),P=monthStats(mShift(k,-1)),Wd=1240,Hd=1754,mx=100;const pages=[];let cv,x,y;
  const red=accentHex('d'),fg='#14181D',mu='#5E6873',ln='#E3E6EA',D='"Barlow Condensed","Arial Narrow",sans-serif',B='"Figtree",system-ui,sans-serif';
  const page=()=>{if(cv)pages.push(cv);cv=document.createElement('canvas');cv.width=Wd;cv.height=Hd;x=trCtx(cv.getContext('2d'));x.fillStyle='#fff';x.fillRect(0,0,Wd,Hd);
    [[red,0],['#6A97F2',1],['#E5AE22',2],['#55C985',3]].forEach(([c,i])=>{x.fillStyle=c;x.fillRect(mx+i*262,60,250,10)});
    x.fillStyle=mu;x.font=`500 22px ${B}`;x.fillText('Carnet de fonte · '+cap(mLabel(k)),mx,Hd-60);x.textAlign='right';x.fillText('Page '+(pages.length+1),Wd-mx,Hd-60);x.textAlign='left';y=150};
  const need=h=>{if(y+h>Hd-120)page()};
  const h2=t=>{need(110);y+=70;x.fillStyle=red;x.font=`800 40px ${D}`;x.fillText(t.toUpperCase(),mx,y);y+=26};
  page();x.fillStyle=mu;x.font=`600 26px ${B}`;x.fillText((P.n?'BILAN DU MOIS · écarts par rapport au mois précédent':'BILAN DU MOIS')+(S.settings.lbName||S.settings.fbName?' · '+(S.settings.lbName||S.settings.fbName):''),mx,y);y+=78;
  x.fillStyle=fg;x.font=`800 92px ${D}`;x.fillText(cap(mLabel(k)).toUpperCase(),mx,y);y+=50;
  const tiles=[['Séances',String(M.n),M.n-P.n],['Volume',fmtVol(M.vol),P.vol?Math.round((M.vol-P.vol)/P.vol*100)+' %':null],['Temps',fmtDurLong(M.dur||0),null],['Séries',String(M.sets),M.sets-P.sets],['Calories','≈ '+Math.round(M.kcal).toLocaleString(LOC),null],['Semaines actives',String(M.weeks),null]];
  tiles.forEach(([k2,v,d],i)=>{const c=i%3,r=Math.floor(i/3),X0=mx+c*350,Y0=y+r*170;x.fillStyle='#F3F4F6';x.beginPath();x.roundRect(X0,Y0,330,150,22);x.fill();
    x.fillStyle=mu;x.font=`600 24px ${B}`;x.fillText(k2.toUpperCase(),X0+26,Y0+46);x.fillStyle=fg;let fs=58;x.font=`800 ${fs}px ${D}`;while(x.measureText(v).width>280&&fs>30){fs-=2;x.font=`800 ${fs}px ${D}`}x.fillText(v,X0+26,Y0+112);
    if(d!==null&&d!==undefined&&P.n){const sv=typeof d==='number'?(d>=0?'+':'')+d:(String(d)[0]==='-'?d:'+'+d);x.fillStyle=String(sv)[0]==='-'?'#C0392B':'#1E8E4E';x.font=`700 22px ${B}`;x.textAlign='right';x.fillText(sv,X0+306,Y0+46);x.textAlign='left'}});
  y+=350;
  if(M.topM.length){h2('Muscles travaillés (séries)');const mxv=M.topM[0][1];for(const[m,n]of M.topM){need(54);y+=44;x.fillStyle=fg;x.font=`600 28px ${B}`;x.fillText(m,mx,y);x.fillStyle='#F0F1F3';x.beginPath();x.roundRect(mx+290,y-26,700,30,8);x.fill();
    x.fillStyle=red;x.beginPath();x.roundRect(mx+290,y-26,Math.max(12,700*n/mxv),30,8);x.fill();x.fillStyle=mu;x.font=`600 26px ${B}`;x.textAlign='right';x.fillText(String(n),Wd-mx,y);x.textAlign='left'}
    if(M.missing.length){need(60);y+=54;x.fillStyle=mu;x.font=`500 24px ${B}`;x.fillText('Pas travaillé ce mois : '+M.missing.join(', '),mx,y)}}
  if(M.prs.length){h2(`Records battus (${M.prs.length})`);for(const p of M.prs){need(52);y+=48;x.fillStyle=fg;x.font=`600 28px ${B}`;let n=ex(p.exId).name;while(x.measureText(n).width>620&&n.length>4)n=n.slice(0,-2);x.fillText(n,mx,y);
    x.fillStyle=mu;x.font=`500 26px ${B}`;x.textAlign='right';x.fillText(`${p.label} · ${p.value} · ${fmtShort(p.t)}`,Wd-mx,y);x.textAlign='left';x.strokeStyle=ln;x.beginPath();x.moveTo(mx,y+16);x.lineTo(Wd-mx,y+16);x.stroke()}}
  h2('Séances');const L=M.H.slice().sort((a,b)=>a.start-b.start);for(const w of L){need(52);y+=48;x.fillStyle=mu;x.font=`600 26px ${B}`;x.fillText(cap(fmtShort(w.start)),mx,y);
    x.fillStyle=fg;x.font=`600 28px ${B}`;let n=w.name;while(x.measureText(n).width>520&&n.length>4)n=n.slice(0,-2);x.fillText(n,mx+190,y);
    x.fillStyle=mu;x.font=`500 26px ${B}`;x.textAlign='right';x.fillText(`${fmtDurLong(w.end-w.start)} · ${fmtVol(wVolume(w))} · ${wSets(w)} séries`,Wd-mx,y);x.textAlign='left';x.strokeStyle=ln;x.beginPath();x.moveTo(mx,y+16);x.lineTo(Wd-mx,y+16);x.stroke()}
  pages.push(cv);
  const J=[];for(const c of pages){const b=await new Promise(r=>c.toBlob(r,'image/jpeg',.9));J.push({w:c.width,h:c.height,data:new Uint8Array(await b.arrayBuffer())})}
  const pdf=pdfFromJpegs(J),name=`bilan-${k}.pdf`;
  if(NATIVE&&CP.Filesystem&&CP.Share){try{const b64=await new Promise(ok=>{const fr=new FileReader();fr.onload=()=>ok(String(fr.result).split(',')[1]);fr.readAsDataURL(pdf)});
    const f=await CP.Filesystem.writeFile({path:name,data:b64,directory:'CACHE'});await CP.Share.share({title:'Bilan '+mLabel(k),files:[f.uri],dialogTitle:'Enregistrer ou partager le PDF'});return}catch(e){if(/cancel/i.test(String(e&&e.message)))return}}
  try{const f=new File([pdf],name,{type:'application/pdf'});if(navigator.canShare&&navigator.canShare({files:[f]})){await navigator.share({files:[f],title:'Bilan '+mLabel(k)});return}}catch(e){if(e&&e.name==='AbortError')return}
  const a=document.createElement('a');a.href=URL.createObjectURL(pdf);a.download=name;document.body.appendChild(a);a.click();setTimeout(()=>a.remove(),1000)}
function checkMonthReport(){const now=mKey(Date.now());if(S.settings.lastReport===now)return;const prev=mShift(now,-1),had=S.settings.lastReport;S.settings.lastReport=now;save();
  if(!had||!monthStats(prev).n||S.active)return;
  setTimeout(()=>{if(MODAL)return;openDlg({title:`Ton bilan de ${new Date(mStart(prev)).toLocaleDateString(LOC,{month:'long'})} est prêt`,html:`<p class="dtext">${monthStats(prev).n} séances, tes records et les muscles travaillés.</p>`,buttons:[{label:'Voir le bilan',kind:'primary',fn:()=>pushDetail({kind:'month',id:prev})},{label:'Plus tard',kind:'soft'}]})},800)}

/* ================= Rétrospective de l'année ================= */
/* Un bilan annuel, dans l'esprit des récapitulatifs de fin d'année : des chiffres
   qu'on ne voit nulle part ailleurs dans l'appli, parce qu'ils ne prennent leur
   sens qu'à cette échelle. Tout est calculé depuis l'historique local. */
function yearStats(y){
  const a=new Date(y,0,1).getTime(),b=new Date(y+1,0,1).getTime();
  const H=S.history.filter(w=>w.start>=a&&w.start<b);
  const mus={},exs={},mois=Array(12).fill(0),jours=Array(7).fill(0),heures=Array(24).fill(0);
  let vol=0,dur=0,kcal=0,sets=0,reps=0,prs=[];
  for(const w of H){
    vol+=wVolume(w);dur+=Math.max(0,w.end-w.start);kcal+=kcalFor(w);sets+=wSets(w);
    prs=prs.concat((w.prs||[]).map(p=>({...p,t:w.start})));
    const d=new Date(w.start);mois[d.getMonth()]++;jours[(d.getDay()+6)%7]++;heures[d.getHours()]++;
    for(const e of w.exercises){const X=ex(e.exId);
      for(const s of e.sets){if(s.t==='w'||s.done===false)continue;reps+=(+s.b||0)}
      const n=e.sets.filter(s=>s.t!=='w'&&s.done!==false).length;
      if(MAIN_M.includes(X.muscle))mus[X.muscle]=(mus[X.muscle]||0)+n;
      exs[e.exId]=(exs[e.exId]||0)+1}}
  /* la plus longue série de semaines d'affilée : ce qui compte sur un an, c'est la régularité */
  const sem=[...new Set(H.map(w=>monday(w.start)))].sort((x,z)=>x-z);
  let serie=0,cur=0,prev=0;
  for(const m of sem){cur=(prev&&m-prev<=7.5*864e5)?cur+1:1;serie=Math.max(serie,cur);prev=m}
  const topM=Object.entries(mus).sort((x,z)=>z[1]-x[1]);
  const topE=Object.entries(exs).sort((x,z)=>z[1]-x[1]).slice(0,5);
  return{y,H,n:H.length,vol,dur,kcal,sets,reps,prs,sem:sem.length,serie,mois,jours,heures,topM,topE};
}
/* Une tonne soulevée ne parle à personne : on la ramène à quelque chose de concret. */
function volImage(kg){
  const E=[[1300,'voiture citadine','voitures citadines'],[7500,'éléphant d\'Afrique','éléphants d\'Afrique'],
    [180000,'baleine à bosse','baleines à bosse'],[4e6,'Tour Eiffel','Tours Eiffel']];
  let best=E[0];for(const e of E)if(kg/e[0]>=1)best=e;
  const n=kg/best[0];if(n<1)return'';
  const q=n<10?Math.round(n*10)/10:Math.round(n);
  return`soit ${fmtNum(q)} ${q>=2?best[2]:best[1]}`;   /* en français le pluriel commence à deux */
}
function yearHTML(y){
  const Y=yearStats(y),P=yearStats(y-1);
  const h=Math.round(Y.dur/36e5),jmax=Math.max(...Y.jours),mmax=Math.max(...Y.mois);
  const JOURS=['lundi','mardi','mercredi','jeudi','vendredi','samedi','dimanche'];
  const jbest=Y.jours.indexOf(jmax),mbest=Y.mois.indexOf(mmax);
  const carte=(k,v,sub)=>`<div class="yc"><span class="yk">${k}</span><span class="yv">${v}</span>${sub?`<span class="ys">${sub}</span>`:''}</div>`;
  const ev=P.n?`${Y.n>=P.n?'+':''}${Y.n-P.n} par rapport à ${y-1}`:'';
  return`<div class="sheet-head"><button class="btn-ghost" data-act="d-close">${icon('chev-down')}Fermer</button><div class="sh-title">Rétrospective</div><span style="width:70px"></span></div>
  <div class="sheet-body"><div class="ywrap">
    <div class="yhero"><span class="yy">${y}</span><span class="yn">${fmtNum(Y.n)}</span><span class="yl">séance${Y.n>1?'s':''}</span>${ev?`<span class="ys">${ev}</span>`:''}</div>
    ${carte('Tu as soulevé',fmtVol(Y.vol),volImage(Y.vol))}
    ${carte('Passé à t\'entraîner',h+' h',`${fmtNum(Y.sets)} séries, ${fmtNum(Y.reps)} répétitions`)}
    ${carte('Semaines actives',Y.sem+' / 52',Y.serie>1?`meilleure série : ${Y.serie} semaines d'affilée`:'')}
    ${Y.n?carte('Ton jour de prédilection',cap(JOURS[jbest]),`${jmax} séance${jmax>1?'s':''}`):''}
    ${Y.n?carte('Ton meilleur mois',cap(new Date(y,mbest,1).toLocaleDateString(LOC,{month:'long'})),`${mmax} séance${mmax>1?'s':''}`):''}
    <div class="yc"><span class="yk">Tes mois</span><div class="ybars">${Y.mois.map((n,i)=>`<i style="height:${mmax?Math.max(3,n/mmax*100):3}%" title="${n}"></i>`).join('')}</div>
      <span class="ys">${['J','F','M','A','M','J','J','A','S','O','N','D'].join(' · ')}</span></div>
    ${Y.topE.length?`<div class="yc"><span class="yk">Tes exercices les plus pratiqués</span><ol class="ytop">${Y.topE.map(([id,n])=>`<li><span>${esc(ex(id).name)}</span><em>${n}×</em></li>`).join('')}</ol></div>`:''}
    ${Y.topM.length?carte('Muscle le plus travaillé',Y.topM[0][0],`${Y.topM[0][1]} séries`):''}
    ${(()=>{const M=yearMoments(Y);return M.length?`<div class="yc"><span class="yk">Séances marquantes</span>${momentsHTML(M)}</div>`:''})()}
    ${Y.prs.length?carte('Records battus',fmtNum(Y.prs.length),'de nouveaux sommets cette année'):''}
    <button class="btn btn-primary block" data-act="year-story:${y}">${icon('play')}Voir ma rétrospective</button>
    <button class="btn btn-soft block" data-act="year-share:${y}">Partager l'image</button>
    <p class="ys" style="text-align:center;padding:4px 0 10px">Calculée depuis ton historique, rien ne sort de ton téléphone.</p>
  </div></div>`;
}
/* Image verticale prête à publier, sur le même principe que le partage de séance. */
async function yearShare(y){
  const Y=yearStats(y);if(!Y.n)return flash('Aucune séance cette année');
  flash('Création de l\'image…');try{await document.fonts.ready}catch(e){}
  const W=1080,H=1920,out=document.createElement('canvas');out.width=W;out.height=H;
  const o=trCtx(out.getContext('2d'));
  const red=accentHex('d'),fg='#ECEEF0',mu='#8F98A1',
    D='"Barlow Condensed","Arial Narrow",sans-serif',B='"Figtree",system-ui,sans-serif';
  const g=o.createRadialGradient(540,90,80,540,420,1500);
  g.addColorStop(0,'#2A3039');g.addColorStop(.55,'#0E1012');g.addColorStop(1,'#0E1012');
  o.fillStyle=g;o.fillRect(0,0,W,H);

  o.fillStyle=red;o.font=`800 168px ${D}`;o.fillText(String(y),80,272);
  o.fillStyle=mu;o.font=`600 32px ${B}`;o.fillText(TR('MA RÉTROSPECTIVE MUSCU'),84,330);
  const ns=fmtNum(Y.n);
  o.font=`700 132px ${D}`;const nsW=o.measureText(ns).width;
  o.fillStyle=fg;o.fillText(ns,80,470);
  o.fillStyle=mu;o.font=`700 40px ${D}`;
  o.fillText(TR(`séance${Y.n>1?'s':''}`).toUpperCase(),80+nsW+22,470);

  /* un polaroïd : cadre clair légèrement tourné, face colorée, date en bas */
  const pol=(m,cx,cy,w,h,rot)=>{
    o.save();o.translate(cx,cy);o.rotate(rot*Math.PI/180);
    o.shadowColor='rgba(0,0,0,.45)';o.shadowBlur=26;o.shadowOffsetY=10;
    o.fillStyle='#F6F6F4';o.beginPath();o.roundRect(-w/2,-h/2,w,h,8);o.fill();
    o.shadowColor='transparent';
    const pad=13,fh=h-58;
    o.fillStyle=m.c?red:'#12161B';o.beginPath();o.roundRect(-w/2+pad,-h/2+pad,w-pad*2,fh-pad,4);o.fill();
    const x0=-w/2+pad+18;let yy=-h/2+pad+40;
    o.fillStyle=m.c?'rgba(255,255,255,.85)':'rgba(255,255,255,.8)';o.font=`700 19px ${B}`;
    for(const l of wrapTxt(o,TR(m.k).toUpperCase(),w-pad*2-36).slice(0,2)){o.fillText(l,x0,yy);yy+=24}
    o.fillStyle='#fff';o.font=`700 42px ${D}`;
    o.fillText(String(m.v).toUpperCase(),x0,-h/2+pad+fh-56);
    o.fillStyle='rgba(255,255,255,.75)';o.font=`500 21px ${B}`;
    o.fillText(ell(o,m.s,w-pad*2-36),x0,-h/2+pad+fh-24);
    o.fillStyle='#1A1A18';o.font=`700 30px ${D}`;o.textAlign='center';
    o.fillText(m.d,0,h/2-16);o.textAlign='left';
    o.restore();
  };
  const M=yearMoments(Y);
  if(M.length){
    const w=430,h=330,cx=[300,780],cy=[760,1130],rot=[-3.5,2.5,-2,3];
    M.slice(0,4).forEach((m,i)=>pol(m,cx[i%2],cy[(i/2)|0],w,h,rot[i]));
  }

  const h2=Math.round(Y.dur/36e5);
  const bas=[[TR('SOULEVÉ'),fmtVol(Y.vol)],[TR('HEURES'),fmtNum(h2)],[TR('RECORDS'),fmtNum(Y.prs.length)]];
  bas.forEach(([k,v],i)=>{const X0=80+i*307;
    o.fillStyle='#171A1E';o.beginPath();o.roundRect(X0,1420,293,150,24);o.fill();
    o.fillStyle=mu;o.font=`600 24px ${B}`;o.fillText(k,X0+22,1472);
    o.fillStyle=fg;let fs=50;o.font=`700 ${fs}px ${D}`;
    while(o.measureText(v).width>249&&fs>26){fs-=2;o.font=`700 ${fs}px ${D}`}
    o.fillText(v,X0+22,1530)});

  try{const L=await new Promise((ok,ko)=>{const im=new Image();im.onload=()=>ok(im);im.onerror=ko;im.src='media/logo.svg'});
    o.drawImage(L,80,H-230,110,110)}catch(e){}
  o.fillStyle=fg;o.font=`800 54px ${D}`;o.fillText('CARNET DE FONTE',214,H-158);
  o.fillStyle=mu;o.font=`500 28px ${B}`;o.fillText(TR('Carnet de muscu gratuit · sans pub'),214,H-116);

  const blob=await new Promise(r=>out.toBlob(r,'image/png'));
  const nom=`retrospective-${y}.png`;
  if(NATIVE&&CP.Filesystem&&CP.Share){try{
    const b64=await new Promise(ok=>{const fr=new FileReader();fr.onload=()=>ok(String(fr.result).split(',')[1]);fr.readAsDataURL(blob)});
    const f=await CP.Filesystem.writeFile({path:nom,data:b64,directory:'CACHE'});
    await CP.Share.share({title:`Ma rétrospective ${y}`,files:[f.uri],dialogTitle:'Partager'});return
  }catch(e){if(/cancel/i.test(String(e&&e.message)))return}}
  try{const f=new File([blob],nom,{type:'image/png'});
    if(navigator.canShare&&navigator.canShare({files:[f]})){await navigator.share({files:[f]});return}}catch(e){if(e&&e.name==='AbortError')return}
  const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download=nom;a.click();
  setTimeout(()=>URL.revokeObjectURL(url),4000);
}
/* deux utilitaires de texte pour le canevas, qui n'a ni retour à la ligne ni ellipse */
function wrapTxt(o,txt,max){const mots=String(txt).split(' '),L=[];let l='';
  for(const m of mots){const t=l?l+' '+m:m;if(o.measureText(t).width>max&&l){L.push(l);l=m}else l=t}
  if(l)L.push(l);return L}
function ell(o,txt,max){let t=String(txt);if(o.measureText(t).width<=max)return t;
  while(t.length>3&&o.measureText(t+'…').width>max)t=t.slice(0,-1);return t+'…'}
/* Le créneau favori, sur un cadran de 24 h : midi en haut, minuit en bas.
   Une heure moyenne ne veut rien dire ; une plage, si. */
const CRENEAUX=[['Matin',5,11],['Midi',11,14],['Après-midi',14,18],['Soirée',18,23],['Nuit',23,29]];
function creneau(Y){
  const h=Y.heures||[];let tot=0;for(const n of h)tot+=n;
  if(!tot)return null;
  let best=null;
  for(const [nom,a,b] of CRENEAUX){let n=0;for(let i=a;i<b;i++)n+=h[i%24]||0;
    if(!best||n>best.n)best={nom,a,b,n}}
  return{...best,pct:Math.round(best.n/tot*100),tot};
}
function dialSVG(Y){
  const C=creneau(Y);if(!C)return'';
  const R=112,cx=130,cy=130;
  const pt=(hh,r)=>{const a=((hh-12)/24)*2*Math.PI;return[cx+Math.sin(a)*r,cy-Math.cos(a)*r]};
  let ticks='';
  for(let i=0;i<24;i++){const gros=i%6===0,[x1,y1]=pt(i,R-(gros?14:7)),[x2,y2]=pt(i,R);
    ticks+=`<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" class="${gros?'tg':'tp'}"/>`}
  let lab='';
  for(const i of [0,6,12,18]){const [x,y]=pt(i,R-30);
    lab+=`<text x="${x.toFixed(1)}" y="${(y+5).toFixed(1)}" class="dl">${String(i).padStart(2,'0')}</text>`}
  /* l'arc du créneau : un simple arc de cercle entre les deux heures */
  const [ax,ay]=pt(C.a,R-3),[bx,by]=pt(C.b,R-3),grand=(C.b-C.a)>12?1:0;
  const arc=`<path d="M${ax.toFixed(1)},${ay.toFixed(1)} A${R-3},${R-3} 0 ${grand} 1 ${bx.toFixed(1)},${by.toFixed(1)}" class="da"/>`;
  const mid=(C.a+C.b)/2,[nx,ny]=pt(mid,R-34);
  return`<svg viewBox="0 0 260 260" class="dial" aria-hidden="true">
    <circle cx="${cx}" cy="${cy}" r="${R}" class="dc"/>${ticks}${lab}${arc}
    <line x1="${cx}" y1="${cy}" x2="${nx.toFixed(1)}" y2="${ny.toFixed(1)}" class="dn"/>
    <circle cx="${cx}" cy="${cy}" r="5" class="dp"/></svg>`;
}
/* La barre chargée : chaque chiffre de l'année devient un disque qui glisse sur la barre.
   Un tableau de chiffres ne se regarde pas ; une barre qui se charge, si. */
function barreSVG(Y){
  const h=Math.round(Y.dur/36e5);
  const L=[['Séances',fmtNum(Y.n)],['Heures',fmtNum(h)],['Séries',fmtNum(Y.sets)],
    ['Répétitions',fmtNum(Y.reps)],['Records',fmtNum(Y.prs.length)],['Semaines',fmtNum(Y.sem)],
    ['Volume',fmtVol(Y.vol)]];
  return`<div class="barre"><i class="bm"></i><i class="bm r"></i>
    ${L.map(([k,v],j)=>`<div class="bd" style="--dl:${.1+j*.13}s"><span>${k}</span><b>${v}</b></div>`).join('')}
    <i class="bs"></i></div>`;
}
/* L'équivalence, mais montrée : des disques de 20 kg plutôt qu'un chiffre abstrait. */
function disquesHTML(vol){
  const n=Math.round(vol/20);if(n<1)return'';
  const vus=Math.max(3,Math.min(14,Math.round(n/Math.pow(10,String(n).length-2))||3));
  return`<div class="disq">${Array.from({length:vus},(_,j)=>`<i style="--dl:${.1+j*.055}s"></i>`).join('')}</div>
    <span class="st-s">soit ${fmtNum(n)} disques de 20 kg</span>`;
}
/* Les séances qui sortent du lot. Quatre polaroïds qui arrivent en cascade :
   c'est ce qui donne une mémoire à l'année, là où les totaux restent abstraits. */
function yearMoments(Y){
  const H=Y.H;if(!H.length)return[];
  const d=t=>new Date(t).toLocaleDateString(LOC,{day:'numeric',month:'short'}).replace('.','');
  const nom=w=>{const e=w.exercises&&w.exercises[0];return w.name||(e?ex(e.exId).muscle:'')||'Séance'};
  const pick=(f)=>H.reduce((a,b)=>f(b)>f(a)?b:a,H[0]);
  const M=[];
  const rec=pick(w=>(w.prs||[]).length);
  if((rec.prs||[]).length)M.push({k:'Plus de records',i:'trophy',v:`${rec.prs.length} record${rec.prs.length>1?'s':''}`,s:nom(rec),d:d(rec.start),c:1});
  const lng=pick(w=>w.end-w.start);
  if(lng.end-lng.start>0)M.push({k:'Séance la plus longue',i:'clock',v:fmtDurLong(lng.end-lng.start),s:nom(lng),d:d(lng.start)});
  const hvy=pick(w=>wVolume(w));
  if(wVolume(hvy)>0)M.push({k:'Séance la plus lourde',i:'weight',v:fmtVol(wVolume(hvy)),s:nom(hvy),d:d(hvy.start),c:1});
  const tard=pick(w=>{const e=new Date(w.end);return e.getHours()*60+e.getMinutes()});
  M.push({k:'Fin la plus tardive',i:'timer',v:new Date(tard.end).toLocaleTimeString(LOC,{hour:'2-digit',minute:'2-digit'}),s:nom(tard),d:d(tard.start)});
  return M.slice(0,4);
}
function momentsHTML(M){
  return`<div class="pols">${M.map((m,j)=>`<figure class="pol" style="--r:${[-3.5,2.5,-2,3][j]||0}deg;--dl:${.12+j*.17}s">
    <div class="pf${m.c?' acc':''}"><span class="pk">${esc(m.k)}</span><span class="pi">${icon(m.i)}</span>
      <span class="pv">${esc(String(m.v))}</span><span class="ps">${esc(m.s)}</span></div>
    <figcaption>${esc(m.d)}</figcaption></figure>`).join('')}</div>`;
}
/* Rétrospective en mode story : plein écran, une idée par carte, ça défile tout seul
   et on touche pour avancer. C'est ce format qui donne envie de regarder jusqu'au bout,
   et de partager. Tout est fait en CSS et en DOM, aucune dépendance. */
let stT=null,stI=0,stN=0;
function yearStory(y){
  const Y=yearStats(y);if(!Y.n)return flash('Aucune séance cette année');
  const JOURS=['lundi','mardi','mercredi','jeudi','vendredi','samedi','dimanche'];
  const jmax=Math.max(...Y.jours),mmax=Math.max(...Y.mois);
  const h=Math.round(Y.dur/36e5),P=yearStats(y-1);
  const C=[];
  C.push({t:'a',k:String(y),v:'Ton année',s:'en fonte'});
  C.push({t:'b',k:'Tu t\'es entraîné',v:Y.n,u:`séance${Y.n>1?'s':''}`,
    s:P.n?`${Y.n>=P.n?'+':''}${Y.n-P.n} par rapport à ${y-1}`:'',num:1});
  C.push({t:'c',k:'Tu as soulevé',v:Math.round(Y.vol),u:'kg',s:volImage(Y.vol),num:1,html:disquesHTML(Y.vol),dur:5200});
  C.push({t:'d',k:'Sous la barre',v:h,u:`heure${h>1?'s':''}`,s:`${fmtNum(Y.sets)} séries et ${fmtNum(Y.reps)} répétitions`,num:1});
  C.push({t:'e',k:'Tu as été là',v:Y.sem,u:'semaines sur 52',
    s:Y.serie>1?`ta meilleure série : ${Y.serie} semaines d'affilée`:'',num:1});
  const CR=creneau(Y);
  if(CR)C.push({t:'f',k:'Ton créneau',v:CR.nom,s:`${CR.pct} % de tes séances${jmax?` · ${cap(JOURS[Y.jours.indexOf(jmax)])} est ton jour`:''}`,
    html:dialSVG(Y),dur:6000});
  else if(jmax)C.push({t:'f',k:'Ton jour, c\'est',v:cap(JOURS[Y.jours.indexOf(jmax)]),s:`${jmax} séances y sont passées`});
  if(mmax)C.push({t:'g',k:'Ton meilleur mois',v:cap(new Date(y,Y.mois.indexOf(mmax),1).toLocaleDateString(LOC,{month:'long'})),
    s:`${mmax} séance${mmax>1?'s':''}`});
  if(Y.topE.length)C.push({t:'h',k:'Ton exercice de l\'année',v:ex(Y.topE[0][0]).name,s:`${Y.topE[0][1]} fois`,
    list:Y.topE.slice(1,5).map(([id,n])=>`<li><span>${esc(ex(id).name)}</span><em>${n}×</em></li>`).join('')});
  if(Y.topM.length)C.push({t:'i',k:'Le muscle qui a le plus donné',v:Y.topM[0][0],s:`${Y.topM[0][1]} séries`});
  const MO=yearMoments(Y);
  if(MO.length)C.push({t:'m',k:'Certaines séances',v:'se sont démarquées',html:momentsHTML(MO),dur:7000});
  if(Y.prs.length)C.push({t:'j',k:'Tu as battu',v:Y.prs.length,u:`record${Y.prs.length>1?'s':''}`,s:'de nouveaux sommets',num:1});
  C.push({t:'l',k:'Ton année en un coup d\'œil',v:'',html:barreSVG(Y),dur:7500});
  C.push({t:'k',k:String(y),v:'Rendez-vous',s:`en ${y+1}`,fin:1});

  stN=C.length;stI=0;
  /* deux appuis rapprochés empilaient deux calques : on repart toujours d'un écran propre */
  clearTimeout(stT);document.querySelectorAll('#story').forEach(n=>n.remove());
  const el=document.createElement('div');el.id='story';el.className='story';
  el.innerHTML=`<div class="st-bars">${C.map(()=>'<i><b></b></i>').join('')}</div>
    <button class="st-x" aria-label="Fermer">${icon('x')||'✕'}</button>
    <div class="st-body"></div>
    <div class="st-nav"><button class="st-tap" data-d="-1" aria-label="Précédent"></button><button class="st-tap" data-d="1" aria-label="Suivant"></button></div>`;
  document.body.appendChild(el);document.body.classList.add('st-on');
  try{if(typeof trDom==='function')trDom(el)}catch(e){}

  const body=el.querySelector('.st-body'),bars=[...el.querySelectorAll('.st-bars b')];
  let t0=0,reste=0,pause=false;
  const DUR=4200,red=!window.matchMedia||!matchMedia('(prefers-reduced-motion: reduce)').matches;
  function show(i){
    if(i<0)i=0;
    if(i>=stN)return close();
    stI=i;const c=C[i];
    bars.forEach((b,j)=>{b.style.animation='none';b.style.width=j<i?'100%':'0'});
    void bars[i].offsetWidth;
    const du=c.dur||DUR;
    if(red)bars[i].style.animation=`stfill ${du}ms linear forwards`;else bars[i].style.width='100%';
    body.className='st-body t'+c.t;
    body.innerHTML=`<div class="st-card">
      <span class="st-k">${esc(c.k)}</span>
      ${c.v?`<span class="st-v${c.num?' n':''}">${c.num?'0':esc(String(c.v))}</span>`:''}
      ${c.u?`<span class="st-u">${esc(c.u)}</span>`:''}
      ${c.s?`<span class="st-s">${esc(c.s)}</span>`:''}
      ${c.list?`<ol class="st-list">${c.list}</ol>`:''}
      ${c.html||''}
      ${c.fin?`<div class="st-end"><button class="btn btn-primary block" data-act="year-share:${y}">Partager mon image</button></div>`:''}
    </div>`;
    /* la traduction passe d'ordinaire par un observateur, donc après coup : ici la carte
       serait vue en français une fraction de seconde. On traduit à la construction. */
    try{if(typeof trDom==='function')trDom(body)}catch(e){}
    if(c.num)countUp(body.querySelector('.st-v'),+c.v,red);
    clearTimeout(stT);t0=Date.now();pause=false;el.classList.remove('st-pause');
    if(!c.fin)stT=setTimeout(()=>show(stI+1),du);
  }
  /* un chiffre qui grimpe se regarde ; un chiffre posé se survole */
  function countUp(node,to,anim){
    if(!anim||to>1e7){node.textContent=fmtNum(to);return}
    const t0=performance.now(),d=900;
    (function step(t){const p=Math.min(1,(t-t0)/d),e=1-Math.pow(1-p,3);
      node.textContent=fmtNum(Math.round(to*e));if(p<1)requestAnimationFrame(step)})(t0);
  }
  function close(){clearTimeout(stT);el.remove();document.body.classList.remove('st-on');document.removeEventListener('keydown',key)}
  function key(e){if(e.key==='Escape')close();else if(e.key==='ArrowRight')show(stI+1);else if(e.key==='ArrowLeft')show(stI-1)}
  el.querySelector('.st-x').onclick=close;
  /* Maintenir fige la carte : sans ça, impossible de lire les dates des polaroïds.
     Un appui court reste une navigation, un appui long une pause. */
  const geler=()=>{if(pause)return;pause=true;clearTimeout(stT);
    reste=Math.max(0,(C[stI].dur||DUR)-(Date.now()-t0));
    bars[stI].style.animationPlayState='paused';el.classList.add('st-pause')};
  const degeler=()=>{if(!pause)return;pause=false;t0=Date.now()-((C[stI].dur||DUR)-reste);
    bars[stI].style.animationPlayState='running';el.classList.remove('st-pause');
    if(!C[stI].fin)stT=setTimeout(()=>show(stI+1),reste)};
  el.querySelectorAll('.st-tap').forEach(b=>{
    let hold=null,avale=false;
    const relache=()=>{clearTimeout(hold);if(pause){degeler();avale=true}};
    b.addEventListener('pointerdown',()=>{avale=false;hold=setTimeout(geler,240)});
    b.addEventListener('pointerup',relache);
    b.addEventListener('pointercancel',relache);
    /* la navigation reste sur le clic : c'est lui qu'émet aussi une activation au clavier */
    b.addEventListener('click',()=>{if(avale){avale=false;return}show(stI+(+b.dataset.d))})});
  document.addEventListener('keydown',key);
  show(0);
}
/* Proposée une fois, à la bascule de l'année : décembre pour regarder en arrière,
   janvier pour ceux qui ouvrent l'appli après les fêtes. */
function checkYearReport(){
  const d=new Date(),m=d.getMonth(),y=m===0?d.getFullYear()-1:d.getFullYear();
  if(m!==0&&!(m===11&&d.getDate()>=15))return;
  if(S.settings.lastYear===y||S.active)return;
  /* en dessous de cinq séances le bilan dessert plus qu'il ne motive : on ne le propose pas,
     il reste accessible depuis l'historique pour qui le veut */
  if(yearStats(y).n<5)return;
  S.settings.lastYear=y;save();
  setTimeout(()=>{if(MODAL)return;openDlg({title:`Ta rétrospective ${y} est prête`,
    html:`<p class="dtext">${yearStats(y).n} séances, le poids total soulevé, tes records et ta régularité sur l'année.</p>`,
    buttons:[{label:'La voir',kind:'primary',fn:()=>yearStory(y)},{label:'Plus tard',kind:'soft'}]})},1800);
}

/* ================= Images hors connexion ================= */
const MEDIA_CACHE='fonte-media';
function mediaUrls(){const u=new Set();
  try{if(typeof ANIM!=='undefined')ANIM.forEach(id=>{u.add(`media/anim/${encodeURIComponent(id)}.mp4`);u.add(`media/anim-t/${encodeURIComponent(id)}.webp`)})}catch(e){}
  for(const id in INFO){const i=INFO[id];if(i.img){u.add(`media/img/${encodeURIComponent(i.img)}-0.webp`);u.add(`media/img/${encodeURIComponent(i.img)}-1.webp`);u.add(`media/thumb/${encodeURIComponent(i.img)}-0.webp`)}if(i.oe){u.add(`media/oei/${i.oe}-t.webp`);for(const t of i.oe1?['hold']:['start','end'])u.add(`media/oei/${i.oe}-${t}.webp`)}if(i.rp){u.add(`media/repdb/${i.rp}-t.webp`);for(const t of i.rp1?['main']:['start','peak'])u.add(`media/repdb/${i.rp}-${t}.webp`)}}return[...u]}
let dlBusy=false;
async function downloadMedia(){if(dlBusy||!window.caches)return;dlBusy=true;const urls=mediaUrls();let done=0,fail=0;const lbl=()=>{const e=$('#dl-lbl');if(e)e.textContent=`Téléchargement… ${Math.round(done/urls.length*100)} %`};
  try{const c=await caches.open(MEDIA_CACHE);let i=0;const worker=async()=>{while(i<urls.length){const u=urls[i++];try{if(!(await c.match(u))){const r=await fetch(u);if(r.ok)await c.put(u,r);else fail++}}catch(e){fail++}done++;if(done%25===0)lbl()}};
    await Promise.all(Array.from({length:6},worker));S.settings.mediaOffline=Date.now();save()}catch(e){fail++}
  dlBusy=false;renderMain();flash(fail?`Images téléchargées (${fail} en échec, réessaie plus tard)`:'Toutes les images sont disponibles hors connexion')}

/* ================= Partage de routine ================= */
const b64e=t=>btoa(unescape(encodeURIComponent(t))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
const b64d=t=>decodeURIComponent(escape(atob(t.replace(/-/g,'+').replace(/_/g,'/'))));
function routineCode(r){const cus={};const e=r.exercises.map(x=>{const X=ex(x.exId);if(X.custom)cus[x.exId]={n:X.name,m:X.muscle,q:X.equip,t:X.type};return[x.exId,x.sets.map(z=>[z.t||'n',z.b===''||z.b==null?'':+z.b]),x.rest??S.settings.rest,x.ss||0]});
  return'FONTE1:'+b64e(JSON.stringify({v:1,n:r.name,e,c:cus}))}
const SHARE_BASE=NATIVE||!/^https?:$/.test(location.protocol)||/^(localhost|127\.)/.test(location.hostname)?'https://baboulinet05.github.io/MUSCUCYP/':location.origin+location.pathname;
function routineLink(r){return SHARE_BASE+'#r='+routineCode(r)}
function loadQR(){return window.qrcode?Promise.resolve(window.qrcode):new Promise((ok,ko)=>{const sc=document.createElement('script');sc.src='lib/qrcode.js';sc.onload=()=>ok(window.qrcode);sc.onerror=ko;document.head.append(sc)})}
function qrSVG(text){const q=qrcode(0,'L');q.addData(text);q.make();const n=q.getModuleCount(),m=2;let d='';for(let y=0;y<n;y++)for(let x=0;x<n;x++)if(q.isDark(y,x))d+=`M${x+m} ${y+m}h1v1h-1z`;return`<svg viewBox="0 0 ${n+2*m} ${n+2*m}" shape-rendering="crispEdges" role="img" aria-label="QR code de la routine"><path d="${d}" fill="#000"/></svg>`}
function shareRoutine(r){const link=routineLink(r);const txt=`Routine « ${r.name} » pour Carnet de fonte : ${link}\n\nSi le lien ne s'ouvre pas dans l'appli : Séance → Importer, puis colle tout ce message.`;
  const copy=()=>{const t=$('#shr');try{navigator.clipboard.writeText(txt).then(()=>flash('Copié : colle-le dans un message'),()=>{t.focus();t.select();flash('Sélectionné : copie-le manuellement')})}catch(e){t.focus();t.select()}return false};
  openDlg({title:'Partager la routine',html:`<p class="dtext">Ton pote scanne le QR code avec l'appareil photo, ou ouvre le lien que tu lui envoies. Seuls les exercices, les séries et les reps visées sont partagés, pas tes charges.</p><div class="qrbox" id="qrbox"><span class="muted">QR code…</span></div><textarea id="shr" class="ta" rows="4" readonly>${esc(txt)}</textarea>`,
  buttons:[...(navigator.share?[{label:'Envoyer…',kind:'primary',fn:()=>{navigator.share({text:txt}).catch(()=>{});return false}}]:[]),{label:'Copier',kind:navigator.share?'soft':'primary',fn:copy},{label:'Fermer',kind:'soft'}]});
  loadQR().then(()=>{const b=$('#qrbox');if(b)b.innerHTML=qrSVG(link)}).catch(()=>{const b=$('#qrbox');if(b)b.remove()})}
function validRoutine(d){
  const number=x=>(typeof x==='number'||typeof x==='string')&&Number.isFinite(+x)&&+x>=0;
  if(!record(d)||(d.v!=null&&d.v!==1)||(d.n!=null&&typeof d.n!=='string')||!Array.isArray(d.e)||!d.e.length||d.e.length>500)return false;
  if(d.c!==undefined&&(!record(d.c)||!Object.entries(d.c).every(([id,c])=>
    safeId(id)&&record(c)&&typeof c.n==='string'&&c.n.trim()&&MUSCLES.includes(c.m)&&
    safeId(c.t)&&Object.prototype.hasOwnProperty.call(TYPES,c.t)&&d.e.some(e=>Array.isArray(e)&&e[0]===id))))return false;
  return d.e.every(e=>Array.isArray(e)&&e.length<=4&&safeId(e[0])&&Array.isArray(e[1])&&e[1].length>0&&
    e[1].every(z=>Array.isArray(z)&&z.length===2&&['n','w','d','f'].includes(z[0])&&(z[1]==null||number(z[1])))&&
    (e[2]==null||number(e[2]))&&(!e[3]||safeId(e[3])||typeof e[3]==='number'))
}
function parseRoutineCode(txt){
  const m=String(txt).match(/FONTE1:([A-Za-z0-9_-]+)/);
  if(!m||m[1].length>1000000)return null;
  try{const d=JSON.parse(b64d(m[1]));return validRoutine(d)?d:null}catch(e){return null}
}
function importRoutineData(d){
  if(!validRoutine(d))return 'Routine invalide.';
  const map=Object.create(null),pending=[];
  for(const id of Object.keys(d.c||{})){if(EXI[id]&&!EXI[id].custom)continue;const c=d.c[id]||{};const same=allEx().concat(pending).find(x=>norm(x.name)===norm(c.n||''));if(same){map[id]=same.id;continue}
      if(!c.n||!MUSCLES.includes(c.m)||!TYPES[c.t])continue;const nid='c-'+uid();pending.push({id:nid,name:String(c.n).slice(0,80),muscle:c.m,equip:EQUIP.includes(c.q)?c.q:'Autre',type:c.t});map[id]=nid;}
    let skip=0;const exs=d.e.map(([id,sets,rest,ss])=>{id=map[id]||EDB_REDIR[id]||id;if(!EXI[id]&&!pending.some(x=>x.id===id)){skip++;return null}
      return{exId:id,ss:ss?String(ss):null,rest:Number.isFinite(+rest)?+rest:S.settings.rest,sets:(Array.isArray(sets)&&sets.length?sets:[['n','']]).slice(0,20).map(([t,b])=>({t:['n','w','d','f'].includes(t)?t:'n',a:'',b:b===''||b==null||!Number.isFinite(+b)?'':+b}))}}).filter(Boolean);
    if(!exs.length)return'Aucun exercice de cette routine n\'a été reconnu.';
    const base=String(d.n||'Routine partagée').slice(0,60);let name=base,k=2;while(S.routines.some(r=>r.name===name))name=`${base} (${k++})`;
    const R={id:uid(),name,exercises:exs};ssClean(R);S.custom.push(...pending);rebuildIndex();S.routines.push(R);save();ui.tab='seance';renderAll();flash(skip?`Routine importée (${skip} exercice${skip>1?'s':''} ignoré${skip>1?'s':''})`:'Routine importée');return null}
function importRoutineDlg(prefill){const err=t=>{const e=$('#rimp-err');e.textContent=t;e.hidden=false;return false};
  openDlg({title:'Importer une routine',html:`<p class="dtext">Colle le message ou le lien reçu d'un pote : il contient un code qui commence par FONTE1.</p><textarea id="rimp" class="ta" rows="5" autofocus>${esc(prefill||'')}</textarea><p class="derr" id="rimp-err" hidden></p>`,
  buttons:[{label:'Importer',kind:'primary',fn:()=>{const d=parseRoutineCode($('#rimp').value);if(!d)return err('Code introuvable ou abîmé : vérifie que tout le message a été collé.');const e=importRoutineData(d);if(e)return err(e)}},{label:'Annuler',kind:'soft'}]})}
/* ouverture d'un lien de partage (#r=FONTE1…) */
function checkShareLink(){const h=location.hash;if(!/^#r=FONTE1:/.test(h))return;let code;try{code=decodeURIComponent(h.slice(3))}catch(e){return flash('Lien de routine abîmé')}try{history.replaceState(null,'',location.pathname+location.search)}catch(e){}
  const d=parseRoutineCode(code);if(!d){flash('Lien de routine abîmé');return}
  const installed=NATIVE||navigator.standalone||matchMedia('(display-mode: standalone)').matches;
  const n=d.e.length,html=`<p class="dtext"><b>${esc(d.n||'Routine partagée')}</b> · ${n} exercice${n>1?'s':''}</p>`+(installed?'':`<p class="dtext" style="font-size:13px">Si Carnet de fonte est sur ton écran d'accueil, ouvre-le plutôt et colle le code dans <b>Séance → Importer</b> : Safari et l'appli installée ne partagent pas leurs données.</p>`);
  openDlg({title:'Routine reçue',html,buttons:[{label:'Ajouter à mes routines',kind:'primary',fn:()=>{const e=importRoutineData(d);if(e){flash(e);return}}},
    ...(installed?[]:[{label:'Copier le code',kind:'soft',fn:()=>{try{navigator.clipboard.writeText(code).then(()=>flash('Code copié : colle-le dans l\'appli'))}catch(e){}return false}}]),{label:'Plus tard',kind:'soft'}]})}
window.addEventListener('hashchange',checkShareLink);

/* ================= Chrono des séries en durée ================= */
const fmtClock=t=>Math.floor(t/60)+':'+String(t%60).padStart(2,'0');
function chronoStart(u,i){const E=findE(u);if(!E)return;const X=ex(E.exId);const st=E.sets[i];if(!st)return;const tgt=num(st.b)||num(ph(E,i).b)||0;
  ui.chrono={u,i,start:Date.now(),tgt,beeped:false};ensureAudio();
  openDlg({title:'Chrono',html:`<p class="dtext">${esc(X.name)} · série ${i+1}${tgt?` · objectif ${fmtSec(tgt)}`:''}</p><div class="chr" id="chr-t">0:00</div>${tgt?'<div class="chr-track"><div class="chr-fill" id="chr-f"></div></div>':''}`,
  buttons:[{label:'Arrêter et valider la série',kind:'primary',fn:()=>{const C=ui.chrono;ui.chrono=null;if(!C)return;const E2=findE(C.u);const s2=E2&&E2.sets[C.i];if(!s2)return;
      s2.b=String(Math.max(1,Math.round((Date.now()-C.start)/1000)));if(s2.done){save();renderEditor();return}toggleDone(C.u,C.i)}},{label:'Annuler',kind:'soft',fn:()=>{ui.chrono=null}}]})}
function chronoTick(){const C=ui.chrono;if(!C)return;if(!MODAL){ui.chrono=null;return}const sec=Math.floor((Date.now()-C.start)/1000);const el=$('#chr-t');if(el){const t=fmtClock(sec);if(el.textContent!==t)el.textContent=t}
  const f=$('#chr-f');if(f)f.style.transform=`scaleX(${Math.min(1,sec/C.tgt)})`;
  if(C.tgt&&!C.beeped&&sec>=C.tgt){C.beeped=true;beep();vib('end');if(el)el.classList.add('ok')}}
setInterval(chronoTick,250);

/* ================= Muscles négligés ================= */
const NEG_M=['Pectoraux','Dos','Épaules','Biceps','Triceps','Quadriceps','Ischios','Fessiers','Mollets','Abdos'];
function neglected(){const H=S.history;if(H.length<4||Date.now()-H[H.length-1].start<14*864e5)return[];const last={};
  for(const w of H)for(const e of w.exercises){const m=ex(e.exId).muscle;if(!(m in last)&&e.sets.some(z=>z.t!=='w'))last[m]=w.start}
  return NEG_M.map(m=>({m,d:last[m]?Math.floor((Date.now()-last[m])/864e5):null})).filter(x=>x.d===null||x.d>=10).sort((a,b)=>(b.d??1e9)-(a.d??1e9)).slice(0,5)}
function neglectHTML(){const L=neglected();if(!L.length)return'';
  return`<section class="card negc"><div class="mini"><span class="k">Muscles à travailler</span><span class="s">Pas entraînés depuis au moins 10 jours</span></div><div class="negl">${L.map(x=>`<button class="chip" data-act="neg-open:${esc(x.m)}">${esc(x.m)} · ${x.d===null?'jamais':x.d+' j'}</button>`).join('')}</div></section>`}

/* ================= Prochaine séance ================= */
const isRoutineW=(w,r)=>w.routineId?w.routineId===r.id:w.name===r.name;
function routineLast(r){const w=S.history.find(w=>isRoutineW(w,r));return w?w.start:0}
function nextRoutine(){const R=S.routines;if(R.length<2||!S.history.length)return null;
  const lw=S.history.find(w=>R.some(r=>isRoutineW(w,r)));if(!lw)return null;const lr=R.find(r=>isRoutineW(lw,r));
  const cyc=lr.prog?R.filter(r=>r.prog===lr.prog):R.filter(r=>!r.prog&&routineLast(r)>Date.now()-45*864e5);if(cyc.length<2)return null;
  let best=null,bt=Infinity;for(const r of cyc){if(r===lr)continue;const t=routineLast(r);if(t<bt){bt=t;best=r}}return best?{r:best,t:bt}:null}
function nextHTML(){if(S.active)return'';const n=nextRoutine();if(!n)return'';const r=n.r,d=n.t?Math.floor((Date.now()-n.t)/864e5):null;
  return`<section class="card nextc"><div class="mini"><span class="k">Prochaine séance</span><span class="v">${esc(r.name)}</span><span class="s">${d===null?'Pas encore faite':d===0?'Faite aujourd\'hui':`Dernière fois il y a ${d} jour${d>1?'s':''}`} · ${r.exercises.length} exercice${r.exercises.length>1?'s':''}</span></div><button class="btn btn-primary block" data-act="start-routine:${r.id}">${icon('play')}Démarrer</button></section>`}

