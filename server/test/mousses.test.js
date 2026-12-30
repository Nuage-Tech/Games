import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as jeu from "../src/jeux/mousses.js";

const T = 1e6, H = jeu.HOME, FOOD = jeu.LEVELS[1].food, sum = a => a.reduce((x, y) => x + y, 0);
const all = (g, m, now = T) => { const { phase, day } = g; for (let i = 0; i < g.n && g.phase === phase && g.day === day; i++) jeu.act(g, i, { p: phase, d: day, ...m }, now); };
const play = (g, i, m, now = T) => jeu.act(g, i, { p: "day", d: g.day, k: g.ships[i].k, ...m }, now);
/* premier jour, sans Mousse ni comète, orbites alignées dans l'ordre */
function day(n = 3, jobs = []) {
  const g = jeu.start(n, jeu.options(), T); for (let i = 0; i < n; i++) g.jobs[i] = jobs[i] || jeu.JOBS.filter(j => !jobs.includes(j))[i];
  all(g, { t: "ready" }); assert.equal(g.phase, "day"); g.turn = [0, 0, 0]; g.comets = []; g.planets.forEach(p => { p.m = [0, 0, 0]; }); return g;
}
const night = g => { all(g, { t: "ready" }); return g; };

test("réglages : seules les valeurs prévues passent", () => {
  assert.deepEqual(jeu.options(), { level: 1, time: 240 }); assert.deepEqual(jeu.options({ level: 7, time: 1 }), { level: 1, time: 240 }); assert.deepEqual(jeu.options({ level: 0, time: 420 }), { level: 0, time: 420 });
});
test("carte : le voisinage est réciproque et tout est relié, quelle que soit la rotation", () => {
  const g = day();
  for (let t = 0; t < 64; t++) { g.turn = [t % 4, (t >> 2) % 4, t >> 4]; for (let p = 0; p <= H; p++) for (const x of jeu.near(g, p)) assert.ok(jeu.near(g, x).includes(p)); assert.ok(jeu.dist(g, H).every(d => d >= 0 && d <= 3)); }
});
test("départ : dix-huit Mousses, neuf planètes, un métier unique par joueur", () => {
  for (let x = 0; x < 50; x++) { const g = jeu.start(5, jeu.options(), T); assert.equal(sum(g.planets.map(p => sum(p.m))), 18); assert.equal(g.planets.filter(p => sum(p.m)).length, 9); jeu.tick(g, T + 150000); assert.equal(g.phase, "day"); assert.equal(new Set(g.jobs).size, 5); }
  const g = jeu.start(2, jeu.options(), T), m = { t: "job", j: "pilote", p: "brief", d: 0 };
  assert.ok(!jeu.act(g, 0, { t: "ready", p: "brief", d: 0 }, T)); assert.ok(jeu.act(g, 0, m, T)); assert.ok(!jeu.act(g, 1, m, T));
});
test("voler, attraper, ramener : énergie, soute et double appui", () => {
  const g = day(3, ["cuisinier"]), s = g.ships[0]; g.planets[4].m = [3, 0, 2];
  const e = s.e; assert.ok(play(g, 0, { t: "go", to: 4 })); assert.equal(s.e, e - 2); assert.ok(!play(g, 0, { t: "go", to: 4, k: s.k - 1 }));
  assert.ok(play(g, 0, { t: "grab", s: 0 })); assert.deepEqual(s.hold, [2, 0, 0]); assert.ok(play(g, 0, { t: "grab", s: 2 })); assert.deepEqual(s.hold, [2, 0, 1]);
  s.e = 5; assert.ok(!play(g, 0, { t: "grab", s: 0 }), "soute pleine"); assert.ok(play(g, 0, { t: "go", to: H })); assert.deepEqual(s.hold, [0, 0, 0]); assert.deepEqual(g.home, [2, 0, 1]); assert.equal(g.st[0].home, 3);
  s.e = 0; assert.ok(!play(g, 0, { t: "go", to: 0 }));
});
test("cadeau toutes les cinq Mousses, et chacun fonctionne", () => {
  const g = day(3, ["demenageur", "cuisinier"]), s = g.ships[0]; s.at = 0; s.hold = [2, 2, 1]; play(g, 0, { t: "go", to: H }); assert.equal(s.gifts.length, 1);
  s.gifts = jeu.GIFTS.slice(); g.planets[3].m = [2, 2, 2]; g.planets[3].food = 2; const e = s.e;
  assert.ok(play(g, 0, { t: "gift", g: "cafe" })); assert.equal(s.e, e + 3); assert.ok(play(g, 0, { t: "gift", g: "gateau", to: 3 })); assert.equal(g.planets[3].food, 10);
  assert.ok(play(g, 0, { t: "gift", g: "bulle", to: 3 })); assert.ok(g.planets[3].calm); assert.ok(play(g, 0, { t: "gift", g: "ver", to: 3 })); assert.equal(s.at, 3);
  assert.ok(play(g, 0, { t: "gift", g: "filet" })); assert.equal(sum(s.hold), 6); assert.equal(s.gifts.length, 0); assert.ok(!play(g, 0, { t: "gift", g: "cafe" }));
});
test("métiers : chaque geste, refusé aux autres", () => {
  const g = day(5, ["berceur", "astronome", "flutiste", "facteur", "pilote"]); g.ships.forEach(s => { s.at = 0; }); g.planets[0].m = [1, 0, 0]; g.planets[1].m = [0, 4, 0]; g.ships[3].hold = [2, 1, 0];
  for (const m of [{ t: "sing" }, { t: "spin", o: 1, v: 1 }, { t: "pipe", from: 1, s: 1 }, { t: "mail" }]) assert.ok(!play(g, 4, m));
  assert.ok(play(g, 0, { t: "sing" })); assert.ok(g.planets[0].calm); assert.ok(play(g, 2, { t: "pipe", from: 1, s: 1 })); assert.equal(g.planets[0].m[1], 4); assert.equal(g.planets[1].m[1], 0); assert.ok(!play(g, 2, { t: "pipe", from: 6, s: 1 }));
  assert.ok(play(g, 3, { t: "mail" })); assert.equal(sum(g.home), 2); assert.equal(sum(g.ships[3].hold), 1); assert.ok(play(g, 1, { t: "spin", o: 1, v: 3 })); assert.equal(g.turn[1], 3);
  const e = g.ships[4].e; assert.ok(play(g, 4, { t: "go", to: 2 })); assert.equal(g.ships[4].e, e, "deux sauts gratuits");
});
test("donner sa soute : au même endroit seulement, sans énergie", () => {
  const g = day(2, ["cuisinier", "berceur"]), [a, b] = g.ships; a.at = 5; b.at = 6; a.hold = [2, 1, 0]; b.hold = [0, 0, 1]; a.e = 0;
  assert.ok(!play(g, 0, { t: "give", to: 1 })); b.at = 5; assert.ok(play(g, 0, { t: "give", to: 1 })); assert.deepEqual([a.hold, b.hold], [[0, 1, 0], [2, 0, 1]]); assert.ok(!play(g, 0, { t: "give", to: 1 }));
});
test("la nuit : repas, petits, puis rotation", () => {
  const g = day(); g.planets[4].m = [2, 0, 1]; g.planets[5].m = [0, 5, 0]; g.planets[8].m = [0, 0, 3]; g.planets[8].calm = true; g.planets[9].m = [1, 1, 1]; night(g); assert.equal(g.phase, "night");
  assert.equal(g.planets[4].food, FOOD - 5); assert.deepEqual(g.planets[4].m, [3, 0, 1]); assert.equal(g.planets[5].food, FOOD - 5); assert.deepEqual(g.planets[5].m, [0, 5, 0]); assert.deepEqual(g.planets[6].m, [0, 2, 0], "les petits des Bondissantes naissent à côté");
  assert.deepEqual([g.planets[8].food, g.planets[8].m[2]], [FOOD, 3], "endormie"); assert.deepEqual(g.planets[9].m, [1, 1, 1], "seules, elles ne font pas de petit"); assert.deepEqual(g.turn, [1, 0, 3]);
  all(g, { t: "ready" }); assert.equal(g.day, 2); assert.ok(g.planets.every(p => !p.calm));
});
test("planète dévorée : ses Mousses filent chez les voisines, aucune ne se perd", () => {
  const g = day(); g.planets[5].food = 2; g.planets[5].m = [1, 1, 1]; night(g); assert.equal(g.planets[5].food, 0); assert.equal(sum(g.planets[5].m), 0); assert.equal(sum(g.planets.map(p => sum(p.m))), 3); assert.ok(g.film.some(x => x.k === "fuite" && x.p[0] === 5));
});
test("comètes : chacune n'est vue que par un joueur", () => {
  for (let x = 0; x < 40; x++) { const g = jeu.start(4, jeu.options(), T); jeu.tick(g, T + 150000); const v = [0, 1, 2, 3].map(i => jeu.view(g, i, T)); assert.equal(sum(v.map(y => y.sig.length)), g.comets.length); v.forEach((y, i) => { assert.ok(y.sig.every(c => g.comets.some(d => d.to === i && d.p === c.p))); assert.ok(!("comets" in y) && !("moods" in y)); }); }
});
test("famille au complet : les dernières rentrent, et trois familles font gagner", () => {
  const g = day(2, ["cuisinier", "berceur"]), q = jeu.rule(g).quota, s = g.ships[0]; g.home = [q - 1, q, q - 1]; g.planets[7].m = [3, 0, 2]; s.at = 0; s.hold = [1, 0, 0]; play(g, 0, { t: "go", to: H }); assert.deepEqual(g.planets[7].m, [0, 0, 2]); assert.equal(g.phase, "day");
  s.at = 0; s.e = 3; s.hold = [0, 0, 1]; play(g, 0, { t: "go", to: H }); assert.equal(g.result, "gagne"); assert.equal(g.phase, "end");
});
test("défaites : trop de planètes dévorées, ou dernier jour passé", () => {
  const g = day(), R = jeu.rule(g); for (let i = 0; i < R.lost; i++) { g.planets[i].food = 1; g.planets[i].m = [1, 0, 0]; } night(g); assert.equal(g.result, "croque");
  const h = day(); h.day = R.days; night(h); assert.equal(h.result, "ferme");
});
test("temps, absents et départs", () => {
  const g = day(3); jeu.act(g, 0, { t: "ready", p: "day", d: 1 }, T); assert.ok(!play(g, 0, { t: "feed" }), "journée finie"); jeu.act(g, 0, { t: "ready", v: false, p: "day", d: 1 }, T); assert.ok(!g.ready[0]);
  jeu.act(g, 0, { t: "ready", p: "day", d: 1 }, T); jeu.act(g, 1, { t: "ready", p: "day", d: 1 }, T); jeu.presence(g, 2, false, T); assert.equal(g.phase, "day"); assert.ok(jeu.tick(g, T + 20000)); assert.equal(g.phase, "night", "un absent n'est plus attendu");
  jeu.presence(g, 2, true, T + 21000); g.ships[2].at = 3; g.ships[2].hold = [1, 0, 0]; const n = sum(g.planets[3].m); jeu.drop(g, 2, T + 21000); assert.equal(sum(g.planets[3].m), n + 1); jeu.drop(g, 1, T + 21000); assert.notEqual(g.phase, "end"); jeu.drop(g, 0, T + 21000); assert.equal(g.result, "arret");
});
test("les textes et dessins de la page couvrent tout ce que le serveur envoie", () => {
  const page = new Function(readFileSync(new URL("../../games/mousses/dessins.js", import.meta.url), "utf8") + ";return { JOB, GIFT, MOOD, PLANET }")();
  assert.deepEqual(Object.keys(page.JOB), jeu.JOBS); assert.deepEqual(Object.keys(page.GIFT), jeu.GIFTS); assert.deepEqual(Object.keys(page.MOOD).slice(1), jeu.MOODS); assert.equal(page.PLANET.length, jeu.PLANETS);
});
