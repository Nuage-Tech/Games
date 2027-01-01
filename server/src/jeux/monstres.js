/*
 * Monstres en ville : règles côté serveur. Aucun accès au réseau ni au stockage.
 * Trois téléphones : la place 0 est la ville posée au milieu, les places 1 et 2 commandent les monstres des équipes 0 et 1.
 * look : ce à quoi ressemble le monstre de chaque équipe : 0 Croquebitume, 1 Barbanouk, ou la recette d'un monstre inventé (monstres-inventeur.js). La force est la même pour tous.
 * Phases : "equipes" (monstre et prénoms), "pret" (rôles de la manche), "duel" (temps réel), puis "pret"… et enfin "end".
 * La ville fait 10 sur 20 : x va de -5 à 5, y de -10 à 10. Le côté 0 est en bas (y = 10), le côté 1 en haut.
 * Le serveur calcule tout le combat, pas à pas ; les téléphones d'équipe n'envoient que des gestes.
 */
import { inventer, phrase, PAR_JOUR } from "./monstres-inventeur.js";
const { verifier, distinguer, lire } = globalThis.Pieces;

export const min = 3, max = 3;
export const names = ["La ville", "Une équipe", "L’autre équipe"];   /* pas de prénom à l'entrée : les places sont des téléphones */

export const HP = 180, ROUND = 180_000, COLS = 4, ROWS = 8, RAGE = 100;
/* rythme de la partie, en ms */
const STEP = 40, BEAT = 80, COUNT = 5200, FALL = 6500;
const ARM = 550, HAMMER = 1100, TOGETHER = 280, JUMP = 5000, AIR = 650, STUN = 500, DOWN = 5000, SAFE = 1300, CHARGE = 1000, BEAM = 1700, PULSE = 200, FLIGHT = 1800;
export const ESSAIS = 8;                                         /* monstres inventés par équipe et par partie */
export const TAPS = 14;                                          /* touchers pour se relever */
/* dégâts */
const D = { poing: 4, marteau: 7, immeuble: 14, tour: 20, bond: 8, souffle: 7, missile: 3 };
const SPEED = 2.6, THROW = 9, RANGE = 9.5;
const PASSES = 4;                                                /* un hélicoptère renvoyé tant de fois finit par s'écraser */

const rnd = n => Math.floor(Math.random() * n), two = f => [f(0), f(1)], clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const turn = (a, b) => { let d = (b - a) % (2 * Math.PI); if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI; return d; };
export const lotX = i => (i % COLS) * 2.5 - 3.75, lotY = i => Math.floor(i / COLS) * 2.5 - 8.75;

/** level : 0 première sortie (visée aidée), 1 grand fracas. wins : manches à gagner. */
export function options(o) { return { level: o?.level === 1 ? 1 : 0, wins: o?.wins === 1 ? 1 : 2 }; }
const LV = [{ cone: .55, turn: 1.8, shot: 4500 }, { cone: .22, turn: 1.05, shot: 3200 }];

export function start(n, opts) {
  return { opts, phase: "equipes", round: 0, wins: [0, 0], names: [null, null], side: [null, null], look: [null, null], atelier: [null, null], ready: [false, false], off: [false, false, false], gone: false, paused: 0, seq: 0, ev: [], last: null,
    st: two(() => ({ coups: 0, degats: 0, immeubles: 0, lancers: 0, souffles: 0, helicos: 0 })) };
}

/** Une ville : 0 parc, 1 maisons (écrasées en marchant), 2 immeuble, 3 tour. La même vue des deux côtés, pour être juste. */
export function city() {
  const half = [0, 2, 2, 0, 1, 1, 1, 1, 2, 3, 1, 2, 3, 1, 2, 1];   /* rangées 4 à 7, du centre vers le bas, avant mélange */
  const l = Array(32).fill(0), near = [2, 3, 1, 2, 1, 3, 2, 1, 2, 1, 3, 1];
  for (let i = near.length - 1; i > 0; i--) { const j = rnd(i + 1); [near[i], near[j]] = [near[j], near[i]]; }
  for (let i = 0; i < 12; i++) l[16 + i] = near[i];
  half.slice(0, 4).forEach((v, i) => { l[28 + i] = i === 1 || i === 2 ? 0 : 1 + rnd(2); });   /* place dégagée au départ de chaque monstre */
  for (let i = 0; i < 16; i++) l[i] = l[31 - i];
  return l;
}
function monster(side) {
  return { x: 0, y: side ? -8.6 : 8.6, a: side ? Math.PI / 2 : -Math.PI / 2, dx: 0, dy: 0, hp: HP, rage: 0, carry: 0, guard: false, arm: [0, 0], last: [0, 0], jump: 0, air: null, stun: 0, down: 0, taps: 0, safe: 0, charge: 0, beam: null, push: null };
}
function duel(g, now) {
  const t0 = now + COUNT;
  Object.assign(g, { phase: "duel", t0, until: t0 + ROUND, at: t0, sudden: false, m: two(t => monster(g.side[t])), lots: city(), prj: [], heli: [], next: [t0 + 30_000, t0 + 80_000], ev: [], sig: "" });
}
function event(g, k, more) { g.ev.push({ s: ++g.seq, k, ...more }); if (g.ev.length > 14) g.ev.shift(); }

const solid = v => v > 1, reach = (m, x, y) => Math.hypot(x - m.x, y - m.y);
const busy = (m, now) => m.down || m.air || m.beam || m.charge || now < m.stun;
const rage = (m, n) => { m.rage = Math.min(RAGE, m.rage + n); };
/** Le bâtiment debout le plus proche devant le monstre, ou -1. */
function ahead(g, t, far, wide) {
  const m = g.m[t]; let best = -1, bd = far;
  g.lots.forEach((v, i) => { if (!solid(v)) return; const x = lotX(i), y = lotY(i), d = reach(m, x, y); if (d < bd && Math.abs(turn(m.a, Math.atan2(y - m.y, x - m.x))) < wide) { best = i; bd = d; } });
  return best;
}
/** Un bâtiment perd n étages. how : ce qui l'a touché. */
function wreck(g, t, i, n, how) {
  const v = g.lots[i]; if (!v) return;
  g.lots[i] = v === 1 || v - n < 1 ? 0 : v - n;
  /* il ne reste qu'un étage : ce n'est plus qu'une maison à écraser */
  rage(g.m[t], v === 1 ? 7 : 6 * Math.min(n, v));
  if (!g.lots[i]) g.st[t].immeubles++;
  event(g, "casse", { t, c: i, v: g.lots[i], w: v, how });
}
const crush = (g, t, x, y, r, how) => g.lots.forEach((v, i) => { if (v && Math.hypot(lotX(i) - x, lotY(i) - y) < r) wreck(g, t, i, 9, how); });

/** Le monstre t reçoit n points. Renvoie "garde", "rien" ou "coup". */
function hurt(g, t, n, now, { how, big, from, push = 0 }) {
  const m = g.m[t], o = g.m[1 - t];
  if (g.phase !== "duel" || m.down || now < m.safe || (m.air && how !== "missile")) return "rien";
  const held = m.guard && how !== "missile";
  if (held) n = Math.max(1, Math.round(n * .3));
  n = Math.min(n, m.hp); m.hp -= n; rage(m, n * .8);
  if (how !== "missile" && how !== "souffle") rage(o, n * .5);
  if (how !== "missile") { g.st[1 - t].coups++; g.st[1 - t].degats += n; }
  if (push && from) { const a = Math.atan2(m.y - from.y, m.x - from.x), k = held ? .4 : 1; m.push = { x: Math.cos(a) * push * k, y: Math.sin(a) * push * k }; }
  event(g, held ? "garde" : "coup", { t, n, how });
  if (!m.hp || (g.sudden && how !== "missile")) { finish(g, 1 - t, now); return "coup"; }
  if (big && !held) { m.down = now + DOWN; m.taps = TAPS; m.carry = 0; m.guard = false; m.charge = 0; m.beam = null; event(g, "terre", { t }); }
  if (held && how === "poing") { o.stun = now + STUN; rage(m, 6); }
  return held ? "garde" : "coup";
}

function finish(g, w, now) {
  const l = g.m[1 - w];
  g.wins[w]++; g.last = { w, hp: g.m.map(m => Math.ceil(m.hp)), how: l.hp ? g.sudden ? "subite" : "temps" : "ko" };
  event(g, "fin", { w });
  g.prj = []; g.heli = []; g.ready = [false, false]; g.round++; g.fall = now + FALL;
  g.phase = g.wins[w] >= g.opts.wins ? "end" : "pret"; if (g.phase === "end") g.winner = w;
}

const cleanName = s => typeof s === "string" ? s.replace(/[\p{C}\s]+/gu, " ").trim().slice(0, 14).trim() : "";

/** Gestes d'une équipe pendant le combat. "muet" : accepté, personne n'a besoin d'être prévenu tout de suite. */
function gesture(g, t, m, now) {
  const me = g.m[t], o = g.m[1 - t], L = LV[g.opts.level];
  if (m.t === "go") {
    let x = +m.x || 0, y = +m.y || 0; const d = Math.hypot(x, y);
    if (!Number.isFinite(d)) return false;
    if (d > 1) { x /= d; y /= d; }
    const k = g.side[t] ? -1 : 1; me.dx = d < .15 ? 0 : x * k; me.dy = d < .15 ? 0 : y * k;   /* « en haut » veut dire loin de soi, des deux côtés */
    return "muet";
  }
  if (m.t === "up") { if (!me.down) return false; if (--me.taps <= 0) stand(g, t, now); return true; }
  if (m.t === "guard") { const on = !!m.on && !busy(me, now) && !me.carry; if (on === me.guard) return false; me.guard = on; return true; }
  if (m.t === "charge") {
    if (!m.on) { if (!me.charge) return false; me.charge = 0; return true; }
    if (me.charge || busy(me, now) || me.rage < RAGE) return false;
    me.carry = 0; me.charge = now; me.guard = false; event(g, "charge", { t }); return true;
  }
  if (m.t === "beam") {
    if (!me.charge || me.rage < RAGE) return false;
    /* le réseau a retardé le début de la charge : le souffle partira dès qu'elle sera complète */
    if (now - me.charge < CHARGE - 150) { if (now - me.charge < CHARGE / 2) return false; me.soon = me.charge; return "muet"; }
    spit(g, t, now); return true;
  }
  if (m.t === "swat") {
    const h = g.heli.find(h => h.id === m.id && h.t === t && now >= h.at); if (!h) return false;
    g.st[t].helicos++;
    if (++h.n >= PASSES) { g.heli.splice(g.heli.indexOf(h), 1); g.next.push(now + 22_000); g.next.sort((a, b) => a - b); event(g, "helicofin", { t }); }
    else { h.t = 1 - t; h.at = now + FLIGHT; h.shot = h.at + L.shot; event(g, "helico", { t: 1 - t, o: t }); }
    return true;
  }
  if (busy(me, now)) return false;
  if (m.t === "jump") {
    if (now < me.jump) return false;
    const a = me.dx || me.dy ? Math.atan2(me.dy, me.dx) : me.a;
    me.a = a; me.guard = false; me.jump = now + JUMP; me.air = { at: now, until: now + AIR, x: me.x, y: me.y, u: clamp(me.x + Math.cos(a) * 3.2, -4.4, 4.4), v: clamp(me.y + Math.sin(a) * 3.2, -8.9, 8.9) };
    event(g, "bond", { t }); return true;
  }
  if (m.t === "hit" && (m.k === 0 || m.k === 1)) {
    if (me.carry || now < me.arm[m.k]) return false;
    me.guard = false; me.last[m.k] = now;
    const both = now - me.last[1 - m.k] <= TOGETHER; me.arm[m.k] = now + ARM; if (both) { me.arm = [now + HAMMER, now + HAMMER]; me.last = [0, 0]; }
    event(g, "poing", { t, arm: both ? 2 : m.k });
    const a = Math.atan2(o.y - me.y, o.x - me.x);
    if (reach(me, o.x, o.y) < 2.1 && Math.abs(turn(me.a, a)) < L.turn) { me.a = a; hurt(g, 1 - t, both ? D.marteau : D.poing, now, { how: both ? "marteau" : "poing", from: me, push: both ? 1.3 : .35 }); return true; }
    const i = ahead(g, t, 2.2, 1.3); if (i >= 0) wreck(g, t, i, both ? 2 : 1, "poing");
    return true;
  }
  if (m.t === "grab") {
    if (me.carry) return false;
    const i = ahead(g, t, 2.3, 1.5); if (i < 0) return { say: { t: "loin" } };
    me.carry = g.lots[i]; me.guard = false; me.a = Math.atan2(lotY(i) - me.y, lotX(i) - me.x); g.lots[i] = 0; rage(me, 3); g.st[t].immeubles++; event(g, "arrache", { t, c: i, w: me.carry }); return true;
  }
  if (m.t === "throw") {
    if (!me.carry) return false;
    const a = Math.atan2(o.y - me.y, o.x - me.x), aim = Math.abs(turn(me.a, a)) < L.cone && !o.down; if (aim) me.a = a;
    g.prj.push({ id: ++g.seq, t, k: me.carry, x: me.x + Math.cos(me.a), y: me.y + Math.sin(me.a), a: me.a, d: 1, range: aim ? Math.min(RANGE, reach(me, o.x, o.y) + 1.5) : RANGE });
    g.st[t].lancers++; me.carry = 0; me.arm = [now + ARM, now + ARM]; event(g, "lance", { t }); return true;
  }
  return false;
}

/** Travail long demandé par act ({ later }) : l'IA invente le monstre, pendant que la partie continue. */
export const later = (env, job, quota) => inventer(env, job.d, n => quota(n, PAR_JOUR));
/** Son résultat. Renvoie vrai si les téléphones doivent être prévenus. */
export function done(g, { t, n }, r) { const a = g.atelier[t]; if (g.phase !== "equipes" || !a || a.n !== n) return false; a.at = 0; a.r = r; return true; }

function stand(g, t, now) { const m = g.m[t]; m.down = 0; m.taps = 0; m.safe = now + SAFE; event(g, "debout", { t }); }

export function act(g, i, m, now = Date.now()) {
  if (g.paused || g.phase === "end") return false;
  const t = i - 1;                                               /* équipe de ce téléphone ; -1 pour la ville */
  if (t < 0) return false;
  if (m.t === "team" && g.phase === "equipes") {
    if (m.undo) { g.names[t] = g.side[t] = g.look[t] = null; return true; }
    const l = Array.isArray(m.names) ? m.names.slice(0, 3).map(cleanName).filter(Boolean) : [];
    if (l.length < 2 || new Set(l.map(x => x.toLowerCase())).size < l.length) return false;
    /* la mine : un monstre tout prêt (un seul exemplaire de chaque) ou une recette ; un ancien téléphone n'envoie que side */
    const o = g.look[1 - t]; let look = m.look ?? m.side; if (typeof look === "object") look = verifier(look);
    if (look === null || (typeof look !== "object" && ![0, 1].includes(look)) || look === o) return false;
    /* un prénom ne peut pas être dans les deux équipes : les statistiques les confondraient */
    if (g.names[1 - t]?.some(x => l.some(y => y.toLowerCase() === x.toLowerCase()))) return { say: { t: "double" } };
    if (typeof look === "object" && o !== null) look = distinguer(look, o === 0 ? "rouge" : o === 1 ? "bleu" : lire(o.p).couleur);
    if (typeof o === "object" && o && typeof look === "number") g.look[1 - t] = distinguer(o, look ? "bleu" : "rouge");
    /* le côté de la table : celui du monstre tout prêt s'il est libre */
    const veut = typeof look === "number" ? look : t, pris = g.side[1 - t];
    g.names[t] = l; g.look[t] = look; g.side[t] = pris === null ? veut : 1 - pris;
    if (g.names[1 - t]) g.phase = "pret";
    return true;
  }
  if (m.t === "invente" && g.phase === "equipes" && !g.names[t]) {
    const d = phrase(m.d), a = g.atelier[t] || { n: 0 };
    if (d.length < 3 || a.n >= ESSAIS || (a.at && now - a.at < 20_000)) return false;
    g.atelier[t] = { n: a.n + 1, at: now, r: a.r };
    return { later: { t, d, n: a.n + 1 } };
  }
  if (m.t === "ready" && g.phase === "pret" && m.r === g.round && !g.ready[t]) {
    if (g.fall && now < g.fall - 1500) return false;
    g.ready[t] = true; if (g.ready[1 - t]) { g.fall = 0; duel(g, now); }
    return true;
  }
  if (g.phase !== "duel" || now < g.t0 || m.r !== g.round) return false;
  return gesture(g, t, m, now);
}

/* ---------- Un pas de combat ---------- */
function walk(g, t, dt, now) {
  const m = g.m[t];
  if (m.push) { m.x += m.push.x * dt * 6; m.y += m.push.y * dt * 6; const k = Math.max(0, 1 - dt * 6); m.push.x *= k; m.push.y *= k; if (Math.hypot(m.push.x, m.push.y) < .03) m.push = null; }
  if (m.air) {
    const p = Math.min(1, (now - m.air.at) / AIR); m.x = m.air.x + (m.air.u - m.air.x) * p; m.y = m.air.y + (m.air.v - m.air.y) * p;
    if (p < 1) return;
    m.air = null; event(g, "atterrit", { t }); crush(g, t, m.x, m.y, 1.35, "bond");
    const o = g.m[1 - t]; if (reach(m, o.x, o.y) < 2.1) hurt(g, 1 - t, D.bond, now, { how: "bond", from: m, push: 1.2 });
    return;
  }
  if (m.down) { if (now >= m.down) stand(g, t, now); return; }
  if (now < m.stun) return;
  const want = m.dx || m.dy ? Math.atan2(m.dy, m.dx) : m.a, d = turn(m.a, want), max = (m.beam ? .75 : m.charge ? 1.6 : 9) * dt;
  m.a += clamp(d, -max, max);
  if (m.beam || m.charge) return;
  const v = SPEED * (m.carry ? .72 : m.guard ? .45 : 1) * dt; m.x += m.dx * v; m.y += m.dy * v;
}
function collide(g, now) {
  const [a, b] = g.m;
  if (!a.air && !b.air) { const d = reach(a, b.x, b.y), gap = 1.6; if (d < gap) { const k = (gap - d) / 2, c = d ? (b.x - a.x) / d : 0, s = d ? (b.y - a.y) / d : 1; a.x -= c * k; a.y -= s * k; b.x += c * k; b.y += s * k; } }
  g.m.forEach((m, t) => {
    if (!m.air) g.lots.forEach((v, i) => {
      if (!v) return; const x = lotX(i), y = lotY(i), d = reach(m, x, y);
      if (v === 1) { if (d < 1.05) wreck(g, t, i, 1, "pied"); }
      else if (d < 1.25) {
        const c = (m.x - x || .01) / (d || 1), s = (m.y - y) / (d || 1); m.x += c * (1.25 - d); m.y += s * (1.25 - d);
        /* il glisse le long du mur au lieu de rester collé, et toujours vers la ville quand il est au bord */
        if (m.dx * c + m.dy * s < -.5 && !m.charge && !m.beam && !m.down && now >= m.stun) { const e = m.dy * c - m.dx * s, w = Math.abs(x) > 3 && Math.abs(s) > .7 ? Math.sign(x * s) : Math.sign(e) || 1; m.x -= s * w * .055; m.y += c * w * .055; }
      }
    });
    m.x = clamp(m.x, -4.4, 4.4); m.y = clamp(m.y, -8.9, 8.9);
  });
}
function fly(g, dt, now) {
  for (const p of [...g.prj]) {
    const s = THROW * dt; p.x += Math.cos(p.a) * s; p.y += Math.sin(p.a) * s; p.d += s;
    const o = g.m[1 - p.t]; let hit = null;
    if (!o.air && !o.down && Math.hypot(o.x - p.x, o.y - p.y) < 1.15) { hit = "monstre"; hurt(g, 1 - p.t, p.k > 2 ? D.tour : D.immeuble, now, { how: "immeuble", big: true, from: { x: p.x - Math.cos(p.a), y: p.y - Math.sin(p.a) }, push: 1.5 }); }
    else if (p.d > 2.2) { const i = g.lots.findIndex((v, i) => v > 2 && Math.hypot(lotX(i) - p.x, lotY(i) - p.y) < .95); if (i >= 0) { hit = "tour"; wreck(g, p.t, i, 9, "immeuble"); } }   /* seule une tour est assez haute pour arrêter un immeuble */
    if (!hit && (p.d >= p.range || Math.abs(p.x) > 5.4 || Math.abs(p.y) > 10.4)) { hit = "sol"; crush(g, p.t, p.x, p.y, 1.1, "immeuble"); }
    if (hit) { event(g, "impact", { t: p.t, id: p.id, x: r2(p.x), y: r2(p.y), hit, w: p.k }); g.prj.splice(g.prj.indexOf(p), 1); if (g.phase !== "duel") return; }
  }
}
function spit(g, t, now) { const m = g.m[t]; m.charge = m.soon = 0; m.rage = 0; m.beam = { at: now, until: now + BEAM, next: now + PULSE, dealt: 0 }; g.st[t].souffles++; event(g, "souffle", { t }); }
function breath(g, t, now) {
  const m = g.m[t]; if (m.charge && m.soon === m.charge && now - m.charge >= CHARGE - 150) spit(g, t, now);
  const b = m.beam; if (!b) return;
  while (g.phase === "duel" && m.beam && b.next <= now && b.next <= b.until) {
    const far = (b.next - b.at) / 1000 * 16, c = Math.cos(m.a), s = Math.sin(m.a), on = (x, y, w) => { const dx = x - m.x, dy = y - m.y, f = dx * c + dy * s; return f > .3 && f < far && Math.abs(dx * s - dy * c) < w; };
    g.lots.forEach((v, i) => { if (v && on(lotX(i), lotY(i), 1)) wreck(g, t, i, 9, "souffle"); }); m.rage = 0;   /* le souffle ne recharge pas la rage */
    const o = g.m[1 - t]; b.next += PULSE;
    if (on(o.x, o.y, 1.1)) { const last = b.dealt >= 5 || b.next > b.until; if (hurt(g, 1 - t, D.souffle, now, { how: "souffle", big: last, from: m, push: .35 }) !== "rien") b.dealt++; }
  }
  if (m.beam && now >= b.until) m.beam = null;
}
function copters(g, now) {
  const L = LV[g.opts.level];
  if (g.next.length && now >= g.next[0]) { g.next.shift(); const t = g.m[0].hp === g.m[1].hp ? rnd(2) : g.m[0].hp > g.m[1].hp ? 0 : 1; g.heli.push({ id: ++g.seq, t, at: now + 2600, shot: now + 2600 + L.shot, n: 0 }); event(g, "helico", { t }); }
  for (const h of g.heli) if (g.phase === "duel" && now >= h.shot) { h.shot = now + L.shot; if (g.m[h.t].hp > D.missile) { event(g, "missile", { t: h.t, id: h.id }); hurt(g, h.t, D.missile, now, { how: "missile" }); } }   /* l'armée ne donne jamais le coup de grâce */
}

export function due(g) { return g.paused || g.phase !== "duel" ? 0 : Math.max(g.t0, g.at + BEAT); }

/** Fait avancer le combat. Renvoie "plateau" quand rien n'a changé pour les téléphones d'équipe. */
export function tick(g, now = Date.now()) {
  if (!due(g) || now < due(g)) return false;
  if (now - g.at > 2000) g.at = now - 2000;                       /* serveur endormi : on ne rattrape pas tout */
  while (g.at + STEP <= now && g.phase === "duel") {
    g.at += STEP; const n = g.at, dt = STEP / 1000;
    walk(g, 0, dt, n); if (g.phase !== "duel") break; walk(g, 1, dt, n); if (g.phase !== "duel") break;
    collide(g, n); fly(g, dt, n); if (g.phase !== "duel") break;
    breath(g, 0, n); if (g.phase !== "duel") break; breath(g, 1, n); if (g.phase !== "duel") break; copters(g, n);
    if (!g.sudden && n >= g.until) { const [a, b] = g.m; if (Math.ceil(a.hp) !== Math.ceil(b.hp)) finish(g, a.hp > b.hp ? 0 : 1, n); else { g.sudden = true; event(g, "subite"); } }
  }
  if (g.phase !== "duel") return true;
  const sig = JSON.stringify([g.seq, g.m.map((m, t) => [m.rage >= RAGE, Math.floor(m.rage / 5), m.carry, !!m.down, !!m.beam, !!m.air, near(g, t), glimpse(g, t, now, .2)])]);
  if (sig === g.sig) return "plateau";
  g.sig = sig; return true;
}
const SIGHT = 4.6;
/** L'adversaire vu du monstre t : distance, direction et orientation depuis son regard. null s'il est loin ou derrière : il faut alors regarder la ville. */
function glimpse(g, t, now, q = .01) {
  const m = g.m[t], o = g.m[1 - t], d = reach(m, o.x, o.y), b = d ? turn(m.a, Math.atan2(o.y - m.y, o.x - m.x)) : 0, r = v => Math.round(v / q) * q;
  if (d > SIGHT || Math.abs(b) > 1.2) return null;
  return { r: +r(d).toFixed(2), b: +r(b).toFixed(2), a: +r(turn(m.a, o.a)).toFixed(2), w: +!!(!busy(o, now) && (o.dx || o.dy)), c: o.carry, g: +o.guard, d: +!!o.down, air: +!!o.air, ch: +!!o.charge, f: +!!o.beam };
}
export const live = g => g.phase === "duel";
const near = (g, t) => { const i = g.m[t].carry ? -1 : ahead(g, t, 2.3, 1.5); return i < 0 ? 0 : g.lots[i]; };

/** Un téléphone absent met tout en pause : sans lui, il manque la ville ou un monstre. */
export function presence(g, i, on, now = Date.now()) {
  g.off[i] = !on;
  if (!on && i && g.m) { g.m[i - 1].dx = g.m[i - 1].dy = 0; g.m[i - 1].guard = false; g.m[i - 1].charge = 0; }
  const stop = g.off.some(Boolean);
  if (stop && !g.paused) g.paused = now;
  else if (!stop && g.paused) {
    const d = now - g.paused; g.paused = 0;
    if (g.phase !== "duel") return;
    for (const k of ["t0", "until", "at"]) g[k] += d;
    g.next = g.next.map(x => x + d); g.heli.forEach(h => { h.at += d; h.shot += d; });
    g.m.forEach(m => {
      m.arm = m.arm.map(x => x + d); m.last = m.last.map(x => x + d);
      for (const k of ["jump", "stun", "safe", "down", "charge", "soon"]) if (m[k]) m[k] += d;
      if (m.air) { m.air.at += d; m.air.until += d; } if (m.beam) { m.beam.at += d; m.beam.until += d; m.beam.next += d; }
    });
  }
}
export const waitsFor = () => false;
/** Un téléphone quitte pour de bon : la partie s'arrête. */
export function drop(g) { if (g.phase !== "end") { g.phase = "end"; g.gone = true; g.winner = -1; g.paused = 0; g.prj = []; g.heli = []; } }

const r2 = x => Math.round(x * 100) / 100;
/** La ville voit tout. Un téléphone d'équipe ne reçoit ni l'énergie ni la place des monstres sur la ville, sauf l'adversaire quand il est devant et tout près. */
export function view(g, i, now = Date.now()) {
  if (g.paused) now = g.paused;
  const left = x => Math.max(0, x - now), t = i - 1;
  const v = { phase: g.phase, round: g.round, wins: g.wins, need: g.opts.wins, names: g.names, side: g.side, look: g.look, ready: g.ready, last: g.last, paused: !!g.paused, off: g.off, team: t };
  if (g.phase === "equipes" && t >= 0) { const a = g.atelier[t]; v.atelier = { on: !!a?.at && now - a.at < 20_000, n: ESSAIS - (a?.n || 0), r: a?.r || null }; }
  if (g.phase === "equipes" && t < 0) v.forge = g.atelier.map((a, i) => !g.names[i] && !!a?.at && now - a.at < 20_000);
  if (g.phase === "end") return { ...v, winner: g.winner, gone: g.gone, st: g.st, fall: left(g.fall || 0), ev: t < 0 ? g.ev : [] };
  if (g.phase === "pret") { v.fall = g.fall ? left(g.fall) : 0; v.ev = t < 0 ? g.ev : []; }
  if (g.phase !== "duel") return v;
  Object.assign(v, { wait: left(g.t0), left: g.sudden ? 0 : Math.min(ROUND, left(g.until)), sudden: g.sudden });
  if (t < 0) return { ...v, lots: g.lots.join(""), ev: g.ev,
    m: g.m.map(m => ({ x: r2(m.x), y: r2(m.y), a: r2(m.a), hp: Math.ceil(m.hp), rage: Math.floor(m.rage), c: m.carry, g: +m.guard, d: m.down ? 1 : 0, air: m.air ? left(m.air.until) : 0, ch: m.charge ? now - m.charge : 0, b: m.beam ? left(m.beam.until) : 0, st: +(now < m.stun), sf: +(now < m.safe) })),
    prj: g.prj.map(p => ({ id: p.id, k: p.k, x: r2(p.x), y: r2(p.y), a: r2(p.a), d: r2(p.d), r: r2(p.range) })), heli: g.heli.map(h => ({ id: h.id, t: h.t, in: left(h.at) })) };
  const m = g.m[t], foe = glimpse(g, t, now);
  return { ...v, foe, arm: m.arm.map(left), jump: left(m.jump), rage: Math.floor(m.rage / 5) * 5, carry: m.carry, near: near(g, t), down: m.down ? Math.max(1, m.taps) : 0, charge: !!m.charge, beam: m.beam ? left(m.beam.until) : 0, stun: left(m.stun),
    heli: g.heli.filter(h => h.t === t).map(h => ({ id: h.id, in: left(h.at) })),
    ev: g.ev.filter(e => (e.t === t && !["poing", "impact", "atterrit"].includes(e.k)) || (e.t === 1 - t && (e.k === "coup" || e.k === "garde" || (foe && e.k === "poing"))) || e.k === "subite").map(({ s, k, t: q, how, arm }) => ({ s, k, me: q === t, how, arm })) };
}
