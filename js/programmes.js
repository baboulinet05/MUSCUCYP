'use strict';
/* ================= Programmes sur plusieurs semaines =================
   On se greffe sur l'existant plutot que de le doubler : les seances restent des
   routines ordinaires, la semaine type reste S.plan, et la semaine de recuperation
   reutilise le mecanisme de decharge deja en place (S.settings.deloadUntil). */
const PG_SEM = [4, 6, 8, 12];
const PG_PROG = {
  charge: {nom: 'Charges', aide: 'Ajoute du poids chaque semaine'},
  reps:   {nom: 'Répétitions', aide: 'Ajoute une répétition par série chaque semaine'},
  aucune: {nom: 'Aucune', aide: 'Tu gères toi-même'}
};
const pgListe = () => (S.programs || []);
const pgActif = () => pgListe().find(p => p.status === 'actif') || null;
const pgRoutines = p => (p.routineIds || []).map(id => S.routines.find(r => r.id === id)).filter(Boolean);
/* Une routine par seance, dans l'ordre des jours, avec un trou quand elle a ete supprimee.
   Filtrer les routines manquantes (pgRoutines) decale toutes les suivantes d'un jour : la
   seance du vendredi se retrouvait programmee le mercredi. Tout ce qui associe une routine
   a un jour passe par cette liste alignee. */
const pgRoutinesAlignees = p => (p.routineIds || []).map(id => S.routines.find(r => r.id === id) || null);

/* ================= Programmes : validation et fusion entre appareils =================
   Un programme se modifie sur plusieurs appareils a la fois. Garder « le dernier qui
   parle » ferait perdre les seances cochees sur l'autre telephone, donc on fusionne champ
   par champ. Toutes les regles sont commutatives et repetables : fusionner deux fois, ou
   dans l'autre sens, donne le meme programme.
   - absent d'un cote : garde. Supprime (removedItems « programs/id ») : disparait partout.
   - champs du programme (nom, statut, jours, routines...) : le plus recent (updated) gagne.
   - chaque seance cochee ou decochee porte sa date : la derniere action sur elle gagne,
     et a egalite la seance reste cochee : on ne perd jamais une seance faite.
   - chaque report porte sa date : le dernier gagne.
   - un seul programme actif : celui qui l'est devenu en dernier. */
const PG_CHAMPS = ['id', 'name', 'weeks', 'days', 'routineIds', 'start', 'deload', 'prog', 'status', 'profile', 'updated', 'done', 'undone', 'moved', 'movedAt'];
const PG_TABLES = ['done', 'undone', 'moved', 'movedAt'];

/* Forme canonique : mêmes champs dans le même ordre, tables triees. Sert a comparer deux
   programmes sans que l'ordre d'ecriture des cles ne compte. Les champs qu'une version
   future ajouterait sont conserves, jamais jetes. */
function pgCanon(p) {
  const tri = o => Object.fromEntries(Object.keys(o || {}).sort().map(k => [k, o[k]]));
  const out = {};
  for (const k of PG_CHAMPS) if (p[k] !== undefined) out[k] = PG_TABLES.includes(k) ? tri(p[k]) : p[k];
  for (const k of Object.keys(p).sort()) if (!(k in out)) out[k] = p[k];
  return out;
}
const pgJSON = p => JSON.stringify(pgCanon(p));

/* Le plus recent des deux ; a egalite, un choix stable (jamais depend de l'ordre). */
function pgPlusRecent(a, b) {
  const ta = a.updated || 0, tb = b.updated || 0;
  if (ta !== tb) return ta > tb ? a : b;
  return pgJSON(a) >= pgJSON(b) ? a : b;
}

function pgFusion2(a, b) {
  if (pgJSON(a) === pgJSON(b)) return a;
  const w = pgPlusRecent(a, b), l = w === a ? b : a;
  const out = Object.assign({}, l, w);
  const de = (p, k) => p[k] || {};
  const done = {}, undone = {};
  for (const k of new Set([...Object.keys(de(a, 'done')), ...Object.keys(de(b, 'done')), ...Object.keys(de(a, 'undone')), ...Object.keys(de(b, 'undone'))])) {
    const td = Math.max(de(a, 'done')[k] || 0, de(b, 'done')[k] || 0);
    const tu = Math.max(de(a, 'undone')[k] || 0, de(b, 'undone')[k] || 0);
    if (td > 0 && td >= tu) done[k] = td; else if (tu > 0) undone[k] = tu;
  }
  const moved = {}, movedAt = {};
  for (const k of new Set([...Object.keys(de(a, 'moved')), ...Object.keys(de(b, 'moved'))])) {
    const va = de(a, 'moved')[k], vb = de(b, 'moved')[k];
    const ta = de(a, 'movedAt')[k] || 0, tb = de(b, 'movedAt')[k] || 0;
    let v, t;
    if (va === undefined) { v = vb; t = tb; }
    else if (vb === undefined) { v = va; t = ta; }
    else if (ta !== tb) { v = ta > tb ? va : vb; t = Math.max(ta, tb); }
    else { v = Math.max(va, vb); t = ta; }   // sans date (donnees 7.0) : le report le plus tardif
    moved[k] = v; if (t) movedAt[k] = t;
  }
  out.done = done; out.moved = moved;
  if (Object.keys(undone).length) out.undone = undone; else delete out.undone;
  if (Object.keys(movedAt).length) out.movedAt = movedAt; else delete out.movedAt;
  const u = Math.max(a.updated || 0, b.updated || 0);
  if (u) out.updated = u;
  return pgCanon(out);
}

function pgFusion(locaux, distants, supprimes = new Set()) {
  const rows = new Map();
  for (const p of [...(locaux || []), ...(distants || [])]) {
    if (!p || typeof p !== 'object' || !p.id || supprimes.has(p.id)) continue;
    const prev = rows.get(p.id);
    rows.set(p.id, prev ? pgFusion2(prev, p) : p);
  }
  let liste = [...rows.values()];
  const actifs = liste.filter(p => p.status === 'actif');
  if (actifs.length > 1) {
    const g = actifs.reduce((x, y) => pgPlusRecent(x, y));
    liste = liste.map(p => p.status === 'actif' && p !== g ? Object.assign({}, p, {status: 'suspendu'}) : p);
  }
  return liste;
}

/* Forme minimale pour qu'un programme soit manipulable sans risque. On exige les types,
   pas les valeurs exactes : un champ inconnu d'une version future passe, un champ qui
   aurait le mauvais type (et ferait planter l'ecran) est refuse. */
function pgValide(l) {
  const nombre = x => typeof x === 'number' && Number.isFinite(x);
  const table = x => x === undefined || (record(x) && Object.values(x).every(nombre));
  return Array.isArray(l) && new Set(l.map(p => p && p.id)).size === l.length && l.every(p =>
    record(p) && safeId(p.id) && typeof p.name === 'string' && nombre(p.weeks) && p.weeks >= 1 && p.weeks <= 104 &&
    Array.isArray(p.days) && p.days.every(d => Number.isInteger(d) && d >= 0 && d <= 6) &&
    Array.isArray(p.routineIds) && p.routineIds.every(safeId) && nombre(p.start) && typeof p.status === 'string' &&
    PG_TABLES.every(k => table(p[k])) &&
    (p.deload === undefined || (Array.isArray(p.deload) && p.deload.every(Number.isInteger))) &&
    (p.prog === undefined || record(p.prog)) && (p.updated === undefined || nombre(p.updated)));
}
/* Les programmes supprimes (par un futur « supprimer ») voyagent comme les autres suppressions. */
const pgSupprimes = removed => new Set([...(removed || [])].filter(k => k.startsWith('programs/')).map(k => k.slice(9)));

/* Une semaine de recuperation est une semaine du programme, pas un reglage separe. */
const pgRecup = (p, sem) => (p.deload || []).includes(sem);

/* Combien de seances au total, les semaines de recuperation comprises. */
function pgTotal(p) { return p.weeks * (p.days || []).length; }
function pgFaites(p) { return Object.keys(p.done || {}).length; }
function pgAvance(p) { const t = pgTotal(p); return t ? Math.round(pgFaites(p) / t * 100) : 0; }

/* Le lundi de la semaine n (1-based) du programme. */
function pgLundi(p, sem) { return monday(p.start) + (sem - 1) * 7 * 864e5; }

/* La semaine en cours, bornee aux semaines du programme. */
function pgSemaine(p) {
  const n = Math.floor((monday(Date.now()) - monday(p.start)) / (7 * 864e5)) + 1;
  return Math.max(1, Math.min(p.weeks, n));
}

/* La date prevue d'une seance, en tenant compte d'un eventuel report. */
function pgDate(p, sem, jour) {
  const k = sem + ':' + jour;
  if (p.moved && p.moved[k]) return p.moved[k];
  return pgLundi(p, sem) + jour * 864e5;
}

/* La prochaine seance a faire : la premiere non faite, a partir d'aujourd'hui, et
   a defaut la premiere en retard. Renvoie null si le programme est fini. */
function pgProchaine(p) {
  if (!p || p.status !== 'actif') return null;
  const jours = (p.days || []).slice().sort((a, b) => a - b);
  const maintenant = Date.now(), aujourdhui = monday(Date.now()) + dow(Date.now()) * 864e5;
  let retard = null;
  for (let sem = 1; sem <= p.weeks; sem++) {
    for (const j of jours) {
      const k = sem + ':' + j;
      if (p.done && p.done[k]) continue;
      const quand = pgDate(p, sem, j);
      const R = pgRoutinesAlignees(p), r = R[(p.days || []).indexOf(j) % Math.max(1, R.length)] || undefined;
      const item = {sem, jour: j, cle: k, quand, routine: r, recup: pgRecup(p, sem)};
      /* Une seance en retard passe avant une seance a venir : sans ca on ne la voit
         jamais, et on ne peut donc pas la reporter. */
      if (quand < aujourdhui) { if (!retard) retard = Object.assign({}, item, {enRetard: true}); continue; }
      return retard || item;
    }
  }
  return retard;
}

/* La progression s'applique a la semaine : on ne touche jamais l'historique, seulement
   ce qui est propose pour la seance a venir. L'utilisateur reste libre de modifier. */
function pgSuggestion(p, sem) {
  const pr = p.prog || {kind: 'aucune'};
  if (pr.kind === 'aucune' || sem <= 1) return null;
  if (pgRecup(p, sem)) return {texte: 'Semaine de récupération : allège d’environ 15 %', recup: true};
  const n = sem - 1 - (p.deload || []).filter(d => d < sem).length;
  if (n <= 0) return null;
  const pas = +pr.step || (pr.kind === 'charge' ? 2.5 : 1);
  return pr.kind === 'charge'
    ? {texte: `Semaine ${sem} · repère : +${fmt(n * pas)} kg`, kg: n * pas}
    : {texte: `Semaine ${sem} · repère : +${n * pas} reps par série`, reps: n * pas};
}

/* Au demarrage d'une semaine de recuperation, on arme la decharge existante plutot
   que d'inventer un second mecanisme. */
function pgSyncRecup() {
  const p = pgActif(); if (!p) return;
  const sem = pgSemaine(p);
  if (!pgRecup(p, sem)) return;
  const fin = pgLundi(p, sem) + 7 * 864e5;
  if ((S.settings.deloadUntil || 0) < fin) { S.settings.deloadUntil = fin; save(); }
}

/* Creation : on reutilise le generateur, le decoupage et le materiel des salles. */
function pgCreer(o) {
  const gym = (S.settings.gyms || []).find(g => g.id === o.gymId);
  const eq = gym ? gym.equipment : (ONB_EQ[(S.settings.profile || {}).where] || ONB_EQ.salle);
  const reps = {force: [5, 8, 180, 90], muscle: [8, 12, 150, 75], seche: [12, 15, 75, 45], forme: [10, 12, 90, 60]}[o.goal] || [8, 12, 150, 75];
  const routines = onbSplit(+o.perWeek, o.lvl).map(([nom, zone]) => {
    const W = genWorkout({dur: +o.dur, zone, eq});
    W.exercises.forEach(e => {
      const X = ex(e.exId), comp = COMPOUND.test(norm(X.name));
      const nS = o.lvl === 'deb' ? 3 : comp && o.goal === 'force' ? 5 : comp ? 4 : 3;
      e.rest = comp ? reps[2] : reps[3];
      e.sets = Array.from({length: nS}, () => ({t: 'n', a: '', b: X.type === 't' ? '40' : String(comp ? reps[0] : reps[1])}));
    });
    return {id: uid(), name: nom, prog: o.name, exercises: W.exercises};
  });
  S.routines = S.routines.concat(routines);
  const jours = (ONB_DAYS[+o.perWeek] || [0, 2, 4]).slice(0, +o.perWeek);
  const p = {
    id: uid(), name: o.name, weeks: +o.weeks, days: jours,
    routineIds: routines.map(r => r.id), start: monday(Date.now()),
    deload: o.deload || (+o.weeks >= 8 ? [Math.ceil(+o.weeks / 2), +o.weeks] : [+o.weeks]),
    prog: {kind: o.progKind || 'charge', step: +o.progStep || 2.5},
    status: 'actif', done: {}, moved: {}, updated: Date.now(),
    profile: {goal: o.goal, lvl: o.lvl, dur: +o.dur, gymId: o.gymId || ''}
  };
  // un seul programme actif a la fois : les autres passent en pause, rien n'est perdu
  pgListe().forEach(x => { if (x.status === 'actif') { x.status = 'suspendu'; x.updated = Date.now(); } });
  S.programs = pgListe().concat([p]);
  S.plan = {}; jours.forEach((d, i) => { if (routines[i]) S.plan[d] = routines[i].id; });
  S.settings.weekGoal = jours.length;
  save(); return p;
}

function pgDupliquer(id) {
  const o = pgListe().find(x => x.id === id); if (!o) return null;
  /* Une routine manquante garde sa place : sans ca, la copie decalerait les suivantes. */
  const copies = pgRoutinesAlignees(o).map(r => r ? Object.assign({}, r, {id: uid(), name: r.name}) : null);
  S.routines = S.routines.concat(copies.filter(Boolean));
  const p = Object.assign({}, o, {
    id: uid(), name: o.name + ' (copie)', routineIds: copies.map((r, i) => r ? r.id : o.routineIds[i]),
    start: monday(Date.now()), status: 'suspendu', done: {}, moved: {}, updated: Date.now()
  });
  delete p.undone; delete p.movedAt;
  S.programs = pgListe().concat([p]); save(); return p;
}

/* Le planning de la semaine reprend les jours et routines du programme actif. */
function pgAppliquerPlan(p) {
  if (!p) return;
  S.plan = {};
  const R = pgRoutinesAlignees(p);
  (p.days || []).forEach((d, i) => { if (R[i]) S.plan[d] = R[i].id; });
}
function pgStatut(id, statut) {
  const p = pgListe().find(x => x.id === id); if (!p) return;
  const t = Date.now();
  if (statut === 'actif') pgListe().forEach(x => { if (x.id !== id && x.status === 'actif') { x.status = 'suspendu'; x.updated = t; } });
  p.status = statut; p.updated = t;
  if (statut === 'actif') pgAppliquerPlan(p);
  save();
}

/* Supprimer un programme : on garde une trace de la suppression pour que les autres appareils
   (et une ancienne sauvegarde) ne le fassent pas revenir. Les routines et l'historique restent. */
function pgSupprimer(id) {
  if (!pgListe().some(x => x.id === id)) return;
  S.removedItems = [...(S.removedItems || []), 'programs/' + id];
  S.programs = pgListe().filter(x => x.id !== id);
  ui.detail = []; save(); renderDetail(); renderAll(); flash('Programme supprimé');
}

/* Restaurer une sauvegarde : un programme supprime depuis ne doit pas etre re-supprime par la
   trace de suppression du cloud. On le recree sous un nouvel identifiant, et on garde les traces
   de suppression deja connues au lieu de les remplacer par celles, plus anciennes, de la sauvegarde. */
function pgRestaurer(d, actuelles) {
  const trace = new Set([...(actuelles || []), ...(d.removedItems || [])]);
  const neuf = new Map();   // routines supprimees depuis la sauvegarde : nouvel identifiant, references mises a jour
  const routines = (d.routines || []).map(r => trace.has('routines/' + r.id) ? (neuf.set(r.id, uid()), {...r, id: neuf.get(r.id)}) : r);
  const suit = i => neuf.get(i) || i;
  const plan = Object.fromEntries(Object.entries(d.plan || {}).map(([k, v]) => [k, suit(v)]));
  const programs = (d.programs || []).map(p => {
    const q = trace.has('programs/' + p.id) ? {...p, id: uid(), updated: Date.now()} : p;
    return neuf.size ? {...q, routineIds: (q.routineIds || []).map(suit)} : q;
  });
  const collections = (d.collections || []).map(c => trace.has('collections/' + c.id) ? {...c, id: uid(), updated: Date.now()} : c);
  return {programs, routines, plan, collections, removedItems: [...trace]};
}

/* Reporter une seance manquee : on deplace la date, on ne supprime jamais la seance. */
function pgReporter(id, cle, vers) {
  const p = pgListe().find(x => x.id === id); if (!p) return;
  p.moved = p.moved || {}; p.moved[cle] = vers;
  p.movedAt = p.movedAt || {}; p.movedAt[cle] = Date.now(); save();
}
function pgCocher(id, cle, fait) {
  const p = pgListe().find(x => x.id === id); if (!p) return;
  p.done = p.done || {};
  /* Cocher et decocher sont dates tous les deux : c'est la derniere action sur la seance
     qui l'emporte entre deux appareils, au lieu qu'une coche disparaisse ou revienne. */
  if (fait) { p.done[cle] = Date.now(); if (p.undone) delete p.undone[cle]; }
  else { delete p.done[cle]; p.undone = p.undone || {}; p.undone[cle] = Date.now(); }
  save();
}

/* Quand une seance est terminee, on coche automatiquement celle du programme qui
   correspond — sans jamais ecraser un pointage fait a la main. */
function pgAuto(routineId) {
  const p = pgActif(); if (!p || !routineId) return;
  const i = (p.routineIds || []).indexOf(routineId); if (i < 0) return;
  const jour = (p.days || [])[i]; if (jour === undefined) return;
  const cle = pgSemaine(p) + ':' + jour;
  if (!(p.done || {})[cle]) pgCocher(p.id, cle, true);
}

/* Assistant : quatre reglages, le reste vient du profil et de la salle. */
function pgNewDlg() {
  const pr = S.settings.profile || {}, gyms = S.settings.gyms || [];
  openDlg({title: 'Nouveau programme', html: `
    <label class="fld"><span>Nom</span><input id="pg-nom" maxlength="40" value="Mon programme"></label>
    <label class="fld"><span>Durée</span><select id="pg-weeks" class="sel">${PG_SEM.map(w => `<option value="${w}" ${w === 8 ? 'selected' : ''}>${w} semaines</option>`).join('')}</select></label>
    <label class="fld"><span>Séances par semaine</span><select id="pg-per" class="sel">${[2,3,4,5,6].map(n => `<option value="${n}" ${n === (S.settings.weekGoal || 3) ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
    <label class="fld"><span>Durée d’une séance</span><select id="pg-dur" class="sel">${[30,45,60,75,90].map(d => `<option value="${d}" ${d === 60 ? 'selected' : ''}>${d} min</option>`).join('')}</select></label>
    <label class="fld"><span>Objectif</span><select id="pg-goal" class="sel">${[['muscle','Prendre du muscle'],['force','Gagner en force'],['seche','Perdre du gras'],['forme','Garder la forme']].map(([v,l]) => `<option value="${v}" ${pr.goal === v ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
    <label class="fld"><span>Niveau</span><select id="pg-lvl" class="sel">${[['deb','Débutant'],['inter','Intermédiaire'],['conf','Confirmé']].map(([v,l]) => `<option value="${v}" ${pr.lvl === v ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
    ${gyms.length ? `<label class="fld"><span>Salle</span><select id="pg-gym" class="sel"><option value="">Mon matériel habituel</option>${gyms.map(g => `<option value="${esc(g.id)}">${esc(g.name)}</option>`).join('')}</select></label>` : ''}
    <label class="fld"><span>Progression</span><select id="pg-prog" class="sel">${Object.entries(PG_PROG).map(([k, v]) => `<option value="${k}" ${k === 'charge' ? 'selected' : ''}>${v.nom} — ${v.aide}</option>`).join('')}</select></label>
    <p class="dtext">Tout reste modifiable ensuite : les exercices, le planning, la progression et les semaines de récupération.</p>`,
    buttons: [{label: 'Créer', kind: 'primary', fn: () => {
      const g = id => (document.getElementById(id) || {}).value;
      const p = pgCreer({name: (g('pg-nom') || 'Mon programme').trim().slice(0, 40) || 'Mon programme',
        weeks: g('pg-weeks'), perWeek: g('pg-per'), dur: g('pg-dur'), goal: g('pg-goal'),
        lvl: g('pg-lvl'), gymId: g('pg-gym') || '', progKind: g('pg-prog')});
      closeDlg(); ui.detail = []; pushDetail({kind: 'pg', id: p.id}); renderMain();
      flash('Programme créé · ' + p.weeks + ' semaines');
      return false;
    }}, {label: 'Annuler', kind: 'soft'}]});
}

/* Reporter : on propose les jours a venir, on n'efface rien. */
function pgMoveDlg(id, cle) {
  const p = pgListe().find(x => x.id === id); if (!p) return;
  const base = monday(Date.now()) + dow(Date.now()) * 864e5;
  const choix = Array.from({length: 10}, (_, i) => base + (i + 1) * 864e5);
  openDlg({kind: 'sheet', title: 'Reporter la séance',
    items: choix.map(t => ({label: DAYS[dow(t)] + ' ' + new Date(t).getDate() + '/' + (new Date(t).getMonth() + 1),
      fn: () => { pgReporter(id, cle, t); renderDetail(); renderMain(); flash('Séance reportée'); }}))});
}

/* ================= Modèles de programmes ================= */
const PROGRAMS=[
 {name:'Full body',desc:'3 séances par semaine, alterne A et B. Idéal pour débuter ou reprendre.',r:[['Full body A',[['Squat barre haute',3],['Développé couché barre',3],['Rowing barre buste penché',3],['Développé haltères assis',3],['Curl barre EZ',2],['Planche (gainage)',3]]],['Full body B',[['Soulevé de terre',3],['Développé incliné haltères',3],['Tractions pronation',3],['Fentes marchées haltères',3],['Extension triceps corde',2],['Relevés de jambes suspendu',3]]]]},
 {name:'Upper / Lower',desc:'4 séances par semaine : haut, bas, haut, bas. Le meilleur compromis force et volume.',r:[['Haut A',[['Développé couché barre',4],['Rowing barre buste penché',4],['Développé militaire debout',3],['Tirage vertical prise large',3],['Curl haltères alterné',3],['Extension triceps corde',3]]],['Bas A',[['Squat barre haute',4],['Soulevé de terre roumain barre',3],['Presse à cuisses',3],['Leg curl assis',3],['Mollets debout machine',4],['Crunch poulie',3]]],['Haut B',[['Développé incliné haltères',4],['Tirage vertical prise serrée',4],['Élévations latérales haltères',4],['Rowing assis poulie prise serrée',3],['Pec deck (butterfly)',3],['Curl marteau',3],['Extension au-dessus de la tête poulie',3]]],['Bas B',[['Hack squat',4],['Hip thrust barre',3],['Leg extension',3],['Leg curl allongé',3],['Squat bulgare haltères',3],['Mollets assis machine',4]]]]},
 {name:'Push / Pull / Legs',desc:'3 ou 6 séances par semaine. Chaque muscle travaillé à fond une ou deux fois.',r:[['Push',[['Développé couché barre',4],['Développé incliné haltères',3],['Développé haltères assis',3],['Élévations latérales poulie',4],['Extension triceps corde',3],['Extension au-dessus de la tête poulie',3]]],['Pull',[['Tractions pronation',4],['Rowing barre buste penché',3],['Tirage vertical prise serrée',3],['Face pull',3],['Curl incliné haltères',3],['Curl marteau corde',3]]],['Legs',[['Squat barre haute',4],['Soulevé de terre roumain barre',3],['Presse à cuisses',3],['Leg curl assis',3],['Leg extension',3],['Mollets debout machine',4]]]]},
 {name:'Jambes complète',desc:'Une séance jambes sur machines, pour combler le retard sans charger le dos.',r:[['Jambes machines',[['Presse à cuisses',4],['Hack squat',3],['Leg extension',3],['Leg curl assis',4],['Soulevé de terre roumain haltères',3],['Abduction machine',3],['Mollets debout machine',4]]]]},
 {name:'Bras',desc:'Une séance biceps, triceps et avant-bras en supersets possibles.',r:[['Bras',[['Curl barre EZ',3],['Barre au front (skull crusher)',3],['Curl incliné haltères',3],['Extension triceps corde',3],['Curl marteau corde',3],['Extension au-dessus de la tête poulie',3],['Curl poignets barre',2]]]]},
 {name:'Maison haltères',desc:'Deux haltères et un banc suffisent. 3 fois par semaine.',r:[['Maison haltères',[['Squat goblet haltère',4],['Développé haltères sol',3],['Rowing haltère unilatéral',3],['Développé haltères debout',3],['Soulevé de terre roumain haltères',3],['Curl marteau',3],['Pompes',3]]]]},
 {name:'Machines guidées',desc:'2 séances sur machines (Technogym, Matrix, Life Fitness…), alterne A et B. Idéal pour débuter en salle.',r:[['Machines A',[['Développé couché machine',3],['Vertical traction machine (tirage vertical guidé)',3],['Développé épaules machine',3],['Presse à cuisses horizontale',3],['Leg curl assis',3],['Rotation du buste machine (rotary torso)',2]]],['Machines B',[['Développé incliné machine',3],['Low row machine (rowing bas)',3],['Élévations latérales machine',3],['Leg extension',3],['Multi hip : extension de hanche',3],['Total abdominal machine',3]]]]},
 {name:'Fessiers et jambes',desc:'Une séance centrée sur les fessiers, avec ischios et moyen fessier.',r:[['Fessiers et jambes',[['Hip thrust barre',4],['Squat bulgare haltères',3],['Soulevé de terre roumain barre',3],['Abduction machine',3],['Kickback fessier poulie',3],['Fire hydrant',2]]]]},
 {name:'Dos et posture',desc:'Pour le haut du dos, les épaules et le cou. Bon complément si tu travailles assis.',r:[['Dos et posture',[['Face pull',3],['Upper back machine (rowing haut du dos)',3],['Rotation externe poulie',3],['Bird dog',2],['Cou isométrique avant et arrière',2],['Cou isométrique latéral',2]]]]},
 {name:'Mobilité 15 min',desc:'Étirements à faire après la séance ou les jours de repos. Note la durée tenue (30 à 45 s).',r:[['Mobilité',[["World's greatest stretch",2],['Chat-vache',2],['Étirement fléchisseurs de hanche à genou',2],['Étirement piriforme (cheville sur genou)',2],['Étirement ischios 90/90',2],['Étirement pectoraux et épaules au bâton',2],["Posture de l'enfant",1]]]]},
 {name:'Poids du corps',desc:'Sans matériel, juste une barre de traction.',r:[['Poids du corps',[['Pompes',4],['Tractions pronation',4],['Squat poids du corps',4],['Dips',3],['Fentes marchées poids du corps',3],['Planche (gainage)',3],['Relevés de genoux suspendu',3]]]]}];
function progRoutines(P){return P.r.map(([n,L])=>({id:uid(),name:n,prog:P.name,exercises:L.map(([e,k])=>({exId:slugify(e),rest:S.settings.rest,sets:Array.from({length:k},()=>({t:'n',a:'',b:''}))})).filter(e=>EXI[e.exId])}))}
function pgSemaineHTML(p, sem) {
  const R = pgRoutinesAlignees(p), jours = (p.days || []);
  const lignes = jours.map((j, i) => {
    const cle = sem + ':' + j, fait = !!(p.done || {})[cle], d = pgDate(p, sem, j), r = R[i];
    const retard = !fait && d < monday(Date.now()) + dow(Date.now()) * 864e5;
    return `<div class="pg-seance ${fait ? 'ok' : retard ? 'late' : ''}">
      <label class="ck"><input type="checkbox" data-f="pg-done:${esc(p.id)}:${cle}" ${fait ? 'checked' : ''} aria-label="Séance faite"><span>${esc(r ? r.name : 'Séance')}</span></label>
      <span class="pg-j">${DAYS[dow(d)].slice(0, 3)} ${new Date(d).getDate()}/${new Date(d).getMonth() + 1}</span>
      ${fait ? '' : `<button class="btn-ghost sm" data-act="pg-move:${esc(p.id)}:${cle}">Reporter</button>`}</div>`;
  }).join('');
  return `<section class="card pg-sem ${pgRecup(p, sem) ? 'recup' : ''}"><div class="rc-top"><h3>Semaine ${sem}${pgRecup(p, sem) ? ' · récupération' : ''}</h3>
    <span class="tag">${jours.filter(j => (p.done || {})[sem + ':' + j]).length} / ${jours.length}</span></div>
    ${(() => { const g = pgSuggestion(p, sem); return g ? `<p class="dtext">${esc(g.texte)}</p>` : ''; })()}${lignes}</section>`;
}
function pgDetailHTML(id) {
  const p = pgListe().find(x => x.id === id);
  if (!p) return `<div class="sheet-head"><button class="btn-ghost" data-act="d-close">${icon('chev-down')}Fermer</button><div class="sh-title">Programme</div><span style="width:70px"></span></div><div class="sheet-body"><div class="wrapx dwrap"><p class="dtext">Ce programme n’existe plus.</p></div></div>`;
  const av = pgAvance(p);
  const acts = [
    p.status === 'actif' ? `<button class="btn btn-soft block" data-act="pg-statut:${esc(p.id)}:suspendu">Suspendre</button>` : '',
    p.status === 'suspendu' ? `<button class="btn btn-primary block" data-act="pg-statut:${esc(p.id)}:actif">Reprendre</button>` : '',
    p.status === 'archive' ? `<button class="btn btn-soft block" data-act="pg-statut:${esc(p.id)}:suspendu">Sortir des archives</button>` : '',
    `<button class="btn btn-soft block" data-act="pg-dup:${esc(p.id)}">Dupliquer</button>`,
    p.status !== 'archive' ? `<button class="btn btn-soft block" data-act="pg-statut:${esc(p.id)}:archive">Archiver</button>` : '',
    `<button class="btn btn-danger block" data-act="pg-del:${esc(p.id)}">Supprimer</button>`
  ].join('');
  return `<div class="sheet-head"><button class="btn-ghost" data-act="d-close">${icon('chev-down')}Fermer</button><div class="sh-title">${esc(p.name)}</div><span style="width:70px"></span></div>
  <div class="sheet-body"><div class="wrapx dwrap">
    <section class="card"><div class="rc-top"><h3>${p.weeks} semaines · ${(p.days || []).length} séances par semaine</h3><span class="tag">${p.status === 'actif' ? 'En cours' : p.status === 'suspendu' ? 'En pause' : 'Archivé'}</span></div>
      <div class="pg-bar"><i style="width:${av}%"></i></div><span class="pg-pct">${pgFaites(p)} séances sur ${pgTotal(p)} · ${av} %</span>
      <label class="fld"><span>Progression des charges et répétitions</span>
        <select class="sel" data-f="pg-kind:${esc(p.id)}">${Object.entries(PG_PROG).map(([k, v]) => `<option value="${k}" ${(p.prog || {}).kind === k ? 'selected' : ''}>${v.nom} — ${v.aide}</option>`).join('')}</select></label>
      ${(p.prog || {}).kind !== 'aucune' ? `<label class="fld"><span>Pas par semaine</span><input type="text" inputmode="decimal" data-f="pg-step:${esc(p.id)}" value="${esc(String((p.prog || {}).step || ''))}"></label>` : ''}
      <p class="dtext">Ce ne sont que des repères : tu modifies librement chaque série pendant la séance.</p>
      ${acts}</section>
    ${Array.from({length: p.weeks}, (_, i) => pgSemaineHTML(p, i + 1)).join('')}
  </div></div>`;
}
function programsHTML(){const mien=pgListe();return`<div class="sheet-head"><button class="btn-ghost" data-act="d-close">${icon('chev-down')}Fermer</button><div class="sh-title">Programmes</div><span style="width:70px"></span></div>
  <div class="sheet-body"><div class="wrapx dwrap">
  <button class="btn btn-primary block lg" data-act="pg-new">${icon('plus')}Créer un programme sur plusieurs semaines</button>
  ${mien.length ? mien.map(p => `<section class="card prog"><div class="rc-top"><h3>${esc(p.name)}</h3><span class="tag">${p.status === 'actif' ? 'En cours' : p.status === 'suspendu' ? 'En pause' : 'Archivé'}</span></div>
    <p class="dtext">${p.weeks} semaines · ${(p.days || []).length} séances par semaine · ${pgAvance(p)} % fait</p>
    <div class="pg-bar"><i style="width:${pgAvance(p)}%"></i></div>
    <button class="btn btn-soft block" data-act="pg-detail:${esc(p.id)}">Ouvrir</button></section>`).join('') : ''}
  <p class="dtext">Ou pars d’un modèle : ses séances deviennent des routines que tu peux modifier.</p>
  ${PROGRAMS.map((P,i)=>`<section class="card prog"><div class="rc-top"><h3>${esc(P.name)}</h3><span class="tag">${P.r.length} séance${P.r.length>1?'s':''}</span></div><p class="dtext">${esc(P.desc)}</p>
  ${P.r.map(([n,L])=>`<div class="pg-r"><b>${esc(n)}</b><span>${esc(L.map(x=>{const X=EXI[slugify(x[0])];return X?ex(X).name:x[0]}).join(' · '))}</span></div>`).join('')}
  <button class="btn btn-primary block" data-act="prog-add:${i}">${icon('plus')}Ajouter ${P.r.length>1?'ces '+P.r.length+' routines':'cette routine'}</button></section>`).join('')}
  </div></div>`}
