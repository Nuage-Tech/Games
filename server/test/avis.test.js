import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { JEUX, ticket, compter, recevoir } from "../src/avis.js";
const read = f => readFileSync(new URL("../../" + f, import.meta.url), "utf8");
const bug = { type: "bug", gravite: "bloquant", jeu: "palet", texte: "Le palet reste coincé dans le coin.", prenom: "Léa", contexte: { ecran: "palet, arena", navigateur: "Safari" } };

test("la liste des jeux est celle de l'accueil", () => {
  const home = Object.fromEntries([...read("index.html").matchAll(/<a [^>]*class="game[^>]*href="([^"]+)\.html"[\s\S]*?<b>(.*?)<\/b>/g)].map(m => [m[1], m[2].replace(/\u00a0|&nbsp;/g, " ")]));   /* espaces insécables ignorées */
  assert.deepEqual({ ...JEUX }, home);
});
test("chaque page charge le formulaire, après common.js et avant le jeu", () => {
  for (const f of readdirSync(new URL("../../", import.meta.url)).filter(f => f.endsWith(".html"))) {
    const s = read(f), a = s.indexOf("shared/js/avis.js");
    assert.ok(a > 0, f);
    if (f !== "index.html") assert.ok(s.indexOf("shared/js/common.js") < a && a < s.indexOf('src="games/'), f);
  }
});
test("avis.js et salon.js visent le même serveur", () => {
  const url = f => /SERVER = '(https:[^']+)'/.exec(read(f))[1];
  assert.equal(url("shared/js/avis.js"), url("shared/js/salon.js"));
});
test("ticket : titre, étiquettes et contexte d'un bug", () => {
  const t = ticket(bug);
  assert.equal(t.title, "Palet givré · Bug bloquant : Le palet reste coincé dans le coin.");
  assert.deepEqual(t.labels, ["bug", "bloquant", "jeu : Palet givré"]);
  assert.match(t.body, /> Le palet reste/); assert.match(t.body, /Écran en cours : palet, arena/); assert.match(t.body, /Léa/);
});
test("ticket : amélioration du site et nouveau jeu, sans contexte", () => {
  assert.deepEqual(ticket({ ...bug, type: "mieux", jeu: "site" }).labels, ["amélioration", "site"]);
  assert.deepEqual(ticket({ ...bug, type: "mieux", jeu: "constructor" }).labels, ["amélioration", "site"]);
  const t = ticket({ ...bug, type: "jeu" });
  assert.deepEqual(t.labels, ["nouveau jeu"]); assert.doesNotMatch(t.body, /Safari/);
});
test("ticket : message incomplet refusé", () => {
  for (const m of [null, 3, {}, { ...bug, type: "toString" }, { ...bug, gravite: "" }, { ...bug, gravite: undefined }, { ...bug, texte: "  a " }, { ...bug, texte: 12 }]) assert.equal(ticket(m), null);
});
test("ticket : le texte d'un inconnu reste du texte", () => {
  const t = ticket({ ...bug, texte: "@Nuage-Tech voir #12 ![x](http://a.b/c.png) <img src=x>\n```\nfin", contexte: { ecran: "a\n```\n@bob" } });
  assert.doesNotMatch(t.body, /(^|[^\\])<img|@Nuage|#12|(^|[^\\])!\[/);
  assert.equal(t.body.match(/^```/gm).length, 2);
  assert.ok(ticket({ ...bug, texte: "é".repeat(5000) }).body.length < 2500);
});
test("limites : 8 par heure et par connexion, 150 par jour", () => {
  const q = {}, now = 1e12;
  for (let k = 0; k < 8; k++) assert.ok(compter(q, "a", now + k));
  assert.equal(compter(q, "a", now + 9), false); assert.ok(compter(q, "b", now + 9)); assert.ok(compter(q, "a", now + 36e5 + 8));
  const r = {}; let n = 0; for (let k = 0; k < 400; k++) n += compter(r, "x" + k, now);
  assert.equal(n, 150); assert.ok(compter(r, "z", now + 864e5));
});
test("envoi : GitHub, clé absente, robot, panne, limite", async () => {
  const sent = [], real = globalThis.fetch; let status = 201, room = true;
  globalThis.fetch = async (u, o) => { sent.push([u, o]); return new Response("{}", { status }); };
  const env = { AVIS_CLE: "cle", AVIS_DEPOT: "moi/suivi", SALON: { idFromName: n => n, get: () => ({ compter: async () => room }) } };
  const post = (m, e = env) => recevoir(new Request("http://x/avis", { method: "POST", body: typeof m === "string" ? m : JSON.stringify(m) }), e);
  try {
    assert.equal((await post(bug))[0], 200);
    assert.equal(sent[0][0], "https://api.github.com/repos/moi/suivi/issues"); assert.equal(sent[0][1].headers.Authorization, "Bearer cle");
    assert.deepEqual(await post({ ...bug, miel: "x" }), [200, { ok: true }]);
    assert.deepEqual(await post(bug, { ...env, AVIS_CLE: "" }), [503, { error: "ferme" }]);
    assert.equal((await post("{"))[0], 400); assert.equal((await post("x".repeat(20000)))[0], 413);
    room = false; assert.equal((await post(bug))[0], 429); room = true;
    assert.equal(sent.length, 1);
    status = 403; assert.deepEqual(await post(bug), [502, { error: "panne" }]);
  } finally { globalThis.fetch = real; }
});
