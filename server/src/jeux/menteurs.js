/*
 * Les Dés menteurs : règles côté serveur. Aucun accès au réseau ni au stockage.
 * g = { left: dés restants par place, dice: dés de chacun, turn, bid, st: statistiques, outs: places éliminées, phase, rev, until }
 * phase : "turn" (on annonce), "show" (dés dévoilés), "end" (partie finie).
 */
export const min = 2, max = 6;

/** Garde uniquement des réglages valides. */
export function options(o) {
  return { n: [3, 4, 5].includes(o?.n) ? o.n : 5, joker: o?.joker === 0 ? 0 : 1 };
}

function d6() {
  const b = new Uint8Array(1);
  do crypto.getRandomValues(b); while (b[0] >= 252);   /* 252 = 6 × 42 : aucune face favorisée */
  return 1 + b[0] % 6;
}
const total = g => g.left.reduce((a, b) => a + b, 0);
const alive = g => g.left.flatMap((n, i) => n ? [i] : []);
const next = (g, i) => { do i = (i + 1) % g.left.length; while (!g.left[i]); return i; };

function deal(g, first) {
  g.dice = g.left.map(n => Array.from({ length: n }, d6).sort((a, b) => a - b));
  g.bid = null; g.rev = null; g.until = 0; g.turn = first; g.phase = "turn"; g.round++;
}

export function start(n, opts, first = Math.floor(Math.random() * n)) {
  const g = { opts, left: Array(n).fill(opts.n), outs: [], round: 0, st: Array.from({ length: n }, () => ({ annonces: 0, accuse: 0, juste: 0, pris: 0, pile: 0, poil: 0 })) };
  deal(g, first);
  return g;
}

const count = (g, b) => g.dice.flat().filter(v => v === b.f || (g.opts.joker && v === 1)).length;
/* même durée que l'animation du comptage sur les téléphones */
const counting = n => 1000 + n * Math.min(420, 2600 / Math.max(1, n));

/** Applique le geste du joueur i. Renvoie false si le geste n'est pas permis : rien ne change. */
export function act(g, i, m, now = Date.now()) {
  if (m.t === "bid" && g.phase === "turn" && i === g.turn) {
    const { q, f } = m, low = g.opts.joker ? 2 : 1, b = g.bid;
    if (!Number.isInteger(q) || !Number.isInteger(f) || q < 1 || q > total(g) || f < low || f > 6) return false;
    if (b && !(q > b.q || (q === b.q && f > b.f))) return false;
    g.bid = { q, f, by: i }; g.st[i].annonces++; g.turn = next(g, i);
    return true;
  }
  if (m.t === "liar" && g.phase === "turn" && i === g.turn && g.bid) {
    const b = g.bid, n = count(g, b);
    const lied = n < b.q, loser = lied ? b.by : i;
    g.st[i].accuse++; if (lied) { g.st[i].juste++; g.st[b.by].pris++; }
    g.left[loser]--; if (!g.left[loser]) g.outs.push(loser);
    g.rev = { by: i, bid: b, n, lied, loser, dead: !g.left[loser] };
    g.phase = "show";
    g.until = now + counting(n);
    return true;
  }
  /* « Pile-poil ! » : réservé à qui a déjà perdu un dé. Compte exact, il en regagne un ; sinon il en perd un autre. */
  if (m.t === "pile" && g.phase === "turn" && i === g.turn && g.bid && g.left[i] < g.opts.n) {
    const b = g.bid, n = count(g, b), exact = n === b.q, st = g.st[i];
    st.pile = (st.pile || 0) + 1; st.poil = (st.poil || 0) + (exact ? 1 : 0);
    g.left[i] += exact ? 1 : -1; if (!g.left[i]) g.outs.push(i);
    g.rev = { pile: true, by: i, bid: b, n, exact, loser: exact ? null : i, dead: !g.left[i] };
    g.phase = "show"; g.until = now + counting(n);
    return true;
  }
  if (m.t === "next" && g.phase === "show" && now >= g.until) {
    if (alive(g).length < 2) g.phase = "end";
    else { const p = g.rev.loser ?? g.rev.by; deal(g, g.left[p] ? p : next(g, p)); }
    return true;
  }
  return false;
}

/** La partie attend-elle ce joueur ? */
export const waitsFor = (g, i) => g.phase === "turn" && g.turn === i;

/** Retire un joueur parti : les autres relancent leurs dés. */
export function drop(g, i) {
  if (g.phase === "end" || !g.left[i]) return;
  g.left[i] = 0; g.outs.push(i);
  if (alive(g).length < 2) { g.phase = "end"; return; }
  if (g.phase === "turn") deal(g, g.turn === i ? next(g, i) : g.turn);
}

/** Ce que la place i a le droit de voir : ses propres dés, et ceux des autres seulement une fois dévoilés. */
export function view(g, i, now = Date.now()) {
  const v = { phase: g.phase, round: g.round, left: g.left, turn: g.turn, bid: g.bid, mine: g.dice[i] || [] };
  if (g.phase === "show") { v.dice = g.dice; v.rev = g.rev; v.wait = Math.max(0, g.until - now); }
  if (g.phase === "end") { v.st = g.st; v.rank = [...alive(g), ...g.outs.slice().reverse()]; }
  return v;
}
