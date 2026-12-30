/*
 * Équilibrage des Mousses de l'espace : des équipages simulés jouent des parties entières.
 * Usage : node test/mousses.sim.mjs [parties] [attention, de 0 à 1 : part des gestes réfléchis]
 * Chaque vaisseau joue seul, sans plan commun : de vrais joueurs qui se parlent font mieux.
 */
import * as jeu from "../src/jeux/mousses.js";
const N = +process.argv[2] || 200, care = +(process.argv[3] ?? 1), sum = a => a[0] + a[1] + a[2], any = a => a[Math.random() * a.length | 0];

function turn(g, i) {
  const s = g.ships[i], P = g.planets, job = g.jobs[i], q = jeu.rule(g).quota, send = m => jeu.act(g, i, { p: "day", d: g.day, k: s.k, ...m }, 0);
  for (let x = 0; x < 40 && g.phase === "day"; x++) {
    if (s.gifts.includes("cafe")) send({ t: "gift", g: "cafe" });
    const dying = P.map((p, c) => c).filter(c => P[c].food && !P[c].calm && P[c].food <= jeu.appetite(g, P[c].m)).sort((a, b) => sum(P[b].m) - sum(P[a].m));
    if (dying.length && s.gifts.includes("bulle")) { send({ t: "gift", g: "bulle", to: dying[0] }); continue; }
    if (dying.length && s.gifts.includes("gateau")) { send({ t: "gift", g: "gateau", to: dying[0] }); continue; }
    if (s.e < 1 && !s.free) break;
    if (Math.random() > care) { const l = [() => send({ t: "go", to: any(jeu.near(g, s.at)) }), () => send({ t: "grab", s: Math.random() * 3 | 0 }), () => send({ t: "feed" })]; any(l)(); continue; }
    const d = jeu.dist(g, s.at), load = sum(s.hold), room = jeu.cap(g, i) - load, here = P[s.at], cost = c => Math.max(0, d[c] - s.free), others = g.ships.filter((o, k) => k !== i && !g.gone[k]);
    if (here && room && s.e && sum(here.m) && s.gifts.includes("filet") && sum(here.m) >= 3) { send({ t: "gift", g: "filet" }); continue; }
    if (load && s.at !== jeu.HOME && s.gifts.includes("ver") && !room) { send({ t: "gift", g: "ver", to: jeu.HOME }); continue; }
    if (dying.includes(s.at) && s.e && job === "berceur" && send({ t: "sing" })) continue;
    if (dying.includes(s.at) && s.e && here.food + (job === "cuisinier" ? 6 : 2) > jeu.appetite(g, here.m) && send({ t: "feed" })) continue;
    if (here && s.e && room) { const k = [0, 1, 2].filter(x => here.m[x]).sort((a, b) => Math.min(2, here.m[b]) * (b === 2 ? .5 : 1) - Math.min(2, here.m[a]) * (a === 2 ? .5 : 1) || (q - g.home[b]) - (q - g.home[a]))[0]; if (k !== undefined && send({ t: "grab", s: k })) continue; }
    if (load && job === "facteur" && s.e && d[jeu.HOME] > 1 && send({ t: "mail" })) continue;
    if (load && (!room || load >= Math.min(3, jeu.cap(g, i))) && cost(jeu.HOME) <= s.e && send({ t: "go", to: jeu.HOME })) continue;
    /* où aller : beaucoup de Mousses, peu de parts, près d'ici, et personne d'autre déjà sur place */
    const best = P.map((p, c) => c).filter(c => c !== s.at && sum(P[c].m)).map(c => [(sum(P[c].m) + (dying.includes(c) ? 5 : 0) + 10 / P[c].food) / (1.5 + cost(c)) - (others.some(o => o.at === c) ? 1.5 : 0), c]).sort((a, b) => b[0] - a[0])[0];
    if (room && best) { const to = best[1]; if (cost(to) <= s.e) { if (send({ t: "go", to })) continue; } const step = jeu.near(g, s.at).filter(c => jeu.dist(g, c)[to] < d[to]); if (step.length && send({ t: "go", to: step[0] })) continue; }
    if (load) { const step = jeu.near(g, s.at).find(c => jeu.dist(g, c)[jeu.HOME] < d[jeu.HOME]); if (step !== undefined && send({ t: "go", to: step })) continue; }
    break;
  }
}
export function game(n, level) {
  const g = jeu.start(n, jeu.options({ level }), 0), jobs = jeu.JOBS.slice().sort(() => Math.random() - .5);
  for (let i = 0; i < n; i++) { jeu.act(g, i, { t: "job", j: jobs[i], p: "brief", d: 0 }, 0); jeu.act(g, i, { t: "ready", p: "brief", d: 0 }, 0); }
  while (g.phase !== "end") {
    if (g.phase === "day") { const o = [...Array(n).keys()].sort(() => Math.random() - .5); for (const i of o) turn(g, i); }
    const { phase, day } = g; for (let i = 0; i < n && g.phase === phase; i++) jeu.act(g, i, { t: "ready", p: phase, d: day }, 0);
  }
  return g;
}
console.log("joueurs, niveau | gagnées (croqué, fermé) | jours si gagné | planètes perdues | ramenées par jour | victoires par métier");
for (const level of [0, 1, 2]) for (const n of [2, 3, 4, 5]) {
  const r = { gagne: 0, croque: 0, ferme: 0 }, by = {}; let days = 0, lost = 0, rate = 0;
  for (let x = 0; x < N; x++) { const g = game(n, level), w = g.result === "gagne"; r[g.result]++; if (w) days += g.day; lost += g.planets.filter(p => !p.food).length; rate += g.brought / g.day; g.jobs.forEach(j => { (by[j] ??= [0, 0])[0] += w; by[j][1]++; }); }
  const p = x => String(Math.round(100 * x / N)).padStart(3) + " %";
  console.log(`${n}, ${level} | ${p(r.gagne)} (${p(r.croque)}, ${p(r.ferme)}) | ${(days / (r.gagne || 1)).toFixed(1)} | ${(lost / N).toFixed(1)} | ${(rate / N).toFixed(1)} | ${jeu.JOBS.map(j => j.slice(0, 5) + " " + Math.round(100 * by[j][0] / by[j][1])).join(", ")}`);
}
