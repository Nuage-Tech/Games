/*
 * Allume-ciel : règles côté serveur, coopératif. Aucun accès au réseau ni au stockage.
 * Soixante étoiles, numérotées de 1 à 60. Chacun voit celles des autres, jamais les siennes.
 * Phases : "turn" (le joueur g.turn agit), "rise" (une étoile monte, les autres peuvent l'arrêter), puis "end".
 * Tout coûte des tours, et l'aube arrive quand il n'y en a plus : g.left.
 */
import { CIEL } from "./allumeciel-ciel.js";
import { shuffle, seats, here, isSeat, presence as seen, lapse, due as dueAt, quit } from "./commun.js";
export const min = 2, max = 5;

export const STARS = 60, FAULT = 2;                /* tours perdus en plus quand une étoile s'éteint */
const HAND = { 2: 5, 3: 5, 4: 4, 5: 4 }, COMETS = 2, COMETS_MAX = 3;
const RISE = 6000, QUICK = 1800;                   /* montée d'une étoile : le temps de l'arrêter, ou sans comète */
/* tours avant l'aube : par étoile à allumer, selon le niveau, plus quelques tours pour lancer la partie */
export const PACE = [2.4, 2, 1.6], EXTRA = 3;
/* tailles des constellations tirées, selon la durée */
const SKY = { 3: [[4, 5], [6], [7]], 4: [[4, 5], [5, 6], [7], [7, 8]] };

/** sky : nombre de constellations. level : 0 longue nuit, 1 normale, 2 courte. */
export function options(o) { return { sky: [3, 4].includes(o?.sky) ? o.sky : 4, level: [0, 1, 2].includes(o?.level) ? o.level : 1 }; }

const every = Array.from({ length: STARS }, (_, k) => k + 1);
const card = v => ({ v, can: every.slice(), to: [] });   /* can : nombres encore possibles d'après les indices ; to : constellations montrées */

export function start(n, opts, now = Date.now()) {
  const g = { ...seats(n), opts, deck: null, phase: "turn", comets: COMETS, seq: 0, ev: [], up: null, result: "" };
  g.pile = shuffle(every.slice());
  const bag = shuffle(CIEL.map((_, k) => k));
  g.sky = SKY[opts.sky].map(sizes => {
    const k = bag.splice(bag.findIndex(x => sizes.includes(CIEL[x].p.length)), 1)[0];
    return { k, flip: Math.random() < .5, at: Array(CIEL[k].p.length).fill(0), done: false };
  });
  /* une première étoile par constellation, à la place qui lui convient le mieux */
  g.sky.forEach(c => { const v = g.pile.pop(), rank = c.at.map((_, i) => Math.abs(share(c, i) - v / (STARS + 1))); c.at[rank.indexOf(Math.min(...rank))] = v; });
  g.hands = Array.from({ length: n }, () => Array.from({ length: HAND[n] }, () => card(g.pile.pop())));
  g.total = g.sky.reduce((s, c) => s + c.at.length, 0);
  g.left = g.night = Math.round((g.total - g.sky.length) * PACE[opts.level]) + EXTRA;
  g.st = Array.from({ length: n }, () => ({ lit: 0, miss: 0, told: 0, saved: 0 }));
  g.turn = Math.floor(Math.random() * n);
  return g;
}

/* ---------- Le ciel ---------- */
/** Traits d'une constellation, du plus petit au plus grand. flip : le sens est inversé une fois sur deux. */
export const links = c => CIEL[c.k].l.map(([a, b]) => c.flip ? [b, a] : [a, b]);
/** Étoiles avant (d = 1) ou après (d = 0) la place i, avec leur distance la plus longue. */
function chain(c, i, d) {
  const L = links(c), far = new Map(), walk = (x, n) => L.forEach(l => { if (l[d] === x && (far.get(l[1 - d]) || 0) < n) { far.set(l[1 - d], n); walk(l[1 - d], n + 1); } });
  walk(i, 1); return far;
}
const longest = m => Math.max(0, ...m.values());
const share = (c, i) => { const a = longest(chain(c, i, 1)), b = longest(chain(c, i, 0)); return (a + 1) / (a + b + 2); };
/** Nombres acceptés à la place i : [plus petit, plus grand]. */
export function span(c, i) {
  let lo = 1, hi = STARS;
  for (const x of chain(c, i, 1).keys()) if (c.at[x]) lo = Math.max(lo, c.at[x] + 1);
  for (const x of chain(c, i, 0).keys()) if (c.at[x]) hi = Math.min(hi, c.at[x] - 1);
  return [lo, hi];
}
/** Places libres d'une constellation où ce nombre peut aller. */
export const spots = (c, v) => c.at.flatMap((x, i) => { if (x) return []; const [lo, hi] = span(c, i); return v >= lo && v <= hi ? [i] : []; });
const litAt = (g, v) => g.sky.some(c => c.at.includes(v));

/* ---------- Tours ---------- */
function note(g, k, x) { g.ev.push({ id: ++g.seq, k, ...x }); if (g.ev.length > 12) g.ev.shift(); }
function finish(g, why) { g.result = why; g.phase = "end"; g.until = 0; g.up = null; }
/** Au joueur suivant parmi ceux que la partie attend. */
function pass(g) { const p = here(g); for (let k = 1; k <= g.n; k++) { const i = (g.turn + k) % g.n; if (p.includes(i)) { g.turn = i; return; } } }
function spend(g, n) {
  g.left = Math.max(0, g.left - n);
  if (g.sky.every(c => c.done)) return finish(g, "ciel");
  if (!g.left) return finish(g, "aube");
  g.phase = "turn"; g.until = 0; g.up = null; pass(g);
}
function draw(g, i, h) { g.hands[i].splice(h, 1); g.hands[i].push(card(g.pile.pop())); }
/** Une étoile éteinte retourne dans la pioche : aucun nombre n'est perdu pour de bon. */
function back(g, v) { g.pile.splice(Math.floor(Math.random() * (g.pile.length + 1)), 0, v); }

/** L'étoile arrive en haut : elle s'allume si l'ordre est respecté. */
function settle(g) {
  const { i, h, c, s, v } = g.up, sky = g.sky[c], [lo, hi] = span(sky, s), fine = v >= lo && v <= hi;
  draw(g, i, h);
  if (!fine) { back(g, v); g.st[i].miss++; note(g, "rate", { i, c, s, v, lo, hi }); return spend(g, 1 + FAULT); }
  const old = sky.at[s]; if (old) back(g, old);
  sky.at[s] = v; g.st[i].lit++; note(g, "allume", { i, c, s, v, old });
  if (!sky.done && sky.at.every(Boolean)) {
    /* constellation terminée : une comète, et chacun découvre sa plus ancienne étoile encore inconnue */
    sky.done = true; g.comets = Math.min(COMETS_MAX, g.comets + 1);
    g.hands.forEach(H => { const x = H.find(k => k.can.length > 1); if (x) x.can = [x.v]; });
    note(g, "finie", { i, c });
  }
  spend(g, 1);
}

/** Applique le geste du joueur i. m.q : dernier événement connu du téléphone, un appui en double ne compte pas. */
export function act(g, i, m, now = Date.now()) {
  if (g.phase === "end" || g.paused || g.gone[i] || m.q !== g.seq) return false;
  if (m.t === "stop") {
    if (g.phase !== "rise" || i === g.up.i || !g.comets) return false;
    const { i: who, h, c, s } = g.up;
    g.comets--; g.st[i].saved++; g.phase = "turn"; g.until = 0; g.up = null; note(g, "comete", { i, to: who, h, c, s }); return true;   /* le tour n'est pas perdu : il choisit autre chose */
  }
  if (g.phase !== "turn" || i !== g.turn) return false;
  const mine = Number.isInteger(m.h) && g.hands[i][m.h], c = Number.isInteger(m.c) && g.sky[m.c];
  if (m.t === "light") {
    if (!mine || !c || !Number.isInteger(m.s) || !(m.s in c.at)) return false;
    g.up = { i, h: m.h, c: m.c, s: m.s, v: mine.v }; g.phase = "rise"; g.until = now + (g.comets ? RISE : QUICK); note(g, "monte", { i, h: m.h, c: m.c, s: m.s }); return true;
  }
  if (m.t === "drop") { if (!mine) return false; draw(g, i, m.h); back(g, mine.v); note(g, "file", { i, v: mine.v }); spend(g, 1); return true; }
  if (!isSeat(g, m.to) || m.to === i || g.gone[m.to]) return false;
  const H = g.hands[m.to];
  if (m.t === "compare") {
    if (!Number.isInteger(m.v) || !litAt(g, m.v) || !H.length) return false;
    const less = []; H.forEach((x, h) => { const low = x.v < m.v; if (low) less.push(h); x.can = x.can.filter(k => low ? k < m.v : k > m.v); });
    g.st[i].told++; note(g, "compare", { i, to: m.to, v: m.v, less, n: H.length }); spend(g, 1); return true;
  }
  if (m.t === "point") {
    const x = Number.isInteger(m.h) && H[m.h], free = x && c ? spots(c, x.v) : []; if (!free.length) return false;
    x.can = x.can.filter(k => spots(c, k).length); if (!x.to.includes(m.c)) x.to.push(m.c);
    g.st[i].told++; note(g, "montre", { i, to: m.to, h: m.h, c: m.c }); spend(g, 1); return true;
  }
  return false;
}

/* ---------- Temps et absences ---------- */
/** Si c'est le tour d'un absent, on passe au suivant sans perdre de temps. */
function skip(g) { if (g.phase === "turn" && here(g).length && !here(g).includes(g.turn)) pass(g); }
export function tick(g, now = Date.now()) {
  if (g.phase === "end" || g.paused) return false;
  let hit = lapse(g, now); if (hit) skip(g);
  if (g.phase === "rise" && now >= g.until) { settle(g); hit = true; }
  return hit;
}
export const due = dueAt;
export function presence(g, i, on, now = Date.now()) { seen(g, i, on, now); if (on) skip(g); }
/** Personne ne bloque la partie : le tour d'un absent passe au suivant. */
export const waitsFor = () => false;
/** Départ définitif : ses étoiles retournent dans la pioche. Seul, on ne peut pas continuer. */
export function drop(g, i, now = Date.now()) {
  if (g.phase === "end" || g.gone[i]) return;
  if (g.up?.i === i) { g.up = null; g.phase = "turn"; g.until = 0; }
  const rest = quit(g, i, now);
  g.pile.push(...g.hands[i].map(x => x.v)); shuffle(g.pile); g.hands[i] = [];
  note(g, "part", { i });
  if (rest < 2) return finish(g, "arret");
  skip(g);
}

/* ---------- Ce que voit chacun ---------- */
/** [1, 2, 3, 7] devient [[1, 3], [7, 7]] */
const ranges = a => a.reduce((r, v) => { const l = r.at(-1); if (l && v === l[1] + 1) l[1] = v; else r.push([v, v]); return r; }, []);
/** Ce que la place i a le droit de voir : jamais ses propres nombres, ni celui de l'étoile qui monte si c'est la sienne. */
export function view(g, i, now = Date.now()) {
  const over = g.phase === "end";
  return {
    phase: g.phase, q: g.seq, turn: g.turn, left: g.left, night: g.night, comets: g.comets, ev: g.ev, total: g.total, lit: g.sky.reduce((s, c) => s + c.at.filter(Boolean).length, 0),
    away: g.off.map((o, k) => o < 0 || g.gone[k]), gone: g.gone, paused: !!g.paused,
    sky: g.sky.map(c => ({ n: CIEL[c.k].n, p: CIEL[c.k].p, l: links(c), at: c.at, done: c.done, ok: c.at.map((_, s) => span(c, s)) })),
    up: g.up && { i: g.up.i, h: g.up.h, c: g.up.c, s: g.up.s, ms: Math.max(0, g.until - (g.paused || now)), v: g.up.i === i ? 0 : g.up.v },
    hands: g.hands.map((H, k) => H.map(x => ({ v: k === i && !over ? 0 : x.v, can: ranges(x.can), to: x.to }))),
    ...(over && { result: g.result, st: g.st })
  };
}
