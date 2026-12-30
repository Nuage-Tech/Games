/* Les Mousses de l'espace : dessins et textes. Les numéros et identifiants sont ceux du serveur (server/src/jeux/mousses.js). */
const K="#2d1519",R=(cx,cy,r,f,x)=>`<circle cx="${cx}" cy="${cy}" r="${r}" fill="${f}" ${x||""}/>`,L=(d,c,w)=>`<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
const COLOR=["#ff8fb8","#ffd84a","#7cc8ff"],DARK=["#d64b83","#c99708","#2f86c9"];

/* ---------- Les trois espèces : de l'écume avec des yeux ---------- */
const FOAM="M-26 16q-13-3-10-16 2-10 12-11 0-15 14-17 6-1 11 4 7-9 18-3 10 5 7 16 11 2 11 14 0 11-11 13z";
const EYE=(x,y,r)=>R(x,y,r,"#fff",`stroke="${K}" stroke-width="3"`)+R(x+1,y+1,r*.45,K);
/** Portrait d'une Mousse, dans un carré de 100. */
const mousse=(s,cls)=>`<svg viewBox="-50 -52 100 100" class="${cls||""}" aria-hidden="true">${[
  /* Goulue : grande bouche */
  `${L("M-14 16v14h-7M12 16v14h7",K,5)}<path d="${FOAM}" fill="${COLOR[0]}" stroke="${K}" stroke-width="4" stroke-linejoin="round"/>${R(-22,3,4,DARK[0])}${R(26,4,4,DARK[0])}${EYE(-9,-13,8)}${EYE(11,-13,8)}<path d="M-14-1h30q-1 14-15 14T-14-1z" fill="${K}"/><path d="M-5 9q6-6 12 0-6 5-12 0z" fill="#ff5b4a"/><path d="M-8-1h6v4h-6zM5-1h6v4H5z" fill="#fff"/>`,
  /* Bondissante : pattes à ressort */
  `${L("M-12 14l-6 5 10 4-10 5 9 5M13 14l6 5-10 4 10 5-9 5",K,4)}<path d="${FOAM}" fill="${COLOR[1]}" stroke="${K}" stroke-width="4" stroke-linejoin="round" transform="translate(0-4)"/>${L("M1-32q-4-8 4-13",K,4)}${R(6,-46,4.5,"#ff5b4a",`stroke="${K}" stroke-width="3"`)}${EYE(1,-14,11)}${L("M-8 4q9 8 18 0",K,4)}${R(-20,0,4,DARK[1])}${R(23,0,4,DARK[1])}`,
  /* Collante : trois yeux et des ventouses */
  `<path d="${FOAM}" fill="${COLOR[2]}" stroke="${K}" stroke-width="4" stroke-linejoin="round"/><path d="M-26 14q-2 18 5 18t5-15q2 24 9 24t6-24q3 15 9 15t6-16q3 12 8 9t3-12z" fill="${COLOR[2]}"/>${L("M-26 15q-2 17 5 17t5-15q2 24 9 24t6-24q3 15 9 15t6-16q3 12 8 9t3-10",K,4)}${EYE(-15,-9,7)}${EYE(1,-15,7)}${EYE(17,-9,7)}${L("M-5 5h12",K,4)}`][s]}</svg>`;
/** Petite Mousse de la carte : son nombre dans le ventre, ses yeux au-dessus. */
const mini=(s,x,y)=>`<g class="mm m${s}" transform="translate(${x} ${y})">${s===0?EYE(-5,-10,4)+EYE(5,-10,4):s===1?EYE(0,-11,5):EYE(-7,-8,3.2)+EYE(0,-11,3.2)+EYE(7,-8,3.2)}<path d="M-9 9q-6-1-5-8 1-5 6-5 1-6 7-6t7 5q7 0 8 7 0 6-6 7z" fill="${COLOR[s]}" stroke="${K}" stroke-width="2.500" stroke-linejoin="round"/><text y="6"></text></g>`;

/* ---------- Douze planètes à croquer, de rayon 26 ---------- */
const disc=(f,e)=>R(0,0,26,f,`stroke="${e||K}" stroke-width="3"`),dots=(l,f,r)=>l.map(([x,y])=>R(x,y,r,f)).join("");
const seeds=l=>`<g fill="${K}">${l.map(([x,y,a])=>`<ellipse cx="${x}" cy="${y}" rx="1.700" ry="3" transform="rotate(${a} ${x} ${y})"/>`).join("")}</g>`;
const sprinkles=(l,w)=>l.map(([x,y,a,c])=>`<path d="M-3 0h6" transform="translate(${x} ${y}) rotate(${a})" stroke="${c}" stroke-width="${w||3}" stroke-linecap="round"/>`).join("");
const PLANET=[
  ["Donut",disc("#d9954f")+`<path d="M-22-3q1-19 22-19t22 19q0 8-5 7t-6 6-8 4-9 5-9-7-7-5-0-10z" fill="#ff7aa8"/>`+R(0,0,8,"#7a4224")+sprinkles([[-13,-9,20,"#fff"],[-3,-16,80,"#7fe0c3"],[9,-14,-30,"#ffd84a"],[15,-4,60,"#fff"],[-14,2,-50,"#ffd84a"],[11,9,10,"#7fe0c3"],[-6,14,-20,"#fff"]])],
  ["Pastèque",disc("#3fae5a")+R(0,0,21,"#d8f3c4")+R(0,0,18.5,"#ff5b63")+seeds([[-9,-8,20],[1,-12,0],[10,-6,-25],[-12,3,60],[11,5,-60],[-3,12,10],[6,12,-15]])],
  ["Gruyère",disc("#ffcf4d")+`<g fill="#d99a16">${R(-11,-10,5,"#d99a16")}${R(9,-13,4,"#d99a16")}${R(14,3,5.5,"#d99a16")}${R(-14,7,4,"#d99a16")}${R(1,14,5,"#d99a16")}${R(-2,-20,2.5,"#d99a16")}</g>`],
  ["Macaron",disc("#8fd6b0")+`<path d="M-26-3h52v7h-52z" fill="#fff3e2"/>`+L("M-26-4q4 4 8 0t8 0 8 0 9 0 9 0 10 0M-26 5q4-4 8 0t8 0 8 0 9 0 9 0 10 0","#5ba981",3)+L("M-15-14q6-6 14-6","#d5f5e4",4)],
  ["Gaufre",disc("#e5a24c")+`<path d="M-23-11h46M-26 0h52M-23 11h46M-11-23v46M0-26v52M11-23v46" stroke="#a9661f" stroke-width="3.500"/><path d="M-9-7l12-5 6 9-10 6z" fill="#fff0a8" stroke="#d9b02f" stroke-width="2" stroke-linejoin="round"/>`],
  ["Citron",disc("#ffe14a")+R(0,0,21,"#fffbd6")+Array.from({length:8},(_,i)=>`<path d="M0-3L-6-17q6-4 12 0z" fill="#ffd21f" transform="rotate(${i*45})"/>`).join("")],
  ["Pizza",disc("#d98b3e")+R(0,0,21,"#ffd15c")+dots([[-9,-8],[9,-9],[-8,9],[10,8]],"#d63a2f",5.5)+sprinkles([[0,-2,30,"#2f8a45"],[1,16,-20,"#2f8a45"],[-17,1,80,"#2f8a45"],[17,-1,70,"#2f8a45"],[0,-17,0,"#2f8a45"]],3.5)],
  ["Cookie",disc("#c98a4b")+dots([[-10,-11],[6,-14],[15,-1],[-15,4],[3,3],[-4,15],[12,13]],"#5a2c18",4)+L("M-3-5l4-3M9 5l3 4","#a4672e",2.5)],
  ["Kiwi",disc("#8a5a34")+R(0,0,22,"#8fce3c")+R(0,0,7,"#f0f7cf")+seeds(Array.from({length:12},(_,i)=>[Math.round(12*Math.sin(i*Math.PI/6)*10)/10,Math.round(-12*Math.cos(i*Math.PI/6)*10)/10,i*30]))],
  ["Bonbon",`<path d="M-22 4l-14 9 3-13-5-12 16 6zM22 4l14 9-3-13 5-12-16 6z" fill="#ff5b4a" stroke="${K}" stroke-width="3" stroke-linejoin="round"/>`+disc("#fff")+[0,120,240].map(a=>`<path d="M0 0Q-2-18 14-22A26 26 0 0125-8Q10-14 0 0z" fill="#ff5b4a" transform="rotate(${a})"/>`).join("")],
  ["Flan",disc("#ffdf8e")+`<path d="M-25-6A26 26 0 0125-6q-3 9-8 2t-8 3-8 1-9 3-8-4-9-5z" fill="#a9521c"/>`+L("M-13-15q6-5 13-5","#e09a58",4)],
  ["Myrtille",disc("#5a6fd8")+`<path d="M0-13l4 7 8-2-3 8 6 6-8 1-1 8-6-5-6 5-1-8-8-1 6-6-3-8 8 2z" fill="#2b3a8f"/>`+L("M-19-7q3-8 11-12","#a9b8ff",4)]
];
/* Bouchées : placées pour ne jamais cacher le nombre */
const BITE=[[24,-12],[-25,-10],[12,24],[-14,23],[27,6],[-27,8],[2,-28]];
const CORE=`<g class="core">${R(0,0,24,"none",'stroke="#8a5a50" stroke-width="2.500" stroke-dasharray="3 6"')}<path d="M-8-15q8 6 16 0-7 15 0 30-8-6-16 0 7-15 0-30z" fill="#a87a63" stroke="${K}" stroke-width="2.500"/>${R(-1,-2,1.8,K)}${R(2,4,1.8,K)}</g>`;
const DOUILLETTE=`<path d="M-33-24q12 6 33 5 21 1 33-5 6-1 5 6-6 18 0 36 1 7-5 6-12-6-33-5-21-1-33 5-6 1-5-6 6-18 0-36-1-7 5-6z" fill="#cdb6ff" stroke="${K}" stroke-width="3.500" stroke-linejoin="round"/>`+L("M-24-13q9 3 24 3t24-3","#efe6ff",4)+L("M-13 1q5 5 9 0M4 1q5 5 9 0M-5 10q5 4 10 0",K,3)+R(-19,8,3.5,"#ff8fb8")+R(19,8,3.5,"#ff8fb8");
const SHIPS=["#2f6fed","#e5484d","#12a070","#9b59f5","#f0701f"];   /* mêmes teintes que les visages de NG.avatar */
const ship=i=>`<g><path d="M-5 7l-6 6v-9zM5 7l6 6v-9z" fill="#ffd84a" stroke="#fff" stroke-width="2.500" stroke-linejoin="round"/><path d="M0-15q9 7 7 22H-7Q-9-8 0-15z" fill="${SHIPS[i]}" stroke="#fff" stroke-width="2.800" stroke-linejoin="round"/>${R(0,-3,3.2,"#fff")}</g>`;
const comet=(s,x,y,n)=>`<g class="comet" transform="translate(${x} ${y})">${L("M-4-4l-10-9M2-7l-6-9M-7 2l-9-5","#fff3e2",3)}${R(2,2,9.5,COLOR[s],'stroke="#fff" stroke-width="2.500"')}<text y="7" x="2" style="font-size:13px;fill:${K};stroke:none">+${n}</text></g>`;
const BOLT=`<svg class="z" viewBox="0 0 20 24" aria-hidden="true"><path d="M12 1L2 14h7l-2 9L18 9h-7z" fill="#ffc400" stroke="${K}" stroke-width="2" stroke-linejoin="round"/></svg>`;

/* ---------- Métiers, cadeaux, météo ---------- */
const pic=(bg,d)=>`<svg class="j" viewBox="0 0 64 64" aria-hidden="true"><rect width="64" height="64" rx="16" fill="${bg}"/>${d}</svg>`;
const JOB={
  pilote:["Pilote","Tes deux premiers sauts de la journée sont gratuits.",pic("#ff7aa8",L("M14 40l36-20-12 32-8-12zM30 40l20-20",K,5))],
  demenageur:["Déménageur","Ta soute contient six Mousses au lieu de trois.",pic("#7fe0c3",`<path d="M12 24l20-10 20 10v22L32 56 12 46z" fill="#ffd84a" stroke="${K}" stroke-width="4.500" stroke-linejoin="round"/>`+L("M12 24l20 10 20-10M32 34v22",K,4.5))],
  cuisinier:["Cuistot","Quand tu cuisines, la planète regagne six parts au lieu de deux.",pic("#ffd84a",`<path d="M18 38q-10-4-6-14t14-6q6-10 14 0 12-4 14 6 1 10-8 14v14H18z" fill="#fff" stroke="${K}" stroke-width="4.500" stroke-linejoin="round"/>`+L("M18 45h28",K,4))],
  berceur:["Marchand de sable","Endors une planète : cette nuit, ses Mousses ne mangent pas et ne font pas de petits.",pic("#7cc8ff",`<path d="M40 12a21 21 0 1012 32Q30 44 40 12z" fill="#fff3e2" stroke="${K}" stroke-width="4.500" stroke-linejoin="round"/>`+L("M44 18h10L44 30h10",K,4))],
  astronome:["Astronome","Fais tourner une orbite d’un quart de tour, avec ses planètes et ses vaisseaux.",pic("#cdb6ff",R(32,32,9,"#ffd84a",`stroke="${K}" stroke-width="4.500"`)+L("M12 32a20 20 0 0134-14M52 32a20 20 0 01-34 14M46 8v11H35M18 56V45h11",K,4.5))],
  flutiste:["Joueur de flûte","Attire sur ta planète toutes les Mousses d’une espèce depuis une planète voisine.",pic("#ffb27a",L("M12 50L48 14",K,13)+L("M12 50L48 14","#fff3e2",5)+R(24,38,2.5,K)+R(32,30,2.5,K)+R(40,22,2.5,K)+L("M44 48v-12l9-3v12",K,4)+R(41,48,4,K)+R(50,45,4,K))],
  facteur:["Facteur","Expédie jusqu’à deux Mousses de ta soute à Douillette, d’où que tu sois.",pic("#a8e36a",`<path d="M10 18h44v30H10z" fill="#fff3e2" stroke="${K}" stroke-width="4.500" stroke-linejoin="round"/>`+L("M10 20l22 17 22-17",K,4.5))]
};
const GIFT={gateau:["Gâteau géant","+8 parts ici"],ver:["Trou de ver","y aller aussitôt"],bulle:["Bulle de sommeil","tout dort cette nuit"],cafe:["Café des étoiles","+3 énergies"],filet:["Grand filet","remplir ta soute ici"]};
const GPIC=pic("#ffd84a",`<path d="M12 28h40v26H12z" fill="#ff7aa8" stroke="${K}" stroke-width="4.500" stroke-linejoin="round"/>`+L("M9 20h46v9H9zM32 20v34M32 20q-16-2-12-10 6-5 12 10 6-15 12-10 4 8-12 10",K,4.5));
const MOOD={
  "":["Premier jour","Ramenez les Mousses à Douillette, au centre de la carte.","#cdb6ff",L("M16 40a16 16 0 0132 0M8 40h48M32 12v6M12 22l5 5M52 22l-5 5",K,5)],
  calme:["Ciel dégagé","Aucune comète cette nuit.","#7cc8ff",R(32,32,12,"#ffd84a",`stroke="${K}" stroke-width="4.500"`)+L("M32 8v6M32 50v6M8 32h6M50 32h6",K,5)],
  chargees:["Comètes chargées","Chaque comète apporte trois Mousses au lieu de deux.","#ff7aa8",R(40,40,12,"#ffd84a",`stroke="${K}" stroke-width="4.500"`)+L("M28 28L12 12M36 22L28 12M22 36L12 30",K,5)],
  fringale:["Grande fringale","Cette nuit, chaque Goulue mange trois parts au lieu de deux.","#ff8fb8",L("M20 10v16q0 6 6 6v22M14 10v12M26 10v12M44 54V10q-10 6-8 24h8",K,5)],
  caline:["Nuit câline","Cette nuit, chaque paire fait deux petits au lieu d’un.","#ffb27a",`<path d="M32 52Q8 36 12 22q8-12 20 2 12-14 20-2 4 14-20 30z" fill="#ff5b4a" stroke="${K}" stroke-width="4.500" stroke-linejoin="round"/>`],
  bloquees:["Orbites gelées","Les orbites ne tourneront pas cette nuit.","#cfe6ff",L("M32 10v44M13 21l38 22M51 21L13 43",K,5)],
  vent:["Vent dans le dos","Le premier saut de chacun est gratuit aujourd’hui.","#7fe0c3",L("M8 24h32q8 0 8-7t-8-6M8 36h42q8 0 7 8t-9 6M8 48h22",K,5)],
  sieste:["Pattes molles","Cette nuit, les petits des Bondissantes naissent sur place.","#ffd84a",L("M14 46l8-6-8-6 8-6-8-6M34 46q12-2 18-18",K,5)],
  sucre:["Pluie de sucre","Ce matin, chaque planète a regagné une part.","#a8e36a",sprinkles([[18,18,30,"#ff5b4a"],[40,16,-40,"#fff"],[28,32,80,"#ff7aa8"],[48,34,10,"#5a6fd8"],[16,44,-20,"#fff"],[38,48,50,"#ff5b4a"]],6)]
};
