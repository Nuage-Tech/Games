/*
 * Essai complet de Bal masqué avec des téléphones simulés, d'un salon à la fin de la partie. Chaque geste passe par l'écran.
 * Lance d'abord « npm run dev » dans server/, et le site sur http://localhost:8080. Demande Playwright et Chromium.
 * Usage : node test/bal.mjs [dossier de captures] [nombre de joueurs, 4 à 8]
 */
import { createRequire } from "node:module";
import assert from "node:assert/strict";
import { think, aside } from "./bal.sim.mjs";
const { chromium, devices } = createRequire(import.meta.url)("playwright");
const SITE = process.env.SITE || "http://localhost:8080", API = process.env.API || "http://localhost:8787", shots = process.argv[2], COUNT = +(process.argv[3] || 6);
const browser = await chromium.launch(), errors = [], frames = new Map(), bad = new Set(), seenShots = new Set();
const step = t => console.log("✓ " + t), sleep = ms => new Promise(r => setTimeout(r, ms)), st = p => frames.get(p.who).at(-1), g = p => st(p)?.g;
async function phone(name, device) {
  const ctx = await browser.newContext({ ...devices[device], defaultBrowserType: undefined, locale: "fr-FR" });
  await ctx.addInitScript(([u, d]) => { localStorage.setItem("ng.salon.serveur", JSON.stringify(u)); localStorage.setItem("ng.sound", "false"); localStorage.setItem("ng.opt.bal.night", 4); localStorage.setItem("ng.opt.bal.dawn", d); }, [API, process.env.AUBE || 3]);
  const p = await ctx.newPage(); p.who = name; frames.set(name, []); p.setDefaultTimeout(12000);
  p.on("pageerror", e => errors.push(name + " : " + e.message));
  p.on("console", m => m.type() === "error" && !/ERR_INTERNET|WebSocket/.test(m.text()) && errors.push(name + " : " + m.text()));
  p.on("websocket", w => w.on("framereceived", f => { if (f.payload[0] === "{") frames.get(name).push(JSON.parse(f.payload)); }));
  return p;
}
/* Rien ne dépasse, aucun bouton ne coupe son texte, le palais et le pupitre tiennent à l'écran */
async function fits(p, where) {
  (await p.evaluate(() => {
    const out = [], vis = "main>section:not(.hide), .sheet:not(.hide), .stage:not(.hide)", all = q => [...document.querySelectorAll(vis)].flatMap(x => [...x.querySelectorAll(q)]).filter(e => !e.closest("svg") && e.offsetWidth);
    if (document.documentElement.scrollWidth > innerWidth) out.push("page trop large");
    all("*").forEach(e => { const r = e.getBoundingClientRect(); if (r.right > innerWidth + 1 || r.left < -1) out.push("dépasse : " + e.className + e.textContent.slice(0, 40)); });
    all("button").forEach(e => { if (e.classList.contains("room")) { const c = e.querySelector(".crowd"), r = e.getBoundingClientRect(); if (c.getBoundingClientRect().top < r.top - 6) out.push("invités coupés : " + e.ariaLabel); } else if (e.classList.contains("guest")) { const v = e.querySelector(".v span:not(.it)"); if (v && v.getBoundingClientRect().right > e.getBoundingClientRect().right) out.push("fêlures coupées : " + e.textContent); } else if (e.scrollWidth > e.clientWidth + 1 || e.scrollHeight > e.clientHeight + 1) out.push("texte coupé : " + e.className + e.textContent.slice(0, 40)); });
    if (!document.querySelector("#play").classList.contains("hide")) {
      if (document.documentElement.scrollHeight > innerHeight + 1) out.push(`le palais ne tient pas : ${document.documentElement.scrollHeight} pour ${innerHeight}`);
      const c = document.querySelector(".room").getBoundingClientRect(); if (c.height < 44) out.push(`salle trop basse : ${c.height | 0}`);
      const s = document.querySelector("#say"); if (document.querySelector("#keys button") && s.scrollHeight > s.clientHeight + 14) out.push(`consigne coupée (${s.scrollHeight} pour ${s.clientHeight}) : ` + s.textContent.slice(0, 60));
    }
    document.querySelectorAll(".stage:not(.hide)").forEach(x => { if (x.scrollHeight > x.clientHeight + 1) out.push("annonce trop haute : " + x.textContent.slice(0, 40)); });
    return out;
  })).forEach(b => bad.add(`${p.who}, ${where} : ${b}`));
}
/** Une capture par situation et par téléphone. */
async function shot(p, f, full, still) { const key = p.who + f; if (seenShots.has(key)) return; seenShots.add(key); await fits(p, f); if (shots) { if (!still) await sleep(300); await p.screenshot({ path: `${shots}/${f}-${p.who}.png`, fullPage: !!full }); } }

const all = [];
for (const [n, d] of [["Alice", "iPhone SE"], ["Bruno", "iPhone 13"], ["Chloé", "iPhone 13 landscape"], ["David", "Pixel 7"], ["Emma", "iPhone 13"], ["Maximilien-Jean", "iPhone SE"], ["Gaël", "Pixel 7"], ["Hugo", "iPhone 13"]].slice(0, COUNT)) all.push(await phone(n, d));
const [a, b, c] = all;
await a.goto(`${SITE}/bal.html`); await shot(a, "01-entree");
await a.fill("#sname", "Alice"); await a.click("text=Créer une partie"); await a.waitForSelector(".qr svg");
const code = (await a.textContent(".salon .code")).trim();
await Promise.all(all.slice(1).map(async p => { await p.goto(`${SITE}/bal.html?salon=${code}`); await p.fill("#sname", p.who); await p.click(".door .big-btn"); }));
await a.waitForSelector(`.salon .count:has-text("${COUNT} joueurs")`); await shot(a, "02-salle"); await a.click(".salon .big-btn");
for (const p of all) await p.waitForSelector("#brief:not(.hide)"); step(`salon ${code}, ${COUNT} téléphones`);
await shot(a, "03-invitation", true); assert.ok(await a.isDisabled("#ready")); assert.ok(!(await a.textContent("#brief")).includes("Ton but"));
await Promise.all(all.map(p => p.click("#flip"))); await sleep(350); for (const p of [a, b, c]) await shot(p, "04-identite", true);
await Promise.all(all.map(p => p.click("#ready")));

const hush = async p => { for (let k = 0; k < 6 && await p.isVisible("#show"); k++) { await p.click("#show", { force: true }); await sleep(60); } };
const guest = (p, i) => p.click(`#guests [data-i="${i}"]`), key = (p, k) => p.click(`#keys [data-k=${k}]`);
const unmask = async p => { await p.waitForSelector("#sheet[data-k=reveal]:not(.hide)"); await shot(p, "41-confirmer"); await p.click("#skeys [data-k=open]"); };
/** Joue à l'écran le geste choisi par le joueur simulé. */
async function gesture(p, o) {
  const v = g(p), room = v.rooms[v.pos[v.turn]];
  if (o.t === "read") { await p.waitForSelector("#sheet:not(.hide) .letter"); await shot(p, "20-billet"); return p.click(v.mail.lie ? (o.v ? "#skeys [data-k=yes]" : "#skeys [data-k=no]") : "#skeys [data-k=read]"); }
  if (o.t === "gest") { await shot(p, "30-duel"); return p.click(`#duel [data-n="${o.v}"]`); }
  await hush(p);
  if (o.t === "open") { await p.click("#mine"); await shot(p, "40-ma-carte"); await p.click("#sbody [data-k=tout]"); assert.equal(await p.locator(".ng-role").count(), 13); await shot(p, "41-tout-ce-qui-existe"); await p.click(".ng-close"); await p.click("#skeys [data-k=reveal]"); return unmask(p); }
  if (o.t === "power") { await p.click("#mine"); await p.click("#skeys [data-k=use]"); if (o.b === undefined) return; await shot(p, "42-pouvoir"); await guest(p, o.b); return key(p, "power"); }
  if (o.t === "go") { await shot(p, "10-salles"); await p.click(`#house [data-r="${o.room}"]`); await shot(p, "11-salle-choisie"); return key(p, "go"); }
  if (o.t === "take") { await shot(p, "12-objets"); return p.click(`#sbody [data-take="${o.k}"]`); }
  if (o.t === "aim") {
    if (room === "miroirs") { await shot(p, "13-derober"); return p.click(`#sbody [data-b="${o.b}"][data-item="${o.item}"]`); }
    if (room === "boudoir") { await shot(p, "14-billets"); await p.click(`#sbody [data-card="${o.card}"]`); }
    await guest(p, o.b); await shot(p, `15-viser-${room}`); return key(p, "aim");
  }
  if (o.t === "duel") { await shot(p, "16-duel-ou-pas"); await guest(p, o.b); await shot(p, "17-duel-choisi"); return key(p, "duel"); }
  if (o.t === "throw") { await guest(p, o.b); await shot(p, "18-loge"); return key(p, o.v > 0 ? "rose" : "citron"); }
  if (o.t === "pass") { const x = p.locator("#sheet:not(.hide) #skeys [data-k=pass]"); return await x.count() ? x.click() : key(p, "pass"); }
}
const off = { duel: 0, tour: 0 }; let n = 0, cut = false, notes = false; const t0 = Date.now(), phases = new Set();
while (Date.now() - t0 < 420_000) {
  const v = g(a); phases.add(v.phase); if (v.phase === "end") break;
  /* un spectateur regarde pendant que les autres jouent */
  if (v.phase === "clash") for (const p of [b, c]) if (![v.clash.a, v.clash.b].includes(st(p).me)) await shot(p, "31-duel-spectateur");
  if (v.phase === "hit") for (const p of [a, b, c]) if (g(p).phase === "hit") await shot(p, "32-resultat", false, true);
  if (v.phase === "rest") { for (const p of all) if (await p.isVisible("#show")) await shot(p, "50-annonce-" + (await p.textContent("#show h2")).split(" ").slice(-1)[0].replace(/\W/g, "")); for (const p of [a, c]) if (!(await p.isVisible("#show"))) await shot(p, "19-fin-de-tour"); }
  if (v.round === 2 && !notes && v.phase === "move") { notes = true; const p = all.find(x => st(x).me !== v.turn && x !== c), i = v.seen.findIndex((x, k) => !x && k !== st(p).me); await hush(p); await guest(p, i); await p.click("#sbody [data-mark=C]"); await shot(p, "60-fiche"); await p.click("#skeys [data-k=close]"); await p.waitForSelector(`#guests [data-i="${i}"] .crest`); step("carnet de soupçons"); }
  if (v.round === 2 && !cut && notes) { cut = true; const p = all.find(x => st(x).me !== v.turn && x !== a), me = g(p).char; await p.reload(); await p.waitForSelector("#play:not(.hide)"); assert.equal(g(p).char, me); step("page rechargée, puis retour avec son identité"); }
  /* tomber le masque pendant le tour d'un autre, ou en plein duel */
  for (const p of all) {
    const x = g(p), i = st(p).me; if (x.phase !== v.phase || !["move", "act", "duel", "loge", "clash"].includes(x.phase) || x.wait.includes(i)) continue;
    if (!(x.phase === "clash" ? x.canOpen && x.round > 1 && !off.duel : aside(x, i))) continue;
    await hush(p); if (await p.isVisible("#sheet")) continue;
    try { await p.click(x.phase === "clash" ? "#duel [data-k=reveal]" : "#reveal", { timeout: 1500 }); await unmask(p); } catch (e) { if (g(p).step === x.step && g(p).phase !== "end") throw e; continue; }
    for (let k = 0; k < 40 && g(p).canOpen; k++) await sleep(50); assert.ok(!g(p).canOpen); off[x.phase === "clash" ? "duel" : "tour"]++;
  }
  let acted = false;
  for (const i of v.wait) {
    const p = all.find(x => st(x).me === i), x = g(p); if (x.step !== v.step) continue;
    const key = x.step + ":" + i; if (p.did === key) continue; p.did = key; acted = true; n++;
    try { await gesture(p, think(x, i)); } catch (e) { if (g(p).step === x.step) { if (shots) await p.screenshot({ path: `${shots}/99-bloque.png` }); throw e; } }
  }
  await sleep(acted ? 40 : 120);
}
assert.equal(g(a).phase, "end", `partie non finie : ${g(a).phase}, tour ${g(a).round}`);
await sleep(2300); for (const p of [a, b, c]) await shot(p, "80-fin", true);
step(`${n} gestes à l'écran en ${Math.round((Date.now() - t0) / 1000)} s, tour ${g(a).round}, fin « ${g(a).over} », gagnants : ${g(a).winners.map(i => st(a).players[i].name).join(", ") || "personne"}`);
for (const [who, list] of frames) for (const x of list) {
  assert.ok(!JSON.stringify(x).includes("token")); if (!x.g || x.g.phase === "end") continue;
  if (x.g.phase === "clash") { if (x.g.clash.a !== x.me) assert.equal(x.g.clash.x, 0); if (x.g.clash.b !== x.me) assert.equal(x.g.clash.y, 0); }
  if (x.g.mail && ![x.g.mail.a, x.g.mail.b].includes(x.me)) assert.equal(x.g.mail.card, undefined, who);
}
step(`masques tombés hors de son tour : ${off.tour}, en plein duel : ${off.duel}`);
step("aucun geste ni billet des autres reçu trop tôt");
assert.deepEqual(await Promise.all(all.map(p => p.evaluate(() => (JSON.parse(localStorage.getItem("ng.log")) || []).length))), all.map((_, i) => i ? 0 : 1)); step("statistiques enregistrées une seule fois");
await a.goto(`${SITE}/statistiques.html`); await a.waitForSelector("text=Bal masqué"); await a.goBack(); await a.waitForSelector("#end:not(.hide)");
await a.click("text=Nouvelle partie"); await a.waitForSelector(`.salon .count:has-text("${COUNT} joueurs")`); step("retour à la salle d'attente");
await browser.close();
if (bad.size) console.log("À revoir :\n" + [...bad].join("\n"));
assert.deepEqual(errors, []); console.log("TOUT EST OK");
