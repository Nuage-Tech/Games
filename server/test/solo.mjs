/*
 * Essai complet du mode « Un seul téléphone » : une partie entière d'Un seul écho, Mots en l'air, Quatre-quarts, Les Mousses de l'espace et La Guerre des toits (à deux et à trois).
 * Le site doit être servi sur http://localhost:8080 ; aucun serveur de salons n'est nécessaire. Demande Playwright et Chromium.
 * Usage : node test/solo.mjs [dossier de captures] [jeu] [appareil]
 */
import { createRequire } from "node:module";
import assert from "node:assert/strict";
const { chromium, devices } = createRequire(import.meta.url)("playwright");
const SITE = process.env.SITE || "http://localhost:8080", shots = process.argv[2], ONLY = process.argv[3], DEVICE = process.argv[4] || "iPhone SE";
const browser = await chromium.launch(), errors = [], bad = new Set(), NAMES = ["Alice", "Bruno", "Chloé", "Jean-Christophe", "Emma", "Farid"];
const step = t => console.log("✓ " + t), pick = a => a[Math.floor(Math.random() * a.length)];

/** Ouvre un jeu, ajoute les joueurs et lance la partie. */
async function open(game, players, opts = {}) {
  const ctx = await browser.newContext({ ...devices[DEVICE], defaultBrowserType: undefined, locale: "fr-FR", reducedMotion: "reduce" });
  await ctx.addInitScript(o => { localStorage.setItem("ng.sound", "false"); for (const k in o) localStorage.setItem("ng.opt." + k, JSON.stringify(o[k])); }, opts);
  const p = await ctx.newPage(); p.game = game; p.shot = new Set(); p.setDefaultTimeout(8000);
  p.on("pageerror", e => errors.push(`${game} : ${e.message}`)); p.on("console", m => m.type() === "error" && errors.push(`${game} : ${m.text()}`));
  await p.goto(`${SITE}/${game}.html`); await p.click("text=Un seul téléphone");
  for (const n of NAMES.slice(0, players)) { assert.ok(n === "Alice" || n === "Bruno" && game === "mousses" || !(await p.isDisabled("#start")) || players > 1); await p.fill("#name", n); await p.press("#name", "Enter"); }
  await look(p, "entree"); await p.click("#start"); await p.waitForFunction(() => document.querySelector("#setup").classList.contains("hide"));
  return p;
}
const part = p => p.evaluate(g => { const x = JSON.parse(localStorage.getItem("ng.solo." + g)); return x && x.g; }, p.game);
const on = (p, sel) => p.evaluate(q => { const e = document.querySelector(q); return !!e && !e.closest(".hide") && e.offsetWidth > 0; }, sel);
/** Rien ne dépasse sur les côtés et aucun bouton ne coupe son texte ; une capture par écran. */
async function look(p, where) {
  if (p.shot.has(where)) return; p.shot.add(where);
  (await p.evaluate(() => [...(document.documentElement.scrollWidth > innerWidth ? ["page trop large"] : []), ...(/undefined|NaN|null/.test(document.body.innerText) ? ["texte : " + document.body.innerText.match(/.{0,30}(undefined|NaN|null).{0,20}/)[0]] : []),
    ...[...document.querySelectorAll("main>section:not(.hide) *,.sheet:not(.hide) *")].filter(e => { const r = e.getBoundingClientRect(); return r.width && (r.right > innerWidth + 1 || r.left < -1) && !e.closest("svg"); }).map(e => "dépasse : " + e.textContent.slice(0, 40)),
    ...[...document.querySelectorAll("main>section:not(.hide) button:not(.flag)")].filter(e => e.offsetWidth && (e.scrollWidth > e.clientWidth + 1 || e.scrollHeight > e.clientHeight + 1)).map(e => "texte coupé : " + e.textContent.slice(0, 40))])).forEach(b => bad.add(`${p.game}, ${where} : ${b}`));
  if (shots) { await p.waitForTimeout(250); await p.screenshot({ path: `${shots}/${p.game}-${String(p.shot.size).padStart(2, "0")}-${where}.png`, fullPage: where !== "play" }); }
}
/** Écran de passage : vérifie le nom, puis appuie. */
async function handed(p, tag) {
  if (!(await on(p, ".handoff .big-btn"))) return null;
  const who = await p.textContent(".who-big"); await look(p, "passage-" + tag); await p.click(".handoff .big-btn"); return who;
}
async function again(p, start) {
  await look(p, "fin"); assert.equal(await p.evaluate(() => JSON.parse(localStorage.getItem("ng.log")).length), 1, "statistiques enregistrées une fois");
  assert.equal(await part(p), null, "la partie finie n'est plus proposée");
  await p.click("#again"); await p.waitForFunction(() => document.querySelector("#end").classList.contains("hide")); assert.equal((await part(p)).phase, start); await p.context().close();
}
const PLAY = {
  async echo() {
    const p = await open("echo", 4, { "echo.n": 6 }), clues = ["algue", "chat", "chats"]; let rooms = 0, asked = 0;
    for (let k = 0; k < 400 && !(await on(p, "#end")); k++) {
      const g = await part(p), lead = g && NAMES[g.who];
      if (await on(p, ".handoff")) { const who = await handed(p, g.phase); if (g.phase === "write") assert.notEqual(who, lead); if (g.phase === "guess") assert.equal(who, lead); continue; }
      if (await on(p, "#pick")) { await look(p, "galerie"); await p.click(`#caves [data-l="${rooms % 3 + 1}"]`); asked = 0; }
      else if (await on(p, "#write")) {
        if (!rooms && !asked) { await p.fill("#c0", "deux mots"); await p.click("#wform .big-btn"); await p.waitForSelector('#werr:has-text("sans espace")'); await p.click("#other"); await p.waitForFunction(() => !document.querySelector("#werr").textContent); }
        assert.equal(await p.inputValue("#c0"), "", "le champ est vide pour chacun"); await look(p, "indice"); await p.fill("#c0", clues[asked++]); await p.press("#c0", "Enter");
      }
      else if (await on(p, "#check")) { assert.equal(await p.locator("#klist .cut").count(), 2); await look(p, "comparer"); await p.click("#kok"); }
      else if (await on(p, "#guess")) {
        const word = await p.evaluate(async i => (await (await fetch("data/echo.json")).json()).items[i].text, g.w);
        assert.ok(!(await p.innerText("#guess")).includes(word), "le mot n'est pas montré à l'explorateur"); assert.equal(await p.locator("#glist .clue").count(), 1); await look(p, "deviner");
        if (rooms === 1) { await p.fill("#gin", "zzzzz"); await p.click("#gform .big-btn"); await p.waitForSelector("#sbox.no"); await look(p, "rate"); await p.click("#syes"); await p.waitForSelector("#sbox:not(.no)"); }
        else if (rooms === 2) await p.click("#gpass"); else { await p.fill("#gin", word); await p.press("#gin", "Enter"); }
      }
      else if (await on(p, "#show")) {
        await look(p, "resultat"); rooms++;
        if (rooms === 3) { await p.reload(); assert.ok(await on(p, "#resume")); await look(p, "reprendre"); await p.click("#resume"); await p.waitForSelector("#show:not(.hide)"); }
        await p.click("#snext");
      }
    }
    assert.equal(rooms, 6); await again(p, "pick");
  },
  async motsenlair() {
    const p = await open("motsenlair", 4, { "motsenlair.n": 5 }); let wrote = 0, voted = 0, read = 0;
    for (let k = 0; k < 400 && !(await on(p, "#end")); k++) {
      const g = await part(p);
      if (await on(p, ".handoff")) { await handed(p, g.phase); continue; }
      if (await on(p, "#write")) {
        assert.equal(await p.inputValue("#win"), ""); await look(p, "ecrire"); if (!wrote) { await p.click("#other"); await p.waitForTimeout(50); }
        if (wrote === 3) await p.click("#dry"); else { await p.fill("#win", ["Un sandwich au homard", "Ma tante", "Un très long discours sur les bienfaits de la choucroute"][wrote % 3]); await p.press("#win", "Enter"); } wrote++;
      }
      else if (await on(p, "#vote")) {
        if ((await p.textContent("#pin")) === "Passer au vote") { read++; assert.ok(await p.locator("#vlist button:not(:disabled)").count() === 0); await look(p, "lire"); await p.click("#pin"); continue; }
        await look(p, "voter"); const b = p.locator("#vlist button:not(:disabled)"); await b.nth(0).click(); await b.nth(0).click(); await b.nth(1).click(); await look(p, "vote-pret"); await p.click("#pin"); voted++;
      }
      else if (await on(p, "#show")) { assert.ok(await p.locator("#slist .peg").count() > 0); await look(p, "resultat"); await p.click("#snext"); }
    }
    assert.deepEqual([wrote, voted, read], [20, 20, 5]); await again(p, "write");
  },
  async quatrequarts() {
    const p = await open("quatrequarts", 3); const words = ["ziggourat", "kwak", "jojoba", "yukulele"], authors = []; let cakes = 0;
    for (let k = 0; k < 400 && !(await on(p, "#end")); k++) {
      const g = await part(p);
      if (await on(p, ".handoff")) { const left = g.until, who = await handed(p, g.phase); if (g.phase === "write") authors.push(who); assert.ok((await part(p)).until >= left, "le temps ne passe pas pendant le passage du téléphone"); continue; }
      if (await on(p, "#write")) {
        for (let d = 0; d < 4; d++) { await p.click(`#wcake [data-d="${d}"]`); await p.fill("#wtext", words[d]); await p.press("#wtext", "Enter"); await p.waitForTimeout(40); }
        await look(p, "ecrire"); await p.click("#wok");
      }
      else if (await on(p, "#guess")) {
        await look(p, "reconstituer"); assert.equal(await p.locator("#guess .cherry").count(), g.now.turn === 2 ? g.now.lock.filter(Boolean).length : 0);
        if (cakes !== 1) { /* remet tout en place */
          for (let q = 0; q < 4; q++) {
            const c = (await part(p)).now, a = c.parts.findIndex(x => x.home === q); if (c.at[q] !== a) { await p.locator(`#guess .part[data-p="${a}"]`).first().click({ position: { x: 50, y: 12 } }); await p.locator(`#guess .part[data-p="${c.at[q]}"]`).first().click({ position: { x: 50, y: 12 } }); await p.waitForTimeout(40); }
            for (let r = (await part(p)).now; r.rot[a] !== r.parts[a].need; r = (await part(p)).now) { await p.click(`#guess [data-r="${a}"]`); await p.waitForTimeout(40); }
          }
        }
        await p.click("#gok"); await p.waitForTimeout(60);
      }
      else if (await on(p, "#result")) { await look(p, "resultat"); assert.equal((await part(p)).past.at(-1).pts === 6, cakes !== 1); cakes++; await p.click("#rok"); }
    }
    assert.equal(cakes, 3); assert.equal(new Set(authors).size, 3, "un gâteau par personne"); await again(p, "write");
  },
  async mousses() {
    const p = await open("mousses", 3, { "mousses.level": 2 }); let days = 0;
    await look(p, "metiers"); for (let i = 0; i < 3; i++) { assert.ok((await p.textContent("#brief h2")).startsWith(NAMES[i])); await p.click(`#jobs button:nth-child(${i + 2})`); await p.waitForTimeout(50); }
    await p.click("#jobs button:nth-child(2)"); await p.waitForFunction(() => document.querySelector("#brief h2").textContent.startsWith("Alice")); await p.click("#jobs button:nth-child(1)"); await p.waitForTimeout(50); assert.deepEqual((await part(p)).jobs, ["pilote", "cuisinier", "berceur"]); await p.click("#brief .ready");
    for (let k = 0; k < 900 && !(await on(p, "#end")); k++) {
      const g = await part(p); if (!g) { await p.waitForTimeout(200); continue; }
      if (g.phase === "day") {
        await p.waitForSelector("#morning:not(.hide)"); await look(p, "matin"); await p.click("#mgo"); days++;
        assert.equal(await p.locator("#space .comet").count() > 0, g.comets.some(c => g.planets[c.p].food), "les comètes sont visibles par tous");
        for (let i = 0; i < 3; i++) {
          if (i) { await p.click(`#crew [data-i="${i}"]`); await p.waitForSelector(`#crew [data-i="${i}"][aria-pressed=true]`); } assert.ok(await p.evaluate(() => document.querySelector("#morning").classList.contains("hide")));
          for (let n = 0; n < 12; n++) { const b = p.locator("#panel [data-m]:not(:disabled)"), c = await b.count(); if (n % 3 === 2 || !c) await p.locator(`#space [data-p="${Math.floor(Math.random() * 13)}"]`).dispatchEvent("click"); else await b.nth(Math.floor(Math.random() * c)).click(); await p.waitForTimeout(15); if (await on(p, "#end") || (await part(p))?.phase !== "day") break; }
        }
        if (await on(p, "#end") || (await part(p))?.phase !== "day") continue;
        await look(p, "play"); if (days === 1) { await p.click("#crew [aria-pressed=true]"); await p.waitForSelector("#team:not(.hide)"); await look(p, "equipage"); await p.click("#tclose"); }
        await p.click("#done"); if ((await part(p))?.phase === "day") { if (days === 1) await look(p, "finir"); await p.click("#done.sure"); }
      } else if (g.phase === "night") { await p.waitForSelector("#done.go-on", { timeout: 30000 }); await look(p, "nuit"); await p.click("#done.go-on"); await p.waitForTimeout(50); }
    }
    step(`Mousses : ${days} jours`); await again(p, "brief");
  },
  async nuages(n = 3) {
    const p = await open("nuages", n, { "nuages.turns": 6 }); p.shot.add("x"); let turns = 0, given = 0; const phases = new Set();
    for (let k = 0; k < 600 && !(await on(p, "#end")); k++) {
      const g = await part(p); if (!g) { await p.waitForTimeout(100); continue; } phases.add(g.phase);
      if (await on(p, ".handoff")) { await handed(p, `${n}-${g.phase}`); continue; }
      if (g.phase === "brief") { await look(p, `${n}-depart`); await p.click("#bready"); }
      else if (g.phase === "talk") { await look(p, `${n}-negocier`); assert.equal(await p.locator("#sky .o").count(), 0); await p.click('#keys [data-k="ready"]'); }
      else if (g.phase === "orders") {
        const i = g.gone.findIndex((x, i) => !x && !g.ready[i] && g.fleet.includes(i)); assert.equal(await p.locator("#sky .o").count(), 0, "aucun ordre des autres n'est montré");
        assert.ok((await p.textContent("#say")).startsWith(NAMES[i]));
        for (const c of g.fleet.flatMap((x, c) => x === i ? [c] : [])) { await p.locator(`#sky [data-c="${c}"]`).dispatchEvent("click"); const near = await p.$$eval("#sky .can", l => l.map(e => e.dataset.c)); if (!near.length) continue; await p.locator(`#sky [data-c="${pick(near)}"]`).dispatchEvent("click"); if (await on(p, '#keys [data-k="go"],#keys [data-k="help"]')) await p.locator("#keys button").first().click(); await p.waitForTimeout(20); given++; }
        await look(p, `${n}-ordres`); await p.click('#keys [data-k="ready"]');
      }
      else if (g.phase === "reveal") { await look(p, `${n}-revelation`); turns++; await p.click('#keys [data-k="ready"]'); }
      else if (g.phase === "build") { const i = g.need.findIndex((x, i) => x.n && !g.ready[i]); assert.ok((await p.textContent("#say")).includes(g.need[i].pirate ? "gouttière" : NAMES[i])); await look(p, `${n}-renforts`); for (const c of g.need[i].at.slice(0, g.need[i].n)) await p.locator(`#sky [data-c="${c}"]`).dispatchEvent("click"); await p.click('#keys [data-k="place"]'); }
      await p.waitForTimeout(20);
    }
    assert.equal(phases.has("talk"), n > 2); assert.ok(turns >= 1 && given); step(`Toits à ${n} : ${turns} tours, ${given} ordres`); assert.equal(await p.locator("#rank .rw").count(), n); await again(p, "brief");
  }
};
for (const k of ONLY ? [ONLY] : Object.keys(PLAY)) { if (k === "nuages") await PLAY.nuages(2); await PLAY[k](); step(`${k} : partie entière`); }
await browser.close();
if (bad.size) console.log("À revoir :\n" + [...bad].join("\n"));
assert.deepEqual(errors, []); console.log("TOUT EST OK");
