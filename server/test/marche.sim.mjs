/*
 * Équilibrage du Grand Marché. Usage : node test/marche.sim.mjs [parties]
 * Chaque joueur simulé vise ses objectifs sans grande finesse ; un quart joue au hasard. Mesure les prix, les fortunes et les objectifs réussis.
 */
import * as jeu from "../src/jeux/marche.js";
const N = +process.argv[2] || 2000, r = n => Math.random() * n | 0, zero = () => [0, 0, 0, 0, 0];
const say = (g, i, m) => jeu.act(g, i, { p: g.phase, d: g.day, ...m }, 1e6), sum = a => a.reduce((x, y) => x + y, 0);
/* ce que veut un joueur : + acheter, − vendre */
function wish(g, i) {
  const w = g.price.map(p => (6 - p) / 3);
  for (const k of g.chosen[i]) { const o = g.dealt[i][k], [x, y] = o.x;
    if (o.k === "own") w[x] += g.stock[i][x] < 4 ? 5 : 0; if (o.k === "duo") [x, y].forEach((z, k) => { w[z] += g.stock[i][z] < 3 - k ? 5 : 0; });
    if (o.k === "low") w[x] -= 4; if (o.k === "high" || o.k === "top") w[x] += 4;
    if (o.k === "all") g.stock[i].forEach((q, z) => { if (!q) w[z] += 5; else if (q === 1) w[z] = Math.max(0, w[z]); });
    if (o.k === "cash" && g.day > 3) w.forEach((_, z) => { w[z] -= 5; }); if (o.k === "full") w.forEach((_, z) => { w[z] += 2; }); }
  return w;
}
const kinds = {}, info = { deals: 0 };
for (const n of [3, 4, 5, 6, 8]) {
  let low = 0, high = 0, cells = 0, won = 0, tot = 0, best = 0, dumb = 0, dumbN = 0, bound = 0;
  for (let k = 0; k < N; k++) {
    const g = jeu.start(n, jeu.options(), 1e6), all = [...Array(n).keys()], silly = all.map(() => Math.random() < .25);
    all.forEach(i => say(g, i, { t: "goals", v: [[0, 1], [0, 2], [1, 2]][r(3)] }));
    while (g.phase !== "end") {
      if (g.phase === "trade") for (let t = 0; t < n * 4; t++) {   /* offres : un pour un, ou une marchandise au prix du jour */
        const i = r(n), j = (i + 1 + r(n - 1)) % n, w = wish(g, i), v = wish(g, j), q = zero(), x = r(5), y = r(5);
        q[x] = 1; if (y !== x && r(2)) q[y] = -1; const c = sum(q.map((a, z) => -a * g.price[z])), gain = u => sum(q.map((a, z) => a * u[z]));
        if (gain(w) > 0 && say(g, i, { t: "offer", to: j, q, c }) && -gain(v) > 0 && say(g, j, { t: "accept", id: g.offers.at(-1).id })) info.deals++;
      }
      if (g.phase === "order") all.forEach(i => {
        const w = wish(g, i), q = zero();
        for (let t = 0; t < 3; t++) { const z = silly[i] ? r(5) : w.map((a, z) => [Math.abs(a) + Math.random(), z]).sort((a, b) => b[0] - a[0])[Math.min(t, r(2))][1], s = silly[i] ? r(2) * 2 - 1 : Math.sign(w[z]); q[z] += s; if (!say(g, i, { t: "order", q })) q[z] -= s; }
      });
      if (g.phase === "open") { g.price.forEach(p => { cells++; low += p <= 3; high += p >= 9; bound += p === 1 || p === 12; }); }
      jeu.tick(g, g.until);
    }
    all.forEach(i => { tot += g.final[i].total; won += g.final[i].won; if (silly[i]) { dumb += g.wins.includes(i); dumbN++; } g.chosen[i].forEach((c, z) => { const a = kinds[g.dealt[i][c].k] ??= {}, b = a[n] ??= [0, 0]; b[0]++; b[1] += g.final[i].goals[z].ok; }); });
    best += Math.max(...g.final.map(f => f.total));
  }
  const p = x => Math.round(100 * x) + " %";
  console.log(`${n} joueurs | prix ≤ 3 ${p(low / cells)}, ≥ 9 ${p(high / cells)}, au bord ${p(bound / cells)} | fortune ${Math.round(tot / N / n)}, vainqueur ${Math.round(best / N)}, objectifs réussis ${(won / N / n).toFixed(2)} sur 2 | un joueur au hasard gagne ${p(dumb / dumbN)} (équitable ${p(1 / n)})`);
}
console.log("Réussite par objectif, à 3, 4, 5, 6 et 8 joueurs :");
for (const k in kinds) console.log(k.padEnd(5), [3, 4, 5, 6, 8].map(n => String(Math.round(100 * kinds[k][n][1] / kinds[k][n][0])).padStart(3) + " %").join("  "));
