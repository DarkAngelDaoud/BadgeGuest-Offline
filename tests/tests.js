/* BadgeQuest Offline — tests automatiques.
   Ouvre index.html?test dans un cadre, puis vérifie les fonctions principales.
   À lancer dans le navigateur (tests.html) ou en ligne de commande (node tests/run.mjs). */
"use strict";

const results = [];
const tests = [];
const test = (name, fn) => tests.push({ name, fn });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function assert(cond, msg) { if (!cond) throw new Error(msg || "assertion fausse"); }
function equal(a, b, msg) {
  if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error(`${msg || "valeurs différentes"} : attendu ${JSON.stringify(b)}, obtenu ${JSON.stringify(a)}`);
}

let w, t; // fenêtre de l'appli et API de test
const $ = (id) => w.document.getElementById(id);
const pageErrors = [];

function loadApp() {
  return new Promise((resolve) => {
    try { localStorage.removeItem("badgequest_test"); } catch (e) { /* ignoré */ }
    const frame = document.getElementById("app");
    frame.onload = () => {
      w = frame.contentWindow;
      t = w.__BQ_TEST__;
      w.addEventListener("error", (e) => pageErrors.push(e.message));
      resolve();
    };
    frame.src = "index.html?test";
  });
}

/* Remet l'appli à zéro entre deux tests. */
function freshState() {
  w.clearInterval(t.timerInterval); t.state = t.defaultState(); t.state.lang = "fr"; t.saveState(); t.renderAll();
}

/* ---------- Les tests ---------- */

test("La page se charge sans erreur JavaScript", () => {
  equal(pageErrors, [], "erreurs");
  assert(typeof t.init === "function", "le code de l'appli (js/) n'est pas chargé");
});

test("Les 7 badges s'affichent sur l'accueil", () => {
  equal(w.document.querySelectorAll("#badge-shelf .shelf-item").length, 7, "nombre de badges");
  equal(w.document.querySelectorAll("#quest-list .quest-item").length, 7, "nombre de quêtes");
});

test("Cocher un badge donne de l'XP et le note dans le journal", () => {
  freshState();
  const before = t.computeXp();
  t.toggleQuest(t.questById('quickdraw'), true);
  equal(t.computeXp() - before, 120, "XP gagnée");
  assert(t.isDone(t.questById('quickdraw')), "Quickdraw devrait être obtenu");
  assert($("log-list").textContent.includes("Quickdraw"), "le journal devrait le mentionner");
  t.toggleQuest(t.questById('quickdraw'), false);
  equal(t.computeXp(), before, "XP après avoir décoché");
});

test("Paliers de Pull Shark (2, 16, 128, 1024)", () => {
  freshState();
  const tier = (n) => { t.state.counts.pull_shark = n; return t.tierIndex(t.questById('pull_shark')); };
  equal([tier(0), tier(1), tier(2), tier(15), tier(16), tier(128), tier(5000)], [0, 0, 1, 1, 2, 3, 4], "paliers");
});

test("Niveaux : 150 XP par niveau", () => {
  freshState();
  t.state.bonusXp = 310; t.renderStatus();;
  assert($("status-bar").textContent.startsWith("Niveau 3"), `barre d'état : ${$("status-bar").textContent}`);
});

test("Une sauvegarde abîmée ne casse pas l'appli", () => {
  const s = t.normalizeState({ completed: ['inconnu', 'yolo'], streak: 4, counts: { pull_shark: '7.9' }, theme: 'violet', lang: 'de' });
  equal(s.completed, ["yolo"], "badges inconnus retirés");
  equal(s.streak.count, 4, "ancienne série reprise");
  equal(s.counts.pull_shark, 7, "compteur arrondi");
  equal(s.theme, "auto", "thème invalide");
  equal(s.lang, null, "langue invalide");
  equal(t.normalizeState(null).completed, [], "sauvegarde vide");
});

test("Chrono : lancement, pause, reprise et remise à zéro", async () => {
  freshState();
  t.startCountdown(300, 'Sprint 3 min');
  assert(t.timerRunning(), "le chrono devrait tourner");
  t.togglePause();
  assert(!t.timerRunning(), "le chrono devrait être en pause");
  assert($("timer-label").textContent.includes("en pause"), "libellé de pause");
  t.togglePause();
  assert(t.timerRunning(), "le chrono devrait reprendre");
  t.resetCountdown();
  equal(t.state.timer, null, "chrono remis à zéro");
});

test("Chrono : la fin donne un sprint et de l'XP", async () => {
  freshState();
  t.startCountdown(1, 'Sprint 3 min');
  await sleep(1500);
  equal(t.state.sprints, 1, "sprints terminés");
  equal(t.state.bonusXp, 15, "XP du sprint");
});

test("Objectif du jour : même mission toute la journée, +20 XP une seule fois", () => {
  freshState();
  equal(t.dailyIndexFor('2026-12-11'), t.dailyIndexFor('2026-12-11'), "mission stable");
  const xp = t.computeXp();
  t.completeDaily(); t.completeDaily();;
  equal(t.computeXp() - xp, 20, "XP de l'objectif du jour");
  assert($("daily-done-btn").disabled, "bouton désactivé après validation");
});

test("Historique : seules les vraies PR GitHub sont gardées, plus récentes d'abord", () => {
  const prs = t.compactPrs([
    { number: 1, title: "A", html_url: "https://github.com/u/r/pull/1", repository_url: "https://api.github.com/repos/u/r", pull_request: { merged_at: "2026-12-01T10:00:00Z" } },
    { number: 2, title: "B", html_url: "javascript:alert(1)", repository_url: "https://api.github.com/repos/u/r", pull_request: { merged_at: "2026-12-02T10:00:00Z" } },
    { number: 3, title: "C", html_url: "https://github.com/u/r/pull/3", repository_url: "https://api.github.com/repos/u/r", pull_request: { merged_at: "2026-12-05T10:00:00Z" } }
  ]);
  equal(prs.map((p) => p.n), [3, 1], "PR gardées");
  equal(prs[0].repo, "u/r", "dépôt");
});

test("Graphique : PR comptées par semaine (lundi → dimanche)", () => {
  const counts = t.weeklyCounts([
    { at: "2026-12-07T09:00:00" }, { at: "2026-12-13T20:00:00" }, { at: "2026-12-14T08:00:00" }, { at: "2026-10-01T08:00:00" }
  ], new Date("2026-12-16T12:00:00")).map((x) => x.count);
  equal(counts.length, 8, "8 semaines");
  equal(counts.slice(-2), [2, 1], "deux dernières semaines");
  equal(counts.reduce((a, b) => a + b, 0), 3, "PR trop anciennes ignorées");
});

test("Générateur Git : le pseudo et le dépôt sont insérés", () => {
  freshState();
  t.state.user = 'Ana'; t.state.repo = 'mon-depot'; t.currentCmdKey = 'branch'; t.renderCommand();;
  assert($("git-output").textContent.includes("github.com/Ana/mon-depot/compare"), "lien de PR");
  t.state.user = 'a"b`c'; t.renderCommand();
  assert(!/["`]b/.test($("git-output").textContent.split("compare")[0].slice(-30)), "caractères dangereux retirés");
});

test("Anglais : le bouton FR / EN change toute la page", () => {
  freshState();
  $("lang-btn").click();
  equal(w.document.documentElement.lang, "en", "langue de la page");
  assert($("status-bar").textContent.startsWith("Level"), `barre d'état : ${$("status-bar").textContent}`);
  assert(w.document.querySelector("#timer-box h2").textContent.includes("Quest timer"), "titre du chrono");
  $("lang-btn").click();
  equal(w.document.documentElement.lang, "fr", "retour au français");
  assert(w.document.querySelector("#timer-box h2").textContent.includes("Chrono de quête"), "titre du chrono en français");
});

test("Anglais : chaque texte du code a sa traduction", async () => {
  const files = [...w.document.querySelectorAll("script[src]")].map((s) => s.getAttribute("src")).filter((f) => f.startsWith("js/"));
  assert(files.length >= 10, `fichiers de code trouvés : ${files.length}`);
  const src = (await Promise.all(files.map(async (f) => (await fetch(f, { cache: "no-store" })).text()))).join("\n");
  const dict = t.I18N_EN;
  const keys = [...src.matchAll(/\bT\("((?:[^"\\]|\\.)*)"/g)].map((m) => JSON.parse(`"${m[1]}"`));
  assert(keys.length > 100, `trop peu de textes trouvés (${keys.length})`);
  const missing = [...new Set(keys)].filter((k) => !(k in dict));
  equal(missing, [], "textes sans traduction");
  const quests = t.QUESTS.filter((q) => !q.en || !q.en.desc || q.en.steps.length !== q.steps.length).map((q) => q.id);
  equal(quests, [], "quêtes sans traduction complète");
  equal(t.DAILY_MISSIONS.filter((m) => !m.en).length, 0, "missions sans traduction");
});

test("Partage : l'image 1080×1080 se dessine", async () => {
  freshState();
  const canvas = await t.drawShareCard();
  equal([canvas.width, canvas.height], [1080, 1080], "taille de l'image");
});

test("Hors ligne : le service worker met en cache tous les fichiers de la page", async () => {
  const sw = await (await fetch("sw.js", { cache: "no-store" })).text();
  const html = await (await fetch("index.html", { cache: "no-store" })).text();
  const used = [...html.matchAll(/(?:src|href)="([^":#?]+\.(?:js|css|json|png))"/g)].map((m) => m[1]).filter((f) => !f.startsWith("tests"));
  const missing = [...new Set(used)].filter((f) => !sw.includes(`"./${f}"`));
  equal(missing, [], "fichiers absents du cache");
  assert(/const CACHE = "badgequest-v\d+"/.test(sw), "version du cache");
});

test("Accessibilité : chaque bouton et champ a un nom", () => {
  const unnamed = [...w.document.querySelectorAll("button, input, select, textarea, a[href]")]
    .filter((el) => !el.closest(".hidden") && el.type !== "hidden")
    .filter((el) => {
      const label = el.getAttribute("aria-label") || el.textContent.trim() || (el.labels && el.labels.length && el.labels[0].textContent.trim()) || el.getAttribute("title");
      return !label;
    })
    .map((el) => el.id || el.outerHTML.slice(0, 60));
  equal(unnamed, [], "éléments sans nom");
});

test("Étoile : le bouton ouvre le dépôt et affiche le nombre d'étoiles", () => {
  freshState();
  assert($("star-btn").href.startsWith("https://github.com/DarkAngelDaoud/badgequest-offline"), "lien du bouton");
  t.state.sync = { at: Date.now(), user: 'x', data: { mergedPrs: 0, prs: [], bestStars: 0, projectStars: 7 } }; t.renderSync();;
  assert($("star-count").textContent.includes("7"), `compteur : ${$("star-count").textContent}`);
});

test("Raccourcis : le manifeste les déclare et l'appli les reconnaît", async () => {
  const m = await (await fetch("manifest.json", { cache: "no-store" })).json();
  equal(m.shortcuts.map((x) => x.url), ["./index.html?raccourci=sprint", "./index.html?raccourci=synchro", "./index.html?raccourci=objectif"], "raccourcis");
  for (const sc of m.shortcuts) {
    const r = await fetch(sc.icons[0].src, { cache: "no-store" });
    assert(r.ok, `icône manquante : ${sc.icons[0].src}`);
  }
  freshState();
  t.runShortcut('sprint');
  assert(t.timerRunning(), "le raccourci sprint devrait lancer le chrono");
  t.resetCountdown();
});

test("Fiche d'installation : identifiant inchangé et captures présentes", async () => {
  const m = await (await fetch("manifest.json", { cache: "no-store" })).json();
  equal(m.id, "./", "identifiant de l'appli");
  assert(m.screenshots.some((x) => x.form_factor === "wide") && m.screenshots.some((x) => x.form_factor === "narrow"), "captures téléphone et ordinateur");
  for (const x of m.screenshots) {
    const img = new Image(); img.src = x.src; await img.decode();
    equal(`${img.naturalWidth}x${img.naturalHeight}`, x.sizes, x.src);
  }
});

test("Thèmes : les 6 palettes s'appliquent et le choix est retenu", () => {
  freshState();
  $("theme-btn").click();
  assert(!$("theme-menu").classList.contains("hidden"), "le menu devrait s'ouvrir");
  equal(w.document.querySelectorAll("#theme-options input").length, 6, "nombre de thèmes");
  const bgs = new Set();
  ["light", "dark", "neon", "pastel", "deep"].forEach((id) => {
    w.document.querySelector(`#theme-options input[value="${id}"]`).click();
    equal(w.document.documentElement.dataset.theme, id, "thème appliqué");
    bgs.add(w.getComputedStyle(w.document.documentElement).getPropertyValue("--bg").trim());
  });
  equal(bgs.size, 5, "chaque thème a son fond");
  equal(JSON.parse(localStorage.getItem(t.STORAGE_KEY)).theme, "deep", "choix enregistré");
  equal(t.normalizeState({ completed: [], theme: 'arc-en-ciel' }).theme, "auto", "thème inconnu");
});

test("Guide Galaxy Brain : liens vers des Discussions sans réponse", () => {
  freshState();
  const links = [...w.document.querySelectorAll('details.quest-help[data-id="galaxy_brain"] .galaxy-links a')];
  assert(links.length >= 5, `liens trouvés : ${links.length}`);
  assert(links.every((a) => a.href.startsWith("https://github.com/")), "liens vers GitHub uniquement");
  assert(links.slice(1).every((a) => decodeURIComponent(a.href).includes("is:unanswered") && a.href.includes("type=discussions")), "recherche des questions sans réponse");
});

test("Calendrier : une case par jour, colorée selon les PR", () => {
  freshState();
  const today = t.todayKey();
  t.state.sync = { at: Date.now(), user: "x", data: { mergedPrs: 3, bestStars: 0, prs: [
    { n: 1, title: "a", url: "https://github.com/u/r/pull/1", repo: "u/r", at: new Date().toISOString() },
    { n: 2, title: "b", url: "https://github.com/u/r/pull/2", repo: "u/r", at: new Date().toISOString() },
    { n: 3, title: "c", url: "https://github.com/u/r/pull/3", repo: "u/r", at: new Date(Date.now() - 3 * 864e5).toISOString() }
  ] } }; t.renderSync();;
  equal(t.prsByDay(t.state.sync.data.prs)[today], 2, "PR du jour");
  equal(w.document.querySelectorAll("#cal-grid .cal-col").length, 18, "18 semaines");
  equal(w.document.querySelectorAll("#cal-grid .cal-cell.l2").length, 1, "jour à 2 PR");
  equal(w.document.querySelectorAll("#cal-grid .cal-cell.l1").length, 1, "jour à 1 PR");
  assert($("cal-summary").textContent.startsWith("2 jours"), $("cal-summary").textContent);
  equal([0, 1, 2, 3, 6, 7].map((n) => t.calLevel(n)), [0, 1, 2, 2, 3, 4], "niveaux de couleur");
});

test("Série de contributions : jours d'affilée et record", () => {
  const now = new Date('2026-12-11T15:00:00');
  const st = (days) => t.contributionStreak(Object.fromEntries(days.map((d) => [d, 1])), now);
  equal(st(["2026-12-09", "2026-12-10", "2026-12-11"]), { current: 3, best: 3, today: true }, "série jusqu'à aujourd'hui");
  equal(st(["2026-12-09", "2026-12-10"]), { current: 2, best: 2, today: false }, "série jusqu'à hier (pas encore cassée)");
  equal(st(["2026-12-01", "2026-12-02", "2026-12-03", "2026-12-04", "2026-12-10"]), { current: 1, best: 4, today: false }, "record plus ancien");
  equal(st(["2026-12-05"]).current, 0, "série cassée");
  equal(st(["2026-11-30", "2026-12-01"]).best, 2, "passage d'un mois à l'autre");
});

test("Profil public : badges estimés et lien partageable", async () => {
  freshState();
  equal(t.estimateTier('pull_shark', 1), 0, "1 PR : pas encore");
  equal(t.estimateTier('pull_shark', 20), 2, "20 PR : Bronze");
  equal(t.profileLink('Ada-Lovelace'), "https://darkangeldaoud.github.io/badgequest-offline/?profil=Ada-Lovelace", "lien");
  // Mon profil : la dernière synchro suffit, sans réseau
  t.state.user = 'Alice'; t.state.sync = { at: Date.now(), user: 'Alice', data: { mergedPrs: 20, bestStars: 3, bestRepo: 'demo', quickdraw: true, prs: [] } };
  await t.openProfile('Alice');
  assert($("profile-dialog").open, "la fenêtre du profil devrait être ouverte");
  const items = w.document.querySelectorAll("#profile-badges .profile-badge");
  equal(items.length, 3, "badges vérifiables");
  equal(w.document.querySelectorAll("#profile-badges .got").length, 2, "Pull Shark et Quickdraw obtenus");
  assert(items[0].textContent.includes("Bronze"), "palier Bronze affiché");
  t.closeProfile();
  // Profil d'un autre pseudo : API GitHub simulée
  const realFetch = w.fetch;
  w.fetch = async (url) => {
    const body = url.includes("/users/bob/repos") ? [{ name: "lib", stargazers_count: 40 }]
      : url.includes("/users/bob") ? { login: "Bob", name: "Bob Martin" }
      : url.includes("is%3Amerged") || url.includes("is:merged") ? { total_count: 1, items: [] }
      : { total_count: 0, items: [] };
    return { ok: true, status: 200, headers: { get: () => null }, json: async () => body };
  };
  try {
    await t.openProfile('bob');
    equal($("profile-title").textContent, "Profil de Bob", "titre");
    equal(w.document.querySelectorAll("#profile-badges .got").length, 1, "seul Starstruck (40 étoiles)");
  } finally {
    w.fetch = realFetch;
    t.closeProfile();
  }
});

test("Amis suivis : ajout, classement, retrait et limite de 5", async () => {
  freshState();
  t.state.user = 'Alice'; t.state.sync = { at: Date.now(), user: 'Alice', data: { mergedPrs: 20, bestStars: 3, quickdraw: true, prs: [] } };
  const realFetch = w.fetch;
  w.fetch = async (url) => {
    const who = (/users\/([^/?]+)/.exec(url) || /author%3A([^+&]+)/.exec(url) || /author:([^+& ]+)/.exec(url) || [])[1] || "";
    if (who === "ghost") return { ok: false, status: 404, headers: { get: () => null }, json: async () => ({}) };
    const prs = { carol: 40, dan: 2 }[who.toLowerCase()] || 0;
    const body = url.includes("/repos") ? [{ name: "x", stargazers_count: 1 }]
      : url.includes("/search/") ? { total_count: prs, items: [] }
      : { login: who.charAt(0).toUpperCase() + who.slice(1), name: "" };
    return { ok: true, status: 200, headers: { get: () => null }, json: async () => body };
  };
  try {
    await t.addFriend('carol');
    await t.addFriend('@dan');
    await t.addFriend('ghost');
    await t.addFriend('alice');
    equal(t.state.friends.map((f) => f.user), ["Carol", "Dan"], "amis ajoutés (pas le pseudo inconnu, pas soi-même)");
    const names = [...w.document.querySelectorAll("#friend-list .friend-text strong")].map((e) => e.textContent);
    equal(names, ["Carol", "Alice (toi)", "Dan"], "classement par PR fusionnées");
    t.state.friends.push(...['e1','e2','e3'].map((u) => ({ user: u, data: null, at: 0, error: '' })));
    await t.addFriend('f6');
    equal(t.state.friends.length, 5, "5 amis au maximum");
    t.removeFriend('Dan');
    assert(!t.state.friends.some((f) => f.user === 'Dan'), "Dan retiré");
    equal(t.normalizeState(JSON.parse(JSON.stringify(t.state))).friends.length, 4, "amis gardés à la sauvegarde");
  } finally {
    w.fetch = realFetch;
  }
});

test("Pair Extraordinaire : seuls les co-auteurs humains comptent", () => {
  const c = (message) => ({ commit: { message } });
  equal(t.countHumanCoCommits([
    c("a\n\nCo-authored-by: Claude <noreply@anthropic.com>"),
    c("b\n\nCo-authored-by: Copilot <198982749+Copilot@users.noreply.github.com>"),
    c("c\n\nCo-authored-by: dependabot[bot] <49699333+dependabot[bot]@users.noreply.github.com>"),
    c("parle de co-authored-by sans co-auteur"),
    c("d\n\nCo-authored-by: Claude <noreply@anthropic.com>\nCo-authored-by: Sara <1+sara@users.noreply.github.com>")
  ]), 1, "un seul commit co-écrit avec une personne");
  equal(t.countHumanCoCommits(undefined), 0, "réponse vide");
});

test("Thème de fête : dates, choix et retour au thème habituel", async () => {
  freshState();
  const at = (s) => t.feteFor(new Date(s));
  equal([at("2026-12-16T23:59"), at("2026-12-24T12:00"), at("2026-12-25T00:01"), at("2027-01-01T00:01"), at("2027-01-10T23:59"), at("2027-01-11T00:01")], [null, "neige", "zellige", "feux", "feux", null], "décor selon la date");
  const root = $("fetev").ownerDocument.documentElement;
  t.applyFete(new Date("2026-12-26T10:00")); equal(root.dataset.fete, "zellige", "décor posé");
  $("fete-on").checked = false; $("fete-on").dispatchEvent(new Event("change"));
  t.applyFete(new Date("2026-12-26T10:00")); equal(root.dataset.fete, undefined, "décor coupé par le réglage");
  localStorage.removeItem("badgequest-fete");
  t.applyFete(new Date("2027-01-11T10:00")); equal(root.dataset.fete, undefined, "retour au thème habituel");
  assert($("fete-choix").classList.contains("hidden"), "réglage masqué hors des fêtes");
});

test("Alerte nouveau badge : la synchro signale les paliers franchis", () => {
  freshState();
  const data = (n) => ({ mergedPrs: n, bestStars: 0, bestRepo: "", prs: [], quickdraw: false, coCommits: 0 });
  t.applySync(data(20));
  equal(t.state.lastAlert, null, "pas d'alerte à la première synchro (rattrapage)");
  assert($("badge-alert").classList.contains("hidden"), "bandeau caché");
  t.applySync(data(130));
  equal(t.state.lastAlert.items, [{ id: "pull_shark", tier: 3 }], "Pull Shark Argent trouvé");
  assert(!$("badge-alert").classList.contains("hidden"), "bandeau affiché");
  assert($("badge-alert-text").textContent.includes("Pull Shark Argent"), $("badge-alert-text").textContent);
  t.applySync(data(131));
  equal(t.state.lastAlert.items[0].tier, 3, "pas de nouvelle alerte sans nouveau palier");
  $("badge-alert-close").click();
  assert($("badge-alert").classList.contains("hidden"), "bandeau fermé");
  equal(t.newBadges({ quickdraw: 0, yolo: 1 }, { quickdraw: 1, yolo: 1 }), [{ id: "quickdraw", tier: 1 }], "comparaison");
  equal(t.normalizeState({ completed: [], badgeAlert: false }).badgeAlert, false, "réglage gardé");
});

test("Sauvegarde auto : une fois par semaine, et le réglage est gardé", () => {
  freshState();
  const day = 864e5;
  equal([t.backupDue(null), t.backupDue(Date.now() - 3 * day), t.backupDue(Date.now() - 7 * day)], [true, false, true], "échéance");
  let exports = 0; const realExport = t.exportJson; t.exportJson = () => { exports++; t.state.backup.lastAt = Date.now(); t.renderBackup(); };
  try {
    equal(t.autoBackupIfDue(), true, "première sauvegarde");
    equal(t.autoBackupIfDue(), false, "pas deux fois la même semaine");
    equal(t.autoBackupIfDue(Date.now() + 8 * day), true, "semaine suivante");
    t.state.backup.auto = false;
    equal(t.autoBackupIfDue(Date.now() + 20 * day), false, "réglage coupé");
    equal(exports, 2, "nombre de téléchargements");
    assert($("backup-status").textContent.startsWith("Dernier export"), $("backup-status").textContent);
  } finally {
    t.exportJson = realExport;
  }
  equal(t.normalizeState({ completed: [], backup: { auto: false, lastAt: 'x' } }).backup, { auto: false, lastAt: null }, "sauvegarde abîmée");
});

test("Import : rien ne change sans accord, et le retour en arrière marche", () => {
  freshState();
  t.state.completed = ["yolo"]; t.state.bonusXp = 40; t.state.log = [{ t: Date.now(), text: "souvenir" }]; t.saveState();
  const before = JSON.stringify(t.state);
  for (const bad of ["", "{", "[]", "null", "5", '{"completed":1}', '{"completed":[],"__proto__":{"x":1}}']) {
    let refused = false;
    try { t.parseBackup(bad); } catch (e) { refused = true; }
    assert(refused, `fichier refusé : ${bad}`);
  }
  equal(JSON.stringify(t.state), before, "fichier refusé : état identique");
  t.askImport(t.parseBackup('{"completed":[]}'));
  assert($("import-dialog").hasAttribute("open"), "fenêtre de comparaison ouverte");
  equal($("import-rows").children.length, 4, "quatre lignes comparées");
  t.closeImport(false);
  equal(JSON.stringify(t.state), before, "annulé : état identique");
  t.askImport(t.parseBackup('{"completed":[]}'));
  t.closeImport(true);
  equal(t.state.completed, [], "accepté : état remplacé");
  assert(!$("rescue-row").classList.contains("hidden"), "copie de secours proposée");
  t.undoReplace();
  equal([t.state.completed, t.state.bonusXp, t.state.log.map((e) => e.text)], [["yolo"], 40, ["souvenir"]], "progression d'avant retrouvée");
  w.localStorage.removeItem(t.RESCUE_KEY);
});

test("Import : des champs abîmés ne provoquent plus d'erreur", () => {
  const junk = [null, 5, "x", [], {}, [null], { a: 1 }];
  for (const key of Object.keys(t.defaultState())) {
    for (const v of junk) {
      if (key === "completed" && !Array.isArray(v)) continue;
      freshState();
      const s = t.parseBackup(JSON.stringify(Object.assign({ completed: [] }, { [key]: v })));
      s.lang = "fr";
      t.state = s;
      try { t.renderAll(); } catch (e) { throw new Error(`${key} = ${JSON.stringify(v)} : ${e.message}`); }
    }
  }
  const s = t.parseBackup(JSON.stringify({ completed: [], log: [null, { t: "x" }, { t: 1, text: "ok" }], sync: { at: 1, user: "a", data: { mergedPrs: "x", prs: [null, { url: "javascript:alert(1)", at: "2026-01-01" }] } } }));
  equal([s.log.length, s.sync.data.prs.length, s.sync.data.mergedPrs], [1, 0, 0], "lignes abîmées retirées, liens douteux refusés");
  freshState();
});

test("Données illisibles : message visible et ancien contenu gardé", () => {
  freshState();
  const raw = '{"completed":["yolo"],"log":[{"t":1,"text":"souven';
  for (const bad of [raw, "5", "[1]"]) {
    w.localStorage.setItem(t.STORAGE_KEY, bad);
    t.state = t.loadState(); t.state.lang = "fr"; t.renderStorageAlert();
    equal(t.state.completed, [], "nouvel état");
    assert(!$("unreadable-alert").classList.contains("hidden"), "message affiché");
    t.saveState(); t.saveState();
    equal(w.localStorage.getItem(t.UNREADABLE_KEY), bad, "ancien contenu intact après plusieurs enregistrements");
  }
  $("unreadable-close").click();
  assert($("unreadable-alert").classList.contains("hidden"), "message fermé");
  equal(w.localStorage.getItem(t.UNREADABLE_KEY), "[1]", "toujours gardé après fermeture");
  w.localStorage.removeItem(t.UNREADABLE_KEY); w.localStorage.removeItem(`${t.UNREADABLE_KEY}_vu`);
  freshState(); t.renderStorageAlert();
  assert($("unreadable-alert").classList.contains("hidden"), "pas de message quand tout va bien");
});

test("Stockage plein : avertissement visible, puis retour à la normale", () => {
  freshState();
  const proto = w.Storage.prototype, real = proto.setItem;
  proto.setItem = () => { throw new w.DOMException("plein", "QuotaExceededError"); };
  try {
    equal(t.saveState(), false, "échec signalé");
    assert(!$("save-alert").classList.contains("hidden"), "bandeau affiché");
    $("save-alert-retry").click();
    assert(!$("save-alert").classList.contains("hidden"), "bandeau gardé tant que ça échoue");
  } finally { proto.setItem = real; }
  $("save-alert-retry").click();
  assert($("save-alert").classList.contains("hidden"), "bandeau retiré après un enregistrement réussi");
  equal(t.saveFailed, false, "état normal");
});

test("Premier lancement : aucun pseudo, aucune requête, aucun badge d'un autre", async () => {
  freshState();
  equal([t.state.user, $("sync-user").value, t.state.completed], ["", "", []], "départ vide");
  assert(!$("sync-invite").classList.contains("hidden"), "invitation affichée");
  const real = w.fetch; let calls = 0; w.fetch = () => { calls++; return Promise.reject(new Error("réseau")); };
  try { await t.syncGithub(false); await t.syncGithub(true); } finally { w.fetch = real; }
  equal([calls, t.state.sync], [0, null], "aucune lecture de GitHub sans pseudo");
  equal(t.normalizeState({ completed: [], user: "alice" }).user, "alice", "pseudo existant gardé");
  $("sync-user").value = "alice"; $("sync-user").dispatchEvent(new Event("input"));
  equal(t.state.user, "alice", "pseudo enregistré");
  assert($("sync-invite").classList.contains("hidden"), "invitation retirée");
  freshState();
});

test("Deux onglets : ce que l'autre enregistre est repris, pas écrasé", () => {
  freshState();
  const other = JSON.parse(JSON.stringify(t.state));
  other.log = [{ t: Date.now(), text: "note de l'autre onglet" }]; other.completed = ["yolo"];
  w.dispatchEvent(new w.StorageEvent("storage", { key: t.STORAGE_KEY, newValue: JSON.stringify(other) }));
  equal([t.state.completed, t.state.log[0].text], [["yolo"], "note de l'autre onglet"], "état repris");
  assert($("log-list").textContent.includes("note de l'autre onglet"), "affichage à jour");
  const kept = JSON.stringify(t.state);
  for (const bad of [null, "", "{", "5", "[]"]) equal(t.adoptSaved(bad), false, `contenu ignoré : ${bad}`);
  w.dispatchEvent(new w.StorageEvent("storage", { key: "autre", newValue: "{}" }));
  equal(JSON.stringify(t.state), kept, "rien d'autre ne change l'état");
  freshState();
});

test("Changement de pseudo : les badges de l'ancien compte ne suivent pas sans accord", async () => {
  const data = (n) => ({ mergedPrs: n, prs: [], bestStars: 0, bestRepo: "", quickdraw: false, quickUrl: "", projectStars: 0, coCommits: 0 });
  const start = () => { freshState(); t.state.user = "alice"; t.applySync(data(20)); t.state.log.unshift({ t: Date.now(), text: "souvenir" }); t.state.user = "bob"; t.saveState(); t.renderAll(); };
  const real = w.fetch;
  const reply = (o) => Promise.resolve({ ok: true, status: 200, headers: { get: () => null }, json: () => Promise.resolve(o) });
  let calls = 0; w.fetch = (u) => { calls++; return reply(/\/repos\?/.test(u) ? [] : { total_count: 0, items: [], stargazers_count: 0 }); };
  try {
    start();
    assert(t.accountChanged() && !$("sync-changed").classList.contains("hidden"), "changement signalé");
    await t.syncGithub(false);
    equal(calls, 0, "pas de synchro automatique du nouveau compte");
    await t.syncGithub(true);
    assert($("account-dialog").hasAttribute("open"), "question posée");
    equal(t.state.completed, ["pull_shark"], "rien n'a changé avant la réponse");
    t.closeAccount(null);
    equal([t.state.completed, t.state.sync.user], [["pull_shark"], "alice"], "annulé : rien ne change");
    await t.syncGithub(true); t.closeAccount("new");
    equal([t.state.completed, t.state.counts.pull_shark, t.state.sync.user], [[], 0, "bob"], "nouveau compte : badges remis à zéro");
    assert(t.state.log.some((e) => e.text === "souvenir"), "journal gardé");
    assert(t.readRescue().state.completed.includes("pull_shark"), "copie de secours de l'ancien compte");
    start(); await t.syncGithub(true); t.closeAccount("keep");
    equal([t.state.completed, t.state.sync.user, t.accountChanged()], [["pull_shark"], "bob", false], "badges gardés sur demande");
    t.state.user = "BOB";
    equal(t.accountChanged(), false, "majuscules ignorées");
  } finally { w.fetch = real; w.localStorage.removeItem(t.RESCUE_KEY); }
  freshState();
});

test("Accessibilité : contraste suffisant (WCAG AA) dans chaque thème", async () => {
  const rgba = (c) => { const m = c.match(/[\d.]+/g).map(Number); const k = /^color\(srgb/.test(c) ? 255 : 1; return [m[0] * k, m[1] * k, m[2] * k, m[3] == null ? 1 : m[3]]; };
  const over = (a, b) => [0, 1, 2].map((i) => a[i] * a[3] + b[i] * (1 - a[3])).concat(1);
  const lum = (c) => { const [r, g, b] = c.slice(0, 3).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
  const weak = new Set();
  for (const theme of ["light", "dark", "neon", "pastel", "deep"]) {
    freshState();
    t.state.completed = ["yolo"]; t.state.counts.pull_shark = 20; t.state.theme = theme; t.state.user = "bob"; t.state.log = [{ t: Date.now(), text: "note" }];
    t.renderAll();
    w.document.querySelectorAll("details").forEach((d) => { d.open = true; });
    $("timer-box").classList.remove("flash");
    await sleep(500); // fin des transitions de couleur
    for (const el of w.document.querySelectorAll("main *")) {
      if (!el.getClientRects().length || el.disabled || el.closest(".sr-only")) continue;
      if (![...el.childNodes].some((n) => n.nodeType === 3 && /[\p{L}\d]/u.test(n.textContent))) continue;
      const layers = []; let node = el, alpha = 1, image = false;
      while (node) {
        const s = w.getComputedStyle(node); alpha *= Number(s.opacity);
        if (s.backgroundImage !== "none") { image = true; break; } // dégradé ou image : non mesurable ici
        const c = rgba(s.backgroundColor); layers.push(c);
        if (c[3] === 1) break;
        node = node.parentElement;
      }
      if (image) continue;
      const bg = layers.reverse().reduce((acc, l) => over(l, acc), [255, 255, 255, 1]);
      const st = w.getComputedStyle(el), fg = rgba(st.color); fg[3] *= alpha;
      const a = lum(over(fg, bg)), b = lum(bg), ratio = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
      const size = parseFloat(st.fontSize), large = size >= 24 || (size >= 18.66 && Number(st.fontWeight) >= 700);
      if (ratio < (large ? 3 : 4.5) - 0.01) weak.add(`${theme} ${el.id || el.className || el.tagName} ${ratio.toFixed(2)}`);
    }
  }
  w.document.querySelectorAll("details").forEach((d) => { d.open = false; });
  freshState();
  equal([...weak], [], "textes trop pâles");
});

test("Écriture refusée pendant un import ou un retour en arrière : rien n'est annoncé à tort", () => {
  freshState();
  t.state.completed = ["yolo"]; t.saveState();
  const proto = w.Storage.prototype, real = proto.setItem;
  const refuse = () => { proto.setItem = function (k, v) { if (k === t.STORAGE_KEY) throw new w.DOMException("plein", "QuotaExceededError"); return real.call(this, k, v); }; };
  try {
    refuse();
    equal(t.installState(t.parseBackup('{"completed":["quickdraw"]}'), null, "fait"), false, "import refusé");
    equal(t.state.completed, ["yolo"], "progression gardée à l'écran");
    assert($("toast").classList.contains("error") && $("toast").textContent !== "fait", "message d'échec");
    proto.setItem = real;
    equal(t.installState(t.parseBackup('{"completed":["quickdraw"]}'), null, "fait"), true, "import accepté");
    refuse(); t.undoReplace();
    equal([t.state.completed, t.readRescue().state.completed], [["quickdraw"], ["yolo"]], "retour en arrière refusé : rien ne change, copie de secours gardée");
  } finally { proto.setItem = real; }
  equal(JSON.parse(w.localStorage.getItem(t.STORAGE_KEY)).completed, ["quickdraw"], "stockage cohérent avec l'écran");
  t.saveState(); w.localStorage.removeItem(t.RESCUE_KEY); freshState();
});

test("Lecture refusée au démarrage : la progression n'est pas écrasée", () => {
  freshState();
  t.state.completed = ["yolo"]; t.saveState();
  const proto = w.Storage.prototype, real = proto.getItem;
  proto.getItem = () => { throw new w.DOMException("bloqué", "SecurityError"); };
  try {
    t.state = t.loadState(); t.state.lang = "fr";
    equal([t.readFailed, t.saveState(), t.retryRead()], [true, false, false], "aucune écriture");
    assert(!$("save-alert").classList.contains("hidden"), "bandeau affiché");
  } finally { proto.getItem = real; }
  equal(JSON.parse(w.localStorage.getItem(t.STORAGE_KEY)).completed, ["yolo"], "progression intacte");
  $("save-alert-retry").click();
  equal([t.state.completed, t.readFailed], [["yolo"], false], "progression retrouvée en réessayant");
  assert($("save-alert").classList.contains("hidden"), "bandeau retiré");
  freshState();
});

test("Prévision : date estimée pour Pull Shark Argent", () => {
  freshState();
  const now = new Date("2026-12-11T12:00:00Z");
  const prs = (n, daysAgo) => Array.from({ length: n }, (_, i) => ({ at: new Date(now.getTime() - (i % daysAgo) * 864e5).toISOString() }));
  const f = t.forecastPullShark(68, prs(60, 30), now);
  equal([f.target, f.tier, f.remaining, Math.round(f.perDay * 100) / 100, f.days], [128, 2, 60, 2.07, 29], "60 PR en 29 jours → ≈ 2 par jour");
  equal(t.forecastPullShark(61, prs(61, 1), now).days, 8, "débutant : 7 jours minimum de recul");
  equal(t.forecastPullShark(10, [], now).date, null, "aucune PR récente : pas de date");
  equal(t.forecastPullShark(10, [], now).target, 16, "Bronze visé");
  equal(t.forecastPullShark(2000, [], now).done, true, "Or atteint");
  t.state.sync = { at: Date.now(), user: "x", data: { mergedPrs: 68, bestStars: 0, prs: prs(60, 30).map(() => ({ at: new Date().toISOString() })) } };
  t.renderSync();
  assert(!$("forecast").classList.contains("hidden"), "prévision affichée");
  assert($("forecast").textContent.includes("Pull Shark Argent (128 PR)"), $("forecast").textContent);
});

test("Hors ligne : message clair, synchro en attente puis relancée au retour d'Internet", async () => {
  freshState(); t.state.user = "alice";
  w.dispatchEvent(new w.Event("offline"));
  assert(!t.isOnline(), "devrait se savoir hors ligne");
  await t.syncGithub(true);
  assert(t.syncPending, "synchro mise en attente");
  assert(!$("offline-note").classList.contains("hidden"), "message hors ligne affiché");
  assert($("offline-note").textContent.includes("se relancera toute seule"), $("offline-note").textContent);
  assert($("sync-btn").textContent.includes("En attente d'Internet"), $("sync-btn").textContent);
  const realFetch = w.fetch;
  w.fetch = async (url) => {
    const body = /\/users\/[^/]+\/repos/.test(url) ? [] : { total_count: 5, items: [], stargazers_count: 1 };
    return { ok: true, status: 200, headers: { get: () => null }, json: async () => body };
  };
  try {
    w.dispatchEvent(new w.Event("online"));
    await sleep(400);
    assert(t.isOnline(), "de retour en ligne");
    assert(!t.syncPending, "plus rien en attente");
    equal(t.state.sync.data.mergedPrs, 5, "synchro faite automatiquement");
    assert($("offline-note").classList.contains("hidden"), "message caché");
  } finally {
    w.fetch = realFetch;
  }
});

test("Code découpé : chaque fichier js/ est petit, chargé et en cache", async () => {
  const files = [...w.document.querySelectorAll("script[src]")].map((s) => s.getAttribute("src"));
  equal(files.slice(0, 2), ["i18n.js", "badges.js"], "traduction et logos d'abord");
  equal(files[files.length - 1], "js/demarrage.js", "démarrage en dernier");
  assert(!files.includes("app.js"), "l'ancien app.js ne doit plus être chargé");
  for (const f of files.filter((x) => x.startsWith("js/"))) {
    const r = await fetch(f, { cache: "no-store" });
    assert(r.ok, `fichier manquant : ${f}`);
    const lines = (await r.text()).split("\n").length;
    assert(lines < 700, `${f} est trop long (${lines} lignes)`);
  }
  assert(t.state && Array.isArray(t.state.completed), "état chargé au démarrage");
});

/* ---------- Lancement ---------- */
async function run() {
  await loadApp();
  await sleep(300);
  const list = document.getElementById("results");
  for (const t of tests) {
    const li = document.createElement("li");
    try {
      await t.fn();
      li.className = "pass";
      li.textContent = `✅ ${t.name}`;
      results.push({ name: t.name, ok: true });
    } catch (e) {
      li.className = "fail";
      li.textContent = `❌ ${t.name}`;
      const small = document.createElement("small");
      small.textContent = e && e.message ? e.message : String(e);
      li.appendChild(small);
      results.push({ name: t.name, ok: false, error: small.textContent });
    }
    list.appendChild(li);
  }
  try { freshState(); localStorage.removeItem("badgequest_test"); } catch (e) { /* ignoré */ }
  const failed = results.filter((r) => !r.ok).length;
  const summary = document.getElementById("summary");
  summary.className = failed ? "ko" : "ok";
  summary.textContent = failed ? `❌ ${failed} test(s) en échec sur ${results.length}` : `✅ ${results.length} tests réussis`;
  window.TEST_RESULTS = results;
}

run();
