/*
 * Essai complet des Mousses de l'espace avec deux à cinq téléphones simulés, du salon à la fin de la partie (environ trois minutes).
 * Chaque téléphone joue par les boutons, avec une stratégie simple. Il coupe aussi le réseau une fois, et recharge la page une fois.
 * Lance d'abord « npm run dev » dans server/, et le site sur http://localhost:8080. Demande Playwright et Chromium.
 * Usage : node test/mousses.mjs [dossier de captures] [nombre de joueurs, 2 à 5]
 */
import { createRequire } from "node:module";
import assert from "node:assert/strict";
import * as jeu from "../src/jeux/mousses.js";
const { chromium, devices } = createRequire(import.meta.url)("playwright");
const SITE = process.env.SITE || "http://localhost:8080", API = process.env.API || "http://localhost:8787", shots = process.argv[2], N = +(process.argv[3] || 4);
const browser = await chromium.launch(), errors = [], frames = new Map(), bad = new Set(), taken = new Set();
const step = t => console.log("✓ " + t), sleep = ms => new Promise(r => setTimeout(r, ms)), st = p => frames.get(p.who).at(-1), g = p => st(p)?.g, sum = a => a[0] + a[1] + a[2];
async function phone(name, device) {
  const ctx = await browser.newContext({ ...devices[device], defaultBrowserType: undefined, locale: "fr-FR" });
  await ctx.addInitScript(u => { localStorage.setItem("ng.salon.serveur", JSON.stringify(u)); localStorage.setItem("ng.sound", "false"); localStorage.setItem("ng.opt.mousses.level", "0"); }, API);
  const p = await ctx.newPage(); p.who = name; frames.set(name, []); p.setDefaultTimeout(15000);
  p.on("pageerror", e => errors.push(name + " : " + e.message));
  p.on("console", m => m.type() === "error" && !/ERR_INTERNET|WebSocket/.test(m.text()) && errors.push(name + " : " + m.text()));
  p.on("websocket", w => w.on("framereceived", f => { if (f.payload[0] === "{") frames.get(name).push(JSON.parse(f.payload)); }));
  return p;
}
/* Rien ne dépasse sur les côtés, aucun bouton ne coupe son texte */
async function fits(p, where) {
  (await p.evaluate(() => [...(document.documentElement.scrollWidth > innerWidth ? ["page trop large"] : []),
    ...[...document.querySelectorAll("main>section:not(.hide) *, .sheet:not(.hide) *")].filter(e => { const r = e.getBoundingClientRect(); return r.width && (r.right > innerWidth + 1 || r.left < -1) && !e.closest("svg"); }).map(e => "dépasse : " + e.textContent.slice(0, 40)),
    ...[...document.querySelectorAll("main>section:not(.hide) button, .hud>*, .sheet:not(.hide) button")].filter(e => e.offsetWidth && (e.scrollWidth > e.clientWidth + 1 || e.scrollHeight > e.clientHeight + 1)).map(e => "texte coupé : " + e.textContent.slice(0, 40))])).forEach(b => bad.add(`${p.who}, ${where} : ${b}`));
}
async function shot(p, f, full) { if (taken.has(f)) return; taken.add(f); await fits(p, f); if (shots) { await sleep(950); await p.screenshot({ path: `${shots}/${f}.png`, fullPage: !!full }); } }

const all = [];
for (const [n, d] of [["Alice", "iPhone SE"], ["Bruno", "Pixel 7"], ["Chloé", "iPhone 13"], ["David", "iPhone 13 landscape"], ["Emma", "iPhone 13"]].slice(0, N)) all.push(await phone(n, d));
const a = all[0], until = async (f, t, n = 400) => { for (let i = 0; i < n && !f(); i++) await sleep(40); assert.ok(f(), t); };
await a.goto(`${SITE}/mousses.html`); await shot(a, "01-entree", true);
await a.click("text=Chacun son téléphone"); await a.fill("#sname", "Alice"); await a.click("text=Créer une partie"); await a.waitForSelector(".qr svg");
const code = (await a.textContent(".salon .code")).trim(); assert.ok(await a.isDisabled(".salon .big-btn"));
await Promise.all(all.slice(1).map(async p => { await p.goto(`${SITE}/mousses.html?salon=${code}`); await p.fill("#sname", p.who); await p.click(".door .big-btn"); }));
await a.waitForSelector(`.salon .count:text("${N} joueurs")`); await a.waitForSelector("text=Niveau tranquille"); await shot(a, "02-salle"); await a.click(".salon >> text=Commencer"); await until(() => all.every(p => g(p)?.phase === "brief"), "métiers");
step(`salon ${code}, ${N} téléphones`);
const JOBS = ["facteur", "astronome", "flutiste", "berceur", "demenageur"];
for (let i = 0; i < N; i++) await all[i].click(`[data-j=${JOBS[i]}]`);
await until(() => g(a).jobs.every(Boolean), "un métier chacun"); assert.ok(await a.isDisabled(`[data-j=${JOBS[1]}]`), "métier déjà pris"); await shot(a, "03-metiers", true); if (all[3]) await shot(all[3], "03-metiers-paysage");
await Promise.all(all.map(p => p.click("#brief .ready"))); await until(() => all.every(p => g(p).phase === "day"), "premier jour"); step("un métier unique chacun");

const used = new Set();
const did = async (p, sel) => { const b = p.locator(sel).first(); if (!await b.count() || await b.isDisabled()) return false; const k = g(p).ships[st(p).me].k; await b.click(); await until(() => g(p).phase !== "day" || g(p).ships[st(p).me].k > k, `${p.who} : ${sel}`); return true; };
const look = async (p, c) => { await p.locator(`#space [data-p="${c}"]`).click({ force: true }); assert.ok(await p.locator(`#space [data-p="${c}"].sel`).count(), "planète choisie"); };
async function turn(p, i) {
  await p.click("#mgo");
  for (let n = 0; n < 14 && g(p).phase === "day"; n++) {
    const v = g(p), s = v.ships[i], P = v.planets, load = sum(s.hold), room = (v.jobs[i] === "demenageur" ? 6 : 3) - load, d = jeu.dist(v, s.at), o = P[s.at];
    if (s.gifts.includes("cafe") && await did(p, ".gift:has-text('Café')")) { used.add("cadeau"); continue; }
    if (s.e < 1) break;
    if (o) {
      await look(p, s.at); await shot(p, `10-${p.who}-planete`, p.who !== "David");
      const mate = v.ships.findIndex((x, k) => k !== i && x.at === s.at && load && !used.has("don") && sum(x.hold) < 3); if (mate >= 0 && await did(p, "[data-m*=give]")) { used.add("don"); continue; }
      for (const [k, sel] of [["mail", "[data-m*=mail]"], ["sing", "[data-m*=sing]"], ["spin", "[data-m*=spin]"]]) if (!used.has(k) && await did(p, sel)) { used.add(k); break; }
      if (g(p).ships[i].e < 1) break;
      if (!used.has("pipe") && v.jobs[i] === "flutiste") { const c = jeu.near(v, s.at).find(c => c < 12 && sum(P[c].m)); if (c !== undefined) { await look(p, c); if (await did(p, "[data-m*=pipe]")) used.add("pipe"); await look(p, s.at); } }
      if (o.food < 5 && sum(o.m) && !used.has("feed" + v.day) && await did(p, "[data-m*=feed]")) { used.add("feed" + v.day); continue; }
      if (room > 0 && await did(p, "[data-m*=grab]")) continue;
    }
    const w = g(p), S = w.ships[i], c0 = jeu.dist(w, S.at), can = c => Math.max(0, c0[c] - S.free) <= S.e;
    let to = -1;
    if (sum(S.hold) >= 2 && can(12)) to = 12;
    else { const l = w.planets.map((x, c) => c).filter(c => c !== S.at && can(c) && sum(w.planets[c].m)).sort((x, y) => sum(w.planets[y].m) / (1 + c0[y]) - sum(w.planets[x].m) / (1 + c0[x])); to = l.length ? l[i % Math.min(2, l.length)] : -1; }
    if (to < 0) break;
    await look(p, to); await shot(p, `11-${p.who}-voler`); if (!await did(p, "[data-m*='\"go\"']")) break;
  }
}
let guard = 0;
while (g(a).phase !== "end") {
  assert.ok(++guard < 14, "partie sans fin"); const D = g(a).day;
  await Promise.all(all.map(p => p.waitForSelector("#morning:not(.hide)"))); if (D < 5) { const e = all.find(p => g(p).sig.length) || a; await shot(e, `2${D}-matin`); }
  for (let i = 0; i < N && g(a).phase === "day"; i++) await turn(all[i], st(all[i]).me);
  if (g(a).phase === "end") break;
  if (D === 2) { await a.click("#crew button"); await shot(a, "30-equipage", true); await a.click("#tclose"); }
  if (D === 2) { const p = all[1]; await p.context().setOffline(true); await p.waitForSelector("text=Connexion perdue", { timeout: 30000 }); await p.context().setOffline(false); await p.waitForSelector(".sbar.hide", { state: "attached" }); step("coupure puis retour"); }
  await a.click("#done"); await a.waitForSelector("text=Ta journée est finie"); await shot(a, "31-fini"); await a.click("#done"); await until(() => !g(a).ready[st(a).me], "journée reprise");
  await Promise.all(all.map(p => p.click("#done"))); await until(() => all.every(p => g(p).phase !== "day"), "la nuit");
  if (D === 1) { for (const k of [1, 2, 3]) { await sleep(1900); await shot(a, `4${k}-nuit`); } }
  if (g(a).phase === "end") break;
  await Promise.all(all.map(p => p.waitForSelector("text=Au petit matin", { timeout: 25000 }))); await shot(all[D % N], `5${D}-bilan`);
  if (D === 3) { await a.reload(); await a.waitForSelector("text=Au petit matin"); step("page rechargée pendant la nuit"); }
  console.log(`  jour ${D} : ${g(a).home.join(", ")} rentrées, ${g(a).planets.filter(p => !p.food).length} dévorée(s)`);
  await Promise.all(all.map(p => p.click("#done"))); await until(() => all.every(p => g(p).day === D + 1 || g(p).phase === "end"), "jour suivant");
}
await Promise.all(all.map(p => p.waitForSelector("#end:not(.hide)", { timeout: 25000 }))); await sleep(1500); await shot(a, "60-fin", true); if (all[3]) await shot(all[3], "61-fin-paysage", true);
step(`fin : ${g(a).result}, jour ${g(a).day} ; gestes essayés : ${[...used].filter(x => !/^feed/.test(x)).join(", ")}`);
for (const [who, l] of frames) for (const x of l) { assert.ok(!JSON.stringify(x).includes("token")); assert.ok(!x.g || !("comets" in x.g), `${who} : comètes des autres`); }
assert.deepEqual(await Promise.all(all.map(p => p.evaluate(() => (JSON.parse(localStorage.getItem("ng.log")) || []).length))), all.map(p => p === a ? 1 : 0)); step("statistiques enregistrées une seule fois");
await a.goto(`${SITE}/statistiques.html`); await a.waitForSelector("text=Les Mousses de l'espace"); await a.goBack(); await a.waitForSelector("#end:not(.hide)", { timeout: 25000 });
await a.click("text=Rejouer"); await a.waitForSelector(`.salon .count:text("${N} joueurs")`); step("retour à la salle d'attente");
await browser.close();
if (bad.size) console.log("À revoir :\n" + [...bad].join("\n"));
assert.deepEqual(errors, []); console.log("TOUT EST OK");
