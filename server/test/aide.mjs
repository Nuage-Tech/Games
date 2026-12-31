/*
 * Essai des règles, des réglages et des rôles dans tous les jeux, sur téléphone moyen et sur petit écran en grands caractères.
 * Le site doit être servi sur http://localhost:8080 ; aucun serveur de salons n'est nécessaire. Demande Playwright et Chromium.
 * Usage : node test/aide.mjs [dossier de captures] [jeu…]
 */
import { createRequire } from "node:module";
import assert from "node:assert/strict";
import { JEUX } from "../src/avis.js";
const { chromium } = createRequire(import.meta.url)("playwright");
const SITE = process.env.SITE || "http://localhost:8080", shots = process.argv[2], only = process.argv.slice(3);
const ROLES = { nuit: 7, bal: 13, casse: 4, equipage: 2, coupecircuit: 2 }, errors = [], browser = await chromium.launch();

/** Le panneau s'ouvre en haut, rien ne dépasse, les textes sont lisibles et les boutons assez grands. */
const check = () => {
  const box = document.querySelector(".ng-box"), body = document.querySelector(".ng-in"), out = [];
  const lum = c => { const [r, g, b] = c.match(/[\d.]+/g).slice(0, 3).map(v => (v /= 255) <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4); return .2126 * r + .7152 * g + .0722 * b; };
  const contrast = e => { const s = getComputedStyle(e), [a, b] = [lum(s.color), lum(s.backgroundColor)].sort((x, y) => y - x); return (a + .05) / (b + .05); };
  if (document.documentElement.scrollWidth > innerWidth || body.scrollWidth > body.clientWidth) out.push("déborde");
  if (body.scrollTop) out.push("ne s'ouvre pas en haut");
  if (document.activeElement.id !== "ng-t") out.push("le titre n'a pas le focus");
  for (const e of [box, ...box.querySelectorAll(".ng-goal")]) if (e.offsetWidth && contrast(e) < 4.5) out.push("contraste trop faible");
  for (const e of box.querySelectorAll("button,select,summary")) if (e.offsetWidth && e.offsetHeight < 44) out.push("trop petit : " + e.textContent);
  return out;
};
async function visit(game, width, height, big) {
  const ctx = await browser.newContext({ viewport: { width, height }, hasTouch: true, reducedMotion: "reduce" });
  await ctx.addInitScript(b => { localStorage.setItem("ng.sound", "false"); localStorage.setItem("ng.big", String(b)); }, big);
  const p = await ctx.newPage(), bad = m => errors.push(`${game} (${width}) : ${m}`); p.setDefaultTimeout(8000); p.on("pageerror", e => bad(e.message));
  const look = async name => { (await p.evaluate(check)).forEach(m => bad(`${name}, ${m}`)); if (shots) await p.screenshot({ path: `${shots}/${game}-${width}-${name}.png` }); };
  try {
    await p.goto(`${SITE}/${game}.html`); await p.waitForTimeout(150);
    await p.click(".ng-fab"); await look("regles"); assert.ok(await p.locator(".ng-goal p").textContent() && await p.locator(".ng-steps>div").count() > 1, "règles vides");
    for (const d of await p.locator(".ng-more summary").all()) { await d.click(); assert.ok(await d.locator("xpath=../p").isVisible()); }
    assert.equal(await p.locator(".ng-line.faces").count(), ROLES[game] ? 1 : 0, "rôles");
    if (ROLES[game]) {
      await p.click(".ng-line.faces"); await look("roles"); assert.equal(await p.locator(".ng-role").count(), ROLES[game]);
      for (const t of (await p.locator(".ng-tabs button").all()).slice(1)) { await t.click(); assert.ok(await p.locator(".ng-role").count() > 5); }
      await p.click(".ng-back"); assert.ok(await p.isVisible(".ng-goal"));
    }
    await p.keyboard.press("Escape"); assert.ok(await p.isHidden(".ng-ov")); assert.ok(!await p.evaluate(() => [...document.body.children].some(e => e.inert)), "page bloquée");
    if (await p.isVisible(".ng-gear")) await p.click(".ng-gear"); else { await p.click(".ng-fab"); await p.click(".ng-set"); }
    await look("reglages"); assert.ok(await p.isVisible(".ng-box [data-etoiles]")); await p.click(".ng-close");
    /* pendant la partie : « ? » seul, et les réglages depuis les règles */
    if (await p.evaluate(() => { const s = document.querySelector("#setup,#home"); if (s) s.classList.contains("screen") ? s.classList.remove("on") : s.classList.add("hide"); return !!s; })) {
      assert.ok(await p.isHidden(".ng-gear"), "curseurs en partie"); await p.click(".ng-fab"); await p.click(".ng-set"); assert.ok(await p.isVisible(".ng-back"));
    }
  } catch (e) { bad(e.message.split("\n")[0]); }
  await ctx.close();
}
const todo = Object.keys(JEUX).filter(g => g !== "quiz" && (!only.length || only.includes(g))).flatMap(g => [[g, 390, 844, false], [g, 320, 568, true]]);
await Promise.all(Array.from({ length: 6 }, async () => { while (todo.length) await visit(...todo.shift()); }));
await browser.close(); assert.deepEqual(errors, []); console.log("Tout est bon.");
