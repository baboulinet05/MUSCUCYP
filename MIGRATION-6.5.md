# Passer de Carnet de fonte 6.4 à la 6.5

Cette procédure prépare une diffusion future. Elle ne modifie aucun service. Tant que les nouvelles règles Firestore ne sont pas publiées, un appareil en 6.4 peut encore remplacer la sauvegarde commune.

## Avant la première synchronisation en 6.5

1. Sur **chaque appareil**, terminer la séance en cours ou la laisser sur son appareil d’origine. Une séance active ne passe pas dans la sauvegarde Google. Éviter les nouvelles saisies sur les autres appareils pendant le rapprochement.
2. Si les historiques divergent, passer hors ligne **avant** d’ouvrir l’ancienne version. Dans Réglages, exporter un fichier JSON par appareil. Identifier chaque copie par appareil et date, vérifier qu’elle s’ouvre et noter le nombre de séances, les dernières dates et les routines modifiées. Conserver les fichiers à l’abri des regards. Ne pas désinstaller l’application ni vider ses données.
3. Vérifier quels appareils et quels exports appartiennent au même compte. Sur un téléphone partagé, refuser la synchronisation si les données locales ne doivent pas être envoyées au compte affiché. La déconnexion conserve le carnet sur le téléphone.
4. Si un appareil ne peut pas encore être mis à jour, conserver son export et le garder hors ligne ou déconnecté de la synchro. Ne pas utiliser deux versions en écriture simultanée.

## Rapprocher les appareils

1. Choisir comme premier appareil celui qui contient le carnet le plus complet. Mettre à jour sur place, puis vérifier que les réglages indiquent la version 6.5. Pour une PWA, fermer les anciens onglets puis rouvrir l’application. Comparer les données locales à l’export avant de confirmer la connexion.
2. Vérifier l’adresse Google. La 6.5 redemande une autorisation quand elle retrouve l’ancien indicateur de connexion 6.4. **Autoriser et synchroniser** permet d’envoyer tout le carnet local vers le compte affiché. Choisir **Annuler** en cas de doute.
3. La première synchronisation lit le manifeste 6.4 sans numéro de schéma, vérifie ses fragments et rapproche les séances par identifiant. Une écriture réussie passe le manifeste au schéma 2. Vérifier la dernière sauvegarde, plusieurs dates et le contenu des routines. Si un fragment manque, conserver les exports et interrompre le rapprochement.
4. Mettre à jour les autres appareils un à un. Vérifier le compte, synchroniser puis contrôler le résultat sur le premier appareil avec **Sauvegarder maintenant**. Chercher des séances propres à chacun et les routines marquées **(conflit)**. Une modification concurrente crée une copie. Le planning garde l’identifiant d’origine. Comparer les séries et les temps de repos avant de supprimer une copie.
5. Pour un appareil dont il ne reste qu’un export, utiliser **Importer → Fusionner** en 6.5, après vérification du fichier. Ne pas choisir **Remplacer** pour réunir deux historiques. La fusion ajoute les séances absentes, y compris celles volontairement réintroduites depuis le fichier. Si une séance du même identifiant existe déjà, comparer les deux versions avant de corriger manuellement. Les anciennes suppressions sans marqueur ne sont pas déductibles. Vérifier les dates et supprimer en 6.5 les séances à écarter.
6. Si un Gist est la seule copie restante, utiliser **Importer un ancien Gist** ou **Importer vers Google** après connexion au bon compte. L’import conserve le Gist et ne vaut pas restauration des séances supprimées. Conserver les copies sources jusqu’au contrôle final.
7. Refaire une synchronisation sur chaque appareil et vérifier qu’aucune nouvelle copie n’apparaît. Exporter le résultat consolidé séparément. Pour le classement, renouveler les invitations si l’accord mutuel manque.

## Si un appareil reste en 6.4

Avec les règles proposées, une sauvegarde encore au format 6.4 accepte les lots de cette version. Après la première écriture du schéma 2, le lot 6.4 qui retirerait le schéma est refusé en entier, fragments compris. Une erreur de permission peut donc signaler un appareil à mettre à jour. Ne pas écraser le cloud, supprimer le compte ou assouplir les règles. Exporter le carnet local, mettre à jour l’appareil puis reprendre le rapprochement. En cas d’impossibilité, garder ce téléphone hors synchro et transférer son export à un appareil 6.5 de la même personne.

## Préparation côté maintenance

- Avant toute diffusion, reproduire le parcours avec deux carnets fictifs. Lancer les [tests locaux](tests/README.md), y compris le scénario de refus atomique de l’ancien lot. Vérifier Android, iOS et PWA avec une copie fictive 6.4. Tester la mise à jour sans réinstallation.
- Coordonner la disponibilité des clients avec l’activation future des règles. Les anciens clients perdent l’accès aux profils sans accord mutuel. Informer les utilisateurs avant la transition. Vérifier les quotas de lecture sur des volumes représentatifs.
- En cas d’incident, suspendre les envois et conserver les exports et les copies datées. Comparer les historiques hors ligne. Utiliser **Restaurer** uniquement pour revenir volontairement à une copie vérifiée. Une restauration permet de réintroduire des séances supprimées. Ne pas rétrograder le manifeste et ne pas réactiver les écritures 6.4 sur un compte déjà migré.
