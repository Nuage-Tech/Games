import { test } from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { readFileSync, readdirSync } from "node:fs";
import { Carnet, demande, nouveauCode, propre, partie } from "../src/registre-regles.js";
import { JEUX } from "../src/avis.js";
const read = f => readFileSync(new URL("../../" + f, import.meta.url), "utf8"), NOW = Date.UTC(2027, 0, 15, 12), J = 864e5;
const base = () => { const db = new DatabaseSync(":memory:"); return (q, ...a) => { const s = db.prepare(q); return /^\s*(SELECT)/i.test(q) ? s.all(...a).map(r => ({ ...r })) : (s.run(...a), []); }; };
function serveur(cle = "une-cle-assez-longue") {
  const sql = base(), c = new Carnet(sql); let now = NOW, ip = "1.2.3.4";
  const env = { TABLEAU_CLE: cle, REGISTRE: { idFromName: n => n, get: () => ({ faire: async (q, m, i) => structuredClone(c.faire(q, m, i, now)) }) } };
  return { c, sql, env, at: t => now = t, from: i => ip = i, post: (p, m) => demande("/" + p, new Request("http://x/" + p, { method: "POST", body: typeof m === "string" ? m : JSON.stringify(m), headers: { "CF-Connecting-IP": ip } }), env) };
}
const jour = "2027-01-15", e = (id, m = { pts: 3, v: 1, d: 1 }, t = NOW) => ({ id, g: "bombe", t, m });

test("chaque jeu charge mesures.js, juste après common.js", () => {
  for (const f of readdirSync(new URL("../../", import.meta.url)).filter(f => f.endsWith(".html") && f !== "index.html"))
    assert.match(read(f), /common\.js"><\/script>\s*<script src="shared\/js\/mesures\.js"/, f);
  assert.equal(/REAL = '(https:[^']+)'/.exec(read("shared/js/mesures.js"))[1], /SERVER = '(https:[^']+)'/.exec(read("shared/js/salon.js"))[1]);
});
test("codes : 12 signes sans ambiguïté, retrouvés malgré la casse et les tirets", () => {
  const s = new Set(Array.from({ length: 500 }, nouveauCode)); assert.equal(s.size, 500);
  for (const c of s) assert.equal(propre(c.toLowerCase().replace(/(.{4})/g, "$1- ")), c);
  for (const c of [null, 3, "", "ABC", "AAAAAAAAAAAA", "RVK7M4TWQ2NHH"]) assert.equal(propre(c), "");
});
test("comptage : totaux par jour et par jeu, valeurs douteuses ignorées", async () => {
  const s = serveur();
  assert.equal((await s.post("mesures", [{ quoi: "lancee", jeu: "bombe", jour }, { quoi: "lancee", jeu: "bombe", jour }, { quoi: "finie", jeu: "bombe", jour, n: 6 }, { quoi: "duree", jeu: "bombe", jour, s: 300 }, { quoi: "finie", jeu: "pref", jour }]))[0], 200);
  assert.equal((await s.post("mesures", [{ quoi: "lancee", jeu: "toString", jour }, { quoi: "lancee", jeu: "bombe", jour: "2020-01-01" }, { quoi: "lancee); DROP", jeu: "bombe", jour }, null]))[0], 400);
  await s.post("mesures", [{ quoi: "duree", jeu: "bombe", jour, s: 1e9 }, { quoi: "finie", jeu: "bombe", jour, n: 500, prenom: "Léa" }]);
  const [, t] = await s.post("tableau", { cle: "une-cle-assez-longue", jours: 30 });
  assert.deepEqual(t.jeux, [{ jeu: "bombe", lancees: 2, finies: 2, joueurs: 6, groupes: 1, secondes: 300, chronos: 1 }, { jeu: "pref", lancees: 0, finies: 1, joueurs: 0, groupes: 0, secondes: 0, chronos: 0 }]);
  s.at(NOW + 7 * J); assert.equal((await s.post("tableau", { cle: "une-cle-assez-longue", jours: 7 }))[1].jeux.length, 0);
});
test("comptage : un envoi répété ne compte qu'une fois", async () => {
  const s = serveur(), l = [{ quoi: "lancee", jeu: "bombe", jour, i: "0123456789ab" }]; await s.post("mesures", l); assert.equal((await s.post("mesures", l))[0], 200);
  assert.equal(s.sql("SELECT lancees FROM jours")[0].lancees, 1);
});
test("notes : changer d'avis ne compte pas double", async () => {
  const s = serveur(), n = (note, avant) => s.post("mesures", [{ quoi: "note", jeu: "palet", note, avant }]);
  await n(3, 0); await n(5, 3); await n(4, 0); await n(9, 0); await n(1, 2);
  assert.deepEqual((await s.post("tableau", { cle: "une-cle-assez-longue" }))[1].notes, { palet: [1, 0, 0, 1, 1] });
});
test("tableau : clé fausse, absente ou trop courte", async () => {
  const s = serveur(); assert.equal((await s.post("tableau", { cle: "non" }))[0], 403); assert.equal((await s.post("tableau", {}))[0], 403);
  assert.equal((await serveur("").post("tableau", { cle: "" }))[0], 503); assert.equal((await serveur("court").post("tableau", { cle: "court" }))[0], 503);
  for (let k = 0; k < 20; k++) await s.post("tableau", { cle: "x" + k });
  assert.equal((await s.post("tableau", { cle: "une-cle-assez-longue" }))[0], 429, "bloqué après 20 erreurs"); s.at(NOW + 36e5 + 1);
  assert.equal((await s.post("tableau", { cle: "une-cle-assez-longue" }))[0], 200);
});
test("code joueur : deux téléphones échangent leurs parties, l'effacement est complet", async () => {
  const s = serveur(), [, { code }] = await s.post("joueurs", { pseudo: " Léa ", face: 7 }); assert.equal(code.length, 12);
  assert.ok(!JSON.stringify(s.sql("SELECT * FROM joueurs")).includes(code), "le code n'est pas gardé");
  let a = (await s.post("joueurs", { code, vu: 0, parties: [e("aaaaaa"), e("bbbbbb"), e("x"), { ...e("cccccc"), g: "inconnu" }] }))[1]; assert.equal(a.vu, 2);
  const b = (await s.post("joueurs", { code: code.toLowerCase(), vu: 0, parties: [e("dddddd")] }))[1];
  assert.deepEqual(b.parties.map(p => p.id), ["aaaaaa", "bbbbbb"]); assert.deepEqual(b.parties[0].m, { pts: 3, v: 1, d: 1 }); assert.equal(b.pseudo, "Léa"); assert.equal(b.face, 7); assert.equal(b.vu, 3);
  a = (await s.post("joueurs", { code, vu: a.vu, parties: [e("aaaaaa", { pts: 9 })] }))[1]; assert.deepEqual(a.parties.map(p => p.id), ["dddddd"]);
  assert.deepEqual((await s.post("joueurs", { code, vu: 3, parties: [] }))[1].parties.map(p => [p.id, p.m.pts]), [["aaaaaa", 9]], "partie complétée");
  assert.deepEqual((await s.post("joueurs/lire", { code }))[1], { pseudo: "Léa", face: 7, n: 3 });
  assert.equal((await s.post("joueurs/effacer", { code }))[0], 200); assert.equal((await s.post("joueurs/lire", { code }))[0], 404);
  assert.equal(s.sql("SELECT COUNT(*) n FROM parties")[0].n, 0);
  assert.equal((await s.post("joueurs", { pseudo: "  " }))[0], 400); assert.equal((await s.post("joueurs", { code: "" }))[0], 404); assert.equal((await s.post("joueurs", "{"))[0], 400);
});
test("grosse histoire : par pages, 3 000 parties gardées, les plus récentes", async () => {
  const s = serveur(), [, { code }] = await s.post("joueurs", { pseudo: "Max" });
  for (let k = 0; k < 3200; k += 200) assert.equal((await s.post("joueurs", { code, vu: 0, parties: Array.from({ length: 200 }, (_, i) => e("partie" + (k + i), { pts: 1 }, NOW - 1e7 + k + i)) }))[0], 200);
  const got = new Set(); let vu = 0, r; do { r = (await s.post("joueurs", { code, vu, parties: [] }))[1]; r.parties.forEach(p => got.add(p.id)); vu = r.vu; } while (r.suite);
  assert.equal(got.size, 3000); assert.ok(!got.has("partie0")); assert.ok(got.has("partie3199"));
});
test("limites : par connexion et par jour, sans jamais écrire l'adresse", async () => {
  const s = serveur(); for (let k = 0; k < 300; k++) await s.post("mesures", [{ quoi: "lancee", jeu: "bombe", jour }]);
  assert.equal((await s.post("mesures", [{ quoi: "lancee", jeu: "bombe", jour }]))[0], 429); s.from("5.6.7.8"); assert.equal((await s.post("mesures", [{ quoi: "lancee", jeu: "bombe", jour }]))[0], 200);
  s.c.ecrit = 60_000; assert.equal((await s.post("joueurs", { pseudo: "Léa" }))[0], 429); s.at(NOW + J); assert.equal((await s.post("joueurs", { pseudo: "Léa" }))[0], 200);
  assert.ok(!["jours", "notes", "joueurs", "parties"].some(t => JSON.stringify(s.sql("SELECT * FROM " + t)).includes("1.2.3.4")));
});
test("ménage : un code sans activité depuis 24 mois est effacé", async () => {
  const s = serveur(), [, { code }] = await s.post("joueurs", { pseudo: "Léa" }); await s.post("joueurs", { code, parties: [e("aaaaaa")] });
  s.c.menage(NOW + 729 * J); assert.equal(s.sql("SELECT * FROM joueurs").length, 1); s.c.menage(NOW + 731 * J); assert.equal(s.sql("SELECT * FROM joueurs").length + s.sql("SELECT * FROM parties").length, 0);
});
test("partie : seulement des nombres positifs", () => {
  assert.ok(partie(e("aaaaaa", { "ok@Cinéma": 1, "^record": 4 }), NOW));
  for (const m of [null, [], { a: -1 }, { a: "x" }, { a: Infinity }, { ["k".repeat(60)]: 1 }, Object.fromEntries(Array.from({ length: 81 }, (_, i) => [i, 1]))]) assert.equal(partie(e("aaaaaa", m), NOW), null);
  assert.equal(partie(e("aaaaaa", {}, NOW + 3 * J), NOW), null); assert.ok(JEUX.bombe);
});
