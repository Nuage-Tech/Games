/*
 * La Mallette : la gare et la résolution d'un tour, sans hasard. Même calcul sur le serveur (qui décide), sur les téléphones (coups permis) et dans le simulateur.
 * Une gare de SIZE × SIZE cases. L'équipe 0 part de la dernière ligne (en bas) et vise la ligne 0 ; l'équipe 1 fait l'inverse.
 * b = { pos: [[[x, y] × 4] × 2], who: [porteur de chaque équipe], left: [fouilles restantes], stuck: [[agent immobilisé] × 2], turn }
 * Un ordre par agent et par tour : null, { k: "go", x, y }, { k: "swap", w, real } (sur les deux agents), { k: "search", w } (agent adverse).
 */
(() => {
  const SIZE = 5, MEN = 4, TURNS = 7, SEARCH = 2, SWAPS = 1, CROWD = 2;
  const goal = t => t ? SIZE - 1 : 0, home = t => goal(1 - t);
  const COLS = [0, 1, 3, 4];

  function board(who, rules = {}) {
    return { pos: [0, 1].map(t => COLS.map(x => [x, home(t)])), who: [...who], left: [rules.search ?? SEARCH, rules.search ?? SEARCH], stuck: [0, 1].map(() => Array(MEN).fill(false)), turn: 0 };
  }
  const near = (a, b) => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) <= 1;
  const inside = (x, y) => Number.isInteger(x) && Number.isInteger(y) && x >= 0 && y >= 0 && x < SIZE && y < SIZE;

  /** Refait la liste des ordres d'une équipe en ne gardant que ce qui est permis. Renvoie null si un ordre est interdit. */
  function check(b, t, list) {
    if (!Array.isArray(list) || list.length !== MEN) return null;
    const pos = b.pos[t], out = Array(MEN).fill(null);
    let searches = 0, swaps = 0;
    for (let i = 0; i < MEN; i++) {
      const o = list[i]; if (!o) continue;
      if (b.stuck[t][i]) return null;
      if (o.k === "go") { if (!inside(o.x, o.y) || Math.abs(o.x - pos[i][0]) + Math.abs(o.y - pos[i][1]) !== 1) return null; out[i] = { k: "go", x: o.x, y: o.y }; }
      else if (o.k === "search") { if (!b.pos[1 - t][o.w] || !near(pos[i], b.pos[1 - t][o.w]) || ++searches > b.left[t]) return null; out[i] = { k: "search", w: o.w }; }
      else if (o.k === "swap") {
        const p = list[o.w]; if (o.w === i || !pos[o.w] || p?.k !== "swap" || p.w !== i || !!p.real !== !!o.real || !near(pos[i], pos[o.w])) return null;
        if (i < o.w && ++swaps > SWAPS) return null;
        out[i] = { k: "swap", w: o.w, real: !!o.real };
      } else return null;
    }
    const at = pos.map((p, i) => out[i]?.k === "go" ? [out[i].x, out[i].y] : p);
    return at.some(p => at.filter(q => q[0] === p[0] && q[1] === p[1]).length > CROWD) ? null : out;
  }

  /**
   * Joue le tour des deux équipes : d'abord les fouilles, puis les échanges, puis les déplacements.
   * Modifie b. Renvoie { miss: [fouilles ratées], found: [équipe qui a trouvé], home: [équipe arrivée], search: [{ t, i, w, hit }], swap: [{ t, i, w }], over }.
   */
  function resolve(b, orders, turns = TURNS) {
    const r = { miss: [0, 0], found: [false, false], home: [false, false], search: [], swap: [], over: false }, stuck = [0, 1].map(() => Array(MEN).fill(false));
    for (const t of [0, 1]) orders[t].forEach((o, i) => {
      if (o?.k !== "search") return;
      const hit = b.who[1 - t] === o.w; b.left[t]--; r.search.push({ t, i, w: o.w, hit });
      if (hit) r.found[t] = true; else { stuck[t][i] = true; r.miss[t]++; }
    });
    b.turn++; b.stuck = stuck;
    if (r.found.some(Boolean)) { r.over = true; return r; }
    for (const t of [0, 1]) {
      orders[t].forEach((o, i) => { if (o?.k === "swap" && i < o.w) { r.swap.push({ t, i, w: o.w }); if (o.real) b.who[t] = b.who[t] === i ? o.w : b.who[t] === o.w ? i : b.who[t]; } });
      orders[t].forEach((o, i) => { if (o?.k === "go") b.pos[t][i] = [o.x, o.y]; });
      if (b.pos[t][b.who[t]][1] === goal(t)) r.home[t] = true;
    }
    r.over = r.home.some(Boolean) || b.turn >= turns;
    return r;
  }
  /** Lignes parcourues par la mallette de l'équipe t. */
  const progress = (b, t) => Math.abs(b.pos[t][b.who[t]][1] - home(t));
  globalThis.Gare = { SIZE, MEN, TURNS, SEARCH, CROWD, goal, home, board, near, inside, check, resolve, progress };
})();
