/* Duels simulés : durée des manches et façon dont elles finissent. Usage : node test/sorciers.sim.mjs [parties] */
import * as jeu from "../src/jeux/sorciers.js";
const N = +process.argv[2] || 1000, r = (a, b) => a + Math.random() * (b - a);
/* pace : secondes entre deux sorts ; net : part de tracés nets ; guard : part de sorts parés */
for (const [nom, pace, net, guard] of [["débutants", 13, .4, .15], ["habitués", 9, .65, .35], ["experts", 6.5, .85, .5]]) for (const level of [0, 1]) {
  let time = 0, fall = 0, sudden = 0, hits = 0, back = 0; const d = [];
  for (let k = 0; k < N; k++) {
    let now = 1e6; const g = jeu.start(3, jeu.options({ level, wins: 1 }), now);
    jeu.act(g, 1, { t: "team", names: ["a", "b"], tower: 0 }, now); jeu.act(g, 2, { t: "team", names: ["c", "d"], tower: 1 }, now); for (const i of [1, 2]) jeu.act(g, i, { t: "ready", r: 0 }, now);
    const next = [0, 0].map(() => g.t0 + r(3, pace) * 1000), seen = new Map();
    while (g.phase === "duel") {
      now += 100; jeu.tick(g, now); if (g.phase !== "duel") break;
      if (g.star && Math.random() < .08) jeu.act(g, 0, { t: "star", k: Math.random() < .5 ? 0 : 1, r: 0 }, now);
      for (const f of [...g.fly]) if (f.sign >= 0) { if (!seen.has(f.id)) seen.set(f.id, Math.random() < guard ? now + r(1200, 3600) : 0); const at = seen.get(f.id); if (at && now >= at) { seen.set(f.id, 0); jeu.act(g, f.to + 1, { t: "shield", s: f.sign, r: 0 }, now); } }
      for (const t of [0, 1]) if (now >= next[t]) { const s = g.hp[t] < 15 && Math.random() < .25 ? 5 : Math.floor(Math.random() * 5); if (jeu.act(g, t + 1, { t: "cast", s, q: Math.random() < net ? 2 : 1, r: 0 }, now)) next[t] = now + r(.7, 1.3) * pace * 1000 + g.fx[t].length * 2500; else next[t] += 700; }
    }
    d.push((now - g.t0) / 1000); g.last.how === "chute" ? fall++ : g.last.how === "subite" ? sudden++ : time++; back += g.st[0].renvois + g.st[1].renvois;
  }
  d.sort((a, b) => a - b); const p = x => Math.round(x / N * 100) + " %";
  console.log(`${nom}, ${level ? "archimages" : "apprentis"} : médiane ${d[N >> 1].toFixed(0)} s ; tour détruite ${p(fall)}, au temps ${p(time)}, égalité ${p(sudden)} ; ${(back / N).toFixed(1)} renvois par manche`);
}
