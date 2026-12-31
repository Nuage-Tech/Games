/* La Mallette : noms, couleurs, dessins et sons. Agents numérotés comme sur le serveur (server/src/jeux/mallette.js). */
/* Rien n'a de haut ni de bas sur la gare : chaque dessin reste le même vu de l'autre côté de la table. */
const M_INK="#23132f";
/* c : manteau, d : texte sur papier, h : chapeau, b : bord du chapeau (lisse ou festonné, pour ne pas compter sur la seule couleur) */
const M_NET=[
  {n:"Réseau Cobalt",s:"Cobalt",c:"#2f6bea",h:"#164bb8",d:"#123f9e",b:'<circle r="33"/>'},
  {n:"Réseau Garance",s:"Garance",c:"#ec4560",h:"#b81c3c",d:"#a01533",b:'<path d="'+Array.from({length:8},(_,i)=>{const a=k=>k*Math.PI/8,p=k=>`${(Math.cos(a(k))*29).toFixed(1)} ${(Math.sin(a(k))*29).toFixed(1)}`,q=2*i+1;return `${i?"":"M"+p(0)}Q${(Math.cos(a(q))*45).toFixed(1)} ${(Math.sin(a(q))*45).toFixed(1)} ${p(q+1)}`}).join("")+'z"/>'}
];
const M_AG=[
  {n:"Rond",s:'<circle r="13"/>'},
  {n:"Losange",s:'<path d="M0-18L14 0 0 18-14 0z"/>'},
  {n:"Croix",s:'<path d="M-5.500-16h11v10.500H16v11H5.500V16h-11V5.500H-16v-11h10.500z"/>'},
  {n:"Étoile",s:'<path d="'+Array.from({length:12},(_,i)=>{const r=i%2?7.5:18,a=i*Math.PI/6;return `${i?"L":"M"}${(Math.sin(a)*r).toFixed(1)} ${(-Math.cos(a)*r).toFixed(1)}`}).join("")+'z"/>'}
];
/* Agent vu du ciel : épaules, bord du chapeau, calotte et signe. Repère centré, 100 sur 100. */
const agentG=(k,i)=>{const n=M_NET[k];return `<g stroke="${M_INK}" stroke-width="4" stroke-linejoin="round"><rect x="-47" y="-19" width="94" height="38" rx="19" fill="${n.c}"/><g fill="${n.c}">${n.b}</g><circle r="24" fill="${n.h}" stroke-width="3"/></g><g fill="#fff8e6">${M_AG[i].s}</g>`};
const agentSVG=(k,i)=>`<svg viewBox="-50 -50 100 100" aria-hidden="true">${agentG(k,i)}</svg>`;
const signSVG=i=>`<svg viewBox="-20 -20 40 40" aria-hidden="true" fill="currentColor">${M_AG[i].s}</svg>`;
const caseG='<g stroke="'+M_INK+'" stroke-width="4" stroke-linejoin="round"><rect x="-32" y="-21" width="64" height="42" rx="7" fill="#f0a92e"/><path d="M-19-21v42M19-21v42" stroke-width="7"/><path d="M-19-21v42M19-21v42" stroke="#8a4a1c" stroke-width="3"/><rect x="-11" y="-5" width="22" height="10" rx="5" fill="#fff3cf"/></g>';
const CASE=`<svg viewBox="-36 -26 72 52" aria-hidden="true">${caseG}</svg>`,NOCASE=`<svg viewBox="-36 -36 72 72" aria-hidden="true">${caseG}<g stroke-linecap="round"><path d="M-27-27L27 27M27-27L-27 27" stroke="${M_INK}" stroke-width="15"/><path d="M-27-27L27 27M27-27L-27 27" stroke="#fff8e6" stroke-width="7"/></g></svg>`;
const LOUPE='<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"><circle cx="10" cy="10" r="6.500"/><path d="M15 15l6 6"/></svg>',
  SWAP='<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M4 8h14M14 3.500L18.500 8 14 12.500M20 16H6M10 11.500L5.500 16l4.500 4.500"/></svg>',
  ASK='<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M4 4h16v12h-8l-5 4.500V16H4z"/><path d="M12 7v3M12 13h.1"/></svg>';

/* Train vu du ciel, sur toute la largeur du quai : c'est là que la mallette doit arriver. */
const trainG=(k,w)=>{const n=M_NET[k];let s="";for(let i=0;i<3;i++){const x=i*w/3+3,l=w/3-6;s+=`<rect x="${x}" y="3" width="${l}" height="38" rx="9" fill="${n.c}" stroke="${M_INK}" stroke-width="4"/><path d="M${x+12} 15h${l-24}M${x+12} 29h${l-24}" stroke="${n.h}" stroke-width="4" stroke-linecap="round"/><circle cx="${x+l/2}" cy="22" r="8" fill="${n.h}" stroke="${M_INK}" stroke-width="3"/>`}return s};

/** Place de chaque agent, en cases : ceux qui partagent une case se serrent, chaque équipe de son côté. */
function placeAgents(pos){
  const at=(p,q)=>p[0]===q[0]&&p[1]===q[1];
  return pos.map((l,t)=>l.map((p,i)=>{
    const mates=l.map((q,j)=>j).filter(j=>at(l[j],p)),foes=pos[1-t].some(q=>at(q,p)),two=mates.length>1;
    return {x:p[0]+.5+(two?(mates.indexOf(i)?.23:-.23)*(t?-1:1):0),y:p[1]+.5+(foes?(t?-.22:.22):0),s:two?.72:foes?.84:1};
  }));
}
/** Qui commande quoi : deux agents par personne ; à trois, la troisième s'occupe des fouilles et de la question. Les rôles tournent. */
function rolesOf(names,round){
  const n=names.length,who=k=>names[(k+round)%n];
  return [{n:who(0),a:[0,1]},{n:who(1),a:[2,3]},...(n>2?[{n:who(2),a:null}]:[])];
}

/* ---------- Sons : tout est fabriqué sur place ---------- */
const Son=(()=>{
  let ac,noise,out;
  /* iPhone : le son ne démarre qu'après un toucher */
  function wake(){try{
    if(!ac){ac=new(window.AudioContext||window.webkitAudioContext)();out=ac.createDynamicsCompressor();out.connect(ac.destination);
      noise=ac.createBuffer(1,ac.sampleRate,ac.sampleRate);const d=noise.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1}
    if(ac.state!=="running")ac.resume()}catch(e){/* pas de son sur ce téléphone */}}
  ["pointerdown","pointerup","touchend","keydown"].forEach(e=>addEventListener(e,wake,{passive:true}));
  const env=(g,v,t,d)=>{g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(v,t+.012);g.gain.exponentialRampToValueAtTime(.0001,t+d)};
  function tone(f,to,d,v=.2,type="sine",at=0){const t=ac.currentTime+at,o=ac.createOscillator(),g=ac.createGain();o.type=type;o.frequency.setValueAtTime(f,t);o.frequency.exponentialRampToValueAtTime(to,t+d);env(g,v,t,d);o.connect(g).connect(out);o.start(t);o.stop(t+d+.05)}
  function hiss(f,to,d,v=.3,q=1,at=0){const t=ac.currentTime+at,s=ac.createBufferSource(),b=ac.createBiquadFilter(),g=ac.createGain();s.buffer=noise;s.loop=true;b.type="bandpass";b.Q.value=q;b.frequency.setValueAtTime(f,t);b.frequency.exponentialRampToValueAtTime(to,t+d);env(g,v,t,d);s.connect(b).connect(g).connect(out);s.start(t);s.stop(t+d+.05)}
  const L={
    clic(){tone(420,640,.07,.12,"triangle")},non(){tone(190,120,.2,.18,"sawtooth")},bip(){tone(520,520,.09,.16,"triangle")},
    pas(){[0,.16,.32,.48,.64].forEach((a,i)=>hiss(i%2?900:1200,400,.07,.3,2,a))},echange(){hiss(700,2600,.35,.3,1.5);hiss(2600,700,.35,.3,1.5,.4)},
    fouille(){tone(110,116,1,.3,"triangle");tone(165,174,1,.18,"triangle",.1);[.3,.6,.85].forEach(a=>tone(70,50,.12,.5,"sine",a))},rien(){tone(330,300,.25,.2,"triangle");tone(247,196,.5,.22,"triangle",.24)},
    trouve(){[392,523,659,784,1047].forEach((f,i)=>tone(f,f,.4,.18,"triangle",i*.09));tone(98,98,.6,.4)},question(){tone(587,587,.18,.18,"triangle");tone(784,880,.35,.18,"triangle",.17)},
    train(){[0,.45].forEach((a,i)=>{const d=i?.9:.3;[466,587,740].forEach(f=>tone(f,f*.99,d,.12,"sawtooth",a))});for(let i=0;i<8;i++)hiss(500,200,.12,.3,1,.9+i*.16*(1-i*.05))},
    gong(){[659,523,587,392].forEach((f,i)=>tone(f,f,.7,.16,"sine",i*.3))},fin(){[523,659,784,1047,784,1047].forEach((f,i)=>tone(f,f,.32,.17,"triangle",.1+i*.13))}
  };
  return k=>{if(!NuageGames.soundOn()||!ac||ac.state!=="running")return;try{L[k]()}catch(e){/* ignoré */}};
})();
