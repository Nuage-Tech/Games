/*
 * Équilibrage d'Allume-ciel : des équipes simulées. Usage : node test/allumeciel.sim.mjs [parties] [prudence, 0 à 1] [nombre de joueurs]
 * Chaque joueur ne se sert que de ce que view lui montre. prudence : chance de réussite demandée avant d'allumer une étoile.
 */
import * as jeu from "../src/jeux/allumeciel.js";
const N = +process.argv[2] || 60, CARE = +(process.argv[3] ?? .85);
const inside = (v, r) => r.some(([a, b]) => v >= a && v <= b);

/** Santé d'une constellation : une étoile allumée vaut 2, une place libre vaut plus si beaucoup de nombres peuvent encore y aller. */
function health(c, at) {
  const near = (i, d) => c.l.filter(l => l[d] === i).reduce(([w, m], l) => { const x = l[1 - d]; if (at[x]) return [d ? Math.max(w, at[x]) : Math.min(w, at[x]), m]; const [w2, m2] = near(x, d); return [d ? Math.max(w, w2) : Math.min(w, w2), Math.max(m, m2 + 1)]; }, [d ? 0 : 61, 0]);
  return at.reduce((s, v, i) => { if (v) return s + 2; const [lo, a] = near(i, 1), [hi, b] = near(i, 0); return s + Math.min(1, Math.max(0, (hi - lo - 1) / (a + b + 1)) / 8); }, 0);
}
/** Intérêt de poser v à cette place, calculé une fois par état reçu. */
function room(c, s, v) {
  c.memo ||= {}; const [lo, hi] = c.ok[s]; if (v < lo || v > hi) return 0;
  return c.memo[s * 100 + v] ??= (c.base ??= health(c, c.at), Math.max(.01, health(c, c.at.map((x, i) => i === s ? v : x)) - c.base));
}
const free = v => v.places ||= v.sky.flatMap((c, k) => c.done ? [] : c.at.map((_, s) => [k, s]));
/** Meilleure place connue pour une étoile dont voici les nombres possibles : [chance, intérêt, constellation, place]. */
function best(v, cand) {
  let b = [0, 0, -1, -1];
  for (const [k, s] of free(v)) { let p = 0, q = 0; for (const x of cand) { const r = room(v.sky[k], s, x); if (r) { p++; q += r; } } p /= cand.length; q /= cand.length; if (p * .5 + q > b[0] * .5 + b[1]) b = [p, q, k, s]; }
  return b;
}
export function play(v, me, care = CARE) {
  const seen = new Set([...v.sky.flatMap(c => c.at), ...v.hands.flatMap((H, i) => i === me ? [] : H.map(x => x.v))]);
  const all = Array.from({ length: 60 }, (_, k) => k + 1), hope = v.hands[me].map(x => all.filter(k => inside(k, x.can) && (!seen.has(k) || x.can.every(([a, b]) => a === b))));
  const mine = hope.map((c, h) => [h, ...best(v, c)]).sort((a, b) => b[1] + b[2] - a[1] - a[2]), top = mine[0];
  if (top && top[1] >= care && top[2] >= .8) return { t: "light", h: top[0], c: top[3], s: top[4] };
  /* sinon l'indice qui rend le plus d'étoiles jouables */
  let tip = null;
  v.hands.forEach((H, to) => {
    if (to === me || v.gone[to]) return;
    const rate = cans => cans.reduce((s, c) => { const b = best(v, c); return s + (b[0] >= care && b[1] >= .8 ? 1 : b[0] * b[1] * .5) + .15 * (1 - c.length / 60); }, 0);
    const cans = H.map(x => all.filter(k => inside(k, x.can))), base = rate(cans), soon = 1 - .04 * ((to - me + v.hands.length) % v.hands.length);
    const lit = v.sky.flatMap(c => c.at).filter(Boolean);
    for (const r of lit) { const gain = (rate(cans.map((c, h) => c.filter(k => (H[h].v < r) === (k < r)))) - base) * soon; if (!tip || gain > tip.gain) tip = { gain, t: "compare", to, v: r }; }
    H.forEach((x, h) => v.sky.forEach((c, k) => {
      const fits = n => c.at.some((y, s) => !y && n >= c.ok[s][0] && n <= c.ok[s][1]); if (!fits(x.v)) return;
      const gain = (rate(cans.map((q, j) => j === h ? q.filter(fits) : q)) - base) * soon; if (gain > tip.gain) tip = { gain, t: "point", to, h, c: k };
    }));
  });
  if (tip && tip.gain > .12) return tip;
  if (top && top[1] >= .65 && top[2] >= .5) return { t: "light", h: top[0], c: top[3], s: top[4] };
  const dead = mine.filter(x => x[1] < .2).pop(); if (dead) return { t: "drop", h: dead[0] };
  return tip && tip.gain > .02 ? tip : { t: "drop", h: mine.at(-1)[0] };
}
export function game(n, opts, care) {
  const g = jeu.start(n, jeu.options(opts), 0); g.acts = 0;
  while (g.phase !== "end") {
    const i = g.turn, m = play(jeu.view(g, i, 0), i, care); if (!jeu.act(g, i, { ...m, q: g.seq }, 0)) throw new Error("refusé " + JSON.stringify(m)); g.acts++;
    if (g.phase === "rise") {
      const { c, s, v } = g.up, [lo, hi] = jeu.span(g.sky[c], s), o = (i + 1) % n;
      if (g.comets && (v < lo || v > hi)) { jeu.act(g, o, { t: "stop", q: g.seq }, 0); const x = g.hands[i][m.h]; x.can = x.can.filter(k => k < lo || k > hi); } else jeu.tick(g, g.until);
    }
  }
  return g;
}
if (import.meta.url === "file://" + process.argv[1]) {
  console.log("joueurs, constellations, niveau | ciel terminé | étoiles | tours joués sur tours de nuit | ratés");
  for (const sky of [3, 4]) for (const n of process.argv[4] ? [+process.argv[4]] : [2, 3, 4, 5]) for (const level of [0, 1, 2]) {
    let win = 0, lit = 0, tot = 0, used = 0, night = 0, miss = 0;
    for (let k = 0; k < N; k++) { const g = game(n, { sky, level }, CARE); win += g.result === "ciel"; lit += g.sky.flatMap(c => c.at).filter(Boolean).length; tot += g.total; used += g.acts; night += g.night; miss += g.st.reduce((s, x) => s + x.miss, 0); }
    console.log(`${n}, ${sky}, ${level} | ${String(Math.round(100 * win / N)).padStart(3)} % | ${(lit / N).toFixed(1)} sur ${(tot / N).toFixed(1)} | ${(used / N).toFixed(1)} sur ${(night / N).toFixed(1)} | ${(miss / N).toFixed(1)}`);
  }
}
