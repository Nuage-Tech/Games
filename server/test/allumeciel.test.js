import test from "node:test";
import assert from "node:assert/strict";
import * as jeu from "../src/jeux/allumeciel.js";
import { CIEL } from "../src/jeux/allumeciel-ciel.js";
import { game } from "./allumeciel.sim.mjs";

const T = 1e6, O = jeu.options();
const go = (g, i, m, now = T) => jeu.act(g, i, { q: g.seq, ...m }, now);
/** Partie préparée : ciel d'une chaîne de cinq étoiles (Cassiopée) avec 30 au milieu, mains choisies. */
function table(n, hands) {
  const g = jeu.start(n, O, T); g.turn = 0; const k = CIEL.findIndex(c => c.id === "cassiopee");
  g.sky = [{ k, flip: false, at: [0, 0, 30, 0, 0], done: false }];
  g.hands = hands.map(H => H.map(v => ({ v, can: Array.from({ length: 60 }, (_, x) => x + 1), to: [] })));
  g.pile = Array.from({ length: 60 }, (_, x) => x + 1).filter(v => v !== 30 && !hands.flat().includes(v)); return g;
}
const all = g => [...g.pile, ...g.hands.flat().map(x => x.v), ...g.sky.flatMap(c => c.at).filter(Boolean)].sort((a, b) => a - b);

test("réglages : seules les valeurs prévues passent", () => {
  assert.deepEqual(jeu.options(), { sky: 4, level: 1 }); assert.deepEqual(jeu.options({ sky: 9, level: 7 }), { sky: 4, level: 1 }); assert.deepEqual(jeu.options({ sky: 3, level: 0 }), { sky: 3, level: 0 });
});

test("constellations : traits sans boucle, toutes les étoiles reliées, assez d'écart pour le doigt", () => {
  assert.equal(new Set(CIEL.map(c => c.id)).size, 15);
  for (const c of CIEL) for (const flip of [false, true]) {
    const s = { k: CIEL.indexOf(c), flip, at: Array(c.p.length).fill(0) }, L = jeu.links(s), order = [], left = new Set(c.p.keys());
    while (left.size) { const i = [...left].find(x => !L.some(([a, b]) => b === x && left.has(a))); assert.notEqual(i, undefined, "boucle dans " + c.n); left.delete(i); order.push(i); }
    order.forEach((i, r) => { const [lo, hi] = jeu.span(s, i), v = 5 + r * 6; assert.ok(v >= lo && v <= hi); s.at[i] = v; });
    c.p.forEach((_, i) => assert.ok(L.flat().includes(i)));
    c.p.forEach(([x, y], i) => { assert.ok(x >= 18 && x <= 152 && y >= 18 && y <= 120); c.p.forEach(([a, b], j) => i === j || assert.ok(Math.hypot(x - a, y - b) >= 32, c.n)); });
  }
});

test("départ : une étoile par constellation, mains selon le nombre de joueurs, soixante étoiles en tout", () => {
  for (const n of [2, 3, 4, 5]) for (const sky of [3, 4]) for (let k = 0; k < 20; k++) {
    const g = jeu.start(n, jeu.options({ sky, level: k % 3 }), T);
    assert.equal(g.sky.length, sky); assert.equal(new Set(g.sky.map(c => c.k)).size, sky); assert.ok(g.sky.every(c => c.at.filter(Boolean).length === 1));
    assert.ok(g.hands.every(H => H.length === (n < 4 ? 5 : 4))); assert.deepEqual(all(g), Array.from({ length: 60 }, (_, x) => x + 1)); assert.equal(g.left, g.night);
  }
});

test("secrets : personne ne reçoit ses propres nombres, ni celui de son étoile qui monte", () => {
  const g = table(3, [[10, 40], [12, 50], [20, 55]]);
  for (let i = 0; i < 3; i++) jeu.view(g, i, T).hands.forEach((H, k) => H.forEach((x, h) => assert.equal(x.v, k === i ? 0 : g.hands[k][h].v)));
  go(g, 0, { t: "light", h: 0, c: 0, s: 0 }); assert.equal(jeu.view(g, 0, T).up.v, 0); assert.equal(jeu.view(g, 1, T).up.v, 10); assert.ok(!JSON.stringify(jeu.view(g, 0, T).ev).includes('"v":10'));
  assert.equal(jeu.view(g, -1, T).hands[0][0].v, 10);
});

test("allumer : dans l'ordre elle reste, sinon elle s'éteint et l'aube avance de trois tours", () => {
  const g = table(2, [[10, 40], [12, 50]]), left = g.left;
  assert.equal(go(g, 1, { t: "light", h: 0, c: 0, s: 0 }), false, "pas son tour"); assert.equal(go(g, 0, { t: "light", h: 9, c: 0, s: 0 }), false); assert.equal(go(g, 0, { t: "light", h: 0, c: 0, s: 5 }), false); assert.equal(go(g, 0, { t: "light", h: 0, c: 0, s: "at" }), false);
  assert.equal(go(g, 0, { t: "light", h: 0, c: 0, s: 1 }), true); assert.equal(g.phase, "rise"); assert.equal(jeu.tick(g, T + 100), false); assert.ok(jeu.tick(g, g.until));
  assert.equal(g.sky[0].at[1], 10); assert.equal(g.left, left - 1); assert.equal(g.turn, 1); assert.equal(g.hands[0].length, 2);
  go(g, 1, { t: "light", h: 0, c: 0, s: 0 }); jeu.tick(g, g.until); assert.equal(g.sky[0].at[0], 0); assert.equal(g.left, left - 4); assert.equal(g.ev.at(-1).k, "rate"); assert.ok(g.pile.includes(12) || g.hands.flat().some(x => x.v === 12)); assert.equal(all(g).length, 60);
});

test("remplacer : l'ancienne étoile retourne dans la pioche, et la place accepte ce que ses voisines permettent", () => {
  const g = table(2, [[25, 40], [12, 50]]); go(g, 0, { t: "light", h: 0, c: 0, s: 2 }); jeu.tick(g, g.until); assert.equal(g.sky[0].at[2], 25); assert.ok(all(g).includes(30)); assert.equal(all(g).length, 60);
});

test("comparer : avant et après une étoile allumée seulement", () => {
  const g = table(3, [[10, 40], [12, 50], [20, 55]]);
  assert.equal(go(g, 0, { t: "compare", to: 0, v: 30 }), false); assert.equal(go(g, 0, { t: "compare", to: 1, v: 31 }), false); assert.equal(go(g, 0, { t: "compare", to: 7, v: 30 }), false);
  assert.equal(go(g, 0, { t: "compare", to: 1, v: 30 }), true); assert.deepEqual(jeu.view(g, 1, T).hands[1].map(x => x.can), [[[1, 29]], [[31, 60]]]); assert.deepEqual(g.ev.at(-1).less, [0]); assert.equal(g.st[0].told, 1);
});

test("montrer : seulement si l'étoile a une place libre, et l'indice reste noté", () => {
  const g = table(2, [[10, 40], [12, 50]]); g.sky[0].at = [0, 20, 30, 40, 0];
  assert.equal(go(g, 0, { t: "point", to: 1, h: 0, c: 0 }), true); assert.deepEqual(jeu.view(g, 1, T).hands[1][0], { v: 0, can: [[1, 19], [41, 60]], to: [0] });
  g.sky[0].at = [0, 20, 30, 40, 60]; g.turn = 0; g.hands[1][0].v = 25; assert.equal(go(g, 0, { t: "point", to: 1, h: 0, c: 0 }), false);
});

test("comète : un autre joueur arrête l'étoile, le tour n'est pas perdu, et un appui en double ne compte pas", () => {
  const g = table(3, [[40, 10], [12, 50], [20, 55]]), left = g.left; go(g, 0, { t: "light", h: 0, c: 0, s: 0 }); const q = g.seq;
  assert.equal(go(g, 0, { t: "stop" }), false); assert.equal(go(g, 1, { t: "stop" }), true); assert.equal(jeu.act(g, 2, { t: "stop", q }, T), false);
  assert.equal(g.comets, 1); assert.equal(g.turn, 0); assert.equal(g.phase, "turn"); assert.equal(g.left, left); assert.equal(g.hands[0][0].v, 40);
  g.comets = 0; go(g, 0, { t: "light", h: 0, c: 0, s: 0 }); assert.ok(g.until - T < 3000); assert.equal(go(g, 1, { t: "stop" }), false);
});

test("constellation terminée : une comète, chacun découvre une étoile ; ciel complet : gagné, même au dernier tour", () => {
  const g = table(2, [[40, 10], [12, 50]]); g.sky[0].at = [5, 0, 30, 45, 50]; g.sky.push({ k: 2, flip: false, at: [0, 0, 0, 0, 0], done: false });
  go(g, 0, { t: "light", h: 1, c: 0, s: 1 }); jeu.tick(g, g.until); assert.ok(g.sky[0].done); assert.equal(g.comets, 3); assert.deepEqual(g.hands[0][0].can, [40]); assert.deepEqual(g.hands[1][0].can, [12]); assert.equal(g.phase, "turn");
  g.sky.pop(); g.sky[0].at[1] = 0; g.sky[0].done = false; g.left = 1; go(g, 1, { t: "light", h: 0, c: 0, s: 1 }); jeu.tick(g, g.until); assert.equal(g.result, "ciel"); assert.equal(jeu.view(g, 0, T).hands[0][0].v, 40);
});

test("aube : la partie s'arrête quand il n'y a plus de tour", () => {
  const g = table(2, [[40, 10], [12, 50]]); g.left = 1; assert.equal(go(g, 0, { t: "drop", h: 0 }), true); assert.equal(g.result, "aube"); assert.equal(jeu.due(g), 0); assert.equal(go(g, 1, { t: "drop", h: 0 }), false);
});

test("absences : le tour passe après vingt secondes, la montée va au bout, et tout s'arrête si plus personne n'est là", () => {
  const g = table(3, [[10, 40], [12, 50], [20, 55]]), left = g.left; jeu.presence(g, 0, false, T); assert.equal(g.turn, 0); assert.ok(jeu.tick(g, T + 20000)); assert.equal(g.turn, 1); assert.equal(g.left, left);
  go(g, 1, { t: "light", h: 0, c: 0, s: 1 }, T + 20000); jeu.presence(g, 1, false, T + 20500); jeu.tick(g, g.until); assert.equal(g.sky[0].at[1], 12); assert.equal(g.turn, 2);
  jeu.presence(g, 2, false, T + 30000); assert.ok(g.paused); assert.equal(go(g, 2, { t: "drop", h: 0 }), false); jeu.presence(g, 0, true, T + 90000); assert.equal(g.paused, 0); jeu.tick(g, jeu.due(g)); jeu.tick(g, jeu.due(g) || T + 2e5); assert.equal(g.turn, 0);
});

test("départs : ses étoiles retournent dans la pioche, la partie continue à deux puis s'arrête", () => {
  const g = table(3, [[10, 40], [12, 50], [20, 55]]); go(g, 0, { t: "light", h: 0, c: 0, s: 1 }); jeu.drop(g, 0, T); assert.equal(g.phase, "turn"); assert.equal(g.up, null); assert.equal(g.turn, 1); assert.equal(all(g).length, 60);
  assert.equal(go(g, 1, { t: "compare", to: 0, v: 30 }), false); jeu.drop(g, 2, T); assert.equal(g.result, "arret");
});

test("parties entières simulées : toujours une fin, et aucun nombre perdu", () => {
  let win = 0; for (const n of [2, 3, 4, 5]) for (let k = 0; k < 4; k++) { const g = game(n, { sky: 3, level: k % 3 }); assert.ok(["ciel", "aube"].includes(g.result)); assert.deepEqual(all(g), Array.from({ length: 60 }, (_, x) => x + 1)); win += g.result === "ciel"; }
  assert.ok(win > 4);
});
