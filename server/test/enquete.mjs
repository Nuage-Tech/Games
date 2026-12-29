/*
 * Essai complet de L'Enquête avec cinq téléphones simulés, d'un salon à la fin de la partie (moins d'une minute).
 * Lance d'abord « npm run dev » dans server/, et le site sur http://localhost:8080. Demande Playwright et Chromium.
 * Usage : node test/enquete.mjs [dossier de captures] [numéro d'affaire, 0 à 2]
 */
import { createRequire } from "node:module";
import assert from "node:assert/strict";
const { chromium, devices } = createRequire(import.meta.url)("playwright");
const SITE = process.env.SITE || "http://localhost:8080", API = process.env.API || "http://localhost:8787", shots = process.argv[2], AFF = +(process.argv[3] || 0);
const browser = await chromium.launch(), errors = [], frames = new Map(), bad = new Set();
const step = t => console.log("✓ " + t), sleep = ms => new Promise(r => setTimeout(r, ms)), st = p => frames.get(p.who).at(-1), g = p => st(p)?.g;
async function phone(name, device) {
  const ctx = await browser.newContext({ ...devices[device], defaultBrowserType: undefined, locale: "fr-FR" });
  await ctx.addInitScript(([u, aff]) => { localStorage.setItem("ng.salon.serveur", JSON.stringify(u)); localStorage.setItem("ng.sound", "false"); localStorage.setItem("ng.opt.enquete.aff", aff); }, [API, AFF]);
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
    ...[...document.querySelectorAll("main>section:not(.hide) button, .sheet:not(.hide) button")].filter(e => e.offsetWidth && (e.scrollWidth > e.clientWidth + 1 || e.scrollHeight > e.clientHeight + 1)).map(e => "texte coupé : " + e.textContent.slice(0, 40))])).forEach(b => bad.add(`${p.who}, ${where} : ${b}`));
}
async function shot(p, f, full) { await fits(p, f); if (shots) { await sleep(450); await p.screenshot({ path: `${shots}/${f}.png`, fullPage: !!full }); } }

const all = [];
for (const [n, d] of [["Alice", "iPhone SE"], ["Bruno", "Pixel 7"], ["Chloé", "iPhone 13"], ["David", "iPhone 13 landscape"], ["Emma", "iPhone 13"]]) all.push(await phone(n, d));
const [a, b, c, d, e] = all, phase = async x => { for (let i = 0; i < 300 && !all.every(p => g(p)?.phase === x); i++) await sleep(50); assert.ok(all.every(p => g(p).phase === x), `${x} attendu, ${g(a).phase} reçu`); };
await a.goto(`${SITE}/enquete.html`); await shot(a, "01-entree");
await a.fill("#sname", "Alice"); await a.click("text=Créer une partie"); await a.waitForSelector(".qr svg");
const code = (await a.textContent(".salon .code")).trim(); assert.ok(await a.isDisabled(".salon .big-btn"));
await Promise.all(all.slice(1).map(async p => { await p.goto(`${SITE}/enquete.html?salon=${code}`); await p.fill("#sname", p.who); await p.click(".door .big-btn"); }));
await a.waitForSelector("text=5 joueurs"); await shot(a, "02-salle"); await a.click("text=Commencer"); await phase("dossier"); step(`salon ${code}, cinq téléphones`);

const thief = all.find(p => g(p).thief), inno = all.filter(p => p !== thief), t = st(thief).me; assert.equal(inno.length, 4);
await shot(c, "03-dossier", true); await shot(d, "03-dossier-paysage", true);
const text = p => p.textContent("#dplan"); assert.equal(await thief.locator("#dplan li").count(), 3); assert.ok(!(await text(thief)).includes(g(thief).aff.lieux[0].n), "le faux emploi du temps ne montre pas le lieu du vol");
await thief.hover("#dhold"); await thief.mouse.down(); await thief.waitForSelector("#dhold.held"); assert.match(await thief.textContent("#dtext"), /C’est toi/); await shot(thief, "04-role-voleur"); await thief.mouse.up(); assert.match(await thief.textContent("#dtext"), /Maintiens/);
await Promise.all(all.map(p => p.click("#dready"))); await phase("search"); step("dossiers, un seul voleur");

for (let r = 0; r < 3; r++) {
  await shot(b, `1${r}-fouille`); if (!r) await shot(d, "10-fouille-paysage");
  /* la première fois, une innocente va chercher son secret */
  const self = inno[0], room = g(self).secret.room;
  await Promise.all(all.map((p, i) => p.click(`#rooms [data-v="${p === self && !r ? room : (i + r) % 7}"]`))); await phase("talk");
  if (!r) { assert.equal(g(self).secret.safe, true); step("fouille : son propre secret mis à l'abri"); }
  assert.ok(all.every(p => g(p).mine.length === r + 1));
  await shot(c, `2${r}-discussion`, true); if (!r) await shot(d, "20-discussion-paysage", true);
  if (r === 1) {   /* le voleur montre un faux indice, puis ne peut plus */
    await thief.click("#tshow"); assert.equal(await thief.locator("#plist .give[data-k=f]").count(), 6); await shot(thief, "30-choix-voleur", true);
    const f = thief.locator("#plist .give[data-k=f]").nth(3); await f.click(); await thief.locator("#plist .give", { hasText: "Confirmer" }).click();
    await inno[1].waitForSelector("#flash:not(.hide)"); await shot(inno[1], "31-annonce"); for (const p of inno) assert.ok(!JSON.stringify(st(p)).includes('"fake"'));
    await thief.waitForSelector("#tshow:disabled"); step("faux indice montré, indiscernable");
  } else {
    const p = inno[1]; await p.click("#tshow"); assert.equal(await p.locator("#plist .give[data-k=f]").count(), 0); await p.locator("#plist .give").first().click(); await p.locator("#plist .give", { hasText: "Confirmer" }).click(); await p.waitForSelector("#tshow:disabled");
  }
  for (const p of all) if (await p.isVisible("#flash")) await p.click("#flash").catch(() => {});
  if (r === 1) {
    await a.click("#talk .book"); await a.click('#kbody [data-x="s0"]'); assert.equal(await a.locator("#kbody .struck").count(), 1); await shot(a, "40-carnet"); await a.click("#ktabs [data-k=indices]"); await shot(a, "41-carnet-indices"); await a.click("#ktabs [data-k=soiree]"); await shot(a, "42-carnet-soiree"); await a.click("#kclose");
    await c.context().setOffline(true); await c.waitForSelector("text=Connexion perdue", { timeout: 30000 }); await c.context().setOffline(false); await c.waitForSelector(".sbar.hide", { state: "attached" }); await c.waitForSelector("#talk:not(.hide)"); step("coupure, puis retour à sa place");
  }
  await Promise.all(all.map(p => p.click("#tdone"))); await phase("vote"); await shot(a, `5${r}-vote`);
  const target = r === 1 ? thief : inno[r ? 2 : 0], ti = st(target).me;
  await Promise.all(all.map(p => p.click(`#who [data-v="${p === target ? st(p === a ? b : a).me : ti}"]`))); await phase("ask"); assert.equal(g(a).target, ti);
  const o = all.find(p => p !== target); await shot(o, `6${r}-question`); await shot(target, `6${r}-reponse`);
  if (r === 2) { await target.click("#amute"); await o.waitForSelector("text=refuse de répondre"); await shot(o, "63-refus"); for (let i = 0; i < 200 && g(a).phase === "ask"; i++) await sleep(50); } else await target.click("#asaid");
  if (r < 2) { await phase("search"); assert.equal(g(a).round, r + 1); }
  step(`manche ${r + 1}`);
}
await phase("accuse"); const m = g(thief).method, h = g(thief).hide;
assert.equal(await a.locator("#accuse .struck").count(), 0); await shot(a, "70-accusation-vide", true);
await Promise.all(all.map(async (p, i) => { await p.click(`#cwho [data-v="${p === thief ? st(inno[0]).me : t}"]`); await p.click(`#chow [data-v="${m}"]`); await p.click(`#chide [data-v="${i % 2 ? h : (h + 1) % 6}"]`); }));
await shot(a, "71-accusation", true); await Promise.all(all.map(p => p.click("#cast"))); await phase("end"); await sleep(2300);
await shot(a, "80-fin", true); await shot(d, "80-fin-paysage", true); assert.equal(g(a).free, false); assert.equal(g(a).pts[t], 0); assert.equal(g(a).pts[st(inno[0]).me], 3 + 1 + 2 + (all.indexOf(inno[0]) % 2)); step("voleur démasqué, points justes");

for (const [who, list] of frames) for (const x of list) {
  const j = JSON.stringify(x); assert.ok(!j.includes("token"));
  if (x.g && x.g.phase !== "end") { assert.equal(x.g.thief, who === thief.who); for (const k of ["who", "plans", "truth", "pts", ...(who === thief.who ? [] : ["hour", "method", "hide", "cover", "fakes"])]) assert.ok(!(k in x.g), `${who} : ${k}`); }
}
step("aucun secret reçu avant la fin");
assert.deepEqual(await Promise.all(all.map(p => p.evaluate(() => (JSON.parse(localStorage.getItem("ng.log")) || []).length))), [1, 0, 0, 0, 0]); step("statistiques enregistrées une seule fois");
await a.goto(`${SITE}/statistiques.html`); await a.waitForSelector("text=L'Enquête"); await a.goBack(); await a.waitForSelector("#end:not(.hide)");
await a.click("text=Nouvelle partie"); await a.waitForSelector("text=5 joueurs"); step("retour à la salle d'attente");
await browser.close();
if (bad.size) console.log("À revoir :\n" + [...bad].join("\n"));
assert.deepEqual(errors, []); console.log("TOUT EST OK");
