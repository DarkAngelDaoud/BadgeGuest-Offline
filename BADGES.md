# 🎯 Guide des badges GitHub avec BadgeQuest

Les badges récompensent **tes propres actions** sur GitHub. Personne ne peut les débloquer à ta place.

> 🔔 **Règle d'or :** un vrai projet, de vraies modifications, pas de faux comptes ni d'étoiles échangées. GitHub peut retirer les badges ou suspendre un compte en cas d'activité artificielle.

| Badge | Condition (premier palier) | Seul ? |
|---|---|---|
| Quickdraw | Fermer une issue ou une PR moins de 5 min après son ouverture | ✅ |
| YOLO | Fusionner une PR sans revue | ✅ |
| Pull Shark | 2 PR fusionnées (puis 16, 128, 1024) | ✅ |
| Pair Extraordinaire | Un commit co-écrit dans une PR fusionnée | 👥 un vrai co-auteur |
| Galaxy Brain | 2 réponses acceptées dans des Discussions | 👥 la communauté |
| Starstruck | 16 étoiles sur un dépôt | 👥 la communauté |
| Public Sponsor | Parrainer quelqu'un via GitHub Sponsors | 💳 payant |

---

## Étape 0 · Préparer Git (une seule fois)

1. Installe Git : <https://git-scm.com/downloads>.
2. Vérifie que ton e-mail est **validé** sur <https://github.com/settings/emails>. Tu peux aussi utiliser l'adresse « noreply » affichée sur cette page.
3. Dans BadgeQuest, saisis ton pseudo puis clique sur **« 0. Config identité »**, copie et exécute :

```bash
git config --global user.name "TonPseudo"
git config --global user.email "ton-email-verifie@exemple.com"
git config --global init.defaultBranch main
```

🔔 **Alerte :** si l'e-mail n'est pas lié à ton compte, tes commits ne te seront pas attribués et les badges n'apparaîtront pas.

## Étape 1 · Premier push

1. Va sur <https://github.com/new>.
2. Nom : `badgequest-offline`, visibilité **Public**, **ne coche pas** « Add a README ».
3. Ouvre un terminal dans le dossier du projet, puis bouton **« 1. Premier push »** :

```bash
git init
git add .
git commit -m "feat: première version de BadgeQuest Offline"
git branch -M main
git remote add origin https://github.com/TonPseudo/badgequest-offline.git
git push -u origin main
```

Au premier push, GitHub demande de te connecter (fenêtre du navigateur ou jeton d'accès personnel, pas ton mot de passe).

⏱️ Estimation : 5 min.

## Étape 2 · Quickdraw (moins de 5 minutes)

1. Onglet **Issues** de ton dépôt > **New issue**. Titre utile, par ex. « Ajouter un thème clair ».
2. Clique sur **Create**, et **au même moment** lance le **Sprint 5 min** dans BadgeQuest.
3. Clique sur **Close issue** avant la fin du chrono.
4. Coche Quickdraw dans l'appli.

🔔 **Alerte :** le délai se compte depuis la création de l'issue sur GitHub.

## Étape 3 · Pull Shark + YOLO

1. Bouton **« 2. Branche + PR »**, puis fais une vraie petite modification (texte du README, couleur, correction).
2. Exécute les commandes. Le lien `…/compare/…?expand=1` ouvre directement la création de la PR.
3. **Create pull request**, sans relecteur.
4. **Merge pull request** > **Confirm merge**. Tu viens de faire YOLO et ta 1re PR pour Pull Shark.
5. Bouton **« 4. Après merge »** pour revenir sur `main` à jour.
6. Recommence avec une **2e** vraie amélioration (change le nom de branche) pour le premier palier de Pull Shark (le bronze, x2, arrive à 16).

🔔 **Alerte :** la PR doit être **fusionnée** (violet « Merged »), pas seulement fermée.

## Étape 4 · Pair Extraordinaire (avec un vrai co-auteur)

1. Trouve une personne qui accepte de contribuer avec toi.
2. Demande-lui l'e-mail lié à son compte GitHub (ou son adresse noreply `ID+pseudo@users.noreply.github.com`).
3. Remplis les champs Co-auteur, puis bouton **« 3. Commit co-auteur »**. Le message produit ressemble à :

```
feat: amélioration écrite à deux

Co-authored-by: Prénom Nom <email@exemple.com>
```

4. Pousse la branche, ouvre la PR et **fusionne-la**.

🔔 **Alerte :** jamais l'e-mail de quelqu'un sans son accord. La ligne `Co-authored-by:` doit être séparée du titre par une ligne vide (le double `-m` s'en charge).

## Étape 5 · Les badges qui dépendent des autres

- **Galaxy Brain :** réponds sérieusement à des questions dans l'onglet Discussions (catégorie Q&A) de dépôts publics. C'est l'auteur de la question qui accepte ta réponse.
  - Où chercher : les Discussions de projets que tu utilises, ou la [recherche des Discussions sans réponse](https://github.com/search?q=is%3Aopen+is%3Aunanswered+-org%3Acommunity&type=discussions&s=created&o=desc) (ajoute un mot-clé que tu connais : `git`, `css`, `javascript`…). Ces liens sont aussi dans l'appli, dans le parcours Galaxy Brain.
  - Attention : d'après plusieurs utilisateurs, les réponses acceptées sur le forum [Communauté GitHub](https://github.com/orgs/community/discussions) ne comptent plus pour ce badge. Y aider reste utile, mais vise d'autres dépôts pour Galaxy Brain.
  - Bonne réponse = question lue en entier, solution testée, étapes claires, lien vers la doc officielle, et tu reviens voir si la personne a encore besoin d'aide.
- **Starstruck :** soigne le README, active GitHub Pages pour une démo en ligne, partage le projet là où il est utile. Pas d'échange d'étoiles.
- **Public Sponsor :** facultatif et payant. Parraine un projet que tu utilises vraiment, en laissant le parrainage public.

---

## 🛠️ Dépannage : « mon badge ne s'affiche pas »

Vérifie dans cet ordre :

1. **Délai :** l'affichage peut prendre jusqu'à **24 h**. Ne refais pas les actions en boucle.
2. **Option activée :** <https://github.com/settings/profile> > section *Contributions & activity* > **Show Achievements on my profile** doit être coché.
3. **E-mail des commits :** dans BadgeQuest, bouton **« 5. Vérifier l'e-mail »** :
   ```bash
   git config user.email
   git log -3 --format="%h %an <%ae> %s"
   ```
   L'adresse affichée doit figurer (et être **vérifiée**) sur <https://github.com/settings/emails>. Sur GitHub, un commit non relié montre un avatar gris au lieu du tien.
4. **Dépôt public :** les actions dans un dépôt privé ne comptent pas pour la plupart des badges (sauf si *Private contributions* est activé, et encore, pas toujours).
5. **PR réellement fusionnée** (étiquette violette « Merged »), et fusionnée dans la branche par défaut.
6. **Quickdraw :** l'issue a-t-elle bien été fermée en moins de 5 min après sa **création** ?
7. **Pair Extraordinaire :** l'e-mail du co-auteur doit être lié à **son** compte GitHub, et le format exact est `Co-authored-by: Nom <email>`. Un assistant IA indiqué comme co-auteur n'a pas débloqué le badge sur notre compte, malgré des dizaines de PR : il faut une vraie personne.
