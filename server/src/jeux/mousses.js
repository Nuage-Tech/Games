/*
 * Les Mousses de l'espace : règles côté serveur. Aucun accès au réseau ni au stockage.
 * Phases : "brief" (choix des métiers), puis "day" (tout le monde agit en même temps) et "night" (les Mousses mangent), enfin "end".
 * Douze planètes sur trois orbites de quatre (numéros 0 à 3 près du centre, 4 à 7, 8 à 11 au bord), HOME = Douillette, au centre.
 * La nuit ne tire rien au sort : seules les comètes sont inconnues, et chaque joueur en connaît une partie.
 * Espèces : 0 Goulue (mange deux parts), 1 Bondissante (son petit naît sur la planète suivante), 2 Collante (s'attrape une par une).
 */
import { rnd, pick, shuffle, fill, seats, here, all, isSeat, presence as pres, lapse, due as dueAt, quit } from "./commun.js";
export const min = 2, max = 5;

export const HOME = 12, PLANETS = 12, HOLD = 3, BIG = 6, CAKE = 12;   /* CAKE : une planète ne contient jamais plus de parts */
const TIME = { brief: 150000, night: 60000 };
export const TIMES = [180, 240, 420];
/* Selon le niveau : jours avant la fermeture, planètes perdues qui font perdre, Mousses à ramener par espèce, parts par planète */
export const LEVELS = [{ days: 12, lost: 5, quota: 13, food: 10 }, { days: 12, lost: 4, quota: 16, food: 8 }, { days: 11, lost: 3, quota: 17, food: 8 }];
export const ENERGY = [0, 8, 7, 5, 4, 4];         /* par jour et par vaisseau, selon le nombre de joueurs */
const COMETS = [0, 2, 2, 3, 4, 6];                /* comètes par nuit au début ; une de plus aux jours 3, 6 et 9 */
const THANKS = 5;                                 /* un cadeau toutes les THANKS Mousses ramenées */
export const JOBS = ["pilote", "demenageur", "cuisinier", "berceur", "astronome", "flutiste", "facteur"];
export const GIFTS = ["gateau", "ver", "bulle", "cafe", "filet"];
/* Météo de la journée, annoncée le matin */
export const MOODS = ["calme", "chargees", "fringale", "caline", "bloquees", "vent", "sieste", "sucre"];

/** Garde uniquement des réglages valides. */
export function options(o) { return { level: [0, 1, 2].includes(o?.level) ? o.level : 1, time: TIMES.includes(o?.time) ? o.time : 240 }; }

/* ---------- La carte : les orbites tournent, donc les voisins changent ---------- */
export const orbit = p => p / 4 | 0;
export const sector = (g, p) => (p % 4 + g.turn[orbit(p)]) % 4;
const at = (g, o, s) => o * 4 + (s - g.turn[o] + 4) % 4;
/** Voisins : les deux planètes d'à côté sur la même orbite, celles alignées sur les orbites voisines, et Douillette pour l'orbite du centre. */
export function near(g, p) {
  if (p === HOME) return [0, 1, 2, 3];
  const o = orbit(p), s = sector(g, p), l = [at(g, o, (s + 1) % 4), at(g, o, (s + 3) % 4)];
  l.push(o ? at(g, o - 1, s) : HOME); if (o < 2) l.push(at(g, o + 1, s));
  return l;
}
/** Nombre de sauts depuis from vers chaque planète. */
export function dist(g, from) {
  const d = Array(PLANETS + 1).fill(-1), q = [from]; d[from] = 0;
  for (const p of q) near(g, p).forEach(x => { if (d[x] < 0) { d[x] = d[p] + 1; q.push(x); } });
  return d;
}
const sum = m => m[0] + m[1] + m[2];
const MORE = [0, 0, 0, 0, 0, 4];                 /* à cinq, plus de Mousses à ramener */
export const rule = g => { const r = LEVELS[g.opts.level]; return { ...r, quota: r.quota + MORE[g.n] }; };
const crew = g => g.gone.filter(x => !x).length;
const living = g => g.planets.flatMap((p, i) => p.food ? [i] : []);
export const cap = (g, i) => g.jobs[i] === "demenageur" ? BIG : HOLD;
const done = (g, s) => g.home[s] >= rule(g).quota;

export function start(n, opts, now = Date.now()) {
  const g = {
    opts, ...seats(n), day: 0, turn: [0, rnd(4), rnd(4)], home: [0, 0, 0], brought: 0, mood: "", moods: shuffle(MOODS.slice()), comets: [], film: [], ev: null, seq: 0, result: "",
    planets: Array.from({ length: PLANETS }, () => ({ food: LEVELS[opts.level].food, m: [0, 0, 0], calm: false })), jobs: Array(n).fill(null),
    ships: Array.from({ length: n }, () => ({ at: HOME, hold: [0, 0, 0], e: 0, free: 0, gifts: [], k: 0 })), st: Array.from({ length: n }, () => ({ home: 0, fed: 0, trips: 0 }))
  };
  /* trois foyers par espèce, sur neuf planètes différentes ; les plus gros ne sont jamais au bord */
  const inner = shuffle([0, 1, 2, 3, 4, 5, 6, 7]), big = inner.splice(0, 3), rest = shuffle([...inner, 8, 9, 10, 11]);
  [0, 1, 2].forEach(s => { g.planets[big[s]].m[s] = 3; g.planets[rest.pop()].m[s] = 2; g.planets[rest.pop()].m[s] = 1; });
  go(g, "brief", now);
  return g;
}
function go(g, phase, now) {
  g.phase = phase; g.ready = fill(g, false); g.until = phase === "end" ? 0 : now + (phase === "day" ? g.opts.time * 1000 : TIME[phase]);
}
function over(g, why, now) { g.result = why; go(g, "end", now); }
const say = (g, i, k, x) => { g.ev = { id: ++g.seq, i, k, ...x }; };

/** Le matin : énergie, météo et comètes de la nuit suivante. */
function dawn(g, now) {
  g.day++; g.film = [];
  g.mood = g.day > 1 ? (g.moods.length || g.moods.push(...shuffle(MOODS.slice())), g.moods.pop()) : "";
  g.planets.forEach(p => { p.calm = false; if (g.mood === "sucre" && p.food) p.food = Math.min(CAKE, p.food + 1); });
  g.ships.forEach((s, i) => { s.e = g.gone[i] ? 0 : ENERGY[crew(g)]; s.free = (g.jobs[i] === "pilote" ? 2 : 0) + (g.mood === "vent" ? 1 : 0); });
  const n = g.mood === "calme" ? 0 : COMETS[crew(g)] + (g.day >= 3) + (g.day >= 6) + (g.day >= 9), eyes = shuffle(here(g).length ? here(g) : [0]), spots = shuffle(living(g)), wild = [0, 1, 2].filter(s => !done(g, s));
  g.comets = Array.from({ length: Math.min(n, spots.length) }, (_, k) => ({ p: spots[k], s: pick(wild), n: g.mood === "chargees" ? 3 : 2, to: eyes[k % eyes.length] }));
  go(g, "day", now);
}

/** Planète vivante suivante sur la même orbite, dans le sens des aiguilles d'une montre ; la même s'il n'en reste pas d'autre. */
export function nextOn(g, p) {
  for (let k = 1; k < 4; k++) { const x = at(g, orbit(p), (sector(g, p) + k) % 4); if (g.planets[x].food) return x; }
  return p;
}
export const appetite = (g, m) => m[0] * (g.mood === "fringale" ? 3 : 2) + m[1] + m[2];
/** La nuit, étape par étape. Chaque étape visible est gardée dans g.film, pour que les téléphones la rejouent. */
function dusk(g, now) {
  const shot = (k, x) => g.film.push({ k, turn: g.turn.slice(), pl: g.planets.map(p => [p.food, ...p.m]), ...x }), P = g.planets;
  shot("soir");
  /* 1. elles mangent */
  const fallen = [];
  P.forEach((p, i) => { if (!p.food || p.calm) return; p.food = Math.max(0, p.food - appetite(g, p.m)); if (!p.food) fallen.push(i); });
  shot("mange");
  /* 2. une planète finie se vide : ses Mousses filent chez les voisines les moins peuplées */
  if (fallen.length) {
    fallen.forEach(i => {
      const l = near(g, i).filter(x => x !== HOME && P[x].food); if (!l.length) return;
      const least = () => l.reduce((a, x) => sum(P[x].m) < sum(P[a].m) ? x : a);
      [0, 1, 2].forEach(s => { for (; P[i].m[s]; P[i].m[s]--) P[least()].m[s]++; });
    });
    shot("fuite", { p: fallen });
  }
  /* 3. chaque paire de la même espèce fait un petit */
  const born = P.map(p => p.food && !p.calm ? p.m.map(x => (x / 2 | 0) * (g.mood === "caline" ? 2 : 1)) : [0, 0, 0]), kids = born.reduce((a, b) => a + sum(b), 0);
  born.forEach((b, i) => b.forEach((x, s) => { if (x) P[s === 1 && g.mood !== "sieste" ? nextOn(g, i) : i].m[s] += x; }));
  if (kids) shot("petits", { n: kids });
  /* 4. les comètes */
  const hit = g.comets.filter(c => P[c.p].food && !done(g, c.s));
  hit.forEach(c => { P[c.p].m[c.s] += c.n; });
  if (hit.length) shot("cometes", { p: hit.map(c => c.p), s: hit.map(c => c.s) });
  /* 5. les orbites tournent, celle du bord à l'envers */
  if (g.mood !== "bloquees") { g.turn[0] = (g.turn[0] + 1) % 4; g.turn[2] = (g.turn[2] + 3) % 4; shot("tourne"); }
  if (PLANETS - living(g).length >= rule(g).lost) return over(g, "croque", now);
  if (g.day >= rule(g).days) return over(g, "ferme", now);
  go(g, "night", now);
}
function next(g, now) {
  if (g.phase === "brief") { const left = shuffle(JOBS.filter(j => !g.jobs.includes(j))); g.jobs = g.jobs.map(j => j || left.pop()); dawn(g, now); }
  else if (g.phase === "day") dusk(g, now);
  else dawn(g, now);
}
/** Tous les présents sont prêts ? */
function gather(g, now) { if (!g.paused && g.phase !== "end" && all(g, g.ready)) next(g, now); }

/** Des Mousses arrivent chez elles. */
function welcome(g, i, m, now) {
  const n = sum(m), was = g.home.map((_, s) => done(g, s)); if (!n) return;
  m.forEach((x, s) => { g.home[s] += x; m[s] = 0; });
  g.st[i].home += n; g.st[i].trips++;
  const gifts = ((g.brought + n) / THANKS | 0) - (g.brought / THANKS | 0); g.brought += n;
  const won = Array.from({ length: gifts }, () => pick(GIFTS)); g.ships[i].gifts.push(...won);
  /* famille au complet : les dernières rentrent toutes seules */
  const full = [0, 1, 2].filter(s => done(g, s) && !was[s]);
  full.forEach(s => { g.planets.forEach(p => { p.m[s] = 0; }); g.ships.forEach(x => { x.hold[s] = 0; }); });
  say(g, i, "maison", { n, won, full });
  if ([0, 1, 2].every(s => done(g, s))) over(g, "gagne", now);
}

/** Applique le geste du joueur i. k est le numéro de son dernier geste : un appui en double ne compte pas. */
export function act(g, i, m, now = Date.now()) {
  if (g.gone[i] || g.paused || m.p !== g.phase || m.d !== g.day) return false;
  if (m.t === "job" && g.phase === "brief") {
    if (!JOBS.includes(m.j) || g.jobs.some((j, x) => j === m.j && x !== i) || g.ready[i]) return false;
    g.jobs[i] = m.j; return true;
  }
  if (m.t === "ready" && g.phase !== "end") {
    if (g.phase === "brief" && !g.jobs[i]) return false;
    g.ready[i] = m.v !== false; gather(g, now); return true;
  }
  if (g.phase !== "day" || g.ready[i]) return false;
  const s = g.ships[i], P = g.planets, p = P[s.at], job = g.jobs[i], room = cap(g, i) - sum(s.hold), spot = x => Number.isInteger(x) && x >= 0 && x < PLANETS;
  if (m.k !== s.k) return false;
  const pay = n => { if (s.e < n) return false; s.e -= n; s.k++; return true; };

  if (m.t === "go") {
    if (!(spot(m.to) || m.to === HOME) || m.to === s.at) return false;
    const d = dist(g, s.at)[m.to], free = Math.min(d, s.free);
    if (!pay(d - free)) return false;
    s.free -= free; s.at = m.to; say(g, i, "vole", { p: m.to });
    if (m.to === HOME) welcome(g, i, s.hold, now);
    return true;
  }
  if (m.t === "grab") {
    if (!p || ![0, 1, 2].includes(m.s) || !p.m[m.s] || room < 1 || !pay(1)) return false;
    const n = Math.min(m.s === 2 ? 1 : 2, p.m[m.s], room); p.m[m.s] -= n; s.hold[m.s] += n; say(g, i, "attrape", { p: s.at, s: m.s, n }); return true;
  }
  if (m.t === "feed") {
    if (!p || !p.food || p.food >= CAKE || !pay(1)) return false;
    const n = Math.min(CAKE - p.food, job === "cuisinier" ? 6 : 2); p.food += n; g.st[i].fed += n; say(g, i, "cuisine", { p: s.at, n }); return true;
  }
  if (m.t === "give") {                                          /* de soute à soute, sans dépenser d'énergie */
    if (!isSeat(g, m.to) || m.to === i || g.gone[m.to] || g.ships[m.to].at !== s.at || !sum(s.hold)) return false;
    const o = g.ships[m.to]; let left = cap(g, m.to) - sum(o.hold), n = 0; if (left < 1) return false;
    [0, 1, 2].forEach(x => { const k = Math.min(left, s.hold[x]); s.hold[x] -= k; o.hold[x] += k; left -= k; n += k; });
    s.k++; say(g, i, "donne", { to: m.to, n }); return true;
  }

  /* un geste par métier */
  if (m.t === "sing") { if (job !== "berceur" || !p || p.calm || !sum(p.m) || !p.food || !pay(1)) return false; p.calm = true; say(g, i, "berce", { p: s.at }); return true; }
  if (m.t === "spin") { if (job !== "astronome" || ![0, 1, 2].includes(m.o) || ![1, 3].includes(m.v) || !pay(1)) return false; g.turn[m.o] = (g.turn[m.o] + m.v) % 4; say(g, i, "tourne", { o: m.o }); return true; }
  if (m.t === "pipe") {
    if (job !== "flutiste" || !p || !p.food || !spot(m.from) || !near(g, s.at).includes(m.from) || ![0, 1, 2].includes(m.s) || !P[m.from].m[m.s] || !pay(1)) return false;
    const n = P[m.from].m[m.s]; p.m[m.s] += n; P[m.from].m[m.s] = 0; say(g, i, "flute", { p: s.at, s: m.s, n }); return true;
  }
  if (m.t === "mail") {
    if (job !== "facteur" || s.at === HOME || !sum(s.hold) || !pay(1)) return false;
    const box = [0, 0, 0]; for (let n = 0; n < 2 && sum(s.hold); n++) { const x = s.hold.indexOf(Math.max(...s.hold)); s.hold[x]--; box[x]++; }
    welcome(g, i, box, now); return true;
  }

  if (m.t === "gift") {
    const k = GIFTS.includes(m.g) ? s.gifts.indexOf(m.g) : -1, T = spot(m.to) && P[m.to]; if (k < 0) return false;
    if (m.g === "gateau") { if (!T || !T.food || T.food >= CAKE) return false; const n = Math.min(CAKE - T.food, 8); T.food += n; g.st[i].fed += n; }
    else if (m.g === "bulle") { if (!T || !T.food || T.calm) return false; T.calm = true; }
    else if (m.g === "cafe") s.e += 3;
    else if (m.g === "filet") { if (!p || !sum(p.m) || room < 1) return false; for (let r = room; r && sum(p.m); r--) { const x = p.m.indexOf(Math.max(...p.m)); p.m[x]--; s.hold[x]++; } }
    else { if ((!spot(m.to) && m.to !== HOME) || m.to === s.at) return false; s.at = m.to; }
    s.gifts.splice(k, 1); s.k++; say(g, i, "cadeau", { g: m.g, p: m.to });
    if (m.g === "ver" && m.to === HOME) welcome(g, i, s.hold, now);
    return true;
  }
  return false;
}

/* ---------- Temps et absences ---------- */
export function tick(g, now = Date.now()) {
  if (g.phase === "end" || g.paused) return false;
  if (lapse(g, now)) { gather(g, now); return true; }
  if (g.until && now >= g.until) { next(g, now); return true; }
  return false;
}
export const due = dueAt;
export function presence(g, i, on, now = Date.now()) { pres(g, i, on, now); }
/** Personne ne bloque la partie : un absent n'est plus attendu. */
export const waitsFor = () => false;
/** Départ définitif : ses Mousses restent sur la planète où il se trouve. */
export function drop(g, i, now = Date.now()) {
  if (g.phase === "end" || g.gone[i]) return;
  const left = quit(g, i, now), s = g.ships[i];
  if (s.at !== HOME) s.hold.forEach((x, k) => { g.planets[s.at].m[k] += x; });
  s.hold = [0, 0, 0];
  if (!left) return over(g, "arret", now);
  gather(g, now);
}

/** Ce que la place i a le droit de voir : tout, sauf les comètes repérées par les autres. */
export function view(g, i, now = Date.now()) {
  const R = rule(g), v = {
    phase: g.phase, day: g.day, days: R.days, lost: R.lost, quota: R.quota, full: R.food, left: g.until ? Math.max(0, g.until - (g.paused || now)) : 0, paused: !!g.paused, gone: g.gone, away: g.off.map(o => o < 0),
    jobs: g.jobs, ready: g.ready, turn: g.turn, home: g.home, mood: g.mood, planets: g.planets, ev: g.ev,
    ships: g.ships.map(s => ({ ...s })), n: g.n
  };
  if (g.phase === "day") { v.sig = g.comets.filter(c => c.to === i).map(({ p, s, n }) => ({ p, s, n })); v.eyes = g.comets.map(c => c.to); }
  if (g.phase === "night" || g.phase === "end") v.film = g.film;
  if (g.phase === "end") Object.assign(v, { result: g.result, st: g.st });
  return v;
}
