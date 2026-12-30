/*
 * Essai complet de Mots en l'air avec quatre téléphones simulés et quatre joueurs automatiques, d'un salon à la fin de la partie (environ une minute).
 * Lance d'abord « npm run dev » dans server/, et le site sur http://localhost:8080. Demande Playwright et Chromium.
 * Usage : node test/motsenlair.mjs [dossier de captures]
 */
import { createRequire } from "node:module";
import assert from "node:assert/strict";
const { chromium, devices } = createRequire(import.meta.url)("playwright");
const SITE = process.env.SITE || "http://localhost:8080", API = process.env.API || "http://localhost:8787", shots = process.argv[2];
const browser = await chromium.launch(), errors = [], frames = new Map(), bad = new Set(), bots = [];
const step = t => console.log("✓ " + t), sleep = ms => new Promise(r => setTimeout(r, ms)), g = p => frames.get(p.who).at(-1)?.g;
async function phone(name, device) {
  const ctx = await browser.newContext({ ...devices[device], defaultBrowserType: undefined, locale: "fr-FR" });
  await ctx.addInitScript(u => { localStorage.setItem("ng.salon.serveur", JSON.stringify(u)); localStorage.setItem("ng.sound", "false"); localStorage.setItem("ng.opt.motsenlair.n", "5"); }, API);
  const p = await ctx.newPage(); p.who = name; frames.set(name, []); p.setDefaultTimeout(15000);
  p.on("pageerror", e => errors.push(name + " : " + e.message));
  p.on("console", m => m.type() === "error" && !/ERR_INTERNET|WebSocket/.test(m.text()) && errors.push(name + " : " + m.text()));
  p.on("websocket", w => w.on("framereceived", f => { if (f.payload[0] === "{") { const m = JSON.parse(f.payload); if (m.t === "state") frames.get(name).push(m); } }));
  return p;
}
/* Rien ne dépasse sur les côtés, aucun bouton ne coupe son texte, aucun texte ne sort de son linge ; tall : l'écran tient sans défiler */
async function fits(p, where, tall) {
  (await p.evaluate(tall => [...(document.documentElement.scrollWidth > innerWidth ? ["page trop large"] : []),
    ...(tall && document.documentElement.scrollHeight > innerHeight + 1 ? [`défile de ${document.documentElement.scrollHeight - innerHeight} px`] : []),
    ...[...document.querySelectorAll("main>section:not(.hide) *")].filter(e => { const r = e.getBoundingClientRect(); return r.width && (r.right > innerWidth + 1 || r.left < -1) && !e.closest("svg"); }).map(e => "dépasse : " + e.textContent.slice(0, 40)),
    ...[...document.querySelectorAll("main>section:not(.hide) button:not(.spot), .cloth b")].filter(e => e.offsetWidth && (e.scrollWidth > e.clientWidth + 1 || e.scrollHeight > e.clientHeight + 1)).map(e => "texte coupé : " + e.textContent.slice(0, 40))], tall)).forEach(b => bad.add(`${p.who}, ${where} : ${b}`));
}
async function shot(p, f, full, wait = 900) { if (shots) { await sleep(wait); await p.screenshot({ path: `${shots}/${f}.png`, fullPage: !!full }); } await fits(p, f, !full); }

const SAID = ["ma belle-sœur et ses trois perruches dépressives", "un slip en peau de camembert", "rien, promis !", "l’administration fiscale du Turkménistan oriental, évidemment"];
const REAL = ["le hamster du notaire", "Gérard", "une raclette tiède partagée avec un inconnu dans l’ascenseur", "des moustaches"];
function bot(name, k, code) {
  const w = new WebSocket(`${API.replace(/^http/, "ws")}/salons/${code}`, { headers: { Origin: "http://localhost:8080" } }); let last = "";
  w.onopen = () => w.send(JSON.stringify({ t: "hello", name, token: name.replace(/[^A-Z]/gi, "").padEnd(24, "x") }));
  w.onmessage = e => {
    if (e.data[0] !== "{") return; const m = JSON.parse(e.data), x = m.g; if (!x || x.phase + x.r === last) return; last = x.phase + x.r; const say = o => w.send(JSON.stringify({ r: x.r, ...o }));
    if (x.phase === "write") setTimeout(() => say(k === 3 && x.no === 1 ? { t: "dry" } : { t: "ans", d: k ? SAID[k] : `un ${x.word} en costume` }), 6000);
    if (x.phase === "vote") { let left = 3; say({ t: "pins", d: x.list.map((_, j) => { const v = j === x.own ? 0 : Math.min(left, j % 2 + 1); left -= v; return v; }) }); }
    if (x.phase === "show") say({ t: "next" });
  };
  const beat = setInterval(() => w.readyState === 1 && w.send("ping"), 5000); w.onclose = () => clearInterval(beat);
  bots.push(w);
}

const all = [];
for (const [n, d] of [["Alice", "iPhone SE"], ["Bruno", "Pixel 7"], ["Chloé", "iPhone 13"], ["David", "iPhone 13 landscape"]]) all.push(await phone(n, d));
const [a, b, c, d] = all;
const until = async (phase, no) => { for (let i = 0; i < 600 && !all.every(p => g(p)?.phase === phase && (no === undefined || g(p).no === no)); i++) await sleep(50); assert.ok(all.every(p => g(p).phase === phase), `${phase} attendu, ${all.map(p => p.who + " " + g(p).phase).join(", ")} reçu`); };
await a.goto(`${SITE}/motsenlair.html`); await shot(a, "01-entree-petit"); await c.goto(`${SITE}/motsenlair.html`); await shot(c, "01-entree");
await a.click("text=Chacun son téléphone"); await a.fill("#sname", "Alice"); await a.click("text=Créer une partie"); await a.waitForSelector(".qr svg");
const code = (await a.textContent(".salon .code")).trim();
for (const p of [b, c, d]) { await p.goto(`${SITE}/motsenlair.html?salon=${code}`); await p.fill("#sname", p.who); await p.click(".door .big-btn"); await p.waitForSelector(".salon:not(.hide)"); }
await a.waitForSelector('.salon .count:has-text("4 joueurs")'); ["Emma", "Farid", "Gaëlle", "Jean-Christophe"].forEach((n, k) => bot(n, k, code));
await a.waitForSelector('.salon .count:has-text("8 joueurs")'); await shot(a, "02-salle", true); await a.click(".salon >> text=Commencer"); await until("write", 0); step(`salon ${code}, huit joueurs`);

const kinds = new Set();
for (let k = 0; k < 5; k++) {
  await until("write", k); const kind = g(a).card.kind, news = !kinds.has(kind); kinds.add(kind);
  if (news || !k) await Promise.all(all.map(p => shot(p, `10-ecrire-${kind}-${p.who}`, false, 600)));
  if (!k) { await a.click("#wform .big-btn"); await a.waitForSelector('#werr:has-text("Écris")'); const r = g(a).r; await b.click("#other"); for (let i = 0; i < 60 && g(a).r === r; i++) await sleep(50); assert.ok(g(a).r > r); await b.waitForSelector("#other", { state: "hidden" }); }
  for (const [j, p] of all.entries()) {
    if (k === 1 && j === 3) { await p.click("#dry"); await p.waitForSelector("#wait:not(.hide)"); if (g(p).phase === "write") await shot(p, "20-seche", true); continue; }
    await p.fill("#win", REAL[(j + k) % 4]); if (j) await p.click("#wform .big-btn"); else await p.press("#win", "Enter"); await p.waitForSelector("#write", { state: "hidden" });
    if (!k && g(p).phase === "write") await shot(p, `21-etendu-${p.who}`, true, 300);
  }
  await until("vote", k); assert.ok(all.every(p => !JSON.stringify(g(p)).includes('"by":') || g(p).card.by)); if (k < 3) await Promise.all(all.map(p => shot(p, `30-pinces-${k}-${p.who}`, true, 1700)));
  for (const p of all) {
    const free = p.locator("#vlist button:not(:disabled)"); assert.ok(await p.isDisabled("#pin")); await free.nth(0).click(); await free.nth(0).click(); assert.equal(await free.nth(0).locator(".peg").count(), 2);
    if (p === a) { await free.nth(0).click(); assert.equal(await free.nth(0).locator(".peg").count(), 0, "un appui de plus retire les pinces"); await free.nth(0).click(); await free.nth(0).click(); }
    await free.nth(1).click(); await free.nth(2).click(); assert.equal(await p.locator("#vlist .peg").count(), 3); if (!k) await shot(p, `31-placees-${p.who}`, true, 300); await p.click("#pin");
  }
  await until("show", k); if (k < 2 || k === 4) await Promise.all(all.map(p => shot(p, `40-auteurs-${k}-${p.who}`, true, 1500)));
  assert.equal(g(a).list.reduce((s, x) => s + x.n, 0), 24, "huit joueurs, trois pinces chacun");
  if (k === 1) { await b.reload(); await b.waitForSelector("#show:not(.hide)"); step("page rechargée : place retrouvée"); }
  await Promise.all(all.map(q => q.click("#snext").catch(() => {}))); step(`phrase ${k + 1} (${kind})`);
}
await until("end"); await sleep(2300); await Promise.all(all.map(p => shot(p, `50-fin-${p.who}`, true))); step("fin de partie");
for (const list of frames.values()) for (const x of list) assert.ok(!JSON.stringify(x).includes('"token"'));
assert.deepEqual(await Promise.all(all.map(p => p.evaluate(() => (JSON.parse(localStorage.getItem("ng.log")) || []).length))), [1, 0, 0, 0]); step("statistiques enregistrées une seule fois");
await a.goto(`${SITE}/statistiques.html`); await a.waitForSelector("text=Mots en l’air"); if (shots) await a.screenshot({ path: shots + "/60-stats.png", fullPage: true }); await a.goBack(); await a.waitForSelector("#end:not(.hide)");
await a.click("text=Rejouer"); await a.waitForSelector('.salon .count:has-text("8 joueurs")'); step("retour à la salle d'attente");
if (shots) { await c.goto(`${SITE}/index.html`); await c.locator('[href="motsenlair.html"]').scrollIntoViewIfNeeded(); await sleep(600); await c.screenshot({ path: shots + "/70-accueil.png" }); }
bots.forEach(w => w.close()); await browser.close();
if (bad.size) console.log("À revoir :\n" + [...bad].join("\n"));
assert.deepEqual(errors, []); console.log("TOUT EST OK");
