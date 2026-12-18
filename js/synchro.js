/* BadgeQuest Offline — Synchronisation GitHub, historique, alerte nouveau badge, hors ligne et prévision.
   Fichier chargé par index.html, dans l'ordre (voir js/README.md). */
"use strict";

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
    const co = await ghGet(`/search/commits?q=${q(`author:${user} co-authored-by`)}&per_page=100`);
    coCommits = countHumanCoCommits(co.items);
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

/* Compte les commits co-écrits avec une vraie personne : les assistants IA et les robots ne donnent pas le badge. */
const NOT_HUMAN = /\[bot\]|noreply@anthropic\.com|copilot|cursoragent|@openai\.com|aider\.chat|devin-ai/i;
function countHumanCoCommits(items) {
  return (Array.isArray(items) ? items : []).filter((it) => {
    const msg = String((it && it.commit && it.commit.message) || "");
    const lines = msg.match(/^co-authored-by:.*$/gim) || [];
    return lines.some((l) => !NOT_HUMAN.test(l));
  }).length;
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
  info.textContent = T(total > 1 ? "{n} PR fusionnées au total" : "{n} PR fusionnée au total", { n: total }) + (s.user ? T(" pour {user}", { user: s.user }) : "")
    + (total > 100 ? T(" (liste et graphiques : les 100 plus récentes)") : "");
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

/* Vrai si les chiffres enregistrés viennent d'un autre compte que le pseudo actuel. */
function accountChanged() {
  const s = state.sync;
  return !!(s && s.at && s.data && slug(s.user) && slug(state.user) && slug(s.user).toLowerCase() !== slug(state.user).toLowerCase());
}

/* Nouveau compte : badges et compteurs repartent de zéro ; journal, réglages, amis et XP des sprints restent. */
function resetForAccount() {
  const next = normalizeState(JSON.parse(JSON.stringify(state)));
  next.completed = [];
  next.counts = {};
  next.steps = {};
  next.sync = null;
  next.lastAlert = null;
  return next;
}

let pendingAccount = null; // { data, user } : chiffres lus, en attente du choix
function askAccount(data) {
  pendingAccount = { data, user: state.user };
  $("account-text").textContent = T("Les badges affichés viennent de {old}. Que veux-tu faire pour {user} ?", { old: slug(state.sync.user), user: slug(state.user) });
  const dlg = $("account-dialog");
  if (dlg.showModal) dlg.showModal(); else dlg.setAttribute("open", "");
  $("account-new-btn").focus();
}

function closeAccount(choice) {
  const p = pendingAccount;
  pendingAccount = null;
  const dlg = $("account-dialog");
  if (dlg.close) dlg.close(); else dlg.removeAttribute("open");
  if (!p || !choice || p.user !== state.user) { renderSync(); return; }
  if (choice === "new" && !installState(resetForAccount(), T("👤 Nouveau compte GitHub : {user}", { user: slug(p.user) }), T("🔄 Synchronisé avec GitHub"))) return;
  applySync(p.data);
  renderSync();
}

function setupAccount() {
  $("account-new-btn").addEventListener("click", () => closeAccount("new"));
  $("account-keep-btn").addEventListener("click", () => closeAccount("keep"));
  $("account-cancel-btn").addEventListener("click", () => closeAccount(null));
  $("account-dialog").addEventListener("cancel", () => { pendingAccount = null; });
}

function applySync(data) {
  const before = renderStatus();
  const levelsBefore = badgeLevels();
  const firstSync = !(state.sync && state.sync.at) || accountChanged();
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
  if (!manual && accountChanged()) { renderSync(); return; } // on attend que la personne demande ce nouveau compte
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
    const ask = accountChanged();
    if (slug(state.user) !== user) return; // pseudo modifié pendant la lecture
    if (ask) askAccount(data); else applySync(data);
    syncPending = false;
    clearTimeout(offlineRetry.timer);
    offlineRetry = { timer: null, count: 0 };
    if (manual && !ask) toast(T("🔄 Synchronisé avec GitHub"));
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
  $("sync-changed").classList.toggle("hidden", !accountChanged());
  $("sync-invite").classList.toggle("hidden", !!slug(state.user));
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
