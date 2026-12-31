/* La Mallette : équilibrage par simulation. node test/mallette.sim.mjs [manches] */
import "../../games/mallette/gare.js";
const { board, check, resolve, near, goal, progress, MEN, SIZE, TURNS, SEARCH } = globalThis.Gare;
const N = +process.argv[2] || 3000, rnd = Math.random, pick = l => l[Math.floor(rnd() * l.length)];

/* Styles : bluff = part des échanges feints ; swap = envie d'échanger ; seuil = certitude avant de fouiller ; rush = le porteur fonce */
const STYLES = {
  hasard: { seuil: 0, swap: .1, vrai: .5, rush: .5, aveugle: true },
  fonceur: { seuil: .3, swap: 0, vrai: 0, rush: 1 },
  traînard: { seuil: .4, swap: .1, vrai: .5, rush: .2 },
  feinteur: { seuil: .4, swap: .5, vrai: .2, rush: .7 },
  malin: { seuil: .4, swap: .3, vrai: .5, rush: .75 }
};
function plan(b, t, s, belief) {
  const o = Array(MEN).fill(null), free = i => !o[i] && !b.stuck[t][i], fwd = t ? 1 : -1, foe = 1 - t, last = TURN - b.turn;
  /* fouille : le suspect le plus probable à portée */
  let left = b.left[t];
  const reach = [...Array(MEN).keys()].filter(w => b.pos[t].some((p, i) => free(i) && near(p, b.pos[foe][w])));
  const danger = w => SIZE - 1 - Math.abs(b.pos[foe][w][1] - goal(foe));   /* lignes déjà franchies */
  for (const w of reach.sort((x, y) => belief[y] - belief[x])) {
    if (!left) break;
    const bar = s.aveugle ? rnd() * .8 : danger(w) >= 3 ? Math.min(s.seuil, .2) : s.seuil;
    if (belief[w] < bar) continue;
    const i = [...Array(MEN).keys()].filter(i => free(i) && near(b.pos[t][i], b.pos[foe][w])).sort((a, c) => (a === b.who[t]) - (c === b.who[t]))[0];
    if (i === undefined) continue; o[i] = { k: "search", w }; left--;
    if (belief[w] > .5) break;
  }
  if (rnd() < s.swap) {
    const pairs = []; for (let i = 0; i < MEN; i++) for (let j = i + 1; j < MEN; j++) if (free(i) && free(j) && near(b.pos[t][i], b.pos[t][j])) pairs.push([i, j]);
    const mine = pairs.filter(p => p.includes(b.who[t])), p = pick(mine.length && rnd() < .7 ? mine : pairs);
    if (p) { const real = rnd() < s.vrai; o[p[0]] = { k: "swap", w: p[1], real }; o[p[1]] = { k: "swap", w: p[0], real }; }
  }
  for (const i of [...Array(MEN).keys()].sort(() => rnd() - .5)) {
    if (!free(i)) continue;
    const [x, y] = b.pos[t][i], me = i === b.who[t], go = me ? s.rush : .7;
    if (y === goal(t)) continue;
    const opts = [[x, y + fwd], [x - 1, y], [x + 1, y]].filter(([a, c]) => a >= 0 && a < SIZE && c >= 0 && c < SIZE);
    const risk = q => b.pos[foe].filter(e => near(e, q)).length;
    const must = me && Math.abs(y - goal(t)) >= last;
    let q = must || rnd() < go ? opts[0] : rnd() < .5 ? pick(opts.slice(1)) : null;
    if (q && me && !must && !s.aveugle && risk(q) > 1 && rnd() < .5) q = opts.slice(1).sort((a, c) => risk(a) - risk(c))[0];
    if (q) { o[i] = { k: "go", x: q[0], y: q[1] }; if (!check(b, t, o)) o[i] = null; }
  }
  return check(b, t, o) || Array(MEN).fill(null);
}
let TURN = TURNS;
/* Croyance de l'équipe t sur le porteur adverse, mise à jour avec ce que tout le monde a vu */
function learn(B, b, r) {
  for (const t of [0, 1]) {
    const v = B[t], foe = 1 - t;
    r.search.filter(x => x.t === t && !x.hit).forEach(x => { v[x.w] = 0; });
    r.swap.filter(x => x.t === foe).forEach(x => { const m = (v[x.i] + v[x.w]) / 2; v[x.i] = v[x.w] = m; });
    b.pos[foe].forEach((p, i) => { if (p[1] === goal(foe)) v[i] = 0; });
    const s = v.reduce((a, c) => a + c, 0) || 1; for (let i = 0; i < MEN; i++) v[i] /= s;
  }
}
export function round(sa, sb, rules = {}) {
  const b = board([pick([0, 1, 2, 3]), pick([0, 1, 2, 3])], rules), B = [Array(4).fill(.25), Array(4).fill(.25)]; TURN = rules.turns ?? TURNS;
  const pts = [0, 0]; let r, tried = 0, swaps = 0;
  do { r = resolve(b, [plan(b, 0, sa, B[0]), plan(b, 1, sb, B[1])], TURN); tried += r.search.length; swaps += r.swap.length; learn(B, b, r); for (const t of [0, 1]) pts[1 - t] += r.miss[t] * (rules.faux ?? 1); } while (!r.over);
  for (const t of [0, 1]) pts[t] += (r.found[t] ? rules.prise ?? 2 : 0) + (r.home[t] ? 2 : 0);
  const how = r.found.some(Boolean) ? "fouille" : r.home.some(Boolean) ? "livraison" : "temps";
  if (how === "temps") { const d = progress(b, 0) - progress(b, 1); if (d) pts[d > 0 ? 0 : 1]++; }
  return { pts, how, turns: b.turn, tried, swaps };
}
const pc = x => (100 * x).toFixed(0).padStart(3) + " %";
function serie(sa, sb, rules) {
  const s = { fouille: 0, livraison: 0, temps: 0, turns: 0, a: 0, bb: 0, nul: 0, d: 0 };
  for (let k = 0; k < N; k++) { const r = round(sa, sb, rules); s[r.how]++; s.turns += r.turns; s.d += r.pts[0] - r.pts[1]; r.pts[0] > r.pts[1] ? s.a++ : r.pts[1] > r.pts[0] ? s.bb++ : s.nul++; }
  return s;
}
for (const search of [1, 2, 3]) for (const turns of [6, 7, 8]) {
  const s = serie(STYLES.malin, STYLES.malin, { search, turns });
  console.log(`fouilles ${search}, ${turns} tours, malins : fouille ${pc(s.fouille / N)}  livraison ${pc(s.livraison / N)}  temps ${pc(s.temps / N)}  tours ${(s.turns / N).toFixed(1)}  manche nulle ${pc(s.nul / N)}`);
}
if (process.argv[3] === "seuil") {
  const prise = +process.argv[4], search = +process.argv[5], T = [0, .26, .34, .5, .7], V = [0, .3, .6, 1];
  console.log(`\nprise ${prise}, fouilles ${search} : seuil de la ligne contre la colonne, écart moyen de points par manche`);
  for (const a of T) console.log(String(a).padEnd(6) + T.map(c => (serie({ ...STYLES.malin, seuil: a }, { ...STYLES.malin, seuil: c }, { search, prise }).d / N).toFixed(2).padStart(8)).join(""));
  process.exit();
}
const names = Object.keys(STYLES);
console.log(`\nManches gagnées par la ligne contre la colonne (réglage du jeu : ${SEARCH} fouilles, ${TURNS} tours)\n` + " ".repeat(10) + names.map(n => n.padStart(10)).join(""));
for (const a of names) console.log(a.padEnd(10) + names.map(b => { const s = serie(STYLES[a], STYLES[b], {}); return (pc(s.a / N) + "/" + pc(s.bb / N).trim()).padStart(10); }).join(" "));
