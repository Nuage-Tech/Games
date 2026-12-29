import test from "node:test";
import assert from "node:assert/strict";
import * as jeu from "../src/jeux/menteurs.js";

const O = jeu.options({ n: 3, joker: 1 });

test("réglages : seules les valeurs prévues passent", () => {
  assert.deepEqual(jeu.options({ n: 99, joker: "x" }), { n: 5, joker: 1 });
  assert.deepEqual(jeu.options(undefined), { n: 5, joker: 1 });
  assert.deepEqual(jeu.options({ n: 4, joker: 0 }), { n: 4, joker: 0 });
});

test("annonces : tour respecté, toujours plus haut, bornes", () => {
  const g = jeu.start(2, O, 0);
  for (const m of [{ q: 1, f: 1 }, { q: 0, f: 2 }, { q: 7, f: 2 }, { q: 1, f: 7 }, { q: "1", f: 2 }, { q: 1.5, f: 2 }, {}]) assert.equal(jeu.act(g, 0, { t: "bid", ...m }), false);
  assert.equal(jeu.act(g, 1, { t: "bid", q: 1, f: 2 }), false, "pas son tour");
  assert.equal(jeu.act(g, 0, { t: "liar" }), false, "rien à contester");
  assert.equal(jeu.act(g, 0, { t: "bid", q: 2, f: 3 }), true);
  assert.equal(jeu.act(g, 1, { t: "bid", q: 2, f: 3 }), false, "même annonce");
  assert.equal(jeu.act(g, 1, { t: "bid", q: 1, f: 6 }), false, "moins de dés");
  assert.equal(jeu.act(g, 1, { t: "bid", q: 3, f: 2 }), true);
});

test("menteur : comptage avec et sans jokers, et bon perdant", () => {
  for (const [joker, q, lied] of [[1, 3, false], [1, 4, true], [0, 2, false], [0, 3, true]]) {
    const g = jeu.start(2, jeu.options({ n: 3, joker }), 0);
    g.dice = [[1, 4, 5], [2, 4, 6]];
    jeu.act(g, 0, { t: "bid", q, f: 4 });
    assert.equal(jeu.act(g, 1, { t: "liar" }, 1000), true);
    assert.equal(g.rev.lied, lied); assert.equal(g.rev.loser, lied ? 0 : 1);
    assert.deepEqual(g.left, lied ? [2, 3] : [3, 2]);
    assert.equal(jeu.act(g, 0, { t: "next" }, 1001), false, "le comptage n'est pas fini");
    assert.equal(jeu.act(g, 0, { t: "next" }, 9000), true);
    assert.equal(g.turn, g.left[0] === 2 ? 0 : 1, "le perdant relance");
  }
});

test("pile-poil : un dé regagné si le compte est exact, un dé perdu sinon", () => {
  const table = left => { const g = jeu.start(2, O, 0); g.left = left; g.dice = [[1, 4, 5], [4, 6]].map((d, i) => d.slice(0, left[i])); return g; };
  for (const [q, after] of [[3, 3], [2, 1], [4, 1]]) {
    const g = table([3, 2]); jeu.act(g, 0, { t: "bid", q, f: 4 });
    assert.equal(jeu.act(g, 0, { t: "pile" }), false, "pas son tour");
    assert.equal(jeu.act(g, 1, { t: "pile" }, 0), true);
    assert.equal(g.rev.exact, q === 3); assert.deepEqual(g.left, [3, after]);
    assert.equal(jeu.act(g, 0, { t: "next" }, 9000), true); assert.equal(g.turn, 1); assert.equal(g.dice[1].length, after);
  }
  const full = table([3, 3]); assert.equal(jeu.act(full, 0, { t: "pile" }), false, "aucune annonce");
  jeu.act(full, 0, { t: "bid", q: 3, f: 4 }); assert.equal(jeu.act(full, 1, { t: "pile" }), false, "aucun dé perdu");
  const last = table([3, 1]); jeu.act(last, 0, { t: "bid", q: 1, f: 4 }); jeu.act(last, 1, { t: "pile" }, 0);
  assert.equal(last.rev.dead, true); jeu.act(last, 1, { t: "next" }, 9000); assert.equal(last.phase, "end"); assert.deepEqual(jeu.view(last, 0).rank, [0, 1]);
});

test("secret : aucun dé adverse avant la révélation", () => {
  const g = jeu.start(3, O, 0), v = jeu.view(g, 1);
  assert.deepEqual(v.mine, g.dice[1]); assert.equal("dice" in v, false);
  assert.deepEqual(jeu.view(g, -1).mine, []);
});

test("départ : la manche repart sans l'absent, le dernier gagne", () => {
  const g = jeu.start(3, O, 1);
  jeu.act(g, 1, { t: "bid", q: 2, f: 2 });
  jeu.drop(g, 2);
  assert.deepEqual(g.left, [3, 3, 0]); assert.equal(g.turn, 0); assert.equal(g.bid, null);
  jeu.drop(g, 0);
  assert.equal(g.phase, "end"); assert.deepEqual(jeu.view(g, 1).rank, [1, 0, 2]);
});

test("500 parties au hasard se terminent toujours", () => {
  for (let k = 0; k < 500; k++) {
    const n = 2 + k % 5, g = jeu.start(n, jeu.options({ n: 3 + k % 3, joker: k % 2 }));
    let now = 0, steps = 0;
    while (g.phase !== "end") {
      assert.ok(++steps < 5000); now += 10000;
      if (g.phase === "show") { assert.ok(jeu.act(g, 0, { t: "next" }, now)); continue; }
      const sum = g.left.reduce((a, b) => a + b), b = g.bid;
      assert.ok(g.left[g.turn] > 0); assert.deepEqual(g.dice.map(d => d.length), g.left);
      if (b && g.left[g.turn] < g.opts.n && Math.random() < .15) assert.ok(jeu.act(g, g.turn, { t: "pile" }, now));
      else if (b && (Math.random() < .3 || (b.q === sum && b.f === 6))) assert.ok(jeu.act(g, g.turn, { t: "liar" }, now));
      else assert.ok(jeu.act(g, g.turn, { t: "bid", ...(!b ? { q: 1, f: 2 } : b.f < 6 ? { q: b.q, f: b.f + 1 } : { q: b.q + 1, f: 2 }) }, now));
    }
    assert.equal(g.left.filter(Boolean).length, 1); assert.equal(new Set(jeu.view(g, 0).rank).size, n);
  }
});
