/*
 * Mytho Dico, chacun son téléphone. Phases : "write" (chacun invente), "vote", "truth" (la vraie définition, et les pièges), "end".
 * Même barème que sur un seul téléphone (games/baratin/baratin.js) : 2 points la vraie définition, 1 point par joueur piégé.
 */
import data from "../../../data/baratin.json" with { type: "json" };
import { seats, presence, lapse, due, quit, draw, keepDeck, fill, all, shuffle, clean } from "./commun.js";
export { presence, due };
export const min = 3, max = 8;
const WORDS = data.items, TRUE = 2, FOOL = 1;
const tidy = s => { s = s.replace(/\s+/g, " ").trim().replace(/[.\s]+$/, ""); return s.charAt(0).toUpperCase() + s.slice(1); };
const norm = s => s.normalize("NFD").replace(/[^a-zA-Z]/g, "").toLowerCase();

export function options(o) { return { n: [2, 3, 5].includes(o?.n) ? o.n : 3 }; }

export function start(n, opts, now = Date.now(), deck) {
  const g = { ...seats(n), opts, deck: keepDeck(deck), no: 0 };
  g.score = fill(g, 0); g.st = fill(g, () => ({ votes: 0, trouve: 0, pieges: 0 }));
  round(g);
  return g;
}
function round(g) { g.phase = "write"; g.w = draw(g.deck, WORDS.length); g.defs = fill(g, null); g.votes = fill(g, null); g.list = null; g.gain = null; }

function gather(g) {
  if (g.phase === "write" && all(g, g.defs)) {
    g.list = shuffle([{ t: tidy(WORDS[g.w].definition), by: -1 }, ...g.defs.flatMap((t, by) => t ? [{ t, by }] : [])]);
    g.phase = "vote";
  } else if (g.phase === "vote" && all(g, g.votes.map(v => v !== null))) {
    g.gain = fill(g, 0);
    g.votes.forEach((v, i) => {
      if (v === null) return;
      const by = g.list[v].by; g.st[i].votes++;
      if (by < 0) { g.gain[i] += TRUE; g.st[i].trouve++; } else { g.gain[by] += FOOL; g.st[by].pieges++; }
    });
    g.gain.forEach((x, i) => { g.score[i] += x; });
    g.phase = "truth";
  }
}

export function act(g, i, m) {
  if (g.phase === "write" && m.w === g.w) {
    if (m.t === "other" && !g.defs.some(Boolean)) { g.w = draw(g.deck, WORDS.length); return true; }
    if (m.t === "def" && !g.defs[i]) {
      const t = tidy(clean(m.d, 110)), n = norm(t), no = why => ({ say: { t: "dit", why } });
      if (n.length < 3) return no("court");
      if (n === norm(WORDS[g.w].definition)) return no("vraie");
      if (g.defs.some(d => d && norm(d) === n)) return no("pris");
      g.defs[i] = t; gather(g); return true;
    }
  }
  if (m.t === "vote" && g.phase === "vote" && m.w === g.w && g.votes[i] === null) {
    if (!Number.isInteger(m.i) || !g.list[m.i] || g.list[m.i].by === i) return false;
    g.votes[i] = m.i; gather(g); return true;
  }
  if (m.t === "next" && g.phase === "truth" && m.w === g.w && m.boss) { if (++g.no < g.opts.n) round(g); else g.phase = "end"; return true; }
  return false;
}
export function tick(g, now = Date.now()) {
  if (g.paused || g.phase === "end" || !lapse(g, now)) return false;
  gather(g); return true;
}
export const waitsFor = () => false;
export function drop(g, i, now = Date.now()) {
  if (g.phase === "end" || g.gone[i]) return;
  if (quit(g, i, now) < min) g.phase = "end"; else gather(g);
}

/** Avant la révélation, personne ne reçoit la vraie définition ni l'auteur des autres. */
export function view(g, i) {
  const w = WORDS[g.w], v = { phase: g.phase, no: g.no, n: g.opts.n, w: g.w, word: w.word, grammar: w.grammar, away: g.off.map((o, k) => o < 0 || g.gone[k]) };
  if (g.phase === "write") { v.done = g.defs.map(Boolean); v.mine = g.defs[i]; }
  if (g.phase === "vote") { v.done = g.votes.map(x => x !== null); v.list = g.list.map(d => d.t); v.own = g.list.findIndex(d => d.by === i); }
  if (g.phase === "truth") { v.list = g.list; v.votes = g.votes; v.gain = g.gain; }
  if (g.phase === "end") { v.score = g.score; v.st = g.st; }
  return v;
}
