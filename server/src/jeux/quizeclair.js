/*
 * Le Quiz éclair. Phases : "bet" (thème affiché : mise secrète et sabotage), "ask" (question), "show" (bonne réponse et points), "end".
 * Chaque phase a une limite de temps : un absent ne bloque jamais la partie. Le serveur mesure seul le temps de réponse.
 * Questions : data/quizeclair.json. La première réponse de la liste est la bonne ; elle ne quitte le serveur qu'à la phase "show".
 */
import data from "../../../data/quizeclair.json" with { type: "json" };
import { seats, presence, quit, keepDeck, fill, all, isSeat, shuffle } from "./commun.js";
export { presence };
export const min = 3, max = 10;
export const BET = 15_000, FIRST = 25_000, ASK = 15_000, SHOW = 9_000;
export const SLACK = 500;      /* délai du réseau : une réponse donnée à la dernière seconde compte encore */
export const WAIT = 5_000;      /* téléphone coupé : attendu 5 secondes, puis l'étape peut finir sans lui */
export const BLUR = 3_000, SABS = 2, LOSS = 50;
const THEMES = data.themes, Q = data.items.map(x => ({ q: x.question, a: x.answers, t: THEMES.findIndex(t => t.key === x.theme) })), KINDS = ["flou", "melange"];

export function options(o) { return { n: [8, 12, 16].includes(o?.n) ? o.n : 12 }; }

/** Points d'une bonne réponse : 100 tout de suite, 50 à la dernière seconde. */
export const worth = ms => Math.round(100 - 50 * Math.min(Math.max(ms, 0), ASK) / ASK);

export function start(n, opts, now = Date.now(), deck) {
  const g = { ...seats(n), opts, deck: keepDeck(deck), no: -1, list: [] };
  /* les thèmes tournent : aucun ne revient avant que tous soient passés */
  while (g.list.length < opts.n) {
    const t = shuffle(THEMES.map((_, k) => k));
    if (t[0] === g.list.at(-1)) t.push(t.shift());
    g.list.push(...t);
  }
  g.list = g.list.slice(0, opts.n).map(t => pull(g.deck, t));
  g.score = fill(g, 0); g.left = fill(g, SABS);
  g.st = fill(g, () => ({ ok: 0, ko: 0, dbl: 0, dok: 0, sab: 0, vite: 0, th: {} }));
  bet(g, now);
  return g;
}
/** Tire une question du thème t ; la pioche se remplit thème par thème. */
function pull(deck, t) {
  const of = k => Q[k]?.t === t;
  if (!deck.some(of)) deck.push(...shuffle(Q.map((_, k) => k).filter(of)));
  return deck.splice(deck.findLastIndex(of), 1)[0];
}
const last = g => g.no === g.opts.n - 1;

function bet(g, now) {
  g.no++; g.phase = "bet"; g.until = now + (g.no ? BET : FIRST);
  g.bet = fill(g, null); g.sab = fill(g, null); g.gain = null;
}
function ask(g, now) {
  g.phase = "ask"; g.until = now + ASK + SLACK;
  g.order = shuffle([0, 1, 2, 3]);                          /* g.order[k] : place dans le fichier de la réponse k */
  g.mix = fill(g, () => shuffle([0, 1, 2, 3]));             /* chacun a son propre ordre : regarder l'écran du voisin n'aide pas */
  g.ans = fill(g, null); g.ms = fill(g, null);
  g.hit = fill(g, null);
  /* un sabotage sur un joueur absent n'a pas lieu, et n'est pas décompté */
  g.sab.forEach((s, i) => { if (!s || g.off[s.to] || g.gone[s.to]) { g.sab[i] = null; return; } g.left[i]--; g.st[i].sab++; g.hit[s.to] = { by: i, k: s.k }; });
}
function show(g, now) {
  const x = last(g) ? 2 : 1, good = g.order.indexOf(0), theme = THEMES[Q[g.list[g.no]].t].name;
  g.gain = g.ans.map((a, i) => {
    const s = g.st[i], dbl = g.bet[i] === 2;
    if (a === null && (g.gone[i] || g.off[i])) return 0;    /* pas là : ni gain ni perte */
    const ok = a === good, t = s.th[theme] ||= [0, 0];
    s[ok ? "ok" : "ko"]++; t[ok ? 0 : 1]++;
    if (dbl) { s.dbl++; if (ok) s.dok++; }
    if (!ok) return dbl ? -LOSS * x : 0;
    if (!s.vite || g.ms[i] < s.vite) s.vite = Math.max(1, g.ms[i]);
    return worth(g.ms[i]) * (dbl ? 2 : 1) * x;
  });
  g.gain.forEach((v, i) => { g.score[i] += v; });
  g.next = fill(g, false); g.phase = "show"; g.until = now + SHOW;
}
function onward(g, now) {
  if (g.phase === "bet") ask(g, now);
  else if (g.phase === "ask") show(g, now);
  else if (last(g)) { g.phase = "end"; g.until = 0; }
  else bet(g, now);
}

/** m.n : numéro de la question vue sur le téléphone, pour ignorer un geste arrivé trop tard. */
export function act(g, i, m, now = Date.now()) {
  if (m.n !== g.no || g.gone[i] || g.paused) return false;
  if (g.phase === "bet") {
    if (m.t === "sab") {
      if (m.to === null) { if (!g.sab[i]) return false; g.sab[i] = null; return true; }
      if (!g.left[i] || !isSeat(g, m.to) || m.to === i || g.gone[m.to] || !KINDS.includes(m.k)) return false;
      if (g.sab.some((s, k) => s && k !== i && s.to === m.to)) return false;   /* un seul sabotage par personne et par question */
      g.sab[i] = { to: m.to, k: m.k }; return true;
    }
    if (m.t === "bet" && g.bet[i] === null && (m.v === 1 || m.v === 2)) { g.bet[i] = m.v; if (all(g, g.bet)) onward(g, now); return true; }
  }
  if (g.phase === "ask" && m.t === "ans" && g.ans[i] === null && Number.isInteger(m.v) && m.v >= 0 && m.v < 4) {
    const ms = now - (g.until - SLACK - ASK);
    if (g.hit[i]?.k === "flou" && ms < BLUR - SLACK) return false;             /* réponses encore brouillées */
    g.ans[i] = m.v; g.ms[i] = ms;
    if (all(g, g.ans.map(a => a !== null))) onward(g, now);
    return true;
  }
  if (g.phase === "show" && m.t === "next" && !g.next[i]) { g.next[i] = true; if (all(g, g.next)) onward(g, now); return true; }
  return false;
}
export function due(g) { return g.paused || g.phase === "end" ? 0 : Math.min(g.until, ...g.off.flatMap((o, i) => o > 0 && !g.gone[i] ? [o + WAIT] : [])); }
export function tick(g, now = Date.now()) {
  if (g.paused || g.phase === "end") return false;
  let hit = false;
  g.off.forEach((o, i) => { if (o > 0 && !g.gone[i] && now >= o + WAIT) { g.off[i] = -1; hit = true; } });
  if (now >= g.until) { onward(g, now); return true; }
  if (hit) settle(g, now);
  return hit;
}
function settle(g, now) {
  const done = { bet: g.bet, ask: g.ans?.map(a => a !== null), show: g.next }[g.phase];
  if (done && all(g, done)) onward(g, now);
}
export const live = g => g.phase !== "end";
export const waitsFor = () => false;
export function drop(g, i, now = Date.now()) {
  if (g.phase === "end" || g.gone[i]) return;
  if (quit(g, i, now) < 2) { g.phase = "end"; g.until = 0; } else settle(g, now);
}

/** Avant "show", personne ne reçoit la bonne réponse, ni les mises et les réponses des autres. La question n'arrive qu'à la phase "ask". */
export function view(g, i, now = Date.now()) {
  const at = g.paused || now, q = Q[g.list[g.no]], ask = g.phase === "ask";
  const v = {
    phase: g.phase, no: g.no, n: g.opts.n, last: last(g), theme: q.t, name: THEMES[q.t].name, score: g.score, gone: g.gone, paused: !!g.paused,
    left: Math.max(0, g.until - (ask ? SLACK : 0) - at), sabs: g.left[i], bet: g.bet[i] ?? null
  };
  if (g.phase === "bet") {
    v.done = g.bet.map(b => b !== null); v.sab = g.sab[i];
    v.taken = g.sab.flatMap((s, k) => s && k !== i && s.to !== i ? [s.to] : []);   /* la cible, elle, ne sait rien */
  }
  if (ask) {
    v.q = q.q; v.list = g.order.map(k => q.a[k]); v.mix = g.mix[i]; v.done = g.ans.map(a => a !== null); v.mine = g.ans[i]; v.hit = g.hit[i];
  }
  if (g.phase === "show") {
    Object.assign(v, { q: q.q, list: g.order.map(k => q.a[k]), mix: g.mix[i], good: g.order.indexOf(0), ans: g.ans, gain: g.gain, bets: g.bet, hits: g.hit, done: g.next });
  }
  if (g.phase === "end") v.st = g.st;
  return v;
}
