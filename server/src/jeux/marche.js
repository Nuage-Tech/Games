/*
 * Le Grand Marché : règles côté serveur. Aucun accès au réseau ni au stockage.
 * Phases : "goals" (choix des objectifs), puis six journées de "rumor", "trade", "order" et "open" (ouverture du marché), puis "end".
 * Chaque phase a une limite de temps, et s'arrête plus tôt si tous les présents sont prêts.
 * Une marchandise est un numéro de 0 à 4 (GOODS) ; une quantité signée se lit du côté du joueur : + il reçoit ou achète, − il donne ou vend.
 */
import { GOODS } from "./marche-nouvelles.js";
import { rnd, pick, shuffle, fill, seats, here, all, isSeat, presence as mark, lapse, due as next, quit } from "./commun.js";
export const min = 3, max = 8;

export const TALK = [2, 3, 4];                                   /* minutes de négociation possibles */
export const DAYS = 6, COINS = 20, STOCK = 5, PRICE = 6, LOW = 1, HIGH = 12, ORDERS = 3, ROOM = 10, BONUS = 15;
const TIME = { goals: 90000, rumor: 20000, order: 40000, open: 75000 };
const K = GOODS.length, range = n => Array.from({ length: n }, (_, i) => i), zero = () => Array(K).fill(0);
const sum = a => a.reduce((x, y) => x + y, 0), cap = s => s[0].toUpperCase() + s.slice(1);

export function options(o) { return { talk: TALK.includes(o?.talk) ? o.talk : 3 }; }

/* ---------- Objectifs ---------- */
const vaut = x => cap(GOODS[x].le) + (GOODS[x].pl ? " valent " : " vaut "), many = (x, n) => `${n} ${GOODS[x].u[n > 1 ? 1 : 0]}`;
const partners = g => Math.min(g.n - 1, 4);
/** Une sorte d'objectif : w marchandises tirées au sort, t texte, ok réussi ou non. */
const GOALS = {
  own: { w: 1, t: (g, [x]) => `Posséder ${many(x, 4)}`, ok: (g, i, [x]) => g.stock[i][x] >= 4 },
  duo: { w: 2, t: (g, [x, y]) => `Posséder ${many(x, 3)} et ${many(y, 2)}`, ok: (g, i, [x, y]) => g.stock[i][x] >= 3 && g.stock[i][y] >= 2 },
  low: { w: 1, t: (g, [x]) => vaut(x) + "3 pièces ou moins", ok: (g, i, [x]) => g.price[x] <= 3 },
  high: { w: 1, t: (g, [x]) => vaut(x) + "9 pièces ou plus", ok: (g, i, [x]) => g.price[x] >= 9 },
  top: { w: 1, t: (g, [x]) => `Aucune marchandise n’est plus chère que ${GOODS[x].le}`, ok: (g, i, [x]) => g.price[x] === Math.max(...g.price) },
  all: { w: 0, t: () => "Posséder au moins une marchandise de chaque sorte", ok: (g, i) => g.stock[i].every(v => v > 0) },
  cash: { w: 0, t: () => "Avoir 35 pièces dans sa bourse", ok: (g, i) => g.coins[i] >= 35 },
  full: { w: 0, t: () => "Posséder 8 marchandises", ok: (g, i) => sum(g.stock[i]) >= 8 },
  deal: { w: 0, t: g => `Conclure un échange avec ${partners(g)} joueurs différents`, ok: (g, i) => g.met[i].length >= partners(g) }
};
/** Trois objectifs de sortes différentes, sur des marchandises différentes. */
function goals() {
  for (;;) {
    const l = shuffle(Object.keys(GOALS)).slice(0, 3), x = shuffle(range(K)), out = l.map(k => ({ k, x: x.splice(0, GOALS[k].w) }));
    if (out.every(o => o.x.length === GOALS[o.k].w)) return out;
  }
}
const done = (g, i, o) => GOALS[o.k].ok(g, i, o.x);

/* ---------- Préparation ---------- */
export function start(n, opts, now = Date.now()) {
  const g = { opts, ...seats(n), day: 0, price: Array(K).fill(PRICE), days: [], offers: [], next: 1, deals: [], used: [] };
  g.coins = fill(g, COINS); g.stock = fill(g, zero); g.met = fill(g, () => []); g.nope = fill(g, null);
  g.stock.forEach(s => { for (let k = 0; k < STOCK; k++) s[rnd(K)]++; });
  g.dealt = fill(g, goals); g.chosen = fill(g, null);
  go(g, "goals", now);
  return g;
}

/** Les nouvelles du jour : une par marchandise, jamais nulle. Un prix bas a plus de chances de remonter, un prix haut de redescendre. */
function news(g) {
  g.ev = g.price.map((p, x) => {
    const up = Math.random() < Math.min(.85, Math.max(.15, .5 + (PRICE - p) * .08)), f = pick([0, 0, 1, 1, 2]), l = [0, 1].map(k => [x, up, f, k].join()), free = l.filter(k => !g.used.includes(k)), id = pick(free.length ? free : l);
    g.used.push(id);
    return { v: (up ? 1 : -1) * (f + 1), t: GOODS[x][up ? "up" : "down"][f][+id.at(-1)] };
  });
  /* chacun en apprend une ; à cinq joueurs ou plus, chaque nouvelle est connue d'au moins une personne */
  const who = shuffle(range(g.n).filter(i => !g.gone[i])), deck = [];
  while (deck.length < who.length) deck.push(...shuffle(range(K)));
  g.know = fill(g, -1); who.forEach((i, k) => { g.know[i] = deck[k]; });
}

/* ---------- Déroulement ---------- */
function go(g, phase, now) {
  g.phase = phase; g.ready = fill(g, false); g.offers = [];
  g.until = phase === "end" ? 0 : now + span(g);
  if (phase === "rumor") { news(g); g.deals = []; g.nope = fill(g, null); }
  if (phase === "order") g.order = fill(g, zero);
}
const span = g => g.phase === "trade" ? g.opts.talk * 60000 : TIME[g.phase] || 0;

/** Ouverture du marché : nouveau prix = ancien + nouvelle + achats − ventes (par deux à partir de cinq joueurs), entre 1 et 12. */
export function market(g) {
  const playing = g.gone.filter(x => !x).length, was = g.price.slice(), net = range(K).map(x => sum(g.order.map(o => o[x])));
  g.price = was.map((p, x) => Math.min(HIGH, Math.max(LOW, p + g.ev[x].v + (playing >= 5 ? Math.trunc(net[x] / 2) : net[x]))));
  const got = g.order.map((o, i) => {
    const before = g.coins[i], s = g.stock[i], real = zero();
    o.forEach((q, x) => { if (q < 0) { real[x] = q; s[x] += q; g.coins[i] -= q * g.price[x]; } });
    /* achats : une pièce à la fois, tant que la bourse suit */
    o.forEach((q, x) => { for (; real[x] < q && g.coins[i] >= g.price[x]; real[x]++) { s[x]++; g.coins[i] -= g.price[x]; } });
    /* réserve pleine : les marchandises les moins chères passent par-dessus bord */
    const lost = zero();
    while (sum(s) > ROOM) { const x = range(K).filter(k => s[k]).sort((a, b) => g.price[a] - g.price[b])[0]; s[x]--; lost[x]++; }
    return { real, coins: g.coins[i] - before, lost };
  });
  g.days.push({ was, price: g.price.slice(), ev: g.ev, know: g.know, order: g.order, got });
}

function finish(g, why) {
  g.phase = "end"; g.until = 0; g.paused = 0; g.offers = []; g.result = why || "";
  g.final = range(g.n).map(i => {
    const goods = sum(g.stock[i].map((q, x) => q * g.price[x])), l = (g.chosen[i] || [0, 1]).map(k => { const o = g.dealt[i][k]; return { t: GOALS[o.k].t(g, o.x), ok: done(g, i, o) }; }), won = l.filter(o => o.ok).length;
    return { coins: g.coins[i], goods, goals: l, won, total: g.coins[i] + goods + won * BONUS };
  });
  const in_ = range(g.n).filter(i => !g.gone[i]), rank = i => g.final[i].total * 10 + g.final[i].won, top = Math.max(...in_.map(rank));
  g.wins = in_.filter(i => rank(i) === top);
}

function advance(g, now) {
  if (g.phase === "goals") { g.chosen = g.chosen.map(c => c || [0, 1]); go(g, "rumor", now); }
  else if (g.phase === "rumor") go(g, "trade", now);
  else if (g.phase === "trade") go(g, "order", now);
  else if (g.phase === "order") { market(g); go(g, "open", now); }
  else if (g.phase === "open") { if (g.day === DAYS - 1) return finish(g); g.day++; go(g, "rumor", now); }
}
function gather(g, now) { if (!g.paused && g.phase !== "end" && all(g, g.ready)) advance(g, now); }

/* ---------- Échanges ---------- */
const ints = (a, lim) => Array.isArray(a) && a.length === K && a.every(q => Number.isInteger(q) && Math.abs(q) <= lim);
/** Ce que le joueur i doit donner est-il dans sa réserve ? side : 1 pour l'auteur de l'offre, −1 pour l'autre. */
const can = (g, i, o, side) => o.c * side + g.coins[i] >= 0 && o.q.every((q, x) => q * side + g.stock[i][x] >= 0);

function deal(g, o) {
  o.q.forEach((q, x) => { g.stock[o.from][x] += q; g.stock[o.to][x] -= q; });
  g.coins[o.from] += o.c; g.coins[o.to] -= o.c;
  const vals = [...o.q, o.c];
  if (vals.some(v => v > 0) && vals.some(v => v < 0)) for (const [a, b] of [[o.from, o.to], [o.to, o.from]]) if (!g.met[a].includes(b)) g.met[a].push(b);   /* un cadeau ne compte pas pour l'objectif */
  g.deals.push({ id: o.id, from: o.from, to: o.to, q: o.q, c: o.c });
  g.offers = g.offers.filter(x => x !== o && can(g, x.from, x, 1));   /* les offres que leur auteur ne peut plus tenir disparaissent */
}

/** Applique le geste du joueur i. Renvoie false s'il est refusé. */
export function act(g, i, m, now = Date.now()) {
  if (g.paused || g.gone[i] || m.p !== g.phase || m.d !== g.day) return false;
  if (m.t === "goals" && g.phase === "goals" && !g.ready[i] && Array.isArray(m.v) && m.v.length === 2 && m.v[0] !== m.v[1] && m.v.every(k => [0, 1, 2].includes(k))) {
    g.chosen[i] = m.v.slice().sort(); g.ready[i] = true; gather(g, now); return true;
  }
  if (m.t === "ready" && ["rumor", "trade", "order", "open"].includes(g.phase)) { g.ready[i] = !g.ready[i] || g.phase === "rumor" || g.phase === "open"; gather(g, now); return true; }
  if (g.phase === "trade") {
    if (m.t === "offer" && isSeat(g, m.to) && m.to !== i && !g.gone[m.to] && ints(m.q, 20) && Number.isInteger(m.c) && Math.abs(m.c) <= 200 && (m.c || m.q.some(q => q))) {
      const o = { id: g.next, from: i, to: m.to, q: m.q.slice(), c: m.c };
      if (!can(g, i, o, 1)) return false;
      g.next++; g.offers = g.offers.filter(x => x.from !== i || x.to !== m.to); g.offers.push(o);
      return true;
    }
    const o = g.offers.find(x => x.id === m.id);
    if (o && m.t === "accept" && o.to === i && can(g, o.from, o, 1) && can(g, i, o, -1)) { deal(g, o); return true; }
    if (o && m.t === "refuse" && o.to === i) { g.offers = g.offers.filter(x => x !== o); g.nope[o.from] = { id: o.id, by: i }; return true; }
    if (o && m.t === "cancel" && o.from === i) { g.offers = g.offers.filter(x => x !== o); return true; }
  }
  if (m.t === "order" && g.phase === "order" && !g.ready[i] && ints(m.q, ORDERS) && legal(g, i, m.q)) { g.order[i] = m.q.slice(); return "moi"; }
  return false;
}
/** Ordre possible : trois marchandises au plus, en stock pour vendre, de quoi payer au prix du matin et de la place pour acheter. */
function legal(g, i, q) {
  const s = g.stock[i], cost = sum(q.map((v, x) => v * g.price[x])), buys = q.some(v => v > 0);
  return sum(q.map(Math.abs)) <= ORDERS && q.every((v, x) => s[x] + v >= 0) && (!buys || (cost <= g.coins[i] && sum(s) + sum(q) <= ROOM));
}

/** Fait avancer la partie jusqu'à l'heure donnée. Renvoie true si les téléphones doivent être mis à jour. */
export function tick(g, now = Date.now()) {
  if (g.paused || g.phase === "end") return false;
  let hit = lapse(g, now);
  if (hit) gather(g, now);
  if (g.until && now >= g.until && g.phase !== "end") { advance(g, now); hit = true; }
  return hit;
}
export const due = next, presence = mark;
/** Personne ne bloque la partie : tout a une limite de temps. */
export const waitsFor = () => false;

/** Départ définitif. À moins de deux marchands, on compte les fortunes. */
export function drop(g, i, now = Date.now()) {
  if (g.phase === "end" || g.gone[i]) return;
  const left = quit(g, i, now);
  g.offers = g.offers.filter(o => o.from !== i && o.to !== i);
  if (g.order) g.order[i] = zero();
  if (left < 2) return finish(g, "arret");
  gather(g, now);
}

/** Ce que la place i a le droit de voir : jamais la bourse, la réserve, les objectifs, la rumeur du jour ni les ordres d'un autre avant leur révélation. */
export function view(g, i, now = Date.now()) {
  const end = g.phase === "end", last = g.days.length - 1;
  const v = {
    phase: g.phase, day: g.day, days: DAYS, left: g.until ? Math.max(0, g.until - (g.paused || now)) : 0, span: span(g), paused: !!g.paused, gone: g.gone, away: g.off.map(o => o < 0), ready: g.ready,
    goods: GOODS.map(({ id, n, le, pl, u }) => ({ id, n, le, pl: !!pl, u })), price: g.price, max: ORDERS, room: ROOM, bonus: BONUS, slow: g.gone.filter(x => !x).length >= 5,
    past: g.days.map((d, k) => ({ was: d.was, price: d.price, ev: d.ev, know: d.know, order: k === last || end ? d.order : null, me: i >= 0 ? d.got[i] : null })),
    pairs: g.deals.map(d => [d.from, d.to])
  };
  if (i >= 0) {
    v.coins = g.coins[i]; v.stock = g.stock[i];
    v.goals = g.dealt[i].map((o, k) => ({ t: GOALS[o.k].t(g, o.x), ok: done(g, i, o), on: !!g.chosen[i]?.includes(k) }));
    if (["rumor", "trade", "order"].includes(g.phase) && g.know[i] >= 0) v.tip = { x: g.know[i], ...g.ev[g.know[i]] };
    if (g.phase === "trade") {
      v.inbox = g.offers.filter(o => o.to === i).map(o => ({ id: o.id, who: o.from, q: o.q.map(q => -q || 0), c: -o.c || 0, can: can(g, i, o, -1) }));
      v.sent = g.offers.filter(o => o.from === i).map(o => ({ id: o.id, who: o.to, q: o.q, c: o.c }));
      v.nope = g.nope[i];
      v.mine = g.deals.filter(d => d.from === i || d.to === i).map(d => d.from === i ? { id: d.id, who: d.to, q: d.q, c: d.c, by: true } : { id: d.id, who: d.from, q: d.q.map(q => -q || 0), c: -d.c || 0, by: false });
    }
    if (g.phase === "order") v.order = g.order[i];
  }
  if (end) Object.assign(v, { result: g.result, final: g.final, wins: g.wins, stocks: g.stock, deals: g.met.map(l => l.length) });
  return v;
}
