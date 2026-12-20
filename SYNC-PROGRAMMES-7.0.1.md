# Synchronisation des programmes (7.0.1)

Correctif de la 6.9 : `S.programs` voyageait dans la sauvegarde mais n'était **jamais fusionné** entre appareils.

## Ce qui se perdait (reproduit par test avant correction)

- Un appareil sans programme, en synchronisant, réécrivait le cloud sans ceux de l'autre.
- Les programmes d'un appareil n'arrivaient jamais sur l'autre à la synchro courante.
- « Récupérer la sauvegarde Google » sur un téléphone neuf écrasait les programmes du cloud.
- « Importer → Fusionner » ignorait les programmes du fichier.
- Supprimer une routine au milieu d'un programme décalait les suivantes d'un jour.

## Règles de fusion (commutatives et répétables)

- Absent d'un côté : gardé. Supprimé (`removedItems` « programs/id ») : disparaît partout.
- Champs du programme (nom, statut, jours, routines) : le plus récent (`updated`) gagne.
- Séance cochée ou décochée : chaque action est datée (`done` / `undone`), la dernière gagne. À égalité, la séance reste cochée.
- Report : daté (`movedAt`), le dernier gagne.
- Un seul programme actif : le dernier activé. Le planning suit.
- Un champ inconnu (version future) est conservé.

## Limites connues

- Une ancienne version (≤ 7.0) qui synchronise sans connaître les programmes les retire du cloud. Le prochain appareil en 7.0.1 qui les possède les remet. Un téléphone neuf restauré **depuis un cloud déjà vidé par une ancienne version** ne peut pas les retrouver : garder les exports.
- Les décochages faits en 7.0 n'ont pas de date : une coche plus ancienne ailleurs peut revenir une fois.
- Les dates viennent de l'horloge de chaque téléphone.
- L'interface n'a pas encore de « supprimer un programme ». La fusion sait déjà le gérer.
