/*
 * Essai complet de L'Équipage avec cinq téléphones simulés, d'un salon à la fin du vol (environ deux minutes).
 * Lance d'abord « npm run dev » dans server/, et le site sur http://localhost:8080. Demande Playwright et Chromium.
 * Usage : node test/equipage.mjs [dossier de captures]
 */
import { createRequire } from "node:module";
import assert from "node:assert/strict";
import { POSTES, phrase } from "../src/jeux/equipage-postes.js";
const { chromium, devices } = createRequire(import.meta.url)("playwright");
const SITE = process.env.SITE || "http://localhost:8080", API = process.env.API || "http://localhost:8787", shots = process.argv[2];
const browser = await chromium.launch(), errors = [], frames = new Map(), done = new Set(), seen = new Set();
const CTL = Object.fromEntries(POSTES.flatMap(p => p.c.map(c => [c.n, c])));
const step = t => console.log("✓ " + t), sleep = ms => new Promise(r => setTimeout(r, ms));
const st = p => frames.get(p.who).at(-1), g = p => st(p)?.g;
async function shot(p, f) { if (shots && !done.has(f)) { done.add(f); await p.screenshot({ path: `${shots}/${f}.png` }); } }

async function phone(name, device, opt = {}) {
  const ctx = await browser.newContext({ ...devices[device], defaultBrowserType: undefined, locale: "fr-FR" });
  await ctx.addInitScript(([u, o]) => { localStorage.setItem("ng.salon.serveur", JSON.stringify(u)); localStorage.setItem("ng.sound", "false"); for (const k in o) localStorage.setItem("ng.opt.equipage." + k, o[k]); }, [API, opt]);
  const p = await ctx.newPage(); p.who = name; frames.set(name, []); p.setDefaultTimeout(15000);
  p.on("pageerror", e => errors.push(name + " : " + e.message));
  p.on("console", m => m.type() === "error" && !/ERR_INTERNET|WebSocket/.test(m.text()) && errors.push(name + " : " + m.text()));
  p.on("websocket", w => w.on("framereceived", f => { if (f.payload[0] === "{") frames.get(name).push(JSON.parse(f.payload)); }));
  return p;
}
/* Rien ne doit dépasser de l'écran pendant le vol */
async function fits(p) {
  const bad = await p.evaluate(() => {
    const W = innerWidth, H = innerHeight, out = [];
    document.querySelectorAll("#fly .ticket,#fly .ctl,#fly .foot button:not(.hide)").forEach(e => { const r = e.getBoundingClientRect(); if (r.left < -1 || r.right > W + 1 || r.bottom > H + 1) out.push(e.className + " " + Math.round(r.bottom) + "/" + H); });
    document.querySelectorAll("#fly .ctl").forEach(e => { if (e.querySelector(".cover")) return; for (const c of e.children) { const r = c.getBoundingClientRect(), t = e.getBoundingClientRect(); const x = c.querySelector("span"); if (x && x.getBoundingClientRect().right > r.right) out.push("texte coupé : " + e.textContent); if (r.top < t.top - 1 || r.bottom > t.bottom + 1 || c.scrollWidth > c.clientWidth + 2) out.push("coupé : " + e.textContent); } });
    const s = document.querySelector("#say"); if (s.getBoundingClientRect().height > document.querySelector("#order").clientHeight - 8) out.push("consigne trop longue : " + s.textContent);
    return out;
  });
  bad.forEach(b => seen.add(p.who + " " + b));
}

const all = [];
for (const [n, d] of [["Alice", "iPhone SE"], ["Bruno", "Pixel 7"], ["Chloé", "iPhone 13"], ["David", "iPhone 13 landscape"], ["Emma", "iPhone SE"]]) all.push(await phone(n, d, { legs: 4, sab: 2, hard: 0 }));
const [a, b, c, d, e] = all;
await a.goto(`${SITE}/equipage.html`); await shot(a, "01-entree");
await a.fill("#sname", "Alice"); await a.click("text=Créer une partie"); await a.waitForSelector(".qr svg");
const code = (await a.textContent(".salon .code")).trim(); assert.match(code, /^[A-Z]{4}$/); assert.ok(await a.isDisabled(".salon .big-btn"));
await Promise.all(all.slice(1).map(async p => { await p.goto(`${SITE}/equipage.html?salon=${code}`); await p.fill("#sname", p.who); await p.click(".door .big-btn"); }));
await a.waitForSelector("text=5 joueurs"); await a.waitForSelector("text=Un saboteur se cache à bord"); await shot(a, "02-salle"); step("salon " + code + ", cinq téléphones");
await a.click("text=Commencer"); for (const p of all) await p.waitForSelector("#role:not(.hide)");
const sab = all.find(p => g(p).sabo); assert.equal(all.filter(p => g(p).sabo).length, 1);
await a.hover("#rhold"); await a.mouse.down(); await a.waitForSelector("#rhold.held"); await shot(a, "03-role"); await a.mouse.up(); assert.match(await a.textContent("#rtext"), /Maintiens/);
await Promise.all(all.map(p => p.click("#role .ready"))); step("rôles, un seul saboteur");

async function crew(p) {   /* un joueur qui entend tout et exécute vite */
  while (g(p)?.phase === "fly") {
    await sleep(60); const v = g(p); if (v?.phase !== "fly" || v.wait > 0 && st(p) === frames.get(p.who).at(-1) && await p.isVisible("#count")) continue;
    try {
      if (v.ev?.k === "orage") { await shot(p, "ev-orage-" + p.who); await p.hover("#grip", { timeout: 800 }); await p.mouse.down(); await p.waitForSelector("#gust.hide", { state: "attached", timeout: 11000 }); await p.mouse.up(); continue; }
      if (v.ev) await shot(p, "ev-" + v.ev.k + "-" + p.who);
      if (v.leak) { await shot(p, "fuite"); await p.hover("#leak", { timeout: 800 }); await p.mouse.down(); await p.waitForSelector("#leak.hide", { state: "attached", timeout: 4500 }).catch(() => {}); await p.mouse.up(); continue; }
      if (v.order) { await shot(p, `vol-${v.leg + 1}-${p.who}`); if (v.order.trap) await shot(p, "piege"); if (!p.fit || p.fit !== v.order.id) { p.fit = v.order.id; await fits(p); } }
      for (const r of all) {
        const o = g(r)?.order; if (r === p || !o || o.trap) continue;
        const k = v.board.findIndex(x => { const q = CTL[x.n]; return [0, 1, 2, 3, 4, 5].some(n => (q.w ? n < q.w.length : n) && phrase(q, n) === o.say); }); if (k < 0) continue;
        const q = CTL[v.board[k].n], want = [0, 1, 2, 3, 4, 5].find(n => (q.w ? n < q.w.length : n) && phrase(q, n) === o.say), t = p.locator(`.ctl[data-c="${k}"]`);
        for (let n = 0; n < 12 && await t.locator(".cover").count(); n++) { if (await t.locator(".out").count()) await shot(p, "panne"); await t.locator(".cover").last().click({ timeout: 600 }).catch(() => {}); }
        if (q.t === "l") await t.locator(`[data-v="${want}"]`).click({ timeout: 600 });
        else if (q.t === "c") for (let n = 0; n < 3 && (await t.locator(".dial span").textContent()) !== q.w[want]; n++) await t.locator(".dial").click({ timeout: 600 });
        else { for (let n = 0; n < (q.t === "m" ? want : 1); n++) await t.locator("button").first().click({ timeout: 600 }); if (q.t === "m") await sleep(950); }
        await sleep(120); break;
      }
    } catch (x) { if (!/Timeout|intercepts/.test(x.message)) throw x; }
  }
}
let used = 0;
async function saboteur(p) {   /* passe par le carnet, comme un vrai joueur */
  while (g(p)?.phase === "fly") {
    await sleep(500); if (!g(p)?.charge || used > 3 || g(p).ev) continue;
    try { await p.click("#bookbtn", { timeout: 800 }); await p.click("#kwho [data-i]:not([data-i='" + st(p).me + "'])", { timeout: 800 }); await shot(p, "carnet-saboteur");
      await p.click(`#ktools [data-k=${["panne", "parasite", "fuite", "panne"][used]}]`, { timeout: 800 }); used++; } catch { await p.click("#kclose", { timeout: 500 }).catch(() => {}); }
  }
}
const phase = async (...x) => { for (let i = 0; i < 400 && !all.every(p => x.includes(g(p)?.phase)); i++) await sleep(50); assert.ok(x.includes(g(a).phase), g(a).phase); };
for (let leg = 0; leg < 4; leg++) {
  await phase("brief"); await shot(b, `etape-${leg + 1}`); if (leg === 1) { assert.match(await b.textContent("#bverdict"), /en cabine/); await shot(a, "verdict"); }
  await Promise.all(all.map(p => p.click("#brief .ready"))); await phase("fly");
  for (const p of all) if (p !== sab) { await p.click("#bookbtn", { timeout: 6000 }); assert.equal(await p.locator("#ktools .tool").count(), leg === 1 && g(p).jail === st(p).me ? 0 : 1); await p.click("#kclose"); }
  if (leg === 2) { await c.context().setOffline(true); await c.waitForSelector("text=Connexion perdue", { timeout: 30000 }); await c.context().setOffline(false); await c.waitForSelector(".sbar.hide", { state: "attached" }); await c.waitForSelector("#fly:not(.hide)"); step("coupure en plein vol, puis retour à son poste"); }
  await Promise.all([...all.filter(p => p !== sab || leg % 2).map(crew), saboteur(sab)]);
  step(`étape ${leg + 1} : ${g(a).phase}, altitude ${g(a).alt}, région ${g(a).region}`);
  if (g(a).phase === "final" || leg === 3) break;
  await phase("report"); const cap = all.find(p => st(p).me === g(p).cap); await shot(cap, "escale-capitaine"); await shot(all.find(p => p !== cap), "escale");
  await cap.click("#perks button"); await phase("vote");
  await Promise.all(all.map(p => p.click(p === b ? '#who [data-v="-1"]' : leg ? '#who [data-v="-1"]' : p === c ? '#who [data-v="1"]' : '#who [data-v="2"]')));
  await shot(a, `vote-${leg + 1}`); await Promise.all(all.map(p => p.click("#cast")));
}
await phase("final"); await shot(a, "accusation"); const si = st(sab).me;
await Promise.all(all.map(async p => { await p.click(`#who [data-v="${p === sab ? -1 : si}"]`); await p.click("#cast"); }));
await phase("end"); await sleep(2300); await shot(a, "fin"); await shot(d, "fin-paysage");
assert.equal(g(a).found, true); assert.equal(g(a).sab, si); step("accusation finale juste, " + g(a).result);

/* aucun téléphone n'a reçu le rôle des autres ni la cause d'un incident avant la fin */
for (const [who, list] of frames) for (const m of list) {
  const t = JSON.stringify(m); assert.ok(!t.includes("token"));
  if (m.g && m.g.phase !== "end") assert.ok(!("sab" in m.g) && !("caused" in m.g) && m.g.sabo === (who === sab.who) && (who === sab.who || !("charge" in m.g)), who);
}
step("aucun secret reçu avant la fin");
assert.deepEqual(await Promise.all(all.map(p => p.evaluate(() => (JSON.parse(localStorage.getItem("ng.log")) || []).length))), [1, 0, 0, 0, 0]); step("statistiques enregistrées une seule fois");
await a.click("text=Nouvelle partie"); await a.waitForSelector("text=5 joueurs"); step("retour à la salle d'attente");
await browser.close();
if (seen.size) console.log("À revoir :\n" + [...seen].join("\n"));
assert.deepEqual(errors, []); console.log("TOUT EST OK");
