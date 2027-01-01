import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, statSync } from "node:fs";
import "../../games/bruitatouille/note.js";
const { analyse, compare, points } = globalThis.BruitNote, SR = 44100, ROOT = new URL("../../", import.meta.url).pathname;
/** f(t de 0 à 1) → [Hz, force] ; silence avant et après */
function son(f, d = 1.5, h = 1, noise = 0) {
  const x = new Float32Array(SR * (d + .8)), n = SR * d; let p = 0, r = 7;
  for (let i = 0; i < n; i++) { const [hz, a] = f(i / n); p += hz * h / SR; r = (r * 16807) % 2147483647; x[i + SR * .4 | 0] = a * .4 * ((1 - noise) * (2 * (p % 1) - 1) + noise * (r / 1073741823 - 1)); }
  return x;
}
const sim = (a, b, o) => compare(analyse(a, SR), analyse(b, SR), o).total;
const monte = t => [200 + 400 * t, .2 + .8 * Math.sin(Math.PI * t)], descend = t => [600 - 400 * t, .2 + .8 * Math.sin(Math.PI * t)], toc = t => [220, t * 4 % 1 < .35 ? 1 : 0];

test("le même son vaut 5, quelles que soient la voix, la force et la durée à peu près", () => {
  assert.equal(points(sim(son(monte), son(monte))), 5);
  assert.ok(points(sim(son(monte), son(monte, 1.5, .5))) >= 4, "voix grave");
  assert.ok(points(sim(son(monte), son(monte, 1.5, 1.9))) >= 4, "voix aiguë");
  assert.ok(points(sim(son(monte), son(monte, 1.8).map(v => v * .15))) >= 4, "doucement et plus long");
});
test("une autre mélodie ou un autre rythme valent moins", () => {
  const bon = sim(son(monte), son(monte, 1.6, .7));
  assert.ok(sim(son(monte), son(descend)) < bon - .2); assert.ok(points(sim(son(toc), son(monte))) <= 1);
  assert.ok(sim(son(monte), son(monte, 4)) < bon - .15, "trop long");
});
test("en chuchotant, la mélodie ne compte pas", () => {
  const souffle = son(toc, 1.5, 1, 1);
  assert.ok(points(sim(son(toc), souffle, { muet: true })) >= 4); assert.ok(sim(son(toc), souffle) < sim(son(toc), souffle, { muet: true }));
});
test("silence ou bruit de fond : aucune prise", () => {
  assert.equal(analyse(new Float32Array(SR * 2), SR), null);
  assert.equal(analyse(new Float32Array(SR * 2).map((_, i) => Math.sin(i * 7.3) * .001), SR), null);
});
test("données : sons présents, CC0 ou maison, légers", () => {
  const d = JSON.parse(readFileSync(ROOT + "data/bruitatouille.json", "utf8")); assert.equal(d.items.length, 56);
  assert.equal(new Set(d.items.map(s => s.id)).size, 56); assert.equal(new Set(d.items.map(s => s.name)).size, 56);
  for (const s of d.items) {
    assert.ok(existsSync(ROOT + s.file) && statSync(ROOT + s.file).size < 60_000, s.id); assert.ok(["animaux", "corps", "objets", "fabriques"].includes(s.group));
    assert.ok(s.group === "fabriques" ? s.license === "Nuage Games" : s.license === "CC0" && s.source.startsWith("https://freesound.org/s/"), s.id);
  }
});
