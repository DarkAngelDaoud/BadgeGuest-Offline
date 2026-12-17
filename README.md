# 🏆 BadgeQuest Offline

**▶️ Ouvrir l'appli en ligne : https://darkangeldaoud.github.io/badgequest-offline/**

[![Démo en ligne](https://img.shields.io/badge/d%C3%A9mo-en%20ligne-7c3aed?logo=github)](https://darkangeldaoud.github.io/badgequest-offline/)
[![Tests](https://github.com/DarkAngelDaoud/badgequest-offline/actions/workflows/tests.yml/badge.svg)](https://github.com/DarkAngelDaoud/badgequest-offline/actions/workflows/tests.yml)
[![Licence MIT](https://img.shields.io/badge/licence-MIT-22c55e)](LICENSE)

Petite application web **100 % hors ligne** (HTML, CSS et JavaScript pur, sans dépendance) pour planifier, chronométrer et suivre ses contributions GitHub, avec un esprit « jeu » : quêtes, XP, niveaux et série de jours.

Elle marche sur **PC et téléphone**, et peut s'installer comme une application (PWA).

> 🇬🇧 **English:** BadgeQuest is also available in English. It picks your device language automatically, and the **FR / EN** button at the top switches anytime. A small offline web app (plain HTML/CSS/JS) to plan, time and track your GitHub contributions and unlock GitHub achievements: [open the app](https://darkangeldaoud.github.io/badgequest-offline/).

## ✨ Fonctionnalités

- **Écran d'accueil** : tous les badges en un coup d'œil (grisé = à faire, coloré avec anneau de progression = en cours, brillant = obtenu), prochain objectif, chrono en cours et bouton **« Vérifier sur mon profil »** (page des achievements GitHub).
- **Un logo par badge** : pictos SVG originaux (éclair, aileron, fusée, duo, planète, étoile, cœur), une couleur par badge et une petite animation quand tu le valides.
- **Parcours pas à pas** : chaque étape se coche, et les **paliers** (Pull Shark 2/16/128/1024, Pair Extraordinaire, Galaxy Brain, Starstruck) s'affichent en médailles Base, Bronze, Argent et Or avec un compteur.
- **6 thèmes** (bouton 🌓 en haut) : automatique, clair, sombre, **néon**, **pastel** et **sombre profond** (noir pur, économise la batterie des écrans OLED), et **rappel quotidien** par notification (appli ouverte ou en arrière-plan).
- **Quêtes de badges GitHub** : Quickdraw, Pull Shark, YOLO, Pair Extraordinaire, Galaxy Brain, Starstruck, Public Sponsor, avec le « comment faire » de chacune et le pourcentage de complétion.
- **Chrono** : sprints de 5 min (Quickdraw) et 3 min, pause, alerte à 1 minute, bip et petite vibration à chaque seconde des 5 dernières, **alarme sonore et vibration bien reconnaissables à la fin**, bouton « Tester le son et la vibration », écran gardé allumé pendant le sprint (téléphone) et notification. Le chrono reste juste même si l'onglet passe en arrière-plan ou si la page est rechargée.
- **XP, niveaux et série** : Novice → Apprenti → Contributeur → Collaborateur → Merger confirmé → Maître du Merge.
- **Générateur de commandes Git** : identité, premier push, branche + PR, commit co-écrit (`Co-authored-by`), nettoyage après merge, vérification de l'e-mail. Ton pseudo et ton dépôt sont insérés automatiquement.
- **Copie en un clic**, avec un repli si le presse-papiers est bloqué (ouverture en `file://`).
- **Profil public** : « 👤 Mon profil public » montre ce que voient les autres (badges estimés, dernières PR) et donne un lien à partager, du type `…/badgequest-offline/?profil=TonPseudo`. Le lien marche pour n'importe quel pseudo GitHub.
- **Amis suivis** : suis jusqu'à 5 pseudos GitHub et compare vos badges dans un petit classement par PR fusionnées. Actualisation à la demande (2 appels par ami, pour rester sous la limite de l'API publique).
- **Partager ma progression** : crée une image de tes badges, de ton niveau et de tes chiffres (PR fusionnées, série) à poster ou envoyer. L'image est créée sur l'appareil, rien n'est envoyé sans ton accord.
- **Objectif du jour** : une petite mission utile chaque jour (corriger une faute dans le README, ouvrir une issue avec une idée…), +20 XP quand elle est faite, et une seule fois par jour la possibilité d'en tirer une autre.
- **Graphique de progression** : tes PR fusionnées semaine par semaine (8 dernières semaines), avec le détail au survol ou au toucher.
- **Série de contributions** : le nombre de jours d'affilée avec au moins une PR fusionnée (d'après GitHub), ton record, et un rappel s'il faut fusionner aujourd'hui pour garder la série.
- **Calendrier d'activité** : une grille d'une case par jour sur 18 semaines, plus foncée quand tu as fusionné plus de PR ce jour-là (détail au survol).
- **Mes dernières PR** : après une synchro GitHub, la liste de tes pull requests fusionnées (titre, dépôt, date) avec un lien direct vers chacune.
- **Journal de bord** horodaté.
- **Export / import JSON** de la progression (pour la sauvegarder ou passer du PC au téléphone).
- **Accessible** : liens d'évitement « Aller au contenu / au chrono », navigation complète au clavier avec contour de focus bien visible, chrono annoncé aux lecteurs d'écran (lancement, dernière minute, fin), contrastes vérifiés (WCAG AA) en clair et en sombre, mode « contraste élevé » de Windows et animations réduites respectés.
- **Français ou anglais** : la langue de l'appareil est choisie automatiquement, et le bouton **FR / EN** en haut change de langue à tout moment (le choix est retenu).
- **Guide Galaxy Brain** : dans le parcours du badge, des liens vers les Discussions GitHub encore sans réponse (Git, GitHub Pages, CSS, JavaScript, Python, Actions) et des conseils pour écrire une réponse qui sera acceptée.
- **Raccourcis de l'icône** : sur l'appli installée, un appui long sur l'icône (Android) ou un clic droit (Windows, Mac) propose « Sprint 5 min », « Synchroniser » et « Objectif du jour », qui ouvrent l'appli directement sur la bonne action.
- **Bouton « ⭐ Mettre une étoile »** en bas de l'appli, qui ouvre la page du dépôt (avec le nombre d'étoiles actuel après une synchro) et un lien pour proposer une idée.
- **Aucune donnée envoyée** : tout reste dans le `localStorage` du navigateur.

## 🚀 Utilisation

**Le plus simple :** ouvre **https://darkangeldaoud.github.io/badgequest-offline/** sur ton PC ou ton téléphone. Après la première visite, l'appli marche aussi sans connexion, et tu peux l'installer (« Ajouter à l'écran d'accueil »).

**Sans Internet :** double-clique sur `index.html`.

**Pour avoir le mode hors ligne complet et l'installation (PWA)**, il faut servir les fichiers en HTTP :

```bash
# dans le dossier du projet
python -m http.server 8000
# puis ouvre http://localhost:8000
```

### 🌐 Mise en ligne (GitHub Pages)

Le site est publié automatiquement par GitHub Pages à chaque fusion sur `main` (Settings > Pages > Branch `main` / root). Le fichier `.nojekyll` demande à GitHub de servir les fichiers tels quels, sans passer par Jekyll : la mise en ligne est plus rapide et aucun fichier n'est ignoré.

## 🧪 Tests automatiques

- **Dans le navigateur** : ouvre `tests.html` (en ligne : https://darkangeldaoud.github.io/badgequest-offline/tests.html). La page ouvre l'appli en mode test, sans toucher à ta vraie progression, et affiche ✅ ou ❌ pour chaque vérification (badges, XP, paliers, chrono, objectif du jour, historique, graphique, traduction, partage, cache hors ligne, accessibilité).
- **Sur GitHub** : les mêmes tests tournent tout seuls à chaque pull request, dans **Chrome, Firefox et Safari**, sur **PC et en format téléphone** (6 combinaisons, onglet *Actions*, coche verte ✅ sur la PR). Le badge « Tests » en haut de ce README montre si la dernière version est verte.
- **En ligne de commande** : `npm i --no-save playwright && npx playwright install chromium && node tests/run.mjs` (ajoute `BROWSER=firefox` ou `ECRAN=mobile` pour changer de navigateur ou d'écran)

## 📁 Structure

```
index.html          interface
style.css           thème coloré clair/sombre responsive (1 colonne sur mobile, 2 sur PC)
i18n.js             traduction anglaise (texte français → texte anglais)
badges.js           logos SVG des badges
js/                 logique, découpée en 13 petits fichiers (voir js/README.md)
manifest.json       description de l'application installable
sw.js               service worker (cache hors ligne)
icons/              icônes de l'application
BADGES.md           guide pas à pas des badges + dépannage
ANDROID.md          transformer l'appli en application Android
tests.html          page de tests automatiques (+ tests/)
CONTRIBUTING.md     comment proposer une amélioration
```

## 📚 Guides

- [BADGES.md](BADGES.md) : premier push, Quickdraw, Pull Shark, YOLO, Pair Extraordinaire, et que faire si un badge ne s'affiche pas.
- [ANDROID.md](ANDROID.md) : installer sur Android (PWA) ou générer un vrai fichier APK (Capacitor).

## 🤝 Contribuer

Les contributions sont les bienvenues, même petites (une faute, une traduction, une idée). Tout est expliqué dans [CONTRIBUTING.md](CONTRIBUTING.md).

## 📝 Licence

MIT

## Installer sur téléphone
Ouvrez l'appli dans Chrome (Android) ou Safari (iPhone), puis « Ajouter à l'écran d'accueil ». Elle fonctionne ensuite hors ligne.
Guide complet : voir ANDROID.md.
