/* Abordage ! : la mer et la marche des navires. Même calcul sur le serveur (qui décide) et sur les téléphones (qui animent entre deux nouvelles).
   Repère : 400 sur 720, y vers le bas. h : cap en radians. r : barre réelle, w : barre demandée, de -1 (bâbord) à 1 (tribord). k, a : élan reçu et sa direction. */
(() => {
  const L = 400, H = 720, DT = .05, VITESSE = 25, VIRE = .72, BORD = 50, LONG = 42, LARGE = 15, CONTACT = 54;
  const tour = a => Math.atan2(Math.sin(a), Math.cos(a)), borne = (x, a, b) => Math.min(b, Math.max(a, x));
  /** Avance d'un pas de temps. Renvoie vrai si la coque touche un rocher. */
  function pas(s, rocs) {
    s.r += borne(s.w - s.r, -DT * 3, DT * 3);
    let vire = s.r;
    /* au bord de la carte, le courant ramène vers le large */
    const c = Math.cos(s.h), n = Math.sin(s.h);
    if ((s.x < BORD && c < .2) || (s.x > L - BORD && c > -.2) || (s.y < BORD && n < .2) || (s.y > H - BORD && n > -.2)) {
      const d = tour(Math.atan2(H / 2 - s.y, L / 2 - s.x) - s.h); if (Math.abs(d) > .3) vire = d > 0 ? 1.5 : -1.5;
    }
    s.h = tour(s.h + vire * VIRE * DT);
    s.x += (Math.cos(s.h) * VITESSE * s.v + Math.cos(s.a) * s.k) * DT; s.y += (Math.sin(s.h) * VITESSE * s.v + Math.sin(s.a) * s.k) * DT;
    s.k = s.k < 1 ? 0 : s.k * .94;
    let choc = false;
    for (const q of rocs) { const dx = s.x - q.x, dy = s.y - q.y, d = Math.hypot(dx, dy) || 1, m = q.r + 20; if (d < m) { s.x = q.x + dx / d * m; s.y = q.y + dy / d * m; choc = true; } }
    s.x = borne(s.x, 24, L - 24); s.y = borne(s.y, 24, H - 24);
    return choc;
  }
  /** Deux coques ne se traversent pas. Renvoie vrai si elles se touchent. */
  function duo(p, q) {
    const dx = q.x - p.x, dy = q.y - p.y, d = Math.hypot(dx, dy) || 1, m = (CONTACT - d) / 2;
    if (m <= 0) return false;
    p.x -= dx / d * m; p.y -= dy / d * m; q.x += dx / d * m; q.y += dy / d * m;
    return true;
  }
  /** Distance de tir selon la hausse e, de 0 à 1. */
  const portee = e => 60 + e * 260;
  /** Point visé par un canon. c : 0 bâbord (à gauche quand on regarde l'avant), 1 tribord. */
  function cible(s, c, e) { const a = s.h + (c ? 1 : -1) * Math.PI / 2, d = portee(e); return { x: s.x + Math.cos(a) * d, y: s.y + Math.sin(a) * d }; }
  /** Un point tombe-t-il sur la coque ? marge : largeur du boulet et des éclats. */
  function dedans(s, x, y, marge = 11) { const dx = x - s.x, dy = y - s.y, c = Math.cos(s.h), n = Math.sin(s.h); return ((dx * c + dy * n) / (LONG + marge)) ** 2 + ((dy * c - dx * n) / (LARGE + marge)) ** 2 <= 1; }
  /** Ce qu'on voit d'un sabord : distance de l'autre navire et écart avec l'axe du canon (positif vers l'avant), ou null s'il est hors de vue. */
  function vue(s, o, c) {
    const d = Math.hypot(o.x - s.x, o.y - s.y), a = tour(Math.atan2(o.y - s.y, o.x - s.x) - s.h - (c ? 1 : -1) * Math.PI / 2);
    return Math.abs(a) < .75 ? { d, a: c ? -a : a } : null;
  }
  globalThis.Mer = { L, H, DT, LONG, LARGE, CONTACT, pas, duo, portee, cible, dedans, vue, tour };
})();
