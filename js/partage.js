/* BadgeQuest Offline — Partage en image, accueil et langue.
   Fichier chargé par index.html, dans l'ordre (voir js/README.md). */
"use strict";

/* ---------- Partager sa progression (image PNG) ---------- */
const SHARE_URL = "https://darkangeldaoud.github.io/badgequest-offline/";
let shareBlob = null;

function loadSvgImage(svg) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg.replace("<svg ", '<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256" '));
  });
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/* Dessine une carte 1080×1080 : pseudo, niveau, badges et chiffres clés. */
async function drawShareCard() {
  const S = 1080;
  const canvas = document.createElement("canvas");
  canvas.width = S;
  canvas.height = S;
  const ctx = canvas.getContext("2d");
  const font = (w, px) => `${w} ${px}px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif`;

  // Fond
  ctx.fillStyle = "#0b0f1a";
  ctx.fillRect(0, 0, S, S);
  const g1 = ctx.createRadialGradient(0, 0, 0, 0, 0, 700);
  g1.addColorStop(0, "#6d28d955"); g1.addColorStop(1, "#6d28d900");
  ctx.fillStyle = g1; ctx.fillRect(0, 0, S, S);
  const g2 = ctx.createRadialGradient(S, 120, 0, S, 120, 700);
  g2.addColorStop(0, "#0891b244"); g2.addColorStop(1, "#0891b200");
  ctx.fillStyle = g2; ctx.fillRect(0, 0, S, S);

  // En-tête
  const xp = computeXp();
  const level = Math.floor(xp / XP_PER_LEVEL) + 1;
  const lvlName = levelName(level);
  const user = slug(state.user);
  ctx.fillStyle = "#e8ecf6";
  ctx.font = font(800, 64);
  ctx.fillText("🏆 BadgeQuest", 72, 130);
  ctx.fillStyle = "#8d97ad";
  ctx.font = font(600, 38);
  ctx.fillText(user ? `@${user}` : T("Ma progression GitHub"), 72, 190);

  // Niveau + barre d'XP
  ctx.font = font(800, 40);
  const chip = T("{name} • Niv. {level}", { name: lvlName, level });
  const cw = ctx.measureText(chip).width + 56;
  const grad = ctx.createLinearGradient(72, 0, 72 + cw, 0);
  grad.addColorStop(0, "#7c3aed"); grad.addColorStop(1, "#2563eb");
  ctx.fillStyle = grad;
  roundRect(ctx, 72, 236, cw, 72, 36); ctx.fill();
  ctx.fillStyle = "#fff";
  ctx.fillText(chip, 100, 285);
  ctx.fillStyle = "#e8ecf6";
  ctx.font = font(700, 36);
  ctx.textAlign = "right";
  ctx.fillText(`${xp} XP`, S - 72, 285);
  ctx.textAlign = "left";
  ctx.fillStyle = "#222b3d";
  roundRect(ctx, 72, 334, S - 144, 18, 9); ctx.fill();
  const pct = (xp % XP_PER_LEVEL) / XP_PER_LEVEL;
  if (pct > 0) {
    const gb = ctx.createLinearGradient(72, 0, S - 72, 0);
    gb.addColorStop(0, "#f59e0b"); gb.addColorStop(1, "#ec4899");
    ctx.fillStyle = gb;
    roundRect(ctx, 72, 334, Math.max(18, (S - 144) * pct), 18, 9); ctx.fill();
  }

  // Badges : 4 en haut, 3 en bas
  const size = 150;
  const rows = [QUESTS.slice(0, 4), QUESTS.slice(4)];
  const imgs = await Promise.all(QUESTS.map((q) => loadSvgImage(badgeSvg(q.id)).catch(() => null)));
  let k = 0;
  rows.forEach((row, r) => {
    const gap = (S - 144 - row.length * size) / (row.length - 1 || 1);
    const offset = row.length === 3 ? (size + gap) / 2 : 0;
    const spread = row.length === 3 ? (S - 144 - offset * 2 - row.length * size) / (row.length - 1) : gap;
    row.forEach((q, i) => {
      const x = 72 + offset + i * (size + spread);
      const y = 400 + r * 250;
      const done = isDone(q);
      const img = imgs[k++];
      ctx.save();
      if (!done) ctx.globalAlpha = 0.28;
      if (img) ctx.drawImage(img, x, y, size, size);
      ctx.restore();
      if (done && q.tiers && tierIndex(q) > 1) {
        const t = tierIndex(q) - 1;
        ctx.fillStyle = ["#cd7f32", "#c0c0c0", "#ffd700"][t - 1] || "#cd7f32";
        ctx.beginPath(); ctx.arc(x + size - 14, y + 14, 26, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#111"; ctx.font = font(800, 26); ctx.textAlign = "center";
        ctx.fillText(tierName(t)[0], x + size - 14, y + 23);
      }
      ctx.textAlign = "center";
      ctx.fillStyle = done ? "#e8ecf6" : "#5d667b";
      ctx.font = font(700, q.title.length > 14 ? 22 : 26);
      ctx.fillText(q.title, x + size / 2, y + size + 40);
      ctx.textAlign = "left";
    });
  });

  // Chiffres clés
  const d = state.sync && state.sync.data;
  const stats = [
    [`${state.completed.length}/${QUESTS.length}`, T("badges")],
    [d ? String(d.mergedPrs) : String(getCount(questById("pull_shark"))), T("PR fusionnées")],
    [`${currentStreak()} 🔥`, T("jours de série")]
  ];
  const bw = (S - 144 - 2 * 24) / 3;
  stats.forEach(([v, label], i) => {
    const x = 72 + i * (bw + 24);
    ctx.fillStyle = "#121826";
    roundRect(ctx, x, 880, bw, 120, 24); ctx.fill();
    ctx.strokeStyle = "#252e42"; ctx.lineWidth = 2; ctx.stroke();
    ctx.textAlign = "center";
    ctx.fillStyle = "#e8ecf6"; ctx.font = font(800, 44);
    ctx.fillText(v, x + bw / 2, 940);
    ctx.fillStyle = "#8d97ad"; ctx.font = font(600, 24);
    ctx.fillText(label, x + bw / 2, 978);
    ctx.textAlign = "left";
  });

  ctx.fillStyle = "#8d97ad";
  ctx.font = font(600, 22);
  ctx.textAlign = "center";
  ctx.fillText(SHARE_URL.replace("https://", ""), S / 2, 1050);
  ctx.textAlign = "left";
  return canvas;
}

async function openShare() {
  const btn = $("share-btn");
  btn.disabled = true;
  try {
    const canvas = await drawShareCard();
    shareBlob = await new Promise((resolve) => canvas.toBlob(resolve, "image/png"));
    if (!shareBlob) throw new Error("image");
    const img = $("share-img");
    if (img.src.startsWith("blob:")) URL.revokeObjectURL(img.src);
    img.src = URL.createObjectURL(shareBlob);
    const canShareFiles = !!(navigator.canShare && navigator.canShare({ files: [new File([shareBlob], "badgequest.png", { type: "image/png" })] }));
    $("share-native-btn").classList.toggle("hidden", !canShareFiles);
    const dlg = $("share-dialog");
    if (dlg.showModal) dlg.showModal(); else dlg.setAttribute("open", "");
  } catch (e) {
    toast(T("Impossible de créer l'image sur ce navigateur."), true);
  } finally {
    btn.disabled = false;
  }
}

function shareText() {
  return T("Ma progression sur les badges GitHub : {a}/{b} badges 🏅 avec BadgeQuest {url}", { a: state.completed.length, b: QUESTS.length, url: SHARE_URL });
}

async function shareNative() {
  if (!shareBlob) return;
  const file = new File([shareBlob], "badgequest.png", { type: "image/png" });
  try {
    await navigator.share({ files: [file], title: "BadgeQuest", text: shareText() });
    addLog(T("📤 Progression partagée"));
    saveState();
    renderLog();
  } catch (e) { /* partage annulé */ }
}

function downloadShare() {
  if (!shareBlob) return;
  const url = URL.createObjectURL(shareBlob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `badgequest-${todayKey()}.png`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  toast(T("🖼️ Image téléchargée"));
}

async function copyShareText() {
  const text = shareText();
  let ok = false;
  if (navigator.clipboard && window.isSecureContext) {
    try { await navigator.clipboard.writeText(text); ok = true; } catch (e) { ok = false; }
  }
  if (!ok) ok = fallbackCopy(text);
  toast(ok ? T("📋 Texte copié, colle-le avec l'image !") : T("Copie impossible ici."), !ok);
}

function setupShare() {
  $("share-btn").addEventListener("click", openShare);
  $("share-native-btn").addEventListener("click", shareNative);
  $("share-download-btn").addEventListener("click", downloadShare);
  $("share-copy-btn").addEventListener("click", copyShareText);
  $("share-close-btn").addEventListener("click", () => { const d = $("share-dialog"); if (d.close) d.close(); else d.removeAttribute("open"); });
}

/* ---------- Accueil ---------- */
function setupHome() {
  $("profile-btn").addEventListener("click", (e) => {
    if (slug(state.user)) return; // le lien s'ouvre normalement
    e.preventDefault();
    toast(T("Renseigne d'abord ton pseudo GitHub."), true);
    $("git-box").scrollIntoView({ behavior: "smooth", block: "start" });
    setTimeout(() => $("gh-user").focus(), 400);
  });
  $("home-timer-btn").addEventListener("click", () => {
    if (!(state.timer && secondsLeft() > 0)) startCountdown(300, "Sprint Quickdraw 5 min");
    $("timer-box").scrollIntoView({ behavior: reducedMotion() ? "auto" : "smooth", block: "center" });
    $("timer-box").focus({ preventScroll: true });
  });
}

/* ---------- Langue (français / anglais) ---------- */
function applyLang() {
  setLang(state.lang || detectLang());
  const btn = $("lang-btn");
  const other = LANG === "fr" ? "en" : "fr";
  btn.textContent = other.toUpperCase();
  btn.setAttribute("lang", other);
  btn.setAttribute("aria-label", other === "en" ? "Switch to English" : "Passer en français");
  btn.title = btn.getAttribute("aria-label");
}

function setupLang() {
  $("lang-btn").addEventListener("click", () => {
    state.lang = LANG === "fr" ? "en" : "fr";
    saveState();
    renderAll();
    refreshNotifBtn();
    toast(LANG === "en" ? "🇬🇧 English" : "🇫🇷 Français");
  });
}
