import test from "node:test";
import assert from "node:assert/strict";
import * as jeu from "../src/jeux/equipage.js";
import { POSTES, phrase } from "../src/jeux/equipage-postes.js";

const T = 1e6, O = (sab = 0, legs = 4) => jeu.options({ legs, sab, hard: 1 });
/* vol prêt à recevoir des consignes, sans événement ni incident dû au hasard */
function flight(n = 4, sab = 0) {
  const g = jeu.start(n, O(sab), T);
  for (const p of ["role", "brief"]) for (let i = 0; i < n; i++) jeu.act(g, i, { t: "ready", p }, T);
  assert.equal(g.phase, "fly"); g.nat = Infinity;
  let now = g.t0; while (g.orders.some(o => !o)) { jeu.tick(g, now); now += 50; }
  return { g, now };
}
const doit = (g, o, now) => jeu.act(g, o.p, { t: "set", c: o.c, v: o.v, leg: g.leg }, now);

test("réglages : seules les valeurs prévues passent", () => {
  assert.deepEqual(jeu.options(), { legs: 5, sab: 1, hard: 1 });
  assert.deepEqual(jeu.options({ legs: 99, sab: "2", hard: -1 }), { legs: 5, sab: 1, hard: 1 });
  assert.deepEqual(jeu.options({ legs: 7, sab: 0, hard: 2 }), { legs: 7, sab: 0, hard: 2 });
});

test("postes : huit postes de huit commandes, noms et phrases tous différents", () => {
  assert.equal(POSTES.length, 8);
  const c = POSTES.flatMap(p => p.c); assert.equal(c.length, 64); assert.equal(new Set(c.map(x => x.n)).size, 64);
  const say = c.flatMap(x => (x.t === "l" ? [1, 2, 3, 4] : x.t === "m" ? [2, 3, 4, 5] : x.t === "p" ? [1] : x.w.map((_, i) => i)).map(v => phrase(x, v)));
  assert.equal(new Set(say).size, say.length); assert.ok(say.every(x => !x.includes("undefined") && x.length < 60));
});

test("saboteur : jamais, toujours ou peut-être selon le réglage", () => {
  const rate = s => Array.from({ length: 400 }, () => jeu.start(5, O(s), T)).filter(g => g.sab >= 0).length;
  assert.equal(rate(0), 0); assert.equal(rate(2), 400); const r = rate(1); assert.ok(r > 240 && r < 360, r);
});

test("consignes : toujours pour un autre joueur, une seule par commande, jamais déjà faites", () => {
  for (let k = 0; k < 40; k++) {
    const { g } = flight(4 + k % 5);
    g.orders.forEach((o, i) => { assert.notEqual(o.p, i); const b = g.boards[o.p][o.c]; assert.notEqual(b.v, o.v); });
    assert.equal(new Set(g.orders.map(o => o.p + ":" + o.c)).size, g.n);
  }
});

test("consigne exécutée : elle avance le dirigeable, une mauvaise valeur ne fait rien", () => {
  const { g, now } = flight(), o = g.orders[0], before = g.prog;
  assert.equal(jeu.act(g, o.p, { t: "set", c: o.c, v: 99, leg: 0 }, now), false);
  assert.equal(jeu.act(g, o.p, { t: "set", c: o.c, v: o.v, leg: 1 }, now), false, "étape précédente");
  assert.equal(doit(g, o, now), true); assert.ok(g.prog > before); assert.equal(g.st[0].lues, 1); assert.equal(g.st[o.p].faites, 1); assert.equal(g.orders[0], null);
});

test("consigne ratée : l'altitude baisse et le journal cite les deux postes", () => {
  const { g } = flight(), o = g.orders[2], a = g.alt;
  jeu.tick(g, o.until); assert.ok(g.alt < a);
  const l = g.log.find(x => x.r === 2); assert.deepEqual([l.k, l.p], ["rate", o.p]);
});

test("piège : le faire coûte de l'altitude, l'ignorer ne coûte rien", () => {
  const { g, now } = flight(), o = g.orders[1]; o.trap = true; const a = g.alt = 50;
  doit(g, o, now); assert.equal(g.alt, a - 5); assert.equal(g.st[1].lues, 0);
  const o2 = g.orders[0]; o2.trap = true; g.orders.forEach((x, i) => { if (i && x) x.until = Infinity; }); const b = g.alt;
  jeu.tick(g, o2.until); assert.equal(g.alt, b); assert.equal(g.note[0].k, "evite");
});

test("sabotage : réservé au saboteur, avec une charge, et sans trace visible", () => {
  const { g, now } = flight(5, 2), s = g.sab, v = (s + 1) % 5, cmd = { t: "sab", k: "panne", i: v, leg: 0 };
  assert.equal(jeu.act(g, s, cmd, now), false, "pas de charge");
  g.charge = 1; assert.equal(jeu.act(g, v, { ...cmd, i: s }, now), false, "pas saboteur");
  assert.equal(jeu.act(g, s, cmd, now), true); assert.equal(g.charge, 0);
  const x = g.inc[0]; assert.equal(jeu.act(g, v, { t: "set", c: x.c, v: 1, leg: 0 }, now), false, "commande en panne");
  for (let i = 0; i < 5; i++) if (i !== s) { const t = JSON.stringify(jeu.view(g, i, now)); assert.ok(!t.includes("charge") && !t.includes("aused\":1") && t.includes('"sabo":false')); }
  assert.equal(jeu.act(g, v, { t: "fix", id: x.id, leg: 0 }, now), true); assert.equal(g.inc.length, 0);
  g.charge = 1; g.jail = s; assert.equal(jeu.act(g, s, cmd, now), false, "consigné en cabine");
});

test("coup de clé : répare tout chez un autre, une fois", () => {
  const { g, now } = flight(); g.inc = [{ id: 1, k: "fuite", p: 2 }, { id: 2, k: "panne", p: 2, c: 0 }];
  assert.equal(jeu.act(g, 2, { t: "kit", i: 2, leg: 0 }, now), false);
  assert.equal(jeu.act(g, 0, { t: "kit", i: 2, leg: 0 }, now), true); assert.equal(g.inc.length, 0);
  g.inc = [{ id: 3, k: "fuite", p: 2 }]; assert.equal(jeu.act(g, 0, { t: "kit", i: 2, leg: 0 }, now), false);
});

test("orage : il faut que tout le monde tienne ensemble, et les consignes attendent", () => {
  for (const ok of [true, false]) {
    const { g, now } = flight(); g.regions[0] = "orage"; g.evAt = now; g.alt = 50; jeu.tick(g, now + 50); assert.equal(g.ev.k, "orage");
    const t = now + 100; g.inc = [];
    for (let i = 0; i < (ok ? 4 : 3); i++) jeu.act(g, i, { t: "hold", on: true, leg: 0 }, t);
    let x = t; while (g.ev) { x += 200; jeu.tick(g, x); }
    assert.equal(g.alt > 50, ok);
    if (ok) assert.ok(x < t + 2500); else assert.deepEqual(g.log.at(-1).out, [3]);
    assert.ok(!g.log.some(l => l.k === "rate"));
  }
});

test("vote : majorité stricte, un seul vote chacun, pas soi-même, cabine pour une étape", () => {
  const g = jeu.start(4, O(2), T), vote = (i, v) => jeu.act(g, i, { t: "vote", p: g.phase, leg: g.leg, v }, T);
  g.phase = "vote"; g.until = T + 1e5;
  assert.equal(vote(0, 0), false); assert.equal(vote(0, 9), false); assert.equal(vote(0, 3), true); assert.equal(vote(0, 1), false);
  vote(1, 3); vote(2, 3); assert.equal(g.phase, "vote"); vote(3, -1);
  assert.equal(g.phase, "brief"); assert.equal(g.jail, 3); assert.equal(g.leg, 1);
  g.phase = "vote"; g.votes = [1, 0, null, null]; vote(2, 1); vote(3, 0); assert.equal(g.jail, -1, "égalité");
});

test("fin : points de l'équipage et du saboteur", () => {
  const end = (sab, result, votes) => { const g = jeu.start(4, O(1), T); Object.assign(g, { sab, result, phase: "final", votes: [...votes.slice(0, 3), null], until: T + 9 }); jeu.act(g, 3, { t: "vote", p: "final", leg: 0, v: votes[3] }, T); assert.equal(g.phase, "end"); return [g.pts, g.found]; };
  assert.deepEqual(end(3, "arrivee", [3, 3, 3, 0]), [[6, 6, 6, 0], true]);
  assert.deepEqual(end(3, "arrivee", [1, 3, -1, 0]), [[4, 6, 4, 2], false]);
  assert.deepEqual(end(3, "crash", [1, 3, -1, 0]), [[0, 2, 0, 8], false]);
  assert.deepEqual(end(-1, "arrivee", [-1, -1, -1, 0]), [[6, 6, 6, 4], true]);
});

test("absents : rien ne bloque, la partie se met en pause s'il reste moins de deux joueurs", () => {
  const { g, now } = flight(); jeu.presence(g, 1, false, now);
  assert.ok(g.orders.every((o, i) => !o || (i !== 1 && o.p !== 1)));
  jeu.presence(g, 2, false, now); jeu.presence(g, 3, false, now); assert.equal(jeu.due(g), 0);
  const left = g.nat = now + 5000; jeu.presence(g, 3, true, now + 60000); assert.equal(g.nat, left + 60000); assert.ok(jeu.due(g) > now + 60000);
  const h = jeu.start(4, O(1), T); jeu.presence(h, 0, false, T); for (const i of [1, 2, 3]) jeu.act(h, i, { t: "ready", p: "role" }, T); assert.equal(h.phase, "brief");
  jeu.drop(h, 0, T); assert.notEqual(h.phase, "end"); jeu.drop(h, 1, T); assert.equal(h.phase, "end"); assert.equal(h.result, "arret");
});

test("un vol entier se termine tout seul, même si personne ne fait rien", () => {
  for (let k = 0; k < 30; k++) {
    const g = jeu.start(4 + k % 5, O(k % 3, [4, 5, 7][k % 3]), T); let n = 0;
    while (g.phase !== "end") { const t = jeu.due(g); assert.ok(t > 0 && ++n < 20000); assert.ok(jeu.tick(g, t)); jeu.view(g, 0, t); }
    assert.ok(["crash", "arrivee"].includes(g.result));
  }
});
