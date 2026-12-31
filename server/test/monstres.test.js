import test from "node:test";
import assert from "node:assert/strict";
import * as jeu from "../src/jeux/monstres.js";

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

test("secret : un téléphone d'équipe ne reçoit ni positions, ni énergie, ni gestes adverses", () => {
  const g = duel(), t = g.t0; A(g, 2, { t: "hit", k: 0 }, t); A(g, 2, { t: "guard", on: true }, t + 600); g.m[1].rage = 100; A(g, 2, { t: "guard", on: false }, t + 700); A(g, 2, { t: "charge", on: true }, t + 700);
  const v = jeu.view(g, 1, t + 700); for (const k of ["m", "lots", "prj"]) assert.ok(!(k in v), k); assert.ok(!/"hp"|"x":/.test(JSON.stringify(v))); assert.ok(!v.ev.some(e => e.k === "charge" || e.k === "poing")); assert.equal(jeu.view(g, 0, t).m.length, 2);
});

test("réseau : les téléphones d'équipe ne sont prévenus que si quelque chose change pour eux", () => {
  const g = duel(12), t = g.t0; jeu.tick(g, t + 80); A(g, 1, { t: "go", x: 1, y: 0 }, t + 90); let n = 0; for (let k = 2; k < 40; k++) if (jeu.tick(g, t + 80 * k) === true) n++; assert.equal(n, 0);
  g.lots.fill(1); g.m[1].rage = 50; assert.ok(JSON.stringify(jeu.view(g, 0, t + 5000)).length < 1500);
});
