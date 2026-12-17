/* BadgeQuest Offline — Son, vibration, écran allumé et notifications.
   Fichier chargé par index.html, dans l'ordre (voir js/README.md). */
"use strict";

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
