/* Monstres en ville : les pièces d'un monstre inventé. Même liste sur le serveur (qui vérifie) et sur les téléphones (qui assemblent, voir atelier.js).
   Une recette = { n: nom, cri, att: nom du souffle, p: une lettre par famille de pièces }. La place d'une pièce dans sa liste est son code : on ajoute à la fin, on ne déplace rien. */
(() => {
  const COULEURS = ["rouge", "orange", "jaune", "vert", "turquoise", "bleu", "violet", "rose", "marron", "blanc", "gris", "noir", "citron", "dore"];
  const PIECES = {
    corps: ["boule", "poire", "serpent", "gelee", "carapace", "robot", "dinosaure", "squelette"],
    couleur: COULEURS, couleur2: COULEURS, couleur3: COULEURS,
    motif: ["uni", "pois", "rayures", "ventre", "lave"],
    nbyeux: ["1", "2", "3", "4", "5", "6"],
    yeux: ["ronds", "pedoncules", "feroces", "endormis", "lumineux"],
    bouche: ["crocs", "bec", "tentacules", "trompe", "sourire", "defenses"],
    tete: ["rien", "cornes", "licorne", "antennes", "oreilles_lapin", "oreilles_chat", "oreilles_rondes", "crete", "bois_cerf", "flammes"],
    coiffe: ["rien", "haut_de_forme", "couronne", "chapeau_sorcier", "casque_viking", "toque", "bonnet", "noeud", "fleur", "aureole", "pirate", "cowboy"],
    visage: ["rien", "lunettes", "lunettes_soleil", "moustache", "nez_rouge", "cache_oeil", "barbe"],
    bras: ["poings", "pinces", "griffes", "tentacules", "ailes", "gants_boxe"],
    jambes: ["pattes", "griffues", "araignee", "tentacules", "sabots", "roues", "poule"],
    dos: ["rien", "epines", "nageoire", "ailes", "coquille", "champignons", "cristaux", "cape", "fleurs", "fusees"],
    queue: ["rien", "longue", "dard", "poisson", "pompon", "fourche"],
    souffle: ["feu", "glace", "foudre", "bulles", "gluant", "arc_en_ciel", "amour", "ombre"],
    voix: ["rugit", "couine", "glougloute", "meugle", "barrit", "caquete"]
  };
  const CLES = Object.keys(PIECES), LONG = { n: 16, cri: 16, att: 22 };

  /** Texte affiché sur les téléphones : lettres, chiffres et un peu de ponctuation, rien d'autre. */
  const propre = (s, max) => {
    if (typeof s !== "string") return "";
    s = s.normalize("NFC").replace(/[’`´]/g, "'").replace(/[^\p{Script=Latin}\d '!?.-]/gu, " ").replace(/\s+/g, " ").trim();
    if (s.length > max) { const c = s.slice(0, max + 1).lastIndexOf(" "); s = s.slice(0, c > max / 2 ? c : max).trim(); }
    return /\p{L}/u.test(s) ? s.replace(/'/g, "’") : "";
  };
  /** { corps: "boule", … } → une lettre par famille, ou null si une pièce manque ou n'existe pas. */
  function coder(o) { let p = ""; for (const k of CLES) { const i = PIECES[k].indexOf(String(o?.[k])); if (i < 0) return null; p += i.toString(36); } return p; }
  function lire(p) { const o = {}; CLES.forEach((k, i) => { o[k] = PIECES[k][parseInt(p[i], 36)]; }); return o; }
  /** Recette reçue de n'importe où → recette sûre, ou null. */
  function verifier(r) {
    if (!r || typeof r !== "object" || typeof r.p !== "string" || r.p.length !== CLES.length) return null;
    for (let i = 0; i < CLES.length; i++) if (!/[0-9a-z]/.test(r.p[i]) || !(parseInt(r.p[i], 36) < PIECES[CLES[i]].length)) return null;
    const n = propre(r.n, LONG.n), cri = propre(r.cri, LONG.cri), att = propre(r.att, LONG.att);
    return n && cri && att ? { n, cri, att, p: r.p } : null;
  }
  /** Deux monstres de la même couleur ne se distingueraient pas sur la ville : le second change. prise : couleur du premier. */
  function distinguer(r, prise) {
    const o = lire(r.p); if (o.couleur !== prise) return r;
    const c = [o.couleur2, o.couleur3].find(x => x !== prise) || COULEURS[(COULEURS.indexOf(prise) + 5) % COULEURS.length];
    if (o.couleur2 === c) o.couleur2 = prise; else if (o.couleur3 === c) o.couleur3 = prise; o.couleur = c; return { ...r, p: coder(o) };
  }
  globalThis.Pieces = { PIECES, CLES, LONG, propre, coder, lire, verifier, distinguer };
})();
