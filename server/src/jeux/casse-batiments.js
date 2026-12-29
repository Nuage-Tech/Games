/*
 * Le Casse : les bâtiments. Chaque nuit, le plan est tiré au hasard : murs, portes, décor, gardes, caméras, objets et coffre.
 * Une salle est un numéro : colonne + ligne × w. Les directions vont de 0 à 3 : nord, est, sud, ouest.
 * Aucun tirage n'est gardé sans avoir trouvé un trajet sans alarme (route), donc une nuit est toujours faisable.
 */
export const BATIMENTS = [
  { id: "musee", n: "Le musée", w: 4, h: 4, guards: 2, cams: 3, far: 4, best: 20,
    decor: ["cheval", "momie", "vase", "crane", "armure", "buste", "globe"],
    objets: [["un éventail ancien", 10], ["un collier d’ambre", 20], ["un médaillon", 20], ["un manuscrit enluminé", 30], ["une statuette de jade", 30], ["un masque en or", 40]], loot: 3 },
  { id: "casino", n: "Le casino", w: 4, h: 5, guards: 2, cams: 4, far: 5, best: 23,
    decor: ["roulette", "machine", "piano", "cocktail", "cartes", "lustre", "aquarium"],
    objets: [["des boutons de manchette", 10], ["la caisse du bar", 10], ["des jetons en nacre", 20], ["une montre à gousset", 20], ["une bague à rubis", 30], ["des dés en argent", 40]], loot: 4 },
  { id: "banque", n: "La banque", w: 5, h: 5, guards: 3, cams: 5, far: 6, best: 26,
    decor: ["plante", "horloge", "lampe", "balance", "cochon", "tableau", "canape"],
    objets: [["un stylo en or", 10], ["des timbres rares", 20], ["une broche", 20], ["des titres au porteur", 30], ["des pièces rares", 30], ["un lingot oublié", 40]], loot: 5 }
];
export const GRAVURES = 6, POIGNEES = 3;                       /* dessins : games/casse/casse.js */

export const rnd = n => Math.floor(Math.random() * n), pick = a => a[rnd(a.length)];
export function shuffle(a) { for (let k = a.length - 1; k > 0; k--) { const j = rnd(k + 1); [a[k], a[j]] = [a[j], a[k]]; } return a; }

/** Salle voisine dans la direction d, ou -1 au bord du bâtiment. */
export function side(b, c, d) {
  const x = c % b.w, y = Math.floor(c / b.w);
  return d === 0 ? (y ? c - b.w : -1) : d === 1 ? (x < b.w - 1 ? c + 1 : -1) : d === 2 ? (y < b.h - 1 ? c + b.w : -1) : x ? c - 1 : -1;
}
export const open = (b, c, d) => (b.doors[c] >> d & 1) === 1;
export function pierce(b, c, d) { b.doors[c] |= 1 << d; b.doors[side(b, c, d)] |= 1 << (d + 2) % 4; }
const near = (b, c) => [0, 1, 2, 3].filter(d => open(b, c, d)).map(d => side(b, c, d));

/** Nombre de portes à passer depuis la salle c, pour chaque salle. */
export function dist(b, c) {
  const out = Array(b.w * b.h).fill(-1), q = [c]; out[c] = 0;
  for (const x of q) for (const y of near(b, x)) if (out[y] < 0) { out[y] = out[x] + 1; q.push(y); }
  return out;
}
const toward = (b, from, to) => { if (from === to) return from; const d = dist(b, to); return near(b, from).find(x => d[x] === d[from] - 1); };

/** Prochaine position d'un garde. Il suit sa ronde, sauf s'il est retenu, s'il cherche quelqu'un (blind) ou s'il court vers le coffre (chase). */
export function ahead(b, gd) {
  if (gd.hold || gd.blind) return { at: gd.at, i: gd.i };
  if (gd.chase) return { at: toward(b, gd.at, b.safe), i: gd.i };
  if (gd.at !== gd.path[gd.i]) return { at: toward(b, gd.at, gd.path[gd.i]), i: gd.i };
  const i = (gd.i + 1) % gd.path.length;
  return { at: gd.path[i], i };
}
/** Une caméra est allumée deux pas, puis éteinte deux pas. */
export const camOn = (cam, step) => !cam.cut && (step + cam.ph) % 4 < 2;

/** Plus court trajet sans alarme ni coup de pouce, du départ au coffre puis à une sortie. Infinity s'il n'y en a pas. */
export function route(b, start, limit) {
  const gs = b.guards.map(x => ({ ...x })), pos = [gs.map(x => x.at)];
  for (let t = 1; t <= limit; t++) { gs.forEach(x => Object.assign(x, ahead(b, x))); pos.push(gs.map(x => x.at)); }
  const bad = (from, to, t) => pos[t].some((p, i) => p === to || (p === from && pos[t - 1][i] === to)) || b.cams.some(x => x.at === to && camOn(x, t));
  let now = new Set([start * 2]);                               /* salle × 2, plus 1 quand le coffre est ouvert */
  for (let t = 1; t <= limit; t++) {
    const next = new Set();
    for (const s of now) {
      const c = s >> 1, done = s & 1;
      if (done && (c === start || c === b.exit)) return t;
      for (const to of [c, ...near(b, c)]) if (!bad(c, to, t)) next.add(to * 2 + done);
      if (c === b.safe && !done && !bad(c, c, t)) next.add(c * 2 + 1);
    }
    now = next;
  }
  return Infinity;
}

function draw(k, duo) {
  const B = BATIMENTS[k], n = B.w * B.h, all = Array.from({ length: n }, (_, i) => i), b = { k, w: B.w, h: B.h, doors: Array(n).fill(0) };
  /* murs : toutes les salles se rejoignent, puis quelques portes de plus pour avoir le choix */
  const seen = new Set([rnd(n)]), stack = [...seen];
  while (stack.length) {
    const c = stack.at(-1), d = pick([0, 1, 2, 3].filter(x => side(b, c, x) >= 0 && !seen.has(side(b, c, x))));
    if (d === undefined) { stack.pop(); continue; }
    pierce(b, c, d); seen.add(side(b, c, d)); stack.push(side(b, c, d));
  }
  for (const c of all) for (const d of [1, 2]) if (side(b, c, d) >= 0 && !open(b, c, d) && Math.random() < .3) pierce(b, c, d);
  /* décor : chaque meuble revient plusieurs fois, mais deux salles ne sont jamais tout à fait pareilles */
  const deco = shuffle(all.map(i => i % B.decor.length));
  b.rooms = all.map(c => { const out = [0, 1, 2, 3].filter(d => side(b, c, d) < 0); return { d: deco[c], f: rnd(3), win: out.length && Math.random() < .55 ? pick(out) : -1 }; });
  if (new Set(b.rooms.map((r, c) => [r.d, r.f, r.win >= 0, b.doors[c]].join())).size < n) return null;

  b.safe = rnd(n); const ds = dist(b, b.safe), far = shuffle(all.filter(c => ds[c] >= B.far && ds[c] <= B.far + 3));
  b.starts = far.splice(0, duo ? 2 : 1); if (b.starts.length < (duo ? 2 : 1)) return null;
  const from = b.starts.map(s => dist(b, s));
  b.exit = pick(all.filter(c => c !== b.safe && ds[c] >= 2 && from.every(d => d[c] >= 3))) ?? -1; if (b.exit < 0) return null;
  const free = shuffle(all.filter(c => c !== b.safe && c !== b.exit && !b.starts.includes(c)));
  b.cams = free.slice(0, B.cams).map(at => ({ at, ph: rnd(4), cut: false }));
  const items = shuffle(B.objets.map((_, i) => i)).slice(0, B.loot), spots = shuffle(free.slice());
  b.loot = items.map((o, i) => ({ at: spots[i], o, taken: false }));

  b.guards = [];
  for (let i = 0; i < B.guards; i++) {
    const c = pick(all.filter(x => from.every(d => d[x] >= 3) && !b.guards.some(q => q.at === x))); if (c === undefined) return null;
    const p = [c], len = 4 + rnd(3);
    while (p.length < len) { const to = near(b, p.at(-1)), on = to.filter(x => !p.includes(x)); if (!on.length) break; p.push(pick(on)); }
    if (p.length < 3) return null;
    const loop = p.length > 3 && near(b, p.at(-1)).includes(c);
    b.guards.push({ at: c, path: loop ? p : [...p, ...p.slice(1, -1).reverse()], i: 0, chase: 0, hold: false, blind: 0 });
  }
  return b.starts.every(s => route(b, s, B.best) < Infinity) ? b : null;
}

/** Le coffre et le carnet du Perceur. À partir de la deuxième nuit, une ou deux remarques changent la lecture du code. */
function vault(b, night) {
  const key = p => [p.a, p.n, p.h].join(), any = o => ({ a: rnd(GRAVURES), n: 3 + rnd(3), h: rnd(POIGNEES), ...o }), pages = new Map();
  const v = any(), add = p => { if (!pages.has(key(p))) pages.set(key(p), { ...p, code: shuffle([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]).slice(0, p.n) }); };
  add(v); add({ ...v, h: (v.h + 1) % POIGNEES }); add({ ...v, n: 3 + (v.n - 2) % 3 });
  while (pages.size < 12) add(any());
  const red = Math.random() < .5, win = b.rooms[b.safe].win >= 0;
  b.notes = night === 0 ? [] : night === 1 ? [pick(["fenetre", "rouge"])] : ["fenetre", "rouge"];
  let code = pages.get(key(v)).code.slice();
  if (b.notes.includes("fenetre") && win) code.reverse();
  if (b.notes.includes("rouge") && red) code[code.length - 1] = (code.at(-1) + 1) % 10;
  b.vault = { ...v, red, code, open: false };
  b.pages = [...pages.values()].sort((x, y) => x.a - y.a || x.n - y.n || x.h - y.h);
}

export function batir(k, duo, night = k) { let b = null; while (!b) b = draw(k, duo); vault(b, night); return b; }
