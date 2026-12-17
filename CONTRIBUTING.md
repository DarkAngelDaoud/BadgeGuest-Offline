# 🤝 Contribuer à BadgeQuest Offline

Merci de vouloir aider ! Ce projet est volontairement simple (HTML, CSS et JavaScript pur, sans dépendance) : c'est un bon endroit pour faire sa **première contribution open source**.

*English speakers are welcome too: issues and pull requests in English are fine.*

## 💡 Par où commencer ?

- **Signaler un bug** : remplis le formulaire [« Signaler un bug »](../../issues/new?template=bug.yml) en expliquant ce que tu as fait, ce que tu attendais et ce qui s'est passé (téléphone ou PC, navigateur).
- **Proposer une idée** : remplis le formulaire [« Proposer une idée »](../../issues/new?template=idee.yml).
- **Corriger une faute, améliorer un texte ou une traduction** : c'est parfait pour une première pull request.
- **Coder une amélioration** : regarde les issues ouvertes, dis dans un commentaire que tu t'en occupes, puis lance-toi.

## 🛠️ Lancer l'appli sur ton ordinateur

```bash
git clone https://github.com/DarkAngelDaoud/badgequest-offline.git
cd badgequest-offline
python -m http.server 8000
# puis ouvre http://localhost:8000
```

Pas besoin d'installer quoi que ce soit d'autre. Tu peux aussi simplement double-cliquer sur `index.html`.

## 🔀 Proposer une modification (pull request)

1. Clique sur **Fork** en haut de la page du dépôt.
2. Crée une branche avec un nom clair :
   ```bash
   git switch -c fix/faute-readme
   ```
3. Fais ta modification, puis vérifie-la dans le navigateur (sur mobile aussi si possible) et ouvre `tests.html` : tous les tests doivent être ✅. Ils tournent aussi automatiquement sur chaque pull request.
4. Si tu modifies un fichier de l'appli (`index.html`, `style.css`, un fichier de `js/`, `badges.js`…), **augmente le numéro du cache** dans `sw.js` (ex. `badgequest-v4` → `badgequest-v5`), sinon les utilisateurs garderont l'ancienne version hors ligne.
5. Fais un commit avec un message court et clair :
   ```bash
   git commit -m "fix: corrige une faute dans le README"
   ```
6. Pousse ta branche et ouvre une pull request en expliquant **ce que tu as changé et pourquoi**.

### ✍️ Travailler à deux

Si tu codes avec quelqu'un, ajoutez-vous tous les deux dans le commit (avec l'accord de chacun, et l'e-mail lié à son compte GitHub) :

```bash
git commit -m "feat: nouvelle fonction" -m "Co-authored-by: Prénom Nom <email@exemple.com>"
```

## 📏 Règles du code

- **Pas de dépendance** ni d'outil de build : l'appli doit marcher en ouvrant simplement les fichiers.
- **Hors ligne d'abord** : rien ne doit être envoyé sans que l'utilisateur le demande.
- **Mobile et PC** : teste sur un petit écran (outils de développement du navigateur, mode téléphone).
- **Accessible** : boutons avec un texte ou un `aria-label`, navigation au clavier possible.
- Commentaires et textes de l'interface **en français**. Pour chaque nouveau texte affiché, ajoute sa version anglaise dans `i18n.js` (clé = texte français exact, valeur = texte anglais) et, dans le code, écris `T("ton texte")`.
- Messages de commit au format `type: description` (`feat`, `fix`, `docs`, `style`, `test`).

## 🙏 Respect et honnêteté

- Sois bienveillant dans les issues et les revues.
- Les badges GitHub doivent rester mérités : pas de pull requests vides, pas d'échange d'étoiles, pas de faux co-auteurs.

Merci pour ton aide ! ⭐ Et si le projet t'est utile, une étoile fait toujours plaisir.
