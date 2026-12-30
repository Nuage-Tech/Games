/* Bal masqué : textes et dessins. Les identifiants et les nombres suivent server/src/jeux/bal.js (npm test vérifie qu'ils correspondent). */
const CLAN={L:{n:"Lions",un:"Lion",le:"les Lions",goal:"Briser le masque de tous les Corbeaux."},C:{n:"Corbeaux",un:"Corbeau",le:"les Corbeaux",goal:"Briser le masque de tous les Lions."},S:{n:"Solitaires",un:"Solitaire",le:"les solitaires"}};
/* n : nom. hp : éclats que le masque supporte. p : pouvoir. use : libellé du pouvoir à usage unique. goal : but d'un solitaire. */
const GUESTS={
  dogaresse:{c:"L",n:"La Dogaresse",hp:11,use:"Accorder sa grâce",p:"Une fois démasquée : répare 4 fêlures sur le masque de ton choix, une seule fois."},
  capitaine:{c:"L",n:"Le Capitaine",hp:12,p:"Une fois démasqué : tes duels fêlent de 1 en plus."},
  verriere:{c:"L",n:"La Verrière",hp:9,p:"Une fois démasquée : ton masque se répare de 1 au début de chacun de tes tours."},
  gondolier:{c:"L",n:"Le Gondolier",hp:10,p:"Une fois démasqué : tu vas dans la salle que tu veux."},
  baronne:{c:"C",n:"La Baronne",hp:11,p:"Une fois démasquée : chaque duel réussi répare ton masque de 1."},
  apothicaire:{c:"C",n:"L’Apothicaire",hp:10,use:"Verser le poison",p:"Une fois démasqué : fêle de 3 le masque de ton choix, à n’importe quel étage, une seule fois."},
  faussaire:{c:"C",n:"Le Faussaire",hp:10,p:"Tant que tu es masqué : tu réponds ce que tu veux aux billets. Démasqué, tu ne peux plus mentir."},
  funambule:{c:"C",n:"La Funambule",hp:12,p:"Une fois démasquée : tu défies n’importe qui, à n’importe quel étage."},
  voleuse:{c:"S",n:"La Voleuse",hp:10,goal:"Réunir quatre objets. Tu gagnes aussitôt et le bal s’arrête.",p:"Une fois démasquée : chaque duel réussi te donne aussi un objet de ta victime."},
  bretteur:{c:"S",n:"Le Bretteur",hp:11,goal:"Briser toi-même au moins un masque, sans que le tien se brise avant la fin.",p:"Une fois démasqué : ton masque ne se fêle plus quand on contre tes duels."},
  entremetteuse:{c:"S",n:"L’Entremetteuse",hp:9,goal:"Que le masque de ton protégé tienne jusqu’à la fin, même si le tien se brise.",use:"Aider ton protégé",p:"Une fois démasquée : répare 3 fêlures sur le masque de ton protégé, une seule fois."},
  horloger:{c:"S",n:"L’Horloger",hp:10,goal:"Que ton masque ne se brise pas avant la fin, et que minuit ait sonné. Tu peux te démasquer.",use:"Arrêter le temps",p:"Une fois démasqué : personne ne peut te viser jusqu’à ton prochain tour, une seule fois. Utilisable à tout moment, sauf pendant un duel."},
  revenant:{c:"S",n:"Le Revenant",hp:9,goal:"Que ton masque soit l’un des deux premiers brisés. Fais-toi défier !",p:"Depuis la loge, tes roses et tes citrons comptent double, que tu te sois démasqué avant ou non."}
};
const ROOM={
  boudoir:{n:"Le Boudoir",d:"Envoyer un billet pour percer une identité"},
  vestiaire:{n:"Le Vestiaire",d:"Choisir un objet parmi deux"},
  bal:{n:"La Salle de bal",d:"Une surprise, bonne ou mauvaise"},
  jardin:{n:"Le Jardin d’hiver",d:"Réparer un masque de 2"},
  terrasse:{n:"La Terrasse",d:"Fêler de 2 un masque, à n’importe quel étage"},
  miroirs:{n:"La Galerie des miroirs",d:"Dérober un objet à quelqu’un"}
};
const ITEM={
  canne:{n:"Canne-épée",d:"Tes duels fêlent de 1 en plus."},eventail:{n:"Éventail de nacre",d:"Les duels te fêlent de 1 en moins."},
  cape:{n:"Cape de velours",d:"Ni la Terrasse, ni les surprises, ni les citrons ne te fêlent."},passe:{n:"Passe-partout",d:"Tu vas dans la salle que tu veux."},
  jumelles:{n:"Jumelles d’opéra",d:"Tu défies n’importe qui, à n’importe quel étage."},gant:{n:"Gant de soie",d:"Ton masque ne se fêle pas quand on contre tes duels."},
  colle:{n:"Colle d’or",d:"Quand ton masque devrait se briser, il tient à un éclat près. Ne sert qu’une fois."}
};
/* t : ce que le billet dit. w : qui il vise. e : ce qui arrive s'il tombe juste. */
const LETTER={
  criniere:{t:"Je devine une crinière.",w:"un Lion",e:"son masque se fêle de 1"},ailes:{t:"J’entends battre des ailes.",w:"un Corbeau",e:"son masque se fêle de 1"},
  solo:{t:"Vous dansez sans cavalier.",w:"un solitaire",e:"son masque se fêle de 1"},serment:{t:"Vous avez prêté serment.",w:"un Lion ou un Corbeau",e:"son masque se fêle de 1"},
  soleil:{t:"Vous craignez les plumes noires.",w:"un Lion ou un solitaire",e:"son masque se fêle de 1"},minuit:{t:"Vous évitez la lumière.",w:"un Corbeau ou un solitaire",e:"son masque se fêle de 1"},
  rugit:{t:"Rugissez donc, pour voir !",w:"un Lion",e:"son masque se fêle de 2"},plume:{t:"Vous perdez une plume !",w:"un Corbeau",e:"son masque se fêle de 2"},
  baumeL:{t:"Un baume pour un noble félin.",w:"un Lion",e:"son masque se répare de 1, ou se fêle de 1 s’il est intact"},baumeC:{t:"Un baume pour un oiseau de nuit.",w:"un Corbeau",e:"son masque se répare de 1, ou se fêle de 1 s’il est intact"},
  baumeS:{t:"Un baume pour un cœur seul.",w:"un solitaire",e:"son masque se répare de 1, ou se fêle de 1 s’il est intact"},
  cadeau:{t:"Un présent me ferait plaisir.",w:"un Lion ou un solitaire",e:"il te donne un objet, ou se fêle de 1 s’il n’en a pas"},tribut:{t:"Payez, et je me tais.",w:"un Corbeau ou un solitaire",e:"il te donne un objet, ou se fêle de 1 s’il n’en a pas"},
  epais:{t:"Votre porcelaine est bien épaisse.",w:"un masque de 11 éclats ou plus",e:"il se fêle de 1"},mince:{t:"Votre porcelaine est bien fine.",w:"un masque de 9 éclats ou moins",e:"il se fêle de 1"}
};
const SURPRISE={
  lustre:{n:"Le lustre tombe !",d:"Tous les masques de l’étage se fêlent de 1."},toast:{n:"Un toast !",d:"Tous les masques se réparent de 1."},
  valse:{n:"Une valse folle",d:"Tout le monde change de salle au hasard."},ronde:{n:"La ronde des cadeaux",d:"Chacun donne ses objets au joueur suivant."},
  tombola:{n:"La tombola",d:"Un objet gagné."},valet:{n:"Un valet bavard",d:"Il glisse un secret à l’oreille : le clan d’un invité."},
  secours:{n:"Un masque de rechange",d:"Jusqu’à 3 fêlures réparées."},traine:{n:"Un pied dans la traîne",d:"Une fêlure, et tout le monde a vu."}
};
const GEST={1:{n:"Feinte"},2:{n:"Estocade"},3:{n:"Botte secrète"}};
if(typeof module!=="undefined")module.exports={GUESTS,ROOM,ITEM,LETTER,SURPRISE};
