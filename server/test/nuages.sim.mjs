/*
 * Fait jouer des parties entières de La Guerre des nuages à des joueurs simulés, pour régler la durée et l'équilibre.
 * Chacun essaie des ordres au hasard, garde les meilleurs contre ce qu'il imagine des autres, et soutient parfois un voisin.
 * Usage : node test/nuages.sim.mjs [parties] [joueurs]
 */
import * as jeu from "../src/jeux/nuages.js";
import { isBolt, size } from "../src/jeux/nuages-carte.js";
const GAMES = +(process.argv[2] || 200), ONLY = +process.argv[3] || 0, rnd = n => Math.floor(Math.random() * n), pick = a => a[rnd(a.length)];

export function choices(g, c) {
  const l = [{ k: "h", to: c }]; jeu.near(g.n)[c].forEach(to => ["m", "s"].forEach(k => jeu.legal(g, c, k, to) && !(k === "m" && g.fleet[to] === g.fleet[c] && rnd(3)) && l.push({ k, to }))); return l;
}
const value = (r, i) => r.own.reduce((s, x, c) => s + (x === i ? (isBolt(c) ? 10 : 2) + (r.fleet[c] === i ? 4 : 0) : x >= 0 && isBolt(c) ? -1 : 0), 0);
const mine = (g, i) => g.fleet.flatMap((x, c) => x === i ? [c] : []);
export function think(g, i, tries = 30) {
  const adj = jeu.near(g.n), guess = Array.from({ length: 4 }, () => { const p = {}; g.fleet.forEach((x, c) => { if (x >= 0 && x !== i) p[c] = rnd(3) ? pick(choices(g, c)) : { k: "h", to: c }; }); return p; });
  let best = null, top = -1e9;
  for (let t = 0; t < tries; t++) {
    const p = {}; mine(g, i).forEach(c => { p[c] = pick(choices(g, c)); });
    const s = guess.reduce((a, o) => a + value(jeu.resolve(adj, g.fleet, g.own, { ...o, ...p }, g.storm), i), 0);
    if (s > top) { top = s; best = p; }
  }
  return best;
}
if (process.argv[1].endsWith("nuages.sim.mjs")) for (const n of ONLY ? [ONLY] : [3, 4, 5, 6]) {
  const s = { turns: 0, six: 0, share: 0, taken: 0, lost: 0, pirates: 0, best: 0, last: 0, stay: 0, moves: 0, seat: Array(n).fill(0) };
  for (let k = 0; k < GAMES; k++) {
    let T = 1e6; const g = jeu.start(n, jeu.options(), T);
    while (g.phase !== "end") {
      if (g.phase === "talk") for (let i = 0; i < n; i++) g.plan = { ...g.plan, ...think(g, i) };
      if (g.phase === "build") s.pirates += g.need.filter(x => x.pirate).length;
      if (g.phase === "reveal") { const m = g.rep.list.filter(f => f.k === "m"); s.moves += m.length; s.stay += m.filter(f => !f.ok).length; }
      T = jeu.due(g); jeu.tick(g, T);
      const c = g.own.length; if (c !== size(n) || g.fleet.some((x, j) => x >= 0 && g.own[j] !== x)) throw new Error("état incohérent");
    }
    const b = g.curve.at(-1).slice().sort((x, y) => y - x);
    s.turns += g.turn; s.six += g.result === "eclairs"; s.share += g.winners.length > 1; s.best += b[0]; s.last += b.at(-1); g.winners.forEach(i => s.seat[g.seat[i]]++);
    g.stats.forEach(x => { s.taken += x.taken; s.lost += x.lost; });
  }
  const m = x => (x / GAMES).toFixed(1), p = x => Math.round(x / GAMES * 100) + " %";
  console.log(`${n} joueurs : ${m(s.turns)} tours, six éclairs ${p(s.six)}, victoire partagée ${p(s.share)}, nuages pris ${m(s.taken)}, flottes perdues ${m(s.lost)}, pirates ${m(s.pirates)}, éclairs du premier ${m(s.best)} et du dernier ${m(s.last)}, avancées bloquées ${Math.round(s.stay / s.moves * 100)} %, par capitale ${s.seat.map(p).join(" ")}`);
}
