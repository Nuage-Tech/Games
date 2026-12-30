/* Règles de Coupe-circuit : distribution, annonces, pince, fins de partie, secrets, absents. */
import test from "node:test";
import assert from "node:assert/strict";
import * as cc from "../src/jeux/coupecircuit.js";
import { GRACE } from "../src/jeux/commun.js";
import { play } from "./coupecircuit.sim.mjs";
const T = 1_000_000, seats = g => [...Array(g.n).keys()], { ROLE, LOOK, SHOW } = cc;
const open = (n = 5) => cc.start(n, cc.options(), T);
const ready = (g, now = T) => seats(g).forEach(i => cc.act(g, i, { t: "ready" }, now));
const say = (g, i, live, trap, now = T) => cc.act(g, i, { t: "say", r: g.round, c: g.cuts, live, trap }, now);
const honest = (g, now = T) => seats(g).forEach(i => say(g, i, g.deal[i][1], !!g.deal[i][2], now));
const go = (n = 5) => { const g = open(n); ready(g); honest(g); assert.equal(g.phase, "cut"); return g; };
const cut = (g, to, k, now = T, t = "cut", i = g.who) => cc.act(g, i, { t, r: g.round, c: g.cuts, to, k }, now);
/** Cherche un câble d'une sorte chez quelqu'un d'autre que la personne qui tient la pince. */
const find = (g, v) => { for (const i of seats(g)) if (i !== g.who) { const k = g.boxes[i].findIndex(c => !c.cut && c.k === v); if (k >= 0) return [i, k]; } return null; };
const kinds = g => [0, 1, 2].map(v => g.boxes.flat().filter(c => c.k === v && !c.cut).length);

test("distribution : cinq câbles chacun, un actif par joueur, un seul piégé, saboteurs dans les limites annoncées", () => {
  for (let n = cc.min; n <= cc.max; n++) for (let k = 0; k < 200; k++) {
    const g = open(n), s = g.sab.filter(Boolean).length, [a, b] = cc.range(n); assert.ok(s >= a && s <= b && s >= 1 && n - s >= 2, `${n} joueurs, ${s} saboteurs`);
    ready(g); assert.equal(g.phase, "look"); assert.ok(g.boxes.every(x => x.length === 5)); assert.deepEqual(kinds(g), [4 * n - 1, n, 1]);
  }
  assert.deepEqual([4, 5, 6, 7, 8].map(cc.range), [[1, 2], [2, 2], [2, 2], [2, 3], [3, 3]]);
});

test("annonces : impossibles refusées, mensonges permis et comptés, affichées ensemble", () => {
  const g = open(); ready(g);
  assert.equal(say(g, 0, 6, false), false); assert.equal(say(g, 0, 5, true), false); assert.equal(say(g, 0, -1, false), false); assert.equal(say(g, 0, 1, 1), false);
  const v = g.deal[0][1] ? 0 : 1; assert.equal(say(g, 0, v, false), true); assert.equal(say(g, 0, 2, false), false);
  const other = cc.view(g, 1, T); assert.ok(!("claim" in other) && !JSON.stringify(other).includes('"trap"')); assert.deepEqual(other.done, [true, false, false, false, false]);
  for (let i = 1; i < 5; i++) say(g, i, g.deal[i][1], !!g.deal[i][2]);
  assert.equal(g.phase, "cut"); assert.deepEqual(cc.view(g, 1, T).claim[0], { live: v, trap: false }); assert.deepEqual(g.st.map(s => s.lies), [1, 0, 0, 0, 0]);
});

test("pince : jamais chez soi, jamais deux fois le même câble, puis elle passe au joueur visé", () => {
  const g = go(), w = g.who, [to, k] = find(g, 0);
  assert.equal(cut(g, w, 0), false); assert.equal(cut(g, to, 9), false); assert.equal(cut(g, to, k, T, "cut", to), false);
  assert.equal(cut(g, to, k, T, "aim"), true); assert.deepEqual(cc.view(g, w, T).aim, { to, k });
  assert.equal(cut(g, to, k), true); assert.equal(g.phase, "show"); assert.equal(cut(g, to, k), false);
  cc.tick(g, T + SHOW); assert.equal(g.phase, "cut"); assert.equal(g.who, to);
  const x = seats(g).find(i => i !== to); assert.equal(cc.act(g, to, { t: "cut", r: 0, c: 0, to: x, k: 0 }, T + SHOW), false, "geste arrivé trop tard");
});

test("tours : autant de coupes que de joueurs, puis quatre, trois et deux câbles ; quatre tours au plus", () => {
  for (let n = 4; n <= 8; n++) {
    const g = go(n); let now = T, seen = [5];
    while (g.phase !== "end") {
      if (g.phase === "look") { assert.ok(g.boxes.every(b => b.length === 5 - g.round)); assert.equal(g.cuts, 0); seen.push(5 - g.round); honest(g, now); continue; }
      const f = find(g, 0) || find(g, 1); if (!f) break;     /* il ne reste que le piège à couper */
      cut(g, ...f, now); now += SHOW; cc.tick(g, now);
    }
    assert.deepEqual(seen, [5, 4, 3, 2]); assert.equal(g.result, "temps"); assert.equal(g.log.length, 4 * n); assert.equal(g.past.length, 4);
  }
});

test("fins : tous les actifs coupés, ou le câble piégé", () => {
  for (const [v, want] of [[1, "stop"], [2, "piege"]]) for (let k = 0; k < 50; k++) {
    const g = go(6); let now = T;
    while (g.phase !== "end") { if (g.phase === "look") honest(g, now); cut(g, ...(find(g, v) || find(g, 0) || find(g, 1)), now); now += SHOW; cc.tick(g, now); }
    assert.equal(g.result, want); assert.equal(cc.view(g, 0, now).roles.length, 6);
  }
});

test("temps écoulé : annonces sautées, pince au hasard ou sur le câble visé", () => {
  const g = open(); cc.tick(g, T + ROLE); assert.equal(g.phase, "look"); say(g, 0, 1, false, T + ROLE); cc.tick(g, T + ROLE + LOOK);
  assert.equal(g.phase, "cut"); assert.equal(g.claim[1], null);
  const now = g.until; cc.tick(g, now); assert.equal(g.phase, "show"); assert.ok(g.last.auto && g.last.to !== g.last.by);
  const h = go(), [to, k] = find(h, 0); cut(h, to, k, T, "aim"); cc.tick(h, h.until); assert.deepEqual([h.last.to, h.last.k], [to, k]);
});

test("absents : la pince passe à quelqu'un d'autre, tout le monde absent met en pause", () => {
  const g = go(), w = g.who; cc.presence(g, w, false, T); assert.equal(cc.tick(g, T + GRACE - 1), false); assert.equal(cc.tick(g, T + GRACE), true);
  assert.notEqual(g.who, w); assert.equal(g.phase, "cut"); assert.equal(g.cuts, 0);
  cc.presence(g, w, true, T + GRACE); assert.ok(cut(g, w, 0, T + GRACE), "ses câbles se coupent comme les autres");
  const h = open(); ready(h); seats(h).slice(1).forEach(i => say(h, i, 0, false)); cc.presence(h, 0, false, T); cc.tick(h, T + GRACE); assert.equal(h.phase, "cut");
  seats(h).forEach(i => cc.presence(h, i, false, T + GRACE)); assert.equal(cc.due(h), 0); assert.equal(cc.tick(h, T + 9e6), false);
});

test("la pince ne reste pas chez une personne partie quand quelqu'un revient", () => {
  const g = go(5), w = g.who, others = seats(g).filter(i => i !== w); others.forEach(i => cc.presence(g, i, false, T)); cc.tick(g, T + GRACE); cc.drop(g, w, T + GRACE);
  cc.presence(g, others[0], true, T + 2 * GRACE); assert.equal(g.who, others[0]); assert.equal(g.phase, "cut"); assert.ok(cut(g, others[1], 0, T + 2 * GRACE));
});

test("départs : la partie continue tant qu'il reste trois joueurs et les deux camps", () => {
  const g = go(6), tech = seats(g).filter(i => !g.sab[i]); cc.drop(g, tech[0], T); assert.equal(g.phase, "cut"); assert.notEqual(g.who, tech[0]);
  seats(g).filter(i => g.sab[i]).forEach(i => cc.drop(g, i, T)); assert.equal(g.result, "arret");
  const h = open(4); cc.drop(h, 0, T); cc.drop(h, 1, T); assert.equal(h.result, "arret"); assert.equal(cc.view(h, 2, T).phase, "end");
});

test("secrets : ni camp, ni câbles des autres, ni place des siens avant la fin", () => {
  for (let k = 0; k < 30; k++) {
    const g = go(7); for (const i of seats(g)) {
      const v = cc.view(g, i, T), t = JSON.stringify(v); assert.equal(v.sab, g.sab[i]); assert.deepEqual(v.mine, g.deal[i]); assert.ok(v.boxes.flat().every(x => x === null));
      for (const f of ["roles", "deal", "pile", "st", "result", "trap\":3"]) assert.ok(!t.includes('"' + f + '"'), f);
    }
  }
  const g = open(); assert.ok(!("roles" in cc.view(g, 0, T)) && !("mine" in cc.view(g, 0, T)));
});

test("parties entières simulées", () => { for (let n = 4; n <= 8; n++) for (let k = 0; k < 60; k++) assert.ok(["stop", "piege", "temps"].includes(play(n).result)); });

test("coupures et départs au hasard : la partie avance toujours et se termine", () => {
  for (let k = 0; k < 400; k++) {
    const n = 4 + k % 5, g = open(n); let now = T, turns = 0;
    while (g.phase !== "end") {
      assert.ok(++turns < 2000, "partie bloquée"); const i = Math.random() * n | 0, z = Math.random();
      if (z < .25) cc.presence(g, i, false, now); else if (z < .55) cc.presence(g, i, true, now); else if (z < .56) cc.drop(g, i, now);
      if (g.phase === "end") break;
      if (g.paused) { const back = seats(g).find(x => !g.gone[x]); cc.presence(g, back, true, now += 5000); }
      if (g.phase === "role" && !g.off[i]) cc.act(g, i, { t: "ready" }, now);
      if (g.phase === "look" && !g.off[i]) say(g, i, 0, false, now);
      if (g.phase === "cut") { assert.ok(!g.gone[g.who] || seats(g).every(x => g.gone[x] || g.off[x]), "pince chez quelqu'un de parti"); if (!g.off[g.who] && Math.random() < .5) cut(g, ...(find(g, 0) || find(g, 1) || find(g, 2)), now); }
      if (Math.random() < .4 && g.phase !== "end") { const d = cc.due(g); assert.ok(d > 0, "aucune échéance"); now = Math.max(now, d); assert.equal(cc.tick(g, now), true, "réveil sans effet"); }
      seats(g).forEach(x => cc.view(g, x, now));
    }
  }
});
