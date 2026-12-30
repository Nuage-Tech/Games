/*
 * Coupe-circuit. Phases : "role" (camp secret), puis à chaque tour "look" (ses câbles, puis ce qu'on annonce), "cut" (la pince choisit un câble)
 * et "show" (le câble coupé), enfin "end". Chaque phase a une limite de temps : un absent ne bloque jamais la partie.
 * Câbles : 1 actif (un par joueur), 2 piégé (un seul), 0 inerte. Cinq par joueur au départ, puis quatre, trois et deux.
 * La place de chacun garde ses câbles même si la personne est absente ou partie : ils se coupent comme les autres.
 */
import { seats, presence as mark, lapse, due, quit, fill, all, here, isSeat, shuffle, pick, rnd } from "./commun.js";
export { due };
export const min = 4, max = 8;
export const ROLE = 40_000, LOOK = 50_000, SHOW = 5_500, ROUNDS = 4, HAND = 5;
/** Saboteurs possibles selon le nombre de joueurs : [cartes de technicien, cartes de saboteur]. Une carte de trop reste cachée, donc le nombre varie. */
export const CAST = { 4: [3, 2], 5: [3, 2], 6: [4, 2], 7: [5, 3], 8: [5, 3] };
export const range = n => { const [t, s] = CAST[n]; return [n - t, Math.min(s, n)]; };

export function options(o) { return { time: [45, 75, 120].includes(o?.time) ? o.time : 75 }; }

export function start(n, opts, now = Date.now()) {
  const [t, s] = CAST[n], roles = shuffle([...Array(t).fill(false), ...Array(s).fill(true)]).slice(0, n);
  const g = {
    ...seats(n), opts, sab: roles, round: -1, live: 0, boxes: fill({ n }, () => []), claim: [], past: [], log: [], cuts: 0, last: null, who: rnd(n), aim: null, result: "",
    pile: [...Array(n).fill(1), 2, ...Array(n * HAND - n - 1).fill(0)]
  };
  g.st = fill(g, () => ({ cuts: 0, live: 0, lies: 0 }));
  g.ready = fill(g, false); g.phase = "role"; g.until = now + ROLE;
  return g;
}
const present = g => { const p = here(g).filter(i => !g.off[i]); return p.length ? p : here(g); };
/** Joueurs à qui i peut couper un câble : tous les autres, s'il leur en reste. */
const targets = (g, i) => g.boxes.flatMap((b, k) => k !== i && b.some(c => !c.cut) ? [k] : []);
const free = b => b.flatMap((c, k) => c.cut ? [] : [k]);
const held = b => [0, 1, 2].map(k => b.filter(c => !c.cut && c.k === k).length);   /* [inertes, actifs, piégé] */

/** Nouveau tour : les câbles restants sont mélangés et redistribués à parts égales. */
function deal(g, now) {
  if (g.round >= 0) g.pile = g.boxes.flatMap(b => b.filter(c => !c.cut).map(c => c.k));
  g.round++; shuffle(g.pile);
  const h = HAND - g.round;
  g.boxes = fill(g, () => g.pile.splice(0, h).map(k => ({ k, cut: false })));
  g.deal = g.boxes.map(held);
  g.claim = fill(g, null); g.cuts = 0; g.aim = null; g.last = null;
  g.phase = "look"; g.until = now + LOOK;
}
/** Tout le monde a annoncé, ou le temps est écoulé : les annonces s'affichent ensemble. */
function table(g, now) {
  g.claim.forEach((c, i) => { if (c && (c.live !== g.deal[i][1] || c.trap !== !!g.deal[i][2])) g.st[i].lies++; });
  turn(g, now);
}
function turn(g, now) {
  const p = present(g);
  if (p.length && !p.includes(g.who)) for (let k = 1; k <= g.n; k++) if (p.includes((g.who + k) % g.n)) { g.who = (g.who + k) % g.n; break; }
  g.phase = "cut"; g.aim = null; g.until = now + g.opts.time * 1000;
}
function snip(g, to, k, now, auto) {
  const c = g.boxes[to][k], by = g.who; c.cut = true; g.cuts++;
  g.st[by].cuts++; if (c.k === 1) { g.live++; g.st[by].live++; }
  g.last = { by, to, k, v: c.k, auto: !!auto }; g.log.push({ r: g.round, by, to, v: c.k });
  g.aim = null; g.phase = "show"; g.until = now + SHOW;
}
function finish(g, result) { g.result = result; g.phase = "end"; g.until = 0; g.past.push(g.claim); }
function onward(g, now) {
  if (g.phase === "role") return deal(g, now);
  if (g.phase === "look") return table(g, now);
  if (g.phase === "cut") {
    /* temps écoulé : la pince coupe ce qu'elle vise, sinon au hasard */
    const to = g.aim ? g.aim.to : pick(targets(g, g.who));
    return snip(g, to, g.aim ? g.aim.k : pick(free(g.boxes[to])), now, true);
  }
  if (g.last.v === 2) return finish(g, "piege");
  if (g.live === g.n) return finish(g, "stop");
  g.who = g.last.to;                                         /* la pince passe à la personne dont on vient de couper un câble */
  if (g.cuts < g.n) return turn(g, now);
  if (g.round === ROUNDS - 1) return finish(g, "temps");
  g.past.push(g.claim); deal(g, now);
}

/** m.r et m.c : tour et nombre de câbles coupés vus sur le téléphone, pour ignorer un geste arrivé trop tard. */
export function act(g, i, m, now = Date.now()) {
  if (g.paused || g.gone[i]) return false;
  if (g.phase === "role") { if (m.t !== "ready" || g.ready[i]) return false; g.ready[i] = true; settle(g, now); return true; }
  if (m.r !== g.round || m.c !== g.cuts) return false;
  if (g.phase === "look" && m.t === "say" && !g.claim[i] && Number.isInteger(m.live) && m.live >= 0 && m.live <= Math.min(HAND - g.round, g.n - g.live) && typeof m.trap === "boolean" && m.live + m.trap <= HAND - g.round) {
    g.claim[i] = { live: m.live, trap: m.trap }; settle(g, now); return true;
  }
  if (g.phase === "cut" && i === g.who) {
    if (m.t === "aim" && m.to === null) { if (!g.aim) return false; g.aim = null; return true; }
    if (!isSeat(g, m.to) || m.to === i || !g.boxes[m.to][m.k] || g.boxes[m.to][m.k].cut) return false;
    if (m.t === "aim") { g.aim = { to: m.to, k: m.k }; return true; }
    if (m.t === "cut") { snip(g, m.to, m.k, now); return true; }
  }
  return false;
}
/** Quelqu'un revient alors que la pince est restée chez une personne absente ou partie : elle change de mains tout de suite. */
export function presence(g, i, on, now = Date.now()) {
  mark(g, i, on, now);
  if (on && g.phase === "cut" && !here(g).includes(g.who)) turn(g, now);
}
/** Passe à la suite si plus personne n'est attendu ; donne la pince à quelqu'un d'autre si la personne qui la tient est absente. */
function settle(g, now) {
  if (g.phase === "role" && all(g, g.ready) || g.phase === "look" && all(g, g.claim)) onward(g, now);
  else if (g.phase === "cut" && !here(g).includes(g.who)) turn(g, now);
}
export function tick(g, now = Date.now()) {
  if (g.paused || g.phase === "end") return false;
  if (now >= g.until) { lapse(g, now); onward(g, now); return true; }
  if (!lapse(g, now)) return false;
  settle(g, now); return true;
}
export const live = g => g.phase !== "end";
export const waitsFor = () => false;
export function drop(g, i, now = Date.now()) {
  if (g.phase === "end" || g.gone[i]) return;
  const left = quit(g, i, now), camp = v => g.sab.some((s, k) => s === v && !g.gone[k]);
  if (left < 3 || !camp(true) || !camp(false)) finish(g, "arret"); else settle(g, now);
}

/** Avant la fin, personne ne reçoit le camp ni les câbles d'un autre. Pour les siens : seulement combien de chaque sorte, jamais leur place. */
export function view(g, i, now = Date.now()) {
  const v = {
    phase: g.phase, round: g.round, rounds: ROUNDS, n: g.n, live: g.live, left: Math.max(0, g.until - (g.paused || now)), time: g.opts.time, gone: g.gone, paused: !!g.paused,
    sab: g.sab[i] ?? null, range: range(g.n)
  };
  if (g.phase === "role") { v.done = g.ready; return v; }
  v.hand = HAND - g.round; v.cuts = g.cuts; v.log = g.log; v.past = g.past;
  v.mine = i < 0 ? null : held(g.boxes[i]);
  if (g.phase === "look") { v.done = g.claim.map(c => !!c); v.said = g.claim[i] ?? null; return v; }
  v.claim = g.claim; v.boxes = g.boxes.map(b => b.map(c => c.cut ? c.k : null)); v.who = g.who; v.aim = g.aim; v.last = g.last;
  if (g.phase === "end") Object.assign(v, { result: g.result, roles: g.sab, st: g.st, trap: g.boxes.findIndex(b => b.some(c => c.k === 2)) });
  return v;
}
