# Revue de Carnet de fonte 6.7

La branche `dev/6.7-final` part de `main` au commit `eca5f03`, qui inclut les corrections 6.5 et 6.6. Le commit de développement 6.7 est appliqué sur cette base.

- L’accueil affiche la séance en cours ou la prochaine routine planifiée, les statistiques hebdomadaires et les accès au planning, au générateur et à l’échauffement.
- L’annuaire affiche le total du catalogue, propose de réinitialiser ensemble la recherche et les filtres et mémorise le texte normalisé des exercices pendant la session. Les fiches gardent leur lecteur et leur crédit de source.
- Le mode express affiche uniquement la série à faire, avec sa validation et un retour à la séance complète en bas de l’écran.
- Le remplacement et la régénération du générateur reprennent les équipements exacts de la salle capturés lorsqu’on affiche le résultat. Un remplacement reste dans le même groupe musculaire et le même type de série. Si aucun candidat ne convient, le mouvement reste en place.
- Le cache hors ligne inclut les polices et la traduction anglaise. Les clips courts du catalogue sont enregistrés à leur première consultation et le service worker répond ensuite aux demandes partielles du lecteur. Le téléchargement de médias existant permet de préparer une séance hors ligne. Cette préparation nécessite une connexion préalable.

## Couverture des médias

2 016 entrées et 845 animations existantes. Les sources examinées comprennent [Open Exercise Illustrations](https://github.com/hitmanrepo/open-exercise-illustrations), qui fournit des poses fixes dont certaines limites sont documentées, et [RepDB](https://github.com/RepDB/exercise-dataset), dont les animations sont associées à l’offre Standard. [OpenGym3D](https://github.com/AssiamahS/opengym3d) est une piste pour une revue clip par clip. L’intégration d’un clip supplémentaire nécessite une correspondance exacte avec l’exercice, une vérification du mouvement et une licence de redistribution traçable jusqu’au fichier. Cette passe conserve les illustrations et les crédits existants.

## Vérification

Exécuter `python tests/run_tests.py` pour la suite Playwright, avec le SDK Firebase simulé. Le scénario PWA active le service worker, demande les premiers octets d’une vidéo puis recharge l’application hors ligne. Voir [les tests Firestore locaux](tests/README.md) pour le contrôle des règles sur émulateur.

Les captures avant/après utilisent la 6.6 intégrée comme référence, avec un planning et un historique fictifs. L’authentification réelle et les appareils iOS et Android physiques demandent encore une vérification avant diffusion.
