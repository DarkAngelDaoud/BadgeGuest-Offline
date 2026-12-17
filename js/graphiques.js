/* BadgeQuest Offline — Graphique par semaine, calendrier d'activité et série de contributions.
   Fichier chargé par index.html, dans l'ordre (voir js/README.md). */
"use strict";

/* ---------- Graphique : PR fusionnées par semaine ---------- */
const CHART_WEEKS = 8;

function weekStart(d) {
  const x = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); // lundi
  return x;
}

/* Compte les PR par semaine (lundi → dimanche) sur les 8 dernières semaines. */
function weeklyCounts(prs, now = new Date()) {
  const first = weekStart(now);
  first.setDate(first.getDate() - 7 * (CHART_WEEKS - 1));
  const weeks = [];
  for (let i = 0; i < CHART_WEEKS; i++) {
    const start = new Date(first);
    start.setDate(first.getDate() + 7 * i);
    weeks.push({ start, count: 0 });
  }
  (prs || []).forEach((p) => {
    const t = new Date(p.at);
    if (isNaN(t)) return;
    const i = Math.floor((weekStart(t) - first) / (7 * 864e5) + 0.01);
    if (i >= 0 && i < CHART_WEEKS) weeks[i].count += 1;
  });
  return weeks;
}

const shortDay = (d) => `${pad(d.getDate())}/${pad(d.getMonth() + 1)}`;

function renderChart() {
  const box = $("pr-chart");
  const summary = $("chart-summary");
  const table = $("chart-table");
  const s = state.sync || {};
  const prs = s.data && Array.isArray(s.data.prs) ? s.data.prs : null;
  $("chart-wrap").classList.toggle("hidden", !prs || !prs.length);
  if (!prs || !prs.length) { box.innerHTML = ""; return; }

  const weeks = weeklyCounts(prs);
  const max = Math.max(1, ...weeks.map((w) => w.count));
  const total = weeks.reduce((a, w) => a + w.count, 0);
  const thisWeek = weeks[weeks.length - 1].count;
  summary.textContent = T("{a} cette semaine • {b} sur {w} semaines", { a: thisWeek, b: total, w: CHART_WEEKS });

  // Graduation « ronde » de l'axe vertical
  const step = max <= 4 ? 1 : max <= 10 ? 2 : max <= 25 ? 5 : 10;
  const top = Math.ceil(max / step) * step;
  const W = 320, H = 150, L = 26, R = 6, PT = 14, B = 22;
  const plotW = W - L - R, plotH = H - PT - B;
  const slot = plotW / CHART_WEEKS;
  const bw = Math.min(26, slot - 8);
  const y = (v) => PT + plotH - (v / top) * plotH;
  const maxIdx = weeks.reduce((bi, w, i) => (w.count > weeks[bi].count ? i : bi), 0);

  let svg = `<svg viewBox="0 0 ${W} ${H}" class="chart-svg" role="img" aria-labelledby="chart-title chart-summary">`;
  for (let v = 0; v <= top; v += step) {
    svg += `<line class="grid" x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}"/>`;
    svg += `<text class="axis" x="${L - 6}" y="${y(v) + 3.5}" text-anchor="end">${v}</text>`;
  }
  weeks.forEach((w, i) => {
    const cx = L + slot * i + slot / 2;
    const x = cx - bw / 2;
    const h = (w.count / top) * plotH;
    const base = PT + plotH;
    if (w.count > 0) {
      const r = Math.min(4, h, bw / 2);
      svg += `<path class="bar${i === weeks.length - 1 ? " current" : ""}" d="M${x},${base} V${base - h + r} Q${x},${base - h} ${x + r},${base - h} H${x + bw - r} Q${x + bw},${base - h} ${x + bw},${base - h + r} V${base} Z"/>`;
    }
    // Étiquettes choisies : la meilleure semaine et la semaine en cours
    if (w.count > 0 && (i === maxIdx || i === weeks.length - 1)) {
      svg += `<text class="value" x="${cx}" y="${base - h - 4}" text-anchor="middle">${w.count}</text>`;
    }
    if (i % 2 === CHART_WEEKS % 2 || CHART_WEEKS <= 6) svg += `<text class="axis" x="${cx}" y="${H - 6}" text-anchor="middle">${shortDay(w.start)}</text>`;
    const end = new Date(w.start); end.setDate(end.getDate() + 6);
    const tip = T(w.count > 1 ? "Semaine du {a} au {b} : {n} PR fusionnées" : "Semaine du {a} au {b} : {n} PR fusionnée", { a: shortDay(w.start), b: shortDay(end), n: w.count });
    svg += `<rect class="hit" x="${L + slot * i}" y="${PT}" width="${slot}" height="${plotH + 4}" data-tip="${tip}" data-x="${cx}" data-y="${base - h}"/>`;
  });
  svg += `<line class="baseline" x1="${L}" x2="${W - R}" y1="${PT + plotH}" y2="${PT + plotH}"/></svg>`;
  box.innerHTML = svg + '<div class="chart-tip hidden" id="chart-tip" role="tooltip"></div>';

  // Infobulle au survol ou au toucher
  const tipEl = $("chart-tip");
  const svgEl = box.querySelector("svg");
  box.querySelectorAll(".hit").forEach((hit) => {
    const show = () => {
      const r = svgEl.getBoundingClientRect();
      const k = r.width / W;
      tipEl.textContent = hit.dataset.tip;
      tipEl.classList.remove("hidden");
      const left = Math.max(4, Math.min(r.width - tipEl.offsetWidth - 4, Number(hit.dataset.x) * k - tipEl.offsetWidth / 2));
      tipEl.style.left = `${left}px`;
      tipEl.style.top = `${Math.max(0, Number(hit.dataset.y) * k - tipEl.offsetHeight - 8)}px`;
      box.querySelectorAll(".hit").forEach((h) => h.classList.toggle("on", h === hit));
    };
    hit.addEventListener("pointerenter", show);
    hit.addEventListener("pointerdown", show);
  });
  box.addEventListener("pointerleave", () => { tipEl.classList.add("hidden"); box.querySelectorAll(".hit").forEach((h) => h.classList.remove("on")); });

  // Tableau équivalent (lecteurs d'écran)
  table.innerHTML = `<caption>${T("PR fusionnées par semaine")}</caption><tr><th scope="col">${T("Semaine du")}</th><th scope="col">${T("PR fusionnées")}</th></tr>` +
    weeks.map((w) => `<tr><td>${shortDay(w.start)}</td><td>${w.count}</td></tr>`).join("");
}

/* Nombre d'étoiles du projet, d'après la dernière synchro. */
function renderStar() {
  const d = state.sync && state.sync.data;
  const n = d && Number.isFinite(d.projectStars) ? d.projectStars : null;
  $("star-count").textContent = n == null ? "" : T(n > 1 ? "{n} étoiles pour l'instant" : "{n} étoile pour l'instant", { n });
}

/* ---------- Calendrier d'activité : une case par jour, couleur selon les PR fusionnées ---------- */
const CAL_WEEKS = 18;

/* { "2026-12-11": 3, … } : PR fusionnées par jour (heure locale). */
function prsByDay(prs) {
  const map = {};
  (prs || []).forEach((p) => {
    const t = new Date(p.at);
    if (isNaN(t)) return;
    const k = todayKey(t);
    map[k] = (map[k] || 0) + 1;
  });
  return map;
}

/* Série de contributions : jours d'affilée avec au moins une PR fusionnée.
   La série en cours compte jusqu'à aujourd'hui, ou jusqu'à hier si rien n'est encore fusionné aujourd'hui. */
function contributionStreak(byDay, now = new Date()) {
  const keyOf = (d) => todayKey(d);
  const day = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const today = !!byDay[keyOf(day)];
  if (!today) day.setDate(day.getDate() - 1);
  let current = 0;
  while (byDay[keyOf(day)]) { current += 1; day.setDate(day.getDate() - 1); }
  // Record : la plus longue suite de jours consécutifs dans les données
  const days = Object.keys(byDay).filter((k) => byDay[k] > 0).sort();
  let best = 0, run = 0, prev = null;
  days.forEach((k) => {
    const d = new Date(`${k}T12:00:00`);
    run = prev && Math.round((d - prev) / 864e5) === 1 ? run + 1 : 1;
    best = Math.max(best, run);
    prev = d;
  });
  return { current, best: Math.max(best, current), today };
}

function renderContribStreak(byDay) {
  const el = $("contrib-streak");
  const st = contributionStreak(byDay);
  const days = (n) => T(n > 1 ? "{n} jours" : "{n} jour", { n });
  el.classList.toggle("hot", st.current > 0);
  $("contrib-current").textContent = days(st.current);
  $("contrib-best").textContent = days(st.best);
  let hint = "";
  if (st.current > 0 && !st.today) hint = T("Fusionne une PR aujourd'hui pour garder ta série !");
  else if (st.current > 0 && st.current >= st.best) hint = T("C'est ton record, bravo !");
  else if (st.current === 0) hint = T("Fusionne une PR aujourd'hui pour lancer une série.");
  $("contrib-hint").textContent = hint;
  return st;
}

const calLevel = (n) => (n <= 0 ? 0 : n === 1 ? 1 : n <= 3 ? 2 : n <= 6 ? 3 : 4);

function renderCalendar() {
  const wrap = $("cal-wrap");
  const s = state.sync || {};
  const prs = s.data && Array.isArray(s.data.prs) ? s.data.prs : null;
  wrap.classList.toggle("hidden", !prs || !prs.length);
  const grid = $("cal-grid");
  grid.innerHTML = "";
  if (!prs || !prs.length) return;
  const byDay = prsByDay(prs);
  const today = new Date();
  const start = weekStart(today);
  start.setDate(start.getDate() - 7 * (CAL_WEEKS - 1));
  let active = 0;
  const months = $("cal-months");
  months.innerHTML = "";
  for (let wk = 0; wk < CAL_WEEKS; wk++) {
    const col = document.createElement("div");
    col.className = "cal-col";
    for (let d = 0; d < 7; d++) {
      const day = new Date(start);
      day.setDate(start.getDate() + wk * 7 + d);
      const cell = document.createElement("span");
      if (day > today) { cell.className = "cal-cell future"; col.appendChild(cell); continue; }
      const k = todayKey(day);
      const n = byDay[k] || 0;
      if (n) active += 1;
      cell.className = `cal-cell l${calLevel(n)}`;
      cell.title = T(n > 1 ? "{date} : {n} PR fusionnées" : n === 1 ? "{date} : {n} PR fusionnée" : "{date} : aucune PR", { date: formatDay(day), n });
      col.appendChild(cell);
    }
    grid.appendChild(col);
    // Nom du mois au-dessus de la première semaine qui le commence
    const first = new Date(start); first.setDate(start.getDate() + wk * 7);
    const m = document.createElement("span");
    if (wk === 0 || first.getDate() <= 7) m.textContent = first.toLocaleDateString(LANG === "en" ? "en-GB" : "fr-FR", { month: "short" });
    months.appendChild(m);
  }
  renderContribStreak(byDay);
  const summary = T("{n} jours avec au moins une PR fusionnée sur les {w} dernières semaines", { n: active, w: CAL_WEEKS });
  $("cal-summary").textContent = summary;
  grid.setAttribute("aria-label", summary);
}

function setupHistory() {
  $("pr-more-btn").addEventListener("click", () => {
    historyExpanded = !historyExpanded;
    renderHistory();
  });
}

function setupSync() {
  const input = $("sync-user");
  input.value = state.user || "";
  input.addEventListener("input", () => {
    state.user = input.value;
    $("gh-user").value = input.value;
    saveState();
    renderHome();
    renderCommand();
    renderSync();
  });
  $("sync-btn").addEventListener("click", () => syncGithub(true));
  const alertToggle = $("badge-alert-toggle");
  alertToggle.checked = state.badgeAlert;
  alertToggle.addEventListener("change", async () => {
    state.badgeAlert = alertToggle.checked;
    saveState();
    if (state.badgeAlert && "Notification" in window && Notification.permission === "default") {
      try { await Notification.requestPermission(); } catch (e) { /* ignoré */ }
      refreshNotifBtn();
    }
    toast(state.badgeAlert ? T("🔔 Alerte nouveau badge activée") : T("🔕 Alerte nouveau badge coupée"));
  });
  $("badge-alert-close").addEventListener("click", () => {
    if (state.lastAlert) state.lastAlert.seen = true;
    saveState();
    renderBadgeAlert();
  });
  window.addEventListener("online", () => setOnline(true));
  window.addEventListener("offline", () => setOnline(false));
  if (!isOnline()) setOnline(false);
  const last = state.sync && state.sync.at;
  if (!TEST_MODE && (!last || Date.now() - last > AUTO_SYNC_AFTER_MS)) setTimeout(() => syncGithub(false), 800);
}
