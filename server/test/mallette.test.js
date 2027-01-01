import test from "node:test";
import assert from "node:assert/strict";
import * as jeu from "../src/jeux/mallette.js";
const T = 1e6, { Gare } = globalThis, N = [null, null, null, null];
function game(opts = {}) {
  const g = jeu.start(3, jeu.options(opts));
  assert.ok(jeu.act(g, 1, { t: "team", names: ["Alice", "Bruno"], net: 1 }, T)); assert.ok(jeu.act(g, 2, { t: "team", names: ["Chloé", "David", "Emma"], net: 0 }, T));
  return g;
}
function round(opts, a = 0, b = 0) { const g = game(opts); pick(g, a, b, T); return g; }
function pick(g, a, b, now) { assert.ok(jeu.act(g, 1, { t: "pick", r: g.round, w: a }, now)); assert.ok(jeu.act(g, 2, { t: "pick", r: g.round, w: b }, now)); assert.equal(g.phase, "ordres"); }
const act = (g, i, m, now = T) => jeu.act(g, i, { r: g.round, ...m }, now), plan = (g, i, o, done = true, now = T) => act(g, i, { t: "plan", n: g.b.turn, o, done }, now);
const go = (x, y) => ({ k: "go", x, y }), sw = (w, real) => ({ k: "swap", w, real }), fo = w => ({ k: "search", w });
/** Joue un tour, puis saute le film. */
function turn(g, a, b, now = T) { assert.ok(plan(g, 1, a, true, now), "ordres 1"); assert.ok(plan(g, 2, b, true, now), "ordres 2"); assert.equal(g.phase, "revel"); const r = g.turn; assert.ok(jeu.tick(g, g.until)); return r; }

test("réglages, équipes et porteur : seules les valeurs prévues passent", () => {
  assert.deepEqual(jeu.options(), { level: 0, rounds: 3 }); assert.deepEqual(jeu.options({ level: 1, rounds: 1 }), { level: 1, rounds: 1 }); assert.deepEqual(jeu.options({ level: "1", rounds: 9 }), { level: 0, rounds: 3 });
  const g = jeu.start(3, jeu.options()), t = (i, names, net) => jeu.act(g, i, { t: "team", names, net }, T);
  assert.ok(!t(0, ["A", "B"], 0)); assert.ok(!t(1, ["A"], 0)); assert.ok(!t(1, ["A", "a"], 0)); assert.ok(t(1, ["A", "B"], 0)); assert.ok(!t(2, ["C", "D"], 0)); assert.deepEqual(t(2, ["b", "D"], 1), { say: { t: "double" } }); assert.ok(t(2, ["C", "D"], 1));
  assert.ok(!act(g, 1, { t: "pick", w: 4 })); assert.ok(!act(g, 0, { t: "pick", w: 1 })); assert.ok(act(g, 1, { t: "pick", w: 1 })); assert.ok(!act(g, 1, { t: "pick", w: 2 }), "le choix est définitif");
});

test("ordres : une case à la fois, deux agents par case, un seul échange, ordres impossibles refusés", () => {
  const g = round(), b = g.b;
  for (const o of [[go(0, 2), null, null, null], [go(1, 3), null, null, null], [go(-1, 4), null, null, null], [fo(0), null, null, null], [sw(2, true), null, sw(0, true), null], [sw(1, true), sw(0, false), null, null], [sw(1, true), null, null, null], [{ k: "vol" }, null, null, null], [null, null, null], "x", [sw(0, true), null, null, null]]) assert.ok(!plan(g, 1, o), JSON.stringify(o));
  assert.equal(Gare.check(b, 0, [sw(1, true), sw(0, true), sw(3, false), sw(2, false)]), null, "un échange par tour");
  assert.deepEqual(Gare.check(b, 0, [go(0, 3), null, null, null])[0], go(0, 3));
  b.pos[0] = [[0, 3], [1, 4], [2, 3], [4, 4]]; assert.equal(Gare.check(b, 0, [go(1, 3), go(1, 3), go(1, 3), null]), null, "trois sur une case"); assert.ok(Gare.check(b, 0, [go(1, 3), go(1, 3), null, null]));
});

test("échange : le geste est public, la vérité ne l'est pas, et le porteur ne change que si l'échange est vrai", () => {
  for (const real of [true, false]) {
    const g = round(); turn(g, [sw(1, real), sw(0, real), null, null], N);
    assert.equal(g.b.who[0], real ? 1 : 0);
    for (const i of [0, 2]) { const v = JSON.stringify(jeu.view(g, i, T)); assert.ok(!v.includes("real")); }
    assert.deepEqual(jeu.view(g, 0, T).turn.swap, [{ t: 0, i: 0, w: 1 }]); assert.equal(g.st[0].feintes, real ? 0 : 1); assert.equal(jeu.view(g, 1, T).who, real ? 1 : 0);
  }
});

test("fouille : juste, 2 points et fin de manche ; fausse, 1 point pour l'adversaire et agent immobilisé", () => {
  const g = round({}, 0, 2); g.b.pos[0][0] = [2, 1]; g.b.pos[1][1] = [2, 1]; g.b.pos[1][2] = [2, 0];
  const r = turn(g, [fo(1), null, null, null], N); assert.deepEqual(r.miss, [1, 0]); assert.deepEqual(g.pts, [0, 1]); assert.equal(g.b.left[0], 1); assert.ok(g.b.stuck[0][0]);
  assert.ok(!plan(g, 1, [go(3, 1), null, null, null]), "immobilisé"); turn(g, N, N); assert.ok(!g.b.stuck[0][0]);
  turn(g, [fo(2), null, null, null], N); assert.equal(g.phase, "pret"); assert.deepEqual(g.pts, [2, 1]); assert.deepEqual(g.last.how, ["prise", ""]); assert.equal(g.st[0].prises, 1); assert.equal(g.st[0].fouilles, 2);
});

test("la fouille passe avant l'échange et la marche : on fouille ce qu'on voit", () => {
  const g = round({}, 0, 2); g.b.pos[0][0] = [2, 1]; g.b.pos[1][2] = [3, 1];
  turn(g, [fo(2), null, null, null], [null, null, go(3, 2), null]); assert.deepEqual(g.pts, [2, 0]);
});

test("livraison : 2 points, même par un échange avec un agent déjà arrivé", () => {
  let g = round({}, 0, 0); g.b.pos[0][0] = [0, 1]; g.b.pos[1][0] = [4, 3]; turn(g, [go(0, 0), null, null, null], N); assert.deepEqual(g.pts, [2, 0]); assert.deepEqual(g.last.how, ["livraison", ""]);
  g = round({}, 0, 0); g.b.pos[0][0] = [0, 1]; g.b.pos[0][1] = [0, 0]; turn(g, N, N); assert.equal(g.phase, "ordres", "un leurre arrivé ne livre rien"); turn(g, [sw(1, true), sw(0, true), null, null], N); assert.deepEqual(g.pts, [2, 0]);
});

test("temps : brouillon joué tel quel, manche finie après sept tours, un point à la mallette la plus avancée", () => {
  const g = round({}, 0, 0); assert.equal(plan(g, 1, [go(0, 3), null, null, null], false), "muet"); assert.ok(!jeu.tick(g, g.until - 1)); assert.ok(jeu.tick(g, g.until)); assert.deepEqual(g.b.pos[0][0], [0, 3]); jeu.tick(g, g.until);
  for (let k = 1; k < Gare.TURNS; k++) turn(g, N, N); assert.equal(g.phase, "pret"); assert.deepEqual(g.pts, [1, 0]); assert.deepEqual(g.last.how, ["avance", ""]); assert.equal(g.last.log.length, Gare.TURNS + 1);
  assert.ok(!act(g, 1, { t: "pick", w: 0 }, g.fall - 1), "le film d'abord");
});

test("question : une par manche, réponse libre et publique, le temps est rendu", () => {
  const g = round(), u = g.until; assert.ok(act(g, 1, { t: "ask", w: 3 }, T + 1000)); assert.ok(!act(g, 2, { t: "ask", w: 0 }, T + 1000), "l'une après l'autre"); assert.ok(!act(g, 1, { t: "answer", yes: true })); 
  plan(g, 1, N); plan(g, 2, N); assert.equal(g.phase, "ordres", "on répond d'abord"); assert.ok(act(g, 2, { t: "answer", yes: true }, T + 6000)); assert.equal(g.phase, "revel"); assert.deepEqual(g.said[1][3], { yes: true, n: 0 });
  jeu.tick(g, g.until); assert.ok(!act(g, 1, { t: "ask", w: 2 }, T)); assert.ok(act(g, 2, { t: "ask", w: 2 }, T)); const v = g.until; jeu.tick(g, T + jeu.ASK); assert.equal(g.said[0][2].yes, null); assert.equal(g.until, v + jeu.ASK); assert.ok(u);
});

test("secrets : porteur et ordres jamais envoyés à la gare ni à l'adversaire pendant la manche", () => {
  const g = round({}, 1, 2); plan(g, 1, [sw(1, true), sw(0, true), go(3, 3), null], false);
  for (const i of [0, 2]) { const v = jeu.view(g, i, T); assert.notEqual(v.who, 1); assert.ok(!JSON.stringify(v).includes('"swap","w"') && !("log" in v)); if (!i) assert.ok(!("who" in v) && !("plan" in v)); }
  assert.equal(jeu.view(g, 1, T).who, 1); assert.equal(jeu.view(g, 1, T).plan[0].k, "swap");
  const h = round({}, 0, 0); h.b.pos[0][0] = [0, 1]; plan(h, 1, [go(0, 0), null, null, null]); plan(h, 2, N); jeu.tick(h, h.until); assert.ok(jeu.view(h, 0, T).last.log.length && !jeu.view(h, 2, T).last.log);
});

test("pause, départ et fin de partie", () => {
  const g = round({ rounds: 1 }), u = g.until; jeu.presence(g, 0, false, T + 100); assert.equal(jeu.due(g), 0); assert.ok(!plan(g, 1, N)); jeu.presence(g, 0, true, T + 5100); assert.equal(g.until, u + 5000);
  g.b.pos[0][0] = [0, 1]; g.b.pos[1][0] = [0, 3]; turn(g, [go(0, 0), null, null, null], [go(0, 4), null, null, null]); assert.equal(g.phase, "end"); assert.equal(g.winner, -1); assert.deepEqual(g.pts, [2, 2]);
  const h = round(); jeu.drop(h, 2); assert.equal(h.phase, "end"); assert.ok(h.gone);
});
