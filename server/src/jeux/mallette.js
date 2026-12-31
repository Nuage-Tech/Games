/*
 * La Mallette : règles côté serveur. Aucun accès au réseau ni au stockage.
 * Trois téléphones : la place 0 est la gare, posée au milieu ; les places 1 et 2 sont les carnets des équipes 0 et 1.
 * Phases : "equipes" (réseau et prénoms), "pret" (rôles et porteur de la manche), "ordres" (les deux équipes en même temps),
 * "revel" (la gare joue le tour), puis "ordres"… ou "pret", et enfin "end".
 * Le calcul d'un tour est dans games/mallette/gare.js.
 */
import "../../../games/mallette/gare.js";
const { Gare } = globalThis, { MEN, TURNS } = Gare;
export const min = 3, max = 3;
export const names = ["La gare", "Un carnet", "L’autre carnet"];

export const TIME = [60_000, 40_000], ASK = 12_000, FILM = { fixe: 900, fouille: 2300, echange: 1700, marche: 1100, fin: 1800 };
const REPLAY = 1500, STEP = 800;
const two = f => [f(0), f(1)], none = () => Array(MEN).fill(null);

/** level : 0 voyageurs (60 s par tour), 1 express (40 s). rounds : nombre de manches. */
export function options(o) { return { level: o?.level === 1 ? 1 : 0, rounds: o?.rounds === 1 ? 1 : 3 }; }

export function start(n, opts) {
  return { opts, phase: "equipes", round: 0, pts: [0, 0], names: [null, null], net: [null, null], ready: [false, false], pick: [null, null], off: [false, false, false], gone: false, paused: 0, last: null,
    st: two(() => ({ livraisons: 0, prises: 0, fouilles: 0, feintes: 0 })) };
}

function open(g, now) {
  Object.assign(g, { b: Gare.board(g.pick), log: [], turn: null, asked: [false, false], said: [none(), none()] });
  g.log.push(snap(g)); orders(g, now);
}
const snap = g => ({ pos: g.b.pos.map(l => l.map(p => [...p])), who: [...g.b.who] });
function orders(g, now) { Object.assign(g, { phase: "ordres", plan: [none(), none()], ready: [false, false], ask: null, until: now + TIME[g.opts.level] }); }

/** Durée du film d'un tour sur la gare. Les mêmes nombres sont envoyés avec le tour. */
const filmTime = r => FILM.fixe + r.search.length * FILM.fouille + (r.swap.length ? FILM.echange : 0) + (r.moved ? FILM.marche : 0) + (r.over ? FILM.fin : 0);

function play(g, now) {
  const from = snap(g).pos, r = Gare.resolve(g.b, g.plan), to = snap(g).pos;
  r.moved = from.some((l, t) => l.some((p, i) => p[0] !== to[t][i][0] || p[1] !== to[t][i][1]));
  for (const t of [0, 1]) {
    g.pts[1 - t] += r.miss[t]; g.st[t].fouilles += r.search.filter(x => x.t === t).length;
    g.st[t].feintes += g.plan[t].some(o => o?.k === "swap" && !o.real) ? 1 : 0;
    if (r.found[t]) { g.pts[t] += 2; g.st[t].prises++; }
    if (r.home[t]) { g.pts[t] += 2; g.st[t].livraisons++; }
  }
  g.log.push(snap(g));
  g.turn = { n: g.b.turn, from, to, miss: r.miss, found: r.found, home: r.home, search: r.search, swap: r.swap, moved: r.moved, over: r.over };
  if (r.over) {
    const how = two(t => r.found[t] ? "prise" : r.home[t] ? "livraison" : ""), far = two(t => Gare.progress(g.b, t));
    if (!how[0] && !how[1] && far[0] !== far[1]) { const t = far[0] > far[1] ? 0 : 1; g.pts[t]++; how[t] = "avance"; }
    g.turn.how = how; g.turn.who = [...g.b.who];
  }
  Object.assign(g, { phase: "revel", ask: null, until: now + filmTime(r) });
}

/** Fin de manche : la gare rejoue le vrai trajet des deux mallettes. */
function close(g, now) {
  g.last = { how: g.turn.how, log: g.log, who: g.turn.who, n: g.b.turn };
  g.fall = now + REPLAY + g.log.length * STEP;
  g.round++; g.ready = [false, false]; g.pick = [null, null]; g.b = g.turn = null;
  g.phase = g.round >= g.opts.rounds ? "end" : "pret";
  if (g.phase === "end") g.winner = g.pts[0] === g.pts[1] ? -1 : g.pts[0] > g.pts[1] ? 0 : 1;
}

const cleanName = s => typeof s === "string" ? s.replace(/[\p{C}\s]+/gu, " ").trim().slice(0, 14).trim() : "";

export function act(g, i, m, now = Date.now()) {
  if (g.paused || g.phase === "end") return false;
  const t = i - 1;                                               /* équipe de ce téléphone ; -1 pour la gare */
  if (t < 0) return false;
  if (m.t === "team" && g.phase === "equipes") {
    if (m.undo) { g.names[t] = g.net[t] = null; return true; }
    const l = Array.isArray(m.names) ? m.names.slice(0, 3).map(cleanName).filter(Boolean) : [];
    if (l.length < 2 || new Set(l.map(x => x.toLowerCase())).size < l.length || ![0, 1].includes(m.net) || g.net[1 - t] === m.net) return false;
    if (g.names[1 - t]?.some(x => l.some(y => y.toLowerCase() === x.toLowerCase()))) return { say: { t: "double" } };
    g.names[t] = l; g.net[t] = m.net; if (g.names[1 - t]) g.phase = "pret";
    return true;
  }
  if (m.r !== g.round) return false;
  if (m.t === "pick" && g.phase === "pret" && !g.ready[t]) {
    if (!Number.isInteger(m.w) || m.w < 0 || m.w >= MEN || (g.fall && now < g.fall)) return false;
    g.pick[t] = m.w; g.ready[t] = true; if (g.ready[1 - t]) { g.fall = 0; open(g, now); }
    return true;
  }
  if (g.phase !== "ordres") return false;
  if (m.t === "plan" && m.n === g.b.turn) {
    if (m.undo) { if (!g.ready[t]) return false; g.ready[t] = false; return true; }
    if (g.ready[t]) return false;
    const o = Gare.check(g.b, t, m.o); if (!o) return false;
    g.plan[t] = o; if (!m.done) return "muet";                   /* brouillon : joué tel quel si le temps s'arrête */
    g.ready[t] = true; if (g.ready[1 - t] && !g.ask) play(g, now);
    return true;
  }
  /* Question à voix haute, une par manche : « Est-ce lui qui la porte ? » On a le droit de mentir. */
  if (m.t === "ask" && !g.asked[t] && !g.ask && Number.isInteger(m.w) && m.w >= 0 && m.w < MEN) {
    g.asked[t] = true; g.ask = { by: t, w: m.w, until: now + ASK, at: now }; return true;
  }
  if (m.t === "answer" && g.ask && g.ask.by !== t && typeof m.yes === "boolean") { answer(g, m.yes, now); return true; }
  return false;
}
/** La réponse reste affichée jusqu'à la fin de la manche. Le temps passé à répondre est rendu aux deux équipes. */
function answer(g, yes, now) {
  g.said[1 - g.ask.by][g.ask.w] = { yes, n: g.b.turn }; g.until += now - g.ask.at; g.ask = null;
  if (g.ready[0] && g.ready[1]) play(g, now);
}

export function due(g) { return g.paused ? 0 : g.phase === "ordres" ? (g.ask ? g.ask.until : g.until) : g.phase === "revel" ? g.until : 0; }

export function tick(g, now = Date.now()) {
  const at = due(g); if (!at || now < at) return false;
  if (g.phase === "revel") { if (g.turn.over) close(g, now); else orders(g, now); }
  else if (g.ask) answer(g, null, now);                          /* pas de réponse à temps */
  else play(g, now);
  return true;
}
export const live = g => g.phase === "ordres";

/** Un téléphone absent met tout en pause : sans lui, il manque la gare ou une équipe. */
export function presence(g, i, on, now = Date.now()) {
  g.off[i] = !on;
  const stop = g.off.some(Boolean);
  if (stop && !g.paused) g.paused = now;
  else if (!stop && g.paused) {
    const d = now - g.paused; g.paused = 0;
    if (g.phase === "ordres" || g.phase === "revel") g.until += d;
    if (g.ask) { g.ask.until += d; g.ask.at += d; }
    if (g.fall) g.fall += d;
  }
}
export const waitsFor = () => false;
export function drop(g) { if (g.phase !== "end") { g.phase = "end"; g.gone = true; g.winner = -1; g.paused = 0; } }

/** La gare et l'équipe adverse ne reçoivent jamais le porteur, les ordres, ni la vérité d'un échange avant la fin de la manche. */
export function view(g, i, now = Date.now()) {
  const t = i - 1, at = g.paused || now, left = x => Math.max(0, x - at);
  const v = { phase: g.phase, round: g.round, rounds: g.opts.rounds, level: g.opts.level, pts: g.pts, names: g.names, net: g.net, ready: g.ready, paused: !!g.paused, off: g.off, team: t };
  if (g.phase === "equipes") return v;
  if (g.phase === "pret" || g.phase === "end") {
    v.last = g.last && (t < 0 ? g.last : { how: g.last.how, n: g.last.n }); v.fall = g.fall ? left(g.fall) : 0;
    if (t >= 0) v.pick = g.pick[t];
    return g.phase === "end" ? { ...v, winner: g.winner, gone: g.gone, st: g.st } : v;
  }
  const b = g.b;
  Object.assign(v, { n: b.turn, turns: TURNS, pos: b.pos, left: b.left, stuck: b.stuck, said: g.said, asked: g.asked, turn: g.turn, film: FILM, time: left(g.until), span: TIME[g.opts.level],
    ask: g.ask && { by: g.ask.by, w: g.ask.w, left: left(g.ask.until) } });
  return t < 0 ? v : { ...v, who: b.who[t], plan: g.phase === "ordres" ? g.plan[t] : null };
}
