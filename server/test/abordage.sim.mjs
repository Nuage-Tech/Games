/* Batailles simulées : durée des manches et façon dont elles finissent. Usage : node test/abordage.sim.mjs [parties] */
import * as jeu from "../src/jeux/abordage.js";
const N = +process.argv[2] || 300, { Mer } = globalThis, r = (a, b) => a + Math.random() * (b - a);
/* load : secondes pour charger ; err : erreur de distance ; react : secondes avant de boucher ; pump : coups de pompe par seconde ; tap : marins renvoyés par seconde */
for (const [nom, load, err, react, pump, tap] of [["débutants", 7, 45, 3.5, .5, 1.3], ["habitués", 4.5, 28, 2.2, 1, 2], ["experts", 3, 16, 1.4, 1.6, 3]]) for (const level of [0, 1]) {
  const d = [], how = {}; let shots = 0, hits = 0, fights = 0, crates = 0, first = 0;
  for (let k = 0; k < N; k++) {
    let now = 1e6; const g = jeu.start(3, jeu.options({ level, wins: 1 }));
    [1, 2].forEach(i => jeu.act(g, i, { t: "team", names: ["a" + i, "b" + i], ship: i - 1 }, now)); [1, 2].forEach(i => jeu.act(g, i, { t: "ready", r: 0 }, now));
    const next = [[r(3, load), r(3, load)], [r(3, load), r(3, load)]].map(l => l.map(x => x * 1000)), seen = new Map(), bias = [r(-.4, .4), r(-.4, .4)];
    while (g.phase === "mer") {
      now += 100; jeu.tick(g, now); if (g.phase !== "mer") break; const c = g.clock; if (c < 0) continue;
      for (const t of [0, 1]) {
        const i = t + 1, a = m => jeu.act(g, i, { r: 0, ...m }, now), s = g.s[t], o = g.s[1 - t];
        if (g.fight) { if (Math.random() < tap / 10) { const m = g.fight.men.find(m => m.on === t && c >= m.at); if (m) a({ t: "jette", id: m.id }); } continue; }
        /* barre : viser une caisse proche, sinon présenter le flanc */
        if (Math.random() < .3) { const q = g.crates[0], to = q ? Math.atan2(q.y - s.y, q.x - s.x) : Math.atan2(o.y - s.y, o.x - s.x) + (Mer.tour(Math.atan2(o.y - s.y, o.x - s.x) - s.h) > 0 ? -1.35 : 1.35); bias[t] += r(-.1, .1); bias[t] *= .97; a({ t: "helm", a: Math.max(-1, Math.min(1, Mer.tour(to - s.h) * 1.5 + bias[t])) }); }
        for (const h of g.holes[t]) { if (!seen.has(h.id)) seen.set(h.id, c + react * r(.6, 1.5) * 1000 + g.holes[t].length * 500); if (h.h === null && c >= seen.get(h.id)) a({ t: "hold", id: h.id, on: true }); }
        const busy = g.holes[t].length; if (busy) next[t] = next[t].map(x => x + 45);
        if (g.water[t] > 8 && Math.random() < pump / 10 * (busy ? .4 : 1)) a({ t: "pump" });
        for (const e of [...g.fx[t]]) if (e.until - c < 12000 - react * 1500) a({ t: "clear", id: e.id });
        for (const q of [0, 1]) if (c >= next[t][q]) {
          const G = g.guns[t][q]; if (G.n < 3) { G.n = 3; G.m = 0; for (const m of [1, 2]) if (!G.m && g.stock[t][m] && Math.random() < .5) { g.stock[t][m]--; G.m = m; } }
          const v = Mer.vue(s, o, q); if (v && Math.abs(v.a) < .3 && v.d > 60 && v.d < 330 && Math.random() < .15) { a({ t: "fire", c: q, e: Math.max(0, Math.min(1, (v.d + r(-err, err) - 60) / 260)) }); next[t][q] = c + load * r(.8, 1.4) * 1000; }
        }
      }
      if (g.ev.some(e => e.k === "abordage" && !seen.has("f" + e.s) && seen.set("f" + e.s, 1))) fights++;
    }
    d.push(g.clock / 1000); how[g.last.how] = (how[g.last.how] || 0) + 1; first += g.last.w === 0; g.st.forEach(s => { shots += s.tirs; hits += s.touches; crates += s.caisses; });
  }
  d.sort((a, b) => a - b); const f = x => (x / N).toFixed(1);
  console.log(`${nom}, ${level ? "capitaines" : "moussaillons"} : médiane ${d[N >> 1].toFixed(0)} s (${d[N * .1 | 0].toFixed(0)} à ${d[N * .9 | 0].toFixed(0)}) ; coulé avant la tempête ${Math.round((how.coule || 0) / N * 100)} % ; par manche ${f(shots)} tirs, ${f(hits)} au but, ${f(fights)} abordages, ${f(crates)} caisses ; navire du bas gagnant ${Math.round(first / N * 100)} %`);
}
