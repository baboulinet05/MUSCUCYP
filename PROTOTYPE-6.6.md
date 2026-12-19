# Prototype Carnet de fonte 6.6

La branche part de `main` au commit `c2195ea`. La PR 6.5 suit son propre cycle de revue.

## Catalogue

Le catalogue chargé contient 2 016 exercices. Les 845 animations Open Exercise Figures et leurs 845 aperçus sont présents. Les MP4 représentent 7,46 Mo au total. Parmi les 1 171 exercices sans animation, l’affichage privilégie Free Exercise DB pour 802 fiches, RepDB pour 259, Open Exercise Illustrations pour 75, puis un schéma musculaire ou le texte pour 35. Tous les fichiers d’illustration référencés sont présents. Les sources et licences figurent dans [le README](README.md) et les légendes.

Les dix captures de référence couvrent Flexion latérale 45°, Étirement à quatre pattes, Tirage vertical alterné, Cercles de cheville, Pompes archer, Étirement assisté des ischios, Extension triceps assistée, Dos forth marche, Extension lombaire sur Swiss ball et Saut arrière. Elles correspondent, dans cet ordre, aux fichiers numérotés de 01 à 10. Les médias existants gardent leur cadrage interne. Le lecteur impose un cadre carré et conserve l’image entière, y compris pour les mouvements amples.

## Parcours à essayer

- **Exercices** → ouvrir une fiche animée. Démarrer, mettre en pause et activer **Ralenti ½×**. Tab permet d’atteindre le contrôle de vitesse et son état est annoncé. Une vidéo en erreur laisse place au média fixe disponible.
- **Séance** → démarrer ou reprendre une séance qui contient des exercices, puis activer **Mode séance express**. La carte montre l’exercice suivant et le bouton de validation est sous le pouce. La séance complète reste accessible en un geste.
- **Générer** → **Gérer mes salles** pour enregistrer plusieurs lieux et cocher leur équipement exact. Sélectionner une salle dans le générateur. **Matériel manuel** utilise les cases du générateur. Les salles suivent les réglages locaux de l’application.

La vérification initiale porte sur Chromium et les API natives simulées. Prévoir des essais sur Safari iOS et Android physiques pour les commandes vidéo, la reprise de séance et la disposition avec le clavier ouvert.
