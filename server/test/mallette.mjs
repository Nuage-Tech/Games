/*
 * Essai complet de La Mallette : la gare et deux carnets simulés, avec de vrais touchers (environ deux minutes).
 * Lance d'abord « npm run dev » dans server/, et le site sur http://localhost:8080. Demande Playwright et Chromium.
 * Usage : node test/mallette.mjs [dossier de captures] [paysage] [une] (« une » : une seule manche, niveau Express)
 */
import { createRequire } from "node:module";
import assert from "node:assert/strict";
const { chromium, devices } = createRequire(import.meta.url)("playwright");
const SITE = process.env.SITE || "http://localhost:8080", API = process.env.API || "http://localhost:8787", shots = process.argv[2], land = process.argv.includes("paysage"), one = process.argv.includes("une");
const browser = await chromium.launch(), errors = [], frames = new Map(), bad = new Set();
const step = t => console.log("✓ " + t), sleep = ms => new Promise(r => setTimeout(r, ms)), st = p => frames.get(p.who).at(-1), g = p => st(p)?.g;
async function phone(who, device) {
  const ctx = await browser.newContext({ ...devices[device + (land ? " landscape" : "")], defaultBrowserType: undefined, locale: "fr-FR" });
  await ctx.addInitScript(([u, one]) => { localStorage.setItem("ng.salon.serveur", JSON.stringify(u)); if (one) { localStorage.setItem("ng.opt.mallette.rounds", "1"); localStorage.setItem("ng.opt.mallette.level", "1"); } }, [API, one]);
  const p = await ctx.newPage(); p.who = who; frames.set(who, []); p.setDefaultTimeout(8000);
  p.on("pageerror", e => errors.push(who + " : " + e.message + "\n" + e.stack));
  p.on("console", m => m.type() === "error" && !/ERR_INTERNET|WebSocket/.test(m.text()) && errors.push(who + " : " + m.text()));
  p.on("websocket", w => w.on("framereceived", f => { if (f.payload[0] === "{") { const m = JSON.parse(f.payload); if (m.t === "state") frames.get(who).push(m); } }));
  return p;
}
async function shot(p, f) {
  (await p.evaluate(() => [...(document.documentElement.scrollWidth > innerWidth ? ["page trop large"] : []),
    ...[...document.querySelectorAll("main>section:not(.hide) button, #book:not(.hide) #panel button, #book:not(.hide) #foot button, #book:not(.hide) #bar>*, #book:not(.hide) .crew small")].filter(e => e.offsetWidth && (e.scrollWidth > e.clientWidth + 1 || e.scrollHeight > e.clientHeight + 1) && getComputedStyle(e).display !== "inline").map(e => "texte coupé : " + (e.id || e.textContent.slice(0, 30))),
    ...(b => b && b.offsetWidth && b.scrollHeight > b.clientHeight + 1 ? ["carnet trop haut"] : [])(document.querySelector("#page"))])).forEach(b => bad.add(`${p.who}, ${f} : ${b}`));
  if (shots) await p.screenshot({ path: `${shots}/${f}.png` });
}
const until = async (f, t, n = 300) => { for (let i = 0; i < n && !f(); i++) await sleep(40); assert.ok(f(), t); };
const board = await phone("Gare", "Pixel 7"), a = await phone("Carnet A", "iPhone 13"), b = await phone("Carnet B", "iPhone SE"), all = [board, a, b];
await board.goto(`${SITE}/mallette.html`); await board.waitForTimeout(300); await shot(board, "01-entree");
await board.click("text=Ce téléphone est la gare"); await board.waitForSelector(".qr svg"); const code = (await board.textContent(".salon .code")).trim();
for (const p of [a, b]) { await p.goto(`${SITE}/mallette.html?salon=${code}`); await p.click(".door .big-btn"); await p.waitForSelector(".salon .code"); }
await board.waitForSelector(".salon .count:text('3 téléphones sur 3')"); await shot(board, "02-salle"); await board.click("text=Commencer"); await Promise.all(all.map(p => until(() => g(p)?.phase === "equipes", "équipes"))); step("trois téléphones reliés");
await a.click("[data-w='0']"); await a.fill("#n0", "Alice"); await a.fill("#n1", "Bruno"); await shot(a, "03-reseau"); await a.click("#tgo"); await until(() => g(b).net[0] === 0, "réseau pris"); assert.ok(await b.isDisabled("#nets [data-w='0']")); await shot(board, "03-gare");
await b.fill("#n0", "bruno"); await b.fill("#n1", "David"); await b.click("#tgo"); await b.waitForSelector("text=Ce prénom est déjà dans l’autre équipe"); await b.fill("#n0", "Chloé"); await b.fill("#n2", "Emma"); await b.click("#tgo"); await until(() => g(a).phase === "pret", "prêts");

const pick = async (p, w) => { await p.waitForSelector(`#rwho [data-w="${w}"]:not(:disabled)`, { timeout: 20000 }); await p.click(`#rwho [data-w="${w}"]`); };
/** Attend un tour nouveau, reçu par les trois téléphones : en ligne, la réponse à « Prêts ! » et l'état des carnets peuvent tarder. */
let seen = "0.0"; const mark = p => `${g(p).round}.${g(p).n}`;
const turn = async () => { await until(() => ["ordres", "pret", "end"].includes(g(board).phase) && mark(board) !== seen && all.every(p => g(p).phase === g(board).phase && mark(p) === mark(board)), "tour suivant", 700); seen = mark(board); };
const select = (p, i) => p.click(`[data-a="${i}"]`), walk = async (p, i, x, y) => { await select(p, i); await p.click(`.to[data-x="${x}"][data-y="${y}"]`); }, up = p => p.click("#bgo");
const swap = async (p, i, w, real) => { await select(p, i); await p.click(`#panel [data-w="${w}"]`); await p.click(`#panel [data-real="${real ? 1 : 0}"]`); };
await pick(a, 1); await pick(b, 0); await shot(a, "04-porteur"); await shot(b, "04-porteur-trois"); await shot(board, "04-gare"); await a.click("#rgo"); await b.click("#rgo"); await until(() => all.every(p => g(p).phase === "ordres"), "premier tour"); await sleep(400);

/* tour 1 : on touche l'agent puis la case ; un agent de trop sur une case est refusé */
await shot(a, "05-carnet"); await shot(b, "05-carnet"); await shot(board, "05-gare"); await select(a, 1); await shot(a, "06-choix"); await a.click('.to[data-x="1"][data-y="3"]'); await walk(a, 0, 0, 3); await walk(a, 2, 3, 3); await walk(a, 3, 4, 3); await shot(a, "07-ordres"); assert.equal(await a.locator("#panel small:text('marche')").count(), 4);
await up(a); await until(() => g(board).ready[0], "A prêt"); await up(a); await until(() => !g(board).ready[0], "A modifie"); await up(a); await walk(b, 0, 0, 1); await walk(b, 1, 1, 1); await walk(b, 2, 3, 1); await up(b); await until(() => g(board).phase === "revel", "révélation"); await sleep(300); await shot(a, "08-regardez"); await turn(); assert.deepEqual(g(board).pos[0][1], [1, 3]); step("premier tour : quatre agents avancent ensemble");

/* tour 2 : échange feint contre échange vrai, soupçons, question à voix haute */
await swap(a, 0, 1, false); await shot(a, "09-feinte"); await swap(b, 0, 1, true); await b.click('[data-f="1"]'); await b.click('[data-f="2"]'); await b.click('[data-f="2"]'); await shot(b, "09-soupcons");
await b.click("#bask"); await shot(b, "10-question"); await b.click('[data-f="1"]'); await until(() => g(a).ask, "question"); await sleep(200); await shot(a, "10-reponse"); await shot(board, "10-gare"); await a.click("#panel [data-yes='0']"); await until(() => g(board).said[0][1]?.yes === false, "réponse affichée"); assert.ok(await b.isDisabled("#bask"));
await up(a); await up(b); await until(() => g(board).phase === "revel", "révélation"); await sleep(1000); await shot(board, "11-echange"); assert.ok(!JSON.stringify(g(board)).includes("real")); await turn(); assert.equal(g(a).who, 1); assert.equal(g(b).who, 1); step("échange vrai et feinte : même geste sur la gare ; question posée, réponse mensongère affichée");

/* tour 3 : les équipes se croisent */
await walk(a, 1, 1, 2); await walk(a, 2, 3, 2); await up(a); await walk(b, 2, 3, 2); await up(b); await turn(); await sleep(300); await shot(board, "12-croisement"); await shot(a, "12-croisement");
/* tour 4 : fouille ratée, 1 point pour en face */
await select(a, 2); await shot(a, "13-fouille"); await a.click('#panel [data-s="2"]'); await up(a); await up(b); await until(() => g(board).phase === "revel", "fouille"); await sleep(1150); await shot(board, "13-faisceau"); await sleep(900); await shot(board, "14-rien"); await turn(); assert.deepEqual(g(board).pts, [0, 1]); assert.ok(g(a).stuck[0][2]); await shot(a, "14-immobile"); step("fouille ratée : un point pour l'adversaire, agent immobilisé");

/* coupure puis page rechargée */
await b.context().setOffline(true); await until(() => g(board).paused, "pause", 1200); await sleep(200); await shot(a, "15-pause"); await b.context().setOffline(false); await until(() => !g(board).paused, "reprise", 700); await a.reload(); await a.waitForSelector("#book:not(.hide)"); await until(() => !g(board).paused, "rechargé"); step("coupure et page rechargée");
/* tour 5 : B oublie de valider : le brouillon est joué à la fin du temps */
await walk(b, 3, 4, 1); await sleep(200); await walk(a, 1, 1, 1); await up(a); const wait = g(a).time; await until(() => g(board).phase === "revel", "temps écoulé", wait / 40 + 200); assert.deepEqual(g(board).turn.to[1][3], [4, 1]); await turn(); step("temps écoulé : le brouillon est joué");
/* tour 6 : mallette livrée */
await walk(a, 1, 1, 0); await up(a); await up(b); await until(() => g(board).phase === "revel", "dernier tour"); await sleep(2600); await shot(board, "16-livraison"); await until(() => g(board).last, "fin de manche"); assert.deepEqual(g(board).pts, [2, 1]); assert.deepEqual(g(board).last.how, ["livraison", ""]); await sleep(4300); await shot(board, "17-trajet"); await shot(a, "17-attente"); step("mallette livrée, vrai trajet rejoué");
for (const p of [a, b]) for (const s of frames.get(p.who)) assert.ok(!/"log"|"token"/.test(JSON.stringify(s)), "secret"); for (const s of frames.get("Gare")) if (["ordres", "revel"].includes(s.g?.phase) && !s.g.turn?.over) assert.ok(!/"who"|"plan"|"real"/.test(JSON.stringify(s.g)), "secret de la gare");
if (!one) for (const r of [1, 2]) {
  await pick(a, 2); await pick(b, 2); if (r === 1) { await shot(a, "20-manche2"); await shot(board, "20-manche2"); } await a.click("#rgo"); await b.click("#rgo"); await until(() => all.every(p => g(p).phase === "ordres" && g(p).round === r), "manche"); seen = mark(board);
  await walk(a, 2, 3, 3); await up(a); await walk(b, 2, 3, 1); await up(b); await turn(); await walk(a, 2, 3, 2); await up(a); await up(b); await turn(); await select(b, 2); await b.click('#panel [data-s="2"]'); await up(b); await up(a); await until(() => g(board).phase === "revel", "fouille"); if (r === 1) { await sleep(2150); await shot(board, "21-trouve"); } await until(() => g(board).round > r, "manche finie", 400);
}
await sleep(one ? 2600 : 5400); assert.equal(g(board).phase, "end"); assert.deepEqual(g(board).pts, one ? [2, 1] : [2, 5]); await board.waitForSelector("#again", { timeout: 20000 }); await sleep(2300); for (const [p, n] of [[board, "gare"], [a, "a"], [b, "b"]]) await shot(p, "30-fin-" + n); step(`fin : ${g(board).pts.join(" à ")}`);
assert.deepEqual(await Promise.all(all.map(p => p.evaluate(() => (JSON.parse(localStorage.getItem("ng.log")) || []).length))), [1, 0, 0]); step("statistiques enregistrées une seule fois");
await board.click("text=Rejouer"); await board.waitForSelector(".salon .count:text('3 téléphones sur 3')"); await a.waitForSelector(".salon:not(.hide)"); step("retour à la salle d'attente");
await browser.close(); if (bad.size) console.log("À revoir :\n" + [...bad].join("\n")); assert.deepEqual(errors, []); console.log("TOUT EST OK");
