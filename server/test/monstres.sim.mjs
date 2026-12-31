/* Combats simulés : durée des manches et façon dont elles finissent. Usage : node test/monstres.sim.mjs [parties] */
import * as jeu from "../src/jeux/monstres.js";
const N = +process.argv[2] || 300, R = Math.random;
/* wait : secondes de réflexion entre deux gestes ; guard : part des coups vus venir ; miss : erreur de visée */
for (const [nom, wait, guard, miss] of [["débutants", 1.5, .1, .5], ["habitués", .9, .3, .25], ["experts", .55, .5, .1]]) for (const level of [0, 1]) {
  const d = [], how = {}, side = [0, 0], S = {}; let left = 0, dmg = {};
  for (let k = 0; k < N; k++) {
    let now = 1e6; const g = jeu.start(3, jeu.options({ level, wins: 1 }));
    jeu.act(g, 1, { t: "team", names: ["a", "b"], side: 0 }, now); jeu.act(g, 2, { t: "team", names: ["c", "d"], side: 1 }, now); for (const i of [1, 2]) jeu.act(g, i, { t: "ready", r: 0 }, now);
    const next = [0, 0].map(() => g.t0 + R() * 1000), plan = [0, 0]; let seen = 0;
    while (g.phase === "duel") {
      now += 80; jeu.tick(g, now);
      for (const e of g.ev) if (e.s > seen) { seen = e.s; if (e.k === "coup") dmg[e.how] = (dmg[e.how] || 0) + e.n; }
      for (const t of [0, 1]) {
        if (g.phase !== "duel" || now < next[t]) continue;
        const m = g.m[t], o = g.m[1 - t], sg = g.side[t] ? -1 : 1, A = x => jeu.act(g, t + 1, { r: 0, ...x }, now), go = (x, y) => { const a = Math.atan2(y - m.y, x - m.x) + (R() - .5) * miss * 1.6; A({ t: "go", x: Math.cos(a) * sg, y: Math.sin(a) * sg }); };
        next[t] = now + wait * 1000 * (.5 + R());
        if (m.down) { A({ t: "up" }); next[t] = now + 90 + wait * 90; continue; }
        const h = g.heli.find(h => h.t === t && now >= h.at); if (h && R() < .6) A({ t: "swat", id: h.id });
        const dist = Math.hypot(o.x - m.x, o.y - m.y);
        if (m.charge) { A({ t: "beam" }); next[t] = now + 200; continue; }
        if (m.beam) { go(o.x, o.y); continue; }
        if (m.rage >= 100 && dist < 8) { go(o.x, o.y); m.a = Math.atan2(o.y - m.y, o.x - m.x) + (R() - .5) * miss; A({ t: "charge", on: true }); next[t] = now + 1050 + R() * 400; continue; }
        const danger = o.charge || o.beam || g.prj.some(p => p.t !== t) || (dist < 2.2 && R() < .5); if (danger && R() < guard) { R() < .3 ? A({ t: "jump" }) : A({ t: "guard", on: true }); continue; } A({ t: "guard", on: false });
        if (m.carry) { go(o.x, o.y); if (dist < 8 && R() < .7) { m.a = Math.atan2(o.y - m.y, o.x - m.x) + (R() - .5) * miss * 2; A({ t: "throw" }); } continue; }
        if (dist < 2.1) { go(o.x, o.y); const a = R() < .5 ? 0 : 1; A({ t: "hit", k: a }); if (R() < .35) A({ t: "hit", k: 1 - a }); continue; }
        const G = g.lots.map((v, i) => v > 1 ? [Math.hypot(jeu.lotX(i) - m.x, jeu.lotY(i) - m.y), i] : null).filter(Boolean).sort((a, b) => a[0] - b[0])[0];
        if (G && G[0] < 2.3 && R() < .7) { m.a = Math.atan2(jeu.lotY(G[1]) - m.y, jeu.lotX(G[1]) - m.x); A({ t: "grab" }); continue; }
        if (G && G[0] < 5 && R() < .5) go(jeu.lotX(G[1]), jeu.lotY(G[1])); else go(o.x, o.y); if (R() < .06) A({ t: "jump" });
      }
    }
    d.push((now - g.t0) / 1000); how[g.last.how] = (how[g.last.how] || 0) + 1; side[g.last.w]++; left += g.last.hp[g.last.w]; g.st.forEach(s => Object.entries(s).forEach(([k, v]) => { S[k] = (S[k] || 0) + v / 2 / N; }));
  }
  d.sort((a, b) => a - b);
  console.log(`${nom}, niveau ${level} : médiane ${d[N >> 1].toFixed(0)} s (${d[N * .1 | 0].toFixed(0)} à ${d[N * .9 | 0].toFixed(0)}) ; ${JSON.stringify(how)} ; côtés ${side} ; reste ${(left / N).toFixed(0)} ; dégâts ${Object.entries(dmg).map(([k, v]) => k + " " + (v / N).toFixed(0)).join(", ")} ; ${Object.entries(S).map(([k, v]) => k + " " + v.toFixed(1)).join(", ")}`);
}
