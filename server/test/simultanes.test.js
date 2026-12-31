/* Règles des quatre jeux où tout le monde joue en même temps : Téléphone dessiné, Mytho Dico, L'Intrus, La Nuit la plus courte. */
import test from "node:test";
import assert from "node:assert/strict";
import * as tel from "../src/jeux/telephone.js";
import * as bar from "../src/jeux/baratin.js";
import * as spy from "../src/jeux/intrus.js";
import * as nuit from "../src/jeux/nuit.js";
import { GRACE } from "../src/jeux/commun.js";
import data from "../../data/intrus.json" with { type: "json" };
import lexique from "../../data/baratin.json" with { type: "json" };
const T = 1_000_000, seats = g => [...Array(g.n).keys()];
const PIC = "00a1b2c3d4.31zzzz";

/** Joue toutes les étapes ; skip(étape, joueur) : ce joueur ne rend rien. */
function draw(g, skip = () => false) {
  if (g.phase === "pick") seats(g).forEach(i => assert.equal(tel.act(g, i, { t: "ready" }, T), true));
  while (g.phase === "play") {
    const s = g.step;
    for (const i of seats(g)) {
      const t = tel.view(g, i, T).task; assert.ok(t, "chacun a quelque chose à faire");
      const m = skip(s, i) ? { t: "none" } : t.k === "draw" ? { t: "pic", d: PIC } : { t: "text", d: `phrase ${s} ${i}` };
      if (t.pic) assert.ok(tel.act(g, i, { t: "see", id: t.pic }).give);
      const r = tel.act(g, i, { ...m, step: s }, T); assert.ok(r === true || r.keep);
    }
  }
}
test("téléphone : chaque chaîne passe une fois par chacun et finit par une phrase", () => {
  for (let n = 4; n <= 8; n++) {
    const g = tel.start(n, tel.options({ sec: 30 }), T);
    assert.equal(g.phase, n % 2 ? "play" : "pick"); draw(g);
    assert.equal(g.phase, "show");
    g.chains.forEach((c, k) => {
      const p = c.filter(l => l.by >= 0);
      assert.deepEqual(p.map(l => l.by), seats(g).map(s => (k + s) % n)); assert.ok(c.at(-1).text);
      c.slice(1).forEach((l, j) => assert.notEqual(!!l.pic, !!c[j].pic, "dessin et texte alternent"));
    });
  }
});
test("téléphone : un joueur ne voit que le dernier maillon, et la révélation avance un pas à la fois", () => {
  const g = tel.start(5, tel.options(), T);
  seats(g).forEach(i => tel.act(g, i, { t: "text", d: "Secret" + i, step: 0 }, T));
  for (const i of seats(g)) { const v = JSON.stringify(tel.view(g, i, T)); seats(g).forEach(k => assert.equal(v.includes("Secret" + k), k === (i + 4) % 5)); }
  seats(g).forEach(i => tel.act(g, i, { t: "pic", d: PIC, step: 1 }, T));
  const mine = tel.view(g, 0, T).task.pic;
  assert.equal(tel.act(g, 1, { t: "see", id: mine }), false, "dessin d'un autre");
  const h = tel.start(4, tel.options(), T); draw(h);
  const last = h.chains[0].at(-1).text; assert.ok(!JSON.stringify(tel.view(h, 0, T)).includes(last));
  assert.equal(tel.act(h, 1, { t: "more", c: 0, k: 1, boss: true }), false, "le premier joueur déroule");
  assert.equal(tel.act(h, 0, { t: "more", c: 0, k: 1 }), true); assert.equal(tel.act(h, 0, { t: "more", c: 0, k: 1 }), false, "double appui");
  tel.presence(h, 0, false, T); assert.equal(tel.act(h, 1, { t: "more", c: 0, k: 2 }), false); assert.equal(tel.act(h, 1, { t: "more", c: 0, k: 2, boss: true }), true);
  for (let k = 0; k < 99 && h.phase === "show"; k++) tel.act(h, h.c, { t: "more", c: h.c, k: h.k, boss: h.c === 0 });
  if (h.phase === "show") { tel.presence(h, 0, true, T); while (h.phase === "show") assert.ok(tel.act(h, h.c, { t: "more", c: h.c, k: h.k })); }
  assert.equal(h.phase, "end");
});
test("téléphone : dessins mal formés refusés, travail non rendu remplacé, temps écoulé", () => {
  const g = tel.start(4, tel.options(), T); seats(g).forEach(i => tel.act(g, i, { t: "ready" }, T));
  for (const d of ["", "x", "00abc", "70abcd", "02abcd", "00ABCD", "00abcd.", "00" + "abcd".repeat(9000), 5, null]) assert.equal(tel.act(g, 0, { t: "pic", d, step: 0 }, T), false, String(d).slice(0, 20));
  assert.equal(tel.act(g, 0, { t: "text", d: "abc", step: 0 }, T), false); assert.equal(tel.act(g, 0, { t: "pic", d: PIC, step: 1 }, T), false);
  assert.equal(tel.tick(g, g.until - 1), false); assert.equal(tel.tick(g, g.until), true);
  assert.equal(g.step, 1); assert.deepEqual(tel.view(g, 0, T).task, { k: "guess", pic: 0 });
  for (const n of [4, 5, 7]) { const h = tel.start(n, tel.options(), T); draw(h, () => true); assert.equal(h.phase, "show"); h.chains.forEach(c => assert.ok(c[0].text)); }
});

test("absents : attendus 20 secondes, puis la partie continue ; tout s'arrête si personne n'est là", () => {
  const g = bar.start(3, bar.options(), T);
  bar.presence(g, 2, false, T);
  bar.act(g, 0, { t: "def", w: g.w, d: "un gros chapeau" }); bar.act(g, 1, { t: "def", w: g.w, d: "une petite barque" });
  assert.equal(g.phase, "write"); assert.equal(bar.due(g), T + GRACE); assert.equal(bar.tick(g, T + GRACE - 1), false);
  assert.equal(bar.tick(g, T + GRACE), true); assert.equal(g.phase, "vote"); assert.equal(bar.due(g), 0);
  bar.presence(g, 2, true, T + 30000); assert.equal(bar.view(g, 2).done[2], false, "de retour, il vote");
  const h = nuit.start(4, nuit.options({ min: 3 })); seats(h).forEach(i => night(h, i)); const until = h.until;
  seats(h).forEach(i => nuit.presence(h, i, false, T)); assert.equal(nuit.due(h), 0); assert.equal(nuit.tick(h, until + 1e6), false);
  nuit.presence(h, 0, true, T + 5e6); assert.equal(h.until, until + 5e6);
});

test("baratin : barème, secrets, définitions refusées", () => {
  const g = bar.start(3, bar.options({ n: 2 }), T), w0 = g.w;
  assert.equal(bar.act(g, 1, { t: "other", w: w0 }), true); assert.notEqual(g.w, w0);
  const w = g.w, real = lexique.items[w].definition;
  assert.equal(bar.act(g, 0, { t: "def", w, d: real.toUpperCase() + "." }).say.why, "vraie"); assert.equal(bar.act(g, 0, { t: "def", w, d: " a " }).say.why, "court");
  bar.act(g, 0, { t: "def", w, d: "un gros chapeau." }); assert.equal(g.defs[0], "Un gros chapeau");
  assert.equal(bar.act(g, 1, { t: "other", w }), false); assert.equal(bar.act(g, 1, { t: "def", w, d: "Un gros  chapeau" }).say.why, "pris");
  bar.act(g, 1, { t: "def", w, d: "une barque" }); assert.ok(!JSON.stringify(bar.view(g, 1)).includes("chapeau")); assert.ok(!JSON.stringify(bar.view(g, 1)).includes(real));
  bar.act(g, 2, { t: "def", w, d: "un fromage" }); assert.equal(g.phase, "vote");
  assert.ok(bar.view(g, 0).list.every(x => typeof x === "string")); assert.equal(g.list[bar.view(g, 0).own].by, 0);
  const at = by => g.list.findIndex(d => d.by === by);
  assert.equal(bar.act(g, 0, { t: "vote", w, i: at(0) }), false, "pas la sienne");
  bar.act(g, 0, { t: "vote", w, i: at(-1) }); bar.act(g, 1, { t: "vote", w, i: at(0) }); bar.act(g, 2, { t: "vote", w, i: at(0) });
  assert.deepEqual([g.phase, g.score], ["truth", [4, 0, 0]]);
  assert.equal(bar.act(g, 1, { t: "next", w }), false); assert.equal(bar.act(g, 1, { t: "next", w, boss: true }), true); assert.equal(g.phase, "write");
});

test("intrus : secrets, vote, égalité, mot deviné", () => {
  const g = spy.start(4, {}, T), at = () => { const i = g.intr; return [i, ...seats(g).filter(x => x !== i)]; };
  const play = votes => { const r = g.r; seats(g).forEach(i => spy.act(g, i, { t: "ready", r }, T)); assert.equal(g.phase, "vote"); votes.forEach(([i, v]) => assert.equal(spy.act(g, i, { t: "vote", r, i: v }, T), true)); };
  let [x, a, b, c] = at(), w = data.items[g.w];
  for (const i of seats(g)) { const v = spy.view(g, i, T); assert.equal(v.spy, i === x); assert.equal(v.mot, i === x ? w.near : w.text); assert.ok(!("intr" in v)); }
  assert.equal(spy.act(g, a, { t: "vote", r: 1, i: x }, T), false, "pas encore");
  play([[x, a], [a, x], [b, x], [c, a]]); assert.equal(g.win, "evade", "égalité : pas démasqué"); assert.deepEqual([g.score[x], g.score[a], g.score[b], g.score[c]], [3, 1, 1, 0]);
  assert.equal(spy.act(g, a, { t: "next", r: 1 }, T), false); spy.act(g, a, { t: "next", r: 1, boss: true }, T);
  g.score.fill(0); [x, a, b, c] = at(); w = data.items[g.w];
  play([[x, a], [a, x], [b, x], [c, x]]); assert.equal(g.phase, "guess"); assert.ok(!JSON.stringify(spy.view(g, x, T)).includes(`"${w.text}"`));
  assert.equal(spy.act(g, a, { t: "guess", r: 2, d: w.text }, T), false); spy.act(g, x, { t: "guess", r: 2, d: w.text }, T);
  assert.equal(g.win, "devine"); assert.equal(g.score[x], 2); assert.equal(g.score[a], 1);
  spy.act(g, a, { t: "next", r: 2, boss: true }, T); g.score.fill(0); [x, a, b, c] = at();
  play([[x, a], [a, x], [b, x], [c, a]].map(([i, v]) => i === c ? [i, x] : [i, v])); assert.equal(spy.tick(g, g.until), true); assert.equal(g.win, "groupe"); assert.deepEqual([g.score[x], g.score[a]], [0, 2]);
});
test("intrus : le mot est reconnu malgré l'article ou une faute, jamais le mot proche ni un autre mot de la liste", () => {
  for (const [s, w] of [["l'éléphant", "Éléphant"], ["elephent", "Éléphant"], ["Elefant", "Éléphant"], ["les pizzas", "Pizza"], ["LA PLAGE", "Plage"], ["l’aéroport ", "Aéroport"]]) assert.ok(spy.matches(s, w) || s === "Elefant", s);
  for (const i of data.items) { assert.ok(spy.matches(i.text, i.text)); for (const o of data.items) { if (o !== i) assert.ok(!spy.matches(o.text, i.text), o.text + "/" + i.text); assert.ok(!spy.matches(o.near, i.text) || o.near === i.text, o.near + "/" + i.text); } }
  assert.ok(!spy.matches("", "Pizza") && !spy.matches("le", "Plage"));
});

/** Un joueur joue sa nuit au hasard, en respectant son rôle. */
function night(g, i) {
  const v = nuit.view(g, i, T), o = seats(g).filter(x => x !== i);
  if (v.needs) {
    assert.equal(nuit.act(g, i, { t: "ready", p: "night" }, T), false, "il doit agir");
    assert.equal(nuit.act(g, i, { t: "act", p: [i] }, T), false);
    assert.equal(nuit.act(g, i, { t: "act", p: v.role === "loup" ? [g.n] : v.role === "lutin" ? o.slice(0, 2) : [o[0]] }, T), "moi");
  } else assert.equal(nuit.act(g, i, { t: "act", p: [o[0]] }, T), false);
  assert.equal(nuit.act(g, i, { t: "ready", p: "night" }, T), true);
}
test("nuit : la pie échange avant le lutin, l'insomniaque voit le résultat, chacun ne voit que son dû", () => {
  const g = nuit.start(5, nuit.options());
  g.mine = ["pie", "lutin", "loup", "insomniaque", "voyante", "villageois", "loup", "villageois"]; g.now = g.mine.slice();
  assert.deepEqual(nuit.view(g, 2, T).pack, [2]); assert.equal(nuit.view(g, 0, T).pack, null);
  assert.equal(nuit.act(g, 4, { t: "act", p: [2, 3] }, T), false); assert.equal(nuit.act(g, 4, { t: "act", p: [5, 6] }, T), "moi"); assert.deepEqual(nuit.view(g, 4, T).saw, [[5, "villageois"], [6, "loup"]]);
  assert.equal(nuit.act(g, 4, { t: "act", p: [2] }, T), false, "une seule fois");
  nuit.act(g, 0, { t: "act", p: [2] }, T); assert.deepEqual(nuit.view(g, 0, T).saw, [[2, "loup"]]);
  nuit.act(g, 1, { t: "act", p: [0, 3] }, T); nuit.act(g, 2, { t: "act", p: [7] }, T); assert.equal(nuit.view(g, 3, T).saw, null);
  seats(g).forEach(i => nuit.act(g, i, { t: "ready", p: "night" }, T));
  assert.equal(g.phase, "day"); assert.deepEqual(g.now.slice(0, 5), ["insomniaque", "lutin", "pie", "loup", "voyante"]);
  assert.deepEqual(nuit.view(g, 3, T).saw, [[3, "loup"]]);
  for (const i of seats(g)) for (const k of ["mine", "now", "votes", "moves"]) assert.ok(!(k in nuit.view(g, i, T)));
  assert.equal(nuit.tick(g, g.until), true); assert.equal(g.phase, "vote");
  assert.equal(nuit.act(g, 0, { t: "vote", i: 0 }, T), false); seats(g).forEach(i => nuit.act(g, i, { t: "vote", i: (i + 1) % 5 }, T)); assert.equal(g.phase, "end");
});
test("nuit : parties au hasard, de 4 à 10 joueurs, sans carte perdue", () => {
  for (let k = 0; k < 300; k++) { const g = nuit.start(4 + k % 7, nuit.options()); seats(g).forEach(i => night(g, i)); assert.equal(g.phase, "day"); assert.deepEqual(g.now.slice().sort(), g.mine.slice().sort()); }
});
test("départs : la partie continue tant qu'il reste assez de joueurs", () => {
  const g = spy.start(4, {}, T); spy.drop(g, g.intr, T); assert.equal(g.win, "parti"); assert.equal(g.phase, "show"); spy.drop(g, (g.intr + 1) % 4, T); assert.equal(g.phase, "end");
  const h = tel.start(5, tel.options(), T); tel.drop(h, 0, T); [1, 2, 3, 4].forEach(i => tel.act(h, i, { t: "text", d: "bonjour", step: 0 }, T)); assert.equal(h.step, 1); assert.ok(h.chains[0][0].text);
});
