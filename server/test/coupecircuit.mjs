/*
 * Essai complet de Coupe-circuit avec cinq téléphones simulés (et trois joueurs automatiques de plus avec « 8 »), d'un salon à la fin (environ une minute).
 * Lance d'abord « npm run dev » dans server/, et le site sur http://localhost:8080. Demande Playwright et Chromium.
 * Usage : node test/coupecircuit.mjs [dossier de captures] [5 ou 8]
 */
import { createRequire } from "node:module";
import assert from "node:assert/strict";
const { chromium, devices } = createRequire(import.meta.url)("playwright");
const SITE = process.env.SITE || "http://localhost:8080", API = process.env.API || "http://localhost:8787", shots = process.argv[2], N = +process.argv[3] || 5;
const browser = await chromium.launch(), errors = [], frames = new Map(), bad = new Set(), bots = [];
const step = t => console.log("✓ " + t), sleep = ms => new Promise(r => setTimeout(r, ms)), st = p => frames.get(p.who).at(-1), g = p => st(p)?.g;
async function phone(name, device) {
  const ctx = await browser.newContext({ ...devices[device], defaultBrowserType: undefined, locale: "fr-FR" });
  await ctx.addInitScript(u => { localStorage.setItem("ng.salon.serveur", JSON.stringify(u)); localStorage.setItem("ng.sound", "false"); localStorage.setItem("ng.opt.coupecircuit.time", "45"); }, API);
  const p = await ctx.newPage(); p.who = name; frames.set(name, []); p.setDefaultTimeout(15000);
  p.on("pageerror", e => errors.push(name + " : " + e.message));
  p.on("console", m => m.type() === "error" && !/ERR_INTERNET|WebSocket/.test(m.text()) && errors.push(name + " : " + m.text()));
  p.on("websocket", w => w.on("framereceived", f => { if (f.payload[0] === "{") frames.get(name).push(JSON.parse(f.payload)); }));
  return p;
}
/* Rien ne dépasse sur les côtés, aucun bouton ne coupe son texte ; tall : l'écran tient sans défiler */
async function fits(p, where, tall) {
  (await p.evaluate(tall => [...(document.documentElement.scrollWidth > innerWidth ? ["page trop large"] : []),
    ...(tall && document.documentElement.scrollHeight > innerHeight + 1 ? [`défile de ${document.documentElement.scrollHeight - innerHeight} px`] : []),
    ...[...document.querySelectorAll("main>section:not(.hide) *, .sheet:not(.hide) *, .snip:not(.hide) h2")].filter(e => { const r = e.getBoundingClientRect(); return r.width && (r.right > innerWidth + 1 || r.left < -1) && !e.closest("svg"); }).map(e => "dépasse : " + e.textContent.slice(0, 40)),
    ...[...document.querySelectorAll("main>section:not(.hide) button:not(.can), .sheet:not(.hide) button")].filter(e => e.offsetWidth && (e.scrollWidth > e.clientWidth + 1 || e.scrollHeight > e.clientHeight + 1)).map(e => "texte coupé : " + e.textContent.slice(0, 40))], tall)).forEach(b => bad.add(`${p.who}, ${where} : ${b}`));
}
async function shot(p, f, full, wait = 450) { if (shots) { await sleep(wait); await p.screenshot({ path: `${shots}/${f}.png`, fullPage: !!full }); } await fits(p, f, !full); }

/* Joueurs automatiques : honnêtes, ils coupent au hasard */
function bot(name, code) {
  const w = new WebSocket(`${API.replace(/^http/, "ws")}/salons/${code}`, { headers: { Origin: "http://localhost:8080" } }); let key = "";
  w.onopen = () => w.send(JSON.stringify({ t: "hello", name, token: name.replace(/[^A-Z]/gi, "").padEnd(24, "x") }));
  const alive = setInterval(() => w.readyState === 1 ? w.send("ping") : clearInterval(alive), 8000);   /* sans signe de vie, le salon le croirait absent */
  w.onmessage = e => {
    if (e.data === "pong") return;
    const m = JSON.parse(e.data), x = m.g, k = x && [x.phase, x.round, x.cuts].join(); if (!x || key === k) return; key = k; const say = o => w.send(JSON.stringify({ r: x.round, c: x.cuts, ...o }));
    if (x.phase === "role") say({ t: "ready" }); if (x.phase === "look") say({ t: "say", live: x.mine[1], trap: !!x.mine[2] });
    if (x.phase === "cut" && x.who === m.me) { const to = x.boxes.findIndex((b, i) => i !== m.me && b.includes(null)); setTimeout(() => say({ t: "cut", to, k: x.boxes[to].indexOf(null) }), 400); }
  };
  bots.push(w);
}
const all = [];
for (const [n, d] of [["Alice", "iPhone SE"], ["Bruno", "Pixel 7"], ["Chloé", "iPhone 13"], ["Jean-Christophe", "iPhone 13 landscape"], ["Emma", "iPhone 13"]]) all.push(await phone(n, d));
const [a, b, c, d, e] = all;
const until = async (ok, what) => { for (let i = 0; i < 600 && !ok(); i++) await sleep(50); assert.ok(ok(), `${what} attendu ; ${all.map(p => `${p.who} ${g(p)?.phase} ${g(p)?.round}/${g(p)?.cuts} pince ${g(p)?.who} pause ${g(p)?.paused}`).join(", ")}`); };
const phase = (...l) => until(() => all.every(p => l.includes(g(p)?.phase)), l.join(" ou "));
const hold = async (p, id, f) => { await p.locator(id).scrollIntoViewIfNeeded(); const r = await p.locator(id).boundingBox(); await p.mouse.move(r.x + r.width / 2, r.y + r.height / 2); await p.mouse.down(); await p.waitForSelector(id + ".held"); if (f) await f(); await p.mouse.up(); await p.waitForSelector(id + ":not(.held)"); };

await a.goto(`${SITE}/coupecircuit.html`); await shot(a, "01-entree");
await a.fill("#sname", "Alice"); await a.click("text=Créer une partie"); await a.waitForSelector(".qr svg");
const code = (await a.textContent(".salon .code")).trim();
for (const p of all.slice(1)) { await p.goto(`${SITE}/coupecircuit.html?salon=${code}`); await p.fill("#sname", p.who); await p.click(".door .big-btn"); await p.waitForSelector(".salon:not(.hide)"); }
await a.waitForSelector(".salon .count:has-text(\"5 joueurs\")"); ["Farid", "Gaëlle", "Hugo"].slice(0, N - 5).forEach(n => bot(n, code));
await a.waitForSelector(`.salon .count:has-text("${N} joueurs")`); await shot(a, "02-salle", true); await a.click("text=Commencer"); await phase("role"); step(`salon ${code}, ${N} joueurs`);

/* Camp : visible seulement pendant l'appui */
assert.ok(await a.isDisabled("#rready")); await shot(a, "10-camp-petit"); await shot(d, "10-camp-paysage", true);
for (const p of all) { const word = g(p).sab ? "Saboteur" : "Technicien"; assert.ok(!(await p.textContent("#rhold")).includes(word)); await hold(p, "#rhold", async () => { assert.ok((await p.textContent("#rhold")).includes(word)); if (p === c) await shot(c, "11-camp"); }); assert.ok(!(await p.textContent("#rhold")).includes(word)); await p.click("#rready"); }
await phase("look"); step("camps lus");

/** Tout le monde regarde ses câbles et annonce ; Bruno ment d'un câble. */
async function announce(r) {
  for (const p of all) {
    const [, live, trap] = g(p).mine, v = p === b && live + trap < g(p).hand && live < g(p).n - g(p).live ? live + 1 : live;
    if (!r && p === a) { assert.ok(await a.isDisabled("#lgo")); await shot(a, "20-annonce-petit"); }
    await hold(p, "#lhold", async () => { if (!r && p === c) await shot(c, "21-cables"); if (!r && p === d) await shot(d, "21-cables-paysage"); });
    for (let k = 0; k < v; k++) await p.click("#more"); if (trap) await p.click("#ltrap");
    if (!r && p === c) await shot(c, "22-annonce"); if (!r && p === d) await shot(d, "22-annonce-paysage");
    await p.click("#lgo"); if (!r && p === a) { await a.waitForSelector("#lnote:has-text(\"On attend les autres\")"); await shot(a, "23-attente"); }
  }
  await phase("cut", "show"); step(`tour ${r + 1} : annonces`);
}
/* Le réseau d'essai connaît les câbles de chacun par leur propre téléphone : on évite le piège pour jouer longtemps */
let seen = { dead: 0, live: 0 }, looked = false, off = false, round = -1;
while (true) {
  await until(() => ["look", "cut", "end"].includes(g(a).phase) && all.every(p => g(p).phase === g(a).phase), "la suite"); const x = g(a);
  if (x.phase === "end") break;
  if (x.phase === "look") { round = x.round; await announce(round); continue; }
  const p = all.find(q => st(q).me === x.who); if (!p) { await until(() => g(a).cuts !== x.cuts, "coupe automatique"); continue; }
  if (!looked) {
    looked = true; for (const [q, f] of [[a, "30-pupitre-petit"], [c, "30-pupitre"], [d, "30-pupitre-paysage"]]) await shot(q, f, N > 5 || q === d);
    const q = all.find(z => z !== p); await q.click("#cmine"); await hold(q, "#ohold"); await q.click("#oclose");
    await q.click("#desk [data-i]:not(.me)"); assert.ok(await q.isHidden("#bcut")); await q.click("#bclose");
  }
  const safe = st(p).players.map((_, i) => i).filter(i => i !== x.who && x.boxes[i].includes(null) && !all.some(q => st(q).me === i && g(q).mine[2]));
  const trap = N > 5 && x.round ? all.filter(q => g(q).mine[2] && q !== p).map(q => st(q).me) : [];   /* à huit, on coupe chez qui a le piège dès le deuxième tour, pour finir plus vite */
  const rich = trap.length ? trap : safe.filter(i => all.some(q => st(q).me === i && g(q).mine[1])), to = (rich.length ? rich : safe)[Math.random() * (rich.length || safe.length) | 0], k = x.boxes[to].indexOf(null);
  await p.click(`#desk [data-i="${to}"]`); if (!off) assert.ok(await p.isDisabled("#bcut")); await p.click(`#bwires [data-k="${k}"]`); await p.waitForSelector("#bcut:not(:disabled)");
  if (!off) { await shot(p, "31-viser-" + p.who, true); const q = all.find(z => z !== p); await q.waitForSelector("#desk .aimed"); await shot(q, "32-vise-" + q.who, true); }
  await p.click("#bcut"); await phase("show"); const v = g(a).last.v;
  if (!off) { await a.waitForTimeout(500); await shot(a, "33-pince", false, 0); }
  const f = ["dead", "live", "trap"][v]; await a.waitForSelector("#snip." + f); if (!seen[f]) { seen[f] = 1; await shot(c, "34-" + f); await shot(d, "34-" + f + "-paysage"); }
  if (!off) {
    off = true; await b.context().setOffline(true); await sleep(1500); await b.context().setOffline(false); await b.waitForSelector(".sbar.hide", { state: "attached" }); await b.reload();
    await b.waitForFunction(() => document.querySelector("main>section:not(.hide)")?.id !== "setup"); step("coupure, page rechargée : place retrouvée");
  }
  if (x.cuts === 2 && x.round < 2) { await until(() => g(c).phase !== "show", "suite"); if (g(c).phase === "cut") { await c.click("#cut .book"); await shot(c, "40-journal-" + x.round, true); await c.click("#kclose"); } }
}
await sleep(2300); await shot(a, "50-fin-petit", true); await shot(c, "50-fin", true); await shot(d, "50-fin-paysage", true); step(`fin : ${g(a).result}, tour ${g(a).round + 1}, ${g(a).live} actifs sur ${N}`);
assert.equal((await a.textContent("#etitle")).replace(/\u00a0/g, " "), { stop: "Les techniciens gagnent !", temps: "Les saboteurs gagnent !", piege: "Les saboteurs gagnent !" }[g(a).result]);

for (const [who, list] of frames) for (const x of list) { assert.ok(!JSON.stringify(x).includes('"token"')); if (x.g && x.g.phase !== "end") for (const k of ["roles", "deal", "pile", "st", "trap"]) assert.ok(!(k in x.g), `${who} : ${k}`); if (x.g?.phase === "look") assert.ok(!("claim" in x.g), who); }
step("aucun secret reçu avant l'heure");
assert.deepEqual(await Promise.all(all.map(p => p.evaluate(() => (JSON.parse(localStorage.getItem("ng.log")) || []).length))), [1, 0, 0, 0, 0]); step("statistiques enregistrées une seule fois");
await a.goto(`${SITE}/statistiques.html`); await a.waitForSelector("text=Coupe-circuit"); await a.goBack(); await a.waitForSelector("#end:not(.hide)");
await a.click("text=Rejouer"); await a.waitForSelector(`.salon .count:has-text("${N} joueurs")`); step("retour à la salle d'attente");
bots.forEach(w => w.close()); await browser.close();
if (bad.size) console.log("À revoir :\n" + [...bad].join("\n"));
assert.deepEqual(errors, []); console.log("TOUT EST OK");
