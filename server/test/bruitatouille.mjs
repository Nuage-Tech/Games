/*
 * Parties entières de Bruitatouille dans Chromium, avec un faux micro qui rejoue le modèle à une autre vitesse.
 * Le site doit être servi sur http://localhost:8080. Demande Playwright. Usage : node test/bruitatouille.mjs [dossier de captures]
 */
import { createRequire } from "node:module";
import assert from "node:assert/strict";
const { chromium } = createRequire(import.meta.url)("playwright");
const SITE = process.env.SITE || "http://localhost:8080", shots = process.argv[2], errors = [];
const browser = await chromium.launch({ args: ["--autoplay-policy=no-user-gesture-required"] });
/* faux micro : __mic = vitesse de lecture du modèle, "rien" = silence, "refus" = autorisation refusée */
const fake = () => {
  window.__mic = 1; window.__open = 0;
  navigator.mediaDevices.getUserMedia = async () => {
    if (window.__mic === "refus") throw new DOMException("non", "NotAllowedError");
    const c = window.__c = window.__c || new AudioContext(), d = c.createMediaStreamDestination(); await c.resume(); window.__open++;
    if (typeof window.__mic === "number" && typeof R === "object" && R && R.modele) {
      const b = c.createBuffer(1, R.modele.x.length, R.modele.sr), n = c.createBufferSource(); b.copyToChannel(R.modele.x, 0); n.buffer = b; n.playbackRate.value = window.__mic; n.connect(d); n.start(c.currentTime + 2.1);
    }
    const t = d.stream.getTracks()[0], stop = t.stop.bind(t); t.stop = () => { window.__open--; stop(); }; return d.stream;
  };
};
async function open(names, opts, size) {
  const ctx = await browser.newContext({ viewport: size || { width: 390, height: 844 }, deviceScaleFactor: shots ? 2 : 1, hasTouch: true });
  await ctx.addInitScript(fake);
  await ctx.addInitScript(([n, o]) => { if (localStorage.getItem("ng.group")) return; localStorage.setItem("ng.group", JSON.stringify(n)); localStorage.setItem("ng.players", JSON.stringify(n.map((x, c) => ({ n: x, t: 1, c })))); for (const k in o) localStorage.setItem("ng.opt.bruitatouille." + k, o[k]); }, [names, opts]);
  const p = await ctx.newPage(); p.setDefaultTimeout(20000); p.on("pageerror", e => errors.push(e.message)); p.on("console", m => { if (m.type() === "error") errors.push(m.text()); });
  await p.goto(SITE + "/bruitatouille.html"); await p.waitForFunction(() => D.length);
  await p.evaluate(() => { D = D.filter(s => ["r03", "r04", "r19", "r20", "r25", "r28", "r36", "r37", "s02", "s12"].includes(s.id)); });      /* sons courts : ils passent à leur vraie durée */
  return p;
}
const done = {}, snap = async (p, n) => {
  const w = await p.evaluate(() => [document.documentElement.scrollWidth, innerWidth]); assert.ok(w[0] <= w[1], n + " déborde");
  if (shots && !done[n]) { done[n] = 1; await p.waitForTimeout(350); await p.screenshot({ path: `${shots}/${n}.png` }); }
};
const on = p => p.evaluate(() => SCREENS.find(s => !document.getElementById(s).classList.contains("hide")));
/** Joue jusqu'à la fin ; rend les consignes vues. rate(joueur) : vitesse de la prise. */
async function play(p, rate, forced) {
  await p.click("#start"); const seen = []; let n = 0;
  for (;;) {
    await p.waitForFunction(() => ["listen", "pass", "take", "replay", "vote", "result", "end"].some(s => !document.getElementById(s).classList.contains("hide")));
    const s = await on(p); assert.ok(++n < 400, "partie sans fin");
    if (s === "listen") { if (await p.isDisabled("#lgo")) { await p.click("#lpot"); await p.waitForTimeout(250); await snap(p, "ecoute"); } await p.waitForSelector("#lgo:not(:disabled)"); await p.click("#lgo"); }
    else if (s === "pass") { await snap(p, "passage"); await p.click("#ready"); }
    else if (s === "take") {
      const who = await p.textContent("#twho b"); await p.evaluate(r => window.__mic = r, rate(who));
      if (await p.getAttribute("#tpot", "data-i") === "play") await p.click("#tpot");
      await p.waitForSelector("#tpot[data-i=mic]"); await snap(p, "avant-prise"); await p.click("#tpot"); await p.waitForSelector("#tpot[data-i=num]");
      await p.waitForSelector("#tpot[data-i=halt]"); await p.waitForTimeout(500); await snap(p, "prise");
      await p.waitForFunction(w => document.getElementById("take").classList.contains("hide") || document.querySelector("#twho b").textContent !== w || document.getElementById("tpot").dataset.i === "mic", who);
      assert.equal(await p.evaluate(() => window.__open), 0, "micro resté ouvert"); assert.notEqual(await on(p) === "take" && await p.textContent("#ttell"), "Je n’ai rien entendu. Recommence, plus fort et plus près du micro.");
    } else if (s === "replay") {
      const k = await p.evaluate(() => R.k); seen.push(k || "-"); assert.ok(await p.isDisabled("#rvote"));
      if (k !== "chaine") assert.ok(!await p.evaluate(() => P.some(n => document.getElementById("replay").textContent.includes(n))), "un nom est visible");
      await snap(p, "reecoute" + (k && "-" + k)); await p.click("#rall"); await p.waitForSelector("#rvote:not(:disabled)", { timeout: 60000 }); await p.click("#rvote");
    } else if (s === "vote") {
      const me = await p.textContent("#vwho b"), q = await p.textContent("#vq"); await p.click("#vlist .pick:not(:disabled) >> nth=0"); await snap(p, q.startsWith("Qui") ? "vote-qui" : q.startsWith("Laq") ? "vote-vrai" : "vote-drole"); void me;
      if (q.startsWith("Qui")) await p.evaluate(() => { const v = P.find(x => x === document.querySelector("#vwho b").textContent), i = P.filter(x => x !== v).indexOf(R.target[v]); document.querySelectorAll("#vlist .pick")[i].click(); });
      await p.click("#vok");
    } else if (s === "result") { await snap(p, "resultat" + (await p.evaluate(() => R.k && "-" + R.k))); await p.click("#snext"); }
    else return seen;
    await p.waitForTimeout(20);
  }
}
const N4 = ["Camille", "Sacha", "Noé", "Inès"], speed = { Camille: 1, Sacha: .88, Noé: 1.15, Inès: .6 };
await Promise.all([
  (async () => {      /* partie normale : deux manches spéciales, points cohérents, voix effacées */
    const p = await open(N4, { n: 3 }); if (shots) await p.screenshot({ path: shots + "/depart.png" });
    await p.evaluate(() => { const o = plan; plan = n => ["", "envers", "faux"]; }); await p.evaluate(() => plan(3));
    const seen = await play(p, w => speed[w]); assert.deepEqual(seen, ["-", "envers", "faux"]); await snap(p, "fin");
    const r = await p.evaluate(() => ({ pts: g.pts, m: g.m, log: JSON.parse(localStorage.getItem("ng.log")), keys: Object.values(localStorage).join("").length, R }));
    assert.equal(r.log.length, 1); assert.equal(r.R, null); assert.ok(r.m.Camille.note > r.m.Inès.note, "la meilleure imitation doit avoir la meilleure note " + JSON.stringify(r.m)); assert.equal(r.m.Sacha.devine >= 2, true); assert.ok(r.keys < 4000, "rien de la voix n'est enregistré");
    await p.click("#menu"); assert.equal(await p.evaluate(() => g), null); assert.equal(await on(p), "setup"); console.log("partie normale :", JSON.stringify(r.pts));
  })(),
  (async () => {      /* chaîne, chuchotement, bouche fermée, petit écran ; puis départage forcé */
    const p = await open(["Jean-Christophe", "Marie-Madeleine", "Bo"], { n: 3 }, { width: 360, height: 640 });
    await p.evaluate(() => { plan = () => ["chaine", "chuchote", "fermee"]; });
    await p.evaluate(() => { const o = finish; window.__duel = 0; const r = result; result = function () { r(); if (g.n === 2) P.forEach(x => g.pts[x] = 10); if (g.n === 2) { const b = document.getElementById("snext"); b.textContent = "Départager les premiers"; b.onclick = () => { window.__duel = 1; g.n++; round(P.slice()); }; } }; void o; });
    const seen = await play(p, () => 1.1); assert.deepEqual(seen, ["chaine", "chuchote", "fermee"]);
    const r = await p.evaluate(() => ({ d: window.__duel, pts: Object.values(g.pts).sort(), t: document.getElementById("rank").textContent })); assert.equal(r.d, 1); assert.deepEqual(r.pts, [10, 10, 11]); assert.match(r.t, /Départage/); console.log("départage : bon");
  })(),
  (async () => {      /* micro refusé puis autorisé, silence, page quittée pendant une prise */
    const p = await open(N4, {}); await p.evaluate(() => window.__mic = "refus"); await p.click("#start"); await p.waitForSelector("#refus:not(.hide)"); await snap(p, "micro-refuse");
    await p.evaluate(() => { window.__mic = "rien"; plan = n => Array(n).fill(""); }); await p.click("#retry"); await p.click("#lpot"); await p.waitForSelector("#lgo:not(:disabled)"); await p.click("#lgo"); await p.click("#ready"); await p.click("#tpot");
    await p.waitForFunction(() => document.getElementById("ttell").textContent.startsWith("Je n’ai rien"));
    await p.click("#tpot"); await p.waitForSelector("#tpot[data-i=halt]"); await p.evaluate(() => { Object.defineProperty(document, "hidden", { value: true, configurable: true }); document.dispatchEvent(new Event("visibilitychange")); });
    await p.waitForFunction(() => document.getElementById("ttell").textContent.startsWith("Prise interrompue")); assert.equal(await p.evaluate(() => window.__open), 0);
    await p.evaluate(() => window.__mic = "refus"); await p.click("#tpot"); await p.waitForSelector("#refus:not(.hide)"); await p.evaluate(() => window.__mic = 1); await p.click("#retry"); await p.waitForSelector("#take:not(.hide)"); console.log("micro refusé, silence, interruption : bon");
  })()
]);
await browser.close(); assert.deepEqual(errors, []); console.log("Bruitatouille : tout est bon");
