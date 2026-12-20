# 7.4 — personnalisation

## Ajouté
- **Accueil personnalisable** (Réglages → Accueil → Personnaliser) : ordre des blocs, blocs masquables
  (statistiques, échauffement/générateur, récupération, muscles à ne pas oublier, objectifs, corps et
  mesures), bouton « Tout remettre par défaut ». Les blocs essentiels (prochaine séance, routines) ne
  se masquent pas. Par défaut, l'accueil est identique à celui d'avant : rien n'est caché.
- **Deux indicateurs au choix** : séances de la semaine, volume, séances du mois, temps de la semaine.
- **Raccourcis** du manifeste PWA (`?start=vide`, `?start=derniere`) : démarrent une séance, jamais par-dessus
  une séance en cours.

## Corrigé
- Avec un thème d'accent (bleu, etc.), le texte d'accent restait rouge : régression de la 7.1
  (`--accent-text`). Il suit maintenant l'accent choisi.

## Déjà présent, donc non refait
Thèmes d'accent, salles et matériel, durée de repos par exercice, notifications, widgets, favoris.

## Limites connues
- Les réglages sont propres à chaque appareil : ils voyagent avec les sauvegardes, exports et restaurations,
  mais ne se synchronisent pas en direct entre deux appareils (il faudrait des règles de fusion dédiées).
- Pas de « collections d'exercices » : non fait dans cette version.
- Pas de raccourcis natifs Android/iOS (App Shortcuts) : seulement ceux de la PWA.

Tests : 243 contrôles (+10). Données, médias et hors-ligne inchangés.
