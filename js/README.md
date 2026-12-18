# Le code de l'appli (js/)

L'ancien `app.js` (2 800 lignes) est découpé en petits fichiers, chargés **dans cet ordre** par `index.html`
(après `i18n.js` et `badges.js`). Ce sont des scripts classiques : ce qu'un fichier déclare est visible des suivants.

| Fichier | Contenu |
| --- | --- |
| `donnees.js` | constantes, missions du jour, quêtes (règles des badges) |
| `etat.js` | état par défaut, nettoyage d'une sauvegarde, petits outils communs |
| `stockage.js` | lecture et écriture sur l'appareil, contenu abîmé mis de côté |
| `alertes.js` | son, vibration, écran allumé, notifications |
| `quetes.js` | progression, rendu de l'accueil et des cartes, célébrations |
| `chrono.js` | chrono de quête |
| `git.js` | générateur de commandes Git |
| `sauvegarde.js` | export / import, sauvegarde auto chaque semaine, journal |
| `reglages.js` | installation (PWA), notifications, rappel, thèmes |
| `synchro.js` | synchro GitHub, historique, alerte nouveau badge, hors ligne, prévision |
| `graphiques.js` | graphique par semaine, calendrier, série de contributions |
| `partage.js` | partage en image, accueil, langue |
| `social.js` | profil public, amis suivis, raccourcis de l'icône |
| `demarrage.js` | lecture de la sauvegarde, démarrage, API du mode test |

Règles :

- Au chargement, un fichier ne fait que **déclarer** (fonctions, constantes). Tout ce qui s'exécute
  (lecture de la sauvegarde, `init()`) est dans `demarrage.js`, chargé en dernier.
- Un nouveau fichier doit être ajouté à `index.html` **et** à la liste de `sw.js` (le test « Hors ligne » le vérifie).
- Chaque fichier reste sous 700 lignes (vérifié par les tests).
