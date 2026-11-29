# Carnet de fonte sur iPhone (usage personnel)

L'appli iPhone est compilée dans le cloud par GitHub Actions, sur un Mac loué à la
minute : **aucun Mac ni compte développeur Apple à 99 €/an n'est nécessaire**.

Le fichier produit est un `.ipa` **non signé**. C'est Sideloadly, sur le PC, qui le
signe avec un identifiant Apple gratuit au moment de l'installation.

En contrepartie de la gratuité, Apple impose deux limites :

- **la signature expire au bout de 7 jours** : passé ce délai l'appli refuse de
  s'ouvrir, il faut la réinstaller (les données sont conservées) ;
- **3 applis sideloadées au maximum** sur le même identifiant.

---

## 1. Préparation Firebase (une seule fois)

Sans cette étape l'appli compile mais plante au démarrage : la connexion Google et
la sauvegarde cloud en dépendent.

1. Console Firebase → projet **carnet-de-fonte-472c8** → ⚙️ **Paramètres du projet**.
2. Section « Vos applications » → **Ajouter une application** → **iOS**.
3. Identifiant du bundle : `fr.carnetdefonte.app` — exactement celui-là.
4. Télécharger le fichier **GoogleService-Info.plist**.
5. L'ouvrir dans le Bloc-notes, tout sélectionner, copier.
6. GitHub → dépôt **MUSCUCYP** → **Settings** → **Secrets and variables** →
   **Actions** → **New repository secret** :
   - nom : `GOOGLE_SERVICE_INFO_PLIST`
   - valeur : le contenu collé tel quel.

Ce fichier ne doit jamais être commité : `.gitignore` l'exclut déjà.

## 2. Récupérer le .ipa

Onglet **Actions** du dépôt → workflow **iPhone (.ipa non signé)** → dernier run →
section **Artifacts** → **ipa-iphone**. Décompresser le `.zip` téléchargé : il
contient `Carnet-de-fonte-X.Y.ipa`.

Le workflow se relance tout seul à chaque modification de l'appli, en même temps
que la version Android.

## 3. Installer sur l'iPhone

Sur le PC :

1. Installer **iTunes** depuis le site d'Apple (et non depuis le Microsoft Store :
   cette version-là n'installe pas les pilotes nécessaires).
2. Installer **Sideloadly** (sideloadly.io).
3. Brancher l'iPhone en USB, le déverrouiller, accepter « Faire confiance ».
4. Glisser le `.ipa` dans Sideloadly, saisir l'identifiant Apple, puis **Start**.

> **Ne pas modifier le Bundle ID** proposé (`fr.carnetdefonte.app`). S'il change,
> la connexion Google cesse de fonctionner : le fichier Firebase ne correspondrait
> plus.

Sur l'iPhone, au premier lancement : **Réglages → Général → VPN et gestion de
l'appareil** → sélectionner son identifiant Apple → **Faire confiance**.

## 4. Éviter la réinstallation hebdomadaire

**AltStore** (altstore.io) fait la même chose que Sideloadly, mais renouvelle la
signature automatiquement en Wi-Fi tant qu'AltServer tourne sur le PC et que les
deux appareils sont sur le même réseau. Plus pratique au quotidien que Sideloadly,
un peu plus long à mettre en place.

## 5. Ce qui marche, et ce qui manque

Fonctionne comme sur Android : l'appli complète, la connexion Google, la sauvegarde
cloud, le classement entre potes, l'import Strong, le PDF mensuel, le partage en
story.

Pas encore porté depuis Android (code natif Java à réécrire en Swift) :

- le minuteur de repos sur l'écran verrouillé ;
- le widget sur l'écran d'accueil ;
- les vibrations natives.

L'appli reste utilisable sans : ces fonctions sont désactivées silencieusement.
