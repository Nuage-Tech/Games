/*
 * Essai complet de Pare-feu avec cinq téléphones simulés (et trois joueurs automatiques de plus avec « 8 »), d'un salon à la fin (environ deux minutes).
 * Lance d'abord « npm run dev » dans server/, et le site sur http://localhost:8080. Demande Playwright et Chromium.
 * Usage : node test/coupecircuit.mjs [dossier de captures] [5 ou 8] [virus : tout le monde vote pour les virus, les taupes gagnent]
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
    ...[...document.querySelectorAll("main>section:not(.hide) *, .sheet:not(.hide) *, .crack:not(.hide) *")].filter(e => { const r = e.getBoundingClientRect(); return r.width && (r.right > innerWidth + 1 || r.left < -1) && !e.closest("svg"); }).map(e => "dépasse : " + e.textContent.slice(0, 40)),
    ...[...document.querySelectorAll("main>section:not(.hide) button:not([data-k]), .sheet:not(.hide) button")].filter(e => e.offsetWidth && (e.scrollWidth > e.clientWidth + 1 || e.scrollHeight > e.clientHeight + 1)).map(e => "texte coupé : " + e.textContent.slice(0, 40))], tall)).forEach(b => bad.add(`${p.who}, ${where} : ${b}`));
}
async function shot(p, f, full, wait = 450) { if (shots) { await sleep(wait); await p.screenshot({ path: `${shots}/${f}.png`, fullPage: !!full }); } await fits(p, f, !full); }

/* Joueurs automatiques : rapports honnêtes, vote sur un fichier annoncé comme fragment */
const choose = x => { const l = x.files.flatMap((q, to) => q.flatMap((f, k) => f.open ? [] : [{ to, k, w: f.notes.reduce((n, y) => n + (process.argv[4] ? [-1, -4, 3] : [-1, 3, -4])[y.v], 0) }])).sort((a, b) => b.w - a.w)[0]; return { to: l.to, k: l.k }; };
const target = (x, me) => { const l = x.files.flatMap((q, to) => to === me ? [] : q.flatMap((f, k) => f.open ? [] : [{ to, k, w: f.notes.length + Math.random() }])).sort((a, b) => a.w - b.w)[0]; return { to: l.to, k: l.k }; };
function bot(name, code) {
  const w = new WebSocket(`${API.replace(/^http/, "ws")}/salons/${code}`, { headers: { Origin: "http://localhost:8080" } }); let key = "";
  w.onopen = () => w.send(JSON.stringify({ t: "hello", name, token: name.replace(/[^A-Z]/gi, "").padEnd(24, "x") }));
  const alive = setInterval(() => w.readyState === 1 ? w.send("ping") : clearInterval(alive), 8000);   /* sans signe de vie, le salon le croirait absent */
  w.onmessage = e => {
    if (e.data === "pong") return;
    const m = JSON.parse(e.data), x = m.g, k = x && [x.phase, x.cycle, !!x.scan].join(); if (!x || key === k) return; key = k; const say = o => w.send(JSON.stringify({ c: x.cycle, ...o }));
    if (x.phase === "role") say({ t: "ready" }); if (x.phase === "scan") say(x.scan ? { t: "say", v: x.scan.v } : { t: "scan", ...target(x, m.me) }); if (x.phase === "vote") say({ t: "vote", ...choose(x) });
  };
  bots.push(w);
}
const all = [];
for (const [n, d] of [["Alice", "iPhone SE"], ["Bruno", "Pixel 7"], ["Chloé", "iPhone 13"], ["Jean-Christophe", "iPhone 13 landscape"], ["Emma", "iPhone 13"]]) all.push(await phone(n, d));
const [a, b, c, d, e] = all;
const until = async (ok, what) => { for (let i = 0; i < 600 && !ok(); i++) await sleep(50); assert.ok(ok(), `${what} attendu ; ${all.map(p => `${p.who} ${g(p)?.phase} ${g(p)?.cycle} fait ${g(p)?.done} pause ${g(p)?.paused}`).join(", ")}`); };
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
for (const p of all) { const word = g(p).mole ? "Taupe" : "Hacker", read = async () => (await p.textContent("#rhold")).includes(word); assert.ok(!await read()); await hold(p, "#rhold", async () => { assert.ok(await read()); if (p === c || g(p).mole) await shot(p, "11-camp-" + word); }); assert.ok(!await read()); await p.click("#rready"); }
await phase("scan"); step("camps lus");

const file = x => `#desk [data-i="${x.to}"][data-k="${x.k}"]`, seen = {}, trio = async (f, full) => { for (const [q, n] of [[a, "petit"], [c, ""], [d, "paysage"]]) await shot(q, `${f}-${n}`, full || q === d); };
let off = false, tainted = null;
while (true) {
  await until(() => ["scan", "end"].includes(g(a).phase) && all.every(p => g(p).phase === g(a).phase), "la suite"); const x = g(a), first = x.cycle === 0;
  if (x.phase === "end") break;
  if (first || x.cycle === 3) await trio("20-reseau-" + x.cycle, N > 5);
  for (const p of all) {
    if (first && p === a) { await p.click(`#desk [data-i="${st(p).me}"]`); assert.ok(await p.isHidden("#fgo")); await p.click("#fclose"); }
    const t = target(g(p), st(p).me); await p.click(file(t)); if (first && p === c) await shot(c, "21-fichier"); await p.click("#fgo"); await p.waitForSelector("#rep:not(.hide)");
    if (first && p === a) { assert.ok(await a.isDisabled("#pgo")); assert.ok(await a.isDisabled("#pkind button")); }
    const v = g(p).scan.v; await hold(p, "#phold", async () => { if (first && [a, c, d].includes(p)) await shot(p, "22-secret-" + p.who); });
    /* La console s'ouvre et se referme pareil pour tous ; la première taupe qui le peut infecte */
    await p.click("#pcon"); await hold(p, "#chold", async () => { if (first && (p === c || g(p).mole)) await shot(p, `23-console-${g(p).mole ? "taupe" : "hacker"}`); });
    if (g(p).mole && !tainted && v !== 2) { await p.click("#cgo"); await until(() => g(p).taint, "infection"); tainted = { by: st(p).me, ...t }; } else await p.click(first ? "#cgo" : "#cclose"); await p.waitForSelector("#con", { state: "hidden" });
    await p.click(`#pkind [data-v="${p === b ? (v + 1) % 3 : v}"]`); if (first && [a, c, d].includes(p)) await shot(p, "24-rapport-" + p.who);
    if (first && p === a) assert.ok(all.every(q => g(q).files.every(f => f.every(y => !y.notes.length))), "rapport visible trop tôt");
    await p.click("#pgo"); if (first && p === a) await shot(a, "25-attente");
  }
  await phase("vote"); step(`cycle ${x.cycle + 1} : rapports`);
  if (first || x.cycle === 3) await trio("30-vote-" + x.cycle, N > 5);
  for (const p of all) { const t = choose(g(p)); await p.click(file(t)); if (first && p === c) await shot(c, "31-fiche"); await p.click("#fgo"); if (first && p === a) await shot(a, "32-vote-fait"); }
  await phase("open"); if (first) await shot(a, "33-ouverture", false, 300);
  const f = ["void", "code", "virus"][g(a).last.v]; await a.waitForSelector("#crack." + f); if (!seen[f]) { seen[f] = 1; for (const q of [a, c, d]) await shot(q, `34-${f}-${q.who}`); }
  if (!off) {
    off = true; await b.context().setOffline(true); await sleep(1500); await b.context().setOffline(false); await b.waitForSelector(".sbar.hide", { state: "attached" }); await b.reload();
    await b.waitForFunction(() => document.querySelector("main>section:not(.hide)")?.id !== "setup"); step("coupure, page rechargée : place retrouvée");
  }
  if (x.cycle === 1) { await until(() => g(c).phase !== "open", "suite"); if (g(c).phase === "scan") { await c.click("#board .book"); await shot(c, "40-journal"); await c.click("#kclose"); } }
}
await sleep(2300); await shot(a, "50-fin-petit", true); await shot(c, "50-fin", true); await shot(d, "50-fin-paysage", true); step(`fin : ${g(a).result}, cycle ${g(a).cycle + 1}, ${g(a).code} fragments sur ${g(a).need}`);
assert.equal((await a.textContent("#etitle")).replace(/\u00a0/g, " "), g(a).result === "code" ? "Les hackers gagnent !" : "Les taupes gagnent !");
if (tainted) assert.match(await a.textContent("#etext"), /a infecté/);

for (const [who, list] of frames) for (const x of list) {
  assert.ok(!JSON.stringify(x).includes('"token"')); if (!x.g || x.g.phase === "end") continue;
  for (const k of ["roles", "st", "result", "deck", "tips"]) assert.ok(!(k in x.g), `${who} : ${k}`);
  if (!x.g.mole) assert.ok(!x.g.taint && !(x.g.mates || []).length, who); assert.ok(!(x.g.log || []).some(y => y.taint), who);
  for (const f of (x.g.files || []).flat()) assert.ok(f.open || f.v === null, `${who} : fichier fermé dévoilé`);
}
step("aucun secret reçu avant l'heure");
assert.deepEqual(await Promise.all(all.map(p => p.evaluate(() => (JSON.parse(localStorage.getItem("ng.log")) || []).length))), [1, 0, 0, 0, 0]); step("statistiques enregistrées une seule fois");
await a.goto(`${SITE}/statistiques.html`); await a.waitForSelector("text=Pare-feu"); await a.goBack(); await a.waitForSelector("#end:not(.hide)");
await a.click("text=Rejouer"); await a.waitForSelector(`.salon .count:has-text("${N} joueurs")`); step("retour à la salle d'attente");
bots.forEach(w => w.close()); await browser.close();
if (bad.size) console.log("À revoir :\n" + [...bad].join("\n"));
assert.deepEqual(errors, []); console.log("TOUT EST OK");
