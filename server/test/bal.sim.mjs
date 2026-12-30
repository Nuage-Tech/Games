/*
 * Bal masqué : parties simulées, pour l'équilibrage.
 * Usage : node test/bal.sim.mjs [parties] [joueurs, tous par défaut] [tour de table de minuit] [aube : 2, 3, 5 ou 0]
 * think(g, i) rend le geste d'un joueur simulé, qui ne se sert que de ce que view(g, i) lui montre.
 */
import * as B from "../src/jeux/bal.js";
const rnd = n => Math.floor(Math.random() * n), pick = a => a[rnd(a.length)];

/** Chances estimées que chaque joueur soit Lion, Corbeau ou solitaire. */
export function guess(v, me) {
  const mine = B.GUESTS[v.char].clan;
  return v.pos.map((_, j) => {
    if (v.seen[j]) return { L: 0, C: 0, S: 0, [B.GUESTS[v.seen[j]].clan]: 1 };
    const p = { L: v.mix[0] - (mine === "L"), C: v.mix[1] - (mine === "C"), S: v.mix[2] - (mine === "S") };
    v.seen.forEach((c, k) => { if (c && k !== me) p[B.GUESTS[c].clan]--; });
    for (const k of v.know) if (k.b === j) {
      if (k.k === "valet") for (const c of "LCS") p[c] *= c === k.clan ? 1 : 0;
      const card = B.LETTERS[k.card]; if (k.k === "sent" && card.for) for (const c of "LCS") p[c] *= card.for.includes(c) === k.yes ? 1 : .12;
    }
    /* se battre contre un ami supposé, ou un ennemi supposé, dit aussi quelque chose */
    const s = p.L + p.C + p.S || 1; return { L: p.L / s, C: p.C / s, S: p.S / s };
  });
}
export function think(v, me) {
  const id = v.char, clan = B.GUESTS[id].clan, foe = clan === "L" ? "C" : "L", G = guess(v, me), hurt = v.cracks[me] / B.GUESTS[id].hp;
  const up = v.pos.map((_, j) => j).filter(j => !v.broken[j]), others = up.filter(j => j !== me);
  /* envie de fêler j, de -1 à 1 */
  const hate = j => clan !== "S" ? G[j][foe] - G[j][clan] * 1.1 + v.cracks[j] * .02 :
    id === "entremetteuse" ? (j === v.ward ? -2 : .1) : id === "bretteur" ? (v.kills ? .05 : .1 + v.cracks[j] * .08) : id === "revenant" ? (v.broken.some(Boolean) ? 0 : .3) : id === "voleuse" ? .1 * v.items[j].length : -.1 + rnd(3) * .1;
  const best = l => l.map(j => [hate(j) + Math.random() * .12, j]).sort((a, b) => b[0] - a[0])[0];
  const room = v.rooms[v.pos[me]], p = v.phase, m = o => ({ p, r: v.step, ...o });
  if (p === "role") return m({ t: "ready" });
  if (p === "letter") return m({ t: "read", v: v.mail.lie ? Math.random() < .5 : undefined });
  if (p === "clash") return m({ t: "gest", v: v.clash.a === me ? [1, 1, 2, 2, 2, 3, 3, 3][rnd(8)] : [1, 2, 2, 2, 3, 3, 3, 3][rnd(8)] });
  if (p === "loge") { if (clan === "S") return m({ t: "pass" }); const [h, j] = best(up), low = up.map(x => [hate(x), x]).sort((a, b) => a[0] - b[0])[0]; return h > .2 ? m({ t: "throw", v: 1, b: j }) : low[0] < -.4 ? m({ t: "throw", v: -1, b: low[1] }) : m({ t: "pass" }); }
  if ((p === "move" || p === "duel") && v.canOpen && (aside(v, me) || (hurt > .5 && Math.random() < .5) || Math.random() < .03)) return m({ t: "open" });
  if ((p === "move" || p === "duel") && v.canUse) {
    if (id === "apothicaire" && others.length) { const [h, j] = best(others); if (h > .4) return m({ t: "power", b: j }); }
    if (id === "dogaresse" && v.cracks[me] >= 4) return m({ t: "power", b: me });
    if (id === "entremetteuse" && v.cracks[v.ward] >= 4) return m({ t: "power" });
    if (id === "horloger" && hurt > .5) return m({ t: "power" });
  }
  if (p === "move") {
    const want = { boudoir: clan === "S" ? .2 : .9 - .1 * v.know.filter(k => k.k === "sent").length, vestiaire: id === "voleuse" ? 2 : .7, bal: .4, jardin: hurt * 1.8, terrasse: .8, miroirs: id === "voleuse" ? 2 : .5 };
    return m({ t: "go", room: v.offer.map(r => [want[v.rooms[r]] + Math.random() * .6, r]).sort((a, b) => b[0] - a[0])[0][1] });
  }
  if (p === "act") {
    if (room === "vestiaire") return m({ t: "take", k: 0 });
    if (room === "jardin") return m({ t: "aim", b: me });
    if (room === "boudoir") {
      const open = others.filter(j => !v.guard[j]); if (!open.length) return m({ t: "pass" });
      const j = open.map(x => [Math.max(G[x].L, G[x].C, G[x].S) + Math.random() * .2, x]).sort((a, b) => a[0] - b[0])[0][1];
      return m({ t: "aim", b: j, card: pick(v.hand) });
    }
    if (room === "terrasse") { const l = others.filter(j => !v.guard[j]); if (!l.length) return m({ t: "pass" }); const [h, j] = best(l); return h > 0 ? m({ t: "aim", b: j }) : m({ t: "pass" }); }
    const l = others.filter(j => v.items[j].length); if (!l.length) return m({ t: "pass" }); const j = pick(l); return m({ t: "aim", b: j, item: pick(v.items[j]) });
  }
  if (!v.aim.length) return m({ t: "pass" });
  const [h, j] = best(v.aim); return h > -.05 ? m({ t: "duel", b: j }) : m({ t: "pass" });
}
/** Se démasquer hors de son tour : surtout pour échapper à minuit. Le revenant, lui, veut se briser. */
export function aside(v, me) { return v.canOpen && v.char !== "revenant" && v.round >= v.night - 1 && Math.random() < (v.round >= v.night ? .3 : .08); }
/** Joue une partie entière. Le temps simulé compte la réflexion moyenne d'un joueur. */
const SPEND = { role: 40, move: 12, act: 14, letter: 8, duel: 12, clash: 9, loge: 7, hit: 6, rest: 4 };
export function match(n, night = 6, each, dawn = 3) {
  let now = 1000; const g = B.start(n, B.options({ night, dawn }), now); let secs = 0, turns = 0;
  for (let k = 0; g.phase !== "end"; k++) {
    if (k > 5000) throw new Error("partie sans fin");
    each?.(g); secs += g.phase === "rest" && g.fall ? 9 : SPEND[g.phase]; if (g.phase === "move") turns++;
    for (let i = 0; i < n; i++) if (aside(B.view(g, i, now), i) && !B.act(g, i, { t: "open" }, now)) throw new Error("masque refusé");
    const w = B.awaited(g);
    if (!w.length) { now = g.until; B.tick(g, now); continue; }
    for (const i of w) if (B.awaited(g).includes(i)) { const o = think(B.view(g, i, now), i); if (!B.act(g, i, o, now)) throw new Error("geste refusé : " + JSON.stringify([g.phase, o])); }
  }
  return { g, secs, turns };
}
if (import.meta.url === `file://${process.argv[1]}`) {
  const N = +process.argv[2] || 2000, list = +process.argv[3] ? [+process.argv[3]] : [4, 5, 6, 7, 8], night = +process.argv[4] || 6, dawn = +(process.argv[5] ?? 3);
  for (const n of list) {
    const over = {}, w = {}, rounds = [], mins = []; let first = 0;
    for (let k = 0; k < N; k++) {
      const { g, secs } = match(n, night, g => { if (g.fallen && !g.t1) g.t1 = g.round; }, dawn);
      over[g.over] = (over[g.over] || 0) + 1; if (g.dawn) over.aube = (over.aube || 0) + 1; rounds.push(g.round); mins.push(secs / 60); first += g.t1 || g.round;
      g.char.forEach((c, i) => { w[c] ??= [0, 0]; w[c][1]++; if (g.winners.includes(i)) w[c][0]++; });
    }
    const q = (a, p) => a.sort((x, y) => x - y)[Math.floor(p * a.length)].toFixed(1), pc = x => Math.round(x * 100) + " %";
    console.log(`\n${n} joueurs : tours de table ${q(rounds, .1)} / ${q(rounds, .5)} / ${q(rounds, .9)}, minutes ${q(mins, .1)} / ${q(mins, .5)} / ${q(mins, .9)}, premier masque brisé au tour ${(first / N).toFixed(1)}`);
    console.log("  fin : " + Object.entries(over).map(([k, x]) => `${k} ${pc(x / N)}`).join(", "));
    console.log("  victoires : " + Object.keys(B.GUESTS).filter(k => w[k]).map(k => `${k} ${pc(w[k][0] / w[k][1])}`).join(", "));
  }
}
