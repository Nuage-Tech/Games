/*
 * Essai complet de La Guerre des toits avec six téléphones simulés, d'un salon à la fin de la partie.
 * Lance d'abord « npm run dev » dans server/, et le site sur http://localhost:8080. Demande Playwright et Chromium.
 * Usage : node test/nuages.mjs [dossier de captures] [nombre de joueurs, 3 à 6]
 */
import { createRequire } from "node:module";
import assert from "node:assert/strict";
import { think } from "./nuages.sim.mjs";
const { chromium, devices } = createRequire(import.meta.url)("playwright");
const SITE = process.env.SITE || "http://localhost:8080", API = process.env.API || "http://localhost:8787", shots = process.argv[2], COUNT = +(process.argv[3] || 6);
const browser = await chromium.launch(), errors = [], frames = new Map(), bad = new Set();
const step = t => console.log("✓ " + t), sleep = ms => new Promise(r => setTimeout(r, ms)), st = p => frames.get(p.who).at(-1), g = p => st(p)?.g;
async function phone(name, device) {
  const ctx = await browser.newContext({ ...devices[device], defaultBrowserType: undefined, locale: "fr-FR" });
  await ctx.addInitScript(u => { localStorage.setItem("ng.salon.serveur", JSON.stringify(u)); localStorage.setItem("ng.sound", "false"); localStorage.setItem("ng.opt.nuages.turns", 6); }, API);
  const p = await ctx.newPage(); p.who = name; frames.set(name, []); p.setDefaultTimeout(15000);
  p.on("pageerror", e => errors.push(name + " : " + e.message));
  p.on("console", m => m.type() === "error" && !/ERR_INTERNET|WebSocket/.test(m.text()) && errors.push(name + " : " + m.text()));
  p.on("websocket", w => w.on("framereceived", f => { if (f.payload[0] === "{") frames.get(name).push(JSON.parse(f.payload)); }));
  return p;
}
/* Rien ne dépasse, aucun bouton ne coupe son texte, la carte et le pupitre tiennent à l'écran, un nuage reste assez grand pour le doigt */
async function fits(p, where) {
  (await p.evaluate(() => {
    const out = [], vis = "main>section:not(.hide), .sheet:not(.hide)", all = q => [...document.querySelectorAll(vis)].flatMap(x => [...x.querySelectorAll(q)]).filter(e => !e.closest("svg") && e.offsetWidth);
    if (document.documentElement.scrollWidth > innerWidth) out.push("page trop large");
    all("*").forEach(e => { const r = e.getBoundingClientRect(); if (r.right > innerWidth + 1 || r.left < -1) out.push("dépasse : " + e.textContent.slice(0, 40)); });
    all("button").forEach(e => { if (e.scrollWidth > e.clientWidth + 1 || e.scrollHeight > e.clientHeight + 1) out.push("texte coupé : " + e.textContent.slice(0, 40)); });
    if (!document.querySelector("#play").classList.contains("hide")) {
      if (document.documentElement.scrollHeight > innerHeight + 1) out.push(`la carte ne tient pas : ${document.documentElement.scrollHeight} pour ${innerHeight}`);
      const c = document.querySelector("#sky .cell rect").getBoundingClientRect(); if (c.width < 40 || c.height < 35) out.push(`nuage trop petit : ${c.width | 0} × ${c.height | 0}`);
      const s = document.querySelector("#say"); if (s.scrollHeight > s.clientHeight + 2 && !s.querySelector("ul,.list")) out.push("consigne coupée : " + s.textContent.slice(0, 60));
    }
    return out;
  })).forEach(b => bad.add(`${p.who}, ${where} : ${b}`));
}
async function shot(p, f, full) { await fits(p, f); if (shots) { await sleep(350); await p.screenshot({ path: `${shots}/${f}.png`, fullPage: !!full }); } }

const all = [];
for (const [n, d] of [["Alice", "iPhone SE"], ["Bruno", "Pixel 7"], ["Chloé", "iPhone 13"], ["David", "iPhone 13 landscape"], ["Emma", "iPhone 13"], ["Maximilien-Jean", "iPhone SE"]].slice(0, COUNT)) all.push(await phone(n, d));
const [a, b, c] = all, d = all[3] || c, phase = async (...x) => { for (let i = 0; i < 300 && !all.every(p => x.includes(g(p)?.phase)); i++) await sleep(50); assert.ok(all.every(p => x.includes(g(p).phase)), `${x} attendu, ${g(a).phase} reçu`); return g(a).phase; };
const cell = (p, x) => p.click(`#sky [data-c="${x}"] rect`, { force: true }), key = (p, k) => p.click(`#keys [data-k=${k}]`), me = p => st(p).me;
await a.goto(`${SITE}/nuages.html`); await shot(a, "01-entree");
await a.click("text=Chacun son téléphone"); await a.fill("#sname", "Alice"); await a.click("text=Créer une partie"); await a.waitForSelector(".qr svg");
const code = (await a.textContent(".salon .code")).trim(); assert.ok(await a.isDisabled(".salon .big-btn"));
await Promise.all(all.slice(1).map(async p => { await p.goto(`${SITE}/nuages.html?salon=${code}`); await p.fill("#sname", p.who); await p.click(".door .big-btn"); }));
await a.waitForSelector(`.salon .count:has-text("${COUNT} joueurs")`); await shot(a, "02-salle"); await a.click(".salon >> text=Commencer"); await phase("brief"); step(`salon ${code}, ${COUNT} téléphones`);
await shot(a, "03-consignes", true); await shot(d, "03-consignes-paysage", true); await Promise.all(all.map(p => p.click("#bready"))); await phase("talk");

/* messages secrets */
await shot(a, "10-negociation"); await shot(d, "10-negociation-paysage"); await key(a, "mail"); await a.click(`#mtabs [data-i="${me(b)}"]`); await a.click("#mquick button >> nth=0"); await a.click("#mform [type=submit]"); await a.waitForSelector("#mlist .out");
await b.waitForSelector("#keys .dot"); await shot(b, "11-message-recu"); await key(b, "mail"); await b.waitForSelector("#mlist p:not(.none)"); await b.fill("#mtext", "D’accord, mais tu me laisses la sardine du nord <b>!</b>"); await b.press("#mtext", "Enter"); await b.waitForSelector("#mlist .out"); await shot(b, "12-messages"); await a.waitForSelector("#mlist p:not(.out)"); await shot(a, "12-messages-se"); await shot(d, "12-paysage");
assert.ok(!JSON.stringify(frames.get(c.who)).includes("sardine du nord")); await a.click("#mclose"); await b.click("#mclose"); step("messages secrets, lus par les deux seuls concernés");

let k = 0, ph = "talk", moved = 0;
while (ph !== "end" && k++ < 6) {
  const pub = g(a), n = all.length, state = { n, fleet: pub.fleet, own: pub.own, storm: pub.storm };
  /* chaque joueur touche la carte pour donner ses ordres */
  await Promise.all(all.map(async p => {
    const o = think(state, me(p), 60);
    for (const [from, x] of Object.entries(o)) {
      await cell(p, from); if (p === a && x === Object.values(o)[0]) await shot(p, `2${k}-flotte-choisie`);
      if (x.k === "h") { await key(p, "hold"); continue; }
      await cell(p, x.to);
      if (pub.fleet[x.to] >= 0) { if (p === a || p === d) await shot(p, `2${k}-attaquer-ou-soutenir-${p.who}`); await key(p, x.k === "m" ? "go" : "help"); }
    }
    for (let i = 0; i < 60 && Object.keys(g(p).plan).length < Object.keys(o).length; i++) await sleep(50);
    assert.deepEqual(g(p).plan, o, `${p.who} : ordres reçus`); moved += Object.keys(o).length;
  }));
  await shot(c, `3${k}-ordres`); if (k === 1) await shot(d, "31-ordres-paysage");
  for (const p of all) assert.ok(Object.keys(g(p).plan).every(x => pub.fleet[x] === me(p)));
  if (k === 2) { await c.context().setOffline(true); await c.waitForSelector("text=Connexion perdue", { timeout: 30000 }); await c.context().setOffline(false); await c.waitForSelector(".sbar.hide", { state: "attached" }); await sleep(300); assert.ok(Object.keys(g(c).plan).length); step("coupure, puis retour avec ses ordres"); }
  await Promise.all(all.map(p => key(p, "ready"))); await phase("orders"); await key(b, "ready"); await b.waitForSelector("#keys [data-k=undo]"); if (k === 1) await shot(b, "40-attente"); await key(b, "undo"); await b.waitForSelector("#keys [data-k=ready]");
  if (k === 1) await shot(a, "41-ordres-secrets");
  await Promise.all(all.map(p => key(p, "ready"))); await phase("reveal"); await sleep(2600); await shot(a, `5${k}-revelation`); if (k < 3) await shot(d, `5${k}-revelation-paysage`); await sleep(1500); if (shots) await b.screenshot({ path: `${shots}/5${k}-mouvement.png` });
  await a.waitForSelector("#say li"); await d.waitForSelector("#say li"); await shot(a, `6${k}-recit`); await shot(c, `6${k}-recit-c`); if (k < 3) await shot(d, `6${k}-recit-paysage`);
  await Promise.all(all.map(async p => { await p.waitForSelector("#say li"); await key(p, "ready"); }));
  ph = await phase("talk", "build", "end"); if (ph === "build") {
    const who = all.filter(p => g(p).need[me(p)]); await shot(who[0], `7${k}-renforts`); if (all.find(p => !who.includes(p))) await shot(all.find(p => !who.includes(p)), `7${k}-attente`);
    await Promise.all(who.map(async p => { const x = g(p), nb = x.need[me(p)]; for (const y of x.at.slice(0, nb)) await cell(p, y); await key(p, "place"); }));
    await phase("talk"); step(`renforts après le tour ${k}`);
  }
  step(`tour ${k}, ${moved} ordres donnés au doigt`);
}
assert.equal(ph, "end"); await sleep(2300); await shot(a, "80-fin", true); await shot(d, "80-fin-paysage", true); step(`fin : ${g(a).result}, gagnant ${g(a).winners.map(i => all[i].who)}`);
for (const [, list] of frames) for (const x of list) { assert.ok(!JSON.stringify(x).includes("token")); if (x.g) { assert.equal("rep" in x.g, x.g.phase === "reveal" || x.g.phase === "end"); (x.g.letters || []).forEach(l => assert.ok(l.a === x.me || l.b === x.me)); } }
step("aucun ordre ni message des autres reçu trop tôt");
assert.deepEqual(await Promise.all(all.map(p => p.evaluate(() => (JSON.parse(localStorage.getItem("ng.log")) || []).length))), all.map((_, i) => i ? 0 : 1)); step("statistiques enregistrées une seule fois");
await a.goto(`${SITE}/statistiques.html`); await a.waitForSelector("text=La Guerre des toits"); await a.goBack(); await a.waitForSelector("#end:not(.hide)");
await a.click("text=Nouvelle partie"); await a.waitForSelector(`.salon .count:has-text("${COUNT} joueurs")`); step("retour à la salle d'attente");
await browser.close();
if (bad.size) console.log("À revoir :\n" + [...bad].join("\n"));
assert.deepEqual(errors, []); console.log("TOUT EST OK");
