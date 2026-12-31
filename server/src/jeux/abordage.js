/*
 * Abordage ! : règles côté serveur. Aucun accès au réseau ni au stockage.
 * Trois téléphones : la place 0 est la mer, posée au milieu ; les places 1 et 2 sont l'intérieur des navires des équipes 0 et 1.
 * Phases : "equipes" (navire et prénoms), "pret" (rôles de la manche), "mer" (temps réel), puis "pret"… et enfin "end".
 * Le temps de la partie (g.clock, en millisecondes) avance par pas de 50 ms dans pas() : une pause l'arrête, sans rien décaler.
 */
import "../../../games/abordage/mer.js";
const { Mer } = globalThis;
export const min = 3, max = 3;
export const names = ["La mer", "Un navire", "L’autre navire"];

export const ROUND = 180_000, HOLD = 2200, HOLES = 5, MEN = 4, FIGHT = 10_000;
export const AMMO = ["boulet", "chaines", "poulpe"];
const PAS = 50, COUNT = 3600, FALL = 6000, STEP = 300, RELOAD = 800, CHOC = 7, LEAK = [2.4, 2.8], PUMP = .8, PUMP_MS = 280, STORM = 2.4, FX = 12_000, CROSS = 800;
const FIRST_FIGHT = 15_000, NEXT_FIGHT = 25_000, CRATE = 13_000, CARPENTER = 18;

const rnd = n => Math.floor(Math.random() * n), between = (a, b) => a + Math.random() * (b - a), two = f => [f(0), f(1)];
const isId = Number.isInteger, unit = x => typeof x === "number" && Number.isFinite(x);

/** level : 0 moussaillons, 1 capitaines. wins : manches à gagner. */
export function options(o) { return { level: o?.level === 1 ? 1 : 0, wins: o?.wins === 1 ? 1 : 2 }; }

export function start(n, opts) {
  return { opts, phase: "equipes", round: 0, wins: [0, 0], names: [null, null], ship: [null, null], ready: [false, false], off: [false, false, false], gone: false, paused: 0, seq: 0, ev: [], last: null,
    st: two(() => ({ tirs: 0, touches: 0, breches: 0, abordages: 0, caisses: 0 })) };
}

function sail(g, now) {
  const x = between(80, 150), y = between(235, 300), r = between(19, 26), rocs = [{ x, y, r }, { x: Mer.L - x, y: Mer.H - y, r }];
  if (g.opts.level) rocs.push({ x: Mer.L / 2, y: Mer.H / 2, r: 24 });
  Object.assign(g, {
    phase: "mer", at: now, clock: -COUNT, sync: 0, storm: false, rocs, crates: [], crateAt: 6000, balls: [], fight: null, fightAt: FIRST_FIGHT, ev: [],
    /* chaque navire part du côté de son équipe : le premier en bas, le second en haut */
    s: two(t => g.ship[t] ? { x: 290, y: 105, h: Math.PI, r: 0, w: 0, v: 1, k: 0, a: 0 } : { x: 110, y: 615, h: 0, r: 0, w: 0, v: 1, k: 0, a: 0 }),
    want: [0, 0], water: [0, 0], holes: [[], []], fx: [[], []], stock: two(() => [0, 0, 0]), rock: [0, 0], pump: [0, 0],
    guns: two(() => two(() => ({ n: 0, m: 0, e: .4, at: 0 })))
  });
}
function event(g, k, more) { g.ev.push({ s: ++g.seq, k, ...more }); if (g.ev.length > 12) g.ev.shift(); g.mod = true; }

/** Une brèche s'ouvre quelque part sur le téléphone, loin des autres. */
function hole(g, t) {
  const l = g.holes[t]; if (l.length >= HOLES) { g.water[t] += CHOC; return; }
  let p, best = -1;
  for (let k = 0; k < 12; k++) { const q = { x: between(.16, .84), y: between(.2, .84) }, d = Math.min(9, ...l.map(o => Math.hypot(o.x - q.x, (o.y - q.y) * 1.8))); if (d > best) { best = d; p = q; } }
  l.push({ id: ++g.seq, x: +p.x.toFixed(3), y: +p.y.toFixed(3), h: null });
}
const tangled = (g, t) => g.fx[t].some(f => f.k === "chaines");

function land(g, b) {
  const t = b.to, at = { x: Math.round(b.x1), y: Math.round(b.y1) };
  if (!Mer.dedans(g.s[t], b.x1, b.y1)) return event(g, g.rocs.some(r => Math.hypot(r.x - b.x1, r.y - b.y1) < r.r + 4) ? "roche" : "plouf", { ...at, by: 1 - t });
  g.st[1 - t].touches++; g.water[t] += CHOC;
  if (b.m === 0) hole(g, t);
  else { g.fx[t] = g.fx[t].filter(f => f.k !== AMMO[b.m]); g.fx[t].push({ id: ++g.seq, k: AMMO[b.m], until: g.clock + FX }); if (b.m === 1) g.s[t].w = g.s[t].r; }
  event(g, "touche", { ...at, t, m: b.m });
}

function openFight(g) {
  /* les navires se rangent bord à bord, là où ils se sont touchés */
  const [p, q] = g.s, x = Math.max(70, Math.min(Mer.L - 70, (p.x + q.x) / 2)), y = Math.max(70, Math.min(Mer.H - 70, (p.y + q.y) / 2)), n = p.h + Math.PI / 2, d = (Math.cos(n) * (q.x - p.x) + Math.sin(n) * (q.y - p.y) < 0 ? -1 : 1) * 25;
  if (Math.cos(q.h - p.h) < 0) q.h = Mer.tour(p.h + Math.PI); else q.h = p.h;
  Object.assign(p, { x: x - Math.cos(n) * d, y: y - Math.sin(n) * d, k: 0 }); Object.assign(q, { x: x + Math.cos(n) * d, y: y + Math.sin(n) * d, k: 0 });
  g.balls = []; g.holes.flat().forEach(h => { h.h = null; });
  g.fight = { until: g.clock + FIGHT, men: Array.from({ length: MEN * 2 }, (_, i) => ({ id: ++g.seq, on: i % 2, at: g.clock + 1500 + (i >> 1) * 180 })) };
  event(g, "abordage");
}
function closeFight(g) {
  const n = two(t => g.fight.men.filter(m => m.on === t).length), l = n[0] === n[1] ? -1 : n[0] > n[1] ? 0 : 1;
  g.fight = null; g.fightAt = g.clock + NEXT_FIGHT;
  const [p, q] = g.s, a = Math.atan2(q.y - p.y, q.x - p.x); Object.assign(p, { k: 100, a: a + Math.PI }); Object.assign(q, { k: 100, a });
  if (l >= 0) { g.st[1 - l].abordages++; g.water[l] += CHOC; hole(g, l); hole(g, l); g.stock[1 - l][1 + rnd(2)]++; }
  event(g, "degage", { t: l, n });
}

function finish(g, w, how) {
  g.wins[w]++; g.last = { w, how, water: g.water.map(Math.round) };
  event(g, "fin", { w });
  Object.assign(g, { balls: [], crates: [], fight: null, fx: [[], []], holes: [[], []], ready: [false, false], fall: g.at + FALL }); g.round++;
  g.phase = g.wins[w] >= g.opts.wins ? "end" : "pret"; if (g.phase === "end") g.winner = w;
}

/** Un pas de 50 ms. */
function pas(g) {
  const c = g.clock += PAS;
  if (c <= 0) { if (c === 0) g.mod = true; return; }
  if (g.fight) { if (c >= g.fight.until) closeFight(g); return; }
  for (const t of [0, 1]) {
    const s = g.s[t], tied = tangled(g, t);
    s.v = (1 - .35 * Math.min(100, g.water[t]) / 100) * (tied ? .45 : 1); if (!tied) s.w = g.want[t];
    if (Mer.pas(s, g.rocs) && c >= g.rock[t]) { g.rock[t] = c + 7000; g.water[t] += 2; hole(g, t); event(g, "recif", { t, x: Math.round(s.x), y: Math.round(s.y) }); }
  }
  if (Mer.duo(...g.s) && c >= g.fightAt) return openFight(g);
  for (const b of g.balls.filter(b => c >= b.until)) { g.balls.splice(g.balls.indexOf(b), 1); land(g, b); }
  for (const k of [...g.crates]) {
    const t = [0, 1].filter(t => Math.hypot(g.s[t].x - k.x, g.s[t].y - k.y) < 36).sort((a, b) => Math.hypot(g.s[a].x - k.x, g.s[a].y - k.y) - Math.hypot(g.s[b].x - k.x, g.s[b].y - k.y))[0];
    if (t === undefined) continue;
    g.crates.splice(g.crates.indexOf(k), 1); g.st[t].caisses++;
    if (k.m) g.stock[t][k.m]++; else { g.water[t] = Math.max(0, g.water[t] - CARPENTER); g.holes[t] = []; }
    event(g, "caisse", { t, m: k.m, x: Math.round(k.x), y: Math.round(k.y) });
  }
  if (c >= g.crateAt) {
    g.crateAt = c + CRATE;
    /* au milieu de la carte : aussi loin des deux départs */
    if (g.crates.length < 2) { let p; for (let k = 0; k < 20; k++) { p = { x: between(50, 350), y: between(260, 460) }; if (g.rocs.every(r => Math.hypot(r.x - p.x, r.y - p.y) > r.r + 40) && g.s.every(s => Math.hypot(s.x - p.x, s.y - p.y) > 70)) break; } g.crates.push({ id: ++g.seq, x: Math.round(p.x), y: Math.round(p.y), m: rnd(3) }); event(g, "flotte", {}); }
  }
  for (const t of [0, 1]) {
    for (const h of g.holes[t].filter(h => h.h !== null && c - h.h >= HOLD)) { g.holes[t].splice(g.holes[t].indexOf(h), 1); g.st[t].breches++; event(g, "bouche", { t }); }
    const n = g.fx[t].length; g.fx[t] = g.fx[t].filter(f => c < f.until); if (g.fx[t].length < n) g.mod = true;
    g.water[t] += flow(g, t) * PAS / 1000;
  }
  if (!g.storm && c >= ROUND) { g.storm = true; event(g, "tempete"); }
  const sunk = [0, 1].filter(t => g.water[t] >= 100);
  if (sunk.length) {
    /* les deux ensemble : le plus rempli, puis celui qui a le moins touché, puis le sort */
    const l = sunk.length < 2 ? sunk[0] : g.water[0] !== g.water[1] ? +(g.water[1] > g.water[0]) : g.st[0].touches !== g.st[1].touches ? +(g.st[1].touches < g.st[0].touches) : rnd(2);
    return finish(g, 1 - l, g.storm ? "tempete" : "coule");
  }
  if (c >= g.sync) { g.sync = c + 1000; g.mod = true; }
}
/** Eau qui entre, en % par seconde. */
const flow = (g, t) => g.holes[t].filter(h => h.h === null).length * LEAK[g.opts.level] + (g.storm ? STORM : 0);

const cleanName = s => typeof s === "string" ? s.replace(/[\p{C}\s]+/gu, " ").trim().slice(0, 14).trim() : "";

export function act(g, i, m, now = Date.now()) {
  if (g.paused || g.phase === "end") return false;
  const t = i - 1;                                               /* équipe de ce téléphone ; -1 pour la mer */
  if (t < 0) return false;
  if (m.t === "team" && g.phase === "equipes") {
    if (m.undo) { g.names[t] = g.ship[t] = null; return true; }
    const l = Array.isArray(m.names) ? m.names.slice(0, 3).map(cleanName).filter(Boolean) : [];
    if (l.length < 2 || new Set(l.map(x => x.toLowerCase())).size < l.length || ![0, 1].includes(m.ship) || g.ship[1 - t] === m.ship) return false;
    if (g.names[1 - t]?.some(x => l.some(y => y.toLowerCase() === x.toLowerCase()))) return { say: { t: "double" } };
    g.names[t] = l; g.ship[t] = m.ship; if (g.names[1 - t]) g.phase = "pret";
    return true;
  }
  if (m.t === "ready" && g.phase === "pret" && m.r === g.round && !g.ready[t]) {
    if (g.fall && now < g.fall - 2000) return false;
    g.ready[t] = true; if (g.ready[1 - t]) { g.fall = 0; sail(g, now); }
    return true;
  }
  if (g.phase !== "mer" || g.clock < 0 || m.r !== g.round) return false;
  const c = g.clock;
  if (m.t === "jette" && g.fight) { const p = g.fight.men.find(p => p.id === m.id); if (!p || p.on !== t || c < p.at) return false; p.on = 1 - t; p.at = c + CROSS; return true; }
  if (g.fight) return false;
  if (m.t === "helm" && unit(m.a)) { g.want[t] = Math.max(-1, Math.min(1, m.a)); return true; }
  const gun = g.guns[t][m.c];
  if (m.t === "load" && gun && m.k === gun.n + 1 && m.k <= 3 && c >= gun.at) {
    if (m.k === 2) { const a = AMMO[m.m] && (!m.m || g.stock[t][m.m] > 0) ? m.m : 0; if (a) g.stock[t][a]--; gun.m = a; }
    gun.n = m.k; gun.at = c + STEP; return true;
  }
  if (m.t === "aim" && gun && unit(m.e)) { gun.e = Math.max(0, Math.min(1, m.e)); return gun.n === 3 && !g.opts.level ? true : "moi"; }
  if (m.t === "fire" && gun?.n === 3 && c >= gun.at) {
    if (unit(m.e)) gun.e = Math.max(0, Math.min(1, m.e));
    const s = g.s[t], p = Mer.cible(s, m.c, gun.e), d = Mer.portee(gun.e);
    g.balls.push({ id: ++g.seq, to: 1 - t, m: gun.m, x0: s.x, y0: s.y, x1: p.x, y1: p.y, at: c, until: c + 600 + d * 3 });
    g.st[t].tirs++; Object.assign(gun, { n: 0, m: 0, at: c + RELOAD }); event(g, "feu", { t, c: m.c });
    return true;
  }
  if (m.t === "hold") { const h = g.holes[t].find(h => h.id === m.id); if (!h || (h.h !== null) === !!m.on) return false; h.h = m.on ? c : null; return true; }
  if (m.t === "pump" && !g.storm && c >= g.pump[t]) { g.pump[t] = c + PUMP_MS; g.water[t] = Math.max(0, g.water[t] - PUMP); return true; }
  if (m.t === "clear") { const k = g.fx[t].findIndex(f => isId(m.id) && f.id === m.id); if (k < 0) return false; g.fx[t].splice(k, 1); return true; }
  return false;
}

export function due(g) { return g.paused || g.phase !== "mer" ? 0 : g.at + 2 * PAS; }

/** Fait avancer la partie jusqu'à maintenant. Vrai s'il y a du nouveau à envoyer ; entre-temps, les téléphones calculent la même marche. */
export function tick(g, now = Date.now()) {
  if (g.paused || g.phase !== "mer") return false;
  if (now - g.at > 5000) g.at = now - PAS;                       /* serveur endormi ou redémarré : on reprend où on en était */
  while (g.phase === "mer" && g.at + PAS <= now) { g.at += PAS; pas(g); }
  const mod = !!g.mod; g.mod = false; return mod;
}
export const live = g => g.phase === "mer";

/** Un téléphone absent met tout en pause : sans lui, il manque la mer ou un navire. */
export function presence(g, i, on, now = Date.now()) {
  g.off[i] = !on;
  if (!on && i > 0 && g.phase === "mer") g.holes[i - 1].forEach(h => { h.h = null; });
  const stop = g.off.some(Boolean);
  if (stop && !g.paused) { tick(g, now); g.paused = now; }
  else if (!stop && g.paused) { g.paused = 0; g.at = now; }
}
export const waitsFor = () => false;
export function drop(g) { if (g.phase !== "end") { g.phase = "end"; g.gone = true; g.winner = -1; g.paused = 0; } }

const round = (o, k) => Object.fromEntries(Object.entries(o).map(([n, v]) => [n, typeof v === "number" ? Math.round(v * k) / k : v]));

/** La mer voit la bataille. Un navire ne reçoit jamais les boulets qui arrivent, ni l'eau, ni les canons de l'autre : il faut regarder la mer. */
export function view(g, i, now = Date.now()) {
  const t = i - 1, left = x => Math.max(0, x - g.clock);
  const v = { phase: g.phase, round: g.round, wins: g.wins, need: g.opts.wins, level: g.opts.level, names: g.names, ship: g.ship, ready: g.ready, last: g.last, paused: !!g.paused, off: g.off, team: t };
  if (g.phase === "end") return { ...v, winner: g.winner, gone: g.gone, st: g.st, ev: t < 0 ? g.ev : [] };
  if (g.phase === "pret") return { ...v, fall: g.fall ? Math.max(0, g.fall - now) : 0, ev: t < 0 ? g.ev : [] };
  if (g.phase !== "mer") return v;
  Object.assign(v, { wait: Math.max(0, -g.clock), left: Math.max(0, ROUND - Math.max(0, g.clock)), storm: g.storm, s: g.s.map(s => round(s, 1000)), rocs: g.rocs.map(r => round(r, 10)) });
  const men = g.fight && { left: left(g.fight.until), men: g.fight.men.map(m => ({ id: m.id, on: m.on, left: left(m.at) })) };
  if (t < 0) return { ...v, fight: men, water: g.water.map(w => Math.round(w * 10) / 10), flow: [flow(g, 0), flow(g, 1)], crates: g.crates, ev: g.ev,
    aim: g.guns.map(l => l.map(q => q.n === 3 && !g.opts.level ? { e: q.e, m: q.m } : null)),
    balls: g.balls.map(b => ({ ...round(b, 10), left: left(b.until), span: b.until - b.at, at: undefined, until: undefined })) };
  return { ...v, fight: men && { left: men.left, n: [0, 1].map(k => men.men.filter(m => m.on === k).length), men: men.men.filter(m => m.on === t) },
    water: Math.round(g.water[t] * 10) / 10, flow: flow(g, t), stock: g.stock[t], guns: g.guns[t].map(q => ({ n: q.n, m: q.m, e: q.e, left: left(q.at) })),
    holes: g.holes[t].map(h => ({ id: h.id, x: h.x, y: h.y, held: h.h === null ? 0 : g.clock - h.h + 1 })), fx: g.fx[t].map(f => ({ id: f.id, k: f.k, left: left(f.until) })),
    ev: g.ev.filter(e => e.t === t && e.k !== "feu" || e.k === "abordage" || e.k === "degage" || e.k === "tempete" || (e.by === t)) };
}
