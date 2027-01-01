/*
 * Essai complet de Monstres en ville : la ville et deux téléphones d'équipe simulés, avec de vrais gestes (environ quatre minutes).
 * Lance d'abord « npm run dev » dans server/, et le site sur http://localhost:8080. Demande Playwright et Chromium.
 * Usage : node test/monstres.mjs [dossier de captures] [paysage]
 */
import { createRequire } from "node:module";
import assert from "node:assert/strict";
import { lotX, lotY } from "../src/jeux/monstres.js";
const { chromium, devices } = createRequire(import.meta.url)("playwright");
const SITE = process.env.SITE || "http://localhost:8080", API = process.env.API || "http://localhost:8787", shots = process.argv[2], land = process.argv[3] === "paysage";
const browser = await chromium.launch({ args: ["--enable-unsafe-swiftshader"] }), errors = [], frames = new Map(), bad = new Set();
const step = t => console.log("✓ " + t), sleep = ms => new Promise(r => setTimeout(r, ms)), st = p => frames.get(p.who).at(-1), g = p => st(p)?.g;
async function phone(who, device) {
  const ctx = await browser.newContext({ ...devices[device + (land ? " landscape" : "")], deviceScaleFactor: 1, defaultBrowserType: undefined, locale: "fr-FR" });
  await ctx.addInitScript(u => { localStorage.setItem("ng.salon.serveur", JSON.stringify(u)); }, API);
  const p = await ctx.newPage(); p.who = who; frames.set(who, []); p.setDefaultTimeout(20000);
  p.on("pageerror", e => errors.push(who + " : " + e.message + "\n" + e.stack));
  p.on("console", m => m.type() === "error" && !/ERR_INTERNET|WebSocket|navigator\.vibrate/.test(m.text()) && errors.push(who + " : " + m.text()));
  p.on("websocket", w => w.on("framereceived", f => { if (f.payload[0] === "{") { const m = JSON.parse(f.payload); if (m.t === "state") frames.get(who).push(m); } }));
  return p;
}
async function shot(p, f) {
  (await p.evaluate(() => { const v = e => e.offsetWidth && getComputedStyle(e).visibility !== "hidden"; return [...(document.documentElement.scrollWidth > innerWidth ? ["page trop large"] : []),
    ...[...document.querySelectorAll("main>section:not(.hide) button, #ctl:not(.hide) button, .side .msg")].filter(e => v(e) && (e.scrollWidth > e.clientWidth + 1 || e.scrollHeight > e.clientHeight + 1)).map(e => "texte coupé : " + (e.id || e.textContent.slice(0, 30)))]; })).forEach(b => bad.add(`${p.who}, ${f} : ${b}`));
  if (shots) await p.screenshot({ path: `${shots}/${f}.png` });
}
const until = async (f, t, n = 400) => { for (let i = 0; i < n && !f(); i++) await sleep(40); assert.ok(f(), t); };
const city = await phone("Ville", "Pixel 7"), a = await phone("Équipe A", "iPhone 13"), b = await phone("Équipe B", "iPhone SE"), all = [city, a, b];
await city.goto(`${SITE}/monstres.html`); await city.waitForTimeout(300); await shot(city, "01-entree");
await city.click("text=Ce téléphone est la ville"); await city.waitForSelector(".qr svg"); const code = (await city.textContent(".salon .code")).trim();
await Promise.all([a, b].map(async p => { await p.goto(`${SITE}/monstres.html?salon=${code}`); await p.click(".door .big-btn"); await p.waitForSelector(".salon .code"); }));
await city.waitForSelector(".salon .count:text('3 téléphones sur 3')"); await shot(city, "02-salle"); await city.click("text=Commencer"); step("trois téléphones reliés");

await Promise.all(all.map(p => until(() => g(p)?.phase === "equipes", "équipes"))); await sleep(1500); await shot(city, "03-ville"); await shot(b, "03-equipe");
const ia = st(a).me - 1, ib = st(b).me - 1;
await a.click("[data-w='0']"); await a.fill("#n0", "Alice"); await a.fill("#n1", "Bruno"); await a.click("#tgo"); await until(() => g(b).side[ia] === 0, "monstre pris"); assert.ok(await b.isDisabled("[data-w='0']"));
/* l'équipe B invente le sien */
await b.click("[data-w='moi']"); await b.waitForSelector("#fform:visible"); await shot(b, "03b-atelier"); await b.fill("#fd", "Un lapin pirate bleu avec des ailes et des gants de boxe"); await b.click("#fgo"); await b.waitForSelector("#foui:visible"); await sleep(600); await shot(b, "03c-naissance"); await sleep(3200); await shot(b, "03d-monstre");
const beast = g(b).atelier.r; assert.ok(beast?.n && g(b).atelier.n === 7, "monstre inventé"); await b.click("#foui"); await b.waitForSelector("#mons .moi[aria-checked='true']"); await sleep(700); await shot(b, "03e-choisi"); step(`monstre inventé : ${beast.n}, ${beast.cri}, ${beast.att}`);
await b.fill("#n0", "bruno"); await b.fill("#n1", "David"); await b.click("#tgo"); await b.waitForSelector("text=Ce prénom est déjà dans l’autre équipe"); await b.fill("#n0", "Chloé"); await b.fill("#n2", "Emma"); await b.click("#tgo");
await until(() => all.every(p => g(p).phase === "pret"), "prêts"); assert.equal(g(city).look[ib].n, beast.n); assert.equal(g(city).look[ia], 0); await sleep(900); await shot(city, "04-naissance"); await sleep(1800); await shot(b, "04-roles"); await shot(city, "04-ville"); await a.click("#rgo"); await b.click("#rgo"); await until(() => g(city).phase === "duel", "duel");
await sleep(500); await shot(city, "05-arrivee"); await shot(a, "05-compte"); await until(() => g(city).wait === 0, "départ"); step("équipes, rôles et arrivée sur la ville");

/* ---------- Gestes : plusieurs doigts, envoyés comme de vrais appuis ---------- */
const ev = (p, sel, type, id, x, y) => p.evaluate(([sel, type, id, x, y]) => { const e = document.querySelector(sel), r = e.getBoundingClientRect(); e.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, pointerId: id, pointerType: "touch", clientX: r.left + r.width * x, clientY: r.top + r.height * y })); }, [sel, type, id, x, y]);
const swipe = async (p, k, from, to) => { const x = k ? .75 : .25; await ev(p, "#arms", "pointerdown", 5 + k, x, from); await ev(p, "#arms", "pointermove", 5 + k, x, to); await ev(p, "#arms", "pointerup", 5 + k, x, to); };
const hit = async (p, k) => { await ev(p, "#arms", "pointerdown", 5 + k, k ? .8 : .2, .45); await ev(p, "#arms", "pointerup", 5 + k, k ? .8 : .2, .45); };
const stick = (p, x, y) => ev(p, "#legs", "pointermove", 1, .5 + x, .54 + y);
const mon = t => g(city).m[t];
/** Tire le pied vers un point de la ville, jusqu'à être à la distance voulue. */
async function goTo(p, t, target, near, max = 200) {
  await ev(p, "#legs", "pointerdown", 1, .5, .54); const s = t === ia ? 1 : -1; let best = 99, stuck = 0, side = 1;
  for (let i = 0; i < max && g(city).phase === "duel"; i++) { const [x, y] = target(), m = mon(t), d = Math.hypot(x - m.x, y - m.y); if (d < near) break;
    /* coincé contre un immeuble : il fait un pas de côté, une fois à gauche, une fois à droite */
    if (d < best - .05) { best = d; stuck = 0; } else if (++stuck > 34) { stuck = 0; best = d; side = -side; } const u = stuck > 14 ? [-(y - m.y) * side, (x - m.x) * side] : [x - m.x, y - m.y];
    const W = await p.evaluate(() => { const r = document.querySelector("#legs").getBoundingClientRect(); return [r.width, r.height]; }); await stick(p, u[0] / d * s * 70 / W[0], u[1] / d * s * 70 / W[1]); await sleep(70); }
  await ev(p, "#legs", "pointerup", 1, .5, .54);
}
const foe = t => () => [mon(1 - t).x, mon(1 - t).y];
/** Le bâtiment à lancer le plus proche ; on s'en approche, puis on l'arrache. */
async function take(p, t) {
  for (let k = 0; k < 8; k++) {
    const m = mon(t), l = [...g(city).lots].map((v, i) => +v > 1 ? [Math.hypot(lotX(i) - m.x, lotY(i) - m.y), i] : null).filter(Boolean).sort((a, b) => a[0] - b[0])[0]; if (!l) return false;
    await goTo(p, t, () => [lotX(l[1]), lotY(l[1])], 1.6, 60); await goTo(p, t, () => [lotX(l[1]), lotY(l[1])], .3, 6); /* se tourner vers lui : on n'arrache pas dans son dos */ if (k === 0) await shot(p, "10-a-portee"); await swipe(p, 1, .3, .8); for (let i = 0; i < 20 && !mon(t).c; i++) await sleep(50); if (mon(t).c) return true; console.log(`  essai ${k + 1} manqué : immeuble à ${Math.hypot(lotX(l[1]) - mon(t).x, lotY(l[1]) - mon(t).y).toFixed(2)}`);
  } return false;
}
const x0 = mon(ia).y; await shot(a, "09-debut"); assert.ok(await take(a, ia), "immeuble arraché"); assert.ok(Math.abs(mon(ia).y - x0) + Math.abs(mon(ia).x) > .5, "il a marché"); step("marcher, puis arracher un immeuble"); await sleep(500); await shot(city, "11-porte"); await shot(a, "11-porte");
await goTo(a, ia, foe(ia), 5.5); await swipe(a, 0, .8, .2); await sleep(120); await shot(a, "12-lance"); await until(() => !mon(ia).c, "lancé"); await shot(city, "12-vol"); await until(() => g(city).ev.some(e => e.k === "impact"), "impact"); await shot(city, "13-impact"); step("immeuble lancé");
if (mon(ib).d) { await sleep(300); await shot(b, "14-terre"); await shot(city, "14-terre"); for (let i = 0; i < 25 && mon(ib).d; i++) { await ev(b, "#down", "pointerdown", 20 + i, .5, .5); await sleep(40); } await until(() => !mon(ib).d, "relevé"); step("à terre, puis relevé en tapant"); }
/* corps à corps */
await sleep(1400); await goTo(a, ia, foe(ia), 1.95); await sleep(100); const h0 = mon(ib).hp; await ev(b, "#arms", "pointerdown", 9, .5, .45); await until(() => mon(ib).g === 1, "garde"); await sleep(150); await shot(b, "15-garde"); const held = () => g(city).ev.some(e => e.k === "garde");
for (let k = 0; k < 4 && !held(); k++) { if (k) await goTo(a, ia, foe(ia), 1.95, 60); await hit(a, 0); for (let i = 0; i < 30 && !held(); i++) await sleep(40); if (!held()) console.log(`  coup ${k + 1} dans le vide : adversaire à ${Math.hypot(mon(ia).x - mon(ib).x, mon(ia).y - mon(ib).y).toFixed(2)}, garde ${mon(ib).g}`); }
assert.ok(held(), "bloqué"); await shot(city, "15-bloque"); await ev(b, "#arms", "pointerup", 9, .5, .45); await until(() => !mon(ib).g, "garde levée"); step("coup bloqué");
await sleep(600); await goTo(a, ia, foe(ia), 1.95); await Promise.all([hit(a, 0), hit(a, 1)]); await until(() => mon(ib).hp < h0 - 2, "touché"); await until(() => g(a).foe && g(b).foe, "chacun voit l'autre de face"); await shot(a, "16-face"); await shot(city, "16-coup"); step("coup de poing à deux mains, adversaire vu de face");
await b.evaluate(() => document.getElementById("jump").dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, cancelable: true, pointerId: 3 }))); await until(() => g(city).ev.some(e => e.k === "bond"), "bond"); await sleep(250); await shot(city, "17-bond"); step("bond");
/* hélicoptère */
await until(() => g(city).heli.length && g(city).heli[0].in === 0, "hélicoptère", 1200); const hp = g(city).heli[0].t === ia ? a : b, ho = hp === a ? b : a; await sleep(1200); await shot(hp, "18-helico"); await shot(city, "18-helico"); await hp.keyboard.press("h"); await until(() => g(city).heli[0]?.t === st(ho).me - 1, "renvoyé"); step("hélicoptère renvoyé sur l'autre téléphone");
/* coupure : tout s'arrête, puis reprend */
await a.context().setOffline(true); await until(() => g(city).paused, "pause", 1200); await sleep(200); await shot(city, "19-pause"); await a.context().setOffline(false); await until(() => !g(city).paused, "reprise", 600); step("coupure : pause, puis reprise");
await b.reload(); await until(() => st(b).g.phase === "duel" && !g(city).paused, "rechargé"); await b.waitForSelector("#ctl:not(.hide)"); await city.reload(); await until(() => !g(city).paused, "ville rechargée"); await city.waitForSelector("#board:not(.hide)"); step("pages rechargées en plein combat");

/* l'équipe A frappe jusqu'au K.-O., et crache dès que la rage est pleine */
let blown = false;
/* l'équipe A écrase d'abord des bâtiments, pour remplir sa rage */
for (let k = 0; k < 16 && mon(ia).rage < 100 && g(city).phase === "duel"; k++) {
  const m = mon(ia), l = [...g(city).lots].map((v, i) => +v ? [Math.hypot(lotX(i) - m.x, lotY(i) - m.y), i] : null).filter(Boolean).sort((a, b) => a[0] - b[0])[0], at = () => [lotX(l[1]), lotY(l[1])];
  await goTo(a, ia, at, 1.5, 40); for (let j = 0; j < 4 && +g(city).lots[l[1]]; j++) { await Promise.all([hit(a, 0), hit(a, 1)]); await sleep(1150); await goTo(a, ia, at, 1, 5); }
}
async function brawl() {
  const r = g(city).round;
  for (let k = 0; k < 400 && g(city).phase === "duel" && g(city).round === r; k++) {
    const m = mon(ia); if (m.d) { await ev(a, "#down", "pointerdown", 40 + k, .5, .5); continue; }
    if (g(city).heli.some(h => h.t === ia && h.in === 0)) await a.keyboard.press("h");   /* sinon les missiles finissent par lui coûter la manche */
    if (m.rage >= 100 && !m.ch && !m.b) {
      await goTo(a, ia, foe(ia), 3, 20); if (g(city).phase !== "duel") break; const f0 = frames.get("Ville").length; await ev(a, "#hold0", "pointerdown", 7, .5, .5); await ev(a, "#hold1", "pointerdown", 8, .5, .5); await until(() => mon(ia).ch || g(city).phase !== "duel", "charge"); await sleep(600); if (!blown) { await shot(a, "20-charge"); await shot(city, "20-charge"); }
      /* une capture peut durer plus longtemps que le souffle : on relit toutes les nouvelles reçues */ await until(() => frames.get("Ville").slice(f0).some(f => f.g?.m?.[ia].b) || g(city).phase !== "duel", "souffle"); await sleep(450); if (!blown) { await shot(city, "21-souffle"); await shot(a, "21-souffle"); step("souffle à quatre mains"); } blown = true; await ev(a, "#hold0", "pointerup", 7, .5, .5); await ev(a, "#hold1", "pointerup", 8, .5, .5); await sleep(1300); continue;
    }
    await goTo(a, ia, foe(ia), 1.95, 12); if (g(city).phase !== "duel") break; await Promise.all([hit(a, 0), hit(a, 1)]); await sleep(500);
  }
}
await brawl(); await until(() => g(city).phase === "pret", "K.-O."); await sleep(900); await shot(city, "30-ko"); await shot(b, "30-debris"); assert.equal(g(city).wins[ia], 1); step(`première manche : ${g(city).last.how}`);
await sleep(1500); await shot(city, "31-ko"); await sleep(3600); await shot(a, "32-manche2"); await shot(city, "32-ville"); await a.click("#rgo"); await b.click("#rgo"); await until(() => g(city).phase === "duel" && g(city).wait === 0, "manche 2"); await brawl(); await until(() => g(city).phase === "end", "fin"); await sleep(4500);
assert.ok(blown, "souffle essayé"); for (const [p, n] of [[city, "ville"], [a, "gagne"], [b, "perd"]]) await shot(p, "50-fin-" + n); step(`fin : ${g(city).wins.join(" à ")}`);
for (const p of [a, b]) for (const s of frames.get(p.who)) assert.ok(!/"lots"|"hp":\d|"token"|"m":/.test(JSON.stringify({ ...s, g: { ...s.g, last: null, st: null } })), "secret");
assert.deepEqual(await Promise.all(all.map(p => p.evaluate(() => (JSON.parse(localStorage.getItem("ng.log")) || []).length))), [1, 0, 0]); step("statistiques enregistrées une seule fois");
await city.click("text=Rejouer"); await city.waitForSelector(".salon .count:text('3 téléphones sur 3')"); await a.waitForSelector(".salon:not(.hide)"); step("retour à la salle d'attente");
await browser.close(); if (bad.size) console.log("À revoir :\n" + [...bad].join("\n")); assert.deepEqual(errors, []); console.log("TOUT EST OK");
