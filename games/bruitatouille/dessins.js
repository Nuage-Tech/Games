/* Bruitatouille : la marmite et les légumes. Chaque prise anonyme porte un légume. */
const BruitDessins = (function () {
  const I = '#35103f', s = 'stroke="' + I + '" stroke-width="3.5" stroke-linejoin="round" stroke-linecap="round"';
  const eyes = (x, y, d) => `<circle cx="${x - d}" cy="${y}" r="3" fill="${I}"/><circle cx="${x + d}" cy="${y}" r="3" fill="${I}"/><path d="M${x - 5} ${y + 7}q5 6 10 0" fill="none" ${s}/>`;
  const L = [
    ['la tomate', `<path d="M32 18c16-7 26 4 25 18S46 59 32 59 8 50 7 36 16 11 32 18z" fill="#ef4130" ${s}/><path d="M32 18l-11-5 9-2 2-7 3 7 9 2z" fill="#3f9a3c" ${s}/>${eyes(32, 36, 9)}`],
    ['l’aubergine', `<path d="M36 17c12 4 20 16 18 28-2 11-14 17-26 14S8 45 13 36s12-7 16-13 2-7 7-6z" fill="#7a35a3" ${s}/><path d="M28 23l2-9 9-9 4 5-3 6 8 6-9 1z" fill="#3f9a3c" ${s}/>${eyes(33, 41, 8)}`],
    ['la courgette', `<rect x="18" y="12" width="28" height="48" rx="14" fill="#4fa64a" ${s}/><path d="M25 20v9M39 48v6M25 50v4" stroke="#c9ec8e" stroke-width="4" stroke-linecap="round"/><path d="M26 13l2-9h9l1 9z" fill="#e6c34a" ${s}/>${eyes(32, 34, 7)}`],
    ['le poivron', `<path d="M31 18c5-6 24-5 24 12 0 14-8 29-14 29-4 0-5-3-9-3s-6 3-10 3C15 59 8 45 8 31c0-17 18-19 23-13z" fill="#ffc21f" ${s}/><path d="M31 19c-1-6 1-11 7-14l4 5c-4 1-5 4-4 9z" fill="#3f9a3c" ${s}/>${eyes(32, 35, 10)}`],
    ['la carotte', `<path d="M14 20c8-6 28-6 36 0 1 14-10 34-18 41-8-7-19-27-18-41z" fill="#ff8a24" ${s}/><path d="M32 18L20 5m12 13V3m0 15L44 5" stroke="#3f9a3c" stroke-width="6" stroke-linecap="round"/>${eyes(32, 30, 8)}`],
    ['l’oignon', `<path d="M32 9c2 9 25 13 25 30 0 13-12 20-25 20S7 52 7 39c0-17 23-21 25-30z" fill="#f3d6ee" ${s}/><path d="M32 17c-9 9-14 17-12 34M32 17c9 9 14 17 12 34" fill="none" stroke="#c58bbb" stroke-width="3"/>${eyes(32, 39, 7)}`],
    ['le champignon', `<path d="M22 34h20l3 20q-13 9-26 0z" fill="#fff4dd" ${s}/><path d="M6 36C6 18 18 7 32 7s26 11 26 29q-26 8-52 0z" fill="#c9793f" ${s}/><circle cx="21" cy="22" r="4" fill="#ffe3bd"/><circle cx="40" cy="17" r="5" fill="#ffe3bd"/>${eyes(32, 44, 6)}`],
    ['le piment', `<path d="M17 18c9-5 21-2 23 9 2 12 7 18 17 23-14 11-32 7-38-9-3-8-5-16-2-23z" fill="#d3152f" ${s}/><path d="M15 20l6-8c0-5-3-7-6-8l5-2c4 2 7 5 7 9l7 6q-10 7-19 3z" fill="#3f9a3c" ${s}/>${eyes(29, 31, 6)}`],
    ['le petit pois', `<circle cx="32" cy="34" r="25" fill="#8fd14f" ${s}/><path d="M32 9q2-7 10-6" fill="none" stroke="#3f9a3c" stroke-width="5" stroke-linecap="round"/>${eyes(32, 34, 9)}`]
  ];
  const veg = k => `<i class="veg" aria-hidden="true"><svg viewBox="0 0 64 64">${L[k][1]}</svg></i>`;
  /* Marmite : le couvercle se soulève (--n, de 0 à 1) avec le niveau de la voix ; l'anneau montre le temps restant */
  const pot = `<svg viewBox="0 0 320 300" aria-hidden="true"><g class="vap" fill="none" stroke="#fffaf0" stroke-width="11" stroke-linecap="round"><path d="M104 84q-16-18 0-36t0-36"/><path d="M160 76q-16-18 0-36t0-34"/><path d="M216 84q-16-18 0-36t0-36"/></g>
<g class="lid"><path d="M62 128q4-52 98-52t98 52z" fill="#ff7a5c" ${s.replace('3.5', '8')}/><rect x="140" y="56" width="40" height="22" rx="10" fill="#ffc52e" ${s.replace('3.5', '8')}/></g>
<path d="M40 158H18v34h26M280 158h22v34h-26" fill="none" stroke="${I}" stroke-width="16" stroke-linejoin="round"/><path d="M44 130h232l-10 116q-4 28-34 28H88q-30 0-34-28z" fill="#d8321f" ${s.replace('3.5', '8')}/><path d="M60 148h200" stroke="#ff9a80" stroke-width="8" stroke-linecap="round"/>
<g class="sym"><path class="ico play" d="M138 172l56 33-56 33z" fill="#fffaf0"/><g class="ico mic"><rect x="143" y="162" width="34" height="56" rx="17" fill="#fffaf0"/><path d="M128 194q0 38 32 38t32-38M160 232v18" fill="none" stroke="#fffaf0" stroke-width="9" stroke-linecap="round"/></g><rect class="ico halt" x="134" y="180" width="52" height="52" rx="9" fill="#fffaf0"/><text class="ico num" x="160" y="238" text-anchor="middle"></text></g></svg><span class="bar"><i></i></span>`;
  return { legumes: L.map(l => l[0]), veg, pot };
})();
