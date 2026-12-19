# Tests de Carnet de fonte

`run_tests.py` ouvre l'appli dans un navigateur sans écran et vérifie les points sensibles :
données conservées entre versions, progression des charges, générateur, partage, sauvegardes datées,
compte Google (simulé), premier lancement et affichage sur petit écran.

- Sur GitHub, ils tournent tout seuls à chaque envoi (onglet **Actions** du dépôt).
- Sur ton PC : `pip install playwright`, `python -m playwright install chromium`, puis `python tests/run_tests.py`.

Avant chaque nouvelle version : `python tools/version.py 3.1` change le numéro partout d'un coup.

## Vérifications de la version 6.5

La [procédure de migration depuis la 6.4](../MIGRATION-6.5.md) détaille les exports à conserver, la confirmation du compte et la reprise d'un appareil resté sur l'ancien format.

La suite Playwright bloque les requêtes hors du serveur local et simule Firebase et GitHub. La variable facultative `CHROMIUM_PATH` permet de choisir un exécutable Chrome ou Chromium déjà installé. Le test de transaction simule une écriture concurrente et vérifie que la nouvelle tentative relit l'historique.

### Règles Firestore

Le test indépendant `tests/firestore.cjs` utilise le projet fictif `demo-fonte` sur `127.0.0.1:8181`. Il remplace les règles et vide les données de **ce projet dans l'émulateur**. Réserver cette instance aux tests. Les derniers contrôles rejouent un lot 6.4 après migration et relisent le manifeste et le fragment depuis le serveur local pour vérifier le refus atomique.

1. Dans une copie de travail isolée, installer les dépendances de test avec `npm install --prefix . --no-save --package-lock=false --ignore-scripts @firebase/rules-unit-testing@3.0.4 firebase@10.14.1`.
2. Lancer l'émulateur Firestore avec Java 17 dans une autre fenêtre, par exemple `java -jar cloud-firestore-emulator-v1.19.8.jar --host 127.0.0.1 --port 8181 --project_id demo-fonte`.
3. Depuis la racine du dépôt, exécuter `node tests/firestore.cjs`. Les refus attendus produisent des lignes `PERMISSION_DENIED`. Un échec de vérification donne un code de sortie non nul.

### Vérifications avant diffusion

- Conserver un export de chaque appareil. Installer la même version sur les deux appareils de test. Vérifier la réconciliation après une séance hors ligne et après une suppression confirmée.
- Restaurer une copie contenant une séance supprimée, synchroniser puis reconnecter la réplique qui porte l'ancienne suppression. Vérifier que la séance reste présente une seule fois. La supprimer à nouveau et contrôler que cette deuxième suppression se propage.
- Modifier le même programme hors ligne sur les deux répliques. Vérifier les deux variantes, dont une marquée **(conflit)**, puis synchroniser de nouveau sans créer une troisième copie.
- Essayer une connexion sur un autre compte fictif et annuler. Vérifier l'absence de sauvegarde, de copie quotidienne et de profil sur le compte cible. Recommencer puis confirmer le compte choisi.
- La version 6.5 lit les anciens manifestes. Une fois le champ `schema` passé à 2, les règles proposées refusent un ancien lot qui remplacerait le manifeste sans ce champ. Mettre à jour un appareil resté en 6.4 avant de retenter sa synchro. Une suppression antérieure à la 6.5 sans trace explicite est indiscernable d'une séance manquante.
- Les invitations existantes ne donnent aucun droit de lecture. En l'absence d'accord mutuel, utiliser **Inviter** sur la ligne de l'ami et accepter sur le second appareil. Les profils historiques publiés sur GitHub restent publics.
- Pour tester la migration, connecter Google puis choisir **Importer un ancien Gist** ou **Importer vers Google**. Vérifier le nombre de séances, confirmer, contrôler la copie locale et refaire l'import. Un identifiant déjà présent localement est conservé. Le Gist reste en lecture seule, y compris si l'import échoue. Après déconnexion de Google, la reprise des écritures GitHub demande une confirmation.
- Les tests Chromium et l'émulation des API natives ne couvrent pas les versions signées Android et iOS, les connexions réelles ou les quotas du service.
