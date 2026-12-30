import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as B from "../src/jeux/bal.js";
import { match } from "./bal.sim.mjs";

/** Partie de test : personnages imposés, salles dans l'ordre de ROOMS, chacun à sa place, c'est au joueur 0. */
function table(chars, pos) {
  const g = B.start(chars.length, B.options({}), 0);
  g.char = chars; g.rooms = B.ROOMS.slice(); g.pos = pos || chars.map(() => 0); g.first = 0; g.ward = chars.map((c, i) => c === "entremetteuse" ? (i + 1) % chars.length : -1);
  chars.forEach((_, i) => B.act(g, i, { p: "role", r: g.step, t: "ready" }, 0));
  g.offer = [0, 1, 2, 3, 4, 5].filter(r => r !== g.pos[0]);
  return g;
}
const FOUR = ["capitaine", "baronne", "dogaresse", "faussaire"], SIX = [...FOUR, "voleuse", "revenant"];
const at = r => B.ROOMS.indexOf(r), run = (g, i, o, now = 10) => B.act(g, i, { p: g.phase, r: g.step, ...o }, now);
const fight = (g, b, x, y) => { assert.ok(run(g, g.turn, { t: "duel", b })); const a = g.clash.a; assert.ok(run(g, a, { t: "gest", v: x })); assert.ok(run(g, b, { t: "gest", v: y })); };

test("les textes de la page correspondent aux règles", () => {
  const src = readFileSync(new URL("../../games/bal/invites.js", import.meta.url), "utf8"), m = { exports: {} };
  new Function("module", src)(m); const P = m.exports, keys = o => Object.keys(o).sort();
  assert.deepEqual(keys(P.GUESTS), keys(B.GUESTS));
  for (const [k, x] of Object.entries(B.GUESTS)) {
    assert.equal(P.GUESTS[k].hp, x.hp, k); assert.equal(P.GUESTS[k].c, x.clan, k); assert.equal(!!P.GUESTS[k].use, !!x.once, k); assert.equal(!!P.GUESTS[k].goal, x.clan === "S", k);
  }
  assert.deepEqual(keys(P.ROOM), B.ROOMS.slice().sort()); assert.deepEqual(keys(P.ITEM), B.ITEMS.slice().sort());
  assert.deepEqual(keys(P.LETTER), keys(B.LETTERS)); assert.deepEqual(keys(P.SURPRISE), B.SURPRISES.slice().sort());
  assert.match(P.LETTER.epais.w, new RegExp(` ${B.LETTERS.epais.atLeast} `)); assert.match(P.LETTER.mince.w, new RegExp(` ${B.LETTERS.mince.atMost} `));
  for (const [k, c] of Object.entries(B.LETTERS)) if (c.for) assert.equal(["L", "C", "S"].filter(x => new RegExp({ L: "Lion", C: "Corbeau", S: "solitaire" }[x]).test(P.LETTER[k].w)).join(""), ["L", "C", "S"].filter(x => c.for.includes(x)).join(""), k);
});
test("clans selon le nombre de joueurs, réglages vérifiés", () => {
  for (let n = 4; n <= 8; n++) { const g = B.start(n, B.options({}), 0), c = k => g.char.filter(x => B.GUESTS[x].clan === k).length; assert.deepEqual([c("L"), c("C"), c("S")], B.MIX[n]); assert.equal(new Set(g.char).size, n); }
  assert.deepEqual(B.options({ pace: 99, night: "x" }), { pace: 1, night: 6, dawn: 3 }); assert.deepEqual(B.options({ pace: 0.7, night: 8 }), { pace: 0.7, night: 8, dawn: 3 }); assert.equal(B.options({ dawn: 0 }).dawn, 0); assert.equal(B.options({ dawn: 9 }).dawn, 3);
});
test("un tour : salle proposée seulement, puis duel au même étage", () => {
  const g = table(FOUR, [0, 5, 3, 1]); g.offer = [2, 3, 4];
  assert.equal(run(g, 1, { t: "go", room: 2 }), false); assert.equal(run(g, 0, { t: "go", room: 1 }), false);
  assert.ok(run(g, 0, { t: "go", room: at("jardin") })); assert.ok(run(g, 0, { t: "aim", b: 0 }));
  assert.equal(g.phase, "duel"); assert.deepEqual(B.targets(g), [2]); assert.equal(run(g, 0, { t: "duel", b: 1 }), false);
});
test("duel : le geste non contré fêle, le geste contré se retourne", () => {
  let g = table(FOUR, [2, 3, 3, 0]); run(g, 0, { t: "go", room: at("jardin") }); run(g, 0, { t: "aim", b: 0 }); fight(g, 1, 3, 1);
  assert.deepEqual(g.cracks, [0, 3, 0, 0]); assert.equal(g.phase, "hit");
  g = table(FOUR, [2, 3, 3, 0]); run(g, 0, { t: "go", room: at("jardin") }); run(g, 0, { t: "aim", b: 0 }); fight(g, 1, 3, 3);
  assert.deepEqual(g.cracks, [1, 0, 0, 0]);
});
test("objets : canne, éventail, gant, colle, cape", () => {
  const go = items => { const g = table(FOUR, [2, 3, 3, 0]); Object.entries(items).forEach(([i, l]) => { g.items[i] = l; }); run(g, 0, { t: "go", room: at("jardin") }); run(g, 0, { t: "aim", b: 0 }); return g; };
  let g = go({ 0: ["canne"] }); fight(g, 1, 2, 1); assert.equal(g.cracks[1], 3);
  g = go({ 1: ["eventail"] }); fight(g, 1, 1, 2); assert.equal(g.cracks[1], 0);
  g = go({ 0: ["gant"] }); fight(g, 1, 2, 2); assert.equal(g.cracks[0], 0);
  g = go({ 1: ["colle"] }); g.cracks[1] = 10; fight(g, 1, 3, 1); assert.equal(g.cracks[1], 10); assert.equal(g.broken[1], 0); assert.deepEqual(g.items[1], []);
  g = table(FOUR); g.items[2] = ["cape"]; run(g, 0, { t: "go", room: at("terrasse") }); run(g, 0, { t: "aim", b: 2 }); assert.equal(g.cracks[2], 0);
});
test("terrasse : fêle à tout étage, et un masque brisé dévoile l'identité et donne ses objets", () => {
  const g = table(SIX); g.cracks[1] = 10; g.items[1] = ["canne", "passe"]; run(g, 0, { t: "go", room: at("terrasse") });
  assert.equal(B.view(g, 3).seen[1], null); run(g, 0, { t: "aim", b: 1 });
  assert.equal(g.broken[1], 1); assert.deepEqual(g.items[0], ["canne", "passe"]); assert.equal(B.view(g, 3).seen[1], "baronne"); assert.equal(g.kills[0], 1);
  assert.equal(g.log.find(e => e.k === "pot").d, 2, "le récit donne le nombre de fêlures");
});
test("billets : seule l'expéditrice et le destinataire connaissent la question, le faussaire répond ce qu'il veut", () => {
  const send = (card, b, v) => { const g = table(FOUR, [2, 0, 0, 0]); run(g, 0, { t: "go", room: 0 }); g.hand = [card, "epais"]; assert.ok(run(g, 0, { t: "aim", b, card })); const w = B.view(g, 2); assert.equal(w.mail.card, undefined); assert.ok(run(g, b, { t: "read", v })); return g; };
  let g = send("ailes", 1); assert.equal(g.cracks[1], 1); assert.equal(g.know[0][0].yes, true); assert.equal(B.view(g, 2).know.length, 0); assert.ok(!JSON.stringify(B.view(g, 2)).includes("ailes"));
  g = send("ailes", 1, false); assert.equal(g.cracks[1], 1, "seul le faussaire peut mentir");
  g = send("ailes", 3, false); assert.equal(g.cracks[3], 0); assert.equal(g.know[0][0].yes, false);
  g = send("criniere", 3, true); assert.equal(g.cracks[3], 1);
  g = send("baumeC", 1); assert.equal(g.cracks[1], 1, "intact : se fêle");
});
test("se démasquer active le pouvoir", () => {
  const g = table(FOUR, [2, 3, 3, 0]); assert.ok(run(g, 0, { t: "open" })); assert.equal(B.view(g, 1).seen[0], "capitaine"); run(g, 0, { t: "go", room: at("jardin") }); run(g, 0, { t: "aim", b: 0 }); fight(g, 1, 2, 1); assert.equal(g.cracks[1], 3);
  const p = table(["apothicaire", "baronne", "dogaresse", "capitaine"]); assert.equal(run(p, 0, { t: "power", b: 2 }), false); run(p, 0, { t: "open" }); assert.ok(run(p, 0, { t: "power", b: 2 })); assert.equal(p.cracks[2], 3); assert.equal(run(p, 0, { t: "power", b: 2 }), false);
});
test("se démasquer à tout moment, même pendant le tour d'un autre, sans changer la phase ni son temps", () => {
  const g = table(FOUR), { step, until } = g;
  assert.ok(B.view(g, 3).canOpen); assert.ok(B.act(g, 3, { t: "open", p: "ancienne", r: -1 }, 10)); assert.deepEqual([g.step, g.until, g.phase, g.turn], [step, until, "move", 0]);
  assert.equal(B.view(g, 1).seen[3], "faussaire"); assert.equal(B.act(g, 3, { t: "open" }, 10), false, "une seule fois");
  run(g, 0, { t: "go", room: at("boudoir") }); if (g.phase !== "act") { g.pos[0] = 0; B.act(g, 0, { p: g.phase, r: g.step, t: "pass" }, 10); }
  const h = table(FOUR, [2, 0, 0, 0]); B.act(h, 3, { t: "open" }, 5); run(h, 0, { t: "go", room: 0 }); h.hand = ["ailes", "epais"]; run(h, 0, { t: "aim", b: 3, card: "ailes" });
  assert.equal(B.view(h, 3).mail.lie, false); run(h, 3, { t: "read", v: false }); assert.equal(h.know[0][0].yes, true, "démasqué, le faussaire ne ment plus");
  const d = table(["capitaine", "baronne", "dogaresse", "faussaire"], [2, 3, 3, 0]); run(d, 0, { t: "go", room: at("jardin") }); run(d, 0, { t: "aim", b: 0 }); run(d, 0, { t: "duel", b: 1 });
  run(d, 0, { t: "gest", v: 2 }); assert.ok(run(d, 0, { t: "open" })); assert.equal(d.phase, "clash"); run(d, 1, { t: "gest", v: 1 }); assert.equal(d.cracks[1], 3, "en plein duel, le pouvoir compte");
  const s = B.start(4, B.options({}), 0); assert.equal(B.act(s, 0, { t: "open" }, 1), false, "pas avant le début du bal");
});
test("l'horloger arrête le temps pendant le tour d'un autre, sauf en plein duel", () => {
  const T = ["capitaine", "horloger", "baronne", "dogaresse", "faussaire"], g = table(T, [2, 3, 0, 0, 0]); run(g, 0, { t: "go", room: at("jardin") }); run(g, 0, { t: "aim", b: 0 }); assert.deepEqual(B.targets(g), [1]);
  assert.equal(run(g, 1, { t: "power" }), false, "encore masqué"); run(g, 1, { t: "open" }); assert.ok(run(g, 1, { t: "power" })); assert.ok(g.guard[1]); assert.equal(g.phase, "rest", "plus personne à défier");
  const h = table(T, [2, 3, 0, 0, 0]); run(h, 1, { t: "open" }); run(h, 0, { t: "go", room: at("jardin") }); run(h, 0, { t: "aim", b: 0 }); run(h, 0, { t: "duel", b: 1 }); assert.equal(run(h, 1, { t: "power" }), false);
});
test("minuit ne fêle que ceux qui sont encore masqués, puis l'aube désigne le clan le mieux conservé", () => {
  const skip = (g, stop) => { for (let k = 0; k < 400 && !stop(); k++) B.tick(g, g.until); };
  const g = table(FOUR); g.round = 5; g.turn = 3; g.first = 0; g.open = [true, false, true, true]; g.phase = "rest"; B.tick(g, g.until); assert.equal(g.round, 6);
  assert.equal(g.log.filter(e => e.k === "toll").length, 0); assert.deepEqual(g.cracks, [0, 0, 0, 0]); g.phase = "rest"; B.tick(g, g.until); assert.deepEqual(g.cracks, [0, 1, 0, 0]);
  const end = (cracks, broken = [0, 0, 0, 0]) => { const g = table(FOUR); g.open = g.open.map(() => true); g.cracks = cracks; g.broken = broken; g.round = 8; g.turn = 3; g.first = 0; g.phase = "rest"; B.tick(g, g.until); assert.equal(g.phase, "end"); assert.ok(B.view(g, 0).aube); return [g.over, g.winners]; };
  assert.deepEqual(end([2, 3, 0, 0]), ["L", [0, 2]]); assert.deepEqual(end([12, 9, 0, 9], [1, 0, 0, 0]), ["C", [1, 3]]); assert.deepEqual(end([1, 1, 0, 0]), ["0", []]);
  const h = table(SIX); h.open = h.open.map(() => true); skip(h, () => h.phase === "end"); assert.equal(h.phase, "end"); assert.ok(h.round <= 9, "tout le monde démasqué : la partie finit quand même");
});
test("aube réglable : 2, 5, ou jamais", () => {
  const at = dawn => { const g = table(FOUR); g.opts = B.options({ dawn }); g.open = g.open.map(() => true); g.phase = "rest"; for (let k = 0; k < 3000 && g.phase !== "end" && g.round < 20; k++) { g.cracks = [0, 0, 0, 0]; B.tick(g, g.until); } return g; };
  assert.equal(at(2).round, 8); assert.equal(at(5).round, 11); const g = at(0); assert.equal(g.round, 20); assert.notEqual(g.phase, "end"); assert.equal(B.view(g, 0).dawn, 0);
  for (let k = 0; k < 200; k++) { const { g } = match(4 + k % 5, 6, null, 0); assert.ok(!g.dawn); assert.ok(["L", "C", "0", "voleuse"].includes(g.over)); }
});
test("victoires : clans, voleuse, revenant, entremetteuse, bretteur, horloger", () => {
  let g = table(SIX); g.broken[1] = 1; g.cracks[3] = 9; g.broken[5] = 2; run(g, 0, { t: "go", room: at("terrasse") }); run(g, 0, { t: "aim", b: 3 });
  B.tick(g, g.until); assert.equal(g.phase, "end"); assert.equal(g.over, "L"); assert.deepEqual(g.winners, [0, 2, 5]);
  g = table(["voleuse", ...FOUR]); g.items[0] = ["canne", "gant", "cape"]; run(g, 0, { t: "go", room: at("vestiaire") }); run(g, 0, { t: "take", k: 0 }); B.tick(g, g.until); assert.equal(g.over, "voleuse"); assert.deepEqual(g.winners, [0]);
  g = table(["bretteur", "entremetteuse", "horloger", "dogaresse", "baronne", "capitaine", "faussaire"]); g.over = "L"; assert.equal(B.wins(g, 0), false); g.kills[0] = 1; assert.ok(B.wins(g, 0));
  assert.ok(B.wins(g, 1)); g.broken[2] = 1; assert.equal(B.wins(g, 1), false); g.broken[2] = 0; assert.equal(B.wins(g, 2), false); g.round = 6; assert.ok(B.wins(g, 2));
});
test("loge : une rose répare, un citron fêle", () => {
  const g = table(SIX); g.broken[1] = 1; g.cracks[2] = 3; run(g, 0, { t: "go", room: at("jardin") }); run(g, 0, { t: "pass" }); while (g.phase !== "loge") B.tick(g, g.until);
  assert.equal(g.turn, 1); assert.ok(run(g, 1, { t: "throw", v: -1, b: 2 })); assert.equal(g.cracks[2], 2);
});
test("absents : personne n'attend, et un départ dévoile l'identité", () => {
  const g = table(SIX); B.presence(g, 0, false, 20); B.tick(g, 20_100); assert.equal(g.phase, "rest"); B.tick(g, g.until); assert.equal(g.turn, 1);
  let t = 30_000; for (let k = 0; k < 60 && g.phase !== "end"; k++) { t = Math.max(t, g.until); B.tick(g, t); assert.notEqual(g.phase === "move" && g.turn, 0); }
  const h = table(SIX); B.drop(h, 0, 5); assert.equal(B.view(h, 2).seen[0], "capitaine"); assert.equal(h.phase, "rest"); B.tick(h, h.until); assert.equal(h.turn, 1);
  const k = table(FOUR); B.drop(k, 1, 5); B.drop(k, 2, 5); assert.equal(k.phase, "end"); assert.equal(k.why, "arret"); assert.deepEqual(k.winners, []);
});
test("tout le monde s'absente pendant un départ : la partie s'arrête sans erreur, à chaque phase", () => {
  for (let k = 0; k < 400; k++) {
    let done = 0; const cut = 1 + Math.floor(Math.random() * 60);
    const { g } = match(4 + k % 5, 6, g => { if (++done === cut && g.phase !== "end") B.drop(g, k % g.n, 0); });
    assert.equal(g.phase, "end");
  }
});
test("parties entières : toujours une fin, et aucun secret dans view", () => {
  for (let k = 0; k < 250; k++) {
    const n = 4 + k % 5;
    const { g } = match(n, [4, 6, 8][k % 3], g => {
      for (let i = 0; i < n; i++) {
        const v = B.view(g, i, 0); if (g.phase === "end") continue;
        v.seen.forEach((c, j) => { if (!g.open[j] && !g.broken[j]) assert.equal(c, null); });
        v.know = []; v.char = null; const txt = JSON.stringify(v); g.char.forEach((c, j) => { if (!g.open[j] && !g.broken[j]) assert.ok(!txt.includes(`"${c}"`), `${c} visible par ${i}`); });
        if (g.phase === "clash" && g.clash.a !== i) assert.equal(v.clash.x, 0); if (g.phase === "clash" && g.clash.b !== i) assert.equal(v.clash.y, 0);
        if (g.phase === "act" && g.turn !== i) assert.equal(v.hand, undefined);
      }
      assert.equal(g.deck.length + g.items.flat().length + (g.phase === "act" && g.rooms[g.pos[g.turn]] === "vestiaire" ? g.hand.length : 0), 14);
    });
    assert.ok(g.round < 14); assert.ok(g.over);
  }
});
