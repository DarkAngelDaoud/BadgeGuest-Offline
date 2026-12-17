/* BadgeQuest Offline — Export / import, sauvegarde automatique chaque semaine et journal.
   Fichier chargé par index.html, dans l'ordre (voir js/README.md). */
"use strict";

/* ---------- Export / import ---------- */
function exportJson(auto = false) {
  state.backup.lastAt = Date.now();
  const data = JSON.stringify(Object.assign({ app: "BadgeQuest Offline", exportedAt: new Date().toISOString() }, state), null, 2);
  const blob = new Blob([data], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `badgequest-sauvegarde-${todayKey()}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  addLog(auto ? T("💾 Sauvegarde automatique de la semaine") : T("💾 Progression exportée"));
  saveState();
  renderLog();
  renderBackup();
  toast(auto ? T("💾 Sauvegarde de la semaine téléchargée : garde-la au chaud !") : T("💾 Sauvegarde téléchargée"));
}

/* ---------- Sauvegarde automatique chaque semaine ----------
   Le navigateur ne peut pas écrire un fichier tout seul : on télécharge la sauvegarde
   au premier geste (toucher, clic, touche) quand la dernière a 7 jours ou plus. */
const BACKUP_EVERY_MS = 7 * 24 * 60 * 60 * 1000;
let backupArmed = false;

const backupDue = (lastAt, now = Date.now()) => !lastAt || now - lastAt >= BACKUP_EVERY_MS;

function autoBackupIfDue(now = Date.now()) {
  if (!state.backup.auto || !backupDue(state.backup.lastAt, now)) return false;
  exportJson(true);
  return true;
}

function armAutoBackup() {
  if (backupArmed || TEST_MODE || !state.backup.auto || !backupDue(state.backup.lastAt)) return;
  backupArmed = true;
  const run = () => {
    ["pointerdown", "keydown"].forEach((ev) => document.removeEventListener(ev, run, true));
    backupArmed = false;
    setTimeout(() => autoBackupIfDue(), 300);
  };
  ["pointerdown", "keydown"].forEach((ev) => document.addEventListener(ev, run, true));
}

function renderBackup() {
  const b = state.backup;
  $("backup-toggle").checked = b.auto;
  const el = $("backup-status");
  const day = (ms) => formatDay(new Date(ms).toISOString());
  if (!b.lastAt) el.textContent = b.auto ? T("Aucune sauvegarde pour l'instant : la première se fera à ton prochain geste dans l'appli.") : T("Aucune sauvegarde pour l'instant.");
  else el.textContent = T("Dernière sauvegarde : {date}", { date: day(b.lastAt) }) + (b.auto ? T(" • prochaine vers le {date}", { date: day(b.lastAt + BACKUP_EVERY_MS) }) : "");
}

function setupBackup() {
  $("backup-toggle").addEventListener("change", (e) => {
    state.backup.auto = e.target.checked;
    saveState();
    renderBackup();
    toast(state.backup.auto ? T("💾 Sauvegarde automatique chaque semaine activée") : T("Sauvegarde automatique coupée"));
    armAutoBackup();
  });
  renderBackup();
  armAutoBackup();
  document.addEventListener("visibilitychange", () => { if (!document.hidden) armAutoBackup(); });
}
function hasUnsafeKeys(o, d = 0) {
  if (d > 24 || !o || typeof o !== "object") return d > 24;
  if (Array.isArray(o)) return o.some((x) => hasUnsafeKeys(x, d + 1));
  for (const k of Object.getOwnPropertyNames(o)) {
    if (k === "__proto__" || k === "constructor" || k === "prototype") return true;
    if (hasUnsafeKeys(o[k], d + 1)) return true;
  }
  return false;
}

function importJson(file) {
  if (!file) return;
  if (file.size > 1024 * 1024) { toast(T("Fichier trop gros pour une sauvegarde."), true); return; }
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const data = JSON.parse(reader.result);
      if (!data || typeof data !== "object" || Array.isArray(data) || hasUnsafeKeys(data) || !Array.isArray(data.completed)) throw new Error("format");
      delete data.app;
      delete data.exportedAt;
      clearInterval(timerInterval);
      state = normalizeState(data);
      addLog(T("📥 Progression importée"));
      saveState();
      renderAll();
      resumeTimerAfterLoad();
      toast(T("📥 Progression restaurée !"));
    } catch (e) {
      toast(T("Ce fichier n'est pas une sauvegarde BadgeQuest valide."), true);
    }
  };
  reader.onerror = () => toast(T("Lecture du fichier impossible."), true);
  reader.readAsText(file);
}

let resetArmed = null;
function resetAll() {
  const btn = $("reset-all-btn");
  if (!resetArmed) {
    btn.textContent = T("⚠️ Appuie encore pour confirmer");
    resetArmed = setTimeout(() => { resetArmed = null; btn.textContent = T("🗑️ Tout réinitialiser"); }, 4000);
    return;
  }
  clearTimeout(resetArmed);
  resetArmed = null;
  btn.textContent = T("🗑️ Tout réinitialiser");
  clearInterval(timerInterval);
  state = defaultState();
  saveState();
  renderAll();
  toast(T("Progression remise à zéro."));
}

/* ---------- Journal ---------- */
function setupLog() {
  $("log-form").addEventListener("submit", (e) => {
    e.preventDefault();
    const input = $("log-input");
    const text = input.value.trim();
    if (!text) return;
    addLog(`📝 ${text}`);
    const today = todayKey();
    if (state.notesToday.day !== today) state.notesToday = { day: today, count: 0 };
    if (state.notesToday.count < BONUS.notesPerDay) {
      state.notesToday.count += 1;
      state.bonusXp += BONUS.note;
    }
    bumpStreak();
    input.value = "";
    saveState();
    renderLog();
    renderStatus();
  });
  $("clear-log-btn").addEventListener("click", () => {
    state.log = [];
    saveState();
    renderLog();
  });
}
