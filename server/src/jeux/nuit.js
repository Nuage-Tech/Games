/*
 * La Nuit la plus courte, chacun son téléphone : toute la nuit se joue en même temps, en secret.
 * Phases : "night" (découvrir sa carte, agir), "day" (débat minuté), "vote", "end".
 * mine : carte reçue par chaque joueur, puis les trois cartes du centre ; now : les mêmes places après la nuit.
 * Même ordre que sur un seul téléphone : on regarde les cartes d'origine, puis la pie échange, puis le lutin.
 */
import { seats, presence, lapse, due, quit, fill, all, here, pick, shuffle, isSeat } from "./commun.js";
export { presence, due };
export const min = 4, max = 10;
const CARDS = ["loup", "loup", "voyante", "pie", "lutin", "insomniaque", "villageois", "villageois", "villageois", "epouvantail", "loup", "villageois", "villageois"];

export function options(o) { return { min: [3, 5, 8].includes(o?.min) ? o.min : 5 }; }
export function start(n, opts) {
  const g = { ...seats(n), opts, phase: "night", mine: shuffle(CARDS.slice(0, n + 3)) };
  g.now = g.mine.slice(); g.moves = fill(g, null); g.done = fill(g, false); g.votes = fill(g, null); g.first = 0;
  return g;
}
const wolves = g => g.mine.slice(0, g.n).flatMap((k, i) => k === "loup" ? [i] : []);
/** Ce joueur a-t-il un choix à faire cette nuit ? */
const needs = (g, i) => { const k = g.mine[i]; return k === "loup" ? wolves(g).length === 1 : ["voyante", "pie", "lutin"].includes(k); };
/** Le choix est-il permis à ce rôle ? */
function legal(g, i, p) {
  if (!Array.isArray(p) || p.length > 2 || new Set(p).size !== p.length || !p.every(x => Number.isInteger(x) && x >= 0 && x < g.n + 3 && x !== i)) return false;
  const c = p.filter(x => x >= g.n).length, j = p.length - c, k = g.mine[i];
  return k === "loup" ? c === 1 && !j : k === "voyante" ? (c === 2 && !j) || (j === 1 && !c) : k === "pie" ? j === 1 && !c : k === "lutin" && j === 2 && !c;
}

function gather(g, now) {
  if (g.phase === "night" && all(g, g.done)) {
    const swap = (a, b) => { [g.now[a], g.now[b]] = [g.now[b], g.now[a]]; }, who = k => g.mine.slice(0, g.n).indexOf(k), pie = who("pie"), lutin = who("lutin");
    if (pie >= 0 && g.moves[pie]) swap(pie, g.moves[pie][0]);
    if (lutin >= 0 && g.moves[lutin]) swap(...g.moves[lutin]);
    g.phase = "day"; g.done = fill(g, false); g.first = pick(here(g)); g.until = now + g.opts.min * 60_000;
  } else if (g.phase === "day" && all(g, g.done)) vote(g);
  else if (g.phase === "vote" && all(g, g.votes.map(v => v !== null))) g.phase = "end";
}
function vote(g) { g.phase = "vote"; g.until = 0; }

export function act(g, i, m, now = Date.now()) {
  if (m.t === "act" && g.phase === "night" && needs(g, i) && !g.moves[i] && legal(g, i, m.p)) { g.moves[i] = m.p; return "moi"; }
  if (m.t === "ready" && m.p === g.phase && (g.phase === "night" || g.phase === "day") && !g.done[i]) {
    if (g.phase === "night" && needs(g, i) && !g.moves[i]) return false;
    g.done[i] = true; gather(g, now); return true;
  }
  if (m.t === "vote" && g.phase === "vote" && g.votes[i] === null && isSeat(g, m.i) && m.i !== i) { g.votes[i] = m.i; gather(g, now); return true; }
  return false;
}
export function tick(g, now = Date.now()) {
  if (g.paused || g.phase === "end") return false;
  const hit = lapse(g, now);
  if (g.until && now >= g.until) { vote(g); return true; }
  if (hit) gather(g, now);
  return hit;
}
export const waitsFor = () => false;
export function drop(g, i, now = Date.now()) {
  if (g.phase === "end" || g.gone[i]) return;
  if (quit(g, i, now) < 3) { g.phase = "end"; g.until = 0; g.stop = true; } else gather(g, now);
}

/** Ce que le joueur i a vu cette nuit : [[place, carte], …]. L'insomniaque ne voit sa carte qu'au matin. */
function saw(g, i) {
  const k = g.mine[i], p = g.moves[i];
  if (k === "insomniaque") return g.phase === "night" ? null : [[i, g.now[i]]];
  return p && (k === "lutin" ? p.map(x => [x, null]) : p.map(x => [x, g.mine[x]]));
}
export function view(g, i, now = Date.now()) {
  const v = { phase: g.phase, away: g.off.map((o, k) => o < 0 || g.gone[k]), pool: g.mine.slice().sort() };
  if (g.phase !== "end") {
    v.role = g.mine[i]; v.pack = v.role === "loup" ? wolves(g) : null; v.saw = saw(g, i); v.needs = needs(g, i);
  }
  /* la nuit, seul le nombre de joueurs prêts est donné : savoir qui traîne trahirait un rôle */
  if (g.phase === "night") { v.mineDone = g.done[i]; v.count = here(g).filter(x => g.done[x]).length; v.of = here(g).length; }
  if (g.phase === "day") { v.done = g.done; v.first = g.first; v.left = Math.max(0, g.until - now); }
  if (g.phase === "vote") v.done = g.votes.map(x => x !== null);
  if (g.phase === "end") Object.assign(v, { stop: !!g.stop, mine: g.mine, now: g.now, votes: g.votes, moves: g.moves });
  return v;
}
