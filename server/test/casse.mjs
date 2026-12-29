/*
 * Essai complet du Casse avec trois à cinq téléphones simulés, d'un salon au bilan des trois nuits (environ une minute).
 * La bande joue comme de vrais joueurs : la position est déduite du plan et de ce que voit le Cambrioleur, le code vient du carnet.
 * Lance d'abord « npm run dev » dans server/, et le site sur http://localhost:8080. Demande Playwright et Chromium.
 * Usage : node test/casse.mjs [dossier de captures] [nombre de joueurs, 3 à 5]
 */
import { createRequire } from "node:module";
import assert from "node:assert/strict";
import { side } from "../src/jeux/casse-batiments.js";
const { chromium, devices } = createRequire(import.meta.url)("playwright");
const SITE = process.env.SITE || "http://localhost:8080", API = process.env.API || "http://localhost:8787", shots = process.argv[2], N = +(process.argv[3] || 4);
const browser = await chromium.launch(), errors = [], frames = new Map(), bad = new Set(), taken = new Set();
const step = t => console.log("✓ " + t), sleep = ms => new Promise(r => setTimeout(r, ms)), st = p => frames.get(p.who).at(-1), g = p => st(p)?.g;
async function phone(name, device) {
  const ctx = await browser.newContext({ ...devices[device], defaultBrowserType: undefined, locale: "fr-FR" });
  await ctx.addInitScript(u => { localStorage.setItem("ng.salon.serveur", JSON.stringify(u)); localStorage.setItem("ng.sound", "false"); localStorage.setItem("ng.opt.casse.level", "0"); }, API);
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
    ...[...document.querySelectorAll("main>section:not(.hide) button:not(.cell), .sheet:not(.hide) button")].filter(e => e.offsetWidth && (e.scrollWidth > e.clientWidth + 1 || e.scrollHeight > e.clientHeight + 1)).map(e => "texte coupé : " + e.textContent.slice(0, 40)),
    ...[...document.querySelectorAll(".scene .go")].filter((e, i, l) => l.some(o => { const a = e.getBoundingClientRect(), b = o.getBoundingClientRect(); return o !== e && a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom; })).map(e => "portes superposées : " + e.textContent)])).forEach(b => bad.add(`${p.who}, ${where} : ${b}`));
}
async function shot(p, f, full) { if (taken.has(f)) return; taken.add(f); await fits(p, f); if (shots) { await sleep(300); await p.screenshot({ path: `${shots}/${f}.png`, fullPage: !!full }); } }

const all = [];
for (const [n, d] of [["Alice", "iPhone SE"], ["Bruno", "Pixel 7"], ["Chloé", "iPhone 13"], ["David", "iPhone 13 landscape"], ["Emma", "iPhone SE"]].slice(0, N)) all.push(await phone(n, d));
const a = all[0], until = async (f, t) => { for (let i = 0; i < 300 && !f(); i++) await sleep(40); assert.ok(f(), t); }, phase = x => until(() => all.every(p => g(p)?.phase === x), x + " attendu");
await a.goto(`${SITE}/casse.html`); await shot(a, "01-entree");
await a.fill("#sname", "Alice"); await a.click("text=Créer une partie"); await a.waitForSelector(".qr svg");
const code = (await a.textContent(".salon .code")).trim(); assert.ok(await a.isDisabled(".salon .big-btn"));
await Promise.all(all.slice(1).map(async p => { await p.goto(`${SITE}/casse.html?salon=${code}`); await p.fill("#sname", p.who); await p.click(".door .big-btn"); }));
await a.waitForSelector(`.salon .count:text("${N} joueurs")`); await a.waitForSelector("text=Niveau tranquille"); await shot(a, "02-salle"); await a.click("text=Commencer"); await phase("brief"); step(`salon ${code}, ${N} téléphones`);
all.sort((x, y) => st(x).me - st(y).me);   /* all[i] est à la place i */

const has = k => all.find(p => k === "rooms" ? g(p).rooms?.length : g(p)[k]);
/* où est le Cambrioleur ? une seule salle du plan correspond à ce qu'il voit (les passages secrets ajoutent des portes) */
const locate = (m, r) => m.rooms.flatMap((x, c) => x.d === r.d && x.f === r.f && (x.win >= 0) === r.win && [0, 1, 2, 3].every(d => (m.doors[c] >> d & 1) === +r.doors[d]) ? [c] : []);
function way(m, from, goals, no) {   /* première porte du plus court trajet, en évitant les salles dangereuses au prochain pas */
  const seen = new Set([from]), q = [[from, -1]];
  for (const [c, f] of q) { if (goals.includes(c)) return f; for (let d = 0; d < 4; d++) if (m.doors[c] >> d & 1) { const to = side(m, c, d); if (seen.has(to) || (c === from && no(d, to))) continue; seen.add(to); q.push([to, f < 0 ? d : f]); } }
  return 4;
}
const tab = async (p, k) => { if (await p.isVisible(`#tabs [data-k=${k}]`)) await p.click(`#tabs [data-k=${k}]`); };
for (let n = 0; n < 3; n++) {
  await phase("brief"); const V = { ...g(a).cast }; await shot(all[V.b0], `1${n}-role-cambrioleur`, true); await shot(all[V.a], `1${n}-role-architecte`, true);
  await Promise.all(all.map(p => p.click("#brief .ready"))); await phase("night");
  assert.equal(Object.keys(V).length, N === 5 ? 5 : 4);
  const arch = all[V.a], look = all[V.g], tech = all[V.p], start = {}; let kits = n > 0, moves = 0, cut = false;
  await tab(arch, "plan"); await shot(arch, `2${n}-plan`, true); await shot(look, `2${n}-gardes`, true); await tab(tech, "cams"); await shot(tech, `2${n}-cameras`, true); await tab(tech, "book"); await shot(tech, `2${n}-carnet`, true); await tab(tech, "cams");
  while (g(a).phase === "night") {
    assert.ok(++moves < 130, "nuit sans fin"); const v = g(a), t = v.turn, me = all[V["b" + t]], r = g(me).rooms.find(x => x.k === t), m = g(arch).plan, where = locate(m, r); assert.equal(where.length, 1, "salle reconnue sur le plan"); const c = where[0]; start[t] ??= c;
    await shot(me, `3${n}-salle-${t}`); if (r.loot) await shot(me, "31-objet"); if (r.cam > 1) await shot(me, "32-camera"); if (r.safe) await shot(me, "33-coffre"); if (r.rope && r.win) await shot(me, "34-corde"); if (r.hatch) await shot(me, "35-trappe");
    const q = v.q, next = () => until(() => all.every(p => g(p).phase !== "night" || g(p).q > q), "tout le monde à jour");
    if (!kits) {   /* une fois : chaque coup de pouce de ceux qui guident, par les boutons */
      kits = true; await tab(arch, "plan"); const x = m.rooms.findIndex((_, k) => [1, 2].some(d => side(m, k, d) >= 0 && !(m.doors[k] >> d & 1))); await arch.click(`#panel [data-c="${x}"]`); await shot(arch, "40-detail", true); await arch.locator("#panel [data-wall]").first().click(); await until(() => g(arch).kits.a === 1, "passage");
      await look.locator("#panel [data-hold]").first().click(); await until(() => g(look).kits.g === 1, "garde retenu"); await tab(tech, "cams"); await tech.click(`#panel [data-c="${g(tech).tech.cams[0].at}"]`); await shot(tech, "41-camera-choisie", true); await tech.click("#panel [data-cut]"); await until(() => g(tech).tech.cams[0].cut, "caméra coupée"); step("coups de pouce : passage, garde, caméra"); continue;
    }
    if (N === 4 && n === 1 && !cut && moves > 3) {   /* le Guetteur perd le réseau : pause, puis il revient à son rôle */
      cut = true; await look.context().setOffline(true); await look.waitForSelector("text=Connexion perdue", { timeout: 30000 }); await a === look || await me.waitForSelector("#pause:not(.hide)", { timeout: 45000 }).then(() => shot(me, "42-pause")).catch(() => {}); await look.context().setOffline(false); await look.waitForSelector(".sbar.hide", { state: "attached" }); await until(() => !g(me).paused && g(look).watch, "reprise"); step("coupure, pause, puis retour à son rôle"); continue;
    }
    if (r.safe && !r.safe.open && r.safe.both) {
      const T = g(tech).tech, page = T.pages.find(x => x.a === r.safe.a && x.n === r.safe.n && x.h === r.safe.h); let k = page.code.slice();
      for (const x of T.notes) { if (x === "fenetre" && r.win) k.reverse(); if (x === "rouge" && r.safe.red) k[k.length - 1] = (k.at(-1) + 1) % 10; }
      await me.click("[data-a=safe]"); for (let i = 0; i < k.length; i++) for (let j = 0; j < (k[i] > 5 ? 10 - k[i] : k[i]); j++) await me.click(`#vdials [data-i="${i}"][data-n="${k[i] > 5 ? 9 : 1}"]`);
      await shot(me, `36-cadrans-${n}`); await me.click("#vtry"); await next(); if (g(a).phase === "night") { assert.ok(g(a).open, "code accepté"); await shot(all[(V.b0 + 1) % N], "37-ouvert"); } continue;
    }
    if (r.loot && g(me).step < 30) { await me.click("[data-a=take]"); await next(); continue; }
    if (v.open && (r.rope || r.hatch)) { await me.click("[data-a=out]"); await next(); continue; }
    const W = g(look).watch, C = g(tech).tech.cams, no = (d, to) => W.guards.some(x => x.to === to || (x.at === to && x.to === c)) || C.some(x => x.at === to && x.next && !x.cut);
    const d = c === m.safe && !v.open ? 4 : way(m, c, v.open ? [m.exit, ...Object.values(start)] : [m.safe], no);
    if (d === 4) await me.click("[data-a=wait]"); else await me.click(`[data-go="${d}"]`); await next();
  }
  await phase("report"); await shot(a, `5${n}-bilan`, true); const wide = all.find(p => p.who === "David"); if (wide) await shot(wide, `5${n}-bilan-paysage`, true);
  step(`nuit ${n + 1} : ${g(a).result}, ${g(a).step} pas, ${g(a).alarms} alarme(s), ${g(a).bag} 000 €`);
  await Promise.all(all.map(p => p.click("#report .ready"))); if (n < 2) await until(() => all.every(p => g(p).night === n + 1), "nuit suivante");
}
await phase("end"); await sleep(1500); await shot(a, "60-fin", true); assert.equal(g(a).haul.length, 3); step(`total ${g(a).total} 000 €`);

/* personne ne reçoit ce que son rôle ne voit pas */
for (const [who, l] of frames) for (const x of l) {
  assert.ok(!JSON.stringify(x).includes("token")); if (x.g?.phase !== "night") continue; const v = x.g, i = x.me, own = r => v.cast[r] === i;
  assert.equal(!!v.plan, own("a")); assert.equal(!!v.watch, own("g")); assert.equal(!!v.tech, own("p")); assert.equal(v.rooms.length, +own("b0") + +own("b1")); for (const k of ["trail", "starts"]) assert.ok(!(k in v), `${who} : ${k}`);
}
step("chacun n'a reçu que ce que voit son rôle");
assert.deepEqual(await Promise.all(all.map(p => p.evaluate(() => (JSON.parse(localStorage.getItem("ng.log")) || []).length))), all.map(p => p === a ? 1 : 0)); step("statistiques enregistrées une seule fois");
await a.goto(`${SITE}/statistiques.html`); await a.waitForSelector("text=Le Casse"); await a.goBack(); await a.waitForSelector("#end:not(.hide)");
await a.click("text=Nouvelle partie"); await a.waitForSelector(`.salon .count:text("${N} joueurs")`); step("retour à la salle d'attente");
await browser.close();
if (bad.size) console.log("À revoir :\n" + [...bad].join("\n"));
assert.deepEqual(errors, []); console.log("TOUT EST OK");
