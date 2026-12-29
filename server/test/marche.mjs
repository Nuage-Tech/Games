/*
 * Essai complet du Grand Marché avec cinq téléphones simulés, d'un salon à la fin de la partie (environ une minute).
 * Lance d'abord « npm run dev » dans server/, et le site sur http://localhost:8080. Demande Playwright et Chromium.
 * Usage : node test/marche.mjs [dossier de captures]
 */
import { createRequire } from "node:module";
import assert from "node:assert/strict";
const { chromium, devices } = createRequire(import.meta.url)("playwright");
const SITE = process.env.SITE || "http://localhost:8080", API = process.env.API || "http://localhost:8787", shots = process.argv[2];
const browser = await chromium.launch(), errors = [], frames = new Map(), bad = new Set();
const step = t => console.log("✓ " + t), sleep = ms => new Promise(r => setTimeout(r, ms)), st = p => frames.get(p.who).at(-1), g = p => st(p)?.g, sum = a => a.reduce((x, y) => x + y, 0);
async function phone(name, device) {
  const ctx = await browser.newContext({ ...devices[device], defaultBrowserType: undefined, locale: "fr-FR" });
  await ctx.addInitScript(u => { localStorage.setItem("ng.salon.serveur", JSON.stringify(u)); localStorage.setItem("ng.sound", "false"); }, API);
  const p = await ctx.newPage(); p.who = name; frames.set(name, []); p.setDefaultTimeout(15000);
  p.on("pageerror", e => errors.push(name + " : " + e.message));
  p.on("console", m => m.type() === "error" && !/ERR_INTERNET|WebSocket/.test(m.text()) && errors.push(name + " : " + m.text()));
  p.on("websocket", w => w.on("framereceived", f => { if (f.payload[0] === "{") frames.get(name).push(JSON.parse(f.payload)); }));
  return p;
}
/* Rien ne dépasse sur les côtés, aucun bouton ni prénom de marchandise n'est coupé */
async function fits(p, where) {
  (await p.evaluate(() => [...(document.documentElement.scrollWidth > innerWidth ? ["page trop large"] : []),
    ...[...document.querySelectorAll("main>section:not(.hide) *, .sheet:not(.hide) *")].filter(e => { const r = e.getBoundingClientRect(); return r.width && (r.right > innerWidth + 1 || r.left < -1) && !e.closest("svg"); }).map(e => "dépasse : " + e.textContent.slice(0, 40)),
    ...[...document.querySelectorAll("main>section:not(.hide) :is(button,.stall li,.purse,.line,.hd), .sheet:not(.hide) :is(button,.line)")].filter(e => e.offsetWidth && (e.scrollWidth > e.clientWidth + 1 || (e.tagName === "BUTTON" && e.scrollHeight > e.clientHeight + 1))).map(e => "texte coupé : " + e.textContent.slice(0, 40))])).forEach(b => bad.add(`${p.who}, ${where} : ${b}`));
}
async function shot(p, f, full) { await fits(p, f); if (shots) { await sleep(450); await p.screenshot({ path: `${shots}/${f}.png`, fullPage: !!full }); } }
async function until(f, t) { for (let i = 0; i < 300 && !f(); i++) await sleep(50); assert.ok(f(), t); }

const all = [];
for (const [n, d] of [["Alice", "iPhone SE"], ["Bruno", "Pixel 7"], ["Chloé", "iPhone 13"], ["David", "iPhone 13 landscape"], ["Emma", "iPhone 13"]]) all.push(await phone(n, d));
const [a, b, c, d, e] = all, phase = (x, day) => until(() => all.every(p => g(p)?.phase === x && (day === undefined || g(p).day === day)), `${x} attendu`);
await a.goto(`${SITE}/marche.html`); await shot(a, "01-entree");
await a.fill("#sname", "Alice"); await a.click("text=Créer une partie"); await a.waitForSelector(".qr svg");
const code = (await a.textContent(".salon .code")).trim(); assert.ok(await a.isDisabled(".salon .big-btn"));
await Promise.all(all.slice(1).map(async p => { await p.goto(`${SITE}/marche.html?salon=${code}`); await p.fill("#sname", p.who); await p.click(".door .big-btn"); }));
await a.waitForSelector("text=5 joueurs"); await shot(a, "02-salle"); await a.click("text=Commencer"); await phase("goals"); step(`salon ${code}, cinq téléphones`);
await shot(a, "03-objectifs"); await shot(d, "03-objectifs-paysage");
await Promise.all(all.map(async (p, i) => { await p.click(`#gopts [data-k="${i % 2}"]`); await p.click('#gopts [data-k="2"]'); assert.ok(await p.isDisabled(`#gopts [data-k="${1 - i % 2}"]`)); await p.click("#gok"); })); await phase("rumor", 0); step("deux objectifs chacun");

async function propose(p, to, plus, coins = 0) {   /* plus : { marchandise: quantité signée } */
  await p.click("#tnew"); await p.click(`#fwho [data-i="${st(to).me}"]`);
  for (const [x, n] of Object.entries(plus)) for (let k = 0; k < Math.abs(n); k++) await p.click(`#flines [data-x="${x}"][data-d="${Math.sign(n)}"]`);
  for (let k = 0; k < Math.abs(coins); k++) await p.click(`#flines [data-x="c"][data-d="${Math.sign(coins)}"]`);
}
for (let day = 0; day < 6; day++) {
  if (!day) { await shot(a, "10-rumeur"); await shot(c, "10-rumeur-13"); await shot(d, "10-rumeur-paysage"); }
  await Promise.all(all.map(p => p.click("#rok"))); await phase("trade", day);
  if (!day) {
    await shot(a, "20-negociation"); const x = g(b).stock.findIndex(q => q > 0), had = g(a).stock[x];
    await propose(a, b, { [x]: 1 }, -3); await shot(a, "21-offre"); await a.click("#fsend"); await b.waitForSelector("#inbox .deal"); await a.waitForSelector("#sent .deal"); await shot(b, "22-offre-recue"); await shot(a, "22-offre-envoyee", true);
    await b.click('#inbox [data-a="accept"]'); await until(() => g(a).coins === 17 && g(b).coins === 23, "pièces échangées"); assert.equal(g(a).stock[x], had + 1); await a.waitForSelector(".toast.good:not(.hide)"); await shot(a, "23-accepte"); step("offre acceptée, chacun a son dû");
    await propose(c, d, {}, 2); await c.click("#fsend"); await d.waitForSelector("#inbox .deal"); await shot(d, "24-recue-paysage", true); await d.click('#inbox [data-a="counter"]'); await shot(d, "25-contre-paysage"); await d.click('#flines [data-x="c"][data-d="1"]'); await d.click("#fsend"); await c.waitForSelector("#inbox .deal"); await c.click('#inbox [data-a="refuse"]'); await until(() => g(d).nope, "refus reçu"); step("contre-proposition, refus");
    await c.click("#sent [data-a=cancel]"); await until(() => !g(d).inbox.length, "offre retirée");
    await e.context().setOffline(true); await e.waitForSelector("text=Connexion perdue", { timeout: 30000 }); await e.context().setOffline(false); await e.waitForSelector(".sbar.hide", { state: "attached" }); await e.waitForSelector("#trade:not(.hide)"); step("coupure, puis retour à sa place");
  }
  await Promise.all(all.map(p => p.click("#tdone"))); await phase("order", day);
  const before = all.map(p => ({ coins: g(p).coins, stock: g(p).stock.slice() })), price = g(a).price;
  await Promise.all(all.map(async (p, i) => { for (let k = 0; k < 3; k++) { const l = p.locator(`#olines button[data-d="${(i + day + (k > 1)) % 2 ? 1 : -1}"]:not(:disabled)`), n = await l.count(); if (n) await l.nth((i + k) % n).click(); } }));
  if (!day) { await shot(a, "30-ordres"); await shot(c, "30-ordres-13"); await shot(d, "30-ordres-paysage", true); }
  await Promise.all(all.map(p => p.click("#ook"))); await phase("open", day);
  const last = g(a).past.at(-1), net = last.order[0].map((_, x) => sum(last.order.map(o => o[x])));
  assert.deepEqual(last.price, price.map((v, x) => Math.min(12, Math.max(1, v + last.ev[x].v + Math.trunc(net[x] / 2)))));
  all.forEach((p, i) => { const r = g(p).past.at(-1).me; assert.equal(g(p).coins, before[i].coins - sum(r.real.map((q, x) => q * last.price[x]))); assert.deepEqual(g(p).stock, before[i].stock.map((q, x) => q + r.real[x] - r.lost[x])); });
  if (!day) { await sleep(2600); await shot(a, "40-ouverture", true); await shot(c, "40-ouverture-13", true); await shot(d, "40-ouverture-paysage", true); }
  if (day === 3) { await a.click("#open .book"); await shot(a, "41-carnet"); await a.click("#kclose"); }
  await Promise.all(all.map(p => p.click("#nok"))); step(`jour ${day + 1} : prix et bourses justes`);
}
await phase("end"); await sleep(1500); await shot(a, "50-fin", true); await shot(c, "50-fin-13", true); await shot(d, "50-fin-paysage", true);
all.forEach(p => { const f = g(a).final[st(p).me]; assert.equal(f.total, f.coins + f.goods + 15 * f.won); assert.equal(f.coins, g(p).coins); }); step("fortunes justes");
for (const [who, list] of frames) for (const x of list) {
  assert.ok(!JSON.stringify(x).includes("token"));
  if (x.g && x.g.phase !== "end") for (const k of ["final", "stocks", "dealt", "know", "ev", "wins"]) assert.ok(!(k in x.g), `${who} : ${k}`);
}
step("aucun secret reçu avant la fin");
assert.deepEqual(await Promise.all(all.map(p => p.evaluate(() => (JSON.parse(localStorage.getItem("ng.log")) || []).length))), [1, 0, 0, 0, 0]); step("statistiques enregistrées une seule fois");
await a.goto(`${SITE}/statistiques.html`); await a.waitForSelector("text=Le Grand Marché"); await a.goBack(); await a.waitForSelector("#end:not(.hide)");
await a.click("text=Nouvelle partie"); await a.waitForSelector("text=5 joueurs"); step("retour à la salle d'attente");
await browser.close();
if (bad.size) console.log("À revoir :\n" + [...bad].join("\n"));
assert.deepEqual(errors, []); console.log("TOUT EST OK");
