/* Règles de Pare-feu : distribution, scans, rapports, infections, votes, fins de partie, secrets, absents. */
import test from "node:test";
import assert from "node:assert/strict";
import * as pf from "../src/jeux/coupecircuit.js";
import { GRACE } from "../src/jeux/commun.js";
import { play } from "./coupecircuit.sim.mjs";
const T = 1_000_000, { ROLE, SCAN, SHOW, FILES } = pf, seats = g => [...Array(g.n).keys()];
const open = (n = 5) => pf.start(n, pf.options(), T);
const act = (g, i, t, o = {}, now = T) => pf.act(g, i, { t, c: g.cycle, ...o }, now);
const scanning = (n = 5) => { const g = open(n); seats(g).forEach(i => act(g, i, "ready")); assert.equal(g.phase, "scan"); return g; };
/** Un fichier fermé d'une sorte donnée, ailleurs que chez i. */
const find = (g, v, i = -1) => { for (const to of seats(g)) if (to !== i) { const k = g.files[to].findIndex(f => !f.open && f.k === v); if (k >= 0) return { to, k }; } return null; };
const shut = (g, i) => find(g, 0, i) || find(g, 1, i) || find(g, 2, i);
/** Tout le monde scanne et dit la vérité. */
const report = (g, now = T) => seats(g).filter(i => !g.gone[i]).forEach(i => { const x = shut(g, i), v = g.files[x.to][x.k].k; assert.equal(act(g, i, "scan", x, now), "moi"); assert.equal(act(g, i, "say", { v }, now), true); });
const voteAll = (g, x, now = T) => seats(g).filter(i => !g.gone[i]).forEach(i => act(g, i, "vote", x, now));

test("distribution : quatre fichiers par poste, stock annoncé, assez de fragments même si toutes les taupes infectent", () => {
  for (let n = pf.min; n <= pf.max; n++) for (let k = 0; k < 50; k++) {
    const g = open(n), l = g.files.flat(); assert.ok(g.files.every(p => p.length === FILES)); assert.equal(g.mole.filter(Boolean).length, pf.MOLES[n]);
    assert.deepEqual([1, 2].map(v => l.filter(f => f.k === v).length), pf.STOCK[n]); assert.ok(pf.STOCK[n][0] - pf.MOLES[n] >= pf.CODE[n]); assert.ok(pf.MOLES[n] < n / 2);
  }
});

test("scan : jamais chez soi, un seul par cycle, le rapport peut mentir et n'apparaît qu'à la fin", () => {
  const g = scanning(), x = find(g, 1, 0);
  assert.equal(act(g, 0, "scan", { to: 0, k: 0 }), false); assert.equal(act(g, 0, "scan", { to: x.to, k: 9 }), false); assert.equal(act(g, 0, "say", { v: 1 }), false);
  assert.equal(act(g, 0, "scan", x), "moi"); assert.equal(act(g, 0, "scan", { to: x.to, k: (x.k + 1) % 4 }), false);
  assert.deepEqual(pf.view(g, 0, T).scan, { ...x, v: 1 }); assert.equal(pf.view(g, 1, T).scan, null);
  assert.equal(act(g, 0, "say", { v: 3 }), false); assert.equal(act(g, 0, "say", { v: 2 }), true); assert.equal(act(g, 0, "say", { v: 1 }), false);
  assert.ok(pf.view(g, 1, T).files.flat().every(f => !f.notes.length)); assert.equal(pf.view(g, 1, T).done[0], true);
  pf.tick(g, T + SCAN); assert.equal(g.phase, "vote"); assert.deepEqual(pf.view(g, 1, T).files[x.to][x.k].notes, [{ by: 0, v: 2, c: 0 }]); assert.equal(g.st[0].lies, 1);
});

test("infection : réservée aux taupes, une seule fois, après les rapports du cycle, jamais annoncée", () => {
  const g = scanning(6), m = g.mole.indexOf(true), h = g.mole.indexOf(false), x = find(g, 1, m);
  const y = x.to === h ? find(g, 0, h) : x; act(g, h, "scan", y); assert.equal(act(g, h, "taint", { on: true }), false);
  assert.equal(act(g, m, "taint", { on: true }), false, "il faut avoir scanné"); act(g, m, "scan", x); assert.equal(act(g, m, "taint", { on: true }), "moi");
  assert.equal(g.files[x.to][x.k].k, 1); act(g, m, "say", { v: 1 }); assert.equal(g.st[m].lies, 0); pf.tick(g, T + SCAN);
  assert.equal(g.files[x.to][x.k].k, 2); assert.equal(g.st[m].lies, 0, "le rapport décrivait le fichier d'avant");
  seats(g).forEach(i => assert.ok(!JSON.stringify(pf.view(g, i, T).log).includes("taint"))); assert.equal(pf.view(g, m, T).canTaint, false);
  voteAll(g, find(g, 0)); pf.tick(g, g.until); const z = find(g, 1, m); act(g, m, "scan", z, g.until - 1); assert.equal(act(g, m, "taint", { on: true }, g.until - 1), false);
});

test("vote : secret, le plus demandé s'ouvre, égalité au hasard parmi les premiers, sans vote rien ne s'ouvre", () => {
  const g = scanning(); report(g); const a = find(g, 1), b = find(g, 2); act(g, 0, "vote", a); assert.equal(act(g, 0, "vote", b), false);
  assert.ok(!("vote" in pf.view(g, 1, T))); assert.deepEqual(pf.view(g, 0, T).mine, a); [1, 2].forEach(i => act(g, i, "vote", a)); [3, 4].forEach(i => act(g, i, "vote", b));
  assert.equal(g.phase, "open"); assert.deepEqual([g.last.to, g.last.k, g.last.n, g.last.v, g.code], [a.to, a.k, 3, 1, 1]); assert.equal(g.st[0].good, 1); assert.equal(pf.view(g, 1, T).votes[0].length, 5);
  pf.tick(g, T + SHOW); assert.equal(g.cycle, 1); assert.equal(act(g, 1, "scan", a, T + SHOW), false, "fichier déjà ouvert"); assert.equal(pf.act(g, 1, { t: "scan", c: 0, ...b }, T + SHOW), false, "geste arrivé trop tard");
  const seen = new Set(); for (let k = 0; k < 60; k++) { const h = scanning(4); report(h); const p = find(h, 1), q = find(h, 2); [p, p, q, q].forEach((x, i) => act(h, i, "vote", x)); assert.ok(h.last.tie); seen.add(h.last.v); } assert.deepEqual([...seen].sort(), [1, 2]);
  const e = scanning(); report(e); pf.tick(e, e.until); assert.equal(e.last.v, null); assert.equal(e.phase, "open");
});

test("fins : code complet, pare-feu détruit, sept cycles passés", () => {
  for (let n = 4; n <= 8; n++) for (const [v, want] of [[1, "code"], [2, "virus"], [0, "temps"]]) {
    const g = scanning(n); let now = T; while (g.phase !== "end") { if (g.phase === "scan") { pf.tick(g, now = g.until); continue; } if (g.phase === "vote") voteAll(g, find(g, v) || find(g, 1), now); pf.tick(g, now = g.until); }
    if (v || n > 4) assert.equal(g.result, want); assert.ok(g.cycle < pf.CYCLES); assert.equal(pf.view(g, 0, now).roles.length, n);
  }
});

test("secrets : ni camp, ni fichier fermé, ni infection avant la fin ; les taupes se connaissent", () => {
  for (let k = 0; k < 30; k++) {
    const g = scanning(7); report(g); for (const i of seats(g)) {
      const v = pf.view(g, i, T), t = JSON.stringify(v); assert.ok(v.files.flat().every(f => f.v === null)); assert.equal(v.mole, g.mole[i]); assert.equal(v.mates.length, g.mole[i] ? 1 : 0); assert.ok(v.mates.every(m => g.mole[m] && m !== i));
      for (const f of ["roles", "st", "used", "taint", "result"]) assert.ok(!t.includes(`"${f}"`), f);
    }
  }
});

test("absents et départs : la partie continue sans eux, s'arrête s'il manque un camp", () => {
  const g = scanning(6); pf.presence(g, 0, false, T); seats(g).slice(1).forEach(i => { const x = shut(g, i); act(g, i, "scan", x); act(g, i, "say", { v: 0 }); });
  assert.equal(g.phase, "scan"); pf.tick(g, T + GRACE); assert.equal(g.phase, "vote"); seats(g).forEach(i => pf.presence(g, i, false, T + GRACE)); assert.equal(pf.due(g), 0); assert.equal(pf.tick(g, T + 9e6), false);
  const h = scanning(6); seats(h).filter(i => h.mole[i]).forEach(i => pf.drop(h, i, T)); assert.equal(h.result, "arret"); assert.equal(pf.view(h, 0, T).phase, "end");
  const e = open(4); pf.drop(e, 0, T); pf.drop(e, 1, T); assert.equal(e.result, "arret"); assert.equal(pf.view(e, 2, T).phase, "end");
});

test("salon ouvert avec les anciennes règles : ni erreur ni boucle", () => {
  const o = { phase: "cut", n: 5, until: 5, off: [0], gone: [], boxes: [] }; assert.equal(pf.view(o, 0), null); assert.equal(pf.due(o), 0); assert.equal(pf.tick(o), false); assert.equal(pf.act(o, 0, { t: "cut" }), false); pf.presence(o, 0, false); pf.drop(o, 0);
});

test("coupures et départs au hasard : la partie avance toujours et se termine", () => {
  for (let k = 0; k < 300; k++) {
    const n = 4 + k % 5, g = open(n); let now = T, turns = 0;
    while (g.phase !== "end") {
      assert.ok(++turns < 3000, "partie bloquée"); const i = Math.random() * n | 0, z = Math.random();
      if (z < .2) pf.presence(g, i, false, now); else if (z < .5) pf.presence(g, i, true, now); else if (z < .505) pf.drop(g, i, now);
      if (g.phase === "end") break; if (g.paused) pf.presence(g, seats(g).find(x => !g.gone[x]), true, now += 5000);
      if (!g.off[i] && !g.gone[i]) { const x = shut(g, i); if (g.phase === "role") act(g, i, "ready", {}, now); else if (g.phase === "scan") { act(g, i, "scan", x, now); act(g, i, "say", { v: 0 }, now); } else if (g.phase === "vote") act(g, i, "vote", x, now); }
      if (Math.random() < .3 && g.phase !== "end") { const d = pf.due(g); assert.ok(d > 0, "aucune échéance"); now = Math.max(now, d); assert.equal(pf.tick(g, now), true, "réveil sans effet"); }
      seats(g).forEach(x => pf.view(g, x, now));
    }
  }
});

test("parties entières simulées", () => { for (let n = 4; n <= 8; n++) for (let k = 0; k < 15; k++) assert.ok(["code", "virus", "temps"].includes(play(n).result)); });
