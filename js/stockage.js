/* BadgeQuest Offline — Lecture et écriture de la progression sur l'appareil (localStorage).
   Fichier chargé par index.html, dans l'ordre (voir js/README.md). */
"use strict";

const UNREADABLE_KEY = `${STORAGE_KEY}_illisible`; // contenu abîmé, mis de côté tel quel
const UNREADABLE_SEEN_KEY = `${UNREADABLE_KEY}_vu`;
let readFailed = false;  // vrai si la lecture a été refusée : rien n'est écrit tant qu'elle n'a pas réussi
let saveBlocked = false; // vrai si le contenu abîmé n'a pas pu être mis de côté : on ne l'écrase pas

function loadState() {
  let raw = null;
  try { raw = localStorage.getItem(STORAGE_KEY); } catch (e) {
    console.warn("Stockage inaccessible :", e);
    readFailed = true; // peut-être une progression qu'on ne voit pas : on ne l'écrase pas
    return defaultState();
  }
  if (!raw) return defaultState();
  try {
    const data = JSON.parse(raw);
    if (!isObj(data)) throw new Error("format");
    return normalizeState(data);
  } catch (e) {
    console.warn("Sauvegarde locale illisible, mise de côté :", e);
    saveBlocked = !keepUnreadable(raw);
    return defaultState();
  }
}

/* Met le contenu abîmé à l'abri avant que le nouvel état ne soit enregistré à sa place. */
function keepUnreadable(raw) {
  try {
    localStorage.setItem(UNREADABLE_KEY, raw);
    localStorage.removeItem(UNREADABLE_SEEN_KEY);
    return true;
  } catch (e) { return false; }
}

function readUnreadable() {
  try { return saveBlocked ? localStorage.getItem(STORAGE_KEY) : localStorage.getItem(UNREADABLE_KEY); } catch (e) { return null; }
}

let saveFailed = false; // vrai tant que le dernier enregistrement a échoué (stockage plein ou bloqué)

function saveState() {
  if (saveBlocked) return false;
  let ok = !readFailed;
  if (ok) try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (e) {
    console.warn("Impossible d'enregistrer :", e);
    ok = false;
  }
  if (ok === saveFailed) { saveFailed = !ok; renderSaveAlert(); }
  return ok;
}

/* Lecture refusée au démarrage : on réessaie. La progression enregistrée, si elle existe, l'emporte sur l'état vide. */
function retryRead(atStart = false) {
  if (!readFailed) return true;
  let raw;
  try { raw = localStorage.getItem(STORAGE_KEY); } catch (e) { return false; }
  readFailed = false;
  if (raw) { state = loadState(); renderAll(); renderStorageAlert(); if (!atStart) resumeTimerAfterLoad(); }
  return true;
}

/* Deux onglets ouverts : chacun reprend aussitôt ce que l'autre vient d'enregistrer, au lieu de l'écraser. */
function adoptSaved(raw) {
  if (!raw || saveBlocked || readFailed || raw === JSON.stringify(state)) return false;
  let next;
  try {
    const data = JSON.parse(raw);
    if (!isObj(data)) return false;
    next = normalizeState(data);
  } catch (e) { return false; }
  clearInterval(timerInterval);
  timerInterval = null;
  state = next;
  renderAll();
  if (state.timer && secondsLeft() > 0) resumeTimerAfterLoad();
  return true;
}

function readSaved() {
  try { return localStorage.getItem(STORAGE_KEY); } catch (e) { return null; }
}

/* Bandeau affiché tant que rien ne s'enregistre ; il disparaît au premier enregistrement réussi. */
function renderSaveAlert() {
  $("save-alert").classList.toggle("hidden", !saveFailed);
}

function renderStorageAlert() {
  let seen = false;
  try { seen = localStorage.getItem(UNREADABLE_SEEN_KEY) === "1"; } catch (e) { /* stockage bloqué */ }
  $("unreadable-alert").classList.toggle("hidden", seen || !readUnreadable());
}

function downloadUnreadable() {
  const raw = readUnreadable();
  if (!raw) return;
  const url = URL.createObjectURL(new Blob([raw], { type: "text/plain" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = `badgequest-contenu-abime-${todayKey()}.txt`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function setupStorage() {
  window.addEventListener("storage", (e) => { if (e.key === STORAGE_KEY) adoptSaved(e.newValue); });
  // Page gardée en mémoire puis rouverte : elle n'a pas reçu les messages entre-temps.
  window.addEventListener("pageshow", (e) => { if (e.persisted) adoptSaved(readSaved()); });
  $("save-alert-export").addEventListener("click", () => exportJson());
  $("save-alert-retry").addEventListener("click", () => { if (retryRead() && saveState()) toast(T("✅ Enregistrement réussi")); else toast(T("Toujours impossible d'enregistrer ici."), true); });
  if (!retryRead(true)) saveFailed = true; // le chrono est repris plus loin par init()
  renderSaveAlert();
  $("unreadable-download").addEventListener("click", downloadUnreadable);
  $("unreadable-close").addEventListener("click", () => {
    if (saveBlocked) { // l'utilisateur accepte de repartir de zéro
      saveBlocked = false;
      saveState();
    }
    try { localStorage.setItem(UNREADABLE_SEEN_KEY, "1"); } catch (e) { /* stockage bloqué */ }
    $("unreadable-alert").classList.add("hidden");
  });
  renderStorageAlert();
}
