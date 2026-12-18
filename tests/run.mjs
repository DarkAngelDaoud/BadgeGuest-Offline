// Lance tests.html dans un navigateur sans écran (utilisé par GitHub Actions).
// Usage : npm i --no-save playwright && npx playwright install chromium && node tests/run.mjs
// Options : BROWSER=chromium|firefox|webkit  ÉCRAN=pc|mobile
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium, firefox, webkit, devices } from "playwright";

const root = fileURLToPath(new URL("..", import.meta.url));
const types = { ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css", ".json": "application/json", ".png": "image/png" };

let delay = 0; // simule un réseau lent
const server = createServer(async (req, res) => {
  if (delay) await new Promise((ok) => setTimeout(ok, delay));
  let path = decodeURIComponent(req.url.split("?")[0]);
  if (path.endsWith("/")) path += "index.html";
  const file = normalize(join(root, path));
  if (!file.startsWith(root)) { res.writeHead(403).end(); return; }
  try {
    const data = await readFile(file);
    res.writeHead(200, { "Content-Type": types[extname(file)] || "application/octet-stream" }).end(data);
  } catch {
    res.writeHead(404).end();
  }
}).listen(0);

const port = server.address().port;
const engines = { chromium, firefox, webkit };
const browserName = process.env.BROWSER || "chromium";
const screen = process.env.ÉCRAN || process.env.ECRAN || "pc";
if (!engines[browserName]) throw new Error(`Navigateur inconnu : ${browserName}`);
const browser = await engines[browserName].launch();
// Mobile : taille et toucher d'un téléphone (Pixel 7), sans l'option isMobile que Firefox ne gère pas.
const phone = devices["Pixel 7"];
const options = screen === "mobile"
  ? { locale: "fr-FR", viewport: phone.viewport, hasTouch: true, userAgent: phone.userAgent }
  : { locale: "fr-FR", viewport: { width: 1280, height: 900 } };
const page = await browser.newPage(options);
page.on("pageerror", (e) => console.log(`⚠️ Erreur dans la page : ${e.message}`));
console.log(`🧪 ${browserName} • écran ${screen}`);
await page.route(/api\.github\.com/, (route) => route.abort());
await page.goto(`http://localhost:${port}/tests.html`);
await page.waitForFunction(() => window.TEST_RESULTS, null, { timeout: 60000 });
const results = await page.evaluate(() => window.TEST_RESULTS);
/* Clavier : de vraies touches, dans l'appli normale. Safari ne parcourt pas tous les boutons avec Tab : on l'ignore. */
if (browserName !== "webkit") {
  const name = "Clavier : focus visible, fenêtre et menu utilisables sans souris";
  const app = await browser.newPage(options);
  await app.route(/api\.github\.com/, (route) => route.abort());
  try {
    await app.goto(`http://localhost:${port}/index.html`);
    await app.waitForTimeout(400);
    const seen = new Set();
    for (let i = 0; i < 25; i++) {
      await app.keyboard.press("Tab");
      const f = await app.evaluate(() => {
        const e = document.activeElement, s = getComputedStyle(e);
        return { id: e.id || e.className || e.tagName, body: e === document.body, ring: (s.outlineStyle !== "none" && parseFloat(s.outlineWidth) > 0) || s.boxShadow !== "none" || !!e.closest("label") };
      });
      if (f.body) throw new Error(`focus perdu à l'étape ${i + 1}`);
      if (!f.ring) throw new Error(`focus invisible sur ${f.id}`);
      seen.add(f.id);
    }
    if (seen.size < 8) throw new Error("le focus n'avance pas");
    await app.focus("#theme-btn");
    await app.keyboard.press("Enter");
    if (!(await app.isVisible("#theme-menu"))) throw new Error("menu des thèmes fermé");
    await app.keyboard.press("Escape");
    if (await app.isVisible("#theme-menu")) throw new Error("Échap ne ferme pas le menu");
    if ((await app.evaluate(() => document.activeElement.id)) !== "theme-btn") throw new Error("focus non rendu au bouton");
    await app.setInputFiles("#import-file", { name: "a.json", mimeType: "application/json", buffer: Buffer.from('{"completed":[]}') });
    await app.waitForSelector("#import-dialog[open]");
    for (let i = 0; i < 4; i++) {
      await app.keyboard.press("Tab");
      if (!(await app.evaluate(() => document.activeElement === document.body || !!document.activeElement.closest("#import-dialog")))) throw new Error("le focus sort de la fenêtre");
    }
    await app.keyboard.press("Escape");
    if (await app.isVisible("#import-dialog")) throw new Error("Échap ne ferme pas la fenêtre");
    results.push({ name, ok: true });
  } catch (e) { results.push({ name, ok: false, error: e.message }); }
  await app.close();
}
/* Service worker réel : réseau très lent, puis coupé. Chromium suffit, la logique est la même partout. */
if (browserName === "chromium") {
  const name = "Réseau lent ou coupé : l'appli s'ouvre depuis le cache";
  const ctx = await browser.newContext(options);
  const app = await ctx.newPage();
  await ctx.route(/api\.github\.com/, (route) => route.abort());
  try {
    await app.goto(`http://localhost:${port}/index.html`);
    await app.evaluate(() => navigator.serviceWorker.ready);
    await app.waitForFunction(() => navigator.serviceWorker.controller);
    delay = 20000;
    const start = Date.now();
    await app.reload({ waitUntil: "domcontentloaded" });
    const took = Date.now() - start;
    if (took > 15000) throw new Error(`ouverture trop lente : ${took} ms`);
    if ((await app.locator("#badge-shelf > *").count()) !== 7) throw new Error("badges absents sur réseau lent");
    delay = 0;
    await ctx.setOffline(true);
    await app.reload();
    if ((await app.locator("#badge-shelf > *").count()) !== 7) throw new Error("badges absents hors ligne");
    const missing = await app.evaluate(() => fetch("js/absent.js").then((r) => r.text(), () => "erreur"));
    if (missing !== "erreur") throw new Error("un script absent reçoit une page HTML");
    results.push({ name, ok: true });
  } catch (e) { results.push({ name, ok: false, error: e.message }); }
  delay = 0;
  await ctx.close();
}
for (const r of results) console.log(`${r.ok ? "✅" : "❌"} ${r.name}${r.ok ? "" : `\n   ${r.error}`}`);
const failed = results.filter((r) => !r.ok).length;
console.log(failed ? `\n${failed} test(s) en échec sur ${results.length}` : `\n${results.length} tests réussis`);
await browser.close();
server.close();
process.exit(failed ? 1 : 0);
