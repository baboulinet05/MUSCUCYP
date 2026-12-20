# Médias des exercices en 6.8

La branche part de `main` au commit `eca5f03` et reprend [les changements 6.7](https://github.com/baboulinet05/MUSCUCYP/pull/3) avant les modifications du lecteur.

Le catalogue contient 2 016 exercices. Avant et après cette passe, 845 ont une animation 3D référencée et 1 171 utilisent une illustration, un schéma ou un repère textuel. Le cadre commun conserve les proportions du média. Le mannequin gris avec muscles rouges reste celui de la source lorsqu’une animation existe. Les photos et autres illustrations gardent leurs couleurs d’origine. La lecture active le MP4 sur demande. Le service worker 6.7 le conserve après le premier chargement réussi et sert les fragments hors ligne. Le téléchargement des médias existe toujours dans les réglages.

## Licences et provenance

| Source | Statut |
|---|---|
| Open Exercise Figures | La [déclaration de portée](https://github.com/AbanoubAmir/open-exercise-figures/blob/e70493854afa3a8ceb6d049e975b81f0c9d08f8c/README.md#license) et le [texte CC0 1.0](https://github.com/AbanoubAmir/open-exercise-figures/blob/e70493854afa3a8ceb6d049e975b81f0c9d08f8c/LICENSE-CC0.txt) ont été vérifiés au commit `e704938`. La déclaration couvre les animations, figures, modèles et textes. Le code de rendu est sous [MIT-0](https://github.com/AbanoubAmir/open-exercise-figures/blob/e70493854afa3a8ceb6d049e975b81f0c9d08f8c/LICENSE-MIT-0.txt). Les commits d’import `d36579a` et `1a8ca77` rattachent les clips de Carnet de fonte à cette source, après rendu et conversion locaux. Les 845 correspondances anatomiques ne font pas l’objet d’une certification individuelle. |
| Free Exercise DB | Photos sous Unlicense selon le dépôt source. [Licence](https://github.com/yuhonas/free-exercise-db) |
| Open Exercise Illustrations | Poses fixes CC0. L’auteur signale des défauts possibles de prise, de câbles ou de machines. [Source et limites](https://github.com/hitmanrepo/open-exercise-illustrations) |
| RepDB | Illustrations existantes avec attribution. L’ensemble gratuit fournit des poses fixes. Les clips Standard et leurs aperçus commerciaux n’ont pas été intégrés. [Conditions de RepDB](https://github.com/RepDB/exercise-dataset) |
| CrossFitOS | Piste CC BY-SA 4.0 avec attribution détaillée. Le canal documenté utilise des liens temporaires et des conditions d’usage. Aucun fichier autonome n’a été validé pour ce lot. [Documentation](https://crossfitos.com/developers) |
| OpenGym3D | Piste de rig et de pipeline Blender. Vérifier la provenance du mouvement, du maillage et des accessoires pour chaque export. La licence du code ne suffit pas à documenter tous les éléments d’une scène. [Dépôt](https://github.com/AssiamahS/opengym3d) |

## Lot de validation

Les exercices courants ci-dessous gardent leur illustration le temps de valider un clip exact. Le contrôle porte sur l’enchaînement complet, à vitesse normale puis au ralenti, avec deux angles pour les nouveaux rendus. Consigner le nom du relecteur, la date, la variante, le fichier examiné et son empreinte avec les sources et licences individuelles des composants.

| Exercice | Vérifications propres au mouvement | État 6.8 |
|---|---|---|
| Développé couché barre | Banc horizontal, barre tenue à deux mains, descente vers la poitrine et retour contrôlé, appuis stables | Illustration |
| Squat barre haute | Barre haute sur le dos, appuis au sol, flexion puis extension des hanches et des genoux | Illustration |
| Tractions pronation | Mains en pronation, départ suspendu, traction verticale et descente | Illustration |
| Rowing haltère unilatéral | Un haltère, appui cohérent, tirage et retour du même côté | Illustration |
| Squat goblet haltère | Haltère tenu devant la poitrine, flexion et remontée avec appuis stables | Illustration |
| Curl haltères simultané | Deux haltères levés simultanément sans transformer la variante en curl alterné | Illustration |

Les captures contiennent aussi trois poses temporelles de trois clips existants pour un contrôle visuel. Ces poses ne remplacent pas une revue du mouvement complet par un relecteur qualifié. Aucune correspondance de média supplémentaire n’entre dans cette version.

## Rendu reproductible dans Blender

Utiliser Blender 4.5 LTS, une scène locale avec le rig, l’équipement, un fond anthracite et une caméra fixe cadrée sur l’amplitude complète. Assigner les matériaux `Mannequin`, `Muscles principaux` et `Fond`, puis conserver le fichier de scène et le registre des sources. Le script applique la palette et produit les images PNG à 480 × 480 et 24 images par seconde. La scène doit déjà contenir un mouvement de référence validé. [Mode arrière-plan de Blender](https://docs.blender.org/manual/en/latest/advanced/command_line/render.html)

```sh
blender -b exercice.blend --python-exit-code 1 --python tools/render_exercise.py -- --out review/exercice --first 1 --last 72
ffmpeg -framerate 24 -start_number 1 -i review/exercice/frame-%04d.png -an -c:v libx264 -crf 26 -pix_fmt yuv420p -movflags +faststart review/exercice/clip.mp4
ffmpeg -i review/exercice/clip.mp4 -frames:v 1 -vf scale=320:-2 -c:v libwebp -quality 76 review/exercice/poster.webp
```

Comparer le fichier encodé au rendu source sur tout le cycle. Vérifier que les mains, pieds et accessoires restent visibles et lisibles puis essayer le MP4 sur Chromium et Safari. Tester l’ouverture à froid et la relecture hors ligne après chargement. Ajouter l’identifiant exact, le MP4, l’aperçu et le crédit au catalogue uniquement une fois les contrôles du mouvement et des droits consignés. Le script de rendu produit des fichiers de revue. Il ne modifie pas le catalogue.

Les vidéos existantes pèsent environ 7,46 Mo en tout. Cette passe retarde le transfert au clic et évite une nouvelle génération d’encodage avec perte. Le profil de compression ci-dessus s’applique aux futurs rendus. Le script Blender a été vérifié syntaxiquement sur ce poste. Il reste à l’essayer sur une scène validée dans Blender.
