/*
 * Téléphone dessiné, chacun son téléphone : une chaîne par joueur, et tout le monde travaille en même temps.
 * À l'étape s, le joueur i s'occupe de la chaîne (i - s). Comme sur un seul téléphone : à un nombre pair de joueurs, on commence par
 * dessiner une phrase tirée au sort ; à un nombre impair, par inventer une phrase. Chaque chaîne finit donc par une devinette.
 * Phases : "pick" (nombre pair : découvrir ou changer sa phrase), "play", "show" (révélation), "end".
 * Maillon : { by, text }, { by, pic } ou { by, miss: "pic" | "text" }. Les dessins sont rangés hors de l'état, sous la clé « pic<numéro> »,
 * et envoyés une seule fois, à la demande ({ t: "see" }) : l'état reste léger.
 */
import data from "../../../data/telephone.json" with { type: "json" };
import { seats, presence, lapse, due, quit, draw, keepDeck, fill, all, here, clean, pick } from "./commun.js";
export { presence, due };
export const min = 4, max = 8, heavy = 33_000;   /* heavy : taille maximale d'un message, donc d'un dessin */
export const PICK = 30_000, GUESS = 60_000, LATE = 4000;   /* LATE : le temps que le dessin arrive une fois le chrono fini */
const WORDS = data.items.map(x => x.text);

export function options(o) { return { sec: [30, 45, 75].includes(o?.sec) ? o.sec : 45 }; }

const even = g => g.n % 2 === 0;
const drawing = g => g.step % 2 === (even(g) ? 0 : 1);
const chainOf = (g, i) => g.chains[(i - g.step % g.n + g.n) % g.n];
const lastText = c => c.findLast(l => l.text)?.text;

export function start(n, opts, now = Date.now(), deck) {
  const g = { ...seats(n), opts, deck: keepDeck(deck), step: 0, seq: 0, c: 0, k: 0 };
  g.done = fill(g, false); g.st = fill(g, () => ({ m: 1, dessins: 0, devinettes: 0, phrases: 0 }));
  g.chains = fill(g, () => even(g) ? [{ by: -1, text: WORDS[draw(g.deck, WORDS.length)] }] : []);
  if (even(g)) { g.phase = "pick"; g.until = now + PICK; } else play(g, now);
  return g;
}
function play(g, now) { g.phase = "play"; g.done = fill(g, false); g.until = now + (drawing(g) ? g.opts.sec * 1000 + 1500 : GUESS) + LATE; }

/** Fin de l'étape : ceux qui n'ont rien rendu laissent un maillon vide. */
function close(g, now) {
  g.done.forEach((ok, i) => { if (!ok) blank(g, i); });
  if (++g.step < g.n) play(g, now); else { g.phase = "show"; g.until = 0; g.c = 0; g.k = 1; }
}
function blank(g, i) {
  const c = chainOf(g, i);
  c.push(c.length || drawing(g) ? { by: i, miss: drawing(g) ? "pic" : "text" } : { by: -1, text: pick(WORDS) });   /* une chaîne ne commence jamais sans phrase */
}
function gather(g, now) { if (g.phase === "pick" && all(g, g.done)) play(g, now); else if (g.phase === "play" && all(g, g.done)) close(g, now); }

/** Un trait = couleur, épaisseur, puis quatre caractères par point (voir pack dans games/telephone/telephone.js). */
const isDrawing = d => typeof d === "string" && d.length > 0 && d.length <= 32_000 && d.split(".").every(s => /^[0-6][01](?:[0-9a-z]{4})+$/.test(s));
const leads = (g, i, m) => { const s = g.c; return i === s || (m.boss && (g.off[s] !== 0 || g.gone[s])); };

export function act(g, i, m, now = Date.now()) {
  if (m.t === "see") return Number.isInteger(m.id) && sees(g, i, m.id) ? { give: "pic" + m.id, id: m.id } : false;
  if (g.phase === "pick" && !g.done[i]) {
    if (m.t === "other") { g.chains[i][0].text = WORDS[draw(g.deck, WORDS.length)]; return "moi"; }
    if (m.t === "ready") { g.done[i] = true; gather(g, now); return true; }
  }
  if (g.phase === "play" && m.step === g.step && !g.done[i]) {
    const c = chainOf(g, i); let out = true;
    if (m.t === "none") blank(g, i);
    else if (m.t === "pic" && drawing(g) && isDrawing(m.d)) { const id = ++g.seq; c.push({ by: i, pic: id }); g.st[i].dessins++; out = { keep: { ["pic" + id]: m.d } }; }
    else if (m.t === "text" && !drawing(g)) {
      const t = clean(m.d, 70); if (t.replace(/[^\p{L}\p{N}]/gu, "").length < 2) return false;
      g.st[i][c.length ? "devinettes" : "phrases"]++; c.push({ by: i, text: t.charAt(0).toUpperCase() + t.slice(1) });
    } else return false;
    g.done[i] = true; gather(g, now); return out;
  }
  if (g.phase === "show" && m.t === "more" && m.c === g.c && m.k === g.k && leads(g, i, m)) {
    if (g.k < g.chains[g.c].length) g.k++; else if (g.c < g.n - 1) { g.c++; g.k = 1; } else g.phase = "end";
    return true;
  }
  return false;
}

export function tick(g, now = Date.now()) {
  if (g.paused || g.phase === "end") return false;
  const hit = lapse(g, now);
  if (g.until && now >= g.until) { if (g.phase === "pick") play(g, now); else close(g, now); return true; }
  if (hit) gather(g, now);
  return hit;
}
export const waitsFor = () => false;
export function drop(g, i, now = Date.now()) {
  if (g.phase === "end" || g.gone[i]) return;
  if (quit(g, i, now) < 2) { g.phase = "end"; g.until = 0; g.stop = true; } else gather(g, now);
}

const shown = g => g.phase === "show" ? g.chains[g.c].slice(0, g.k) : [];
function sees(g, i, id) {
  if (g.phase === "play" && !drawing(g) && !g.done[i]) return chainOf(g, i).at(-1)?.pic === id;
  return shown(g).some(l => l.pic === id);
}

/** Chacun ne voit que le dernier maillon de la chaîne qu'il a en main, puis la révélation, un maillon à la fois. */
export function view(g, i, now = Date.now()) {
  const v = { phase: g.phase, step: g.step, steps: g.n, done: g.done, away: g.off.map((o, k) => o < 0 || g.gone[k]) };
  if (g.phase === "pick") { v.text = g.chains[i][0].text; v.left = Math.max(0, g.until - now); }
  if (g.phase === "play") {
    v.left = Math.max(0, g.until - LATE - now);
    if (!g.done[i]) {
      const c = chainOf(g, i), l = c.at(-1);
      v.task = drawing(g) ? { k: "draw", text: lastText(c) } : l ? { k: "guess", pic: l.pic || 0 } : { k: "invent" };
    }
  }
  if (g.phase === "show") { v.c = g.c; v.k = g.k; v.len = g.chains[g.c].length; v.links = shown(g); }
  if (g.phase === "end") { v.stop = !!g.stop; v.book = g.chains.map(c => [c[0]?.text, lastText(c)]); v.st = g.st; }
  return v;
}
