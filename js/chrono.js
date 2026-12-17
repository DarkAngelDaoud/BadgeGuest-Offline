/* BadgeQuest Offline — Chrono de quête (basé sur l'heure de fin).
   Fichier chargé par index.html, dans l'ordre (voir js/README.md). */
"use strict";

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
