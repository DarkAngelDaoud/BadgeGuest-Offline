/* BadgeQuest Offline — Progression des quêtes, rendu de l'accueil et des cartes, célébrations.
   Fichier chargé par index.html, dans l'ordre (voir js/README.md). */
"use strict";

/* ---------- Progression des quêtes ---------- */
const questById = (id) => QUESTS.find((q) => q.id === id);
/* Texte d'une quête dans la langue choisie (desc, steps, warn, unit, action). */
const qx = (q, key) => (LANG === "en" && q.en && q.en[key] != null ? q.en[key] : key === "action" ? q.action && q.action.label : q[key]);
const getCount = (q) => state.counts[q.id] || 0;
const stepsOf = (q) => (Array.isArray(state.steps[q.id]) ? state.steps[q.id] : []);
const stepsDone = (q) => (isDone(q) ? q.steps.length : q.steps.filter((_, i) => stepsOf(q)[i]).length);
const isDone = (q) => state.completed.includes(q.id);

/* Nombre de paliers atteints (0 à 4) d'après le compteur. */
function tierIndex(q) {
  if (!q.tiers) return isDone(q) ? 1 : 0;
  const n = getCount(q);
  let t = q.tiers.filter((v) => n >= v).length;
  if (isDone(q)) t = Math.max(t, 1);
  return t;
}

function questState(q) {
  if (isDone(q)) return "done";
  return stepsDone(q) > 0 || getCount(q) > 0 ? "progress" : "todo";
}

/* Pourcentage affiché sur l'anneau du logo. */
function questPct(q) {
  if (isDone(q)) return 100;
  const steps = q.steps.length ? stepsDone(q) / q.steps.length : 0;
  const count = q.tiers ? Math.min(getCount(q) / q.tiers[0], 1) : 0;
  return Math.round(Math.max(steps, count) * 100);
}

function computeXp() {
  const questXp = QUESTS.reduce((sum, q) => (isDone(q) ? sum + q.xp : sum), 0);
  const tierXp = QUESTS.reduce((sum, q) => (q.tiers ? sum + Math.max(0, tierIndex(q) - 1) * TIER_XP : sum), 0);
  return questXp + tierXp + state.bonusXp;
}

/* Prochain objectif : badges faisables seul, puis paliers solo, puis le reste. */
function nextGoal() {
  const byKind = (k) => QUESTS.filter((q) => q.kind === k);
  for (const q of byKind("solo")) if (!isDone(q)) return { q, title: q.title, text: qx(q, "desc"), pct: questPct(q) };
  for (const q of byKind("solo")) {
    const t = tierIndex(q);
    if (q.tiers && t < q.tiers.length) {
      const goal = q.tiers[t];
      return { q, title: `${q.title} • ${tierName(t)}`, text: `${getCount(q)} / ${goal} ${qx(q, "unit")}`, pct: Math.round(Math.min(getCount(q) / goal, 1) * 100) };
    }
  }
  for (const q of [...byKind("ext"), ...byKind("paid")]) if (!isDone(q)) return { q, title: q.title, text: qx(q, "desc"), pct: questPct(q) };
  return null;
}

/* Mission du jour : la même pour toute la journée, choisie d'après la date. */
function dailyIndexFor(day) {
  let h = 0;
  for (const ch of day) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return h % DAILY_MISSIONS.length;
}

function currentDaily() {
  const day = todayKey();
  if (!state.daily || state.daily.day !== day || !DAILY_MISSIONS[state.daily.idx]) {
    state.daily = { day, idx: dailyIndexFor(day), done: false, swapped: false };
  }
  return state.daily;
}

function renderDaily() {
  const d = currentDaily();
  const m = DAILY_MISSIONS[d.idx];
  const box = $("daily-box");
  box.classList.toggle("done", d.done);
  $("daily-icon").textContent = d.done ? "✅" : m.icon;
  $("daily-text").textContent = missionText(m);
  const doneBtn = $("daily-done-btn");
  doneBtn.disabled = d.done;
  doneBtn.textContent = d.done ? T("Fait aujourd'hui ✓") : T("✓ C'est fait (+{xp} XP)", { xp: BONUS.daily });
  const swap = $("daily-swap-btn");
  swap.classList.toggle("hidden", d.done || d.swapped);
}

function completeDaily() {
  const d = currentDaily();
  if (d.done) return;
  unlockAudio();
  const before = renderStatus();
  d.done = true;
  state.bonusXp += BONUS.daily;
  bumpStreak();
  addLog(T("🎯 Objectif du jour réussi : {text} (+{xp} XP)", { text: missionText(DAILY_MISSIONS[d.idx]), xp: BONUS.daily }));
  beep(2, 988);
  vibrate([50, 30, 50]);
  toast(T("🎯 Objectif du jour réussi ! +{xp} XP", { xp: BONUS.daily }));
  afterProgressChange(before);
  renderDaily();
}

function swapDaily() {
  const d = currentDaily();
  if (d.done || d.swapped) return;
  d.idx = (d.idx + 1 + Math.floor(Math.random() * (DAILY_MISSIONS.length - 1))) % DAILY_MISSIONS.length;
  d.swapped = true;
  saveState();
  renderDaily();
  toast(T("🔀 Nouvelle mission pour aujourd'hui"));
}

function setupDaily() {
  $("daily-done-btn").addEventListener("click", completeDaily);
  $("daily-swap-btn").addEventListener("click", swapDaily);
}

/* ---------- Rendu ---------- */
function renderStatus() {
  const xp = computeXp();
  const level = Math.floor(xp / XP_PER_LEVEL) + 1;
  const xpInLevel = xp % XP_PER_LEVEL;
  const pct = Math.round((xpInLevel / XP_PER_LEVEL) * 100);
  const name = levelName(level);
  const streak = currentStreak();
  const done = state.completed.length;
  const questPctAll = Math.round((done / QUESTS.length) * 100);

  $("status-bar").textContent = T("Niveau {level} • {xp} XP • Série : {streak} {days}", { level, xp, streak, days: streak > 1 ? T("jours") : T("jour") });
  $("level-name").textContent = name;
  $("xp-fill").style.width = `${pct}%`;
  $("xp-fill").parentElement.setAttribute("aria-valuenow", String(pct));
  $("xp-next").textContent = T("{a} / {b} XP avant le niveau {next}", { a: xpInLevel, b: XP_PER_LEVEL, next: level + 1 });
  $("stat-quests").textContent = `${done}/${QUESTS.length}`;
  $("stat-pct").textContent = `${questPctAll} %`;
  $("stat-streak").textContent = `${streak} 🔥`;
  $("stat-sprints").textContent = String(state.sprints);
  $("quest-pct").textContent = `${questPctAll} %`;
  $("quest-fill").style.width = `${questPctAll}%`;
  renderHome();
  renderDaily();
  return level;
}

function logoEl(q, extraClass = "") {
  const wrap = document.createElement("div");
  const st = questState(q);
  const c = badgeColor(q.id);
  wrap.className = `badge-logo ${st} ${extraClass}`.trim();
  wrap.style.setProperty("--c1", c.from);
  wrap.style.setProperty("--c2", c.to);
  wrap.style.setProperty("--p", String(questPct(q)));
  wrap.dataset.id = q.id;
  wrap.innerHTML = badgeSvg(q.id);
  return wrap;
}

function renderHome() {
  // Étagère de badges
  const shelf = $("badge-shelf");
  shelf.innerHTML = "";
  QUESTS.forEach((q) => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "shelf-item";
    const st = questState(q);
    const tierTxt = q.tiers && tierIndex(q) > 1 ? T(", palier {tier}", { tier: tierName(tierIndex(q) - 1) }) : "";
    b.setAttribute("aria-label", `${q.title} : ${T(STATE_LABEL[st])}${st === "progress" ? ` (${questPct(q)} %)` : ""}${tierTxt}. ${T("Voir le parcours")}`);
    b.title = `${q.title} • ${T(STATE_LABEL[st])}`;
    const name = document.createElement("span");
    name.className = "shelf-name";
    name.textContent = q.title;
    b.append(logoEl(q), name);
    if (q.tiers && tierIndex(q) > 1) {
      const m = document.createElement("span");
      m.className = `mini-medal t${tierIndex(q) - 1}`;
      m.textContent = tierName(tierIndex(q) - 1)[0];
      b.appendChild(m);
    }
    b.addEventListener("click", () => openQuest(q.id));
    shelf.appendChild(b);
  });
  $("shelf-count").textContent = T("{a} / {b} obtenus", { a: state.completed.length, b: QUESTS.length });

  // Prochain objectif
  const g = nextGoal();
  const box = $("next-goal");
  box.innerHTML = "";
  if (!g) {
    box.innerHTML = `<div class="goal-text"><strong>${T("Tout est débloqué 🎉")}</strong><span class="small muted">${T("Tu as tous les badges et tous les paliers suivis ici.")}</span></div>`;
  } else {
    const c = badgeColor(g.q.id);
    box.style.setProperty("--c1", c.from);
    box.style.setProperty("--c2", c.to);
    const t = document.createElement("div");
    t.className = "goal-text";
    t.innerHTML = `<span class="eyebrow">${T("Prochain objectif")}</span>`;
    const strong = document.createElement("strong");
    strong.textContent = g.title;
    const span = document.createElement("span");
    span.className = "small muted";
    span.textContent = g.text;
    const bar = document.createElement("div");
    bar.className = "goal-bar";
    bar.innerHTML = `<div style="width:${g.pct}%"></div>`;
    t.append(strong, span, bar);
    const open = document.createElement("button");
    open.type = "button";
    open.className = "secondary small-btn";
    open.textContent = T("Voir le parcours");
    open.addEventListener("click", () => openQuest(g.q.id));
    box.append(logoEl(g.q, "sm"), t, open);
  }

  // Lien profil
  const user = slug(state.user);
  const link = $("profile-btn");
  link.href = user ? PROFILE_URL(user) : "#git-box";
  link.target = user ? "_blank" : "";
}

function openQuest(id) {
  const det = document.querySelector(`details.quest-help[data-id="${id}"]`);
  const item = det && det.closest(".quest-item");
  if (!item) return;
  det.open = true;
  item.scrollIntoView({ behavior: reducedMotion() ? "auto" : "smooth", block: "start" });
  const sum = det.querySelector("summary");
  if (sum) sum.focus({ preventScroll: true });
  item.classList.remove("glow");
  void item.offsetWidth;
  item.classList.add("glow");
}

function renderMedals(q, container) {
  const ti = tierIndex(q);
  const n = getCount(q);
  const wrap = document.createElement("div");
  wrap.className = "tiers";

  const medals = document.createElement("div");
  medals.className = "medals";
  q.tiers.forEach((v, i) => {
    const m = document.createElement("div");
    m.className = `medal t${i}${i < ti ? " on" : ""}`;
    m.title = `${tierName(i)} : ${v} ${qx(q, "unit")}`;
    m.innerHTML = `<span class="medal-disc">${v >= 1000 ? Math.round(v / 1000) + "k" : v}</span><small>${tierName(i)}</small>`;
    medals.appendChild(m);
  });

  const counter = document.createElement("div");
  counter.className = "counter";
  const minus = document.createElement("button");
  minus.type = "button";
  minus.className = "secondary step-btn";
  minus.textContent = "−";
  minus.setAttribute("aria-label", T("Retirer 1 ({title})", { title: q.title }));
  const input = document.createElement("input");
  input.type = "number";
  input.min = "0";
  input.inputMode = "numeric";
  input.value = String(n);
  input.setAttribute("aria-label", `${qx(q, "unit")} (${q.title})`);
  const plus = document.createElement("button");
  plus.type = "button";
  plus.className = "secondary step-btn";
  plus.textContent = "+";
  plus.setAttribute("aria-label", T("Ajouter 1 ({title})", { title: q.title }));
  minus.addEventListener("click", () => setCount(q, getCount(q) - 1));
  plus.addEventListener("click", () => setCount(q, getCount(q) + 1));
  input.addEventListener("change", () => setCount(q, parseInt(input.value, 10) || 0));
  const label = document.createElement("span");
  label.className = "small muted";
  label.textContent = ti < q.tiers.length ? T("{unit} • {tier} à {n}", { unit: qx(q, "unit"), tier: tierName(ti), n: q.tiers[ti] }) : T("{unit} • palier Or atteint 🏆", { unit: qx(q, "unit") });
  counter.append(minus, input, plus, label);

  wrap.append(medals, counter);
  container.appendChild(wrap);
}

function renderQuests() {
  const list = $("quest-list");
  const openIds = new Set([...list.querySelectorAll("details[open]")].map((d) => d.dataset.id));
  list.innerHTML = "";

  QUESTS.forEach((q) => {
    const st = questState(q);
    const c = badgeColor(q.id);
    const li = document.createElement("li");
    li.className = `quest-item ${st}`;
    li.style.setProperty("--c1", c.from);
    li.style.setProperty("--c2", c.to);

    const main = document.createElement("div");
    main.className = "quest-main";

    const body = document.createElement("div");
    body.className = "quest-body";
    const head = document.createElement("div");
    head.className = "quest-head";
    const title = document.createElement("div");
    title.className = "quest-title";
    title.textContent = q.title;
    const pill = document.createElement("span");
    pill.className = `state-pill ${st}`;
    pill.textContent = T(STATE_LABEL[st]);
    head.append(title, pill);
    const desc = document.createElement("div");
    desc.className = "quest-desc";
    desc.textContent = qx(q, "desc");
    const tags = document.createElement("div");
    tags.className = "tags";
    const [cls, kindFr] = KIND_LABEL[q.kind];
    const label = T(kindFr);
    tags.innerHTML = `<span class="tag xp">+${q.xp} XP</span><span class="tag ${cls}">${label}</span><span class="tag">${T("{a}/{b} étapes", { a: stepsDone(q), b: q.steps.length })}</span>`;
    body.append(head, desc, tags);
    if (q.tiers) renderMedals(q, body);

    const doneLabel = document.createElement("label");
    doneLabel.className = "done-toggle";
    const box = document.createElement("input");
    box.type = "checkbox";
    box.checked = st === "done";
    box.setAttribute("aria-label", T("Badge {title} obtenu", { title: q.title }));
    box.addEventListener("change", () => toggleQuest(q, box.checked));
    const boxText = document.createElement("span");
    boxText.textContent = T("Obtenu");
    doneLabel.append(box, boxText);

    main.append(logoEl(q), body, doneLabel);

    const help = document.createElement("details");
    help.className = "quest-help";
    help.dataset.id = q.id;
    if (openIds.has(q.id)) help.open = true;
    const sum = document.createElement("summary");
    sum.textContent = T("Parcours pas à pas");
    const ol = document.createElement("ol");
    ol.className = "steps";
    q.steps.forEach((s, i) => {
      const it = document.createElement("li");
      const lab = document.createElement("label");
      const cb = document.createElement("input");
      cb.type = "checkbox";
      cb.checked = isDone(q) || !!stepsOf(q)[i];
      cb.addEventListener("change", () => toggleStep(q, i, cb.checked));
      const txt = document.createElement("span");
      txt.textContent = qx(q, "steps")[i] || s;
      lab.append(cb, txt);
      it.appendChild(lab);
      ol.appendChild(it);
    });
    const warn = document.createElement("div");
    warn.className = "warn-box";
    warn.textContent = `🔔 ${qx(q, "warn")}`;
    help.append(sum, ol, warn);
    if (q.action) {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "full quest-action";
      b.textContent = qx(q, "action");
      b.addEventListener("click", () => { unlockAudio(); q.action.run(); $("timer-box").scrollIntoView({ behavior: "smooth", block: "center" }); });
      help.appendChild(b);
    }

    if (q.id === "galaxy_brain") help.appendChild(galaxyGuide());
    li.append(main, help);
    list.appendChild(li);
  });
}

/* ---------- Guide Galaxy Brain : où trouver des questions sans réponse ---------- */
const GALAXY_TOPICS = [
  { label: "Git", q: "git" },
  { label: "GitHub Pages", q: "github pages" },
  { label: "HTML / CSS", q: "css" },
  { label: "JavaScript", q: "javascript" },
  { label: "Python", q: "python" },
  { label: "GitHub Actions", q: "github actions" }
];
const discussionSearch = (q) => `https://github.com/search?q=${encodeURIComponent(`is:open is:unanswered -org:community ${q}`)}&type=discussions&s=created&o=desc`;

function galaxyGuide() {
  const box = document.createElement("div");
  box.className = "galaxy-guide";
  const h = document.createElement("h3");
  h.textContent = T("🧭 Où trouver des questions auxquelles répondre");
  const p = document.createElement("p");
  p.className = "small muted";
  p.textContent = T("Ces liens ouvrent les Discussions GitHub encore sans réponse, les plus récentes d'abord. Choisis un sujet que tu connais.");
  const links = document.createElement("div");
  links.className = "galaxy-links";
  const community = document.createElement("a");
  community.href = "https://github.com/orgs/community/discussions";
  community.textContent = T("🌍 Communauté GitHub (ne compterait plus pour le badge)");
  links.appendChild(community);
  GALAXY_TOPICS.forEach((t) => {
    const a = document.createElement("a");
    a.href = discussionSearch(t.q);
    a.textContent = t.label;
    links.appendChild(a);
  });
  links.querySelectorAll("a").forEach((a) => { a.target = "_blank"; a.rel = "noopener"; });
  const tips = document.createElement("ul");
  tips.className = "galaxy-tips small";
  [
    "Lis toute la question et teste ta réponse avant de l'envoyer.",
    "Donne la solution étape par étape, avec un petit exemple de code si besoin.",
    "Cite la documentation officielle quand tu peux.",
    "Reviens voir : si la personne répond, aide-la jusqu'au bout. C'est elle qui marque ta réponse comme acceptée."
  ].forEach((txt) => {
    const li = document.createElement("li");
    li.textContent = T(txt);
    tips.appendChild(li);
  });
  box.append(h, p, links, tips);
  return box;
}

/* ---------- Célébration ---------- */
function celebrate(id) {
  document.querySelectorAll(`.badge-logo[data-id="${id}"]`).forEach((el) => {
    el.classList.remove("pop");
    void el.offsetWidth;
    el.classList.add("pop");
  });
  if (reducedMotion()) return;
  const target = document.querySelector(`.quest-item .badge-logo[data-id="${id}"]`) || document.querySelector(`.badge-logo[data-id="${id}"]`);
  if (!target) return;
  const r = target.getBoundingClientRect();
  const c = badgeColor(id);
  const colors = [c.from, c.to, "#ffffff", "#fde047"];
  for (let i = 0; i < 18; i++) {
    const p = document.createElement("span");
    p.className = "confetti";
    const angle = (Math.PI * 2 * i) / 18;
    const dist = 40 + Math.random() * 40;
    p.style.left = `${r.left + r.width / 2}px`;
    p.style.top = `${r.top + r.height / 2}px`;
    p.style.background = colors[i % colors.length];
    p.style.setProperty("--dx", `${Math.cos(angle) * dist}px`);
    p.style.setProperty("--dy", `${Math.sin(angle) * dist}px`);
    document.body.appendChild(p);
    setTimeout(() => p.remove(), 900);
  }
}

function afterProgressChange(beforeLevel) {
  saveState();
  const after = renderStatus();
  if (after > beforeLevel) {
    const name = levelName(after);
    setTimeout(() => toast(T("🎉 Niveau {level} : {name} !", { level: after, name })), 900);
    beep(3, 1318);
  }
  renderQuests();
  renderLog();
}

function completeQuest(q, quiet = false) {
  if (isDone(q)) return;
  state.completed.push(q.id);
  state.steps[q.id] = q.steps.map(() => true);
  bumpStreak();
  addLog(T("✅ Badge « {title} » obtenu (+{xp} XP)", { title: q.title, xp: q.xp }));
  if (quiet) return; // la synchro GitHub regroupe ses nouveautés dans une seule alerte
  beep(2, 1046);
  vibrate([60, 40, 60]);
  toast(T("+{xp} XP • {title} débloqué !", { title: q.title, xp: q.xp }));
  notify(T("🏅 {title} débloqué", { title: q.title }), T("Vérifie qu'il apparaît bien sur ton profil GitHub."));
}

function toggleQuest(q, checked) {
  unlockAudio();
  const before = renderStatus();
  if (checked) {
    completeQuest(q);
    if (q.tiers && getCount(q) < q.tiers[0]) state.counts[q.id] = q.tiers[0];
  } else {
    state.completed = state.completed.filter((id) => id !== q.id);
    if (q.tiers) state.counts[q.id] = Math.min(getCount(q), q.tiers[0] - 1);
    addLog(T("↩️ Badge « {title} » décoché", { title: q.title }));
  }
  afterProgressChange(before);
  if (checked) celebrate(q.id);
}

function toggleStep(q, i, checked) {
  const before = renderStatus();
  const arr = stepsOf(q).slice();
  arr[i] = checked;
  state.steps[q.id] = arr;
  if (checked) bumpStreak();
  afterProgressChange(before);
  if (checked && stepsDone(q) === q.steps.length && !isDone(q)) toast(T("Toutes les étapes de {title} sont faites : coche « Obtenu » dès que le badge apparaît.", { title: q.title }));
}

function setCount(q, value) {
  unlockAudio();
  const before = renderStatus();
  const prevTier = tierIndex(q);
  state.counts[q.id] = Math.max(0, Math.min(1000000, Math.floor(value) || 0));
  const newTier = q.tiers.filter((v) => state.counts[q.id] >= v).length;
  let celebrateIt = false;
  if (newTier >= 1 && !isDone(q)) { completeQuest(q); celebrateIt = true; }
  else if (newTier > prevTier && prevTier >= 1) {
    const name = tierName(newTier - 1);
    addLog(T("🏅 {title} : palier {tier} atteint (+{xp} XP)", { title: q.title, tier: name, xp: TIER_XP }));
    toast(`🏅 ${q.title} ${name} !`);
    notify(`🏅 ${q.title} ${name}`, T("Palier {tier} atteint : {n} {unit}.", { tier: name, n: state.counts[q.id], unit: qx(q, "unit") }));
    beep(3, 1175);
    vibrate([60, 40, 60, 40, 120]);
    bumpStreak();
    celebrateIt = true;
  }
  afterProgressChange(before);
  if (celebrateIt) celebrate(q.id);
}

function renderLog() {
  const list = $("log-list");
  list.innerHTML = "";
  if (!state.log.length) {
    const li = document.createElement("li");
    li.className = "empty";
    li.textContent = T("Rien pour l'instant. Chaque quête, sprint et note s'affiche ici.");
    list.appendChild(li);
    return;
  }
  state.log.slice(0, 50).forEach((entry) => {
    const d = new Date(entry.t);
    const li = document.createElement("li");
    const time = document.createElement("time");
    time.dateTime = d.toISOString();
    time.textContent = `${pad(d.getDate())}/${pad(d.getMonth() + 1)} ${nowHHMM(d)}`;
    li.append(time, document.createTextNode(entry.text));
    list.appendChild(li);
  });
}
