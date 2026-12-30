/*
 * Quatre-quarts. Phases : "write" (chacun écrit une étiquette par côté de son gâteau), puis pour chaque gâteau "guess" (les autres le reconstituent)
 * et "show" (solution et points), enfin "end". Avec deux fournées, on recommence une fois.
 * Un gâteau a quatre parts, une part a quatre mots. Côtés d'une part et du gâteau : 0 haut, 1 droite, 2 bas, 3 gauche.
 * Places : 0 en haut à gauche, 1 en haut à droite, 2 en bas à droite, 3 en bas à gauche, 4 l'assiette (part en trop).
 * La place k montre au bord ses côtés k et k-1 : l'étiquette du côté s relie donc les places s et s+1.
 * Mots : data/quatrequarts.json. Chaque phase a une limite de temps : un absent ne bloque jamais la partie.
 */
import data from "../../../data/quatrequarts.json" with { type: "json" };
import { seats, presence, quit, keepDeck, fill, all, here, due, lapse, shuffle, rnd, draw, clean } from "./commun.js";
export { presence, due };
export const min = 3, max = 6;
export const TIME = { normal: { write: 240_000, guess: 150_000, retry: 90_000 }, long: { write: 420_000, guess: 270_000, retry: 150_000 } }, SHOW = 60_000;
export const PART = 1, BONUS = 2, BEST = 4 * PART + BONUS, LEN = 18;
const W = data.items.map(x => x.text);

export function options(o) { return { rounds: o?.rounds === 2 ? 2 : 1, extra: o?.extra !== false, time: o?.time === "long" ? "long" : "normal" }; }

/** Mot du côté s d'une part tournée de r quarts de tour vers la droite. */
export const side = (w, r, s) => w[(s - r + 4) % 4];
/** Les deux mots que relie l'étiquette du côté s, une fois les quatre parts bien placées et non tournées. */
export const pair = (parts, s) => [side(parts[s], 0, s), side(parts[(s + 1) % 4], 0, s)];

const flat = s => s.normalize("NFD").replace(/œ/gi, "oe").replace(/[^a-zA-Z0-9]/g, "").toLowerCase();
/** Une étiquette = un seul mot, qui n'est pas déjà sur le gâteau (ni un mot de la même famille évidente). Renvoie la raison du refus, ou "". */
export function refusal(text, words) {
  const t = flat(text);
  if (/\s/.test(text)) return "espace";
  if (!t) return "vide";
  return words.some(w => { const x = flat(w); return x === t || Math.min(x.length, t.length) > 3 && (x.startsWith(t) || t.startsWith(x)); }) ? "gateau" : "";
}

export function start(n, opts, now = Date.now(), deck) {
  const g = { ...seats(n), opts, deck: keepDeck(deck).filter(k => k < W.length), round: -1, past: [], ver: 0 };
  write(g, now);
  return g;
}
function part(g, not) {
  const w = [];
  while (w.length < 4) { const x = W[draw(g.deck, W.length)]; if (!w.includes(x) && !not.includes(x)) w.push(x); }
  return w;
}
function write(g, now) {
  g.round++; g.phase = "write"; g.until = now + TIME[g.opts.time].write;
  g.cakes = fill(g, () => { const p = []; for (let k = 0; k < 4; k++) p.push(part(g, p.flat())); return p; });
  g.clues = fill(g, () => ["", "", "", ""]);
  g.ready = fill(g, false); g.now = null;
  g.queue = shuffle([...Array(g.n).keys()]);
}
/** Gâteau suivant ; celui d'un joueur qui n'a rien écrit est sauté. */
function next(g, now) {
  let i;
  do i = g.queue.shift(); while (i !== undefined && !g.clues[i].some(Boolean));
  if (i === undefined) {
    if (g.round + 1 < g.opts.rounds) return write(g, now);
    g.phase = "end"; g.until = 0; g.now = null; return;
  }
  /* Parts mélangées et tournées au hasard : home = place juste, need = quarts de tour pour la remettre droite. Ces deux valeurs restent sur le serveur. */
  const src = g.cakes[i].map((w, k) => ({ w, home: k }));
  if (g.opts.extra) src.push({ w: part(g, src.flatMap(p => p.w)), home: 4 });
  shuffle(src);
  const parts = src.map(p => { const need = rnd(4); return { w: [0, 1, 2, 3].map(s => side(p.w, (4 - need) % 4, s)), home: p.home, need }; });
  /* pas de cadeau : aucune part n'est déjà à sa place dans le bon sens */
  let at, rot;
  do { at = shuffle(parts.map((_, k) => k)); rot = parts.map(() => rnd(4)); } while (at.some((p, k) => k < 4 && parts[p].home === k && rot[p] === parts[p].need));
  g.now = { i, parts, at, rot, lock: [false, false, false, false], turn: 1, first: 0, ok: fill(g, false), last: null };
  g.ver++; g.phase = "guess"; g.until = now + TIME[g.opts.time].guess;
}
const right = c => [0, 1, 2, 3].map(k => c.parts[c.at[k]].home === k && c.rot[c.at[k]] === c.parts[c.at[k]].need);
const guessers = g => here(g).filter(i => i !== g.now.i);
/** Il faut plus de la moitié des joueurs présents pour goûter. */
export const needed = g => Math.floor(guessers(g).length / 2) + 1;
const agreed = g => guessers(g).filter(i => g.now.ok[i]).length;

function taste(g, now) {
  const c = g.now, ok = right(c), n = ok.filter(Boolean).length;
  g.ver++; c.ok = fill(g, false); c.last = null; c.lock = ok;
  if (n < 4 && c.turn === 1) { c.turn = 2; c.first = n; g.until = now + TIME[g.opts.time].retry; return; }
  const pts = n === 4 && c.turn === 1 ? BEST : n * PART;
  g.past.push({ i: c.i, round: g.round, pts, turn: c.turn, ok, clues: g.clues[c.i], parts: g.cakes[c.i] });
  g.ready = fill(g, false); g.phase = "show"; g.until = now + SHOW;
}
function onward(g, now) {
  if (g.phase === "guess") taste(g, now); else next(g, now);
}
function settle(g, now) {
  if (g.phase === "guess") { if (guessers(g).length && agreed(g) >= needed(g)) onward(g, now); }
  else if (g.phase !== "end" && all(g, g.ready)) onward(g, now);
}

/** m.v : version du plateau vue sur le téléphone, pour qu'une approbation ne compte pas pour un gâteau qui vient de changer. */
export function act(g, i, m, now = Date.now()) {
  if (g.gone[i] || g.paused || g.phase === "end") return false;
  if (g.phase === "write") {
    if (m.r !== g.round) return false;
    if (m.t === "clue" && Number.isInteger(m.s) && m.s >= 0 && m.s < 4) {
      const text = clean(m.v, LEN), why = text && refusal(text, g.cakes[i].flat());
      if (why) { g.clues[i][m.s] = ""; g.ready[i] = false; return { say: { t: "refus", s: m.s, why, v: text } }; }
      g.clues[i][m.s] = text; if (!text) g.ready[i] = false;
      return "moi";
    }
    if (m.t === "ready") {
      const on = !!m.on; if (g.ready[i] === on || on && !g.clues[i].every(Boolean)) return false;
      g.ready[i] = on; settle(g, now); return true;
    }
    return false;
  }
  if (g.phase === "guess") {
    const c = g.now, P = c.parts.length, free = p => Number.isInteger(p) && p >= 0 && p < P && !c.lock[c.at.indexOf(p)];
    if (i === c.i || m.c !== g.past.length) return false;
    /* les gestes nomment les parts, pas les places : deux joueurs peuvent donc toucher au gâteau en même temps */
    if (m.t === "swap" && free(m.a) && free(m.b) && m.a !== m.b) {
      const x = c.at.indexOf(m.a), y = c.at.indexOf(m.b); c.at[x] = m.b; c.at[y] = m.a; c.last = { by: i, p: [m.a, m.b] };
    } else if (m.t === "turn" && free(m.a)) { c.rot[m.a] = (c.rot[m.a] + 1) % 4; c.last = { by: i, p: [m.a] }; }
    else if (m.t === "ok") {
      if (m.on && m.v !== g.ver || c.ok[i] === !!m.on) return false;
      c.ok[i] = !!m.on; settle(g, now); return true;
    } else return false;
    g.ver++; c.ok = fill(g, false); return true;
  }
  if (m.t === "next" && m.c === g.past.length && !g.ready[i]) { g.ready[i] = true; settle(g, now); return true; }
  return false;
}
export function tick(g, now = Date.now()) {
  if (g.paused || g.phase === "end") return false;
  if (g.until && now >= g.until) { onward(g, now); return true; }
  const hit = lapse(g, now);
  if (hit) settle(g, now);
  return hit;
}
export const live = g => g.phase !== "end";
export const waitsFor = () => false;
export function drop(g, i, now = Date.now()) {
  if (g.phase === "end" || g.gone[i]) return;
  if (quit(g, i, now) < 2) { g.phase = "end"; g.until = 0; g.now = null; g.stop = true; } else settle(g, now);
}

/** Pendant "write", chacun ne voit que son gâteau. Pendant "guess", seul l'auteur sait quelles parts sont justes. */
export function view(g, i, now = Date.now()) {
  const v = {
    phase: g.phase, round: g.round, rounds: g.opts.rounds, extra: g.opts.extra, paused: !!g.paused, gone: g.gone, away: g.off.map(o => o !== 0),
    left: g.until ? Math.max(0, g.until - (g.paused || now)) : 0, no: g.past.length, best: BEST,
    pts: g.past.reduce((a, p) => a + p.pts, 0), score: g.past.map(p => ({ i: p.i, pts: p.pts }))
  };
  if (g.phase === "write") Object.assign(v, { parts: g.cakes[i], clues: g.clues[i], ready: g.ready });
  if (g.phase === "guess") {
    const c = g.now;
    Object.assign(v, { who: c.i, words: c.parts.map(p => p.w), at: c.at, rot: c.rot, lock: c.lock, turn: c.turn, first: c.first, ok: c.ok, need: needed(g), clues: g.clues[c.i], last: c.last, ver: g.ver, next: g.queue.length });
    if (i === c.i) { v.good = right(c); v.parts = g.cakes[i]; }
  }
  if (g.phase === "show") {
    const c = g.now;
    Object.assign(v, { who: c.i, res: g.past.at(-1), words: c.parts.map(p => p.w), at: c.at, rot: c.rot, ready: g.ready, next: g.queue.some(k => g.clues[k].some(Boolean)) || g.round + 1 < g.opts.rounds });
  }
  if (g.phase === "end") Object.assign(v, { past: g.past, stop: !!g.stop });
  return v;
}
