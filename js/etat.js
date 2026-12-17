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
