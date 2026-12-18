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
  toast(auto ? T("💾 Sauvegarde de la semaine lancée : vérifie tes téléchargements") : T("💾 Sauvegarde lancée : vérifie tes téléchargements"));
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
  renderRescue();
  if (!b.lastAt) el.textContent = b.auto ? T("Aucune sauvegarde pour l'instant : la première se fera à ton prochain geste dans l'appli.") : T("Aucune sauvegarde pour l'instant.");
  else el.textContent = T("Dernier export lancé le {date}", { date: day(b.lastAt) }) + (b.auto ? T(" • prochaine vers le {date}", { date: day(b.lastAt + BACKUP_EVERY_MS) }) : "");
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

/* Lit une sauvegarde sans toucher à l'état : renvoie l'état prêt à installer, ou lance une erreur. */
function parseBackup(text) {
  const data = JSON.parse(text);
  if (!isObj(data) || hasUnsafeKeys(data) || !Array.isArray(data.completed)) throw new Error("format");
  delete data.app;
  delete data.exportedAt;
  return normalizeState(data);
}

/* ---------- Copie de secours ----------
   Gardée à part avant tout remplacement (import, réinitialisation), pour pouvoir revenir en arrière. */
const RESCUE_KEY = `${STORAGE_KEY}_secours`;

function keepRescue() {
  try {
    localStorage.setItem(RESCUE_KEY, JSON.stringify({ at: Date.now(), state }));
    return true;
  } catch (e) {
    console.warn("Copie de secours impossible :", e);
    return false;
  }
}

function readRescue() {
  try {
    const r = JSON.parse(localStorage.getItem(RESCUE_KEY));
    return isObj(r) && isObj(r.state) && cleanTime(r.at) ? { at: r.at, state: normalizeState(r.state) } : null;
  } catch (e) { return null; }
}

function rawRescue() {
  try { return localStorage.getItem(RESCUE_KEY); } catch (e) { return null; }
}

function putRescue(raw) {
  try { if (raw) localStorage.setItem(RESCUE_KEY, raw); else localStorage.removeItem(RESCUE_KEY); } catch (e) { /* stockage bloqué */ }
}

function renderRescue() {
  const r = readRescue();
  $("rescue-row").classList.toggle("hidden", !r);
  if (r) $("rescue-text").textContent = T("Copie de secours du {date} à {time}.", { date: formatDay(new Date(r.at).toISOString()), time: nowHHMM(new Date(r.at)) });
}

/* Remplace tout l'état. La progression d'avant devient la copie de secours. */
function installState(next, logText, message) {
  const oldRescue = rawRescue();
  if (!keepRescue()) { toast(T("Copie de secours impossible : rien n'a été remplacé."), true); return false; }
  const previous = state;
  clearInterval(timerInterval);
  state = next;
  if (logText) addLog(logText);
  if (!saveState()) { // rien d'enregistré : on ne fait pas croire que c'est remplacé
    state = previous;
    putRescue(oldRescue);
    renderAll();
    if (state.timer && secondsLeft() > 0) resumeTimerAfterLoad();
    toast(T("Enregistrement impossible : rien n'a été remplacé."), true);
    return false;
  }
  renderAll();
  resumeTimerAfterLoad();
  toast(message);
  return true;
}

function undoReplace() {
  const r = readRescue();
  if (r) installState(r.state, null, T("↩️ Progression d'avant remise en place"));
}

/* Résumé d'un état, pour comparer avant de remplacer. */
function summaryOf(s) {
  const current = state;
  state = s;
  try {
    return [
      [T("Badges obtenus"), `${QUESTS.filter(isDone).length} / ${QUESTS.length}`],
      [T("XP"), String(computeXp())],
      [T("Lignes du journal"), String(s.log.length)],
      [T("Pseudo GitHub"), slug(s.user) || "–"]
    ];
  } finally { state = current; }
}

let pendingImport = null;
function askImport(next) {
  pendingImport = next;
  const before = summaryOf(state), after = summaryOf(next);
  const body = $("import-rows");
  body.innerHTML = "";
  before.forEach(([label, value], i) => {
    const tr = document.createElement("tr");
    const th = document.createElement("th");
    th.scope = "row";
    th.textContent = label;
    tr.appendChild(th);
    [value, after[i][1]].forEach((v) => { const td = document.createElement("td"); td.textContent = v; tr.appendChild(td); });
    body.appendChild(tr);
  });
  const dlg = $("import-dialog");
  if (dlg.showModal) dlg.showModal(); else dlg.setAttribute("open", "");
  $("import-cancel-btn").focus();
}

function closeImport(accept) {
  const next = pendingImport;
  pendingImport = null;
  const dlg = $("import-dialog");
  if (dlg.close) dlg.close(); else dlg.removeAttribute("open");
  if (accept && next) installState(next, T("📥 Progression importée"), T("📥 Progression restaurée !"));
}

function setupImport() {
  $("import-ok-btn").addEventListener("click", () => closeImport(true));
  $("import-cancel-btn").addEventListener("click", () => closeImport(false));
  $("import-dialog").addEventListener("cancel", () => { pendingImport = null; }); // touche Échap
  $("rescue-btn").addEventListener("click", undoReplace);
}

function importJson(file) {
  if (!file) return;
  if (file.size > 1024 * 1024) { toast(T("Fichier trop gros pour une sauvegarde."), true); return; }
  const reader = new FileReader();
  reader.onload = () => {
    let next;
    try { next = parseBackup(reader.result); } catch (e) {
      toast(T("Ce fichier n'est pas une sauvegarde BadgeQuest valide."), true);
      return;
    }
    askImport(next);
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
  installState(defaultState(), null, T("Progression remise à zéro."));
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
