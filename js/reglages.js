/* BadgeQuest Offline — Installation (PWA), notifications, rappel quotidien et thèmes.
   Fichier chargé par index.html, dans l'ordre (voir js/README.md). */
"use strict";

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
const THEME_COLOR = { light: "#EEF3F7", dark: "#0B1621", neon: "#07030f", pastel: "#fbf6fb", deep: "#000000" };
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
  applyFete();
  renderThemeMenu();
}

/* Thème de fête : choisi par la date de l'appareil, puis retour automatique au thème habituel. */
const FETES = [["neige", "2026-12-17", "2026-12-24"], ["zellige", "2026-12-25", "2026-12-31"], ["feux", "2027-01-01", "2027-01-10"]];
const FETE_KEY = "badgequest-fete";
function feteFor(d) {
  const day = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const f = FETES.find((x) => day >= x[1] && day <= x[2]);
  return f ? f[0] : null;
}
function feteOn() { try { return localStorage.getItem(FETE_KEY) !== "0"; } catch (e) { return true; } }
function applyFete(now = new Date()) {
  const day = feteFor(now), key = feteOn() ? day : null;
  if (key) document.documentElement.dataset.fete = key; else delete document.documentElement.dataset.fete;
  $("fetev").textContent = key ? T(key === "feux" ? "Bonne année 2027" : "Bonnes fêtes de fin d'année") : "";
  $("fete-choix").classList.toggle("hidden", !day);
  $("fete-on").checked = feteOn();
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
  $("fete-on").addEventListener("change", (e) => { try { localStorage.setItem(FETE_KEY, e.target.checked ? "1" : "0"); } catch (err) { /* stockage bloqué */ } applyFete(); });
  document.addEventListener("visibilitychange", () => { if (!document.hidden) applyFete(); });
  $("theme-btn").addEventListener("click", (e) => { e.stopPropagation(); toggleThemeMenu(); });
  $("theme-close-btn").addEventListener("click", () => { toggleThemeMenu(false); $("theme-btn").focus(); });
  document.addEventListener("click", (e) => {
    if (e.target.closest("a[download]")) return; // téléchargement lancé par l'appli (sauvegarde auto), pas un geste de l'utilisateur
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
