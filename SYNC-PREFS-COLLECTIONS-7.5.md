# 7.5 — réglages synchronisés, collections, restauration complète

## 1. Préférences d'affichage synchronisées
Clés : `homeOrder`, `homeHide`, `kpis`, `theme`, `rest`. La plus récemment modifiée (`prefsAt`) l'emporte,
valeur par valeur validée (types, tailles). Un appareil ancien (sans `prefsAt`) n'écrase rien. « Tout remettre
par défaut » se propage. Les autres réglages (compte, notifications, salles…) restent propres à chaque appareil.

## 2. Collections d'exercices
`S.collections = [{id, name, ids[], updated}]`. Fiche exercice → bouton « Collections » ; puce dans le catalogue
(renommer / supprimer). Fusion par identifiant (la plus récente l'emporte), trace de suppression
`collections/<id>`, validation dans `checkedBackup`, fusion à l'import.

## 3. Restauration cohérente
`pgRestaurer` recrée sous un nouvel identifiant les programmes, **routines** et collections supprimés depuis
la sauvegarde, met à jour les références (planning, routines d'un programme) et conserve les traces de suppression.

Tests : 252 contrôles (+9). Données, médias et hors-ligne inchangés.
