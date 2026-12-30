/*
 * Pare-feu (à l'origine Coupe-circuit : l'identifiant du salon n'a pas changé). Phases : "role" (camp secret), puis à chaque cycle
 * "scan" (chacun regarde en secret un fichier d'un autre poste, puis publie un rapport, vrai ou faux), "vote" (quel fichier ouvrir ?)
 * et "open" (le fichier le plus demandé), enfin "end". Chaque phase a une limite de temps : un absent ne bloque jamais la partie.
 * Fichiers : 0 vide, 1 fragment du code d'arrêt, 2 virus. Quatre par poste ; ils ne bougent jamais, et personne ne connaît les siens.
 * Une taupe peut infecter, une seule fois, le fichier qu'elle vient de scanner : il devient un virus à la fin du scan.
 */
import { seats, presence as mark, lapse, due as next, quit, fill, all, isSeat, shuffle, pick } from "./commun.js";
export const min = 4, max = 8;
export const ROLE = 45_000, SCAN = 60_000, SHOW = 7_000;
export const FILES = 4, CYCLES = 7, WALLS = 3;
/** Fragments à ouvrir pour gagner. */
export const CODE = { 4: 5, 5: 4, 6: 5, 7: 5, 8: 4 };
/** Nombre de taupes, connu de tous. */
export const MOLES = { 4: 1, 5: 2, 6: 2, 7: 2, 8: 3 };
/** Fragments et virus cachés au départ : assez de fragments pour finir même si chaque taupe en infecte un. */
export const STOCK = { 4: [6, 6], 5: [8, 6], 6: [8, 8], 7: [9, 10], 8: [12, 10] };

export function options(o) { return { time: [45, 75, 120].includes(o?.time) ? o.time : 75 }; }

export function start(n, opts, now = Date.now()) {
  const [code, virus] = STOCK[n], m = MOLES[n];
  const kinds = shuffle([...Array(code).fill(1), ...Array(virus).fill(2), ...Array(n * FILES - code - virus).fill(0)]);
  const g = {
    ...seats(n), opts, mole: shuffle(Array.from({ length: n }, (_, k) => k < m)), cycle: -1, code: 0, wall: WALLS, log: [], votes: [], result: "",
    files: fill({ n }, () => kinds.splice(0, FILES).map(k => ({ k, open: false, notes: [] }))), used: Array(n).fill(false)
  };
  g.st = fill(g, () => ({ scans: 0, lies: 0, good: 0, bad: 0 }));
  g.ready = fill(g, false); g.phase = "role"; g.until = now + ROLE;
  return g;
}
const same = (a, b) => a.to === b.to && a.k === b.k;
const file = (g, x) => g.files[x.to][x.k];
/** Fichier encore fermé : m.to, le poste ; m.k, sa place. */
const closed = (g, m) => isSeat(g, m.to) && Number.isInteger(m.k) && m.k >= 0 && m.k < FILES && !g.files[m.to][m.k].open;

function scan(g, now) {
  g.cycle++; g.scan = fill(g, null); g.said = fill(g, null); g.taint = fill(g, false); g.vote = fill(g, null); g.last = null;
  g.phase = "scan"; g.until = now + SCAN;
}
/** Tous les rapports s'affichent ensemble, puis les infections ont lieu : un rapport du même cycle décrit donc le fichier d'avant. */
function publish(g, now) {
  g.said.forEach((v, i) => {
    if (v === null) return;
    const f = file(g, g.scan[i]); f.notes.push({ by: i, v, c: g.cycle });
    g.st[i].scans++; if (v !== f.k) g.st[i].lies++;
  });
  g.taint.forEach((t, i) => { if (t) { file(g, g.scan[i]).k = 2; g.used[i] = true; g.log.push({ c: g.cycle, taint: { ...g.scan[i] }, by: i }); } });
  g.phase = "vote"; g.until = now + g.opts.time * 1000;
}
/** Le fichier le plus demandé s'ouvre ; à égalité, le hasard choisit parmi les premiers. Aucun vote : le cycle est perdu. */
function count(g, now) {
  const l = []; g.vote.forEach(v => { if (!v) return; const x = l.find(y => same(y, v)); if (x) x.n++; else l.push({ ...v, n: 1 }); });
  const top = Math.max(0, ...l.map(x => x.n)), tied = l.filter(x => x.n === top), x = tied.length ? pick(tied) : null;
  g.votes.push(g.vote); g.last = x ? { to: x.to, k: x.k, n: x.n, tie: tied.length > 1, v: file(g, x).k } : { v: null };
  if (x) {
    file(g, x).open = true; g.log.push({ c: g.cycle, ...g.last });
    if (g.last.v === 1) g.code++; if (g.last.v === 2) g.wall--;
    g.vote.forEach((v, i) => { if (v && same(v, x) && g.last.v) g.st[i][g.last.v === 1 ? "good" : "bad"]++; });
  }
  g.phase = "open"; g.until = now + SHOW;
}
function finish(g, result) { g.result = result; g.phase = "end"; g.until = 0; }
function onward(g, now) {
  if (g.phase === "role") return scan(g, now);
  if (g.phase === "scan") return publish(g, now);
  if (g.phase === "vote") return count(g, now);
  if (g.code >= CODE[g.n]) return finish(g, "code");
  if (g.wall <= 0) return finish(g, "virus");
  if (g.cycle === CYCLES - 1) return finish(g, "temps");
  scan(g, now);
}

/** m.c : cycle vu sur le téléphone, pour ignorer un geste arrivé trop tard. */
export function act(g, i, m, now = Date.now()) {
  if (old(g) || g.paused || g.gone[i]) return false;
  if (g.phase === "role") { if (m.t !== "ready" || g.ready[i]) return false; g.ready[i] = true; settle(g, now); return true; }
  if (m.c !== g.cycle) return false;
  if (g.phase === "scan" && g.said[i] === null) {
    if (m.t === "scan" && !g.scan[i] && closed(g, m) && m.to !== i) { g.scan[i] = { to: m.to, k: m.k }; return "moi"; }
    if (m.t === "taint" && g.scan[i] && g.mole[i] && !g.used[i] && typeof m.on === "boolean" && file(g, g.scan[i]).k !== 2) { g.taint[i] = m.on; return "moi"; }
    if (m.t === "say" && g.scan[i] && [0, 1, 2].includes(m.v)) { g.said[i] = m.v; settle(g, now); return true; }
  }
  if (g.phase === "vote" && m.t === "vote" && !g.vote[i] && closed(g, m)) { g.vote[i] = { to: m.to, k: m.k }; settle(g, now); return true; }
  return false;
}
const done = g => g.phase === "role" ? g.ready : g.phase === "scan" ? g.said.map(v => v !== null) : g.phase === "vote" ? g.vote.map(v => !!v) : null;
function settle(g, now) { const d = done(g); if (d && all(g, d)) onward(g, now); }

/** Salon ouvert avant le changement de règles : la partie n'existe plus. */
const old = g => !g.files;
export const due = g => old(g) ? 0 : next(g);
export function presence(g, i, on, now = Date.now()) { if (!old(g)) mark(g, i, on, now); }
export function tick(g, now = Date.now()) {
  if (old(g) || g.paused || g.phase === "end") return false;
  if (now >= g.until) { lapse(g, now); onward(g, now); return true; }
  if (!lapse(g, now)) return false;
  settle(g, now); return true;
}
export const live = g => !old(g) && g.phase !== "end";
export const waitsFor = () => false;
export function drop(g, i, now = Date.now()) {
  if (old(g) || g.phase === "end" || g.gone[i]) return;
  const left = quit(g, i, now), camp = v => g.mole.some((s, k) => s === v && !g.gone[k]);
  if (left < 3 || !camp(true) || !camp(false)) finish(g, "arret"); else settle(g, now);
}

/** Avant la fin : ni le camp des autres (sauf entre taupes), ni le contenu d'un fichier fermé, sauf celui qu'on vient de scanner. */
export function view(g, i, now = Date.now()) {
  if (old(g)) return null;
  const mole = !!g.mole[i], end = g.phase === "end";
  const v = {
    phase: g.phase, cycle: g.cycle, cycles: CYCLES, n: g.n, code: g.code, need: CODE[g.n], wall: g.wall, walls: WALLS, moles: MOLES[g.n], stock: STOCK[g.n],
    left: Math.max(0, g.until - (g.paused || now)), gone: g.gone, paused: !!g.paused, mole, mates: mole ? g.mole.flatMap((x, k) => x && k !== i ? [k] : []) : [], canTaint: mole && !g.used[i]
  };
  if (g.phase === "role") { v.done = g.ready; return v; }
  v.files = g.files.map(p => p.map(f => ({ v: f.open || end ? f.k : null, open: f.open, notes: f.notes })));
  v.votes = g.votes; v.log = end ? g.log : g.log.filter(x => !x.taint); v.last = g.last;
  if (g.phase === "scan") { const s = g.scan[i]; v.done = done(g); v.scan = s && { ...s, v: file(g, s).k }; v.said = g.said[i] ?? null; v.taint = !!g.taint[i]; }
  if (g.phase === "vote") { v.done = done(g); v.mine = g.vote[i] ?? null; }
  if (end) Object.assign(v, { result: g.result, roles: g.mole, st: g.st });
  return v;
}
