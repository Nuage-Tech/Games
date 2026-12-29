import test from "node:test";
import assert from "node:assert/strict";
import * as jeu from "../src/jeux/enquete.js";
import { AFFAIRES } from "../src/jeux/enquete-affaires.js";

const T = 1e6, O = (aff = -1, talk = 4) => jeu.options({ aff, talk }), N = n => Array.from({ length: n }, (_, i) => i);
const A = g => AFFAIRES[g.aff], say = (g, i, m, now = T) => jeu.act(g, i, { p: g.phase, r: g.round, ...m }, now);
function open(n = 5, aff) { const g = jeu.start(n, O(aff), T); N(n).forEach(i => say(g, i, { t: "ready" })); assert.equal(g.phase, "search"); return g; }
function dig(g, f = () => 0) { N(g.n).forEach(i => say(g, i, { t: "search", v: f(i) })); assert.equal(g.phase, "talk"); }
function chat(g) { N(g.n).forEach(i => say(g, i, { t: "ready" })); assert.equal(g.phase, "vote"); }
function quiz(g, who = 0) { N(g.n).forEach(i => say(g, i, { t: "vote", v: i === who ? (who + 1) % g.n : who })); assert.equal(g.phase, "ask"); assert.equal(g.target, who); }
function toEnd(g) { for (let r = 0; r < 3; r++) { dig(g); chat(g); quiz(g); say(g, 0, { t: "said" }); } assert.equal(g.phase, "accuse"); }

test("réglages : seules les valeurs prévues passent", () => {
  assert.deepEqual(jeu.options(), { talk: 4, aff: -1 });
  assert.deepEqual(jeu.options({ talk: 99, aff: "1" }), { talk: 4, aff: -1 });
  assert.deepEqual(jeu.options({ talk: 6, aff: 2 }), { talk: 6, aff: 2 });
});

test("affaires : complètes et sans doublon", () => {
  for (const a of AFFAIRES) {
    assert.equal(a.lieux.length, 7); assert.equal(new Set(a.lieux.map(l => l.id)).size, 7); assert.equal(new Set(a.suspects).size, 8);
    assert.equal(a.methodes.length, 6); assert.equal(a.caches.length, 6); assert.equal(a.signes.length, 3); assert.ok(a.secrets.length >= 8); assert.ok(a.vides.length >= 4);
    const t = [...a.heure, ...a.methodes.flatMap(x => x.i), ...a.caches.flatMap(x => x.i), ...a.signes.flatMap(x => x.i.flat()), ...a.vides, ...a.secrets];
    assert.equal(new Set(t).size, t.length); assert.ok(t.every(x => x.length < 130 && !x.includes("'"))); assert.ok(a.heure.every(x => x.includes("{h}")));
  }
});

test("chaque affaire tirée est cohérente et a une seule solution", () => {
  for (let k = 0; k < 1500; k++) {
    const n = 4 + k % 5, g = jeu.start(n, O(), T), a = A(g), t = g.thief;
    assert.equal(g.clues.length, 4 * n);
    assert.equal(new Set(g.signs.map(String)).size, n);
    for (const x of [0, 1, 2]) assert.ok(g.signs.some((s, i) => i !== t && s[x] === g.signs[t][x]), "un seul signe ne suffit pas");
    assert.equal(g.plan[g.hour][t], 0); assert.equal(g.plan.flat().filter(r => r === 0).length, 1, "personne d'autre sur le lieu du vol");
    assert.ok(!g.plan[g.hour].includes(g.cover), "faux lieu vide");
    assert.ok(g.plan[g.hour].some((r, i) => i !== t && g.plan[g.hour].filter(x => x === r).length === 1), "un innocent aussi sans alibi");
    const c = {}; g.clues.forEach(x => { c[x.k] = (c[x.k] || 0) + 1; assert.ok(!/undefined|\{h\}/.test(x.t + x.m)); });
    assert.deepEqual([c.heure, c.methode, c.cache, c.signe, c.secret], [2, 2, 2, 6, n - 1]);
    assert.equal(new Set(g.clues.map(x => x.t)).size, 4 * n, "aucun indice identique");
    assert.ok(!g.clues.some(x => x.t.includes(`{p${t}}`) && x.t.includes(a.lieux[0].a)));
    const real = new Set(g.clues.map(x => x.m)); assert.equal(g.fakes.length, 6); assert.ok(g.fakes.every(f => !real.has(f.m)), "un faux indice est toujours faux");
  }
});

test("fouille : un indice chacun, même tous au même endroit ; son propre secret en premier", () => {
  for (let k = 0; k < 200; k++) {
    const g = open(4 + k % 5), me = (g.thief + 1) % g.n, r = g.secrets[me].room;
    dig(g, () => r); assert.ok(g.clues.some(c => c.who === me && c.by === me));
    N(g.n).forEach(i => assert.equal(g.clues.filter(c => c.by === i).length, 1)); assert.equal(jeu.view(g, me, T).secret.safe, true);
  }
});

test("montrer : un indice à soi par manche, et un secret montré coûte ses points", () => {
  const g = open(5); dig(g); const id = g.clues.findIndex(c => c.by === 1);
  assert.equal(say(g, 0, { t: "show", v: id }), false); assert.equal(say(g, 1, { t: "show", v: id }), true); assert.equal(say(g, 1, { t: "show", v: id }), false);
  assert.equal(jeu.view(g, 3, T).shown.length, 1);
  const own = N(5).find(i => i !== g.thief && i !== 1 && !g.secrets[i].out), by = N(5).find(i => i !== own && i !== 1), s = g.clues.find(c => c.who === own); s.by = by; s.round = 0; s.shown = false;
  assert.equal(say(g, by, { t: "show", v: g.clues.indexOf(s) }), true); assert.equal(g.secrets[own].out, true);
});

test("faux indice : au voleur seulement, une fois, impossible à distinguer", () => {
  const g = open(6); dig(g); const t = g.thief;
  assert.equal(say(g, (t + 1) % 6, { t: "show", fake: true, v: 0 }), false);
  assert.equal(say(g, t, { t: "show", fake: true, v: 3 }), true); assert.equal(g.lied, true); assert.deepEqual(jeu.view(g, t, T).fakes, []);
  const other = (t + 1) % 6; say(g, other, { t: "show", v: g.clues.findIndex(c => c.by === other) });
  const [f, c] = jeu.view(g, (t + 2) % 6, T).shown; assert.deepEqual(Object.keys(f), Object.keys(c)); assert.ok(!("fake" in f));
  chat(g); quiz(g); say(g, 0, { t: "said" }); dig(g); assert.equal(say(g, t, { t: "show", fake: true, v: 1 }), false);
});

test("interrogatoire : seul l'accusé répond, il refuse une seule fois", () => {
  const g = open(4); dig(g); chat(g); quiz(g, 2);
  assert.equal(say(g, 1, { t: "said" }), false); assert.equal(say(g, 2, { t: "mute" }), true); assert.equal(jeu.view(g, 0, T).silent, true);
  jeu.tick(g, T + 6000); assert.equal(g.phase, "search"); dig(g); chat(g); quiz(g, 2); assert.equal(say(g, 2, { t: "mute" }), false); assert.equal(say(g, 2, { t: "said" }), true);
  assert.equal(new Set(g.asked).size, g.asked.length);
});

test("points : 3, 1, 1 et 2 pour les innocents, 6 pour le voleur si la majorité se trompe", () => {
  for (const right of [0, 1, 2, 3, 4]) {
    const g = open(5); toEnd(g); const t = g.thief, inno = N(5).filter(i => i !== t);
    inno.forEach((i, k) => say(g, i, { t: "accuse", who: k < right ? t : inno[(k + 1) % 4], m: k ? (g.method + 1) % 6 : g.method, c: k ? (g.hide + 1) % 6 : g.hide }));
    assert.equal(g.phase, "accuse"); say(g, t, { t: "accuse", who: inno[0], m: 0, c: 0 }); assert.equal(g.phase, "end");
    assert.equal(g.pts[t], right < 2 ? 6 : 0); assert.equal(g.pts[inno[0]], (right ? 3 : 0) + 1 + 1 + 2);
  }
});

test("gestes refusés : mauvaise phase, mauvaise manche, valeurs absurdes", () => {
  const g = open(4);
  for (const m of [{ t: "search", v: 7 }, { t: "search", v: -1 }, { t: "search", v: "1" }, { t: "vote", v: 1 }, { t: "search", v: 1, r: 1 }, { t: "search", v: 1, p: "talk" }, { t: "show", v: 0 }, { t: "said" }]) assert.equal(say(g, 0, m), false);
  dig(g); chat(g); assert.equal(say(g, 0, { t: "vote", v: 0 }), false); assert.equal(say(g, 0, { t: "vote", v: 9 }), false);
});

test("sans aucun geste, la partie va jusqu'au bout toute seule", () => {
  const g = jeu.start(6, O(), T); let n = 0; while (g.phase !== "end" && n++ < 40) assert.equal(jeu.tick(g, jeu.due(g)), true);
  assert.equal(g.phase, "end"); assert.equal(g.pts[g.thief], 6); assert.equal(jeu.due(g), 0);
});

test("absents : les autres avancent, et le temps s'arrête s'il n'en reste qu'un", () => {
  const g = open(4); jeu.presence(g, 3, false, T); [0, 1, 2].forEach(i => say(g, i, { t: "search", v: 1 })); assert.equal(g.phase, "talk"); assert.equal(g.clues.filter(c => c.by === 3).length, 1);
  const u = g.until; jeu.presence(g, 2, false, T); jeu.presence(g, 1, false, T); assert.equal(jeu.due(g), 0); jeu.presence(g, 1, true, T + 5000); assert.equal(g.until, u + 5000);
});

test("départ : les indices reviennent en jeu ; sans voleur, la partie s'arrête", () => {
  const g = open(6); dig(g); const i = (g.thief + 1) % 6; jeu.drop(g, i, T);
  assert.equal(g.clues.filter(c => c.by === i).length, 0); assert.ok(jeu.view(g, g.thief, T).open[i]); assert.notEqual(g.phase, "end");
  N(6).forEach(j => say(g, j, { t: "ready" })); assert.equal(g.phase, "vote"); jeu.drop(g, g.thief, T); assert.equal(g.phase, "end"); assert.equal(g.result, "arret"); assert.ok(g.pts.every(p => p === 0));
  const h = open(5); let k = 0; for (const j of N(5)) if (j !== h.thief && k < 3) { jeu.drop(h, j, T); k++; } assert.equal(h.phase, "end");
});

test("secrets : rien ne trahit le voleur avant la fin", () => {
  for (let k = 0; k < 60; k++) {
    const g = open(4 + k % 5); const spy = () => N(g.n).forEach(i => {
      const v = jeu.view(g, i, T); if (g.phase === "end") return;
      assert.equal(v.thief, i === g.thief);
      for (const x of ["who", "plans", "pts", "truth"]) assert.ok(!(x in v));
      if (i !== g.thief) for (const x of ["hour", "cover", "method", "hide", "fakes"]) assert.ok(!(x in v), x);
      const others = g.clues.filter(c => c.by !== i && !c.shown && c.by >= 0 && !g.shown.some(s => s.t === c.t)); const s = JSON.stringify(v); others.forEach(c => assert.ok(!s.includes(JSON.stringify(c.t).slice(1, -1))));
    });
    for (let r = 0; r < 3; r++) { spy(); dig(g, i => (i + r) % 7); spy(); chat(g); spy(); quiz(g); spy(); say(g, 0, { t: "said" }); } spy();
  }
});
