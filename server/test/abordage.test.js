import test from "node:test";
import assert from "node:assert/strict";
import * as jeu from "../src/jeux/abordage.js";
const { Mer } = globalThis, T = 1e6;
function game(opts = {}) {
  const g = jeu.start(3, jeu.options(opts));
  assert.ok(jeu.act(g, 1, { t: "team", names: ["Alice", "Bruno"], ship: 1 }, T)); assert.ok(jeu.act(g, 2, { t: "team", names: ["Chloé", "David", "Emma"], ship: 0 }, T));
  return g;
}
/** En pleine mer, sans rocher ni caisse, chaque navire loin de l'autre. */
function sea(opts) { const g = game(opts); go(g, T); return g; }
function go(g, now) { const n = Math.max(now, g.fall || 0); [1, 2].forEach(i => jeu.act(g, i, { t: "ready", r: g.round }, n)); assert.equal(g.phase, "mer"); g.rocs = []; g.crateAt = 1e9; g.clock = 0; }
const run = (g, ms) => { const end = g.at + ms; while (g.at < end && g.phase === "mer") jeu.tick(g, g.at + 100); };
const act = (g, i, m) => jeu.act(g, i, { r: g.round, ...m }, g.at);
/** Place le navire de l'équipe 0 face au canon tribord de l'équipe 1, à la distance d. */
function face(g, d) { Object.assign(g.s[1], { x: 100, y: 200, h: 0, r: 0, w: 0 }); Object.assign(g.s[0], { x: 100, y: 200 + d, h: 0, r: 0, w: 0 }); g.want = [0, 0]; }
function charge(g, i, c, m = 0) { for (const k of [1, 2, 3]) { assert.ok(act(g, i, { t: "load", c, k, m }), `chargement ${k}`); run(g, 300); } }

test("réglages et équipages : seules les valeurs prévues passent", () => {
  assert.deepEqual(jeu.options(), { level: 0, wins: 2 }); assert.deepEqual(jeu.options({ level: "1", wins: 9 }), { level: 0, wins: 2 }); assert.deepEqual(jeu.options({ level: 1, wins: 1 }), { level: 1, wins: 1 });
  const g = jeu.start(3, jeu.options()), t = (i, names, ship) => jeu.act(g, i, { t: "team", names, ship }, T);
  assert.ok(!t(0, ["A", "B"], 0)); assert.ok(!t(1, ["A", "a"], 0)); assert.ok(!t(1, ["A"], 0)); assert.ok(t(1, ["A", "B"], 0)); assert.ok(!t(2, ["C", "D"], 0)); assert.deepEqual(t(2, ["C", "b"], 1), { say: { t: "double" } }); assert.ok(t(2, ["C", "D"], 1)); assert.equal(g.phase, "pret");
});

test("canon : poudre, boulet, tasser, puis un boulet qui met du temps à arriver", () => {
  const g = sea(); assert.ok(!act(g, 2, { t: "fire", c: 1, e: .3 })); assert.ok(!act(g, 2, { t: "load", c: 1, k: 2, m: 0 })); charge(g, 2, 1); face(g, 160);
  assert.ok(act(g, 2, { t: "fire", c: 1, e: (160 - 60) / 260 })); assert.equal(g.balls.length, 1); assert.ok(!act(g, 2, { t: "load", c: 1, k: 1 }), "le canon refroidit");
  run(g, 900); assert.equal(g.water[0], 0); run(g, 300); assert.ok(g.water[0] >= 7); assert.equal(g.holes[0].length, 1); assert.equal(g.st[1].touches, 1); assert.equal(g.st[1].tirs, 1);
  charge(g, 2, 1); face(g, 160); act(g, 2, { t: "fire", c: 0, e: .4 }); act(g, 2, { t: "fire", c: 1, e: 1 }); run(g, 2000); assert.equal(g.st[1].touches, 1, "trop loin"); assert.ok(g.ev.some(e => e.k === "plouf"));
});

test("brèche : l'eau entre, s'arrête sous le doigt, et la brèche est bouchée après deux secondes", () => {
  const g = sea(); g.holes[0].push({ id: 9, x: .5, y: .5, h: null }); run(g, 2000); assert.ok(Math.abs(g.water[0] - 4.8) < .01);
  assert.ok(!act(g, 2, { t: "hold", id: 9, on: true }), "pas la brèche des autres"); assert.ok(act(g, 1, { t: "hold", id: 9, on: true })); assert.ok(!act(g, 1, { t: "hold", id: 9, on: true })); run(g, 1000); assert.ok(Math.abs(g.water[0] - 4.8) < .01);
  act(g, 1, { t: "hold", id: 9, on: false }); act(g, 1, { t: "hold", id: 9, on: true }); run(g, jeu.HOLD - 100); assert.equal(g.holes[0].length, 1, "relâcher remet à zéro"); run(g, 200); assert.equal(g.holes[0].length, 0); assert.equal(g.st[0].breches, 1);
  const w = g.water[0]; assert.ok(act(g, 1, { t: "pump" })); assert.ok(!act(g, 1, { t: "pump" }), "pas plus vite que le bras"); assert.ok(g.water[0] < w);
});

test("chaînes et poulpe : seulement avec du stock, et la barre reste coincée", () => {
  const g = sea(); face(g, 160); act(g, 2, { t: "load", c: 1, k: 1 }); run(g, 300); act(g, 2, { t: "load", c: 1, k: 2, m: 1 }); assert.equal(g.guns[1][1].m, 0, "sans stock, un boulet ordinaire"); g.guns[1][1].n = 0; run(g, 300);
  g.stock[1] = [0, 1, 0]; charge(g, 2, 1, 1); assert.equal(g.stock[1][1], 0); face(g, 160); act(g, 2, { t: "fire", c: 1, e: 100 / 260 }); run(g, 1200); assert.equal(g.fx[0][0].k, "chaines"); assert.equal(g.holes[0].length, 0);
  act(g, 1, { t: "helm", a: 1 }); run(g, 500); assert.equal(g.s[0].r, 0); assert.ok(!act(g, 2, { t: "clear", id: g.fx[0][0].id })); assert.ok(act(g, 1, { t: "clear", id: g.fx[0][0].id })); run(g, 500); assert.ok(g.s[0].r > .9);
});

test("abordage : les marins rejetés passent chez l'autre, l'équipage débordé reçoit deux brèches", () => {
  const g = sea(); g.clock = 20_000; Object.assign(g.s[0], { x: 200, y: 400, h: 0 }); Object.assign(g.s[1], { x: 200, y: 430, h: 0 }); run(g, 100); assert.ok(g.fight); assert.equal(g.fight.men.length, 8);
  const at = { ...g.s[0] }, m = g.fight.men.find(m => m.on === 0); assert.ok(!act(g, 1, { t: "jette", id: m.id }), "encore en l'air"); assert.ok(!act(g, 1, { t: "load", c: 0, k: 1 })); run(g, 2200); assert.equal(g.s[0].x, at.x, "les navires sont amarrés");
  assert.ok(!act(g, 2, { t: "jette", id: m.id })); assert.ok(act(g, 1, { t: "jette", id: m.id })); assert.equal(m.on, 1); assert.ok(!act(g, 2, { t: "jette", id: m.id })); run(g, 8000);
  assert.equal(g.fight, null); assert.equal(g.holes[1].length, 2); assert.equal(g.holes[0].length, 0); assert.equal(g.st[0].abordages, 1); assert.equal(g.stock[0][1] + g.stock[0][2], 1); run(g, 1500); assert.ok(Math.hypot(g.s[0].x - g.s[1].x, g.s[0].y - g.s[1].y) > 90, "ils se séparent"); assert.ok(!g.fight);
});

test("caisse : munition, ou charpentier qui répare tout", () => {
  const g = sea(); Object.assign(g.s[0], { x: 200, y: 400, h: 0 }); g.crates = [{ id: 1, x: 210, y: 400, m: 2 }]; run(g, 100); assert.deepEqual(g.stock[0], [0, 0, 1]);
  g.water[0] = 50; g.holes[0] = [{ id: 5, x: .5, y: .5, h: null }]; g.crates = [{ id: 2, x: g.s[0].x, y: 400, m: 0 }]; run(g, 100); assert.equal(g.holes[0].length, 0); assert.ok(g.water[0] < 34); assert.equal(g.st[0].caisses, 2);
});

test("fin : le navire plein coule, la tempête finit toujours la manche, deux manches pour gagner", () => {
  const g = sea(); g.water[1] = 99.9; g.holes[1] = [{ id: 1, x: .5, y: .5, h: null }]; run(g, 500); assert.equal(g.phase, "pret"); assert.deepEqual(g.wins, [1, 0]); assert.equal(g.last.how, "coule"); assert.equal(jeu.due(g), 0);
  assert.ok(!jeu.act(g, 1, { t: "ready", r: 1 }, g.at + 100), "le temps de voir le navire couler"); go(g, g.at); g.fightAt = 1e9; g.water = [10, 5]; run(g, jeu.ROUND - 100); assert.ok(!g.storm); run(g, 200); assert.ok(g.storm); assert.ok(!act(g, 1, { t: "pump" })); run(g, 60_000);
  assert.deepEqual(g.wins, [1, 1]); assert.equal(g.last.how, "tempete"); go(g, g.at); g.water = [100, 100]; g.st[1].touches = 5; run(g, 200); assert.equal(g.phase, "end"); assert.equal(g.winner, 1);
});

test("marche : on ne sort jamais de la carte, ni ne traverse un rocher", () => {
  for (let k = 0; k < 40; k++) {
    const s = { x: 60 + Math.random() * 280, y: 60 + Math.random() * 150, h: Math.random() * 6, r: 0, w: Math.random() * 2 - 1, v: 1, k: 0, a: 0 }, rocs = [{ x: 200, y: 360, r: 25 }]; let edge = 0;
    for (let i = 0; i < 3000; i++) { if (i % 60 === 0) s.w = Math.random() * 2 - 1; Mer.pas(s, rocs); assert.ok(s.x >= 24 && s.x <= 376 && s.y >= 24 && s.y <= 696); assert.ok(Math.hypot(s.x - 200, s.y - 360) >= 44.9); if (s.x === 24 || s.x === 376 || s.y === 24 || s.y === 696) edge++; } assert.ok(edge < 1500, "collé au bord");
  }
});

test("sabord : on voit l'ennemi du bon côté, et le point de chute est celui de la mer", () => {
  const s = { x: 200, y: 300, h: 0 }; assert.equal(Mer.vue(s, { x: 200, y: 450 }, 0), null); const v = Mer.vue(s, { x: 230, y: 450 }, 1); assert.ok(v && v.a > 0, "vers l'avant"); assert.ok(Mer.vue(s, { x: 230, y: 150 }, 0).a > 0);
  const p = Mer.cible(s, 1, 0); assert.ok(Math.abs(p.x - 200) < 1e-9 && p.y === 360); assert.ok(Mer.dedans(s, 240, 305)); assert.ok(!Mer.dedans(s, 200, 335));
});

test("pause : rien n'avance, un doigt perdu lâche la brèche, et tout reprend au retour", () => {
  const g = sea(); g.holes[1].push({ id: 3, x: .5, y: .5, h: null }); act(g, 2, { t: "hold", id: 3, on: true }); jeu.presence(g, 2, false, g.at); assert.equal(g.holes[1][0].h, null); assert.equal(jeu.due(g), 0); const c = g.clock; assert.ok(!jeu.tick(g, g.at + 9000)); assert.ok(!act(g, 1, { t: "helm", a: 1 }));
  jeu.presence(g, 2, true, g.at + 60_000); assert.equal(g.clock, c); run(g, 500); assert.equal(g.clock, c + 500); jeu.drop(g, 1); assert.ok(jeu.view(g, 2, T).gone);
});

test("secret : un navire ne reçoit ni les boulets, ni l'eau, ni les canons de l'autre", () => {
  const g = sea(); charge(g, 1, 0); charge(g, 1, 1); act(g, 1, { t: "fire", c: 1, e: .5 });
  for (const i of [1, 2]) { const v = jeu.view(g, i); for (const k of ["balls", "aim", "crates"]) assert.ok(!(k in v), k); assert.equal(typeof v.water, "number"); } assert.ok(!jeu.view(g, 2).ev.some(e => e.k === "feu"));
  const v = jeu.view(g, 0); assert.equal(v.balls.length, 1); assert.ok(v.aim[0][0]); assert.equal(v.aim[0][1], null); const h = sea({ level: 1 }); charge(h, 1, 0); assert.equal(jeu.view(h, 0).aim[0][0], null, "les capitaines tirent sans mire");
});

test("gestes : tout message mal formé est refusé", () => {
  const g = sea(); for (const m of [{ t: "helm", a: "1" }, { t: "helm", a: null }, { t: "load", c: 5, k: 1 }, { t: "load", c: "__proto__", k: 1 }, { t: "aim", c: 0, e: NaN }, { t: "fire", c: 0 }, { t: "hold" }, { t: "clear" }, { t: "jette", id: 1 }, { t: "x" }]) assert.ok(!act(g, 1, m), JSON.stringify(m));
  assert.ok(!jeu.act(g, 1, { t: "helm", a: 1, r: 4 }, g.at)); assert.ok(!act(g, 0, { t: "helm", a: 1 })); act(g, 1, { t: "helm", a: 50 }); assert.equal(g.want[0], 1);
});

test("abordage : les navires se rangent bord à bord, quel que soit leur cap", () => {
  for (const h of [0, 1.2, 2.5, -2, 3.1]) { const g = sea(); g.clock = 20_000; Object.assign(g.s[0], { x: 60, y: 60, h: .4 }); Object.assign(g.s[1], { x: 95, y: 70, h }); run(g, 100); assert.ok(g.fight); const [p, q] = g.s; assert.ok(Math.abs(Math.hypot(p.x - q.x, p.y - q.y) - 50) < 1e-6); assert.ok(Math.abs(Math.sin(p.h - q.h)) < 1e-6); for (const s of g.s) assert.ok(s.x > 24 && s.y > 24); }
});
