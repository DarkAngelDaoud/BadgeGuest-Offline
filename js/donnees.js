/* BadgeQuest Offline — Constantes, missions du jour et quêtes (règles des badges GitHub).
   Fichier chargé par index.html, dans l'ordre (voir js/README.md). */
"use strict";

/* Mode test (tests.html ouvre index.html?test) : sauvegarde séparée, pas de réseau ni de service worker. */
const TEST_MODE = /[?&]test\b/.test(location.search);
const STORAGE_KEY = TEST_MODE ? "badgequest_test" : "badgequest_offline_v1";
const SAVE_VERSION = 2;
const XP_PER_LEVEL = 150;
const LEVEL_NAMES = ["Novice", "Apprenti", "Contributeur", "Collaborateur", "Merger confirmé", "Maître du Merge"];
const levelName = (level) => T(LEVEL_NAMES[Math.min(level - 1, LEVEL_NAMES.length - 1)]);
const missionText = (m) => (LANG === "en" && m.en ? m.en : m.text);
const BONUS = { sprint: 15, note: 5, notesPerDay: 5, daily: 20 };

/* ---------- Objectif du jour : petites missions utiles (10 à 15 min) ---------- */
const DAILY_MISSIONS = [
  { icon: "✏️", text: "Relis le README et corrige une faute ou une phrase peu claire.", en: "Read the README and fix a typo or an unclear sentence." },
  { icon: "🖼️", text: "Ajoute ou mets à jour une capture d'écran de l'appli dans le README.", en: "Add or update a screenshot of the app in the README." },
  { icon: "💡", text: "Ouvre une issue avec une vraie idée d'amélioration (titre clair + pourquoi).", en: "Open an issue with a real improvement idea (clear title + why)." },
  { icon: "🏷️", text: "Range tes issues : ajoute des étiquettes (bug, idée) et ferme celles qui sont réglées.", en: "Tidy your issues: add labels (bug, idea) and close the ones that are solved." },
  { icon: "🧹", text: "Supprime les branches déjà fusionnées, sur GitHub et sur ton ordinateur.", en: "Delete branches that are already merged, on GitHub and on your computer." },
  { icon: "📝", text: "Écris dans le journal ce que tu as appris cette semaine sur Git.", en: "Write in the log what you learned about Git this week." },
  { icon: "📱", text: "Teste l'appli sur ton téléphone et note un détail à améliorer.", en: "Try the app on your phone and note one detail to improve." },
  { icon: "🔍", text: "Trouve un petit bug ou un texte à améliorer et ouvre une PR pour le corriger.", en: "Find a small bug or text to improve and open a PR to fix it." },
  { icon: "💬", text: "Va dans l'onglet Discussions d'un projet que tu utilises et réponds à une question que tu connais.", en: "Go to the Discussions tab of a project you use and answer a question you know." },
  { icon: "⭐", text: "Mets une étoile à un projet open source qui t'a vraiment aidé.", en: "Star an open source project that really helped you." },
  { icon: "📚", text: "Ajoute une précision utile dans BADGES.md (une astuce, un piège à éviter).", en: "Add a useful tip to BADGES.md (a trick, a pitfall to avoid)." },
  { icon: "🧾", text: "Ajoute une description (« About ») et des sujets (topics) à ton dépôt GitHub.", en: "Add a description (“About”) and topics to your GitHub repository." },
  { icon: "🔐", text: "Vérifie ton e-mail Git (commande « 5. Vérifier l'e-mail ») pour que tes commits comptent bien.", en: "Check your Git e-mail (command “5. Check e-mail”) so your commits really count." },
  { icon: "🤝", text: "Propose à un ami de faire une petite PR avec toi (commit co-écrit, avec son accord).", en: "Ask a friend to make a small PR with you (co-authored commit, with their consent)." },
  { icon: "🌐", text: "Partage le lien de l'appli en ligne à quelqu'un à qui elle peut servir.", en: "Share the link to the online app with someone it can help." },
  { icon: "👀", text: "Relis une de tes anciennes PR et note ce que tu ferais mieux aujourd'hui.", en: "Reread one of your old PRs and note what you would do better today." },
  { icon: "♿", text: "Parcours l'appli au clavier seulement (Tab, Entrée) et note ce qui bloque.", en: "Go through the app with the keyboard only (Tab, Enter) and note what gets stuck." },
  { icon: "🧪", text: "Ouvre l'appli en mode avion et vérifie qu'elle marche toujours hors ligne.", en: "Open the app in airplane mode and check it still works offline." }
];

/* ---------- Quêtes (règles GitHub publiques) ---------- */
const QUESTS = [
  {
    id: "quickdraw", title: "Quickdraw", xp: 120, kind: "solo",
    en: {"desc": "Close an issue or a pull request less than 5 minutes after opening it.", "steps": ["On GitHub, open your repository's Issues tab and click “New issue”.", "Give it a real title (e.g. “Add a dark mode”), then create it.", "Start the 5-min sprint above right away.", "Close the issue (“Close issue”) before the timer ends, then tick this quest."], "warn": "The clock starts when the issue is created, not when you click here: start it at the same moment.", "action": "⚡ Start the 5-min sprint"},
    desc: "Fermer une issue ou une pull request moins de 5 minutes après son ouverture.",
    steps: [
      "Sur GitHub, ouvre l'onglet Issues de ton dépôt et clique sur « New issue ».",
      "Donne-lui un vrai titre (ex. « Ajouter un mode sombre »), puis crée-la.",
      "Lance tout de suite le Sprint 5 min ci-dessus.",
      "Ferme l'issue (« Close issue ») avant la fin du chrono, puis coche cette quête."
    ],
    warn: "Le chrono part de la création de l'issue, pas de ton clic ici : lance-le au même moment.",
    action: { label: "⚡ Lancer le sprint 5 min", run: () => startCountdown(300, "Quickdraw") }
  },
  {
    id: "pull_shark", title: "Pull Shark", xp: 150, kind: "solo",
    tiers: [2, 16, 128, 1024], unit: "PR fusionnées",
    en: {"desc": "Get 2 pull requests merged (first tier; 16, 128, 1024 for the next ones).", "unit": "merged PRs", "steps": ["Use “2. Branch + PR” in the generator below.", "On GitHub, click “Compare & pull request”, then “Create pull request”.", "Click “Merge pull request” then “Confirm merge”.", "Run “4. After merge”, then start again with a 2nd real improvement."], "warn": "Each PR must bring a real change. Empty PRs in a loop can be seen as spam."},
    desc: "Faire fusionner 2 pull requests (premier palier ; 16, 128, 1024 pour les suivants).",
    steps: [
      "Utilise « 2. Branche + PR » dans le générateur ci-dessous.",
      "Sur GitHub, clique sur « Compare & pull request », puis « Create pull request ».",
      "Clique sur « Merge pull request » puis « Confirm merge ».",
      "Fais « 4. Après merge » puis recommence avec une 2e vraie amélioration."
    ],
    warn: "Chaque PR doit apporter un vrai changement. Des PR vides en boucle peuvent être vues comme du spam."
  },
  {
    id: "yolo", title: "YOLO", xp: 100, kind: "solo",
    en: {"desc": "Merge a pull request without code review.", "steps": ["Open a PR (see Pull Shark).", "Don't request any review (“Reviewers” left empty).", "Merge it yourself: the badge comes along with Pull Shark."], "warn": "If a branch protection rule requires a review, the merge will be blocked. Keep it off on this repository."},
    desc: "Fusionner une pull request sans revue de code.",
    steps: [
      "Ouvre une PR (voir Pull Shark).",
      "Ne demande aucune revue (« Reviewers » vide).",
      "Fusionne-la toi-même : le badge vient en même temps que Pull Shark."
    ],
    warn: "Si une règle de protection de branche exige une revue, le merge sera bloqué. Laisse-la désactivée sur ce dépôt."
  },
  {
    id: "pair_extraordinaire", title: "Pair Extraordinaire", xp: 180, kind: "ext",
    tiers: [1, 10, 24, 48], unit: "PR co-écrites fusionnées",
    en: {"desc": "Have a co-authored commit (Co-authored-by) in a merged pull request.", "unit": "merged co-authored PRs", "steps": ["Find a real co-author (friend, colleague) who agrees to take part.", "Ask for the e-mail linked to their GitHub account (or their noreply address).", "Fill in the Co-author fields, then use “3. Co-author commit”.", "Open the PR and merge it (not just close it)."], "warn": "Never use someone's e-mail without their consent. The Co-authored-by line must be separated from the title by a blank line."},
    desc: "Avoir un commit co-écrit (Co-authored-by) dans une pull request fusionnée.",
    steps: [
      "Trouve un vrai co-auteur (ami, collègue) qui accepte de participer.",
      "Demande-lui l'e-mail lié à son compte GitHub (ou son adresse noreply).",
      "Remplis les champs Co-auteur, puis utilise « 3. Commit co-auteur ».",
      "Ouvre la PR et fusionne-la (pas seulement fermée)."
    ],
    warn: "N'utilise jamais l'e-mail de quelqu'un sans son accord. La ligne Co-authored-by doit être séparée du titre par une ligne vide."
  },
  {
    id: "galaxy_brain", title: "Galaxy Brain", xp: 160, kind: "ext",
    tiers: [2, 8, 16, 32], unit: "réponses acceptées",
    en: {"desc": "Get 2 accepted answers in GitHub Discussions.", "unit": "accepted answers", "steps": ["Go to public repositories with a Discussions tab (Q&A category).", "Answer questions you really know about, seriously.", "The person who asked marks your answer as accepted."], "warn": "Answering your own questions with a 2nd account is forbidden and can get the account suspended."},
    desc: "Avoir 2 réponses acceptées dans des Discussions GitHub.",
    steps: [
      "Va sur des dépôts publics qui ont l'onglet Discussions (catégorie Q&A).",
      "Réponds sérieusement à des questions auxquelles tu sais répondre.",
      "C'est l'auteur de la question qui marque ta réponse comme acceptée."
    ],
    warn: "Répondre à tes propres questions avec un 2e compte est interdit et peut faire suspendre le compte."
  },
  {
    id: "starstruck", title: "Starstruck", xp: 200, kind: "ext",
    tiers: [16, 128, 512, 4096], unit: "étoiles",
    en: {"desc": "Get 16 stars on a repository.", "unit": "stars", "steps": ["Polish the README (screenshot, link to the demo).", "Turn on GitHub Pages for an online demo.", "Share the project where it can really be useful."], "warn": "No trading or buying stars: GitHub removes them and can penalize the account."},
    desc: "Recevoir 16 étoiles sur un dépôt.",
    steps: [
      "Soigne le README (capture d'écran, lien vers la démo).",
      "Active GitHub Pages pour une démo en ligne.",
      "Partage le projet là où il peut vraiment être utile."
    ],
    warn: "Pas d'échange ni d'achat d'étoiles : GitHub les retire et peut sanctionner le compte."
  },
  {
    id: "public_sponsor", title: "Public Sponsor", xp: 150, kind: "paid",
    en: {"desc": "Publicly sponsor a developer or project through GitHub Sponsors.", "steps": ["Pick an open source project you really use.", "Click “Sponsor”, choose an amount and keep the sponsorship public."], "warn": "This badge costs real money. It's optional."},
    desc: "Parrainer publiquement un développeur ou un projet via GitHub Sponsors.",
    steps: [
      "Choisis un projet open source que tu utilises vraiment.",
      "Clique sur « Sponsor », choisis un montant et laisse le parrainage public."
    ],
    warn: "Ce badge coûte de l'argent réel. Il est facultatif."
  }
];

const KIND_LABEL = { solo: ["solo", "Faisable seul"], ext: ["ext", "Besoin d'autres personnes"], paid: ["paid", "Payant"] };

/* Paliers : 1er palier = badge de base, puis bronze, argent et or. */
const TIER_NAMES = ["Base", "Bronze", "Argent", "Or"];
const tierName = (i) => T(TIER_NAMES[i]);
const TIER_XP = 50; // XP bonus par palier au-delà du premier
const STATE_LABEL = { todo: "À faire", progress: "En cours", done: "Obtenu" };
const PROFILE_URL = (user) => `https://github.com/${encodeURIComponent(user)}?tab=achievements`;
