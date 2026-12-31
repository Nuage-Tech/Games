/*
 * Statistiques centrales : comptage anonyme, notes des jeux, codes joueurs et tableau de bord.
 *   jours     par jour et par jeu, des totaux seulement : aucun prénom, aucun identifiant
 *   notes     par jeu, combien de 1, 2, 3, 4 et 5 étoiles
 *   joueurs   un code joueur : son empreinte (jamais le code), un pseudo, une couleur
 *   parties   les parties de ce joueur, sans le nom des autres
 * Toute modification de cette liste doit être reportée sur la page donnees.html.
 *   env.TABLEAU_CLE   clé du tableau de bord : un secret renseigné dans Cloudflare, 12 caractères au moins, jamais ici
 */
import { JEUX } from "./avis.js";

export const TAILLE = 200_000;            /* corps d'une requête, en caractères */
const JOUR = 864e5, OUBLI = 730 * JOUR;   /* un code sans partie ni lecture depuis 24 mois est effacé */
const LOT = 200, PAGE = 500, MAX = 3000;  /* parties reçues, renvoyées, gardées */
const PAR_HEURE = 300, ESSAIS = 20;       /* requêtes et codes ou clés faux acceptés par connexion */
const LIGNES = 10_000, LIGNES_JOUR = 60_000;   /* lignes écrites par connexion et par heure, puis en tout et par jour. L'offre gratuite en permet 100 000, salons compris. */
const LETTRES = "BCDFGHJKMNPQRSTVWXZ23456789";  /* sans voyelle ni signe ambigu : 12 signes, 57 bits */

const own = (o, k) => typeof k === "string" && Object.hasOwn(o, k);
const entier = (n, a, b) => Number.isInteger(n) && n >= a && n <= b;
const nom = v => typeof v === "string" ? v.replace(/[\p{C}\s]+/gu, " ").trim().slice(0, 16).trim() : "";
const hex = async t => [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(t)))].map(b => b.toString(16).padStart(2, "0")).join("");

export function nouveauCode() {
  let s = "";
  while (s.length < 12) for (const b of crypto.getRandomValues(new Uint8Array(16))) if (b < 243 && s.length < 12) s += LETTRES[b % 27];   /* 243 = 9 × 27 : tirage équitable */
  return s;
}
/** Code tel qu'il a été tapé → 12 signes, ou "" s'il ne peut pas exister. */
export const propre = c => { const s = typeof c === "string" ? c.toUpperCase().replace(/[\s-]/g, "") : ""; return s.length === 12 && [...s].every(x => LETTRES.includes(x)) ? s : ""; };

/** Partie reçue → { id, g, t, m }, ou null. m : mesures, des nombres positifs seulement. */
export function partie(e, now) {
  if (!e || typeof e !== "object" || typeof e.id !== "string" || !/^[\w-]{6,44}$/.test(e.id) || !own(JEUX, e.g) || !entier(e.t, 1.5e12, now + JOUR)) return null;
  const m = e.m; if (!m || typeof m !== "object" || Array.isArray(m)) return null;
  const k = Object.keys(m); if (k.length > 80 || !k.every(x => x.length < 60 && x !== "__proto__" && Number.isFinite(m[x]) && m[x] >= 0)) return null;
  return { id: e.id, g: e.g, t: e.t, m: JSON.stringify(m) };
}

/** Requête → [statut, réponse]. Le code et la clé sont remplacés ici par leur empreinte ; la suite ne les voit pas. */
export async function demande(path, req, env) {
  const raw = await req.text(); if (raw.length > TAILLE) return [413, { error: "long" }];
  let m; try { m = JSON.parse(raw); } catch { return [400, { error: "incomplet" }]; }
  if (!m || typeof m !== "object") return [400, { error: "incomplet" }];
  let quoi = path.slice(1), code;
  if (quoi === "tableau") {
    if (!env.TABLEAU_CLE || env.TABLEAU_CLE.length < 12) return [503, { error: "ferme" }];
    m = { jours: m.jours, ok: typeof m.cle === "string" && await hex("cle|" + m.cle) === await hex("cle|" + env.TABLEAU_CLE) };
  } else if (quoi !== "mesures") {
    if (quoi === "joueurs" && m.code === undefined) { quoi = "creer"; code = nouveauCode(); } else code = propre(m.code);
    m = { ...m, code: undefined, id: code && await hex("joueur|" + code) };
  }
  const r = await env.REGISTRE.get(env.REGISTRE.idFromName("registre")).faire(quoi, m, req.headers.get("CF-Connecting-IP") || "local");
  if (quoi === "creer" && r[0] === 200) r[1].code = code;
  return r;
}

export class Carnet {
  /** sql(requête, …valeurs) renvoie les lignes. */
  constructor(sql) {
    this.sql = sql; this.qui = new Map(); this.deja = new Set(); this.jour = 0; this.ecrit = 0;
    sql("CREATE TABLE IF NOT EXISTS jours (jour TEXT, jeu TEXT, lancees INTEGER DEFAULT 0, finies INTEGER DEFAULT 0, joueurs INTEGER DEFAULT 0, groupes INTEGER DEFAULT 0, secondes INTEGER DEFAULT 0, chronos INTEGER DEFAULT 0, PRIMARY KEY (jour, jeu)) WITHOUT ROWID");
    sql("CREATE TABLE IF NOT EXISTS notes (jeu TEXT, note INTEGER, n INTEGER, PRIMARY KEY (jeu, note)) WITHOUT ROWID");
    sql("CREATE TABLE IF NOT EXISTS joueurs (id TEXT PRIMARY KEY, pseudo TEXT, face INTEGER, v INTEGER, vu INTEGER) WITHOUT ROWID");
    sql("CREATE TABLE IF NOT EXISTS parties (joueur TEXT, id TEXT, jeu TEXT, t INTEGER, m TEXT, v INTEGER, PRIMARY KEY (joueur, id)) WITHOUT ROWID");
    sql("CREATE INDEX IF NOT EXISTS parties_v ON parties (joueur, v)");
  }

  /** Limites, en mémoire seulement : l'adresse de la connexion n'est jamais écrite, et oubliée après une heure. */
  compte(ip, now) {
    const j = Math.floor(now / JOUR); if (j !== this.jour) { this.jour = j; this.ecrit = 0; }
    if (!(now - this.purge < 6e4)) { this.purge = now; for (const [k, x] of this.qui) if (now - x.t > 36e5) this.qui.delete(k); }
    ip = ip.includes(":") ? ip.split(":").slice(0, 4).join(":") : ip;
    let k = 5381; for (const c of ip) k = (k * 33 ^ c.charCodeAt(0)) >>> 0;     /* empreinte courte : deux connexions peuvent se confondre, sans gravité */
    let x = this.qui.get(k); if (!x || now - x.t > 36e5) this.qui.set(k, x = { t: now, n: 0, faux: 0, lignes: 0 });
    return x;
  }
  /** Réserve n lignes à écrire. Renvoie false si la part est épuisée. */
  reserve(x, n) {
    if (x.lignes + n > LIGNES || this.ecrit + n > LIGNES_JOUR) return false;
    x.lignes += n; this.ecrit += n; return true;
  }

  faire(quoi, m, ip, now) {
    const x = this.compte(ip, now), trop = [429, { error: "trop" }];
    if (++x.n > PAR_HEURE || x.faux >= ESSAIS) return trop;
    if (quoi === "mesures") return this.mesures(m, x, now) || trop;
    if (quoi === "tableau") { if (!m.ok) { x.faux++; return [403, { error: "cle" }]; } return [200, this.tableau(m.jours, now)]; }
    if (quoi === "creer") {
      const pseudo = nom(m.pseudo); if (!pseudo) return [400, { error: "incomplet" }];
      if (!this.reserve(x, 1)) return trop;
      this.sql("INSERT INTO joueurs VALUES (?, ?, ?, 0, ?)", m.id, pseudo, entier(m.face, 0, 999) ? m.face : 0, now);
      return [200, { vu: 0 }];
    }
    const j = m.id && this.sql("SELECT * FROM joueurs WHERE id = ?", m.id)[0];
    if (!j) { x.faux++; return [404, { error: "inconnu" }]; }
    if (quoi === "joueurs/lire") return [200, { pseudo: j.pseudo, face: j.face, n: this.sql("SELECT COUNT(*) n FROM parties WHERE joueur = ?", j.id)[0].n }];
    if (quoi === "joueurs/effacer") { this.efface(j.id); return [200, { ok: true }]; }
    return this.echange(j, m, x, now) || trop;
  }
  efface(id) { this.sql("DELETE FROM parties WHERE joueur = ?", id); this.sql("DELETE FROM joueurs WHERE id = ?", id); }
  menage(now) { for (const { id } of this.sql("SELECT id FROM joueurs WHERE vu < ?", now - OUBLI)) this.efface(id); }

  mesures(l, x, now) {
    if (!Array.isArray(l) || !l.length || l.length > 50) return [400, { error: "incomplet" }];
    const jour = d => typeof d === "string" && /^\d{4}-\d\d-\d\d$/.test(d) && Math.abs(Date.parse(d) - now) < 31 * JOUR && Date.parse(d) < now + JOUR;
    l = l.filter(e => e && own(JEUX, e.jeu) && (e.quoi === "note" ? entier(e.note, 1, 5) : ["lancee", "finie", "duree"].includes(e.quoi) && jour(e.jour)));
    if (!l.length) return [400, { error: "incomplet" }];
    /* envoi coupé puis répété : déjà compté. Ces numéros à usage unique restent en mémoire. */
    if (this.deja.size > 20_000) this.deja.clear();
    l = l.filter(e => !/^[0-9a-f]{12}$/.test(e.i) || !this.deja.has(e.i));
    if (!this.reserve(x, l.length * 2)) return null;
    for (const e of l) if (/^[0-9a-f]{12}$/.test(e.i)) this.deja.add(e.i);
    const plus = (e, a) => this.sql(`INSERT INTO jours (jour, jeu, ${Object.keys(a)}) VALUES (?, ?, ${Object.keys(a).map(() => "?")}) ON CONFLICT DO UPDATE SET ${Object.keys(a).map(k => `${k} = ${k} + excluded.${k}`)}`, e.jour, e.jeu, ...Object.values(a));
    for (const e of l) {
      if (e.quoi === "lancee") plus(e, { lancees: 1 });
      else if (e.quoi === "finie") plus(e, entier(e.n, 1, 20) ? { finies: 1, joueurs: e.n, groupes: 1 } : { finies: 1 });
      else if (e.quoi === "duree") { if (entier(e.s, 1, 10800)) plus(e, { secondes: e.s, chronos: 1 }); }
      else {
        if (entier(e.avant, 1, 5)) this.sql("UPDATE notes SET n = n - 1 WHERE jeu = ? AND note = ? AND n > 0", e.jeu, e.avant);
        this.sql("INSERT INTO notes VALUES (?, ?, 1) ON CONFLICT DO UPDATE SET n = n + 1", e.jeu, e.note);
      }
    }
    return [200, { ok: true }];
  }

  /**
   * Un téléphone envoie ses parties nouvelles et reçoit celles des autres téléphones du joueur.
   * v numérote chaque partie écrite ; m.vu est le dernier numéro que ce téléphone connaît.
   */
  echange(j, m, x, now) {
    const l = Array.isArray(m.parties) ? m.parties.slice(0, LOT).map(e => partie(e, now)).filter(Boolean) : [], depuis = entier(m.vu, 0, j.v) ? m.vu : 0;
    const pseudo = nom(m.pseudo) || j.pseudo, face = entier(m.face, 0, 999) ? m.face : j.face;
    if (l.length && !this.reserve(x, l.length * 2)) return null;
    const page = this.sql("SELECT id, jeu g, t, m, v FROM parties WHERE joueur = ? AND v > ? ORDER BY v LIMIT ?", j.id, depuis, PAGE), suite = page.length === PAGE;
    let v = j.v;
    for (const e of l) this.sql("INSERT INTO parties VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT DO UPDATE SET t = excluded.t, m = excluded.m, v = excluded.v", j.id, e.id, e.g, e.t, e.m, ++v);
    if (l.length) this.sql("DELETE FROM parties WHERE joueur = ? AND id IN (SELECT id FROM parties WHERE joueur = ? ORDER BY t DESC LIMIT -1 OFFSET ?)", j.id, j.id, MAX);
    if (v !== j.v || pseudo !== j.pseudo || face !== j.face || now - j.vu > JOUR) this.sql("UPDATE joueurs SET pseudo = ?, face = ?, v = ?, vu = ? WHERE id = ?", pseudo, face, v, now, j.id);
    return [200, { pseudo, face, vu: suite ? page.at(-1).v : v, suite, parties: page.map(e => ({ id: e.id, g: e.g, t: e.t, m: JSON.parse(e.m) })) }];
  }

  tableau(jours, now) {
    const de = new Date(now - ((entier(jours, 1, 800) ? jours : 30) - 1) * JOUR).toISOString().slice(0, 10), notes = {};
    for (const r of this.sql("SELECT * FROM notes WHERE n > 0")) (notes[r.jeu] ??= [0, 0, 0, 0, 0])[r.note - 1] = r.n;
    return {
      de, notes, noms: JEUX, codes: this.sql("SELECT COUNT(*) n FROM joueurs")[0].n,
      jeux: this.sql("SELECT jeu, SUM(lancees) lancees, SUM(finies) finies, SUM(joueurs) joueurs, SUM(groupes) groupes, SUM(secondes) secondes, SUM(chronos) chronos FROM jours WHERE jour >= ? GROUP BY jeu", de)
    };
  }
}
