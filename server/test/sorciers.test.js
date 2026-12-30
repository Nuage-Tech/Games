import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as jeu from "../src/jeux/sorciers.js";
import "../../games/sorciers/traces.js";

const T = 1e6, { Traces } = globalThis, FEU = 0, GEL = 1, SOIN = 5;
function game(opts = {}) {
  const g = jeu.start(3, jeu.options(opts), T);
  assert.ok(jeu.act(g, 1, { t: "team", names: ["Alice", "Bruno"], tower: 1 }, T));
  assert.ok(jeu.act(g, 2, { t: "team", names: ["Chloé", "David", "Emma"], tower: 0 }, T));
  return g;
}
function duel(opts) { const g = game(opts); round(g, T); return g; }
function round(g, now) { const n = Math.max(now, g.fall || 0); jeu.act(g, 1, { t: "ready", r: g.round }, n); jeu.act(g, 2, { t: "ready", r: g.round }, n); assert.equal(g.phase, "duel"); g.stars = []; }
const cast = (g, i, s, q, now) => jeu.act(g, i, { t: "cast", s, q, r: g.round }, now);
const shield = (g, i, s, now) => jeu.act(g, i, { t: "shield", s, r: g.round }, now);

test("réglages : seules les valeurs prévues passent", () => {
  assert.deepEqual(jeu.options(), { level: 0, wins: 2 }); assert.deepEqual(jeu.options({ level: "1", wins: 9 }), { level: 0, wins: 2 }); assert.deepEqual(jeu.options({ level: 1, wins: 1 }), { level: 1, wins: 1 });
});

test("équipes : deux ou trois prénoms différents, une tour chacune", () => {
  const g = jeu.start(3, jeu.options(), T), t = (i, names, tower) => jeu.act(g, i, { t: "team", names, tower }, T);
  assert.ok(!t(0, ["A", "B"], 0), "le plateau n'est pas une équipe"); assert.ok(!t(1, ["A"], 0)); assert.ok(!t(1, ["A", "a"], 0)); assert.ok(!t(1, ["A", " \n "], 0)); assert.ok(!t(1, "AB", 0));
  assert.ok(t(1, ["A", "B"], 0)); assert.ok(!t(2, ["C", "D"], 0), "tour prise"); assert.deepEqual(t(2, ["C", "b"], 1), { say: { t: "double" } });
  jeu.act(g, 1, { t: "team", undo: true }, T); assert.ok(t(1, ["A", "B", "E", "F"], 1)); assert.equal(g.names[0].length, 3); assert.ok(t(2, ["C", "D"], 0)); assert.equal(g.phase, "pret");
});

test("sort : quatre secondes de vol, force selon le tracé, puis dix secondes de repos", () => {
  const g = duel(), t = g.t0;
  assert.ok(!cast(g, 1, FEU, 2, t - 1), "pas avant le départ"); assert.ok(!cast(g, 0, FEU, 2, t)); assert.ok(!cast(g, 1, FEU, 3, t)); assert.ok(!cast(g, 1, 9, 2, t));
  assert.ok(cast(g, 1, FEU, 2, t)); assert.ok(!cast(g, 1, FEU, 2, t + 9999)); assert.ok(cast(g, 1, GEL, 1, t));
  assert.ok(!jeu.tick(g, t + 3999)); assert.equal(jeu.due(g), t + 4000); assert.ok(jeu.tick(g, t + 4000));
  assert.deepEqual(g.hp, [20, 20 - 4 - 1]); assert.deepEqual(g.fx[1].map(x => x.k), ["feu", "gel"]); assert.ok(cast(g, 1, FEU, 2, t + 10_000));
});

test("bouclier : renvoie dans la première moitié, arrête ensuite, se trompe sinon", () => {
  const g = duel(), t = g.t0; cast(g, 1, FEU, 2, t);
  assert.ok(shield(g, 2, g.fly[0].sign, t + 1900)); assert.equal(g.fly.length, 1); assert.equal(g.fly[0].to, 0); assert.ok(g.fly[0].back); assert.equal(g.st[1].renvois, 1);
  assert.ok(!shield(g, 2, 0, t + 2000), "se recharge"); assert.ok(shield(g, 1, g.fly[0].sign, t + 5000)); assert.equal(g.fly.length, 0); assert.deepEqual(g.hp, [20, 20]);
  cast(g, 2, GEL, 2, t + 14_000); assert.ok(shield(g, 1, (g.fly[0].sign + 1) % jeu.SIGNS, t + 14_500)); assert.equal(g.fly.length, 1); jeu.tick(g, t + 18_000); assert.deepEqual(g.hp, [18, 20]);
  assert.deepEqual(shield(g, 1, 0, t + 40_000), { say: { t: "vide" } }); assert.ok(g.shield[0] < t + 40_000, "sans sort en vue, le bouclier reste prêt");
});

test("réparation : pour soi, jamais au-dessus de vingt pierres", () => {
  const g = duel(), t = g.t0; g.hp = [10, 19]; cast(g, 1, SOIN, 2, t); cast(g, 2, SOIN, 2, t); assert.ok(!jeu.act(g, 2, { t: "x" }, t)); jeu.tick(g, t + 1400); assert.deepEqual(g.hp, [13, 20]);
});

test("étoile : touchée sur le plateau seulement, elle double le sort suivant", () => {
  const g = duel(), t = g.t0; g.stars = [t + 5000]; jeu.tick(g, t + 5000); assert.ok(g.star);
  assert.ok(!jeu.act(g, 1, { t: "star", k: 0, r: 0 }, t + 5100)); assert.ok(jeu.act(g, 0, { t: "star", k: 1, r: 0 }, t + 5100)); assert.ok(!jeu.act(g, 0, { t: "star", k: 0, r: 0 }, t + 5101));
  cast(g, 2, FEU, 2, t + 6000); cast(g, 2, GEL, 2, t + 6001); jeu.tick(g, t + 10_001); assert.deepEqual(g.hp, [20 - 8 - 2, 20]);
  g.stars = [t + 20_000]; jeu.tick(g, t + 20_000); jeu.tick(g, t + 29_000); assert.equal(g.star, null, "elle finit par s'éteindre");
});

test("effets : le téléphone touché les efface, sauf la tête en bas", () => {
  const g = duel(), t = g.t0; cast(g, 1, FEU, 2, t); cast(g, 1, 3, 2, t); jeu.tick(g, t + 4000); const [a, b] = g.fx[1];
  assert.ok(!jeu.act(g, 1, { t: "clean", id: a.id, r: 0 }, t + 4100), "pas ceux des autres"); assert.ok(jeu.act(g, 2, { t: "clean", id: a.id, r: 0 }, t + 4100)); assert.ok(!jeu.act(g, 2, { t: "clean", id: b.id, r: 0 }, t + 4100));
  jeu.tick(g, t + 12_000); assert.equal(g.fx[1].length, 0);
});

test("manche : tour détruite, temps écoulé, égalité décidée au sort suivant ; deux manches pour gagner", () => {
  const g = duel(); let t = g.t0; g.hp[1] = 3; cast(g, 1, FEU, 2, t); cast(g, 2, FEU, 2, t + 1); jeu.tick(g, t + 4100);
  assert.equal(g.phase, "pret"); assert.deepEqual(g.wins, [1, 0]); assert.equal(g.last.how, "chute"); assert.equal(g.hp[0], 20, "le sort suivant ne compte plus");
  assert.ok(!jeu.act(g, 1, { t: "ready", r: 1 }, t + 4200), "le temps de voir la tour tomber"); assert.ok(!jeu.act(g, 1, { t: "ready", r: 0 }, g.fall));
  round(g, t); g.hp = [9, 12]; jeu.tick(g, g.until); assert.deepEqual(g.wins, [1, 1]); assert.equal(g.last.how, "temps");
  round(g, t); t = g.until; jeu.tick(g, t); assert.ok(g.sudden); assert.equal(g.phase, "duel"); cast(g, 2, SOIN, 2, t); jeu.tick(g, t + 1400); assert.equal(g.phase, "duel"); cast(g, 2, GEL, 1, t + 2000); jeu.tick(g, t + 6000);
  assert.equal(g.phase, "end"); assert.equal(g.winner, 1); assert.equal(jeu.due(g), 0); assert.equal(duel({ wins: 1 }).opts.wins, 1);
});

test("pause : un téléphone absent arrête tout, et rien n'est perdu au retour", () => {
  const g = duel(), t = g.t0; cast(g, 1, FEU, 2, t); jeu.presence(g, 2, false, t + 1000); jeu.presence(g, 0, false, t + 2000);
  assert.equal(jeu.due(g), 0); assert.ok(!cast(g, 1, GEL, 2, t + 3000)); jeu.presence(g, 0, true, t + 20_000); assert.ok(g.paused); jeu.presence(g, 2, true, t + 61_000); assert.equal(jeu.due(g), t + 64_000); assert.equal(g.until, t + 60_000 + jeu.ROUND);
  jeu.drop(g, 1); assert.equal(g.phase, "end"); assert.ok(jeu.view(g, 2, t).gone);
});

test("secret : un grimoire ne reçoit ni les sorts en vol, ni leur signe, ni l'état des tours", () => {
  const g = duel(), t = g.t0; cast(g, 1, FEU, 2, t);
  for (const i of [1, 2]) { const v = jeu.view(g, i, t); for (const k of ["fly", "hp", "star"]) assert.ok(!(k in v), k); assert.ok(!JSON.stringify(v).includes('"sign"')); }
  assert.equal(jeu.view(g, 2, t).ev.length, 0, "le lancement adverse n'est pas annoncé"); assert.equal(jeu.view(g, 0, t).fly.length, 1);
});

test("signes : jamais deux fois le même vers une tour", () => {
  for (let k = 0; k < 50; k++) { const g = duel(); for (let s = 0; s < 5; s++) cast(g, 1, s, 2, g.t0); assert.equal(new Set(g.fly.map(f => f.sign)).size, 5); }
});

test("tracés : un modèle par sort et par signe, reconnus dans les deux sens, jamais confondus", () => {
  assert.equal(Traces.SORTS.length, jeu.SPELLS.length); assert.equal(Traces.SIGNES.length, jeu.SIGNS);
  const hand = p => { const o = []; p.forEach((q, i) => { if (i) for (let k = 0; k < 6; k++) { const x = p[i - 1][0] + (q[0] - p[i - 1][0]) * k / 6, y = p[i - 1][1] + (q[1] - p[i - 1][1]) * k / 6; o.push([40 + x * 2.2 + Math.sin(y / 15) * 6, 30 + y * 1.9 + Math.cos(x / 15) * 6]); } }); return o; };
  Traces.SORTS.forEach((p, i) => { const h = hand(p); for (const l of [h, h.slice().reverse()]) for (const lv of [0, 1]) Traces.SORTS.forEach((_, k) => { const q = Traces.quality(l, k, lv); k === i ? assert.ok(q > 0, `sort ${i}`) : assert.equal(q, 0, `sort ${i} pris pour ${k}`); }); });
  Traces.SIGNES.forEach((p, i) => { const h = hand(p); assert.equal(Traces.sign(h), i); assert.equal(Traces.sign(h.reverse()), i); });
  assert.equal(Traces.sign([[1, 1], [2, 2]]), -1); assert.equal(Traces.quality([[0, 0], [50, 0], [100, 0], [150, 1], [200, 0], [260, 0]], 0, 0), 0);
});

test("page : les recettes sont six paires différentes de quatre ingrédients", () => {
  const l = [...readFileSync(new URL("../../games/sorciers/dessins.js", import.meta.url), "utf8").matchAll(/ing:\[(\d),(\d)\]/g)].map(m => m[1] + m[2]);
  assert.equal(l.length, jeu.SPELLS.length); assert.equal(new Set(l).size, 6);
});
