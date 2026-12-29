/*
 * L'Intrus, chacun son téléphone : les manches s'enchaînent jusqu'à ce que la personne qui mène arrête.
 * Phases : "talk" (indices à voix haute, chacun garde son mot), "vote", "guess" (l'intrus démasqué cherche le mot), "show", "end".
 */
import data from "../../../data/intrus.json" with { type: "json" };
import { seats, presence, lapse, due, quit, draw, keepDeck, fill, all, here, pick, flat, clean, isSeat } from "./commun.js";
export { presence, due };
export const min = 3, max = 12, GUESS = 60_000;
export const PTS = { evade: 3, devine: 2, vu: 1, groupe: 1 };   /* intrus jamais démasqué ; mot deviné ; bon vote ; victoire du groupe */
const WORDS = data.items;

export const options = () => ({});
export function start(n, opts, now = Date.now(), deck) {
  const g = { ...seats(n), opts, deck: keepDeck(deck), r: 0 };
  g.score = fill(g, 0); round(g);
  return g;
}
function round(g) {
  const p = here(g);
  Object.assign(g, { phase: "talk", r: g.r + 1, w: draw(g.deck, WORDS.length), intr: pick(p), first: pick(p), ready: fill(g, false), votes: fill(g, null), win: null, said: "", gain: fill(g, 0), until: 0 });
}

const key = s => flat(s.trim().replace(/^(les?|la|l['’]|une?|des|du|de la|de l['’])\s*(?=\S{2})/i, "")).replace(/[sx]$/, "");
const KNOWN = new Set(WORDS.flatMap(x => [key(x.text), key(x.near)]));
/** Le mot est accepté sans article, au pluriel, ou avec une faute de frappe, sauf si c'est un autre mot du jeu (musée, fusée). */
export function matches(said, word) {
  const a = key(said), b = key(word);
  if (!a) return false;
  if (a === b || flat(said) === flat(word)) return true;
  if (KNOWN.has(a) || b.length < 5 || Math.abs(a.length - b.length) > 1) return false;
  let i = 0; while (i < a.length && a[i] === b[i]) i++;
  const x = a.slice(i), y = b.slice(i);
  return x.slice(1) === y || x === y.slice(1) || x.slice(1) === y.slice(1);
}

function gather(g, now) {
  if (g.phase === "talk" && all(g, g.ready)) g.phase = "vote";
  else if (g.phase === "vote" && all(g, g.votes.map(v => v !== null))) {
    const c = fill(g, 0); g.votes.forEach(v => { if (v !== null) c[v]++; });
    const top = Math.max(...c), caught = c[g.intr] === top && c.filter(x => x === top).length === 1;
    if (!caught) settle(g, "evade");
    else if (!here(g).includes(g.intr)) settle(g, "groupe");
    else { g.phase = "guess"; g.until = now + GUESS; }
  } else if (g.phase === "guess" && !here(g).includes(g.intr)) settle(g, "groupe");
}
/** win : "evade", "devine", "groupe", ou "parti" si l'intrus a quitté la partie (manche annulée). */
function settle(g, win) {
  g.win = win; g.until = 0; g.phase = "show";
  if (win === "parti") return;
  g.gain = fill(g, 0).map((_, i) => i === g.intr ? PTS[win === "groupe" ? "" : win] || 0 : (g.votes[i] === g.intr ? PTS.vu : 0) + (win === "groupe" && !g.gone[i] ? PTS.groupe : 0));
  g.gain.forEach((x, i) => { g.score[i] += x; });
}

export function act(g, i, m, now = Date.now()) {
  if (m.r !== g.r) return false;
  if (m.t === "ready" && g.phase === "talk" && !g.ready[i]) { g.ready[i] = true; gather(g, now); return true; }
  if (m.t === "vote" && g.phase === "vote" && g.votes[i] === null && isSeat(g, m.i) && m.i !== i) { g.votes[i] = m.i; gather(g, now); return true; }
  if (m.t === "guess" && g.phase === "guess" && i === g.intr) {
    g.said = clean(m.d, 40); settle(g, matches(g.said, WORDS[g.w].text) ? "devine" : "groupe"); return true;
  }
  if (g.phase === "show" && m.boss) {
    if (m.t === "next") { round(g); return true; }
    if (m.t === "stop") { g.phase = "end"; return true; }
  }
  return false;
}
export function tick(g, now = Date.now()) {
  if (g.paused || g.phase === "end") return false;
  const hit = lapse(g, now);
  if (g.until && now >= g.until) { settle(g, "groupe"); return true; }
  if (hit) gather(g, now);
  return hit;
}
export const waitsFor = () => false;
export function drop(g, i, now = Date.now()) {
  if (g.phase === "end" || g.gone[i]) return;
  if (quit(g, i, now) < min) { g.phase = "end"; g.until = 0; }
  else if (i === g.intr && g.phase !== "show") settle(g, "parti");
  else gather(g, now);
}

/** Le mot n'est jamais envoyé à l'intrus avant la révélation, ni le mot proche aux autres. */
export function view(g, i, now = Date.now()) {
  const w = WORDS[g.w], spy = i === g.intr, v = { phase: g.phase, r: g.r, spy, mot: spy ? w.near : w.text, first: g.first, away: g.off.map((o, k) => o < 0 || g.gone[k]) };
  if (g.phase === "talk") v.done = g.ready;
  if (g.phase === "vote") v.done = g.votes.map(x => x !== null);
  if (g.phase === "guess") { v.intr = g.intr; v.left = Math.max(0, g.until - now); }
  if (g.phase === "show") Object.assign(v, { intr: g.intr, text: w.text, near: w.near, votes: g.votes, win: g.win, said: g.said, gain: g.gain, score: g.score });
  if (g.phase === "end") v.score = g.score;
  return v;
}
