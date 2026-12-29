/*
 * L'Équipage : les huit postes du dirigeable et leurs commandes.
 * t : "s" interrupteur (say = [phrase pour l'état 0, phrase pour l'état 1], w = [mot 0, mot 1])
 *     "l" levier de 1 à 4 (say + " 3")          "c" molette à mots (say + " « mot »", w = les mots)
 *     "p" bouton à pousser une fois (say)        "m" pompe à actionner un nombre exact de fois (say + " 4 fois")
 * Les noms se ressemblent d'un poste à l'autre, exprès : il faut bien articuler.
 */
const s = (n, off, on, w) => ({ n, t: "s", say: [off, on], w });
const l = (n, say) => ({ n, t: "l", say });
const c = (n, say, w) => ({ n, t: "c", say, w });
const p = (n, say) => ({ n, t: "p", say });
const m = (n, say) => ({ n, t: "m", say });

export const POSTES = [
  { id: "chaudiere", name: "La chaudière", c: [
    l("Grosse soupape", "Mets la grosse soupape sur"),
    s("Clapet à vapeur", "Ferme le clapet à vapeur", "Ouvre le clapet à vapeur", ["Fermé", "Ouvert"]),
    m("Soufflet", "Actionne le soufflet"),
    c("Feu", "Règle le feu sur", ["Tisane", "Friture", "Volcan"]),
    p("Sifflet à vapeur", "Fais hurler le sifflet à vapeur"),
    l("Pression", "Monte ou baisse la pression sur"),
    s("Tuyau qui tousse", "Débranche le tuyau qui tousse", "Branche le tuyau qui tousse", ["Débranché", "Branché"]),
    m("Pelle à charbon", "Donne des coups de pelle à charbon,")
  ] },
  { id: "gouvernail", name: "Le gouvernail", c: [
    c("Cap", "Mets le cap sur", ["La lune", "Le clocher", "Chez mamie"]),
    l("Gouvernail", "Tourne le gouvernail sur"),
    p("Corne de brume", "Sonne la corne de brume"),
    s("Pilote automatique", "Coupe le pilote automatique", "Lance le pilote automatique", ["Coupé", "Lancé"]),
    l("Inclinaison", "Règle l’inclinaison sur"),
    m("Rétroviseur", "Essuie le rétroviseur"),
    s("Frein à nuages", "Desserre le frein à nuages", "Serre le frein à nuages", ["Desserré", "Serré"]),
    c("Boussole", "Bloque la boussole sur", ["Nord", "Presque nord", "Aucune idée"])
  ] },
  { id: "ballon", name: "Le ballon", c: [
    m("Pompe à gaz", "Pompe le gaz"),
    s("Grande valve", "Ferme la grande valve", "Ouvre la grande valve", ["Fermée", "Ouverte"]),
    l("Gonflage", "Règle le gonflage sur"),
    p("Rustine", "Colle une rustine"),
    c("Couture", "Passe la couture au point", ["Droit", "Zigzag", "Tricot"]),
    s("Petite valve", "Ferme la petite valve", "Ouvre la petite valve", ["Fermée", "Ouverte"]),
    l("Tension des câbles", "Règle la tension des câbles sur"),
    m("Lest", "Jette des sacs de lest,")
  ] },
  { id: "cuisine", name: "La cuisine", c: [
    l("Grosse soupière", "Mets la grosse soupière sur"),
    c("Menu", "Affiche au menu", ["Soupe", "Resoupe", "Dessert"]),
    p("Cloche du dîner", "Sonne la cloche du dîner"),
    s("Four", "Éteins le four", "Allume le four", ["Éteint", "Allumé"]),
    m("Moulin à poivre", "Tourne le moulin à poivre"),
    s("Couvercle", "Enlève le couvercle", "Pose le couvercle", ["Enlevé", "Posé"]),
    l("Piment", "Dose le piment sur"),
    c("Cafetière", "Règle la cafetière sur", ["Chaussette", "Serré", "Décollage"])
  ] },
  { id: "vigie", name: "La vigie", c: [
    c("Longue-vue", "Pointe la longue-vue vers", ["L’horizon", "Le sol", "Les voisins"]),
    s("Phare", "Éteins le phare", "Allume le phare", ["Éteint", "Allumé"]),
    l("Zoom", "Règle le zoom sur"),
    p("Fusée de détresse", "Tire la fusée de détresse"),
    m("Jumelles", "Nettoie les jumelles"),
    s("Parapluie", "Ferme le parapluie", "Ouvre le parapluie", ["Fermé", "Ouvert"]),
    c("Girouette", "Tourne la girouette vers", ["Le coq", "Le renard", "La poule"]),
    l("Paratonnerre", "Déplie le paratonnerre sur")
  ] },
  { id: "soute", name: "La soute", c: [
    s("Trappe", "Ferme la trappe", "Ouvre la trappe", ["Fermée", "Ouverte"]),
    m("Treuil", "Donne des tours de treuil,"),
    l("Tapis roulant", "Mets le tapis roulant sur"),
    c("Chèvre", "Installe la chèvre", ["Devant", "Derrière", "Au hamac"]),
    p("Bagage suspect", "Tape sur le bagage suspect"),
    l("Ballast", "Règle le ballast sur"),
    s("Filet", "Détends le filet", "Tends le filet", ["Détendu", "Tendu"]),
    m("Souris", "Chasse les souris")
  ] },
  { id: "radio", name: "La radio", c: [
    c("Fréquence", "Cale la fréquence sur", ["Météo", "Accordéon", "Friture"]),
    l("Volume", "Mets le volume sur"),
    m("Morse", "Tape en morse"),
    s("Micro", "Coupe le micro", "Ouvre le micro", ["Coupé", "Ouvert"]),
    p("Bouton S.O.S.", "Appuie sur le bouton S.O.S."),
    s("Antenne", "Baisse l’antenne", "Lève l’antenne", ["Baissée", "Levée"]),
    l("Écho", "Règle l’écho sur"),
    c("Pigeon", "Envoie le pigeon", ["À Paris", "À Rio", "Se coucher"])
  ] },
  { id: "infirmerie", name: "L’infirmerie", c: [
    p("Pansement", "Colle un pansement"),
    l("Sirop", "Dose le sirop sur"),
    s("Ventilateur", "Arrête le ventilateur", "Démarre le ventilateur", ["Arrêté", "Démarré"]),
    c("Remède", "Prépare comme remède", ["Tisane", "Ventouses", "Bisou"]),
    m("Stéthoscope", "Souffle sur le stéthoscope"),
    l("Thermomètre", "Secoue le thermomètre jusqu’à"),
    s("Rideau", "Tire le rideau", "Ouvre le rideau", ["Tiré", "Ouvert"]),
    m("Compte-gouttes", "Presse le compte-gouttes")
  ] }
];

/** La phrase à crier pour mettre la commande c sur la valeur v. */
export function phrase(c, v) {
  if (c.t === "s") return c.say[v];
  if (c.t === "l") return `${c.say} ${v}`;
  if (c.t === "c") return `${c.say} « ${c.w[v]} »`;
  if (c.t === "m") return `${c.say} ${v} fois`;
  return c.say;
}
