/*
 * Le Grand Marché : marchandises et nouvelles du port.
 * u : une unité, au singulier et au pluriel. up / down : nouvelles qui font monter / baisser le prix, par force (1, 2, 3), deux pour chacune.
 * L'effet chiffré est ajouté par le jeu : ne pas l'écrire dans la phrase.
 */
export const GOODS = [
  { id: "safran", n: "Safran", le: "le safran", u: ["sac de safran", "sacs de safran"],
    up: [["Un cuisinier célèbre en met partout.", "Les teinturiers passent commande."], ["Le gouverneur donne un banquet.", "La récolte a pris du retard."], ["Des sauterelles ont dévoré les champs.", "La princesse se marie et veut tout en jaune."]],
    down: [["Une caravane arrive avec quelques sacs.", "Les cuisiniers préfèrent le poivre, cette saison."], ["La récolte est excellente.", "On a trouvé du faux safran sur un étal."], ["Trois caravanes arrivent en même temps.", "Une recette au safran a rendu toute la ville malade."]] },
  { id: "soie", n: "Soie", le: "la soie", u: ["rouleau de soie", "rouleaux de soie"],
    up: [["Les rubans reviennent à la mode.", "Un tailleur ouvre sa boutique."], ["Le théâtre refait tous ses costumes.", "Les vers à soie font la grève."], ["La reine commande cent robes.", "L’entrepôt de soie a brûlé."]],
    down: [["Un petit navire de soie accoste.", "Il fait trop chaud pour s’habiller."], ["La mode est au coton.", "Les mites ont visité un entrepôt."], ["Une flotte entière de soie entre au port.", "La reine ne porte plus que du lin."]] },
  { id: "the", n: "Thé", le: "le thé", u: ["boîte de thé", "boîtes de thé"],
    up: [["Il pleut, tout le monde veut du thé.", "Un salon de thé ouvre sur le quai."], ["Un médecin en prescrit à toute la ville.", "Un navire de thé a du retard."], ["Un navire de thé a coulé au large.", "Le sultan invite dix mille personnes à goûter."]],
    down: [["Un marin en vend sous le manteau.", "La ville découvre le café."], ["Un navire de thé arrive.", "Le thé de cette année a un goût de poisson."], ["Dix navires de thé attendent au large.", "Le thé est interdit dans les tavernes."]] },
  { id: "perles", n: "Perles", le: "les perles", pl: true, u: ["perle", "perles"],
    up: [["Une chanteuse en porte trois rangs.", "Un bijoutier prépare sa vitrine."], ["La mer est mauvaise, les plongeurs restent à terre.", "Un prince cherche un cadeau."], ["Un monstre marin garde les huîtres.", "La couronne royale est à refaire."]],
    down: [["Un plongeur a eu de la chance.", "Les bijoutiers partent en vacances."], ["Les huîtres sont généreuses, cette saison.", "Des perles en sucre trompent les clients."], ["On a découvert une lagune pleine de perles.", "Le trésor d’un pirate est vendu aux enchères."]] },
  { id: "verre", n: "Verre", le: "le verre", u: ["verre", "verres"],
    up: [["Un opticien fait ses réserves.", "Une taverne a tout cassé hier soir."], ["Le phare veut de nouvelles lentilles.", "Un souffleur de verre a le hoquet."], ["La grêle a brisé toutes les fenêtres.", "Le palais se construit une serre géante."]],
    down: [["Un nouvel atelier allume son four.", "Les tavernes servent dans du bois."], ["Les ateliers ont trop produit.", "Un navire de vases accoste sans casse."], ["Une verrerie en faillite brade tout.", "Un éléphant a fait fuir tous les clients."]] }
];
