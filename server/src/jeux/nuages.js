/*
 * La Guerre des toits : règles côté serveur. Dans le code : nuage = toit, flotte = chat, éclair = sardine, orage = averse, pirate = chat de gouttière. Aucun accès au réseau ni au stockage.
 * Phases : "brief", puis à chaque tour "talk" (négociation), "orders" (ordres secrets), "reveal" (révélation), un tour sur deux "build" (renforts), enfin "end".
 * Tout avance avec tick(g, heure) : chaque phase a une limite de temps, donc un absent ne bloque personne.
 * own[c] = joueur à qui appartient le nuage c, fleet[c] = joueur dont la flotte est sur c, -1 sinon. Une flotte est désignée par son nuage.
 * Un ordre = { k: "m" avancer | "h" tenir | "s" soutenir, to: nuage visé }.
 * resolve() ne dépend que de la carte et des ordres : un autre mode de combat peut le remplacer sans toucher au reste.
 */
import { shuffle, rnd, pick, clean } from "./commun.js";
import { neighbours, size, at, isBolt, isEdge, isCapital, CENTRE, NOMS } from "./nuages-carte.js";
export const min = 3, max = 6;

export const TALK = [90, 150, 240], TURNS = [6, 8];              /* secondes de négociation, nombre de tours */
export const GOAL = 6;                                           /* éclairs pour gagner tout de suite */
const TIME = { brief: 120000, orders: 60000, reveal: 60000, build: 45000 };
const LETTER = 140, PER_TURN = 15;                               /* messages secrets : longueur, nombre par joueur et par tour */

const range = n => Array.from({ length: n }, (_, i) => i);
const fill = (g, v) => range(g.n).map(() => typeof v === "function" ? v() : v);
const here = g => range(g.n).filter(i => !g.off[i] && !g.gone[i]);
const cells = g => range(size(g.n));
export const bolts = (g, i) => cells(g).filter(c => g.own[c] === i && isBolt(c)).length;
const clouds = (g, i) => g.own.filter(x => x === i).length;
const fleets = (g, i) => g.fleet.filter(x => x === i).length;

const GRAPH = {};
export const near = n => GRAPH[n] ??= neighbours(n);

/** Garde uniquement des réglages valides. */
export function options(o) { return { talk: TALK.includes(o?.talk) ? o.talk : 150, turns: TURNS.includes(o?.turns) ? o.turns : 8 }; }

export function start(n, opts, now = Date.now()) {
  const g = { opts, n, turn: 0, storm: -1, paused: 0, letters: [], rep: null, winners: [], result: "" };
  g.own = Array(size(n)).fill(-1); g.fleet = g.own.slice();
  g.off = fill(g, false); g.gone = fill(g, false); g.sent = fill(g, 0); g.stats = fill(g, () => ({ taken: 0, lost: 0, help: 0 }));
  g.names = [CENTRE, ...shuffle(NOMS.slice()).slice(0, size(n) - 1)];
  g.seat = shuffle(range(n));                                    /* seat[i] = capitale du joueur i : les voisins changent à chaque partie */
  g.seat.forEach((p, i) => [0, 1].forEach(k => { g.own[at(p, k)] = g.fleet[at(p, k)] = i; }));
  g.curve = [range(n).map(i => bolts(g, i))];
  go(g, "brief", now);
  return g;
}

/* ---------- Combats ---------- */
/**
 * Exécute tous les ordres en même temps, sans hasard. fleet et own ne sont pas modifiés.
 * Force d'une flotte : 1, plus 1 par soutien. Un soutien est annulé dès qu'une flotte d'un autre joueur attaque celle qui soutient.
 * Renvoie { fleet, own, list: [une ligne par flotte : { by, c, k, to, s, cut, ok, hit, back }] }.
 *   ok : l'avancée a réussi ; hit : nuage de l'attaquant qui l'a battue (-1 sinon) ; back : nuage où elle recule (-1 : perdue)
 */
export function resolve(adj, fleet, own, orders, storm = -1) {
  const list = fleet.flatMap((by, c) => by < 0 ? [] : [{ by, c, k: "h", to: c, s: 1, cut: false, ok: false, hit: -1, back: -1, ...orders[c] }]), on = new Map(list.map(f => [f.c, f]));
  const movers = list.filter(f => f.k === "m");
  for (const f of list) if (f.k === "s") {
    f.cut = movers.some(m => m.to === f.c && m.by !== f.by);
    if (!f.cut && on.has(f.to)) on.get(f.to).s++;
  }
  /* face à face : la plus faible n'avance pas, et ne gêne pas celle qui la bat */
  const face = f => { const o = on.get(f.to); return o && o.k === "m" && o.to === f.c ? o : null; };
  const beatenInFace = f => { const o = face(f); return !!o && o.by !== f.by && o.s > f.s; };
  /* d'abord, une seule flotte par nuage : la plus forte, sans égalité */
  for (const f of movers) {
    const o = face(f), rivals = movers.filter(x => x !== f && x.to === f.to && !beatenInFace(x));
    f.ok = f.to !== storm && !(o && (o.by === f.by || f.s <= o.s)) && rivals.every(x => x.s < f.s);
  }
  /* puis on retire celles qui butent sur une flotte restée en place, jusqu'à ce que plus rien ne change */
  for (let again = true; again;) {
    again = false;
    for (const f of movers) {
      const o = on.get(f.to);
      if (f.ok && o && !o.ok && (o.by === f.by || f.s <= o.s)) { f.ok = false; again = true; }
    }
  }
  const nf = Array(fleet.length).fill(-1), no = own.slice();
  for (const f of movers) if (f.ok) { nf[f.to] = f.by; no[f.to] = f.by; const o = on.get(f.to); if (o && !o.ok) o.hit = f.c; }
  for (const f of list) if (!f.ok && f.hit < 0) nf[f.c] = f.by;
  /* une flotte battue recule sur un nuage voisin libre qui lui appartient, un éclair de préférence */
  for (const f of list) if (f.hit >= 0) {
    const free = adj[f.c].filter(c => nf[c] < 0 && no[c] === f.by && c !== storm);
    f.back = free.find(isCapital) ?? free.find(isBolt) ?? free[0] ?? -1;
    if (f.back >= 0) nf[f.back] = f.by;
  }
  return { fleet: nf, own: no, list };
}

/* ---------- Déroulement ---------- */
function go(g, phase, now) {
  g.phase = phase; g.ready = fill(g, false);
  g.until = phase === "end" ? 0 : now + (phase === "talk" ? g.opts.talk * 1000 : TIME[phase]);
}
function newTurn(g, now) {
  g.turn++; g.plan = {}; g.sent = fill(g, 0);
  g.storm = pick(cells(g).filter(c => !isCapital(c) && c !== g.storm && (isBolt(c) || rnd(2))));
  go(g, "talk", now);
}

function reveal(g, now) {
  const before = { fleet: g.fleet, own: g.own }, r = resolve(near(g.n), g.fleet, g.own, g.plan, g.storm);
  g.fleet = r.fleet; g.own = r.own;
  r.list.forEach(f => {
    if (f.ok && before.own[f.to] !== f.by) g.stats[f.by].taken++;
    if (f.hit >= 0 && f.back < 0) g.stats[f.by].lost++;
    if (f.k === "s" && before.fleet[f.to] !== f.by) g.stats[f.by].help++;
  });
  g.rep = { fleet: before.fleet, own: before.own, storm: g.storm, list: r.list };
  g.curve.push(range(g.n).map(i => bolts(g, i)));
  go(g, "reveal", now);
}

/** Classement : éclairs, puis nuages. Une égalité parfaite est une victoire partagée. */
const score = (g, i) => bolts(g, i) * 100 + clouds(g, i);
function finish(g, why = "") {
  const l = range(g.n).filter(i => !g.gone[i]), top = Math.max(0, ...l.map(i => score(g, i)));
  g.result = why || (l.some(i => bolts(g, i) >= GOAL) ? "eclairs" : "tours");
  g.winners = why === "arret" ? [] : l.filter(i => score(g, i) === top);
  go(g, "end", 0);
}

/** Renforts du joueur i : { n: flottes à placer, at: nuages possibles, pirate }. */
export function reinforce(g, i) {
  if (g.gone[i]) return { n: 0, at: [], pirate: false };
  const free = cells(g).filter(c => g.own[c] === i && isBolt(c) && g.fleet[c] < 0), n = Math.min(free.length, Math.max(0, bolts(g, i) - fleets(g, i)));
  if (n || fleets(g, i)) return { n, at: n ? free : [], pirate: false };
  /* plus rien : une flotte pirate au bord de la carte, d'abord sur un nuage sans éclair */
  const edge = cells(g).filter(c => isEdge(c) && g.fleet[c] < 0), calm = edge.filter(c => !isBolt(c));
  return { n: edge.length ? 1 : 0, at: calm.length ? calm : edge, pirate: true };
}
function afterReveal(g, now) {
  if (range(g.n).some(i => !g.gone[i] && bolts(g, i) >= GOAL) || g.turn >= g.opts.turns) return finish(g);
  g.need = g.turn % 2 ? fill(g, () => ({ n: 0, at: [] })) : range(g.n).map(i => reinforce(g, i));
  g.sites = fill(g, null);
  if (g.need.some(x => x.n)) go(g, "build", now); else newTurn(g, now);
}
function build(g, now) {
  g.need.forEach((x, i) => {
    if (g.gone[i]) return;
    const free = c => g.fleet[c] < 0, want = (g.sites[i] || []).filter(free);
    const rest = shuffle(x.at.filter(c => free(c) && !want.includes(c))).sort((a, b) => isCapital(b) - isCapital(a));
    [...want, ...rest].slice(0, x.n).forEach(c => { g.fleet[c] = i; g.own[c] = i; });
  });
  newTurn(g, now);
}

function advance(g, now) {
  if (g.phase === "brief") newTurn(g, now);
  else if (g.phase === "talk") go(g, "orders", now);
  else if (g.phase === "orders") reveal(g, now);
  else if (g.phase === "reveal") afterReveal(g, now);
  else if (g.phase === "build") build(g, now);
}
/** Tous les présents ont fini ? Un joueur sans flotte n'a pas d'ordre à donner. */
function gather(g, now) {
  const p = here(g); if (!p.length || g.phase === "end") return;
  const done = i => g.ready[i] || (g.phase === "orders" && !fleets(g, i)) || (g.phase === "build" && !g.need[i].n);
  if (p.every(done)) advance(g, now);
}

/** L'ordre est-il possible pour la flotte du nuage c ? */
export function legal(g, c, k, to) {
  if (k === "h") return to === c;
  if (!near(g.n)[c].includes(to)) return false;
  return k === "m" ? to !== g.storm : k === "s" && g.fleet[to] >= 0;
}

/** Applique le geste du joueur i. Renvoie false s'il est refusé, "moi" s'il ne concerne que lui. */
export function act(g, i, m, now = Date.now()) {
  if (g.paused || g.gone[i] || m.p !== g.phase || m.r !== g.turn) return false;
  const cell = v => Number.isInteger(v) && v >= 0 && v < g.fleet.length, plan = g.phase === "talk" || g.phase === "orders";
  if (m.t === "order" && plan && cell(m.c) && cell(m.to) && g.fleet[m.c] === i && legal(g, m.c, m.k, m.to) && !(g.phase === "orders" && g.ready[i])) { g.plan[m.c] = { k: m.k, to: m.to }; return "moi"; }
  if (m.t === "ready" && g.phase !== "build" && g.phase !== "end" && typeof m.v === "boolean") { g.ready[i] = m.v; gather(g, now); return true; }
  if (m.t === "build" && g.phase === "build" && !g.ready[i] && Array.isArray(m.at)) {
    const x = g.need[i], l = [...new Set(m.at)];
    if (l.length !== x.n || !x.n || !l.every(c => x.at.includes(c))) return false;
    g.sites[i] = l; g.ready[i] = true; gather(g, now); return true;
  }
  if (m.t === "say" && g.phase === "talk" && Number.isInteger(m.to) && m.to >= 0 && m.to < g.n && m.to !== i && !g.gone[m.to] && g.sent[i] < PER_TURN) {
    const x = clean(m.x, LETTER); if (!x) return false;
    g.sent[i]++; g.letters.push({ a: i, b: m.to, x, turn: g.turn }); g.letters = g.letters.slice(-400);
    return true;
  }
  return false;
}

/** Fait avancer la partie jusqu'à l'heure donnée. Renvoie true si les téléphones doivent être mis à jour. */
export function tick(g, now = Date.now()) {
  if (g.paused || g.phase === "end" || now < g.until) return false;
  advance(g, now); return true;
}
export const due = g => g.paused || g.phase === "end" ? 0 : g.until;

/** Un téléphone s'absente ou revient. À moins de deux téléphones, le temps s'arrête. */
export function presence(g, i, on, now = Date.now()) {
  if (g.gone[i] || g.off[i] === !on || g.phase === "end") return;
  g.off[i] = !on;
  const few = here(g).length < 2;
  if (few && !g.paused) g.paused = now;
  else if (!few && g.paused) { g.until += now - g.paused; g.paused = 0; }
  if (!g.paused) gather(g, now);
}
/** Personne ne bloque la partie : tout a une limite de temps, et une flotte sans ordre tient sa place. */
export const waitsFor = () => false;

/** Départ définitif : ses flottes disparaissent et ses nuages redeviennent libres. À moins de deux joueurs, la partie s'arrête. */
export function drop(g, i, now = Date.now()) {
  if (g.phase === "end" || g.gone[i]) return;
  g.gone[i] = g.off[i] = true;
  cells(g).forEach(c => { if (g.fleet[c] === i) { g.fleet[c] = -1; delete g.plan?.[c]; } if (g.own[c] === i) g.own[c] = -1; });
  for (const c in g.plan) if (g.plan[c].k === "s" && g.fleet[g.plan[c].to] < 0) delete g.plan[c];   /* on ne soutient plus une flotte partie */
  if (g.gone.filter(x => !x).length < 2) return finish(g, "arret");
  if (here(g).length < 2) g.paused ||= now;
  else if (!g.paused) gather(g, now);
}

/** Ce que la place i a le droit de voir : jamais les ordres, les messages ni les renforts des autres avant la révélation. */
export function view(g, i, now = Date.now()) {
  const adj = near(g.n), me = i >= 0;
  const v = {
    phase: g.phase, turn: g.turn, turns: g.opts.turns, goal: GOAL, paused: !!g.paused, left: g.until ? Math.max(0, (g.paused || now) < g.until ? g.until - (g.paused || now) : 0) : 0,
    span: g.phase === "talk" ? g.opts.talk * 1000 : TIME[g.phase] || 0,
    names: g.names, adj, bolt: cells(g).map(isBolt), cap: range(g.n).map(j => at(g.seat[j], 0)), own: g.own, fleet: g.fleet, storm: g.storm, gone: g.gone, ready: g.ready,
    rank: range(g.n).map(j => ({ e: bolts(g, j), c: clouds(g, j), f: fleets(g, j) })), renfort: g.turn % 2 ? 1 : 0
  };
  if (g.phase === "talk" || g.phase === "orders") v.plan = me ? Object.fromEntries(Object.entries(g.plan).filter(([c]) => g.fleet[c] === i)) : {};
  if (me) { v.letters = g.letters.filter(l => l.a === i || l.b === i); v.quota = PER_TURN - g.sent[i]; }
  if (g.phase === "reveal" || g.phase === "end") v.rep = g.rep;
  if (g.phase === "build") { v.need = g.need.map(x => x.n); v.sites = me ? g.sites[i] : null; if (me) Object.assign(v, { at: g.need[i].at, pirate: !!g.need[i].pirate }); }
  if (g.phase === "end") Object.assign(v, { result: g.result, winners: g.winners, curve: g.curve, stats: g.stats });
  return v;
}
