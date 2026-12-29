/*
 * Le Casse : règles côté serveur. Aucun accès au réseau ni au stockage. Les bâtiments sont tirés dans casse-batiments.js.
 * Trois nuits. Phases : "brief" (son rôle), "night" (le casse), "report" (le plan et le trajet), puis "end".
 * Rien ne bouge entre deux pas : gardes et caméras n'avancent que lorsqu'un cambrioleur agit.
 * Rôles : b0 et b1 (cambrioleurs, b1 à cinq joueurs), a (architecte), g (guetteur), p (perceur, confié à l'architecte à trois joueurs).
 */
import { BATIMENTS, batir, side, open, pierce, dist, ahead, camOn, rnd } from "./casse-batiments.js";
export const min = 3, max = 5;

const NIGHTS = 3, KITS = 2, SAFE = 100, CHASE = 3, BLIND = 2;
export const STEPS = [50, 40, 32], MINUTES = [10, 8, 6];        /* selon le niveau */
const DUO = 1.5;                                                /* à cinq, les deux cambrioleurs se partagent plus de pas, plus de temps et une alarme de plus */
const TIME = { brief: 120000, report: 90000 }, WAIT = 30000;    /* un absent est attendu WAIT, puis un autre joueur reprend son rôle */
/* Qui reprend un rôle : si possible jamais le plan et le cambrioleur sur le même téléphone */
const COVER = { b0: ["b1", "g", "p", "a"], b1: ["b0", "g", "p", "a"], a: ["p", "g", "b0", "b1"], g: ["p", "a", "b1", "b0"], p: ["a", "g", "b1", "b0"] };

const fill = (g, v) => Array(g.n).fill(v);
const ok = (g, i) => !g.gone[i] && !g.away[i];
const here = g => g.off.flatMap((o, i) => o || g.gone[i] ? [] : [i]);
export const owner = (g, r) => ok(g, g.cast[r]) ? g.cast[r] : COVER[r].map(k => g.cast[k]).find(i => i !== undefined && ok(g, i));
const roles = (g, i) => Object.keys(g.cast).filter(r => owner(g, r) === i);
export const steps = g => Math.round(STEPS[g.opts.level] * (g.n === 5 ? DUO : 1));
const alarms = g => g.n === 5 ? 4 : 3;
const span = g => MINUTES[g.opts.level] * 60000 * (g.n === 5 ? 1.25 : 1);

/** Garde uniquement des réglages valides. level : 0 tranquille, 1 normal, 2 corsé. */
export function options(o) { return { level: [0, 1, 2].includes(o?.level) ? o.level : 1 }; }

export function start(n, opts, now = Date.now()) {
  const g = { opts, n, night: 0, first: rnd(n), paused: 0, seq: 0, total: 0, haul: [], off: Array(n).fill(0), away: Array(n).fill(false), gone: Array(n).fill(false), st: Array.from({ length: n }, () => ({ sac: 0, coffres: 0 })) };
  dusk(g, now);
  return g;
}

/** Prépare une nuit : le bâtiment et les rôles, qui tournent. */
function dusk(g, now) {
  const slot = s => (g.first + s + g.night * (g.n === 5 ? 2 : 1)) % g.n;
  g.cast = g.n === 5 ? { b0: slot(0), b1: slot(1), a: slot(2), g: slot(3), p: slot(4) } : g.n === 4 ? { b0: slot(0), a: slot(1), g: slot(2), p: slot(3) } : { b0: slot(0), a: slot(1), p: slot(1), g: slot(2) };
  g.b = batir(g.night, g.n === 5);
  g.men = g.b.starts.map(at => ({ at, out: false, by: "" })); g.turn = 0;
  g.step = 0; g.alarms = 0; g.bag = 0; g.got = []; g.trail = g.men.map(m => [{ at: m.at }]); g.ev = null; g.result = "";
  g.kits = Object.fromEntries(Object.keys(g.cast).map(r => [r, KITS]));
  go(g, "brief", now);
}
function go(g, phase, now) {
  g.phase = phase; g.ready = fill(g, false); g.until = phase === "end" ? 0 : now + (phase === "night" ? span(g) : TIME[phase]);
}
function say(g, k, x) { g.ev = { id: ++g.seq, k, ...x }; }

/** Fin d'une nuit. why : "sorti", ou la raison de l'échec. */
function dawn(g, why, now) {
  g.result = why;
  if (why === "sorti") {
    g.total += g.bag;
    Object.keys(g.cast).forEach(r => { const s = g.st[g.cast[r]]; if (r !== "p" || g.cast.p !== g.cast.a) { s.sac += g.bag; s.coffres += g.b.vault.open ? 1 : 0; } });
  }
  g.haul.push({ why, bag: why === "sorti" ? g.bag : 0, lost: why === "sorti" ? 0 : g.bag, open: g.b.vault.open });
  go(g, "report", now);
}
function next(g, now) {
  if (g.phase === "brief") go(g, "night", now);
  else if (g.phase === "night") dawn(g, "temps", now);
  else if (g.night < NIGHTS - 1) { g.night++; dusk(g, now); }
  else go(g, "end", now);
}

/**
 * Un pas : les gardes avancent, les caméras tournent, puis on regarde si le cambrioleur qui vient d'agir s'est fait voir. from : sa salle d'avant.
 * À cinq, l'autre cambrioleur est caché tant que ce n'est pas son tour : il ne pourrait pas s'écarter à temps.
 */
function pas(g, from, now) {
  const b = g.b, me = g.men[g.turn], was = b.guards.map(x => x.at), saw = b.guards.map(x => !x.blind);
  b.guards.forEach(x => { Object.assign(x, ahead(b, x)); x.hold = false; if (x.chase) x.chase--; if (x.blind) x.blind--; });
  g.step++;
  const gd = me.out ? -1 : b.guards.findIndex((x, i) => saw[i] && (x.at === me.at || (x.at === from && was[i] === me.at)));
  const cam = !me.out && b.cams.find(x => camOn(x, g.step) && x.at === me.at);
  if (gd >= 0 || cam) {                                          /* une seule alarme par pas, et celui qui l'a donnée perd votre trace */
    g.alarms++; if (gd >= 0) Object.assign(b.guards[gd], { blind: BLIND, chase: 0 }); if (cam) cam.cut = true;
    g.trail[g.turn].at(-1).alarm = true;
    say(g, gd >= 0 ? "garde" : "camera");
  }
  if (g.alarms >= alarms(g)) return dawn(g, "alarme", now);
  if (g.men.every(m => m.out)) return dawn(g, "sorti", now);
  if (g.step >= steps(g)) return dawn(g, "jour", now);
  if (g.men.length > 1 && !g.men[1 - g.turn].out) g.turn = 1 - g.turn;
}

/** Tous les présents sont prêts ? */
function gather(g, now) { const p = here(g); if (!g.paused && TIME[g.phase] && p.length && p.every(i => g.ready[i])) next(g, now); }

/** Applique le geste du joueur i. q est le numéro du dernier geste connu du téléphone : un appui en double ne compte pas. */
export function act(g, i, m, now = Date.now()) {
  if (g.gone[i] || m.p !== g.phase || m.k !== g.night) return false;
  if (m.t === "ready" && TIME[g.phase] && !g.ready[i]) { g.ready[i] = true; gather(g, now); return true; }
  if (g.phase !== "night" || g.paused) return false;
  const b = g.b, cell = c => Number.isInteger(c) && c >= 0 && c < b.w * b.h, mine = r => owner(g, r) === i && g.kits[r] > 0;

  /* coups de pouce de ceux qui guident : ils ne coûtent pas de pas */
  if (m.t === "wall") {
    if (!mine("a") || !cell(m.c) || ![0, 1, 2, 3].includes(m.d) || side(b, m.c, m.d) < 0 || open(b, m.c, m.d)) return false;
    pierce(b, m.c, m.d); g.kits.a--; say(g, "passage"); return true;
  }
  if (m.t === "hold") { const x = Number.isInteger(m.v) && b.guards[m.v]; if (!mine("g") || !x || x.hold || x.blind) return false; x.hold = true; g.kits.g--; say(g, "retenu"); return true; }
  if (m.t === "cut") { const x = Number.isInteger(m.v) && b.cams[m.v]; if (!mine("p") || !x || x.cut) return false; x.cut = true; g.kits.p--; say(g, "coupe"); return true; }

  /* le cambrioleur dont c'est le tour */
  const r = "b" + g.turn, me = g.men[g.turn], from = me.at, v = b.vault;
  if (owner(g, r) !== i || m.q !== g.seq) return false;
  if (m.t === "go") {
    if (![0, 1, 2, 3].includes(m.d) || !open(b, me.at, m.d) || (m.run && !g.kits[r])) return false;
    me.at = side(b, me.at, m.d); me.by = (m.d + 2) % 4; g.trail[g.turn].push({ at: me.at, run: !!m.run });
    if (m.run) { g.kits[r]--; say(g, "court"); return true; }     /* première salle d'une course : rien d'autre ne bouge */
    say(g, "pas"); pas(g, from, now); return true;
  }
  if (m.t === "wait") { say(g, "attend"); pas(g, from, now); return true; }
  if (m.t === "take") {
    const x = b.loot.find(o => o.at === me.at && !o.taken); if (!x) return false;
    const [n, k] = BATIMENTS[b.k].objets[x.o];
    x.taken = true; g.bag += k; g.got.push(x.o); say(g, "objet", { n, v: k }); pas(g, from, now); return true;
  }
  if (m.t === "code") {
    if (me.at !== b.safe || v.open || !together(g) || !Array.isArray(m.v) || m.v.length !== v.n || !m.v.every(x => Number.isInteger(x) && x >= 0 && x < 10)) return false;
    if (m.v.every((x, k) => x === v.code[k])) { v.open = true; g.bag += SAFE; say(g, "coffre"); }
    else {
      const d = dist(b, b.safe), free = b.guards.filter(x => !x.blind), x = free.sort((p, q) => d[p.at] - d[q.at])[0];
      if (x) x.chase = CHASE;
      say(g, "faux");
    }
    pas(g, from, now); return true;
  }
  if (m.t === "out") {
    if (me.at !== b.exit && !b.starts.includes(me.at)) return false;
    me.out = true; say(g, "dehors"); pas(g, from, now); return true;
  }
  return false;
}
/** À cinq, le coffre demande les deux cambrioleurs. */
const together = g => g.men.every(m => !m.out && m.at === g.b.safe);

/* ---------- Temps et absences ---------- */
const waited = g => g.off.flatMap((o, i) => o > 0 && !g.away[i] && !g.gone[i] ? [i] : []);
/** Le temps s'arrête tant qu'on attend quelqu'un, ou s'il n'y a plus personne. */
function settle(g, now) {
  if (g.phase === "end") return;
  const stop = waited(g).length > 0 || !here(g).length;
  if (stop && !g.paused) g.paused = now;
  else if (!stop && g.paused) { g.until += now - g.paused; g.paused = 0; }
  gather(g, now);
}
export function tick(g, now = Date.now()) {
  if (g.phase === "end") return false;
  const late = waited(g).filter(i => now >= g.off[i] + WAIT);
  if (late.length) { late.forEach(i => { g.away[i] = true; }); settle(g, now); return true; }
  if (g.paused || now < g.until) return false;
  next(g, now); return true;
}
export function due(g) {
  if (g.phase === "end") return 0;
  const w = waited(g);
  return w.length ? Math.min(...w.map(i => g.off[i] + WAIT)) : g.paused ? 0 : g.until;
}
export function presence(g, i, on, now = Date.now()) {
  if (g.gone[i] || !g.off[i] === on) return;
  g.off[i] = on ? 0 : now; g.away[i] = false;
  settle(g, now);
}
/** Personne ne bloque la partie : un rôle abandonné passe à un autre. */
export const waitsFor = () => false;
/** Départ définitif. Seul, on ne peut pas continuer. */
export function drop(g, i, now = Date.now()) {
  if (g.phase === "end" || g.gone[i]) return;
  g.gone[i] = true; g.off[i] ||= now;
  if (g.gone.filter(x => !x).length < 2) { g.result = "arret"; g.paused = 0; go(g, "end", now); return; }
  settle(g, now);
}

/** Ce que la place i a le droit de voir : seulement ce que voient ses rôles. La position du cambrioleur n'est donnée à personne, pas même à lui. */
export function view(g, i, now = Date.now()) {
  const b = g.b, B = BATIMENTS[b.k], night = g.phase === "night", mine = i < 0 ? [] : roles(g, i), over = g.phase === "report";
  const v = {
    phase: g.phase, night: g.night, nights: NIGHTS, lieu: { id: B.id, n: B.n }, left: g.until ? Math.max(0, g.until - (g.paused || now)) : 0, paused: !!g.paused, wait: waited(g), gone: g.gone,
    cast: Object.fromEntries(Object.keys(g.cast).map(r => [r, owner(g, r)])), mine, steps: steps(g), step: g.step, alarms: g.alarms, max: alarms(g), total: g.total, haul: g.haul, minutes: span(g) / 60000
  };
  if (TIME[g.phase]) v.ready = g.ready;
  if (night) {
    Object.assign(v, { q: g.seq, ev: g.ev, turn: g.turn, bag: g.bag, open: b.vault.open, kits: Object.fromEntries(mine.map(r => [r, g.kits[r]])), out: g.men.map(m => m.out) });
    v.rooms = mine.filter(r => r[0] === "b").map(r => room(g, +r[1]));
    if (mine.includes("a")) v.plan = plan(b);
    if (mine.includes("g")) v.watch = { w: b.w, h: b.h, guards: b.guards.map(x => ({ at: x.at, to: ahead(b, x).at, s: x.blind ? "cherche" : x.hold ? "retenu" : x.chase ? "court" : "" })) };
    if (mine.includes("p")) v.tech = { w: b.w, h: b.h, cams: b.cams.map(x => ({ at: x.at, on: camOn(x, g.step), next: camOn(x, g.step + 1), cut: x.cut })), pages: b.pages, notes: b.notes };
  }
  if (over) Object.assign(v, { result: g.result, bag: g.bag, open: b.vault.open, plan: plan(b), trail: g.trail, starts: b.starts, got: g.got.map(o => B.objets[o]) });
  if (g.phase === "end") Object.assign(v, { result: g.result, st: g.st });
  return v;
}
/** La salle d'un cambrioleur, sans son numéro. */
function room(g, k) {
  const b = g.b, me = g.men[k], r = b.rooms[me.at], x = b.loot.find(o => o.at === me.at && !o.taken), cam = b.cams.find(c => c.at === me.at), v = b.vault, at = me.at === b.safe;
  if (me.out) return { k, out: true };
  return {
    k, d: r.d, f: r.f, win: r.win >= 0, doors: [0, 1, 2, 3].map(d => open(b, me.at, d)), by: me.by, loot: x ? { n: BATIMENTS[b.k].objets[x.o][0], v: BATIMENTS[b.k].objets[x.o][1] } : null,
    cam: cam ? (camOn(cam, g.step) ? 2 : 1) : 0, rope: b.starts.includes(me.at), hatch: me.at === b.exit, mate: g.men.some((m, j) => j !== k && !m.out && m.at === me.at),
    safe: at ? { a: v.a, n: v.n, h: v.h, red: v.red, open: v.open, both: together(g) } : null
  };
}
/** Le plan de l'architecte : il ne dit pas par où la bande est entrée. L'étoile marque un objet, sans dire lequel. */
const plan = b => ({ w: b.w, h: b.h, doors: b.doors, rooms: b.rooms.map((r, c) => ({ ...r, loot: b.loot.some(o => o.at === c) })), safe: b.safe, exit: b.exit });
