import { DurableObject } from "cloudflare:workers";
import { compter } from "./avis.js";
import * as menteurs from "./jeux/menteurs.js";
import * as equipage from "./jeux/equipage.js";
import * as telephone from "./jeux/telephone.js";
import * as baratin from "./jeux/baratin.js";
import * as intrus from "./jeux/intrus.js";
import * as nuit from "./jeux/nuit.js";
import * as enquete from "./jeux/enquete.js";
import * as marche from "./jeux/marche.js";
import * as casse from "./jeux/casse.js";
import * as nuages from "./jeux/nuages.js";
import * as quizeclair from "./jeux/quizeclair.js";
import * as quatrequarts from "./jeux/quatrequarts.js";
import * as echo from "./jeux/echo.js";
import * as coupecircuit from "./jeux/coupecircuit.js";
import * as bal from "./jeux/bal.js";
import * as motsenlair from "./jeux/motsenlair.js";
import * as allumeciel from "./jeux/allumeciel.js";
import * as mousses from "./jeux/mousses.js";
import * as sorciers from "./jeux/sorciers.js";
import * as abordage from "./jeux/abordage.js";
import * as monstres from "./jeux/monstres.js";
import * as mallette from "./jeux/mallette.js";

/*
 * Un jeu = { min, max, options, start, act, waitsFor, drop, view }, voir jeux/menteurs.js.
 * Un jeu en temps réel ajoute { tick, due, live, presence }, voir jeux/equipage.js.
 * Un jeu où les téléphones ne sont pas des joueurs (un plateau, des équipes) ajoute { names }, le nom de chaque place, voir jeux/sorciers.js.
 * Un jeu qui bouge sans arrêt peut répondre "plateau" à tick (seule la place 0 est prévenue) et "muet" à act (personne ne l'est), voir jeux/monstres.js.
 * Un jeu qui demande un travail long (une IA) répond { later } à act, puis fournit { later, done } : voir jeux/monstres.js.
 * Un jeu qui échange des fichiers (dessins) ajoute heavy, la taille maximale d'un message, voir jeux/telephone.js.
 */
export const GAMES = { menteurs, equipage, telephone, baratin, intrus, nuit, enquete, marche, casse, nuages, quizeclair, quatrequarts, echo, coupecircuit, bal, motsenlair, allumeciel, mousses, sorciers, abordage, monstres, mallette };

const SEEN = 35_000;            /* sans signe de vie depuis ce délai, un téléphone est considéré comme absent */
const CHECK = 15_000;           /* rythme de cette vérification */
const PATIENCE = 60_000;        /* attente avant de pouvoir continuer sans un absent */
const EMPTY = 30 * 60_000;      /* salon effacé si plus personne n'est connecté */
const IDLE = 2 * 3600_000;      /* salon effacé si plus personne ne joue */
const MAX_SOCKETS = 24;
const SAVE = 3000;              /* en temps réel, l'état est enregistré au plus à ce rythme */

/**
 * Un salon = une partie. L'état est relu depuis le stockage après une mise en sommeil.
 * s = { game, opts, owner, last, gid, g: partie ou null, players: [{ id, token, name, off }] }
 * L'ordre de players donne la place de chacun ; il ne change pas pendant une partie.
 * off : 0 si connecté, sinon l'heure du dernier signe de vie.
 */
export class Salon extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair("ping", "pong"));
    ctx.blockConcurrencyWhile(async () => { this.s = await ctx.storage.get("s") || null; this.arm(); });
  }

  /** Ouvre le salon. Renvoie false si ce code est déjà utilisé. */
  async create(game) {
    if (this.s) return false;
    this.s = { game, opts: GAMES[game].options(), owner: null, last: Date.now(), gid: null, g: null, players: [] };
    await this.save(); await this.ctx.storage.setAlarm(Date.now() + EMPTY);
    return true;
  }

  /** Limite des messages de joueurs : un seul objet, nommé « avis », les compte tous. Ce n'est jamais un salon (code à 4 lettres). */
  async compter(qui) {
    const q = await this.ctx.storage.get("avis") || {}, ok = compter(q, qui, Date.now());
    await this.ctx.storage.put("avis", q);
    return ok;
  }

  /** Appels à l'IA : un seul objet, nommé « atelier », les compte tous. Ce n'est jamais un salon. Renvoie false si la limite du jour est atteinte. */
  async quota(n, max) {
    const jour = Math.floor(Date.now() / 864e5), q = await this.ctx.storage.get("ia"), fait = q?.jour === jour ? q.n : 0;
    if (fait + n > max) return false;
    await this.ctx.storage.put("ia", { jour, n: fait + n }); return true;
  }

  async fetch() {
    const { 0: client, 1: ws } = new WebSocketPair();
    this.ctx.acceptWebSocket(ws);
    if (!this.s) this.refuse(ws, "inconnu");
    else if (this.ctx.getWebSockets().length > MAX_SOCKETS) this.refuse(ws, "complet");
    else ws.serializeAttachment({ id: null, at: Date.now() });
    return new Response(null, { status: 101, webSocket: client });
  }

  save() { this.saved = Date.now(); return this.ctx.storage.put("s", this.s); }
  refuse(ws, why) { try { ws.send(JSON.stringify({ t: "no", why })); ws.close(4000, why); } catch { /* déjà fermé */ } }
  socketsOf(id, but) { return this.ctx.getWebSockets().filter(w => w !== but && w.readyState === 1 && w.deserializeAttachment()?.id === id); }
  /** Places nommées par le jeu : elles se resserrent quand un téléphone s'en va, la première reste donc toujours occupée. */
  rename() { const l = GAMES[this.s.game].names; if (l) this.s.players.forEach((p, i) => { p.name = l[i]; }); }
  /** Le créateur mène la partie ; s'il est absent, c'est le premier joueur connecté. */
  host() { const p = this.s.players; return (p.find(x => x.id === this.s.owner && !x.off) || p.find(x => !x.off) || p[0])?.id; }

  view(id) {
    const s = this.s, now = Date.now(), me = s.players.findIndex(p => p.id === id), host = this.host();
    return JSON.stringify({
      t: "state", game: s.game, opts: s.opts, me, host: s.players.findIndex(p => p.id === host), rec: s.owner === id, gid: s.gid, patience: PATIENCE,
      players: s.players.map(p => ({ name: p.name, off: p.off ? Math.max(1, now - p.off) : 0 })),
      g: s.g && GAMES[s.game].view(s.g, me, now)
    });
  }
  send(ws) { const id = ws.deserializeAttachment()?.id; if (id) try { ws.send(this.view(id)); } catch { /* en cours de fermeture */ } }
  /** Enregistre et prévient tous les téléphones. soft : simple geste de jeu, l'enregistrement peut attendre en temps réel. */
  async commit(soft, only) {
    this.arm();
    if (!(soft && GAMES[this.s.game].live?.(this.s.g) && Date.now() - this.saved < SAVE)) await this.save();
    if (only === undefined) this.ctx.getWebSockets().forEach(w => this.send(w)); else this.socketsOf(this.s.players[only].id).forEach(w => this.send(w));
  }

  /** Jeux en temps réel : réveille le salon à la prochaine échéance. L'attente en cours empêche la mise en sommeil. */
  arm() {
    clearTimeout(this.timer);
    const g = this.s?.g, at = g && GAMES[this.s.game].due?.(g);
    if (at) this.timer = setTimeout(() => this.beat(), Math.max(20, at - Date.now()));
  }
  async beat() {
    const g = this.s?.g;
    if (!g) return;
    const late = GAMES[this.s.game].tick(g);
    if (late) await this.commit(true, late === "plateau" ? 0 : undefined); else this.arm();
  }
  presence(p, on) { const s = this.s; if (s.g) GAMES[s.game].presence?.(s.g, s.players.indexOf(p), on); }

  async webSocketMessage(ws, raw) {
    if (!this.s) return this.refuse(ws, "inconnu");
    if (typeof raw !== "string" || raw.length > (GAMES[this.s.game].heavy || 600)) return;
    let m; try { m = JSON.parse(raw); } catch { return; }
    if (!m || typeof m !== "object") return;
    const s = this.s, game = GAMES[s.game], id = ws.deserializeAttachment()?.id;
    if (m.t === "hello") return id ? this.send(ws) : this.hello(ws, m);
    const i = s.players.findIndex(p => p.id === id);
    if (i < 0) return;
    const boss = this.host() === id, lobby = !s.g;
    let ok = false;
    if (m.t === "leave") return this.leave(ws, i);
    else if (m.t === "opts" && boss && lobby) { s.opts = game.options(m.opts); ok = true; }
    else if (m.t === "kick" && boss && lobby && Number.isInteger(m.i) && s.players[m.i] && m.i !== i && s.players[m.i].name === m.name) {
      const [out] = s.players.splice(m.i, 1); ok = true; this.rename();
      this.socketsOf(out.id).forEach(w => this.refuse(w, "retire"));
      if (s.owner === out.id) s.owner = id;
    }
    else if (m.t === "start" && boss && lobby && s.players.length >= game.min) { s.g = game.start(s.players.length, s.opts, undefined, s.deck); s.gid = crypto.randomUUID(); s.players.forEach(p => p.off && this.presence(p, false)); ok = true; }
    else if (m.t === "again" && boss && s.g?.phase === "end") {
      s.deck = s.g.deck; s.g = null; ok = true;   /* la pioche continue : pas de carte déjà vue à la partie suivante */
      s.players = s.players.filter(p => p.token && !(p.off && Date.now() - p.off >= PATIENCE));   /* sans ceux qui sont partis */
      this.rename();
      if (!s.players.some(p => p.id === s.owner)) s.owner = id;
    }
    else if (m.t === "skip" && s.g && m.i !== i) {
      const p = s.players[m.i];
      if (p?.off && Date.now() - p.off >= PATIENCE && game.waitsFor(s.g, m.i)) { game.drop(s.g, m.i); ok = true; }
    }
    else if (s.g) {
      const late = game.tick?.(s.g);   /* une échéance vient de passer : elle compte avant ce geste */
      m.boss = boss;
      ok = game.act(s.g, i, m) || late;
      if (ok === "muet" || ok === "plateau") {   /* geste accepté sans rien annoncer, ou refusé alors que seul le plateau a bougé */
        if (ok === "muet") s.last = Date.now();
        return late ? this.commit(true, late === "plateau" ? 0 : undefined) : undefined;
      }
      if (typeof ok === "object") {
        /* { say } : réponse à ce seul téléphone ; { give, id } : fichier demandé ; { keep } : fichiers à ranger avec le nouvel état */
        const { say, give, id: file, keep, later } = ok;
        if (later) {   /* les autres messages continuent d'arriver pendant l'attente ; la partie peut avoir changé au retour */
          const g = s.g; s.last = Date.now(); await this.commit(true);
          const r = await game.later(this.env, later, (n, max) => this.env.SALON.get(this.env.SALON.idFromName("atelier")).quota(n, max));
          if (this.s?.g === g && game.done(g, later, r)) await this.commit(true);
          return;
        }
        if (keep) { this.ctx.storage.put(keep); ok = true; }
        else {
          const d = give && await this.ctx.storage.get(give);
          if (say || d !== undefined) try { ws.send(JSON.stringify(say || { t: "file", id: file, d })); } catch { /* en cours de fermeture */ }
          return late && this.s ? this.commit(true) : undefined;
        }
      }
      if (ok === "moi" && late) ok = true;
      if (ok) s.last = Date.now();
      if (ok === true) return this.commit(true);
    }
    if (!ok || ok === "moi") return this.send(ws);   /* geste refusé, arrivé trop tard, ou sans effet pour les autres */
    s.last = Date.now();
    await this.commit();
  }

  /** Entrée dans le salon, ou retour d'un téléphone déjà connu grâce à son jeton secret. */
  async hello(ws, m) {
    const s = this.s;
    if (typeof m.token !== "string" || !/^[\w-]{20,64}$/.test(m.token)) return this.refuse(ws, "inconnu");
    let p = s.players.find(x => x.token === m.token);
    if (!p) {
      const name = GAMES[s.game].names?.[s.players.length] ?? String(m.name ?? "").replace(/[\p{C}\s]+/gu, " ").trim().slice(0, 16).trim();
      if (m.back) return this.refuse(ws, "parti");   /* retour automatique d'un joueur retiré entre-temps */
      if (!name) return this.refuse(ws, "prenom");
      if (s.g) return this.refuse(ws, "commence");
      if (s.players.length >= GAMES[s.game].max) return this.refuse(ws, "complet");
      if (s.players.some(x => x.name.toLowerCase() === name.toLowerCase())) return this.refuse(ws, "pris");
      p = { id: crypto.randomUUID(), token: m.token, name, off: 0 };
      s.players.push(p); s.owner ??= p.id;
    }
    this.socketsOf(p.id, ws).forEach(w => this.refuse(w, "ailleurs"));
    ws.serializeAttachment({ id: p.id, at: Date.now() });
    p.off = 0; s.last = Date.now(); this.presence(p, true);
    await this.ctx.storage.setAlarm(Date.now() + CHECK);
    await this.commit();
  }

  async leave(ws, i) {
    const s = this.s, [p] = s.g ? [s.players[i]] : s.players.splice(i, 1);
    ws.serializeAttachment({ id: null, at: Date.now() });
    try { ws.close(1000, "parti"); } catch { /* déjà fermé */ }
    if (s.g) { GAMES[s.game].drop(s.g, i); p.off = Date.now(); p.token = ""; }   /* la place reste, pour les scores */
    else this.rename();
    const here = s.players.filter(x => x.token);
    if (!here.length) return this.wipe();
    if (s.owner === p.id) s.owner = (here.find(x => !x.off) || here[0]).id;
    s.last = Date.now();
    await this.commit();
  }

  async webSocketClose(ws) {
    try { ws.close(); } catch { /* déjà fermé */ }
    await this.gone(ws, Date.now());
  }
  async webSocketError(ws) { await this.gone(ws, Date.now()); }
  async gone(ws, at) {
    const id = ws.deserializeAttachment()?.id, p = id && this.s?.players.find(x => x.id === id);
    if (!p || p.off || this.socketsOf(id, ws).length) return;
    p.off = at; this.presence(p, false);
    await this.commit();
  }

  /** Repère les téléphones en veille (ils ne préviennent pas) et efface les salons abandonnés. */
  async alarm() {
    const s = this.s, now = Date.now();
    if (!s) return;
    for (const w of this.ctx.getWebSockets()) {
      const a = w.deserializeAttachment(), seen = Math.max(a?.at || 0, this.ctx.getWebSocketAutoResponseTimestamp(w)?.getTime() || 0);
      if (now - seen < SEEN) continue;
      await this.gone(w, seen);
      try { w.close(4001, "veille"); } catch { /* déjà fermé */ }
    }
    const online = s.players.some(p => !p.off), left = Math.max(s.last, ...s.players.map(p => p.off || 0));
    if (now - s.last > IDLE || (!online && now - left >= EMPTY)) return this.wipe();
    await this.ctx.storage.setAlarm(online ? now + CHECK : left + EMPTY);
  }

  async wipe() {
    this.s = null; this.arm();
    this.ctx.getWebSockets().forEach(w => this.refuse(w, "inconnu"));
    await this.ctx.storage.deleteAlarm();
    await this.ctx.storage.deleteAll();
  }
}
