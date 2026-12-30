/*
 * Essai complet d'Allume-ciel avec deux à cinq téléphones simulés, d'un salon à la fin de la partie.
 * Lance d'abord « npm run dev » dans server/, et le site sur http://localhost:8080. Demande Playwright et Chromium.
 * Usage : node test/allumeciel.mjs [dossier de captures] [nombre de joueurs]
 */
import { createRequire } from "node:module";
import assert from "node:assert/strict";
import { play } from "./allumeciel.sim.mjs";
const { chromium, devices } = createRequire(import.meta.url)("playwright");
const SITE = process.env.SITE || "http://localhost:8080", API = process.env.API || "http://localhost:8787", shots = process.argv[2], N = +(process.argv[3] || 4);
const browser = await chromium.launch(), errors = [], frames = new Map(), bad = new Set(), taken = new Set();
const step = t => console.log("✓ " + t), sleep = ms => new Promise(r => setTimeout(r, ms)), st = p => frames.get(p.who).at(-1), g = p => st(p)?.g;
async function phone(name, device) {
  const ctx = await browser.newContext({ ...devices[device], defaultBrowserType: undefined, locale: "fr-FR" });
  await ctx.addInitScript(u => { localStorage.setItem("ng.salon.serveur", JSON.stringify(u)); localStorage.setItem("ng.sound", "false"); localStorage.setItem("ng.opt.allumeciel.level", "0"); }, API);
  const p = await ctx.newPage(); p.who = name; frames.set(name, []); p.setDefaultTimeout(15000);
  p.on("pageerror", e => errors.push(name + " : " + e.message));
  p.on("console", m => m.type() === "error" && !/ERR_INTERNET|WebSocket/.test(m.text()) && errors.push(name + " : " + m.text()));
  p.on("websocket", w => w.on("framereceived", f => { if (f.payload[0] === "{") frames.get(name).push(JSON.parse(f.payload)); }));
  return p;
}
/* Rien ne dépasse sur les côtés, aucun bouton ne coupe son texte */
async function fits(p, where) {
  (await p.evaluate(() => [...(document.documentElement.scrollWidth > innerWidth ? ["page trop large"] : []),
    ...[...document.querySelectorAll("main>section:not(.hide) *")].filter(e => { const r = e.getBoundingClientRect(); return r.width && (r.right > innerWidth + 1 || r.left < -1) && !e.closest("svg"); }).map(e => "dépasse : " + e.textContent.slice(0, 40)),
    ...[...document.querySelectorAll("main>section:not(.hide) button")].filter(e => e.offsetWidth && ((!e.matches(".st") && e.scrollWidth > e.clientWidth + 1) || [...e.querySelectorAll("b,small")].some(b => b.offsetWidth > e.clientWidth))).map(e => "texte coupé : " + e.textContent.slice(0, 40))])).forEach(b => bad.add(`${p.who}, ${where} : ${b}`));
}
async function shot(p, f, full) { if (taken.has(f)) return; taken.add(f); await fits(p, f); if (shots) { await sleep(350); await p.screenshot({ path: `${shots}/${N}j-${f}.png`, fullPage: !!full }); } }

const all = [];
for (const [n, d] of [["Alice", "iPhone 13"], ["Bruno", "iPhone SE"], ["Chloé", "Pixel 7"], ["David", "iPhone 13 landscape"], ["Emmanuelle", "iPhone 13"]].slice(0, N)) all.push(await phone(n, d));
const a = all[0], until = async (f, t) => { for (let i = 0; i < 400 && !f(); i++) await sleep(30); assert.ok(f(), t); };
await a.goto(`${SITE}/allumeciel.html`); await shot(a, "01-entree", true);
await a.fill("#sname", "Alice"); await a.click("text=Créer une partie"); await a.waitForSelector(".qr svg");
const code = (await a.textContent(".salon .code")).trim(); assert.ok(await a.isDisabled(".salon .big-btn"));
await Promise.all(all.slice(1).map(async p => { await p.goto(`${SITE}/allumeciel.html?salon=${code}`); await p.fill("#sname", p.who); await p.click(".door .big-btn"); }));
await a.waitForSelector(`.salon .count:text("${N} joueurs")`); await shot(a, "02-salle"); await a.click("text=Commencer"); await until(() => all.every(p => g(p)?.phase === "turn"), "partie lancée"); step(`salon ${code}, ${N} téléphones`);
all.sort((x, y) => st(x).me - st(y).me);   /* all[i] est à la place i */

const same = () => all.every(p => g(p).q === g(a).q), star = (c, s) => `#sky .star[data-c="${c}"][data-s="${s}"]`, card = (i, h) => `.st[data-i="${i}"][data-h="${h}"]`;
let turns = 0, stopped = false, failed = false, cut = false;
await Promise.all(all.map(p => shot(p, "10-debut-" + p.who, true)));
while (g(a).phase !== "end") {
  assert.ok(++turns < 90, "partie sans fin"); await until(() => same() && g(a).phase !== "rise", "tout le monde à jour"); if (g(a).phase === "end") break;
  const i = g(a).turn, me = all[i], q = g(a).q, V = JSON.parse(JSON.stringify(g(me))), next = () => until(() => same() && g(a).q > q && g(a).phase !== "rise", "coup joué"), other = all[(i + 1) % N];
  await me.waitForSelector("text=À toi !"); if (turns < 4) await shot(me, "11-mon-tour-" + me.who, true);
  if (!cut && N > 2 && turns === 5) {   /* le joueur dont c'est le tour perd le réseau : le serveur le remarque, attend vingt secondes, puis passe au suivant */
    cut = true; await me.context().setOffline(true); await me.waitForSelector("text=Connexion perdue", { timeout: 30000 }); for (let k = 0; k < 90 && g(other).turn === i; k++) await sleep(1000); assert.notEqual(g(other).turn, i, "tour passé");
    await me.context().setOffline(false); await until(() => all.every(p => !st(p).players.some(x => x.off)) && same(), "retour"); step("coupure, tour passé, puis retour"); continue;
  }
  /* deux erreurs voulues : la première est arrêtée par une comète, la seconde s'éteint */
  if ((!stopped || !failed) && turns > 2) {
    const real = g(other).hands[i], w = V.sky.flatMap((c, k) => c.at.flatMap((x, s) => x ? [] : real.flatMap((r, h) => r.v < c.ok[s][0] || r.v > c.ok[s][1] ? [[k, s, h]] : [])))[0];
    if (w) {
      const [c, s, h] = w; await me.click(card(i, h)); await shot(me, "20-choix-" + me.who, true); await me.click(star(c, s)); await shot(me, "21-place", true); await me.click("[data-a=light]"); await until(() => g(other).phase === "rise", "montée");
      if (!stopped) { stopped = true; await shot(other, "22-attends-" + other.who, true); await other.click("[data-a=stop]"); await until(() => same() && g(a).comets === 1, "comète"); assert.equal(g(a).turn, i); await shot(me, "23-arretee", true); step("étoile arrêtée par une comète"); }
      else { failed = true; const left = V.left; await next(); assert.equal(g(a).left, left - 3); await shot(other, "24-eteinte", true); step("étoile éteinte, trois tours de moins"); }
      continue;
    }
  }
  const m = play(V, i);
  if (m.t === "light") { await me.click(card(i, m.h)); await me.click(star(m.c, m.s)); await me.click("[data-a=light]"); }
  else if (m.t === "drop") { await me.click(card(i, m.h)); await me.click("[data-a=drop]"); }
  else {
    await me.click(card(m.to, m.h || 0)); await shot(me, "30-autre-" + me.who, true);
    if (m.t === "compare") { const c = V.sky.findIndex(x => x.at.includes(m.v)); await me.click(star(c, V.sky[c].at.indexOf(m.v))); await shot(me, "31-comparer", true); await me.click("[data-a=compare]"); }
    else { await me.click(star(m.c, V.sky[m.c].at.indexOf(0))); await shot(me, "32-montrer", true); await me.click("[data-a=point]"); }
  }
  await next(); if (g(a).phase !== "end") { if (m.t === "compare" || m.t === "point") await shot(all[m.to], "33-recu-" + m.t, true); if (g(a).ev.at(-1).k === "finie") await shot(me, "34-finie", true); if (turns > 22) await Promise.all(all.map(p => shot(p, "35-tard-" + p.who, true))); }
}
await until(() => all.every(p => g(p).phase === "end"), "fin"); await sleep(1200); await Promise.all(all.map(p => shot(p, "60-fin-" + p.who, true))); step(`${g(a).result}, ${turns} coups, ${g(a).lit} étoiles sur ${g(a).total}, ${g(a).left} tours restants`);
assert.ok(stopped && failed);

/* personne n'a jamais reçu ses propres nombres */
for (const l of frames.values()) for (const x of l) {
  assert.ok(!JSON.stringify(x).includes("token")); if (!x.g || x.g.phase === "end") continue;
  assert.ok(x.g.hands[x.me].every(c => c.v === 0)); if (x.g.up?.i === x.me) assert.equal(x.g.up.v, 0); x.g.hands.forEach((H, i) => i === x.me || assert.ok(H.every(c => c.v > 0)));
}
step("personne n'a reçu ses propres nombres");
assert.deepEqual(await Promise.all(all.map(p => p.evaluate(() => (JSON.parse(localStorage.getItem("ng.log")) || []).length))), all.map(p => p === a || p.who === "Alice" ? 1 : 0)); step("statistiques enregistrées une seule fois");
const al = all.find(p => p.who === "Alice"); await al.goto(`${SITE}/statistiques.html`); await al.waitForSelector("text=Allume-ciel"); await al.goBack(); await al.waitForSelector("#end:not(.hide)");
await al.click("text=Rejouer"); await al.waitForSelector(`.salon .count:text("${N} joueurs")`); step("retour à la salle d'attente");
await browser.close();
if (bad.size) console.log("À revoir :\n" + [...bad].join("\n"));
assert.deepEqual(errors, []); console.log("TOUT EST OK");
