// Ilustraciones noir dibujadas en SVG: retratos de personajes y fotos de pruebas.
// Todo se genera a partir de unos pocos parámetros definidos en cada caso.

let contador = 0;

export function defs(id) {
  return `
  <defs>
    <radialGradient id="${id}-fondo" cx="30%" cy="25%" r="85%">
      <stop offset="0" stop-color="#6d6d6d"/><stop offset=".55" stop-color="#2a2a2a"/><stop offset="1" stop-color="#080808"/>
    </radialGradient>
    <linearGradient id="${id}-sombra" x1="0" x2="1">
      <stop offset=".42" stop-color="#000" stop-opacity="0"/><stop offset=".58" stop-color="#000" stop-opacity=".62"/>
    </linearGradient>
    <radialGradient id="${id}-vineta" cx="50%" cy="45%" r="70%">
      <stop offset=".6" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".75"/>
    </radialGradient>
    <filter id="${id}-grano" x="0" y="0" width="100%" height="100%">
      <feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" stitchTiles="stitch" result="r"/>
      <feColorMatrix type="saturate" values="0" in="r" result="g"/>
      <feComponentTransfer in="g" result="g2"><feFuncA type="linear" slope=".22"/></feComponentTransfer>
      <feBlend in="SourceGraphic" in2="g2" mode="overlay"/>
    </filter>
  </defs>`;
}

const PIEL = { clara: '#d8d0c4', media: '#b3a896', oscura: '#7d7366', palida: '#e6e1d8' };
const PELO = { negro: '#151515', castano: '#3b3530', gris: '#8f8b86', rubio: '#c9bfa6', blanco: '#d9d6d0' };

/**
 * Retrato de un personaje.
 * p = { piel, pelo: 'corto'|'largo'|'ondulado'|'recogido'|'calvo'|'engominado',
 *       color_pelo, sombrero: null|'fedora'|'boina'|'pamela'|'gorra', bigote, barba, gafas,
 *       cigarro, ropa: 'traje'|'vestido'|'camarero'|'uniforme'|'abrigo', cuello: 'corbata'|'pajarita'|'perlas'|null,
 *       cara: 'ancha'|'fina'|'normal', cicatriz, pendientes, labios }
 */
export function retrato(p = {}) {
  const id = `r${++contador}`;
  const piel = PIEL[p.piel] || PIEL.clara;
  const pelo = PELO[p.color_pelo] || PELO.negro;
  const rx = p.cara === 'ancha' ? 41 : p.cara === 'fina' ? 33 : 37;
  const ry = p.cara === 'ancha' ? 46 : 50;
  const cy = 112;
  const partes = [];

  // Pelo trasero (largo / ondulado)
  if (p.pelo === 'largo') partes.push(`<path d="M${100 - rx - 10} ${cy - 20} Q${100 - rx - 22} ${cy + 70} ${100 - rx - 4} ${cy + 88} L${100 + rx + 4} ${cy + 88} Q${100 + rx + 22} ${cy + 70} ${100 + rx + 10} ${cy - 20} Z" fill="${pelo}"/>`);
  if (p.pelo === 'ondulado') partes.push(`<path d="M${100 - rx - 12} ${cy - 10} q-14 25 0 45 q-12 18 6 34 L${100 + rx + 6} ${cy + 69} q18 -16 6 -34 q14 -20 0 -45 Z" fill="${pelo}"/>`);

  // Ropa
  const ropa = p.ropa || 'traje';
  if (ropa === 'vestido') {
    partes.push(`<path d="M10 240 Q18 182 70 172 L100 196 L130 172 Q182 182 190 240 Z" fill="#141414"/>`);
    partes.push(`<path d="M70 172 Q100 210 130 172 L126 168 Q100 196 74 168 Z" fill="${piel}"/>`);
  } else if (ropa === 'camarero') {
    partes.push(`<path d="M14 240 Q22 180 100 168 Q178 180 186 240 Z" fill="#e8e4dc"/>`);
    partes.push(`<path d="M44 240 L60 186 L100 230 L140 186 L156 240 Z" fill="#1b1b1b"/>`);
  } else if (ropa === 'uniforme') {
    partes.push(`<path d="M14 240 Q22 180 100 168 Q178 180 186 240 Z" fill="#23262c"/>`);
    partes.push(`<circle cx="100" cy="206" r="3" fill="#b9a46a"/><circle cx="100" cy="224" r="3" fill="#b9a46a"/>`);
    partes.push(`<path d="M80 172 L100 192 L120 172 Z" fill="#cfcac0"/>`);
  } else if (ropa === 'abrigo') {
    partes.push(`<path d="M8 240 Q16 176 100 166 Q184 176 192 240 Z" fill="#2c2a27"/>`);
    partes.push(`<path d="M62 176 L100 236 L82 240 L48 186 Z M138 176 L100 236 L118 240 L152 186 Z" fill="#1a1918"/>`);
    partes.push(`<path d="M84 172 L100 200 L116 172 Z" fill="#d7d2c7"/>`);
  } else {
    partes.push(`<path d="M12 240 Q20 178 100 168 Q180 178 188 240 Z" fill="#1c1c1e"/>`);
    partes.push(`<path d="M78 172 L100 222 L122 172 Z" fill="#dedad2"/>`);
    partes.push(`<path d="M70 176 L100 236 L92 240 L60 186 Z M130 176 L100 236 L108 240 L140 186 Z" fill="#111"/>`);
  }
  // Cuello
  partes.push(`<rect x="88" y="${cy + ry - 14}" width="24" height="26" fill="${piel}"/>`);
  partes.push(`<path d="M88 ${cy + ry - 4} Q100 ${cy + ry + 6} 112 ${cy + ry - 4}" stroke="#000" stroke-opacity=".25" fill="none" stroke-width="3"/>`);
  if (p.cuello === 'corbata') partes.push(`<path d="M96 176 L104 176 L107 214 L100 224 L93 214 Z" fill="#3d3d3d"/><path d="M95 172 L105 172 L103 180 L97 180 Z" fill="#2a2a2a"/>`);
  if (p.cuello === 'pajarita') partes.push(`<path d="M86 172 L98 177 L86 183 Z M114 172 L102 177 L114 183 Z" fill="#111"/><rect x="97" y="174" width="6" height="6" fill="#111"/>`);
  if (p.cuello === 'perlas') for (let i = 0; i < 9; i++) partes.push(`<circle cx="${76 + i * 6}" cy="${174 + Math.sin((i / 8) * Math.PI) * 12}" r="3.2" fill="#f2efe8"/>`);

  // Orejas y cara
  partes.push(`<ellipse cx="${100 - rx}" cy="${cy + 4}" rx="7" ry="11" fill="${piel}"/><ellipse cx="${100 + rx}" cy="${cy + 4}" rx="7" ry="11" fill="${piel}"/>`);
  if (p.pendientes) partes.push(`<circle cx="${100 - rx}" cy="${cy + 17}" r="3.5" fill="#eee"/><circle cx="${100 + rx}" cy="${cy + 17}" r="3.5" fill="#eee"/>`);
  partes.push(`<ellipse cx="100" cy="${cy}" rx="${rx}" ry="${ry}" fill="${piel}"/>`);

  // Rasgos (con clases rv-* para poder animar expresiones desde CSS)
  const ojoY = cy - 4;
  partes.push(`<path class="rv-ceja-i" d="M80 ${ojoY - 9} q8 -4 15 -1" stroke="#1a1a1a" stroke-width="3" fill="none" stroke-linecap="round"/>`);
  partes.push(`<path class="rv-ceja-d" d="M105 ${ojoY - 10} q8 -3 15 1" stroke="#1a1a1a" stroke-width="3" fill="none" stroke-linecap="round"/>`);
  partes.push(`<g class="rv-ojos"><g class="rv-pupilas">
    <ellipse cx="87" cy="${ojoY}" rx="5" ry="3.2" fill="#111"/><ellipse cx="113" cy="${ojoY}" rx="5" ry="3.2" fill="#111"/>
    <circle cx="88.5" cy="${ojoY - 1}" r="1.1" fill="#fff" opacity=".7"/><circle cx="114.5" cy="${ojoY - 1}" r="1.1" fill="#fff" opacity=".7"/>
  </g></g>`);
  partes.push(`<path d="M100 ${ojoY + 4} L96 ${ojoY + 22} Q100 ${ojoY + 25} 104 ${ojoY + 22}" stroke="#000" stroke-opacity=".35" stroke-width="2" fill="none"/>`);
  const bocaY = cy + 31;
  const trazo = p.labios ? 'stroke="#3a1418" stroke-width="5"' : 'stroke="#2a1a1a" stroke-width="2.5"';
  partes.push(`<g class="rv-boca" fill="none" stroke-linecap="round" ${trazo}>
    <path class="rv-b-neutra" d="M90 ${bocaY} Q100 ${bocaY + 3} 110 ${bocaY - 1}"/>
    <path class="rv-b-sonrisa" d="M88 ${bocaY - 3} Q100 ${bocaY + 7} 112 ${bocaY - 3}"/>
    <path class="rv-b-triste" d="M90 ${bocaY + 3} Q100 ${bocaY - 3} 110 ${bocaY + 3}"/>
    <path class="rv-b-mueca" d="M90 ${bocaY + 1} Q102 ${bocaY + 2} 112 ${bocaY - 5}"/>
    <ellipse class="rv-b-abierta" cx="100" cy="${bocaY + 1}" rx="7" ry="4.5" fill="#1a0c0c" stroke-width="${p.labios ? 3 : 1.5}"/>
  </g>`);
  partes.push(`<path class="rv-sudor" d="M${100 + rx - 9} ${cy - 22} q-4 7 0 10 q4 -3 0 -10 Z" fill="#dfeaf2"/>`);
  if (p.bigote) partes.push(`<path d="M86 ${cy + 26} Q100 ${cy + 17} 114 ${cy + 26} Q100 ${cy + 23} 86 ${cy + 26} Z" fill="${pelo}"/>`);
  if (p.barba) partes.push(`<path d="M${100 - rx + 4} ${cy + 8} Q${100 - rx + 8} ${cy + ry + 8} 100 ${cy + ry + 4} Q${100 + rx - 8} ${cy + ry + 8} ${100 + rx - 4} ${cy + 8} Q100 ${cy + 46} ${100 - rx + 4} ${cy + 8} Z" fill="${pelo}" opacity=".9"/>`);
  if (p.cicatriz) partes.push(`<path d="M116 ${cy - 8} L124 ${cy + 16}" stroke="#5a3a3a" stroke-width="2"/><path d="M117 ${cy} l6 -2 M119 ${cy + 6} l6 -2" stroke="#5a3a3a" stroke-width="1.5"/>`);
  if (p.gafas) partes.push(`<g stroke="#0c0c0c" stroke-width="2.5" fill="#fff" fill-opacity=".08"><circle cx="87" cy="${ojoY}" r="11"/><circle cx="113" cy="${ojoY}" r="11"/><path d="M98 ${ojoY} h4 M76 ${ojoY - 2} l-10 -3 M124 ${ojoY - 2} l10 -3" fill="none"/></g>`);

  // Pelo superior
  const top = cy - ry;
  switch (p.pelo) {
    case 'calvo':
      partes.push(`<path d="M${100 - rx} ${cy - 6} q-2 -14 4 -20 M${100 + rx} ${cy - 6} q2 -14 -4 -20" stroke="${pelo}" stroke-width="6" fill="none"/>`);
      break;
    case 'largo': case 'ondulado':
      partes.push(`<path d="M${100 - rx - 6} ${cy - 2} Q${100 - rx - 8} ${top - 14} 100 ${top - 10} Q${100 + rx + 10} ${top - 12} ${100 + rx + 6} ${cy - 2} Q${100 + 20} ${top + 6} 96 ${top + 14} Q${100 - rx} ${top + 22} ${100 - rx - 6} ${cy - 2} Z" fill="${pelo}"/>`);
      break;
    case 'recogido':
      partes.push(`<circle cx="100" cy="${top - 10}" r="18" fill="${pelo}"/>`);
      partes.push(`<path d="M${100 - rx - 3} ${cy - 6} Q${100 - rx} ${top - 8} 100 ${top - 6} Q${100 + rx} ${top - 8} ${100 + rx + 3} ${cy - 6} Q${100 + rx - 6} ${top + 14} 100 ${top + 10} Q${100 - rx + 6} ${top + 14} ${100 - rx - 3} ${cy - 6} Z" fill="${pelo}"/>`);
      break;
    case 'engominado':
      partes.push(`<path d="M${100 - rx - 2} ${cy - 8} Q${100 - rx} ${top - 10} 104 ${top - 9} Q${100 + rx + 4} ${top - 6} ${100 + rx + 2} ${cy - 8} Q${100 + rx - 6} ${top + 10} 100 ${top + 8} L${100 - rx + 6} ${top + 16} Z" fill="${pelo}"/>`);
      partes.push(`<path d="M${100 - rx + 10} ${top + 2} Q100 ${top - 8} ${100 + rx - 6} ${top + 4}" stroke="#fff" stroke-opacity=".25" stroke-width="2" fill="none"/>`);
      break;
    default:
      partes.push(`<path d="M${100 - rx - 2} ${cy - 4} Q${100 - rx - 2} ${top - 10} 100 ${top - 8} Q${100 + rx + 2} ${top - 10} ${100 + rx + 2} ${cy - 4} Q${100 + rx - 4} ${top + 12} 100 ${top + 10} Q${100 - rx + 4} ${top + 12} ${100 - rx - 2} ${cy - 4} Z" fill="${pelo}"/>`);
  }

  // Sombreros
  switch (p.sombrero) {
    case 'fedora':
      partes.push(`<ellipse cx="100" cy="${top + 10}" rx="${rx + 34}" ry="11" fill="#151515"/>`);
      partes.push(`<path d="M${100 - rx + 2} ${top + 10} Q${100 - rx + 2} ${top - 36} 100 ${top - 30} Q${100 + rx - 2} ${top - 36} ${100 + rx - 2} ${top + 10} Z" fill="#1d1d1d"/>`);
      partes.push(`<path d="M86 ${top - 26} Q100 ${top - 18} 114 ${top - 26}" stroke="#000" stroke-width="3" fill="none"/>`);
      partes.push(`<rect x="${100 - rx + 2}" y="${top - 2}" width="${2 * rx - 4}" height="9" fill="#060606"/>`);
      break;
    case 'boina':
      partes.push(`<path d="M${100 - rx - 8} ${top + 8} Q${100 - rx - 6} ${top - 22} 104 ${top - 20} Q${100 + rx + 20} ${top - 14} ${100 + rx + 6} ${top + 8} Z" fill="#262626"/>`);
      break;
    case 'pamela':
      partes.push(`<ellipse cx="96" cy="${top + 6}" rx="${rx + 48}" ry="14" fill="#151515" transform="rotate(-8 96 ${top + 6})"/>`);
      partes.push(`<path d="M${100 - rx + 6} ${top + 4} Q${100 - rx + 6} ${top - 26} 98 ${top - 24} Q${100 + rx - 6} ${top - 26} ${100 + rx - 8} ${top} Z" fill="#1d1d1d"/>`);
      partes.push(`<path d="M${100 + rx - 14} ${top - 10} q22 -18 34 -8" stroke="#ccc" stroke-width="2" fill="none" opacity=".6"/>`);
      break;
    case 'gorra':
      partes.push(`<path d="M${100 - rx - 2} ${top + 10} Q${100 - rx} ${top - 22} 100 ${top - 20} Q${100 + rx} ${top - 22} ${100 + rx + 2} ${top + 10} Z" fill="#20232a"/>`);
      partes.push(`<path d="M${100 - rx - 4} ${top + 10} Q100 ${top + 24} ${100 + rx + 4} ${top + 10} Z" fill="#0c0c0c"/>`);
      partes.push(`<circle cx="100" cy="${top - 4}" r="5" fill="#b9a46a"/>`);
      break;
  }

  // Cigarro
  if (p.cigarro) {
    partes.push(`<path d="M108 ${cy + 31} L134 ${cy + 36}" stroke="#eee" stroke-width="4" stroke-linecap="round"/><circle cx="135" cy="${cy + 36}" r="2.5" fill="#ff6a2a"/>`);
    partes.push(`<path d="M136 ${cy + 30} q-8 -14 4 -26 q10 -12 0 -28 q-6 -10 6 -20" stroke="#fff" stroke-opacity=".28" stroke-width="5" fill="none" stroke-linecap="round">
      <animate attributeName="stroke-opacity" values=".1;.32;.18;.1" dur="5s" repeatCount="indefinite"/>
      <animateTransform attributeName="transform" type="translate" values="0 0;-3 -4;2 -8;0 0" dur="6s" repeatCount="indefinite"/>
    </path>`);
  }

  return `<svg viewBox="0 0 200 240" xmlns="http://www.w3.org/2000/svg" role="img">${defs(id)}
    <rect width="200" height="240" fill="url(#${id}-fondo)"/>
    <path d="M150 0 L200 0 L200 240 L118 240 Z" fill="#000" opacity=".25"/>
    <g filter="url(#${id}-grano)">${partes.join('')}
      <rect width="200" height="240" fill="url(#${id}-sombra)"/>
    </g>
    <rect width="200" height="240" fill="url(#${id}-vineta)"/>
  </svg>`;
}

// ------------------------------------------------------------------ pruebas y objetos

const PAPEL = '#d9d1bd';
const garabatos = (x, y, n, ancho = 90, sep = 9) =>
  Array.from({ length: n }, (_, i) => `<path d="M${x} ${y + i * sep} q${ancho / 4} -2 ${ancho / 2} 0 t${ancho / 2 - (i % 3) * 8} 0" stroke="#3a332a" stroke-width="1.6" fill="none" opacity=".75"/>`).join('');

const DIBUJOS = {
  caja_fuerte: () => `
    <rect x="45" y="25" width="110" height="110" rx="4" fill="#3b3b3b" stroke="#111" stroke-width="3"/>
    <rect x="55" y="35" width="90" height="90" fill="#2c2c2c" stroke="#555"/>
    <circle cx="100" cy="80" r="22" fill="#9a9a9a" stroke="#222" stroke-width="3"/>
    <circle cx="100" cy="80" r="6" fill="#333"/>
    ${Array.from({ length: 12 }, (_, i) => `<line x1="100" y1="60" x2="100" y2="64" stroke="#222" stroke-width="2" transform="rotate(${i * 30} 100 80)"/>`).join('')}
    <rect x="128" y="72" width="8" height="18" fill="#888"/>
    <path d="M155 25 L175 40 L175 150 L155 135 Z" fill="#202020"/>`,
  partitura: () => `
    <rect x="35" y="15" width="130" height="130" fill="${PAPEL}" transform="rotate(-4 100 80)"/>
    <g transform="rotate(-4 100 80)">
      ${[35, 70, 105].map((y) => Array.from({ length: 5 }, (_, i) => `<line x1="45" x2="155" y1="${y + i * 4}" y2="${y + i * 4}" stroke="#333" stroke-width=".8"/>`).join('')).join('')}
      ${Array.from({ length: 14 }, (_, i) => `<ellipse cx="${52 + i * 7.5}" cy="${38 + ((i * 7) % 13) + Math.floor(i / 5) * 35}" rx="3" ry="2.2" fill="#222"/>`).join('')}
      <path d="M120 128 q8 -6 14 0 q6 6 14 -2" stroke="#4a4a8a" stroke-width="2" fill="none"/>
    </g>`,
  nota: () => `
    <path d="M40 30 L150 22 L162 128 L48 140 Z" fill="${PAPEL}"/>
    <path d="M40 30 L95 70 L150 22 M48 140 L100 80 L162 128" stroke="#000" stroke-opacity=".15" fill="none"/>
    ${garabatos(58, 48, 7, 86, 11)}`,
  carta: () => `
    <rect x="30" y="40" width="140" height="90" fill="${PAPEL}"/>
    <path d="M30 40 L100 92 L170 40" stroke="#8a826f" stroke-width="2" fill="none"/>
    <rect x="140" y="48" width="20" height="24" fill="#7a2a2a" opacity=".8"/>
    ${garabatos(48, 104, 2, 60, 9)}`,
  vaso: () => `
    <path d="M70 45 L130 45 L124 135 L76 135 Z" fill="#fff" fill-opacity=".12" stroke="#ddd" stroke-width="2"/>
    <path d="M73 85 L127 85 L124 133 L76 133 Z" fill="#8a5a22" opacity=".85"/>
    <rect x="84" y="78" width="16" height="14" fill="#fff" opacity=".35" transform="rotate(12 92 85)"/>
    <path d="M76 52 L80 128" stroke="#fff" stroke-opacity=".4" stroke-width="3"/>`,
  llave: () => `
    <circle cx="60" cy="80" r="24" fill="none" stroke="#b9a46a" stroke-width="9"/>
    <rect x="82" y="75" width="80" height="10" fill="#b9a46a"/>
    <rect x="140" y="85" width="8" height="16" fill="#b9a46a"/><rect x="152" y="85" width="8" height="11" fill="#b9a46a"/>`,
  pistola: () => `
    <path d="M30 60 L160 60 L160 80 L80 80 L72 125 L46 125 L52 80 L30 80 Z" fill="#1b1b1b" stroke="#555"/>
    <circle cx="82" cy="90" r="8" fill="none" stroke="#555" stroke-width="3"/>
    <rect x="34" y="54" width="10" height="6" fill="#333"/>`,
  foto: () => `
    <rect x="40" y="20" width="120" height="120" fill="#eee"/>
    <rect x="48" y="28" width="104" height="86" fill="#333"/>
    <circle cx="82" cy="58" r="12" fill="#888"/><path d="M62 114 Q82 72 102 114 Z" fill="#888"/>
    <circle cx="118" cy="62" r="11" fill="#aaa"/><path d="M100 114 Q118 78 136 114 Z" fill="#aaa"/>
    ${garabatos(60, 126, 1, 70)}`,
  reloj: () => `
    <circle cx="100" cy="85" r="44" fill="#c9b67c" stroke="#6b5a2a" stroke-width="4"/>
    <circle cx="100" cy="85" r="36" fill="#f1ead6"/>
    <rect x="94" y="30" width="12" height="12" fill="#c9b67c"/><circle cx="100" cy="26" r="7" fill="none" stroke="#c9b67c" stroke-width="3"/>
    <path d="M100 85 L100 60 M100 85 L118 92" stroke="#222" stroke-width="3" stroke-linecap="round"/>
    <path d="M70 60 L130 112 M78 112 L126 64" stroke="#555" stroke-width="1"/>`,
  documento: () => `
    <rect x="50" y="15" width="100" height="130" fill="${PAPEL}"/>
    <rect x="62" y="28" width="50" height="8" fill="#3a332a" opacity=".8"/>
    ${garabatos(62, 50, 8, 74, 10)}
    <circle cx="128" cy="126" r="12" fill="none" stroke="#7a2a2a" stroke-width="2.5"/>`,
  recibo: () => `
    <path d="M65 15 L135 15 L135 140 l-7 -5 l-7 5 l-7 -5 l-7 5 l-7 -5 l-7 5 l-7 -5 l-7 5 l-7 -5 l-7 5 Z" fill="#e3dccb"/>
    <rect x="75" y="26" width="50" height="6" fill="#333"/>
    ${Array.from({ length: 7 }, (_, i) => `<rect x="75" y="${44 + i * 10}" width="${30 + ((i * 13) % 20)}" height="3" fill="#555"/><rect x="115" y="${44 + i * 10}" width="10" height="3" fill="#555"/>`).join('')}`,
  colilla: () => `
    <ellipse cx="100" cy="110" rx="60" ry="14" fill="#000" opacity=".4"/>
    <rect x="70" y="92" width="60" height="12" rx="3" fill="#eee" transform="rotate(-12 100 98)"/>
    <rect x="70" y="92" width="18" height="12" rx="2" fill="#c78a3b" transform="rotate(-12 100 98)"/>
    <path d="M128 88 l6 -2" stroke="#333" stroke-width="5"/>`,
  cerillas: () => `
    <rect x="50" y="40" width="100" height="70" fill="#7a1a1a"/>
    <rect x="50" y="40" width="100" height="16" fill="#5a1010"/>
    <path d="M70 72 h60 M70 84 h40" stroke="#e8d6a8" stroke-width="4"/>`,
  billete: () => `
    <rect x="30" y="50" width="140" height="60" fill="#d8cfb3" stroke="#8a826f" stroke-dasharray="4 3"/>
    <line x1="130" y1="50" x2="130" y2="110" stroke="#8a826f" stroke-dasharray="3 3"/>
    <rect x="42" y="62" width="70" height="8" fill="#3a332a"/>
    ${garabatos(42, 84, 2, 70, 10)}
    <text x="150" y="88" font-family="monospace" font-size="14" text-anchor="middle" fill="#3a332a">Nº</text>`,
  dinero: () => `
    ${[0, 1, 2].map((i) => `<rect x="${40 + i * 6}" y="${50 - i * 8}" width="110" height="56" fill="#9fae94" stroke="#4a5a44" transform="rotate(${-6 + i * 5} 100 80)"/>`).join('')}
    <circle cx="100" cy="64" r="14" fill="none" stroke="#4a5a44" stroke-width="2"/>`,
  huella: () => `
    <ellipse cx="100" cy="80" rx="34" ry="46" fill="none" stroke="#ccc" stroke-width="2"/>
    ${Array.from({ length: 7 }, (_, i) => `<ellipse cx="100" cy="${82 + i}" rx="${30 - i * 4}" ry="${42 - i * 6}" fill="none" stroke="#ccc" stroke-width="2"/>`).join('')}`,
  sangre: () => `
    <path d="M70 70 q20 -30 40 0 q30 10 10 40 q-30 20 -50 -5 q-20 -20 0 -35 Z" fill="#5a0a0e"/>
    <circle cx="140" cy="60" r="6" fill="#5a0a0e"/><circle cx="54" cy="118" r="4" fill="#5a0a0e"/>`,
  declaracion: () => `
    <rect x="40" y="18" width="120" height="124" fill="${PAPEL}"/>
    <text x="56" y="62" font-family="Georgia, serif" font-size="54" fill="#7a2a2a">“</text>
    ${garabatos(58, 70, 6, 84, 11)}`,
  telefono: () => `
    <path d="M50 120 L150 120 L140 80 L60 80 Z" fill="#1b1b1b"/>
    <circle cx="100" cy="100" r="15" fill="#333" stroke="#777"/>
    <path d="M50 70 q50 -40 100 0 l-12 10 q-38 -26 -76 0 Z" fill="#111" stroke="#555"/>`,
  maleta: () => `
    <rect x="35" y="55" width="130" height="80" rx="6" fill="#5a3e22" stroke="#2a1a0a" stroke-width="3"/>
    <path d="M80 55 v-14 h40 v14" stroke="#2a1a0a" stroke-width="6" fill="none"/>
    <rect x="60" y="88" width="10" height="12" fill="#b9a46a"/><rect x="130" y="88" width="10" height="12" fill="#b9a46a"/>`,
  lupa: () => `
    <circle cx="88" cy="72" r="34" fill="#fff" fill-opacity=".08" stroke="#bbb" stroke-width="7"/>
    <path d="M112 98 L150 136" stroke="#5a3e22" stroke-width="12" stroke-linecap="round"/>`,
};

/** Foto de una prueba u objeto: tipo es una clave de DIBUJOS. */
export function ilustracion(tipo) {
  const id = `i${++contador}`;
  const dibujo = (DIBUJOS[tipo] || DIBUJOS.lupa)();
  return `<svg viewBox="0 0 200 160" xmlns="http://www.w3.org/2000/svg" role="img">${defs(id)}
    <rect width="200" height="160" fill="url(#${id}-fondo)"/>
    <g filter="url(#${id}-grano)">${dibujo}</g>
    <rect width="200" height="160" fill="url(#${id}-vineta)"/>
  </svg>`;
}

export const TIPOS_ILUSTRACION = Object.keys(DIBUJOS);
