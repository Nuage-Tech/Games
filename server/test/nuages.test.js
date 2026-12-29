import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import * as jeu from "../src/jeux/nuages.js";
import { neighbours, size, at, isBolt, NOMS } from "../src/jeux/nuages-carte.js";
import { choices } from "./nuages.sim.mjs";

const T = 1e6, N = n => Array.from({ length: n }, (_, i) => i), rnd = n => Math.floor(Math.random() * n);
const say = (g, i, m, now = T) => jeu.act(g, i, { p: g.phase, r: g.turn, ...m }, now);
const all = g => N(g.n).forEach(i => say(g, i, { t: "ready", v: true }));
function open(n = 4) { const g = jeu.start(n, jeu.options(), T); all(g); assert.equal(g.phase, "talk"); return g; }
/** Petit ciel en ligne ou en triangle pour les combats : F = { nuage: joueur }, O = { nuage: ordre }. */
const LINE = [[1, 2, 3], [0, 2, 3], [0, 1, 3, 4], [0, 1, 2, 4], [2, 3]];
function fight(F, O, own = {}) {
  const f = N(5).map(c => F[c] ?? -1), o = N(5).map(c => own[c] ?? F[c] ?? -1), before = JSON.stringify([f, o]);
  const r = jeu.resolve(LINE, f, o, O); assert.equal(JSON.stringify([f, o]), before, "rien n'est modifié"); return r;
}
const m = to => ({ k: "m", to }), s = to => ({ k: "s", to });

test("réglages : seules les valeurs prévues passent", () => {
  assert.deepEqual(jeu.options(), { talk: 150, turns: 8 }); assert.deepEqual(jeu.options({ talk: 1, turns: "6" }), { talk: 150, turns: 8 }); assert.deepEqual(jeu.options({ talk: 90, turns: 6 }), { talk: 90, turns: 6 });
});

test("carte : cinq nuages et trois éclairs par joueur, plus un, identique pour tous", () => {
  assert.equal(new Set(NOMS).size, NOMS.length); assert.ok(NOMS.length >= 30 && NOMS.every(x => x.length <= 8));
  for (const n of [3, 4, 5, 6]) {
    const adj = neighbours(n), turn = c => c ? (c - 1 + 5) % (5 * n) + 1 : 0;
    assert.equal(adj.length, size(n)); assert.equal(N(size(n)).filter(isBolt).length, 3 * n + 1);
    adj.forEach((l, a) => { l.forEach(b => assert.ok(b !== a && adj[b].includes(a))); assert.deepEqual(l.map(turn).sort((x, y) => x - y), adj[turn(a)]); });
  }
});

test("positions à l'écran : aucun chemin croisé, aucun nuage collé", () => {
  const CARTES = new Function(fs.readFileSync(new URL("../../games/nuages/carte.js", import.meta.url), "utf8") + ";return CARTES")();
  const side = (p, q, r) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
  for (const k of ["p", "m", "l"]) for (const n of [3, 4, 5, 6]) {
    const { w, h, at: P } = CARTES[k][n], ways = neighbours(n).flatMap((l, a) => l.filter(b => b > a).map(b => [a, b])); assert.equal(P.length, size(n));
    P.forEach(([x, y], i) => { assert.ok(x > 28 && x < w - 28 && y > 20 && y < h - 28); for (let j = 0; j < i; j++) assert.ok(Math.abs(x - P[j][0]) > 58 || Math.abs(y - P[j][1]) > 46, `${k}${n} : ${i} et ${j}`); });
    ways.forEach(([a, b], i) => ways.slice(i + 1).forEach(([c, d]) => { if (new Set([a, b, c, d]).size === 4) assert.ok(!(side(P[a], P[b], P[c]) * side(P[a], P[b], P[d]) < 0 && side(P[c], P[d], P[a]) * side(P[c], P[d], P[b]) < 0), `${k}${n} : ${a}-${b} croise ${c}-${d}`); }));
  }
});

test("départ : deux flottes chacun, sur deux éclairs", () => {
  for (const n of [3, 4, 5, 6]) { const g = jeu.start(n, jeu.options(), T); N(n).forEach(i => { assert.equal(jeu.bolts(g, i), 2); assert.equal(g.fleet.filter(x => x === i).length, 2); }); assert.equal(new Set(g.names).size, size(n)); }
});

test("combat : une contre une, personne n'entre ; deux contre une, l'attaque passe", () => {
  let r = fight({ 0: 0, 1: 1 }, { 0: m(1) }); assert.deepEqual(r.fleet, [0, 1, -1, -1, -1]);
  r = fight({ 0: 0, 1: 1, 2: 2 }, { 0: m(1), 2: s(0) }); assert.deepEqual(r.fleet, [-1, 0, 2, -1, -1]); assert.equal(r.own[1], 0); assert.equal(r.own[0], 0, "le nuage quitté reste à lui"); assert.equal(r.list.find(f => f.by === 1).back, -1);
});

test("exemple des règles : Tom aide Léa, ou la trahit", () => {
  const F = { 0: 0, 1: 1, 2: 2 };   /* Léa en 0, Max en 1, Tom en 2 */
  assert.equal(fight(F, { 0: m(1), 2: s(0) }).fleet[1], 0); assert.equal(fight(F, { 0: m(1), 2: s(1) }).fleet[1], 1); assert.equal(fight(F, { 0: m(1) }).fleet[1], 1);
});

test("soutien annulé dès que la flotte qui soutient est attaquée, même en vain", () => {
  const r = fight({ 0: 0, 1: 1, 2: 0, 4: 1 }, { 0: m(1), 2: s(0), 4: m(2) }); assert.deepEqual(r.fleet, [0, 1, 0, -1, 1]); assert.equal(r.list.find(f => f.c === 2).cut, true);
  assert.equal(fight({ 0: 0, 1: 1, 2: 0, 4: 0 }, { 0: m(1), 2: s(0), 4: m(2) }).fleet[1], 0, "sa propre flotte n'annule rien");
});

test("égalité sur un nuage libre : personne n'entre ; la plus forte passe", () => {
  assert.deepEqual(fight({ 0: 0, 1: 1 }, { 0: m(2), 1: m(2) }).fleet, [0, 1, -1, -1, -1]);
  assert.deepEqual(fight({ 0: 0, 1: 1, 3: 0 }, { 0: m(2), 1: m(2), 3: s(0) }).fleet, [-1, 1, 0, 0, -1]);
});

test("face à face : à force égale rien ne bouge, sinon la plus forte passe et l'autre recule", () => {
  assert.deepEqual(fight({ 0: 0, 1: 1 }, { 0: m(1), 1: m(0) }).fleet, [0, 1, -1, -1, -1]);
  const r = fight({ 0: 0, 1: 1, 2: 0 }, { 0: m(1), 1: m(0), 2: s(0) }, { 3: 1 }); assert.deepEqual(r.fleet, [-1, 0, 0, 1, -1]); assert.equal(r.list.find(f => f.by === 1).back, 3);
});

test("suivre une flotte qui part, tourner en rond, et buter sur une flotte bloquée", () => {
  assert.deepEqual(fight({ 0: 0, 1: 1 }, { 0: m(1), 1: m(3) }).fleet, [-1, 0, -1, 1, -1]);
  assert.deepEqual(fight({ 0: 0, 1: 1, 2: 2 }, { 0: m(1), 1: m(2), 2: m(0) }).fleet, [2, 0, 1, -1, -1]);
  assert.deepEqual(fight({ 0: 0, 1: 1, 4: 2 }, { 0: m(1), 1: m(3), 4: m(3) }).fleet, [0, 1, -1, -1, 2]);
  assert.deepEqual(fight({ 0: 0, 1: 0 }, { 0: m(1), 1: m(0) }).fleet, [0, 0, -1, -1, -1], "deux flottes à soi ne s'échangent pas");
  assert.deepEqual(fight({ 0: 0, 1: 0, 2: 1 }, { 0: m(1), 2: s(0) }).fleet, [0, 0, 1, -1, -1], "on ne chasse pas sa propre flotte");
});

test("retraite : jamais dans l'orage, ni sur le nuage d'un autre, ni à deux au même endroit", () => {
  const f = [0, 1, 0, -1, -1], o = [0, 1, 0, 1, -1]; assert.equal(jeu.resolve(LINE, f, o, { 0: m(1), 2: s(0) }, 3).list.find(x => x.by === 1).back, -1);
  assert.equal(jeu.resolve(LINE, f, [0, 1, 0, 2, -1], { 0: m(1), 2: s(0) }).list.find(x => x.by === 1).back, -1);
});

test("ordres au hasard : jamais deux flottes au même endroit, aucune flotte créée ni oubliée", () => {
  for (let k = 0; k < 4000; k++) {
    const n = 3 + k % 4, g = jeu.start(n, jeu.options(), T); g.fleet = g.fleet.map(() => rnd(2) ? rnd(n) : -1); g.own = g.fleet.map(x => x < 0 ? rnd(n + 1) - 1 : x); g.storm = rnd(size(n));
    const O = {}; g.fleet.forEach((x, c) => { if (x >= 0) { const l = choices(g, c); O[c] = l[rnd(l.length)]; } });
    const r = jeu.resolve(jeu.near(n), g.fleet, g.own, O, g.storm), lost = r.list.filter(f => f.hit >= 0 && f.back < 0).length;
    assert.equal(r.fleet.filter(x => x >= 0).length, r.list.length - lost); r.fleet.forEach((x, c) => { if (x >= 0) assert.equal(r.own[c], x); });
    r.list.forEach(f => { if (f.hit >= 0) assert.ok(!f.ok && r.list.find(x => x.c === f.hit).s > f.s); if (f.ok) assert.equal(r.fleet[f.to], f.by); });
    if (g.fleet[g.storm] < 0) assert.equal(r.fleet[g.storm], -1, "personne n'entre dans l'orage");
  }
});

test("ordres : seulement les siens, vers un voisin, hors orage, et plus après validation", () => {
  const g = open(4), c = g.fleet.indexOf(0), e = g.fleet.indexOf(1), a = jeu.near(4)[c].filter(x => g.fleet[x] < 0); g.storm = a[0];
  assert.equal(say(g, 0, { t: "order", c: e, k: "h", to: e }), false); assert.equal(say(g, 0, { t: "order", c, k: "m", to: a[0] }), false); assert.equal(say(g, 0, { t: "order", c, k: "s", to: a[1] }), false);
  for (const to of [c, -1, 99, "1", null]) assert.equal(say(g, 0, { t: "order", c, k: "m", to }), false);
  for (const k of ["x", undefined, "__proto__"]) assert.equal(say(g, 0, { t: "order", c, k, to: a[1] }), false);
  assert.equal(say(g, 0, { t: "order", c, k: "m", to: a[1] }), "moi"); assert.deepEqual(jeu.view(g, 0, T).plan, { [c]: { k: "m", to: a[1] } }); assert.deepEqual(jeu.view(g, 1, T).plan, {});
  all(g); assert.equal(g.phase, "orders"); assert.ok(g.plan[c], "l'ordre donné pendant la négociation est gardé"); say(g, 0, { t: "ready", v: true }); assert.equal(say(g, 0, { t: "order", c, k: "h", to: c }), false); say(g, 0, { t: "ready", v: false }); assert.equal(say(g, 0, { t: "order", c, k: "h", to: c }), "moi");
  assert.equal(jeu.act(g, 0, { p: "talk", r: 1, t: "ready", v: true }, T), false); assert.equal(jeu.act(g, 0, { p: "orders", r: 2, t: "ready", v: true }, T), false);
});

test("messages : lus par les deux seuls concernés, limités, et fermés pendant les ordres", () => {
  const g = open(4); assert.equal(say(g, 0, { t: "say", to: 2, x: " Pacte\n secret " }), true); assert.equal(jeu.view(g, 2, T).letters[0].x, "Pacte secret"); assert.equal(jeu.view(g, 0, T).letters.length, 1);
  for (const i of [1, 3]) assert.ok(!JSON.stringify(jeu.view(g, i, T)).includes("Pacte"));
  for (const x of ["", "  ", 5, null]) assert.equal(say(g, 0, { t: "say", to: 1, x }), false); assert.equal(say(g, 0, { t: "say", to: 0, x: "moi" }), false); assert.equal(say(g, 0, { t: "say", to: 4, x: "moi" }), false);
  for (let k = 0; k < 14; k++) assert.equal(say(g, 0, { t: "say", to: 1, x: "a".repeat(500) }), true); assert.equal(say(g, 0, { t: "say", to: 1, x: "a" }), false); assert.equal(g.letters.at(-1).x.length, 140);
  all(g); assert.equal(say(g, 1, { t: "say", to: 0, x: "trop tard" }), false);
});

test("renforts : un tour sur deux, sur ses éclairs libres, sans dépasser le nombre d'éclairs", () => {
  const g = open(4); jeu.tick(g, jeu.due(g)); all(g); assert.equal(g.phase, "reveal"); const p = g.seat[0], free = at(p, 4); g.own[free] = 0; all(g); assert.equal(g.phase, "talk"); assert.equal(g.turn, 2);
  all(g); all(g); all(g); assert.equal(g.phase, "build"); assert.deepEqual(jeu.view(g, 0, T).at, [free]); assert.equal(say(g, 0, { t: "build", at: [at(p, 0)] }), false); assert.equal(say(g, 0, { t: "build", at: [] }), false); assert.equal(say(g, 0, { t: "build", at: [free, free] }), true);
  assert.equal(g.fleet[free], 0); assert.equal(g.turn, 3);
});

test("pirate : sans flotte ni éclair, on revient au bord ; deux pirates au même endroit sont séparés", () => {
  const g = open(4); [0, 1].forEach(i => g.fleet.forEach((x, c) => { if (x === i) g.fleet[c] = -1; if (g.own[c] === i) g.own[c] = 2; })); g.turn = 2;
  g.own = g.own.map((x, c) => x === 2 && isBolt(c) && g.fleet[c] < 0 ? -1 : x); jeu.tick(g, jeu.due(g)); all(g); all(g); assert.equal(g.phase, "build");
  const v = jeu.view(g, 0, T); assert.equal(v.pirate, true); assert.ok(v.at.every(c => !isBolt(c))); say(g, 0, { t: "build", at: [v.at[0]] }); say(g, 1, { t: "build", at: [v.at[0]] }); jeu.tick(g, jeu.due(g));
  assert.equal(g.turn, 3); for (const i of [0, 1]) assert.equal(g.fleet.filter(x => x === i).length, 1);
});

test("victoire : six éclairs à la fin d'un tour, sinon au dernier tour, égalité parfaite partagée", () => {
  let g = open(4); N(size(4)).filter(c => isBolt(c) && g.own[c] < 0).slice(0, 4).forEach(c => { g.own[c] = 3; }); all(g); all(g); all(g); assert.equal(g.phase, "end"); assert.deepEqual(g.winners, [3]); assert.equal(g.result, "eclairs");
  g = open(3); let k = 0; while (g.phase !== "end" && k++ < 60) jeu.tick(g, jeu.due(g)); assert.equal(g.turn, 8); assert.deepEqual(g.winners, [0, 1, 2]); assert.equal(g.result, "tours"); assert.equal(jeu.due(g), 0);
});

test("absents et départs : personne ne bloque, le temps s'arrête sous deux téléphones", () => {
  const g = open(4); jeu.presence(g, 3, false, T); [0, 1, 2].forEach(i => say(g, i, { t: "ready", v: true })); assert.equal(g.phase, "orders");
  const u = g.until; jeu.presence(g, 2, false, T); jeu.presence(g, 1, false, T); assert.equal(jeu.due(g), 0); assert.equal(say(g, 0, { t: "ready", v: true }), false); jeu.presence(g, 1, true, T + 5000); assert.equal(g.until, u + 5000);
  const c = g.fleet.indexOf(0); g.plan[c] = { k: "s", to: g.fleet.indexOf(3) }; jeu.drop(g, 3, T); assert.ok(!g.fleet.includes(3) && !g.own.includes(3) && !g.plan[c]); assert.notEqual(g.phase, "end");
  jeu.drop(g, 2, T); jeu.drop(g, 1, T); assert.equal(g.phase, "end"); assert.deepEqual(g.winners, []); assert.equal(g.result, "arret");
  for (const phase of ["brief", "talk", "orders", "reveal", "build"]) { const h = jeu.start(3, jeu.options(), T); let k = 0; while (h.phase !== phase && k++ < 20) { if (h.phase === "orders") h.own[0] = 0; jeu.tick(h, jeu.due(h)); } assert.equal(h.phase, phase); jeu.drop(h, 1, T); while (h.phase !== "end" && k++ < 90) { jeu.tick(h, jeu.due(h)); assert.ok(!h.fleet.includes(1)); } assert.equal(h.phase, "end"); }
});

test("secrets : les ordres et les renforts des autres n'arrivent qu'à la révélation", () => {
  const g = open(5), c = g.fleet.indexOf(0), to = jeu.near(5)[c].find(x => jeu.legal(g, c, "m", x)); say(g, 0, { t: "order", c, k: "m", to });
  const base = JSON.stringify(jeu.view(g, 1, T)); delete g.plan[c]; assert.equal(JSON.stringify(jeu.view(g, 1, T)), base, "un ordre donné ne change rien pour les autres"); say(g, 0, { t: "order", c, k: "m", to });
  for (const i of [-1, 1, 2]) { const v = jeu.view(g, i, T); assert.deepEqual(v.plan, {}); assert.ok(!("rep" in v) && !("stats" in v)); }
  all(g); all(g); assert.equal(jeu.view(g, 1, T).rep.list.find(f => f.c === c).to, to);
});
