/* Règles d'Un seul écho : indices, doublons, réponses, cristaux, secrets, absents, et contrôle du fichier de mots. */
import test from "node:test";
import assert from "node:assert/strict";
import * as echo from "../src/jeux/echo.js";
import data from "../../data/echo.json" with { type: "json" };
const T = 1_000_000, { PICK, WRITE, CHECK, GUESS, SHOW, SWAPS, near, matches, key } = echo;
const open = (n = 5, o = {}) => echo.start(n, echo.options(o), T);
const go = (g, i, m, now = T) => echo.act(g, i, { r: g.r, ...m }, now), rest = g => [...Array(g.n).keys()].filter(i => i !== g.who && !g.gone[i]);
const word = g => data.items[g.w].text;
/** Joue jusqu'à la phase demandée ; clue(place) donne l'indice. */
function upto(g, phase, { l = 1, clue = i => "indice" + "abcdefgh"[i], now = T } = {}) {
  assert.equal(go(g, g.who, { t: "pick", l }, now), true); if (phase === "write") return;
  for (const i of rest(g)) assert.equal(go(g, i, { t: "clue", d: [clue(i)].flat() }, now), true); if (phase === "check") return;
  for (const i of rest(g)) go(g, i, { t: "ok" }, now); assert.equal(g.phase, "guess");
}

test("mots : cent par niveau, un seul mot, tous différents", () => {
  assert.equal(new Set(data.items.map(x => key(x.text))).size, data.items.length);
  for (const l of [1, 2, 3]) assert.equal(data.items.filter(x => x.level === l).length, 100);
  data.items.forEach(x => assert.ok(!/\s/.test(x.text) && x.text.length <= 16, x.text));
});
test("indices refusés : vide, deux mots, trop long, trop proche du mot, déjà envoyé", () => {
  const g = open(5); upto(g, "write"); g.w = data.items.findIndex(x => x.text === "Boulanger"); const [a] = rest(g), say = d => go(g, a, { t: "clue", d: [d] }).say?.why;
  assert.deepEqual(["", " ?! ", "du pain", "x".repeat(19), "boulangers", "Boulangerie", "BOULANGER"].map(say), ["vide", "vide", "un", "long", "proche", "proche", "proche"]);
  assert.equal(go(g, a, { t: "clue", d: "pain" }), false); assert.equal(go(g, g.who, { t: "clue", d: ["pain"] }), false, "l'explorateur n'écrit pas");
  assert.equal(go(g, a, { t: "clue", d: ["Pain"] }), true); assert.equal(go(g, a, { t: "clue", d: ["four"] }), false);
});
test("trop proche ou non", () => {
  for (const [c, w] of [["château", "Château"], ["chateaux", "Château"], ["fromages", "Fromage"], ["Bougies", "Bougie"]]) assert.ok(near(c, w), c);
  for (const [c, w] of [["porte", "Pont"], ["clou", "Clé"], ["mer", "Phare"], ["port", "Passeport"], ["bus", "Train"]]) assert.ok(!near(c, w), c);
});
test("réponses acceptées : article, accent, pluriel, une faute ; jamais un autre mot du jeu", () => {
  for (const [s, w] of [["le chateau", "Château"], ["L’écho", "Écho"], ["noeuds", "Nœud"], ["girafes", "Girafe"], ["giraffe", "Girafe"], ["pirat", "Pirate"], ["arc en ciel", "Arc-en-ciel"], ["une clé", "Clé"], ["lampe", "Lampe"]]) assert.ok(matches(s, w), s);
  for (const [s, w] of [["", "Pont"], ["mont", "Pont"], ["chien", "Requin"], ["rancune", "Fortune"], ["le", "Clé"]]) assert.ok(!matches(s, w), s);
});
test("doublons : barrés sans tenir compte des accents ni du pluriel ; seuls les identiques sont définitifs", () => {
  const g = open(6), said = ["Mer", "mer", "Bateaux", "bateau", "vigie"]; upto(g, "check", { clue: i => said[rest(g).indexOf(i)] });
  const c = t => g.list.find(x => x.t === t); assert.deepEqual(said.map(t => c(t).cut), [true, true, true, true, false]);
  assert.deepEqual(said.map(t => c(t).fix), [true, true, false, false, false]);
  const [a, b] = rest(g), at = t => g.list.indexOf(c(t));
  go(g, b, { t: "ok" }); assert.equal(go(g, a, { t: "cut", k: at("Mer"), on: false }), false); assert.equal(go(g, a, { t: "cut", k: at("bateau"), on: false }), true);
  assert.equal(g.ok[b], false, "la liste a changé, il faut valider de nouveau"); assert.equal(go(g, g.who, { t: "cut", k: 0, on: true }), false); assert.equal(go(g, a, { t: "cut", k: 99, on: true }), false);
  rest(g).forEach(i => go(g, i, { t: "ok" })); assert.equal(g.phase, "guess"); const v = echo.view(g, g.who, T); assert.deepEqual(v.list.map(x => x.t).sort(), ["bateau", "vigie"]); assert.equal(v.cuts, 3);
});
test("cristaux : 2, 3 ou 4 selon la galerie, un perdu par erreur, jamais sous zéro ; passer ne coûte rien", () => {
  const g = open(5), turn = (l, m) => { upto(g, "guess", { l }); go(g, g.who, m ?? { t: "said", d: word(g) }); const s = g.sum; [...Array(5).keys()].forEach(i => go(g, i, { t: "next" })); return s; };
  const bad = { t: "said", d: "zzzzzz" };
  assert.deepEqual([turn(1, bad), turn(1), turn(2), turn(3), turn(3, bad), turn(2, { t: "pass" })], [0, 2, 5, 9, 8, 8]); assert.equal(g.no, 6); assert.equal(g.st.reduce((a, s) => a + s.tours, 0), 6);
});
test("bonne réponse mal reconnue : un autre joueur l'accepte, pas l'explorateur", () => {
  const g = open(4); upto(g, "guess", { l: 2 }); g.sum = 5; go(g, g.who, { t: "said", d: "zzzzzz" }); assert.equal(g.sum, 4);
  assert.equal(go(g, g.who, { t: "yes" }), false); const [a, b] = rest(g); assert.equal(go(g, a, { t: "yes" }), true); assert.equal(g.sum, 8); assert.equal(g.log.length, 1); assert.deepEqual(g.st[g.who], { tours: 1, ok: 1, ind: 0, seuls: 0, brou: 0 }); assert.equal(go(g, b, { t: "yes" }), false);
});
test("à trois : deux indices chacun, différents", () => {
  const g = open(3); upto(g, "write"); const [a] = rest(g); assert.equal(g.per, 2); assert.equal(go(g, a, { t: "clue", d: ["un"] }).say.why, "vide"); assert.equal(go(g, a, { t: "clue", d: ["algue", "algues"] }).say.why, "deux");
  rest(g).forEach((i, k) => go(g, i, { t: "clue", d: ["algue", "sel" + "ab"[k]] })); assert.equal(g.list.length, 4); assert.equal(g.list.filter(c => c.cut).length, 2);
});
test("changer de mot : deux fois au plus, et seulement avant le premier indice", () => {
  const g = open(5); upto(g, "write", { l: 3 }); const [a, b] = rest(g), w = g.w, r = g.r; assert.equal(go(g, g.who, { t: "other" }), false); assert.equal(go(g, a, { t: "other" }), true); assert.notEqual(g.w, w); assert.equal(data.items[g.w].level, 3);
  assert.equal(echo.act(g, b, { r, t: "clue", d: ["algue"] }, T), false, "indice pour l'ancien mot"); go(g, a, { t: "other" }); assert.equal(g.swaps, SWAPS - 2); assert.equal(go(g, a, { t: "other" }), false);
  const h = open(5); upto(h, "write"); go(h, rest(h)[0], { t: "clue", d: ["algue"] }); assert.equal(go(h, rest(h)[1], { t: "other" }), false);
});
test("secrets : l'explorateur ne voit ni le mot, ni les indices, ni ceux qui sont barrés ; les autres ne voient pas les indices en cours", () => {
  const g = open(5), see = i => JSON.stringify(echo.view(g, i, T)); upto(g, "write"); const [a, b, c, d] = rest(g), hid = () => assert.ok(!see(g.who).includes(word(g)));
  hid(); go(g, a, { t: "clue", d: ["algue"] }); assert.ok(!see(b).includes("algue") && !see(g.who).includes("algue") && see(a).includes("algue")); assert.ok(see(b).includes(word(g)));
  go(g, b, { t: "clue", d: ["algue"] }); go(g, c, { t: "clue", d: ["sable"] }); go(g, d, { t: "clue", d: ["coquille"] }); assert.equal(g.phase, "check"); hid(); assert.ok(!/algue|sable/.test(see(g.who)));
  [a, b, c, d].forEach(i => go(g, i, { t: "ok" })); hid(); assert.ok(!see(g.who).includes("algue") && see(g.who).includes("sable")); go(g, g.who, { t: "pass" }); assert.ok(see(g.who).includes(word(g)));
});
test("tout avance seul : une partie sans aucun geste se termine, chacun son tour", () => {
  const g = open(4, { n: 6 }); let now = T, who = [], k = 0;
  while (g.phase !== "end" && k++ < 99) { if (g.phase === "pick") who.push(g.who); now = echo.due(g); assert.equal(echo.tick(g, now), true); }
  assert.equal(who.length, 6); assert.equal(new Set(who.slice(0, 4)).size, 4); assert.equal(who[4], who[0]); assert.equal(g.sum, 0); assert.equal(now - T, 6 * (PICK + WRITE + GUESS + SHOW)); assert.equal(echo.due(g), 0);
  assert.equal(open(4, { x: 2 }).until, T + 2 * PICK);
});
test("explorateur absent : la salle est rejouée avec un autre, sans compter", () => {
  const g = open(5); upto(g, "check"); const w = g.who; echo.presence(g, w, false, T); assert.equal(echo.tick(g, T + 20_000), true); assert.equal(g.phase, "pick"); assert.notEqual(g.who, w); assert.equal(g.no, 0); assert.equal(echo.view(g, 0, T).skip, w); assert.equal(g.st[w].tours, 0);
});
test("autre joueur absent ou parti : on n'attend plus son indice ; à moins de trois, la partie s'arrête", () => {
  const g = open(5); upto(g, "write"); const [a, b, c, d] = rest(g); [b, c].forEach((i, k) => go(g, i, { t: "clue", d: ["algue" + "ab"[k]] })); echo.presence(g, a, false, T); go(g, d, { t: "clue", d: ["sel"] }); assert.equal(g.phase, "write");
  echo.tick(g, T + 20_000); assert.equal(g.phase, "check"); echo.presence(g, a, true, T + 21_000); echo.drop(g, a, T); echo.drop(g, b, T); assert.notEqual(g.phase, "end"); echo.drop(g, c, T); assert.equal(g.phase, "end");
});
test("tous les autres absents : pas de boucle, le temps décide ; plus personne : pause", () => {
  const g = open(3); upto(g, "write"); rest(g).forEach(i => echo.presence(g, i, false, T)); echo.tick(g, T + 20_000); assert.equal(g.phase, "write"); echo.tick(g, T + WRITE); assert.equal(g.phase, "guess"); assert.equal(echo.view(g, g.who, T).list.length, 0);
  echo.presence(g, g.who, false, T + WRITE); assert.equal(echo.due(g), 0); assert.equal(echo.tick(g, T + 1e7), false);
});
test("pioche : aucun mot revu avant d'avoir épuisé son niveau", () => {
  let deck; const seen = new Set();
  for (let p = 0; p < 10; p++) { const g = echo.start(3, echo.options({ n: 10 }), T, deck); deck = g.deck; let now = T; while (g.phase !== "end") { if (g.phase === "write") { assert.ok(!seen.has(g.w)); seen.add(g.w); } now = echo.due(g); echo.tick(g, now); } }
  assert.equal(seen.size, 100);
});
