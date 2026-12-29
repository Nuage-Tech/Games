/* Règles du Quiz éclair : temps, points, mises, sabotages, secrets, absents, et contrôle du fichier de questions. */
import test from "node:test";
import assert from "node:assert/strict";
import * as quiz from "../src/jeux/quizeclair.js";
import data from "../../data/quizeclair.json" with { type: "json" };
const T = 1_000_000, { FIRST, BET, ASK, SHOW, SLACK, BLUR, WAIT } = quiz, seats = g => [...Array(g.n).keys()];
const open = (n = 4, o = {}) => quiz.start(n, quiz.options(o), T);
const good = g => g.order.indexOf(0), bad = g => g.order.indexOf(1);
/** Tout le monde mise ; renvoie l'heure de départ de la question. */
function bets(g, now, v = () => 1) { seats(g).forEach(i => assert.equal(quiz.act(g, i, { t: "bet", n: g.no, v: v(i) }, now), true)); assert.equal(g.phase, "ask"); return now; }
const ans = (g, i, v, now) => quiz.act(g, i, { t: "ans", n: g.no, v }, now);
const next = (g, now) => { seats(g).forEach(i => quiz.act(g, i, { t: "next", n: g.no }, now)); };

test("questions : quatre réponses différentes, une source, vingt par thème, textes courts", () => {
  const seen = new Set();
  for (const q of data.items) {
    assert.ok(data.themes.some(t => t.key === q.theme), q.id); assert.equal(q.answers.length, 4, q.id);
    assert.equal(new Set(q.answers.map(a => a.toLowerCase())).size, 4, q.id); assert.ok(q.source.startsWith("https://"), q.id);
    assert.ok(q.question.length <= 90 && q.answers.every(a => a.length <= 28), q.id); assert.ok(!seen.has(q.question), q.id); seen.add(q.question);
  }
  data.themes.forEach(t => assert.equal(data.items.filter(q => q.theme === t.key).length, 20, t.key));
});
test("points : 100 tout de suite, 50 à la dernière seconde, double et erreur", () => {
  assert.deepEqual([0, ASK / 2, ASK, ASK + 400, -5].map(quiz.worth), [100, 75, 50, 50, 100]);
  const g = open(5), t = bets(g, T, i => i < 3 ? 2 : 1);
  ans(g, 0, good(g), t); ans(g, 1, bad(g), t + 10); ans(g, 3, good(g), t + ASK); assert.equal(ans(g, 3, bad(g), t + ASK), false, "une seule réponse"); ans(g, 4, bad(g), t);
  assert.equal(quiz.tick(g, t + ASK), false); assert.equal(quiz.tick(g, t + ASK + SLACK), true);
  assert.equal(g.phase, "show"); assert.deepEqual(g.score, [200, -50, -50, 50, 0], "sans réponse, le double est perdu aussi");
});
test("la dernière question compte double, puis la partie s'arrête", () => {
  const g = open(3, { n: 8 }); let now = T;
  for (let k = 0; k < 7; k++) { bets(g, now); quiz.tick(g, now += ASK + SLACK); quiz.tick(g, now += SHOW); assert.equal(g.no, k + 1); }
  assert.equal(quiz.view(g, 0, now).last, true); bets(g, now, i => i ? 2 : 1);
  ans(g, 0, good(g), now); ans(g, 1, good(g), now); ans(g, 2, bad(g), now);
  assert.deepEqual(g.score, [200, 400, -100]); next(g, now); assert.equal(g.phase, "end"); assert.equal(quiz.due(g), 0);
  assert.equal(quiz.view(g, 0, now).st[0].ok, 1);
});
test("sabotages : deux par partie, un par cible, jamais soi-même, réponses bloquées tant qu'elles sont brouillées", () => {
  const g = open(4), sab = (i, to, k = "flou") => quiz.act(g, i, { t: "sab", n: g.no, to, k }, T);
  assert.equal(sab(0, 0), false); assert.equal(sab(0, 9), false); assert.equal(sab(0, 1, "autre"), false); assert.equal(sab(0, null), false);
  assert.equal(sab(0, 1), true); assert.equal(sab(2, 1), false, "déjà visé"); assert.equal(sab(0, 3), true); assert.equal(sab(2, 1, "melange"), true); assert.equal(sab(3, 2), true); assert.equal(sab(3, null), true);
  assert.deepEqual(quiz.view(g, 0, T).taken, [1]); assert.deepEqual(quiz.view(g, 1, T).taken, [3], "la cible n'apprend rien"); assert.ok(!("hit" in quiz.view(g, 1, T)));
  let t = bets(g, T); assert.deepEqual(g.left, [1, 2, 1, 2], "annulé : pas décompté");
  assert.deepEqual(quiz.view(g, 3, t).hit, { by: 0, k: "flou" }); assert.equal(quiz.view(g, 0, t).hit, null);
  assert.equal(ans(g, 3, good(g), t + 1000), false); assert.equal(ans(g, 3, good(g), t + BLUR), true);
  assert.equal(ans(g, 1, good(g), t + 10), true);
  quiz.tick(g, t += ASK + SLACK); quiz.tick(g, t += SHOW); assert.equal(sab(0, 1), true); bets(g, t); quiz.tick(g, t += ASK + SLACK); quiz.tick(g, t += SHOW);
  assert.equal(sab(0, 1), false, "plus de sabotage");
});
test("secrets : ni question avant l'heure, ni bonne réponse, ni mises ou réponses des autres", () => {
  const g = open(4), q = () => data.items[g.list[g.no]];
  quiz.act(g, 1, { t: "bet", n: 0, v: 2 }, T); quiz.act(g, 1, { t: "sab", n: 0, to: 0, k: "flou" }, T);
  let v = JSON.stringify(quiz.view(g, 0, T)); assert.ok(!v.includes(q().question) && !v.includes(q().answers[0])); assert.equal(quiz.view(g, 0, T).bet, null); assert.deepEqual(quiz.view(g, 0, T).done, [false, true, false, false]);
  seats(g).forEach(i => quiz.act(g, i, { t: "bet", n: 0, v: 1 }, T)); ans(g, 1, good(g), T);
  const w = quiz.view(g, 0, T); for (const k of ["good", "ans", "gain", "bets", "hits", "order"]) assert.ok(!(k in w), k);
  assert.equal(w.mine, null); assert.deepEqual([...w.mix].sort(), [0, 1, 2, 3]); assert.equal(w.left, ASK);
});
test("absents : attendus cinq secondes, sans perdre de points ; pause si plus personne n'est là", () => {
  const g = open(3); quiz.act(g, 2, { t: "bet", n: 0, v: 2 }, T); quiz.presence(g, 2, false, T);
  quiz.act(g, 0, { t: "bet", n: 0, v: 1 }, T); quiz.act(g, 1, { t: "bet", n: 0, v: 1 }, T); assert.equal(g.phase, "ask", "il avait déjà misé");
  ans(g, 0, good(g), T); ans(g, 1, good(g), T); assert.equal(g.phase, "ask"); assert.equal(quiz.due(g), T + WAIT); assert.equal(quiz.tick(g, T + WAIT), true);
  assert.equal(g.phase, "show"); assert.equal(g.score[2], 0);
  [0, 1].forEach(i => quiz.presence(g, i, false, T + 6000)); assert.equal(quiz.due(g), 0); assert.equal(quiz.tick(g, T + 1e6), false); const u = g.until;
  quiz.presence(g, 0, true, T + 106000); assert.equal(g.until, u + 100000);
  assert.equal(quiz.act(g, 0, { t: "ans", n: 5, v: 0 }, T), false); assert.equal(quiz.act(g, 0, { t: "ans", n: g.no, v: 9 }, T), false);
  const h = open(3); quiz.drop(h, 0, T); assert.notEqual(h.phase, "end"); quiz.drop(h, 1, T); assert.equal(h.phase, "end");
});
test("tout avance seul : une partie sans aucun geste se termine", () => {
  const g = open(3, { n: 16 }); let now = T, k = 0;
  while (g.phase !== "end" && k++ < 99) { now = quiz.due(g); assert.equal(quiz.tick(g, now), true); }
  assert.equal(k, 48); assert.deepEqual(g.score, [0, 0, 0]); assert.equal(now - T, FIRST + 15 * BET + 16 * (ASK + SLACK + SHOW));
});
test("pioche : thèmes différents, aucune question revue avant d'avoir épuisé son thème", () => {
  let deck; const seen = new Set();
  for (let p = 0; p < 20; p++) {
    const g = quiz.start(3, quiz.options({ n: 12 }), T, deck); deck = g.deck;
    const th = g.list.map(q => data.items[q].theme); assert.equal(new Set(th).size, 12);
    if (p < 18) g.list.forEach(q => { assert.ok(!seen.has(q)); seen.add(q); });
  }
  for (let p = 0; p < 200; p++) { const g = open(3, { n: 16 }), th = g.list.map(q => data.items[q].theme); th.forEach((t, k) => assert.notEqual(t, th[k + 1])); assert.equal(new Set(g.list).size, 16); }
});
