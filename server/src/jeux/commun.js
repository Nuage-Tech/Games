/*
 * Outils communs aux jeux de salon où tout le monde joue en même temps (téléphone, baratin, intrus, nuit).
 * Places : g.n joueurs ; g.off[i] = 0 connecté, une heure s'il vient de disparaître, -1 s'il est absent ; g.gone[i] = parti pour de bon.
 * Un absent n'est plus attendu après GRACE, et reprend sa place dès qu'il revient. Si plus personne n'est connecté, tout s'arrête (g.paused).
 */
export const GRACE = 20_000;
export const rnd = n => Math.floor(Math.random() * n), pick = a => a[rnd(a.length)];
export function shuffle(a) { for (let k = a.length - 1; k > 0; k--) { const j = rnd(k + 1); [a[k], a[j]] = [a[j], a[k]]; } return a; }
export const fill = (g, v) => Array.from({ length: g.n }, () => typeof v === "function" ? v() : v);
export const seats = n => ({ n, off: Array(n).fill(0), gone: Array(n).fill(false), paused: 0, until: 0 });

/** Joueurs que la partie attend : connectés, ou disparus depuis moins de GRACE. */
export const here = g => g.off.flatMap((o, i) => o < 0 || g.gone[i] ? [] : [i]);
export const all = (g, done) => { const p = here(g); return p.length > 0 && p.every(i => done[i]); };
export const isSeat = (g, x) => Number.isInteger(x) && x >= 0 && x < g.n;

export function presence(g, i, on, now = Date.now()) {
  if (g.gone[i]) return;
  g.off[i] = on ? 0 : g.off[i] || now;
  const any = g.off.some((o, k) => !o && !g.gone[k]);
  if (!any) g.paused ||= now;
  else if (g.paused) {
    const d = now - g.paused; g.paused = 0;
    if (g.until) g.until += d;
    g.off = g.off.map(o => o > 0 ? o + d : o);
  }
}
/** Note les absents dont le délai est passé. Renvoie true s'il y en a. */
export function lapse(g, now) {
  let hit = false;
  g.off.forEach((o, i) => { if (o > 0 && !g.gone[i] && now >= o + GRACE) { g.off[i] = -1; hit = true; } });
  return hit;
}
/** Prochaine échéance : fin d'un délai d'absence, ou fin de l'étape (g.until). 0 s'il n'y en a pas. */
export function due(g) {
  if (g.paused || g.phase === "end") return 0;
  const t = g.off.flatMap((o, i) => o > 0 && !g.gone[i] ? [o + GRACE] : []);
  if (g.until) t.push(g.until);
  return t.length ? Math.min(...t) : 0;
}
/** Départ définitif. Renvoie le nombre de joueurs restants. */
export function quit(g, i, now) { presence(g, i, false, now); g.gone[i] = true; return g.gone.filter(x => !x).length; }

/** Pioche sans répétition : deck contient les numéros restants, et se remplit de nouveau une fois vide. */
export function draw(deck, size) { if (!deck.length) deck.push(...shuffle(Array.from({ length: size }, (_, k) => k))); return deck.pop(); }
export const keepDeck = d => Array.isArray(d) ? d : [];

export const flat = s => String(s).normalize("NFD").replace(/[^a-zA-Z0-9]/g, "").toLowerCase();
/** Texte tapé par un joueur : espaces simples, sans caractère invisible, longueur limitée. */
export const clean = (s, max) => typeof s === "string" ? s.replace(/[\p{C}\s]+/gu, " ").trim().slice(0, max).trim() : "";
