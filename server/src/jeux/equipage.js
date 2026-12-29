/*
 * L'Équipage : règles côté serveur. Aucun accès au réseau ni au stockage.
 * Un vol = plusieurs étapes. Phases : "role" (poste et rôle secret), "brief" (prochaine étape), "fly" (vol en temps réel),
 * "report" (journal de bord, le capitaine choisit une provision), "vote", puis "brief"… et enfin "final" (accusation) et "end".
 * Tout avance avec tick(g, heure) ; due(g) donne l'heure du prochain changement, 0 s'il n'y en a pas.
 */
import { POSTES, phrase } from "./equipage-postes.js";
export const min = 4, max = 8;

export const LEGS = [4, 5, 7], SPAN = [19, 15.5, 13];          /* étapes possibles ; secondes par consigne selon la difficulté */
export const REGIONS = ["calme", "mouettes", "brume", "baleine", "orage", "plaques", "tempete"];
export const PERKS = ["gaz", "huile", "vents", "boite", "outils"];
const EVENT = { mouettes: 9000, brume: 10000, baleine: 16000, orage: 10000, plaques: 12000 };
const HOLD = 1500, GAP = 900, READY = { role: 60000, brief: 40000 }, CHOICE = 60000, VOTE = 120000;
const WIND = 100 / 400, GOAL = 18;                               /* avancée en % par seconde, et consignes réussies par joueur pour une étape */
const MISS = 12, HEAL = 1.4, TRAP = 5, LEAK = .5, STORM = 8;     /* altitude : MISS et HEAL sont partagés entre les joueurs, LEAK est par seconde */

const CHARGE = n => 37000 - 2000 * n;                           /* plus l'équipage est nombreux, plus le saboteur a de quoi faire */
const rnd = n => Math.floor(Math.random() * n), pick = a => a[rnd(a.length)];
function shuffle(a) { for (let k = a.length - 1; k > 0; k--) { const j = rnd(k + 1); [a[k], a[j]] = [a[j], a[k]]; } return a; }
const fill = (g, v) => Array.from({ length: g.n }, () => typeof v === "function" ? v() : v);
const here = g => g.off.flatMap((o, i) => o ? [] : [i]);
const ctl = (g, p, c) => POSTES[g.postes[p]].c[g.boards[p][c].k];

/** Garde uniquement des réglages valides. sab : 0 jamais de saboteur, 1 peut-être, 2 à coup sûr. */
export function options(o) {
  const ok = (v, list, d) => list.includes(v) ? v : d;
  return { legs: ok(o?.legs, LEGS, 5), sab: ok(o?.sab, [0, 1, 2], 1), hard: ok(o?.hard, [0, 1, 2], 1) };
}

export function start(n, opts, now = Date.now()) {
  const g = { opts, n, legs: opts.legs, leg: 0, alt: 100, prog: 0, jail: -1, perk: null, paused: 0, seq: 0, caused: 0, verdict: null, black: null };
  g.sab = opts.sab === 2 || (opts.sab === 1 && Math.random() < .75) ? rnd(n) : -1;
  g.postes = shuffle(POSTES.map((_, i) => i)).slice(0, n);
  g.regions = ["calme", ...shuffle(REGIONS.slice(1, 6)).slice(0, opts.legs - 2), "tempete"];
  g.cap = rnd(n); g.off = fill(g, false); g.gone = fill(g, false);
  g.st = fill(g, () => ({ lues: 0, faites: 0, ratees: 0 }));
  g.boards = fill(g, () => []); g.votes = fill(g, null); g.log = []; g.inc = []; g.orders = fill(g, null);
  wait(g, "role", now);
  return g;
}

function wait(g, phase, now) { g.phase = phase; g.ready = fill(g, false); g.until = now + READY[phase]; }

/* ---------- Le vol ---------- */
function takeoff(g, now) {
  const size = Math.min(6, 4 + g.leg), t = now + 3500;
  g.boards = g.postes.map(p => shuffle(POSTES[p].c.map((_, k) => k)).slice(0, size).map(k => {
    const c = POSTES[p].c[k]; return { k, v: c.t === "s" ? rnd(2) : c.t === "l" ? 1 + rnd(4) : c.t === "c" ? rnd(c.w.length) : 0 };
  }));
  Object.assign(g, { phase: "fly", prog: g.perk === "vents" ? 25 : 0, at: t, t0: t, orders: fill(g, null), next: fill(g, () => t + rnd(1500)), traps: fill(g, 0), note: fill(g, null),
    up: false, inc: [], log: [], count: 0, legCaused: 0, ev: null, evAt: g.regions[g.leg] === "calme" ? 0 : t + 14000 + rnd(6000), nat: t + 16000 + rnd(9000),
    kits: fill(g, g.perk === "outils" ? 3 : 1), charge: 0, chargeAt: t + 12000 });
}
const span = g => 1000 * (SPAN[g.opts.hard] - .5 * g.leg + .5 * (g.n - 4) + (g.perk === "huile" ? 3 : 0));
function note(g, i, k) { g.note[i] = { s: ++g.seq, k }; }

/** Nouvelle consigne pour le lecteur i : une commande d'un autre joueur, de préférence le moins sollicité. */
function order(g, i, now) {
  const busy = new Set(g.orders.flatMap(o => o ? [o.p + ":" + o.c] : [])), load = p => g.orders.filter(o => o?.p === p).length + Math.random();
  for (const p of here(g).filter(p => p !== i).sort((a, b) => load(a) - load(b))) {
    const free = g.boards[p].flatMap((_, c) => busy.has(p + ":" + c) || g.lastc?.[i] === p + ":" + c ? [] : [c]);
    if (!free.length) continue;
    const c = pick(free), d = ctl(g, p, c), old = g.boards[p][c].v;
    const v = d.t === "s" ? 1 - old : d.t === "l" ? pick([1, 2, 3, 4].filter(x => x !== old)) : d.t === "c" ? pick(d.w.map((_, x) => x).filter(x => x !== old)) : d.t === "m" ? 2 + rnd(4) : 1;
    const ms = span(g) + (g.ev?.k === "baleine" ? 5000 : 0), trap = g.traps[i] > 0;
    if (trap) g.traps[i]--;
    g.orders[i] = { id: ++g.seq, p, c, v, until: now + ms, span: ms, trap };
    (g.lastc ??= {})[i] = p + ":" + c;
    return;
  }
  g.next[i] = now + 1000;
}
function clear(g, i, now) { g.orders[i] = null; g.next[i] = now + GAP; }
function lose(g, x) { g.alt = Math.max(0, Math.min(100, g.alt - x)); }

/** Le joueur p vient de mettre la commande c sur v : une consigne le demandait-elle ? */
function check(g, p, c, v, now) {
  const i = g.orders.findIndex(o => o && o.p === p && o.c === c && o.v === v);
  if (i < 0) return false;
  const o = g.orders[i];
  if (o.trap) { lose(g, TRAP); note(g, i, "piege"); note(g, p, "piege"); g.log.push({ k: "piege", r: i, p, say: phrase(ctl(g, p, c), v) }); }
  else { g.prog += 100 / (GOAL * g.n); lose(g, -HEAL / g.n); g.st[i].lues++; g.st[p].faites++; g.count++; note(g, i, "ok"); note(g, p, "fait"); }
  clear(g, i, now);
  return true;
}

/** Incident chez p, dû au hasard ou au saboteur : rien ne permet aux joueurs de les distinguer. */
function incident(g, k, p, by) {
  if (k === "parasite") { if (g.traps[p]) return false; g.traps[p]++; }
  else if (k === "fuite") { if (g.inc.some(x => x.p === p && x.k === k)) return false; g.inc.push({ id: ++g.seq, k, p }); }
  else {
    const free = g.boards[p].map((_, c) => c).filter(c => !g.inc.some(x => x.p === p && x.c === c));
    if (free.length < 3) return false;
    const wanted = free.filter(c => g.orders.some(o => o?.p === p && o.c === c));
    g.inc.push({ id: ++g.seq, k, p, c: pick(wanted.length ? wanted : free) });
  }
  if (k !== "parasite") g.log.push({ k, p });
  if (by) { g.legCaused++; g.caused++; }
  return true;
}

function event(g, now) {
  const r = g.regions[g.leg], k = r === "tempete" ? pick(Object.keys(EVENT).filter(x => x !== g.lastEv)) : r;
  g.lastEv = k; g.ev = { k, id: ++g.seq, until: now + EVENT[k], holds: fill(g, false), since: 0 }; g.evAt = 0;
  if (k === "orage") g.orders.forEach(o => { if (o) o.until += EVENT[k]; });      /* les consignes attendent la fin de la rafale */
  if (k === "baleine") g.orders.forEach(o => { if (o) { o.until += 5000; o.span += 5000; } });
}
function eventEnd(g, now, held) {
  const e = g.ev; g.ev = null; g.evAt = now + 13000 + rnd(9000);
  if (e.k !== "orage") return;
  if (held) { const spare = e.until - now; g.orders.forEach(o => { if (o) o.until -= spare; }); lose(g, -4); here(g).forEach(i => note(g, i, "tenu")); }
  else { const out = here(g).filter(i => !e.holds[i]); lose(g, STORM); g.log.push({ k: "orage", out }); here(g).forEach(i => note(g, i, "secoue")); }
}

function fly(g, now) {
  if (now < g.t0) return;
  g.up = true;
  const dt = (now - g.at) / 1000; g.at = now;
  g.prog += dt * WIND; lose(g, dt * LEAK * g.inc.filter(x => x.k === "fuite").length);
  if (g.ev) {
    if (g.ev.k === "orage") { const all = here(g).every(i => g.ev.holds[i]); if (!all) g.ev.since = 0; else g.ev.since ||= now; }
    if (g.ev.since && now >= g.ev.since + HOLD) eventEnd(g, now, true); else if (now >= g.ev.until) eventEnd(g, now, false);
  } else if (g.evAt && now >= g.evAt) event(g, now);
  const calm = g.ev?.k !== "orage";
  if (calm) here(g).forEach(i => {
    const o = g.orders[i];
    if (o && now >= o.until) {
      if (o.trap) note(g, i, "evite");
      else { lose(g, MISS / g.n); g.st[i].ratees++; note(g, i, "rate"); g.log.push({ k: "rate", r: i, p: o.p, say: phrase(ctl(g, o.p, o.c), o.v) }); }
      clear(g, i, now);
    } else if (!o && i !== g.jail && now >= g.next[i]) order(g, i, now);
  });
  if (now >= g.nat) { g.nat = now + 30000 - 1500 * g.leg + rnd(8000); incident(g, g.leg ? pick(["panne", "fuite", "parasite"]) : "panne", pick(here(g))); }
  if (g.sab >= 0 && now >= g.chargeAt) { g.charge = Math.min(2, g.charge + 1); g.chargeAt = now + CHARGE(g.n); }
  if (g.alt <= 0) land(g, now, true); else if (g.prog >= 100) land(g, now, false);
}

function land(g, now, crash) {
  g.orders = fill(g, null); g.inc = []; g.ev = null; g.jail = -1; g.perk = null; g.black = null; g.verdict = null;
  if (crash || g.leg === g.legs - 1) {
    g.result = crash ? "crash" : "arrivee";
    if (!g.opts.sab) return finish(g);
    g.votes = fill(g, null); g.phase = "final"; g.until = now + VOTE; return;
  }
  do g.cap = (g.cap + 1) % g.n; while (g.off[g.cap] && here(g).length);
  g.offers = shuffle(PERKS.filter(p => (p !== "boite" || g.opts.sab) && (p !== "gaz" || g.alt < 90))).slice(0, 3);
  g.phase = "report"; g.until = now + CHOICE;
}

/* ---------- L'escale ---------- */
function choose(g, k, now) {
  g.perk = k; if (k === "gaz") lose(g, -25); if (k === "boite") g.black = g.legCaused;
  if (g.opts.sab) { g.votes = fill(g, null); g.phase = "vote"; g.until = now + VOTE; } else nextLeg(g, now);
}
function nextLeg(g, now) { g.leg++; wait(g, "brief", now); }

function tally(g) {
  const n = {}; let cast = 0;
  g.votes.forEach(v => { if (v !== null) { cast++; n[v] = (n[v] || 0) + 1; } });
  const top = Object.keys(n).map(Number).find(k => n[k] * 2 > cast);
  return top ?? null;                                             /* la majorité stricte des votes, sinon rien */
}
function count(g, now) {
  if (g.phase === "final") return finish(g);
  const who = tally(g); g.jail = who !== null && who >= 0 ? who : -1; g.verdict = { who: g.jail, votes: g.votes };
  nextLeg(g, now);
}
function finish(g) {
  g.phase = "end"; g.until = 0;
  const found = g.opts.sab ? tally(g) === g.sab : false, up = g.result === "arrivee";
  g.found = found;
  g.pts = g.st.map((_, i) => i === g.sab ? (up ? 0 : 6) + (found ? 0 : 2) : (up ? 4 : 0) + (g.opts.sab && g.votes[i] === g.sab ? 2 : 0));
}

/** Tous les présents ont répondu ? */
function gather(g, now) {
  const p = here(g); if (!p.length) return;
  if (READY[g.phase] && p.every(i => g.ready[i])) g.phase === "role" ? wait(g, "brief", now) : takeoff(g, now);
  else if ((g.phase === "vote" || g.phase === "final") && p.every(i => g.votes[i] !== null)) count(g, now);
}

/** Applique le geste du joueur i. false : refusé ; "moi" : seul ce téléphone est concerné. */
export function act(g, i, m, now = Date.now()) {
  if (g.paused) return false;
  if (m.t === "ready" && READY[g.phase] && m.p === g.phase && !g.ready[i]) { g.ready[i] = true; gather(g, now); return true; }
  if (m.t === "perk" && g.phase === "report" && i === g.cap && g.offers.includes(m.k)) { choose(g, m.k, now); return true; }
  if (m.t === "vote" && (g.phase === "vote" || g.phase === "final") && m.p === g.phase && m.leg === g.leg && g.votes[i] === null) {
    if (!Number.isInteger(m.v) || m.v < -1 || m.v >= g.n || m.v === i) return false;
    g.votes[i] = m.v; gather(g, now); return true;
  }
  if (g.phase !== "fly" || m.leg !== g.leg || now < g.t0) return false;
  if (m.t === "set") {
    const b = Number.isInteger(m.c) && g.boards[i][m.c]; if (!b || g.inc.some(x => x.p === i && x.c === m.c)) return false;
    const d = ctl(g, i, m.c), v = m.v;
    const top = d.t === "s" ? 1 : d.t === "l" ? 4 : d.t === "c" ? d.w.length - 1 : d.t === "p" ? 1 : 20;
    if (!Number.isInteger(v) || v > top || v < (d.t === "s" || d.t === "c" ? 0 : 1)) return false;
    if (d.t !== "p" && d.t !== "m") b.v = v;
    if (!check(g, i, m.c, v, now)) return "moi";
    fly(g, now); return true;
  }
  if (m.t === "fix") { const k = g.inc.findIndex(x => x.id === m.id && x.p === i); if (k < 0) return false; g.inc.splice(k, 1); return true; }
  if (m.t === "hold" && g.ev?.k === "orage") { g.ev.holds[i] = !!m.on; fly(g, now); return true; }
  if (i === g.jail || !Number.isInteger(m.i) || m.i < 0 || m.i >= g.n || g.off[m.i]) return false;
  if (m.t === "kit" && g.kits[i] > 0 && m.i !== i && g.inc.some(x => x.p === m.i)) { g.kits[i]--; g.inc = g.inc.filter(x => x.p !== m.i); note(g, m.i, "aide"); return true; }
  if (m.t === "sab" && i === g.sab && g.charge > 0 && ["panne", "fuite", "parasite"].includes(m.k)) {
    if (!incident(g, m.k, m.i, true)) return false;
    if (g.charge === 2) g.chargeAt = now + CHARGE(g.n);
    g.charge--; return true;
  }
  return false;
}

/** Fait avancer la partie jusqu'à l'heure donnée. Renvoie true si les téléphones doivent être mis à jour. */
export function tick(g, now = Date.now()) {
  if (g.paused || g.phase === "end" || now < due(g)) return false;
  if (g.phase === "fly") fly(g, now);
  else if (g.phase === "role") wait(g, "brief", now);
  else if (g.phase === "brief") takeoff(g, now);
  else if (g.phase === "report") choose(g, pick(g.offers), now);
  else count(g, now);
  return true;
}
export function due(g) {
  if (g.paused || g.phase === "end") return 0;
  if (g.phase !== "fly") return g.until;
  if (!g.up) return g.t0;
  const t = [g.at + (g.inc.some(x => x.k === "fuite") ? 1000 : 2000), g.nat];
  if (g.ev) { t.push(g.ev.until); if (g.ev.since) t.push(g.ev.since + HOLD); } else if (g.evAt) t.push(g.evAt);
  if (g.ev?.k !== "orage") here(g).forEach(i => { if (g.orders[i]) t.push(g.orders[i].until); else if (i !== g.jail) t.push(g.next[i]); });
  return Math.max(g.at + 50, Math.min(...t));
}
/** En plein vol, l'état change sans arrêt : le salon l'enregistre moins souvent. */
export const live = g => g.phase === "fly";

/** Un téléphone s'absente ou revient : ses consignes et ses incidents sont annulés, sans pénalité. */
export function presence(g, i, on, now = Date.now()) {
  if (g.gone[i] || g.off[i] === !on || g.phase === "end") return;
  g.off[i] = !on;
  if (!on && g.phase === "fly") {
    g.inc = g.inc.filter(x => x.p !== i);
    g.orders.forEach((o, r) => { if (o && (r === i || o.p === i)) clear(g, r, now); });
  }
  const few = here(g).length < 2;
  if (few && !g.paused) g.paused = now;
  else if (!few && g.paused) { shift(g, now - g.paused); g.paused = 0; }
  if (!g.paused) gather(g, now);
}
/** Reprend après une pause : toutes les échéances sont décalées. */
function shift(g, d) {
  for (const k of ["until", "at", "t0", "nat", "evAt", "chargeAt"]) if (g[k]) g[k] += d;
  if (g.next) g.next = g.next.map(x => x + d);
  g.orders.forEach(o => { if (o) o.until += d; });
  if (g.ev) { g.ev.until += d; if (g.ev.since) g.ev.since += d; }
}

/** Personne ne bloque la partie : tout a une limite de temps. */
export const waitsFor = () => false;

/** Un joueur quitte la partie pour de bon. À moins de trois, elle s'arrête. */
export function drop(g, i, now = Date.now()) {
  if (g.phase === "end" || g.gone[i]) return;
  presence(g, i, false, now); g.gone[i] = true;
  if (g.phase !== "end" && g.gone.filter(x => !x).length < 3) { g.result = "arret"; g.phase = "end"; g.until = 0; g.pts = fill(g, 0); g.found = false; }
}

/** Ce que la place i a le droit de voir : jamais le rôle des autres, leurs consignes, ni la cause d'un incident. */
export function view(g, i, now = Date.now()) {
  const left = t => Math.max(0, t - now), P = POSTES;
  const v = { phase: g.phase, leg: g.leg, legs: g.legs, alt: Math.round(g.alt), prog: Math.min(100, Math.round(g.prog)), region: g.regions[g.leg], postes: g.postes.map(p => P[p].id), paused: !!g.paused,
    left: g.until ? left(g.until) : 0, cap: g.cap, jail: g.jail, perk: g.perk, sabo: i === g.sab, solo: !g.opts.sab };
  if (READY[g.phase]) { v.ready = g.ready; v.verdict = g.verdict; v.black = g.black; }
  if (g.phase === "fly") {
    v.wait = left(g.t0); v.kits = g.kits[i]; v.note = g.note[i]; v.leaks = g.inc.filter(x => x.k === "fuite").length;
    v.leak = g.inc.find(x => x.p === i && x.k === "fuite")?.id || 0;
    v.board = g.boards[i].map((b, c) => { const d = P[g.postes[i]].c[b.k]; return { n: d.n, t: d.t, w: d.w, v: b.v, out: g.inc.find(x => x.p === i && x.c === c)?.id || 0 }; });
    const o = g.orders[i]; v.order = o && { id: o.id, say: phrase(ctl(g, o.p, o.c), o.v), left: left(o.until), span: o.span, trap: o.trap };
    v.ev = g.ev && { k: g.ev.k, id: g.ev.id, left: left(g.ev.until), holds: g.ev.k === "orage" ? g.ev.holds : undefined };
    if (i === g.sab) { v.charge = g.charge; v.chargeIn = left(g.chargeAt); }
  }
  if (g.phase === "report" || g.phase === "vote" || g.phase === "final") { v.log = g.log; v.count = g.count; v.offers = g.offers; }
  if (g.phase === "vote" || g.phase === "final") { v.voted = g.votes.map(x => x !== null); v.mine = g.votes[i]; v.black = g.black; }
  if (g.phase === "final" || g.phase === "end") v.result = g.result;
  if (g.phase === "end") Object.assign(v, { sab: g.sab, votes: g.votes, found: g.found, pts: g.pts, st: g.st, caused: g.caused });
  return v;
}
