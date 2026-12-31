/*
 * Essai complet du comptage, des notes, du code joueur et du tableau de bord, avec le vrai serveur local et un vrai navigateur.
 * Lance d'abord le site sur http://localhost:8080 et, dans server/, sur une base vide (dossier .wrangler/state effacé) :
 *   npx wrangler dev --port 8787 --var TABLEAU_CLE:cle-d-essai-123
 * Usage : node test/registre.mjs [dossier de captures]. Demande Playwright et Chromium.
 */
import { createRequire } from "node:module";
import assert from "node:assert/strict";
import { JEUX } from "../src/avis.js";
const { chromium, devices } = createRequire(import.meta.url)("playwright");
const SITE = process.env.SITE || "http://localhost:8080", API = process.env.API || "http://localhost:8787", CLE = "cle-d-essai-123", shots = process.argv[2];
const browser = await chromium.launch(), errors = [], step = t => console.log("✓ " + t), sleep = ms => new Promise(r => setTimeout(r, ms));
async function phone(name, store = {}, device = "iPhone SE", extra = {}) {
  const ctx = await browser.newContext({ ...(device ? devices[device] : {}), defaultBrowserType: undefined, locale: "fr-FR", reducedMotion: "reduce", ...extra });
  await ctx.addInitScript(([u, o]) => { localStorage.setItem("ng.salon.serveur", JSON.stringify(u)); localStorage.setItem("ng.sound", "false"); if (!localStorage.essai) { localStorage.essai = 1; for (const k in o) localStorage.setItem("ng." + k, JSON.stringify(o[k])); } }, [API, store]);
  const p = await ctx.newPage(); p.setDefaultTimeout(15000);
  p.on("pageerror", e => errors.push(name + " : " + e.message)); p.on("dialog", d => d.dismiss());
  return p;
}
/** Ouvre les réglages : par les curseurs, ou depuis les règles quand la place manque. */
const reglages = async p => await p.isVisible(".ng-gear") ? p.click(".ng-gear") : (await p.click(".ng-fab"), p.click(".ng-set"));
const go = (p, page) => p.goto(`${SITE}/${page}.html`), get = (p, k) => p.evaluate(k => JSON.parse(localStorage.getItem("ng." + k)), k);
async function shot(p, f) { const w = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth); if (w > 1) errors.push(`${f} : déborde de ${w} px`); if (shots) await p.screenshot({ path: `${shots}/${f}.png` }); }
const table = async () => (await fetch(API + "/tableau", { method: "POST", headers: { Origin: SITE }, body: JSON.stringify({ cle: CLE, jours: 7 }) })).json();
/** Attend que le serveur ait compté : { lancees, finies, … } attendus pour ce jeu. */
async function compte(jeu, want) {
  let j; for (let k = 0; k < 20; k++) { j = (await table()).jeux.find(x => x.jeu === jeu) || {}; if (Object.keys(want).every(q => j[q] === want[q])) return; await sleep(150); }
  assert.deepEqual(Object.fromEntries(Object.keys(want).map(q => [q, j[q]])), want, jeu);
}
const add = async (p, ...l) => { for (const n of l) { await p.fill("#name", n); await p.press("#name", "Enter"); } };
const todo = [];
const star = (p, at, n) => p.locator(`${at} [data-etoiles] button`).nth(n - 1);

todo.push(async () => { /* un jeu avec écran de fin : abandon, fin, note, note changée dans les réglages */
  const p = await phone("plusoumoins"); await go(p, "plusoumoins"); await p.click("#themes button"); await compte("plusoumoins", { lancees: 1 });
  await p.goto(`${SITE}/plusoumoins.html`); await p.click("#themes button");
  while (await p.isHidden("#over")) { await p.click("#more", { timeout: 1500 }).catch(() => {}); await sleep(200); }
  await compte("plusoumoins", { lancees: 2, finies: 1 }); await shot(p, "note"); await star(p, "#over", 4).click(); await shot(p, "note-merci");
  await reglages(p); await sleep(250); await shot(p, "note-aide"); await star(p, ".ng-box", 5).click(); await sleep(300); assert.deepEqual((await table()).notes.plusoumoins, [0, 0, 0, 0, 1]); step("écran de fin, abandon, note");
  await p.click(".ng-close"); await p.click("#again"); while (await p.isHidden("#over")) { await p.click("#less", { timeout: 1500 }).catch(() => {}); await sleep(200); }
  assert.equal(await p.locator("#over [data-etoiles]").count(), 0, "déjà noté : plus de question");
});
todo.push(async () => { /* jeux sans écran de fin : assez de manches = terminée */
  const p = await phone("pref"); await go(p, "pref"); for (let k = 0; k < 6; k++) { await p.evaluate(() => { document.querySelector("#a").click(); document.querySelector("#next").click(); }); await sleep(120); } await compte("pref", { lancees: 1, finies: 1 });
  await sleep(5000); await go(p, "lelien"); await compte("pref", { chronos: 1 });
  for (let k = 0; k < 3; k++) { await p.click("#show"); await p.click("#lost"); await sleep(250); if (k < 2) await p.click("#newr"); } await compte("lelien", { lancees: 1, finies: 1 }); await shot(p, "note-lelien"); await star(p, "main", 2).click();
  await go(p, "bombe"); await add(p, "Léa", "Max", "Zoé"); await p.evaluate(() => { Math.random = () => 0; localStorage.setItem("ng.opt.meche", '"courte"'); }); await p.click("#start"); await p.waitForSelector("#over:not(.hide)", { timeout: 20000 });
  await compte("bombe", { lancees: 1, finies: 1, joueurs: 3, groupes: 1 }); await sleep(400); await shot(p, "note-bombe"); await p.click("#menu"); await compte("bombe", { chronos: 1 });
  await go(p, "quidenous"); await p.click("#start"); for (let r = 0; r < 3; r++) { for (let k = 0; k < 3; k++) await p.click("#btns button"); await p.click("#next"); } await compte("quidenous", { lancees: 1, finies: 1, joueurs: 3 }); await p.click("#end"); await sleep(100); assert.ok(await p.isVisible("#setup [data-etoiles]")); await shot(p, "note-quidenous");
  step("jeux sans fin");
});
todo.push(async () => { /* appels faits par le jeu : revanche, et Le Grand Défi */
  const p = await phone("gobenuages"); await go(p, "gobenuages"); await add(p, "Léa", "Max"); await p.click("#start");
  const win = async () => { for (const c of [0, 3, 1, 4, 2]) { const o = await p.locator(".me.on").evaluate(e => e.parentNode.id.slice(1)); await p.click(`.pc[data-o="${o}"]:not([disabled])`); await p.click(`.cell[data-c="${c}"]`); } };
  await win(); await compte("gobenuages", { lancees: 1, finies: 1, joueurs: 2 }); await sleep(100); await shot(p, "note-gobenuages"); await p.click("#again"); assert.equal(await p.locator("main [data-etoiles]").count(), 0); await win(); await compte("gobenuages", { lancees: 2, finies: 2 });
  await go(p, "quiz"); const act = a => p.locator(`[data-act=${a}]:visible:not([disabled])`).first();
  await act("new").click(); await p.click("[data-act=pickMode][data-v=rapide]"); await act("toCats").click(); await act("toPlayers").click(); await shot(p, "quiz-joueurs"); await act("start").click(); await compte("quiz", { lancees: 1 });
  for (let k = 0; k < 120 && !(await p.locator(".victory").count()); k++) for (const a of ["toLevel", "level", "reveal", "judge", "next"]) if (await act(a).count()) { await act(a).click(); break; }
  await compte("quiz", { finies: 1 }); await sleep(200); await shot(p, "note-quiz"); assert.ok(await p.isVisible(".victory [data-etoiles]")); step("appels du jeu");
});
todo.push(async () => { /* salon : une seule partie comptée ; Bruno, qui a un code, garde son résultat sur son téléphone */
  const a = await phone("Alice"), b = await phone("Bruno", { players: [{ n: "Bruno", t: 1 }], log: [{ id: "ancienne1", g: "duel", t: Date.now() - 1e6, p: { Bruno: { pts: 2, d: 1, v: 1 }, Alice: { pts: 1, d: 1, v: 0 } } }] }, "Pixel 7");
  await go(b, "statistiques"); await shot(b, "code-proposer"); await b.click("text=Créer un code joueur"); await b.waitForSelector(".lecode"); await shot(b, "code-cree"); const code = (await b.textContent(".lecode")).trim(); assert.match(code, /^\w{4}-\w{4}-\w{4}$/);
  await go(a, "menteurs"); await a.click("text=Chacun son téléphone"); await a.fill("#sname", "Alice"); await a.click("text=Créer une partie"); await a.waitForSelector(".qr svg");
  await b.goto(`${SITE}/menteurs.html?salon=${(await a.textContent(".salon .code")).trim()}`); await b.fill("#sname", "bruno"); await b.click(".door .big-btn"); await a.waitForSelector("text=2 joueurs"); await a.click("text=Commencer");
  for (let k = 0; k < 400 && await a.isHidden("#end"); k++) for (const p of [a, b]) for (const s of ["#liar", "#say:not([disabled])", "#next", "#show button"]) if (await p.locator(s).first().isVisible()) { await p.locator(s).first().click({ timeout: 400 }).catch(() => {}); await sleep(60); break; }
  await compte("menteurs", { lancees: 1, finies: 1, joueurs: 2 }); await sleep(400);
  const la = (await get(a, "log")).at(-1), lb = (await get(b, "log")).at(-1); assert.deepEqual(Object.keys(la.p), ["Alice", "bruno"]); assert.deepEqual(Object.keys(lb.p), ["Bruno"]); assert.equal(la.id, lb.id); assert.deepEqual(la.p.bruno, lb.p.Bruno);
  await b.waitForSelector("#end [data-etoiles]"); await shot(b, "note-salon"); step("salon");

  /* autre téléphone, où une autre personne s'appelle aussi Bruno */
  const c = await phone("Bruno, tablette", { players: [{ n: "Bruno", t: 1, c: 5 }], log: [{ id: "ailleurs1", g: "duel", t: Date.now() - 2e6, p: { Bruno: { pts: 0, d: 1, v: 0 } } }] }, "iPad Mini");
  await go(c, "statistiques"); await c.click("text=J’ai déjà un code"); await c.fill("#code", "RVK7-M4TW-Q2NH"); await c.click("text=Retrouver >> nth=-1"); await c.waitForSelector("text=Ce code n’existe pas");
  await c.fill("#code", code.toLowerCase()); await c.press("#code", "Enter"); await c.waitForSelector("text=C’est la même personne"); await shot(c, "code-meme"); await c.click("text=Oui, réunir"); await c.waitForSelector("text=est de retour, avec 3 parties"); await shot(c, "code-retrouve");
  assert.equal((await get(c, "log")).length, 3); assert.ok(!JSON.stringify(await get(c, "log")).includes("Alice"), "jamais le prénom des autres");
  const d = await phone("autre Bruno", { players: [{ n: "Bruno", t: 1 }], log: [{ id: "autrui001", g: "duel", t: 1.7e12, p: { Bruno: { pts: 0 } } }] }); await go(d, "statistiques"); await d.click("text=J’ai déjà un code"); await d.fill("#code", code); await d.press("#code", "Enter"); await d.click("text=Non, c’est quelqu’un d’autre"); await d.waitForSelector("text=Bruno 2 est de retour, avec 3 parties");
  await go(b, "statistiques"); await b.waitForFunction(() => JSON.parse(localStorage["ng.log"]).length === 3); step("code retrouvé sur deux téléphones");
  await b.click("#t-manage"); await b.click("text=Renommer"); await b.fill("[data-rename] input", "Bru"); await b.press("[data-rename] input", "Enter"); assert.ok((await get(b, "codes")).Bru); await b.reload(); await sleep(500); assert.ok(!(await get(b, "codes")).Bru.nom, "nouveau pseudo envoyé");
  const vide = await phone("neuf"); await go(vide, "statistiques"); await vide.click("text=J’ai déjà un code"); await vide.fill("#code", code); await vide.press("#code", "Enter"); await vide.waitForSelector("text=Bru est de retour, avec 3 parties");
  await go(b, "donnees"); await shot(b, "donnees"); if (shots) await b.screenshot({ path: shots + "/donnees-entiere.png", fullPage: true });
  await b.click("text=Effacer les données de Bru"); await b.click("text=Oui, tout effacer"); await b.waitForSelector("text=C’est effacé"); assert.deepEqual(await get(b, "codes"), {}); assert.equal((await get(b, "log")).length, 3);
  await go(c, "statistiques"); await c.waitForSelector("text=a été effacé depuis un autre téléphone"); assert.deepEqual(await get(c, "codes"), {}); step("renommer, effacer partout");
});
todo.push(async () => { /* hors connexion : gardé, puis envoyé ; comptage refusé : rien ne part */
  const p = await phone("train"); await go(p, "10secondes"); await p.context().setOffline(true); await p.click("#go"); await sleep(300); assert.equal((await get(p, "envoi")).length, 1); await p.context().setOffline(false); await p.waitForFunction(() => JSON.parse(localStorage["ng.envoi"]).length === 0);
  await go(p, "donnees"); await p.uncheck("#mesure"); const n = (await table()).jeux.find(x => x.jeu === "10secondes").lancees; await go(p, "10secondes"); await p.click("#go"); await sleep(400); assert.equal((await table()).jeux.find(x => x.jeu === "10secondes").lancees, n); step("hors connexion, comptage refusé");
});
todo.push(async () => { /* tableau de bord */
  const p = await phone("tableau", {}, null, { viewport: { width: 1180, height: 760 } }); await go(p, "tableau"); await p.fill("#cle", "fausse"); await p.press("#cle", "Enter"); await p.waitForSelector("text=pas la bonne"); await p.fill("#cle", CLE); await p.press("#cle", "Enter"); await p.waitForSelector("table"); await shot(p, "tableau"); assert.equal(await p.locator("tbody tr").count(), Object.keys(JEUX).length);
  await p.click("text=7 jours"); await p.click("th >> text=Note"); await p.setViewportSize({ width: 375, height: 667 }); await sleep(200); await shot(p, "tableau-telephone"); step("tableau de bord");
});
/* tous les jeux : aucune erreur, la note dans les réglages, rien qui dépasse */
const liste = Object.keys(JEUX);
for (let k = 0; k < 3; k++) todo.push(async () => {
  const p = await phone("tour " + k);
  for (const j of liste.filter((_, i) => i % 3 === k)) { await go(p, j); await sleep(150); if (j !== "quiz") { await reglages(p); assert.ok(await p.isVisible(".ng-box [data-etoiles]"), j); } const w = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth); if (w > 1) errors.push(j + " déborde"); }
  step(`les jeux, partie ${k + 1} sur 3`);
});
const bad = (await Promise.allSettled(todo.map(f => f()))).filter(r => r.status === "rejected"); bad.forEach(r => console.error(r.reason));
await browser.close(); assert.deepEqual(errors, []); assert.equal(bad.length, 0); console.log("Tout est bon.");
