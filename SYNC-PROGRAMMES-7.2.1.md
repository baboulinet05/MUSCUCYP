# 7.2.1 — restauration des programmes supprimés

Constat : restaurer une sauvegarde contenant un programme supprimé depuis ne tenait pas. La trace
de suppression (`programs/<id>`) connue du cloud le supprimait de nouveau au push suivant.

Correction : `pgRestaurer(d, actuelles)` recrée ce programme sous un nouvel identifiant et conserve
l'union des traces de suppression (au lieu de les remplacer par celles, plus anciennes, de la
sauvegarde). Appliqué à « Remplacer » (import) et à la restauration d'une sauvegarde.

Limite connue : même comportement pour les routines supprimées (non traité ici).
Tests : 233 contrôles (+1).
