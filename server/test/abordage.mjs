/*
 * Essai complet d'Abordage ! : la mer et deux navires simulés, avec de vrais gestes (environ trois minutes).
 * Lance d'abord « npm run dev » dans server/, et le site sur http://localhost:8080. Demande Playwright et Chromium.
 * Usage : node test/abordage.mjs [dossier de captures] [paysage] [une] (« une » : une seule manche, niveau Capitaines)
 */
import { createRequire } from "node:module";
import assert from "node:assert/strict";
import "../../games/abordage/mer.js";
const { chromium, devices } = createRequire(import.meta.url)("playwright"), { Mer } = globalThis;
const SITE = process.env.SITE || "http://localhost:8080", API = process.env.API || "http://localhost:8787", shots = process.argv[2], land = process.argv.includes("paysage"), one = process.argv.includes("une");
const browser = await chromium.launch(), errors = [], frames = new Map(), bad = new Set();
const step = t => console.log("✓ " + t), sleep = ms => new Promise(r => setTimeout(r, ms)), st = p => frames.get(p.who).at(-1), g = p => st(p)?.g;
async function phone(who, device) {
  const ctx = await browser.newContext({ ...devices[device + (land ? " landscape" : "")], defaultBrowserType: undefined, locale: "fr-FR" });
  await ctx.addInitScript(([u, one]) => { localStorage.setItem("ng.salon.serveur", JSON.stringify(u)); if (one) { localStorage.setItem("ng.opt.abordage.wins", "1"); localStorage.setItem("ng.opt.abordage.level", "1"); } }, [API, one]);
  const p = await ctx.newPage(); p.who = who; frames.set(who, []); p.setDefaultTimeout(12000);
  p.on("pageerror", e => errors.push(who + " : " + e.message + "\n" + e.stack));
  p.on("console", m => m.type() === "error" && !/ERR_INTERNET|WebSocket/.test(m.text()) && errors.push(who + " : " + m.text()));
  p.on("websocket", w => w.on("framereceived", f => { if (f.payload[0] === "{") { const m = JSON.parse(f.payload); m.at = Date.now(); if (m.t === "state") frames.get(who).push(m); } }));
  return p;
}
async function shot(p, f) {
  (await p.evaluate(() => { const v = e => e.offsetWidth && getComputedStyle(e).visibility !== "hidden"; return [...(document.documentElement.scrollWidth > innerWidth ? ["page trop large"] : []),
    ...[...document.querySelectorAll("main>section:not(.hide) button, #hull:not(.hide) #deck>:not(#holes,#mess,#fight) button:not(#wheel,#pump), #hull:not(.hide) #bar>*")].filter(e => v(e) && (e.scrollWidth > e.clientWidth + 1 || e.scrollHeight > e.clientHeight + 1)).map(e => "texte coupé : " + (e.id || e.textContent.slice(0, 30)))]; })).forEach(b => bad.add(`${p.who}, ${f} : ${b}`));
  if (shots) await p.screenshot({ path: `${shots}/${f}.png` });
}
const until = async (f, t, n = 300) => { for (let i = 0; i < n && !f(); i++) await sleep(40); assert.ok(f(), t); };
const board = await phone("Mer", "Pixel 7"), a = await phone("Navire A", "iPhone 13"), b = await phone("Navire B", "iPhone SE"), all = [board, a, b];
await board.goto(`${SITE}/abordage.html`); await board.waitForTimeout(300); await shot(board, "01-entree");
assert.ok(await board.isHidden("#sname")); await board.click("text=Ce téléphone est la mer"); await board.waitForSelector(".qr svg"); const code = (await board.textContent(".salon .code")).trim();
await Promise.all([a, b].map(async p => { await p.goto(`${SITE}/abordage.html?salon=${code}`); await p.click(".door .big-btn"); await p.waitForSelector(".salon .code"); }));
await board.waitForSelector(".salon .count:text('3 téléphones sur 3')"); await shot(board, "02-salle"); await board.click("text=Commencer"); step("trois téléphones reliés");
await Promise.all(all.map(p => until(() => g(p)?.phase === "equipes", "équipages"))); await shot(board, "03-mer"); await shot(b, "03-equipage");
const ia = st(a).me - 1, ib = 1 - ia;
await a.click("[data-w='0']"); await a.fill("#n0", "Alice"); await a.fill("#n1", "Bruno"); await a.click("#tgo"); await until(() => g(b).ship[ia] === 0, "navire pris"); assert.ok(await b.isDisabled("[data-w='0']"));
await b.fill("#n0", "bruno"); await b.fill("#n1", "David"); await b.click("#tgo"); await b.waitForSelector("text=Ce prénom est déjà dans l’autre équipage"); await b.fill("#n0", "Chloé"); await b.fill("#n2", "Emma"); await b.click("#tgo");
await until(() => g(a).phase === "pret", "prêts"); await sleep(400); await shot(a, "04-roles"); await shot(b, "04-roles-trois"); await shot(board, "04-mer"); await a.click("#rgo"); await b.click("#rgo"); await until(() => g(board).phase === "mer", "en mer");
await sleep(1500); await shot(a, "05-compte"); await sleep(2400); await shot(board, "06-depart"); await shot(b, "06-pont"); step("équipages, rôles et départ");

/* ---------- Pilotage ---------- */
const send = (p, m) => p.evaluate(m => { if (g && g.phase === "mer") room.send({ ...m, r: g.round }); }, m), play = () => g(board).phase === "mer" && !g(board).paused;
/** Positions calculées jusqu'à maintenant, comme le fait la page. */
function now() { const f = st(board), s = f.g.s.map(x => ({ ...x })); if (!f.g.fight) for (let k = 0; k < Math.min(80, (Date.now() - f.at) / 50); k++) { s.forEach(x => Mer.pas(x, f.g.rocs)); Mer.duo(...s); } return s; }
let steering = true, nurse = false, dist = 150, ram = false;
/** Chaque navire tourne autour de l'autre, ou fonce dessus (ram). A bouche toujours ses brèches ; B seulement si nurse est vrai. */
const pilot = (async () => { while (steering) { if (play() && !g(board).fight) { const s = now(); for (const [p, i] of [[a, ia], [b, ib]]) { if (p === a || nurse) for (const h of g(p).holes || []) if (!h.held) await send(p, { t: "hold", id: h.id, on: true }).catch(() => {}); if (nurse && g(p).water > 5) await send(p, { t: "pump" }).catch(() => {}); if (p.hand) continue; const o = s[1 - i], me = s[i], to = Math.atan2(o.y - me.y, o.x - me.x), d = Math.hypot(o.y - me.y, o.x - me.x), side = Mer.tour(to - me.h) > 0 ? -1 : 1, aim = ram ? to : to + side * Math.max(.5, Math.min(1.9, 1.57 + (dist - d) / 110)); await send(p, { t: "helm", a: Math.max(-1, Math.min(1, Mer.tour(aim - me.h) * 2)) }).catch(() => {}); } } await sleep(150); } })();
const gun = (p, c) => p.locator(`.gun[data-c="${c}"]`), load = async (p, c) => { for (let k = 0; k < 14 && play() && !g(board).fight; k++) { const t = await gun(p, c).locator(".load").textContent(); if (t.startsWith("Feu")) return true; await gun(p, c).locator(".load").dispatchEvent("pointerdown"); await sleep(330); } return false; };
/** Attend que l'ennemi passe devant un canon, règle la distance et tire. */
async function shoot(p, i, n = 400) {
  for (let k = 0; k < n && play() && !g(board).fight; k++) {
    const s = now(); for (const c of [0, 1]) { const v = Mer.vue(s[i], s[1 - i], c); if (!v || v.d > 315 || v.d < 62) continue; const e = (v.d - 60) / 260, q = Mer.cible(s[i], c, e), t = 600 + v.d * 3, o = { ...s[1 - i] }; for (let m = 0; m < t / 50; m++) Mer.pas(o, g(board).rocs); if (!Mer.dedans(o, q.x, q.y, 6)) continue;
      if (!(await gun(p, c).locator(".load").textContent()).startsWith("Feu")) continue; await p.evaluate(([c, e]) => { const el = document.querySelectorAll(".port")[c]; el.focus(); const d = e - (+(el.getAttribute("aria-valuenow") ?? 40)) / 100, n = Math.round(Math.abs(d) / .05); for (let i = 0; i < n; i++) el.dispatchEvent(new KeyboardEvent("keydown", { key: d > 0 ? "ArrowUp" : "ArrowDown" })); }, [c, e]); await gun(p, c).locator(".load").dispatchEvent("pointerdown"); return true; }
    await sleep(50);
  } return false;
}
const center = async (p, s) => { const r = await p.locator(s).boundingBox(); return [r.x + r.width / 2, r.y + r.height / 2, r]; };
/* barre et sabord, au doigt */
a.hand = true; { const [x, y, r] = await center(a, "#wheel"), R = r.width * .35; await a.mouse.move(x, y - R); await a.mouse.down(); for (let k = 1; k <= 9; k++) await a.mouse.move(x + Math.sin(k * .17) * R, y - Math.cos(k * .17) * R); await until(() => g(board).s[ia].w > .5, "la barre tourne"); await shot(a, "10-barre"); await a.mouse.up(); await until(() => Math.abs(g(board).s[ia].w) < .05, "la barre revient"); } a.hand = false; step("barre tournée, puis revenue au milieu");
await load(a, 0); { const [x, y] = await center(a, ".gun[data-c='0'] .port"); await a.mouse.move(x, y); await a.mouse.down(); await a.mouse.move(x, y - 50, { steps: 5 }); if (!one) await until(() => g(board).aim[ia][0]?.e > .5, "la mire suit"); await sleep(200); await shot(a, "11-charge"); await shot(board, "11-mire"); await a.mouse.up(); } step("canon chargé, distance réglée au doigt");

/** Tire jusqu'à voir arriver cet événement chez l'autre. */
async function hit(p, i, m = 0) { const from = g(board).ev.at(-1)?.s || 0, done = () => g(board).ev.some(e => e.s > from && e.k === "touche" && e.t === 1 - i && e.m === m); for (let k = 0; k < 25 && play() && !done(); k++) { if (g(board).fight) { await sleep(500); continue; } if (m && g(p).stock[m]) await p.locator(`#ammo [data-m="${m}"]`).dispatchEvent("pointerdown"); await load(p, 0); await load(p, 1); if (await shoot(p, i)) { await sleep(350); if (k === 0) await shot(board, "12-boulet"); await sleep(1500); } } return done(); }
let fought = false;
async function brawl() { await until(() => g(board).fight, "abordage", 900); await sleep(2300); await shot(b, "30-abordage"); await shot(board, "30-mer"); while (g(board).fight) { const m = a.locator(".man:not([style*='hidden'])").first(); await m.dispatchEvent("pointerdown", {}, { timeout: 300 }).catch(() => {}); await sleep(120); if (g(board).fight?.men.some(m => m.on === ib && m.left > 300) && !fought) { fought = true; await shot(board, "31-saut"); } } await sleep(250); await shot(b, "32-deborde"); await shot(board, "32-separation"); }
assert.ok(await hit(a, ia), "au but"); await sleep(60); await shot(board, "13-impact"); await sleep(500); await shot(b, "14-breche"); assert.ok(await b.locator(".hole").count()); step("boulet au but : l'écran d'en face est percé");
{ const h = b.locator(".hole:not(.fixed)").first(), r = await h.boundingBox(), n = g(b).holes.length; await b.mouse.move(r.x + r.width / 2, r.y + r.height / 2); await b.mouse.down(); await sleep(1300); await shot(b, "15-doigt"); await until(() => g(b).holes.length < n || g(board).fight, "brèche bouchée"); await sleep(80); await shot(b, "16-planche"); await b.mouse.up(); step("brèche bouchée en gardant le doigt"); }
nurse = !one;
{ const w = g(b).water; for (let k = 0; k < 6; k++) { await b.locator("#pump").dispatchEvent("pointerdown"); await sleep(300); } if (!g(board).fight && !g(b).flow) assert.ok(g(b).water < w || g(b).water < 1); step("eau pompée"); }
if (!one) {
  ram = true; await brawl(); ram = false; assert.equal(g(a).st, undefined); step("abordage : marins rejetés d'un écran à l'autre");
  await until(() => !g(b).holes.length, "brèches bouchées");
  /* coupure : tout s'arrête, puis reprend */
  await b.context().setOffline(true); await until(() => g(board).paused, "pause", 1200); await sleep(200); await shot(board, "20-pause"); await b.context().setOffline(false); await until(() => !g(board).paused, "reprise", 600); await a.reload(); await until(() => st(a)?.g?.phase === "mer" && !g(board).paused, "rechargé").catch(e => { console.log(JSON.stringify([board, a, b].map(p => ({ me: st(p).me, phase: g(p)?.phase, paused: g(p)?.paused, off: g(p)?.off, water: g(p)?.water, last: g(p)?.last, age: Date.now() - st(p).at })))); throw e; }); await a.waitForSelector("#hull:not(.hide)"); nurse = false; step("coupure et page rechargée en pleine bataille");
}
/** A coule B, qui ne bouche rien. Les munitions spéciales servent dès qu'on en a. */
const seenFx = new Set();
async function battle() {
  const r = g(board).round; let t = Date.now();
  const watch = (async () => { while (g(board).phase === "mer" && g(board).round === r) { for (const [p, i] of [[a, ia], [b, ib]]) for (const f of g(p).fx || []) if (!seenFx.has(f.k)) { seenFx.add(f.k); await sleep(700); await shot(p, "40-" + f.k); const n = () => (g(p).fx || []).some(x => x.id === f.id);
        if (f.k === "chaines") { const q = await p.locator(".chaines").boundingBox().catch(() => null); if (q) for (let k = 0; k < 4 && n(); k++) { const x = q.x + q.width * (.3 + k * .13); await p.mouse.move(x, q.y + 2); await p.mouse.down(); await p.mouse.move(x + 10, q.y + q.height - 2, { steps: 24 }); await p.mouse.up(); } } else for (let k = 0; k < 9 && n(); k++) { await p.locator(".poulpe button").dispatchEvent("pointerdown", {}, { timeout: 300 }).catch(() => {}); await sleep(200); }
        await until(() => !n() || g(board).phase !== "mer", "effet effacé", 200); step("effet effacé : " + f.k); }
      if (g(b).water > 55 && !seenFx.has("eau")) { seenFx.add("eau"); await shot(b, "41-eau"); await shot(board, "41-eau"); } if (g(board).storm && !seenFx.has("t")) { seenFx.add("t"); await sleep(1500); await shot(board, "42-tempete"); } await sleep(100); } })();
  while (g(board).phase === "mer" && g(board).round === r && Date.now() - t < 260_000) { if (g(board).fight) { await a.locator(".man:not([style*='hidden'])").first().dispatchEvent("pointerdown", {}, { timeout: 250 }).catch(() => {}); await sleep(100); continue; } const s = g(a).stock || [], m = s[2] ? 2 : s[1] ? 1 : 0; await a.locator(`#ammo [data-m="${m}"]`).dispatchEvent("pointerdown").catch(() => {}); await load(a, 0); await load(a, 1); await shoot(a, ia, 60); }
  await watch;
}
await battle(); await sleep(700); await shot(b, "50-coule"); await sleep(1300); await shot(board, "50-naufrage"); await shot(b, "51-abysses"); step(`navire coulé (${g(board).last.how})`);
if (!one) { await until(() => g(board).phase === "pret", "manche suivante"); await sleep(4600); await shot(a, "52-manche2"); await shot(board, "52-manche2"); await a.click("#rgo"); await b.click("#rgo"); await until(() => g(board).phase === "mer", "manche 2"); await sleep(3800); await battle(); }
steering = false; await pilot; await until(() => g(board).phase === "end" || g(board).phase === "pret", "fin"); assert.equal(g(board).phase, "end"); await sleep(5200); for (const [p, n] of [[board, "mer"], [a, "a"], [b, "b"]]) await shot(p, "60-fin-" + n); step(`fin : ${g(board).wins.join(" à ")}`);
for (const p of [a, b]) for (const s of frames.get(p.who)) assert.ok(!/"balls"|"aim"|"crates"|"token"/.test(JSON.stringify(s)), "secret");
assert.deepEqual(await Promise.all(all.map(p => p.evaluate(() => (JSON.parse(localStorage.getItem("ng.log")) || []).length))), [1, 0, 0]); step("statistiques enregistrées une seule fois");
await board.click("text=Rejouer"); await board.waitForSelector(".salon .count:text('3 téléphones sur 3')"); await a.waitForSelector(".salon:not(.hide)"); step("retour à la salle d'attente");
await browser.close(); if (bad.size) console.log("À revoir :\n" + [...bad].join("\n")); assert.deepEqual(errors, []); console.log("TOUT EST OK");
