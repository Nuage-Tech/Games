/*
 * Essai complet d'Un seul écho avec quatre téléphones simulés et quatre joueurs automatiques, d'un salon à la fin de la partie (environ deux minutes).
 * Lance d'abord « npm run dev » dans server/, et le site sur http://localhost:8080. Demande Playwright et Chromium.
 * Usage : node test/echo.mjs [dossier de captures]
 */
import { createRequire } from "node:module";
import assert from "node:assert/strict";
const { chromium, devices } = createRequire(import.meta.url)("playwright");
const SITE = process.env.SITE || "http://localhost:8080", API = process.env.API || "http://localhost:8787", shots = process.argv[2];
const browser = await chromium.launch(), errors = [], frames = new Map(), bad = new Set(), bots = [];
const step = t => console.log("✓ " + t), sleep = ms => new Promise(r => setTimeout(r, ms)), g = p => frames.get(p.who).at(-1)?.g;
async function phone(name, device) {
  const ctx = await browser.newContext({ ...devices[device], defaultBrowserType: undefined, locale: "fr-FR" });
  await ctx.addInitScript(u => { localStorage.setItem("ng.salon.serveur", JSON.stringify(u)); localStorage.setItem("ng.sound", "false"); localStorage.setItem("ng.opt.echo.n", "6"); }, API);
  const p = await ctx.newPage(); p.who = name; frames.set(name, []); p.setDefaultTimeout(15000);
  p.on("pageerror", e => errors.push(name + " : " + e.message));
  p.on("console", m => m.type() === "error" && !/ERR_INTERNET|WebSocket/.test(m.text()) && errors.push(name + " : " + m.text()));
  p.on("websocket", w => w.on("framereceived", f => { if (f.payload[0] === "{") { const m = JSON.parse(f.payload); if (m.t === "state") frames.get(name).push(m); } }));
  return p;
}
/* Rien ne dépasse sur les côtés, aucun bouton ne coupe son texte ; tall : l'écran tient sans défiler */
async function fits(p, where, tall) {
  (await p.evaluate(tall => [...(document.documentElement.scrollWidth > innerWidth ? ["page trop large"] : []),
    ...(tall && document.documentElement.scrollHeight > innerHeight + 1 ? [`défile de ${document.documentElement.scrollHeight - innerHeight} px`] : []),
    ...[...document.querySelectorAll("main>section:not(.hide) *")].filter(e => { const r = e.getBoundingClientRect(); return r.width && (r.right > innerWidth + 1 || r.left < -1) && !e.closest("svg"); }).map(e => "dépasse : " + e.textContent.slice(0, 40)),
    ...[...document.querySelectorAll("main>section:not(.hide) button, .clue")].filter(e => e.offsetWidth && (e.scrollWidth > e.clientWidth + 1 || e.scrollHeight > e.clientHeight + 1)).map(e => "texte coupé : " + e.textContent.slice(0, 40))], tall)).forEach(b => bad.add(`${p.who}, ${where} : ${b}`));
}
async function shot(p, f, full, wait = 900) { if (shots) { await sleep(wait); await p.screenshot({ path: `${shots}/${f}.png`, fullPage: !!full }); } await fits(p, f, !full); }

/* Joueurs automatiques : le même indice pour les deux premiers, un indice différent pour les autres */
const SAID = ["lumière", "lumières", "anticonstitution", "vent"];
function bot(name, k, code) {
  const w = new WebSocket(`${API.replace(/^http/, "ws")}/salons/${code}`, { headers: { Origin: "http://localhost:8080" } }); let last = "";
  w.onopen = () => w.send(JSON.stringify({ t: "hello", name, token: name.replace(/[^A-Z]/gi, "").padEnd(24, "x") }));
  w.onmessage = e => {
    if (e.data[0] !== "{") return; const m = JSON.parse(e.data), x = m.g; if (!x) return; const at = x.phase + x.r + (x.phase === "check" ? x.done[m.me] : ""); if (at === last) return; last = at; const me = x.who === m.me, say = o => w.send(JSON.stringify({ r: x.r, ...o }));
    if (x.phase === "pick" && me) setTimeout(() => say({ t: "pick", l: 2 }), 2500); if (x.phase === "write" && !me) say({ t: "clue", d: [SAID[k]] }); if (x.phase === "check" && !me) say({ t: "ok" }); if (x.phase === "guess" && me) say({ t: "pass" }); if (x.phase === "show") say({ t: "next" });
  };
  const beat = setInterval(() => w.readyState === 1 && w.send("ping"), 5000); w.onclose = () => clearInterval(beat);   /* sans signe de vie, le salon le croit absent */
  bots.push(w);
}

const all = [];
for (const [n, d] of [["Alice", "iPhone SE"], ["Bruno", "Pixel 7"], ["Chloé", "iPhone 13"], ["David", "iPhone 13 landscape"]]) all.push(await phone(n, d));
const [a, b, c, d] = all;
const until = async (phase, r) => { for (let i = 0; i < 600 && !all.every(p => g(p)?.phase === phase && (r === undefined || g(p).r === r)); i++) await sleep(50); assert.ok(all.every(p => g(p).phase === phase), `${phase} attendu, ${all.map(p => p.who + " " + g(p).phase + g(p).r).join(", ")} reçu ; ${frames.get("Alice").slice(-25).map(x => x.g?.phase + ":" + Math.round(x.g?.left / 1000)).join(" ")}`); };
await a.goto(`${SITE}/echo.html`); await shot(a, "01-entree-petit"); await c.goto(`${SITE}/echo.html`); await shot(c, "01-entree");
await a.click("text=Chacun son téléphone"); await a.fill("#sname", "Alice"); await a.click("text=Créer une partie"); await a.waitForSelector(".qr svg");
const code = (await a.textContent(".salon .code")).trim(); assert.ok(await a.isDisabled(".salon .big-btn"));
for (const p of [b, c, d]) { await p.goto(`${SITE}/echo.html?salon=${code}`); await p.fill("#sname", p.who); await p.click(".door .big-btn"); await p.waitForSelector(".salon:not(.hide)"); }
await a.waitForSelector('.salon .count:has-text("4 joueurs")'); ["Emma", "Farid", "Gaëlle", "Jean-Christophe"].forEach((n, k) => bot(n, k, code));
await a.waitForSelector('.salon .count:has-text("8 joueurs")'); await shot(a, "02-salle", true); await a.click(".salon >> text=Commencer"); await until("pick"); step(`salon ${code}, huit joueurs`);

let words = 0, sum = 0; const who = [];
for (let k = 0; k < 6; k++) {
  await until("pick"); const w = g(a).who, lead = all[w]; who.push(w); const help = all.filter(p => p !== lead); if (k < 2) await Promise.all([shot(c, `10-galerie-${k}`), shot(a, `10-galerie-petit-${k}`), shot(d, `10-galerie-paysage-${k}`)]);
  if (lead) await lead.click(`#caves [data-l="${k % 3 + 1}"]`); await until("write");
  const h0 = help[0];
  if (!g(h0).mine) { await h0.fill("#c0", "deux mots"); await h0.click("#wform .big-btn"); await h0.waitForSelector('#werr:has-text("sans espace")'); await h0.fill("#c0", g(h0).word); await h0.click("#wform .big-btn"); await h0.waitForSelector('#werr:has-text("Trop proche")'); }
  if (k < 3) await Promise.all(help.map(p => shot(p, `20-indice-${k}-${p.who}`, false, 500))); if (lead) await shot(lead, `21-attente-${k}`);
  const mine = ["algue", "chat", "chatte", "rumeur"]; for (const [j, p] of help.entries()) { await p.fill("#c0", mine[j]); await p.press("#c0", "Enter"); if (j === 0) { await p.waitForSelector("#wait:not(.hide)"); if (!k) await shot(p, "22-envoye"); } }
  await until("check"); const p = help[1], at = t => g(p).list.findIndex(x => x.t === t); assert.equal(g(p).list.filter(x => x.cut).length, ["Emma", "Farid"].includes(frames.get("Alice").at(-1).players[w].name) ? 0 : 2, "lumière et lumières"); if (k < 3) await Promise.all(help.map(q => shot(q, `30-comparer-${k}-${q.who}`, true)));
  await p.click(`#klist [data-k="${at("chat")}"]`); await p.waitForSelector(`#klist [data-k="${at("chat")}"].cut`); await p.click(`#klist [data-k="${at("chatte")}"]`); await p.waitForSelector(`#klist [data-k="${at("chatte")}"].cut`); await sleep(200);
  for (const q of help) await q.click("#kok"); await until(lead ? "guess" : "show");
  if (lead) {
    const txt = await lead.textContent("#glist"); assert.ok(!txt.includes("chat") && txt.includes("algue")); const word = g(help[0]).word;
    assert.ok(!frames.get(lead.who).some(x => x.g && x.g.r === g(lead).r && x.g.phase !== "show" && JSON.stringify(x.g).includes(word)), "le mot est resté secret"); await Promise.all([shot(lead, `40-deviner-${k}`, k > 0), shot(help[2], `41-regarder-${k}`, true)]);
    if (words === 1) { await lead.fill("#gin", "zzzzz"); await lead.click("#gform .big-btn"); await until("show"); await shot(lead, "51-rate", true); await shot(help[0], "51-rate-autre", true); await help[0].click("#syes"); await lead.waitForSelector("#sbox:not(.no)"); await sleep(200); }
    else { await lead.fill("#gin", "le " + word.toLowerCase()); await lead.press("#gin", "Enter"); await until("show"); }
    words++; sum += g(a).gain; await shot(lead, `50-trouve-${k}`, true);
  }
  assert.equal(g(a).sum, sum); if (k === 1) { await b.reload(); await b.waitForSelector("#show:not(.hide)"); step("page rechargée : place retrouvée"); }
  await Promise.all(all.map(q => q.click("#snext").catch(() => {}))); step(`salle ${k + 1}, ${sum} cristaux`);
}
await until("end"); await sleep(2300); await shot(a, "60-fin-petit", true); await shot(c, "60-fin", true); await shot(d, "60-fin-paysage", true); assert.equal(new Set(who).size, 6); step("fin de partie, six explorateurs différents");
for (const list of frames.values()) for (const x of list) assert.ok(!JSON.stringify(x).includes('"token"')); step("aucun secret reçu avant l'heure");
assert.deepEqual(await Promise.all(all.map(p => p.evaluate(() => (JSON.parse(localStorage.getItem("ng.log")) || []).length))), [1, 0, 0, 0]); step("statistiques enregistrées une seule fois");
await a.goto(`${SITE}/statistiques.html`); await a.waitForSelector("text=Un seul écho"); if (shots) await a.screenshot({ path: shots + "/70-stats.png", fullPage: true }); await a.goBack(); await a.waitForSelector("#end:not(.hide)");
await a.click("text=Rejouer"); await a.waitForSelector('.salon .count:has-text("8 joueurs")'); step("retour à la salle d'attente");
bots.forEach(w => w.close()); await browser.close();
if (bad.size) console.log("À revoir :\n" + [...bad].join("\n"));
assert.deepEqual(errors, []); console.log("TOUT EST OK");
