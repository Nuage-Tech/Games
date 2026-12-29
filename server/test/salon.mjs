/*
 * Essai complet avec plusieurs téléphones simulés : lance d'abord « npm run dev » dans server/, et le site sur http://localhost:8080.
 * Usage : node test/salon.mjs [dossier de captures]. Demande Playwright et Chromium.
 */
import { createRequire } from "node:module";
import assert from "node:assert/strict";
const { chromium, devices } = createRequire(import.meta.url)("playwright");
const SITE = process.env.SITE || "http://localhost:8080", API = process.env.API || "http://localhost:8787", shots = process.argv[2];
const browser = await chromium.launch();
const errors = [], frames = new Map();
async function phone(name, device = "iPhone SE") {
  const ctx = await browser.newContext({ ...devices[device], defaultBrowserType: undefined, locale: "fr-FR" });
  await ctx.addInitScript(u => { localStorage.setItem("ng.salon.serveur", JSON.stringify(u)); localStorage.setItem("ng.sound", "false"); }, API);
  const p = await ctx.newPage(); p.who = name; frames.set(name, []);
  p.on("pageerror", e => errors.push(name + " : " + e.message));
  p.on("console", m => m.type() === "error" && !/ERR_INTERNET|WebSocket/.test(m.text()) && errors.push(name + " : " + m.text()));
  p.on("websocket", w => w.on("framereceived", f => { if (f.payload[0] === "{") frames.get(name).push(JSON.parse(f.payload)); }));
  return p;
}
const shot = (p, f) => shots && p.screenshot({ path: `${shots}/${f}.png` });
const step = t => console.log("✓ " + t);
async function enter(p, code) {
  await p.goto(`${SITE}/menteurs.html?salon=${code}`);
  await p.fill("#sname", p.who); await p.click(".door .big-btn");
}

const last = p => frames.get(p.who).at(-1);

/* dans un autre salon, en même temps car il faut attendre une minute : un joueur disparaît à son tour */
const absent = (async () => {
  const e = await phone("Emma"), f = await phone("Farid", "Pixel 7");
  await e.goto(`${SITE}/menteurs.html`); await e.click("text=Chacun son téléphone"); await e.fill("#sname", "Emma"); await e.click("text=Créer une partie");
  await e.waitForSelector(".qr svg"); await enter(f, (await e.textContent(".salon .code")).trim()); await e.waitForSelector("text=2 joueurs");
  await e.click("text=Commencer"); await f.waitForSelector("#turn:not(.hide)"); await e.waitForTimeout(300);
  const two = [e, f], gone = two.find(p => last(p).g.turn === last(p).me), stay = two.find(p => p !== gone);
  await gone.close(); await stay.waitForSelector("text=n’est plus connecté", { timeout: 60000 }); await shot(stay, "6-absent");
  assert.ok(await stay.isHidden("#skip"));
  await stay.click("#skip", { timeout: 90000 }); await stay.waitForSelector("#end:not(.hide)"); step("joueur parti : on continue sans lui après une minute");
})();

const a = await phone("Alice"), b = await phone("Bruno", "Pixel 7"), c = await phone("Chloé");
await a.goto(`${SITE}/menteurs.html`); await a.click("text=Chacun son téléphone"); await shot(a, "1-entree");
await a.fill("#sname", "Alice"); await a.click("text=Créer une partie"); await a.waitForSelector(".qr svg");
const code = (await a.textContent(".salon .code")).trim(); assert.match(code, /^[A-Z]{4}$/);
assert.ok(await a.isDisabled(".salon .big-btn")); step("création du salon " + code);

await b.goto(`${SITE}/menteurs.html`); await b.click("text=Chacun son téléphone"); await b.click("text=Rejoindre avec un code");
await b.fill("#sname", "alice"); await b.fill("#scode", code.toLowerCase()); await b.click(".door .big-btn");
await b.waitForSelector("text=déjà pris"); await b.fill("#sname", "Bruno"); await b.click(".door .big-btn"); await b.waitForSelector(".salon .chips >> text=Bruno");
step("prénom en double refusé, puis entrée par code");
await enter(c, code); await a.waitForSelector("text=3 joueurs"); await shot(a, "2-salle"); await shot(c, "2-salle-invite"); step("entrée par lien");

await a.click('.salon [aria-label="Retirer Chloé"]'); await c.waitForSelector("text=retiré de la liste"); await c.click(".door .big-btn"); await a.waitForSelector("text=3 joueurs"); step("joueur retiré, puis revenu");
await c.reload(); await c.waitForSelector(".salon .chips >> text=Chloé (toi)"); step("rechargement de la page");

await a.click("text=Commencer");
const all = [a, b, c]; for (const p of all) await p.waitForSelector("#turn:not(.hide)");
const mover = () => all.find(p => { const s = last(p); return s.g?.turn === s.me && s.g.phase === "turn"; });
await a.waitForTimeout(300);
await shot(mover(), "3-a-moi"); await shot(all.find(p => p !== mover()), "3-j-attends");
const d = await phone("Dora"); await enter(d, code); await d.waitForSelector("text=déjà commencé"); step("entrée refusée en cours de partie");

/* téléphone coupé puis rétabli, en gardant ses dés */
const cut = all.find(p => p !== mover()), before = last(cut).g.mine.join();
await cut.context().setOffline(true); await cut.waitForSelector("text=Connexion perdue", { timeout: 30000 });
await cut.context().setOffline(false); await cut.waitForSelector(".sbar.hide", { state: "attached", timeout: 15000 });
assert.equal(last(cut).g.mine.join(), before); step("coupure de réseau, mêmes dés au retour");

let rounds = 0, piles = 0;
while (last(a).g.phase !== "end") {
  const p = mover(), seen = all.map(x => frames.get(x.who).length);
  if (p) {
    if (await p.isVisible("#pile") && Math.random() < .4) { await p.click("#pile"); await p.waitForSelector("#show:not(.hide)"); piles++; }
    else if (last(p).g.bid && Math.random() < .5) { await p.click("#liar"); await p.waitForSelector("#show:not(.hide)"); }
    else await p.click("#say:not([disabled]):not(.hide)", { timeout: 1500 }).catch(() => p.click("#liar"));
  } else {
    await a.waitForSelector("#snext:not([disabled])", { timeout: 9000 });
    if (!rounds++) { await shot(b, "4-revelation"); assert.equal(new Set(await Promise.all(all.map(x => x.textContent("#ver")))).size, 1); }
    await (rounds % 2 ? a : b).click("#snext:not([disabled])");
  }
  /* chaque téléphone a reçu la suite avant le geste suivant, même si le serveur est loin */
  while (all.some((x, k) => frames.get(x.who).length === seen[k])) await a.waitForTimeout(20);
  await a.waitForTimeout(60);
}
for (const p of all) await p.waitForSelector("#end:not(.hide)");
await shot(a, "5-fin"); await shot(c, "5-fin-invite"); step(`partie complète en ${rounds} manches, dont ${piles} « Pile-poil ! »`);

/* le serveur n'a jamais envoyé les dés des autres avant la révélation */
for (const [who, list] of frames) for (const m of list) if (m.g?.phase === "turn") assert.ok(!("dice" in m.g) && m.g.mine.length === (m.g.left[m.me] ?? 0), who);
for (const list of frames.values()) assert.ok(!JSON.stringify(list).includes("token"));
step("aucun dé adverse ni jeton reçu avant l'heure");
const logs = await Promise.all(all.map(p => p.evaluate(() => (JSON.parse(localStorage.getItem("ng.log")) || []).length)));
assert.deepEqual(logs, [1, 0, 0]); step("statistiques enregistrées une seule fois, chez Alice");

await a.click("text=Nouvelle partie"); await d.click(".door .big-btn"); await a.waitForSelector("text=4 joueurs"); step("nouvelle partie, Dora peut entrer");
await d.click("text=Quitter"); await a.waitForSelector("text=3 joueurs");
await a.click("text=Quitter"); await b.waitForSelector(".salon .big-btn:has-text('Commencer')"); step("le créateur part, Bruno prend la main");

await absent;
await browser.close();
assert.deepEqual(errors, []); console.log("TOUT EST OK");
