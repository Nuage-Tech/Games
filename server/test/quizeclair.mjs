/*
 * Essai complet du Quiz éclair avec quatre téléphones simulés et six joueurs automatiques, d'un salon à la fin de la partie (environ une minute).
 * Lance d'abord « npm run dev » dans server/, et le site sur http://localhost:8080. Demande Playwright et Chromium.
 * Usage : node test/quizeclair.mjs [dossier de captures]
 */
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
const { chromium, devices } = createRequire(import.meta.url)("playwright");
const SITE = process.env.SITE || "http://localhost:8080", API = process.env.API || "http://localhost:8787", shots = process.argv[2];
const RIGHT = new Map(JSON.parse(readFileSync(new URL("../../data/quizeclair.json", import.meta.url))).items.map(q => [q.question, q.answers[0]]));
const browser = await chromium.launch(), errors = [], frames = new Map(), bad = new Set();
const step = t => console.log("✓ " + t), sleep = ms => new Promise(r => setTimeout(r, ms)), st = p => frames.get(p.who).at(-1), g = p => st(p)?.g;
async function phone(name, device) {
  const ctx = await browser.newContext({ ...devices[device], defaultBrowserType: undefined, locale: "fr-FR" });
  await ctx.addInitScript(u => { localStorage.setItem("ng.salon.serveur", JSON.stringify(u)); localStorage.setItem("ng.sound", "false"); localStorage.setItem("ng.opt.quizeclair.n", "8"); }, API);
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
    ...[...document.querySelectorAll("main>section:not(.hide) *, .sheet:not(.hide) *")].filter(e => { const r = e.getBoundingClientRect(); return r.width && (r.right > innerWidth + 1 || r.left < -1) && !e.closest("svg"); }).map(e => "dépasse : " + e.textContent.slice(0, 40)),
    ...[...document.querySelectorAll("main>section:not(.hide) button, .sheet:not(.hide) button")].filter(e => e.offsetWidth && (e.scrollWidth > e.clientWidth + 1 || e.scrollHeight > e.clientHeight + 1)).map(e => "texte coupé : " + e.textContent.slice(0, 40))], tall)).forEach(b => bad.add(`${p.who}, ${where} : ${b}`));
}
async function shot(p, f, full, wait = 500) { if (shots) { await sleep(wait); await p.screenshot({ path: `${shots}/${f}.png`, fullPage: !!full }); } await fits(p, f, !full); }

/* Joueurs automatiques : ils misent, puis répondent au hasard */
const bots = [];
function bot(name, code) {
  const w = new WebSocket(`${API.replace(/^http/, "ws")}/salons/${code}`, { headers: { Origin: "http://localhost:8080" } }); let key = "";
  w.onopen = () => w.send(JSON.stringify({ t: "hello", name, token: name.replace(/[^A-Z]/gi, "").padEnd(24, "x") }));
  w.onmessage = e => {
    const m = JSON.parse(e.data), x = m.g; if (!x || key === x.phase + x.no) return; key = x.phase + x.no; const say = o => w.send(JSON.stringify({ n: x.no, ...o }));
    if (x.phase === "bet") say({ t: "bet", v: 1 + (Math.random() < .4) }); if (x.phase === "ask") setTimeout(() => say({ t: "ans", v: Math.random() * 4 | 0 }), 300 + Math.random() * 1500); if (x.phase === "show") say({ t: "next" });
  };
  bots.push(w);
}

const all = [];
for (const [n, d] of [["Alice", "iPhone SE"], ["Bruno", "Pixel 7"], ["Chloé", "iPhone 13"], ["David", "iPhone 13 landscape"]]) all.push(await phone(n, d));
const [a, b, c, d] = all, on = p => g(p);
const until = async (phase, no) => { for (let i = 0; i < 700 && !all.every(p => on(p)?.phase === phase && (no === undefined || on(p).no === no)); i++) await sleep(50); assert.ok(all.every(p => on(p).phase === phase), `${phase} attendu, ${on(a).phase} reçu`); };
const good = p => { const r = RIGHT.get(g(p).q).replace(/ ([:;!?»])/g, "\u00a0$1"); return p.locator("#alist button").nth(g(p).list.indexOf(RIGHT.get(g(p).q))).and(p.locator("button", { hasText: r })); };
await a.goto(`${SITE}/quizeclair.html`); await shot(a, "01-entree");
await a.fill("#sname", "Alice"); await a.click("text=Créer une partie"); await a.waitForSelector(".qr svg");
const code = (await a.textContent(".salon .code")).trim(); assert.ok(await a.isDisabled(".salon .big-btn"));
for (const p of [b, c, d]) { await p.goto(`${SITE}/quizeclair.html?salon=${code}`); await p.fill("#sname", p.who); await p.click(".door .big-btn"); await p.waitForSelector(".salon:not(.hide)"); }
await a.waitForSelector(".salon .count:has-text(\"4 joueurs\")"); ["Emma", "Farid", "Gaëlle", "Hugo", "Inès", "Jean-Christophe"].forEach(n => bot(n, code));
await a.waitForSelector(".salon .count:has-text(\"10 joueurs\")"); await shot(a, "02-salle", true); await a.click("text=Commencer"); await until("bet", 0); step(`salon ${code}, dix joueurs`);

/* Question 1 : Alice brouille Bruno, Chloé mélange David */
await shot(c, "10-theme"); await shot(a, "10-theme-petit"); await shot(d, "10-theme-paysage");
await a.click("#bsab"); await shot(a, "11-sabotage", true); await a.click('#swho [data-v="1"]'); await a.waitForSelector("#bsab.on");
await c.click("#bsab"); await c.waitForSelector('#swho [data-v="1"]:disabled'); await c.click("#skind [data-k=melange]"); await c.click('#swho [data-v="3"]'); await c.waitForSelector("#bsab.on");
assert.deepEqual(g(b).taken, [3], "la cible ne sait pas qu'elle est visée");
await c.click("#dbl"); await c.waitForSelector("#dbl.kept"); await shot(c, "12-mise"); await Promise.all([a, b, d].map(p => p.click("#one"))); await until("ask");
await shot(b, "20-brouille", false, 300); assert.equal(await b.locator("#alist .fog").count(), 4); assert.ok(!(await b.textContent("#alist")).includes(RIGHT.get(g(b).q)));
const spots = () => d.evaluate(() => [...document.querySelectorAll("#alist button")].map(x => x.style.order).join()), s0 = await spots(); await good(c).click();
await d.waitForFunction(o => [...document.querySelectorAll("#alist button")].map(x => x.style.order).join() !== o, s0); await shot(d, "21-melange-paysage");
await good(d).click(); await shot(c, "22-reponse-envoyee"); await b.waitForSelector("#alist .fog", { state: "detached" }); await good(b).click(); await shot(a, "23-question-petit"); await good(a).click();
await until("show"); assert.deepEqual([g(a).score[0] > 50, g(a).score[2] > 100, g(a).bets[2]], [true, true, 2]); await shot(c, "30-resultat", true); await shot(a, "30-resultat-petit"  , true); await shot(d, "30-resultat-paysage", true); step("sabotages, double, points");
const go = no => Promise.all(all.map(async p => { await p.click("#snext").catch(() => {}); })).then(() => until("bet", no));
await go(1);

/* Question 2 : Bruno perd le réseau et revient ; Alice ne répond pas à temps, en double */
await b.context().setOffline(true); await a.click("#dbl"); await c.click("#one"); await d.click("#one"); await b.waitForSelector("text=Connexion perdue", { timeout: 30000 }).catch(() => {});
await b.context().setOffline(false); await b.waitForSelector(".sbar.hide", { state: "attached" });
for (let i = 0; i < 400 && g(a).phase !== "show"; i++) { if (g(a).phase === "ask" && !g(a).seen) { for (const p of [c, d]) await good(p).click({ timeout: 1500 }).catch(() => {}); } await sleep(100); }
assert.equal(g(a).no, 1); assert.equal(g(a).gain[0], -50); await a.waitForSelector("#sgain .ko"); await shot(a, "31-perdu", true); step("coupure et retour, temps écoulé en double : −50");
await b.reload(); await b.waitForFunction(() => document.querySelector("main>section:not(.hide)")?.id !== "setup"); step("page rechargée : place retrouvée");

for (let k = 2; k < 8; k++) {
  await go(k); if (k === 7) { await a.waitForSelector("#blast:not(.hide)"); await shot(a, "40-derniere"); await shot(d, "40-derniere-paysage"); }
  await Promise.all(all.map((p, i) => p.click(i % 2 ? "#dbl" : "#one"))); await until("ask", k); if (k < 5) await fits(a, "question " + k, true);
  await Promise.all(all.map((p, i) => (i === 3 ? p.locator("#alist button").nth(k % 4) : good(p)).click())); await until("show", k); step("question " + (k + 1));
}
assert.ok(g(b).gain[1] > 200, "dernière question doublée"); await Promise.all(all.map(p => p.click("#snext").catch(() => {}))); await until("end"); await sleep(2300);
await shot(a, "50-fin", true); await shot(d, "50-fin-paysage", true); await shot(c, "50-fin-13", true); step("fin de partie");

for (const [who, list] of frames) for (const x of list) {
  assert.ok(!JSON.stringify(x).includes('"token"')); if (!x.g) continue;
  if (x.g.phase === "bet") assert.ok(!("q" in x.g) && !("list" in x.g), who);
  if (x.g.phase === "ask") for (const k of ["good", "ans", "bets", "hits", "gain"]) assert.ok(!(k in x.g), `${who} : ${k}`);
}
step("aucun secret reçu avant l'heure");
assert.deepEqual(await Promise.all(all.map(p => p.evaluate(() => (JSON.parse(localStorage.getItem("ng.log")) || []).length))), [1, 0, 0, 0]); step("statistiques enregistrées une seule fois");
await a.goto(`${SITE}/statistiques.html`); await a.waitForSelector("text=Le Quiz éclair"); await a.goBack(); await a.waitForSelector("#end:not(.hide)");
await a.click("text=Rejouer"); await a.waitForSelector(".salon .count:has-text(\"10 joueurs\")"); step("retour à la salle d'attente");
bots.forEach(w => w.close()); await browser.close();
if (bad.size) console.log("À revoir :\n" + [...bad].join("\n"));
assert.deepEqual(errors, []); console.log("TOUT EST OK");
