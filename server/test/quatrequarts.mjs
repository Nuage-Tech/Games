/*
 * Essai complet de Quatre-quarts avec quatre téléphones simulés, d'un salon à la fin de la partie (moins d'une minute).
 * Lance d'abord « npm run dev » dans server/, et le site sur http://localhost:8080. Demande Playwright et Chromium.
 * Usage : node test/quatrequarts.mjs [dossier de captures]
 */
import { createRequire } from "node:module";
import assert from "node:assert/strict";
const { chromium, devices } = createRequire(import.meta.url)("playwright");
const SITE = process.env.SITE || "http://localhost:8080", API = process.env.API || "http://localhost:8787", shots = process.argv[2];
const browser = await chromium.launch(), errors = [], frames = new Map(), bad = new Set();
const step = t => console.log("✓ " + t), sleep = ms => new Promise(r => setTimeout(r, ms)), g = p => frames.get(p.who).at(-1)?.g;
async function phone(name, device) {
  const ctx = await browser.newContext({ ...devices[device], defaultBrowserType: undefined, locale: "fr-FR" });
  await ctx.addInitScript(u => { localStorage.setItem("ng.salon.serveur", JSON.stringify(u)); localStorage.setItem("ng.sound", "false"); }, API);
  const p = await ctx.newPage(); p.who = name; frames.set(name, []); p.setDefaultTimeout(15000);
  p.on("pageerror", e => errors.push(name + " : " + e.message));
  p.on("console", m => m.type() === "error" && !/ERR_INTERNET|WebSocket/.test(m.text()) && errors.push(name + " : " + m.text()));
  p.on("websocket", w => w.on("framereceived", f => { if (f.payload[0] === "{") { const m = JSON.parse(f.payload); if (m.t === "state") frames.get(name).push(m); } }));
  return p;
}
/* Rien ne dépasse, aucun mot ne sort de sa part, aucun texte n'en recouvre un autre */
async function fits(p, where, tall) {
  (await p.evaluate(tall => {
    const out = [], q = s => [...document.querySelectorAll(s)].filter(e => e.offsetWidth), R = e => { const r = document.createRange(); r.selectNodeContents(e); return r.getBoundingClientRect(); };
    if (document.documentElement.scrollWidth > innerWidth) out.push("page trop large");
    if (tall && innerWidth < innerHeight && document.documentElement.scrollHeight > innerHeight + 1) out.push(`défile de ${document.documentElement.scrollHeight - innerHeight} px`);
    q("main>section:not(.hide) button:not(.flag)").forEach(e => { if (e.scrollWidth > e.clientWidth + 1 || e.scrollHeight > e.clientHeight + 1) out.push("texte coupé : " + e.textContent.slice(0, 40)); });
    q("main>section:not(.hide) .part").forEach(e => {
      const box = e.getBoundingClientRect(), t = [...e.querySelectorAll("b,.in>span")].filter(x => x.offsetWidth).map(x => [x.textContent, R(x)]).concat([...e.querySelectorAll(".spin,.cherry,.crumb")].map(x => [x.className.baseVal || "bouton", x.getBoundingClientRect()]));
      t.forEach(([n, r], i) => { if (r.left < box.left + 2 || r.right > box.right - 2 || r.top < box.top || r.bottom > box.bottom) out.push("hors de sa part : " + n);
        t.slice(i + 1).forEach(([m, o]) => { if (Math.min(r.right, o.right) - Math.max(r.left, o.left) > 1 && Math.min(r.bottom, o.bottom) - Math.max(r.top, o.top) > 3) out.push(`${n} touche ${m}`); }); });
    });
    const f = q("main>section:not(.hide) .cake .flag").map(e => e.getBoundingClientRect()); f.forEach((r, i) => f.slice(i + 1).forEach(o => { if (Math.min(r.right, o.right) - Math.max(r.left, o.left) > 1 && Math.min(r.bottom, o.bottom) - Math.max(r.top, o.top) > 1) out.push("deux étiquettes se recouvrent"); }));
    return out;
  }, tall)).forEach(b => bad.add(`${p.who}, ${where} : ${b}`));
}
async function shot(p, f, full) { await sleep(500); if (shots) await p.screenshot({ path: `${shots}/${f}.png`, fullPage: !!full }); await fits(p, f, !full); }

const all = [];
for (const [n, d] of [["Alice", "iPhone SE"], ["Bruno", "Pixel 7"], ["Chloé", "iPhone 13"], ["David", "iPhone 13 landscape"]]) all.push(await phone(n, d));
const [a, b, c, d] = all;
const until = async (f, what) => { for (let i = 0; i < 300 && !all.every(p => g(p) && f(g(p))); i++) await sleep(50); assert.ok(all.every(p => f(g(p))), `${what} attendu, ${g(a).phase} reçu`); await sleep(60); };
await a.goto(`${SITE}/quatrequarts.html`); await shot(a, "01-entree");
await a.click("text=Chacun son téléphone"); await a.fill("#sname", "Alice"); await a.click("text=Créer une partie"); await a.waitForSelector(".qr svg");
const code = (await a.textContent(".salon .code")).trim(); assert.ok(await a.isDisabled(".salon .big-btn"));
for (const p of [b, c, d]) { await p.goto(`${SITE}/quatrequarts.html?salon=${code}`); await p.fill("#sname", p.who); await p.click(".door .big-btn"); await p.waitForSelector(".salon:not(.hide)"); }
await a.waitForSelector(".salon .count:has-text(\"4 joueurs\")"); await shot(a, "02-salle", true); await a.click(".salon >> text=Commencer"); await until(x => x.phase === "write", "écriture"); step(`salon ${code}, quatre joueurs`);

/* Écriture : mot interdit refusé, puis quatre étiquettes chacun */
await shot(c, "10-ecrire"); await shot(a, "10-ecrire-petit", true); await shot(d, "10-ecrire-paysage", true);
await c.fill("#wtext", g(c).parts[0][0].toUpperCase()); await c.click("#wnext"); await c.waitForSelector("#werr:has-text(\"déjà sur ton gâteau\")"); await shot(c, "11-refus"); assert.ok(await c.isDisabled("#wok"));
await c.fill("#wtext", "deux mots"); await c.click("#wnext"); await c.waitForSelector("#werr:has-text(\"Un seul mot\")"); step("mots interdits refusés");
const CLUES = { Alice: ["Croquant", "Étincelant", "Zigzag", "Bouquiniste"], Bruno: ["Brouhaha", "Zen", "Kermesse", "Yéti"], "Chloé": ["Gourmandise", "Zoologie", "Frisquet", "Quotidien"], David: ["Extraordinaires", "Bouillonnement", "Électroménager-là", "Époustouflant"] };
for (const p of all) {
  for (let k = 0; k < 4; k++) { await p.waitForFunction(k => document.querySelectorAll("#wcake .flag:not(.none)").length === k, k); await p.fill("#wtext", CLUES[p.who][k]); if (k === 3 && p === c) await shot(c, "12-ecrire-4"); await p.click("#wnext"); }
  await p.waitForFunction(() => !document.querySelector("#wok").disabled); if (p === c) await shot(c, "13-pret"); await p.click("#wok"); if (p !== d) await p.waitForSelector("#wait:not(.hide)");
  if (p === a) { await a.click("#wedit"); await a.waitForSelector("#write:not(.hide)"); await a.click("#wok"); await a.waitForSelector("#wait:not(.hide)"); }
  if (p === c) { await shot(c, "14-attente", true); await shot(a, "14-attente-petit", true); }
}
await until(x => x.phase === "guess", "premier gâteau"); step("étiquettes écrites");

const side = (w, r, s) => w[(s - r + 4) % 4], tapPart = (p, x) => p.locator(`#guess .part[data-p="${x}"]`).click({ position: { x: 75, y: 22 } });
/** Remet le gâteau en place en touchant l'écran, à deux joueurs en alternance ; skip : places laissées fausses. */
async function solve(skip = []) {
  const no = g(a).no, au = all[g(a).who], sol = g(au).parts, team = all.filter(p => p !== au); let turnBy = 0;
  for (let k = 0; k < 4; k++) {
    const x = g(a).words.findIndex(w => sol[k].every(t => w.includes(t))), p = team[turnBy++ % team.length];
    if (g(p).lock[k]) continue;
    if (g(p).at[k] !== x) { const v = g(p).ver; await tapPart(p, x); await tapPart(p, g(p).at[k]); await until(s => s.ver > v, "échange"); }
    for (let n = 0; n < 4 && (side(g(p).words[x], g(p).rot[x], 0) === sol[k][0]) === skip.includes(k); n++) { const v = g(p).ver; await p.click(`#gcake [data-r="${x}"]`); await until(s => s.ver > v, "rotation"); }
  }
  return { no, au, team };
}
async function taste(team) { const { no, turn } = g(a); for (const p of team) if (g(p).phase === "guess" && g(p).turn === turn && g(p).no === no) { await p.click("#gok"); await sleep(150); } }
for (let k = 0; k < 4; k++) {
  const au = all[g(a).who], team = all.filter(p => p !== au);
  if (k === 0) { for (const p of all) await shot(p, `20-gateau-${p.who}${p === au ? "-auteur" : ""}`); await tapPart(team[0], g(a).at[1]); await shot(team[0], "21-choisie"); await tapPart(team[0], g(a).at[1]); }
  else await Promise.all(all.map(p => fits(p, "gâteau " + k, p !== a)));
  const wrong = [[], [1, 3], [0, 1, 2, 3], []][k]; await solve(wrong);
  if (k === 0) { await team[0].click("#gok"); await shot(team[1], "22-accord"); await shot(au, "23-auteur-juste"); await team[0].click("#gok"); await until(x => !x.ok.some(Boolean), "accord retiré"); }
  await taste(team);
  if (wrong.length) {
    await until(x => x.turn === 2 && x.no === k, "second essai"); for (const p of team) await shot(p, `30-second-${k}-${p.who}`);
    if (k === 1) await solve([3]); else await solve(); await taste(team);
  }
  await until(x => x.phase === "show", "résultat"); await sleep(900); const want = [6, 3, 4, 6][k]; assert.equal(g(a).res.pts, want);
  if (k < 2) for (const p of [a, c, d]) await shot(p, `40-resultat-${k}-${p.who}`, p !== c);
  step(`gâteau ${k + 1} : ${want} points`);
  if (k === 2) { await b.context().setOffline(true); await sleep(300); await b.context().setOffline(false); await b.reload(); await b.waitForSelector("#result:not(.hide)"); step("page rechargée : place retrouvée"); }
  for (const p of all) await p.click("#rok").catch(() => {});
  await until(x => x.phase !== "show", "suite");
}
await until(x => x.phase === "end", "fin"); assert.equal(g(a).pts, 19); await sleep(2300); await c.click("#ebook summary"); await shot(c, "50-fin", true); await shot(a, "50-fin-petit", true); await shot(d, "50-fin-paysage", true); step("fin : 19 sur 24");

for (const [who, list] of frames) for (const x of list) {
  assert.ok(!JSON.stringify(x).includes('"token"')); if (x.g?.phase !== "guess" || x.players[x.g.who].name === who) continue;
  assert.ok(!("good" in x.g) && !("parts" in x.g), who);
}
step("solution jamais envoyée à ceux qui cherchent");
assert.deepEqual(await Promise.all(all.map(p => p.evaluate(() => (JSON.parse(localStorage.getItem("ng.log")) || []).length))), [1, 0, 0, 0]); step("statistiques enregistrées une seule fois");
await a.goto(`${SITE}/statistiques.html`); await a.waitForSelector("text=Quatre-quarts"); await a.goBack(); await a.waitForSelector("#end:not(.hide)");
await a.click("text=Nouvelle partie"); await a.waitForSelector(".salon .count:has-text(\"4 joueurs\")"); step("retour à la salle d'attente");
await browser.close();
if (bad.size) console.log("À revoir :\n" + [...bad].join("\n"));
assert.deepEqual(errors, []); console.log("TOUT EST OK");
