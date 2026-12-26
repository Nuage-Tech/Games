/*
 * Nuage Games - pictogrammes de l'interface (trait épais, couleur du texte autour).
 * NuageGames.icon('🎬') rend le dessin qui remplace cet émoji, ou l'émoji lui-même s'il n'a pas de dessin :
 * les fichiers de data/ gardent donc leurs émojis. Grille de 24 × 24, trait de 2,2.
 */
(function (w) {
  'use strict';
  const NG = (w.NuageGames = w.NuageGames || {});
  const dot = function (x, y, r) { return '<circle cx="' + x + '" cy="' + y + '" r="' + (r || 1.3) + '" fill="currentColor" stroke="none"/>'; };
  const I = {
    /* jeux */
    '🧠': '<circle cx="12" cy="12" r="9"/><path d="M9.300 9.500a2.800 2.800 0 115 1.700c-1 1-2.300 1.300-2.300 2.800"/>' + dot(12, 17.2),
    '📜': '<path d="M2.500 12h19"/><circle cx="6" cy="12" r="2.600" fill="currentColor"/><circle cx="12" cy="12" r="2.600" fill="currentColor"/><circle cx="18" cy="12" r="2.600" fill="currentColor"/><path d="M6 5v3M12 16v3M18 5v3"/>',
    '🥄': '<path d="M4 10h16v5a5 5 0 01-5 5H9a5 5 0 01-5-5zM2 10h20M9 6.500q-1.500-1.500 0-3M15 6.500q-1.500-1.500 0-3"/>',
    '🔢': '<path d="M10 6h10M10 12h10M10 18h10M3.500 5l1.500-1v4.500M3.500 15.500h3l-3 4h3"/>',
    '🕵️': '<path d="M3 10.500h18M6.500 10l1.500-6q4-1.500 8 0l1.500 6"/><circle cx="7.500" cy="16.500" r="3"/><circle cx="16.500" cy="16.500" r="3"/><path d="M10.500 16q1.500-1 3 0"/>',
    '💣': '<circle cx="10" cy="14.500" r="6.500"/><path d="M13.500 8.500l2-2q1.500-1.500 3 0M20 3v2M22 7h-1.500"/>',
    '👑': '<path d="M4 18.500L2.500 7l5.500 4L12 4.500 16 11l5.500-4L20 18.500z"/>',
    '⏱️': '<circle cx="12" cy="13.500" r="7.500"/><path d="M12 13.500V9.500M9.500 2.500h5M12 2.500V6"/>',
    '📈': '<path d="M3 17l6-6 4 4 8-9M15 6h6v6"/>',
    '🔗': '<path d="M12 4.500v15M4.500 12h15"/><circle cx="12" cy="4" r="2" fill="currentColor"/><circle cx="12" cy="20" r="2" fill="currentColor"/><circle cx="4" cy="12" r="2" fill="currentColor"/><circle cx="20" cy="12" r="2" fill="currentColor"/>',
    '🚫': '<circle cx="12" cy="12" r="9"/><path d="M5.800 5.800l12.400 12.400"/>',
    '🎭': '<path d="M4 4.500q8 3 16 0V12q0 7-8 9-8-2-8-9zM8 10.500q1.500-1.500 3 0M13 10.500q1.500-1.500 3 0M8.500 15q3.500 2.500 7 0"/>',
    '💇': '<circle cx="6" cy="18" r="3"/><circle cx="18" cy="18" r="3"/><path d="M7.500 15.500L16.500 3M16.500 15.500L7.500 3"/>',
    '⚖️': '<path d="M12 3v17M7 20.500h10M4 6.500h16M4 6.500L1.500 13h5zM20 6.500L17.500 13h5z"/>',
    /* modes du Grand Défi */
    '🏆': '<path d="M7 3.500h10V10a5 5 0 01-10 0zM7 5.500H3.500q0 5 4 5M17 5.500h3.500q0 5-4 5M12 15v4M8 20.500h8"/>',
    '⚡': '<path d="M13.500 2.500L5 13.500h6l-1 8 8.500-11h-6z"/>',
    '🎉': '<path d="M3.500 20.500L8.500 8l7.500 7.500zM14 9q0-4 3-5.500M16 11.500q3-2 5-.5"/>' + dot(11, 4) + dot(20, 16) + dot(20.5, 6),
    '👨‍👩‍👧': '<circle cx="7" cy="6.500" r="2.700"/><circle cx="17" cy="6.500" r="2.700"/><circle cx="12" cy="13.500" r="2"/><path d="M2.500 19v-3q0-3.500 4-3.500M21.500 19v-3q0-3.500-4-3.500M8 21q0-3 4-3t4 3"/>',
    '🚗': '<path d="M3 17v-4.500l2.500-1L7.500 6h9l2 5.500 2.500 1V17zM6 11.500h12"/><circle cx="7.500" cy="17.500" r="2" fill="currentColor"/><circle cx="16.500" cy="17.500" r="2" fill="currentColor"/>',
    '🎲': '<rect x="3.500" y="3.500" width="17" height="17" rx="4"/>' + dot(8.3, 8.3, 1.6) + dot(15.7, 8.3, 1.6) + dot(12, 12, 1.6) + dot(8.3, 15.7, 1.6) + dot(15.7, 15.7, 1.6),
    /* thèmes et catégories */
    '⚽': '<circle cx="12" cy="12" r="9"/><path d="M12 8l3.800 2.800-1.500 4.400H9.700l-1.500-4.400zM12 8V3.500M15.800 10.800l4.500-1.300M14.300 15.200l2.700 4M9.700 15.200l-2.700 4M8.200 10.800L3.700 9.500"/>',
    '🏛️': '<path d="M3 9l9-5.500L21 9zM5.500 12v5M10 12v5M14 12v5M18.500 12v5M3 20.500h18"/>',
    '🎬': '<path d="M3 10h18v10H3zM3 10l-.5-3.500L19.500 3l.8 3.500zM8 5.500l2.500 3M13.500 4.300l2.500 3"/>',
    '🎤': '<rect x="8.500" y="2.500" width="7" height="11.500" rx="3.500"/><path d="M5 11.500q0 6 7 6t7-6M12 17.500v4M8.500 21.500h7"/>',
    '🎨': '<path d="M12 3a9 9 0 000 18c2 0 2.200-1.500 1.500-2.700-.8-1.500 0-3.300 2-3.300H18c2 0 3-1.300 3-3.500C21 6.500 17 3 12 3z"/>' + dot(7.5, 12) + dot(9.5, 7.8) + dot(14.5, 7.5),
    '🦸': '<path d="M2.500 9q4.500-2.500 9.500 0 5-2.500 9.500 0 0 7-5 7-3 0-4.500-3-1.500 3-4.500 3-5 0-5-7z"/>' + dot(7.5, 11.5, 1.6) + dot(16.5, 11.5, 1.6),
    '🎵': '<path d="M9 17.500V5l11-2v12.500"/><circle cx="6.500" cy="17.500" r="2.700" fill="currentColor"/><circle cx="17.500" cy="15.500" r="2.700" fill="currentColor"/>',
    '🏰': '<path d="M3 20.500V6h3v3h3V6h6v3h3V6h3v14.500zM10 20.500v-4a2 2 0 014 0v4"/>',
    '📺': '<rect x="2.500" y="7.500" width="19" height="12.500" rx="3"/><path d="M8 3l4 4.500L16 3"/>',
    '🎮': '<path d="M7.500 7h9q3.500 0 4.500 6 .8 5-1.800 5-1.700 0-3.700-3h-7q-2 3-3.700 3Q2.200 18 3 13q1-6 4.500-6zM8 9.500v3.500M6.300 11.300h3.500"/>' + dot(15, 12.5) + dot(17, 10.3),
    '💡': '<path d="M8.500 16.500q0-2-1.700-3.700a6.500 6.500 0 1110.400 0q-1.700 1.700-1.700 3.700zM9.500 20.500h5"/>',
    '🏅': '<circle cx="12" cy="15" r="6"/><path d="M8.500 10L5 2.500M15.500 10L19 2.500M12 12.500v5M10.500 13.500l1.500-1"/>',
    '📚': '<path d="M12 6.500Q8 3.500 2.500 4.500v14q5.500-1 9.500 2 4-3 9.500-2v-14Q16 3.500 12 6.500zM12 6.500v14"/>',
    '🗿': '<path d="M12 2.500l1.500 8L18 20.500h-4a2 2 0 00-4 0H6l4.500-10zM8.500 14h7"/>',
    '🔭': '<path d="M3 11.500l12-6.500 2.500 4.500-12 6.500zM15.500 5.500l3.500-2 2.500 4.500-3.500 2M11 13.500l-3.500 7.500M11.500 13.500L15 21"/>',
    '💻': '<rect x="4" y="4.500" width="16" height="11" rx="2"/><path d="M2 19.500h20"/>',
    '🍫': '<path d="M3 11.500L11.500 3H20v8.500L11.500 21z" transform="translate(0 -.5)"/><circle cx="16" cy="7.300" r="1.600"/>',
    '🌍': '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3q-8 9 0 18M12 3q8 9 0 18"/>',
    '🔬': '<path d="M9.500 3h5M10.500 3v6L4.500 18.500q-1 2.500 1.500 2.500h12q2.500 0 1.500-2.500L13.500 9V3M7.500 15.500h9"/>',
    '🍽️': '<path d="M5 3v5a2.500 2.500 0 005 0V3M7.500 3v18M17.500 21V3q-4 2-4 8.500h4"/>',
    '🤪': '<circle cx="12" cy="12" r="9"/><circle cx="8.500" cy="9.500" r="2"/><path d="M14 9.500h3M7.500 14.500h9M12 14.500v2.500a2 2 0 004 0v-2.500"/>',
    '🧩': '<path d="M4 8h4.500q-1.500-4.500 1.800-4.500T12 8h5v4.500q4.500-1.500 4.500 1.800T17 16v4.500H4V16q3.500 1 3.500-1.800T4 12.500z"/>',
    '💶': '<circle cx="12" cy="12" r="9"/><path d="M16 8.500q-6-3-7 3.500 1 6.500 7 3.500M6.500 11h6M6.500 13.500h6"/>',
    '🏠': '<path d="M3 11.500L12 4l9 7.500M5.500 10v10.500h13V10M10 20.500v-6h4v6"/>',
    '📼': '<rect x="2.500" y="5" width="19" height="14" rx="2.500"/><circle cx="8" cy="11.500" r="2.200"/><circle cx="16" cy="11.500" r="2.200"/><path d="M8 13.700h8M7 19l1.500-2.500h7L17 19"/>',
    '🥂': '<path d="M6 3h12l-1 6a5 5 0 01-10 0zM12 14v6.500M8 20.500h8M6.500 7h11"/>',
    '🇫🇷': '<path d="M4 21.500V3M4 4h16.500v10.500H4M9.500 4v10.500M15 4v10.500"/>',
    '🏔️': '<path d="M2 20L9.500 5.500 14 14l2.500-4L22 20zM7 10.500l2.500 1.500 2.300-1.800"/>',
    '🌊': '<path d="M2 8q2.500-3 5 0t5 0 5 0 5 0M2 13.500q2.500-3 5 0t5 0 5 0 5 0M2 19q2.500-3 5 0t5 0 5 0 5 0"/>',
    '🗺️': '<path d="M3 6l6-2.500 6 2.500 6-2.500V18l-6 2.500L9 18l-6 2.500zM9 3.500V18M15 6v14.500"/>',
    '🏙️': '<path d="M3 20.500V9h6v11.500M9 20.500V3.500h7v17M16 20.500V11h5v9.500M1.500 20.500h21M12.500 7.500v0M12.500 11.500v0M12.500 15.500v0"/>',
    '✈️': '<path d="M12 2.500q1.800 1.500 1.800 5l7.200 5v2.500l-7.200-2v4.500l2.200 2v2L12 20.500 8 21.500v-2l2.200-2V13L3 15v-2.500l7.200-5q0-3.500 1.800-5z"/>',
    '🐘': '<ellipse cx="12" cy="16" rx="4.500" ry="4"/><circle cx="5" cy="11" r="1.700" fill="currentColor"/><circle cx="9.500" cy="6.500" r="1.800" fill="currentColor"/><circle cx="14.500" cy="6.500" r="1.800" fill="currentColor"/><circle cx="19" cy="11" r="1.700" fill="currentColor"/>',
    '🪐': '<circle cx="12" cy="12" r="5.500"/><path d="M6.800 14Q1.500 17.500 2.500 19q2 2 10.500-3t8-9.500Q20 5 14.500 7.500"/>',
    '🍔': '<path d="M3.500 10.500q0-6 8.500-6t8.500 6zM2.500 14q2.400 2 4.800 0t4.700 0 4.700 0 4.800 0M4 17.500h16q0 3-3 3H7q-3 0-3-3z"/>'
  };
  NG.icon = function (e) {
    return I[e] ? '<svg class="ng-ic" viewBox="0 0 24 24" aria-hidden="true">' + I[e] + '</svg>' : NG.esc ? NG.esc(e) : e;
  };
  const css = document.createElement('style');
  css.textContent = '.ng-ic{width:1.15em;height:1.15em;flex:none;vertical-align:-.2em;fill:none;stroke:currentColor;stroke-width:2.2;stroke-linecap:round;stroke-linejoin:round}';
  document.head.appendChild(css);
})(window);
