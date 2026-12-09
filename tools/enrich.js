/* Enrichissement du catalogue en illustrations libres.
 *
 * Tourne dans GitHub Actions, où le réseau est ouvert. Deux modes :
 *   node tools/enrich.js rapport    → n'écrit rien, dit seulement ce qui serait rattaché
 *   node tools/enrich.js appliquer  → télécharge, convertit en webp et met à jour data.js
 *
 * Sources, toutes libres :
 *   Free Exercise DB  domaine public       https://github.com/yuhonas/free-exercise-db
 *   wger              CC BY-SA 4.0         https://wger.de
 *
 * Règle de prudence : appariement sur le nom anglais exact uniquement. Une illustration
 * qui ne correspond pas au mouvement serait pire que pas d'illustration du tout.
 */
const fs = require('fs'), path = require('path'), cp = require('child_process');

const MODE = process.argv[2] === 'appliquer' ? 'appliquer' : 'rapport';
const ROOT = path.join(__dirname, '..');
const FED_RAW = 'https://raw.githubusercontent.com/yuhonas/free-exercise-db/main';

const norm = s => (s || '').normalize('NFD').replace(/[̀-ͯ]/g, '')
  .toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
/* même nom aux mots près : « barbell bench press » et « bench press barbell » */
const bag = s => norm(s).split(' ').filter(Boolean).sort().join(' ');

function catalogue() {
  const src = fs.readFileSync(path.join(ROOT, 'js/data.js'), 'utf8');
  const d = new Function(src + ';return{EDB,INFO,REPDB,OEIMG:typeof OEIMG!=="undefined"?OEIMG:{}}')();
  const covered = id => !!(d.REPDB[id] || (d.INFO[id] && d.INFO[id].img) || d.OEIMG[id]);
  const trous = [];
  for (const e of Object.values(d.EDB)) {
    const [id, nom, muscle] = e, en = e[6];
    if (!covered(id) && en) trous.push({ id, nom, muscle, en });
  }
  return { d, trous };
}

async function json(url) {
  const r = await fetch(url, { headers: { 'user-agent': 'carnet-de-fonte/catalogue' } });
  if (!r.ok) throw new Error(url + ' → HTTP ' + r.status);
  return r.json();
}

async function sourceFED() {
  const ex = await json(FED_RAW + '/dist/exercises.json');
  const out = [];
  for (const e of ex) {
    const im = (e.images || []).filter(Boolean);
    if (!im.length) continue;
    out.push({ nom: e.name, images: im.map(p => FED_RAW + '/exercises/' + p) });
  }
  return out;
}

async function sourceWger() {
  const out = [];
  /* l'API a changé de nom au fil des versions : on tente les deux points d'entrée */
  for (const base of ['exercisebaseinfo', 'exerciseinfo']) {
    let url = `https://wger.de/api/v2/${base}/?limit=100&format=json`, pages = 0;
    try {
      while (url && pages < 40) {
        const p = await json(url); pages++;
        for (const e of p.results || []) {
          const im = (e.images || []).map(i => i.image).filter(Boolean);
          if (!im.length) continue;
          const tr = (e.translations || e.exercises || []);
          const en = (tr.find(t => t.language === 2) || {}).name || e.name;
          if (en) out.push({ nom: en, images: im.slice(0, 2) });
        }
        url = p.next;
      }
      if (out.length) return out;
    } catch (err) { console.log('  wger via ' + base + ' : ' + err.message); }
  }
  return out;
}

function index(liste) {
  const exact = {}, sac = {};
  for (const e of liste) {
    const n = norm(e.nom), b = bag(e.nom);
    if (n && !exact[n]) exact[n] = e;
    if (b && !sac[b]) sac[b] = e;
  }
  return { exact, sac };
}

(async () => {
  const { trous } = catalogue();
  console.log(`Exercices sans illustration : ${trous.length}`);

  const sources = [];
  for (const [nom, fn] of [['Free Exercise DB', sourceFED], ['wger', sourceWger]]) {
    try {
      const l = await fn();
      console.log(`${nom} : ${l.length} exercices illustrés récupérés`);
      sources.push({ nom, idx: index(l) });
    } catch (e) {
      console.log(`::warning title=${nom}::source injoignable (${e.message})`);
    }
  }

  const pris = new Set(), res = [];
  for (const s of sources) {
    const e1 = [], e2 = [];
    for (const t of trous) {
      if (pris.has(t.id)) continue;
      const m = s.idx.exact[norm(t.en)];
      if (m) { pris.add(t.id); e1.push({ t, m, via: 'nom exact' }); continue; }
      const m2 = s.idx.sac[bag(t.en)];
      if (m2) { pris.add(t.id); e2.push({ t, m: m2, via: 'mêmes mots' }); }
    }
    res.push({ source: s.nom, exact: e1, sac: e2 });
  }

  let lignes = [`# Rapport d'enrichissement du catalogue\n`,
    `Exercices sans illustration avant : **${trous.length}**\n`];
  let total = 0;
  for (const r of res) {
    total += r.exact.length + r.sac.length;
    lignes.push(`\n## ${r.source}\n`,
      `- nom anglais identique : **${r.exact.length}**`,
      `- mêmes mots dans un autre ordre : **${r.sac.length}**\n`);
    for (const g of [r.exact, r.sac])
      for (const x of g.slice(0, 25))
        lignes.push(`  - ${x.t.nom} _(${x.t.muscle})_ → « ${x.m.nom} » · ${x.via} · ${x.m.images.length} image(s)`);
  }
  lignes.push(`\n**Total rattachable : ${total} sur ${trous.length}.** Resteraient ${trous.length - total} exercices sans illustration.\n`);
  const rapport = lignes.join('\n');
  fs.writeFileSync('/tmp/rapport.md', rapport);
  if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, rapport);
  console.log(`::notice title=Appariement::${total} exercices rattachables sur ${trous.length} sans illustration`);

  if (MODE === 'rapport') { console.log('\nMode rapport : rien n\'a été modifié.'); return; }

  /* ---- application ---- */
  const dl = async (url, dest) => {
    const r = await fetch(url); if (!r.ok) throw new Error('HTTP ' + r.status + ' ' + url);
    fs.writeFileSync(dest, Buffer.from(await r.arrayBuffer()));
  };
  const maps = { fed: {}, wger: {} };
  for (const r of res) {
    const tag = r.source === 'wger' ? 'wger' : 'fed';
    const dir = path.join(ROOT, 'media', tag);
    fs.mkdirSync(dir, { recursive: true });
    for (const x of [...r.exact, ...r.sac]) {
      const key = norm(x.m.nom).replace(/ /g, '-').slice(0, 60);
      const imgs = x.m.images.slice(0, 2);
      try {
        const noms = [];
        for (let i = 0; i < imgs.length; i++) {
          const tmp = `/tmp/src${i}`, out = path.join(dir, `${key}-${i}.webp`);
          await dl(imgs[i], tmp);
          cp.execFileSync('cwebp', ['-quiet', '-q', '82', '-resize', '600', '0', tmp, '-o', out]);
          noms.push(out);
        }
        maps[tag][x.t.id] = key + (noms.length < 2 ? ':1' : '');
      } catch (e) { console.log(`  ignoré ${x.t.id} : ${e.message}`); }
    }
  }
  const js = p => JSON.stringify(p);
  let data = fs.readFileSync(path.join(ROOT, 'js/data.js'), 'utf8');
  data = data.replace(/\nconst (FEDIMG|WGIMG)=[^\n]*\n/g, '\n');
  data += `\nconst FEDIMG=${js(maps.fed)};\nconst WGIMG=${js(maps.wger)};\n`;
  fs.writeFileSync(path.join(ROOT, 'js/data.js'), data);
  console.log(`::notice title=Catalogue::${Object.keys(maps.fed).length} illustrations Free Exercise DB et ${Object.keys(maps.wger).length} wger ajoutées`);
})().catch(e => { console.log('::error title=Enrichissement::' + e.message); process.exit(1) });
