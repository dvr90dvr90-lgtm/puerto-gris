// Escenas panorámicas de los lugares, dibujadas en SVG con pequeñas animaciones (humo, lluvia, luces).
// Cada lugar del caso indica { "escena": "club" } o { "escena": { "tipo": "club", "rotulo": "MEDIANOCHE" } }.

let n = 0;

function azarFijo(semilla) {
  let a = semilla >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function defs(id) {
  return `<defs>
    <filter id="${id}-blur" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="14"/></filter>
    <filter id="${id}-brillo" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="4" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
    <filter id="${id}-ruido"><feTurbulence type="fractalNoise" baseFrequency=".85" numOctaves="2" stitchTiles="stitch"/><feColorMatrix type="saturate" values="0"/></filter>
    <radialGradient id="${id}-vin" cx="50%" cy="45%" r="75%"><stop offset=".55" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".85"/></radialGradient>
    <linearGradient id="${id}-cono" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff4d6" stop-opacity=".22"/><stop offset="1" stop-color="#fff4d6" stop-opacity=".02"/></linearGradient>
    <linearGradient id="${id}-conoc" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffd27a" stop-opacity=".3"/><stop offset="1" stop-color="#ffd27a" stop-opacity="0"/></linearGradient>
    <radialGradient id="${id}-halo"><stop offset="0" stop-color="#ffe2a0" stop-opacity=".5"/><stop offset="1" stop-color="#ffe2a0" stop-opacity="0"/></radialGradient>
    <pattern id="${id}-ladrillo" width="40" height="16" patternUnits="userSpaceOnUse"><path d="M0 0.5 H40 M0 8.5 H40 M10 0 V8 M30 8 V16" stroke="#000" stroke-width="1.5" opacity=".6"/></pattern>
  </defs>`;
}

const parpadeo = (dur = 5, min = 0.3) =>
  `<animate attributeName="opacity" values="1;1;${min};1;${min + 0.3};1;1" keyTimes="0;.62;.64;.66;.7;.72;1" dur="${dur}s" repeatCount="indefinite"/>`;

const humo = (id, x, y, w, h, op = 0.08, dur = 20) =>
  `<ellipse cx="${x}" cy="${y}" rx="${w}" ry="${h}" fill="#c8c8c8" opacity="${op}" filter="url(#${id}-blur)">
    <animate attributeName="cx" values="${x};${x + 50};${x}" dur="${dur}s" repeatCount="indefinite"/>
    <animate attributeName="opacity" values="${op};${op * 1.7};${op}" dur="${dur * 0.7}s" repeatCount="indefinite"/>
  </ellipse>`;

const voluta = (x, y, s = 1, dur = 6) =>
  `<path d="M${x} ${y} q${-6 * s} ${-10 * s} ${2 * s} ${-20 * s} q${8 * s} ${-10 * s} 0 ${-22 * s} q${-5 * s} ${-8 * s} ${4 * s} ${-16 * s}" stroke="#ddd" stroke-width="${3 * s}" fill="none" stroke-linecap="round" opacity=".2">
    <animate attributeName="opacity" values=".05;.28;.12;.05" dur="${dur}s" repeatCount="indefinite"/>
    <animateTransform attributeName="transform" type="translate" values="0 0;-3 -5;3 -9;0 0" dur="${dur * 1.3}s" repeatCount="indefinite"/>
  </path>`;

function lluvia({ cantidad = 70, x0 = 0, x1 = 800, y0 = 0, y1 = 300, opacidad = 0.3, dur = 0.6, semilla = 1, largo = 18 } = {}) {
  const r = azarFijo(semilla);
  const alto = y1 - y0;
  let lineas = '';
  for (let i = 0; i < cantidad; i++) {
    const x = x0 + r() * (x1 - x0 + 80);
    const y = y0 + r() * alto;
    const l = largo * (0.6 + r() * 0.8);
    lineas += `<line x1="${x.toFixed(1)}" y1="${y.toFixed(1)}" x2="${(x - l * 0.22).toFixed(1)}" y2="${(y + l).toFixed(1)}"/>`;
  }
  const dx = (alto * 0.22).toFixed(1);
  return `<g stroke="#cdd6de" stroke-opacity="${opacidad}" stroke-width="1.2"><g>${lineas}<g transform="translate(${dx} ${-alto})">${lineas}</g>
    <animateTransform attributeName="transform" type="translate" from="0 0" to="${-dx} ${alto}" dur="${dur}s" repeatCount="indefinite"/></g></g>`;
}

function motas(x, y, w, h, cantidad = 12, semilla = 3) {
  const r = azarFijo(semilla);
  let s = '';
  for (let i = 0; i < cantidad; i++) {
    const px = x + r() * w;
    const py = y + r() * h;
    const d = 8 + r() * 10;
    s += `<circle cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="${(0.8 + r()).toFixed(1)}" fill="#fff" opacity="${(0.2 + r() * 0.4).toFixed(2)}">
      <animateTransform attributeName="transform" type="translate" values="0 0;${(r() * 16 - 8).toFixed(1)} -${(10 + r() * 20).toFixed(1)};0 0" dur="${d.toFixed(1)}s" repeatCount="indefinite"/></circle>`;
  }
  return s;
}

function charcos(lista, semilla = 7) {
  const r = azarFijo(semilla);
  return lista
    .map(([x, y, w]) => {
      let ondas = '';
      for (let i = 0; i < 3; i++) {
        const ox = x + (r() - 0.5) * w;
        const d = (1.2 + r() * 1.5).toFixed(1);
        const b = (r() * 2).toFixed(1);
        ondas += `<ellipse cx="${ox.toFixed(1)}" cy="${y}" rx="1" ry=".4" fill="none" stroke="#cfd6dd" stroke-width=".8">
          <animate attributeName="rx" values="1;12" dur="${d}s" begin="${b}s" repeatCount="indefinite"/>
          <animate attributeName="ry" values=".4;4" dur="${d}s" begin="${b}s" repeatCount="indefinite"/>
          <animate attributeName="opacity" values=".6;0" dur="${d}s" begin="${b}s" repeatCount="indefinite"/></ellipse>`;
      }
      return `<ellipse cx="${x}" cy="${y}" rx="${w}" ry="${w * 0.18}" fill="#2a3138" opacity=".55"/>${ondas}`;
    })
    .join('');
}

function mesaConSillas(x, y, s = 1) {
  const sillas = [-1, 1]
    .map((lado) => {
      const cx = x + lado * 18 * s;
      const top = y - 6 * s;
      const patas = [-12, -4, 4, 12].map((dx) => `<line x1="${cx + dx * s}" y1="${top}" x2="${cx + dx * s * 1.1}" y2="${top - 34 * s}"/>`).join('');
      return `<g stroke="#2a2420" stroke-width="${2.5 * s}">${patas}</g>
        <rect x="${cx - 15 * s}" y="${top - 2 * s}" width="${30 * s}" height="${5 * s}" fill="#241e1a"/>
        <rect x="${cx + lado * 12 * s - 3 * s}" y="${top + 3 * s}" width="${6 * s}" height="${22 * s}" fill="#1c1714"/>`;
    })
    .join('');
  return `<g>
    <rect x="${x - 4 * s}" y="${y}" width="${8 * s}" height="${48 * s}" fill="#120f0d"/>
    <ellipse cx="${x}" cy="${y + 48 * s}" rx="${22 * s}" ry="${5 * s}" fill="#0c0a09"/>
    <ellipse cx="${x}" cy="${y}" rx="${46 * s}" ry="${10 * s}" fill="#1d1916" stroke="#3a332b"/>
    ${sillas}
  </g>`;
}

// ------------------------------------------------------------------ escenas

const ESCENAS = {
  club(id, { rotulo }) {
    const botellas = Array.from({ length: 12 }, (_, i) => {
      const x = 28 + i * 18;
      const h = 22 + ((i * 7) % 12);
      const y = (i < 6 ? 96 : 96) - h;
      const fila = i % 2 ? 0 : 40;
      return `<g transform="translate(0 ${fila})"><rect x="${x}" y="${y}" width="11" height="${h}" rx="2" fill="${['#1d2a22', '#2a1d14', '#191919', '#2b2414'][i % 4]}"/>
        <rect x="${x + 3.5}" y="${y - 8}" width="4" height="9" fill="#151515"/><line x1="${x + 3}" y1="${y + 3}" x2="${x + 3}" y2="${y + h - 4}" stroke="#d8c690" stroke-opacity=".3"/></g>`;
    }).join('');
    return `
      <linearGradient id="${id}-pared" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#221d19"/><stop offset="1" stop-color="#0b0a09"/></linearGradient>
      <rect width="800" height="300" fill="url(#${id}-pared)"/>
      <rect y="182" width="800" height="118" fill="#110f0d"/>
      <rect y="236" width="800" height="64" fill="#0a0908"/>
      ${rotulo ? `<g filter="url(#${id}-brillo)"><text x="640" y="64" font-family="'Playfair Display', Georgia, serif" font-style="italic" font-size="36" fill="#ff5a6a" text-anchor="middle">${rotulo}${parpadeo(6, 0.35)}</text></g>` : ''}
      <rect x="16" y="58" width="236" height="4" fill="#2d2620"/><rect x="16" y="98" width="236" height="4" fill="#2d2620"/>
      ${botellas}
      <rect x="0" y="152" width="262" height="90" fill="#1b1612"/>
      <rect x="0" y="146" width="270" height="9" fill="#3a2e24"/>
      <line x1="0" y1="228" x2="262" y2="228" stroke="#8a7340" stroke-width="3" opacity=".7"/>
      <path d="M60 146 l4 -14 h10 l4 14 Z M200 146 l3 -12 h9 l3 12 Z" fill="#fff" opacity=".12"/>
      <polygon points="560,0 592,0 700,244 452,244" fill="url(#${id}-cono)"><animate attributeName="opacity" values=".85;1;.9;.85" dur="7s" repeatCount="indefinite"/></polygon>
      <ellipse cx="576" cy="244" rx="125" ry="12" fill="#fff4d6" opacity=".07"/>
      <rect x="500" y="128" width="152" height="104" fill="#0e0d0c" stroke="#2c2825"/>
      <rect x="500" y="124" width="152" height="8" fill="#191714"/>
      <rect x="506" y="168" width="140" height="11" fill="#d8d2c4" opacity=".9"/>
      ${Array.from({ length: 13 }, (_, i) => (i % 7 === 2 || i % 7 === 6 ? '' : `<rect x="${511 + i * 10.5}" y="168" width="5" height="7" fill="#111"/>`)).join('')}
      <rect x="540" y="204" width="72" height="8" fill="#191512"/>
      <path d="M612 124 l2 -12 h10 l2 12 Z" fill="#fff" opacity=".18"/>
      ${motas(470, 20, 200, 210, 14, 4)}
      <g fill="#e8d9a8" opacity=".5"><path d="M150 0 V28"/><circle cx="150" cy="32" r="5" filter="url(#${id}-brillo)"/><circle cx="420" cy="28" r="4" filter="url(#${id}-brillo)"/></g>
      <line x1="150" y1="0" x2="150" y2="28" stroke="#333"/><line x1="420" y1="0" x2="420" y2="24" stroke="#333"/>
      ${mesaConSillas(330, 214, 1)}
      ${mesaConSillas(752, 226, 1.1)}
      ${mesaConSillas(395, 262, 1.45)}
      <ellipse cx="420" cy="258" rx="11" ry="3.5" fill="#3a3a3a"/><rect x="414" y="254" width="9" height="2.5" fill="#ddd" transform="rotate(-15 418 255)"/>
      ${voluta(422, 252, 1, 6)}
      ${humo(id, 200, 40, 220, 26, 0.08, 22)}${humo(id, 560, 28, 260, 22, 0.07, 26)}${humo(id, 380, 74, 180, 18, 0.05, 19)}`;
  },

  oficina(id) {
    const persiana = Array.from({ length: 18 }, (_, i) => `<rect x="520" y="${34 + i * 9.4}" width="240" height="4" fill="#24221f"/>`).join('');
    const franjas = Array.from({ length: 7 }, (_, i) => `<polygon points="${300 - i * 22},${60 + i * 22} ${300 - i * 22},${68 + i * 22} ${120 - i * 22},${130 + i * 22} ${120 - i * 22},${122 + i * 22}" fill="#e8dcc0" opacity=".05"/>`).join('');
    const ventanas = Array.from({ length: 9 }, (_, i) => `<rect x="${540 + (i % 5) * 42}" y="${120 + Math.floor(i / 5) * 24}" width="6" height="8" fill="#e6c870" opacity="${0.25 + (i % 3) * 0.15}"/>`).join('');
    return `
      <rect width="800" height="300" fill="#151412"/>
      <rect width="800" height="232" fill="#1c1a17"/>
      <rect y="232" width="800" height="68" fill="#0d0c0b"/>
      ${franjas}
      <clipPath id="${id}-ventana"><rect x="520" y="30" width="240" height="172"/></clipPath>
      <g clip-path="url(#${id}-ventana)">
        <rect x="520" y="30" width="240" height="172" fill="#10161c"/>
        <path d="M520 202 V120 h30 v-30 h40 v50 h30 v-70 h50 v80 h30 v-40 h60 V202 Z" fill="#080a0c"/>
        ${ventanas}
        ${lluvia({ cantidad: 40, x0: 500, x1: 760, y0: 30, y1: 202, opacidad: 0.35, dur: 0.55, semilla: 11 })}
        <rect x="520" y="30" width="240" height="172" fill="#cfe0ff" opacity="0"><animate attributeName="opacity" values="0;0;.45;0;.25;0;0" keyTimes="0;.9;.905;.912;.918;.925;1" dur="19s" repeatCount="indefinite"/></rect>
        ${persiana}
      </g>
      <rect x="514" y="24" width="252" height="184" fill="none" stroke="#2c2924" stroke-width="8"/>
      <line x1="640" y1="24" x2="640" y2="208" stroke="#2c2924" stroke-width="5"/>
      <rect x="58" y="104" width="118" height="120" fill="#262626" stroke="#111" stroke-width="3"/>
      <rect x="68" y="114" width="98" height="100" fill="#050505"/>
      <rect x="78" y="190" width="60" height="16" fill="#cfc6ae" opacity=".4"/>
      <polygon points="176,104 214,92 214,236 176,224" fill="#3a3a3a" stroke="#111" stroke-width="2"/>
      <circle cx="198" cy="160" r="12" fill="#8a8a8a" stroke="#222" stroke-width="2"/>
      <circle cx="420" cy="74" r="20" fill="#d6cfbd" stroke="#2c2924" stroke-width="4"/>
      <line x1="420" y1="74" x2="420" y2="60" stroke="#222" stroke-width="2.5"/><line x1="420" y1="74" x2="430" y2="78" stroke="#222" stroke-width="2.5"/>
      <line x1="420" y1="74" x2="420" y2="58" stroke="#8a1a1a" stroke-width="1"><animateTransform attributeName="transform" type="rotate" from="0 420 74" to="360 420 74" dur="60s" repeatCount="indefinite"/></line>
      <rect x="370" y="122" width="72" height="72" rx="6" fill="#141110"/>
      <rect x="220" y="188" width="300" height="10" fill="#3b2a1e"/>
      <rect x="230" y="198" width="280" height="64" fill="#221810"/>
      <rect x="250" y="210" width="80" height="20" fill="none" stroke="#3b2a1e"/><rect x="410" y="210" width="80" height="20" fill="none" stroke="#3b2a1e"/>
      <polygon points="282,166 318,166 360,188 240,188" fill="url(#${id}-conoc)"/>
      <ellipse cx="300" cy="186" rx="42" ry="5" fill="#ffd27a" opacity=".18"/>
      <rect x="296" y="164" width="4" height="22" fill="#8a7340"/><ellipse cx="298" cy="186" rx="12" ry="3" fill="#8a7340"/>
      <path d="M278 166 Q298 146 318 166 Z" fill="#2f4a35" stroke="#1d2e21"/>
      <rect x="330" y="181" width="40" height="7" fill="#e8e1cc" opacity=".7" transform="rotate(-6 350 184)"/>
      <rect x="350" y="183" width="36" height="6" fill="#e8e1cc" opacity=".55" transform="rotate(8 368 186)"/>
      <path d="M452 188 l6 -10 h28 l6 10 Z" fill="#111"/><path d="M456 176 q18 -12 36 0" stroke="#111" stroke-width="5" fill="none"/>
      ${humo(id, 330, 120, 120, 20, 0.05, 24)}`;
  },

  camerino(id) {
    const bombillas = [];
    for (let i = 0; i < 9; i++) bombillas.push([244 + i * 27, 34]);
    for (let i = 0; i < 5; i++) bombillas.push([222, 62 + i * 28], [478, 62 + i * 28]);
    const fundidas = new Set([3, 8, 12]);
    const bulbs = bombillas
      .map(([x, y], i) =>
        fundidas.has(i)
          ? `<circle cx="${x}" cy="${y}" r="6.5" fill="#3a3632"/>`
          : `<circle cx="${x}" cy="${y}" r="6.5" fill="#ffe9b0" filter="url(#${id}-brillo)">${i === 5 ? parpadeo(3.2, 0.15) : ''}</circle>`,
      )
      .join('');
    const lentejuelas = Array.from({ length: 26 }, (_, i) => {
      const x = 600 + (i % 6) * 12 + (Math.floor(i / 6) % 2) * 6;
      const y = 70 + Math.floor(i / 6) * 14;
      return `<circle cx="${x}" cy="${y}" r="1.6" fill="#fff" opacity=".35">${i % 5 === 0 ? `<animate attributeName="opacity" values=".1;.9;.1" dur="${2 + (i % 3)}s" begin="${(i % 4) * 0.5}s" repeatCount="indefinite"/>` : ''}</circle>`;
    }).join('');
    return `
      <rect width="800" height="300" fill="#1e181a"/>
      ${Array.from({ length: 20 }, (_, i) => `<rect x="${i * 40}" y="0" width="14" height="300" fill="#fff" opacity=".02"/>`).join('')}
      <rect y="240" width="800" height="60" fill="#0e0b0c"/>
      <ellipse cx="350" cy="110" rx="260" ry="130" fill="#ffd9a0" opacity=".07"/>
      <rect x="230" y="42" width="240" height="150" fill="#2b2420"/>
      <linearGradient id="${id}-espejo" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#4a5056"/><stop offset="1" stop-color="#14171a"/></linearGradient>
      <rect x="240" y="50" width="220" height="134" fill="url(#${id}-espejo)"/>
      <polygon points="300,50 340,50 260,184 240,184 240,150" fill="#fff" opacity=".06"/>
      ${bulbs}
      <rect x="170" y="196" width="360" height="12" fill="#3a2a22"/>
      <rect x="182" y="208" width="336" height="40" fill="#241a15"/>
      <path d="M262 196 v-16 h8 v-6 h6 v6 h8 v16 Z" fill="#5a3a4a" opacity=".8"/>
      <ellipse cx="320" cy="194" rx="14" ry="4" fill="#d9c6b0" opacity=".6"/>
      <rect x="350" y="186" width="5" height="10" fill="#8a1a22"/>
      <path d="M462 166 L486 166 L483 196 L465 196 Z" fill="#fff" opacity=".12" stroke="#ccc" stroke-opacity=".4"/>
      <path d="M465 178 L484 178 L483 196 L465 196 Z" fill="#a8722e" opacity=".7"/>
      <ellipse cx="410" cy="194" rx="12" ry="3.5" fill="#3a3a3a"/>${voluta(414, 190, 0.9, 5)}
      <ellipse cx="340" cy="262" rx="34" ry="8" fill="#2a1d1a"/><rect x="336" y="262" width="8" height="30" fill="#1a1210"/>
      <polygon points="560,40 630,52 630,250 560,240" fill="#2b2422"/>
      <polygon points="630,52 700,40 700,240 630,250" fill="#241e1c"/>
      <polygon points="700,40 770,52 770,250 700,240" fill="#2b2422"/>
      <path d="M570 60 q30 20 54 0 M640 58 q30 20 54 0 M710 60 q30 20 54 0" stroke="#5a4a3a" fill="none" opacity=".6"/>
      <path d="M590 44 q30 -6 60 0 l10 110 q-40 14 -80 0 Z" fill="#3a1a24"/>
      ${lentejuelas}
      <path d="M100 250 q-6 -30 6 -50 h22 q12 20 6 50 Z" fill="#2a3a3a" opacity=".9"/>
      <path d="M112 200 q-10 -30 -30 -36 M118 200 q4 -34 20 -44 M114 200 q-2 -24 -16 -50" stroke="#2a3324" stroke-width="2.5" fill="none"/>
      <circle cx="82" cy="164" r="7" fill="#4a1520"/><circle cx="138" cy="156" r="6" fill="#4a1520"/><circle cx="98" cy="150" r="6" fill="#3e1219"/>
      <ellipse cx="120" cy="230" rx="4" ry="2.5" fill="#4a1520"><animate attributeName="cy" values="170;246;246" keyTimes="0;.4;1" dur="11s" repeatCount="indefinite"/><animate attributeName="opacity" values="0;1;1;0" keyTimes="0;.05;.8;1" dur="11s" repeatCount="indefinite"/></ellipse>
      <rect x="420" y="266" width="44" height="30" fill="#e2dbc8" opacity=".35" transform="rotate(-12 442 280)"/>
      <rect x="470" y="270" width="44" height="30" fill="#e2dbc8" opacity=".28" transform="rotate(9 492 285)"/>
      ${humo(id, 360, 60, 160, 20, 0.05, 20)}`;
  },

  callejon(id) {
    return `
      <rect width="800" height="300" fill="#0c0e10"/>
      <polygon points="300,0 500,0 500,90 300,90" fill="#141a20"/>
      <rect x="300" y="90" width="200" height="140" fill="#0d1013"/>
      <ellipse cx="400" cy="200" rx="70" ry="40" fill="url(#${id}-halo)" opacity=".6"/>
      <polygon points="0,0 300,90 300,230 0,300" fill="#1c1715"/>
      <polygon points="0,0 300,90 300,230 0,300" fill="url(#${id}-ladrillo)" opacity=".5"/>
      <polygon points="800,0 500,90 500,230 800,300" fill="#171312"/>
      <polygon points="800,0 500,90 500,230 800,300" fill="url(#${id}-ladrillo)" opacity=".5"/>
      <polygon points="0,300 300,230 500,230 800,300" fill="#0a0b0c"/>
      <polygon points="0,300 300,230 500,230 800,300" fill="#9fb0c0" opacity=".05"/>
      <g stroke="#0a0a0a" stroke-width="3" fill="none"><path d="M60 40 L200 82 M60 100 L200 128 M60 40 V100 M200 82 V128"/><path d="M80 50 L120 116 M140 64 L180 122"/></g>
      <polygon points="640,96 700,76 700,262 640,246" fill="#0f0c0b" stroke="#241f1c"/>
      <rect x="652" y="64" width="26" height="8" fill="#333"/>
      <circle cx="665" cy="76" r="5" fill="#ffe0a0" filter="url(#${id}-brillo)">${parpadeo(4.5, 0.2)}</circle>
      <polygon points="655,78 675,78 700,150 630,150" fill="url(#${id}-conoc)" opacity=".6">${parpadeo(4.5, 0.2)}</polygon>
      <line x1="150" y1="60" x2="150" y2="282" stroke="#141414" stroke-width="6"/>
      <path d="M150 64 q20 -14 40 0" stroke="#141414" stroke-width="5" fill="none"/>
      <path d="M180 62 h22 l-4 10 h-14 Z" fill="#222"/>
      <polygon points="184,72 198,72 260,286 110,286" fill="url(#${id}-conoc)">${parpadeo(7, 0.5)}</polygon>
      <ellipse cx="185" cy="286" rx="80" ry="10" fill="#ffd27a" opacity=".1"/>
      <g><rect x="560" y="226" width="44" height="54" fill="#2a2a2a"/><ellipse cx="582" cy="226" rx="24" ry="6" fill="#363636"/><path d="M566 240 v34 M576 240 v34 M588 240 v34 M598 240 v34" stroke="#1d1d1d"/></g>
      <g><rect x="610" y="234" width="40" height="50" fill="#262626"/><ellipse cx="630" cy="234" rx="22" ry="5" fill="#111"/></g>
      <ellipse cx="672" cy="286" rx="22" ry="6" fill="#363636" transform="rotate(-10 672 286)"/>
      ${charcos([[300, 268, 46], [470, 252, 30], [560, 292, 40]])}
      ${humo(id, 420, 260, 80, 14, 0.07, 14)}
      ${lluvia({ cantidad: 110, opacidad: 0.32, dur: 0.5, semilla: 21, largo: 22 })}
      ${lluvia({ cantidad: 60, opacidad: 0.18, dur: 0.75, semilla: 22, largo: 12 })}`;
  },

  calle(id, { rotulo }) {
    const r = azarFijo(5);
    const edificios = [[0, 40, 140], [140, 80, 110], [250, 20, 130], [380, 60, 120], [500, 10, 150], [650, 50, 150]]
      .map(([x, y, w]) => {
        let v = '';
        for (let i = 0; i < 14; i++) {
          if (r() < 0.45) v += `<rect x="${x + 12 + (i % 4) * (w / 4.5)}" y="${y + 18 + Math.floor(i / 4) * 30}" width="10" height="14" fill="#e6c870" opacity="${(0.2 + r() * 0.5).toFixed(2)}">${r() < 0.15 ? parpadeo(6 + r() * 4, 0.1) : ''}</rect>`;
        }
        return `<rect x="${x}" y="${y}" width="${w}" height="${210 - y}" fill="#0f1113"/>${v}`;
      })
      .join('');
    return `
      <rect width="800" height="300" fill="#12171c"/>
      ${edificios}
      ${rotulo ? `<g filter="url(#${id}-brillo)"><text x="575" y="60" font-family="'Special Elite', monospace" font-size="26" fill="#6ad0ff">${rotulo}${parpadeo(5, 0.3)}</text></g>` : ''}
      <rect y="210" width="800" height="90" fill="#0b0c0d"/>
      <rect x="560" y="214" width="120" height="70" fill="#6ad0ff" opacity=".06" filter="url(#${id}-blur)"/>
      <path d="M110 252 q10 -26 40 -28 h80 q30 2 44 28 Z M100 252 h190 v18 h-190 Z" fill="#070808"/>
      <circle cx="140" cy="272" r="12" fill="#050505"/><circle cx="260" cy="272" r="12" fill="#050505"/>
      <line x1="420" y1="90" x2="420" y2="270" stroke="#151515" stroke-width="5"/>
      <circle cx="420" cy="88" r="7" fill="#ffe0a0" filter="url(#${id}-brillo)"/>
      <ellipse cx="420" cy="270" rx="60" ry="8" fill="#ffd27a" opacity=".08"/>
      ${charcos([[350, 276, 40], [620, 262, 34]])}
      ${lluvia({ cantidad: 100, opacidad: 0.3, dur: 0.55, semilla: 31 })}`;
  },

  muelle(id) {
    return `
      <rect width="800" height="300" fill="#151b20"/>
      <rect y="150" width="800" height="150" fill="#0a0f13"/>
      <path d="M560 150 V40 L700 40 V50 L580 50 V150 Z M640 50 L620 110" stroke="#080a0c" stroke-width="5" fill="#080a0c"/>
      <path d="M80 150 L100 120 H300 L320 150 Z" fill="#06080a"/><rect x="160" y="96" width="50" height="24" fill="#06080a"/>
      <circle cx="120" cy="134" r="2.5" fill="#ffd27a"/><circle cx="260" cy="134" r="2.5" fill="#ffd27a">${parpadeo(3, 0.2)}</circle>
      ${Array.from({ length: 6 }, (_, i) => `<path d="M-40 ${170 + i * 22} q20 -4 40 0 t40 0 t40 0 t40 0 t40 0 t40 0 t40 0 t40 0 t40 0 t40 0 t40 0 t40 0 t40 0 t40 0 t40 0 t40 0 t40 0 t40 0 t40 0 t40 0 t40 0 t40 0" stroke="#8aa0b0" stroke-opacity="${0.06 + i * 0.02}" fill="none"><animateTransform attributeName="transform" type="translate" values="0 0;-40 0" dur="${3 + i}s" repeatCount="indefinite"/></path>`).join('')}
      <rect y="250" width="800" height="50" fill="#120f0d"/>
      <rect x="160" y="236" width="18" height="18" rx="4" fill="#0a0808"/><rect x="520" y="236" width="18" height="18" rx="4" fill="#0a0808"/>
      <line x1="420" y1="120" x2="420" y2="252" stroke="#111" stroke-width="5"/><circle cx="420" cy="118" r="7" fill="#ffe0a0" filter="url(#${id}-brillo)"/>
      <circle cx="420" cy="118" r="50" fill="url(#${id}-halo)" opacity=".5"/>
      ${humo(id, 200, 160, 300, 30, 0.12, 30)}${humo(id, 600, 140, 280, 26, 0.1, 34)}${humo(id, 400, 230, 340, 24, 0.08, 26)}
      ${lluvia({ cantidad: 50, opacidad: 0.2, dur: 0.7, semilla: 41 })}`;
  },

  apartamento(id) {
    return `
      <rect width="800" height="300" fill="#17151a"/>
      <rect y="236" width="800" height="64" fill="#0d0c0e"/>
      <clipPath id="${id}-v"><rect x="540" y="40" width="190" height="150"/></clipPath>
      <g clip-path="url(#${id}-v)"><rect x="540" y="40" width="190" height="150" fill="#101418"/>
        <text x="600" y="120" font-family="'Special Elite', monospace" font-size="30" fill="#ff4a5a" opacity=".7" filter="url(#${id}-brillo)">BAR<animate attributeName="opacity" values=".8;.8;0;0;.8" keyTimes="0;.5;.52;.7;.72" dur="3s" repeatCount="indefinite"/></text>
        ${lluvia({ cantidad: 30, x0: 520, x1: 730, y0: 40, y1: 190, opacidad: 0.35, dur: 0.5, semilla: 51 })}</g>
      <rect x="536" y="36" width="198" height="158" fill="none" stroke="#2a2626" stroke-width="7"/><line x1="635" y1="36" x2="635" y2="194" stroke="#2a2626" stroke-width="5"/>
      <rect width="800" height="300" fill="#ff3a4a" opacity="0"><animate attributeName="opacity" values=".06;.06;0;0;.06" keyTimes="0;.5;.52;.7;.72" dur="3s" repeatCount="indefinite"/></rect>
      <path d="M60 236 v-50 h300 v50 Z" fill="#2a2628"/><path d="M60 186 q80 -20 150 6 q70 -16 150 -6 v20 h-300 Z" fill="#cfc8bc" opacity=".55"/>
      <rect x="40" y="150" width="20" height="90" fill="#1a1618"/>
      <rect x="390" y="196" width="60" height="44" fill="#221c1a"/>
      <path d="M404 196 l6 -26 h20 l6 26 Z" fill="#4a3a2a"/><polygon points="406,170 434,170 460,236 380,236" fill="url(#${id}-conoc)" opacity=".7"/>
      <rect x="470" y="208" width="44" height="30" rx="4" fill="#3a2a1e"/><circle cx="482" cy="222" r="6" fill="#1a1410"/>
      <path d="M520 236 l3 -26 h8 l3 26 Z" fill="#2a3a2a" opacity=".8"/>
      <path d="M720 60 v60 q-14 50 -10 100 h-30 q4 -50 -10 -100 v-60 Z" fill="#141214"/>
      ${humo(id, 300, 80, 200, 26, 0.05, 22)}`;
  },

  despacho(id) {
    const fotos = [[70, 70, -4], [118, 64, 5], [92, 116, 3], [146, 112, -6], [176, 72, 2]]
      .map(([x, y, r]) => `<g transform="rotate(${r} ${x} ${y})"><rect x="${x - 14}" y="${y - 12}" width="28" height="30" fill="#e8e1d0"/><rect x="${x - 11}" y="${y - 9}" width="22" height="18" fill="#2a2a2a"/><circle cx="${x}" cy="${y - 13}" r="2.4" fill="#b3121b"/></g>`)
      .join('');
    return `
      <rect width="800" height="300" fill="#1a1715"/>
      <rect y="238" width="800" height="62" fill="#0e0c0b"/>
      <rect x="40" y="40" width="180" height="120" fill="#7a5a36" stroke="#2a1d10" stroke-width="5"/>
      <path d="M70 58 L146 100 L92 104 L176 60 M118 52 L92 104" stroke="#b3121b" stroke-width="1.5" fill="none" opacity=".8"/>
      ${fotos}
      <rect x="250" y="70" width="70" height="168" fill="#2a2826" stroke="#151413" stroke-width="3"/>
      ${[0, 1, 2].map((i) => `<rect x="258" y="${82 + i * 52}" width="54" height="40" fill="#32302d" stroke="#151413"/><rect x="278" y="${98 + i * 52}" width="14" height="5" fill="#8a7a5a"/>`).join('')}
      <clipPath id="${id}-v"><rect x="560" y="34" width="190" height="150"/></clipPath>
      <g clip-path="url(#${id}-v)"><rect x="560" y="34" width="190" height="150" fill="#0f1317"/>
        <text x="610" y="118" font-family="'Special Elite', monospace" font-size="34" fill="#ff4a5a" filter="url(#${id}-brillo)">BAR<animate attributeName="opacity" values="1;1;.1;1;1" keyTimes="0;.6;.62;.66;1" dur="4s" repeatCount="indefinite"/></text>
        ${lluvia({ cantidad: 30, x0: 540, x1: 750, y0: 34, y1: 184, opacidad: 0.35, dur: 0.5, semilla: 61 })}
        ${Array.from({ length: 14 }, (_, i) => `<rect x="560" y="${38 + i * 10.6}" width="190" height="4" fill="#24211e"/>`).join('')}
      </g>
      <rect x="556" y="30" width="198" height="158" fill="none" stroke="#2a2626" stroke-width="7"/>
      <rect width="800" height="300" fill="#ff3a4a" opacity=".035"><animate attributeName="opacity" values=".04;.04;0;.04;.04" keyTimes="0;.6;.62;.66;1" dur="4s" repeatCount="indefinite"/></rect>
      <line x1="420" y1="0" x2="420" y2="24" stroke="#1c1a18" stroke-width="3"/>
      <ellipse cx="420" cy="26" rx="10" ry="5" fill="#1e1c1a"/>
      <g transform="translate(420 30) scale(1 0.14)">
        <g><animateTransform attributeName="transform" type="rotate" from="0" to="360" dur="2.4s" repeatCount="indefinite"/>
          ${[0, 90, 180, 270].map((a) => `<ellipse cx="38" cy="0" rx="34" ry="9" fill="#161412" transform="rotate(${a})"/>`).join('')}
        </g>
      </g>
      <ellipse cx="420" cy="31" rx="6" ry="3" fill="#2a2724"/>
      <path d="M44 214 q0 -18 18 -18 h150 q18 0 18 18 v34 h-186 Z" fill="#2c1d16"/>
      <rect x="34" y="214" width="16" height="36" rx="5" fill="#24180f"/><rect x="220" y="214" width="16" height="36" rx="5" fill="#24180f"/>
      <rect x="54" y="222" width="80" height="20" rx="4" fill="#3a271d"/><rect x="138" y="222" width="80" height="20" rx="4" fill="#3a271d"/>
      <path d="M70 202 q20 -6 40 4" stroke="#5a4030" stroke-width="2" fill="none" opacity=".6"/>
      <rect x="340" y="186" width="250" height="10" fill="#3b2a1e"/>
      <rect x="352" y="196" width="226" height="60" fill="#22180f"/>
      <rect x="392" y="166" width="64" height="20" rx="3" fill="#1a1a1a"/><rect x="398" y="160" width="52" height="8" fill="#e8e1cc" opacity=".8"/>
      ${Array.from({ length: 9 }, (_, i) => `<circle cx="${400 + i * 6}" cy="${178 + (i % 2) * 4}" r="2" fill="#555"/>`).join('')}
      <path d="M478 186 l5 -9 h26 l5 9 Z" fill="#111"/><path d="M482 174 q16 -12 32 0" stroke="#111" stroke-width="5" fill="none"/>
      <rect x="360" y="152" width="4" height="34" fill="#8a7340"/><path d="M346 154 Q362 136 378 154 Z" fill="#2f4a35"/>
      <polygon points="350,154 374,154 400,186 326,186" fill="url(#${id}-conoc)"/>
      <path d="M540 186 l3 -22 h8 l3 22 Z" fill="#3a2a1a" opacity=".85"/><rect x="527" y="176" width="10" height="10" fill="#fff" opacity=".15"/>
      <line x1="660" y1="200" x2="660" y2="292" stroke="#1a1817" stroke-width="5"/>
      <ellipse cx="660" cy="196" rx="24" ry="5" fill="#141414"/><path d="M648 196 Q648 180 660 181 Q672 180 672 196 Z" fill="#191919"/>
      <path d="M640 210 Q660 204 680 210 L686 270 L634 270 Z" fill="#2a2724"/>
      ${voluta(540, 176, 0.8, 6)}
      ${humo(id, 420, 110, 200, 22, 0.05, 22)}`;
  },

  interior(id, { rotulo }) {
    return `
      <rect width="800" height="300" fill="#18171a"/>
      <rect y="236" width="800" height="64" fill="#0d0c0e"/>
      ${rotulo ? `<text x="60" y="60" font-family="'Special Elite', monospace" font-size="22" fill="#cfc8bc" opacity=".5">${rotulo}</text>` : ''}
      <g><animateTransform attributeName="transform" type="rotate" values="-4 400 0;4 400 0;-4 400 0" dur="5s" repeatCount="indefinite"/>
        <line x1="400" y1="0" x2="400" y2="90" stroke="#222" stroke-width="2"/>
        <circle cx="400" cy="96" r="8" fill="#ffe9b0" filter="url(#${id}-brillo)"/>
        <polygon points="396,100 404,100 540,236 260,236" fill="url(#${id}-cono)"/>
      </g>
      <rect x="300" y="196" width="200" height="10" fill="#2a2420"/><rect x="314" y="206" width="8" height="34" fill="#1a1410"/><rect x="478" y="206" width="8" height="34" fill="#1a1410"/>
      <rect x="250" y="190" width="40" height="50" fill="#1e1a18"/><rect x="510" y="190" width="40" height="50" fill="#1e1a18"/>
      ${humo(id, 400, 120, 180, 22, 0.05, 20)}`;
  },
};

export const TIPOS_ESCENA = Object.keys(ESCENAS);

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

/**
 * Silueta de un personaje dentro de la escena, con su nombre (o su oficio, si aún no lo conoces) encima.
 * f = { x, y (línea de los hombros), escala, corte (y a partir de la cual queda tapado, p. ej. por la barra), retrato, nombre, rol }
 */
export function silueta(f) {
  const r = f.retrato || {};
  const s = f.escala ?? 1;
  const id = `fig${++n}`;
  const mujer = r.ropa === 'vestido' || r.labios;
  const h = mujer ? 30 : 38;
  const p = [];
  p.push(`<path d="M${-h - 6} 130 Q${-h - 4} 18 ${-h + 10} 10 Q0 3 ${h - 10} 10 Q${h + 4} 18 ${h + 6} 130 Z"/>`);
  p.push(`<rect x="-6" y="-9" width="12" height="20"/>`);
  p.push(`<ellipse cx="0" cy="-24" rx="${mujer ? 12 : 13.5}" ry="16"/>`);
  if (r.pelo === 'largo' || r.pelo === 'ondulado') p.push(`<path d="M-15 -30 Q-21 0 -17 16 L17 16 Q21 0 15 -30 Q0 -47 -15 -30 Z"/>`);
  if (r.pelo === 'recogido') p.push(`<circle cx="3" cy="-41" r="8"/>`);
  if (r.sombrero === 'fedora') p.push(`<ellipse cx="0" cy="-34" rx="25" ry="5"/><path d="M-13 -34 Q-13 -53 0 -51 Q13 -53 13 -34 Z"/>`);
  if (r.sombrero === 'pamela') p.push(`<ellipse cx="-2" cy="-34" rx="34" ry="6"/><path d="M-12 -34 Q-12 -50 0 -49 Q12 -50 12 -34 Z"/>`);
  if (r.sombrero === 'boina' || r.sombrero === 'gorra') p.push(`<path d="M-16 -33 Q-13 -49 4 -47 Q21 -43 16 -31 Z"/>`);
  const brasa = r.cigarro
    ? `<circle cx="14" cy="-13" r="1.8" fill="#ff7a30"><animate attributeName="opacity" values=".3;1;.5;.9;.3" dur="3.5s" repeatCount="indefinite"/></circle>`
    : '';
  const recorte = f.corte ? `<clipPath id="${id}-c"><rect x="-200" y="-200" width="400" height="${((f.corte - f.y) / s + 200).toFixed(1)}"/></clipPath>` : '';
  const arriba = r.sombrero ? -66 : -56;
  const textos = f.nombre
    ? `<text class="figura-nombre" x="0" y="${arriba - 12}" text-anchor="middle">${esc(f.nombre)}</text><text class="figura-rol" x="0" y="${arriba}" text-anchor="middle">${esc(f.rol)}</text>`
    : `<text class="figura-nombre" x="0" y="${arriba}" text-anchor="middle">${esc(f.rol)}</text>`;
  return `<g transform="translate(${f.x} ${f.y}) scale(${s})">${recorte}
    <g ${f.corte ? `clip-path="url(#${id}-c)"` : ''}><g class="figura">
      <g fill="#070707" stroke="#e0cfa0" stroke-opacity=".3" stroke-width="1.3">${p.join('')}</g>${brasa}
    </g></g>
    ${textos}
  </g>`;
}

/** Devuelve el SVG panorámico de un lugar. */
export function escena(def) {
  const d = typeof def === 'string' ? { tipo: def } : def || {};
  const id = `e${++n}`;
  const dibujar = ESCENAS[d.tipo] || ESCENAS.interior;
  return `<svg viewBox="0 0 800 300" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg" role="img">
    ${defs(id)}
    ${dibujar(id, d)}
    <rect width="800" height="300" filter="url(#${id}-ruido)" opacity=".07"/>
    <rect width="800" height="300" fill="url(#${id}-vin)"/>
  </svg>`;
}
