/* BadgeQuest Offline — État sauvegardé (localStorage) et petits outils communs.
   Fichier chargé par index.html, dans l'ordre (voir js/README.md). */
"use strict";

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

let state = null; // chargé dans js/demarrage.js, une fois tous les fichiers lus
let timerInterval = null;
let warnedOneMinute = false;
let lastCommand = "";
let audioCtx = null;
let lastCountdownBeep = null;
let wakeLock = null;
let deferredInstall = null;

/* ---------- Nettoyage d'une sauvegarde ----------
   Un fichier importé ou un stockage abîmé peut contenir n'importe quoi : chaque champ est ramené à un type sûr. */
const isObj = (o) => !!o && typeof o === "object" && !Array.isArray(o);
const cleanText = (v, max = 200) => (typeof v === "string" || typeof v === "number" ? String(v).slice(0, max) : "");
const cleanCount = (v) => { const n = Math.floor(Number(v)); return Number.isFinite(n) && n > 0 ? n : 0; };
const cleanTime = (v) => { const n = Number(v); return Number.isFinite(n) && n > 0 && n <= 8.64e15 ? n : 0; };
const cleanDay = (v) => (/^\d{4}-\d{2}-\d{2}$/.test(String(v)) ? String(v) : null);
const cleanGithubUrl = (v) => (/^https:\/\/github\.com\//.test(String(v)) ? String(v) : "");

/* Chiffres lus sur GitHub (synchro et amis suivis). */
function cleanStats(d) {
  if (!isObj(d)) return null;
  const prs = (Array.isArray(d.prs) ? d.prs : [])
    .filter((p) => isObj(p) && cleanGithubUrl(p.url) && Number.isFinite(Date.parse(p.at)))
    .slice(0, 100)
    .map((p) => ({ n: cleanCount(p.n), title: cleanText(p.title, 140), url: cleanGithubUrl(p.url), repo: cleanText(p.repo), at: String(p.at) }));
  const out = Object.assign({}, d, { mergedPrs: cleanCount(d.mergedPrs), bestStars: cleanCount(d.bestStars), bestRepo: cleanText(d.bestRepo), prs });
  if ("quickUrl" in d) out.quickUrl = cleanGithubUrl(d.quickUrl);
  if ("projectStars" in d) out.projectStars = d.projectStars == null ? null : cleanCount(d.projectStars);
  if ("coCommits" in d) out.coCommits = d.coCommits == null ? null : cleanCount(d.coCommits);
  if ("user" in d) out.user = cleanText(d.user, 39);
  if ("name" in d) out.name = cleanText(d.name, 80);
  return out;
}

function cleanTimer(t) {
  if (!isObj(t)) return null;
  const total = cleanCount(t.total), endAt = cleanTime(t.endAt);
  if (!total || !endAt) return null;
  return { endAt, total, pausedLeft: t.pausedLeft == null ? null : Math.min(cleanCount(t.pausedLeft), total), label: cleanText(t.label) };
}

function normalizeState(raw) {
  const base = defaultState();
  if (!isObj(raw)) return base;
  const s = Object.assign(base, raw);
  s.completed = Array.isArray(s.completed) ? [...new Set(s.completed)].filter((id) => QUESTS.some((q) => q.id === id)) : [];
  s.log = (Array.isArray(s.log) ? s.log : [])
    .filter((e) => isObj(e) && cleanTime(e.t) && cleanText(e.text))
    .slice(0, 200)
    .map((e) => ({ t: cleanTime(e.t), text: cleanText(e.text) }));
  const def = defaultState();
  ["user", "repo", "branch", "coName", "coEmail"].forEach((k) => { s[k] = typeof s[k] === "string" ? s[k].slice(0, 200) : def[k]; });
  s.sound = s.sound !== false;
  s.vibrate = s.vibrate !== false;
  s.notesToday = isObj(s.notesToday) ? { day: cleanDay(s.notesToday.day), count: cleanCount(s.notesToday.count) } : def.notesToday;
  s.timer = cleanTimer(s.timer);
  // Ancien format : streak était un nombre
  if (typeof s.streak === "number") s.streak = { count: s.streak, lastDay: todayKey() };
  s.streak = isObj(s.streak) ? { count: cleanCount(s.streak.count), lastDay: cleanDay(s.streak.lastDay) } : def.streak;
  s.steps = isObj(s.steps) ? s.steps : {};
  Object.keys(s.steps).forEach((k) => { if (Array.isArray(s.steps[k])) s.steps[k] = s.steps[k].slice(0, 50).map(Boolean); else delete s.steps[k]; });
  s.counts = isObj(s.counts) ? s.counts : {};
  Object.keys(s.counts).forEach((k) => { s.counts[k] = cleanCount(s.counts[k]); });
  if (!THEMES.some((t) => t.id === s.theme)) s.theme = "auto";
  if (!["fr", "en"].includes(s.lang)) s.lang = null;
  s.reminder = Object.assign({ on: false, time: "19:00", lastDay: null }, isObj(s.reminder) ? s.reminder : {});
  s.reminder.on = s.reminder.on === true;
  if (!/^\d{2}:\d{2}$/.test(String(s.reminder.time))) s.reminder.time = "19:00";
  s.sync = isObj(s.sync)
    ? { at: cleanTime(s.sync.at) || null, user: cleanText(s.sync.user), data: cleanStats(s.sync.data), error: cleanText(s.sync.error) || null, errorAt: cleanTime(s.sync.errorAt) || null }
    : null;
  s.friends = (Array.isArray(s.friends) ? s.friends : [])
    .filter((f) => f && typeof f.user === "string" && /^[A-Za-z0-9-]{1,39}$/.test(f.user))
    .slice(0, 5)
    .map((f) => ({ user: f.user, data: cleanStats(f.data), at: cleanTime(f.at), error: cleanText(f.error) }));
  s.daily = isObj(s.daily) && Number.isInteger(s.daily.idx) && cleanDay(s.daily.day)
    ? { day: cleanDay(s.daily.day), idx: s.daily.idx, done: s.daily.done === true, swapped: s.daily.swapped === true }
    : null;
  s.wakeLock = s.wakeLock !== false;
  s.badgeAlert = s.badgeAlert !== false;
  const bk = s.backup && typeof s.backup === "object" ? s.backup : {};
  s.backup = { auto: bk.auto !== false, lastAt: Number(bk.lastAt) > 0 ? Number(bk.lastAt) : null };
  s.lastAlert = s.lastAlert && typeof s.lastAlert === "object" && Array.isArray(s.lastAlert.items)
    ? { at: Number(s.lastAlert.at) || 0, items: s.lastAlert.items.filter((it) => it && questById(it.id)).slice(0, 7).map((it) => ({ id: it.id, tier: Math.max(0, Math.floor(Number(it.tier) || 0)) })), seen: !!s.lastAlert.seen }
    : null;
  s.bonusXp = cleanCount(s.bonusXp);
  s.sprints = cleanCount(s.sprints);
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
