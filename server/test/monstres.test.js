import test from "node:test";
import assert from "node:assert/strict";
import * as jeu from "../src/jeux/monstres.js";
import * as inv from "../src/jeux/monstres-inventeur.js";

const T = 1e6;
function game(opts = {}) {
  const g = jeu.start(3, jeu.options(opts));
  assert.ok(jeu.act(g, 1, { t: "team", names: ["Alice", "Bruno"], side: 0 }, T)); assert.ok(jeu.act(g, 2, { t: "team", names: ["Chloé", "David", "Emma"], side: 1 }, T));
  return g;
}
function round(g, now) { const n = Math.max(now, g.fall || 0); jeu.act(g, 1, { t: "ready", r: g.round }, n); jeu.act(g, 2, { t: "ready", r: g.round }, n); assert.equal(g.phase, "duel"); g.lots.fill(0); g.next = []; }
/** Combat prêt, ville rasée, monstres face à face à la distance voulue. */
function duel(d = 1.8, opts) { const g = game(opts); round(g, T); Object.assign(g.m[0], { x: 0, y: d / 2 }); Object.assign(g.m[1], { x: 0, y: -d / 2 }); return g; }
const A = (g, i, m, now) => jeu.act(g, i, { r: g.round, ...m }, now);
const run = (g, from, ms) => { for (let n = from; n <= from + ms; n += 40) jeu.tick(g, n); return from + ms; };

test("réglages : seules les valeurs prévues passent", () => {
  assert.deepEqual(jeu.options(), { level: 0, wins: 2 }); assert.deepEqual(jeu.options({ level: "1", wins: 9 }), { level: 0, wins: 2 }); assert.deepEqual(jeu.options({ level: 1, wins: 1 }), { level: 1, wins: 1 });
});

test("équipes : deux ou trois prénoms différents, un monstre chacune", () => {
  const g = jeu.start(3, jeu.options()), t = (i, names, side) => jeu.act(g, i, { t: "team", names, side }, T);
  assert.ok(!t(0, ["A", "B"], 0), "la ville n'est pas une équipe"); assert.ok(!t(1, ["A"], 0)); assert.ok(!t(1, ["A", "a"], 0)); assert.ok(!t(1, "AB", 0));
  assert.ok(t(1, ["A", "B"], 0)); assert.ok(!t(2, ["C", "D"], 0), "monstre pris"); assert.deepEqual(t(2, ["C", "b"], 1), { say: { t: "double" } });
  jeu.act(g, 1, { t: "team", undo: true }, T); assert.ok(t(1, ["A", "B", "E", "F"], 1)); assert.equal(g.names[0].length, 3); assert.ok(t(2, ["C", "D"], 0)); assert.equal(g.phase, "pret");
});

test("ville : la même des deux côtés, avec de quoi lancer, et une place au départ", () => {
  for (let k = 0; k < 60; k++) { const l = jeu.city(); assert.deepEqual(l, l.slice().reverse()); assert.ok(l.filter(v => v > 1).length >= 12); assert.equal(l[29] + l[30], 0); }
});

test("jambes : « en haut » éloigne de soi des deux côtés, et rien de faux ne passe", () => {
  const g = duel(10), t = g.t0; assert.ok(!A(g, 1, { t: "go", x: 0, y: -1 }, t - 1)); assert.equal(A(g, 1, { t: "go", x: 0, y: -1 }, t), "muet"); assert.equal(A(g, 2, { t: "go", x: 0, y: -9 }, t), "muet"); A(g, 2, { t: "go", x: "a", y: null }, t); A(g, 2, { t: "go", x: 0, y: -9 }, t);
  assert.ok(!A(g, 1, { t: "go", x: Infinity, y: 0 }, t)); run(g, t, 1000); assert.ok(Math.abs(g.m[0].y - 2.4) < .2, String(g.m[0].y)); assert.ok(Math.abs(g.m[1].y + 2.4) < .2);
  A(g, 1, { t: "go", x: 1, y: 0 }, t + 1000); run(g, t + 1000, 9000); assert.ok(g.m[0].x <= 4.9);
});

test("marcher écrase les maisons, les immeubles arrêtent", () => {
  const g = duel(17), t = g.t0; g.lots[21] = 1; Object.assign(g.m[0], { x: -1.25, y: 6.2 }); A(g, 1, { t: "go", x: 0, y: -1 }, t); run(g, t, 1200); assert.equal(g.lots[21], 0); assert.equal(g.st[0].immeubles, 1); assert.ok(g.m[0].rage > 0);
  g.lots[17] = 2; run(g, t + 1200, 2500); assert.equal(g.lots[17], 2); assert.ok(Math.hypot(g.m[0].x + 1.25, g.m[0].y - 1.25) >= 1.2);
});

test("poings : une main, puis les deux ensemble ; il faut être près", () => {
  const g = duel(), t = g.t0; assert.ok(A(g, 1, { t: "hit", k: 0 }, t)); assert.equal(g.m[1].hp, jeu.HP - 4); assert.ok(!A(g, 1, { t: "hit", k: 0 }, t + 100), "ce bras récupère");
  assert.ok(A(g, 1, { t: "hit", k: 1 }, t + 200)); assert.equal(g.m[1].hp, jeu.HP - 11); assert.ok(!A(g, 1, { t: "hit", k: 1 }, t + 900)); assert.ok(!A(g, 1, { t: "hit", k: 2 }, t + 2000));
  g.m[1].y = -6; A(g, 1, { t: "hit", k: 1 }, t + 3000); assert.equal(g.m[1].hp, jeu.HP - 11);
});

test("garde : elle amortit et étourdit celui qui frappe à une main", () => {
  const g = duel(), t = g.t0; assert.ok(A(g, 2, { t: "guard", on: true }, t)); A(g, 1, { t: "hit", k: 0 }, t); assert.equal(g.m[1].hp, jeu.HP - 1); assert.ok(!A(g, 1, { t: "hit", k: 1 }, t + 300), "étourdi"); assert.ok(A(g, 1, { t: "hit", k: 1 }, t + 600));
});

test("immeuble : arraché, porté, lancé ; le monstre touché tombe et se relève en tapant", () => {
  const g = duel(6), t = g.t0; g.lots[18] = 3; Object.assign(g.m[0], { x: 1.25, y: 3.2 }); Object.assign(g.m[1], { x: 1.25, y: -3 });
  assert.ok(!A(g, 1, { t: "throw" }, t)); assert.ok(A(g, 1, { t: "grab" }, t)); assert.equal(g.lots[18], 0); assert.equal(g.m[0].carry, 3); assert.ok(!A(g, 1, { t: "hit", k: 0 }, t), "les mains sont prises");
  assert.ok(A(g, 1, { t: "throw" }, t)); run(g, t, 1200); assert.equal(g.m[1].hp, jeu.HP - 20); assert.ok(g.m[1].down); assert.ok(!A(g, 2, { t: "hit", k: 0 }, t + 1200));
  for (let i = 0; i < jeu.TAPS; i++) assert.ok(A(g, 2, { t: "up" }, t + 1300)); assert.ok(!g.m[1].down); assert.ok(!A(g, 2, { t: "up" }, t + 1300));
  Object.assign(g.m[0], { x: 1.25, y: -1.4, a: -Math.PI / 2 }); A(g, 1, { t: "hit", k: 0 }, t + 1400); assert.equal(g.m[1].hp, jeu.HP - 20, "un instant de répit après la chute");
  assert.deepEqual(A(g, 1, { t: "grab" }, t + 2500), { say: { t: "loin" } });
});

test("une tour sert d'abri, un immeuble passe au-dessus du reste", () => {
  for (const [v, hp] of [[3, 0], [2, 14]]) { const g = duel(10), t = g.t0; g.lots[17] = v; Object.assign(g.m[0], { x: -1.25, y: 5, carry: 2 }); Object.assign(g.m[1], { x: -1.25, y: -3 }); A(g, 1, { t: "throw" }, t); run(g, t, 1300); assert.equal(g.m[1].hp, jeu.HP - hp); assert.equal(g.lots[17], v === 3 ? 0 : 2); }
});

test("bond : esquive un lancer, écrase à l'arrivée, puis se repose", () => {
  const g = duel(6), t = g.t0; g.m[0].carry = 2; A(g, 1, { t: "throw" }, t); run(g, t, 360); assert.ok(A(g, 2, { t: "jump" }, t + 361)); run(g, t + 361, 900); assert.ok(g.m[1].hp > jeu.HP - 14, "esquivé"); assert.ok(!A(g, 2, { t: "jump" }, t + 4000)); assert.ok(A(g, 2, { t: "jump" }, t + 5400));
  const h = duel(5), u = h.t0; h.lots[14] = 2; Object.assign(h.m[0], { x: 1.25, y: 1.4 }); h.m[1].y = -9; A(h, 1, { t: "jump" }, u); run(h, u, 800); assert.equal(h.lots[14], 0);
});

test("souffle : rage pleine, une seconde de charge, tout s'écroule en face", () => {
  const g = duel(6), t = g.t0; g.lots[17] = 3; g.lots[18] = 2; Object.assign(g.m[0], { x: 1.25, y: 5 }); Object.assign(g.m[1], { x: 1.25, y: -4 });
  assert.ok(!A(g, 1, { t: "charge", on: true }, t)); g.m[0].rage = 100; assert.ok(A(g, 1, { t: "charge", on: true }, t)); assert.ok(!A(g, 1, { t: "beam" }, t + 300)); A(g, 1, { t: "go", x: 0, y: -1 }, t); run(g, t, 1000); assert.ok(Math.abs(g.m[0].y - 5) < .01, "immobile pendant la charge");
  assert.ok(A(g, 1, { t: "beam" }, t + 1000)); run(g, t + 1000, 2000); assert.equal(g.lots[18], 0); assert.equal(g.lots[17], 3, "à côté du souffle"); assert.ok(g.m[1].hp <= jeu.HP - 28, String(g.m[1].hp)); assert.ok(g.m[1].down); assert.equal(g.m[0].rage, 0);
});

test("hélicoptère : renvoyé d'un téléphone à l'autre, puis abattu ; jamais de coup de grâce", () => {
  const g = duel(12), t = g.t0; g.next = [t + 1000]; g.m[0].hp = 90; run(g, t, 1100); const h = g.heli[0]; assert.equal(h.t, 1, "il vise le plus en forme"); assert.ok(!A(g, 2, { t: "swat", id: h.id }, t + 1200), "pas encore là");
  run(g, t + 1100, 7500); assert.equal(g.m[1].hp, jeu.HP - 3); let n = t + 8600; assert.ok(!A(g, 1, { t: "swat", id: h.id }, n)); assert.ok(A(g, 2, { t: "swat", id: h.id }, n)); assert.equal(h.t, 0);
  for (const i of [1, 2, 1]) { n += 2000; assert.ok(A(g, i, { t: "swat", id: h.id }, n)); } assert.equal(g.heli.length, 0); assert.equal(g.next.length, 1);
  g.next = []; g.heli = [{ id: 999, t: 0, at: 0, shot: n, n: 0 }]; g.m[0].hp = 2; run(g, n, 6000); assert.equal(g.m[0].hp, 2); assert.equal(g.phase, "duel");
});

test("manche : K.-O., temps écoulé, égalité ; deux manches pour gagner", () => {
  const g = duel(); let t = g.t0; g.m[1].hp = 3; A(g, 1, { t: "hit", k: 0 }, t); assert.equal(g.phase, "pret"); assert.deepEqual(g.wins, [1, 0]); assert.equal(g.last.how, "ko");
  assert.ok(!jeu.act(g, 1, { t: "ready", r: 1 }, t + 200), "le temps de voir la chute"); assert.ok(!jeu.act(g, 1, { t: "ready", r: 0 }, g.fall));
  round(g, t); g.m[0].hp = 50; g.at = g.until - 80; jeu.tick(g, g.until); assert.deepEqual(g.wins, [1, 1]); assert.equal(g.last.how, "temps");
  round(g, g.until); g.at = g.until - 80; t = g.until; jeu.tick(g, t); assert.ok(g.sudden); assert.equal(g.phase, "duel"); Object.assign(g.m[0], { x: 0, y: 1 }); Object.assign(g.m[1], { x: 0, y: -1 }); A(g, 2, { t: "hit", k: 0 }, t + 10); assert.equal(g.phase, "end"); assert.equal(g.winner, 1); assert.equal(jeu.due(g), 0);
});

test("pause : un téléphone absent arrête tout, et rien n'est perdu au retour", () => {
  const g = duel(6), t = g.t0; A(g, 1, { t: "go", x: 0, y: -1 }, t); run(g, t, 400); const y = g.m[0].y; g.m[1].down = t + 5000; jeu.presence(g, 1, false, t + 400); jeu.presence(g, 0, false, t + 500); assert.equal(jeu.due(g), 0); assert.ok(!A(g, 2, { t: "jump" }, t + 600));
  const v = jeu.view(g, 0, t + 9000); assert.equal(v.left, jeu.ROUND - 400, "le chrono est figé"); jeu.presence(g, 0, true, t + 20_000); assert.ok(g.paused); jeu.presence(g, 1, true, t + 60_400); assert.equal(g.until, t + 60_000 + jeu.ROUND); assert.equal(g.m[1].down, t + 65_000); run(g, t + 60_400, 400); assert.ok(Math.abs(g.m[0].y - y) < .2, "le pouce a été relâché");
  jeu.drop(g, 1); assert.equal(g.phase, "end"); assert.ok(jeu.view(g, 2, t).gone);
});

test("secret : un téléphone d'équipe ne reçoit ni positions, ni énergie, ni gestes adverses de loin", () => {
  const g = duel(), t = g.t0; A(g, 2, { t: "hit", k: 0 }, t); A(g, 2, { t: "guard", on: true }, t + 600); g.m[1].rage = 100; A(g, 2, { t: "guard", on: false }, t + 700); A(g, 2, { t: "charge", on: true }, t + 700);
  const v = jeu.view(g, 1, t + 700); for (const k of ["m", "lots", "prj"]) assert.ok(!(k in v), k); assert.ok(!/"hp"|"x":/.test(JSON.stringify(v))); g.m[1].y = -8; const w = jeu.view(g, 1, t + 700); assert.equal(w.foe, null); assert.ok(!w.ev.some(e => e.k === "charge" || e.k === "poing")); assert.equal(jeu.view(g, 0, t).m.length, 2);
});

test("réseau : les téléphones d'équipe ne sont prévenus que si quelque chose change pour eux", () => {
  const g = duel(12), t = g.t0; jeu.tick(g, t + 80); A(g, 1, { t: "go", x: 1, y: 0 }, t + 90); let n = 0; for (let k = 2; k < 40; k++) if (jeu.tick(g, t + 80 * k) === true) n++; assert.equal(n, 0);
  g.lots.fill(1); g.m[1].rage = 50; assert.ok(JSON.stringify(jeu.view(g, 0, t + 5000)).length < 1500);
});

/* ---------- Monstres inventés ---------- */
const { PIECES, CLES, lire, coder, verifier, distinguer, propre } = globalThis.Pieces;
const IA = { nom: "Poulpazor", cri: "Blouuub", attaque: "Encre qui pique", corps: "poire", couleur: "violet", couleur2: "rose", couleur3: "jaune", motif: "pois", nbyeux: "3", yeux: "feroces", bouche: "tentacules", tete: "cornes", coiffe: "haut_de_forme", visage: "rien", bras: "tentacules", jambes: "tentacules", dos: "rien", queue: "rien", souffle: "bulles", voix: "glougloute" };
const oui = async () => true;

test("recettes : aller et retour, et rien d'autre que les listes", () => {
  for (const k of CLES) { assert.ok(PIECES[k].length <= 36); assert.equal(new Set(PIECES[k]).size, PIECES[k].length); }
  const r = verifier({ n: "Poulpazor", cri: "BLOUB !", att: "Encre", p: coder(IA) }); assert.equal(lire(r.p).coiffe, "haut_de_forme");
  for (const x of [null, "x", {}, { ...r, p: "" }, { ...r, p: r.p + "0" }, { ...r, p: "z" + r.p.slice(1) }, { ...r, p: "-" + r.p.slice(1) }, { ...r, n: "<>" }, { ...r, n: 3 }]) assert.equal(verifier(x), null);
  assert.ok(!/[<>&"]/.test(propre('<img src=x onerror="a()">', 22))); assert.ok(propre("Éternuement de la mort absolue", 22).length <= 22);
  assert.notEqual(lire(distinguer(r, "violet").p).couleur, "violet"); assert.equal(distinguer(r, "bleu"), r);
});

test("sans IA : les mots de la phrase comptent, et il y a toujours un monstre", () => {
  const m = inv.mots("Une pieuvre verte en colère avec des cornes et un chapeau"); assert.equal(m.bras, "tentacules"); assert.equal(m.couleur, "vert"); assert.equal(m.yeux, "feroces"); assert.equal(m.tete, "cornes"); assert.equal(m.coiffe, "haut_de_forme");
  assert.equal(inv.mots("un dragon sans ailes").dos, "rien"); assert.equal(inv.mots("un robot à trois yeux").nbyeux, "3");
  for (const t of ["Un poulet", "???", "🦄🦄🦄", "aaaaaaaaaaaaaaaaaaaaaaaaaaaaa", "<script>alert(1)</script>", "œœœ", "ééé"]) for (let k = 0; k < 40; k++) { const r = inv.deviner(t); assert.ok(verifier(r), t + JSON.stringify(r)); }
});

test("IA : toutes les formes de réponse, pièces fausses réparées, pannes et limite", async () => {
  const s = JSON.stringify(IA), ok = r => { assert.equal(r.n, "Poulpazor"); assert.equal(r.cri, "BLOUUUB !"); assert.equal(lire(r.p).bras, "tentacules"); };
  for (const rep of [{ response: IA }, { response: s }, { choices: [{ message: { content: "Voici :\n```json\n" + s + "\n```" } }] }]) ok(inv.comprendre(rep, "une pieuvre"));
  const faux = inv.comprendre({ response: { ...IA, corps: "baleine", coiffe: "Haut de forme" } }, "un robot"); assert.equal(lire(faux.p).corps, "robot"); assert.equal(lire(faux.p).coiffe, "haut_de_forme");
  for (const rep of [null, {}, { response: "désolé" }, { response: "{" }, { response: {} }, { response: { corps: "boule" } }]) assert.equal(inv.comprendre(rep, "x"), null);
  let n = 0; const env = f => ({ AI: { run: async (...a) => { n++; return f(...a); } } });
  let r = await inv.inventer(env(() => ({ response: IA })), "une pieuvre", oui); ok(r); assert.equal(r.ia, 1); assert.equal(n, 1);
  r = await inv.inventer(env(m => { if (/gemma/.test(m)) throw new Error("panne"); return { response: IA }; }), "une pieuvre", oui); ok(r); assert.equal(n, 3);
  r = await inv.inventer(env(() => { throw new Error("quota"); }), "une pieuvre", oui); assert.equal(r.ia, 0); assert.ok(verifier(r));
  n = 0; r = await inv.inventer(env(() => ({ response: IA })), "une pieuvre", async () => false); assert.equal(n, 0); assert.ok(verifier(r)); assert.ok(verifier(await inv.inventer({}, "une pieuvre", oui)));
});

test("atelier : huit essais, un à la fois, et une réponse en retard ne compte pas", () => {
  const g = jeu.start(3, jeu.options()), d = (d, now = T, i = 1) => jeu.act(g, i, { t: "invente", d }, now), r = inv.deviner("un chat");
  assert.ok(!d("une vache", T, 0), "la ville n'invente rien"); assert.ok(!d("  a ")); assert.ok(!d(null)); let j = d("une vache").later; assert.equal(j.d, "une vache"); assert.ok(!d("un chat"), "déjà en cours"); assert.ok(jeu.view(g, 1, T).atelier.on); assert.ok(!jeu.view(g, 2, T).atelier.on); assert.deepEqual(jeu.view(g, 0, T).forge, [true, false]);
  const k = d("un chat", T + 25_000).later; assert.ok(k, "une réponse perdue ne bloque pas"); assert.ok(!jeu.done(g, j, r)); assert.ok(jeu.done(g, k, r)); assert.equal(jeu.view(g, 1, T + 25_000).atelier.r.n, r.n);
  for (let i = 0; i < 6; i++) { j = d("un chien", T + 30_000).later; assert.ok(jeu.done(g, j, r)); } assert.ok(!d("un de trop", T + 99_000)); assert.ok(d("un chien", T, 2).later);
});

test("équipes avec un monstre inventé : côtés différents, couleurs différentes, même force", () => {
  const moi = { n: "Poulpazor", cri: "BLOUB !", att: "Encre", p: coder(IA) }, go = (a, b) => { const g = jeu.start(3, jeu.options()); assert.ok(jeu.act(g, 1, { t: "team", names: ["A", "B"], look: a }, T)); assert.ok(jeu.act(g, 2, { t: "team", names: ["C", "D"], look: b }, T)); assert.equal(g.side[0] + g.side[1], 1); return g; };
  let g = go(moi, moi); assert.notEqual(lire(g.look[0].p).couleur, lire(g.look[1].p).couleur); g = go(moi, 0); assert.equal(g.look[1], 0); g = go(1, moi); assert.deepEqual(g.side, [1, 0]);
  g = go(0, { ...moi, p: coder({ ...IA, couleur: "rouge" }) }); assert.notEqual(lire(g.look[1].p).couleur, "rouge"); round(g, T); assert.equal(g.m[0].hp, g.m[1].hp); assert.equal(jeu.view(g, 0, T).look[1].n, "Poulpazor");
  g = jeu.start(3, jeu.options()); for (const look of [2, "moi", { n: "x" }, null]) assert.ok(!jeu.act(g, 1, { t: "team", names: ["A", "B"], look }, T));
  assert.ok(jeu.act(g, 1, { t: "team", names: ["A", "B"], look: 1 }, T)); assert.ok(!jeu.act(g, 2, { t: "team", names: ["C", "D"], look: 1 }, T), "monstre pris");
});

test("souffle demandé trop tôt à cause du réseau : il part quand la charge est complète", () => {
  const g = duel(6), t = g.t0; g.m[0].rage = 100; A(g, 1, { t: "charge", on: true }, t); assert.equal(A(g, 1, { t: "beam" }, t + 600), "muet"); run(g, t, 800); assert.equal(g.m[0].beam, null); run(g, t + 800, 200); assert.ok(g.m[0].beam); assert.equal(g.st[0].souffles, 1);
  const h = duel(6); h.m[0].rage = 100; A(h, 1, { t: "charge", on: true }, t); A(h, 1, { t: "beam" }, t + 600); A(h, 1, { t: "charge", on: false }, t + 700); run(h, t + 700, 1500); assert.equal(h.m[0].beam, null, "doigt levé avant la fin");
});

test("adversaire vu de face : seulement devant soi et tout près", () => {
  const g = duel(3), t = g.t0, f = i => jeu.view(g, i, t).foe; for (const i of [1, 2]) { assert.equal(f(i).r, 3); assert.equal(f(i).b, 0); assert.ok(Math.abs(Math.abs(f(i).a) - Math.PI) < .02, "ils se regardent"); }
  assert.ok(!("foe" in jeu.view(g, 0, t)), "la ville a déjà tout"); g.m[0].a = Math.PI / 2; assert.equal(f(1), null, "dans le dos"); assert.ok(f(2)); assert.ok(Math.abs(f(2).a) < .02, "vu de dos");
  g.m[0].a = 0; assert.equal(f(1), null, "de côté"); g.m[0].a = -Math.PI / 2; g.m[1].y = -6; assert.equal(f(1), null, "loin"); g.m[1].y = -1.5;
  A(g, 2, { t: "guard", on: true }, t); assert.equal(f(1).g, 1); A(g, 2, { t: "guard", on: false }, t); A(g, 2, { t: "hit", k: 1 }, t); assert.ok(jeu.view(g, 1, t).ev.some(e => e.k === "poing" && !e.me && e.arm === 1)); g.m[1].y = -6; assert.ok(!jeu.view(g, 1, t).ev.some(e => e.k === "poing"), "loin, on ne le voit pas frapper");
  /* il bouge : les téléphones d'équipe sont prévenus, mais pas s'il est loin */
  g.m[1].y = -1.5; run(g, t, 200); g.m[1].x = 1; assert.equal(jeu.tick(g, t + 400), true); g.m[1].y = -8; jeu.tick(g, t + 600); g.m[1].x = -1; assert.equal(jeu.tick(g, t + 800), "plateau");
});
