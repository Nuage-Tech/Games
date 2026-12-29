/*
 * L'Enquête : règles côté serveur. Aucun accès au réseau ni au stockage.
 * Phases : "dossier", puis trois manches de "search" (fouille), "talk" (discussion), "vote" (qui interroger) et "ask" (interrogatoire), puis "accuse" et "end".
 * Tout avance avec tick(g, heure) : chaque phase a une limite de temps, donc un absent ne bloque personne.
 * Dans les textes, {p3} désigne le joueur à la place 3 : la page met son prénom.
 */
import { AFFAIRES, HEURES } from "./enquete-affaires.js";
export const min = 4, max = 8;

export const TALK = [3, 4, 6];                                   /* minutes de discussion possibles */
const ROUNDS = 3, PER = 4;                                       /* manches ; indices cachés par joueur (on en trouve un par manche) */
const TIME = { dossier: 120000, search: 40000, vote: 60000, ask: 60000, accuse: 150000 };
const PTS = { who: 3, how: 1, hide: 1, secret: 2, thief: 6 };

const rnd = n => Math.floor(Math.random() * n), pick = a => a[rnd(a.length)];
function shuffle(a) { for (let k = a.length - 1; k > 0; k--) { const j = rnd(k + 1); [a[k], a[j]] = [a[j], a[k]]; } return a; }
const fill = (g, v) => Array.from({ length: g.n }, () => typeof v === "function" ? v() : v);
const range = n => Array.from({ length: n }, (_, i) => i);
const here = g => range(g.n).filter(i => !g.off[i]);
const aff = g => AFFAIRES[g.aff];

/** Garde uniquement des réglages valides. aff : -1 au hasard, sinon le numéro de l'affaire. */
export function options(o) {
  return { talk: TALK.includes(o?.talk) ? o.talk : 4, aff: Number.isInteger(o?.aff) && o.aff >= 0 && o.aff < AFFAIRES.length ? o.aff : -1 };
}

/* ---------- Préparation de l'affaire ---------- */
/** Trois signes par suspect, tous différents ; chaque signe du voleur est partagé par au moins un innocent. */
function signs(n, thief) {
  for (;;) {
    const s = shuffle(range(8)).slice(0, n).map(x => [x & 1, x >> 1 & 1, x >> 2 & 1]);
    if ([0, 1, 2].every(a => s.some((x, i) => i !== thief && x[a] === s[thief][a]) && s.some(x => x[a] !== s[thief][a]))) return s;
  }
}
/** Répartit des joueurs dans des lieux différents : quelques-uns seuls, les autres par deux ou trois. */
function spread(who, alone, rooms) {
  who = shuffle(who.slice()); rooms = shuffle(rooms.slice());
  const at = {}, solo = who.splice(0, alone);
  solo.forEach(i => { at[i] = rooms.pop(); });
  while (who.length) { const k = who.length === 4 || who.length === 2 ? 2 : Math.min(3, who.length), r = rooms.pop(); who.splice(0, k).forEach(i => { at[i] = r; }); }
  return { at, free: rooms };
}

export function start(n, opts, now = Date.now()) {
  const g = { opts, n, aff: opts.aff >= 0 ? opts.aff : rnd(AFFAIRES.length), round: 0, thief: rnd(n), hour: rnd(3), method: rnd(6), hide: rnd(6), paused: 0, asked: [], trail: [], shown: [], target: -1, q: -1 };
  const A = aff(g), all = range(n), rooms = range(A.lieux.length).slice(1), alone = n === 4 ? 1 : n === 8 ? 3 : 2;
  g.off = fill(g, false); g.gone = fill(g, false); g.refused = fill(g, false); g.last = fill(g, 0); g.acc = fill(g, null);
  g.roles = shuffle(range(8)).slice(0, n); g.signs = signs(n, g.thief);
  /* emplois du temps : plan[heure][joueur] = lieu */
  g.plan = [0, 1, 2].map(h => {
    if (h !== g.hour) { const s = spread(all, alone + 1, rooms); return all.map(i => s.at[i]); }
    const s = spread(all.filter(i => i !== g.thief), alone, rooms);
    g.cover = s.free.pop(); g.empty = s.free;                    /* le faux lieu du voleur était vide, comme les autres lieux libres */
    return all.map(i => i === g.thief ? 0 : s.at[i]);
  });
  const sec = shuffle(range(A.secrets.length));
  g.secrets = all.map(i => ({ s: sec[i], h: i === g.thief ? (g.hour + 1 + rnd(2)) % 3 : rnd(3), room: -1, out: false }));
  g.clues = clues(g); g.fakes = fakes(g);
  go(g, "dossier", now);
  return g;
}

const F = {   /* un indice : k sorte, t texte, m ce qu'il prouve */
  heure: (A, h, x) => ({ k: "heure", t: A.heure[x].replace("{h}", HEURES[h]), m: `Le vol a eu lieu à ${HEURES[h]}.` }),
  methode: (A, v, x) => ({ k: "methode", t: A.methodes[v].i[x], m: `Méthode : ${A.methodes[v].n.toLowerCase()}.` }),
  cache: (A, v, x) => ({ k: "cache", t: A.caches[v].i[x], m: `Cachette : ${A.caches[v].n.toLowerCase()}.` }),
  signe: (A, a, v, x) => ({ k: "signe", t: A.signes[a].i[v][x], m: `Le voleur ${A.signes[a].d[v]}.` }),
  secret: (A, i, s) => ({ k: "secret", who: i, t: `À ${HEURES[s.h]}, {p${i}} ${A.secrets[s.s]}.`, m: `Le secret de {p${i}}. Rien à voir avec le vol.` }),
  temoin: (A, i, h, r) => ({ k: "temoin", t: `Un témoin est formel : à ${HEURES[h]}, {p${i}} était ${A.lieux[r].a}.`, m: "Un emploi du temps confirmé." }),
  vide: (A, h, r) => ({ k: "temoin", t: `À ${HEURES[h]}, il n’y avait personne ${A.lieux[r].a}. C’est sûr.`, m: "Un lieu vide." }),
  rien: (A, x) => ({ k: "rien", t: A.vides[x], m: "Rien à voir avec le vol." })
};

function clues(g) {
  const A = aff(g), out = [];
  for (const x of [0, 1]) {
    out.push(F.heure(A, g.hour, x), F.methode(A, g.method, x), F.cache(A, g.hide, x));
    for (const a of [0, 1, 2]) out.push(F.signe(A, a, g.signs[g.thief][a], x));
  }
  g.secrets.forEach((s, i) => { if (i !== g.thief) out.push(F.secret(A, i, s)); });
  /* le reste : surtout des témoignages vrais (jamais sur le voleur à l'heure du vol), quelques lieux vides et des fausses pistes */
  const seen = shuffle([0, 1, 2].flatMap(h => range(g.n).filter(i => !(h === g.hour && i === g.thief)).map(i => F.temoin(A, i, h, g.plan[h][i]))));
  const none = shuffle([...g.empty, g.cover].map(r => F.vide(A, g.hour, r))), junk = shuffle(range(A.vides.length).map(x => F.rien(A, x)));
  for (let k = 0; out.length < PER * g.n; k++) out.push((k % 4 === 2 && none.pop()) || (k % 4 === 0 && junk.pop()) || seen.pop());
  shuffle(out);
  const rooms = shuffle(out.map((_, k) => k % A.lieux.length));
  out.forEach((c, k) => { c.room = rooms[k]; c.by = -1; c.round = -1; if (c.k === "secret") g.secrets[c.who].room = c.room; });
  return out;
}
/** Six faux indices au choix du voleur, écrits comme les vrais. */
function fakes(g) {
  const A = aff(g), not = (v, n) => (v + 1 + rnd(n - 1)) % n, x = () => rnd(2);
  return [F.heure(A, not(g.hour, 3), x()), F.methode(A, not(g.method, 6), x()), F.cache(A, not(g.hide, 6), x()), ...[0, 1, 2].map(a => F.signe(A, a, 1 - g.signs[g.thief][a], x()))];
}

/* ---------- Déroulement ---------- */
function go(g, phase, now) {
  g.phase = phase; g.ready = fill(g, false); g.picks = fill(g, null);
  g.until = phase === "end" ? 0 : now + (phase === "talk" ? g.opts.talk * 60000 : TIME[phase]);
}

/** Chacun trouve un indice dans le lieu choisi. Son propre secret s'y trouve en premier ; s'il n'y a plus rien, il en trouve un ailleurs. */
function search(g, now) {
  const free = r => g.clues.filter(c => c.by < 0 && (r === undefined || c.room === r)), who = shuffle(range(g.n).filter(i => !g.gone[i]));
  who.forEach(i => { g.picks[i] ??= rnd(aff(g).lieux.length); });
  g.trail.push(g.picks.slice());
  const take = (i, c) => { if (c) { c.by = i; c.round = g.round; } }, mine = i => free(g.picks[i]).find(c => c.who === i);
  const rest = who.filter(i => { const c = mine(i); take(i, c); return !c; });
  const later = rest.filter(i => { const c = pick(free(g.picks[i])); take(i, c); return !c; });
  later.forEach(i => take(i, pick(free())));
  go(g, "talk", now);
}
function tally(g, now) {
  const n = fill(g, 0); g.picks.forEach(v => { if (v !== null) n[v]++; });
  const ok = range(g.n).filter(i => !g.gone[i] && !g.off[i]), top = Math.max(...ok.map(i => n[i]));
  g.target = pick(ok.filter(i => n[i] === top)); g.votes = g.picks.slice();
  g.q = pick(range(7).filter(q => !g.asked.includes(q))); g.asked.push(g.q); g.silent = false;
  go(g, "ask", now);
}
function next(g, now) { if (g.round === ROUNDS - 1) return go(g, "accuse", now); g.round++; go(g, "search", now); }

function finish(g, why) {
  g.phase = "end"; g.until = 0; g.result = why || "";
  const inno = range(g.n).filter(i => i !== g.thief && !g.gone[i]), wrong = inno.filter(i => g.acc[i]?.who !== g.thief).length;
  g.free = wrong * 2 > inno.length;                              /* la majorité des innocents s'est trompée */
  g.pts = fill(g, 0);
  if (why) return;
  range(g.n).forEach(i => {
    if (g.gone[i]) return;
    if (i === g.thief) { g.pts[i] = g.free ? PTS.thief : 0; return; }
    const a = g.acc[i]; g.pts[i] = (a?.who === g.thief ? PTS.who : 0) + (a?.m === g.method ? PTS.how : 0) + (a?.c === g.hide ? PTS.hide : 0) + (g.secrets[i].out ? 0 : PTS.secret);
  });
}

function advance(g, now) {
  if (g.phase === "dossier") go(g, "search", now);
  else if (g.phase === "search") search(g, now);
  else if (g.phase === "talk") go(g, "vote", now);
  else if (g.phase === "vote") tally(g, now);
  else if (g.phase === "ask") next(g, now);
  else if (g.phase === "accuse") finish(g);
}
/** Tous les présents ont répondu ? */
function gather(g, now) {
  const p = here(g); if (!p.length || g.phase === "end") return;
  const done = i => g.phase === "search" || g.phase === "vote" ? g.picks[i] !== null : g.phase === "accuse" ? !!g.acc[i] : g.ready[i];
  if (g.phase !== "ask" && p.every(done)) advance(g, now);
}

/** Applique le geste du joueur i. Renvoie false s'il est refusé. */
export function act(g, i, m, now = Date.now()) {
  if (g.paused || g.gone[i] || m.p !== g.phase || m.r !== g.round) return false;
  const seat = v => Number.isInteger(v) && v >= 0 && v < g.n && v !== i && !g.gone[v], below = (v, n) => Number.isInteger(v) && v >= 0 && v < n;
  if (m.t === "ready" && (g.phase === "dossier" || g.phase === "talk")) { g.ready[i] = !g.ready[i] || g.phase === "dossier"; gather(g, now); return true; }
  if (m.t === "search" && g.phase === "search" && g.picks[i] === null && below(m.v, aff(g).lieux.length)) { g.picks[i] = m.v; gather(g, now); return true; }
  if (m.t === "show" && g.phase === "talk" && g.last[i] !== g.round + 1) {
    let c;
    if (m.fake) { if (i !== g.thief || g.lied || !below(m.v, g.fakes.length)) return false; c = { ...g.fakes[m.v], room: g.trail[g.round][i], round: g.round, fake: true }; g.lied = true; }
    else { c = below(m.v, g.clues.length) && g.clues[m.v]; if (!c || c.by !== i || c.shown) return false; c.shown = true; }
    g.last[i] = g.round + 1; g.shown.push({ by: i, k: c.k, t: c.t, m: c.m, room: c.room, round: c.round, fake: !!c.fake });
    if (c.k === "secret") g.secrets[c.who].out = true;
    return true;
  }
  if (m.t === "vote" && g.phase === "vote" && g.picks[i] === null && seat(m.v) && !g.off[m.v]) { g.picks[i] = m.v; gather(g, now); return true; }
  if (g.phase === "ask" && i === g.target) {
    if (m.t === "mute" && !g.refused[i]) { g.refused[i] = g.silent = true; g.until = Math.min(g.until, now + 6000); return true; }
    if (m.t === "said" && !g.silent) { next(g, now); return true; }
  }
  if (m.t === "accuse" && g.phase === "accuse" && !g.acc[i] && seat(m.who) && below(m.m, 6) && below(m.c, 6)) { g.acc[i] = { who: m.who, m: m.m, c: m.c }; gather(g, now); return true; }
  return false;
}

/** Fait avancer la partie jusqu'à l'heure donnée. Renvoie true si les téléphones doivent être mis à jour. */
export function tick(g, now = Date.now()) {
  if (g.paused || g.phase === "end" || now < g.until) return false;
  advance(g, now); return true;
}
export const due = g => g.paused || g.phase === "end" ? 0 : g.until;

/** Un téléphone s'absente ou revient. À moins de deux téléphones, le temps s'arrête. */
export function presence(g, i, on, now = Date.now()) {
  if (g.gone[i] || g.off[i] === !on || g.phase === "end") return;
  g.off[i] = !on;
  const few = here(g).length < 2;
  if (few && !g.paused) g.paused = now;
  else if (!few && g.paused) { g.until += now - g.paused; g.paused = 0; }
  if (!g.paused) gather(g, now);
}
/** Personne ne bloque la partie : tout a une limite de temps. */
export const waitsFor = () => false;

/** Départ définitif : les indices gardés retournent dans la maison et l'emploi du temps devient public. Sans voleur, ou à moins de trois, on s'arrête. */
export function drop(g, i, now = Date.now()) {
  if (g.phase === "end" || g.gone[i]) return;
  g.gone[i] = g.off[i] = true;
  if (i === g.thief || g.gone.filter(x => !x).length < 3) return finish(g, "arret");
  g.clues.forEach(c => { if (c.by === i && !c.shown) { c.by = c.round = -1; } });
  if (g.phase === "ask" && i === g.target) next(g, now);
  if (g.phase === "vote") g.picks = g.picks.map(v => v === i ? null : v);
  if (here(g).length < 2) g.paused ||= now;
  else if (!g.paused) gather(g, now);
}

/** « lisait son journal » devient « tu lisais ton journal ». */
const toi = t => "tu " + t.replace(/t /, "s ").replace(/(^| )s(on|a|es|e) /g, "$1t$2 ");
const QUESTIONS = [...HEURES.map(h => `Où étais-tu à ${h} ?`), ...HEURES.map(h => `Qui as-tu croisé à ${h} ?`), "Quel indice as-tu gardé pour toi ?"];

/** Ce que la place i a le droit de voir : jamais le voleur, un indice d'un autre, ni si un indice montré est faux. */
export function view(g, i, now = Date.now()) {
  const A = aff(g), thief = i === g.thief, met = h => range(g.n).filter(j => j !== i && g.plan[h][j] === g.plan[h][i]), s = g.secrets[i], end = g.phase === "end";
  const v = {
    phase: g.phase, round: g.round, rounds: ROUNDS, left: g.until ? Math.max(0, (g.paused || 0) ? g.until - g.paused : g.until - now) : 0, span: g.phase === "talk" ? g.opts.talk * 60000 : TIME[g.phase] || 0, paused: !!g.paused,
    aff: { id: A.id, titre: A.titre, objet: A.objet, intro: A.intro, heures: HEURES, lieux: A.lieux.map(({ id, n, a }) => ({ id, n, a })), methodes: A.methodes.map(x => x.n), caches: A.caches.map(x => x.n) },
    roles: g.roles.map(r => A.suspects[r]), signs: g.signs.map(x => x.map((b, a) => A.signes[a].v[b])), gone: g.gone,
    open: g.gone.map((x, j) => x ? g.plan.map(p => p[j]) : null),
    shown: g.shown.map(({ by, k, t, m, room, round, fake }) => end ? { by, k, t, m, room, round, fake } : { by, k, t, m, room, round }), trail: g.trail
  };
  if (i >= 0) {
    v.thief = thief; v.canRefuse = !g.refused[i];
    v.plan = g.plan.map((p, h) => ({ room: p[i], met: met(h) }));
    v.secret = { t: `À ${HEURES[s.h]}, ${toi(A.secrets[s.s])}.`, room: s.room, out: s.out, safe: g.clues.some(c => c.who === i && c.by === i && !c.shown) };
    v.mine = g.clues.flatMap((c, id) => c.by === i ? [{ id, k: c.k, t: c.t, m: c.m, room: c.room, round: c.round, shown: !!c.shown, stray: g.trail[c.round][i] !== c.room }] : []);
    v.canShow = g.last[i] !== g.round + 1;
    if (thief) Object.assign(v, { hour: g.hour, cover: g.cover, method: g.method, hide: g.hide, fakes: g.lied ? [] : g.fakes.map(({ k, t, m }) => ({ k, t, m })) });
  }
  if (g.phase === "dossier" || g.phase === "talk") v.ready = g.ready;
  if (g.phase === "search" || g.phase === "vote") { v.done = g.picks.map(x => x !== null); v.pick = i >= 0 ? g.picks[i] : null; }
  if (g.phase === "search") v.rest = A.lieux.map((_, r) => g.clues.filter(c => c.by < 0 && c.room === r).length);
  if (g.phase === "ask") Object.assign(v, { target: g.target, q: QUESTIONS[g.q], silent: g.silent, votes: g.votes });
  if (g.phase === "accuse") { v.done = g.acc.map(x => !!x); v.acc = i >= 0 ? g.acc[i] : null; }
  if (end) Object.assign(v, { result: g.result, who: g.thief, hour: g.hour, method: g.method, hide: g.hide, cover: g.cover, free: g.free, pts: g.pts, acc: g.acc, plans: g.plan, truth: g.secrets.map((x, j) => ({ t: `À ${HEURES[x.h]}, {p${j}} ${A.secrets[x.s]}.`, out: x.out })) });
  return v;
}
