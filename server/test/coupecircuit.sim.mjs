/*
 * Équilibrage de Coupe-circuit : parties entières jouées par des joueurs simulés.
 * Techniciens : ils annoncent la vérité et comparent les annonces à ce qui a été coupé. Saboteurs : ils mentent sur leurs câbles.
 * attention = part des techniciens qui raisonnent vraiment ; les autres suivent les annonces sans se méfier.
 * Usage : node test/coupecircuit.sim.mjs [parties] [attention de 0 à 1]
 */
import * as cc from "../src/jeux/coupecircuit.js";
const N = +process.argv[2] || 1500, CARE = +(process.argv[3] ?? .7), rnd = Math.random;
const best = (l, f) => { const v = l.map(f), m = Math.max(...v), c = l.filter((_, k) => v[k] >= m - 1e-9); return c[rnd() * c.length | 0]; };
const subsets = (n, a, b) => Array.from({ length: 1 << n }, (_, m) => m).filter(m => { const c = [...Array(n).keys()].filter(i => m >> i & 1).length; return c >= a && c <= b; });

/** Annonce d'un saboteur : il cache presque toujours le piège et attire parfois la pince. */
function lie(h, hand) {
  if (h[2]) return { live: Math.min(hand, h[1] + (rnd() < .6 ? 1 : 0)), trap: false };
  return rnd() < .6 ? { live: Math.max(0, h[1] - 1), trap: false } : rnd() < .5 ? { live: h[1], trap: false } : { live: h[1], trap: rnd() < .4 };
}
/** Poids de chaque groupe de saboteurs possible, vu par i : les autres auraient alors tous dit la vérité. */
function belief(g, i, sets) {
  const w = new Map(); let sum = 0;
  for (const m of sets) {
    if (m >> i & 1) continue;
    let p = 1;
    [...g.past, g.claim].forEach((cl, r) => {
      const cut = g.log.filter(x => x.r === r), liveAt = g.n - g.log.filter(x => x.r < r && x.v === 1).length, hand = 5 - r; let L = 0, T = 0, sab = 0;
      cl.forEach((c, k) => {
        if (m >> k & 1) { sab += hand; return; }
        if (!c) return;
        L += c.live; T += c.trap;
        const got = cut.filter(x => x.to === k), l = got.filter(x => x.v === 1).length, z = got.length - l;
        if (l > c.live || z > hand - c.live - c.trap) p *= .001;
      });
      if (L > liveAt || T > 1 || liveAt - L > sab) p *= .001; else p *= 1 / (1 + Math.abs(liveAt - L - sab * liveAt / (g.n * hand)) * .5);
      if (T === 0 && sab === 0) p *= .001;
    });
    w.set(m, p); sum += p;
  }
  const bad = Array(g.n).fill(0); w.forEach((p, m) => { for (let k = 0; k < g.n; k++) if (m >> k & 1) bad[k] += p / sum; });
  return bad;
}
export function play(n) {
  let now = 1e6; const g = cc.start(n, cc.options(), now), sets = subsets(n, ...cc.range(n)), careful = g.sab.map(() => rnd() < CARE);
  while (g.phase !== "end") {
    now += 100;
    if (g.phase === "look") g.deal.forEach((h, i) => { const c = g.sab[i] ? lie(h, 5 - g.round) : { live: h[1], trap: !!h[2] }; c.live = Math.min(c.live, n - g.live, 5 - g.round - c.trap); if (!cc.act(g, i, { t: "say", r: g.round, c: g.cuts, ...c }, now)) throw Error("annonce refusée"); });
    else if (g.phase === "cut") {
      const i = g.who, to = g.boxes.flatMap((b, k) => k !== i && b.some(c => !c.cut) ? [k] : []), left = k => g.boxes[k].filter(c => !c.cut).length;
      const claimed = k => Math.max(0, g.claim[k].live - g.boxes[k].filter(c => c.cut && c.k === 1).length), bad = careful[i] && !g.sab[i] ? belief(g, i, sets) : Array(n).fill(.3);
      const value = k => { const b = bad[k], t = left(k), base = (g.n - g.live) / g.boxes.flat().filter(c => !c.cut).length; return (1 - b) * (claimed(k) / t - (g.claim[k].trap ? 4 / t : 0)) + b * (base - .5 / t); };
      const t = !g.sab[i] ? best(to, value) : rnd() < .5 ? best(to, k => -claimed(k)) : best(to, value);
      const f = g.boxes[t].flatMap((c, k) => c.cut ? [] : [k]); cc.act(g, i, { t: "cut", r: g.round, c: g.cuts, to: t, k: f[rnd() * f.length | 0] }, now);
    } else { now = g.until; cc.tick(g, now); }
  }
  return g;
}
if (process.argv[1].endsWith("coupecircuit.sim.mjs")) for (let n = 4; n <= 8; n++) {
  const r = { stop: 0, piege: 0, temps: 0 }, by = {}; let cuts = 0;
  for (let k = 0; k < N; k++) { const g = play(n), s = g.sab.filter(Boolean).length; r[g.result]++; cuts += g.log.length; (by[s] ||= [0, 0])[0]++; if (g.result === "stop") by[s][1]++; }
  const p = x => Math.round(100 * x / N) + " %";
  console.log(`${n} joueurs : machine arrêtée ${p(r.stop)}, court-circuit ${p(r.piege)}, temps écoulé ${p(r.temps)}, ${(cuts / N).toFixed(1)} câbles coupés ; ${Object.entries(by).map(([s, [a, b]]) => `${s} saboteur(s) : ${Math.round(100 * b / a)} %`).join(", ")}`);
}
