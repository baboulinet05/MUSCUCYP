#!/usr/bin/env python3
"""Génère les visuels de la fiche Play Store : 8 captures (1080 × 1920) et la bannière (1024 × 500).
Lancement : python3 store/make_store.py   → fichiers dans store/out/"""
import json, os, random, socket, subprocess, sys, time, pathlib, base64
from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parent.parent
LANG = os.environ.get('LANG_STORE', 'fr')
OUT = ROOT / 'store' / ('out' if LANG == 'fr' else 'out-' + LANG); OUT.mkdir(parents=True, exist_ok=True)
s = socket.socket(); s.bind(('127.0.0.1', 0)); PORT = s.getsockname()[1]; s.close()
SRV = subprocess.Popen([sys.executable, '-m', 'http.server', str(PORT), '-b', '127.0.0.1', '-d', str(ROOT)], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(1)
URL = f'http://127.0.0.1:{PORT}/'

# ---------- un historique de démonstration réaliste (3 mois, PPL) ----------
random.seed(4)
NOW = int(time.time() * 1000); D = 864e5
PUSH = [('developpe-couche-barre', 70, 2.5, 4, 8), ('developpe-incline-halteres', 24, 2, 3, 10), ('elevations-laterales-halteres', 9, 1, 3, 12), ('extension-triceps-corde', 22, 2.5, 3, 12)]
PULL = [('tractions-pronation', 0, 0, 4, 8), ('rowing-barre-buste-penche', 60, 2.5, 4, 8), ('face-pull', 20, 2.5, 3, 15), ('curl-barre-droite', 30, 2.5, 3, 10)]
LEGS = [('squat-barre-haute', 90, 2.5, 4, 6), ('souleve-de-terre-roumain-barre', 80, 2.5, 3, 8), ('presse-a-cuisses', 140, 5, 3, 10), ('mollets-debout-machine', 60, 5, 4, 12)]
hist = []; k = 0
for wk in range(12, -1, -1):
    for di, (nm, L) in enumerate([('Push', PUSH), ('Pull', PULL), ('Jambes', LEGS)]):
        day = NOW - (wk * 7 + (6 - di * 2)) * D
        if day > NOW - 0.5 * D: continue
        st = int(day - 18 * 36e5 + random.randint(0, 3) * 36e5)
        exs = []
        for (i, a0, inc, n, r) in L:
            a = a0 + inc * (12 - wk) // 2 * 1
            exs.append({'exId': i, 'sets': [{'t': 'n', 'a': a, 'b': r + random.choice([0, 0, 1, -1]), 'done': True} for _ in range(n)]})
        k += 1; hist.append({'id': f'd{k}', 'name': nm, 'start': st, 'end': st + int((55 + random.randint(0, 20)) * 6e4), 'exercises': exs, 'prs': []})
hist.sort(key=lambda w: -w['start'])
for w_, ago in ((hist[0], 7), (hist[1], 30)):  # deux séances récentes pour la carte de récupération
    dur = w_['end'] - w_['start']; w_['end'] = int(NOW - ago * 36e5); w_['start'] = w_['end'] - dur
R = lambda rid, nm, L: {'id': rid, 'name': nm, 'exercises': [{'exId': i, 'rest': 120, 'sets': [{'t': 'n', 'a': '', 'b': str(r)} for _ in range(n)]} for (i, a, inc, n, r) in L]}
dow = (time.localtime().tm_wday) % 7
MON = NOW - ((time.localtime().tm_wday) * D) - (NOW % D) + 0
PROG = {'id': 'pg1', 'name': 'Prise de masse · 8 semaines', 'weeks': 8, 'days': [0, 2, 4], 'routineIds': ['r1', 'r2', 'r3'], 'start': int(NOW - (time.localtime().tm_wday + 14) * D - (NOW % D)),
        'deload': [4, 8], 'prog': {'kind': 'charge', 'step': 2.5}, 'status': 'actif', 'done': {f'{s_}:{j}': NOW - 20 * D for s_ in (1, 2, 3) for j in (0, 2, 4)}, 'moved': {}, 'updated': NOW,
        'profile': {'goal': 'muscle', 'lvl': 'int', 'dur': 60, 'gymId': ''}}
STATE = {'v': 1, 'settings': {'theme': 'dark', 'onboarded': 1, 'lastReport': time.strftime('%Y-%m'), 'lastExport': NOW, 'suggest': True, 'repLo': 6, 'repHi': 10, 'weekGoal': 3, 'lbFb': True, 'lbName': 'Alex', 'fbUid': 'demo', 'badges': None},
         'history': hist, 'routines': [R('r1', 'Push', PUSH), R('r2', 'Pull', PULL), R('r3', 'Jambes', LEGS)],
         'plan': {str((dow) % 7): 'r1', str((dow + 2) % 7): 'r2', str((dow + 4) % 7): 'r3'},
         'custom': [], 'body': [{'id': f'b{i}', 't': NOW - i * 7 * D, 'kg': round(82 - i * 0.3, 1)} for i in range(12)],
         'fav': ['developpe-couche-barre', 'squat-barre-haute'], 'goals': {'developpe-couche-barre': {'v': 100}},
         'programs': [PROG], 'friends': [{'id': 'Kevin', 'name': 'Kevin'}, {'id': 'Sarah', 'name': 'Sarah'}, {'id': 'Tom', 'name': 'Tom'}]}

def shots():
    raw = {}
    with sync_playwright() as p:
        b = p.chromium.launch()
        ctx = b.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=3, service_workers='block', locale='fr-FR' if LANG == 'fr' else 'en-US')
        ctx.add_init_script("if(!sessionStorage.getItem('s')){localStorage.setItem('carnet-fonte-v1',%s);sessionStorage.setItem('s','1')}" % json.dumps(json.dumps(STATE)))
        pg = ctx.new_page(); pg.goto(URL); pg.wait_for_timeout(1500); pg.evaluate("closeDlg();S.badges=badgeDefs().filter(b=>b.ok).map(b=>b.id);save()")
        def snap(name, js, wait=1200):
            pg.evaluate('closeDlg()'); pg.evaluate(js); pg.wait_for_timeout(wait); pg.evaluate('closeDlg()'); pg.wait_for_timeout(200); raw[name] = pg.screenshot()
        snap('accueil', "ui.detail=[];renderDetail();ui.tab='seance';renderMain();document.querySelector('#main').scrollTop=0")
        snap('seance', "startFrom(S.routines[0],'r1');const E=S.active.exercises[0];E.sets[0].a='87,5';E.sets[0].b='8';E.sets[0].done=true;E.sets[1].a='87,5';E.sets[1].b='7';E.sets[1].done=true;ui.editorOpen=true;renderAll()", 1500)
        pg.evaluate("S.active=null;ui.editorOpen=false;renderAll()")
        pg.evaluate("S.active=null;ui.editorOpen=false;renderAll()")
        snap('programmes', "ui.detail=[];ui.tab='seance';renderMain();pushDetail({kind:'pg',id:'pg1'});setTimeout(()=>{const e=document.querySelector('.pg-sem');if(e)e.scrollIntoView({block:'start'})},300)", 1800)
        snap('progression', "ui.detail=[];pushDetail({kind:'tb'})", 2500)
        snap('exercices', "ui.detail=[];renderDetail();ui.tab='exercices';ui.xMuscle='Pectoraux';renderMain()", 2500)
        snap('fiche', "ui.detail=[{kind:'ex',id:'tirage-archer-vers-le-haut'}];renderDetail()", 1800)
        snap('carte', "ui.detail=[];pushDetail({kind:'rec'})", 1500)
        snap('amis', """ui.detail=[];for(let i=0;i<3;i++){const w=clone(S.history[i]);w.id='x'+i;w.start=Date.now()-(i+1)*36e5;w.end=w.start+36e5;S.history.unshift(w)}const me=lbProfile();const mk=(n,s,v,st,t,bst)=>({p:{app:'carnet-fonte-profil',name:n,week:me.week,updated:Date.now(),w:{n:s,vol:v,kcal:0},m:{n:s*4,vol:v*4},streak:st,total:t,best:bst}});
          lbFriends={Kevin:mk('Kevin',4,14200,9,96,{'Développé couché':105,'Squat':140}),Sarah:mk('Sarah',3,9100,15,140,{'Squat':95}),Tom:mk('Tom',2,7400,3,41,{'Développé couché':90})};
          pushDetail({kind:'lb'})""")
        b.close()
    return raw

ORDRE = ['accueil', 'seance', 'programmes', 'progression', 'exercices', 'fiche', 'carte', 'amis']
TXT = {'fr': {
    'accueil': ('Chaque série compte.', 'Ton carnet de muscu, séance après séance'),
    'seance': ('Charges, reps, repos', 'Records et minuteur à chaque série'),
    'programmes': ('Programmes multi‑semaines', 'Planning, progression et semaines allégées'),
    'progression': ('Ta progression en courbes', "Compare tes périodes d'un coup d'œil"),
    'exercices': ('Plus de 2 000 exercices', 'Recherche et filtres par muscle et matériel'),
    'fiche': ('Chaque mouvement expliqué', 'Animation et étapes en français'),
    'carte': ('Ta carte de récupération', 'Vois les muscles prêts à retravailler'),
    'amis': ('Défie tes amis', 'Classement de la semaine entre potes')},
 'en': {
    'accueil': ('Every set counts.', 'Your workout log, session after session'),
    'seance': ('Weights, reps, rest', 'Records and rest timer on every set'),
    'programmes': ('Multi-week programs', 'Schedule, progression and lighter weeks'),
    'progression': ('Your progress in charts', 'Compare periods at a glance'),
    'exercices': ('Over 2,000 exercises', 'Search and filter by muscle and equipment'),
    'fiche': ('Every move explained', 'Animation and step-by-step tips'),
    'carte': ('Your recovery map', 'See which muscles are ready again'),
    'amis': ('Challenge your friends', 'Weekly leaderboard with your crew')}}[LANG if LANG in ('fr', 'en') else 'fr']
BAN = ('Chaque série compte.', 'Programmes multi-semaines et progression', 'Gratuite, sans publicité ni abonnement') if LANG == 'fr' else ('Every set counts.', 'Multi-week programs and progress tracking', 'Free, no ads, no subscription')
LOGO = (ROOT / 'media' / 'logo.svg').read_text()

def faces():
    b64 = lambda n: base64.b64encode((ROOT / 'media' / 'fonts' / n).read_bytes()).decode()
    f = lambda n, w, fam: f"@font-face{{font-family:'{fam}';font-weight:{w};src:url(data:font/woff;base64,{b64(n)}) format('woff')}}"
    return '<style>' + f('barlow-condensed-ExtraBold.woff', 800, 'BC') + f('figtree.woff', '400 700', 'FT') + '</style>'

def compose(raw):
    with sync_playwright() as p:
        b = p.chromium.launch()
        pg = b.new_page(viewport={'width': 1080, 'height': 1920})
        for i, k in enumerate(ORDRE, 1):
            t, sub = TXT[k]; img = base64.b64encode(raw[k]).decode()
            logo = f'<div class="lg">{LOGO}</div>' if k == 'accueil' else ''
            top = 250 if k == 'accueil' else 140; ph = 640 if k == 'accueil' else 560
            pg.set_content(f"""<html><head>{faces()}<style>body{{margin:0;width:1080px;height:1920px;overflow:hidden;background:#0E1012;font-family:FT,sans-serif;color:#ECEEF0;position:relative}}
            body:before{{content:'';position:absolute;inset:0;background:radial-gradient(90% 45% at 50% 0%,rgba(255,100,85,.16) 0%,rgba(14,16,18,0) 70%)}}
            .cap{{position:absolute;left:70px;right:70px;top:{top}px;text-align:center}}h1{{font:800 124px/0.98 BC,sans-serif;text-transform:uppercase;margin:0}}
            p{{font-size:40px;color:#A9B1BA;margin:24px 0 0}}.lg svg{{width:130px;height:130px;position:absolute;left:50%;top:-150px;transform:translateX(-50%)}}
            .ph{{position:absolute;left:50%;top:{ph}px;transform:translateX(-50%);width:700px;height:1516px;border-radius:76px;background:#000;padding:18px;box-sizing:border-box;box-shadow:0 40px 120px rgba(0,0,0,.65),0 0 0 3px #3a4048}}
            .ph img{{width:100%;height:100%;object-fit:cover;object-position:top;border-radius:60px;display:block}}</style></head>
            <body><div class="cap">{logo}<h1>{t}</h1><p>{sub}</p></div><div class="ph"><img src="data:image/png;base64,{img}"></div></body></html>""")
            pg.wait_for_timeout(700); pg.screenshot(path=str(OUT / f'capture-{i}-{k}.png'))
        pg.set_viewport_size({'width': 1024, 'height': 500})
        ex = base64.b64encode(raw['seance']).decode(); pr = base64.b64encode(raw['progression']).decode()
        pg.set_content(f"""<html><head>{faces()}<style>body{{margin:0;width:1024px;height:500px;overflow:hidden;background:#0E1012;color:#ECEEF0;font-family:FT,sans-serif;position:relative}}
        body:before{{content:'';position:absolute;inset:0;background:radial-gradient(70% 110% at 20% 40%,rgba(255,100,85,.17) 0%,rgba(14,16,18,0) 70%)}}
        .l{{position:absolute;left:56px;top:62px;width:540px}}.l svg{{width:84px;height:84px;display:block}}h1{{font:800 92px/0.95 BC,sans-serif;text-transform:uppercase;margin:18px 0 0;color:#fff}}
        .s{{font-size:27px;color:#C9CFD6;margin:16px 0 0;line-height:1.25}}.f{{position:absolute;left:56px;bottom:40px;font-size:23px;color:#FF6455;font-weight:600}}
        .a,.c{{position:absolute;overflow:hidden;border-radius:28px;background:#000;box-shadow:0 20px 60px rgba(0,0,0,.6),0 0 0 2px #3a4048}}.a img,.c img{{width:100%;display:block}}
        .a{{left:612px;top:50px;width:215px;height:470px}}.c{{left:806px;top:130px;width:215px;height:470px}}</style></head>
        <body><div class="l">{LOGO}<h1>Carnet de fonte</h1><div class="s">{BAN[0]}<br>{BAN[1]}</div></div><div class="f">{BAN[2]}</div>
        <div class="a"><img src="data:image/png;base64,{ex}"></div><div class="c"><img src="data:image/png;base64,{pr}"></div></body></html>""")
        pg.wait_for_timeout(700); pg.screenshot(path=str(OUT / 'banniere-1024x500.png'))
        b.close()

try:
    compose(shots())
finally:
    SRV.terminate()
print('Visuels générés dans', OUT)
