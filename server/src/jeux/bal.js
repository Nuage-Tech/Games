/*
 * Bal masqué : règles côté serveur. Aucun accès au réseau ni au stockage.
 * Deux clans, Lions (L) et Corbeaux (C), et des solitaires (S). Chacun porte un masque de porcelaine : fêlé trop de fois, il se brise et l'identité tombe.
 * Phases : "role", puis à chaque tour "move" (choisir une salle), "act" (agir dans la salle), "letter" (un invité lit un billet), "duel" (défier ou non),
 *   "clash" (gestes secrets), "hit" (résultat du duel), "rest" (courte pause), ou "loge" pour un invité dont le masque est brisé ; enfin "end".
 * Chaque phase a une limite de temps : un absent ne bloque jamais la partie.
 * Les textes et les dessins sont côté page, dans games/bal/invites.js : mêmes identifiants (vérifié par npm test).
 */
import { seats, presence as here_, lapse, due, quit, fill, all, isSeat, shuffle, rnd, pick } from "./commun.js";
export { due };
export const min = 4, max = 8;

/* hp : éclats que le masque supporte. once : pouvoir utilisable une seule fois. */
export const GUESTS = {
  dogaresse: { clan: "L", hp: 11, once: true }, capitaine: { clan: "L", hp: 12 }, verriere: { clan: "L", hp: 9 }, gondolier: { clan: "L", hp: 10 },
  baronne: { clan: "C", hp: 11 }, apothicaire: { clan: "C", hp: 10, once: true }, faussaire: { clan: "C", hp: 10 }, funambule: { clan: "C", hp: 12 },
  voleuse: { clan: "S", hp: 10 }, bretteur: { clan: "S", hp: 11 }, entremetteuse: { clan: "S", hp: 9, once: true }, horloger: { clan: "S", hp: 10, once: true }, revenant: { clan: "S", hp: 9 }
};
/* Lions, Corbeaux, solitaires, selon le nombre de joueurs */
export const MIX = { 4: [2, 2, 0], 5: [2, 2, 1], 6: [2, 2, 2], 7: [3, 3, 1], 8: [3, 3, 2] };
/* Six salles, deux par étage. L'ordre est tiré à chaque partie. */
export const ROOMS = ["boudoir", "vestiaire", "bal", "jardin", "terrasse", "miroirs"];
export const ITEMS = ["canne", "eventail", "cape", "passe", "jumelles", "gant", "colle"];
/* Un billet touche si l'identité est visée. d : fêlures (+) ou réparation (-). give : donne un objet, sinon une fêlure. */
export const LETTERS = {
  criniere: { for: "L", d: 1 }, ailes: { for: "C", d: 1 }, solo: { for: "S", d: 1 },
  serment: { for: "LC", d: 1 }, soleil: { for: "LS", d: 1 }, minuit: { for: "CS", d: 1 },
  rugit: { for: "L", d: 2 }, plume: { for: "C", d: 2 },
  baumeL: { for: "L", d: -1 }, baumeC: { for: "C", d: -1 }, baumeS: { for: "S", d: -1 },
  cadeau: { for: "LS", d: 1, give: true }, tribut: { for: "CS", d: 1, give: true },
  epais: { atLeast: 11, d: 1 }, mince: { atMost: 9, d: 1 }
};
export const SURPRISES = ["lustre", "toast", "valse", "ronde", "tombola", "valet", "secours", "traine"];
export const LOOT = 4, EARLY = 2;                                 /* objets à réunir par la voleuse ; le revenant doit être parmi les premiers brisés */
export const PACES = [1.5, 1, 0.7], NIGHTS = [4, 6, 8], DAWNS = [2, 3, 5, 0]; /* rythme ; tour de table où minuit sonne ; tours de table entre minuit et l'aube, 0 : pas d'aube */
const TIME = { role: 120, move: 40, act: 45, letter: 25, duel: 40, clash: 20, loge: 25 }, FIXED = { hit: 6, rest: 3.5 }, FALL = 9;

const range = n => Array.from({ length: n }, (_, i) => i);
export const clan = (g, i) => GUESTS[g.char[i]].clan, life = (g, i) => GUESTS[g.char[i]].hp;
export const floor = (g, i) => g.pos[i] >> 1;
export const masked = g => range(g.n).filter(i => !g.broken[i]);
const has = (g, i, item) => g.items[i].includes(item);
/** Pouvoir permanent actif : il faut s'être démasqué. */
const power = (g, i, id) => g.char[i] === id && g.open[i] && !g.broken[i];
/** o reste le même objet : les effets calculés ensuite (o.d, o.item) complètent la ligne déjà écrite. */
const log = (g, k, o) => { g.log.push(Object.assign(o, { id: ++g.no, k })); if (g.log.length > 60) g.log.shift(); };
const know = (g, i, o) => g.know[i].push({ round: g.round, ...o });

export function options(o) { return { pace: PACES.includes(o?.pace) ? o.pace : 1, night: NIGHTS.includes(o?.night) ? o.night : 6, dawn: DAWNS.includes(o?.dawn) ? o.dawn : 3 }; }

export function start(n, opts, now = Date.now()) {
  const g = { ...seats(n), opts, no: 0, step: 0, round: 0, log: [], over: null, why: "", winners: [] };
  const of = c => shuffle(Object.keys(GUESTS).filter(k => GUESTS[k].clan === c)), [l, c, s] = MIX[n];
  g.char = shuffle([...of("L").slice(0, l), ...of("C").slice(0, c), ...of("S").slice(0, s)]);
  g.rooms = shuffle(ROOMS.slice()); g.deck = shuffle([...ITEMS, ...ITEMS]);
  g.pos = fill(g, () => rnd(6)); g.cracks = fill(g, 0); g.items = fill(g, () => []); g.know = fill(g, () => []);
  g.open = fill(g, false); g.used = fill(g, false); g.guard = fill(g, false); g.broken = fill(g, 0); g.ready = fill(g, false);
  g.kills = fill(g, 0); g.stats = fill(g, () => ({ duels: 0, hits: 0, foiled: 0, letters: 0 }));
  g.ward = range(n).map(i => g.char[i] === "entremetteuse" ? pick(range(n).filter(j => j !== i)) : -1);
  g.first = rnd(n); g.turn = -1; g.fallen = 0;
  go(g, "role", now);
  return g;
}

function go(g, phase, now) {
  g.phase = phase; g.step++;
  const s = phase === "rest" ? (g.fall ? FALL : FIXED.rest) : FIXED[phase] || TIME[phase] * g.opts.pace;
  g.span = phase === "end" ? 0 : Math.round(s * 1000); g.until = phase === "end" ? 0 : now + g.span;
}

/* ---------- Porcelaine ---------- */
function mend(g, i, n) { const d = Math.min(n, g.cracks[i]); g.cracks[i] -= d; return d; }
/** Fêle le masque de i. by : responsable, ou -1. Renvoie le nombre de fêlures reçues. */
function crack(g, i, n, by = -1) {
  if (n <= 0 || g.broken[i]) return 0;
  g.cracks[i] += n;
  if (g.cracks[i] < life(g, i)) return n;
  if (has(g, i, "colle")) { drop1(g, i, "colle"); g.cracks[i] = life(g, i) - 1; g.late.push(["colle", { b: i }]); return n; }
  g.cracks[i] = life(g, i); shatter(g, i, by);
  return n;
}
function drop1(g, i, item) { g.items[i].splice(g.items[i].indexOf(item), 1); g.deck.unshift(item); }
function shatter(g, i, by) {
  g.broken[i] = ++g.fallen; g.fall = true;
  const loot = g.items[i]; g.items[i] = [];
  const to = by >= 0 && by !== i && !g.broken[by] ? by : -1;
  if (to >= 0) { g.items[to].push(...loot); g.kills[to]++; } else g.deck.unshift(...loot);
  g.late.push(["broken", { b: i, by: to, char: g.char[i], loot: to >= 0 ? loot : [] }]);
}
/** Les masques brisés s'annoncent après le geste qui les a brisés. */
const flush = g => { g.late.forEach(([k, o]) => log(g, k, o)); g.late = []; };
const gain = (g, i) => { const x = g.deck.pop(); if (x) g.items[i].push(x); return x || null; };

/** Un clan entier est tombé, ou la voleuse a son butin : la partie s'arrête après une courte pause. */
function judge(g) {
  flush(g);
  if (g.over) return true;
  const up = c => masked(g).some(i => clan(g, i) === c), l = up("L"), c = up("C");
  if (!l || !c) g.over = l ? "L" : c ? "C" : "0";
  else if (masked(g).some(i => g.char[i] === "voleuse" && g.items[i].length >= LOOT)) g.over = "voleuse";
  return !!g.over;
}
/** Le joueur i gagne-t-il, une fois la partie finie ? */
export function wins(g, i) {
  if (g.gone[i]) return false;
  const c = clan(g, i), up = !g.broken[i];
  if (c !== "S") return g.over === c;
  return { voleuse: up && g.items[i].length >= LOOT, bretteur: up && g.kills[i] > 0, entremetteuse: g.ward[i] >= 0 && !g.broken[g.ward[i]], horloger: up && toll(g) > 0, revenant: g.broken[i] > 0 && g.broken[i] <= EARLY }[g.char[i]];
}
/** L'aube : le clan qui a le plus de masques entiers gagne, puis celui dont les masques sont les moins fêlés. Égalité parfaite : aucun clan. */
function dawn(g) {
  const s = c => masked(g).filter(i => clan(g, i) === c).reduce((t, i) => t + 100 - g.cracks[i], 0), d = s("L") - s("C");
  g.dawn = true; g.over = d > 0 ? "L" : d < 0 ? "C" : "0"; finish(g);
}
function finish(g, why) {
  g.why = why || g.over; if (why) g.over = why;
  g.winners = why ? [] : range(g.n).filter(i => wins(g, i));
  go(g, "end", 0);
}

/* ---------- Tours ---------- */
/** Fêlures de minuit, pour les seuls joueurs encore masqués : 1 au premier tour de table, 2 au suivant, etc. L'aube arrête ensuite la partie, sauf si le réglage la supprime : on joue alors jusqu'à ce qu'un clan tombe ou que la voleuse ait son butin. */
const dawnAfter = g => g.opts.dawn ?? 3;
export const toll = g => Math.max(0, g.round - g.opts.night + 1);
function next(g, now) {
  g.fall = false; g.offer = g.hand = g.mail = g.clash = null; g.late = [];
  for (let k = 0; k <= g.n; k++) {
    g.turn = g.turn < 0 ? g.first : (g.turn + 1) % g.n;
    if (g.turn === g.first) { g.round++; if (dawnAfter(g) && toll(g) > dawnAfter(g)) return dawn(g); log(g, "round", { n: g.round, d: toll(g), soon: g.round === g.opts.night - 1, last: toll(g) > 0 && toll(g) === dawnAfter(g) }); }
    const i = g.turn;
    if (g.gone[i]) continue;
    if (g.broken[i]) { if (g.off[i] < 0) continue; return go(g, "loge", now); }
    g.guard[i] = false;
    if (power(g, i, "verriere") && mend(g, i, 1)) log(g, "power", { a: i, b: i, d: -1 });
    if (toll(g) && !g.open[i]) { const d = crack(g, i, toll(g)); log(g, "toll", { b: i, d }); if (judge(g) || g.broken[i]) return go(g, "rest", now); }
    if (g.off[i] < 0) { log(g, "away", { a: i }); continue; }
    const others = range(6).filter(r => r !== g.pos[i]);
    g.offer = has(g, i, "passe") || power(g, i, "gondolier") ? others : shuffle(others).slice(0, 3).sort();
    return go(g, "move", now);
  }
  go(g, "rest", now);
}
const after = (g, now) => judge(g) || g.broken[g.turn] ? go(g, "rest", now) : duelTime(g, now);
export const targets = g => { const i = g.turn, far = has(g, i, "jumelles") || power(g, i, "funambule"); return masked(g).filter(j => j !== i && !g.guard[j] && (far || floor(g, j) === floor(g, i))); };
/** On tombe le masque quand on veut, même pendant le tour d'un autre, une fois le bal commencé. */
const canOpen = (g, i) => g.phase !== "role" && g.phase !== "end" && !g.over && !g.gone[i] && !g.open[i] && !g.broken[i];
const canUse = (g, i) => g.open[i] && !g.broken[i] && !g.used[i] && !!GUESTS[g.char[i]].once && !(g.char[i] === "entremetteuse" && g.broken[g.ward[i]]);
/** Rien à défier ni à jouer : le tour se termine tout seul. */
function duelTime(g, now) { go(g, targets(g).length || canUse(g, g.turn) || (GUESTS[g.char[g.turn]].once && canOpen(g, g.turn)) ? "duel" : "rest", now); }

function enter(g, r, now) {
  const i = g.turn, room = g.rooms[r]; g.pos[i] = r; g.offer = null; log(g, "move", { a: i, r });
  if (room === "bal") { surprise(g, i); return after(g, now); }
  if (room === "boudoir") g.hand = shuffle(Object.keys(LETTERS)).slice(0, 2);
  if (room === "vestiaire") g.hand = g.deck.splice(-2);
  if (g.hand && !g.hand.length) { g.hand = null; log(g, "item", { a: i, item: null }); return after(g, now); }   /* plus un seul objet */
  if (room === "miroirs" && !masked(g).some(j => j !== i && g.items[j].length)) { log(g, "item", { a: i, item: gain(g, i) }); return after(g, now); }
  go(g, "act", now);
}
function surprise(g, i) {
  const s = pick(SURPRISES), o = { a: i, s }; log(g, "surprise", o);
  const safe = j => has(g, j, "cape");
  if (s === "lustre") { o.list = masked(g).filter(j => floor(g, j) === floor(g, i) && !safe(j)); o.list.forEach(j => crack(g, j, 1)); }
  if (s === "toast") masked(g).forEach(j => mend(g, j, 1));
  if (s === "valse") masked(g).forEach(j => { g.pos[j] = pick(range(6).filter(r => r !== g.pos[j])); });
  if (s === "ronde") { const m = masked(g), old = m.map(j => g.items[j]); m.forEach((j, k) => { g.items[j] = old[(k + m.length - 1) % m.length]; }); }
  if (s === "tombola") o.item = gain(g, i);
  if (s === "secours") o.d = -mend(g, i, 3);
  if (s === "traine") { o.d = safe(i) ? 0 : 1; crack(g, i, o.d); }
  if (s === "valet") {
    const l = masked(g).filter(j => j !== i && !g.open[j] && !g.know[i].some(x => x.k === "valet" && x.b === j));
    if (l.length) { const b = pick(l); know(g, i, { k: "valet", b, clan: clan(g, b) }); } else { mend(g, i, 1); o.d = -1; }
  }
}

/** Le billet vise-t-il vraiment le joueur i ? */
export function aims(g, card, i) { const c = LETTERS[card]; return c.for ? c.for.includes(clan(g, i)) : c.atLeast ? life(g, i) >= c.atLeast : life(g, i) <= c.atMost; }
function read(g, yes, now) {
  const { a, b, card } = g.mail, c = LETTERS[card], o = { a, b, d: 0 };
  log(g, "letter", o); know(g, a, { k: "sent", b, card, yes }); know(g, b, { k: "got", b: a, card, yes });
  if (yes && c.give && g.items[b].length) { const x = pick(g.items[b]); g.items[b].splice(g.items[b].indexOf(x), 1); g.items[a].push(x); o.item = x; }
  else if (yes && c.d < 0 && g.cracks[b]) o.d = -mend(g, b, 1);
  else if (yes) { o.d = Math.abs(c.d); crack(g, b, o.d, a); }
  g.mail = null; after(g, now);
}

/* ---------- Duels ---------- */
/** Gestes : 1 feinte, 2 estocade, 3 botte secrète. Le défenseur contre un seul geste ; bien contré, l'attaquant se fêle. */
function clash(g, now) {
  const { a, b } = g.clash, x = g.clash.x ||= rnd(3) + 1, y = g.clash.y ||= rnd(3) + 1, foil = x === y, o = { a, b, x, y, foil, d: 0, back: 0 };
  g.stats[a].duels++; log(g, "duel", o);
  if (foil) { g.stats[b].foiled++; if (!has(g, a, "gant") && !power(g, a, "bretteur")) { o.back = 1; crack(g, a, 1, b); } }
  else {
    o.d = Math.max(0, x + g.items[a].filter(t => t === "canne").length + (power(g, a, "capitaine") ? 1 : 0) - (has(g, b, "eventail") ? 1 : 0));
    if (o.d) {
      g.stats[a].hits++;
      if (power(g, a, "voleuse") && g.items[b].length) { o.item = pick(g.items[b]); g.items[b].splice(g.items[b].indexOf(o.item), 1); g.items[a].push(o.item); }
      crack(g, b, o.d, a);
      if (power(g, a, "baronne")) o.heal = mend(g, a, 1);
    }
  }
  g.clash.out = o; judge(g); go(g, "hit", now);
}

/* ---------- Gestes ---------- */
/** Joueurs dont on attend un geste. */
export function awaited(g) {
  if (g.phase === "role") return masked(g).filter(i => !g.ready[i]);
  if (["move", "act", "duel", "loge"].includes(g.phase)) return [g.turn];
  if (g.phase === "letter") return [g.mail.b];
  if (g.phase === "clash") return [g.clash.x ? -1 : g.clash.a, g.clash.y ? -1 : g.clash.b].filter(i => i >= 0);
  return [];
}
/** Fin du temps, ou absent : le jeu choisit à la place du joueur. */
function advance(g, now) {
  const i = g.turn;
  if (g.phase === "role" || g.phase === "rest") g.over ? finish(g) : next(g, now);
  else if (g.phase === "move") enter(g, pick(g.offer), now);
  else if (g.phase === "act") { if (g.rooms[g.pos[i]] === "vestiaire") take(g, 0); else log(g, "nothing", { a: i }); g.hand = null; after(g, now); }
  else if (g.phase === "letter") read(g, aims(g, g.mail.card, g.mail.b), now);
  else if (g.phase === "duel" || g.phase === "loge") go(g, "rest", now);
  else if (g.phase === "clash") clash(g, now);
  else if (g.phase === "hit") g.fall || g.over ? go(g, "rest", now) : next(g, now);
}
function take(g, k) { const i = g.turn, [x] = g.hand.splice(k, 1); g.deck.unshift(...g.hand); g.hand = null; if (x) { g.items[i].push(x); log(g, "item", { a: i, item: x }); } }
/** N'attend pas un joueur absent depuis plus de 20 secondes. */
function flow(g, now) {
  for (let k = 0; k < 40 && !g.paused && g.phase !== "end"; k++) {
    const l = awaited(g);
    if (g.phase === "role" ? all(g, g.ready.map((r, i) => r || !!g.broken[i])) : l.length && l.every(i => g.off[i] < 0 || g.gone[i])) advance(g, now); else return;
  }
}

export function act(g, i, m, now = Date.now()) {
  if (g.paused || g.gone[i]) return false;
  if (m.t === "open") return unmask(g, i, now);
  if (m.t === "power" && g.char[i] === "horloger") return freeze(g, i, now);
  if (m.p !== g.phase || m.r !== g.step) return false;
  const ok = play(g, i, m, now); if (ok) flow(g, now);
  return ok;
}
/** Tomber le masque, à tout moment. Pendant le tour d'un autre, ni la phase ni son temps ne changent. */
function unmask(g, i, now) {
  if (!canOpen(g, i)) return false;
  g.open[i] = true; log(g, "open", { a: i, char: g.char[i] });
  if (g.turn !== i) return true;
  if (g.phase === "move") { if (g.char[i] === "gondolier") g.offer = range(6).filter(r => r !== g.pos[i]); go(g, "move", now); }
  else if (g.phase === "duel") duelTime(g, now);
  return true;
}
/** L'horloger arrête le temps à tout moment, sauf si un duel est déjà engagé. */
function freeze(g, i, now) {
  if (g.char[i] !== "horloger" || !canUse(g, i) || g.over || g.phase === "clash" || g.phase === "hit") return false;
  g.used[i] = g.guard[i] = true; log(g, "power", { a: i, b: i, d: 0 });
  if (g.phase === "duel" && (g.turn === i || !targets(g).length)) duelTime(g, now);
  return true;
}
function play(g, i, m, now) {
  const p = g.phase, mine = g.turn === i, up = isSeat(g, m.b) && !g.broken[m.b];
  if (p === "role") { if (m.t !== "ready" || g.ready[i]) return false; g.ready[i] = true; return true; }
  if (p === "letter") {
    if (m.t !== "read" || g.mail.b !== i) return false;
    read(g, g.char[i] === "faussaire" && !g.open[i] && typeof m.v === "boolean" ? m.v : aims(g, g.mail.card, i), now); return true;
  }
  if (p === "clash") {
    const k = g.clash.a === i ? "x" : g.clash.b === i ? "y" : ""; if (m.t !== "gest" || !k || g.clash[k] || ![1, 2, 3].includes(m.v)) return false;
    g.clash[k] = m.v; if (g.clash.x && g.clash.y) clash(g, now); return true;
  }
  if (!mine) return false;
  if (p === "loge") {
    if (m.t === "pass") { go(g, "rest", now); return true; }
    if (m.t !== "throw" || !up || ![1, -1].includes(m.v)) return false;
    const n = g.char[i] === "revenant" ? 2 : 1, o = { a: i, b: m.b, v: m.v }; log(g, "throw", o);
    o.d = m.v < 0 ? -mend(g, m.b, n) : has(g, m.b, "cape") ? 0 : crack(g, m.b, n); judge(g); go(g, "rest", now); return true;
  }
  if (p === "move" || p === "duel") {
    if (m.t === "power" && canUse(g, i)) {
      const c = g.char[i], b = c === "dogaresse" || c === "apothicaire" ? m.b : g.ward[i], o = { a: i, b, d: 0 };
      if (!isSeat(g, b) || g.broken[b] || (c === "apothicaire" && (b === i || g.guard[b]))) return false;
      g.used[i] = true; log(g, "power", o);
      if (c === "dogaresse") o.d = -mend(g, b, 4); else if (c === "entremetteuse") o.d = -mend(g, b, 3); else o.d = crack(g, b, 3, i);
      if (judge(g)) go(g, "rest", now); else if (p === "duel") duelTime(g, now); else go(g, p, now);
      return true;
    }
  }
  if (p === "move") { if (m.t !== "go" || !g.offer.includes(m.room)) return false; enter(g, m.room, now); return true; }
  if (p === "act") {
    const room = g.rooms[g.pos[i]];
    if (m.t === "pass" && room !== "vestiaire") { g.hand = null; log(g, "nothing", { a: i }); duelTime(g, now); return true; }
    if (room === "vestiaire" && m.t === "take" && Number.isInteger(m.k) && g.hand[m.k]) { take(g, m.k); after(g, now); return true; }
    if (!up || m.t !== "aim") return false;
    if (room === "jardin") { log(g, "mend", { a: i, b: m.b, d: -mend(g, m.b, 2) }); after(g, now); return true; }
    if (m.b === i || (g.guard[m.b] && room !== "miroirs")) return false;
    if (room === "boudoir" && g.hand.includes(m.card)) { g.mail = { a: i, b: m.b, card: m.card }; g.hand = null; g.stats[i].letters++; go(g, "letter", now); return true; }
    if (room === "terrasse") { const o = { a: i, b: m.b, d: 0 }; log(g, "pot", o); if (!has(g, m.b, "cape")) o.d = crack(g, m.b, 2, i); after(g, now); return true; }
    if (room === "miroirs" && has(g, m.b, m.item)) { g.items[m.b].splice(g.items[m.b].indexOf(m.item), 1); g.items[i].push(m.item); log(g, "steal", { a: i, b: m.b, item: m.item }); after(g, now); return true; }
    return false;
  }
  if (p === "duel") {
    if (m.t === "pass") { go(g, "rest", now); return true; }
    if (m.t === "duel" && targets(g).includes(m.b)) { g.clash = { a: i, b: m.b, x: 0, y: 0 }; go(g, "clash", now); return true; }
  }
  return false;
}

export function tick(g, now = Date.now()) {
  if (g.paused || g.phase === "end") return false;
  const gone = lapse(g, now);
  if (gone) flow(g, now);
  if (g.phase !== "end" && now >= g.until) { advance(g, now); flow(g, now); return true; }
  return gone;
}
export const live = g => g.phase !== "end";
export function presence(g, i, on, now = Date.now()) { if (g.phase !== "end") here_(g, i, on, now); }
export const waitsFor = () => false;

/** Départ définitif : le masque tombe. À moins de trois joueurs, la partie s'arrête. */
export function drop(g, i, now = Date.now()) {
  if (g.phase === "end" || g.gone[i]) return;
  const wait = awaited(g).includes(i) || g.mail?.a === i || (g.phase === "clash" && [g.clash.a, g.clash.b].includes(i));
  const left = quit(g, i, now); log(g, "gone", { a: i, char: g.char[i] });
  g.late ||= [];
  if (!g.broken[i]) { g.broken[i] = ++g.fallen; g.deck.unshift(...g.items[i].splice(0)); }
  if (left < 3) return finish(g, "arret");
  if (g.phase === "role") return flow(g, now);
  if (judge(g) || wait || g.turn === i) { if (g.hand && g.phase === "act" && g.rooms[g.pos[g.turn]] === "vestiaire") g.deck.unshift(...g.hand); g.hand = null; g.mail = null; if (g.phase !== "hit") go(g, "rest", now); }
  flow(g, now);
}

/** Ce que la place i a le droit de voir : jamais l'identité d'un autre avant qu'il tombe le masque, ni le billet ou le geste en cours. */
export function view(g, i, now = Date.now()) {
  const me = isSeat(g, i), end = g.phase === "end", mine = me && g.turn === i, t = g.paused || now;
  const v = {
    phase: g.phase, step: g.step, round: g.round, night: g.opts.night, toll: toll(g), dawn: dawnAfter(g) && g.opts.night + dawnAfter(g), turn: g.turn, paused: !!g.paused, left: g.until ? Math.max(0, g.until - t) : 0, span: g.span,
    rooms: g.rooms, pos: g.pos, cracks: g.cracks, items: g.items, broken: g.broken, gone: g.gone, guard: g.guard, mix: MIX[g.n],
    seen: range(g.n).map(j => end || g.open[j] || g.broken[j] ? g.char[j] : null), log: g.log, wait: awaited(g)
  };
  if (me) {
    Object.assign(v, { char: g.char[i], know: g.know[i], canOpen: canOpen(g, i), canUse: canUse(g, i), used: g.used[i], kills: g.kills[i] });
    if (g.ward[i] >= 0) v.ward = g.ward[i];
  }
  if (g.phase === "move") v.offer = g.offer;
  if (g.phase === "act" && mine) v.hand = g.hand;
  if (g.phase === "duel") v.aim = targets(g);
  if (g.phase === "letter") { v.mail = { a: g.mail.a, b: g.mail.b }; if (g.mail.a === i || g.mail.b === i) v.mail.card = g.mail.card; if (g.mail.b === i) Object.assign(v.mail, { yes: aims(g, g.mail.card, i), lie: g.char[i] === "faussaire" && !g.open[i] }); }
  if (g.phase === "clash") v.clash = { a: g.clash.a, b: g.clash.b, x: g.clash.a === i ? g.clash.x : 0, y: g.clash.b === i ? g.clash.y : 0, done: [!!g.clash.x, !!g.clash.y] };
  if (g.phase === "hit") v.clash = g.clash.out;
  if (end) Object.assign(v, { over: g.over, aube: !!g.dawn, why: g.why, winners: g.winners, stats: g.stats, killed: g.kills, wards: g.ward });
  return v;
}
