/* Règles de Quatre-quarts : étiquettes, parts mélangées, essais, points, secrets, absents, et contrôle de la liste de mots. */
import test from "node:test";
import assert from "node:assert/strict";
import * as qq from "../src/jeux/quatrequarts.js";
import data from "../../data/quatrequarts.json" with { type: "json" };
const T = 1_000_000, open = (n = 4, o = {}) => qq.start(n, qq.options(o), T), seats = g => [...Array(g.n).keys()];
const FREE = ["zzun", "zzdeux", "zztrois", "zzquatre"];
const clue = (g, i, s, v) => qq.act(g, i, { t: "clue", r: g.round, s, v }, T);
function written(g, who = seats(g)) { who.forEach(i => { FREE.forEach((v, s) => assert.equal(clue(g, i, s, v), "moi")); assert.equal(qq.act(g, i, { t: "ready", r: g.round, on: true }, T), true); }); return g; }
const others = g => seats(g).filter(i => i !== g.now.i);
/** Remet les parts en place par des gestes de joueur, sauf celles des places de bad. */
function solve(g, bad = []) {
  const i = others(g)[0], c = g.now, no = g.past.length;
  for (let k = 0; k < 4; k++) {
    if (c.lock[k]) continue;
    const p = c.parts.findIndex(x => x.home === k);
    if (c.at[k] !== p) assert.equal(qq.act(g, i, { t: "swap", c: no, a: p, b: c.at[k] }, T), true);
    while (c.rot[p] !== (c.parts[p].need + (bad.includes(k) ? 1 : 0)) % 4) assert.equal(qq.act(g, i, { t: "turn", c: no, a: p }, T), true);
  }
}
const taste = g => { const n = g.past.length, t = g.now.turn; for (const i of others(g)) if (g.phase === "guess" && g.now.turn === t) assert.equal(qq.act(g, i, { t: "ok", c: n, v: g.ver, on: true }, T), true); };
const onward = g => { const n = g.past.length; seats(g).forEach(i => qq.act(g, i, { t: "next", c: n }, T)); };

test("mots : courts, uniques, en un seul mot", () => {
  const seen = new Set();
  data.items.forEach((x, k) => { assert.equal(x.id, `quatrequarts-${String(k + 1).padStart(3, "0")}`); assert.ok(x.text.length <= 11 && !/\s/.test(x.text), x.text); const f = x.text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase(); assert.ok(!seen.has(f), x.text); seen.add(f); });
  assert.ok(seen.size >= 600);
});
test("gâteaux : seize mots différents, aucun mot commun entre deux joueurs", () => {
  const g = open(6), w = g.cakes.flat(2); assert.equal(w.length, 96); assert.equal(new Set(w).size, 96);
});
test("étiquettes : un seul mot, absent du gâteau, sans mot de la même famille", () => {
  assert.equal(qq.refusal("grand arbre", []), "espace"); assert.equal(qq.refusal("?!", []), "vide"); assert.equal(qq.refusal("ÉTOILES", ["Étoile"]), "gateau"); assert.equal(qq.refusal("coeur", ["Cœur"]), "gateau");
  assert.equal(qq.refusal("Rire", ["Riz"]), ""); assert.equal(qq.refusal("osier", ["Os"]), ""); assert.equal(qq.refusal("porte-clés", ["Vague"]), "");
  const g = open(), w = g.cakes[0][2][1]; const r = clue(g, 0, 1, w); assert.equal(r.say.why, "gateau"); assert.equal(g.clues[0][1], "");
  assert.equal(qq.act(g, 0, { t: "ready", r: 0, on: true }, T), false, "il manque des étiquettes"); assert.equal(clue(g, 0, 7, "a"), false); assert.equal(qq.act(g, 0, { t: "clue", r: 1, s: 0, v: "a" }, T), false);
});
test("parts : tout est mélangé, rien n'est déjà juste, et la solution redonne les bonnes paires", () => {
  for (let k = 0; k < 200; k++) {
    const g = written(open(3)), c = g.now; assert.equal(g.phase, "guess"); assert.equal(c.parts.length, 5);
    assert.ok(!qq.view(g, c.i, T).good.some(Boolean)); solve(g); assert.ok(qq.view(g, c.i, T).good.every(Boolean));
    for (let s = 0; s < 4; s++) assert.deepEqual([s, (s + 1) % 4].map(p => qq.side(c.parts[c.at[p]].w, c.rot[c.at[p]], s)), qq.pair(g.cakes[c.i], s));
  }
  assert.equal(written(open(3, { extra: false })).now.parts.length, 4);
});
test("points : 6 du premier coup, 1 par part juste au second essai", () => {
  const g = written(open(4)); solve(g); taste(g); assert.equal(g.phase, "show"); assert.equal(g.past[0].pts, 6); onward(g);
  solve(g, [1, 2]); taste(g); assert.equal(g.phase, "guess"); assert.deepEqual([g.now.turn, g.now.first], [2, 2]); assert.deepEqual(g.now.lock, [true, false, false, true]);
  assert.equal(qq.act(g, others(g)[0], { t: "turn", c: 1, a: g.now.at[0] }, T), false, "part déjà juste : fixée"); solve(g, [2]); taste(g); assert.equal(g.past[1].pts, 3); onward(g);
  solve(g, [0]); taste(g); solve(g); taste(g); assert.equal(g.past[2].pts, 4, "tout juste, mais au second essai"); onward(g); solve(g); taste(g); onward(g);
  assert.equal(g.phase, "end"); assert.equal(qq.view(g, 0, T).pts, 19); assert.equal(qq.due(g), 0);
});
test("accord : plus de la moitié, annulé par tout changement, jamais l'auteur", () => {
  const g = written(open(5)), o = others(g), ok = (i, v = g.ver) => qq.act(g, i, { t: "ok", c: 0, v, on: true }, T); assert.equal(qq.needed(g), 3);
  assert.equal(ok(g.now.i), false); assert.equal(qq.act(g, g.now.i, { t: "turn", c: 0, a: 0 }, T), false);
  assert.equal(ok(o[0]), true); assert.equal(ok(o[0]), false); const old = g.ver; assert.equal(qq.act(g, o[1], { t: "turn", c: 0, a: 0 }, T), true); assert.ok(!g.now.ok.some(Boolean)); assert.equal(ok(o[2], old), false, "gâteau changé entre-temps");
  ok(o[0]); ok(o[1]); assert.equal(g.now.turn, 1); ok(o[2]); assert.equal(g.now.turn, 2);
});
test("secrets : ni gâteau des autres, ni solution pour ceux qui cherchent", () => {
  const g = open(4); clue(g, 1, 0, "zzsecret"); const w = qq.view(g, 0, T); assert.ok(!JSON.stringify(w).includes("zzsecret")); assert.deepEqual(w.parts, g.cakes[0]);
  written(g); others(g).forEach(i => { const v = qq.view(g, i, T); assert.ok(!("good" in v) && !("parts" in v)); assert.ok(!/home|need":\d+,"w|cakes/.test(JSON.stringify(v))); assert.ok(v.words.every(Array.isArray)); });
});
test("temps : tout avance seul, un gâteau sans étiquette est sauté", () => {
  const g = open(4, { rounds: 2 }); clue(g, 2, 0, "zzun"); let k = 0, now = T;
  while (g.phase !== "end" && k++ < 50) { now = qq.due(g); assert.equal(qq.tick(g, now), true); }
  assert.equal(g.phase, "end"); assert.equal(k, 5, "écriture, deux essais, résultat, puis une fournée sans gâteau"); assert.equal(g.past.length, 1); assert.equal(g.past[0].i, 2);
});
test("absents et départs", () => {
  const g = open(4); qq.presence(g, 3, false, T); written(g, [0, 1, 2]); assert.equal(g.phase, "write"); assert.equal(qq.tick(g, T + 20_000), true); assert.equal(g.phase, "guess"); assert.ok(g.now.i !== 3);
  assert.equal(qq.needed(g), 2); qq.presence(g, 3, true, T + 30_000); assert.equal(qq.needed(g), 2);
  const a = g.now.i; qq.drop(g, a, T); assert.equal(g.phase, "guess", "le gâteau de l'auteur parti se joue quand même"); assert.equal(qq.view(g, a, T).who, a);
  const o = seats(g).filter(i => i !== a); qq.drop(g, o[0], T); assert.equal(g.phase, "guess"); qq.drop(g, o[1], T); assert.equal(g.phase, "end"); assert.equal(qq.view(g, 0, T).stop, true);
});
test("pioche : pas de mot revu avant la fin de la liste", () => {
  const seen = new Set(); let deck;
  for (let p = 0; p < 5; p++) { const g = qq.start(6, qq.options({}), T, deck); written(g); while (g.phase !== "end") { solve(g); taste(g); onward(g); } deck = g.deck; g.past.forEach(x => x.parts.flat().forEach(w => { assert.ok(!seen.has(w), w); seen.add(w); })); }
});
