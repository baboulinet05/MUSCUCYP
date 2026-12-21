# Carnet de fonte

Application de musculation personnelle (PWA pour iPhone) : séances, séries et répétitions, annuaire de plus de 1 300 exercices illustrés avec descriptions (dont machines Technogym et mobilité), routines, minuteur de repos, records et progression.

Ouvrir sur iPhone dans Safari, puis Partager → Sur l'écran d'accueil.

Photos d'exercices : [Free Exercise DB](https://github.com/yuhonas/free-exercise-db) (domaine public).
Exercices supplémentaires : noms et étapes adaptés en français depuis [exercises-dataset](https://github.com/hasaneyldrm/exercises-dataset) (MIT).
Illustrations d'exercices : Exercise data by RepDB ([repdb.co](https://repdb.co)).
- Illustrations : [Open Exercise Illustrations](https://github.com/hitmanrepo/open-exercise-illustrations) (CC0)
- Animations d'exercices : [Open Exercise Figures](https://github.com/AbanoubAmir/open-exercise-figures) (CC0 1.0, domaine public — attribution non exigée, mentionnée par courtoisie)
QR codes : [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator) (licence MIT, Kazuhiko Arase).
Les données d'entraînement restent sur le téléphone (Réglages → Exporter pour les sauvegarder).

© 2026 baboulinet — tous droits réservés. Voir [LICENSE](LICENSE).

## Organisation du code
- `index.html` : la page ; `css/app.css` : les styles ; `js/data.js` : l'annuaire d'exercices ; `js/base.js`, `ui.js`, `cloud.js`, `bilans.js`, `programmes.js` et `app.js` : l’appli, découpée par thème et chargée dans cet ordre.
- `tests/run_tests.py` : tests automatiques (lancés par GitHub à chaque envoi, onglet Actions).
- `tools/version.py 3.1` : change le numéro de version partout.
- `store/make_store.py` : visuels de la fiche Play Store ; `mobile/` : versions Android et iPhone (voir `mobile/IPHONE.md`).
