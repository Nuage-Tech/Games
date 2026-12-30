/*
 * Les Sorciers rivaux : règles côté serveur. Aucun accès au réseau ni au stockage.
 * Trois téléphones : la place 0 est le plateau posé au milieu, les places 1 et 2 sont les grimoires des équipes 0 et 1.
 * Phases : "equipes" (tour et prénoms), "pret" (rôles de la manche), "duel" (temps réel), puis "pret"… et enfin "end".
 * Les tracés sont reconnus sur le téléphone (games/sorciers/traces.js) ; le serveur décide de tout le reste.
 */
export const min = 3, max = 3;
export const names = ["Le plateau", "Une équipe", "L’autre équipe"];   /* pas de prénom à l'entrée : les places sont des téléphones */

export const STONES = 20, ROUND = 180_000;
export const SPELLS = [
  { id: "feu", hit: 4 }, { id: "gel", hit: 2 }, { id: "fumee", hit: 2 }, { id: "envers", hit: 2 }, { id: "crapauds", hit: 2 }, { id: "soin", heal: 3 }
];
export const SIGNS = 5;                                          /* signes de bouclier, dessinés dans traces.js */
const REST = 10_000, SHIELD = 8000, FLY = [4000, 3000], HEAL = 1400, STAR = 9000, COUNT = 3600, FALL = 4500;
const LAST = { feu: 14_000, gel: 14_000, fumee: 14_000, envers: 8000, crapauds: 14_000 };   /* un effet finit toujours par s'en aller */

const rnd = n => Math.floor(Math.random() * n), two = f => [f(), f()];

/** level : 0 apprentis, 1 archimages. wins : manches à gagner. */
export function options(o) { return { level: o?.level === 1 ? 1 : 0, wins: o?.wins === 1 ? 1 : 2 }; }

export function start(n, opts, now = Date.now()) {
  return { opts, phase: "equipes", round: 0, wins: [0, 0], names: [null, null], tower: [null, null], ready: [false, false], off: [false, false, false], gone: false, paused: 0, seq: 0, ev: [], last: null,
    st: two(() => ({ sorts: 0, pierres: 0, boucliers: 0, renvois: 0, etoiles: 0 })) };
}

function duel(g, now) {
  const t0 = now + COUNT;
  Object.assign(g, { phase: "duel", t0, until: t0 + ROUND, sudden: false, hp: [STONES, STONES], rest: two(() => SPELLS.map(() => 0)), shield: [0, 0], gold: [false, false], fx: two(() => []), fly: [], star: null,
    stars: [t0 + 40_000 + rnd(25_000), t0 + 105_000 + rnd(35_000)], ev: [] });
}
function event(g, k, more) { g.ev.push({ s: ++g.seq, k, ...more }); if (g.ev.length > 10) g.ev.shift(); }
const flight = g => FLY[g.opts.level];
/** Le signe à redessiner : jamais celui d'un autre sort qui vole vers la même tour. */
function sign(g, to) { const used = g.fly.filter(f => f.to === to).map(f => f.sign), free = [...Array(SIGNS).keys()].filter(s => !used.includes(s)); return free.length ? free[rnd(free.length)] : rnd(SIGNS); }
function launch(g, from, to, s, pow, now, back) {
  const heal = SPELLS[s].heal, ms = heal ? HEAL : flight(g), sg = heal ? -1 : sign(g, to);
  g.fly.push({ id: ++g.seq, from, to, s, pow, sign: sg, at: now, until: now + ms, back: !!back });
}

/** Un sort arrive. pow : 1 tracé moyen, 2 tracé net, doublé par l'étoile. */
function land(g, f, now) {
  const S = SPELLS[f.s];
  if (S.heal) {
    const n = Math.min(STONES - g.hp[f.to], Math.round(S.heal * f.pow / 2)); g.hp[f.to] += n; event(g, "soin", { t: f.to, n });
    return;
  }
  const n = Math.min(g.hp[f.to], S.hit * f.pow / 2); g.hp[f.to] -= n; g.st[1 - f.to].pierres += n;
  event(g, "touche", { t: f.to, sp: f.s, n });
  /* un effet déjà en place repart de zéro */
  g.fx[f.to] = g.fx[f.to].filter(x => x.k !== S.id); g.fx[f.to].push({ id: ++g.seq, k: S.id, big: f.pow > 2, until: now + LAST[S.id] });
  if (!g.hp[f.to] || g.sudden) finish(g, 1 - f.to, now);
}

function finish(g, w, now) {
  g.wins[w]++; g.last = { w, hp: g.hp, how: g.hp[1 - w] ? g.sudden ? "subite" : "temps" : "chute" };
  event(g, "fin", { w });
  g.fly = []; g.star = null; g.fx = [[], []]; g.ready = [false, false]; g.round++; g.fall = now + FALL;
  g.phase = g.wins[w] >= g.opts.wins ? "end" : "pret"; if (g.phase === "end") g.winner = w;
}

const cleanName = s => typeof s === "string" ? s.replace(/[\p{C}\s]+/gu, " ").trim().slice(0, 14).trim() : "";

export function act(g, i, m, now = Date.now()) {
  if (g.paused || g.phase === "end") return false;
  const t = i - 1;                                               /* équipe de ce téléphone ; -1 pour le plateau */
  if (m.t === "team" && t >= 0 && g.phase === "equipes") {
    if (m.undo) { g.names[t] = g.tower[t] = null; return true; }
    const l = Array.isArray(m.names) ? m.names.slice(0, 3).map(cleanName).filter(Boolean) : [];
    if (l.length < 2 || new Set(l.map(x => x.toLowerCase())).size < l.length || ![0, 1].includes(m.tower) || g.tower[1 - t] === m.tower) return false;
    /* un prénom ne peut pas être dans les deux équipes : les statistiques les confondraient */
    if (g.names[1 - t]?.some(x => l.some(y => y.toLowerCase() === x.toLowerCase()))) return { say: { t: "double" } };
    g.names[t] = l; g.tower[t] = m.tower;
    if (g.names[1 - t]) g.phase = "pret";
    return true;
  }
  if (m.t === "ready" && t >= 0 && g.phase === "pret" && m.r === g.round && !g.ready[t]) {
    if (g.fall && now < g.fall - 1500) return false;
    g.ready[t] = true; if (g.ready[1 - t]) { g.fall = 0; duel(g, now); }
    return true;
  }
  if (g.phase !== "duel" || now < g.t0 || m.r !== g.round) return false;
  if (m.t === "star" && i === 0 && g.star && (m.k === 0 || m.k === 1)) { g.gold[m.k] = true; g.star = null; g.st[m.k].etoiles++; event(g, "etoile", { t: m.k }); return true; }
  if (t < 0) return false;
  if (m.t === "cast" && SPELLS[m.s] && (m.q === 1 || m.q === 2) && now >= g.rest[t][m.s]) {
    const pow = m.q * (g.gold[t] ? 2 : 1); g.gold[t] = false; g.rest[t][m.s] = now + REST; g.st[t].sorts++;
    launch(g, t, SPELLS[m.s].heal ? t : 1 - t, m.s, pow, now);
    event(g, "part", { t, sp: m.s });
    return true;
  }
  if (m.t === "shield" && Number.isInteger(m.s) && now >= g.shield[t]) {
    const on = g.fly.filter(f => f.to === t && f.sign >= 0);
    if (!on.length) return { say: { t: "vide" } };
    g.shield[t] = now + SHIELD;
    const f = on.find(f => f.sign === m.s);
    if (!f) { event(g, "faux", { t }); return true; }
    g.fly.splice(g.fly.indexOf(f), 1); g.st[t].boucliers++;
    if (now - f.at <= flight(g) / 2) { g.st[t].renvois++; launch(g, t, f.from === t ? 1 - t : f.from, f.s, f.pow, now, true); event(g, "renvoi", { t, sp: f.s }); }
    else event(g, "pare", { t, sp: f.s });
    return true;
  }
  if (m.t === "clean") { const k = g.fx[t].findIndex(x => x.id === m.id && x.k !== "envers"); if (k < 0) return false; g.fx[t].splice(k, 1); return true; }
  return false;
}

export function due(g) {
  if (g.paused || g.phase !== "duel") return 0;
  const t = [...g.fly.map(f => f.until), ...g.fx.flat().map(x => x.until)];
  if (!g.sudden) t.push(g.until);
  if (g.star) t.push(g.star.until); else if (g.stars.length) t.push(g.stars[0]);
  return t.length ? Math.min(...t) : 0;
}

export function tick(g, now = Date.now()) {
  if (!due(g) || now < due(g)) return false;
  for (const f of [...g.fly].sort((a, b) => a.until - b.until)) if (g.phase === "duel" && now >= f.until) { g.fly.splice(g.fly.indexOf(f), 1); land(g, f, now); }
  if (g.phase !== "duel") return true;
  g.fx = g.fx.map(l => l.filter(x => now < x.until));
  if (g.star && now >= g.star.until) g.star = null;
  if (!g.star && g.stars.length && now >= g.stars[0]) { g.stars.shift(); g.star = { id: ++g.seq, until: now + STAR }; }
  if (!g.sudden && now >= g.until) {
    if (g.hp[0] !== g.hp[1]) finish(g, g.hp[0] > g.hp[1] ? 0 : 1, now);
    else { g.sudden = true; event(g, "subite"); }
  }
  return true;
}
export const live = g => g.phase === "duel";

/** Un téléphone absent met tout en pause : sans lui, il manque un plateau ou une équipe. */
export function presence(g, i, on, now = Date.now()) {
  g.off[i] = !on;
  const stop = g.off.some(Boolean);
  if (stop && !g.paused) g.paused = now;
  else if (!stop && g.paused) {
    const d = now - g.paused; g.paused = 0;
    if (g.phase !== "duel") return;
    g.t0 += d; g.until += d; g.stars = g.stars.map(x => x + d); g.shield = g.shield.map(x => x + d); g.rest = g.rest.map(l => l.map(x => x + d));
    if (g.star) g.star.until += d;
    g.fly.forEach(f => { f.at += d; f.until += d; }); g.fx.flat().forEach(x => { x.until += d; });
  }
}
export const waitsFor = () => false;
/** Un téléphone quitte pour de bon : la partie s'arrête. */
export function drop(g) { if (g.phase !== "end") { g.phase = "end"; g.gone = true; g.winner = -1; g.paused = 0; g.fly = []; } }

/** Le plateau voit la bataille. Un grimoire ne reçoit jamais les sorts en vol ni leur signe : il faut regarder le plateau. */
export function view(g, i, now = Date.now()) {
  const left = x => Math.max(0, x - now), t = i - 1;
  const v = { phase: g.phase, round: g.round, wins: g.wins, need: g.opts.wins, names: g.names, tower: g.tower, ready: g.ready, last: g.last, paused: !!g.paused, off: g.off, team: t };
  if (g.phase === "end") return { ...v, winner: g.winner, gone: g.gone, st: g.st, ev: g.ev.filter(e => e.k === "fin" || t < 0) };
  if (g.phase === "pret") { v.fall = g.fall ? left(g.fall) : 0; v.ev = g.ev.filter(e => e.k === "fin" || t < 0); }
  if (g.phase !== "duel") return v;
  Object.assign(v, { wait: left(g.t0), left: g.sudden ? 0 : Math.min(ROUND, left(g.until)), sudden: g.sudden });
  if (t < 0) return { ...v, hp: g.hp, gold: g.gold, star: g.star && { id: g.star.id, left: left(g.star.until) }, ev: g.ev, shield: g.shield.map(left), fly: g.fly.map(f => ({ id: f.id, from: f.from, to: f.to, s: f.s, sign: f.sign, pow: f.pow, back: f.back, left: left(f.until), span: f.until - f.at })) };
  return { ...v, rest: g.rest[t].map(left), shield: left(g.shield[t]), gold: g.gold[t], fx: g.fx[t].map(x => ({ id: x.id, k: x.k, big: x.big, left: left(x.until) })), ev: g.ev.filter(e => e.t === t) };
}
