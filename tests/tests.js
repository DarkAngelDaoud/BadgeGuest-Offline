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

let w; // fenêtre de l'appli
const app = (code) => w.eval(code); // accès aux constantes et fonctions de app.js
const $ = (id) => w.document.getElementById(id);
const pageErrors = [];

function loadApp() {
  return new Promise((resolve) => {
    try { localStorage.removeItem("badgequest_test"); } catch (e) { /* ignoré */ }
    const frame = document.getElementById("app");
    frame.onload = () => {
      w = frame.contentWindow;
      w.addEventListener("error", (e) => pageErrors.push(e.message));
      resolve();
    };
    frame.src = "index.html?test";
  });
}

/* Remet l'appli à zéro entre deux tests. */
function freshState() {
  app("clearInterval(timerInterval); state = defaultState(); state.lang = 'fr'; saveState(); renderAll();");
}

/* ---------- Les tests ---------- */

test("La page se charge sans erreur JavaScript", () => {
  equal(pageErrors, [], "erreurs");
  assert(app("typeof init") === "function", "app.js n'est pas chargé");
});

test("Les 7 badges s'affichent sur l'accueil", () => {
  equal(w.document.querySelectorAll("#badge-shelf .shelf-item").length, 7, "nombre de badges");
  equal(w.document.querySelectorAll("#quest-list .quest-item").length, 7, "nombre de quêtes");
});

test("Cocher un badge donne de l'XP et le note dans le journal", () => {
  freshState();
  const before = app("computeXp()");
  app("toggleQuest(questById('quickdraw'), true)");
  equal(app("computeXp()") - before, 120, "XP gagnée");
  assert(app("isDone(questById('quickdraw'))"), "Quickdraw devrait être obtenu");
  assert($("log-list").textContent.includes("Quickdraw"), "le journal devrait le mentionner");
  app("toggleQuest(questById('quickdraw'), false)");
  equal(app("computeXp()"), before, "XP après avoir décoché");
});

test("Paliers de Pull Shark (2, 16, 128, 1024)", () => {
  freshState();
  const tier = (n) => { app(`state.counts.pull_shark = ${n}`); return app("tierIndex(questById('pull_shark'))"); };
  equal([tier(0), tier(1), tier(2), tier(15), tier(16), tier(128), tier(5000)], [0, 0, 1, 1, 2, 3, 4], "paliers");
});

test("Niveaux : 150 XP par niveau", () => {
  freshState();
  app("state.bonusXp = 310; renderStatus();");
  assert($("status-bar").textContent.startsWith("Niveau 3"), `barre d'état : ${$("status-bar").textContent}`);
});

test("Une sauvegarde abîmée ne casse pas l'appli", () => {
  const s = app("normalizeState({ completed: ['inconnu', 'yolo'], streak: 4, counts: { pull_shark: '7.9' }, theme: 'violet', lang: 'de' })");
  equal(s.completed, ["yolo"], "badges inconnus retirés");
  equal(s.streak.count, 4, "ancienne série reprise");
  equal(s.counts.pull_shark, 7, "compteur arrondi");
  equal(s.theme, "auto", "thème invalide");
  equal(s.lang, null, "langue invalide");
  equal(app("normalizeState(null).completed"), [], "sauvegarde vide");
});

test("Chrono : lancement, pause, reprise et remise à zéro", async () => {
  freshState();
  app("startCountdown(300, 'Sprint 3 min')");
  assert(app("timerRunning()"), "le chrono devrait tourner");
  app("togglePause()");
  assert(!app("timerRunning()"), "le chrono devrait être en pause");
  assert($("timer-label").textContent.includes("en pause"), "libellé de pause");
  app("togglePause()");
  assert(app("timerRunning()"), "le chrono devrait reprendre");
  app("resetCountdown()");
  equal(app("state.timer"), null, "chrono remis à zéro");
});

test("Chrono : la fin donne un sprint et de l'XP", async () => {
  freshState();
  app("startCountdown(1, 'Sprint 3 min')");
  await sleep(1500);
  equal(app("state.sprints"), 1, "sprints terminés");
  equal(app("state.bonusXp"), 15, "XP du sprint");
});

test("Objectif du jour : même mission toute la journée, +20 XP une seule fois", () => {
  freshState();
  equal(app("dailyIndexFor('2026-12-11')"), app("dailyIndexFor('2026-12-11')"), "mission stable");
  const xp = app("computeXp()");
  app("completeDaily(); completeDaily();");
  equal(app("computeXp()") - xp, 20, "XP de l'objectif du jour");
  assert($("daily-done-btn").disabled, "bouton désactivé après validation");
});

test("Historique : seules les vraies PR GitHub sont gardées, plus récentes d'abord", () => {
  const prs = app(`compactPrs([
    { number: 1, title: "A", html_url: "https://github.com/u/r/pull/1", repository_url: "https://api.github.com/repos/u/r", pull_request: { merged_at: "2026-12-01T10:00:00Z" } },
    { number: 2, title: "B", html_url: "javascript:alert(1)", repository_url: "https://api.github.com/repos/u/r", pull_request: { merged_at: "2026-12-02T10:00:00Z" } },
    { number: 3, title: "C", html_url: "https://github.com/u/r/pull/3", repository_url: "https://api.github.com/repos/u/r", pull_request: { merged_at: "2026-12-05T10:00:00Z" } }
  ])`);
  equal(prs.map((p) => p.n), [3, 1], "PR gardées");
  equal(prs[0].repo, "u/r", "dépôt");
});

test("Graphique : PR comptées par semaine (lundi → dimanche)", () => {
  const counts = app(`weeklyCounts([
    { at: "2026-12-07T09:00:00" }, { at: "2026-12-13T20:00:00" }, { at: "2026-12-14T08:00:00" }, { at: "2026-10-01T08:00:00" }
  ], new Date("2026-12-16T12:00:00")).map((x) => x.count)`);
  equal(counts.length, 8, "8 semaines");
  equal(counts.slice(-2), [2, 1], "deux dernières semaines");
  equal(counts.reduce((a, b) => a + b, 0), 3, "PR trop anciennes ignorées");
});

test("Générateur Git : le pseudo et le dépôt sont insérés", () => {
  freshState();
  app("state.user = 'Ana'; state.repo = 'mon-depot'; currentCmdKey = 'branch'; renderCommand();");
  assert($("git-output").textContent.includes("github.com/Ana/mon-depot/compare"), "lien de PR");
  app("state.user = 'a\"b`c'; renderCommand();");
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
  const src = await (await fetch("app.js", { cache: "no-store" })).text();
  const dict = app("I18N_EN");
  const keys = [...src.matchAll(/\bT\("((?:[^"\\]|\\.)*)"/g)].map((m) => JSON.parse(`"${m[1]}"`));
  assert(keys.length > 100, `trop peu de textes trouvés (${keys.length})`);
  const missing = [...new Set(keys)].filter((k) => !(k in dict));
  equal(missing, [], "textes sans traduction");
  const quests = app("QUESTS.filter((q) => !q.en || !q.en.desc || q.en.steps.length !== q.steps.length).map((q) => q.id)");
  equal(quests, [], "quêtes sans traduction complète");
  equal(app("DAILY_MISSIONS.filter((m) => !m.en).length"), 0, "missions sans traduction");
});

test("Partage : l'image 1080×1080 se dessine", async () => {
  freshState();
  const canvas = await app("drawShareCard()");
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
  app("state.sync = { at: Date.now(), user: 'x', data: { mergedPrs: 0, prs: [], bestStars: 0, projectStars: 7 } }; renderSync();");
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
  app("runShortcut('sprint')");
  assert(app("timerRunning()"), "le raccourci sprint devrait lancer le chrono");
  app("resetCountdown()");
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
  equal(app("JSON.parse(localStorage.getItem(STORAGE_KEY)).theme"), "deep", "choix enregistré");
  equal(app("normalizeState({ completed: [], theme: 'arc-en-ciel' }).theme"), "auto", "thème inconnu");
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
  const today = app("todayKey()");
  app(`state.sync = { at: Date.now(), user: "x", data: { mergedPrs: 3, bestStars: 0, prs: [
    { n: 1, title: "a", url: "https://github.com/u/r/pull/1", repo: "u/r", at: new Date().toISOString() },
    { n: 2, title: "b", url: "https://github.com/u/r/pull/2", repo: "u/r", at: new Date().toISOString() },
    { n: 3, title: "c", url: "https://github.com/u/r/pull/3", repo: "u/r", at: new Date(Date.now() - 3 * 864e5).toISOString() }
  ] } }; renderSync();`);
  equal(app(`prsByDay(state.sync.data.prs)["${today}"]`), 2, "PR du jour");
  equal(w.document.querySelectorAll("#cal-grid .cal-col").length, 18, "18 semaines");
  equal(w.document.querySelectorAll("#cal-grid .cal-cell.l2").length, 1, "jour à 2 PR");
  equal(w.document.querySelectorAll("#cal-grid .cal-cell.l1").length, 1, "jour à 1 PR");
  assert($("cal-summary").textContent.startsWith("2 jours"), $("cal-summary").textContent);
  equal([0, 1, 2, 3, 6, 7].map((n) => app(`calLevel(${n})`)), [0, 1, 2, 2, 3, 4], "niveaux de couleur");
});

test("Série de contributions : jours d'affilée et record", () => {
  const now = "new Date('2026-12-11T15:00:00')";
  const st = (days) => app(`contributionStreak(${JSON.stringify(Object.fromEntries(days.map((d) => [d, 1])))}, ${now})`);
  equal(st(["2026-12-09", "2026-12-10", "2026-12-11"]), { current: 3, best: 3, today: true }, "série jusqu'à aujourd'hui");
  equal(st(["2026-12-09", "2026-12-10"]), { current: 2, best: 2, today: false }, "série jusqu'à hier (pas encore cassée)");
  equal(st(["2026-12-01", "2026-12-02", "2026-12-03", "2026-12-04", "2026-12-10"]), { current: 1, best: 4, today: false }, "record plus ancien");
  equal(st(["2026-12-05"]).current, 0, "série cassée");
  equal(st(["2026-11-30", "2026-12-01"]).best, 2, "passage d'un mois à l'autre");
});

test("Profil public : badges estimés et lien partageable", async () => {
  freshState();
  equal(app("estimateTier('pull_shark', 1)"), 0, "1 PR : pas encore");
  equal(app("estimateTier('pull_shark', 20)"), 2, "20 PR : Bronze");
  equal(app("profileLink('Ada-Lovelace')"), "https://darkangeldaoud.github.io/badgequest-offline/?profil=Ada-Lovelace", "lien");
  // Mon profil : la dernière synchro suffit, sans réseau
  app("state.user = 'Alice'; state.sync = { at: Date.now(), user: 'Alice', data: { mergedPrs: 20, bestStars: 3, bestRepo: 'demo', quickdraw: true, prs: [] } }");
  await app("openProfile('Alice')");
  assert($("profile-dialog").open, "la fenêtre du profil devrait être ouverte");
  const items = w.document.querySelectorAll("#profile-badges .profile-badge");
  equal(items.length, 3, "badges vérifiables");
  equal(w.document.querySelectorAll("#profile-badges .got").length, 2, "Pull Shark et Quickdraw obtenus");
  assert(items[0].textContent.includes("Bronze"), "palier Bronze affiché");
  app("closeProfile()");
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
    await app("openProfile('bob')");
    equal($("profile-title").textContent, "Profil de Bob", "titre");
    equal(w.document.querySelectorAll("#profile-badges .got").length, 1, "seul Starstruck (40 étoiles)");
  } finally {
    w.fetch = realFetch;
    app("closeProfile()");
  }
});

test("Amis suivis : ajout, classement, retrait et limite de 5", async () => {
  freshState();
  app("state.user = 'Alice'; state.sync = { at: Date.now(), user: 'Alice', data: { mergedPrs: 20, bestStars: 3, quickdraw: true, prs: [] } }");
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
    await app("addFriend('carol')");
    await app("addFriend('@dan')");
    await app("addFriend('ghost')");
    await app("addFriend('alice')");
    equal(app("state.friends.map((f) => f.user)"), ["Carol", "Dan"], "amis ajoutés (pas le pseudo inconnu, pas soi-même)");
    const names = [...w.document.querySelectorAll("#friend-list .friend-text strong")].map((e) => e.textContent);
    equal(names, ["Carol", "Alice (toi)", "Dan"], "classement par PR fusionnées");
    app("state.friends.push(...['e1','e2','e3'].map((u) => ({ user: u, data: null, at: 0, error: '' })))");
    await app("addFriend('f6')");
    equal(app("state.friends.length"), 5, "5 amis au maximum");
    app("removeFriend('Dan')");
    assert(!app("state.friends.some((f) => f.user === 'Dan')"), "Dan retiré");
    equal(app("normalizeState(JSON.parse(JSON.stringify(state))).friends.length"), 4, "amis gardés à la sauvegarde");
  } finally {
    w.fetch = realFetch;
  }
});

test("Alerte nouveau badge : la synchro signale les paliers franchis", () => {
  freshState();
  const data = (n) => `({ mergedPrs: ${n}, bestStars: 0, bestRepo: "", prs: [], quickdraw: false, coCommits: 0 })`;
  app(`applySync(${data(20)})`);
  equal(app("state.lastAlert"), null, "pas d'alerte à la première synchro (rattrapage)");
  assert($("badge-alert").classList.contains("hidden"), "bandeau caché");
  app(`applySync(${data(130)})`);
  equal(app("state.lastAlert.items"), [{ id: "pull_shark", tier: 3 }], "Pull Shark Argent trouvé");
  assert(!$("badge-alert").classList.contains("hidden"), "bandeau affiché");
  assert($("badge-alert-text").textContent.includes("Pull Shark Argent"), $("badge-alert-text").textContent);
  app(`applySync(${data(131)})`);
  equal(app("state.lastAlert.items[0].tier"), 3, "pas de nouvelle alerte sans nouveau palier");
  $("badge-alert-close").click();
  assert($("badge-alert").classList.contains("hidden"), "bandeau fermé");
  equal(app("newBadges({ quickdraw: 0, yolo: 1 }, { quickdraw: 1, yolo: 1 })"), [{ id: "quickdraw", tier: 1 }], "comparaison");
  equal(app("normalizeState({ completed: [], badgeAlert: false }).badgeAlert"), false, "réglage gardé");
});

test("Sauvegarde auto : une fois par semaine, et le réglage est gardé", () => {
  freshState();
  const day = 864e5;
  equal([app("backupDue(null)"), app(`backupDue(Date.now() - 3 * ${day})`), app(`backupDue(Date.now() - 7 * ${day})`)], [true, false, true], "échéance");
  app("window.__exports = 0; window.__realExport = exportJson; exportJson = (auto) => { window.__exports++; state.backup.lastAt = Date.now(); renderBackup(); };");
  try {
    equal(app("autoBackupIfDue()"), true, "première sauvegarde");
    equal(app("autoBackupIfDue()"), false, "pas deux fois la même semaine");
    equal(app(`autoBackupIfDue(Date.now() + 8 * ${day})`), true, "semaine suivante");
    app("state.backup.auto = false");
    equal(app(`autoBackupIfDue(Date.now() + 20 * ${day})`), false, "réglage coupé");
    equal(app("window.__exports"), 2, "nombre de téléchargements");
    assert($("backup-status").textContent.startsWith("Dernière sauvegarde"), $("backup-status").textContent);
  } finally {
    app("exportJson = window.__realExport");
  }
  equal(app("normalizeState({ completed: [], backup: { auto: false, lastAt: 'x' } }).backup"), { auto: false, lastAt: null }, "sauvegarde abîmée");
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
