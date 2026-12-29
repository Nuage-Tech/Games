/*
 * L'Enquête : les affaires. Textes seulement, les règles sont dans enquete.js.
 * lieux : le premier est le lieu du vol, où personne d'autre que le voleur n'était à l'heure du vol. n : nom, a : « au bar », de : « du bar ».
 * methodes et caches : n = nom, i = deux indices différents qui y mènent (chacun existe donc en double).
 * signes : trois signes, deux valeurs chacun. Huit suspects au plus, donc trois signes désignent une seule personne.
 * secrets : à la troisième personne de l'imparfait (la page du joueur les passe à « tu »), sans nommer de lieu pour ne jamais contredire un emploi du temps.
 * vides : fausses pistes, vraies mais sans rapport avec le vol.
 */
export const HEURES = ["20 h", "21 h", "22 h"];
const L = (id, n, a, de) => ({ id, n, a, de }), C = (n, ...i) => ({ n, i });

export const AFFAIRES = [
{
  id: "hotel", titre: "Le saphir du Grand Hôtel", objet: "le saphir de la Baronne",
  intro: "Cette nuit, au Grand Hôtel, le saphir de la Baronne a disparu de sa suite. La neige bloque les portes : le voleur est forcément l’un de vous.",
  lieux: [L("suite", "La suite de la Baronne", "dans la suite de la Baronne", "de la suite de la Baronne"), L("bar", "Le bar", "au bar", "du bar"), L("cuisine", "La cuisine", "à la cuisine", "de la cuisine"), L("biblio", "La bibliothèque", "à la bibliothèque", "de la bibliothèque"),
    L("serre", "Le jardin d’hiver", "au jardin d’hiver", "du jardin d’hiver"), L("linge", "La blanchisserie", "à la blanchisserie", "de la blanchisserie"), L("hall", "La réception", "à la réception", "de la réception")],
  suspects: ["Comtesse Brumeval", "Colonel Tonnerre", "Docteur Cumulus", "Chef Soufflé", "Professeur Zéphyr", "Madame Giboulée", "Maître Grésil", "Lady Mistral"],
  heure: ["La montre de la Baronne est tombée pendant le vol. Elle s’est arrêtée à {h}.", "Le voisin du dessous a entendu un tiroir claquer dans la suite, à {h} pile."],
  methodes: [C("Un passe-partout", "Le passe-partout de l’étage manque sur le tableau des clés.", "La serrure de la suite porte des traces de cire fraîche : on a copié la clé."),
    C("Le monte-plats", "Les cordes du monte-plats sont usées, comme après une charge bien trop lourde.", "Un bouton de manteau est resté coincé dans le monte-plats."),
    C("Le balcon", "Des pas dans la neige traversent le balcon de la suite.", "Une corde de rideaux pend au balcon de la suite."),
    C("Un faux garçon d’étage", "Une veste de garçon d’étage a été rendue avec une moustache postiche dans la poche.", "La Baronne se souvient d’un plateau de thé qu’elle n’avait jamais commandé."),
    C("Un somnifère", "Il manque une dose de sirop pour dormir dans l’armoire à pharmacie.", "La tisane de la Baronne sent le sirop pour dormir."),
    C("Un passage secret", "Le grand tableau du couloir pivote : derrière, il y a un passage.", "De la poussière de vieux mur recouvre le tapis, au pied de la cheminée de la suite.")],
  caches: [C("Dans le piano", "Le piano sonne faux depuis hier : quelque chose touche les cordes.", "On a retrouvé une touche de piano dévissée."),
    C("Dans le pot du palmier", "La terre du palmier vient d’être retournée.", "Quelqu’un a emprunté une petite pelle, et l’a rendue pleine de terre de palmier."),
    C("Dans la pièce montée", "Le pâtissier jure que sa pièce montée penche plus qu’hier.", "Un doigt a creusé la crème de la pièce montée, puis l’a rebouchée."),
    C("Dans l’ours empaillé", "L’ours empaillé a une couture toute neuve.", "Un peu de paille est tombé, juste sous l’ours empaillé."),
    C("Dans l’horloge", "La grande horloge a pris du retard : un objet gêne son balancier.", "Il y a des traces de doigts à l’intérieur de la vitre de l’horloge."),
    C("Dans un carton à chapeau", "Un carton à chapeau pèse bien plus lourd que son chapeau.", "Le ruban d’un carton à chapeau a été refait à la hâte.")],
  signes: [
    { v: ["Main gauche", "Main droite"], d: ["est gaucher", "est droitier"], i: [["Le voleur a signé un faux reçu. L’encre a bavé, comme chez les gauchers.", "Le tiroir a été forcé de la main gauche."], ["Le voleur a griffonné un plan de la suite, de la main droite.", "La trace de gant sur le coffret est celle d’une main droite."]] },
    { v: ["Parfum de lavande", "Odeur de tabac"], d: ["sent la lavande", "sent le tabac"], i: [["Les rideaux de la suite sentent la lavande.", "Un mouchoir parfumé à la lavande traînait près du coffret."], ["Il reste une odeur de tabac dans l’armoire de la suite.", "Il y a un peu de cendre de tabac au fond du coffret vide."]] },
    { v: ["Talons ferrés", "Semelles souples"], d: ["porte des talons ferrés", "porte des semelles souples"], i: [["Le parquet de la suite est marqué par des talons ferrés.", "Un client a entendu claquer des talons ferrés, puis plus rien."], ["Personne n’a entendu le moindre pas : le voleur a des semelles souples.", "Une semelle souple a laissé une trace mate sur le parquet ciré."]] }],
  secrets: ["lisait le courrier du directeur", "remplaçait le champagne par du cidre", "trichait à une réussite, tout en se félicitant", "glissait douze petites cuillères dans sa manche", "écrivait une lettre d’amour à la Baronne", "répétait son faux accent devant un miroir", "mangeait le gâteau d’anniversaire d’un autre client", "changeait son nom sur le registre"],
  vides: ["Le chat de l’hôtel dort dans une soupière. Il n’a rien vu.", "Un billet de tombola : numéro 47, perdant.", "Une liste de courses : beurre, œufs, courage.", "Quelqu’un a écrit « Vive les nuages » dans la buée du miroir.", "Une chaussette seule, propre et triste."]
},
{
  id: "bateau", titre: "Le perroquet de la Reine des Brumes", objet: "le perroquet d’or du Commandant",
  intro: "En pleine mer, sur le paquebot Reine des Brumes, le perroquet d’or du Commandant s’est envolé de sa cabine. Personne n’a quitté le navire : le voleur est l’un de vous.",
  lieux: [L("cabine", "La cabine du Commandant", "dans la cabine du Commandant", "de la cabine du Commandant"), L("pont", "Le pont supérieur", "sur le pont supérieur", "du pont supérieur"), L("machines", "La salle des machines", "à la salle des machines", "de la salle des machines"), L("bal", "La salle de bal", "à la salle de bal", "de la salle de bal"),
    L("radio", "Le poste radio", "au poste radio", "du poste radio"), L("cale", "La cale", "dans la cale", "de la cale"), L("resto", "Le restaurant", "au restaurant", "du restaurant")],
  suspects: ["Duchesse d’Écume", "Capitaine Ressac", "Docteur Bouée", "Mademoiselle Corail", "Professeur Alizé", "Monsieur Bastingage", "Tante Marée", "Baron Goémon"],
  heure: ["Le journal de bord note des coups sourds chez le Commandant, à {h}.", "La pendule de la cabine a été renversée pendant le vol. Elle marque {h}."],
  methodes: [C("Par le hublot", "Le hublot de la cabine est resté ouvert, et le tapis est trempé.", "Une échelle de corde sèche, juste au-dessus du hublot de la cabine."),
    C("Un faux exercice d’alerte", "La sirène d’alerte a sonné sans que personne n’en donne l’ordre.", "Tous les gilets de sauvetage sont sortis, alors qu’il n’y avait aucun danger."),
    C("Le conduit d’aération", "La grille d’aération de la cabine ne tient plus que par une vis.", "Quelqu’un a laissé des traces de genoux dans le conduit d’aération."),
    C("Une fausse invitation", "Le Commandant a reçu une invitation à un dîner qui n’existait pas.", "On a retrouvé trois brouillons d’une fausse invitation au nom du Commandant."),
    C("Un chariot à linge", "Un chariot à linge a disparu, puis est revenu avec une plume dorée dedans.", "Des traces de roulettes vont tout droit de la cabine à la lingerie."),
    C("Le double de la clé", "Le second a prêté son double de la clé, et ne sait plus à qui.", "La clé de réserve de la cabine est revenue toute graisseuse.")],
  caches: [C("Dans un canot de sauvetage", "La bâche d’un canot de sauvetage est nouée à l’envers.", "Un canot de sauvetage penche, alors qu’il devrait être vide."),
    C("Dans le tuba de l’orchestre", "Le tuba ne sort plus qu’un tout petit pouet.", "Le tubiste jure que son tuba a pris du poids."),
    C("Dans un tonneau de harengs", "Un tonneau de harengs a été refermé avec des clous neufs.", "Une plume dorée flotte dans la saumure des harengs."),
    C("Dans la cheminée de secours", "La cheminée de secours fait un drôle de bruit quand le vent souffle.", "Il y a de la suie fraîche au pied de la cheminée de secours."),
    C("Dans une malle à double fond", "Une malle paraît bien plus profonde dehors que dedans.", "On a retrouvé le mode d’emploi d’une malle à double fond."),
    C("Dans la baignoire du médecin", "Le médecin ne peut plus prendre son bain : « occupé », dit la pancarte.", "La baignoire du médecin est pleine de mousse, mais l’eau est froide depuis longtemps.")],
  signes: [
    { v: ["Laine bleue", "Lin blanc"], d: ["porte de la laine bleue", "porte du lin blanc"], i: [["Un brin de laine bleue est accroché au perchoir.", "Une maille de laine bleue est restée dans la porte de la cabine."], ["Un fil de lin blanc est pris dans la serrure de la cabine.", "Un bout de lin blanc est resté sous le perchoir."]] },
    { v: ["Croque de la réglisse", "Croque de la menthe"], d: ["croque de la réglisse", "croque de la menthe"], i: [["Un bâton de réglisse mâchonné traînait dans la cabine.", "Les traces de doigts sur le perchoir collent, et sentent la réglisse."], ["Un papier de bonbon à la menthe est tombé sous le perchoir.", "L’air de la cabine sentait la menthe fraîche."]] },
    { v: ["Nœuds marins", "Nœuds en rosette"], d: ["fait des nœuds marins", "fait des nœuds en rosette"], i: [["Le rideau du perchoir a été rattaché avec un vrai nœud marin.", "Le voleur a ficelé son paquet avec un nœud marin : il reste un bout de corde."], ["Le rideau du perchoir a été rattaché avec une jolie rosette.", "Le voleur a ficelé son paquet avec une rosette : il reste un bout de ruban."]] }],
  secrets: ["jetait par-dessus bord le discours du Commandant", "cachait son mal de mer dans un seau à glace", "voyageait sans billet, sous un faux nom", "apprenait en cachette à nager, à plat ventre sur un tabouret", "pariait sa montre sur une course de crabes", "buvait le rhum réservé aux baptêmes", "écrivait de fausses cartes postales des Tropiques", "donnait des leçons de danse sans savoir danser"],
  vides: ["Une mouette a pondu dans la casquette du second.", "Une bouteille à la mer, avec un mot : « Bonjour ».", "Une carte au trésor. C’est le plan des toilettes.", "Le bulletin météo : brume, puis brume.", "Une palme de plongée, pied gauche seulement."]
},
{
  id: "theatre", titre: "Le masque du Théâtre des Nues", objet: "le masque de la Diva",
  intro: "Un soir de première au Théâtre des Nues, le masque de la Diva a disparu de sa loge. Les portes étaient fermées à clé : le voleur est l’un de vous.",
  lieux: [L("loge", "La loge de la Diva", "dans la loge de la Diva", "de la loge de la Diva"), L("scene", "La scène", "sur la scène", "de la scène"), L("fosse", "La fosse d’orchestre", "dans la fosse d’orchestre", "de la fosse d’orchestre"), L("costumes", "L’atelier des costumes", "à l’atelier des costumes", "de l’atelier des costumes"),
    L("balcon", "Le grand balcon", "au grand balcon", "du grand balcon"), L("grenier", "Le grenier aux décors", "au grenier aux décors", "du grenier aux décors"), L("foyer", "Le foyer", "au foyer", "du foyer")],
  suspects: ["Ténor Cirrus", "Marquise des Coulisses", "Maestro Trémolo", "Mademoiselle Entrechat", "Monsieur Rideau", "Madame Réplique", "Critique Vinaigre", "Oncle Trapèze"],
  heure: ["Le régisseur a noté une panne de lumière dans la loge, à {h}.", "Le souffleur a entendu la porte de la loge grincer, à {h}."],
  methodes: [C("Une trappe", "Une trappe s’ouvre juste sous le tapis de la loge.", "Les charnières d’une vieille trappe viennent d’être huilées."),
    C("Un costume de fantôme", "Un drap de fantôme a été rendu avec deux trous de trop.", "L’habilleuse a vu passer un fantôme. Il lui a dit « pardon »."),
    C("Les poulies du décor", "Une poulie du décor a servi : la corde est encore tiède.", "Un sac de sable a été déplacé pour équilibrer les poulies."),
    C("Un bouquet piégé", "Un énorme bouquet de la loge fait éternuer tout le monde : il est plein de poivre.", "Le fleuriste n’a jamais livré le bouquet reçu par la Diva."),
    C("Une fausse affiche", "Une affiche annonce une séance d’autographes qui n’a jamais existé.", "La colle est encore fraîche derrière l’affiche de la fausse séance d’autographes."),
    C("Un sosie de la Diva", "Le portier a salué la Diva deux fois, à une minute d’écart.", "Une perruque comme celle de la Diva a servi : elle est encore pleine d’épingles.")],
  caches: [C("Dans la contrebasse", "La contrebasse a un drôle de bruit de grelot.", "Quelqu’un a dévissé, puis revissé, le dos de la contrebasse."),
    C("Dans le lustre", "Le grand lustre penche d’un côté depuis ce soir.", "Une échelle est restée ouverte, juste sous le grand lustre."),
    C("Dans le dragon en carton", "Le dragon en carton ne ferme plus la gueule.", "De la colle fraîche brille sur le ventre du dragon en carton."),
    C("Dans la machine à fumée", "La machine à fumée tousse et ne fume plus.", "Il manque le filtre de la machine à fumée, comme pour faire de la place."),
    C("Dans le trou du souffleur", "Le souffleur se plaint : il n’a plus de place pour ses genoux.", "Une planche du trou du souffleur sonne creux."),
    C("Dans un tambour", "Un tambour ne résonne plus du tout.", "La peau d’un tambour a été retendue ce soir.")],
  signes: [
    { v: ["Poudre blanche", "Poudre dorée"], d: ["porte de la poudre blanche", "porte de la poudre dorée"], i: [["Une trace de poudre blanche barre le miroir de la loge.", "La poignée de la loge est couverte de poudre blanche."], ["Une trace de poudre dorée barre le miroir de la loge.", "La poignée de la loge brille : de la poudre dorée."]] },
    { v: ["Cape à plumes", "Cape à paillettes"], d: ["porte une cape à plumes", "porte une cape à paillettes"], i: [["Une plume de cape est restée dans la porte de la loge.", "Le chat du théâtre joue avec une plume de cape, trouvée dans la loge."], ["Trois paillettes de cape brillent sur le tapis de la loge.", "Il y a des paillettes de cape au fond du coffret vide."]] },
    { v: ["Fredonne dans les graves", "Fredonne dans les aigus"], d: ["fredonne dans les graves", "fredonne dans les aigus"], i: [["On a entendu fredonner dans la loge : une voix très grave.", "Le voleur a fait trembler un verre, tant il fredonnait dans les graves."], ["On a entendu fredonner dans la loge : une voix très aiguë.", "Le voleur a fêlé un verre, tant il fredonnait dans les aigus."]] }],
  secrets: ["dormait debout derrière un rideau", "écrivait une critique féroce avant d’avoir vu la pièce", "mettait du sucre dans la trompette", "revendait de faux autographes de la Diva", "imitait la Diva devant un porte-manteau", "mangeait les fruits en cire du décor, par erreur", "coupait son nom dans la liste des retardataires", "payait trois spectateurs pour applaudir"],
  vides: ["Un programme de 1912, avec une moustache dessinée dessus.", "Un sandwich entamé, oublié par un figurant.", "La moitié d’un ticket de vestiaire : numéro 8.", "Un poème sur les nuages, jamais terminé.", "Une chaussure de danse qui cherche sa sœur."]
}
];
