/**
 * Animated scenes of the ambiances (mockup documents/maquettes/accueil-v3.html).
 * Static SVG markup (no user data), drawn on a 1600 × 900 box anchored at the
 * bottom. Each layer moves with the pointer by its depth (parallax).
 *
 * Performance rules (direction-le-seuil.md § 4): animations only change the
 * opacity or position of a whole layer (classes amb-flicker, amb-beam, amb-bob,
 * amb-pulse, amb-drift) — never an element inside a large SVG.
 */
import type { AmbianceKey } from './catalog';

export type ParticleKind = 'embers' | 'stars' | 'motes' | 'fireflies' | 'dust';

export interface SceneLayer {
  /** Parallax depth: 0 = still, 0.1 = foreground. */
  depth: number;
  html: string;
}

export interface SceneDef {
  sky: string;
  layers: SceneLayer[];
  particles: ParticleKind;
}

const svg = (inner: string, cls = '') =>
  `<svg class="${cls}" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMax slice" aria-hidden="true">${inner}</svg>`;

/** A band of waves 3 200 px wide (two widths), drifting to the left. */
const waves = (y: number, amp: number, color: string, cls: string) => {
  let d = `M0 ${y}`;
  for (let x = 0; x <= 3200; x += 200) d += ` Q${x + 100} ${y - amp} ${x + 200} ${y}`;
  return `<div class="amb-drift ${cls}">${svg(`<path d="${d} V900 H0z" fill="${color}"/>`)}</div>`;
};

/** Skyline of broken buildings: [x, width, height, notch]. */
const skyline = (base: number, towers: [number, number, number, number][], color: string) =>
  `<g fill="${color}">${towers
    .map(([x, w, h, n]) => `<path d="M${x} ${base} V${base - h + n} L${x + w * 0.3} ${base - h} L${x + w * 0.55} ${base - h + n * 1.6} L${x + w} ${base - h + n * 0.4} V${base}z"/>`)
    .join('')}</g>`;

export const SCENES: Record<AmbianceKey, SceneDef> = {
  cendres: {
    sky: 'linear-gradient(180deg, #160502 0%, #3E1006 38%, #9A300A 70%, #F2700F 100%)',
    particles: 'embers',
    layers: [
      { depth: 0.01, html: svg(`<defs><radialGradient id="emSun" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#FDC800" stop-opacity=".85"/><stop offset=".35" stop-color="#F97316" stop-opacity=".4"/><stop offset="1" stop-color="#F97316" stop-opacity="0"/></radialGradient></defs>
        <circle cx="1180" cy="430" r="360" fill="url(#emSun)"/><circle cx="1180" cy="430" r="86" fill="#FED7AA" opacity=".92"/>`) },
      { depth: 0.025, html: svg(`<path d="M0 620 L180 540 L320 590 L470 500 L640 580 L800 520 L960 590 L1120 480 L1300 560 L1460 500 L1600 550 V900 H0z" fill="#4A1607" opacity=".9"/>`) },
      { depth: 0.05, html: svg(`<g fill="#1A0703"><rect x="1030" y="330" width="52" height="320"/><path d="M1018 330 l38 -90 38 90z"/>
        <rect x="1096" y="420" width="230" height="230"/><path d="M1096 420h22v-24h18v24h22v-24h18v24h22v-24h18v24h22v-24h18v24h22v-24h22v24z"/>
        <rect x="1336" y="290" width="60" height="360"/><path d="M1324 290 l42 -104 42 104z"/>
        <rect x="1414" y="390" width="40" height="260"/><path d="M1405 390 l29 -66 29 66z"/></g>`)
        + svg('<g fill="#FDC800"><rect x="1046" y="390" width="14" height="24" rx="7"/><rect x="1220" y="500" width="16" height="26" rx="8"/><rect x="1424" y="440" width="12" height="20" rx="6"/></g>', 'amb-flicker')
        + svg('<g fill="#FDC800"><rect x="1354" y="350" width="16" height="28" rx="8"/><rect x="1150" y="500" width="16" height="26" rx="8"/></g>', 'amb-flicker amb-b') },
      { depth: 0.09, html: svg(`<path d="M0 730 L220 660 L420 710 L640 640 L860 710 L1080 650 L1300 710 L1600 660 V900 H0z" fill="#120402"/>
        <g stroke="#120402" stroke-width="6" fill="none" stroke-linecap="round"><path d="M260 690 v-90 M260 620 l-30 -30 M260 640 l34 -26"/><path d="M1520 680 v-110 M1520 600 l-40 -36 M1520 620 l36 -30"/></g>`) },
    ],
  },

  marees: {
    sky: 'linear-gradient(180deg, #020E15 0%, #06303D 50%, #0E6274 82%, #1A8A9A 100%)',
    particles: 'stars',
    layers: [
      { depth: 0.01, html: svg('<circle cx="1420" cy="170" r="64" fill="#E0F2FE" opacity=".95"/><circle cx="1420" cy="170" r="140" fill="#E0F2FE" opacity=".08"/>') },
      { depth: 0.025, html: svg('<path d="M0 600 L140 560 L260 590 L380 540 L460 600 V900 H0z" fill="#06303D"/><path d="M1440 610 L1520 560 L1600 580 V900 H1440z" fill="#06303D"/>') },
      { depth: 0.05, html:
        svg('<defs><linearGradient id="tdBeamR" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#FDE68A" stop-opacity=".6"/><stop offset="1" stop-color="#FDE68A" stop-opacity="0"/></linearGradient></defs><path d="M956 520 L1460 380 L1460 660z" fill="url(#tdBeamR)"/>', 'amb-beam')
        + svg('<defs><linearGradient id="tdBeamL" x1="1" y1="0" x2="0" y2="0"><stop offset="0" stop-color="#FDE68A" stop-opacity=".6"/><stop offset="1" stop-color="#FDE68A" stop-opacity="0"/></linearGradient></defs><path d="M956 520 L460 380 L460 660z" fill="url(#tdBeamL)"/>', 'amb-beam amb-b')
        + svg(`<g transform="translate(-240 0)"><path d="M1150 720 L1170 500 L1222 500 L1242 720z" fill="#E2E8F0"/><path d="M1158 620h76v26h-76zM1164 560h64v22h-64z" fill="#B91C1C"/>
          <rect x="1172" y="470" width="48" height="34" fill="#FDE68A"/><path d="M1162 470 l34 -44 34 44z" fill="#0F172A"/>
          <path d="M1060 730 Q1196 690 1340 730 V760 H1060z" fill="#0B2A33"/></g>`) },
      { depth: 0.08, html: waves(720, 24, '#0A3A48', 'amb-slow') + waves(790, 30, '#062731', '') + waves(850, 20, '#03161D', 'amb-slow amb-reverse') },
    ],
  },

  neant: {
    sky: 'linear-gradient(180deg, #06010D 0%, #24053E 45%, #4C1D95 78%, #7C3AED 100%)',
    particles: 'motes',
    layers: [
      { depth: 0.01, html: svg(`<defs><radialGradient id="vdRift" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#F5D0FE" stop-opacity=".95"/><stop offset=".45" stop-color="#C084FC" stop-opacity=".35"/><stop offset="1" stop-color="#A855F7" stop-opacity="0"/></radialGradient></defs>
        <ellipse cx="1200" cy="330" rx="300" ry="260" fill="url(#vdRift)"/><path d="M1200 150 Q1236 330 1200 510 Q1164 330 1200 150z" fill="#FDF4FF"/>`, 'amb-pulse') },
      { depth: 0.03, html: svg(`<g fill="#1E0838"><rect x="920" y="480" width="46" height="220"/><rect x="1010" y="540" width="44" height="160"/><rect x="1380" y="460" width="50" height="240"/><rect x="1470" y="540" width="44" height="160"/>
        <path d="M908 480h70v-18h-70z M1368 460h74v-20h-74z"/></g><path d="M0 700 L300 650 L560 690 L820 640 L1100 690 L1380 650 L1600 680 V900 H0z" fill="#1E0838"/>`) },
      { depth: 0.055, html: svg('<g fill="#2A0B4A"><path d="M1060 400 l60 -20 50 26 -30 40 -70 6z"/><path d="M1460 380 l30 -10 26 16 -18 22 -36 2z"/></g>', 'amb-bob')
        + svg('<path d="M1290 300 l44 -12 36 22 -24 30 -52 2z" fill="#2A0B4A"/>', 'amb-bob amb-b') },
      { depth: 0.09, html: svg('<path d="M0 780 L260 730 L520 770 L800 720 L1080 770 L1360 730 L1600 760 V900 H0z" fill="#06010D"/><g fill="#06010D"><path d="M1140 760 L1200 640 L1260 760z"/><rect x="180" y="640" width="36" height="120"/><path d="M170 640h56v-14h-56z"/></g>') },
    ],
  },

  sanctuaire: {
    sky: 'linear-gradient(180deg, #020A06 0%, #0A2F1B 52%, #1F4D1A 82%, #3F6212 100%)',
    particles: 'fireflies',
    layers: [
      { depth: 0.01, html: svg('<circle cx="1260" cy="240" r="150" fill="#FEF9C3" opacity=".1"/><circle cx="1260" cy="240" r="56" fill="#FEF9C3" opacity=".55"/>') },
      { depth: 0.03, html: svg(`<g fill="#0A2F1B">${Array.from({ length: 14 }, (_, i) => { const x = 600 + i * 75, h = 160 + ((i * 53) % 120); return `<path d="M${x} 720 L${x + 40} ${720 - h} L${x + 80} 720z"/>`; }).join('')}</g>`) },
      { depth: 0.055, html: svg(`<g fill="#052E16">${[[880, 330], [1000, 260], [1140, 300], [1330, 230], [1480, 310]].map(([x, top]) => `<path d="M${x} 760 L${x! + 70} ${top} L${x! + 140} 760z"/>`).join('')}</g>
        <rect x="1196" y="620" width="56" height="90" fill="#04130C"/><path d="M1180 620 l44 -40 44 40z" fill="#04130C"/>`)
        + svg('<circle cx="1224" cy="660" r="70" fill="#FDC800" fill-opacity=".22"/><circle cx="1224" cy="660" r="12" fill="#FDE68A"/>', 'amb-pulse') },
      { depth: 0.09, html: svg(`<path d="M0 790 Q400 740 800 790 T1600 780 V900 H0z" fill="#010805"/>
        <g stroke="#010805" stroke-width="5" stroke-linecap="round" fill="none">${Array.from({ length: 20 }, (_, i) => { const x = 60 + i * 80; return `<path d="M${x} 800 q-10 -40 -30 -60 M${x} 800 q6 -50 24 -70"/>`; }).join('')}</g>`) },
    ],
  },

  ruines: {
    sky: 'linear-gradient(180deg, #120E0A 0%, #3A2A1A 45%, #7A5A32 78%, #B08850 100%)',
    particles: 'dust',
    layers: [
      { depth: 0.01, html: svg(`<defs><radialGradient id="ruSun" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#FCD9A0" stop-opacity=".55"/><stop offset="1" stop-color="#FCD9A0" stop-opacity="0"/></radialGradient></defs>
        <circle cx="1250" cy="380" r="240" fill="url(#ruSun)"/><circle cx="1250" cy="380" r="62" fill="#F5D9A8" opacity=".7"/>`) },
      { depth: 0.025, html: svg(skyline(640, [[60, 90, 160, 20], [170, 70, 230, 40], [260, 110, 120, 10], [640, 80, 200, 30], [740, 120, 260, 50], [880, 70, 180, 20], [970, 100, 300, 60], [1440, 90, 220, 30], [1540, 60, 150, 20]], '#3A2A1C')) },
      { depth: 0.05, html: svg(`<g fill="#1F150D"><path d="M1060 760 L1090 380 L1150 360 L1170 420 L1190 400 L1200 760z"/>
        <rect x="1280" y="520" width="170" height="90" transform="rotate(-8 1365 565)"/><rect x="1352" y="600" width="12" height="160"/></g>
        <g stroke="#1F150D" stroke-width="4" stroke-linecap="round"><path d="M1150 362 l18 -44 M1168 366 l6 -52 M1186 402 l24 -32"/></g>`)
        + svg('<circle cx="1304" cy="582" r="34" fill="#FDBA74" fill-opacity=".25"/><circle cx="1304" cy="582" r="6" fill="#FDBA74"/>', 'amb-flicker') },
      { depth: 0.09, html: svg(`<path d="M0 770 L90 740 L160 760 L250 720 L330 755 L420 730 L520 765 L700 740 L900 770 L1100 735 L1300 765 L1450 730 L1600 760 V900 H0z" fill="#0F0A06"/>
        <g fill="#0F0A06"><path d="M240 760 l24 -32 h130 l34 32 h46 v34 h-262z"/></g><g fill="#1F150D"><circle cx="290" cy="796" r="16"/><circle cx="440" cy="796" r="16"/></g>`) },
    ],
  },

  taverne: {
    sky: 'linear-gradient(180deg, #070614 0%, #1B1438 50%, #3B2450 80%, #5A3050 100%)',
    particles: 'stars',
    layers: [
      { depth: 0.01, html: svg('<circle cx="1420" cy="150" r="40" fill="#F5E6C8" opacity=".9"/><circle cx="1420" cy="150" r="110" fill="#F5E6C8" opacity=".06"/>') },
      { depth: 0.025, html: svg('<path d="M0 640 Q300 560 600 620 T1200 600 T1600 620 V900 H0z" fill="#1A1230"/>') },
      { depth: 0.05, html: svg(`<g fill="#140C08"><rect x="1000" y="470" width="380" height="290"/><rect x="1290" y="340" width="36" height="110"/></g>
        <path d="M970 480 L1190 330 L1410 480z" fill="#0E0806"/>
        <g stroke="#2A1A10" stroke-width="6"><path d="M1000 540 H1380 M1100 470 V760 M1280 470 V760 M1000 470 L1100 540 M1380 470 L1280 540"/></g>
        <rect x="1160" y="640" width="60" height="120" fill="#2A1608"/>
        <g stroke="#2A1A10" stroke-width="4"><path d="M1000 520 H930 M944 520 v12 M916 520 v12"/></g><rect x="900" y="532" width="70" height="48" rx="4" fill="#2A1A10"/>`)
        + svg('<g fill="#FDB54A"><rect x="1040" y="570" width="54" height="50"/><rect x="1300" y="570" width="54" height="50"/><rect x="1174" y="410" width="32" height="32"/></g>', 'amb-flicker')
        + svg('<ellipse cx="1190" cy="760" rx="260" ry="34" fill="#FDB54A" fill-opacity=".14"/><ellipse cx="1190" cy="595" rx="240" ry="90" fill="#FDB54A" fill-opacity=".06"/>', 'amb-pulse') },
      { depth: 0.09, html: svg(`<path d="M0 790 Q800 760 1600 790 V900 H0z" fill="#07040A"/>
        <g fill="#07040A"><rect x="120" y="730" width="10" height="70"/><rect x="220" y="730" width="10" height="70"/><rect x="320" y="730" width="10" height="70"/><rect x="110" y="745" width="230" height="8"/>
        <rect x="520" y="740" width="54" height="64" rx="10"/><rect x="580" y="752" width="46" height="52" rx="9"/></g>`) },
    ],
  },

  crypte: {
    sky: 'linear-gradient(180deg, #030405 0%, #0C1014 55%, #161D22 85%, #1E272D 100%)',
    particles: 'dust',
    layers: [
      { depth: 0.01, html: svg('<path d="M1080 0 L1170 0 L1330 900 L1190 900z" fill="#9FB7C9" fill-opacity=".07"/><path d="M1260 0 L1310 0 L1420 900 L1350 900z" fill="#9FB7C9" fill-opacity=".05"/>', 'amb-pulse') },
      { depth: 0.025, html: svg(`<rect x="0" y="330" width="1600" height="430" fill="#121A1F"/>
        <g fill="#05070A">${Array.from({ length: 8 }, (_, i) => { const x = 420 + i * 150; return `<path d="M${x} 760 V500 a60 60 0 0 1 120 0 V760z"/>`; }).join('')}</g>`) },
      { depth: 0.05, html: svg(`<g fill="#0A0E11"><path d="M1070 640 L1090 610 L1330 610 L1350 640z"/><rect x="1080" y="640" width="260" height="96"/></g>
        <g fill="#2A2F33"><rect x="1036" y="600" width="10" height="70"/><rect x="1376" y="600" width="10" height="70"/></g>`)
        + svg('<g fill="#FDD07A"><ellipse cx="1041" cy="590" rx="6" ry="11"/><ellipse cx="1381" cy="590" rx="6" ry="11"/></g>', 'amb-flicker')
        + svg('<g fill="#FDB54A" fill-opacity=".12"><circle cx="1041" cy="592" r="60"/><circle cx="1381" cy="592" r="60"/></g>', 'amb-pulse amb-b') },
      { depth: 0.09, html: svg(`<path d="M0 800 Q800 770 1600 800 V900 H0z" fill="#050607"/>
        <g fill="#07090B"><rect x="100" y="260" width="90" height="560"/><rect x="80" y="250" width="130" height="24"/><rect x="1500" y="260" width="90" height="560"/><rect x="1480" y="250" width="130" height="24"/></g>`) },
    ],
  },

  cite: {
    sky: 'linear-gradient(180deg, #030614 0%, #0D1638 50%, #23306A 82%, #3A4A8A 100%)',
    particles: 'stars',
    layers: [
      { depth: 0.01, html: svg('<circle cx="1380" cy="170" r="58" fill="#E8EEFF" opacity=".95"/><circle cx="1380" cy="170" r="150" fill="#E8EEFF" opacity=".07"/>') },
      { depth: 0.025, html: svg(`<g fill="#0C1330">${[[700, 60, 300], [800, 40, 220], [880, 70, 260], [1000, 50, 360], [1110, 80, 240], [1240, 46, 320], [1330, 90, 210], [1460, 60, 280]].map(([x, w, h]) => `<rect x="${x}" y="${700 - h!}" width="${w}" height="${h}"/><path d="M${x! - 6} ${700 - h!} L${x! + w! / 2} ${700 - h! - 70} L${x! + w! + 6} ${700 - h!}z"/>`).join('')}</g>
        <rect x="600" y="700" width="1000" height="200" fill="#0C1330"/>`) },
      { depth: 0.05, html: svg(`<g fill="#070B1E">${[[860, 120], [990, 150], [1150, 130], [1290, 160], [1460, 140]].map(([x, w]) => `<path d="M${x} 780 V620 L${x! + w! / 2} 560 L${x! + w!} 620 V780z"/>`).join('')}</g>`)
        + svg('<g fill="#FDD58A"><rect x="900" y="650" width="16" height="22"/><rect x="1030" y="640" width="16" height="22"/><rect x="1330" y="650" width="16" height="22"/></g>', 'amb-flicker')
        + svg('<g fill="#FDD58A"><rect x="1190" y="660" width="16" height="22"/><rect x="1500" y="645" width="16" height="22"/><rect x="1064" y="680" width="16" height="22"/></g>', 'amb-flicker amb-b') },
      { depth: 0.09, html: svg(`<path d="M0 800 L300 790 L600 805 L900 790 L1200 800 L1600 785 V900 H0z" fill="#03050F"/>
        <g fill="#03050F"><rect x="220" y="730" width="30" height="70"/><rect x="520" y="745" width="26" height="60"/></g>
        <path d="M120 760 Q400 830 700 770" stroke="#1A2040" stroke-width="2" fill="none"/>`)
        + svg('<g fill="#FDB54A"><circle cx="220" cy="784" r="6"/><circle cx="330" cy="800" r="6"/><circle cx="450" cy="802" r="6"/><circle cx="570" cy="790" r="6"/></g>', 'amb-pulse') },
    ],
  },
};
