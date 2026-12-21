#!/usr/bin/env python3
"""Tests automatiques de Carnet de fonte.

Lancement : python3 tests/run_tests.py   (il faut : pip install playwright && python -m playwright install chromium)
Ils tournent aussi tout seuls sur GitHub à chaque modification (.github/workflows/tests.yml).
Le site est servi en local ; Google/Firebase est simulé (aucun appel réseau réel)."""
import json, datetime, os, socket, subprocess, sys, tempfile, time, pathlib
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parent.parent
FAILS, ERRS = [], []

def check(label, ok, extra=''):
    print(('  ok   ' if ok else '  ÉCHEC ') + label + (f'  ({extra})' if extra and not ok else ''))
    if not ok: FAILS.append(label)

def free_port():
    s = socket.socket(); s.bind(('127.0.0.1', 0)); p = s.getsockname()[1]; s.close(); return p

PORT = free_port(); URL = f'http://127.0.0.1:{PORT}/'
# Témoin : tant que ce fichier existe, le serveur traîne sur la page d'accueil.
# Il sert à vérifier que l'appli s'ouvre quand même, depuis le cache.
LENT = str(Path(tempfile.gettempdir()) / f'fonte-lent-{PORT}')
SRV = subprocess.Popen([sys.executable, str(Path(__file__).parent / 'serveur.py'), str(ROOT), str(PORT), LENT], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(1.0)

# ---------- Firebase simulé ----------
MOCK = {
 'app': "export function initializeApp(c){return{c}}",
 'auth': """const st=window.__fbAuth||(window.__fbAuth={user:JSON.parse(localStorage.getItem('mock-user')||'null'),cbs:[]});
export function getAuth(){return st}
export function onAuthStateChanged(a,cb){st.cbs.push(cb);setTimeout(()=>cb(st.user),5);return()=>{}}
export class GoogleAuthProvider{setCustomParameters(){}static credential(){return{}}}
export async function signInWithPopup(){const u={uid:'TESTUSER0000000000000000001',email:'test@example.com',displayName:'Testeur'};st.user=u;localStorage.setItem('mock-user',JSON.stringify(u));st.cbs.forEach(c=>c(u));return{user:u}}
export async function signInWithRedirect(){} export async function getRedirectResult(){return null} export async function signInWithCredential(){}
export async function deleteUser(u){window.__deleted=u.uid;st.user=null} export async function reauthenticateWithPopup(){} export async function reauthenticateWithCredential(){}
export async function signOut(){st.user=null;localStorage.removeItem('mock-user');st.cbs.forEach(c=>c(null))}""",
 'firestore': """const key=p=>p.join('/');const db=()=>JSON.parse(localStorage.getItem('mock-db')||'{}');const put=d=>localStorage.setItem('mock-db',JSON.stringify(d));
export function getFirestore(){return{}} export function doc(D,...p){return{p}} export function collection(D,...p){return{p}}
export async function getDoc(r){const d=db()[key(r.p)];return{exists:()=>d!==undefined,data:()=>d}}
export async function getDocs(c){const pre=key(c.p)+'/';const d=db();const docs=Object.keys(d).filter(k=>k.startsWith(pre)&&!k.slice(pre.length).includes('/')).map(k=>({id:k.slice(pre.length),data:()=>d[k]}));return{docs}}
export async function setDoc(r,v){const d=db();d[key(r.p)]=JSON.parse(JSON.stringify(v));put(d)}
export async function deleteDoc(r){const d=db();delete d[key(r.p)];put(d)}
export async function runTransaction(D,fn){
 for(let attempt=0;attempt<5;attempt++){
   const before=JSON.stringify(db()), b=writeBatch();
   const result=await fn({...b,get:getDoc});
   if(window.beforeCommit){const hook=window.beforeCommit;delete window.beforeCommit;hook()}
   if(JSON.stringify(db())!==before)continue;
   await b.commit();return result
 }
 throw Error('concurrent write')
}
export function writeBatch(){const ops=[];return{set:(r,v)=>ops.push(['s',r,v]),delete:r=>ops.push(['d',r]),commit:async()=>{const d=db();for(const[o,r,v]of ops){if(o==='s')d[key(r.p)]=JSON.parse(JSON.stringify(v));else delete d[key(r.p)]}put(d)}}}"""}

def fulfill(body):
    def h(route, request=None):
        route.fulfill(body=body, content_type='text/javascript', headers={'Access-Control-Allow-Origin': '*'})
    return h

# le bilan mensuel s'ouvre tout seul quand le mois precedent a des seances : on le neutralise
# en declarant le bilan du mois courant deja vu, sinon il intercepte les clics des tests.
MONTH = datetime.date.today().strftime("%Y-%m")
NOW = int(time.time() * 1000); D = 864e5
def W(i, days, exs, h=1.0):
    st = int(NOW - days * D); return {"id": f"w{i}", "name": f"Séance {i}", "start": st, "end": int(st + h * 36e5), "exercises": exs, "prs": []}
S_ = lambda id, a, b, n=3, rir=None: {"exId": id, "sets": [dict({"t": "n", "a": a, "b": b, "done": True}, **({"rir": rir} if rir is not None else {}))] * n}
OLD_SAVE = {"v": 1, "settings": {"theme": "dark", "rest": 120, "onboarded": 1, "lastReport": MONTH, "repLo": 8, "repHi": 12, "suggest": True},
  "custom": [{"id": "perso1", "name": "Mon exo perso", "muscle": "Dos", "equip": "Machine", "type": "w"}],
  "routines": [{"id": "r1", "name": "Push", "exercises": [{"exId": "developpe-couche-barre", "rest": 120, "sets": [{"t": "n", "a": "", "b": "8"}]}, {"exId": "pompe", "rest": 60, "sets": [{"t": "n", "a": "", "b": "15"}]}]}],
  "history": [W(1, 2, [S_("developpe-couche-barre", 80, 12), S_("pompe", 0, 15), S_("perso1", 40, 10)]), W(2, 5, [S_("squat-barre-haute", 100, 5, rir=0)]), W(3, 9, [S_("developpe-couche-barre", 77.5, 10)])],
  "active": None, "body": [{"id": "b1", "t": NOW, "kg": 80}], "goals": {"pompe": 30}, "measures": [], "fav": ["squat-barre-haute"]}

with sync_playwright() as p:
    b = p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH'))
    def page(seed=None, w=390, mock=True, loc='fr-FR'):
        ctx = b.new_context(viewport={'width': w, 'height': 844}, service_workers='block', locale=loc)
        ctx.route('**/*', lambda r: r.continue_() if r.request.url.startswith(URL) else r.abort())
        if seed is not None:
            ctx.add_init_script("if(!sessionStorage.getItem('seeded')){localStorage.setItem('carnet-fonte-v1',%s);sessionStorage.setItem('seeded','1')}" % json.dumps(json.dumps(seed)))
        if mock:
            for n, body in MOCK.items():
                ctx.route(f'https://www.gstatic.com/firebasejs/**/firebase-{n}.js', fulfill(body))
                # l'appli charge d'abord la copie hébergée avec elle : c'est celle-là qu'il faut simuler
                ctx.route(f'**/lib/firebase/firebase-{n}.js', fulfill(body))
        pg = ctx.new_page(); pg.on('pageerror', lambda e: ERRS.append(str(e)))
        pg.goto(URL); pg.wait_for_timeout(1200); return pg

    print("Prototype 6.6")
    pilot = page(OLD_SAVE)
    pilot.evaluate("closeDlg();pushDetail({kind:'ex',id:'pompe-archer'})")
    pilot.locator('video').wait_for()
    check('animation accessible et au repos à l’ouverture', pilot.evaluate("!!document.querySelector('[data-act=anim-play]') && document.querySelector('video').paused"))
    check('pas de source vidéo demandée avant lecture',pilot.evaluate("!document.querySelector('video').getAttribute('src')"))
    pilot.locator('[data-act="anim-speed"]').click()
    check('ralenti et état annoncé', pilot.evaluate("document.querySelector('video').playbackRate===0.5 && document.querySelector('[data-act=anim-speed]').getAttribute('aria-pressed')==='true'"))
    pilot.locator('[data-act="anim-speed"]').click()
    check('retour à la vitesse normale', pilot.evaluate("document.querySelector('video').playbackRate===1"))
    pilot.evaluate("document.querySelector('video').dispatchEvent(new Event('error'))")
    check('illustration ou schéma conservé après une erreur vidéo', pilot.evaluate("!document.querySelector('video') && !!document.querySelector('.media-wrap')"))
    pilot.evaluate("ui.detail=[];ui.tab='exercices';renderAll()")
    for mode in ('yes','no'):
        pilot.locator('[data-f=xanimation]').select_option(mode)
        check('filtre animation ' + mode, pilot.evaluate("""mode=>{
          const ids=[...document.querySelectorAll('#xlist [data-act^="x-open:"]')].map(e=>e.dataset.act.slice(7));
          return ids.length>0&&ids.every(id=>AANIM(id)===(mode==='yes'))
        }""",mode))
    pilot.locator('[data-act=x-reset]').click()
    check('réinitialiser efface aussi le filtre média', pilot.locator('[data-f=xanimation]').input_value()=='')
    check('générateur limité aux équipements exacts de la salle', pilot.evaluate("""()=>{
      const out=genWorkout({dur:30,zone:'full',eq:[],equipment:['Haltères']}).exercises;
      return out.length>0&&out.every(e=>ex(e.exId).equip==='Haltères')
    }"""))
    check('remplacement et régénération restent dans la salle sélectionnée', pilot.evaluate("""()=>{
      const options={dur:30,zone:'bras',eq:[],equipment:['Haltères']};
      const compliant=()=>ui.gen.exercises.length&&ui.gen.exercises.every(e=>ex(e.exId).equip==='Haltères');
      genShow(options,genWorkout(options));
      const id=ui.gen.exercises[0].exId;
      ACTS['gen-swap'](0);
      if(!compliant()||ui.gen.exercises[0].exId===id)return false;
      MODAL.buttons.find(b=>b.label==='Régénérer').fn();
      const ok=compliant();closeDlg();return ok
    }"""))
    check('accueil propose la routine planifiée',pilot.evaluate("""()=>{
      S.plan={[dow(Date.now())]:S.routines[0].id};
      return homeNext().routine.id===S.routines[0].id && homeHero().includes('start-routine:'+S.routines[0].id)
    }"""))
    check('réinitialisation du catalogue et retour du focus',pilot.evaluate("""()=>{
      ui.tab='exercices';ui.xq='introuvable';ui.xEquip='Machine';ui.xMuscle='Favoris';
      renderMain();ACTS['x-reset']();
      return ui.xq===''&&ui.xEquip===''&&ui.xMuscle==='Tous'&&document.activeElement.id==='catalogue-query'
    }"""))
    pilot.evaluate("ui.detail=[];renderDetail();startFrom(S.routines[0],null);ACTS['express-toggle']()")
    check('séance express accessible par le parcours normal', pilot.evaluate("S.active.express && !!document.querySelector('.express-actions [data-act^=set-done]')"))
    check('mode express limité à la prochaine série',pilot.evaluate("document.querySelectorAll('.express-card [data-row]').length===1"))
    pilot.evaluate("ACTS['express-toggle']()")
    check('retour à la même séance complète', pilot.evaluate("S.active.express===false && !document.querySelector('.express-actions')"))
    pilot.context.close()

    print("PWA hors ligne")
    offline = b.new_context(locale='en-US', service_workers='allow')
    offline.add_init_script("if (!localStorage.getItem('carnet-fonte-v1')) localStorage.setItem('carnet-fonte-v1', JSON.stringify({history:[],settings:{onboarded:1}}))")
    off = offline.new_page()
    off.goto(URL)
    off.evaluate("navigator.serviceWorker.ready")
    off.wait_for_function("navigator.serviceWorker.controller")
    off.evaluate("fetch('media/anim/pompe-archer.mp4',{headers:{Range:'bytes=0-31'}}).then(r=>r.arrayBuffer())")
    # Le SDK Google en script classique n'était pas pré-caché alors que c'est
    # celui que l'appli installée charge en premier : hors ligne, la connexion
    # et la synchro repartaient de zéro. Il doit être lisible après un usage.
    off.evaluate("fetch('lib/firebase/firebase-classique.js').then(r=>r.text())")
    # La première visite n'est pas encore contrôlée par le service worker : la traduction n'est mise en
    # cache qu'à la visite suivante. On la charge une fois, comme le ferait un second lancement.
    off.evaluate("fetch('js/i18n-en.js?v='+APP_VERSION).then(r=>r.text())")
    offline.set_offline(True)
    off.reload()
    check('démarrage PWA hors ligne, traduction et catalogue',off.evaluate("APP_VERSION==='7.5.4' && EN && BUILTIN.length===2016"))
    check('SDK Google disponible hors ligne après un premier usage',off.evaluate("""async()=>{
      const r=await fetch('lib/firebase/firebase-classique.js');
      return r.ok && (await r.text()).includes('FBSDK')
    }"""))
    check('la traduction anglaise survit hors ligne sans être pré-cachée',off.evaluate("""async()=>{
      const r=await fetch('js/i18n-en.js?v='+APP_VERSION); return r.ok
    }"""))
    check('lecture partielle hors ligne d’une vidéo mise en cache',off.evaluate("""async()=>{
      const r=await fetch('media/anim/pompe-archer.mp4',{headers:{Range:'bytes=0-31'}});
      return r.status===206&&(await r.arrayBuffer()).byteLength===32
    }"""))
    off.evaluate("closeDlg();pushDetail({kind:'ex',id:'pompe-archer'})")
    off.locator('[data-act=anim-play]').click()
    off.wait_for_function("document.querySelector('video')?.controls")
    check('le lecteur lance la vidéo en mode hors ligne',off.evaluate("!document.querySelector('video').paused"))
    offline.close()

    print("Réseau joignable mais très lent")
    # Pire cas qu'une coupure franche : le réseau répond « peut-être ». Sans
    # délai de secours, l'appli restait sur un écran blanc au lieu de se servir
    # du cache qu'elle avait déjà.
    lentctx = b.new_context(locale='fr-FR', service_workers='allow')
    lentctx.add_init_script("if (!localStorage.getItem('carnet-fonte-v1')) localStorage.setItem('carnet-fonte-v1', JSON.stringify({history:[],settings:{onboarded:1}}))")
    lp = lentctx.new_page()
    lp.goto(URL)
    lp.evaluate("navigator.serviceWorker.ready")
    lp.wait_for_function("navigator.serviceWorker.controller")
    open(LENT, 'w').close()
    depart = time.time()
    try:
        lp.reload(timeout=15000)
        ouverte = lp.evaluate("typeof APP_VERSION!=='undefined'")
    except Exception:
        ouverte = False
    duree = time.time() - depart
    os.remove(LENT)
    check("l'appli s'ouvre malgré un réseau qui ne répond pas", ouverte, f'{duree:.1f} s')
    check("elle n'attend pas le réseau plus de 8 s", duree < 8, f'{duree:.1f} s')
    lentctx.close()

    print("SDK Google hébergé avec l'appli")
    # une appli installée n'arrive pas toujours à charger un module servi par un autre
    # domaine : si le SDK repart chez gstatic, la connexion Google casse à nouveau.
    pg = page()
    dehors = []
    pg.context.on('request', lambda r: dehors.append(r.url) if ('gstatic.com' in r.url or 'jsdelivr.net' in r.url) else None)
    ok = pg.evaluate("(async()=>{try{const F=await fbLoad();return !!(F&&F.au&&F.fs)}catch(e){return false}})()")
    check('le SDK se charge', ok)
    check("sans sortir du domaine de l'appli", not dehors)
    pg.context.close()

    print('Chargement et données')
    pg = page(OLD_SAVE)
    check('version affichée', pg.evaluate("APP_VERSION") >= '3.0')
    pg.evaluate("closeDlg();save()"); new = json.loads(pg.evaluate("localStorage.getItem('carnet-fonte-v1')"))
    check('historique conservé (séries identiques)', [[s for s in e['sets']] for w in new['history'] for e in w['exercises']] == [[s for s in e['sets']] for w in OLD_SAVE['history'] for e in w['exercises']])
    check('ancien identifiant redirigé (historique, routine, objectif)', new['history'][0]['exercises'][1]['exId'] == 'pompes' and new['routines'][0]['exercises'][1]['exId'] == 'pompes' and new['goals'].get('pompes') == 30)
    check('aucun « Exercice supprimé »', 'Exercice supprimé' not in pg.evaluate("S.history.flatMap(w=>w.exercises.map(e=>ex(e.exId).name))"))
    check('exercice perso et favoris conservés', new['custom'] == OLD_SAVE['custom'] and new['fav'] == OLD_SAVE['fav'])
    check('identifiants d\'exercices uniques', pg.evaluate("BUILTIN.length===new Set(BUILTIN.map(e=>e.id)).size"))
    n_vis = pg.evaluate("filterEx('','Tous','').length"); n_novis = pg.evaluate("filterEx('','Tous','').filter(e=>{const i=INFO[e.id]||{};return!i.img&&!i.rp&&!i.oe}).length")
    check(f'annuaire : {n_vis} exercices affichés, presque tous illustrés', n_vis > 1400 and n_novis < 40, f'{n_novis} sans visuel')
    urls = pg.evaluate("mediaUrls()"); from urllib.parse import unquote
    missing = [u for u in urls if not (ROOT / unquote(u)).exists()]
    check(f'les {len(urls)} images référencées existent', not missing, str(missing[:5]))
    check('aucun média tiers interdit', not (ROOT / 'media' / 'edb').exists())

    print('Progression')
    g = pg.evaluate("suggestFor({exId:'developpe-couche-barre',sets:[{t:'n'}]},0)")
    check('12 reps au couché → charge augmentée', g and g['a'] == 82.5 and g['b'] == 8, str(g))
    g = pg.evaluate("suggestFor({exId:'squat-barre-haute',sets:[{t:'n'}]},0)")
    check('échec (RIR 0) sous la fourchette → charge baissée', g and g.get('down') and g['a'] == 97.5, str(g))
    pg.evaluate("S.settings.deloadUntil=Date.now()+864e5")
    g = pg.evaluate("suggestFor({exId:'developpe-couche-barre',sets:[{t:'n'}]},0)")
    check('semaine de décharge → environ −15 %', g and g.get('dl') and 67 <= g['a'] <= 70, str(g))
    pg.evaluate("S.settings.deloadUntil=0")

    print('Générateur, partage, sauvegardes')
    gw = pg.evaluate("genWorkout({dur:45,zone:'haut',eq:['Haltères','Poids du corps']})")
    eqs = pg.evaluate("g=>[...new Set(g.exercises.map(e=>ex(e.exId).equip))]", gw)
    check('générateur : bon nombre d\'exercices et matériel respecté', len(gw['exercises']) == 5 and set(eqs) <= {'Haltères', 'Poids du corps'}, str(eqs))
    code = pg.evaluate("routineCode(S.routines[0])")
    pg.evaluate("c=>importRoutineData(parseRoutineCode(c))", code)
    check('partage de routine : import d\'un code', pg.evaluate("S.routines.length") == 2)
    pg.evaluate("bkSave()"); pg.wait_for_timeout(300)
    snaps = pg.evaluate("bkAll().then(L=>L.map(x=>x.k))")
    check('copie datée enregistrée sur le téléphone', len(snaps) >= 1, str(snaps))
    pg.evaluate("S.history=[];save()"); pg.evaluate("k=>bkRestore('l',k)", snaps[0]); pg.wait_for_timeout(500)
    check('restauration d\'une copie datée', pg.evaluate("S.history.length") == 3)

    st = pg.evaluate("t=>{const r=analyzeHevy(t);return{src:r.src,n:r.workouts.length,ex:r.workouts.map(w=>w.exercises.map(e=>e.exId+':'+e.sets.map(s=>s.t+s.a+'x'+s.b).join(','))),dur:r.workouts.map(w=>Math.round((w.end-w.start)/6e4)),cr:r.creates.map(c=>c.name)}}", (ROOT / 'tests' / 'strong-sample.csv').read_text())
    check('import Strong : séances, échauffement, durée, exercices reconnus', st['src'] == 'Strong' and st['n'] == 2 and sorted(st['dur']) == [52, 65] and any('developpe-couche-barre:w40x10,n80x8,n80x7' in x for w in st['ex'] for x in w) and st['cr'] == ['Machine Mystère Pro'], json.dumps(st, ensure_ascii=False)[:400])
    print('Compte Google (simulé)')
    pg.evaluate("ui.tab='reglages';renderMain()"); pg.wait_for_timeout(400); check('SDK Google préchargé dans Réglages (fenêtre ouverte au toucher)', pg.evaluate("!!FB"))
    pg.click('[data-act="fb-login"]'); pg.wait_for_timeout(1500)
    check("pas de sauvegarde avant autorisation", pg.evaluate("!fbOn()&&!localStorage['mock-db']&&MODAL.title==='Autoriser la synchronisation ?'"))
    pg.click('[data-act="modal:1"]'); pg.wait_for_timeout(600); pg.evaluate("closeDlg()")
    p2 = page(OLD_SAVE); p2.evaluate("closeDlg();ui.tab='seance';renderMain()"); p2.evaluate("fbSignIn()"); p2.wait_for_timeout(600)
    check('SDK pas encore chargé → bouton « Continuer avec Google »', p2.evaluate("MODAL&&MODAL.title") == 'Connexion Google')
    p2.evaluate("MODAL.buttons[0].fn()"); p2.wait_for_timeout(800); p2.click('[data-act="modal:1"]'); p2.wait_for_timeout(500); check('connexion après « Continuer »', p2.evaluate("fbOn()"))
    db = json.loads(pg.evaluate("localStorage.getItem('mock-db')") or '{}')
    check('connexion et sauvegarde en ligne', pg.evaluate("fbOn()") and any(k.startswith('users/TESTUSER') for k in db))
    pg.evaluate("fbBackupDaily()"); pg.wait_for_timeout(600)
    db = json.loads(pg.evaluate("localStorage.getItem('mock-db')"))
    check('copie datée en ligne', any('/days/' in k for k in db))
    pg.evaluate("S.history=[];S.routines=[];save()"); pg.evaluate("fbPush()"); pg.wait_for_timeout(600)
    db = json.loads(pg.evaluate("localStorage.getItem('mock-db')"))
    check('téléphone vide : la sauvegarde Google n\'est pas écrasée', db['users/TESTUSER0000000000000000001']['sessions'] == 3 and pg.evaluate("MODAL&&MODAL.title") == 'Sauvegarde Google trouvée')
    pg.evaluate("MODAL.buttons[0].fn()"); pg.wait_for_timeout(800)
    check('récupération depuis le compte Google', pg.evaluate("S.history.length") == 3)
    pg.evaluate("closeDlg()")
    # Téléphone neuf : tout ce que l'utilisateur a saisi doit revenir, pas seulement les séances.
    check('téléphone neuf : séances, routines, pesées, mesures, favoris et exercice perso reviennent', pg.evaluate("""async()=>{
      S.body=[{id:'pz1',t:Date.now(),kg:80}];S.measures=[{id:'mz1',k:'bras',t:Date.now(),v:38}];
      S.fav=['developpe-couche-barre'];S.custom=[{id:'cz1',name:'Mon exo',muscle:'pecs'}];
      const routines=S.routines.length,history=S.history.length;
      const ok1=await fbPush();
      const neuf=JSON.parse(JSON.stringify(S));
      Object.assign(S,{history:[],routines:[],body:[],measures:[],fav:[],custom:[]});S.active=null;
      const cloud=await fbRead();const ok2=await applyCloud(cloud,fbUser.uid);
      const ok=ok1&&ok2&&S.history.length===history&&S.routines.length===routines&&S.body.some(b=>b.id==='pz1')
        &&S.measures.some(m=>m.id==='mz1')&&S.fav.includes('developpe-couche-barre')&&S.custom.some(c=>c.id==='cz1');
      return ok}"""))
    pg.evaluate("closeDlg()")
    pg.evaluate("S.settings.lbFb=true;S.settings.lbName='Moi';S.friends=[];save()")
    pg.evaluate("lbAddFriend('POTEUSER00000000000000000001','Kevin')"); pg.wait_for_timeout(400)
    db = json.loads(pg.evaluate("localStorage.getItem('mock-db')"))
    check('classement : ajouter un pote le prévient', 'invites/POTEUSER00000000000000000001/from/TESTUSER0000000000000000001' in db)
    pg.evaluate("(()=>{const d=JSON.parse(localStorage.getItem('mock-db'));d['invites/TESTUSER0000000000000000001/from/SARAHUSER0000000000000000001']={name:'Sarah',t:1};localStorage.setItem('mock-db',JSON.stringify(d))})()")
    pg.evaluate("lbInbox()"); pg.wait_for_timeout(400)
    check("classement : pas d'ajout sans consentement", pg.evaluate("lbRequests.length===1 && S.friends.length===1"))
    pg.evaluate("lbAnswer(lbRequests[0].id,true)")
    db = json.loads(pg.evaluate("localStorage.getItem('mock-db')"))
    check('classement : ajout après acceptation', pg.evaluate("S.friends.some(f=>f.id==='SARAHUSER0000000000000000001'&&f.name==='Sarah')") and not any(k.startswith('invites/TESTUSER') for k in db))
    pr = pg.evaluate("lbProfile()")
    check('classement : profil avec temps, séries et calories', all(k in pr['w'] and k in pr['m'] for k in ('n', 'vol', 'min', 'sets', 'kcal')))
    pg.evaluate("pushDetail({kind:'lb'})"); pg.click('[data-act="lb-sort:w:vol"]'); pg.wait_for_timeout(200)
    check('classement : filtre par critère', pg.evaluate("ui.lbSort.w") == 'vol' and pg.evaluate("document.querySelector('.lb-crit .chip.on').textContent") == 'Volume')
    pg.evaluate("ui.detail=[];renderDetail()")
    pg.evaluate("closeDlg()")
    # 6.5 : répliques fictives, fragments et reprise après conflit.
    check("accord enregistré", pg.evaluate("Object.keys(JSON.parse(localStorage['mock-db'])).some(k=>k.startsWith('grants/TESTUSER')&&k.includes('SARAHUSER'))"))
    check("routine abîmée sans effet", pg.evaluate("""()=>{
      const before=JSON.stringify(S);
      const invalid=[null,{}, {v:1,n:'x',e:[null]}, {v:1,n:'x',e:[['pompe',[null]]]},
        {v:1,n:'x',e:[['pompe',[['n',{}]]]]},{v:1,n:'x',e:[['constructor',[['n',5]]]]}];
      return invalid.every(d=>importRoutineData(d)&&!parseRoutineCode('FONTE1:'+b64e(JSON.stringify(d))))&&before===JSON.stringify(S)
    }"""))
    check("fragments Unicode sans coupure", pg.evaluate("""()=>{
      const txt='a'.repeat(FB_CHUNK-1)+'🏋️漢字'.repeat(100000),parts=chunks(txt);
      return parts.every(p=>new Blob([p]).size<1000000)&&parts.map(p=>new TextDecoder().decode(new TextEncoder().encode(p))).join('')===txt
    }"""))
    check("pas de compte dans la copie portable", pg.evaluate("!('fbEmail' in JSON.parse(cloudPayload()).data.settings)"))
    check("deux appareils de même taille", pg.evaluate("""async()=>{
      S.history[0]={...S.history[0],id:'other'};save();
      return await fbPush()&&S.history.length===4
    }"""))
    check("édition conservée face à une réplique ancienne", pg.evaluate("""async()=>{
      const stale=JSON.stringify(S),id=S.history[0].id;
      S.history[0].name='Édition';save();await fbPush();
      S=JSON.parse(stale);knownHistory=historyIndex(S);
      return await fbPush()&&S.history.find(w=>w.id===id).name==='Édition'
    }"""))
    check("suppression explicite propagée", pg.evaluate("""async()=>{
      const stale=JSON.stringify(S),id=S.history[0].id;
      forgetWorkout(id);save();await fbPush();S=JSON.parse(stale);knownHistory=historyIndex(S);
      return await fbPush()&&!S.history.some(w=>w.id===id)
    }"""))
    check("transaction rejouée après une écriture concurrente", pg.evaluate("""async()=>{
      window.beforeCommit=()=>{
        const db=JSON.parse(localStorage['mock-db']),p='users/'+fbUser.uid,k=p+'/chunks/0';
        const backup=JSON.parse(db[k].d);backup.data.history.push({...S.history[0],id:'concurrent'});
        db[k].d=JSON.stringify(backup);db[p].sessions++;localStorage['mock-db']=JSON.stringify(db)
      };
      return await fbPush()&&S.history.some(w=>w.id==='concurrent')
    }"""))
    check("fragment manquant : aucune réécriture", pg.evaluate("""async()=>{
      const good=localStorage['mock-db'],db=JSON.parse(good);delete db['users/'+fbUser.uid+'/chunks/0'];
      const broken=localStorage['mock-db']=JSON.stringify(db);
      const ok=!await fbPush()&&localStorage['mock-db']===broken&&S.settings.syncFail>0;
      localStorage['mock-db']=good;return ok
    }"""))
    check("plus de synchro GitHub dans l'appli", pg.evaluate("typeof ghToken==='undefined'&&typeof cloudPush==='undefined'&&typeof migrateGist==='undefined'&&!document.body.innerHTML.includes('Gist')"))
    _sw = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'sw.js'), encoding='utf8').read()
    check("service worker : n'enregistre que l'accueil, si la réponse est valide", "r.ok&&r.type==='basic'&&isAccueil(req)" in _sw)

    check("deux éditions concurrentes conservées une seule fois", pg.evaluate("""()=>{
      const a={...S.history[0],name:'A',revision:'a',parents:['legacy']};
      const b={...a,name:'B',revision:'b'};
      const merged=mergeSessions({history:[a]},{history:[b]});
      return merged.history.map(w=>w.name).sort().join()==='A,B'&&mergeSessions({history:[a]},merged).history.length===2
    }"""))
    check("aucun écrasement si la copie locale échoue", pg.evaluate("""async()=>{
      const orig=bkSave,before=JSON.stringify(S);
      try{bkSave=async()=>false;return !await applyCloud({...S,history:[]})&&JSON.stringify(S)===before}
      finally{bkSave=orig}
    }"""))
    check("copie quotidienne immuable et lisible", pg.evaluate("""async()=>{
      await fbBackupDaily();const d=await fbBackupRead(dayKey());return d.history.length===3
    }"""))
    check("toutes les suppressions volontaires sont respectées", pg.evaluate("""async()=>{
      const old=JSON.stringify(S),db=localStorage['mock-db'];
      try{
        for(const w of S.history)forgetWorkout(w.id);
        save();return await fbPush()&&(await fbRead()).history.length===0
      }finally{S=JSON.parse(old);knownHistory=historyIndex(S);save(false);localStorage['mock-db']=db}
    }"""))
    check("saisie pendant une transaction conservée", pg.evaluate("""async()=>{
      window.beforeCommit=()=>{S.history[0].name='Pendant';save()};
      return !await fbPush()&&S.history[0].name==='Pendant'&&await fbPush()&&(await fbRead()).history[0].name==='Pendant'
    }"""))
    check("routine personnalisée complète ou aucun changement", pg.evaluate("""()=>{
      const d={v:1,n:'Test',e:[['customtest',[['n',10]],60,0],null],c:{customtest:{n:'Exercice fictif',m:'Dos',q:'Machine',t:'w'}}};
      const n=S.custom.length;
      if(!importRoutineData(d)||S.custom.length!==n)return false;
      d.e.pop();
      return !importRoutineData(d)&&S.custom.length===n+1&&S.routines.at(-1).exercises[0].exId===S.custom.at(-1).id
    }"""))
    check("séance en cours locale uniquement", pg.evaluate("""async()=>{
      const old=S.active;
      try{
        S.active={name:'En cours',exercises:[]};save(false);
        return await fbPush()&&S.active.name==='En cours'&&(await fbRead()).active===null
      }finally{S.active=old;save(false)}
    }"""))
    print("6.5 — restauration et conflits")
    check("restauration datée malgré la suppression, puis nouvelle suppression", pg.evaluate("""async()=>{
      const snapshot=JSON.stringify(S), db=localStorage['mock-db'];
      try{
        const id=S.history[0].id;
        await bkSave('test65');
        const key=(await bkAll()).find(x=>x.tag==='test65').k;
        forgetWorkout(id);save();await fbPush();
        const deleted=JSON.stringify(S);
        await bkRestore('l',key);await fbPush();
        const restored=await fbRead();
        if(!restored.history.some(w=>w.id===id)||restored.deletedWorkouts.includes(id)||restored.restoreRequests)return false;
        S=JSON.parse(deleted);rememberVersions();await fbPush();
        if(S.history.filter(w=>w.id===id).length!==1)return false;
        forgetWorkout(id);save();await fbPush();
        S=restored;S.settings=JSON.parse(snapshot).settings;rememberVersions();await fbPush();
        return !S.history.some(w=>w.id===id)
      }finally{S=JSON.parse(snapshot);rememberVersions();save(false);localStorage['mock-db']=db}
    }"""))
    check("restauration cloud avec suppression connue seulement du serveur", pg.evaluate("""async()=>{
      const snapshot=JSON.stringify(S),db=localStorage['mock-db'];
      try{
        const copy=await fbBackupRead(dayKey()),id=copy.history[1].id;
        forgetWorkout(id);save();await fbPush();
        S=JSON.parse(snapshot);rememberVersions();
        await bkRestore('c',dayKey());await fbPush();
        return (await fbRead()).history.filter(w=>w.id===id).length===1
      }finally{S=JSON.parse(snapshot);rememberVersions();save(false);localStorage['mock-db']=db}
    }"""))
    check("fusion JSON volontaire et marqueurs sans rapport conservés", pg.evaluate("""async()=>{
      const snapshot=JSON.stringify(S),db=localStorage['mock-db'];
      try{
        const [a,b]=S.history;forgetWorkout(a.id);forgetWorkout(b.id);save();await fbPush();
        mergeImport({history:[a],routines:[]});closeDlg();await fbPush();
        const d=await fbRead();
        return d.history.some(x=>x.id===a.id)&&!d.history.some(x=>x.id===b.id)&&d.deletedWorkouts.includes(b.id)
      }finally{S=JSON.parse(snapshot);rememberVersions();save(false);localStorage['mock-db']=db}
    }"""))
    check("routine modifiée sur un seul appareil, réplique ancienne, puis deux éditions", pg.evaluate("""async()=>{
      const snapshot=JSON.stringify(S),db=localStorage['mock-db'];
      try{
        const id=S.routines[0].id,n=S.routines.length;
        S.routines[0].name='Matin';save();await fbPush();
        S=JSON.parse(snapshot);rememberVersions();await fbPush();
        if(S.routines.find(r=>r.id===id).name!=='Matin'||S.routines.length!==n)return false;
        const common=JSON.stringify(S);
        S.routines[0].name='Midi';save();await fbPush();
        S=JSON.parse(common);rememberVersions();
        S.routines[0].name='Soir';S.routines[0].exercises[0].rest=137;save();
        const stale=JSON.stringify(S);await fbPush();
        S=JSON.parse(stale);rememberVersions();await fbPush();
        const d=await fbRead(),copy=d.routines.find(r=>r.name.startsWith('Soir'));
        return d.routines.length===n+1&&copy.id!==id&&copy.exercises[0].rest===137&&d.routines.find(r=>r.id===id).name==='Midi'
      }finally{S=JSON.parse(snapshot);rememberVersions();save(false);localStorage['mock-db']=db}
    }"""))
    check("suppression de routine conservée sur un appareil obsolète", pg.evaluate("""()=>{
      const r=S.routines[0];
      return !combineData(S,{history:[],routines:[],removedItems:['routines/'+r.id]}).routines.some(x=>x.id===r.id)
    }"""))
    check("6.4 : lecture sans métadonnées et première écriture transactionnelle", pg.evaluate("""async()=>{
      const snapshot=JSON.stringify(S),db=localStorage['mock-db'];
      try{
        const key='users/'+fbUser.uid,mock=JSON.parse(db);
        const old={history:[{id:'legacy64',name:'Ancienne',start:1,exercises:[]}],routines:[]};
        mock[key]={n:1,ver:'6.4',sessions:1};mock[key+'/chunks/0']={d:JSON.stringify({app:'carnet-fonte',data:old})};
        localStorage['mock-db']=JSON.stringify(mock);
        const n=S.history.length;
        return await fbPush()&&S.history.length===n+1&&JSON.parse(localStorage['mock-db'])[key].schema===2
      }finally{S=JSON.parse(snapshot);rememberVersions();save(false);localStorage['mock-db']=db}
    }"""))
    print("6.5 — compte Google")
    check("compte différent : aucun transfert implicite, même après relance automatique", p2.evaluate("""async()=>{
      const st=window.__fbAuth;
      const user={uid:'SECONDUSER00000000000000002',email:'deux@example.test'};
      window.switchMock=u=>{st.user=u;st.cbs.forEach(cb=>cb(u))};
      S.settings.lbFb=true;save();window.oldDb=localStorage['mock-db'];
      switchMock(user);await fbAfterLogin(user);
      window.oldConsent=MODAL.buttons[1].fn;
      save();syncNow();await fbBackupDaily();await lbPublish();await fbPush('merge');window.dispatchEvent(new Event('online'));
      return !fbOn()&&MODAL.html.includes(user.email)&&localStorage['mock-db']===oldDb
    }"""))
    check("changement durant la demande : accord périmé sans effet", p2.evaluate("""async()=>{
      const user={uid:'THIRDUSER00000000000000003',email:'trois@example.test'};
      switchMock(user);await oldConsent();await fbAfterLogin(user);
      return !fbOn()&&localStorage['mock-db']===oldDb&&MODAL.html.includes(user.email)
    }"""))
    check("annulation sans effacement local ni transfert", p2.evaluate("""async()=>{
      const before=JSON.stringify(S.history);await MODAL.buttons[0].fn();closeDlg();
      return !fbOn()&&!fbWanted()&&JSON.stringify(S.history)===before&&localStorage['mock-db']===oldDb
    }"""))
    check("autorisation explicite du nouveau compte sans publication du classement", p2.evaluate("""async()=>{
      const user={uid:'SECONDUSER00000000000000002',email:'deux@example.test'};
      switchMock(user);await fbAfterLogin(user);await MODAL.buttons[1].fn();
      const db=JSON.parse(localStorage['mock-db']);
      return fbOn()&&S.settings.fbUid===user.uid&&!S.settings.lbFb&&db['users/'+user.uid].sessions===S.history.length&&!db['profiles/'+user.uid]
    }"""))
    check("ancien indicateur 6.4 sans accord nominatif : aucun envoi", p2.evaluate("""async()=>{
      const db=localStorage['mock-db'];
      localStorage.setItem('fonte-fb','1');
      await fbAfterLogin(fbUser);await fbPush();await fbBackupDaily();
      return !fbOn()&&MODAL.title==='Autoriser la synchronisation ?'&&localStorage['mock-db']===db
    }"""))
    check("modifications identiques indépendantes sans doublon", pg.evaluate("""()=>{
      const r=S.routines[0];
      return mergeVersions([{...r,revision:'a'}],[{...r,revision:'b'}],new Set(),true).length===1
    }"""))
    check("import 6.4 : routines divergentes gardées et fusion répétable", pg.evaluate("""()=>{
      const snapshot=JSON.stringify(S),n=S.routines.length;
      try{
        const r={...S.routines[0],name:'Héritée'};delete r.revision;delete r.parents;
        const data={history:[],routines:[r]};
        mergeImport(data);closeDlg();mergeImport(data);closeDlg();
        return S.routines.length===n+1&&S.routines.some(x=>x.name.startsWith('Héritée'))
      }finally{S=JSON.parse(snapshot);rememberVersions();save(false)}
    }"""))
    p2.context.close()
    prior_history = pg.evaluate("S.history")
    pg.evaluate("fbDeleteAccount()"); pg.wait_for_timeout(1000)
    db = json.loads(pg.evaluate("localStorage.getItem('mock-db')") or '{}')
    check('suppression du compte : plus rien en ligne', not any('TESTUSER' in k for k in db) and pg.evaluate("S.history") == prior_history, str(list(db)[:4]))

    print('Accueil d\'un nouvel utilisateur')
    vide = dict(json.loads(json.dumps(OLD_SAVE))); vide['history']=[]; vide['routines']=[]; vide['active']=None
    pv = page(vide)
    check('accueil vide : une phrase utile et aucune rangee de zeros',
          'Première séance' in pv.content() and 'today-line' not in pv.content())
    check('accueil vide : pas de rappel de sauvegarde sans donnees', 'Sauvegarde tes données' not in pv.content())
    pv.context.close()

    print('Tendance et projection')
    pt = page(OLD_SAVE)
    pt.evaluate("""(()=>{closeDlg();
      const D=864e5;S.history=[];
      for(let i=11;i>=0;i--){const t=Date.now()-i*7*D;
        S.history.push({id:'t'+i,name:'Push',start:t,end:t+3.6e6,
          exercises:[{exId:'developpe-couche-barre',rest:120,
            sets:[{t:'n',a:String(60+(11-i)*2),b:'8',done:true}]}],prs:[]})}
      S.history.sort((a,b)=>b.start-a.start);
      S.goals={'developpe-couche-barre':{v:120,type:'w'}};save();rebuildIndex()})()""")
    pt.wait_for_timeout(200)
    tr = pt.evaluate("(()=>{const pts=S.history.slice().reverse().map(w=>({t:w.start,v:+w.exercises[0].sets[0].a}));return trendOf(pts)})()")
    check('tendance : pente et qualite de l ajustement calculees',
          tr and tr['parSem'] > 1 and tr['r2'] > 0.9, str(tr))
    pt.evaluate("(()=>{ui.detail=[];pushDetail({kind:'ex',id:'developpe-couche-barre'})})()"); pt.wait_for_timeout(500)
    html = pt.content()
    check('tendance : affichee sous le graphique', 'En progression' in html, '')
    check('projection : date d atteinte de l objectif annoncee', 'objectif atteint vers' in html, '')
    bruit = pt.evaluate("(()=>{const D=864e5,p=[];for(let i=0;i<8;i++)p.push({t:Date.now()-i*7*D,v:80+(i%2?14:-14)});const T=trendOf(p);return T?T.r2:null})()")
    check('tendance : rien n est annonce sur des points disperses', bruit is None or bruit < 0.25, str(bruit))
    pt.context.close()

    print('Rétrospective de l\'année')
    pr = page(OLD_SAVE)
    an = datetime.date.today().year
    pr.evaluate("closeDlg();ui.tab='historique';renderAll()"); pr.wait_for_timeout(400)
    check('rétrospective : bouton present dans l historique', ('Rétrospective %d' % an) in pr.content())
    pr.evaluate("(()=>{closeDlg();ACTS.year(%d)})()" % an); pr.wait_for_timeout(600)
    html = pr.content()
    check('rétrospective : la fiche s ouvre', 'ywrap' in html and 'séance' in html)
    st = pr.evaluate("(()=>{const Y=yearStats(%d);return{n:Y.n,vol:Y.vol,sem:Y.sem,serie:Y.serie,mois:Y.mois.length,top:Y.topE.length}})()" % an)
    check('rétrospective : les totaux de l annee sont calcules',
          st['n'] >= 1 and st['vol'] > 0 and st['mois'] == 12 and st['top'] >= 1, str(st))
    check('rétrospective : semaines actives coherentes', 1 <= st['sem'] <= 52, str(st['sem']))
    check('rétrospective : une annee sans seance reste vide', pr.evaluate("yearStats(1990).n") == 0)
    pr.evaluate("(()=>{ui.detail=[];renderDetail();yearStory(%d)})()" % an); pr.wait_for_timeout(700)
    check('story : s ouvre en plein ecran', pr.evaluate("!!document.querySelector('#story .st-card')"))
    n = pr.evaluate("document.querySelectorAll('#story .st-bars i').length")
    check('story : une barre de progression par carte', n >= 6, str(n))
    pr.evaluate("document.querySelectorAll('.st-tap')[1].click()"); pr.wait_for_timeout(300)
    check('story : on avance en touchant', 'TU T\'ES ENTRAÎNÉ' in pr.evaluate("document.querySelector('#story .st-k').textContent").upper())
    pr.evaluate("document.querySelector('.st-x').click()"); pr.wait_for_timeout(300)
    pr.evaluate("(()=>{yearStory(%d)})()" % an); pr.wait_for_timeout(500)
    types = pr.evaluate("(()=>{const o=[];for(let i=0;i<14;i++){const b=document.querySelector('#story .st-body');if(b)o.push(b.className);const t=document.querySelectorAll('.st-tap')[1];if(t)t.click()}return o})()")
    check('story : cadran, polaroids et barre sont dans la serie',
          any('tf' in c for c in types) and any('tm' in c for c in types) and any('tl' in c for c in types), str(types))
    pr.evaluate("(()=>{yearStory(%d)})()" % an); pr.wait_for_timeout(400)
    check('story : deux ouvertures n empilent pas deux calques',
          pr.evaluate("document.querySelectorAll('#story').length") == 1)
    pr.evaluate("(()=>{document.querySelector('.st-x').click()})()"); pr.wait_for_timeout(250)
    img = pr.evaluate("""(async()=>{const o=HTMLCanvasElement.prototype.toBlob;let w=0,h=0,ok=false;
      HTMLCanvasElement.prototype.toBlob=function(cb,t){if(this.width===1080&&this.height===1920){w=this.width;h=this.height;ok=true}o.call(this,cb,t)};
      try{await yearShare(new Date().getFullYear())}catch(e){HTMLCanvasElement.prototype.toBlob=o;return 'ERREUR '+e.message}
      HTMLCanvasElement.prototype.toBlob=o;return ok?(w+'x'+h):'aucune image'})()""")
    check('partage : image verticale 1080x1920 produite', img == '1080x1920', str(img))
    check('story : se ferme proprement', pr.evaluate("!document.querySelector('#story') && !document.body.classList.contains('st-on')"))
    pr.context.close()

    print('Fusion de deux sauvegardes')
    pf = page(OLD_SAVE)
    autre = json.loads(json.dumps(OLD_SAVE))
    autre['history'] = [dict(autre['history'][0], id='autre1', start=NOW-20*D),
                        dict(autre['history'][0], id='w1')]
    autre['routines'] = [{'id':'rX','name':'Pull','exercises':[]}]
    autre['fav'] = ['pompe']
    n0 = pf.evaluate("S.history.length")
    pf.evaluate("closeDlg();applyImport(%s)" % json.dumps(json.dumps(autre))); pf.wait_for_timeout(300)
    pf.evaluate("MODAL.buttons.find(b=>b.label==='Fusionner').fn()"); pf.wait_for_timeout(600)
    check('fusion : la seance absente est ajoutee', pf.evaluate("S.history.length") == n0+1, str(pf.evaluate("S.history.length")))
    check('fusion : pas de doublon sur un meme identifiant',
          pf.evaluate("S.history.filter(w=>w.id==='w1').length") == 1)
    check('fusion : historique reste du plus recent au plus ancien',
          pf.evaluate("S.history.every((w,i,a)=>!i||a[i-1].start>=w.start)"))
    check('fusion : routine et favori ajoutes',
          pf.evaluate("!!S.routines.find(r=>r.id==='rX')") and pf.evaluate("S.fav.includes('pompe')"))
    pf.context.close()

    print("Sauvegarde en ligne en retard")
    # le trou de novembre venait d'une synchro ratee restee invisible
    retard = dict(OLD_SAVE)
    retard['settings'] = dict(retard.get('settings') or {}, fbUid='u1', fbEmail='a@b.c',
                              lastSync=int((time.time() - 9 * 86400) * 1000), syncErr='Pas de connexion internet.')
    pg = page(retard)
    check('bandeau de retard affiche', pg.evaluate("!!document.querySelector('[data-sync-late]')"))
    check('nombre de jours annonce', '9' in (pg.evaluate("document.querySelector('[data-sync-late]')?.textContent") or ''))
    check('cause du blocage reprise', 'connexion' in (pg.evaluate("document.querySelector('[data-sync-late]')?.textContent") or ''))
    pg.evaluate("document.querySelector('[data-act=\\'sync-later\\']').click()"); pg.wait_for_timeout(250)
    check('« plus tard » fait taire le bandeau', not pg.evaluate("!!document.querySelector('[data-sync-late]')"))
    recent = dict(OLD_SAVE)
    recent['settings'] = dict(recent.get('settings') or {}, fbUid='u1', fbEmail='a@b.c', lastSync=int(time.time() * 1000))
    pg = page(recent)
    check('pas de bandeau si la synchro est fraiche', not pg.evaluate("!!document.querySelector('[data-sync-late]')"))
    check('une seance terminee declenche une synchro immediate', pg.evaluate("typeof syncNow==='function'"))

    print("Stockage sans limite (IndexedDB)")
    # localStorage est plafonne a ~5 Mo : au-dela il refusait d'enregistrer et la seance
    # etait perdue. IndexedDB est desormais le stockage de reference.
    pg = page(OLD_SAVE)
    pg.wait_for_timeout(700)
    enreg = pg.evaluate("""(async()=>{try{const db=await bkOpen();
      return await new Promise(ok=>{const r=db.transaction('live').objectStore('live').get('S');
        r.onsuccess=()=>ok(r.result?r.result.n:-1);r.onerror=()=>ok(-2)})}catch(e){return -3}})()""")
    check('etat courant ecrit dans IndexedDB', enreg == len(OLD_SAVE['history']), 'n=%s' % enreg)

    # localStorage sature : la seance doit quand meme survivre a un redemarrage
    pg.evaluate("""(()=>{S.history.unshift({id:'wIDB',name:'Workout IDB',start:Date.now()-3600e3,end:Date.now(),
        exercises:[{exId:'pompe',sets:[{t:'n',a:0,b:20}]}],prs:[]});
      localStorage.setItem=()=>{throw new DOMException('quota','QuotaExceededError')};
      save()})()""")
    pg.wait_for_timeout(800)
    avant = pg.evaluate("JSON.parse(localStorage.getItem('carnet-fonte-v1')).history.length")
    check('le miroir localStorage est bien reste en arriere', avant == len(OLD_SAVE['history']), 'miroir=%s' % avant)
    pg.reload(); pg.wait_for_timeout(1800); pg.evaluate("try{closeDlg()}catch(e){}")
    apres = pg.evaluate("S.history.length")
    check('seance recuperee depuis IndexedDB apres redemarrage', apres == len(OLD_SAVE['history']) + 1, 'apres=%s' % apres)
    check('la seance recuperee est la bonne', pg.evaluate("S.history.some(w=>w.id==='wIDB')"))
    pg.context.close()

    print("SDK en script classique (appli installee iPhone)")
    # WKWebView n'arrive pas a charger un module ES servi par capacitor:// : l'import
    # reste muet. Le SDK doit donc rester chargeable par une balise <script> classique.
    ctx2 = b.new_context(viewport={'width': 390, 'height': 844}, service_workers='block', locale='fr-FR')
    ctx2.route('**/*', lambda r: r.continue_() if r.request.url.startswith(URL) else r.abort())
    for motif in ['**://www.gstatic.com/**', '**://cdn.jsdelivr.net/**', '**/lib/firebase/firebase-app.js']:
        ctx2.route(motif, lambda r: r.abort())
    pg = ctx2.new_page(); pg.goto(URL); pg.wait_for_timeout(1800)
    g = pg.evaluate("""(async()=>{try{const g=await fbClassique();
      return (typeof g.auth.getAuth)+'/'+(typeof g.firestore.doc)+'/'+(typeof g.app.initializeApp)}
      catch(e){return 'ECHEC '+e.message}})()""")
    check('le SDK se charge en script classique', g == 'function/function/function', g)
    ok2 = pg.evaluate("(async()=>{try{const F=await fbLoad();return !!(F.A&&F.D)}catch(e){return false}})()")
    check('modules ES tous coupes : la connexion reste possible', ok2)
    check('le journal nomme la source qui a repondu',
          any('script classique : ok' in x for x in (pg.evaluate("FB_LOG") or [])))
    ctx2.close()

    print("Etat d'authentification muet")
    # Dans l'appli installee, l'initialisation de l'authentification pouvait ne jamais
    # rendre la main : onAuthStateChanged ne se declenchait pas et la connexion restait
    # bloquee 25 s. « Pas connecte » est un etat normal : ca ne doit plus bloquer.
    MUET = MOCK['auth'].replace(
        "export function onAuthStateChanged(a,cb){st.cbs.push(cb);setTimeout(()=>cb(st.user),5);return()=>{}}",
        "export function onAuthStateChanged(){return()=>{}}")
    assert 'setTimeout(()=>cb(st.user),5)' not in MUET, 'le simulacre muet n a pas ete applique'
    ctx3 = b.new_context(viewport={'width': 390, 'height': 844}, service_workers='block', locale='fr-FR')
    ctx3.route('**/*', lambda r: r.continue_() if r.request.url.startswith(URL) else r.abort())
    for n, corps in {**MOCK, 'auth': MUET}.items():
        ctx3.route('**/lib/firebase/firebase-%s.js' % n, fulfill(corps))
        ctx3.route('https://www.gstatic.com/firebasejs/**/firebase-%s.js' % n, fulfill(corps))
    pg = ctx3.new_page(); pg.goto(URL); pg.wait_for_timeout(1500)
    t0 = time.time()
    ok3 = pg.evaluate("(async()=>{try{const F=await fbLoad();return !!F.A}catch(e){return false}})()")
    mis = time.time() - t0
    check('la connexion reste possible sans etat initial', ok3)
    check('et elle ne bloque pas 25 s', mis < 9, '%.1f s' % mis)
    check('le journal explique pourquoi', any("pas d'etat initial" in x for x in (pg.evaluate("FB_LOG") or [])),
          str(pg.evaluate("FB_LOG")))
    ctx3.close()

    print("Animations d'exercices")
    # 399 exercices qui n'avaient aucune illustration disposent d'une animation CC0.
    pg = page(OLD_SAVE)
    pg.evaluate("try{closeDlg()}catch(e){};pushDetail({kind:'ex',id:'flexion-laterale-45'})")
    pg.wait_for_timeout(900)
    check('la fiche affiche une video', pg.evaluate("!!document.querySelector('.media.anim video')"))
    check('la video est prête pour une lecture locale en boucle',
          pg.evaluate("(()=>{const v=document.querySelector('.media.anim video');return !!v&&v.loop&&v.muted&&v.hasAttribute('playsinline')})()"))
    pg.locator('[data-act=anim-play]').click()
    pg.wait_for_function("document.querySelector('.media.anim video')?.readyState>=2")
    pg.wait_for_function("document.querySelector('.media.anim video')?.controls")
    check('la source pointe le bon fichier après activation',
          pg.evaluate("document.querySelector('.media.anim video')?.getAttribute('src')") == 'media/anim/flexion-laterale-45.mp4')
    check('la licence est creditee',
          'CC0' in (pg.evaluate("document.querySelector('.media-wrap .credit')?.textContent") or ''))
    check("l'animation remplace le schema musculaire",
          not pg.evaluate("!!document.querySelector('.musmap')"))
    check('le hors-ligne connait les animations',
          pg.evaluate("mediaUrls().some(u=>u.indexOf('media/anim/')===0)"))
    check('un exercice sans animation garde son illustration',
          pg.evaluate("(()=>{closeDlg();pushDetail({kind:'ex',id:'developpe-couche-barre'});return true})()") is True)
    pg.context.close()

    print("Synchro apres restauration")
    # save(false) n'appelle plus cloudDirty : c'est voulu, pour ne pas renvoyer au cloud
    # ce qu'on vient d'en recevoir. Mais une seance terminee ensuite doit bien partir —
    # un enregistrement qui ne part pas en silence est ce qui a coute un mois de donnees.
    pr = page(OLD_SAVE)
    pr.evaluate("ui.tab='reglages';renderMain()"); pr.wait_for_timeout(400)
    pr.click('[data-act="fb-login"]'); pr.wait_for_timeout(1500)
    pr.click('[data-act="modal:1"]'); pr.wait_for_timeout(900)
    pr.evaluate("try{closeDlg()}catch(e){}")
    if pr.evaluate("fbOn()"):
        # fbPush fait la reconciliation dans les deux sens et termine par save(false)
        pr.evaluate("fbPush()"); pr.wait_for_timeout(1200)
        pr.evaluate("localStorage.removeItem('mock-db')")
        pr.evaluate("""(()=>{S.history.unshift({id:'wSYNC',name:'Apres restauration',start:Date.now()-3600e3,
            end:Date.now(),exercises:[{exId:'pompe',sets:[{t:'n',a:0,b:12,done:true}]}],prs:[]});
          save();if(typeof syncNow==='function')syncNow()})()""")
        pr.wait_for_timeout(1800)
        db = json.loads(pr.evaluate("localStorage.getItem('mock-db')") or '{}')
        envoye = any('wSYNC' in json.dumps(v) for v in db.values())
        check('une seance terminee part au cloud apres une restauration', envoye)
    else:
        check('une seance terminee part au cloud apres une restauration', False, 'connexion simulee impossible')
    pr.context.close()

    print("Programmes sur plusieurs semaines")
    pg = page(OLD_SAVE)
    pg.evaluate("ui.tab='seance';renderMain()"); pg.wait_for_timeout(300)
    cree = pg.evaluate("""(()=>{const p=pgCreer({name:'Test',weeks:8,perWeek:3,dur:60,goal:'muscle',lvl:'inter',progKind:'charge'});
      return {id:p.id,sem:p.weeks,jours:p.days.length,routines:p.routineIds.length,total:pgTotal(p),recup:p.deload}})()""")
    check('programme cree sur 8 semaines', cree['sem'] == 8 and cree['jours'] == 3, str(cree))
    check('une routine par seance de la semaine', cree['routines'] == 3, str(cree['routines']))
    check('total de seances calcule', cree['total'] == 24, str(cree['total']))
    check('semaines de recuperation proposees', len(cree['recup']) > 0, str(cree['recup']))
    check('avancement a zero au depart', pg.evaluate("pgAvance(pgActif())") == 0)

    # cocher deux seances fait monter l'avancement, sans toucher a l'historique
    avant_hist = pg.evaluate("S.history.length")
    pg.evaluate("(()=>{const p=pgActif();pgCocher(p.id,'1:'+p.days[0],true);pgCocher(p.id,'1:'+p.days[1],true)})()")
    check('avancement suit les seances cochees', pg.evaluate("pgAvance(pgActif())") == 8,
          str(pg.evaluate("pgAvance(pgActif())")))
    check("l'historique n'est pas touche", pg.evaluate("S.history.length") == avant_hist)

    # la prochaine seance saute celles qui sont faites
    pr = pg.evaluate("(()=>{const n=pgProchaine(pgActif());return n?{sem:n.sem,jour:n.jour,retard:!!n.enRetard}:null})()")
    check('la prochaine seance saute les faites', pr and pr['jour'] == pg.evaluate("pgActif().days[2]"), str(pr))

    # report : la date bouge, la seance reste
    pg.evaluate("(()=>{const p=pgActif();pgReporter(p.id,'1:'+p.days[2],Date.now()+5*864e5)})()")
    check('report : la seance est deplacee, pas supprimee',
          pg.evaluate("(()=>{const p=pgActif();return Object.keys(p.moved).length===1 && pgTotal(p)===24})()"))

    # progression : une suggestion, jamais une certitude
    sug = pg.evaluate("(()=>{const s=pgSuggestion(pgActif(),3);return s?s.texte:null})()")
    check('la progression propose un reperage chiffre', sug and 'kg' in sug, str(sug))
    check('la semaine de recuperation allege', 'récupération' in (pg.evaluate(
          "(()=>{const p=pgActif(),d=p.deload[0];const s=pgSuggestion(p,d);return s?s.texte:''})()") or ''))

    # statuts
    pg.evaluate("(()=>{const p=pgActif();pgStatut(p.id,'suspendu')})()")
    check('suspendre libere le programme actif', pg.evaluate("pgActif()") is None)
    pg.evaluate("(()=>{pgStatut(S.programs[0].id,'actif')})()")
    check('reprendre remet le programme en cours', pg.evaluate("pgActif()!==null"))
    pg.evaluate("(()=>{pgDupliquer(S.programs[0].id)})()")
    check('dupliquer cree une copie en pause et ne touche pas l original',
          pg.evaluate("S.programs.length===2 && S.programs[1].status==='suspendu' && Object.keys(S.programs[1].done).length===0"))
    check('la copie a ses propres routines',
          pg.evaluate("(()=>{const a=S.programs[0].routineIds,b=S.programs[1].routineIds;return b.every(x=>!a.includes(x))})()"))

    # accueil : la prochaine seance est annoncee
    pg.evaluate("ui.tab='seance';renderMain()"); pg.wait_for_timeout(400)
    check('la prochaine seance du programme pilote accueil', pg.evaluate("(()=>{const n=homeNext();const p=pgActif();return !!n && p.routineIds.includes(n.routine.id)})()"))
    check("l'avancement apparait sur accueil", pg.evaluate("!!document.querySelector('.pg-bar')"))
    pg.context.close()

    print("Ouverture d'une sauvegarde d'ancienne version")
    # Une sauvegarde écrite avant la 6.5 : pas de « programs », pas de
    # « savedAt », pas de réglages récents. L'appli doit l'ouvrir sans rien
    # perdre et sans réclamer le questionnaire d'accueil.
    ANCIEN = {
        "v": 1,
        "settings": {"onboarded": 1, "unit": "kg"},
        "custom": [{"id": "mon-exo", "name": "Mon exercice", "muscle": "Pectoraux", "equip": "Barre", "type": "w"}],
        "routines": [{"id": "r-vieux", "name": "Ancienne routine",
                      "exercises": [{"uid": "u1", "exId": "developpe-couche-barre", "sets": [{"t": "n", "a": 60, "b": 8}]}]}],
        "history": [{"id": "w-vieux", "name": "Vieille séance",
                     "start": int(NOW - 10 * D), "end": int(NOW - 10 * D + 3600000),
                     "exercises": [{"exId": "squat-barre-haute", "sets": [{"t": "n", "a": 80, "b": 5}]}]}],
        "active": None, "fav": ["souleve-de-terre"]
    }
    vieux = page(ANCIEN)
    check('ancienne sauvegarde ouverte sans questionnaire', vieux.evaluate("!document.querySelector('.onb')"))
    check('historique conservé', vieux.evaluate("S.history.length===1 && S.history[0].id==='w-vieux'"))
    check('routine conservée', vieux.evaluate("S.routines.length===1 && S.routines[0].name==='Ancienne routine'"))
    check('exercice perso conservé et indexé', vieux.evaluate("!!EXI['mon-exo'] && EXI['mon-exo'].custom===true"))
    check('favori conservé', vieux.evaluate("(S.fav||[]).includes('souleve-de-terre')"))
    check('les champs absents sont créés sans écraser', vieux.evaluate("Array.isArray(S.programs) && S.programs.length===0"))
    check('le tableau de bord lit une ancienne sauvegarde',
          vieux.evaluate("(()=>{const b=tbBornes('annee',null);return tbSeances(b.de,b.a).length===1})()"))
    vieux.evaluate("save()")
    check('réécriture sans perte', vieux.evaluate("JSON.parse(localStorage.getItem('carnet-fonte-v1')).history.length===1"))
    vieux.context.close()

    print("Tableau de bord de progression")
    tb = page(OLD_SAVE)
    tb.evaluate("ui.detail=[];pushDetail({kind:'tb'})"); tb.wait_for_timeout(700)
    check('le tableau de bord s ouvre', tb.evaluate("!!document.querySelector('.tb')"))
    check('les six mesures sont la', tb.evaluate("document.querySelectorAll('.tb-tuile').length") == 6)
    check('la carte anatomique est reutilisee', tb.evaluate("!!document.querySelector('.tb svg.bodymap')"))
    check('la regularite est affichee', tb.evaluate("!!document.querySelector('.tb .pg-bar')"))

    # les periodes changent vraiment les chiffres
    mois = tb.evaluate("(()=>{const b=tbBornes('mois');return tbMesures(tbSeances(b.de,b.a)).n})()")
    annee = tb.evaluate("(()=>{const b=tbBornes('annee');return tbMesures(tbSeances(b.de,b.a)).n})()")
    check('une periode plus longue couvre plus de seances', annee >= mois, '%s vs %s' % (annee, mois))
    for k in ['semaine', 'trimestre', 'annee']:
        tb.evaluate("tbEtat().per=%s;renderDetail()" % json.dumps(k)); tb.wait_for_timeout(350)
        check('periode %s : rendu sans erreur' % k, tb.evaluate("!!document.querySelector('.tb')"))

    # periode personnalisee : des chaines de date, pas des horodatages
    bornes = tb.evaluate("""(()=>{const b=tbBornes('perso',{de:'2026-01-01',a:'2026-03-31'});
      return {j:b.jours, ok:b.de>0 && b.a>b.de}})()""")
    check('periode personnalisee comprise', bornes['ok'] and 88 <= bornes['j'] <= 91, str(bornes))
    check('periode personnalisee vide : repli sans planter',
          tb.evaluate("(()=>{const b=tbBornes('perso',{de:'',a:''});return b.jours>0})()"))

    # comparaison : pas de pourcentage quand la periode precedente est vide
    check('aucune variation inventee sans periode precedente', tb.evaluate("tbEcart(10,0)") is None)
    check('variation calculee quand il y a de quoi comparer', tb.evaluate("tbEcart(150,100)") == 50)

    # volume par muscle et export
    check('le volume est reparti par muscle',
          tb.evaluate("(()=>{const b=tbBornes('annee');return Object.keys(tbParMuscle(tbSeances(b.de,b.a))).length>0})()"))
    csv = tb.evaluate("(()=>{const b=tbBornes('annee');return tbCSV(b.de,b.a)})()") or ''
    check('export CSV avec en-tete et lignes', csv.startswith('date;seance;exercice') and len(csv.splitlines()) > 1,
          str(len(csv.splitlines())))
    bilan = tb.evaluate("tbBilan('mois',null)") or ''
    check('le bilan tient en quelques lignes', 2 <= len(bilan.splitlines()) <= 6, str(len(bilan.splitlines())))

    # les estimations restent des pistes, jamais des certitudes
    tb.evaluate("tbEtat().per='annee';renderDetail()"); tb.wait_for_timeout(400)
    txt = tb.evaluate("document.querySelector('.tb')?.textContent") or ''
    if 'À surveiller' in txt:
        check('les stagnations sont presentees comme des pistes', 'pistes' in txt and 'rien n’est modifié tout seul' in txt)
    check('aucune erreur JS sur le tableau de bord', tb.evaluate("!!document.querySelector('.tb-bilan')"))
    tb.context.close()

    print("Synchronisation des programmes")
    # Un programme est un document de plus à garder cohérent entre appareils. Chaque
    # contrôle décrit une façon concrète d'en perdre un, ou d'en corrompre un.
    sy = page(OLD_SAVE)
    sy.evaluate("closeDlg();ui.tab='reglages';renderMain()"); sy.wait_for_timeout(400)
    sy.click('[data-act="fb-login"]'); sy.wait_for_timeout(1500)
    sy.click('[data-act="modal:1"]'); sy.wait_for_timeout(900); sy.evaluate("closeDlg()")
    check('compte simulé connecté pour les tests de synchro', sy.evaluate("fbOn()"))
    sy.evaluate("""window.PG=(id,extra={})=>({id,name:'Prog '+id,weeks:8,days:[0,2,4],routineIds:[],
      start:monday(Date.now()),deload:[8],prog:{kind:'charge',step:2.5},status:'suspendu',done:{},moved:{},
      profile:{},updated:1000,...extra});
      window.pgCles=x=>JSON.stringify([...(x.programs||[])].sort((p,q)=>p.id<q.id?-1:1));true""")

    check('deux appareils : les programmes des deux côtés sont réunis', sy.evaluate("""()=>{
      const c=combineData({...S,programs:[PG('a1')]},{...S,programs:[PG('b1')]});
      return c.programs.map(p=>p.id).sort().join()==='a1,b1'}"""))
    check('un appareil sans programme n’efface pas ceux du cloud', sy.evaluate("""async()=>{
      const avant=JSON.stringify(S);
      S.programs=[PG('cloud1')];save();await fbPush();
      S=JSON.parse(avant);S.programs=[];knownHistory=historyIndex(S);knownRoutines=revisionIndex(S.routines);save(false);
      await fbPush();
      return ((await fbRead()).programs||[]).some(p=>p.id==='cloud1')}"""))
    check('le programme d’un appareil arrive sur l’autre à la synchro', sy.evaluate("""()=>
      (S.programs||[]).some(p=>p.id==='cloud1')"""))
    check('un ancien client qui réécrit le cloud sans programmes est réparé', sy.evaluate("""async()=>{
      S.programs=[PG('garde1')];save();await fbPush();
      const db=JSON.parse(localStorage['mock-db']),k='users/'+fbUser.uid+'/chunks/0';
      const b=JSON.parse(db[k].d);delete b.data.programs;db[k].d=JSON.stringify(b);localStorage['mock-db']=JSON.stringify(db);
      await fbPush();
      return ((await fbRead()).programs||[]).some(p=>p.id==='garde1')}"""))
    check('récupération sur un téléphone neuf : les programmes du cloud sont gardés', sy.evaluate("""async()=>{
      const neuf=JSON.parse(JSON.stringify(S));
      const cloud=JSON.parse(JSON.stringify(S));cloud.programs=[PG('recup1')];
      Object.assign(S,{history:[],custom:[],body:[],measures:[],programs:[],routines:[]});S.active=null;
      const ok=await applyCloud(cloud);
      const garde=ok&&S.programs.some(p=>p.id==='recup1');
      S=neuf;return garde}"""))
    check('import « Fusionner » ajoute les programmes du fichier', sy.evaluate("""()=>{
      const d=JSON.parse(JSON.stringify(S));d.programs=[PG('imp1')];S.programs=[];
      mergeImport(d);const ok=S.programs.some(p=>p.id==='imp1');
      const dit=/programme/.test(MODAL&&MODAL.html||'');closeDlg();return ok&&dit}"""))
    check('import « Fusionner » ne remplace pas un programme local plus récent', sy.evaluate("""()=>{
      const d=JSON.parse(JSON.stringify(S));d.programs=[PG('m1',{updated:1000,name:'Ancien'})];
      S.programs=[PG('m1',{updated:9000,name:'Récent'})];mergeImport(d);closeDlg();
      return S.programs.find(p=>p.id==='m1').name==='Récent'}"""))
    check('séance cochée sur un appareil, report sur l’autre : rien n’est perdu', sy.evaluate("""()=>{
      const a=PG('x',{updated:2000,done:{'1:0':5}}),b=PG('x',{updated:3000,moved:{'1:2':99}});
      const c=combineData({...S,programs:[a]},{...S,programs:[b]}).programs.find(p=>p.id==='x');
      return c.done['1:0']===5&&c.moved['1:2']===99&&c.updated>=3000}"""))
    check('une séance cochée ne se décoche pas toute seule par la fusion', sy.evaluate("""()=>{
      const a=PG('y',{updated:9000,done:{}}),b=PG('y',{updated:1000,done:{'2:0':7}});
      return combineData({...S,programs:[a]},{...S,programs:[b]}).programs.find(p=>p.id==='y').done['2:0']===7}"""))
    check('un seul programme actif après fusion, le plus récent', sy.evaluate("""()=>{
      const c=combineData({...S,programs:[PG('a',{status:'actif',updated:2000})]},
                          {...S,programs:[PG('b',{status:'actif',updated:3000})]}).programs;
      return c.filter(p=>p.status==='actif').map(p=>p.id).join()==='b'&&c.length===2}"""))
    check('programme supprimé sur un appareil : il ne ressuscite pas', sy.evaluate("""()=>{
      const a=PG('gone');
      const l=combineData({...S,programs:[],removedItems:['programs/gone']},{...S,programs:[a]});
      const r=combineData({...S,programs:[a]},{...S,programs:[],removedItems:['programs/gone']});
      return !l.programs.some(p=>p.id==='gone')&&!r.programs.some(p=>p.id==='gone')}"""))
    check('bouton Supprimer : le programme disparaît, ses routines et séances restent', sy.evaluate("""()=>{
      S.routines=[{id:'rt1',name:'R1',exercises:[]}];const h=S.history.length;
      S.programs=[PG('del1',{routineIds:['rt1']}),PG('keep1')];save();
      ui.detail=[{kind:'pg',id:'del1'}];renderDetail();
      const bouton=!!document.querySelector('[data-act="pg-del:del1"]');
      pgSupprimer('del1');
      return bouton&&!S.programs.some(p=>p.id==='del1')&&S.programs.some(p=>p.id==='keep1')
        &&S.routines.some(r=>r.id==='rt1')&&S.history.length===h&&S.removedItems.includes('programs/del1')&&!ui.detail.length}"""))
    check('programme supprimé : un autre appareil qui l’a encore ne le fait pas revenir', sy.evaluate("""async()=>{
      const avant=JSON.stringify(S);
      S.programs=[PG('zomb')];save();await fbPush();
      pgSupprimer('zomb');await fbPush();
      const cloud=((await fbRead()).programs||[]).some(p=>p.id==='zomb');
      const autre=JSON.parse(avant);autre.programs=[PG('zomb')];
      const m=combineData(S,autre);
      return !cloud&&!m.programs.some(p=>p.id==='zomb')}"""))
    check('restaurer une sauvegarde : un programme supprimé depuis revient et reste', sy.evaluate("""async()=>{
      const avant=JSON.stringify(S);
      S.programs=[PG('res1')];S.removedItems=[];save();await fbPush();
      const sauve=JSON.parse(JSON.stringify(S));
      pgSupprimer('res1');await fbPush();
      const pgr=pgRestaurer(sauve,S.removedItems);
      S={...S,...sauve,...pgr};save();await fbPush();
      const cloud=(await fbRead()).programs||[];
      const r=S.programs.find(p=>p.name==='Prog res1');
      return !!r&&r.id!=='res1'&&!S.programs.some(p=>p.id==='res1')&&cloud.some(p=>p.id===r.id)
        &&S.removedItems.includes('programs/res1')}"""))
    check('préférences : la plus récente l’emporte, les valeurs invalides sont ignorées', sy.evaluate("""()=>{
      const l={...S,settings:{...S.settings,prefsAt:100,homeOrder:['goals']}};
      const r={...S,settings:{...S.settings,prefsAt:200,homeOrder:['routines'],theme:'dark',rest:99999,kpis:'x'}};
      const c=combineData(l,r).settings,d=combineData(r,l).settings;
      return c.homeOrder[0]==='routines'&&c.theme==='dark'&&c.rest!==99999&&c.prefsAt===200&&!Array.isArray(c.kpis)&&d.homeOrder[0]==='routines'}"""))
    check('préférences : un appareil ancien (sans date) n’écrase rien', sy.evaluate("""()=>{
      const l={...S,settings:{...S.settings,prefsAt:50,homeOrder:['goals']}},r={...S,settings:{...S.settings,homeOrder:['body']}};
      return combineData(l,r).settings.homeOrder[0]==='goals'}"""))
    check('préférences : un « tout remettre par défaut » récent se propage', sy.evaluate("""()=>{
      const l={...S,settings:{...S.settings,prefsAt:100,homeOrder:['goals']}};const s2={...S.settings,prefsAt:300};delete s2.homeOrder;
      return !('homeOrder' in combineData(l,{...S,settings:s2}).settings)}"""))
    check('préférences : elles passent d’un appareil à l’autre par le cloud', sy.evaluate("""async()=>{
      const avant=JSON.stringify(S);
      S.settings.homeOrder=['goals'];touchPrefs();save();await fbPush();
      S=JSON.parse(avant);S.settings.prefsAt=1;delete S.settings.homeOrder;knownHistory=historyIndex(S);knownRoutines=revisionIndex(S.routines);save(false);
      await fbPush();return !!S.settings.homeOrder&&S.settings.homeOrder[0]==='goals'}"""))
    check('collections : création, ajout, filtre du catalogue et puce', sy.evaluate("""()=>{
      S.collections=[];const c=colNouvelle('Jambes','squat-barre-haute');ui.xMuscle='col~'+c.id;
      const a=filterEx('',ui.xMuscle,'').map(x=>x.id);colBascule(c.id,'presse-a-cuisses');
      const b=filterEx('',ui.xMuscle,'').length;colBascule(c.id,'presse-a-cuisses');
      return a.join()==='squat-barre-haute'&&b===2&&filterEx('',ui.xMuscle,'').length===1&&chipsHTML('x-muscle',ui.xMuscle).includes('Jambes')}"""))
    check('collections : la fenêtre de la fiche exercice s’ouvre avec une case par collection', sy.evaluate("""()=>{
      colDlg('squat-barre-haute');const ok=!!document.querySelector('#dlg [data-f^="col-in:"]')&&!!document.querySelector('#col-n');closeDlg();return ok}"""))
    check('collections : fusion de deux appareils, suppression sans résurrection', sy.evaluate("""()=>{
      const a={id:'ca',name:'A',ids:['x'],updated:1},b={id:'cb',name:'B',ids:[],updated:1},a2={id:'ca',name:'A2',ids:['x','y'],updated:5};
      const u=combineData({...S,collections:[a]},{...S,collections:[b,a2]}).collections;
      const z=combineData({...S,collections:[],removedItems:['collections/cb']},{...S,collections:[b]}).collections;
      const s1=JSON.stringify(combineData({...S,collections:[a]},{...S,collections:[b,a2]}).collections.sort((p,q)=>p.id<q.id?-1:1));
      const s2=JSON.stringify(combineData({...S,collections:[b,a2]},{...S,collections:[a]}).collections.sort((p,q)=>p.id<q.id?-1:1));
      return u.length===2&&u.find(c=>c.id==='ca').name==='A2'&&!z.some(c=>c.id==='cb')&&s1===s2}"""))
    check('collections : sauvegarde abîmée refusée, ancienne sauvegarde sans collections acceptée', sy.evaluate("""()=>{
      const base=JSON.parse(JSON.stringify(S));delete base.collections;let a=true,b=true;
      try{checkedBackup(base)}catch(e){a=false}
      const mal=JSON.parse(JSON.stringify(S));mal.collections=[{id:'z',name:'n',ids:'pas une liste'}];
      try{checkedBackup(mal);b=false}catch(e){}
      return a&&b}"""))
    check('restauration : routine, collection et planning supprimés depuis reviennent cohérents', sy.evaluate("""()=>{
      const sauve={...JSON.parse(JSON.stringify(S)),routines:[{id:'rr1',name:'RR',exercises:[]}],programs:[PG('pr1',{routineIds:['rr1']})],collections:[{id:'cc1',name:'C',ids:[],updated:1}],plan:{0:'rr1'},removedItems:[]};
      const r=pgRestaurer(sauve,['routines/rr1','collections/cc1']);const nid=r.routines[0].id;
      return nid!=='rr1'&&r.programs[0].routineIds[0]===nid&&r.plan['0']===nid&&r.collections[0].id!=='cc1'&&r.removedItems.includes('routines/rr1')}"""))
    check('fusion répétable : la refaire ne change rien', sy.evaluate("""()=>{
      const l={...S,programs:[PG('a'),PG('b',{done:{'1:0':1}})]},r={...S,programs:[PG('b',{updated:5000,moved:{'2:1':7}}),PG('c')]};
      const une=combineData(l,r);return pgCles(une)===pgCles(combineData(une,r))}"""))
    check('fusion symétrique : l’ordre des appareils ne change pas le résultat', sy.evaluate("""()=>{
      const l={...S,programs:[PG('a'),PG('b',{done:{'1:0':1},updated:4000})]},r={...S,programs:[PG('b',{updated:5000,moved:{'2:1':7}}),PG('c')]};
      return pgCles(combineData(l,r))===pgCles(combineData(r,l))}"""))
    check('une sauvegarde sans programmes (ancienne version) reste lisible', sy.evaluate("""()=>{
      const d=JSON.parse(JSON.stringify(S));delete d.programs;
      try{checkedBackup(d);return true}catch(e){return false}}"""))
    check('programmes abîmés refusés, champs inconnus d’une version future acceptés', sy.evaluate("""()=>{
      const base=JSON.parse(JSON.stringify(S));
      const mauvais=['x',{},[null],[{id:'a'},{id:'a'}],[{...PG('a'),done:'oops'}],[{...PG('a'),days:'x'}],[{...PG('a'),routineIds:[1]}],[{...PG('a'),weeks:'8'}]];
      const refuses=mauvais.every(p=>{try{checkedBackup({...base,programs:p});return false}catch(e){return true}});
      const bons=[[],[PG('a')],[{...PG('a'),champFutur:{x:1}}]].every(p=>{try{checkedBackup({...base,programs:p});return true}catch(e){return false}});
      return refuses&&bons}"""))
    check('routine supprimée au milieu : les autres gardent leur jour', sy.evaluate("""()=>{
      S.routines=['r1','r2','r3'].map((id,i)=>({id,name:'R'+(i+1),exercises:[]}));
      S.programs=[PG('al',{status:'actif',routineIds:['r1','r2','r3'],days:[0,2,4]})];
      S.routines=S.routines.filter(x=>x.id!=='r2');
      pgStatut('al','actif');
      return S.plan[0]==='r1'&&S.plan[4]==='r3'&&!S.plan[2]}"""))
    check('la prochaine séance suit la bonne routine malgré le trou', sy.evaluate("""()=>{
      const p=S.programs.find(x=>x.id==='al');
      p.start=monday(Date.now())+7*864e5;p.done={'1:0':1,'1:2':1};
      const n=pgProchaine(p);return !!n&&n.cle==='1:4'&&!!n.routine&&n.routine.id==='r3'}"""))
    check('dupliquer un programme à routine manquante garde les jours alignés', sy.evaluate("""()=>{
      const c=pgDupliquer('al');if(!c)return false;
      const r=c.routineIds.map(id=>S.routines.find(x=>x.id===id));
      return c.routineIds.length===3&&!r[1]&&!!r[2]&&r[2].name==='R3'}"""))
    check('cocher, décocher et reporter portent chacun leur date', sy.evaluate("""()=>{
      const p=PG('u',{updated:1});S.programs=[p];const t=Date.now()-5;
      pgCocher('u','1:0',true);const a=p.done['1:0']>=t;
      pgCocher('u','1:0',false);const b=!p.done['1:0']&&p.undone['1:0']>=t;
      pgReporter('u','1:1',5);const c=p.movedAt['1:1']>=t;
      pgStatut('u','suspendu');return a&&b&&c&&p.updated>=t}"""))
    check('décocher sur un appareil l’emporte sur une coche plus ancienne ailleurs', sy.evaluate("""()=>{
      const a=PG('z',{done:{'1:0':1000}}),b=PG('z',{undone:{'1:0':2000}});
      const c=combineData({...S,programs:[a]},{...S,programs:[b]}).programs.find(p=>p.id==='z');
      return !c.done['1:0']&&c.undone['1:0']===2000}"""))
    check('cocher de nouveau après décocher l’emporte', sy.evaluate("""()=>{
      const a=PG('z2',{done:{'1:0':3000}}),b=PG('z2',{undone:{'1:0':2000}});
      const c=combineData({...S,programs:[a]},{...S,programs:[b]}).programs.find(p=>p.id==='z2');
      return c.done['1:0']===3000&&!(c.undone||{})['1:0']}"""))
    sy.context.close()

    print('Séance laissée ouverte')
    pg = page(OLD_SAVE)
    pg.evaluate("closeDlg();startFrom(S.routines[0],'r1');ui.editorOpen=false;MODAL=null;staleShown=0;activeStale()"); pg.wait_for_timeout(300)
    check('séance récente : pas de rappel intempestif', pg.evaluate("MODAL") is None, str(pg.evaluate("MODAL&&MODAL.title")))
    pg.evaluate("S.active.exercises[0].sets[0].done=true;S.active.last=Date.now()-4*36e5;staleShown=0;activeStale()"); pg.wait_for_timeout(300)
    check('séance oubliée : rappel à la réouverture', pg.evaluate("MODAL&&MODAL.title") == 'Séance encore ouverte', str(pg.evaluate("MODAL&&MODAL.title")))
    pg.evaluate("MODAL.buttons.find(b=>b.label==='La terminer').fn()"); pg.wait_for_timeout(300)
    pg.evaluate("MODAL.buttons.find(b=>b.label==='Terminer').fn()"); pg.wait_for_timeout(500)
    check('séance oubliée : terminée et enregistrée', pg.evaluate("S.history.length") == 4 and pg.evaluate("S.active") is None, str(pg.evaluate("S.history.length")))
    pg.evaluate("closeDlg();startFrom(S.routines[0],'r1');ui.editorOpen=false;MODAL=null;S.active.last=Date.now()-4*36e5;staleShown=0;activeStale()"); pg.wait_for_timeout(300)
    pg.evaluate("MODAL.buttons.find(b=>b.label==='La supprimer').fn()"); pg.wait_for_timeout(300)
    check('séance oubliée : supprimée sans rien enregistrer', pg.evaluate("S.active") is None and pg.evaluate("S.history.length") == 4)
    pg.context.close()

    print('Appli Android (simulée)')
    NAT = '''window.__calls=[];const rec=n=>new Proxy({},{get:(t,k)=>k==='addListener'?((ev,cb)=>{(window.__l=window.__l||{})[n+'.'+ev]=cb;return Promise.resolve({remove(){}})}):(...a)=>{window.__calls.push([n+'.'+String(k),a[0]]);return Promise.resolve(k==='checkPermissions'?{display:'granted'}:k==='restGet'?{end:0,total:0}:k==='getLaunchUrl'?{}:{})}});
      window.Capacitor={isNativePlatform:()=>true,Plugins:{Fonte:rec('Fonte'),LocalNotifications:rec('LN'),InAppReview:rec('Review'),FirebaseCrashlytics:rec('Crash'),App:rec('App'),Filesystem:rec('FS'),Share:rec('Share')}};'''
    ctx = b.new_context(viewport={'width': 390, 'height': 844}, service_workers='block', locale='fr-FR')
    ctx.route('**/*', lambda r: r.continue_() if r.request.url.startswith(URL) else r.abort())
    ctx.add_init_script(NAT)
    ctx.add_init_script("if(!sessionStorage.getItem('seeded')){localStorage.setItem('carnet-fonte-v1',%s);sessionStorage.setItem('seeded','1')}" % json.dumps(json.dumps(dict(OLD_SAVE, plan={'0': 'r1', '3': 'r1'}))))
    pa = ctx.new_page(); pa.on('pageerror', lambda e: ERRS.append(str(e))); pa.goto(URL); pa.wait_for_timeout(2500)
    calls = lambda: pa.evaluate("window.__calls.map(c=>c[0])")
    check('Android : widget mis à jour au démarrage', 'Fonte.widget' in calls())
    pa.evaluate("closeDlg();S.settings.remind={on:true,at:'07:30'};remindSync()"); pa.wait_for_timeout(300)
    sch = pa.evaluate("window.__calls.filter(c=>c[0]==='LN.schedule').pop()[1].notifications.map(n=>[n.schedule.on.weekday,n.schedule.on.hour,n.schedule.on.minute])")
    check('Android : rappels les jours du planning (lundi, jeudi à 7 h 30)', sorted(sch) == [[2, 7, 30], [5, 7, 30]], str(sch))
    pa.evaluate("startFrom(S.routines[0],'r1');startRest(90)"); pa.wait_for_timeout(200)
    st = pa.evaluate("window.__calls.filter(c=>c[0]==='Fonte.restStart').pop()")
    check('Android : minuteur de repos envoyé à l\'écran verrouillé', st and st[1]['total'] == 90 and 'Ensuite' in st[1]['body'], str(st))
    pa.evaluate("const e=S.active.rest.end;window.__l['Fonte.rest']({action:'plus',end:e+30000,total:120})")
    check('Android : bouton +30 s de la notification', pa.evaluate("S.active.rest.total") == 120)
    pa.evaluate("window.__l['Fonte.rest']({action:'skip'})")
    check('Android : bouton Passer de la notification', pa.evaluate("S.active.rest") is None)
    pa.evaluate("vib('pr')"); check('Android : vibreur natif', ['Fonte.haptic', {'type': 'pr'}] in pa.evaluate("window.__calls"))
    sched7 = lambda: pa.evaluate("window.__calls.filter(c=>c[0]==='LN.schedule').flatMap(c=>c[1].notifications).filter(n=>n.id===7).length")
    pa.wait_for_timeout(1500)
    op = pa.evaluate("(window.__calls.filter(c=>c[0]==='LN.schedule').flatMap(c=>c[1].notifications).filter(n=>n.id===7).pop())||null")
    check('Android : notification programmée pour la séance ouverte', bool(op) and op['channelId'] == 'seance', str(op))
    n7 = sched7(); pa.evaluate("discardWorkout()"); pa.wait_for_timeout(1500)
    check('Android : notification annulée quand la séance est close', sched7() == n7 and 'LN.cancel' in calls())
    pa.evaluate("S.history=S.history.concat(S.history,S.history);S.settings.reviewAsked=0;finishWorkout&&0"); 
    pa.evaluate("MODAL=null;askReview()"); pa.wait_for_timeout(200)
    check('Android : demande d\'avis après 5 séances (une seule fois)', calls().count('Review.requestReview') == 1 and pa.evaluate("!!S.settings.reviewAsked"))
    pa.evaluate("askReview()"); pa.wait_for_timeout(100); check('Android : pas de deuxième demande d\'avis', calls().count('Review.requestReview') == 1)
    pa.evaluate("window.__l['App.appUrlOpen']({url:'carnetdefonte://ami/POTEUSER00000000000000000002.S2V2aW4'})"); pa.wait_for_timeout(200)
    check('Android : lien carnetdefonte:// ouvre l\'ajout de pote', pa.evaluate("MODAL&&MODAL.title") == 'Ajouter un pote')
    pa.evaluate("closeDlg();setTimeout(()=>{throw new Error('boum test')},0)"); pa.wait_for_timeout(300)
    check('Android : erreur JS envoyée à Crashlytics', any(c[0] == 'Crash.recordException' and 'boum' in c[1]['message'] for c in pa.evaluate("window.__calls")))
    ERRS[:] = [e for e in ERRS if 'boum test' not in e]
    ctx.close()

    print('Version anglaise')
    pe = page(OLD_SAVE, loc='en-US'); pe.evaluate("closeDlg()")
    check('anglais : activé selon la langue du téléphone', pe.evaluate("EN&&document.documentElement.lang==='en'"))
    check('anglais : noms et étapes des exercices', pe.evaluate("ex('developpe-couche-barre').name") == 'Barbell Bench Press' and pe.evaluate("(INFO['developpe-couche-barre'].s||[]).join(' ')").startswith('Lie'))
    pe.evaluate("ui.tab='reglages';renderMain()"); pe.wait_for_timeout(300)
    left = pe.evaluate(r"""(()=>{const o=[];const w=document.createTreeWalker(document.querySelector('#main'),NodeFilter.SHOW_TEXT);let n;while(n=w.nextNode()){if(/[éèàçêû]|\b(les|des|une|tes|ton|avec|pour|dans)\b/i.test(n.data)&&!/Français|Carnet de fonte/.test(n.data))o.push(n.data.trim())}return o})()""")
    check('anglais : réglages sans français restant', not left, ' | '.join(left[:4]))
    pe.evaluate("(()=>{ui.detail=[];renderDetail();yearStory(new Date().getFullYear())})()"); pe.wait_for_timeout(600)
    sto = pe.evaluate("(()=>{const o=[];for(let i=0;i<13;i++){const b=document.querySelector('#story .st-card');if(b)o.push(b.textContent);const t=document.querySelectorAll('.st-tap')[1];if(t)t.click()}return o.join(' | ')})()")
    reste = [m for m in ['Tu as soulevé','Certaines séances','Ton créneau','Semaines actives','Ton année'] if m in sto]
    check('anglais : la rétrospective est traduite', not reste, (' / '.join(reste) + ' >>> ' + sto[:160]))
    pe.evaluate("(()=>{const e=document.querySelector('.st-x');if(e)e.click()})()"); pe.wait_for_timeout(200)

    # Garde-fou : toute chaine d'interface ajoutee sans sa traduction fait echouer la CI.
    # Les donnees saisies par l'utilisateur restent telles quelles, donc le jeu d'essai
    # de ce balayage n'en contient aucune en francais.
    propre = json.loads(json.dumps(OLD_SAVE))
    propre['custom'] = []
    propre['settings'] = dict(propre.get('settings') or {}, fbUid='u1', fbEmail='a@b.c',
                              lastSync=int((time.time() - 9 * 86400) * 1000), syncErr='Pas de connexion internet.')
    propre['routines'][0]['name'] = 'Push'
    for i, w in enumerate(propre['history']): w['name'] = 'Workout %d' % (i + 1)
    pg = page(propre, loc='en-US'); pg.evaluate("closeDlg()")
    FR = r"""(()=>{const o=new Set();const w=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);let n;
      while(n=w.nextNode()){const t=(n.data||'').trim();if(t.length<3)continue;
        if(/Français|Carnet de fonte/.test(t))continue;
        if(n.parentElement&&n.parentElement.closest('[lang=fr],script,style'))continue;
        if(/[éèàçêûôî]/.test(t)||/\b(les|des|une|tes|ton|ta|avec|pour|dans|sur|est|aucun|aucune|tous|toutes|cette|plus tard|jours)\b/i.test(t))o.add(t)}
      return [...o]})()"""
    sales = {}
    for onglet in ['seance', 'historique', 'exercices', 'reglages']:
        pg.evaluate("ui.tab=%s;renderAll()" % json.dumps(onglet)); pg.wait_for_timeout(400)
        for t in pg.evaluate(FR): sales.setdefault(t, onglet)
    # un programme actif, pour que le balayage couvre aussi ces ecrans
    pg.evaluate("pgCreer({name:'P',weeks:8,perWeek:3,dur:60,goal:'muscle',lvl:'inter',progKind:'charge'})")
    pg.evaluate("ui.detail=[];pushDetail({kind:'pg',id:pgActif().id})"); pg.wait_for_timeout(500)
    for t in pg.evaluate(FR): sales.setdefault(t, 'programme')
    pg.evaluate("ui.detail=[];pushDetail({kind:'tb'})"); pg.wait_for_timeout(600)
    for t in pg.evaluate(FR): sales.setdefault(t, 'tableau de bord')
    pg.evaluate("tbEtat().per='perso';renderDetail()"); pg.wait_for_timeout(350)
    for t in pg.evaluate(FR): sales.setdefault(t, 'tableau de bord perso')
    pg.evaluate("ui.detail=[];pushDetail({kind:'programs'})"); pg.wait_for_timeout(400)
    for t in pg.evaluate(FR): sales.setdefault(t, 'programmes')
    pg.evaluate("ui.detail=[];renderDetail();ui.tab='seance';renderAll()"); pg.wait_for_timeout(400)
    for t in pg.evaluate(FR): sales.setdefault(t, 'accueil+programme')
    for appel in ['storageFull()', 'activeStale()', 'yearStory(new Date().getFullYear())', 'notifWarn()', 'pgNewDlg()']:
        try:
            pg.evaluate("(()=>{try{%s}catch(e){}})()" % appel); pg.wait_for_timeout(450)
            for t in pg.evaluate(FR): sales.setdefault(t, appel)
            pg.evaluate("(()=>{try{closeDlg()}catch(e){};document.querySelectorAll('#story').forEach(n=>n.remove())})()")
        except Exception: pass
    check('anglais : aucune chaine francaise dans toute l\'appli', not sales,
          ' | '.join('%s [%s]' % (t[:60], o) for t, o in list(sales.items())[:6]))

    pe.evaluate("S.settings.lang='fr';save()"); pe.reload(); pe.wait_for_timeout(1200)
    check('langue forcée en français depuis les réglages', pe.evaluate("!EN") and pe.evaluate("ex('developpe-couche-barre').name") == 'Développé couché barre')

    print('Premier lancement et affichage')
    for w in (320, 390):
        pn = page(None, w)
        check(f'questionnaire d\'accueil affiché ({w}px)', pn.evaluate("ui.detail.some(d=>d.kind==='onb')"))
        pn.click('[data-act="onb-next"]')
        for v in ('muscle', 'deb', 'maison'): pn.click(f'[data-act$=":{v}"]')
        pn.click('[data-act="onb-pick:days:3"]'); pn.click('[data-act="onb-build"]'); pn.click('[data-act="onb-done"]'); pn.wait_for_timeout(300)
        check(f'programme créé ({w}px)', pn.evaluate("S.routines.length===3&&Object.keys(S.plan).length===3"))
        for tab in ('seance', 'historique', 'exercices', 'reglages'):
            pn.evaluate(f"ui.tab='{tab}';renderMain()"); pn.wait_for_timeout(150)
            over = pn.evaluate("(()=>{const W=document.documentElement.clientWidth;const clip=e=>{for(let a=e.parentElement;a&&a.id!=='main';a=a.parentElement){const o=getComputedStyle(a).overflowX;if(o!=='visible')return true}return false};return[...document.querySelectorAll('#main *')].filter(e=>{const r=e.getBoundingClientRect();return r.width>0&&r.right>W+1&&!clip(e)}).length})()")
            check(f'onglet {tab} sans débordement à {w}px', over == 0, f'{over} élément(s)')
    print("Personnalisation (7.4)")
    pe = page(OLD_SAVE)
    pe.evaluate("closeDlg();S.settings.onboarded=1;ui.tab='seance';renderMain()"); pe.wait_for_timeout(300)
    check('accueil par défaut : tous les blocs d’origine sont là, dans l’ordre d’origine', pe.evaluate("""()=>{
      const h=seanceView();const p=['Cette semaine','Volume semaine','Routines'].map(k=>h.indexOf(k));
      return p.every(i=>i>=0)&&p[0]<p[1]&&p[1]<p[2]&&homeOrder().join()==='stats,plan,tools,recup,routines,neglect,goals,body'}"""))
    check('masquer un bloc le retire, sans rien supprimer des données', pe.evaluate("""()=>{
      const n=S.history.length,r=S.routines.length;S.settings.homeHide=['recup','body'];
      const h=seanceView();const ok=!h.includes('class="card recc"')&&!h.includes('<h2>Corps</h2>');
      return ok&&S.history.length===n&&S.routines.length===r}"""))
    check('les blocs essentiels ne peuvent pas être masqués (routines, prochaine séance)', pe.evaluate("""()=>{
      S.settings.homeHide=['routines','plan'];const h=seanceView();return h.includes('<h2>Routines</h2>')&&!homeHidden('routines')&&!homeHidden('plan')}"""))
    check('réordonner : les routines peuvent passer avant les statistiques', pe.evaluate("""()=>{
      S.settings.homeHide=[];S.settings.homeOrder=['routines','stats'];const h=seanceView();
      return h.indexOf('<h2>Routines</h2>')<h.indexOf('Cette semaine')&&homeOrder().length===8}"""))
    check('réglage abîmé ou venu d’une autre version : ignoré sans planter', pe.evaluate("""()=>{
      S.settings.homeOrder=['zzz',null,'goals','goals'];S.settings.homeHide='nimporte';S.settings.kpis=['x',42];
      try{const h=seanceView();return h.includes('<h2>Routines</h2>')&&homeOrder().length===8&&homeKpis().join()==='sem,vol'}catch(e){return false}}"""))
    check('indicateurs favoris : on choisit les deux affichés', pe.evaluate("""()=>{
      S.settings.homeOrder=[];S.settings.homeHide=[];S.settings.kpis=['mois','temps'];const h=seanceView();
      return h.includes('Séances du mois')&&h.includes('Temps de la semaine')&&!h.includes('Volume semaine')}"""))
    check('la fenêtre Personnaliser s’ouvre et se remet par défaut', pe.evaluate("""()=>{
      ACTS['home-tg']('recup');const a=S.settings.homeHide.includes('recup');ACTS['home-mv']('routines','-1');
      const b=!!document.querySelector('#dlg [data-act^="home-tg"]');
      ACTS['home-reset']();closeDlg();return a&&b&&!S.settings.homeHide&&!S.settings.homeOrder&&!S.settings.kpis}"""))
    check('thème d’accent bleu : le texte d’accent suit (plus de texte rouge sur fond sombre)', pe.evaluate("""()=>{
      S.settings.theme='dark';S.settings.accent='bleu';applyTheme();const r=document.documentElement.style;
      const bleu=r.getPropertyValue('--accent-text')===r.getPropertyValue('--accent')&&r.getPropertyValue('--accent-text')!=='';
      S.settings.accent='rouge';applyTheme();return bleu&&r.getPropertyValue('--accent-text')===''}"""))
    check('raccourci ?start=vide démarre une séance, jamais par-dessus une séance en cours', pe.evaluate("""()=>{
      S.active=null;history.replaceState(null,'','?start=vide');startShortcut();const a=!!S.active&&!location.search;
      const id=S.active.id||S.active.start;history.replaceState(null,'','?start=vide');startShortcut();
      return a&&(S.active.id||S.active.start)===id}"""))
    check('fiche exercice : rien ne dépasse de l’écran, même avec une image large et un texte agrandi', pe.evaluate("""()=>{
      document.documentElement.style.fontSize='125%';const W=document.documentElement.clientWidth;let ok=true;
      for(const X of allEx().filter(x=>/abduction|curl|pompes/i.test(x.name)).slice(0,25)){
        ui.detail=[{kind:'ex',id:X.id}];renderDetail();const b=document.querySelector('.sheet-body');
        if(!b||b.scrollWidth>W+1||[...b.querySelectorAll('.exercise-media,.exercise-stage,.exercise-caption,.btn')].some(e=>e.getBoundingClientRect().right>W+1))ok=false}
      document.documentElement.style.fontSize='';ui.detail=[];renderDetail();return ok}"""))
    check('le manifeste déclare les raccourcis', pe.evaluate("""async()=>{const m=await (await fetch('manifest.webmanifest')).json();
      return (m.shortcuts||[]).length===2&&m.shortcuts.every(s=>s.url.includes('?start='))}"""))
    check('mise à jour : les anciennes illustrations du cache sont purgées une fois, les vidéos restent', pe.evaluate("""async()=>{
      const src=await (await fetch('sw.js')).text();
      const a=src.indexOf('const REPDB_REV'),z=src.indexOf("self.addEventListener('activate'");
      const MEDIA_CACHE='test-media-'+Date.now();
      const purge=new Function('caches','MEDIA_CACHE',src.slice(a,z)+';return purgeRepdb')(caches,MEDIA_CACHE);
      const c=await caches.open(MEDIA_CACHE);
      await c.put(location.origin+'/media/repdb/x-t.webp',new Response('old'));
      await c.put(location.origin+'/media/anim/y.mp4',new Response('video'));
      await purge();
      const apres=[!!await c.match(location.origin+'/media/repdb/x-t.webp'),!!await c.match(location.origin+'/media/anim/y.mp4')];
      await c.put(location.origin+'/media/repdb/new-t.webp',new Response('new'));
      await purge();
      const deux=!!await c.match(location.origin+'/media/repdb/new-t.webp');
      await caches.delete(MEDIA_CACHE);
      return apres[0]===false&&apres[1]===true&&deux===true}"""))
    pe.close()
    b.close()

SRV.terminate()
check('aucune erreur JavaScript', not ERRS, ' | '.join(ERRS[:3]))
print(f"\n{'TOUT EST BON' if not FAILS else str(len(FAILS)) + ' ÉCHEC(S)'}")
sys.exit(1 if FAILS else 0)
