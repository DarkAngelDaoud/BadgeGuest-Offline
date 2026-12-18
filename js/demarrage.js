/* BadgeQuest Offline — Démarrage de l'appli (et API du mode test).
   Fichier chargé par index.html, dans l'ordre (voir js/README.md). */
"use strict";

state = loadState(); // ici seulement : la lecture a besoin de fonctions définies dans les autres fichiers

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
  setupStorage();
  setupBackup();
  setupImport();
  setupAccount();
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
    get readFailed() { return readFailed; }, retryRead, installState, accountChanged, closeAccount, loadState, adoptSaved, renderStorageAlert, get saveFailed() { return saveFailed; }, UNREADABLE_KEY, normalizeState, parseBackup, askImport, closeImport, undoReplace, readRescue, RESCUE_KEY, startCountdown, timerRunning, togglePause, resetCountdown,
    dailyIndexFor, completeDaily, compactPrs, countHumanCoCommits, feteFor, applyFete, weeklyCounts, renderCommand,
    drawShareCard, runShortcut, todayKey, prsByDay, calLevel, contributionStreak,
    estimateTier, profileLink, openProfile, closeProfile, addFriend, removeFriend,
    applySync, newBadges, backupDue, renderBackup, autoBackupIfDue, renderSync, forecastPullShark, syncGithub, isOnline,
    get syncPending() { return syncPending; }
  };
}
