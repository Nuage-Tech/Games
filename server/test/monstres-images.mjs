/* Refait les portraits des deux monstres (assets/monstres/*.webp) à partir du moteur 3D du jeu. Site ouvert sur http://localhost:8080. Usage : node test/monstres-images.mjs */
import { createRequire } from "node:module";
import { writeFileSync } from "node:fs";
const { chromium } = createRequire(import.meta.url)("playwright"), b = await chromium.launch({ args: ["--enable-unsafe-swiftshader"] }), p = await b.newPage();
await p.goto((process.env.SITE || "http://localhost:8080") + "/monstres.html");
for (const [k, nom, pose, cam] of [[0, "croque", { a: 1.15, mouth: .75, arm: [.25, 0], t: 1 }, { x: .5, yaw: .05, dist: 8.6 }], [1, "barba", { a: 1.15, mouth: .55, arm: [0, .3], t: 2.6 }, { x: .2, yaw: .05 }]]) {
  const u = await p.evaluate(([k, pose, cam]) => { const c = document.createElement("canvas"); c.dataset.alpha = "1"; c.width = c.height = 1440; const S = Scene(c); S.begin(); Monde.monster(S, k, Object.assign(Monde.pose(), pose)); S.end({ y: 1.3, z: 0, dist: 7.5, pitch: .3, fov: .72, ...cam }, { clear: [0, 0, 0, 0], time: 1 });
    const o = document.createElement("canvas"); o.width = o.height = 720; const x = o.getContext("2d"); x.imageSmoothingQuality = "high"; x.drawImage(c, 0, 0, 720, 720); return o.toDataURL("image/webp", .86); }, [k, pose, cam]);
  writeFileSync(new URL(`../../assets/monstres/${nom}.webp`, import.meta.url), Buffer.from(u.split(",")[1], "base64"));
}
await b.close();
