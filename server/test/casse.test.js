import test from "node:test";
import assert from "node:assert/strict";
import * as jeu from "../src/jeux/casse.js";
import { BATIMENTS, batir, side, open, dist, route, ahead, camOn } from "../src/jeux/casse-batiments.js";

const T = 1e6, O = jeu.options();
const ready = (g, p, now = T) => { for (let i = 0; i < g.n; i++) jeu.act(g, i, { t: "ready", p, k: g.night }, now); };
const play = (g, m, i = jeu.owner(g, "b" + g.turn), now = T) => jeu.act(g, i, { p: "night", k: g.night, q: g.seq, ...m }, now);
/* une nuit commencée, sans garde ni caméra sauf demande */
function night(n = 4, calm = true) { const g = jeu.start(n, O, T); ready(g, "brief"); assert.equal(g.phase, "night"); if (calm) { g.b.guards = []; g.b.cams = []; } return g; }
const doorOf = (g, c) => [0, 1, 2, 3].find(d => open(g.b, c, d));

test("réglages : seules les valeurs prévues passent", () => {
  assert.deepEqual(jeu.options(), { level: 1 }); assert.deepEqual(jeu.options({ level: 9 }), { level: 1 }); assert.deepEqual(jeu.options({ level: 0 }), { level: 0 });
});

test("bâtiments : tout est relié, aucune salle en double, et un trajet sans alarme existe toujours", () => {
  for (let x = 0; x < 240; x++) {
    const k = x % 3, duo = x % 2 === 1, b = batir(k, duo), n = b.w * b.h, B = BATIMENTS[k];
    assert.ok(dist(b, 0).every(d => d >= 0));
    for (let c = 0; c < n; c++) for (let d = 0; d < 4; d++) if (open(b, c, d)) assert.ok(open(b, side(b, c, d), (d + 2) % 4));
    assert.equal(new Set(b.rooms.map((r, c) => [r.d, r.f, r.win >= 0, b.doors[c]].join())).size, n);
    b.starts.forEach(s => assert.ok(route(b, s, B.best) <= B.best));
    assert.equal(b.starts.length, duo ? 2 : 1); assert.ok(!b.starts.includes(b.safe) && !b.starts.includes(b.exit) && b.exit !== b.safe);
    assert.equal(b.guards.length, B.guards); assert.equal(b.cams.length, B.cams); assert.equal(b.loot.length, B.loot);
    assert.ok(b.loot.every(o => ![b.safe, b.exit, ...b.starts].includes(o.at)));
    b.guards.forEach(gd => gd.path.forEach((c, i) => { const to = gd.path[(i + 1) % gd.path.length]; assert.ok([0, 1, 2, 3].some(d => open(b, c, d) && side(b, c, d) === to), "ronde à travers les portes"); }));
  }
});

test("carnet : douze pages différentes, une seule pour le coffre, remarques appliquées dans l'ordre", () => {
  let win = 0, red = 0;
  for (let x = 0; x < 300; x++) {
    const b = batir(x % 3, false), v = b.vault, fit = b.pages.filter(p => p.a === v.a && p.n === v.n && p.h === v.h);
    assert.equal(b.pages.length, 12); assert.equal(fit.length, 1); assert.ok(b.pages.filter(p => p.a === v.a).length >= 3, "des pages presque pareilles");
    assert.deepEqual(b.notes.length, x % 3);
    let c = fit[0].code.slice(); assert.equal(c.length, v.n);
    for (const n of b.notes) { if (n === "fenetre" && b.rooms[b.safe].win >= 0) { c = c.reverse(); win++; } if (n === "rouge" && v.red) { c[c.length - 1] = (c.at(-1) + 1) % 10; red++; } }
    assert.deepEqual(v.code, c);
  }
  assert.ok(win > 20 && red > 20);
});

test("rôles : répartis selon le nombre de joueurs, ils tournent, et à cinq tout le monde cambriole", () => {
  for (const n of [3, 4, 5]) {
    const g = jeu.start(n, O, T), was = new Set(), first = [];
    for (let k = 0; k < 3; k++) {
      assert.equal(g.night, k); assert.equal(new Set(Object.values(g.cast)).size, n); assert.equal(Object.keys(g.cast).length, n === 3 ? 4 : n);
      if (n === 3) assert.equal(g.cast.a, g.cast.p);
      first.push(g.cast.b0); ["b0", "b1"].forEach(r => r in g.cast && was.add(g.cast[r]));
      ready(g, "brief"); jeu.tick(g, g.until); assert.equal(g.result, "temps"); ready(g, "report");
    }
    assert.equal(g.phase, "end"); assert.equal(new Set(first).size, 3); if (n === 5) assert.equal(was.size, 5);
  }
});

test("chacun ne voit que ce que voit son rôle, et la position du cambrioleur n'est donnée à personne", () => {
  for (const n of [3, 4, 5]) {
    const g = night(n, false), c = g.cast, keys = i => ["plan", "watch", "tech"].filter(k => k in jeu.view(g, i, T)), V = i => jeu.view(g, i, T);
    assert.deepEqual(keys(c.b0), []); assert.deepEqual(keys(c.g), ["watch"]); assert.deepEqual(keys(c.a), n === 3 ? ["plan", "tech"] : ["plan"]); if (n > 3) assert.deepEqual(keys(c.p), ["tech"]);
    assert.equal(V(c.b0).rooms.length, 1); for (const r of ["a", "g", "p"]) assert.equal(V(c[r]).rooms.length, 0);
    for (let i = 0; i < n; i++) { const v = V(i); for (const k of ["starts", "trail", "got", "code"]) assert.ok(!(k in v)); assert.ok(!JSON.stringify(v.rooms).includes('"at"') && !JSON.stringify(v.rooms).includes("code")); }
    assert.ok(!JSON.stringify(V(c.a).plan).includes("start"));
  }
});

test("un pas : on passe par les portes, chacun son tour, et un appui en double ne compte pas", () => {
  const g = night(), at = g.men[0].at, d = doorOf(g, at), shut = [0, 1, 2, 3].find(x => !open(g.b, at, x)), q = g.seq, me = g.cast.b0;
  if (shut !== undefined) assert.equal(play(g, { t: "go", d: shut }), false);
  assert.equal(play(g, { t: "go", d }, g.cast.a), false, "seul le cambrioleur bouge");
  assert.equal(play(g, { t: "go", d }), true); assert.equal(g.men[0].at, side(g.b, at, d)); assert.equal(g.step, 1);
  assert.equal(jeu.act(g, me, { t: "wait", p: "night", k: 0, q }, T), false); assert.equal(g.step, 1);
});

test("gardes : les rejoindre ou les croiser dans une porte donne une alarme, et ils perdent votre trace deux pas", () => {
  for (const swap of [true, false]) {
    const g = night(), a = g.men[0].at, d = doorOf(g, a), c = side(g.b, a, d);
    g.b.guards = [{ at: c, path: swap ? [c, a] : [c, c], i: 0, chase: 0, hold: false, blind: 0 }];
    play(g, { t: "go", d }); assert.equal(g.alarms, 1); assert.equal(g.ev.k, "garde"); assert.equal(g.b.guards[0].blind, 2);
    play(g, { t: "wait" }); play(g, { t: "wait" }); assert.equal(g.alarms, 1);
  }
});

test("retenir un garde : il reste sur place un pas, puis reprend sa ronde", () => {
  const g = night(4, false), x = g.b.guards[0], at = x.at, to = ahead(g.b, x).at; g.b.cams = [];
  assert.equal(play(g, { t: "hold", v: 0 }, g.cast.b0), false); assert.equal(play(g, { t: "hold", v: 0 }, g.cast.g), true); assert.equal(g.kits.g, 1); assert.equal(g.step, 0);
  play(g, { t: "wait" }); assert.equal(x.at, at); if (!x.blind) { play(g, { t: "wait" }); assert.equal(x.at, to); }
});

test("caméras : allumées deux pas sur quatre ; une alarme, puis elle est hors service ; le perceur peut la couper", () => {
  const g = night(), at = g.men[0].at; g.b.cams = [{ at, ph: 3, cut: false }, { at: 99, ph: 0, cut: false }];
  assert.deepEqual([0, 1, 2, 3, 4].map(t => camOn(g.b.cams[0], t)), [false, true, true, false, false]);
  play(g, { t: "wait" }); assert.equal(g.alarms, 1); assert.equal(g.ev.k, "camera"); play(g, { t: "wait" }); assert.equal(g.alarms, 1);
  assert.equal(play(g, { t: "cut", v: 0 }, g.cast.p), false, "déjà coupée"); assert.equal(play(g, { t: "cut", v: 1 }, g.cast.p), true); assert.equal(play(g, { t: "cut", v: 7 }, g.cast.p), false);
});

test("courir : la première salle ne coûte rien, deux fois par nuit", () => {
  const g = night(); for (let k = 0; k < 2; k++) { assert.equal(play(g, { t: "go", d: doorOf(g, g.men[0].at), run: true }), true); assert.equal(g.step, 0); }
  assert.equal(play(g, { t: "go", d: doorOf(g, g.men[0].at), run: true }), false); assert.equal(g.trail[0].length, 3);
});

test("passage secret : seulement là où il y a un mur, et il s'ouvre des deux côtés", () => {
  const g = night(), b = g.b; let c, d; for (c = 0; c < 16; c++) { d = [0, 1, 2, 3].find(x => side(b, c, x) >= 0 && !open(b, c, x)); if (d !== undefined) break; }
  const cmd = { t: "wall", c, d }; assert.equal(play(g, cmd, g.cast.g), false); assert.equal(play(g, cmd, g.cast.a), true); assert.ok(open(b, c, d) && open(b, side(b, c, d), (d + 2) % 4));
  assert.equal(play(g, cmd, g.cast.a), false); assert.equal(play(g, { t: "wall", c: 0, d: 0 }, g.cast.a), false, "mur extérieur");
});

test("coffre : bon code 100 000, code faux et le garde le plus proche accourt trois pas", () => {
  const g = night(4, false), b = g.b; b.cams = []; assert.equal(play(g, { t: "code", v: b.vault.code }), false, "pas dans la salle");
  g.men[0].at = b.safe; b.guards = [{ at: b.starts[0], path: [b.starts[0], b.starts[0]], i: 0, chase: 0, hold: false, blind: 0 }];
  const d0 = dist(b, b.safe)[b.guards[0].at], wrong = b.vault.code.map(x => (x + 5) % 10);
  assert.equal(play(g, { t: "code", v: [1] }), false); assert.equal(play(g, { t: "code", v: wrong }), true); assert.equal(g.bag, 0); assert.equal(dist(b, b.safe)[b.guards[0].at], d0 - 1); assert.equal(b.guards[0].chase, 2);
  assert.equal(play(g, { t: "code", v: b.vault.code }), true); assert.equal(g.bag, 100); assert.equal(play(g, { t: "code", v: b.vault.code }), false);
});

test("butin : gardé si tout le monde sort, perdu sinon ; les nuits précédentes restent acquises", () => {
  const g = night(), o = g.b.loot[0]; g.men[0].at = o.at; const k = BATIMENTS[0].objets[o.o][1];
  assert.equal(play(g, { t: "take" }), true); assert.equal(play(g, { t: "take" }), false); assert.equal(g.bag, k); assert.equal(play(g, { t: "out" }), false, "pas une sortie");
  g.men[0].at = g.b.exit; assert.equal(play(g, { t: "out" }), true); assert.equal(g.phase, "report"); assert.equal(g.total, k); assert.equal(g.result, "sorti");
  ready(g, "report"); ready(g, "brief"); g.b.guards = []; g.b.cams = []; g.bag = 50; g.step = jeu.steps(g) - 1; play(g, { t: "wait" });
  assert.equal(g.result, "jour"); assert.equal(g.total, k); assert.deepEqual(g.haul[1], { why: "jour", bag: 0, lost: 50, open: false });
});

test("trois alarmes : la nuit est perdue", () => {
  const g = night(); g.alarms = 2; g.b.cams = [{ at: g.men[0].at, ph: 3, cut: false }]; play(g, { t: "wait" }); assert.equal(g.phase, "report"); assert.equal(g.result, "alarme");
});

test("à cinq : chacun son tour, coffre à deux, celui qui attend est caché, le dernier dehors termine la nuit", () => {
  const g = night(5); assert.equal(g.turn, 0); assert.equal(play(g, { t: "wait" }, g.cast.b1), false); play(g, { t: "wait" }); assert.equal(g.turn, 1);
  g.b.cams = [{ at: g.men[0].at, ph: 2, cut: false }]; play(g, { t: "wait" }); assert.equal(g.alarms, 0, "caché"); g.b.cams = [];
  g.men[0].at = g.b.safe; assert.equal(play(g, { t: "code", v: g.b.vault.code }), false); g.men[1].at = g.b.safe; assert.equal(play(g, { t: "code", v: g.b.vault.code }), true); assert.equal(g.bag, 100);
  g.turn = 0; g.men[0].at = g.b.exit; play(g, { t: "out" }); assert.equal(g.phase, "night"); assert.equal(g.turn, 1); play(g, { t: "wait" }); assert.equal(g.turn, 1);
  g.men[1].at = g.b.starts[0]; play(g, { t: "out" }); assert.equal(g.phase, "report"); assert.equal(g.total, 100);
});

test("absences : le temps s'arrête 30 secondes, puis un autre reprend le rôle, et le rend au retour", () => {
  const g = night(), left = g.until - T, b = g.cast.b0; jeu.presence(g, b, false, T); assert.ok(g.paused); assert.equal(play(g, { t: "wait" }), false); assert.equal(jeu.due(g), T + 30000);
  jeu.tick(g, T + 30000); assert.equal(g.paused, 0); assert.equal(g.until, T + 30000 + left); assert.equal(jeu.owner(g, "b0"), g.cast.g); assert.equal(jeu.view(g, g.cast.g, T).rooms.length, 1);
  assert.equal(play(g, { t: "wait" }), true); jeu.presence(g, b, true, T + 40000); assert.equal(jeu.owner(g, "b0"), b); assert.equal(jeu.view(g, g.cast.g, T).rooms.length, 0);
  /* tout le monde part, puis revient */
  for (let i = 0; i < 4; i++) jeu.presence(g, i, false, T + 50000); jeu.tick(g, T + 90000); assert.equal(jeu.due(g), 0); const u = g.until; jeu.presence(g, 0, true, T + 150000); assert.equal(g.until, u + 100000); assert.equal(jeu.due(g), g.until);
});

test("départs : la partie continue à deux, puis s'arrête", () => {
  const g = night(3); jeu.drop(g, g.cast.a, T); assert.equal(g.phase, "night"); assert.equal(g.paused, 0); assert.equal(jeu.owner(g, "a"), g.cast.g); assert.equal(jeu.owner(g, "p"), g.cast.g);
  jeu.drop(g, g.cast.g, T); assert.equal(g.phase, "end"); assert.equal(g.result, "arret");
});

test("une partie abandonnée se termine toute seule", () => {
  for (const n of [3, 4, 5]) { const g = jeu.start(n, O, T); let k = 0; while (g.phase !== "end") { const t = jeu.due(g); assert.ok(t > 0 && ++k < 30); assert.ok(jeu.tick(g, t)); for (let i = 0; i < n; i++) jeu.view(g, i, t); } assert.equal(g.total, 0); assert.equal(g.haul.length, 3); }
});
