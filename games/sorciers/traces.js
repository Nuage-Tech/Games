/* Les Sorciers rivaux : symboles à dessiner d'un seul trait, et reconnaissance du tracé. Sans page : utilisé aussi par les tests du serveur. */
(function (w) {
  'use strict';
  const arc = (cx, cy, r, a, b, n) => Array.from({ length: n + 1 }, (_, i) => { const t = (a + (b - a) * i / n) * Math.PI / 180; return [cx + r * Math.cos(t), cy + r * Math.sin(t)]; });
  const coil = (turns, way) => Array.from({ length: 46 }, (_, i) => { const t = i / 45, a = way * (t * Math.PI * 2 * turns - 1); return [50 + 46 * t * Math.cos(a), 50 + 46 * t * Math.sin(a)]; }), spiral = coil(2.2, 1);
  const star = [0, 2, 4, 1, 3, 0].map(k => { const a = (-90 + 72 * k) * Math.PI / 180; return [50 + 48 * Math.cos(a), 52 + 48 * Math.sin(a)]; });
  const heart = Array.from({ length: 41 }, (_, i) => { const t = i / 40 * Math.PI * 2, x = 16 * Math.sin(t) ** 3, y = 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t); return [50 + x * 2.8, 46 - y * 2.8]; });
  const loop = [[4, 92], [30, 74], [58, 48], [72, 26], [66, 8], [50, 2], [34, 8], [28, 26], [42, 48], [70, 74], [96, 92]];
  /* sorts, dans l'ordre de SPELLS (server/src/jeux/sorciers.js) */
  const SORTS = [
    [[50, 6], [96, 90], [4, 90], [50, 6]],
    [[8, 12], [92, 12], [8, 88], [92, 88]],
    spiral,
    [[8, 6], [92, 6], [8, 94], [92, 94], [8, 6]],
    [...arc(18, 72, 16, 180, 360, 8), ...arc(50, 72, 16, 180, 360, 8), ...arc(82, 72, 16, 180, 360, 8)],
    heart
  ];
  /* signes de bouclier : cinq formes qu'on ne confond pas */
  const SIGNES = [arc(50, 50, 46, -90, 270, 32), [[6, 8], [50, 92], [94, 8]], star, [[66, 2], [22, 54], [78, 46], [34, 98]], loop];

  const N = 48, dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  const length = p => p.reduce((s, q, i) => i ? s + dist(q, p[i - 1]) : 0, 0);
  function resample(p) {
    const step = length(p) / (N - 1), out = [p[0]]; let d = 0, last = p[0];
    for (let i = 1; i < p.length; i++) {
      let l = dist(last, p[i]);
      while (l && d + l >= step && out.length < N) { const k = (step - d) / l; last = [last[0] + k * (p[i][0] - last[0]), last[1] + k * (p[i][1] - last[1])]; out.push(last); l = dist(last, p[i]); d = 0; }
      d += l; last = p[i];
    }
    while (out.length < N) out.push(p[p.length - 1]);
    return out;
  }
  /** Centre et ramène à la même taille ; une forme un peu trop large ou trop haute est en partie corrigée. */
  function norm(p, turn) {
    if (turn) { const c = Math.cos(turn), s = Math.sin(turn); p = p.map(q => [q[0] * c - q[1] * s, q[0] * s + q[1] * c]); }
    const xs = p.map(q => q[0]), ys = p.map(q => q[1]), x0 = Math.min(...xs), y0 = Math.min(...ys), wd = Math.max(...xs) - x0, h = Math.max(...ys) - y0, m = Math.max(wd, h) || 1;
    const sx = Math.sqrt(m * Math.max(wd, m * .3)), sy = Math.sqrt(m * Math.max(h, m * .3)), cx = xs.reduce((a, b) => a + b) / N, cy = ys.reduce((a, b) => a + b) / N;
    return p.map(q => [(q[0] - cx) / sx, (q[1] - cy) / sy]);
  }
  const ready = l => l.map(p => ({ p: norm(resample(p)), closed: dist(p[0], p[p.length - 1]) < 4 }));
  /* une spirale se dessine dans les deux sens, avec plus ou moins de tours */
  const COILS = ready([1.5, 1.8, 2.2, 2.6, 3].flatMap(n => [coil(n, 1), coil(n, -1)]));
  const T = { sorts: ready(SORTS), signes: ready(SIGNES) };
  /** Écart moyen entre deux tracés, dans les deux sens, et de n'importe quel départ pour une forme fermée. */
  function gap(a, t, best) {
    for (const p of [a, a.slice().reverse()]) for (let o = 0; o < (t.closed ? N : 1); o += 2) {
      let s = 0; for (let i = 0; i < N && s < best * N; i++) s += dist(p[(i + o) % N], t.p[i]);
      best = Math.min(best, s / N);
    }
    return best;
  }
  /** Écarts du tracé avec chaque modèle de la liste (0 = identique). null si le tracé est trop court. */
  function compare(pts, list) {
    if (pts.length < 5 || length(pts) < 60) return null;
    const r = resample(pts), turns = [-.24, -.12, 0, .12, .24].map(a => norm(r, a));
    return T[list].map((t, i) => (list === 'sorts' && i === 2 ? COILS : [t]).reduce((m, x) => turns.reduce((b, a) => gap(a, x, b), m), 9));
  }
  const NET = [.125, .085], MOYEN = [.23, .16];
  /** Qualité du tracé d'un sort : 2 net, 1 moyen, 0 à refaire. */
  function quality(pts, s, level) {
    const c = compare(pts, 'sorts'); if (!c) return 0;
    const d = c[s], other = Math.min(...c.filter((_, i) => i !== s));
    return d > MOYEN[level] || other < d * .75 ? 0 : d <= NET[level] && d < other ? 2 : 1;
  }
  /** Signe dessiné : son numéro, ou -1 s'il est illisible. */
  function sign(pts) { const c = compare(pts, 'signes'); if (!c) return -1; const d = Math.min(...c); return d < .2 ? c.indexOf(d) : -1; }
  const path = p => 'M' + p.map(q => q.map(v => v.toFixed(1)).join(' ')).join('L');
  w.Traces = { SORTS, SIGNES, quality, sign, path, compare };
})(typeof window === 'undefined' ? globalThis : window);
