/*
 * Équilibrage de Pare-feu : parties entières jouées par des joueurs simulés.
 * Hackers : rapports vrais ; ils comparent rapports et fichiers ouverts pour estimer qui ment. Taupes : elles mentent, infectent et votent mal.
 * attention = part des hackers qui raisonnent vraiment ; les autres croient la majorité des rapports.
 * Usage : node test/coupecircuit.sim.mjs [parties] [attention de 0 à 1]
 */
import * as pf from "../src/jeux/coupecircuit.js";
const N = +process.argv[2] || 600, CARE = +(process.argv[3] ?? .6), rnd = Math.random, any = l => l[rnd() * l.length | 0];
const best = (l, f) => { const v = l.map(f), m = Math.max(...v); return any(l.filter((_, k) => v[k] >= m - 1e-9)); };
const groups = (n, m) => Array.from({ length: 1 << n }, (_, b) => b).filter(b => [...Array(n).keys()].filter(i => b >> i & 1).length === m);

/** Chance que chaque fichier fermé soit un fragment ou un virus, vue par i (know : ce qu'il a vraiment vu). */
function belief(g, i, know, careful) {
  const [c0, v0] = pf.STOCK[g.n], open = g.files.flat().filter(f => f.open), shut = g.n * pf.FILES - open.length;
  const pc = Math.max(0, c0 - open.filter(f => f.k === 1).length) / shut, pv = Math.max(0, v0 - open.filter(f => f.k === 2).length) / shut, sets = groups(g.n, pf.MOLES[g.n]).filter(b => !(b >> i & 1));
  const val = g.files.map(p => p.map(() => [0, 0])); let sum = 0;
  for (const b of careful ? sets : [0]) {
    let w = 1; const guess = [];
    g.files.forEach((p, to) => p.forEach((f, k) => {
      const seen = know[i][to + "," + k], l = f.notes.filter(x => x.by !== i && !(b >> x.by & 1)).map(x => ({ v: x.v, c: x.c })); if (seen) l.push(seen); l.sort((x, y) => x.c - y.c);
      for (let q = 1; q < l.length; q++) if (l[q].v !== l[q - 1].v) w *= l[q].v === 2 && l[q].c > l[q - 1].c ? .12 : .002;
      if (f.open) { if (l.length && l.at(-1).v !== f.k) w *= f.k === 2 ? .12 : .002; for (const x of f.notes) if (b >> x.by & 1) w *= x.v === f.k ? .6 : 1.4; return; }
      const vote = careful ? l.at(-1)?.v : seen ? seen.v : l.length ? best([0, 1, 2], z => l.filter(x => x.v === z).length) : undefined;
      guess.push([to, k, vote === undefined ? pc : vote === 1 ? .9 : .02, vote === undefined ? pv : vote === 2 ? 1 : .07]);
    }));
    sum += w; for (const [to, k, a, z] of guess) { val[to][k][0] += w * a; val[to][k][1] += w * z; }
  }
  return val.map(p => p.map(([a, z]) => [a / sum, z / sum]));
}
export function play(n) {
  let now = 1e6; const g = pf.start(n, pf.options(), now), careful = g.mole.map(() => rnd() < CARE), know = g.mole.map(() => ({}));
  while (g.phase !== "end") {
    now += 100; const shut = g.files.flatMap((p, to) => p.flatMap((f, k) => f.open ? [] : [{ to, k, f }]));
    if (g.phase === "scan") for (let i = 0; i < n; i++) {
      const l = shut.filter(x => x.to !== i), fresh = l.filter(x => !x.f.notes.length && !know[i][x.to + "," + x.k]), claimed = l.filter(x => x.f.notes.some(y => y.v === 1) && !know[i][x.to + "," + x.k]);
      const x = rnd() < .4 && claimed.length ? any(claimed) : any(fresh.length ? fresh : l), c = g.cycle, real = x.f.k; know[i][x.to + "," + x.k] = { v: real, c };
      if (pf.act(g, i, { t: "scan", c, to: x.to, k: x.k }, now) !== "moi") throw Error("scan refusé");
      let v = real;
      if (g.mole[i]) {
        const noted = x.f.notes.some(y => y.v === 1);
        if (!g.used[i] && real === 1 && (noted || rnd() < .5) && !shut.some(z => z.f.k !== 2 && g.taint.some((t, j) => t && g.scan[j].to === z.to && g.scan[j].k === z.k))) { pf.act(g, i, { t: "taint", c, on: true }, now); know[i][x.to + "," + x.k] = { v: 2, c }; v = 1; }
        else v = real === 2 ? (rnd() < .6 ? 1 : 2) : real === 1 ? (rnd() < .65 ? 2 : 1) : rnd() < .5 ? 1 : 0;
      }
      pf.act(g, i, { t: "say", c, v }, now);
    } else if (g.phase === "vote") {
      const c = g.cycle, look = i => belief(g, i, know, careful[i]);
      for (let i = 0; i < n; i++) {
        const b = look(i), hope = x => b[x.to][x.k][0] - .9 * b[x.to][x.k][1] + (x.f.notes.some(y => y.v === 1) ? .02 : 0);
        const x = g.mole[i] ? best(shut, z => { const s = know[i][z.to + "," + z.k], a = z.f.notes.filter(y => y.v === 1).length; return (s ? [1, -3, 3][s.v] : 0) + a; }) : best(shut, hope);
        pf.act(g, i, { t: "vote", c, to: x.to, k: x.k }, now);
      }
    } else { now = g.until; pf.tick(g, now); }
  }
  return g;
}
if (process.argv[1].endsWith("coupecircuit.sim.mjs")) for (let n = 4; n <= 8; n++) {
  const r = { code: 0, virus: 0, temps: 0 }; let c = 0; for (let k = 0; k < N; k++) { const g = play(n); r[g.result]++; c += g.cycle + 1; }
  const p = x => Math.round(100 * x / N) + " %"; console.log(`${n} joueurs, ${pf.MOLES[n]} taupe(s) : virus neutralisé ${p(r.code)}, pare-feu détruit ${p(r.virus)}, temps écoulé ${p(r.temps)}, ${(c / N).toFixed(1)} cycles`);
}
