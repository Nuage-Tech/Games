/*
 * Mots en l'air. Tout le monde complète la même phrase, les réponses sèchent sur une corde à linge sans leur auteur, et chacun accroche ses pinces à ses préférées.
 * Phases : "write" (réponses secrètes), "vote" (trois pinces à placer), "show" (auteurs et points), puis "end". Chacune a une limite de temps.
 * Chaque joueur reçoit aussi, en secret, un mot à placer : des points en plus si sa réponse le contient et reçoit au moins une pince.
 * Phrases et mots : data/motsenlair.json.
 */
import data from "../../../data/motsenlair.json" with { type: "json" };
import { seats, presence, lapse, due, quit, fill, all, draw, shuffle, clean } from "./commun.js";
export { presence, due };
export const min = 3, max = 8;
export const WRITE = 90_000, VOTE = 30_000, READ = 7_000, SHOW = 30_000;   /* READ : temps de lecture ajouté par réponse */
export const PEGS = 3, BONUS = 2, LONG = 60, SWAPS = 1;
const CARDS = data.items, WORDS = data.words;

export function options(o) { return { n: [5, 8, 12].includes(o?.n) ? o.n : 8, x: o?.x === 2 ? 2 : 1 }; }

export function start(n, opts, now = Date.now(), deck) {
  /* deux pioches : phrases et mots à placer */
  const g = { ...seats(n), opts, deck: [0, 1].map(k => Array.isArray(deck?.[k]) ? deck[k] : []), no: 0, r: 0, score: Array(n).fill(0), log: [] };
  g.st = fill(g, () => ({ rep: 0, pinces: 0, mots: 0, seche: 0 }));
  round(g, now);
  return g;
}
const phase = (g, p, ms, now) => { g.phase = p; g.until = now + ms * g.opts.x; };
export const last = g => g.no === g.opts.n - 1;

function round(g, now) {
  g.words = fill(g, () => draw(g.deck[1], WORDS.length)); g.swaps = SWAPS;
  card(g, now);
}
function card(g, now) {
  g.r++; g.w = draw(g.deck[0], CARDS.length); g.ans = fill(g, null); g.list = [];
  phase(g, "write", WRITE, now);
}

const stem = s => s.replace(/(?<=..)[sx]$/, "");
const parts = s => s.toLowerCase().replace(/œ/g, "oe").replace(/æ/g, "ae").normalize("NFD").replace(/\p{M}/gu, "").split(/[^a-z0-9]+/).map(stem);
/** Le mot est-il dans la réponse ? Sans tenir compte des accents, des majuscules ni du pluriel. */
export const placed = (text, word) => parts(text).includes(parts(word)[0]);

/** Pinces qu'un joueur peut mettre sur une même réponse : deux au plus, sauf s'il n'a qu'une seule réponse à juger. */
export const cap = (g, i) => g.list.filter(c => c.by !== i).length > 1 ? 2 : PEGS;

function vote(g, now) {
  g.list = shuffle(g.ans.flatMap((t, by) => t ? [{ t, by }] : []));
  g.list.forEach((c, k) => { c.k = k; });      /* place sur la corde : chaque réponse garde son linge une fois la liste triée */
  g.pins = fill(g, null);
  if (g.list.length < 2) show(g, now); else phase(g, "vote", VOTE + READ * g.list.length, now);
}
function show(g, now) {
  const x = last(g) ? 2 : 1; g.gain = fill(g, 0);
  g.list.forEach((c, k) => {
    c.n = g.pins.reduce((a, p) => a + (p?.[k] || 0), 0);
    c.from = g.pins.flatMap((p, i) => p?.[k] ? [i] : []);
    c.word = placed(c.t, WORDS[g.words[c.by]]);
    c.pts = (c.n + (c.word && c.n ? BONUS : 0)) * x;
    g.gain[c.by] = c.pts; g.score[c.by] += c.pts;
    const s = g.st[c.by]; s.rep++; s.pinces += c.n; if (c.word && c.n) s.mots++;
    if (c.n) g.log.push({ w: g.w, t: c.t, by: c.by, n: c.n });
  });
  g.list.sort((a, b) => b.pts - a.pts || b.n - a.n);
  g.next = fill(g, false); phase(g, "show", SHOW, now);
}
function onward(g, now) {
  if (g.phase === "write") vote(g, now);
  else if (g.phase === "vote") show(g, now);
  else if (last(g)) { g.phase = "end"; g.until = 0; }
  else { g.no++; round(g, now); }
}
/** À appeler quand quelqu'un a fini ou n'est plus attendu. */
function settle(g, now) {
  const done = { write: g.ans.map(a => a !== null), vote: g.pins?.map(Boolean), show: g.next }[g.phase];
  if (done && all(g, done)) onward(g, now);
}

/** m.r : numéro de la phrase vue sur le téléphone, pour ignorer un geste arrivé trop tard. */
export function act(g, i, m, now = Date.now()) {
  if (m.r !== g.r || g.gone[i] || g.paused || g.phase === "end") return false;
  if (g.phase === "write" && g.ans[i] === null) {
    if (m.t === "other" && g.swaps && g.ans.every(a => a === null)) { g.swaps--; card(g, now); return true; }
    if (m.t === "dry") { g.ans[i] = ""; g.st[i].seche++; settle(g, now); return true; }
    if (m.t === "ans") {
      const t = clean(m.d, LONG);
      if (!/[\p{L}\p{N}\p{Extended_Pictographic}]/u.test(t)) return { say: { t: "dit", r: g.r, why: "vide" } };
      g.ans[i] = t; settle(g, now); return true;
    }
  }
  if (g.phase === "vote" && m.t === "pins" && !g.pins[i] && Array.isArray(m.d) && m.d.length === g.list.length) {
    const top = cap(g, i), sum = m.d.reduce((a, v) => a + v, 0);
    if (!m.d.every((v, k) => Number.isInteger(v) && v >= 0 && v <= (g.list[k].by === i ? 0 : top)) || sum < 1 || sum > PEGS) return false;
    g.pins[i] = m.d; settle(g, now); return true;
  }
  if (g.phase === "show" && m.t === "next" && !g.next[i]) { g.next[i] = true; settle(g, now); return true; }
  return false;
}
export function tick(g, now = Date.now()) {
  if (g.paused || g.phase === "end") return false;
  const hit = lapse(g, now);
  if (now >= g.until) { onward(g, now); return true; }
  if (hit) settle(g, now);
  return hit;
}
export const waitsFor = () => false;
export function drop(g, i, now = Date.now()) {
  if (g.phase === "end" || g.gone[i]) return;
  if (quit(g, i, now) < min) { g.phase = "end"; g.until = 0; } else settle(g, now);
}

const shown = ({ id, ...c }) => c;
/** Les auteurs, les mots à placer des autres et leurs pinces ne partent qu'à la phase "show". Pendant "write", on ne voit que qui a fini. */
export function view(g, i, now = Date.now()) {
  const v = {
    phase: g.phase, r: g.r, no: g.no, n: g.opts.n, last: last(g), score: g.score, left: g.until ? Math.max(0, g.until - (g.paused || now)) : 0,
    paused: !!g.paused, away: g.off.map((o, k) => o < 0 || g.gone[k]), gone: g.gone
  };
  if (g.phase === "end") {
    const best = g.log.slice().sort((a, b) => b.n - a.n).slice(0, 3);
    return Object.assign(v, { st: g.st, best: best.map(b => ({ card: shown(CARDS[b.w]), t: b.t, by: b.by, n: b.n })) });
  }
  v.card = shown(CARDS[g.w]);
  if (g.phase === "write") Object.assign(v, { word: WORDS[g.words[i]], mine: g.ans[i], done: g.ans.map(a => a !== null), swaps: g.ans.every(a => a === null) ? g.swaps : 0 });
  if (g.phase === "vote") Object.assign(v, { list: g.list.map(c => c.t), own: g.list.findIndex(c => c.by === i), cap: cap(g, i), pins: g.pins[i], done: g.pins.map(Boolean) });
  if (g.phase === "show") Object.assign(v, { list: g.list.map(c => ({ ...c, w: WORDS[g.words[c.by]] })), gain: g.gain, done: g.next });
  return v;
}
