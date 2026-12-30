/* Bal masqué : masques, blasons, salles et objets, tout en SVG. */
const INK="#34101f";
/* Un masque par place : une couleur et un ornement, sans aucun rapport avec l'identité */
const COL=["#d3263f","#2358c9","#1b8a50","#e98500","#7a37c8","#0a8d9b","#e2559c","#4a4250"];
const TOP=[
  '<path d="M-3-12C-12-20-14-32-8-38-2-34 1-24 0-12zM3-12C2-24 8-34 17-36c3 8-3 18-11 24z"/>',
  '<path d="M-27-8l-3-22 17 13zM27-8l3-22-17 13z"/>',
  '<path d="M-26-9l-5-12 12 5-2-14 11 9L0-35 10-21l11-9-2 14 12-5-5 12z"/>',
  '<path d="M-14-14a17 17 0 1028 0 13 12 0 11-28 0z" transform="translate(0 -4)"/>',
  '<path d="M-6 2C-7 14-4 27 3 34 7 24 8 12 6 2z"/><path d="M-20-12Q0-30 20-12z"/>',
  '<path d="M-24-8Q-34-24-27-32-14-30-7-12zM24-8Q34-24 27-32 14-30 7-12zM-8-12L0-34 8-12z"/><g class="g"><circle cx="-27" cy="-32" r="4"/><circle cx="27" cy="-32" r="4"/><circle cy="-34" r="4"/></g>',
  '<path d="M-20-10l-5-20 13 9L0-33l12 12 13-9-5 20z"/>',
  '<path d="M-10-8C-34-38-38-18-29-4zM10-8C34-38 38-18 29-4z"/><path d="M-3-12Q-6-26-13-32M3-12Q6-26 13-32" fill="none"/>'
];
const FACE="M-31-9C-22-17-8-15 0-9 8-15 22-17 31-9 32 7 21 17 10 14 4 12 2 6 0 4-2 6-4 12-10 14-21 17-32 7-31-9z",EYES="M-24-2q8-7 15 1-6 8-15-1zM24-2q-8-7-15 1 6 8 15-1z";
/* Les fêlures apparaissent une à une, toujours dans le même ordre */
const CRACK=["M-31-7l6 2-1 5 5 3","M14-14l-2 5 4 2-2 4","M-6-12l3 5-4 3 3 5","M27 7l-6-2-1 5-5 0","M-20 14l2-6 5 0 1-5","M4 8l3-6-2-4 4-4","M-19-14l3 5-3 4","M31-3l-6 1-3-4","M-9 14l1-6 5-3","M20 13l-1-5-6-1","M-30 2l5 2 1 5","M1-9l2 6-3 5"];
/** Masque de la place i. n : fêlures. o.broken : brisé en deux. o.flip : tourné vers la gauche. */
function mask(i,n,o){
  o=o||{};
  const body=`<g stroke="${INK}" stroke-width="2.4" stroke-linejoin="round"><g fill="${COL[i]}" class="orn">${TOP[i]}</g><path d="${FACE}" fill="${COL[i]}"/><path d="M-27-6C-20-12-8-11 0-5 8-11 20-12 27-6" fill="none" stroke="#ffd98a" stroke-width="2.200" stroke-linecap="round"/></g><path d="${EYES}" fill="${INK}"/>
    <g fill="none" stroke="#fffaf0" stroke-width="2" stroke-linejoin="round" stroke-linecap="round">${CRACK.slice(0,n||0).map(d=>`<path d="${d}"/>`).join("")}</g>`;
  const half=(id,t)=>`<g transform="${t}"><g clip-path="url(#${id})">${body}</g></g>`;
  return `<svg class="mask" viewBox="-40 -42 80 80" aria-hidden="true"><g class="m" ${o.flip?'transform="scale(-1 1)"':""}>${o.broken?half("half-l","translate(-5 3) rotate(-13)")+half("half-r","translate(5 5) rotate(15)"):body}</g></svg>`;
}
document.body.insertAdjacentHTML("afterbegin",'<svg width="0" height="0" style="position:absolute" aria-hidden="true"><clipPath id="half-l"><path d="M-50-50H2L-4-26 4-12-3 0 2 12-2 50H-50z"/></clipPath><clipPath id="half-r"><path d="M50-50H2L-4-26 4-12-3 0 2 12-2 50H50z"/></clipPath></svg>');

/* Blasons des clans : lion, corbeau, rose solitaire */
const CREST={
  L:'<path d="M0-27l7 5 9-2 2 9 8 5-4 8 4 8-8 5-2 9-9-2-7 5-7-5-9 2-2-9-8-5 4-8-4-8 8-5 2-9 9 2z" fill="#e39a10"/><path d="M-12-9q12-9 24 0 3 12-4 19-8 7-16 0-7-7-4-19z" fill="#ffe3a0"/><path d="M-7-2h.1M7-2h.1" stroke-width="4.500"/><path d="M-4 5h8L0 9zM0 9v4M-5 14q5 3 10 0" fill="#34101f" stroke-width="1.800"/>',
  C:'<path d="M-22 18C-20-4-12-22 4-23c8 0 12 5 13 10l10 5-10 3C16 8 8 17-4 19l-6 7-2-7z" fill="#3d2c7c"/><path d="M-13 13C-9 3-3-2 6-3M-9 17c5-7 9-9 14-11" fill="none" stroke="#a898ec" stroke-width="2"/><circle cx="7" cy="-13" r="3" fill="#ffe3a0" stroke="none"/><path d="M17-13l10 5-10 3z" fill="#e39a10"/>',
  S:'<path d="M0 6v20M0 18q8-9 13-3-5 7-13 6" fill="#1b8a50"/><path d="M0-25c5 0 7 3 8 5 7-1 10 7 7 12 1 9-7 15-15 15S-16 1-15-8c-3-5 0-13 7-12 1-2 3-5 8-5z" fill="#d6356f"/><path d="M-8-20q8 3 8 9 0-6 8-9M-15-8q9-1 15 9 6-10 15-9" fill="none"/>'
};
const crest=c=>`<svg class="crest" viewBox="-30 -30 60 60" role="img" aria-label="${CLAN[c].n}"><g stroke="${INK}" stroke-width="2.200" stroke-linejoin="round" stroke-linecap="round">${CREST[c]}</g></svg>`;

/* Salles, en 160 × 84 : le décor occupe le haut et les côtés, les invités se tiennent devant */
const tile=(a,b)=>Array.from({length:9},(_,k)=>`<path d="M${k*20-10} 84l${8+(k-4)*-2}-20h10l${2+(k-4)*-2} 20z" fill="${k%2?a:b}"/>`).join("");
const SCENE={
  boudoir:'<rect width="160" height="84" fill="#c9476e"/><path d="M0 0h160v84" fill="none"/><g stroke="#b53a60" stroke-width="7"><path d="M10 0v62M34 0v62M58 0v62M82 0v62M106 0v62M130 0v62M154 0v62"/></g><rect y="62" width="160" height="22" fill="#7c2342"/><g stroke="#34101f" stroke-width="2" stroke-linejoin="round"><path d="M104 40h46v6h-46zM108 46v22M146 46v22" fill="#e9b56a"/><path d="M112 32l20-4 3 11-21 1z" fill="#fff6e2"/><path d="M121 30l3 5 6-6" fill="none"/><path d="M144 40V24q8-8 8-16-10 4-9 16" fill="#ffe3a0"/></g><circle cx="27" cy="26" r="15" fill="#ffe3a0" stroke="#34101f" stroke-width="2"/><path d="M22 34q-6-12 5-17 9 3 5 17z" fill="#7c2342"/>',
  vestiaire:'<rect width="160" height="84" fill="#2f6f8f"/><rect y="64" width="160" height="20" fill="#1c4a63"/><path d="M8 14h144" stroke="#ffd98a" stroke-width="4" stroke-linecap="round"/><g stroke="#34101f" stroke-width="2" stroke-linejoin="round"><path d="M22 14l-13 46h27z" fill="#d3263f"/><path d="M48 14l-10 38h22z" fill="#ffe3a0"/><path d="M112 14l-12 44h25z" fill="#7a37c8"/><path d="M139 14l-12 48h26z" fill="#34101f"/><path d="M72 30h18l-3-14H75zM67 30h28" fill="#34101f"/></g>',
  bal:`<rect width="160" height="84" fill="#e7a13a"/><path d="M0 0h26Q24 34 6 62H0zM160 0h-26q2 34 20 62h6z" fill="#b3202f" stroke="#34101f" stroke-width="2"/><rect y="64" width="160" height="20" fill="#fff6e2"/>${tile("#34101f","#fff6e2")}<g stroke="#34101f" stroke-width="2" stroke-linejoin="round" fill="#fff6e2"><path d="M80 0v14"/><path d="M80 14l24 10-10 9H66l-10-9z"/><path d="M58 24v-7M80 24V13M102 24v-7M72 33l3 7M80 33v9M88 33l-3 7"/></g><g fill="#fff"><circle cx="58" cy="15" r="3"/><circle cx="102" cy="15" r="3"/></g>`,
  jardin:'<rect width="160" height="84" fill="#a9dcc0"/><g fill="none" stroke="#fff" stroke-width="3"><path d="M14 66V34Q14 6 46 6t32 28v32M82 66V34Q82 6 114 6t32 28v32M46 6v60M114 6v60M14 36h64M82 36h64"/></g><rect y="66" width="160" height="18" fill="#3d7f56"/><g fill="#1b8a50" stroke="#34101f" stroke-width="2" stroke-linejoin="round"><path d="M16 66Q14 42 0 36q14-2 18 12Q20 28 34 26 24 38 22 66zM144 66q2-24 16-30-14-2-18 12-2-20-16-22 10 12 12 40z"/></g><g fill="#e2559c" stroke="#34101f" stroke-width="1.500"><circle cx="34" cy="60" r="5"/><circle cx="126" cy="60" r="5"/></g>',
  terrasse:'<rect width="160" height="84" fill="#25356f"/><circle cx="128" cy="20" r="12" fill="#ffe3a0"/><g fill="#fff"><circle cx="20" cy="14" r="1.500"/><circle cx="48" cy="26" r="1.500"/><circle cx="76" cy="10" r="1.500"/><circle cx="98" cy="28" r="1.500"/><circle cx="150" cy="40" r="1.500"/></g><path d="M0 52l14-8 8 4V32l6-6 6 6v14l22 6 20-8 16 8 24-6 18 6 26-8v20H0z" fill="#17224d"/><g fill="#fff6e2" stroke="#34101f" stroke-width="2"><path d="M0 52h160v6H0zM0 76h160v8H0z"/><path d="M8 58h8l3 9-3 9H8l-3-9zM36 58h8l3 9-3 9h-8l-3-9zM64 58h8l3 9-3 9h-8l-3-9zM92 58h8l3 9-3 9h-8l-3-9zM120 58h8l3 9-3 9h-8l-3-9zM148 58h8l3 9-3 9h-8l-3-9z"/></g>',
  miroirs:'<rect width="160" height="84" fill="#6a4aa8"/><rect y="64" width="160" height="20" fill="#3b2768"/><g stroke="#ffd98a" stroke-width="4" fill="#d9ecf5"><path d="M10 58V26q0-16 13-16t13 16v32zM48 58V26q0-16 13-16t13 16v32zM86 58V26q0-16 13-16t13 16v32zM124 58V26q0-16 13-16t13 16v32z"/></g><g stroke="#fff" stroke-width="3" stroke-linecap="round"><path d="M17 40l10-14M55 40l10-14M93 40l10-14M131 40l10-14"/></g>'
};
const scene=r=>`<svg class="scene" viewBox="0 0 160 84" preserveAspectRatio="xMidYMax slice" aria-hidden="true">${SCENE[r]}</svg>`;
const ROOF='<svg class="roof" viewBox="0 0 360 40" preserveAspectRatio="none" aria-hidden="true"><path d="M52 34V14l-6-9h20l-6 9v20zM296 34V14l-6-9h20l-6 9v20z" fill="#fff6e2" stroke="#34101f" stroke-width="2"/><path d="M0 40V30h12l6-9 6 9h22l6-9 6 9h22l6-9 6 9h22l6-9 6 9h16q38-30 76 0h16l6-9 6 9h22l6-9 6 9h22l6-9 6 9h22l6-9 6 9h12v10z" fill="#fff6e2" stroke="#34101f" stroke-width="2"/><circle cx="180" cy="28" r="6" fill="#d3263f" stroke="#34101f" stroke-width="2"/></svg>';
const WATER='<svg class="water" viewBox="0 0 360 16" preserveAspectRatio="none" aria-hidden="true"><path d="M0 4q15-6 30 0t30 0 30 0 30 0 30 0 30 0 30 0 30 0 30 0 30 0 30 0 30 0V16H0z" fill="#12705e"/><path d="M20 11h34M120 12h46M230 10h30M300 12h36" stroke="#8fd6c3" stroke-width="1.800" stroke-linecap="round"/></svg>';

const DRAW={
  canne:'<path d="M-15 17L11-13" stroke-width="5"/><path d="M-15 17L11-13" stroke="#e9b56a" stroke-width="2"/><circle cx="13" cy="-15" r="6" fill="#ffd98a"/>',
  eventail:'<path d="M0 15L-20-6Q0-24 20-6z" fill="#e2559c"/><path d="M0 15l-10-28M0 15v-31M0 15l10-28" fill="none"/>',
  cape:'<path d="M-7-17H7l11 33q-18 6-36 0z" fill="#7a37c8"/><path d="M0-17v35" fill="none"/><circle cy="-15" r="3.500" fill="#ffd98a"/>',
  passe:'<circle cx="-9" r="9" fill="#ffd98a"/><circle cx="-9" r="3" fill="#fff"/><path d="M0-2h19v10h-5V3h-4v4H5V3H0z" fill="#ffd98a"/>',
  jumelles:'<path d="M-17-9h11L-3 10h-17zM17-9H6L3 10h17zM-6-5H6v8H-6z" fill="#2358c9"/><path d="M-19 10h15M19 10H4" stroke="#ffd98a" stroke-width="3"/>',
  gant:'<path d="M-9 18V3l-7-9q3-5 7 0l2 3v-13q3-5 6 0 3-5 6 0 4-3 6 1v18l-3 15z" fill="#fff"/><path d="M-9 11H8" fill="none"/>',
  colle:'<path d="M-9-4H9l3 19q-12 5-24 0zM-5-4v-8H5v8z" fill="#ffd98a"/><path d="M-3-12v-6h6v6" fill="#d3263f"/>',
  rose:'<path d="M0 2v17M0 12q7-6 10-2-4 5-10 5" fill="#1b8a50"/><path d="M0-18c4 0 5 2 6 4 6 0 7 6 5 9 0 7-5 11-11 11s-11-4-11-11c-2-3-1-9 5-9 1-2 2-4 6-4z" fill="#d6356f"/>',
  citron:'<path d="M-18 2q3-14 17-15 8-5 12-1 3 4 2 8 1 13-11 18-14 4-20-10z" fill="#ffd21f"/>',
  1:'<path d="M-18 12Q-4-14 18-10" fill="none" stroke-width="4"/><path d="M20-10L8-15M20-10L11-2" fill="none" stroke-width="4"/><path d="M-14 17q7-3 10-8" fill="none"/>',
  2:'<path d="M-19 0h30" stroke-width="5"/><path d="M8-9l12 9L8 9z" fill="#ffd98a"/><path d="M-13-8v16" stroke-width="4"/>',
  3:'<path d="M-15 17L12-12M15 17L-12-12" stroke-width="5"/><path d="M0-22l3 7 7 1-5 5 1 7-6-4-6 4 1-7-5-5 7-1z" fill="#ffd98a"/>'
};
const art=(k,c)=>`<svg class="art ${c||""}" viewBox="-24 -24 48 48" aria-hidden="true"><g fill="${INK}" stroke="${INK}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round">${DRAW[k]}</g></svg>`;
const SHARD='<svg class="shard" viewBox="0 0 20 20" aria-hidden="true"><path d="M9 1l-5 8 5 2-3 8L16 9l-5-2 4-6z" fill="currentColor"/></svg>';
