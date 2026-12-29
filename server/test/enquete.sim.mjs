/*
 * Équilibrage de L'Enquête : que savent les innocents à la fin, s'ils mettent tout en commun ? Usage : node test/enquete.sim.mjs [parties]
 * Le voleur garde ses trois indices pour lui. Les innocents fouillent au hasard. « écoute » : part des indices trouvés que le groupe retient vraiment.
 */
import * as jeu from "../src/jeux/enquete.js";
import { AFFAIRES } from "../src/jeux/enquete-affaires.js";
const N = +process.argv[2] || 2000, r = n => Math.random() * n | 0;
for (const n of [4, 5, 6, 7, 8]) for (const listen of [1, .6, .4]) {
  let sure = 0, two = 0, how = 0, hide = 0, hour = 0;
  for (let k = 0; k < N; k++) {
    const g = jeu.start(n, jeu.options(), 1e6), say = (i, m) => jeu.act(g, i, { p: g.phase, r: g.round, ...m }, 1e6), all = [...Array(n).keys()];
    all.forEach(i => say(i, { t: "ready" }));
    while (g.phase !== "accuse") {
      if (g.phase === "search") all.forEach(i => say(i, { t: "search", v: r(7) })); else jeu.tick(g, g.until);
    }
    const known = g.clues.filter(c => c.by >= 0 && c.by !== g.thief && Math.random() < listen), m = new Set(known.map(c => c.m)), t = g.signs[g.thief];
    const sig = [0, 1, 2].filter(a => AFFAIRES[g.aff].signes[a].d.some(d => m.has(`Le voleur ${d}.`)));
    let left = all.filter(i => sig.every(a => g.signs[i][a] === t[a]));
    if (known.some(c => c.k === "heure")) { hour++; left = left.filter(i => g.plan[g.hour].filter(x => x === g.plan[g.hour][i]).length === 1); }   /* ceux qui ont été vus par quelqu'un sont innocentés */
    if (left.length === 1) sure++; else if (left.length === 2) two++;
    how += known.some(c => c.k === "methode"); hide += known.some(c => c.k === "cache");
  }
  const p = x => String(Math.round(100 * x / N)).padStart(3) + " %";
  console.log(`${n} joueurs, écoute ${String(listen * 100).padStart(3)} % | voleur certain ${p(sure)}, entre deux suspects ${p(two)} | heure ${p(hour)}, méthode ${p(how)}, cachette ${p(hide)}`);
}
