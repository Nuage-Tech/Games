/*
 * Essai complet du formulaire « Une idée, un bug ? » : faux GitHub, vrai serveur local, vrai navigateur.
 * Lance d'abord le site sur http://localhost:8080 et, dans server/ :
 *   npx wrangler dev --port 8787 --var AVIS_CLE:essai --var AVIS_API:http://localhost:8799
 * Usage : node test/avis.mjs [dossier de captures]. Demande Playwright et Chromium.
 */
import { createRequire } from "node:module";
import { createServer } from "node:http";
import assert from "node:assert/strict";
import { JEUX } from "../src/avis.js";
const { chromium, devices } = createRequire(import.meta.url)("playwright");
const SITE = process.env.SITE || "http://localhost:8080", API = process.env.API || "http://localhost:8787", shots = process.argv[2];
const got = []; let status = 201;
const github = createServer((q, r) => { let b = ""; q.on("data", c => b += c).on("end", () => { got.push({ url: q.url, auth: q.headers.authorization, ...JSON.parse(b) }); r.writeHead(status).end("{}"); }); }).listen(8799);
const browser = await chromium.launch(), errors = [];
async function open(path, device = "iPhone SE", extra = {}) {
  const ctx = await browser.newContext({ ...(device ? devices[device] : {}), defaultBrowserType: undefined, locale: "fr-FR", ...extra });
  await ctx.addInitScript(u => { localStorage.setItem("ng.salon.serveur", JSON.stringify(u)); localStorage.setItem("ng.sound", "false"); }, API);
  const p = await ctx.newPage(); p.on("pageerror", e => errors.push(path + " : " + e.message));
  await p.goto(`${SITE}/${path}`); await p.waitForTimeout(350); return p;
}
/** Ouvre les réglages : par les curseurs, ou depuis les règles quand la place manque. */
const reglages = async p => await p.isVisible(".ng-gear") ? p.click(".ng-gear") : (await p.click(".ng-fab"), p.click(".ng-set"));
const shot = (p, f) => shots && p.screenshot({ path: `${shots}/${f}.png` });
const step = t => console.log("✓ " + t);
const choose = (p, v) => p.locator(`.ng-avis input[value=${v}]`).check();

{ /* accueil : une idée de jeu, puis une remarque sur un jeu choisi */
  const p = await open("index.html", "iPhone 13"); await shot(p, "accueil");
  await p.click(".avis"); await p.waitForTimeout(300); await shot(p, "choix");
  assert.equal(await p.locator("#ng-avis-j option").count(), Object.keys(JEUX).length + 1);
  await choose(p, "jeu"); assert.ok(await p.locator("#ng-avis-j").isHidden());
  await p.fill("#ng-avis-m", "Un jeu où on mime des métiers, par équipes de deux."); await p.fill("#ng-avis-p", "Sami"); await shot(p, "nouveau-jeu");
  await p.click(".ng-avis form .go"); await p.waitForSelector(".ng-avis .ok h2"); await shot(p, "merci");
  assert.deepEqual(got.at(-1).labels, ["nouveau jeu"]); assert.equal(got.at(-1).url, "/repos/Nuage-Tech/Games-suivi/issues"); assert.equal(got.at(-1).auth, "Bearer essai");
  await p.click(".ng-avis .ok .go"); await p.click(".avis"); await choose(p, "mieux"); await p.selectOption("#ng-avis-j", "bombe");
  await p.fill("#ng-avis-m", "Une mèche plus longue serait bien."); await p.click(".ng-avis form .go"); await p.waitForSelector(".ng-avis .ok h2");
  assert.deepEqual(got.at(-1).labels, ["amélioration", "jeu : La Bombe"]); step("accueil");
}
{ /* jeu : prérempli, gravité obligatoire, texte gardé après une panne ou une fermeture */
  const p = await open("palet.html", "iPhone 13"); await shot(p, "jeu");
  await p.evaluate(() => setTimeout(() => { throw new Error("panne d'essai"); })); await p.waitForTimeout(50); errors.length = 0;
  await p.click(".ng-avis-lien"); await choose(p, "bug");
  assert.equal(await p.locator("#ng-avis-j").inputValue(), "palet");
  await p.fill("#ng-avis-m", "Le palet reste coincé dans le coin en haut à gauche, on doit quitter la partie.");
  const n = got.length; await p.click(".ng-avis form .go"); await p.waitForTimeout(200); assert.equal(got.length, n, "sans gravité, rien ne part");
  await choose(p, "bloquant"); if (shots) await p.waitForTimeout(6000); await shot(p, "bug"); await p.keyboard.press("Escape"); await p.click(".ng-avis-lien");
  status = 500; await p.click(".ng-avis form .go"); await p.waitForSelector(".ng-avis .er:not([hidden])"); await shot(p, "panne");
  assert.match(await p.locator("#ng-avis-m").inputValue(), /coincé/); status = 201;
  await p.click(".ng-avis form .go"); await p.waitForSelector(".ng-avis .ok h2");
  const t = got.at(-1); assert.deepEqual(t.labels, ["bug", "bloquant", "jeu : Palet givré"]); assert.match(t.body, /palet, setup/); assert.match(t.body, /panne d'essai/); step("jeu");
  if (shots) console.log(t.title + "\n" + t.body);
}
{ /* limite : la neuvième tentative de l'heure est refusée */
  const head = { Origin: SITE }, body = JSON.stringify({ type: "mieux", jeu: "site", texte: "Essai de limite" }); let last;
  for (let k = 0; k < 6; k++) last = await fetch(API + "/avis", { method: "POST", headers: head, body });
  assert.equal(last.status, 429); assert.equal((await fetch(API + "/avis", { method: "POST", body })).status, 403);
  const p = await open("bombe.html"); await p.click(".ng-avis-lien"); await choose(p, "mieux"); await p.fill("#ng-avis-m", "Encore un"); await p.click(".ng-avis form .go");
  await p.waitForSelector(".ng-avis .er:not([hidden])"); assert.match(await p.locator(".ng-avis .er").textContent(), /dans une heure/); step("limite");
}
/* tous les jeux, petit téléphone : le lien au départ, le bouton dans les réglages, le nom du jeu, rien qui dépasse */
const todo = Object.entries(JEUX);
async function visit([g, name]) {
  const p = await open(g + ".html"), link = p.locator("body>.ng-avis-lien"), seen = await link.isVisible();
  if (seen) await link.click();
  else if (g !== "quiz") { await reglages(p); await p.click(".ng-say"); }
  await choose(p, "bug");
  assert.equal(await p.locator("#ng-avis-j option").first().textContent().then(t => t.replace(/\u00a0/g, " ")), name, g);
  assert.ok(await p.evaluate(() => { const e = [...document.body.children].map(x => x.shadowRoot?.querySelector(".ng-avis")).find(Boolean); return e.scrollWidth <= e.clientWidth; }), g + " déborde");
  await p.keyboard.press("Escape");
  if (g === "quiz") await p.click("[data-act=settings]"), await p.click("[data-act=avis]"); else { await reglages(p); await p.click(".ng-say"); }
  assert.ok(await p.locator(".ng-avis").isVisible(), g);
  await shot(p, "tous-" + g); if (!seen) console.log("  sans lien au départ : " + g);
  await p.context().close();
}
await Promise.all(Array.from({ length: 4 }, async () => { while (todo.length) await visit(todo.shift()); }));
step("tous les jeux");
{ const p = await open("statistiques.html"); await p.click(".ng-avis-lien"); await choose(p, "mieux"); assert.equal(await p.locator("#ng-avis-j").inputValue(), "site");
  const w = await open("palet.html", null, { viewport: { width: 1280, height: 800 } }); await w.click(".ng-avis-lien"); await choose(w, "bug"); await shot(w, "ordinateur"); 
  const h = await open("index.html", null, { viewport: { width: 1280, height: 800 } }); await shot(h, "accueil-ordinateur");
  const l = await open("palet.html", "iPhone SE landscape"); await l.click(".ng-avis-lien"); await choose(l, "bug"); await shot(l, "paysage"); step("statistiques, ordinateur, paysage"); }
assert.deepEqual(errors, []);
await browser.close(); github.close(); console.log("Tout est bon.");
