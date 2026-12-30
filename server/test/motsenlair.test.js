/* Règles de Mots en l'air : réponses, pinces, mot à placer, dernière phrase doublée, secrets, absents, et contrôle du fichier de phrases. */
import test from "node:test";
import assert from "node:assert/strict";
import * as jeu from "../src/jeux/motsenlair.js";
import data from "../../data/motsenlair.json" with { type: "json" };
const T = 1_000_000, { placed, cap, PEGS } = jeu;
const open = (n = 4, o = {}, deck) => jeu.start(n, jeu.options(o), T, deck);
const go = (g, i, m, now = T) => jeu.act(g, i, { r: g.r, ...m }, now), seats = g => [...Array(g.n).keys()];
/** Tout le monde répond ; un texte vide veut dire « Je sèche ». */
const write = (g, texts) => texts.forEach((d, i) => assert.equal(go(g, i, d ? { t: "ans", d } : { t: "dry" }), true));
/** p : { auteur: nombre de pinces } */
const pin = (g, i, p) => go(g, i, { t: "pins", d: g.list.map(c => p[c.by] || 0) });
const dull = ["aaaa", "bbbb", "cccc", "dddd", "eeee", "ffff", "gggg", "hhhh"];

test("phrases : un seul trou, champs selon le type, textes courts et différents ; mots simples et différents", () => {
  assert.equal(data.items.length, 150); assert.equal(new Set(data.items.map(x => x.id)).size, 150);
  assert.equal(new Set(data.items.map(x => x.kind === "replique" ? x.who + x.line : x.text)).size, 150);
  for (const x of data.items) {
    assert.equal(x.text.split("___").length, 2, x.id); assert.ok(x.text.length <= 75, x.id); assert.ok(["phrase", "replique", "annonce"].includes(x.kind));
    if (x.kind === "replique") assert.ok(x.who && x.line && x.by, x.id); if (x.kind === "annonce") assert.ok(x.title, x.id);
  }
  assert.ok(data.words.length >= 100); assert.equal(new Set(data.words).size, data.words.length); data.words.forEach(w => { assert.ok(/^\p{L}{3,14}$/u.test(w), w); assert.ok(placed(`un ${w} !`, w), w); });
});
test("mot à placer : accents, majuscules et pluriel ignorés, mais le mot entier", () => {
  for (const [t, w] of [["Deux MOUSTACHES !", "moustache"], ["l’homard géant", "homard"], ["un béret", "béret"], ["beret-basque", "béret"], ["un œuf et des ravioli", "raviolis"], ["Radis", "radis"]]) assert.ok(placed(t, w), t);
  for (const [t, w] of [["moustachu", "moustache"], ["un lamantin", "lama"], ["", "nain"], ["demain", "nain"]]) assert.ok(!placed(t, w), t);
});
test("réponses : vide refusée, longueur limitée, une seule fois, phrase dépassée ignorée", () => {
  const g = open(); assert.equal(go(g, 0, { t: "ans", d: "  ?! " }).say.why, "vide"); assert.equal(jeu.act(g, 0, { r: 99, t: "ans", d: "oui" }, T), false); assert.equal(go(g, 0, { t: "ans", d: 12 }).say.why, "vide");
  assert.equal(go(g, 0, { t: "ans", d: "x".repeat(200) }), true); assert.equal(g.ans[0].length, 60); assert.equal(go(g, 0, { t: "ans", d: "autre" }), false); assert.equal(go(g, 1, { t: "ans", d: "🍕" }), true);
});
test("pinces : jamais sur la sienne, deux au plus par réponse, trois en tout", () => {
  const g = open(); g.words = [0, 0, 0, 0]; write(g, dull.slice(0, 4)); assert.equal(g.phase, "vote"); assert.equal(cap(g, 0), 2);
  for (const p of [{ 0: 1 }, { 1: 3 }, { 1: 2, 2: 2 }, {}, { 1: -1, 2: 2 }, { 1: 1.5 }]) assert.equal(pin(g, 0, p), false, JSON.stringify(p));
  assert.equal(go(g, 0, { t: "pins", d: [1] }), false); assert.equal(pin(g, 0, { 1: 2, 2: 1 }), true); assert.equal(pin(g, 0, { 1: 1 }), false, "déjà voté");
  pin(g, 1, { 2: 2, 3: 1 }); pin(g, 2, { 1: 2, 0: 1 }); pin(g, 3, { 1: 1, 2: 1, 0: 1 }); assert.equal(g.phase, "show"); assert.deepEqual(g.gain, [2, 5, 4, 1]); assert.deepEqual(g.score, [2, 5, 4, 1]); assert.equal(g.list[0].by, 1);
});
test("mot placé : deux points de plus, seulement avec une pince", () => {
  const g = open(3); g.words = [0, 1, 2]; write(g, [`un ${data.words[0]}`, `un ${data.words[1]}`, "rien"]);
  pin(g, 0, { 2: 2 }); pin(g, 1, { 0: 1 }); pin(g, 2, { 0: 1 }); assert.deepEqual(g.gain, [4, 0, 2]); assert.deepEqual(g.st.map(s => s.mots), [1, 0, 0]);
});
test("je sèche : on vote quand même ; à deux réponses, l'auteur donne tout à l'autre ; sans vote possible, on passe", () => {
  const g = open(3); g.words = [0, 0, 0]; write(g, ["aaaa", "bbbb", ""]); assert.equal(g.phase, "vote"); assert.equal(cap(g, 0), PEGS); assert.equal(cap(g, 2), 2);
  assert.equal(pin(g, 0, { 1: 3 }), true); pin(g, 1, { 0: 3 }); assert.equal(pin(g, 2, { 0: 3 }), false); pin(g, 2, { 0: 2, 1: 1 }); assert.deepEqual(g.gain, [5, 4, 0]);
  for (const texts of [["", "", ""], ["aaaa", "", ""]]) { const h = open(3); write(h, texts); assert.equal(h.phase, "show"); assert.deepEqual(h.score, [0, 0, 0]); jeu.view(h, 0, T); }
});
test("dernière phrase : points doublés, puis fin avec les meilleures réponses", () => {
  const g = open(3, { n: 5 });
  for (let k = 0; k < 5; k++) { g.words = [0, 0, 0]; assert.equal(g.no, k); write(g, dull.slice(0, 3)); pin(g, 0, { 1: 2, 2: 1 }); pin(g, 1, { 2: 1 }); pin(g, 2, { 1: 1 }); assert.deepEqual(g.gain, k === 4 ? [0, 6, 4] : [0, 3, 2]); seats(g).forEach(i => go(g, i, { t: "next" })); }
  assert.equal(g.phase, "end"); assert.deepEqual(g.score, [0, 18, 12]); const v = jeu.view(g, 0, T); assert.equal(v.best.length, 3); assert.deepEqual(v.best.map(b => b.by), [1, 1, 1]); assert.ok(v.best[0].card.text);
});
test("changer de phrase : une fois, avant la première réponse", () => {
  const g = open(), { w, r } = g; assert.equal(go(g, 2, { t: "other" }), true); assert.notEqual(g.w, w); assert.equal(jeu.act(g, 1, { r, t: "ans", d: "pour l'ancienne" }, T), false); assert.equal(go(g, 2, { t: "other" }), false);
  const h = open(); go(h, 0, { t: "dry" }); assert.equal(go(h, 1, { t: "other" }), false);
});
test("secrets : ni les textes pendant l'écriture, ni les auteurs, ni les mots des autres avant la fin du vote", () => {
  const g = open(4), see = i => JSON.stringify({ ...jeu.view(g, i, T), card: null }); g.words = [0, 1, 2, 3]; go(g, 0, { t: "ans", d: "aaaa" }); assert.ok(see(0).includes("aaaa") && !see(1).includes("aaaa")); assert.ok(see(1).includes(data.words[1]) && !see(1).includes(`"${data.words[0]}"`));
  [1, 2, 3].forEach(i => go(g, i, { t: "ans", d: dull[i] })); pin(g, 0, { 1: 2, 2: 1 }); const v = jeu.view(g, 1, T); assert.ok(v.list.every(t => typeof t === "string")); assert.equal(v.pins, null); assert.ok(!see(1).includes('"by"') && !see(1).includes(data.words[0]));
});
test("pioche : aucune phrase ni aucun mot répétés, même d'une partie à l'autre", () => {
  const g = open(8, { n: 12 }), words = new Set(), cards = new Set(); let now = T, h = g;
  for (let p = 0; p < 2; p++) { while (h.phase !== "end") { if (h.phase === "write") { cards.add(h.w); if (!p) h.words.forEach(x => words.add(x)); assert.equal(new Set(h.words).size, 8); } now = h.until; jeu.tick(h, now); } h = p ? h : jeu.start(8, h.opts, now, h.deck); }
  assert.equal(cards.size, 24); assert.equal(words.size, 96);
});
test("tout avance seul, et un absent n'est plus attendu ; moins de trois joueurs : fin", () => {
  const g = open(4); jeu.presence(g, 3, false, T); [0, 1, 2].forEach(i => go(g, i, { t: "ans", d: dull[i] })); assert.equal(g.phase, "write"); assert.equal(jeu.tick(g, T + 20_000), true); assert.equal(g.phase, "vote");
  jeu.presence(g, 3, true, T + 21_000); pin(g, 3, { 0: 2, 1: 1 }); assert.ok(g.pins[3]); jeu.drop(g, 3, T + 22_000); assert.equal(g.phase, "vote"); jeu.drop(g, 2, T + 22_000); assert.equal(g.phase, "end"); jeu.view(g, 0, T); assert.equal(jeu.due(g), 0);
});
test("réglages : valeurs inconnues ramenées à la normale, temps doublé", () => {
  assert.deepEqual(jeu.options({ n: 99, x: 5 }), { n: 8, x: 1 }); const g = open(3, { x: 2 }); assert.equal(g.until - T, jeu.WRITE * 2);
});
