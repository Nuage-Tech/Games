/* Équilibrage : des équipages simulés font des vols entiers. Usage : node test/equipage.sim.mjs [parties] [difficulté 0 à 2] */
import * as jeu from "../src/jeux/equipage.js";
const N = +process.argv[2] || 60, HARD = process.argv[3] ? [+process.argv[3]] : [0, 1, 2];
/* s : secondes entre l'arrivée d'une consigne et son exécution ; oubli : part des consignes perdues */
function vol(n, opts, s, oubli) {
  let now = 1e6; const g = jeu.start(n, opts, now), plan = new Map(), times = []; let t0 = 0;
  while (g.phase !== "end") {
    if (g.phase !== "fly") {
      if (t0) { times.push((now - t0) / 1000); t0 = 0; }
      now += 1000;
      for (let i = 0; i < n; i++) {
        jeu.act(g, i, { t: "ready", p: g.phase }, now);
        if (g.phase === "report") jeu.act(g, g.cap, { t: "perk", k: g.offers.includes("gaz") ? "gaz" : g.offers[0] }, now);
        /* on accuse au hasard, une fois sur deux personne */
        jeu.act(g, i, { t: "vote", p: g.phase, leg: g.leg, v: Math.random() < .5 ? -1 : (i + 1) % n }, now);
      }
      continue;
    }
    t0 ||= g.t0; now += 200; jeu.tick(g, now);
    if (g.phase !== "fly") continue;
    if (g.ev?.k === "orage" && now > g.ev.until - 6000) for (let i = 0; i < n; i++) if (g.ev && Math.random() < .3) jeu.act(g, i, { t: "hold", on: true, leg: g.leg }, now);
    for (const x of [...g.inc]) { x.fix ??= now + (x.k === "fuite" ? 7000 : 3500); if (now > x.fix) jeu.act(g, x.p, { t: "fix", id: x.id, leg: g.leg }, now); }
    g.orders?.forEach((o, i) => {
      if (!o) return;
      if (!plan.has(o.id)) plan.set(o.id, Math.random() < oubli || (i === g.sab && Math.random() < .3) || (o.p === g.sab && Math.random() < .2) || (o.trap && Math.random() < .5) ? Infinity : now + 1000 * s * (.5 + Math.random()));
      if (now > plan.get(o.id)) jeu.act(g, o.p, { t: "set", c: o.c, v: o.v, leg: g.leg }, now);
    });
    if (g.phase === "fly" && g.sab >= 0 && g.charge) jeu.act(g, g.sab, { t: "sab", k: ["panne", "fuite", "parasite"][Math.random() * 3 | 0], i: (g.sab + 1 + (Math.random() * (n - 1) | 0)) % n, leg: g.leg }, now);
  }
  return { ok: g.result === "arrivee", alt: g.alt, leg: g.leg + 1, times };
}
for (const hard of HARD) for (const n of [4, 6, 8]) for (const [nom, s, oubli] of [["moyen", 8.5, .1], ["bavard", 9.5, .16]]) {
  const row = [0, 2].map(sab => {
    const r = Array.from({ length: N }, () => vol(n, jeu.options({ legs: 5, sab, hard }), s, oubli)), t = r.flatMap(x => x.times);
    return `${sab ? "avec" : "sans"} saboteur ${String(Math.round(100 * r.filter(x => x.ok).length / N)).padStart(3)} % d'arrivées, altitude ${Math.round(r.reduce((a, x) => a + x.alt, 0) / N)}, étape ${Math.round(t.reduce((a, b) => a + b, 0) / t.length)} s`;
  });
  console.log(["tranquille", "normal    ", "corsé     "][hard], n, "joueurs", nom.padEnd(5), "|", row.join(" | "));
}
