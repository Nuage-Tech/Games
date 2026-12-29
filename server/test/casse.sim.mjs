/*
 * Équilibrage du Casse : des bandes simulées, qui se comprennent plus ou moins bien. Usage : node test/casse.sim.mjs [parties] [niveau]
 * Le cambrioleur suit le meilleur trajet, mais se trompe de geste une fois sur « erreur ». Repérage : pas perdus au début pour se situer.
 * Objets : la bande va chercher tant d'objets après le coffre. Sans coup de pouce.
 */
import * as jeu from "../src/jeux/casse.js";
import { side, open, ahead, camOn } from "../src/jeux/casse-batiments.js";
const N = +process.argv[2] || 200, level = +(process.argv[3] ?? 1);

/** Premier geste d'un trajet sans alarme vers but (salles), en tenant compte des gardes et des caméras ; à défaut, attendre. */
function best(g, k, goal) {
  const b = g.b, duo = g.men.length > 1 && !g.men[1 - k].out, gs = b.guards.map(x => ({ ...x })), T = 30, pos = [gs.map(x => x.at)];
  for (let t = 1; t <= T; t++) { gs.forEach(x => { Object.assign(x, ahead(b, x)); x.hold = false; if (x.chase) x.chase--; if (x.blind) x.blind--; }); pos.push(gs.map(x => x.at)); }
  const bad = (a, c, t) => pos[t].some((p, i) => p === c || (p === a && pos[t - 1][i] === c)) || b.cams.some(x => x.at === c && camOn(x, g.step + t));
  let now = new Map([[g.men[k].at, null]]);
  if (goal.includes(g.men[k].at)) return -1;
  for (let t = 1; t <= T; t++) {
    const mv = !duo || t % 2 === 1, next = new Map();
    for (const [c, f] of now) for (const d of mv ? [4, 0, 1, 2, 3] : [4]) {
      if (d < 4 && !open(b, c, d)) continue;
      const to = d < 4 ? side(b, c, d) : c; if ((mv && bad(c, to, t)) || next.has(to)) continue;
      next.set(to, f ?? d); if (goal.includes(to)) return f ?? d;
    }
    now = next;
  }
  return 4;
}
function night(n, k, slip, lost, items) {
  const g = jeu.start(n, jeu.options({ level }), 0); g.night = k - 1; g.phase = "report"; g.ready = Array(n).fill(false);
  if (k) { for (let i = 0; i < n; i++) jeu.act(g, i, { t: "ready", p: "report", k: k - 1 }, 0); } else { g.night = 0; g.phase = "brief"; }
  for (let i = 0; i < n; i++) jeu.act(g, i, { t: "ready", p: "brief", k }, 0);
  const b = g.b, want = b.loot.map(o => o.at).slice(0, items);
  while (g.phase === "night") {
    const t = g.turn, me = g.men[t], who = g.cast["b" + t], send = m => jeu.act(g, who, { p: "night", k, q: g.seq, ...m }, 0);
    const spot = b.loot.find(o => o.at === me.at && !o.taken); let d;
    if (g.step < lost || Math.random() < slip) { const o = [0, 1, 2, 3].filter(x => open(b, me.at, x)); d = o[Math.random() * o.length | 0]; }
    else if (spot && items) { send({ t: "take" }); continue; }
    else if (!b.vault.open) { if (g.men.every(m => m.at === b.safe)) { send({ t: "code", v: b.vault.code }); continue; } d = best(g, t, [b.safe]); if (d < 0) d = 4; }
    else { const left = want.filter(c => b.loot.some(o => o.at === c && !o.taken)); d = left.length ? best(g, t, left) : best(g, t, [b.exit, ...b.starts]); if (d < 0) { send({ t: "out" }); continue; } }
    send(d === 4 ? { t: "wait" } : { t: "go", d });
  }
  return g;
}
console.log("joueurs, lieu | erreur, pas perdus, objets visés | réussite (alarme, jour) | pas utilisés | butin moyen");
for (const n of [4, 5]) for (const k of [0, 1, 2]) for (const [slip, lost, items] of [[0, 0, 0], [.1, 4, 1], [.1, 4, 9], [.25, 6, 1], [.4, 8, 0]]) {
  let win = 0, al = 0, day = 0, st = 0, bag = 0;
  for (let x = 0; x < N; x++) { const g = night(n, k, slip, lost, items), h = g.haul.at(-1); win += h.why === "sorti"; al += h.why === "alarme"; day += h.why === "jour"; st += g.step; bag += h.bag; }
  const p = x => String(Math.round(100 * x / N)).padStart(3) + " %";
  console.log(`${n}, ${["musée ", "casino", "banque"][k]} | ${String(slip * 100).padStart(2)} %, ${lost}, ${items} | ${p(win)} (${p(al)}, ${p(day)}) | ${(st / N).toFixed(1)} sur ${jeu.steps({ n, opts: { level } })} | ${Math.round(bag / N)} 000`);
}
