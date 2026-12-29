import test from "node:test";
import assert from "node:assert/strict";
import * as jeu from "../src/jeux/marche.js";
import { GOODS } from "../src/jeux/marche-nouvelles.js";

const T = 1e6, N = n => Array.from({ length: n }, (_, i) => i), sum = a => a.reduce((x, y) => x + y, 0), Z = () => [0, 0, 0, 0, 0];
const say = (g, i, m, now = T) => jeu.act(g, i, { p: g.phase, d: g.day, ...m }, now);
const ready = g => N(g.n).forEach(i => g.ready[i] || g.gone[i] || say(g, i, { t: "ready" }));
function open(n = 4) { const g = jeu.start(n, jeu.options(), T); N(n).forEach(i => say(g, i, { t: "goals", v: [0, 1] })); assert.equal(g.phase, "rumor"); return g; }
/** Négociation avec des bourses et des réserves connues. */
function trade(n = 4) { const g = open(n); g.coins = N(n).map(() => 20); g.stock = N(n).map(() => [1, 1, 1, 1, 1]); ready(g); assert.equal(g.phase, "trade"); return g; }
const all = g => [sum(g.coins), ...N(5).map(x => sum(g.stock.map(s => s[x])))];

test("réglages : seules les valeurs prévues passent", () => {
  assert.deepEqual(jeu.options(), { talk: 3 }); assert.deepEqual(jeu.options({ talk: 99 }), { talk: 3 }); assert.deepEqual(jeu.options({ talk: 2 }), { talk: 2 });
});

test("nouvelles : complètes, sans doublon, sans chiffre", () => {
  const t = GOODS.flatMap(g => [...g.up, ...g.down].flat()); assert.equal(t.length, 60); assert.equal(new Set(t).size, 60);
  assert.ok(GOODS.every(g => g.up.length === 3 && g.down.length === 3)); assert.ok(t.every(x => x.length < 62 && !/\d|'/.test(x)));
});

test("départ : 20 pièces, 5 marchandises, 3 objectifs différents, prix à 6", () => {
  for (let k = 0; k < 500; k++) for (const n of [3, 8]) {
    const g = jeu.start(n, jeu.options(), T); assert.deepEqual(g.price, [6, 6, 6, 6, 6]);
    for (const i of N(n)) { assert.equal(g.coins[i], 20); assert.equal(sum(g.stock[i]), 5); const o = g.dealt[i], x = o.flatMap(a => a.x); assert.equal(new Set(o.map(a => a.k)).size, 3); assert.equal(new Set(x).size, x.length); }
  }
});

test("objectifs : deux sur trois, les deux premiers sans réponse", () => {
  const g = jeu.start(3, jeu.options(), T);
  for (const v of [[0], [1, 1], [0, 3], [0, 1, 2], "01", null]) assert.equal(say(g, 0, { t: "goals", v }), false);
  assert.ok(say(g, 0, { t: "goals", v: [2, 0] })); assert.equal(say(g, 0, { t: "goals", v: [0, 1] }), false);
  assert.equal(jeu.tick(g, g.until - 1), false); assert.ok(jeu.tick(g, g.until)); assert.equal(g.phase, "rumor"); assert.deepEqual(g.chosen, [[0, 2], [0, 1], [0, 1]]);
});

test("nouvelles du jour : de −3 à +3, jamais nulles ; toutes connues à cinq joueurs ou plus", () => {
  for (let k = 0; k < 300; k++) for (const n of [3, 5, 8]) {
    const g = open(n); assert.ok(g.ev.every(e => e.v && Math.abs(e.v) <= 3)); assert.equal(new Set(g.know).size, Math.min(5, n));
  }
});

test("échanges : marchandises et pièces changent de main, rien ne se crée", () => {
  const g = trade(), was = all(g);
  assert.ok(say(g, 0, { t: "offer", to: 1, q: [1, -1, 0, 0, 0], c: -3 }));
  const o = jeu.view(g, 1, T).inbox[0]; assert.deepEqual([o.who, o.q, o.c, o.can], [0, [-1, 1, 0, 0, 0], 3, true]);
  assert.equal(say(g, 0, { t: "accept", id: o.id }), false); assert.equal(say(g, 2, { t: "accept", id: o.id }), false);
  assert.ok(say(g, 1, { t: "accept", id: o.id })); assert.equal(say(g, 1, { t: "accept", id: o.id }), false);
  assert.deepEqual(g.stock.slice(0, 2), [[2, 0, 1, 1, 1], [0, 2, 1, 1, 1]]); assert.deepEqual(g.coins.slice(0, 2), [17, 23]); assert.deepEqual(all(g), was); assert.deepEqual(g.met.slice(0, 2), [[1], [0]]);
});

test("échanges : offres impossibles ou périmées refusées", () => {
  const g = trade(), q = Z();
  for (const m of [{ to: 0, q, c: 5 }, { to: 9, q, c: 5 }, { to: 1, q, c: 0 }, { to: 1, q, c: -21 }, { to: 1, q: [-2, 0, 0, 0, 0], c: 5 }, { to: 1, q: [1], c: 0 }, { to: 1, q: [.5, 0, 0, 0, 0], c: 0 }, { to: 1, q, c: 1e9 }, { to: 1, q: null, c: 1 }]) assert.equal(say(g, 0, { t: "offer", ...m }), false);
  assert.ok(say(g, 0, { t: "offer", to: 1, q: [3, 0, 0, 0, 0], c: -1 })); assert.equal(jeu.view(g, 1, T).inbox[0].can, false); assert.equal(say(g, 1, { t: "accept", id: 1 }), false);
  /* une nouvelle offre remplace l'ancienne : on ne peut pas accepter celle qui a changé */
  say(g, 0, { t: "offer", to: 1, q: [1, 0, 0, 0, 0], c: -1 }); assert.equal(g.offers.length, 1); assert.equal(say(g, 1, { t: "accept", id: 1 }), false);
  /* une offre que son auteur ne peut plus tenir disparaît */
  say(g, 0, { t: "offer", to: 2, q: [1, 0, 0, 0, 0], c: -20 }); say(g, 1, { t: "accept", id: 2 }); assert.equal(g.offers.length, 0);
  say(g, 0, { t: "offer", to: 3, q, c: 2 }); say(g, 3, { t: "refuse", id: 4 }); assert.equal(g.offers.length, 0); assert.deepEqual(g.nope[0], { id: 4, by: 3 });
  say(g, 0, { t: "offer", to: 3, q, c: 2 }); say(g, 0, { t: "cancel", id: 5 }); assert.equal(g.offers.length, 0);
});

test("un cadeau ne compte pas comme un échange pour l'objectif", () => {
  const g = trade(); say(g, 0, { t: "offer", to: 1, q: Z(), c: 3 }); assert.ok(say(g, 1, { t: "accept", id: 1 })); assert.deepEqual(g.met[0], []); assert.equal(g.coins[0], 23);
});

test("ordres : trois au plus, de quoi vendre, de quoi payer, de la place", () => {
  const g = trade(); ready(g); assert.equal(g.phase, "order");
  assert.equal(say(g, 0, { t: "order", q: [2, -1, 0, 0, 0] }), "moi"); assert.deepEqual(g.order[0], [2, -1, 0, 0, 0]);
  for (const q of [[2, -2, 0, 0, 0], [4, 0, 0, 0, 0], [-2, 0, 0, 0, 0], [1, 1, 1, 1, 0]]) assert.equal(say(g, 0, { t: "order", q }), false);
  g.coins[1] = 11; assert.equal(say(g, 1, { t: "order", q: [2, 0, 0, 0, 0] }), false); assert.equal(say(g, 1, { t: "order", q: [2, -1, 0, 0, 0] }), "moi");
  g.stock[2] = [9, 0, 0, 0, 0]; assert.equal(say(g, 2, { t: "order", q: [0, 2, 0, 0, 0] }), false); assert.equal(say(g, 2, { t: "order", q: [-1, 2, 0, 0, 0] }), "moi");
  say(g, 0, { t: "ready" }); assert.equal(say(g, 0, { t: "order", q: Z() }), false); assert.equal(jeu.view(g, 1, T).past.length, 0);
});

function run(n, ev, orders, price = 6) { const g = trade(n); ready(g); g.price.fill(price); g.ev = ev.map(v => ({ v, t: "" })); orders.forEach((q, i) => { g.order[i] = q; }); ready(g); assert.equal(g.phase, "open"); return g; }
test("l'exemple des règles : 6 + 2 + 1 − 5 = 4, tout le monde payé au nouveau prix", () => {
  const g = trade(4); g.stock.forEach(s => { s[1] = 2; }); ready(g); g.ev = [1, 2, 1, 1, 1].map(v => ({ v, t: "" })); g.order = [[0, 1, 0, 0, 0], [0, -2, 0, 0, 0], [0, -2, 0, 0, 0], [0, -1, 0, 0, 0]]; ready(g);
  assert.equal(g.price[1], 4); assert.deepEqual(g.coins, [16, 28, 28, 24]); assert.deepEqual(g.stock.map(s => s[1]), [3, 0, 0, 1]);
});
test("à cinq joueurs, il faut deux achats ou deux ventes par pièce", () => {
  const g = run(5, [1, 1, 1, 1, 1], [[1, 0, 0, 0, 0], [1, 0, 0, 0, 0], [1, 0, 0, -1, 0], [0, 1, 0, -1, 0], [0, 0, 0, -1, 0]]); assert.deepEqual(g.price, [8, 7, 7, 6, 7]);
});
test("prix toujours entre 1 et 12", () => { assert.deepEqual(run(4, [-3, 3, 3, 3, 3], [], 2).price, [1, 5, 5, 5, 5]); assert.equal(run(4, [3, 3, 3, 3, 3], [], 11).price[0], 12); });
test("bourse trop courte : on achète ce qu'on peut, jamais à découvert", () => {
  const g = trade(4); ready(g); g.coins[0] = 18; g.ev = [3, 1, 1, 1, 1].map(v => ({ v, t: "" })); say(g, 0, { t: "order", q: [3, 0, 0, 0, 0] }); ready(g);
  assert.equal(g.price[0], 12); assert.equal(g.coins[0], 6); assert.deepEqual(g.days[0].got[0].real, [1, 0, 0, 0, 0]);
});
test("réserve : au-delà de dix, le moins cher passe par-dessus bord", () => {
  const g = trade(4); g.stock[0] = [6, 6, 0, 0, 0]; ready(g); g.ev = [-1, 1, 1, 1, 1].map(v => ({ v, t: "" })); ready(g); assert.deepEqual(g.stock[0], [4, 6, 0, 0, 0]); assert.deepEqual(g.days[0].got[0].lost, [2, 0, 0, 0, 0]);
});

test("six jours, puis fortune = pièces + marchandises + objectifs ; égalité départagée aux objectifs", () => {
  const g = open(4); while (g.phase !== "end") { assert.ok(g.day < 6); ready(g); } assert.equal(g.days.length, 6);
  g.final.forEach((f, i) => { assert.equal(f.goods, sum(g.stock[i].map((q, x) => q * g.price[x]))); assert.equal(f.total, f.coins + f.goods + 15 * f.won); });
  const h = open(3); while (h.day < 5 || h.phase !== "open") ready(h);
  h.dealt = N(3).map(() => [{ k: "all", x: [] }, { k: "cash", x: [] }, { k: "full", x: [] }]); h.price.fill(6); h.coins = [20, 5, 0]; h.stock = [[2, 2, 1, 0, 0], [1, 1, 1, 1, 1], Z()]; ready(h);
  assert.deepEqual(h.final.map(f => f.total), [50, 50, 0]); assert.deepEqual(h.wins, [1]);
});

test("secrets : rien des autres avant la révélation", () => {
  const g = trade(5); say(g, 0, { t: "offer", to: 1, q: [1, 0, 0, 0, 0], c: -2 });
  const v = jeu.view(g, 2, T), j = JSON.stringify(v); assert.deepEqual([v.inbox, v.sent, v.mine], [[], [], []]);
  for (const k of ["know", "dealt", "chosen", "ev", "order", "final", "met", "stocks"]) assert.ok(!(k in v), k);
  assert.ok(g.ev.every((e, x) => x === g.know[2] || !j.includes(e.t)));
  say(g, 1, { t: "accept", id: 1 }); const w = jeu.view(g, 2, T); assert.deepEqual(w.pairs, [[0, 1]]); assert.deepEqual(w.mine, []);
  ready(g); say(g, 0, { t: "order", q: [1, 0, 0, 0, 0] }); assert.deepEqual(jeu.view(g, 1, T).order, Z());
  ready(g); assert.deepEqual(jeu.view(g, 1, T).past[0].order[0], [1, 0, 0, 0, 0]); assert.equal(jeu.view(g, 1, T).past[0].got, undefined);
  assert.equal(jeu.view(g, -1, T).coins, undefined);
});

test("un geste d'une autre phase ou d'un autre jour est refusé", () => {
  const g = trade(); assert.equal(jeu.act(g, 0, { t: "ready", p: "rumor", d: 0 }, T), false); assert.equal(jeu.act(g, 0, { t: "ready", p: "trade", d: 1 }, T), false);
});

test("absent : attendu 20 secondes, puis la partie continue sans lui ; pause si tout le monde disparaît", () => {
  const g = trade(3); jeu.presence(g, 2, false, T); say(g, 0, { t: "ready" }); say(g, 1, { t: "ready" }); assert.equal(g.phase, "trade");
  assert.ok(jeu.tick(g, T + 20000)); assert.equal(g.phase, "order");
  const u = g.until; jeu.presence(g, 0, false, T + 21000); jeu.presence(g, 1, false, T + 21000); assert.equal(jeu.due(g), 0); assert.equal(jeu.tick(g, T + 9e6), false);
  jeu.presence(g, 0, true, T + 31000); assert.equal(g.until, u + 10000);
});

test("départs : ses offres disparaissent, la partie continue à deux, puis s'arrête", () => {
  const g = trade(3); say(g, 0, { t: "offer", to: 1, q: Z(), c: 2 }); jeu.drop(g, 1, T); assert.equal(g.offers.length, 0); assert.equal(say(g, 0, { t: "offer", to: 1, q: Z(), c: 2 }), false);
  ready(g); assert.equal(g.phase, "order"); jeu.drop(g, 0, T); assert.equal(g.phase, "end"); assert.equal(g.result, "arret"); assert.deepEqual(g.wins, [2]);
  const h = jeu.start(3, jeu.options(), T); jeu.drop(h, 0, T); jeu.drop(h, 1, T); assert.equal(h.phase, "end"); assert.ok(jeu.view(h, 2, T).final);
});

test("parties au hasard : pièces et marchandises jamais négatives, réserve de dix au plus le soir", () => {
  const r = n => Math.random() * n | 0;
  for (let k = 0; k < 200; k++) {
    const g = open(3 + r(6));
    for (let s = 0; s < 3000 && g.phase !== "end"; s++) {
      const i = r(g.n), q = Z().map(() => r(5) - 2), o = g.offers[r(g.offers.length)];
      if (g.phase === "trade" && r(12)) say(g, i, r(2) || !o ? { t: "offer", to: r(g.n), q, c: r(21) - 10 } : { t: "accept", id: o.id }) && 0; else if (g.phase === "order" && r(3)) say(g, i, { t: "order", q }); else jeu.tick(g, g.until);
      assert.ok(g.coins.every(c => c >= 0) && g.stock.flat().every(c => c >= 0)); if (g.phase === "open") assert.ok(g.stock.every(x => sum(x) <= 10));
      for (const i of N(g.n)) JSON.stringify(jeu.view(g, i, T));
    }
    assert.equal(g.phase, "end");
  }
});
