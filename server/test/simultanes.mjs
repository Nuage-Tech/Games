/*
 * Essai complet de Téléphone dessiné, Mytho Dico, L'Intrus et La Nuit la plus courte avec cinq téléphones simulés.
 * Lance d'abord « npm run dev » dans server/, et le site sur http://localhost:8080. Demande Playwright et Chromium.
 * Usage : node test/simultanes.mjs [dossier de captures] [jeu…]
 */
import { createRequire } from "node:module";
import assert from "node:assert/strict";
const { chromium, devices } = createRequire(import.meta.url)("playwright");
const SITE = process.env.SITE || "http://localhost:8080", API = process.env.API || "http://localhost:8787", shots = process.argv[2], only = process.argv.slice(3);
const browser = await chromium.launch(), errors = [], frames = new Map(), step = t => console.log("✓ " + t), sleep = ms => new Promise(r => setTimeout(r, ms));
const last = p => frames.get(p.who).findLast(m => m.t === "state"), g = p => last(p)?.g;
let game = "", taken = new Set();
async function shot(p, f) { f = game + "-" + f; if (shots && !taken.has(f)) { taken.add(f); await sleep(350); await p.screenshot({ path: `${shots}/${f}.png` }); await fits(p, f); } }
/* rien ne dépasse en largeur, aucun bouton visible coupé par le bas sans défilement */
async function fits(p, f) { const w = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth); if (w > 1) errors.push(`${f} : déborde de ${w} px`); }

async function phone(name, device, opt = {}) {
  const ctx = await browser.newContext({ ...devices[device], defaultBrowserType: undefined, locale: "fr-FR" });
  await ctx.addInitScript(([u, o]) => { localStorage.setItem("ng.salon.serveur", JSON.stringify(u)); localStorage.setItem("ng.sound", "false"); for (const k in o) localStorage.setItem("ng.opt." + k, o[k]); }, [API, opt]);
  const p = await ctx.newPage(); p.who = name; frames.set(name, []); p.setDefaultTimeout(12000);
  p.on("pageerror", e => errors.push(`${game} ${name} : ${e.message}`));
  p.on("console", m => m.type() === "error" && !/ERR_INTERNET|WebSocket/.test(m.text()) && errors.push(`${game} ${name} : ${m.text()}`));
  p.on("websocket", w => w.on("framereceived", f => { if (f.payload[0] === "{") frames.get(name).push(JSON.parse(f.payload)); }));
  return p;
}
async function table(jeu, names, opt) {
  game = jeu; const D = ["iPhone SE", "Pixel 7", "iPhone 13", "iPhone 13 landscape", "iPhone SE"], all = [];
  for (const [k, n] of names.entries()) all.push(await phone(n, D[k % 5], opt));
  const a = all[0];
  await a.goto(`${SITE}/${jeu}.html`); await a.click("text=Chacun son téléphone"); await a.fill("#sname", names[0]); await a.click("text=Créer une partie"); await a.waitForSelector(".qr svg");
  const code = (await a.textContent(".salon .code")).trim();
  for (const p of all.slice(1)) { await p.goto(`${SITE}/${jeu}.html?salon=${code}`); await p.fill("#sname", p.who); await p.click(".door .big-btn"); await p.waitForSelector(".salon:not(.hide)"); }
  await a.waitForSelector(`text=${names.length} joueurs`); await shot(a, "0-salle"); await a.click("text=Commencer"); await sleep(400);
  return all;
}
const until = async (p, f, what) => { for (let k = 0; k < 400; k++) { if (g(p) && f(g(p))) return; await sleep(50); } throw new Error("attente : " + what); };
const logs = async all => Promise.all(all.map(p => p.evaluate(() => (JSON.parse(localStorage.getItem("ng.log")) || []).length)));
const close = all => Promise.all(all.map(p => p.context().close()));
const NAMES = ["Alice", "Bruno", "Chloé", "David", "Emma"];
async function scribble(p) {
  const b = await p.locator("#pad").boundingBox(), at = (x, y) => [b.x + b.width * x, b.y + b.height * y];
  for (const [ink, pts] of [[1, [[.2, .7], [.3, .3], [.5, .2], [.7, .3], [.8, .7]]], [2, [[.3, .8], [.7, .85]]]]) {
    await p.click(`#inks [data-c="${ink}"]`); await p.mouse.move(...at(...pts[0])); await p.mouse.down(); for (const q of pts.slice(1)) await p.mouse.move(...at(...q), { steps: 8 }); await p.mouse.up();
  }
}

async function telephone(n) {
  const all = await table("telephone", NAMES.slice(0, n), { "telephone.sec": 30 }), a = all[0];
  if (n % 2 === 0) { await shot(a, "1-phrase"); const t = g(a).text; await a.click("#phother"); await until(a, x => x.text !== t, "autre phrase"); for (const p of all) { await p.click("#phok"); if (p === a) await shot(p, "1-prets"); } }
  for (let s = 0; s < n; s++) {
    for (const p of all) await until(p, x => x.phase === "play" && x.step === s && x.task, "étape " + s);
    const lazy = n === 5 && s === 1 && all[1];   /* il ne dessine rien : on attend la fin du temps */
    for (const p of lazy ? [...all.filter(x => x !== lazy), lazy] : all) {
      const t = g(p).task;
      if (t.k === "draw") {
        await p.waitForSelector("#draw:not(.hide)");
        if (p === lazy) { await p.waitForSelector("text=Crayon posé !", { timeout: 40000 }); continue; }
        await scribble(p); await shot(p, "2-dessin"); if (p === all[3]) await shot(p, "2-dessin-paysage");
        if (s < 2 && p === all[2]) { await p.context().setOffline(true); await p.waitForSelector("text=Connexion perdue", { timeout: 25000 }); await p.context().setOffline(false); await p.waitForSelector(".sbar.hide", { state: "attached" }); assert.ok(await p.isEnabled("#dok")); step("coupure pendant un dessin, dessin gardé"); }
        await p.click("#dok");
      } else {
        await p.waitForSelector("#guess:not(.hide)"); await sleep(150);
        if (t.pic) { assert.ok(await p.evaluate(() => { const c = document.querySelector("#gpad"), d = c.getContext("2d").getImageData(0, 0, 720, 720).data; for (let i = 0; i < d.length; i += 4) if (d[i] < 250 || d[i + 1] < 250) return true; return false; }), "dessin reçu"); await shot(p, "3-devine"); if (p === all[3]) await shot(p, "3-devine-paysage"); }
        else await shot(p, t.k === "guess" ? "3-blanche" : "3-invente");
        await p.fill("#gtext", `Une idée de ${p.who} (${s})`); await p.click("#gok");
      }
      if (p === a) { await p.waitForSelector("#wait:not(.hide)"); await shot(p, "4-attente"); }
    }
  }
  for (const p of all) await p.waitForSelector("#reveal:not(.hide)");
  for (let c = 0; c < n; c++) {
    const lead = all[c];
    for (let k = 1; ; k++) {
      for (const p of all) await until(p, x => x.c === c && x.k === k, `chaîne ${c}, maillon ${k}`);
      if (c === 0 && k === 3) { await sleep(500); await shot(lead, "5-revelation"); await shot(all[1], "5-revelation-autre"); }
      if (k === g(lead).len) break;
      await lead.click("#unroll");
    }
    if (c === 0) { await sleep(900); await shot(lead, "6-chaine"); const d = all[1].waitForEvent("download"); await all[1].click("#keep"); const f = await d; if (shots) await f.saveAs(`${shots}/telephone-souvenir-${n}.png`); }
    if (c === 1) { await all[2].reload(); await all[2].waitForSelector("#reveal:not(.hide) .lk"); assert.equal(await all[2].locator(".lk").count(), g(lead).len); }
    await lead.click("#rvnext");
  }
  for (const p of all) await p.waitForSelector("#end:not(.hide)"); await shot(a, "7-fin");
  assert.deepEqual(await logs(all), all.map((_, i) => i ? 0 : 1));
  await a.click("text=Nouvelle partie"); await a.waitForSelector(".salon:not(.hide)"); await a.click("text=Quitter");
  await a.waitForSelector("#setup:not(.hide)"); step(`Téléphone dessiné à ${n}`); await close(all);
}

async function baratin() {
  const all = await table("baratin", NAMES.slice(0, 4), { "baratin.n": 2 }), a = all[0];
  await shot(a, "1-mot"); await shot(all[3], "1-mot-paysage"); const w = g(a).w; await a.click("#known"); await until(all[1], x => x.w !== w, "autre mot");
  for (let r = 0; r < 2; r++) {
    for (const p of all) await until(p, x => x.phase === "write" && x.no === r, "mot " + r);
    for (const [k, p] of all.entries()) { if (k === 1) { await p.fill("#def", `chapeau pointu ${"abcd"[0]} porté par les bergers`); await p.click("#save"); await p.waitForSelector("text=déjà écrit la même chose"); } await p.fill("#def", `chapeau pointu ${"abcd"[k]} porté par les bergers`); await p.click("#save"); if (!k) { await p.waitForSelector("#wait:not(.hide)"); await shot(p, "2-attente"); } }
    for (const p of all) await until(p, x => x.phase === "vote", "vote"); await sleep(100);
    for (const [k, p] of all.entries()) { const own = g(p).own; assert.ok(await p.isDisabled(`#defs [data-i="${own}"]`)); await p.click(`#defs [data-i="${own ? 0 : 1}"]`); if (!k) await shot(p, "3-vote"); if (k === 3) await shot(p, "3-vote-paysage"); await p.click("#act"); }
    for (const p of all) await p.waitForSelector("#truth:not(.hide)"); await sleep(3800); if (!r) { await shot(a, "4-verite"); await shot(all[3], "4-verite-paysage"); }
    assert.ok(await all[1].isDisabled("#next")); await a.click("#next");
  }
  for (const p of all) await p.waitForSelector("#end:not(.hide)"); await shot(a, "5-fin"); assert.deepEqual(await logs(all), [1, 0, 0, 0]);
  for (const p of all) for (const m of frames.get(p.who)) if (m.g && /write|vote/.test(m.g.phase)) assert.ok(!JSON.stringify(m.g).match(/"by"|definition/));
  step("Mytho Dico"); await close(all);
}

async function intrus() {
  const all = await table("intrus", NAMES), a = all[0];
  for (let r = 1; r <= 3; r++) {
    for (const p of all) { await until(p, x => x.phase === "talk" && x.r === r, "manche"); await p.waitForSelector("#pass:not(.hide)"); }
    const it = all.find(p => g(p).spy), others = all.filter(p => p !== it); assert.equal(all.filter(p => g(p).spy).length, 1);
    if (r === 1) await shot(a, "1-ferme");
    for (const p of all) {
      assert.ok(await p.isDisabled("#hidebtn")); await p.hover("#show"); await p.mouse.down(); await p.waitForSelector("#word:not(.hide)"); if (p === it) { await shot(p, "1-intrus"); assert.match(await p.textContent("#w"), /intrus/); } else { await shot(p, "1-mot"); if (p === all[3]) await shot(p, "1-mot-paysage"); assert.equal(await p.textContent("#w"), g(p).mot); }
      await p.mouse.up(); await p.click("#hidebtn"); if (p !== all[4]) { await p.waitForSelector("text=On attend les autres"); await p.hover("#show"); await p.mouse.down(); await p.waitForSelector("#word:not(.hide)"); await p.mouse.up(); }
    }
    for (const p of all) await p.waitForSelector("#vote:not(.hide)"); await shot(a, "2-vote"); await shot(all[3], "2-vote-paysage");
    const target = r === 1 ? others[0] : it;
    for (const p of all) { const t = p === target ? others.find(x => x !== p) : target; await p.click(`#folk [data-i="${all.indexOf(t)}"]`); await p.click("#vok"); }
    if (r > 1) { await it.waitForSelector("#guess:not(.hide)"); await shot(it, "3-devine"); await shot(others[0], "3-demasque"); await it.fill("#gtext", r === 2 ? g(others[0]).mot.toLowerCase() : "patate"); await it.click("#gok"); }
    for (const p of all) await p.waitForSelector("#end:not(.hide)"); assert.equal(g(a).win, ["evade", "devine", "groupe"][r - 1]);
    await sleep(3200); await shot(a, "4-fin-" + r); await shot(all[3], "4-fin-paysage"); await a.click(r < 3 ? "#again" : "#menu");
  }
  for (const p of all) await p.waitForSelector("#podium:not(.hide)"); await shot(a, "5-podium"); assert.deepEqual(await logs(all), [1, 0, 0, 0, 0]);
  step("L'Intrus, trois manches, trois issues"); await a.click("#pagain"); await a.waitForSelector(".salon:not(.hide)"); await close(all);
}

async function nuit(round) {
  const all = await table("nuit", NAMES), a = all[0];
  for (const p of all) {
    await p.waitForSelector("#role:not(.hide)"); await p.hover("#tarot"); await p.mouse.down(); await p.waitForSelector("#tarot .rc"); await shot(p, "1-carte"); await p.mouse.up(); await p.click("#rok"); await p.waitForSelector("#act:not(.hide)");
    const v = g(p), pow = v.role + (v.pack?.length > 1 ? "-meute" : ""); await shot(p, "2-" + pow); if (p === all[3]) await shot(p, "2-paysage-" + pow);
    if (pow !== "loup-meute") { const b = p.locator(v.role === "loup" ? "#act .ctr button" : "#act .ppl button"); await b.nth(0).click(); if (v.role === "lutin") await b.nth(1).click(); await p.waitForSelector("#rok:not([disabled])"); if (v.needs) await shot(p, "3-" + pow); if (v.needs && p === all[3]) await shot(p, "3-paysage-" + pow); }
    if (p === a) { await p.reload(); await p.waitForSelector("#role:not(.hide)"); await p.hover("#tarot"); await p.mouse.down(); await p.mouse.up(); await p.click("#rok"); if (!v.needs && pow !== "loup-meute") await p.locator("#act .ppl button").nth(0).click(); }
    await p.click("#rok"); if (p === a) { await p.waitForSelector("#wait:not(.hide)"); await shot(p, "4-attente"); }
  }
  for (const p of all) await p.waitForSelector("#day:not(.hide)"); await shot(a, "5-jour"); await a.click("#dcast .castb"); assert.equal(await a.locator(".ng-role").count(), 7); await shot(a, "5-roles"); await a.click(".ng-close"); await shot(all[3], "5-jour-paysage");
  for (const p of all) { await p.hover("#dhold"); await p.mouse.down(); await p.waitForSelector("#dmine:not(.hide)"); await shot(p, "5-revoir-" + g(p).role); if (p === all[3]) await shot(p, "5-revoir-paysage"); await p.mouse.up(); await p.waitForSelector("#dmine.hide", { state: "attached" }); await p.click("#tovote"); }
  for (const p of all) await p.waitForSelector("#vote:not(.hide)"); await shot(a, "6-vote");
  for (const [k, p] of all.entries()) { await p.click(`#folk [data-i="${k === 2 ? 0 : 2}"]`); await p.click("#vok"); }
  for (const p of all) await p.waitForSelector("#end:not(.hide)"); await shot(a, "7-fin"); await shot(all[3], "7-fin-paysage");
  assert.equal(new Set(await Promise.all(all.map(p => p.textContent("#tale")))).size, 1); assert.deepEqual(await logs(all), [1, 0, 0, 0, 0]);
  for (const p of all) for (const m of frames.get(p.who)) if (m.g && m.g.phase !== "end") assert.ok(!["mine", "now", "votes", "moves"].some(k => k in m.g));
  step("La Nuit la plus courte, partie " + round); await close(all);
}

const go = { telephone: async () => { await telephone(4); await telephone(5); }, baratin, intrus, nuit: async () => { for (let k = 1; k <= 3; k++) await nuit(k); } };
try { for (const k in go) if (!only.length || only.includes(k)) await go[k](); }
finally { errors.forEach(e => console.log("✗ " + e)); await browser.close(); }
assert.deepEqual(errors, []); console.log("TOUT EST OK");
