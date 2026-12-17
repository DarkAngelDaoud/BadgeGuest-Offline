/* BadgeQuest Offline — Profil public, amis suivis et raccourcis de l'icône.
   Fichier chargé par index.html, dans l'ordre (voir js/README.md). */
"use strict";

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
