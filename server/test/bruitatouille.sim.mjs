/*
 * Réglage de la note de Bruitatouille : des « voix » simulées imitent chaque son, plus ou moins bien.
 * Demande ffmpeg. Usage : node test/bruitatouille.sim.mjs (dans server/)
 * Une voix simulée est un timbre de voyelle qui suit la mélodie et la force du modèle, avec des erreurs ; elle ne remplace pas de vrais essais.
 */
import { execFileSync } from "node:child_process";
import { readdirSync } from "node:fs";
import "../../games/bruitatouille/note.js";
const { analyse, compare, points } = globalThis.BruitNote, DIR = process.env.BRUITS || new URL("../../assets/bruits/", import.meta.url).pathname, SR = 16000;
let seed = 11; const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648, gauss = () => Math.sqrt(-2 * Math.log(rnd() + 1e-12)) * Math.cos(6.2832 * rnd());
const files = readdirSync(DIR).filter(f => f.endsWith(".mp3")).sort();
const son = f => { const b = execFileSync("ffmpeg", ["-v", "error", "-i", DIR + f, "-ac", "1", "-ar", "" + SR, "-f", "f32le", "-"], { maxBuffer: 1 << 26 }); return new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)); };
/* err : 0 = imitation fidèle, 1 = très approximative */
function voix(A, err) {
  const base = -5 + rnd() * 14, D = A.duree * (1 + gauss() * .18 * err), n = Math.floor(D * SR), out = new Float32Array(n + SR * .9), lag = Math.floor(SR * .3);
  const hs = A.hauteur.filter(h => h !== null).sort((a, b) => a - b), med = hs[hs.length >> 1] || 0, gain = 1 - .5 * err * rnd();
  const w1 = gauss() * .07 * err, w2 = gauss() * .05 * err, drift = Array.from({ length: 9 }, () => gauss() * 3 * err), fe = Array.from({ length: 12 }, () => gauss() * .28 * err);
  const lin = (a, t) => { const s = t * (a.length - 1), j = Math.min(a.length - 2, s | 0); return a[j] + (a[j + 1] - a[j]) * (s - j); };
  let ph = 0, b1 = 0, b2 = 0, c2 = 0, last = 0;
  for (let i = 0; i < n; i++) {
    const t0 = i / n, t = Math.max(0, Math.min(1, t0 + w1 * Math.sin(Math.PI * t0) + w2 * Math.sin(2 * Math.PI * t0))), k = Math.min(63, Math.round(t * 63)), h = A.hauteur[k];
    if (h !== null) last = h - med;
    const f0 = 220 * 2 ** ((base + Math.max(-16, Math.min(16, last * gain)) + lin(drift, t) + .15 * Math.sin(i / SR * 35)) / 12); ph += f0 / SR;
    const src = A.voix[k] ? ((ph % 1) * 2 - 1) * .8 + gauss() * .05 : gauss() * .5;
    const y = src * .1 + 2 * .97 * .98 * b1 - .97 * .97 * b2; b2 = b1; b1 = y;   /* résonance grave, vers 500 Hz */
    c2 = c2 * .6 + src * .4;
    const q = Math.max(0, Math.min(1, lin(A.force, t) + lin(fe, t))), amp = q < .03 ? 0 : 10 ** ((q - 1) * 32 / 20);
    out[lag + i] = (Math.max(-3, Math.min(3, y)) * .12 + c2) * amp * .35;
  }
  for (let i = 0; i < out.length; i++) out[i] += gauss() * .0025;
  return out;
}
const S = files.map(f => ({ f, A: analyse(son(f), SR) })), nul = S.filter(s => !s.A); if (nul.length) console.log("Sons sans tracé :", nul.map(s => s.f));
const ok = S.filter(s => s.A), moy = a => a.reduce((x, y) => x + y, 0) / a.length, tiers = a => { const s = a.slice().sort((x, y) => x - y); return [.1, .5, .9].map(q => s[Math.floor(q * (s.length - 1))].toFixed(2)).join(" / "); };
console.log(ok.length, "sons ; 10 % / médiane / 90 %, puis points moyens");
const T = {};
for (const [nom, e] of [["fidèle", .1], ["correcte", .4], ["approximative", .8]]) {
  T[nom] = ok.flatMap(s => [0, 1, 2].map(() => ({ f: s.f, r: compare(s.A, analyse(voix(s.A, e), SR)) })));
  const t = T[nom].map(x => x.r.total); console.log(nom.padEnd(15), tiers(t), moy(t.map(points)).toFixed(2), "rythme", moy(T[nom].map(x => x.r.rythme)).toFixed(2), "mélodie", moy(T[nom].map(x => x.r.melodie).filter(x => x !== null)).toFixed(2), "grain", moy(T[nom].map(x => x.r.grain)).toFixed(2));
}
const autre = ok.flatMap((s, i) => [0, 1, 2].map(() => compare(s.A, analyse(voix(ok[(i + 1 + Math.floor(rnd() * (ok.length - 1))) % ok.length].A, .2), SR)).total));
console.log("autre son".padEnd(15), tiers(autre), moy(autre.map(points)).toFixed(2));
const plat = ok.map(s => { const x = new Float32Array(SR * (s.A.duree + .8)); let p = 0; for (let i = SR * .3; i < x.length - SR * .4; i++) { p += 180 / SR; x[i | 0] = ((p % 1) - .5) * .3; } return compare(s.A, analyse(x, SR)).total; });
console.log("« aaah » plat".padEnd(15), tiers(plat), moy(plat.map(points)).toFixed(2));
let win = 0, tot = 0; for (const g of T.correcte) for (const a of autre.slice(0, 60)) { tot++; win += g.r.total > a; } console.log("une imitation correcte bat un autre son dans", Math.round(win / tot * 100), "% des cas");
let m2 = 0; T.fidèle.forEach((g, i) => m2 += g.r.total > T.approximative[i].r.total); console.log("la fidèle bat l’approximative dans", Math.round(m2 / T.fidèle.length * 100), "% des cas");
if (process.argv[2]) for (const s of ok) console.log(s.f, "durée", s.A.duree.toFixed(2), "voix", moy(s.A.voix).toFixed(2), "fidèle", moy(T.fidèle.filter(x => x.f === s.f).map(x => x.r.total)).toFixed(2));
