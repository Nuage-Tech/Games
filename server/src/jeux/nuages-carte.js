/*
 * La carte de La Guerre des toits (dans le code, nuage = toit, éclair = sardine) : cinq nuages par joueur, plus un au centre. Elle est la même vue de chaque capitale.
 * Pour le joueur p, les nuages portent les numéros 1 + 5p à 5 + 5p :
 *   +0 capitale (éclair, bord)   +1 deuxième base (éclair)   +2 nuage intérieur   +3 nuage du bord   +4 éclair libre
 * Le nuage 0 est au centre et porte un éclair. Les positions à l'écran sont dans games/nuages/carte.js.
 */
export const SITE = ["capitale", "base", "nuage", "bord", "libre"];
export const size = n => 5 * n + 1;
export const at = (p, k) => 1 + 5 * p + k;
export const isBolt = c => c === 0 || (c - 1) % 5 === 0 || (c - 1) % 5 === 1 || (c - 1) % 5 === 4;
export const isEdge = c => c > 0 && ((c - 1) % 5 === 0 || (c - 1) % 5 === 3);
export const isCapital = c => c > 0 && (c - 1) % 5 === 0;

/** Voisins de chaque nuage. */
export function neighbours(n) {
  const adj = Array.from({ length: size(n) }, () => new Set()), link = (a, b) => { adj[a].add(b); adj[b].add(a); };
  for (let p = 0; p < n; p++) {
    const q = (p + 1) % n, [cap, base, mid, edge, free] = [0, 1, 2, 3, 4].map(k => at(p, k)), next = k => at(q, k);
    link(cap, base); link(cap, mid); link(cap, edge); link(edge, next(0));
    link(edge, mid); link(edge, next(1)); link(base, mid); link(mid, next(1));
    link(mid, free); link(next(1), free); link(free, 0); link(free, next(4));
  }
  return adj.map(s => [...s].sort((a, b) => a - b));
}

/* Lieux de Paris, courts pour tenir sur la carte et faciles à distinguer à voix haute */
export const CENTRE = "Châtelet";
export const NOMS = ["Pigalle", "Bastille", "Opéra", "Nation", "Barbès", "Anvers", "Blanche", "Passy", "Auteuil", "Bercy", "Odéon", "Monceau", "Étoile", "Concorde", "Abbesses", "Jourdain",
  "Gambetta", "Alésia", "Pernety", "Vavin", "Raspail", "Denfert", "Tolbiac", "Jussieu", "Monge", "Bourse", "Cadet", "Ternes", "Wagram", "Clichy", "Jaurès", "Crimée", "Ourcq", "Picpus", "Louvre"];
