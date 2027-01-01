/*
 * Bruitatouille : ressemblance entre un son et son imitation. Calcul sur l'appareil, sans réseau ni dépendance.
 *   BruitNote.analyse(échantillons, fréquence)  → tracé du son (force, mélodie, brillance), ou null si rien n'est audible
 *   BruitNote.compare(modèle, prise, {muet})    → { total, rythme, melodie, grain } entre 0 et 1 ; muet : la mélodie ne compte pas
 *   BruitNote.points(total)                     → 0 à 5
 * La hauteur est comparée en mouvement (demi-tons autour de la médiane) : voix grave et voix aiguë sont jugées pareil.
 * Les réglages viennent d'imitations simulées (server/test/bruitatouille.sim.mjs), pas encore de vraies voix.
 */
(function (w) {
  'use strict';
  const SR = 16000, HOP = 320, WIN = 640, N = 64, CREUX = 32;      /* tracé de 64 points ; sous -32 dB du maximum : silence */
  const clamp = function (v) { return Math.max(0, Math.min(1, v)); };
  const median = function (a) { const s = a.slice().sort(function (x, y) { return x - y; }); return s.length ? s[s.length >> 1] : 0; };

  /* Moyenne glissante avant décimation : suffisant pour comparer des contours */
  function resample(x, sr) {
    if (sr === SR) return x;
    const k = sr / SR, out = new Float32Array(Math.floor(x.length / k));
    for (let i = 0; i < out.length; i++) {
      const a = Math.floor(i * k), b = Math.max(a + 1, Math.floor((i + 1) * k)); let s = 0;
      for (let j = a; j < b; j++) s += x[j];
      out[i] = s / (b - a);
    }
    return out;
  }
  /* Hauteur d'une fenêtre (méthode YIN), 65 à 3000 Hz. Rend [Hz, confiance] */
  const D = new Float32Array(250);
  function pitch(x, at) {
    const max = 246, len = WIN - 0; let sum = 0;
    D[0] = 1;
    for (let l = 1; l <= max; l++) {
      let d = 0;
      for (let i = 0; i < len - max + 160; i += 2) { const v = x[at + i] - x[at + i + l]; d += v * v; }
      sum += d; D[l] = sum ? d * l / sum : 1;
    }
    let best = 0;
    for (let l = 5; l < max; l++) if (D[l] < .18 && D[l] <= D[l + 1]) { best = l; break; }
    if (!best) { let m = 1; for (let l = 5; l < max; l++) if (D[l] < m) { m = D[l]; best = l; } }
    if (!best || best >= max) return [0, 0];
    const a = D[best - 1], b = D[best], c = D[best + 1], den = a - 2 * b + c, p = den > 1e-9 ? best + .5 * (a - c) / den : best;
    return [SR / p, 1 - D[best]];
  }

  function analyse(samples, sr) {
    const x = resample(samples, sr), n = Math.floor((x.length - WIN - 250) / HOP);
    if (n < 6) return null;
    const db = [], br = [];
    for (let f = 0; f < n; f++) {
      let e = 0, z = 0, m = 0;
      for (let i = 0; i < WIN; i++) m += x[f * HOP + i];
      m /= WIN;
      for (let i = 1; i < WIN; i++) { const v = x[f * HOP + i] - m, d = x[f * HOP + i] - x[f * HOP + i - 1]; e += v * v; z += d * d; }
      db.push(10 * Math.log10(e / WIN + 1e-10)); br.push(Math.log2(Math.sqrt(z / (e + 1e-9)) + .02));
    }
    const top = Math.max.apply(null, db), floor = db.slice().sort(function (a, b) { return a - b; })[Math.floor(n * .08)];
    if (top < -46) return null;                                     /* micro muet, ou voix inaudible */
    /* un son continu n'a pas de silence : le bruit de fond n'est retiré que s'il est nettement plus faible */
    const bas = Math.max(top - CREUX, top - floor > 14 ? floor + 7 : -99);
    let a = 0, b = n - 1;
    while (a < b && !(db[a] > bas && db[a + 1] > bas)) a++;
    while (b > a && !(db[b] > bas && db[b - 1] > bas)) b--;
    if (b - a < 4) return null;
    const F = [], H = [], V = [], B = [], den = top - bas;
    for (let f = a; f <= b; f++) {
      const q = clamp((db[f] - bas) / den), p = q > .25 ? pitch(x, f * HOP) : [0, 0], ok = p[1] > .68 && p[0] > 65 && p[0] < 3200;
      F.push(q); V.push(ok ? 1 : 0); H.push(ok ? 12 * Math.log2(p[0] / 220) : null); B.push(br[f]);
    }
    /* sauts d'octave isolés : ramenés près de leurs voisins */
    for (let i = 0; i < H.length; i++) if (H[i] !== null) {
      const near = H.slice(Math.max(0, i - 4), i + 5).filter(function (v) { return v !== null; }), m = median(near);
      while (H[i] - m > 9 && near.length > 3) H[i] -= 12;
      while (m - H[i] > 9 && near.length > 3) H[i] += 12;
    }
    /* même nombre de points pour tous les sons */
    const L = F.length, f = [], h = [], v = [], g = [];
    for (let i = 0; i < N; i++) {
      const s = i * (L - 1) / (N - 1), j = Math.floor(s), k = Math.min(L - 1, j + 1), t = s - j, near = Math.round(s);
      f.push(F[j] * (1 - t) + F[k] * t); g.push(B[j] * (1 - t) + B[k] * t); v.push(V[near]); h.push(H[near]);
    }
    return { force: f, hauteur: h, voix: v, grain: g, duree: L * HOP / SR, debut: a * HOP / SR };
  }

  function compare(A, P, o) {
    if (!A || !P) return { total: 0, rythme: 0, melodie: 0, grain: 0 };
    const muet = o && o.muet, hs = function (T) { return T.hauteur.filter(function (v, i) { return v !== null && T.force[i] > .3; }); };
    const ma = median(hs(A)), mp = median(hs(P)), ga = median(A.grain), gp = median(P.grain);
    const voiced = A.voix.reduce(function (s, v, i) { return s + v * A.force[i]; }, 0) / A.force.reduce(function (s, v) { return s + v; }, 0);
    /* alignement souple, pour pardonner un départ ou un rythme un peu décalé (au plus 12 % du son) */
    const W = 8, INF = 1e9, C = [], R = [];
    const cost = function (i, j) {
      let c = Math.abs(A.force[i] - P.force[j]);
      if (!muet && A.hauteur[i] !== null && P.hauteur[j] !== null) c += .5 * Math.min(1, Math.abs(A.hauteur[i] - ma - P.hauteur[j] + mp) / 6);
      else if (!muet && A.voix[i] !== P.voix[j]) c += .25;
      return c;
    };
    for (let i = 0; i < N; i++) { C.push(new Float64Array(N).fill(INF)); R.push(new Int8Array(N)); }
    for (let i = 0; i < N; i++) for (let j = Math.max(0, i - W); j <= Math.min(N - 1, i + W); j++) {
      const c = cost(i, j);
      if (!i && !j) { C[i][j] = c; continue; }
      const d = i && j ? C[i - 1][j - 1] : INF, u = i ? C[i - 1][j] + .12 : INF, l = j ? C[i][j - 1] + .12 : INF, m = Math.min(d, u, l);
      C[i][j] = m + c; R[i][j] = m === d ? 0 : m === u ? 1 : 2;
    }
    const path = []; let i = N - 1, j = N - 1;
    for (;;) { path.push([i, j]); if (!i && !j) break; const r = R[i][j]; if (r !== 2) i--; if (r !== 1) j--; }
    /* rythme : mêmes moments forts et faibles, durée proche */
    let diff = 0, ea = 0, ep = 0;
    path.forEach(function (q) { diff += Math.abs(A.force[q[0]] - P.force[q[1]]); ea += A.force[q[0]]; ep += P.force[q[1]]; });
    ea /= path.length; ep /= path.length; let sab = 0, saa = 0, sbb = 0;
    path.forEach(function (q) { const u = A.force[q[0]] - ea, v = P.force[q[1]] - ep; sab += u * v; saa += u * u; sbb += v * v; });
    const relief = clamp(Math.sqrt(saa / path.length) / .22), corr = saa && sbb ? sab / Math.sqrt(saa * sbb) : 0;
    const proche = clamp(1 - diff / path.length / .3), temps = clamp(1.25 - Math.abs(Math.log2(P.duree / A.duree)) * 1.1);
    const rythme = (relief * clamp(corr) * .7 + (1 - relief * .7) * proche) * temps;
    /* mélodie : même mouvement, à une transposition près */
    const both = path.filter(function (q) { return A.hauteur[q[0]] !== null && P.hauteur[q[1]] !== null; });
    const shift = median(both.map(function (q) { return A.hauteur[q[0]] - P.hauteur[q[1]]; }));
    let err = 0, pas = 0, va = 0;
    both.forEach(function (q) { const e = Math.abs(A.hauteur[q[0]] - P.hauteur[q[1]] - shift); err += Math.min(e, 8); });
    path.forEach(function (q) { va += A.voix[q[0]]; pas += A.voix[q[0]] !== P.voix[q[1]] ? 1 : 0; });
    const ha = both.map(function (q) { return A.hauteur[q[0]]; }), hp = both.map(function (q) { return P.hauteur[q[1]]; });
    const mean = function (a) { return a.reduce(function (s, v) { return s + v; }, 0) / (a.length || 1); }, xa = mean(ha), xp = mean(hp);
    let pab = 0, paa = 0, pbb = 0;
    ha.forEach(function (v, k) { pab += (v - xa) * (hp[k] - xp); paa += (v - xa) * (v - xa); pbb += (hp[k] - xp) * (hp[k] - xp); });
    const bouge = clamp(Math.sqrt(paa / (ha.length || 1)) / 2.5), suit = clamp(pab / Math.sqrt(paa * pbb + 1e-9));
    const couvre = clamp(both.length / Math.max(1, va) * 1.3);
    const melodie = both.length < 6 ? 0 : couvre * (bouge * suit * .6 + (1 - bouge * .6) * clamp(1 - err / both.length / 3.5));
    /* grain : souffle ou voix, sourd ou brillant, au même moment */
    let gg = 0; path.forEach(function (q) { gg += Math.abs(A.grain[q[0]] - ga - P.grain[q[1]] + gp); });
    const grain = clamp(1 - gg / path.length / 1.1) * (muet ? 1 : clamp(1.15 - pas / path.length));
    const wm = muet ? 0 : voiced > .25 ? .2 + .35 * clamp(voiced) : 0, wg = .15;
    return { total: clamp(rythme * (1 - wm - wg) + melodie * wm + grain * wg), rythme: rythme, melodie: wm ? melodie : null, grain: grain };
  }
  const PALIERS = [.30, .42, .53, .64, .75];
  w.BruitNote = { analyse: analyse, compare: compare, points: function (t) { return PALIERS.filter(function (p) { return t >= p; }).length; }, PALIERS: PALIERS };
})(globalThis);
