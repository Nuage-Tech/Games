import { DurableObject } from "cloudflare:workers";
import { Carnet } from "./registre-regles.js";

const SEMAINE = 7 * 864e5;

/** Un seul objet, nommé « registre » : compteurs, notes et codes joueurs. Séparé des salons, il ne peut pas les ralentir. */
export class Registre extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.carnet = new Carnet((q, ...a) => ctx.storage.sql.exec(q, ...a).toArray());
    ctx.blockConcurrencyWhile(async () => { if (await ctx.storage.getAlarm() === null) await ctx.storage.setAlarm(Date.now() + SEMAINE); });
  }
  faire(quoi, m, ip) { return this.ctx.storage.transactionSync(() => this.carnet.faire(quoi, m, ip, Date.now())); }
  /** Chaque semaine : efface les codes joueurs abandonnés. */
  async alarm() { this.carnet.menage(Date.now()); await this.ctx.storage.setAlarm(Date.now() + SEMAINE); }
}
