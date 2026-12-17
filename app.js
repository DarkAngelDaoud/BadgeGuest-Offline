/* BadgeQuest Offline — HTML/CSS/JS pur, sauvegarde locale (localStorage). */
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
    en: {"desc": "Get 2 pull requests merged (bronze tier; 16, 128, 1024 for the next ones).", "unit": "merged PRs", "steps": ["Use “2. Branch + PR” in the generator below.", "On GitHub, click “Compare & pull request”, then “Create pull request”.", "Click “Merge pull request” then “Confirm merge”.", "Run “4. After merge”, then start again with a 2nd real improvement."], "warn": "Each PR must bring a real change. Empty PRs in a loop can be seen as spam."},
    desc: "Faire fusionner 2 pull requests (palier bronze ; 16, 128, 1024 pour les suivants).",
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

/* ---------- État ---------- */
function defaultState() {
  return {
    version: SAVE_VERSION,
    completed: [],
    bonusXp: 0,
    sprints: 0,
    streak: { count: 0, lastDay: null },
    notesToday: { day: null, count: 0 },
    log: [],
    user: "DarkAngelDaoud", repo: "badgequest-offline", branch: "feat/quest-timer", coName: "", coEmail: "",
    sound: true, vibrate: true, wakeLock: true,
    steps: {},   // { idQuête: [true, false, …] } étapes cochées
    counts: {},  // { idQuête: nombre } compteur pour les paliers
    theme: "auto",
    lang: null, // "fr" ou "en" (null = langue du navigateur)
    reminder: { on: false, time: "19:00", lastDay: null },
    daily: null, // { day, idx, done, swapped } objectif du jour
    sync: null,  // { at, user, data, error } dernière synchro GitHub
    badgeAlert: true, // alerte (notification, son, vibration) quand la synchro trouve un nouveau badge
    lastAlert: null,  // { at, items: [{ id, tier }] } dernier nouveau badge trouvé par la synchro
    backup: { auto: true, lastAt: null }, // sauvegarde automatique chaque semaine (fichier JSON)
    friends: [], // [{ user, data, at, error }] amis suivis (5 max)
    timer: null // { endAt, pausedLeft, total, label }
  };
}

let state = loadState();
let timerInterval = null;
let warnedOneMinute = false;
let lastCommand = "";
let audioCtx = null;
let lastCountdownBeep = null;
let wakeLock = null;
let deferredInstall = null;

function normalizeState(raw) {
  const base = defaultState();
  if (!raw || typeof raw !== "object") return base;
  const s = Object.assign(base, raw);
  s.completed = Array.isArray(s.completed) ? s.completed.filter((id) => QUESTS.some((q) => q.id === id)) : [];
  s.log = Array.isArray(s.log) ? s.log.slice(0, 200) : [];
  // Ancien format : streak était un nombre
  if (typeof s.streak === "number") s.streak = { count: s.streak, lastDay: todayKey() };
  if (!s.streak || typeof s.streak !== "object") s.streak = base.streak;
  s.steps = s.steps && typeof s.steps === "object" ? s.steps : {};
  s.counts = s.counts && typeof s.counts === "object" ? s.counts : {};
  Object.keys(s.counts).forEach((k) => { s.counts[k] = Math.max(0, Math.floor(Number(s.counts[k]) || 0)); });
  if (!THEMES.some((t) => t.id === s.theme)) s.theme = "auto";
  if (!["fr", "en"].includes(s.lang)) s.lang = null;
  s.reminder = Object.assign({ on: false, time: "19:00", lastDay: null }, typeof s.reminder === "object" ? s.reminder : {});
  if (!/^\d{2}:\d{2}$/.test(String(s.reminder.time))) s.reminder.time = "19:00";
  if (!s.sync || typeof s.sync !== "object") s.sync = null;
  s.friends = (Array.isArray(s.friends) ? s.friends : [])
    .filter((f) => f && typeof f.user === "string" && /^[A-Za-z0-9-]{1,39}$/.test(f.user))
    .slice(0, 5)
    .map((f) => ({ user: f.user, data: f.data && typeof f.data === "object" ? f.data : null, at: Number(f.at) || 0, error: String(f.error || "") }));
  if (!s.daily || typeof s.daily !== "object" || !Number.isInteger(s.daily.idx)) s.daily = null;
  s.wakeLock = s.wakeLock !== false;
  s.badgeAlert = s.badgeAlert !== false;
  const bk = s.backup && typeof s.backup === "object" ? s.backup : {};
  s.backup = { auto: bk.auto !== false, lastAt: Number(bk.lastAt) > 0 ? Number(bk.lastAt) : null };
  s.lastAlert = s.lastAlert && typeof s.lastAlert === "object" && Array.isArray(s.lastAlert.items)
    ? { at: Number(s.lastAlert.at) || 0, items: s.lastAlert.items.filter((it) => it && questById(it.id)).slice(0, 7).map((it) => ({ id: it.id, tier: Math.max(0, Math.floor(Number(it.tier) || 0)) })), seen: !!s.lastAlert.seen }
    : null;
  s.bonusXp = Number(s.bonusXp) || 0;
  s.sprints = Number(s.sprints) || 0;
  s.version = SAVE_VERSION;
  return s;
}

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return normalizeState(JSON.parse(raw));
  } catch (e) {
    console.warn("Sauvegarde locale illisible, on repart de zéro :", e);
  }
  return defaultState();
}

function saveState() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (e) {
    console.warn("Impossible d'enregistrer :", e);
  }
}

/* ---------- Outils ---------- */
const $ = (id) => document.getElementById(id);

function pad(n) { return String(n).padStart(2, "0"); }
function todayKey(d = new Date()) { return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; }
function nowHHMM(d = new Date()) { return `${pad(d.getHours())}:${pad(d.getMinutes())}`; }
function yesterdayKey() { const d = new Date(); d.setDate(d.getDate() - 1); return todayKey(d); }

let toastTimer = null;
function toast(msg, isError = false) {
  const el = $("toast");
  el.textContent = msg;
  el.classList.toggle("error", isError);
  el.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove("show"), 2600);
}

/* Message lu par les lecteurs d'écran (sans rien afficher). */
function announce(msg) {
  const el = $("sr-announce");
  if (!el) return;
  el.textContent = "";
  setTimeout(() => { el.textContent = msg; }, 50);
}

function addLog(text) {
  state.log.unshift({ t: Date.now(), text: String(text).slice(0, 200) });
  state.log = state.log.slice(0, 200);
}

/* Série quotidienne : +1 si on agit un jour qui suit le précédent. */
function bumpStreak() {
  const today = todayKey();
  if (state.streak.lastDay === today) return;
  state.streak.count = state.streak.lastDay === yesterdayKey() ? state.streak.count + 1 : 1;
  state.streak.lastDay = today;
  if (state.streak.count > 1) toast(T("🔥 Série de {n} jours !", { n: state.streak.count }));
}

function currentStreak() {
  const last = state.streak.lastDay;
  return last === todayKey() || last === yesterdayKey() ? state.streak.count : 0;
}

/* ---------- Son, vibration, notifications ---------- */
function unlockAudio() {
  if (audioCtx) return;
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return;
  try { audioCtx = new Ctx(); } catch (e) { audioCtx = null; }
}

/* Joue une suite de notes : [{ f: fréquence, at: début (s), d: durée (s), v: volume }]. */
function playNotes(notes, type = "sine") {
  if (!state.sound || !audioCtx) return;
  try {
    if (audioCtx.state === "suspended") audioCtx.resume();
    const now = audioCtx.currentTime + 0.02;
    notes.forEach((n) => {
      const t0 = now + n.at;
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = type;
      osc.frequency.value = n.f;
      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.exponentialRampToValueAtTime(n.v || 0.15, t0 + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + n.d);
      osc.connect(gain).connect(audioCtx.destination);
      osc.start(t0);
      osc.stop(t0 + n.d + 0.02);
    });
  } catch (e) { /* audio indisponible : on ignore */ }
}

function beep(times = 1, freq = 880, dur = 0.25) {
  const notes = [];
  for (let i = 0; i < times; i++) notes.push({ f: freq, at: i * 0.3, d: dur });
  playNotes(notes);
}

/* Alarme de fin de chrono : 3 arpèges montants, bien reconnaissables même dans le bruit. */
const ALARM_NOTES = [784, 988, 1175, 1568];
function alarm() {
  const notes = [];
  for (let r = 0; r < 3; r++) {
    ALARM_NOTES.forEach((f, i) => notes.push({ f, at: r * 0.9 + i * 0.12, d: i === ALARM_NOTES.length - 1 ? 0.45 : 0.14, v: 0.22 }));
  }
  playNotes(notes, "triangle");
}
const ALARM_VIBRATION = [400, 120, 400, 120, 400, 300, 800];

/* Garde l'écran allumé pendant un sprint : sur téléphone, un écran éteint coupe souvent le son. */
async function requestWakeLock() {
  if (!state.wakeLock || !("wakeLock" in navigator) || wakeLock || document.hidden) return;
  try {
    wakeLock = await navigator.wakeLock.request("screen");
    wakeLock.addEventListener("release", () => { wakeLock = null; });
  } catch (e) { wakeLock = null; /* refusé (batterie faible, onglet caché…) */ }
}

function releaseWakeLock() {
  if (wakeLock) { wakeLock.release().catch(() => {}); wakeLock = null; }
}

const timerRunning = () => !!(state.timer && state.timer.pausedLeft == null && secondsLeft() > 0);

function testAlert() {
  unlockAudio();
  if (!state.sound && !state.vibrate) { toast(T("Active le bip ou la vibration pour tester."), true); return; }
  alarm();
  if (state.vibrate && navigator.vibrate) vibrate(ALARM_VIBRATION);
  const parts = [];
  if (state.sound) parts.push(audioCtx ? T("🔊 son") : T("🔇 son indisponible"));
  if (state.vibrate) parts.push(navigator.vibrate ? T("📳 vibration") : T("vibration non prise en charge ici"));
  toast(T("Test : {list}", { list: parts.join(" • ") }));
}

function vibrate(pattern) {
  const active = !navigator.userActivation || navigator.userActivation.hasBeenActive;
  if (state.vibrate && navigator.vibrate && active) {
    try { navigator.vibrate(pattern); } catch (e) { /* ignoré */ }
  }
}

function notify(title, body) {
  if (!("Notification" in window) || Notification.permission !== "granted") return;
  try {
    if (navigator.serviceWorker && navigator.serviceWorker.controller) {
      navigator.serviceWorker.ready.then((reg) => reg.showNotification(title, { body, icon: "icons/icon-192.png" }));
    } else {
      new Notification(title, { body, icon: "icons/icon-192.png" });
    }
  } catch (e) { /* certains navigateurs mobiles refusent new Notification() */ }
}

const reducedMotion = () => !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);

/* ---------- Progression des quêtes ---------- */
const questById = (id) => QUESTS.find((q) => q.id === id);
/* Texte d'une quête dans la langue choisie (desc, steps, warn, unit, action). */
const qx = (q, key) => (LANG === "en" && q.en && q.en[key] != null ? q.en[key] : key === "action" ? q.action && q.action.label : q[key]);
const getCount = (q) => state.counts[q.id] || 0;
const stepsOf = (q) => (Array.isArray(state.steps[q.id]) ? state.steps[q.id] : []);
const stepsDone = (q) => (isDone(q) ? q.steps.length : q.steps.filter((_, i) => stepsOf(q)[i]).length);
const isDone = (q) => state.completed.includes(q.id);

/* Nombre de paliers atteints (0 à 4) d'après le compteur. */
function tierIndex(q) {
  if (!q.tiers) return isDone(q) ? 1 : 0;
  const n = getCount(q);
  let t = q.tiers.filter((v) => n >= v).length;
  if (isDone(q)) t = Math.max(t, 1);
  return t;
}

function questState(q) {
  if (isDone(q)) return "done";
  return stepsDone(q) > 0 || getCount(q) > 0 ? "progress" : "todo";
}

/* Pourcentage affiché sur l'anneau du logo. */
function questPct(q) {
  if (isDone(q)) return 100;
  const steps = q.steps.length ? stepsDone(q) / q.steps.length : 0;
  const count = q.tiers ? Math.min(getCount(q) / q.tiers[0], 1) : 0;
  return Math.round(Math.max(steps, count) * 100);
}

function computeXp() {
  const questXp = QUESTS.reduce((sum, q) => (isDone(q) ? sum + q.xp : sum), 0);
  const tierXp = QUESTS.reduce((sum, q) => (q.tiers ? sum + Math.max(0, tierIndex(q) - 1) * TIER_XP : sum), 0);
  return questXp + tierXp + state.bonusXp;
}

/* Prochain objectif : badges faisables seul, puis paliers solo, puis le reste. */
function nextGoal() {
  const byKind = (k) => QUESTS.filter((q) => q.kind === k);
  for (const q of byKind("solo")) if (!isDone(q)) return { q, title: q.title, text: qx(q, "desc"), pct: questPct(q) };
  for (const q of byKind("solo")) {
    const t = tierIndex(q);
    if (q.tiers && t < q.tiers.length) {
      const goal = q.tiers[t];
      return { q, title: `${q.title} • ${tierName(t)}`, text: `${getCount(q)} / ${goal} ${qx(q, "unit")}`, pct: Math.round(Math.min(getCount(q) / goal, 1) * 100) };
    }
  }
  for (const q of [...byKind("ext"), ...byKind("paid")]) if (!isDone(q)) return { q, title: q.title, text: qx(q, "desc"), pct: questPct(q) };
  return null;
}

/* Mission du jour : la même pour toute la journée, choisie d'après la date. */
function dailyIndexFor(day) {
  let h = 0;
  for (const ch of day) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return h % DAILY_MISSIONS.length;
}

function currentDaily() {
  const day = todayKey();
  if (!state.daily || state.daily.day !== day || !DAILY_MISSIONS[state.daily.idx]) {
    state.daily = { day, idx: dailyIndexFor(day), done: false, swapped: false };
  }
  return state.daily;
}

function renderDaily() {
  const d = currentDaily();
  const m = DAILY_MISSIONS[d.idx];
  const box = $("daily-box");
  box.classList.toggle("done", d.done);
  $("daily-icon").textContent = d.done ? "✅" : m.icon;
  $("daily-text").textContent = missionText(m);
  const doneBtn = $("daily-done-btn");
  doneBtn.disabled = d.done;
  doneBtn.textContent = d.done ? T("Fait aujourd'hui ✓") : T("✓ C'est fait (+{xp} XP)", { xp: BONUS.daily });
  const swap = $("daily-swap-btn");
  swap.classList.toggle("hidden", d.done || d.swapped);
}

function completeDaily() {
  const d = currentDaily();
  if (d.done) return;
  unlockAudio();
  const before = renderStatus();
  d.done = true;
  state.bonusXp += BONUS.daily;
  bumpStreak();
  addLog(T("🎯 Objectif du jour réussi : {text} (+{xp} XP)", { text: missionText(DAILY_MISSIONS[d.idx]), xp: BONUS.daily }));
  beep(2, 988);
  vibrate([50, 30, 50]);
  toast(T("🎯 Objectif du jour réussi ! +{xp} XP", { xp: BONUS.daily }));
  afterProgressChange(before);
  renderDaily();
}

function swapDaily() {
  const d = currentDaily();
  if (d.done || d.swapped) return;
  d.idx = (d.idx + 1 + Math.floor(Math.random() * (DAILY_MISSIONS.length - 1))) % DAILY_MISSIONS.length;
  d.swapped = true;
  saveState();
  renderDaily();
  toast(T("🔀 Nouvelle mission pour aujourd'hui"));
}

function setupDaily() {
  $("daily-done-btn").addEventListener("click", completeDaily);
  $("daily-swap-btn").addEventListener("click", swapDaily);
}

/* ---------- Rendu ---------- */
function renderStatus() {
  const xp = computeXp();
  const level = Math.floor(xp / XP_PER_LEVEL) + 1;
  const xpInLevel = xp % XP_PER_LEVEL;
  const pct = Math.round((xpInLevel / XP_PER_LEVEL) * 100);
  const name = levelName(level);
  const streak = currentStreak();
  const done = state.completed.length;
  const questPctAll = Math.round((done / QUESTS.length) * 100);

  $("status-bar").textContent = T("Niveau {level} • {xp} XP • Série : {streak} {days}", { level, xp, streak, days: streak > 1 ? T("jours") : T("jour") });
  $("level-name").textContent = name;
  $("xp-fill").style.width = `${pct}%`;
  $("xp-fill").parentElement.setAttribute("aria-valuenow", String(pct));
  $("xp-next").textContent = T("{a} / {b} XP avant le niveau {next}", { a: xpInLevel, b: XP_PER_LEVEL, next: level + 1 });
  $("stat-quests").textContent = `${done}/${QUESTS.length}`;
  $("stat-pct").textContent = `${questPctAll} %`;
  $("stat-streak").textContent = `${streak} 🔥`;
  $("stat-sprints").textContent = String(state.sprints);
  $("quest-pct").textContent = `${questPctAll} %`;
  $("quest-fill").style.width = `${questPctAll}%`;
  renderHome();
  renderDaily();
  return level;
}

function logoEl(q, extraClass = "") {
  const wrap = document.createElement("div");
  const st = questState(q);
  const c = badgeColor(q.id);
  wrap.className = `badge-logo ${st} ${extraClass}`.trim();
  wrap.style.setProperty("--c1", c.from);
  wrap.style.setProperty("--c2", c.to);
  wrap.style.setProperty("--p", String(questPct(q)));
  wrap.dataset.id = q.id;
  wrap.innerHTML = badgeSvg(q.id);
  return wrap;
}

function renderHome() {
  // Étagère de badges
  const shelf = $("badge-shelf");
  shelf.innerHTML = "";
  QUESTS.forEach((q) => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "shelf-item";
    const st = questState(q);
    const tierTxt = q.tiers && tierIndex(q) > 1 ? T(", palier {tier}", { tier: tierName(tierIndex(q) - 1) }) : "";
    b.setAttribute("aria-label", `${q.title} : ${T(STATE_LABEL[st])}${st === "progress" ? ` (${questPct(q)} %)` : ""}${tierTxt}. ${T("Voir le parcours")}`);
    b.title = `${q.title} • ${T(STATE_LABEL[st])}`;
    const name = document.createElement("span");
    name.className = "shelf-name";
    name.textContent = q.title;
    b.append(logoEl(q), name);
    if (q.tiers && tierIndex(q) > 1) {
      const m = document.createElement("span");
      m.className = `mini-medal t${tierIndex(q) - 1}`;
      m.textContent = tierName(tierIndex(q) - 1)[0];
      b.appendChild(m);
    }
    b.addEventListener("click", () => openQuest(q.id));
    shelf.appendChild(b);
  });
  $("shelf-count").textContent = T("{a} / {b} obtenus", { a: state.completed.length, b: QUESTS.length });

  // Prochain objectif
  const g = nextGoal();
  const box = $("next-goal");
  box.innerHTML = "";
  if (!g) {
    box.innerHTML = `<div class="goal-text"><strong>${T("Tout est débloqué 🎉")}</strong><span class="small muted">${T("Tu as tous les badges et tous les paliers suivis ici.")}</span></div>`;
  } else {
    const c = badgeColor(g.q.id);
    box.style.setProperty("--c1", c.from);
    box.style.setProperty("--c2", c.to);
    const t = document.createElement("div");
    t.className = "goal-text";
    t.innerHTML = `<span class="eyebrow">${T("Prochain objectif")}</span>`;
    const strong = document.createElement("strong");
    strong.textContent = g.title;
    const span = document.createElement("span");
    span.className = "small muted";
    span.textContent = g.text;
    const bar = document.createElement("div");
    bar.className = "goal-bar";
    bar.innerHTML = `<div style="width:${g.pct}%"></div>`;
    t.append(strong, span, bar);
    const open = document.createElement("button");
    open.type = "button";
    open.className = "secondary small-btn";
    open.textContent = T("Voir le parcours");
    open.addEventListener("click", () => openQuest(g.q.id));
    box.append(logoEl(g.q, "sm"), t, open);
  }

  // Lien profil
  const user = slug(state.user);
  const link = $("profile-btn");
  link.href = user ? PROFILE_URL(user) : "#git-box";
  link.target = user ? "_blank" : "";
}

function openQuest(id) {
  const det = document.querySelector(`details.quest-help[data-id="${id}"]`);
  const item = det && det.closest(".quest-item");
  if (!item) return;
  det.open = true;
  item.scrollIntoView({ behavior: reducedMotion() ? "auto" : "smooth", block: "start" });
  const sum = det.querySelector("summary");
  if (sum) sum.focus({ preventScroll: true });
  item.classList.remove("glow");
  void item.offsetWidth;
  item.classList.add("glow");
}

function renderMedals(q, container) {
  const ti = tierIndex(q);
  const n = getCount(q);
  const wrap = document.createElement("div");
  wrap.className = "tiers";

  const medals = document.createElement("div");
  medals.className = "medals";
  q.tiers.forEach((v, i) => {
    const m = document.createElement("div");
    m.className = `medal t${i}${i < ti ? " on" : ""}`;
    m.title = `${tierName(i)} : ${v} ${qx(q, "unit")}`;
    m.innerHTML = `<span class="medal-disc">${v >= 1000 ? Math.round(v / 1000) + "k" : v}</span><small>${tierName(i)}</small>`;
    medals.appendChild(m);
  });

  const counter = document.createElement("div");
  counter.className = "counter";
  const minus = document.createElement("button");
  minus.type = "button";
  minus.className = "secondary step-btn";
  minus.textContent = "−";
  minus.setAttribute("aria-label", T("Retirer 1 ({title})", { title: q.title }));
  const input = document.createElement("input");
  input.type = "number";
  input.min = "0";
  input.inputMode = "numeric";
  input.value = String(n);
  input.setAttribute("aria-label", `${qx(q, "unit")} (${q.title})`);
  const plus = document.createElement("button");
  plus.type = "button";
  plus.className = "secondary step-btn";
  plus.textContent = "+";
  plus.setAttribute("aria-label", T("Ajouter 1 ({title})", { title: q.title }));
  minus.addEventListener("click", () => setCount(q, getCount(q) - 1));
  plus.addEventListener("click", () => setCount(q, getCount(q) + 1));
  input.addEventListener("change", () => setCount(q, parseInt(input.value, 10) || 0));
  const label = document.createElement("span");
  label.className = "small muted";
  label.textContent = ti < q.tiers.length ? T("{unit} • {tier} à {n}", { unit: qx(q, "unit"), tier: tierName(ti), n: q.tiers[ti] }) : T("{unit} • palier Or atteint 🏆", { unit: qx(q, "unit") });
  counter.append(minus, input, plus, label);

  wrap.append(medals, counter);
  container.appendChild(wrap);
}

function renderQuests() {
  const list = $("quest-list");
  const openIds = new Set([...list.querySelectorAll("details[open]")].map((d) => d.dataset.id));
  list.innerHTML = "";

  QUESTS.forEach((q) => {
    const st = questState(q);
    const c = badgeColor(q.id);
    const li = document.createElement("li");
    li.className = `quest-item ${st}`;
    li.style.setProperty("--c1", c.from);
    li.style.setProperty("--c2", c.to);

    const main = document.createElement("div");
    main.className = "quest-main";

    const body = document.createElement("div");
    body.className = "quest-body";
    const head = document.createElement("div");
    head.className = "quest-head";
    const title = document.createElement("div");
    title.className = "quest-title";
    title.textContent = q.title;
    const pill = document.createElement("span");
    pill.className = `state-pill ${st}`;
    pill.textContent = T(STATE_LABEL[st]);
    head.append(title, pill);
    const desc = document.createElement("div");
    desc.className = "quest-desc";
    desc.textContent = qx(q, "desc");
    const tags = document.createElement("div");
    tags.className = "tags";
    const [cls, kindFr] = KIND_LABEL[q.kind];
    const label = T(kindFr);
    tags.innerHTML = `<span class="tag xp">+${q.xp} XP</span><span class="tag ${cls}">${label}</span><span class="tag">${T("{a}/{b} étapes", { a: stepsDone(q), b: q.steps.length })}</span>`;
    body.append(head, desc, tags);
    if (q.tiers) renderMedals(q, body);

    const doneLabel = document.createElement("label");
    doneLabel.className = "done-toggle";
    const box = document.createElement("input");
    box.type = "checkbox";
    box.checked = st === "done";
    box.setAttribute("aria-label", T("Badge {title} obtenu", { title: q.title }));
    box.addEventListener("change", () => toggleQuest(q, box.checked));
    const boxText = document.createElement("span");
    boxText.textContent = T("Obtenu");
    doneLabel.append(box, boxText);

    main.append(logoEl(q), body, doneLabel);

    const help = document.createElement("details");
    help.className = "quest-help";
    help.dataset.id = q.id;
    if (openIds.has(q.id)) help.open = true;
    const sum = document.createElement("summary");
    sum.textContent = T("Parcours pas à pas");
    const ol = document.createElement("ol");
    ol.className = "steps";
    q.steps.forEach((s, i) => {
      const it = document.createElement("li");
      const lab = document.createElement("label");
      const cb = document.createElement("input");
      cb.type = "checkbox";
      cb.checked = isDone(q) || !!stepsOf(q)[i];
      cb.addEventListener("change", () => toggleStep(q, i, cb.checked));
      const txt = document.createElement("span");
      txt.textContent = qx(q, "steps")[i] || s;
      lab.append(cb, txt);
      it.appendChild(lab);
      ol.appendChild(it);
    });
    const warn = document.createElement("div");
    warn.className = "warn-box";
    warn.textContent = `🔔 ${qx(q, "warn")}`;
    help.append(sum, ol, warn);
    if (q.action) {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "full quest-action";
      b.textContent = qx(q, "action");
      b.addEventListener("click", () => { unlockAudio(); q.action.run(); $("timer-box").scrollIntoView({ behavior: "smooth", block: "center" }); });
      help.appendChild(b);
    }

    if (q.id === "galaxy_brain") help.appendChild(galaxyGuide());
    li.append(main, help);
    list.appendChild(li);
  });
}

/* ---------- Guide Galaxy Brain : où trouver des questions sans réponse ---------- */
const GALAXY_TOPICS = [
  { label: "Git", q: "git" },
  { label: "GitHub Pages", q: "github pages" },
  { label: "HTML / CSS", q: "css" },
  { label: "JavaScript", q: "javascript" },
  { label: "Python", q: "python" },
  { label: "GitHub Actions", q: "github actions" }
];
const discussionSearch = (q) => `https://github.com/search?q=${encodeURIComponent(`is:open is:unanswered ${q}`)}&type=discussions&s=created&o=desc`;

function galaxyGuide() {
  const box = document.createElement("div");
  box.className = "galaxy-guide";
  const h = document.createElement("h3");
  h.textContent = T("🧭 Où trouver des questions auxquelles répondre");
  const p = document.createElement("p");
  p.className = "small muted";
  p.textContent = T("Ces liens ouvrent les Discussions GitHub encore sans réponse, les plus récentes d'abord. Choisis un sujet que tu connais.");
  const links = document.createElement("div");
  links.className = "galaxy-links";
  const community = document.createElement("a");
  community.href = "https://github.com/orgs/community/discussions";
  community.textContent = T("🌍 Communauté GitHub (toutes les questions)");
  links.appendChild(community);
  GALAXY_TOPICS.forEach((t) => {
    const a = document.createElement("a");
    a.href = discussionSearch(t.q);
    a.textContent = t.label;
    links.appendChild(a);
  });
  links.querySelectorAll("a").forEach((a) => { a.target = "_blank"; a.rel = "noopener"; });
  const tips = document.createElement("ul");
  tips.className = "galaxy-tips small";
  [
    "Lis toute la question et teste ta réponse avant de l'envoyer.",
    "Donne la solution étape par étape, avec un petit exemple de code si besoin.",
    "Cite la documentation officielle quand tu peux.",
    "Reviens voir : si la personne répond, aide-la jusqu'au bout. C'est elle qui marque ta réponse comme acceptée."
  ].forEach((txt) => {
    const li = document.createElement("li");
    li.textContent = T(txt);
    tips.appendChild(li);
  });
  box.append(h, p, links, tips);
  return box;
}

/* ---------- Célébration ---------- */
function celebrate(id) {
  document.querySelectorAll(`.badge-logo[data-id="${id}"]`).forEach((el) => {
    el.classList.remove("pop");
    void el.offsetWidth;
    el.classList.add("pop");
  });
  if (reducedMotion()) return;
  const target = document.querySelector(`.quest-item .badge-logo[data-id="${id}"]`) || document.querySelector(`.badge-logo[data-id="${id}"]`);
  if (!target) return;
  const r = target.getBoundingClientRect();
  const c = badgeColor(id);
  const colors = [c.from, c.to, "#ffffff", "#fde047"];
  for (let i = 0; i < 18; i++) {
    const p = document.createElement("span");
    p.className = "confetti";
    const angle = (Math.PI * 2 * i) / 18;
    const dist = 40 + Math.random() * 40;
    p.style.left = `${r.left + r.width / 2}px`;
    p.style.top = `${r.top + r.height / 2}px`;
    p.style.background = colors[i % colors.length];
    p.style.setProperty("--dx", `${Math.cos(angle) * dist}px`);
    p.style.setProperty("--dy", `${Math.sin(angle) * dist}px`);
    document.body.appendChild(p);
    setTimeout(() => p.remove(), 900);
  }
}

function afterProgressChange(beforeLevel) {
  saveState();
  const after = renderStatus();
  if (after > beforeLevel) {
    const name = levelName(after);
    setTimeout(() => toast(T("🎉 Niveau {level} : {name} !", { level: after, name })), 900);
    beep(3, 1318);
  }
  renderQuests();
  renderLog();
}

function completeQuest(q, quiet = false) {
  if (isDone(q)) return;
  state.completed.push(q.id);
  state.steps[q.id] = q.steps.map(() => true);
  bumpStreak();
  addLog(T("✅ Badge « {title} » obtenu (+{xp} XP)", { title: q.title, xp: q.xp }));
  if (quiet) return; // la synchro GitHub regroupe ses nouveautés dans une seule alerte
  beep(2, 1046);
  vibrate([60, 40, 60]);
  toast(T("+{xp} XP • {title} débloqué !", { title: q.title, xp: q.xp }));
  notify(T("🏅 {title} débloqué", { title: q.title }), T("Vérifie qu'il apparaît bien sur ton profil GitHub."));
}

function toggleQuest(q, checked) {
  unlockAudio();
  const before = renderStatus();
  if (checked) {
    completeQuest(q);
    if (q.tiers && getCount(q) < q.tiers[0]) state.counts[q.id] = q.tiers[0];
  } else {
    state.completed = state.completed.filter((id) => id !== q.id);
    if (q.tiers) state.counts[q.id] = Math.min(getCount(q), q.tiers[0] - 1);
    addLog(T("↩️ Badge « {title} » décoché", { title: q.title }));
  }
  afterProgressChange(before);
  if (checked) celebrate(q.id);
}

function toggleStep(q, i, checked) {
  const before = renderStatus();
  const arr = stepsOf(q).slice();
  arr[i] = checked;
  state.steps[q.id] = arr;
  if (checked) bumpStreak();
  afterProgressChange(before);
  if (checked && stepsDone(q) === q.steps.length && !isDone(q)) toast(T("Toutes les étapes de {title} sont faites : coche « Obtenu » dès que le badge apparaît.", { title: q.title }));
}

function setCount(q, value) {
  unlockAudio();
  const before = renderStatus();
  const prevTier = tierIndex(q);
  state.counts[q.id] = Math.max(0, Math.min(1000000, Math.floor(value) || 0));
  const newTier = q.tiers.filter((v) => state.counts[q.id] >= v).length;
  let celebrateIt = false;
  if (newTier >= 1 && !isDone(q)) { completeQuest(q); celebrateIt = true; }
  else if (newTier > prevTier && prevTier >= 1) {
    const name = tierName(newTier - 1);
    addLog(T("🏅 {title} : palier {tier} atteint (+{xp} XP)", { title: q.title, tier: name, xp: TIER_XP }));
    toast(`🏅 ${q.title} ${name} !`);
    notify(`🏅 ${q.title} ${name}`, T("Palier {tier} atteint : {n} {unit}.", { tier: name, n: state.counts[q.id], unit: qx(q, "unit") }));
    beep(3, 1175);
    vibrate([60, 40, 60, 40, 120]);
    bumpStreak();
    celebrateIt = true;
  }
  afterProgressChange(before);
  if (celebrateIt) celebrate(q.id);
}

function renderLog() {
  const list = $("log-list");
  list.innerHTML = "";
  if (!state.log.length) {
    const li = document.createElement("li");
    li.className = "empty";
    li.textContent = T("Rien pour l'instant. Chaque quête, sprint et note s'affiche ici.");
    list.appendChild(li);
    return;
  }
  state.log.slice(0, 50).forEach((entry) => {
    const d = new Date(entry.t);
    const li = document.createElement("li");
    const time = document.createElement("time");
    time.dateTime = d.toISOString();
    time.textContent = `${pad(d.getDate())}/${pad(d.getMonth() + 1)} ${nowHHMM(d)}`;
    li.append(time, document.createTextNode(entry.text));
    list.appendChild(li);
  });
}

/* ---------- Chrono (basé sur l'heure de fin : reste juste même en arrière-plan) ---------- */
function formatTime(sec) {
  const s = Math.max(0, Math.ceil(sec));
  return `${pad(Math.floor(s / 60))}:${pad(s % 60)}`;
}

function secondsLeft() {
  const t = state.timer;
  if (!t) return null;
  if (t.pausedLeft != null) return t.pausedLeft;
  return (t.endAt - Date.now()) / 1000;
}

function renderTimer() {
  const el = $("countdown");
  const t = state.timer;
  const left = secondsLeft();
  el.classList.remove("warn", "urgent", "done");
  renderHomeTimer(t, left);
  if (!t) {
    el.textContent = "05:00";
    $("timer-label").textContent = T("Prêt");
    $("pause-btn").textContent = T("⏸️ Pause");
    document.title = "BadgeQuest Offline";
    return;
  }
  el.textContent = formatTime(left);
  if (left <= 0) el.classList.add("done");
  else if (left <= 60) el.classList.add("urgent");
  else if (left <= 120) el.classList.add("warn");
  const paused = t.pausedLeft != null && left > 0;
  $("pause-btn").textContent = paused ? T("▶️ Reprendre") : T("⏸️ Pause");
  $("timer-label").textContent = left <= 0
    ? T("{label} terminé", { label: T(t.label) })
    : T("{label}{paused} • fin prévue à {time}", { label: T(t.label), paused: paused ? T(" (en pause)") : "", time: nowHHMM(new Date(Date.now() + left * 1000)) });
  document.title = left > 0 ? `${formatTime(left)} • BadgeQuest` : "BadgeQuest Offline";
}

function renderHomeTimer(t, left) {
  const box = $("home-timer");
  const running = t && left > 0;
  box.classList.toggle("running", !!running);
  box.classList.toggle("urgent", !!running && left <= 60);
  $("home-timer-value").textContent = running ? formatTime(left) : "--:--";
  $("home-timer-label").textContent = running
    ? `${T(t.label)}${t.pausedLeft != null ? T(" (en pause)") : ""}`
    : T("Aucun chrono en cours");
  $("home-timer-btn").textContent = running ? T("Voir le chrono") : T("⚡ Sprint 5 min");
}

function tick() {
  const left = secondsLeft();
  if (left == null) return;
  if (left <= 60 && left > 0 && !warnedOneMinute && state.timer.total > 60) {
    warnedOneMinute = true;
    beep(1, 660);
    vibrate(200);
    toast(T("⚠️ Plus qu'une minute !"), true);
    announce(T("Plus qu'une minute."));
    if (document.hidden) notify(T("⚠️ Plus qu'une minute"), T("{label} : ferme l'issue ou la PR maintenant.", { label: T(state.timer.label) }));
  }
  // 5 dernières secondes : un petit bip et une petite vibration par seconde.
  if (left > 0 && left <= 5 && state.timer.pausedLeft == null) {
    const sec = Math.ceil(left);
    if (sec !== lastCountdownBeep) {
      lastCountdownBeep = sec;
      beep(1, 1046, 0.08);
      vibrate(40);
    }
  }
  if (left <= 0 && state.timer.pausedLeft == null) {
    finishCountdown();
    return;
  }
  renderTimer();
}

function startCountdown(seconds, label) {
  unlockAudio();
  clearInterval(timerInterval);
  warnedOneMinute = false;
  lastCountdownBeep = null;
  requestWakeLock();
  state.timer = { endAt: Date.now() + seconds * 1000, pausedLeft: null, total: seconds, label };
  addLog(T("⏱️ {label} lancé à {start} (fin {end})", { label: T(label), start: nowHHMM(), end: nowHHMM(new Date(state.timer.endAt)) }));
  saveState();
  renderLog();
  renderTimer();
  timerInterval = setInterval(tick, 250);
  toast(T("{label} : c'est parti !", { label: T(label) }));
  announce(T("{label} lancé. Fin prévue à {time}.", { label: T(label), time: nowHHMM(new Date(state.timer.endAt)) }));
}

function finishCountdown() {
  clearInterval(timerInterval);
  const label = state.timer.label;
  state.timer.pausedLeft = 0;
  state.sprints += 1;
  state.bonusXp += BONUS.sprint;
  bumpStreak();
  addLog(T("🏁 {label} terminé à {time} (+{xp} XP)", { label: T(label), time: nowHHMM(), xp: BONUS.sprint }));
  saveState();
  renderTimer();
  renderStatus();
  renderLog();
  releaseWakeLock();
  alarm();
  vibrate(ALARM_VIBRATION);
  $("timer-box").classList.remove("flash");
  void $("timer-box").offsetWidth;
  $("timer-box").classList.add("flash");
  toast(T("⏰ Temps écoulé !"), true);
  announce(T("Temps écoulé. {label} terminé.", { label: T(label) }));
  notify(T("⏰ Temps écoulé"), T("{label} terminé. Vérifie que l'issue ou la PR est bien fermée.", { label: T(label) }));
}

function togglePause() {
  const t = state.timer;
  if (!t || secondsLeft() <= 0) return;
  if (t.pausedLeft != null) {
    t.endAt = Date.now() + t.pausedLeft * 1000;
    t.pausedLeft = null;
    timerInterval = setInterval(tick, 250);
    requestWakeLock();
  } else {
    t.pausedLeft = secondsLeft();
    clearInterval(timerInterval);
    releaseWakeLock();
  }
  announce(t.pausedLeft != null ? T("Chrono en pause, {time} restantes.", { time: formatTime(t.pausedLeft) }) : T("Chrono relancé."));
  saveState();
  renderTimer();
}

function resetCountdown() {
  clearInterval(timerInterval);
  releaseWakeLock();
  state.timer = null;
  saveState();
  renderTimer();
}

function resumeTimerAfterLoad() {
  const t = state.timer;
  if (!t) return;
  if (t.pausedLeft != null) { renderTimer(); return; }
  if (secondsLeft() <= 0) {
    // Le chrono s'est terminé pendant que l'appli était fermée.
    finishCountdown();
    return;
  }
  warnedOneMinute = secondsLeft() <= 60;
  timerInterval = setInterval(tick, 250);
  requestWakeLock();
  renderTimer();
}

/* ---------- Générateur de commandes Git ---------- */
const clean = (v) => String(v || "").trim().replace(/["`$\\]/g, "");
const slug = (v) => clean(v).replace(/\s+/g, "-");

function cmdValues() {
  return {
    user: slug(state.user) || "VOTRE_PSEUDO",
    repo: slug(state.repo) || "badgequest-offline",
    branch: slug(state.branch) || "feat/quest-timer",
    coName: clean(state.coName) || T("Prénom Nom"),
    coEmail: clean(state.coEmail) || T("email@exemple.com")
  };
}

const GIT_COMMANDS = {
  config: {
    hint: "À faire une seule fois par ordinateur. Mets l'e-mail vérifié de ton compte GitHub (ou ton adresse noreply, visible dans Settings > Emails).",
    build: (v) => `git config --global user.name "${v.user}"
git config --global user.email "${T("ton-email-verifie@exemple.com")}"
git config --global init.defaultBranch main`
  },
  init: {
    hint: "Crée d'abord le dépôt PUBLIC vide sur github.com/new (sans README), puis lance ces commandes dans le dossier du projet.",
    build: (v) => `git init
git add .
git commit -m "${T("feat: première version de BadgeQuest Offline")}"
git branch -M main
git remote add origin https://github.com/${v.user}/${v.repo}.git
git push -u origin main`
  },
  branch: {
    hint: "Modifie au moins un fichier avant le commit. Ensuite, ouvre le lien de comparaison pour créer la PR.",
    build: (v) => `git switch main
git pull
git switch -c ${v.branch}
# ${T("… fais ta modification, puis :")}
git add .
git commit -m "${T("feat: amélioration du chrono")}"
git push -u origin ${v.branch}
# ${T("Ouvre la PR :")} https://github.com/${v.user}/${v.repo}/compare/${v.branch}?expand=1`
  },
  coauthor: {
    hint: "Seulement avec l'accord du co-auteur. Son e-mail doit être lié à son compte GitHub.",
    build: (v) => `git switch main
git pull
git switch -c ${v.branch}-coauteur
# ${T("… faites la modification ensemble, puis :")}
git add .
git commit -m "${T("feat: amélioration écrite à deux")}" -m "Co-authored-by: ${v.coName} <${v.coEmail}>"
git push -u origin ${v.branch}-coauteur
# ${T("Ouvre la PR :")} https://github.com/${v.user}/${v.repo}/compare/${v.branch}-coauteur?expand=1`
  },
  sync: {
    hint: "Après avoir fusionné la PR sur GitHub : récupère main et supprime la branche locale.",
    build: (v) => `git switch main
git pull
git branch -d ${v.branch}`
  },
  check: {
    hint: "Badge absent ? L'e-mail affiché doit apparaître dans github.com/settings/emails.",
    build: () => `git config user.email
git log -3 --format="%h %an <%ae> %s"`
  }
};

let currentCmdKey = null;

function renderCommand() {
  if (!currentCmdKey) return;
  const def = GIT_COMMANDS[currentCmdKey];
  lastCommand = def.build(cmdValues());
  $("git-output").textContent = lastCommand;
  let hint = T(def.hint);
  if (!state.user.trim() && currentCmdKey !== "check") hint = T("⚠️ Renseigne ton pseudo GitHub. ") + hint;
  if (currentCmdKey === "coauthor" && (!state.coName.trim() || !state.coEmail.trim())) hint = T("⚠️ Renseigne le nom et l'e-mail du co-auteur. ") + hint;
  $("cmd-hint").textContent = hint;
  document.querySelectorAll("[data-cmd]").forEach((b) => b.classList.toggle("active", b.dataset.cmd === currentCmdKey));
}

function fallbackCopy(text) {
  const ta = document.createElement("textarea");
  ta.value = text;
  ta.setAttribute("readonly", "");
  ta.style.cssText = "position:fixed;top:0;left:0;opacity:0;";
  document.body.appendChild(ta);
  ta.select();
  ta.setSelectionRange(0, text.length);
  let ok = false;
  try { ok = document.execCommand("copy"); } catch (e) { ok = false; }
  document.body.removeChild(ta);
  return ok;
}

function selectOutput() {
  const range = document.createRange();
  range.selectNodeContents($("git-output"));
  const sel = window.getSelection();
  sel.removeAllRanges();
  sel.addRange(range);
}

async function copyCommand() {
  if (!lastCommand) { toast(T("Choisis d'abord une commande."), true); return; }
  let ok = false;
  if (navigator.clipboard && window.isSecureContext) {
    try { await navigator.clipboard.writeText(lastCommand); ok = true; } catch (e) { ok = false; }
  }
  if (!ok) ok = fallbackCopy(lastCommand);
  if (ok) {
    toast(T("📋 Commande copiée !"));
  } else {
    selectOutput();
    toast(T("Copie bloquée : le texte est sélectionné, fais Ctrl+C (ou Copier)."), true);
  }
}

function setupGitHelper() {
  const fields = { "gh-user": "user", "gh-repo": "repo", "gh-branch": "branch", "co-name": "coName", "co-email": "coEmail" };
  Object.entries(fields).forEach(([id, key]) => {
    const input = $(id);
    input.value = state[key] || "";
    input.addEventListener("input", () => {
      state[key] = input.value;
      saveState();
      renderCommand();
      if (key === "user") { $("sync-user").value = input.value; renderHome(); renderSync(); }
    });
  });
  document.querySelectorAll("[data-cmd]").forEach((btn) => {
    btn.addEventListener("click", () => {
      currentCmdKey = btn.dataset.cmd;
      renderCommand();
    });
  });
  $("copy-cmd-btn").addEventListener("click", copyCommand);
}

/* ---------- Export / import ---------- */
function exportJson(auto = false) {
  state.backup.lastAt = Date.now();
  const data = JSON.stringify(Object.assign({ app: "BadgeQuest Offline", exportedAt: new Date().toISOString() }, state), null, 2);
  const blob = new Blob([data], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `badgequest-sauvegarde-${todayKey()}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  addLog(auto ? T("💾 Sauvegarde automatique de la semaine") : T("💾 Progression exportée"));
  saveState();
  renderLog();
  renderBackup();
  toast(auto ? T("💾 Sauvegarde de la semaine téléchargée : garde-la au chaud !") : T("💾 Sauvegarde téléchargée"));
}

/* ---------- Sauvegarde automatique chaque semaine ----------
   Le navigateur ne peut pas écrire un fichier tout seul : on télécharge la sauvegarde
   au premier geste (toucher, clic, touche) quand la dernière a 7 jours ou plus. */
const BACKUP_EVERY_MS = 7 * 24 * 60 * 60 * 1000;
let backupArmed = false;

const backupDue = (lastAt, now = Date.now()) => !lastAt || now - lastAt >= BACKUP_EVERY_MS;

function autoBackupIfDue(now = Date.now()) {
  if (!state.backup.auto || !backupDue(state.backup.lastAt, now)) return false;
  exportJson(true);
  return true;
}

function armAutoBackup() {
  if (backupArmed || TEST_MODE || !state.backup.auto || !backupDue(state.backup.lastAt)) return;
  backupArmed = true;
  const run = () => {
    ["pointerdown", "keydown"].forEach((ev) => document.removeEventListener(ev, run, true));
    backupArmed = false;
    setTimeout(() => autoBackupIfDue(), 300);
  };
  ["pointerdown", "keydown"].forEach((ev) => document.addEventListener(ev, run, true));
}

function renderBackup() {
  const b = state.backup;
  $("backup-toggle").checked = b.auto;
  const el = $("backup-status");
  const day = (ms) => formatDay(new Date(ms).toISOString());
  if (!b.lastAt) el.textContent = b.auto ? T("Aucune sauvegarde pour l'instant : la première se fera à ton prochain geste dans l'appli.") : T("Aucune sauvegarde pour l'instant.");
  else el.textContent = T("Dernière sauvegarde : {date}", { date: day(b.lastAt) }) + (b.auto ? T(" • prochaine vers le {date}", { date: day(b.lastAt + BACKUP_EVERY_MS) }) : "");
}

function setupBackup() {
  $("backup-toggle").addEventListener("change", (e) => {
    state.backup.auto = e.target.checked;
    saveState();
    renderBackup();
    toast(state.backup.auto ? T("💾 Sauvegarde automatique chaque semaine activée") : T("Sauvegarde automatique coupée"));
    armAutoBackup();
  });
  renderBackup();
  armAutoBackup();
  document.addEventListener("visibilitychange", () => { if (!document.hidden) armAutoBackup(); });
}
function hasUnsafeKeys(o, d = 0) {
  if (d > 24 || !o || typeof o !== "object") return d > 24;
  if (Array.isArray(o)) return o.some((x) => hasUnsafeKeys(x, d + 1));
  for (const k of Object.getOwnPropertyNames(o)) {
    if (k === "__proto__" || k === "constructor" || k === "prototype") return true;
    if (hasUnsafeKeys(o[k], d + 1)) return true;
  }
  return false;
}

function importJson(file) {
  if (!file) return;
  if (file.size > 1024 * 1024) { toast(T("Fichier trop gros pour une sauvegarde."), true); return; }
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const data = JSON.parse(reader.result);
      if (!data || typeof data !== "object" || Array.isArray(data) || hasUnsafeKeys(data) || !Array.isArray(data.completed)) throw new Error("format");
      delete data.app;
      delete data.exportedAt;
      clearInterval(timerInterval);
      state = normalizeState(data);
      addLog(T("📥 Progression importée"));
      saveState();
      renderAll();
      resumeTimerAfterLoad();
      toast(T("📥 Progression restaurée !"));
    } catch (e) {
      toast(T("Ce fichier n'est pas une sauvegarde BadgeQuest valide."), true);
    }
  };
  reader.onerror = () => toast(T("Lecture du fichier impossible."), true);
  reader.readAsText(file);
}

let resetArmed = null;
function resetAll() {
  const btn = $("reset-all-btn");
  if (!resetArmed) {
    btn.textContent = T("⚠️ Appuie encore pour confirmer");
    resetArmed = setTimeout(() => { resetArmed = null; btn.textContent = T("🗑️ Tout réinitialiser"); }, 4000);
    return;
  }
  clearTimeout(resetArmed);
  resetArmed = null;
  btn.textContent = T("🗑️ Tout réinitialiser");
  clearInterval(timerInterval);
  state = defaultState();
  saveState();
  renderAll();
  toast(T("Progression remise à zéro."));
}

/* ---------- Journal ---------- */
function setupLog() {
  $("log-form").addEventListener("submit", (e) => {
    e.preventDefault();
    const input = $("log-input");
    const text = input.value.trim();
    if (!text) return;
    addLog(`📝 ${text}`);
    const today = todayKey();
    if (state.notesToday.day !== today) state.notesToday = { day: today, count: 0 };
    if (state.notesToday.count < BONUS.notesPerDay) {
      state.notesToday.count += 1;
      state.bonusXp += BONUS.note;
    }
    bumpStreak();
    input.value = "";
    saveState();
    renderLog();
    renderStatus();
  });
  $("clear-log-btn").addEventListener("click", () => {
    state.log = [];
    saveState();
    renderLog();
  });
}

/* ---------- PWA ---------- */
function setupPwa() {
  if ("serviceWorker" in navigator && /^https?:$/.test(location.protocol) && !TEST_MODE) {
    navigator.serviceWorker.register("sw.js").catch((e) => console.warn("Service worker non enregistré :", e));
  }
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    deferredInstall = e;
    $("install-btn").classList.remove("hidden");
  });
  $("install-btn").addEventListener("click", async () => {
    if (!deferredInstall) return;
    deferredInstall.prompt();
    await deferredInstall.userChoice.catch(() => null);
    deferredInstall = null;
    $("install-btn").classList.add("hidden");
  });
  window.addEventListener("appinstalled", () => toast("📲 Application installée !"));
}

function refreshNotifBtn() {
  const btn = $("notif-btn");
  if (!("Notification" in window)) return;
  if (Notification.permission === "granted") btn.textContent = T("🔔 Notifications actives");
  else if (Notification.permission === "denied") btn.textContent = T("🔕 Notifications bloquées");
  else btn.textContent = T("🔔 Activer les notifications");
}

function setupNotifications() {
  const btn = $("notif-btn");
  if (!("Notification" in window)) {
    btn.classList.add("hidden");
    $("reminder-row").classList.add("hidden");
    return;
  }
  refreshNotifBtn();
  btn.addEventListener("click", async () => {
    if (Notification.permission === "default") {
      try { await Notification.requestPermission(); } catch (e) { /* ignoré */ }
    } else if (Notification.permission === "denied") {
      toast(T("Autorise les notifications dans les réglages du navigateur."), true);
    } else {
      notify("🔔 Test BadgeQuest", T("Les notifications fonctionnent."));
    }
    refreshNotifBtn();
  });
}

/* ---------- Rappel quotidien (notification locale) ----------
   Sans serveur, le navigateur ne peut prévenir que si l'appli est ouverte ou en arrière-plan. */
function checkReminder() {
  const r = state.reminder;
  if (!r.on) return;
  const today = todayKey();
  if (r.lastDay === today || nowHHMM() < r.time) return;
  r.lastDay = today;
  saveState();
  if (state.streak.lastDay === today) return; // déjà actif aujourd'hui
  const g = nextGoal();
  const d = currentDaily();
  const body = !d.done ? T("Objectif du jour : {text}", { text: missionText(DAILY_MISSIONS[d.idx]) }) : g ? T("Prochain objectif : {title}. {text}", { title: g.title, text: g.text }) : T("Passe voir ta progression.");
  notify(T("🎯 C'est l'heure de ta quête GitHub"), body);
  toast(T("🎯 Rappel : {what}", { what: g ? g.title : T("ta quête du jour") }));
}

function setupReminder() {
  const on = $("reminder-toggle");
  const time = $("reminder-time");
  on.checked = state.reminder.on;
  time.value = state.reminder.time;
  on.addEventListener("change", async () => {
    state.reminder.on = on.checked;
    if (on.checked && "Notification" in window && Notification.permission === "default") {
      try { await Notification.requestPermission(); } catch (e) { /* ignoré */ }
      refreshNotifBtn();
    }
    if (on.checked) {
      state.reminder.lastDay = nowHHMM() >= state.reminder.time ? todayKey() : null;
      toast(T("⏰ Rappel chaque jour à {time}", { time: state.reminder.time }));
    }
    saveState();
  });
  time.addEventListener("change", () => {
    if (!/^\d{2}:\d{2}$/.test(time.value)) return;
    state.reminder.time = time.value;
    state.reminder.lastDay = nowHHMM() >= time.value ? todayKey() : null;
    saveState();
  });
  setInterval(checkReminder, 30000);
}

/* ---------- Thèmes : automatique, clair, sombre, néon, pastel, sombre profond ---------- */
const THEMES = [
  { id: "auto", icon: "🌓", label: "Thème automatique", hint: "Suit le réglage de l'appareil" },
  { id: "light", icon: "☀️", label: "Thème clair", hint: "Fond blanc" },
  { id: "dark", icon: "🌙", label: "Thème sombre", hint: "Bleu nuit" },
  { id: "neon", icon: "⚡", label: "Néon", hint: "Noir, rose et cyan électriques" },
  { id: "pastel", icon: "🌸", label: "Pastel", hint: "Clair et doux, rose et lavande" },
  { id: "deep", icon: "🌑", label: "Sombre profond", hint: "Noir pur, économise la batterie (OLED)" }
];
const THEME_COLOR = { light: "#f6f7fb", dark: "#0b0f1a", neon: "#07030f", pastel: "#fbf6fb", deep: "#000000" };
const themeById = (id) => THEMES.find((t) => t.id === id) || THEMES[0];

function systemIsLight() {
  return !!(window.matchMedia && window.matchMedia("(prefers-color-scheme: light)").matches);
}

function applyTheme() {
  document.documentElement.dataset.theme = state.theme;
  const th = themeById(state.theme);
  const label = T(th.label);
  const btn = $("theme-btn");
  btn.textContent = th.icon;
  btn.title = T("{label} (cliquer pour changer)", { label });
  btn.setAttribute("aria-label", T("{label}. Changer de thème", { label }));
  const key = state.theme === "auto" ? (systemIsLight() ? "light" : "dark") : state.theme;
  document.querySelector('meta[name="theme-color"]').setAttribute("content", THEME_COLOR[key]);
  renderThemeMenu();
}

function renderThemeMenu() {
  const list = $("theme-options");
  list.innerHTML = "";
  THEMES.forEach((th) => {
    const label = document.createElement("label");
    label.className = "theme-option";
    label.dataset.theme = th.id;
    const input = document.createElement("input");
    input.type = "radio";
    input.name = "theme";
    input.value = th.id;
    input.checked = state.theme === th.id;
    input.addEventListener("change", () => chooseTheme(th.id));
    const sw = document.createElement("span");
    sw.className = `theme-swatch sw-${th.id}`;
    sw.setAttribute("aria-hidden", "true");
    const txt = document.createElement("span");
    txt.className = "theme-text";
    const strong = document.createElement("strong");
    strong.textContent = `${th.icon} ${T(th.label)}`;
    const small = document.createElement("small");
    small.textContent = T(th.hint);
    txt.append(strong, small);
    label.append(input, sw, txt);
    list.appendChild(label);
  });
}

function chooseTheme(id) {
  state.theme = themeById(id).id;
  saveState();
  applyTheme();
  toast(T(themeById(state.theme).label));
}

function toggleThemeMenu(open) {
  const menu = $("theme-menu");
  const btn = $("theme-btn");
  const show = open == null ? menu.classList.contains("hidden") : open;
  menu.classList.toggle("hidden", !show);
  btn.setAttribute("aria-expanded", String(show));
  if (show) {
    const checked = menu.querySelector("input:checked");
    if (checked) checked.focus();
  }
}

function setupTheme() {
  $("theme-btn").addEventListener("click", (e) => { e.stopPropagation(); toggleThemeMenu(); });
  $("theme-close-btn").addEventListener("click", () => { toggleThemeMenu(false); $("theme-btn").focus(); });
  document.addEventListener("click", (e) => {
    if (!$("theme-menu").classList.contains("hidden") && !e.target.closest("#theme-menu")) toggleThemeMenu(false);
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !$("theme-menu").classList.contains("hidden")) { toggleThemeMenu(false); $("theme-btn").focus(); }
  });
  if (window.matchMedia) {
    const mq = window.matchMedia("(prefers-color-scheme: light)");
    if (mq.addEventListener) mq.addEventListener("change", applyTheme);
  }
}

/* ---------- Synchronisation avec GitHub (API publique, sans connexion) ----------
   Lit seulement des données publiques. C'est une estimation : GitHub attribue les vrais badges. */
const API = "https://api.github.com";
const PROJECT_REPO = "DarkAngelDaoud/badgequest-offline";
const SYNC_COOLDOWN_MS = 60 * 1000;          // pas plus d'une synchro manuelle par minute
const AUTO_SYNC_AFTER_MS = 15 * 60 * 1000;   // synchro auto à l'ouverture si la dernière a plus de 15 min
let syncing = false;
let netOnline = navigator.onLine !== false; // mis à jour par les événements online / offline
let syncPending = false;                    // une synchro attend le retour d'Internet
let offlineRetry = { timer: null, count: 0 };
const RESUME_DELAY_MS = TEST_MODE ? 50 : 1500;   // laisse la connexion se stabiliser
const OFFLINE_RETRY_MS = [30, 90, 300].map((s) => s * 1000); // GitHub injoignable alors qu'on se croit en ligne
const isOnline = () => netOnline;

class SyncError extends Error {
  constructor(message, kind) { super(message); this.kind = kind; }
}

async function ghGet(path) {
  let res;
  try {
    res = await fetch(API + path, { headers: { Accept: "application/vnd.github+json" } });
  } catch (e) {
    throw new SyncError(T("Pas de connexion à GitHub. Tes derniers chiffres sont gardés."), "offline");
  }
  if (res.status === 404) throw new SyncError(T("Pseudo GitHub introuvable. Vérifie l'orthographe."), "user");
  if (res.status === 403 || res.status === 429) {
    const reset = Number(res.headers.get("x-ratelimit-reset"));
    const when = reset ? T(" Réessaie après {time}.", { time: nowHHMM(new Date(reset * 1000)) }) : T(" Réessaie dans quelques minutes.");
    throw new SyncError(T("GitHub limite le nombre de synchros.") + when, "limit");
  }
  if (!res.ok) throw new SyncError(T("GitHub a répondu une erreur ({status}).", { status: res.status }), "http");
  return res.json();
}

async function fetchGithubStats(user) {
  const u = encodeURIComponent(user);
  const q = (s) => encodeURIComponent(s).replace(/%20/g, "+");
  // 1. PR fusionnées (Pull Shark) + les 100 plus récentes pour l'historique
  const merged = await ghGet(`/search/issues?q=${q(`author:${user} type:pr is:merged`)}&per_page=100&sort=created&order=desc`);
  // 2. Étoiles du meilleur dépôt (Starstruck)
  const repos = await ghGet(`/users/${u}/repos?per_page=100&type=owner&sort=updated`);
  let best = { stars: 0, name: "" };
  (Array.isArray(repos) ? repos : []).forEach((r) => {
    if (r && r.stargazers_count > best.stars) best = { stars: r.stargazers_count, name: String(r.name || "") };
  });
  // 3. Issue ou PR fermée moins de 5 min après son ouverture (Quickdraw)
  const closed = await ghGet(`/search/issues?q=${q(`author:${user} is:closed`)}&per_page=100&sort=created&order=desc`);
  const quick = (closed.items || []).find((it) => it.closed_at && (Date.parse(it.closed_at) - Date.parse(it.created_at)) < 5 * 60 * 1000);
  // 4. Étoiles du projet BadgeQuest (pour le bouton « Mettre une étoile »)
  let projectStars = null;
  try {
    const p = await ghGet(`/repos/${PROJECT_REPO}`);
    projectStars = Number(p.stargazers_count);
    if (!Number.isFinite(projectStars)) projectStars = null;
  } catch (e) {
    if (e.kind === "limit" || e.kind === "offline") throw e;
  }
  // 5. Commits avec une ligne Co-authored-by (Pair Extraordinaire, estimation)
  let coCommits = null;
  try {
    const co = await ghGet(`/search/commits?q=${q(`author:${user} co-authored-by`)}&per_page=1`);
    coCommits = Number(co.total_count) || 0;
  } catch (e) {
    if (e.kind !== "http") throw e; // recherche de commits parfois indisponible : on l'ignore
  }
  return {
    mergedPrs: Number(merged.total_count) || 0,
    prs: compactPrs(merged.items),
    bestStars: best.stars,
    bestRepo: best.name,
    quickdraw: !!quick,
    quickUrl: quick ? String(quick.html_url || "") : "",
    projectStars,
    coCommits
  };
}

/* Garde l'essentiel de chaque PR (titre, lien, dépôt, date de fusion) pour l'historique. */
function compactPrs(items) {
  return (Array.isArray(items) ? items : [])
    .map((it) => {
      const repo = String(it.repository_url || "").split("/repos/")[1] || "";
      const url = String(it.html_url || "");
      return {
        n: Number(it.number) || 0,
        title: String(it.title || "").slice(0, 140),
        url: /^https:\/\/github\.com\//.test(url) ? url : "",
        repo,
        at: (it.pull_request && it.pull_request.merged_at) || it.closed_at || it.created_at || null
      };
    })
    .filter((p) => p.url && p.at)
    .sort((a, b) => Date.parse(b.at) - Date.parse(a.at));
}

/* ---------- Historique des PR fusionnées ---------- */
const HISTORY_SHORT = 8;
let historyExpanded = false;

function formatDay(iso) {
  const d = new Date(iso);
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`;
}

function renderHistory() {
  const list = $("pr-list");
  const more = $("pr-more-btn");
  const info = $("pr-info");
  list.innerHTML = "";
  const s = state.sync || {};
  const prs = s.data && Array.isArray(s.data.prs) ? s.data.prs : null;
  if (!prs || !prs.length) {
    const li = document.createElement("li");
    li.className = "empty";
    li.textContent = prs ? T("Aucune PR fusionnée trouvée pour ce pseudo.") : T("Clique sur « 🔄 Synchroniser » pour voir tes dernières PR fusionnées.");
    list.appendChild(li);
    more.classList.add("hidden");
    info.textContent = "";
    return;
  }
  const shown = historyExpanded ? prs.slice(0, 30) : prs.slice(0, HISTORY_SHORT);
  shown.forEach((p) => {
    const li = document.createElement("li");
    const a = document.createElement("a");
    a.href = p.url;
    a.target = "_blank";
    a.rel = "noopener";
    a.textContent = p.title || `PR #${p.n}`;
    const meta = document.createElement("span");
    meta.className = "pr-meta small muted";
    const time = document.createElement("time");
    time.dateTime = p.at;
    time.textContent = formatDay(p.at);
    meta.append(document.createTextNode(T("{repo} #{n} • fusionnée le ", { repo: p.repo, n: p.n })), time);
    li.append(a, meta);
    list.appendChild(li);
  });
  more.classList.toggle("hidden", prs.length <= HISTORY_SHORT);
  more.textContent = historyExpanded ? T("Afficher moins") : T("Afficher plus ({n})", { n: Math.min(prs.length, 30) });
  more.setAttribute("aria-expanded", String(historyExpanded));
  const total = s.data.mergedPrs || prs.length;
  info.textContent = T(total > 1 ? "{n} PR fusionnées au total" : "{n} PR fusionnée au total", { n: total }) + (s.user ? T(" pour {user}", { user: s.user }) : "");
}

/* Où en est chaque badge : 0 = pas obtenu, 1 = obtenu (ou palier de base), 2+ = Bronze, Argent, Or. */
function badgeLevels() {
  const levels = {};
  QUESTS.forEach((q) => { levels[q.id] = q.tiers ? Math.max(tierIndex(q), isDone(q) ? 1 : 0) : isDone(q) ? 1 : 0; });
  return levels;
}

/* Badges et paliers gagnés entre deux relevés. */
function newBadges(before, after) {
  return QUESTS.filter((q) => (after[q.id] || 0) > (before[q.id] || 0)).map((q) => ({ id: q.id, tier: after[q.id] }));
}

/* « Pull Shark Argent », ou juste « Quickdraw » pour un badge sans paliers. */
function badgeLabel(it) {
  const q = questById(it.id);
  return q.tiers && it.tier >= 2 ? `${q.title} ${tierName(it.tier - 1)}` : q.title;
}

/* Une seule alerte pour tout ce que la synchro vient de trouver : notification, son, vibration, bandeau. */
function alertNewBadges(items) {
  if (!items.length) return;
  const names = items.map(badgeLabel).join(", ");
  state.lastAlert = { at: Date.now(), items, seen: false };
  saveState();
  renderBadgeAlert();
  const title = items.length > 1 ? T("🏅 {n} nouveaux badges !", { n: items.length }) : T("🏅 Nouveau badge : {name} !", { name: names });
  toast(title);
  announce(title);
  if (!state.badgeAlert) return;
  playNotes([1046, 1318, 1568, 2093].map((f, i) => ({ f, at: i * 0.11, d: i === 3 ? 0.4 : 0.12, v: 0.18 })), "triangle");
  vibrate([80, 50, 80, 50, 200]);
  notify(title, T("Trouvé par la synchro GitHub : {names}. Va voir ton profil !", { names }));
}

function renderBadgeAlert() {
  const box = $("badge-alert");
  const a = state.lastAlert;
  const show = !!(a && !a.seen && a.items.length);
  box.classList.toggle("hidden", !show);
  if (!show) return;
  const d = new Date(a.at);
  $("badge-alert-text").textContent = T("Nouveau grâce à la synchro du {date} : {names}", { date: `${pad(d.getDate())}/${pad(d.getMonth() + 1)}`, names: a.items.map(badgeLabel).join(", ") });
}

function applySync(data) {
  const before = renderStatus();
  const levelsBefore = badgeLevels();
  const firstSync = !(state.sync && state.sync.at);
  const toCelebrate = [];
  const setTo = (id, value) => {
    const q = questById(id);
    const prevTier = tierIndex(q);
    const wasDone = isDone(q);
    state.counts[id] = Math.max(0, value);
    const tier = q.tiers.filter((v) => state.counts[id] >= v).length;
    if (tier >= 1 && !wasDone) { completeQuest(q, true); toCelebrate.push(id); }
    else if (tier > prevTier && prevTier >= 1) {
      addLog(T("🏅 {title} : palier {tier} atteint (+{xp} XP)", { title: q.title, tier: tierName(tier - 1), xp: TIER_XP }));
      toCelebrate.push(id);
    }
  };
  setTo("pull_shark", data.mergedPrs);
  setTo("starstruck", data.bestStars);
  if (data.coCommits > 0 && getCount(questById("pair_extraordinaire")) < 1) setTo("pair_extraordinaire", 1);
  if (data.quickdraw && !isDone(questById("quickdraw"))) { completeQuest(questById("quickdraw"), true); toCelebrate.push("quickdraw"); }
  if (data.mergedPrs >= 1 && !isDone(questById("yolo"))) {
    // Indice seulement : YOLO demande une PR fusionnée sans revue, ce que l'API publique ne dit pas.
    addLog(T("💡 Tu as des PR fusionnées : si l'une l'a été sans revue, coche YOLO."));
  }
  state.sync = { at: Date.now(), user: state.user, data, error: null };
  addLog(T("🔄 Synchro GitHub : {n} PR fusionnées, ⭐ {stars} max", { n: data.mergedPrs, stars: data.bestStars }));
  afterProgressChange(before);
  const found = newBadges(levelsBefore, badgeLevels());
  // Première synchro : on rattrape tout l'historique d'un coup, ce n'est pas une « nouveauté ».
  if (found.length && !firstSync) alertNewBadges(found);
  toCelebrate.forEach((id) => celebrate(id));
}

async function syncGithub(manual = false) {
  const user = slug(state.user);
  if (syncing) return;
  if (!user) {
    if (manual) {
      toast(T("Renseigne d'abord ton pseudo GitHub."), true);
      $("sync-user").focus();
    }
    return;
  }
  if (!isOnline()) {
    syncPending = true;
    if (manual) toast(T("📴 Hors ligne : la synchro se lancera toute seule au retour d'Internet."));
    renderSync();
    return;
  }
  const last = state.sync && state.sync.at;
  if (manual && last && Date.now() - last < SYNC_COOLDOWN_MS && state.sync.user === state.user) {
    toast(T("Synchro déjà faite il y a moins d'une minute."));
    return;
  }
  syncing = true;
  renderSync();
  try {
    const data = await fetchGithubStats(user);
    applySync(data);
    syncPending = false;
    clearTimeout(offlineRetry.timer);
    offlineRetry = { timer: null, count: 0 };
    if (manual) toast(T("🔄 Synchronisé avec GitHub"));
  } catch (e) {
    const msg = e instanceof SyncError ? e.message : T("La synchro a échoué. Réessaie plus tard.");
    state.sync = Object.assign({}, state.sync || {}, { error: msg, errorAt: Date.now() });
    saveState();
    if (e.kind === "offline") scheduleOfflineRetry();
    if (manual) toast(msg, true);
  } finally {
    syncing = false;
    renderSync();
  }
}

/* GitHub injoignable : on note la synchro en attente et on réessaie un peu plus tard (3 fois). */
function scheduleOfflineRetry() {
  syncPending = true;
  clearTimeout(offlineRetry.timer);
  if (offlineRetry.count >= OFFLINE_RETRY_MS.length || !isOnline()) return; // le retour d'Internet prendra le relais
  const wait = OFFLINE_RETRY_MS[offlineRetry.count++];
  offlineRetry.timer = setTimeout(() => syncGithub(false), wait);
}

function setOnline(on) {
  const was = netOnline;
  netOnline = on;
  document.documentElement.classList.toggle("is-offline", !on);
  renderOffline();
  renderSync();
  if (!on && was) {
    announce(T("📴 Connexion perdue : l'appli continue de marcher hors ligne."));
    return;
  }
  if (on && !was) {
    const last = state.sync && state.sync.at;
    const stale = !last || Date.now() - last > AUTO_SYNC_AFTER_MS;
    if (!(syncPending || stale) || !slug(state.user)) { toast(T("🌐 De retour en ligne")); return; }
    offlineRetry = { timer: null, count: 0 };
    toast(T("🌐 De retour en ligne : synchro relancée"));
    setTimeout(() => { if (isOnline()) syncGithub(false); }, RESUME_DELAY_MS);
  }
}

function renderOffline() {
  const el = $("offline-note");
  el.classList.toggle("hidden", isOnline());
  if (isOnline()) return;
  el.textContent = syncPending
    ? T("📴 Hors ligne : la synchro attend Internet et se relancera toute seule. Ta progression reste enregistrée ici.")
    : T("📴 Hors ligne : tout marche sur cet appareil. La synchro GitHub reprendra avec Internet.");
}

function renderSync() {
  const s = state.sync || {};
  const d = s.data;
  const btn = $("sync-btn");
  btn.disabled = syncing;
  btn.setAttribute("aria-busy", String(syncing));
  btn.textContent = syncing ? T("⏳ Synchronisation…") : !isOnline() ? T("📴 En attente d'Internet") : T("🔄 Synchroniser");
  renderOffline();
  const status = $("sync-status");
  if (s.at) {
    const dt = new Date(s.at);
    status.textContent = T("Dernière synchro : {date} à {time}", { date: `${pad(dt.getDate())}/${pad(dt.getMonth() + 1)}`, time: nowHHMM(dt) }) + (s.user && s.user !== state.user ? T(" (pour {user})", { user: s.user }) : "");
  } else {
    status.textContent = T("Jamais synchronisé");
  }
  const err = $("sync-error");
  err.textContent = s.error || "";
  err.classList.toggle("hidden", !s.error);

  renderHistory();
  renderForecast();
  renderChart();
  renderCalendar();
  renderStar();
  renderFriends();
  const chips = $("sync-chips");
  chips.innerHTML = "";
  if (!d) return;
  const add = (id, label, value) => {
    const c = badgeColor(id);
    const el = document.createElement("span");
    el.className = "sync-chip";
    el.style.setProperty("--c1", c.from);
    el.style.setProperty("--c2", c.to);
    const b = document.createElement("strong");
    b.textContent = value;
    el.append(b, document.createTextNode(" " + label));
    chips.appendChild(el);
  };
  add("pull_shark", T("PR fusionnées"), String(d.mergedPrs));
  add("starstruck", d.bestRepo ? T("étoiles max ({repo})", { repo: d.bestRepo }) : T("étoiles max"), String(d.bestStars));
  add("quickdraw", T("Quickdraw repéré"), d.quickdraw ? "✓" : "✗");
  if (d.coCommits != null) add("pair_extraordinaire", T("commits co-écrits"), String(d.coCommits));
}

/* ---------- Prévision : date estimée du prochain palier de Pull Shark ----------
   Rythme = PR fusionnées sur les 30 derniers jours (ou depuis la 1re PR si elle est plus récente, 7 jours minimum). */
const FORECAST_DAYS = 30;
const DAY_MS = 24 * 60 * 60 * 1000;

function forecastPullShark(mergedPrs, prs, now = new Date()) {
  const q = questById("pull_shark");
  const total = Math.max(0, Number(mergedPrs) || 0);
  const tierIdx = q.tiers.findIndex((v) => v > total);
  if (tierIdx < 0) return { done: true };
  const target = q.tiers[tierIdx];
  const t = now.getTime();
  const dates = (Array.isArray(prs) ? prs : []).map((p) => Date.parse(p.at)).filter((d) => Number.isFinite(d) && d <= t);
  const oldest = dates.length ? Math.min(...dates) : t;
  const from = Math.max(t - FORECAST_DAYS * DAY_MS, oldest);
  const days = Math.max(7, (t - from) / DAY_MS);
  const recent = dates.filter((d) => d >= t - FORECAST_DAYS * DAY_MS).length;
  const perDay = recent / days;
  const remaining = target - total;
  const out = { done: false, target, tier: tierIdx, remaining, perDay, date: null, days: null };
  if (perDay > 0) {
    out.days = Math.ceil(remaining / perDay);
    out.date = new Date(t + out.days * DAY_MS);
  }
  return out;
}

const decimal = (n) => (LANG === "en" ? n.toFixed(1) : n.toFixed(1).replace(".", ","));

function renderForecast() {
  const el = $("forecast");
  const d = state.sync && state.sync.data;
  el.classList.toggle("hidden", !d);
  if (!d) return;
  const f = forecastPullShark(d.mergedPrs, d.prs);
  if (f.done) { el.textContent = T("🏆 Pull Shark Or atteint : le palier maximum !"); return; }
  const name = `Pull Shark ${f.tier ? tierName(f.tier) : ""}`.trim();
  const head = T("📈 {name} ({target} PR) : encore {n} PR", { name, target: f.target, n: f.remaining });
  if (!f.date) { el.textContent = head + T(". Fusionne une PR pour lancer la prévision."); return; }
  const pace = f.perDay >= 1 ? T("≈ {n} PR/jour", { n: decimal(f.perDay) }) : T("≈ {n} PR/semaine", { n: decimal(f.perDay * 7) });
  const when = f.days <= 1 ? T("dès demain") : T("vers le {date}", { date: formatDay(f.date.toISOString()) });
  el.textContent = head + T(", {when} à ton rythme ({pace}).", { when, pace });
}

/* ---------- Graphique : PR fusionnées par semaine ---------- */
const CHART_WEEKS = 8;

function weekStart(d) {
  const x = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); // lundi
  return x;
}

/* Compte les PR par semaine (lundi → dimanche) sur les 8 dernières semaines. */
function weeklyCounts(prs, now = new Date()) {
  const first = weekStart(now);
  first.setDate(first.getDate() - 7 * (CHART_WEEKS - 1));
  const weeks = [];
  for (let i = 0; i < CHART_WEEKS; i++) {
    const start = new Date(first);
    start.setDate(first.getDate() + 7 * i);
    weeks.push({ start, count: 0 });
  }
  (prs || []).forEach((p) => {
    const t = new Date(p.at);
    if (isNaN(t)) return;
    const i = Math.floor((weekStart(t) - first) / (7 * 864e5) + 0.01);
    if (i >= 0 && i < CHART_WEEKS) weeks[i].count += 1;
  });
  return weeks;
}

const shortDay = (d) => `${pad(d.getDate())}/${pad(d.getMonth() + 1)}`;

function renderChart() {
  const box = $("pr-chart");
  const summary = $("chart-summary");
  const table = $("chart-table");
  const s = state.sync || {};
  const prs = s.data && Array.isArray(s.data.prs) ? s.data.prs : null;
  $("chart-wrap").classList.toggle("hidden", !prs || !prs.length);
  if (!prs || !prs.length) { box.innerHTML = ""; return; }

  const weeks = weeklyCounts(prs);
  const max = Math.max(1, ...weeks.map((w) => w.count));
  const total = weeks.reduce((a, w) => a + w.count, 0);
  const thisWeek = weeks[weeks.length - 1].count;
  summary.textContent = T("{a} cette semaine • {b} sur {w} semaines", { a: thisWeek, b: total, w: CHART_WEEKS });

  // Graduation « ronde » de l'axe vertical
  const step = max <= 4 ? 1 : max <= 10 ? 2 : max <= 25 ? 5 : 10;
  const top = Math.ceil(max / step) * step;
  const W = 320, H = 150, L = 26, R = 6, PT = 14, B = 22;
  const plotW = W - L - R, plotH = H - PT - B;
  const slot = plotW / CHART_WEEKS;
  const bw = Math.min(26, slot - 8);
  const y = (v) => PT + plotH - (v / top) * plotH;
  const maxIdx = weeks.reduce((bi, w, i) => (w.count > weeks[bi].count ? i : bi), 0);

  let svg = `<svg viewBox="0 0 ${W} ${H}" class="chart-svg" role="img" aria-labelledby="chart-title chart-summary">`;
  for (let v = 0; v <= top; v += step) {
    svg += `<line class="grid" x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}"/>`;
    svg += `<text class="axis" x="${L - 6}" y="${y(v) + 3.5}" text-anchor="end">${v}</text>`;
  }
  weeks.forEach((w, i) => {
    const cx = L + slot * i + slot / 2;
    const x = cx - bw / 2;
    const h = (w.count / top) * plotH;
    const base = PT + plotH;
    if (w.count > 0) {
      const r = Math.min(4, h, bw / 2);
      svg += `<path class="bar${i === weeks.length - 1 ? " current" : ""}" d="M${x},${base} V${base - h + r} Q${x},${base - h} ${x + r},${base - h} H${x + bw - r} Q${x + bw},${base - h} ${x + bw},${base - h + r} V${base} Z"/>`;
    }
    // Étiquettes choisies : la meilleure semaine et la semaine en cours
    if (w.count > 0 && (i === maxIdx || i === weeks.length - 1)) {
      svg += `<text class="value" x="${cx}" y="${base - h - 4}" text-anchor="middle">${w.count}</text>`;
    }
    if (i % 2 === CHART_WEEKS % 2 || CHART_WEEKS <= 6) svg += `<text class="axis" x="${cx}" y="${H - 6}" text-anchor="middle">${shortDay(w.start)}</text>`;
    const end = new Date(w.start); end.setDate(end.getDate() + 6);
    const tip = T(w.count > 1 ? "Semaine du {a} au {b} : {n} PR fusionnées" : "Semaine du {a} au {b} : {n} PR fusionnée", { a: shortDay(w.start), b: shortDay(end), n: w.count });
    svg += `<rect class="hit" x="${L + slot * i}" y="${PT}" width="${slot}" height="${plotH + 4}" data-tip="${tip}" data-x="${cx}" data-y="${base - h}"/>`;
  });
  svg += `<line class="baseline" x1="${L}" x2="${W - R}" y1="${PT + plotH}" y2="${PT + plotH}"/></svg>`;
  box.innerHTML = svg + '<div class="chart-tip hidden" id="chart-tip" role="tooltip"></div>';

  // Infobulle au survol ou au toucher
  const tipEl = $("chart-tip");
  const svgEl = box.querySelector("svg");
  box.querySelectorAll(".hit").forEach((hit) => {
    const show = () => {
      const r = svgEl.getBoundingClientRect();
      const k = r.width / W;
      tipEl.textContent = hit.dataset.tip;
      tipEl.classList.remove("hidden");
      const left = Math.max(4, Math.min(r.width - tipEl.offsetWidth - 4, Number(hit.dataset.x) * k - tipEl.offsetWidth / 2));
      tipEl.style.left = `${left}px`;
      tipEl.style.top = `${Math.max(0, Number(hit.dataset.y) * k - tipEl.offsetHeight - 8)}px`;
      box.querySelectorAll(".hit").forEach((h) => h.classList.toggle("on", h === hit));
    };
    hit.addEventListener("pointerenter", show);
    hit.addEventListener("pointerdown", show);
  });
  box.addEventListener("pointerleave", () => { tipEl.classList.add("hidden"); box.querySelectorAll(".hit").forEach((h) => h.classList.remove("on")); });

  // Tableau équivalent (lecteurs d'écran)
  table.innerHTML = `<caption>${T("PR fusionnées par semaine")}</caption><tr><th scope="col">${T("Semaine du")}</th><th scope="col">${T("PR fusionnées")}</th></tr>` +
    weeks.map((w) => `<tr><td>${shortDay(w.start)}</td><td>${w.count}</td></tr>`).join("");
}

/* Nombre d'étoiles du projet, d'après la dernière synchro. */
function renderStar() {
  const d = state.sync && state.sync.data;
  const n = d && Number.isFinite(d.projectStars) ? d.projectStars : null;
  $("star-count").textContent = n == null ? "" : T(n > 1 ? "{n} étoiles pour l'instant" : "{n} étoile pour l'instant", { n });
}

/* ---------- Calendrier d'activité : une case par jour, couleur selon les PR fusionnées ---------- */
const CAL_WEEKS = 18;

/* { "2026-12-11": 3, … } : PR fusionnées par jour (heure locale). */
function prsByDay(prs) {
  const map = {};
  (prs || []).forEach((p) => {
    const t = new Date(p.at);
    if (isNaN(t)) return;
    const k = todayKey(t);
    map[k] = (map[k] || 0) + 1;
  });
  return map;
}

/* Série de contributions : jours d'affilée avec au moins une PR fusionnée.
   La série en cours compte jusqu'à aujourd'hui, ou jusqu'à hier si rien n'est encore fusionné aujourd'hui. */
function contributionStreak(byDay, now = new Date()) {
  const keyOf = (d) => todayKey(d);
  const day = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const today = !!byDay[keyOf(day)];
  if (!today) day.setDate(day.getDate() - 1);
  let current = 0;
  while (byDay[keyOf(day)]) { current += 1; day.setDate(day.getDate() - 1); }
  // Record : la plus longue suite de jours consécutifs dans les données
  const days = Object.keys(byDay).filter((k) => byDay[k] > 0).sort();
  let best = 0, run = 0, prev = null;
  days.forEach((k) => {
    const d = new Date(`${k}T12:00:00`);
    run = prev && Math.round((d - prev) / 864e5) === 1 ? run + 1 : 1;
    best = Math.max(best, run);
    prev = d;
  });
  return { current, best: Math.max(best, current), today };
}

function renderContribStreak(byDay) {
  const el = $("contrib-streak");
  const st = contributionStreak(byDay);
  const days = (n) => T(n > 1 ? "{n} jours" : "{n} jour", { n });
  el.classList.toggle("hot", st.current > 0);
  $("contrib-current").textContent = days(st.current);
  $("contrib-best").textContent = days(st.best);
  let hint = "";
  if (st.current > 0 && !st.today) hint = T("Fusionne une PR aujourd'hui pour garder ta série !");
  else if (st.current > 0 && st.current >= st.best) hint = T("C'est ton record, bravo !");
  else if (st.current === 0) hint = T("Fusionne une PR aujourd'hui pour lancer une série.");
  $("contrib-hint").textContent = hint;
  return st;
}

const calLevel = (n) => (n <= 0 ? 0 : n === 1 ? 1 : n <= 3 ? 2 : n <= 6 ? 3 : 4);

function renderCalendar() {
  const wrap = $("cal-wrap");
  const s = state.sync || {};
  const prs = s.data && Array.isArray(s.data.prs) ? s.data.prs : null;
  wrap.classList.toggle("hidden", !prs || !prs.length);
  const grid = $("cal-grid");
  grid.innerHTML = "";
  if (!prs || !prs.length) return;
  const byDay = prsByDay(prs);
  const today = new Date();
  const start = weekStart(today);
  start.setDate(start.getDate() - 7 * (CAL_WEEKS - 1));
  let active = 0;
  const months = $("cal-months");
  months.innerHTML = "";
  for (let wk = 0; wk < CAL_WEEKS; wk++) {
    const col = document.createElement("div");
    col.className = "cal-col";
    for (let d = 0; d < 7; d++) {
      const day = new Date(start);
      day.setDate(start.getDate() + wk * 7 + d);
      const cell = document.createElement("span");
      if (day > today) { cell.className = "cal-cell future"; col.appendChild(cell); continue; }
      const k = todayKey(day);
      const n = byDay[k] || 0;
      if (n) active += 1;
      cell.className = `cal-cell l${calLevel(n)}`;
      cell.title = T(n > 1 ? "{date} : {n} PR fusionnées" : n === 1 ? "{date} : {n} PR fusionnée" : "{date} : aucune PR", { date: formatDay(day), n });
      col.appendChild(cell);
    }
    grid.appendChild(col);
    // Nom du mois au-dessus de la première semaine qui le commence
    const first = new Date(start); first.setDate(start.getDate() + wk * 7);
    const m = document.createElement("span");
    if (wk === 0 || first.getDate() <= 7) m.textContent = first.toLocaleDateString(LANG === "en" ? "en-GB" : "fr-FR", { month: "short" });
    months.appendChild(m);
  }
  renderContribStreak(byDay);
  const summary = T("{n} jours avec au moins une PR fusionnée sur les {w} dernières semaines", { n: active, w: CAL_WEEKS });
  $("cal-summary").textContent = summary;
  grid.setAttribute("aria-label", summary);
}

function setupHistory() {
  $("pr-more-btn").addEventListener("click", () => {
    historyExpanded = !historyExpanded;
    renderHistory();
  });
}

function setupSync() {
  const input = $("sync-user");
  input.value = state.user || "";
  input.addEventListener("input", () => {
    state.user = input.value;
    $("gh-user").value = input.value;
    saveState();
    renderHome();
    renderCommand();
    renderSync();
  });
  $("sync-btn").addEventListener("click", () => syncGithub(true));
  const alertToggle = $("badge-alert-toggle");
  alertToggle.checked = state.badgeAlert;
  alertToggle.addEventListener("change", async () => {
    state.badgeAlert = alertToggle.checked;
    saveState();
    if (state.badgeAlert && "Notification" in window && Notification.permission === "default") {
      try { await Notification.requestPermission(); } catch (e) { /* ignoré */ }
      refreshNotifBtn();
    }
    toast(state.badgeAlert ? T("🔔 Alerte nouveau badge activée") : T("🔕 Alerte nouveau badge coupée"));
  });
  $("badge-alert-close").addEventListener("click", () => {
    if (state.lastAlert) state.lastAlert.seen = true;
    saveState();
    renderBadgeAlert();
  });
  window.addEventListener("online", () => setOnline(true));
  window.addEventListener("offline", () => setOnline(false));
  if (!isOnline()) setOnline(false);
  const last = state.sync && state.sync.at;
  if (!TEST_MODE && (!last || Date.now() - last > AUTO_SYNC_AFTER_MS)) setTimeout(() => syncGithub(false), 800);
}

/* ---------- Partager sa progression (image PNG) ---------- */
const SHARE_URL = "https://darkangeldaoud.github.io/badgequest-offline/";
let shareBlob = null;

function loadSvgImage(svg) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg.replace("<svg ", '<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256" '));
  });
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/* Dessine une carte 1080×1080 : pseudo, niveau, badges et chiffres clés. */
async function drawShareCard() {
  const S = 1080;
  const canvas = document.createElement("canvas");
  canvas.width = S;
  canvas.height = S;
  const ctx = canvas.getContext("2d");
  const font = (w, px) => `${w} ${px}px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif`;

  // Fond
  ctx.fillStyle = "#0b0f1a";
  ctx.fillRect(0, 0, S, S);
  const g1 = ctx.createRadialGradient(0, 0, 0, 0, 0, 700);
  g1.addColorStop(0, "#6d28d955"); g1.addColorStop(1, "#6d28d900");
  ctx.fillStyle = g1; ctx.fillRect(0, 0, S, S);
  const g2 = ctx.createRadialGradient(S, 120, 0, S, 120, 700);
  g2.addColorStop(0, "#0891b244"); g2.addColorStop(1, "#0891b200");
  ctx.fillStyle = g2; ctx.fillRect(0, 0, S, S);

  // En-tête
  const xp = computeXp();
  const level = Math.floor(xp / XP_PER_LEVEL) + 1;
  const lvlName = levelName(level);
  const user = slug(state.user);
  ctx.fillStyle = "#e8ecf6";
  ctx.font = font(800, 64);
  ctx.fillText("🏆 BadgeQuest", 72, 130);
  ctx.fillStyle = "#8d97ad";
  ctx.font = font(600, 38);
  ctx.fillText(user ? `@${user}` : T("Ma progression GitHub"), 72, 190);

  // Niveau + barre d'XP
  ctx.font = font(800, 40);
  const chip = T("{name} • Niv. {level}", { name: lvlName, level });
  const cw = ctx.measureText(chip).width + 56;
  const grad = ctx.createLinearGradient(72, 0, 72 + cw, 0);
  grad.addColorStop(0, "#7c3aed"); grad.addColorStop(1, "#2563eb");
  ctx.fillStyle = grad;
  roundRect(ctx, 72, 236, cw, 72, 36); ctx.fill();
  ctx.fillStyle = "#fff";
  ctx.fillText(chip, 100, 285);
  ctx.fillStyle = "#e8ecf6";
  ctx.font = font(700, 36);
  ctx.textAlign = "right";
  ctx.fillText(`${xp} XP`, S - 72, 285);
  ctx.textAlign = "left";
  ctx.fillStyle = "#222b3d";
  roundRect(ctx, 72, 334, S - 144, 18, 9); ctx.fill();
  const pct = (xp % XP_PER_LEVEL) / XP_PER_LEVEL;
  if (pct > 0) {
    const gb = ctx.createLinearGradient(72, 0, S - 72, 0);
    gb.addColorStop(0, "#f59e0b"); gb.addColorStop(1, "#ec4899");
    ctx.fillStyle = gb;
    roundRect(ctx, 72, 334, Math.max(18, (S - 144) * pct), 18, 9); ctx.fill();
  }

  // Badges : 4 en haut, 3 en bas
  const size = 150;
  const rows = [QUESTS.slice(0, 4), QUESTS.slice(4)];
  const imgs = await Promise.all(QUESTS.map((q) => loadSvgImage(badgeSvg(q.id)).catch(() => null)));
  let k = 0;
  rows.forEach((row, r) => {
    const gap = (S - 144 - row.length * size) / (row.length - 1 || 1);
    const offset = row.length === 3 ? (size + gap) / 2 : 0;
    const spread = row.length === 3 ? (S - 144 - offset * 2 - row.length * size) / (row.length - 1) : gap;
    row.forEach((q, i) => {
      const x = 72 + offset + i * (size + spread);
      const y = 400 + r * 250;
      const done = isDone(q);
      const img = imgs[k++];
      ctx.save();
      if (!done) ctx.globalAlpha = 0.28;
      if (img) ctx.drawImage(img, x, y, size, size);
      ctx.restore();
      if (done && q.tiers && tierIndex(q) > 1) {
        const t = tierIndex(q) - 1;
        ctx.fillStyle = ["#cd7f32", "#c0c0c0", "#ffd700"][t - 1] || "#cd7f32";
        ctx.beginPath(); ctx.arc(x + size - 14, y + 14, 26, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#111"; ctx.font = font(800, 26); ctx.textAlign = "center";
        ctx.fillText(tierName(t)[0], x + size - 14, y + 23);
      }
      ctx.textAlign = "center";
      ctx.fillStyle = done ? "#e8ecf6" : "#5d667b";
      ctx.font = font(700, q.title.length > 14 ? 22 : 26);
      ctx.fillText(q.title, x + size / 2, y + size + 40);
      ctx.textAlign = "left";
    });
  });

  // Chiffres clés
  const d = state.sync && state.sync.data;
  const stats = [
    [`${state.completed.length}/${QUESTS.length}`, T("badges")],
    [d ? String(d.mergedPrs) : String(getCount(questById("pull_shark"))), T("PR fusionnées")],
    [`${currentStreak()} 🔥`, T("jours de série")]
  ];
  const bw = (S - 144 - 2 * 24) / 3;
  stats.forEach(([v, label], i) => {
    const x = 72 + i * (bw + 24);
    ctx.fillStyle = "#121826";
    roundRect(ctx, x, 880, bw, 120, 24); ctx.fill();
    ctx.strokeStyle = "#252e42"; ctx.lineWidth = 2; ctx.stroke();
    ctx.textAlign = "center";
    ctx.fillStyle = "#e8ecf6"; ctx.font = font(800, 44);
    ctx.fillText(v, x + bw / 2, 940);
    ctx.fillStyle = "#8d97ad"; ctx.font = font(600, 24);
    ctx.fillText(label, x + bw / 2, 978);
    ctx.textAlign = "left";
  });

  ctx.fillStyle = "#8d97ad";
  ctx.font = font(600, 22);
  ctx.textAlign = "center";
  ctx.fillText(SHARE_URL.replace("https://", ""), S / 2, 1050);
  ctx.textAlign = "left";
  return canvas;
}

async function openShare() {
  const btn = $("share-btn");
  btn.disabled = true;
  try {
    const canvas = await drawShareCard();
    shareBlob = await new Promise((resolve) => canvas.toBlob(resolve, "image/png"));
    if (!shareBlob) throw new Error("image");
    const img = $("share-img");
    if (img.src.startsWith("blob:")) URL.revokeObjectURL(img.src);
    img.src = URL.createObjectURL(shareBlob);
    const canShareFiles = !!(navigator.canShare && navigator.canShare({ files: [new File([shareBlob], "badgequest.png", { type: "image/png" })] }));
    $("share-native-btn").classList.toggle("hidden", !canShareFiles);
    const dlg = $("share-dialog");
    if (dlg.showModal) dlg.showModal(); else dlg.setAttribute("open", "");
  } catch (e) {
    toast(T("Impossible de créer l'image sur ce navigateur."), true);
  } finally {
    btn.disabled = false;
  }
}

function shareText() {
  return T("Ma progression sur les badges GitHub : {a}/{b} badges 🏅 avec BadgeQuest {url}", { a: state.completed.length, b: QUESTS.length, url: SHARE_URL });
}

async function shareNative() {
  if (!shareBlob) return;
  const file = new File([shareBlob], "badgequest.png", { type: "image/png" });
  try {
    await navigator.share({ files: [file], title: "BadgeQuest", text: shareText() });
    addLog(T("📤 Progression partagée"));
    saveState();
    renderLog();
  } catch (e) { /* partage annulé */ }
}

function downloadShare() {
  if (!shareBlob) return;
  const url = URL.createObjectURL(shareBlob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `badgequest-${todayKey()}.png`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  toast(T("🖼️ Image téléchargée"));
}

async function copyShareText() {
  const text = shareText();
  let ok = false;
  if (navigator.clipboard && window.isSecureContext) {
    try { await navigator.clipboard.writeText(text); ok = true; } catch (e) { ok = false; }
  }
  if (!ok) ok = fallbackCopy(text);
  toast(ok ? T("📋 Texte copié, colle-le avec l'image !") : T("Copie impossible ici."), !ok);
}

function setupShare() {
  $("share-btn").addEventListener("click", openShare);
  $("share-native-btn").addEventListener("click", shareNative);
  $("share-download-btn").addEventListener("click", downloadShare);
  $("share-copy-btn").addEventListener("click", copyShareText);
  $("share-close-btn").addEventListener("click", () => { const d = $("share-dialog"); if (d.close) d.close(); else d.removeAttribute("open"); });
}

/* ---------- Accueil ---------- */
function setupHome() {
  $("profile-btn").addEventListener("click", (e) => {
    if (slug(state.user)) return; // le lien s'ouvre normalement
    e.preventDefault();
    toast(T("Renseigne d'abord ton pseudo GitHub."), true);
    $("git-box").scrollIntoView({ behavior: "smooth", block: "start" });
    setTimeout(() => $("gh-user").focus(), 400);
  });
  $("home-timer-btn").addEventListener("click", () => {
    if (!(state.timer && secondsLeft() > 0)) startCountdown(300, "Sprint Quickdraw 5 min");
    $("timer-box").scrollIntoView({ behavior: reducedMotion() ? "auto" : "smooth", block: "center" });
    $("timer-box").focus({ preventScroll: true });
  });
}

/* ---------- Langue (français / anglais) ---------- */
function applyLang() {
  setLang(state.lang || detectLang());
  const btn = $("lang-btn");
  const other = LANG === "fr" ? "en" : "fr";
  btn.textContent = other.toUpperCase();
  btn.setAttribute("lang", other);
  btn.setAttribute("aria-label", other === "en" ? "Switch to English" : "Passer en français");
  btn.title = btn.getAttribute("aria-label");
}

function setupLang() {
  $("lang-btn").addEventListener("click", () => {
    state.lang = LANG === "fr" ? "en" : "fr";
    saveState();
    renderAll();
    refreshNotifBtn();
    toast(LANG === "en" ? "🇬🇧 English" : "🇫🇷 Français");
  });
}

/* ---------- Raccourcis de l'icône (appui long sur l'appli installée) ----------
   index.html?raccourci=sprint | synchro | objectif */
/* ---------- Profil public : lien partageable ?profil=pseudo ---------- */
const PROFILE_PARAM = "profil";
const PROFILE_BADGES = ["pull_shark", "starstruck", "quickdraw"]; // ceux que l'API publique permet d'estimer
let profileShown = "";

const profileLink = (user) => `${SHARE_URL}?${PROFILE_PARAM}=${encodeURIComponent(user)}`;
const avatarUrl = (user) => `https://github.com/${encodeURIComponent(user)}.png?size=96`;

function readProfileParam() {
  const v = new URLSearchParams(location.search).get(PROFILE_PARAM);
  const user = v ? slug(v).slice(0, 39) : "";
  return /^[A-Za-z0-9-]+$/.test(user) ? user : "";
}

/* Palier estimé : 0 = pas encore, 1 = Base, 2 = Bronze… */
function estimateTier(id, n) {
  const q = questById(id);
  return q.tiers ? q.tiers.filter((v) => n >= v).length : (n ? 1 : 0);
}

/* Données publiques d'un pseudo. full = aussi Quickdraw et les 5 dernières PR (une recherche de plus). */
async function fetchPublicProfile(user, full = true) {
  const u = encodeURIComponent(user);
  const q = (s) => encodeURIComponent(s).replace(/%20/g, "+");
  const info = await ghGet(`/users/${u}`); // 404 si le pseudo n'existe pas
  const login = String(info.login || user);
  const merged = await ghGet(`/search/issues?q=${q(`author:${login} type:pr is:merged`)}&per_page=${full ? 5 : 1}&sort=created&order=desc`);
  const repos = await ghGet(`/users/${u}/repos?per_page=100&type=owner&sort=updated`);
  let best = { stars: 0, name: "" };
  (Array.isArray(repos) ? repos : []).forEach((r) => {
    if (r && r.stargazers_count > best.stars) best = { stars: r.stargazers_count, name: String(r.name || "") };
  });
  let quickdraw = null;
  if (full) {
    const closed = await ghGet(`/search/issues?q=${q(`author:${login} is:closed`)}&per_page=100&sort=created&order=desc`);
    quickdraw = (closed.items || []).some((it) => it.closed_at && (Date.parse(it.closed_at) - Date.parse(it.created_at)) < 5 * 60 * 1000);
  }
  return {
    user: login,
    name: String(info.name || "").slice(0, 80),
    mergedPrs: Number(merged.total_count) || 0,
    bestStars: best.stars,
    bestRepo: best.name,
    quickdraw,
    prs: full ? compactPrs(merged.items).slice(0, 5) : [],
    at: Date.now()
  };
}

/* Mon propre profil : on réutilise la dernière synchro, sans appel réseau. */
function ownProfileData(user) {
  const s = state.sync;
  if (!s || !s.data || slug(s.user || "").toLowerCase() !== user.toLowerCase()) return null;
  const d = s.data;
  return { user, name: "", mergedPrs: d.mergedPrs, bestStars: d.bestStars, bestRepo: d.bestRepo, quickdraw: d.quickdraw, prs: (d.prs || []).slice(0, 5), at: s.at };
}

function profileBadgeLine(id, p) {
  const q = questById(id);
  const li = document.createElement("li");
  li.className = "profile-badge";
  const logo = document.createElement("span");
  logo.className = "profile-logo";
  logo.innerHTML = badgeSvg(id);
  const text = document.createElement("span");
  const name = document.createElement("strong");
  name.textContent = q.title;
  const detail = document.createElement("small");
  let got;
  if (id === "quickdraw") {
    got = !!p.quickdraw;
    detail.textContent = p.quickdraw == null ? T("non vérifié") : got ? T("repéré ✓") : T("pas encore");
  } else {
    const n = id === "pull_shark" ? p.mergedPrs : p.bestStars;
    const t = estimateTier(id, n);
    got = t >= 1;
    const unit = qx(q, "unit");
    detail.textContent = got
      ? T("{n} {unit} • palier {tier}", { n, unit, tier: tierName(t - 1) })
      : T("{n} {unit} • pas encore ({goal} pour l'obtenir)", { n, unit, goal: q.tiers[0] });
  }
  li.classList.toggle("got", got);
  text.append(name, detail);
  li.append(logo, text);
  return li;
}

function renderProfile(p, status) {
  const user = profileShown;
  $("profile-avatar").src = avatarUrl(user);
  $("profile-title").textContent = T("Profil de {user}", { user: p ? p.user : user });
  $("profile-sub").textContent = p && p.name ? p.name : "@" + user;
  $("profile-gh-link").href = PROFILE_URL(user);
  $("profile-status").textContent = status || "";
  const list = $("profile-badges");
  list.innerHTML = "";
  const prs = $("profile-prs");
  prs.innerHTML = "";
  $("profile-prs-title").classList.toggle("hidden", !(p && p.prs && p.prs.length));
  if (!p) return;
  const got = PROFILE_BADGES.filter((id) => (id === "quickdraw" ? p.quickdraw : estimateTier(id, id === "pull_shark" ? p.mergedPrs : p.bestStars) >= 1)).length;
  $("profile-status").textContent = status || T("{n} badge(s) repéré(s) sur 3 vérifiables", { n: got });
  PROFILE_BADGES.forEach((id) => list.appendChild(profileBadgeLine(id, p)));
  (p.prs || []).forEach((pr) => {
    const li = document.createElement("li");
    const a = document.createElement("a");
    a.href = pr.url;
    a.target = "_blank";
    a.rel = "noopener";
    a.textContent = pr.title;
    const meta = document.createElement("small");
    meta.className = "muted";
    meta.textContent = ` ${pr.repo} • ${formatDay(pr.at)}`;
    li.append(a, meta);
    prs.appendChild(li);
  });
}

async function openProfile(user) {
  user = slug(user || "");
  if (!user) {
    toast(T("Renseigne d'abord ton pseudo GitHub."), true);
    $("sync-user").focus();
    return;
  }
  profileShown = user;
  const dlg = $("profile-dialog");
  if (!dlg.open) { if (dlg.showModal) dlg.showModal(); else dlg.setAttribute("open", ""); }
  const own = ownProfileData(user);
  if (own) { renderProfile(own); return; }
  if (!navigator.onLine) { renderProfile(null, T("Hors ligne : ce profil s'affichera avec Internet.")); return; }
  renderProfile(null, T("⏳ Lecture du profil sur GitHub…"));
  try {
    const p = await fetchPublicProfile(user);
    if (profileShown === user) renderProfile(p);
  } catch (e) {
    if (profileShown === user) renderProfile(null, e instanceof SyncError ? e.message : T("Impossible de lire ce profil. Réessaie plus tard."));
  }
}

function closeProfile() {
  const dlg = $("profile-dialog");
  if (dlg.close) dlg.close(); else dlg.removeAttribute("open");
}

async function copyProfileLink() {
  const text = profileLink(profileShown);
  let ok = false;
  if (navigator.clipboard && window.isSecureContext) {
    try { await navigator.clipboard.writeText(text); ok = true; } catch (e) { ok = false; }
  }
  if (!ok) ok = fallbackCopy(text);
  toast(ok ? T("🔗 Lien du profil copié") : T("Copie impossible ici."), !ok);
}

function setupProfile() {
  $("my-profile-btn").addEventListener("click", () => openProfile(state.user));
  $("profile-copy-btn").addEventListener("click", copyProfileLink);
  $("profile-close-btn").addEventListener("click", closeProfile);
  $("profile-dialog").addEventListener("close", () => {
    // Le lien ?profil=… ne sert qu'à l'ouverture : on le retire pour qu'un rechargement ouvre l'appli normalement.
    if (readProfileParam()) { try { history.replaceState(null, "", location.pathname + location.hash); } catch (e) { /* ignoré */ } }
  });
}

/* ---------- Amis suivis : comparer ses badges avec jusqu'à 5 pseudos ---------- */
const FRIENDS_MAX = 5;
const FRIEND_FRESH_MS = 10 * 60 * 1000; // un ami lu il y a moins de 10 min n'est pas relu (limite de l'API)
let friendsBusy = false;
let friendsStatus = "";

const validUser = (v) => /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,38})$/.test(v);
const sameUser = (a, b) => String(a || "").toLowerCase() === String(b || "").toLowerCase();

/* Badges repérés d'après les chiffres publics (même règle que le profil public). */
function earnedBadges(d) {
  if (!d) return [];
  return PROFILE_BADGES.filter((id) => (id === "quickdraw" ? d.quickdraw : estimateTier(id, id === "pull_shark" ? d.mergedPrs : d.bestStars) >= 1));
}

/* Moi + mes amis, classés par PR fusionnées (ceux sans données à la fin). */
function friendRows() {
  const rows = state.friends.map((f) => ({ user: f.user, data: f.data, error: f.error || "", me: false }));
  const me = slug(state.user);
  if (me && state.sync && state.sync.data && sameUser(state.sync.user, me)) rows.push({ user: me, data: state.sync.data, error: "", me: true });
  return rows.sort((a, b) => (b.data ? b.data.mergedPrs : -1) - (a.data ? a.data.mergedPrs : -1));
}

function renderFriends() {
  const list = $("friend-list");
  list.innerHTML = "";
  $("friends-refresh-btn").disabled = friendsBusy || !state.friends.length;
  $("friend-add-btn").disabled = friendsBusy;
  $("friends-status").textContent = friendsStatus || (state.friends.length
    ? T("{n}/{max} amis suivis", { n: state.friends.length, max: FRIENDS_MAX })
    : T("Tu ne suis encore personne."));
  if (!state.friends.length) return;
  friendRows().forEach((r, i) => {
    const li = document.createElement("li");
    li.className = "friend" + (r.me ? " me" : "");
    const open = document.createElement("button");
    open.type = "button";
    open.className = "friend-open";
    const rank = document.createElement("span");
    rank.className = "friend-rank";
    rank.textContent = r.data ? `${i + 1}` : "–";
    const img = document.createElement("img");
    img.src = avatarUrl(r.user);
    img.alt = "";
    img.width = 36;
    img.height = 36;
    img.loading = "lazy";
    const text = document.createElement("span");
    text.className = "friend-text";
    const name = document.createElement("strong");
    name.textContent = r.me ? T("{user} (toi)", { user: r.user }) : r.user;
    const detail = document.createElement("small");
    const earned = earnedBadges(r.data);
    detail.textContent = r.data
      ? T("{n} PR fusionnées • ⭐ {stars} • {b} badge(s)", { n: r.data.mergedPrs, stars: r.data.bestStars, b: earned.length })
      : r.error || T("Pas encore lu : touche « Actualiser »");
    text.append(name, detail);
    const logos = document.createElement("span");
    logos.className = "friend-logos";
    logos.setAttribute("aria-hidden", "true");
    earned.forEach((id) => { const s = document.createElement("span"); s.innerHTML = badgeSvg(id); logos.appendChild(s); });
    open.append(rank, img, text, logos);
    open.setAttribute("aria-label", T("Voir le profil de {user}", { user: r.user }) + " — " + detail.textContent);
    open.addEventListener("click", () => openProfile(r.user));
    li.appendChild(open);
    if (!r.me) {
      const del = document.createElement("button");
      del.type = "button";
      del.className = "friend-del";
      del.textContent = "✕";
      del.setAttribute("aria-label", T("Ne plus suivre {user}", { user: r.user }));
      del.addEventListener("click", () => removeFriend(r.user));
      li.appendChild(del);
    }
    list.appendChild(li);
  });
}

async function addFriend(raw) {
  const user = slug(raw || "").replace(/^@/, "");
  if (!validUser(user)) { toast(T("Pseudo GitHub invalide."), true); return; }
  if (sameUser(user, slug(state.user))) { toast(T("C'est ton propre pseudo : tu es déjà dans le classement."), true); return; }
  if (state.friends.some((f) => sameUser(f.user, user))) { toast(T("Tu suis déjà {user}.", { user }), true); return; }
  if (state.friends.length >= FRIENDS_MAX) { toast(T("{max} amis maximum : retires-en un d'abord.", { max: FRIENDS_MAX }), true); return; }
  if (friendsBusy) return;
  if (!navigator.onLine) { toast(T("Hors ligne : la synchro reprendra avec Internet."), true); return; }
  friendsBusy = true;
  friendsStatus = T("⏳ Recherche de {user} sur GitHub…", { user });
  renderFriends();
  try {
    const data = await fetchPublicProfile(user, false);
    state.friends.push({ user: data.user, data, at: data.at, error: "" });
    addLog(T("👥 Tu suis maintenant {user}", { user: data.user }));
    saveState();
    renderLog();
    $("friend-user").value = "";
    friendsStatus = "";
    toast(T("👥 Tu suis maintenant {user}", { user: data.user }));
  } catch (e) {
    friendsStatus = e instanceof SyncError ? e.message : T("Impossible de lire ce profil. Réessaie plus tard.");
    toast(friendsStatus, true);
  } finally {
    friendsBusy = false;
    renderFriends();
  }
}

function removeFriend(user) {
  state.friends = state.friends.filter((f) => !sameUser(f.user, user));
  saveState();
  friendsStatus = "";
  renderFriends();
  toast(T("{user} retiré de tes amis", { user }));
  $("friend-user").focus();
}

/* Relit les amis un par un (2 appels chacun). S'arrête net si GitHub limite. */
async function refreshFriends() {
  if (friendsBusy || !state.friends.length) return;
  if (!navigator.onLine) { toast(T("Hors ligne : la synchro reprendra avec Internet."), true); return; }
  const todo = state.friends.filter((f) => !f.at || Date.now() - f.at > FRIEND_FRESH_MS);
  if (!todo.length) { toast(T("Tes amis sont déjà à jour (moins de 10 min).")); return; }
  friendsBusy = true;
  let done = 0;
  try {
    for (const f of todo) {
      friendsStatus = T("⏳ Lecture de {user}… ({i}/{n})", { user: f.user, i: done + 1, n: todo.length });
      renderFriends();
      try {
        const data = await fetchPublicProfile(f.user, false);
        Object.assign(f, { user: data.user, data, at: data.at, error: "" });
        done++;
      } catch (e) {
        if (e.kind === "limit" || e.kind === "offline") throw e;
        f.error = e instanceof SyncError ? e.message : T("Impossible de lire ce profil. Réessaie plus tard.");
        f.at = Date.now();
      }
    }
    friendsStatus = "";
    toast(T("👥 Amis actualisés"));
  } catch (e) {
    friendsStatus = e.message;
    toast(e.message, true);
  } finally {
    friendsBusy = false;
    saveState();
    renderFriends();
  }
}

function setupFriends() {
  $("friend-form").addEventListener("submit", (e) => { e.preventDefault(); addFriend($("friend-user").value); });
  $("friends-refresh-btn").addEventListener("click", refreshFriends);
}

const SHORTCUTS = ["sprint", "synchro", "objectif"];

function readShortcut() {
  const m = /[?&]raccourci=([a-z]+)/.exec(location.search);
  return m && SHORTCUTS.includes(m[1]) ? m[1] : null;
}

function runShortcut(name) {
  const go = (id) => {
    const el = $(id);
    el.scrollIntoView({ behavior: "auto", block: "center" });
    if (el.tabIndex < 0 || el.hasAttribute("tabindex")) el.focus({ preventScroll: true });
  };
  if (name === "sprint") {
    if (!timerRunning()) startCountdown(300, "Sprint Quickdraw 5 min");
    go("timer-box");
  } else if (name === "synchro") {
    go("sync-box");
    syncGithub(true);
  } else if (name === "objectif") {
    go("daily-box");
  }
  // On retire le paramètre de l'adresse pour qu'un rechargement ne relance pas l'action.
  try { history.replaceState(null, "", location.pathname + location.hash); } catch (e) { /* ignoré */ }
}

/* ---------- Démarrage ---------- */
function renderAll() {
  applyLang();
  applyTheme();
  $("reminder-toggle").checked = state.reminder.on;
  $("reminder-time").value = state.reminder.time;
  $("sound-toggle").checked = state.sound;
  $("vibrate-toggle").checked = state.vibrate;
  $("wakelock-toggle").checked = state.wakeLock;
  ["gh-user", "gh-repo", "gh-branch", "co-name", "co-email"].forEach((id, i) => {
    $(id).value = state[["user", "repo", "branch", "coName", "coEmail"][i]] || "";
  });
  renderStatus();
  renderQuests();
  renderTimer();
  renderLog();
  renderCommand();
  $("sync-user").value = state.user || "";
  $("badge-alert-toggle").checked = state.badgeAlert;
  renderBackup();
  renderSync();
  renderBadgeAlert();
}

function init() {
  LANG = state.lang || detectLang(); // avant tout rendu, pour que les textes soient tout de suite dans la bonne langue
  $("start-5-btn").addEventListener("click", () => startCountdown(300, "Sprint Quickdraw 5 min"));
  $("start-3-btn").addEventListener("click", () => startCountdown(180, "Sprint 3 min"));
  $("pause-btn").addEventListener("click", togglePause);
  $("reset-btn").addEventListener("click", resetCountdown);
  $("sound-toggle").addEventListener("change", (e) => { state.sound = e.target.checked; unlockAudio(); saveState(); });
  $("vibrate-toggle").addEventListener("change", (e) => { state.vibrate = e.target.checked; saveState(); if (state.vibrate) vibrate(80); });
  $("wakelock-toggle").addEventListener("change", (e) => {
    state.wakeLock = e.target.checked;
    saveState();
    if (state.wakeLock && timerRunning()) requestWakeLock(); else if (!state.wakeLock) releaseWakeLock();
  });
  $("test-alert-btn").addEventListener("click", testAlert);
  if (!("wakeLock" in navigator)) $("wakelock-row").classList.add("hidden");
  $("export-btn").addEventListener("click", () => exportJson());
  $("import-file").addEventListener("change", (e) => { importJson(e.target.files[0]); e.target.value = ""; });
  $("reset-all-btn").addEventListener("click", resetAll);
  document.addEventListener("pointerdown", unlockAudio, { once: true });
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) { tick(); checkReminder(); renderDaily(); if (timerRunning()) requestWakeLock(); }
  });

  setupGitHelper();
  setupLog();
  setupPwa();
  setupNotifications();
  setupReminder();
  setupTheme();
  setupHome();
  setupSync();
  setupHistory();
  setupDaily();
  setupShare();
  setupBackup();
  setupProfile();
  setupFriends();
  setupLang();
  applyLang();
  applyTheme();
  renderAll();
  checkReminder();
  resumeTimerAfterLoad();
  const shortcut = readShortcut();
  if (shortcut) setTimeout(() => runShortcut(shortcut), 100);
  const shared = readProfileParam();
  if (shared) setTimeout(() => openProfile(shared), 150);
}

if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
else init();

if (TEST_MODE) {
  window.__BQ_TEST__ = {
    get state() { return state; },
    set state(v) { state = v; },
    get timerInterval() { return timerInterval; },
    set timerInterval(v) { timerInterval = v; },
    get currentCmdKey() { return currentCmdKey; },
    set currentCmdKey(v) { currentCmdKey = v; },
    get exportJson() { return exportJson; },
    set exportJson(v) { exportJson = v; },
    STORAGE_KEY, I18N_EN, QUESTS, DAILY_MISSIONS, init, defaultState, saveState,
    renderAll, computeXp, toggleQuest, questById, isDone, tierIndex, renderStatus,
    normalizeState, startCountdown, timerRunning, togglePause, resetCountdown,
    dailyIndexFor, completeDaily, compactPrs, weeklyCounts, renderCommand,
    drawShareCard, runShortcut, todayKey, prsByDay, calLevel, contributionStreak,
    estimateTier, profileLink, openProfile, closeProfile, addFriend, removeFriend,
    applySync, newBadges, backupDue, renderBackup, autoBackupIfDue, renderSync, forecastPullShark, syncGithub, isOnline,
    get syncPending() { return syncPending; }
  };
}
