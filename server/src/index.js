/*
 * Nuage Games, serveur de salons : relie les téléphones d'une même partie.
 *   GET  /                    le serveur répond (pour vérifier l'adresse)
 *   POST /salons?jeu=<jeu>    ouvre un salon et renvoie { code }
 *   GET  /salons/<CODE>       connexion WebSocket d'un téléphone
 *   POST /avis                bug ou idée d'un joueur, voir avis.js
 */
import { GAMES } from "./salon.js";
import { recevoir } from "./avis.js";
import { demande } from "./registre-regles.js";
export { Salon } from "./salon.js";
export { Registre } from "./registre.js";

const LETTERS = "BCDFGHJKLMNPQRSTVWXZ";   /* sans voyelles : le hasard n'écrit pas de mot */
const SITES = /^(https:\/\/nuage-tech\.github\.io|http:\/\/(localhost|127\.0\.0\.1)(:\d+)?)$/;

const newCode = () => Array.from(crypto.getRandomValues(new Uint32Array(4)), n => LETTERS[n % LETTERS.length]).join("");

export default {
  async fetch(req, env) {
    const url = new URL(req.url), origin = req.headers.get("Origin") || "", head = { "Access-Control-Allow-Origin": origin, "Vary": "Origin" };
    if (url.pathname === "/" && req.method === "GET") return new Response("Nuage Games : le serveur de salons fonctionne.", { headers: { "Content-Type": "text/plain; charset=utf-8" } });
    if (!SITES.test(origin)) return new Response("Origine refusée", { status: 403 });

    if (url.pathname === "/salons" && req.method === "POST") {
      const game = url.searchParams.get("jeu");
      if (!Object.hasOwn(GAMES, game)) return Response.json({ error: "jeu" }, { status: 400, headers: head });
      for (let k = 0; k < 6; k++) {
        const code = newCode();
        if (await env.SALON.get(env.SALON.idFromName(code)).create(game)) return Response.json({ code }, { headers: head });
      }
      return Response.json({ error: "complet" }, { status: 503, headers: head });
    }
    if (url.pathname === "/avis" && req.method === "POST") {
      const [status, body] = await recevoir(req, env);
      return Response.json(body, { status, headers: head });
    }
    if (req.method === "POST" && /^\/(mesures|tableau|joueurs(\/(lire|effacer))?)$/.test(url.pathname)) {
      const [status, body] = await demande(url.pathname, req, env);
      return Response.json(body, { status, headers: { ...head, "Cache-Control": "no-store" } });
    }
    const m = /^\/salons\/([A-Z]{4})$/.exec(url.pathname);
    if (m && req.headers.get("Upgrade")?.toLowerCase() === "websocket") return env.SALON.get(env.SALON.idFromName(m[1])).fetch(req);
    return new Response("Introuvable", { status: 404 });
  }
};
