/*
 * Un seul écho (coopératif). Un explorateur doit deviner un mot ; chacun des autres lui lance un indice d'un mot, et les indices identiques s'effacent.
 * Phases : "pick" (l'explorateur choisit une galerie), "write" (indices secrets), "check" (les autres comparent), "guess", "show", puis "end".
 * Chaque phase a une limite de temps : un absent ne bloque jamais la partie. Mots : data/echo.json, trois niveaux.
 */
import data from "../../../data/echo.json" with { type: "json" };
import { seats, presence, lapse, due, quit, here, keepDeck, fill, all, shuffle, clean } from "./commun.js";
export { presence, due };
export const min = 3, max = 8;
export const PICK = 20_000, WRITE = 60_000, CHECK = 40_000, GUESS = 60_000, SHOW = 20_000;
export const GAIN = [0, 2, 3, 4], FALL = 1;      /* cristaux gagnés selon le niveau, perdus après une mauvaise réponse */
export const SWAPS = 2, LONG = 18;               /* changements de mot par salle ; longueur d'un indice */
const WORDS = data.items;

export function options(o) { return { n: [6, 10, 14].includes(o?.n) ? o.n : 10, x: o?.x === 2 ? 2 : 1 }; }

export function start(n, opts, now = Date.now(), deck) {
  const g = { ...seats(n), opts, deck: keepDeck(deck), no: 0, r: 0, sum: 0, who: Math.floor(Math.random() * n) - 1, log: [], away: null };
  g.st = fill(g, () => ({ tours: 0, ok: 0, ind: 0, seuls: 0, brou: 0 }));
  round(g, now);
  return g;
}
/** Tire un mot du niveau l ; la pioche se remplit niveau par niveau. */
function pull(deck, l) {
  const of = k => WORDS[k]?.level === l;
  if (!deck.some(of)) deck.push(...shuffle(WORDS.map((_, k) => k).filter(of)));
  return deck.splice(deck.findLastIndex(of), 1)[0];
}
const phase = (g, p, ms, now) => { g.phase = p; g.until = now + ms * g.opts.x; };

/** Nouvelle salle : l'explorateur est le prochain joueur présent. */
function round(g, now) {
  const on = here(g);
  for (let k = 1; k <= g.n; k++) { const i = (g.who + k + g.n) % g.n; if (on.includes(i) || k === g.n) { g.who = i; break; } }
  g.r++; g.w = null; g.l = 0; g.swaps = SWAPS; g.said = ""; g.win = ""; g.by = null; g.list = [];
  phase(g, "pick", PICK, now);
}
function write(g, l, now) {
  g.l = l; g.w = pull(g.deck, l); g.clues = fill(g, null);
  g.per = here(g).filter(i => i !== g.who).length <= 2 ? 2 : 1;      /* deux indices chacun quand ils ne sont que deux */
  phase(g, "write", WRITE, now);
}
/** Tout le monde a fini, sans compter l'explorateur. */
const others = (g, done) => all(g, done.map((d, i) => d || i === g.who));

export const flat = s => String(s).toLowerCase().replace(/œ/g, "oe").replace(/æ/g, "ae").normalize("NFD").replace(/[^a-z0-9]/g, "");
/** Forme comparée : sans accent, sans majuscule, sans marque du pluriel. */
export const key = s => { const f = flat(s); return f.length > 3 ? f.replace(/(?<=[ae]u)x$|s$/, "") : f; };
/** Indice trop proche du mot : le mot lui-même, ou un mot long qui commence ou finit pareil. */
export function near(clue, word) {
  const a = key(clue), b = key(word), [s, l] = a.length < b.length ? [a, b] : [b, a];
  return a === b || (s.length >= 5 && (l.startsWith(s) || l.endsWith(s)));
}
const KNOWN = new Set(WORDS.map(w => key(w.text)));
/** Réponse acceptée : avec ou sans article, au pluriel, ou avec une seule faute si le mot a cinq lettres ou plus. */
export function matches(said, word) {
  const b = key(word), a = key(String(said).trim().replace(/^(l|d)['’]\s*|^(les?|la|une?|des|du)\s+/i, ""));
  if (!a) return false;
  if (a === b || key(said) === b) return true;
  if (KNOWN.has(a) || b.length < 5 || Math.abs(a.length - b.length) > 1) return false;
  let i = 0; while (i < a.length && a[i] === b[i]) i++;
  const x = a.slice(i), y = b.slice(i);
  return x.slice(1) === y || x === y.slice(1) || x.slice(1) === y.slice(1);
}

/** Fin de l'écriture : liste mélangée, et les indices identiques sont barrés. fix : strictement identiques, on ne peut pas les rétablir. */
function check(g, now) {
  g.list = shuffle(g.clues.flatMap((c, by) => (c || []).map(t => ({ t, by, cut: false, fix: false }))));
  const low = t => t.toLowerCase();
  g.list.forEach((c, k) => g.list.forEach((d, j) => { if (j !== k && key(c.t) === key(d.t)) { c.cut = true; c.fix ||= low(c.t) === low(d.t); } }));
  g.ok = fill(g, false);
  if (g.list.length) phase(g, "check", CHECK, now); else guess(g, now);
}
function guess(g, now) {
  g.list.forEach(c => { const s = g.st[c.by]; s.ind++; s[c.cut ? "brou" : "seuls"]++; });
  phase(g, "guess", GUESS, now);
}
/** win : "oui", "non" ou "passe". */
function show(g, win, now) {
  g.win = win; g.gain = win === "oui" ? GAIN[g.l] : win === "non" ? -Math.min(FALL, g.sum) : 0;
  g.sum += g.gain; g.st[g.who].tours++; if (win === "oui") g.st[g.who].ok++;
  g.log.push({ w: g.w, l: g.l, who: g.who, win }); g.next = fill(g, false);
  phase(g, "show", SHOW, now);
}
function onward(g, now) {
  if (g.phase === "pick") write(g, 1, now);
  else if (g.phase === "write") check(g, now);
  else if (g.phase === "check") guess(g, now);
  else if (g.phase === "guess") show(g, "passe", now);
  else { g.away = null; if (++g.no < g.opts.n) round(g, now); else { g.phase = "end"; g.until = 0; } }
}
/** À appeler quand quelqu'un a fini ou n'est plus attendu. */
function settle(g, now) {
  if (g.phase !== "show" && !here(g).includes(g.who) && here(g).length) { g.away = g.who; return round(g, now); }   /* explorateur absent : la salle est rejouée avec un autre */
  if (here(g).every(i => i === g.who) && g.phase !== "show") return;      /* plus que l'explorateur : le temps décide */
  if ((g.phase === "write" && others(g, g.clues)) || (g.phase === "check" && others(g, g.ok)) || (g.phase === "show" && all(g, g.next))) onward(g, now);
}

/** m.r : numéro du mot vu sur le téléphone, pour ignorer un geste arrivé trop tard. */
export function act(g, i, m, now = Date.now()) {
  if (m.r !== g.r || g.gone[i] || g.paused || g.phase === "end") return false;
  const me = i === g.who, no = why => ({ say: { t: "dit", r: g.r, why } });
  if (g.phase === "pick" && me && m.t === "pick" && [1, 2, 3].includes(m.l)) { write(g, m.l, now); return true; }
  if (g.phase === "write" && !me) {
    if (m.t === "other" && g.swaps && !g.clues.some(Boolean)) { g.swaps--; g.r++; write(g, g.l, now); return true; }
    if (m.t === "clue" && !g.clues[i] && Array.isArray(m.d)) {
      const l = m.d.slice(0, g.per).map(d => clean(d, LONG + 1));
      if (l.length < g.per || l.some(t => !flat(t))) return no("vide");
      if (l.some(t => /\s/.test(t))) return no("un");
      if (l.some(t => t.length > LONG)) return no("long");
      if (l.some(t => near(t, WORDS[g.w].text))) return no("proche");
      if (l.length > 1 && key(l[0]) === key(l[1])) return no("deux");
      g.clues[i] = l; settle(g, now); return true;
    }
  }
  if (g.phase === "check" && !me) {
    const c = m.t === "cut" && Number.isInteger(m.k) ? g.list[m.k] : null;
    if (c && !c.fix && c.cut !== !!m.on) { c.cut = !!m.on; g.ok = fill(g, false); return true; }   /* la liste a changé : chacun la valide de nouveau */
    if (m.t === "ok" && !g.ok[i]) { g.ok[i] = true; settle(g, now); return true; }
  }
  if (g.phase === "guess" && me) {
    if (m.t === "pass") { show(g, "passe", now); return true; }
    const d = m.t === "said" ? clean(m.d, 30) : "";
    if (flat(d)) { g.said = d; show(g, matches(d, WORDS[g.w].text) ? "oui" : "non", now); return true; }
  }
  if (g.phase === "show") {
    if (m.t === "yes" && !me && g.win === "non") {      /* bonne réponse mal reconnue : un autre joueur peut l'accepter */
      g.sum -= g.gain; g.log.pop(); g.st[g.who].tours--; const { next, until } = g; show(g, "oui", now); Object.assign(g, { next, until: Math.max(until, now + 8000), by: i }); return true;
    }
    if (m.t === "next" && !g.next[i]) { g.next[i] = true; settle(g, now); return true; }
  }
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

/** L'explorateur ne reçoit jamais le mot avant la phase "show", ni les indices avant "guess", ni les indices barrés. Pendant l'écriture, les autres ne voient que qui a fini. */
export function view(g, i, now = Date.now()) {
  const me = i === g.who, v = {
    phase: g.phase, r: g.r, no: g.no, n: g.opts.n, x: g.opts.x, sum: g.sum, who: g.who, l: g.l, left: g.until ? Math.max(0, g.until - (g.paused || now)) : 0,
    paused: !!g.paused, away: g.off.map((o, k) => o < 0 || g.gone[k]), gone: g.gone
  };
  if (g.phase === "end") return Object.assign(v, { st: g.st, log: g.log.map(x => ({ ...x, w: WORDS[x.w].text })) });
  if (g.phase === "pick") { v.skip = g.away; return v; }
  if (!me || g.phase === "show") v.word = WORDS[g.w].text;
  if (g.phase === "write") { v.per = g.per; v.done = g.clues.map(Boolean); if (!me) { v.mine = g.clues[i]; v.swaps = g.clues.some(Boolean) ? 0 : g.swaps; } }
  if (g.phase === "check") { v.done = g.ok; if (!me) v.list = g.list; }
  if (g.phase === "guess") { v.cuts = g.list.filter(c => c.cut).length; v.list = me ? g.list.filter(c => !c.cut).map(({ t, by }) => ({ t, by })) : g.list; }
  if (g.phase === "show") Object.assign(v, { list: g.list, win: g.win, said: g.said, gain: g.gain, by: g.by, done: g.next });
  return v;
}
