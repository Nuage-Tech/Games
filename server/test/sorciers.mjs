/*
 * Essai complet des Sorciers rivaux : un plateau et deux téléphones d'équipe simulés, avec de vrais gestes (environ trois minutes).
 * Lance d'abord « npm run dev » dans server/, et le site sur http://localhost:8080. Demande Playwright et Chromium.
 * Usage : node test/sorciers.mjs [dossier de captures] [paysage]
 */
import { createRequire } from "node:module";
import assert from "node:assert/strict";
import "../../games/sorciers/traces.js";
const { chromium, devices } = createRequire(import.meta.url)("playwright");
const SITE = process.env.SITE || "http://localhost:8080", API = process.env.API || "http://localhost:8787", shots = process.argv[2], land = process.argv[3] === "paysage", { Traces } = globalThis;
const browser = await chromium.launch(), errors = [], frames = new Map(), bad = new Set();
const step = t => console.log("✓ " + t), sleep = ms => new Promise(r => setTimeout(r, ms)), st = p => frames.get(p.who).at(-1), g = p => st(p)?.g;
async function phone(who, device) {
  const ctx = await browser.newContext({ ...devices[device + (land ? " landscape" : "")], defaultBrowserType: undefined, locale: "fr-FR" });
  await ctx.addInitScript(u => { localStorage.setItem("ng.salon.serveur", JSON.stringify(u)); }, API);
  const p = await ctx.newPage(); p.who = who; frames.set(who, []); p.setDefaultTimeout(12000);
  p.on("pageerror", e => errors.push(who + " : " + e.message + "\n" + e.stack));
  p.on("console", m => m.type() === "error" && !/ERR_INTERNET|WebSocket/.test(m.text()) && errors.push(who + " : " + m.text()));
  p.on("websocket", w => w.on("framereceived", f => { if (f.payload[0] === "{") { const m = JSON.parse(f.payload); m.at = Date.now(); if (m.t === "state") frames.get(who).push(m); } }));
  return p;
}
async function shot(p, f) {
  (await p.evaluate(() => { const v = e => e.offsetWidth && getComputedStyle(e).visibility !== "hidden"; return [...(document.documentElement.scrollWidth > innerWidth ? ["page trop large"] : []),
    ...[...document.querySelectorAll("main>section:not(.hide) button, #grim:not(.hide) button:not(.flame,.toad), #grim:not(.hide) #recipes div, #grim:not(.hide) #who")].filter(e => v(e) && (e.scrollWidth > e.clientWidth + 1 || e.scrollHeight > e.clientHeight + 1)).map(e => "texte coupé : " + (e.id || e.textContent.slice(0, 30)))]; })).forEach(b => bad.add(`${p.who}, ${f} : ${b}`));
  if (shots) await p.screenshot({ path: `${shots}/${f}.png` });
}
const until = async (f, t, n = 300) => { for (let i = 0; i < n && !f(); i++) await sleep(40); assert.ok(f(), t); };
const board = await phone("Plateau", "Pixel 7"), a = await phone("Équipe A", "iPhone 13"), b = await phone("Équipe B", "iPhone SE"), all = [board, a, b];
await board.goto(`${SITE}/sorciers.html`); await board.waitForTimeout(300); await shot(board, "01-entree");
assert.ok(await board.isHidden("#sname")); await board.click("text=Ce téléphone est le plateau"); await board.waitForSelector(".qr svg"); const code = (await board.textContent(".salon .code")).trim();
await Promise.all([a, b].map(async p => { await p.goto(`${SITE}/sorciers.html?salon=${code}`); await p.click(".door .big-btn"); await p.waitForSelector(".salon .code"); }));
await board.waitForSelector(".salon .count:text('3 téléphones sur 3')"); await shot(board, "02-salle"); await shot(a, "02-salle-equipe"); await board.click("text=Commencer"); step("trois téléphones reliés, sans prénom à l'entrée");

await Promise.all(all.map(p => until(() => g(p)?.phase === "equipes", "équipes"))); await shot(board, "03-plateau"); await shot(b, "03-equipe");
const ia = st(a).me - 1, ib = st(b).me - 1;
await a.click("[data-w='0']"); await a.fill("#n0", "Alice"); await a.fill("#n1", "Bruno"); await a.click("#tgo"); await until(() => g(b).tower[ia] === 0, "tour prise"); assert.ok(await b.isDisabled("[data-w='0']"));
await b.fill("#n0", "bruno"); await b.fill("#n1", "David"); await b.click("#tgo"); await b.waitForSelector("text=Ce prénom est déjà dans l’autre équipe"); await b.fill("#n0", "Chloé"); await b.fill("#n2", "Emma"); await b.click("#tgo");
await until(() => g(a).phase === "pret", "prêts"); await sleep(400); await shot(b, "04-roles"); await shot(board, "04-plateau"); await a.click("#rgo"); await b.click("#rgo"); await until(() => g(board).phase === "duel", "duel");
await sleep(g(board).wait - 1500); await shot(a, "05-compte"); await sleep(1700); step("équipes et rôles");

/* ---------- Gestes ---------- */
const ING = [[0, 2], [1, 2], [0, 3], [1, 3], [2, 3], [0, 1]];
async function trace(p, pts, half) {
  const r = await p.locator("#page").boundingBox(), k = Math.min(r.width * .55, r.height * .6) / 100, flip = await p.evaluate(() => document.getElementById("book").classList.contains("flip"));
  const P = pts.map(q => [r.width / 2 + (q[0] - 50) * k * 1.1, r.height * .54 + (q[1] - 50) * k]).map(q => flip ? [r.x + r.width - q[0], r.y + r.height - q[1]] : [r.x + q[0], r.y + q[1]]);
  await p.mouse.move(...P[0]); await p.mouse.down(); for (const q of P.slice(1, half ? P.length / 2 : undefined)) await p.mouse.move(...q, { steps: P.length > 20 ? 1 : 5 }); if (half) return; await p.mouse.up();
}
const mix = async (p, s) => { if (await p.locator("#bench .in").count() === 1) await p.click("#pot"); for (const k of ING[s]) await p.locator(`#bench [data-k="${k}"]`).click(); };
async function swipe(p) { const r = await p.locator("#page").boundingBox(), flip = await p.evaluate(() => document.getElementById("book").classList.contains("flip")), y = flip ? r.y + r.height * .3 : r.y + r.height * .7, d = (flip ? 1 : -1) * r.height * .5; await p.mouse.move(r.x + r.width / 2, y); await p.mouse.down(); await p.mouse.move(r.x + r.width / 2, y + d, { steps: 6 }); await p.mouse.up(); }
async function spell(p, s) { await mix(p, s); await trace(p, Traces.SORTS[s]); await p.waitForSelector("#orb:not(.hide)", { timeout: 3000 }); await swipe(p); }
async function parry(p) { const t = st(p).me - 1, f = g(board).fly.find(f => f.to === t && f.sign >= 0); if (!f) return false; await p.click("#shield"); await trace(p, Traces.SIGNES[f.sign]); return true; }

await shot(a, "10-vide"); await trace(a, [[0, 0], [100, 0]]); assert.ok(await a.isHidden("#orb"));
await mix(a, 0); await a.waitForSelector("#pname:text('Boule de feu')"); await shot(a, "11-tracer"); await trace(a, [[0, 0], [30, 10], [90, 0], [100, 20], [100, 60]]); await a.waitForSelector("text=Tracé raté"); await trace(a, Traces.SORTS[0], true); await shot(a, "12-trace"); await a.mouse.up();
await trace(a, Traces.SORTS[0]); await a.waitForSelector("#orb:not(.hide)"); await mix(a, 1); await sleep(500); await shot(a, "13-pret"); await swipe(a); await sleep(90); await shot(a, "14-lance"); await until(() => g(board).fly.length === 1, "le sort surgit sur le plateau"); await sleep(1100); await shot(board, "15-vol");
assert.equal(await a.textContent("#pname"), "Blizzard", "le mélange suivant est monté sur la page"); step("mélange, tracé raté puis réussi, lancer vers le plateau");
await until(() => g(b).fx.length === 1, "touché"); await sleep(120); await shot(board, "16-impact"); await sleep(500); await shot(b, "17-feu"); assert.equal(g(board).hp[ib], 16);
for (let i = 0; i < 12 && await b.locator(".flame").count(); i++) { await b.locator(".flame").last().dispatchEvent("pointerdown"); await sleep(230); } await until(() => !g(b).fx.length, "flammes éteintes"); step("flammes étouffées");
await trace(a, Traces.SORTS[1]); await a.waitForSelector("#orb:not(.hide)"); await swipe(a); await until(() => g(b).fx.some(x => x.k === "gel"), "gel"); await sleep(1900); await shot(b, "18-gel");
{ const { width: w, height: h } = b.viewportSize(); await b.mouse.move(20, 20); await b.mouse.down(); let y = 20; for (; y < h; y += 45) { await b.mouse.move(w - 15, y, { steps: 5 }); await b.mouse.move(15, y + 22, { steps: 5 }); if (y > h * .3 && y < h * .3 + 46) await shot(b, "19-frotte"); } await b.mouse.up(); } await until(() => !g(b).fx.length, "glace brisée"); step("glace brisée en frottant");
/* bouclier : arrêt ou renvoi */
await spell(a, 2); await until(() => g(board).fly.length, "fumée en vol"); await b.click("#shield"); await sleep(150); await shot(b, "20-bouclier"); await b.click("#shield"); assert.ok(await parry(b)); await sleep(150); await shot(board, "21-pare"); await until(() => g(board).ev.some(e => e.k === "renvoi" || e.k === "pare"), "paré"); const back = g(board).ev.some(e => e.k === "renvoi"); step(back ? "sort renvoyé" : "sort paré");
if (back) { await until(() => g(a).fx.some(x => x.k === "fumee"), "retour à l'envoyeur"); await sleep(1900); await shot(a, "22-fumee"); const { width: w, height: h } = a.viewportSize(); for (let k = 0; k < 9 && g(a).fx.length; k++) { for (const y of [.55, .68, .8, .93]) { const d = k % 2 ? 1 : -1; await a.mouse.move(w * (.5 - d * .45), h * y); await a.mouse.down(); await a.mouse.move(w * (.5 + d * .48), h * y, { steps: 5 }); await a.mouse.up(); } } await until(() => !g(a).fx.length, "fumée chassée"); step("fumée chassée"); }
await spell(b, 4); await until(() => g(a).fx.some(x => x.k === "crapauds"), "crapauds"); await sleep(1300); await shot(a, "23-crapauds"); for (let i = 0; i < 9 && await a.locator(".toad").count(); i++) { await a.locator(".toad").first().dispatchEvent("pointerdown"); await sleep(280); } await until(() => !g(a).fx.length, "crapauds attrapés"); step("crapauds attrapés");
await spell(b, 3); await until(() => g(a).fx.some(x => x.k === "envers"), "tête en bas"); await sleep(1000); await shot(a, "24-envers"); await spell(a, 5); await until(() => g(board).ev.some(e => e.k === "soin"), "sort lancé tête en bas"); await shot(board, "25-soin"); step("sort lancé avec le grimoire retourné");
/* coupure : tout s'arrête, puis reprend */
await a.context().setOffline(true); await until(() => g(board).paused, "pause", 1200); await sleep(200); await shot(board, "26-pause"); await a.context().setOffline(false); await until(() => !g(board).paused, "reprise", 600); step("coupure : pause, puis reprise");
await b.reload(); await until(() => st(b).g.phase === "duel" && !g(board).paused, "rechargé"); await b.waitForSelector("#grim:not(.hide)"); step("page rechargée en plein duel");

/* l'équipe A attaque sans relâche jusqu'à la chute de la tour, deux fois */
async function storm() {
  const r = g(board).round;
  for (let k = 0; k < 200 && g(board).phase === "duel" && g(board).round === r; k++) {
    const age = Date.now() - st(a).at, s = [0, 1, 2, 4, 3].find(s => (g(a).rest?.[s] ?? 9e9) <= age);
    if (s === undefined) { await sleep(150); continue; }
    try { await spell(a, s); if (k === 3) await shot(board, "32-plusieurs"); } catch (e) { if (g(board).phase === "duel") { await a.locator("#pdrop").click({ timeout: 500 }).catch(() => {}); await sleep(300); } }
    await sleep(250);
  }
}
await until(() => g(board).star, "étoile filante", 2000); await sleep(600); await shot(board, "30-etoile"); await board.locator(".shard[data-k='0']").dispatchEvent("pointerdown"); await until(() => g(a).gold, "étoile attrapée"); await sleep(250); await shot(a, "31-double"); step("étoile attrapée sur le plateau");
await storm(); await until(() => g(board).phase === "pret", "tour écroulée"); await sleep(450); await shot(board, "40-chute"); await shot(b, "41-debris"); assert.equal(g(board).wins[ia], 1); step("tour écroulée, première manche");
await sleep(4300); await shot(a, "42-manche2"); await shot(board, "42-plateau"); await a.click("#rgo"); await b.click("#rgo"); await until(() => g(board).phase === "duel", "manche 2"); await sleep(3800); await storm(); await until(() => g(board).phase === "end", "fin"); await sleep(1500);
for (const [p, n] of [[board, "plateau"], [a, "gagne"], [b, "perd"]]) await shot(p, "50-fin-" + n); step(`fin : ${g(board).wins.join(" à ")}`);
for (const p of [a, b]) for (const s of frames.get(p.who)) assert.ok(!/"fly"|"hp":|"token"/.test(JSON.stringify({ ...s, g: { ...s.g, last: null } })), "secret");
assert.deepEqual(await Promise.all(all.map(p => p.evaluate(() => (JSON.parse(localStorage.getItem("ng.log")) || []).length))), [1, 0, 0]); step("statistiques enregistrées une seule fois");
await board.click("text=Rejouer"); await board.waitForSelector(".salon .count:text('3 téléphones sur 3')"); await a.waitForSelector(".salon:not(.hide)"); step("retour à la salle d'attente");
await a.click(".salon .quit"); await board.waitForSelector(".salon .count:text('2 téléphones sur 3')");
await browser.close(); if (bad.size) console.log("À revoir :\n" + [...bad].join("\n")); assert.deepEqual(errors, []); console.log("TOUT EST OK");
