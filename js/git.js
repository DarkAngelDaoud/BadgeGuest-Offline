/* BadgeQuest Offline — Générateur de commandes Git.
   Fichier chargé par index.html, dans l'ordre (voir js/README.md). */
"use strict";

/* ---------- Générateur de commandes Git ---------- */
const clean = (v) => String(v || "").trim().replace(/["`$\\]/g, "");
const slug = (v) => clean(v).replace(/\s+/g, "-");

function cmdValues() {
  return {
    user: slug(state.user) || "VOTRE_PSEUDO",
    repo: slug(state.repo) || "badgequest-offline",
    branch: slug(state.branch) || "feat/quest-timer",
    coName: clean(state.coName) || T("Prénom Nom"),
    coEmail: clean(state.coEmail) || T("email@exemple.com")
  };
}

const GIT_COMMANDS = {
  config: {
    hint: "À faire une seule fois par ordinateur. Mets l'e-mail vérifié de ton compte GitHub (ou ton adresse noreply, visible dans Settings > Emails).",
    build: (v) => `git config --global user.name "${v.user}"
git config --global user.email "${T("ton-email-verifie@exemple.com")}"
git config --global init.defaultBranch main`
  },
  init: {
    hint: "Crée d'abord le dépôt PUBLIC vide sur github.com/new (sans README), puis lance ces commandes dans le dossier du projet.",
    build: (v) => `git init
git add .
git commit -m "${T("feat: première version de BadgeQuest Offline")}"
git branch -M main
git remote add origin https://github.com/${v.user}/${v.repo}.git
git push -u origin main`
  },
  branch: {
    hint: "Modifie au moins un fichier avant le commit. Ensuite, ouvre le lien de comparaison pour créer la PR.",
    build: (v) => `git switch main
git pull
git switch -c ${v.branch}
# ${T("… fais ta modification, puis :")}
git add .
git commit -m "${T("feat: amélioration du chrono")}"
git push -u origin ${v.branch}
# ${T("Ouvre la PR :")} https://github.com/${v.user}/${v.repo}/compare/${v.branch}?expand=1`
  },
  coauthor: {
    hint: "Seulement avec l'accord du co-auteur. Son e-mail doit être lié à son compte GitHub.",
    build: (v) => `git switch main
git pull
git switch -c ${v.branch}-coauteur
# ${T("… faites la modification ensemble, puis :")}
git add .
git commit -m "${T("feat: amélioration écrite à deux")}" -m "Co-authored-by: ${v.coName} <${v.coEmail}>"
git push -u origin ${v.branch}-coauteur
# ${T("Ouvre la PR :")} https://github.com/${v.user}/${v.repo}/compare/${v.branch}-coauteur?expand=1`
  },
  sync: {
    hint: "Après avoir fusionné la PR sur GitHub : récupère main et supprime la branche locale.",
    build: (v) => `git switch main
git pull
git branch -d ${v.branch}`
  },
  check: {
    hint: "Badge absent ? L'e-mail affiché doit apparaître dans github.com/settings/emails.",
    build: () => `git config user.email
git log -3 --format="%h %an <%ae> %s"`
  }
};

let currentCmdKey = null;

function renderCommand() {
  if (!currentCmdKey) return;
  const def = GIT_COMMANDS[currentCmdKey];
  lastCommand = def.build(cmdValues());
  $("git-output").textContent = lastCommand;
  let hint = T(def.hint);
  if (!state.user.trim() && currentCmdKey !== "check") hint = T("⚠️ Renseigne ton pseudo GitHub. ") + hint;
  if (currentCmdKey === "coauthor" && (!state.coName.trim() || !state.coEmail.trim())) hint = T("⚠️ Renseigne le nom et l'e-mail du co-auteur. ") + hint;
  $("cmd-hint").textContent = hint;
  document.querySelectorAll("[data-cmd]").forEach((b) => b.classList.toggle("active", b.dataset.cmd === currentCmdKey));
}

function fallbackCopy(text) {
  const ta = document.createElement("textarea");
  ta.value = text;
  ta.setAttribute("readonly", "");
  ta.style.cssText = "position:fixed;top:0;left:0;opacity:0;";
  document.body.appendChild(ta);
  ta.select();
  ta.setSelectionRange(0, text.length);
  let ok = false;
  try { ok = document.execCommand("copy"); } catch (e) { ok = false; }
  document.body.removeChild(ta);
  return ok;
}

function selectOutput() {
  const range = document.createRange();
  range.selectNodeContents($("git-output"));
  const sel = window.getSelection();
  sel.removeAllRanges();
  sel.addRange(range);
}

async function copyCommand() {
  if (!lastCommand) { toast(T("Choisis d'abord une commande."), true); return; }
  let ok = false;
  if (navigator.clipboard && window.isSecureContext) {
    try { await navigator.clipboard.writeText(lastCommand); ok = true; } catch (e) { ok = false; }
  }
  if (!ok) ok = fallbackCopy(lastCommand);
  if (ok) {
    toast(T("📋 Commande copiée !"));
  } else {
    selectOutput();
    toast(T("Copie bloquée : le texte est sélectionné, fais Ctrl+C (ou Copier)."), true);
  }
}

function setupGitHelper() {
  const fields = { "gh-user": "user", "gh-repo": "repo", "gh-branch": "branch", "co-name": "coName", "co-email": "coEmail" };
  Object.entries(fields).forEach(([id, key]) => {
    const input = $(id);
    input.value = state[key] || "";
    input.addEventListener("input", () => {
      state[key] = input.value;
      saveState();
      renderCommand();
      if (key === "user") { $("sync-user").value = input.value; renderHome(); renderSync(); }
    });
  });
  document.querySelectorAll("[data-cmd]").forEach((btn) => {
    btn.addEventListener("click", () => {
      currentCmdKey = btn.dataset.cmd;
      renderCommand();
    });
  });
  $("copy-cmd-btn").addEventListener("click", copyCommand);
}
