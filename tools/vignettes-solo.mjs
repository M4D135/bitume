// Illustrations des vignettes du menu Solo (Course, Championnat, Chrono, Route sans fin), dessinées en SVG par code
// et posées dans src/style.css entre les marqueurs « vignettes-solo ». David, 28/11 : « vite fait artwork, pareil
// course championnat chrono, améliore moi ces vignettes » ; Route sans fin : « les 4 saisons avec un climat
// différent selon saison » ; « pas d'arc en ciel […] reste plus sobre ».
//   node tools/vignettes-solo.mjs           réécrit le bloc dans src/style.css
//   node tools/vignettes-solo.mjs --svg D   écrit aussi les quatre SVG dans le dossier D (contrôle visuel)
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const RACINE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const f = n => +(+n).toFixed(2);
const pts = l => l.map(p => f(p[0]) + ',' + f(p[1])).join(' ');
function hasard(graine) { // mulberry32 : mêmes dessins à chaque génération
  let a = graine >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const entre = (r, a, b) => a + (b - a) * r();
const svg = (defs, corps) => `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 200 100' preserveAspectRatio='xMidYMid slice'><defs>${defs}</defs>${corps}</svg>`;
const degrade = (id, stops, attrs = "x1='0' y1='0' x2='0' y2='1'") =>
  `<linearGradient id='${id}' ${attrs}>${stops.map(([o, c, a = 1]) => `<stop offset='${o}' stop-color='${c}'${a < 1 ? ` stop-opacity='${a}'` : ''}/>`).join('')}</linearGradient>`;
const halo = (id, c, a = .9) => `<radialGradient id='${id}'><stop offset='0' stop-color='${c}' stop-opacity='${a}'/><stop offset='1' stop-color='${c}' stop-opacity='0'/></radialGradient>`;

// Route en perspective : bords en coins fins, tirets d'axe espacés comme au sol (profondeur z = 1 en bas)
function route(VP, bas, gauche, droite, o = {}) {
  const yh = VP[1], pt = (bx, t) => [VP[0] + (bx - VP[0]) * t, yh + (bas - yh) * t];
  const coin = (bx, t, dx) => { const [x, y] = pt(bx, t); return [x + dx * t, y]; };
  const centre = (gauche + droite) / 2, wb = o.bord ?? 2.2, wc = o.axe ?? 1.8;
  let s = `<polygon fill='${o.sol}' points='${pts([VP, [gauche, bas], [droite, bas]])}'/>`;
  s += `<g fill='${o.lignes ?? '#f1f3f5'}' fill-opacity='${o.alphaBord ?? .5}'>`;
  for (const bx of [gauche, droite]) s += `<polygon points='${pts([VP, coin(bx, 1, -wb / 2), coin(bx, 1, wb / 2)])}'/>`;
  s += `</g><g fill='${o.lignes ?? '#f1f3f5'}' fill-opacity='${o.alphaAxe ?? .6}'>`;
  for (let k = 0; k < 60; k++) {
    const z1 = Math.max(1, 1 + k * 1.55 - .45), z2 = 1 + k * 1.55 - .45 + .72;
    if (z2 <= 1) continue;
    const t1 = 1 / z1, t2 = 1 / z2;
    if (t2 < .03) break;
    s += `<polygon points='${pts([coin(centre, t1, -wc / 2), coin(centre, t1, wc / 2), coin(centre, t2, wc / 2), coin(centre, t2, -wc / 2)])}'/>`;
  }
  return s + '</g>';
}

// Voiture vue de dos (largeur 21 à l'échelle 1), feux allumés
function voitureDos(x, y, s, caisse) {
  return `<g transform='translate(${f(x)} ${f(y)}) scale(${f(s)})'>`
    + `<ellipse cx='0' cy='.2' rx='11.5' ry='1.5' fill='#000' fill-opacity='.55'/>`
    + `<rect x='-10.2' y='-2.4' width='3.8' height='2.7' rx='.6' fill='#09090b'/><rect x='6.4' y='-2.4' width='3.8' height='2.7' rx='.6' fill='#09090b'/>`
    + `<path d='M-10.5,-1.7 L10.5,-1.7 L10.7,-4.7 Q10.1,-6.5 6.7,-6.9 L4.4,-9.5 L-4.4,-9.5 L-6.7,-6.9 Q-10.1,-6.5 -10.7,-4.7 Z' fill='${caisse}'/>`
    + `<path d='M-10.5,-1.7 L10.5,-1.7 L10.6,-3.2 L-10.6,-3.2 Z' fill='#000' fill-opacity='.35'/>`
    + `<path d='M-3.9,-9.1 L3.9,-9.1 L5.6,-7.1 L-5.6,-7.1 Z' fill='#c9d4e0' fill-opacity='.32'/>`
    + `<rect x='-11' y='-8.4' width='22' height='1.1' fill='#0c0c0f'/>`
    + `<rect x='-9.7' y='-5.4' width='4.5' height='1.35' rx='.4' fill='#ff5038'/><rect x='5.2' y='-5.4' width='4.5' height='1.35' rx='.4' fill='#ff5038'/>`
    + `<circle cx='-7.4' cy='-4.7' r='4.5' fill='url(#feu)'/><circle cx='7.4' cy='-4.7' r='4.5' fill='url(#feu)'/></g>`;
}
// Voiture de profil (longueur 42 à l'échelle 1), l'avant à droite
const PROFIL = 'M0,-2.2 L.6,-5.4 Q1.4,-6.6 5,-6.9 L12,-7.4 Q15.5,-10.4 21,-10.6 Q26.5,-10.6 30,-7.6 L37,-6.6 Q41,-6 42,-3.6 L42,-1.6 Q41.6,-.6 40,-.6 L.8,-.6 Z';
function voitureProfil(x, y, s, o) {
  let g = `<g transform='translate(${f(x)} ${f(y)}) scale(${f(s)})'${o.opacite ? ` opacity='${o.opacite}'` : ''}>`;
  g += `<path d='${PROFIL}' fill='${o.caisse}'${o.trait ? ` stroke='${o.trait}' stroke-width='.45'${o.tirets ? ` stroke-dasharray='${o.tirets}'` : ''}` : ''}/>`;
  g += `<path d='M14,-7.6 Q17,-9.9 21,-10 Q25.5,-10 28.4,-7.6 Z' fill='${o.vitre}' fill-opacity='.35'/>`;
  for (const cx of [8.5, 33.5]) g += `<circle cx='${cx}' cy='-1.3' r='3.1' fill='${o.roue}'/><circle cx='${cx}' cy='-1.3' r='1.5' fill='none' stroke='${o.jante}' stroke-width='.5'/>`;
  return g + '</g>';
}

// ---------- Course : virage au crépuscule, vibreurs, tribune éclairée, trois voitures qui plongent dans le virage
function course() {
  const r = hasard(11), yh = 46.5;
  const defs = degrade('ciel', [[0, '#13151d'], [.28, '#2b1d24'], [.465, '#9b412e'], [.465, '#191c21'], [1, '#0d0f13']])
    + degrade('piste', [[0, '#5e443e'], [.18, '#383233'], [1, '#24262a']], "x1='0' y1='46' x2='0' y2='100' gradientUnits='userSpaceOnUse'")
    + halo('lueur', '#ffe6b0', .85) + halo('feu', '#ff3a22', .8) + halo('soleil', '#ff8a4a', .55);
  // axe de la piste : courbe de Bézier du bas de l'image vers l'horizon, largeur selon la profondeur
  const B = t => { const u = 1 - t; return [u * u * 150 + 2 * u * t * 182 + t * t * 116, u * u * 100 + 2 * u * t * 60 + t * t * 47.3]; };
  const demi = y => 46 * (y - yh) / (100 - yh) + .8;
  const tPourY = y => { let a = 0, b = 1; for (let i = 0; i < 40; i++) { const m = (a + b) / 2; if (B(m)[1] > y) a = m; else b = m; } return (a + b) / 2; };
  const gauche = [], droite = [];
  for (let i = 0; i <= 40; i++) { const [x, y] = B(i / 40), w = demi(y); gauche.push([x - w, y]); droite.push([x + w, y]); }
  let c = `<rect width='200' height='100' fill='url(#ciel)'/><circle cx='66' cy='47' r='34' fill='url(#soleil)'/>`;
  // arbres et tribune à l'horizon
  for (let i = 0; i < 16; i++) c += `<circle cx='${f(entre(r, 40, 124))}' cy='${f(yh - entre(r, 0, 1.4))}' r='${f(entre(r, 2, 4.6))}' fill='#0f1216'/>`;
  c += `<polygon fill='#110f13' points='${pts([[126, yh], [126, 40.5], [150, 36.5], [200, 32], [200, yh]])}'/>`;
  for (let i = 0; i < 26; i++) { const x = 129 + i * 2.75, y = 41 - (x - 126) * .118; c += `<rect x='${f(x)}' y='${f(y + 1.5)}' width='1.3' height='.7' fill='#ffcf8a' fill-opacity='${f(entre(r, .25, .6))}'/>`; }
  for (const x of [134, 166, 195]) {
    c += `<rect x='${x - .4}' y='19' width='.8' height='${f(yh - 19)}' fill='#0b0b0e'/><rect x='${x - 3.4}' y='17.6' width='6.8' height='2' fill='#2a2a2e'/>`;
    c += `<circle cx='${x}' cy='18.6' r='11' fill='url(#lueur)' opacity='.55'/>`;
  }
  c += `<polygon fill='url(#piste)' points='${pts([...gauche, ...droite.reverse()])}'/>`;
  droite.reverse();
  // vibreurs rouge et blanc à la corde, segments de longueur égale au sol
  const d0 = 1 / (99.5 - yh), d1 = 1 / (47.9 - yh);
  for (let k = 0, d = d0; d < d1; k++, d += .0115) {
    const ya = yh + 1 / d, yb = yh + 1 / Math.min(d1, d + .0115), ta = tPourY(ya), tb = tPourY(yb);
    const [xa] = B(ta), [xb] = B(tb), wa = demi(ya), wb = demi(yb), ka = wa * .085 + .25, kb = wb * .085 + .25;
    c += `<polygon fill='${k % 2 ? '#e6e1d8' : '#c8392b'}' points='${pts([[xa - wa, ya], [xb - wb, yb], [xb - wb - kb, yb], [xa - wa - ka, ya]])}'/>`;
  }
  c += `<polyline fill='none' stroke='#e9e6df' stroke-opacity='.5' stroke-width='.45' points='${pts(droite)}'/>`;
  // les voitures, sur la piste, de loin en près
  for (const [y, s, dx, caisse] of [[56.5, .38, .25, '#d9d3c5'], [67, .7, -.3, '#2c5b8a'], [90, 1.5, .18, '#b52f27']]) {
    const [x] = B(tPourY(y)); c += voitureDos(x + dx * demi(y), y, s, caisse);
  }
  return svg(defs, c);
}

// ---------- Championnat : podium dans les projecteurs, coupe dorée, confettis
function championnat() {
  const r = hasard(23);
  const defs = degrade('fond', [[0, '#17110c'], [.55, '#271d13'], [1, '#100c08']])
    + degrade('faisceau', [[0, '#ffe3a1', .3], [1, '#ffe3a1', 0]])
    + degrade('marche', [[0, '#4d3a21'], [1, '#22190e']])
    + degrade('or', [[0, '#fff0bf'], [.35, '#f0c454'], [.7, '#b98a2c'], [1, '#7a5718']], "x1='0' y1='0' x2='1' y2='0'")
    + halo('aura', '#ffd35e', .38) + halo('flaque', '#ffcf6a', .3);
  let c = `<rect width='200' height='100' fill='url(#fond)'/>`;
  for (const [x, l] of [[128, 28], [158, 34], [189, 26]]) c += `<polygon fill='url(#faisceau)' points='${pts([[x - 3, -2], [x + 3, -2], [x + l / 2 + 8, 100], [x - l / 2 - 8, 100]])}'/>`;
  c += `<ellipse cx='158' cy='98' rx='52' ry='10' fill='url(#flaque)'/><circle cx='158' cy='38' r='28' fill='url(#aura)'/>`;
  for (const [x, y, w, n, t] of [[118, 72, 25, '2', 9], [143, 61, 30, '1', 11], [173, 78, 25, '3', 8]]) {
    c += `<rect x='${x}' y='${y}' width='${w}' height='${100 - y}' fill='url(#marche)'/><rect x='${x}' y='${y}' width='${w}' height='1.5' fill='#e2b65a' fill-opacity='.75'/>`;
    c += `<text x='${x + w / 2}' y='${f(y + 4 + t)}' text-anchor='middle' font-family='Arial Black,Arial,Helvetica,sans-serif' font-weight='900' font-style='italic' font-size='${t}' fill='#ffd35e' fill-opacity='.6'>${n}</text>`;
  }
  // la coupe, sur la marche du vainqueur
  c += `<g transform='translate(8 0)'>`;
  c += `<rect x='143' y='57' width='14' height='4' rx='.6' fill='#7a5718'/><rect x='145.2' y='55' width='9.6' height='2.2' fill='#a37a26'/>`;
  c += `<path d='M148.3,55 L151.7,55 L150.9,47.4 L149.1,47.4 Z' fill='url(#or)'/>`;
  c += `<path d='M137.5,29.5 L162.5,29.5 Q162.6,44.2 150,47.6 Q137.4,44.2 137.5,29.5 Z' fill='url(#or)'/>`;
  c += `<path d='M138,32 Q130.8,32 131.6,37.6 Q132.6,42.4 140.6,42.2 M162,32 Q169.2,32 168.4,37.6 Q167.4,42.4 159.4,42.2' fill='none' stroke='#d9a843' stroke-width='1.7'/>`;
  c += `<path d='M141.4,31.6 Q141.2,40 146.4,44.6' fill='none' stroke='#fff8dd' stroke-opacity='.6' stroke-width='1.1' stroke-linecap='round'/>`;
  c += `<ellipse cx='150' cy='29.6' rx='12.5' ry='1.6' fill='#5c4113'/>`;
  c += `</g>`;
  // confettis
  const couleurs = ['#ffd35e', '#fff3da', '#e8a33c', '#f7e7b0', '#d98b2b'];
  for (let i = 0; i < 46; i++) {
    const x = entre(r, 92, 199), y = entre(r, 3, 74), w = entre(r, 1, 2.2), h = entre(r, .5, 1);
    c += `<rect x='${f(x)}' y='${f(y)}' width='${f(w)}' height='${f(h)}' fill='${couleurs[i % couleurs.length]}' fill-opacity='${f(entre(r, .45, .95))}' transform='rotate(${f(entre(r, -80, 80))} ${f(x)} ${f(y)})'/>`;
  }
  return svg(defs, c);
}

// ---------- Chrono : cadran de chronomètre, fantôme cyan qui devance la voiture, traînées de vitesse
function chrono() {
  const r = hasard(37), cx = 149, cy = 50, R = 29, aiguille = -90 + 0.69 * 360;
  const defs = degrade('fond', [[0, '#0c1c23'], [.6, '#0f252d'], [1, '#081115']]) + halo('aura', '#61d6f0', .28);
  let c = `<rect width='200' height='100' fill='url(#fond)'/><circle cx='${cx}' cy='${cy}' r='46' fill='url(#aura)'/>`;
  for (let i = 0; i < 18; i++) {
    const y = entre(r, 56, 97), x = entre(r, 4, 120), l = entre(r, 14, 60);
    c += `<line x1='${f(x)}' y1='${f(y)}' x2='${f(x + l)}' y2='${f(y)}' stroke='#61d6f0' stroke-opacity='${f(entre(r, .08, .3))}' stroke-width='${f(entre(r, .4, 1.1))}' stroke-linecap='round'/>`;
  }
  c += `<circle cx='${cx}' cy='${cy}' r='${R}' fill='#0e2a33' fill-opacity='.75' stroke='#61d6f0' stroke-opacity='.55' stroke-width='1.6'/>`;
  const rad = a => a * Math.PI / 180, P = (a, rr) => [cx + Math.cos(rad(a)) * rr, cy + Math.sin(rad(a)) * rr];
  const [ax, ay] = P(aiguille, R - 3), [sx, sy] = P(-90, R - 3);
  c += `<path d='M${cx},${cy} L${f(sx)},${f(sy)} A${R - 3},${R - 3} 0 1 1 ${f(ax)},${f(ay)} Z' fill='#61d6f0' fill-opacity='.14'/>`;
  for (let i = 0; i < 60; i++) {
    const a = -90 + i * 6, [x1, y1] = P(a, i % 5 ? R - 3.2 : R - 6), [x2, y2] = P(a, R - 1.2);
    c += `<line x1='${f(x1)}' y1='${f(y1)}' x2='${f(x2)}' y2='${f(y2)}' stroke='#a9ecfa' stroke-opacity='${i % 5 ? .38 : .75}' stroke-width='${i % 5 ? .45 : .9}'/>`;
  }
  c += `<line x1='${cx}' y1='${cy}' x2='${f(ax)}' y2='${f(ay)}' stroke='#e9fbff' stroke-width='1.3' stroke-linecap='round'/><circle cx='${cx}' cy='${cy}' r='2.2' fill='#61d6f0'/>`;
  c += `<rect x='${cx - 4}' y='${cy - R - 6}' width='8' height='4.6' rx='1' fill='#61d6f0' fill-opacity='.55'/><rect x='${cx - 1.6}' y='${cy - R - 2}' width='3.2' height='2.4' fill='#61d6f0' fill-opacity='.4'/>`;
  c += `<rect x='0' y='93' width='200' height='7' fill='#071014'/><line x1='0' y1='95.6' x2='200' y2='95.6' stroke='#61d6f0' stroke-opacity='.25' stroke-width='.5' stroke-dasharray='5 4'/>`;
  c += voitureProfil(96, 93, 1.08, { caisse: '#1c2e37', vitre: '#9fe8f8', roue: '#05090b', jante: '#61d6f0', trait: '#61d6f0' });
  c += voitureProfil(128, 93, 1.08, { caisse: '#61d6f0', vitre: '#e9fbff', roue: '#0b2a33', jante: '#a9ecfa', trait: '#a9ecfa', tirets: '1.6 1', opacite: .42 });
  return svg(defs, c);
}

// ---------- Route sans fin : la route vue de profil traverse les quatre saisons, chacune avec son climat :
// printemps fleuri sous l'averse, été de fête (fanions, air qui ondule sur le bitume), automne venteux (les feuilles se
// soulèvent derrière la voiture), hiver enneigé (sapins, sapin illuminé, bonhomme de neige). La scène tient dans le
// tiers haut, au-dessus du titre ; le bas est un premier plan que le voile assombrit sous le texte.
function saisons() {
  const r = hasard(53), yh = 31, R0 = 34.6, R1 = 41.6;
  const horiz = "x1='0' y1='0' x2='1' y2='0'";
  const defs = degrade('ciel', [[0, '#6f95bb'], [.2, '#83a5c4'], [.31, '#dcae6c'], [.45, '#e0a862'], [.56, '#ad7d60'], [.7, '#977566'], [.8, '#a6b6c6'], [1, '#c0cdda']], horiz)
    + degrade('collines', [[0, '#4a7550'], [.24, '#58784c'], [.32, '#9a8749'], [.48, '#957b42'], [.56, '#74462d'], [.72, '#6d4630'], [.8, '#c2ccd6'], [1, '#d1d9e1']], horiz)
    + degrade('sol', [[0, '#3b6833'], [.23, '#4f7136'], [.31, '#a28e3e'], [.47, '#9c8236'], [.55, '#7b4524'], [.72, '#6e4226'], [.8, '#c9d2db'], [1, '#d5dde5']], horiz)
    + degrade('voile', [[0, '#0a1220', .45], [1, '#0a1220', 0]]) + degrade('bitume', [[0, '#3a3b3e'], [1, '#232529']])
    + halo('soleil', '#ffd98f', .7);
  let c = `<rect width='200' height='${yh}' fill='url(#ciel)'/><rect width='200' height='${yh}' fill='url(#voile)'/>`;
  c += `<circle cx='71' cy='13' r='17' fill='url(#soleil)'/><circle cx='71' cy='13' r='4.6' fill='#ffeabd'/>`;
  // ciels : nuée d'averse au printemps, nuages lourds en automne, ciel de neige en hiver
  for (let i = 0; i < 6; i++) c += `<ellipse cx='${f(entre(r, 6, 42))}' cy='${f(entre(r, 5, 10))}' rx='${f(entre(r, 5, 9))}' ry='${f(entre(r, 1.8, 2.8))}' fill='#55606e' fill-opacity='.6'/>`;
  for (let i = 0; i < 40; i++) { const x = entre(r, 3, 48), y = entre(r, 8, 32); c += `<line x1='${f(x)}' y1='${f(y)}' x2='${f(x - .8)}' y2='${f(y + 3.2)}' stroke='#dbe9ff' stroke-opacity='.5' stroke-width='.35'/>`; }
  for (let i = 0; i < 7; i++) c += `<ellipse cx='${f(entre(r, 104, 150))}' cy='${f(entre(r, 4, 11))}' rx='${f(entre(r, 7, 13))}' ry='${f(entre(r, 2, 3.2))}' fill='#4b3f3d' fill-opacity='.55'/>`;
  for (let i = 0; i < 5; i++) c += `<ellipse cx='${f(entre(r, 156, 200))}' cy='${f(entre(r, 4, 10))}' rx='${f(entre(r, 8, 12))}' ry='${f(entre(r, 1.8, 2.6))}' fill='#e7edf3' fill-opacity='.35'/>`;
  const crete = [[0, yh]];
  for (let x = 0; x <= 200; x += 4) crete.push([x, yh - 2.6 - 2 * Math.sin(x * .06 + 1) - 1.1 * Math.sin(x * .21)]);
  crete.push([200, yh]);
  c += `<polygon fill='url(#collines)' points='${pts(crete)}'/><rect y='${yh}' width='200' height='${100 - yh}' fill='url(#sol)'/>`;
  const arbre = (x, s, feuillage, fleurs) => {
    let g = `<rect x='${f(x - .55 * s)}' y='${f(R0 - 7.2 * s)}' width='${f(1.1 * s)}' height='${f(7.4 * s)}' fill='#33241a'/>`;
    for (let k = 0; k < 6; k++) g += `<circle cx='${f(x + entre(r, -3.8, 3.8) * s)}' cy='${f(R0 - 9 * s + entre(r, -2.6, 2.2) * s)}' r='${f(entre(r, 2.3, 3.5) * s)}' fill='${feuillage[k % feuillage.length]}'/>`;
    if (fleurs) for (let k = 0; k < 20; k++) g += `<circle cx='${f(x + entre(r, -5.6, 5.6) * s)}' cy='${f(R0 - 9 * s + entre(r, -4.2, 3) * s)}' r='${f(entre(r, .35, .7) * s)}' fill='${k % 3 ? '#f7bdd0' : '#fff5f8'}'/>`;
    return g;
  };
  // printemps
  c += arbre(10, 1.25, ['#4c7a3f', '#5a8a47'], true) + arbre(29, 1, ['#4c7a3f', '#5a8a47'], true) + arbre(45, .8, ['#55843f'], true);
  for (let i = 0; i < 90; i++) { const y = entre(r, yh + .5, 99), x = entre(r, 0, 54); if (y > R0 - .6 && y < R1 + .6) continue; c += `<circle cx='${f(x)}' cy='${f(y)}' r='${f(.3 + (y - yh) * .016)}' fill='${['#f2a3be', '#ffe27a', '#ffffff', '#c7a3ee', '#ff8f7a'][i % 5]}'/>`; }
  // été : fanions de fête entre deux mâts, blés, air qui ondule au-dessus du bitume
  c += `<rect x='56.6' y='14' width='.8' height='${f(R0 - 14)}' fill='#3a2c1e'/><rect x='96.6' y='12.6' width='.8' height='${f(R0 - 12.6)}' fill='#3a2c1e'/>`;
  const corde = t => { const u = 1 - t; return [u * u * 57 + 2 * u * t * 77 + t * t * 97, u * u * 14.4 + 2 * u * t * 24 + t * t * 13]; };
  c += `<path d='M57,14.4 Q77,24 97,13' fill='none' stroke='#2e261f' stroke-width='.35'/>`;
  for (let k = 1; k < 14; k++) { const [x, y] = corde(k / 14); c += `<polygon fill='${['#d9b25f', '#c8644a', '#5f9e95', '#ece4d2'][k % 4]}' points='${pts([[x - 1.25, y], [x + 1.25, y], [x, y + 3.1]])}'/>`; }
  for (let i = 0; i < 16; i++) { const y = R1 + 2 + i * 3.2; c += `<line x1='${f(53 + i * .6)}' y1='${f(y)}' x2='${f(101 - i * .3)}' y2='${f(y)}' stroke='#e2c873' stroke-opacity='.3' stroke-width='.45'/>`; }
  for (let i = 0; i < 4; i++) c += `<path d='M${58 + i * 9},${f(R0 - 1.2 - (i % 2) * .8)} q1.5,-1 3,0 t3,0 t3,0' fill='none' stroke='#fff3d6' stroke-opacity='.45' stroke-width='.35'/>`;
  // automne
  c += arbre(113, 1.1, ['#c2622a', '#d07a32']) + arbre(128, 1.3, ['#a8452b', '#b9562a']) + arbre(144, .95, ['#d4973a', '#c97b2e']);
  for (let i = 0; i < 30; i++) { const x = entre(r, 104, 156), y = entre(r, 6, 98); c += `<ellipse cx='${f(x)}' cy='${f(y)}' rx='${f(.6 + y * .006)}' ry='${f(.3 + y * .003)}' fill='${['#d8762f', '#b8462a', '#e2a640'][i % 3]}' transform='rotate(${f(entre(r, 0, 180))} ${f(x)} ${f(y)})'/>`; }
  for (let i = 0; i < 4; i++) { const y = entre(r, 8, 26), x = entre(r, 100, 128); c += `<path d='M${f(x)},${f(y)} q10,-3 20,0 t18,-1' fill='none' stroke='#f4e6d8' stroke-opacity='.26' stroke-width='.4'/>`; }
  // hiver
  const sapin = (x, s) => {
    let g = `<rect x='${f(x - .45 * s)}' y='${f(R0 - .4 - 1.8 * s)}' width='${f(.9 * s)}' height='${f(2.2 * s)}' fill='#2b211c'/>`;
    for (let k = 0; k < 3; k++) {
      const yb = R0 - .2 - 1.6 * s - k * 3.3 * s, l = (5.6 - k * 1.4) * s;
      g += `<polygon fill='#1d3a32' points='${pts([[x - l / 2, yb], [x + l / 2, yb], [x, yb - 4.6 * s]])}'/>`;
      g += `<polygon fill='#eef3f7' points='${pts([[x - l * .22, yb - 3.1 * s], [x + l * .22, yb - 3.1 * s], [x, yb - 4.6 * s]])}'/>`;
    }
    return g;
  };
  c += sapin(160, 1.1) + sapin(170, 1.4) + sapin(195, 1.2);
  const xn = 184, sn = 1.5;
  c += sapin(xn, sn);
  for (let k = 0; k < 18; k++) { const t = k / 17, y = R0 - 2.4 - t * 11.6 * sn / 1.25, x = xn + Math.sin(k * 2.4) * (6.6 - t * 5) * .5 * sn / 1.25; c += `<circle cx='${f(x)}' cy='${f(y)}' r='.55' fill='${['#ffd36b', '#ff6b5a', '#7fd0ff'][k % 3]}'/>`; }
  c += `<polygon fill='#ffd36b' points='${pts([[xn, R0 - 18.4], [xn + .7, R0 - 16.8], [xn - .7, R0 - 16.8]])}'/>`;
  // la route, et la voiture qui file en soulevant les feuilles
  c += `<rect y='${R0}' width='200' height='${f(R1 - R0)}' fill='url(#bitume)'/>`;
  c += `<line x1='0' y1='${R0 + .4}' x2='200' y2='${R0 + .4}' stroke='#e9ecef' stroke-opacity='.4' stroke-width='.45'/><line x1='0' y1='${f(R1 - .4)}' x2='200' y2='${f(R1 - .4)}' stroke='#e9ecef' stroke-opacity='.5' stroke-width='.5'/>`;
  for (let x = -2; x < 200; x += 10) c += `<rect x='${x}' y='${f((R0 + R1) / 2 - .35)}' width='6' height='.7' fill='#eef0f2' fill-opacity='.55'/>`;
  for (let x = 152; x < 200; x += 2.6) c += `<ellipse cx='${f(x + entre(r, -.6, .6))}' cy='${f(R0 - .2)}' rx='${f(entre(r, 1.2, 2))}' ry='.8' fill='#eef3f7'/><ellipse cx='${f(x + entre(r, -.6, .6))}' cy='${f(R1 + .3)}' rx='${f(entre(r, 1.2, 2))}' ry='.9' fill='#eef3f7'/>`;
  const bx = 176, by = R1 + 10;
  c += `<circle cx='${bx}' cy='${f(by)}' r='4.2' fill='#f4f7fa'/><circle cx='${bx}' cy='${f(by - 6)}' r='3' fill='#f4f7fa'/><path d='M${bx + .9},${f(by - 6)} l2.4,.4 l-2.4,.4 Z' fill='#e67a2e'/>`;
  c += `<rect x='${bx - 2}' y='${f(by - 9.6)}' width='4' height='.7' fill='#2c2c30'/><rect x='${bx - 1.3}' y='${f(by - 11.6)}' width='2.6' height='2.1' fill='#2c2c30'/><rect x='${bx - 2.6}' y='${f(by - 3.6)}' width='5.2' height='.9' fill='#a8392d'/>`;
  for (let i = 0; i < 60; i++) c += `<circle cx='${f(entre(r, 152, 200))}' cy='${f(entre(r, 1, 99))}' r='${f(entre(r, .3, .85))}' fill='#ffffff' fill-opacity='${f(entre(r, .55, .95))}'/>`;
  for (let i = 0; i < 14; i++) { const x = entre(r, 84, 100), y = entre(r, R0 - 7.6, R1 - 1.1); c += `<ellipse cx='${f(x)}' cy='${f(y)}' rx='.75' ry='.38' fill='${['#d8762f', '#b8462a', '#e2a640'][i % 3]}' transform='rotate(${f(entre(r, 0, 180))} ${f(x)} ${f(y)})'/>`; }
  for (let i = 0; i < 4; i++) c += `<line x1='${f(80 - i * 3)}' y1='${f(R0 + 1.4 + i * 1.2)}' x2='${f(99 - i * 2)}' y2='${f(R0 + 1.4 + i * 1.2)}' stroke='#f1f3f5' stroke-opacity='${f(.36 - i * .06)}' stroke-width='.4' stroke-linecap='round'/>`;
  c += voitureProfil(100, R1 - 1.3, .62, { caisse: '#c9cfd6', vitre: '#1d2a36', roue: '#0b0c0e', jante: '#9aa4ae' });
  c += `<circle cx='126' cy='${f(R1 - 4.3)}' r='3.6' fill='url(#soleil)' opacity='.85'/>`;
  return svg(defs, c);
}

const uri = s => `url("data:image/svg+xml,${s.replace(/"/g, "'").replace(/#/g, '%23').replace(/</g, '%3C').replace(/>/g, '%3E').replace(/\s+/g, ' ')}")`;
const ARTS = { course: course(), championnat: championnat(), chrono: chrono(), 'sans-fin': saisons() };
const VOILE = 'linear-gradient(90deg, #070a0ee0 0%, #070a0eb0 36%, #070a0e30 70%, #070a0e00 92%), linear-gradient(0deg, #070a0e99 0%, #070a0e00 58%)';
// la carte des saisons se lit sur toute sa largeur : voile surtout en bas, sous le titre
const VOILE_SAISONS = 'linear-gradient(90deg, #070a0e80 0%, #070a0e30 40%, #070a0e00 64%), linear-gradient(0deg, #070a0ee0 0%, #070a0ea8 34%, #070a0e40 56%, #070a0e00 66%)';
let css = `/* vignettes-solo:debut — bloc écrit par tools/vignettes-solo.mjs, ne pas retoucher à la main.
   Illustrations vectorielles des vignettes du menu Solo (David, 28/11 : « vite fait artwork, pareil course championnat
   chrono, améliore moi ces vignettes »). Un voile sombre à gauche et en bas garde le texte lisible. */
#titre [data-aller="course"], #titre [data-aller="championnat"], #titre [data-aller="chrono"] { background-color: var(--fond); }
#titre [data-aller="course"]::before, #titre [data-aller="championnat"]::before, #titre [data-aller="chrono"]::before, #titre .carte-speciale::before { content: none; }
#titre [data-aller="course"] .mode-libelle, #titre [data-aller="championnat"] .mode-libelle, #titre [data-aller="chrono"] .mode-libelle, #titre .carte-speciale .mode-libelle { text-shadow: 0 2px 10px #000c, 0 0 1px #000; }
`;
for (const nom of ['course', 'championnat', 'chrono']) css += `#titre [data-aller="${nom}"] { background-image: ${VOILE}, ${uri(ARTS[nom])}; background-size: auto, auto, cover; background-position: 0 0, 0 0, center; background-repeat: no-repeat; }\n`;
css += `/* Route sans fin : la carte à part (David, 28/11 : « un design particulier », « pas d'arc en ciel […] reste plus sobre »,
   « les 4 saisons avec un climat différent selon saison »). Cadre argent dont l'éclat glisse, reflet qui suit le
   pointeur (--mx, --my posés par jeu.js) et légère inclinaison (--rx, --ry) ; mouvement réduit : carte fixe. */
#titre .carte-speciale {
  --accent: #e8edf2; --fond: #141c26; --mx: 50%; --my: 38%; --rx: 0deg; --ry: 0deg;
  border: 2px solid transparent; border-block-start-width: 4px;
  background-image: radial-gradient(circle at var(--mx) var(--my), #ffffff24 0%, #ffffff0a 26%, #fff0 50%), ${VOILE_SAISONS}, ${uri(ARTS['sans-fin'])},
    linear-gradient(115deg, #5b6672, #e6ebf0 20%, #7d8995 38%, #ffffff 52%, #74808c 70%, #c9d1d8 86%, #5b6672);
  background-origin: padding-box, padding-box, padding-box, padding-box, border-box;
  background-clip: padding-box, padding-box, padding-box, padding-box, border-box;
  background-size: auto, auto, auto, cover, 240% 100%;
  background-position: 0 0, 0 0, 0 0, center, 0% 50%;
  background-repeat: no-repeat;
  box-shadow: 0 0 0 1px #00000052, 0 0 20px #d8e6ff1c, 0 10px 26px #0000005c, inset 0 1px 0 #ffffff40;
  transform: perspective(900px) rotateX(var(--rx)) rotateY(var(--ry));
  animation: speciale-cadre 9s linear infinite;
}
#titre .carte-speciale::after {
  content: ''; position: absolute; z-index: -1; inset: 0; pointer-events: none; mix-blend-mode: screen;
  background: linear-gradient(104deg, #fff0 38%, #ffffff26 47%, #ffffff0c 52%, #fff0 60%) 120% 0 / 320% 100% no-repeat;
  animation: speciale-balayage 6.5s ease-in-out infinite;
}
#titre .carte-speciale:hover, #titre .carte-speciale:focus-visible {
  border-color: transparent; outline-color: var(--accent);
  transform: perspective(900px) rotateX(var(--rx)) rotateY(var(--ry)) translateY(-3px) scale(1.01);
  box-shadow: 0 0 0 1px #00000052, 0 0 30px #d8e6ff38, 0 14px 30px #0000006b, inset 0 1px 0 #ffffff59;
}
#titre .carte-speciale small { color: #e9eef3; }
#titre .carte-speciale .mode-fleche { color: #f4f7fa; text-shadow: 0 0 8px #ffffff55; }
#titre [data-aller="sans-fin"] i::before {
  content: '∞'; position: absolute; inset: -9px -4px 0 -2px; font: 900 40px/1 var(--f-titre);
  background: linear-gradient(180deg, #ffffff 18%, #aeb9c4 58%, #eef2f5 84%); -webkit-background-clip: text; background-clip: text; color: transparent;
  filter: drop-shadow(0 0 5px #ffffff4d);
}
@keyframes speciale-cadre { from { background-position: 0 0, 0 0, 0 0, center, 0% 50%; } to { background-position: 0 0, 0 0, 0 0, center, 240% 50%; } }
@keyframes speciale-balayage { 0%, 40% { background-position: 120% 0; } 80%, 100% { background-position: -20% 0; } }
@media (prefers-reduced-motion: reduce) {
  #titre .carte-speciale, #titre .carte-speciale::after { animation: none; }
  #titre .carte-speciale, #titre .carte-speciale:hover, #titre .carte-speciale:focus-visible { transform: none; }
}
/* vignettes-solo:fin */`;

const args = process.argv.slice(2), iSvg = args.indexOf('--svg');
if (iSvg >= 0) { const d = args[iSvg + 1]; mkdirSync(d, { recursive: true }); for (const [n, s] of Object.entries(ARTS)) writeFileSync(path.join(d, n + '.svg'), s); }
const fichier = path.join(RACINE, 'src', 'style.css'), texte = readFileSync(fichier, 'utf8');
const a = texte.indexOf('/* vignettes-solo:debut'), b = texte.indexOf('/* vignettes-solo:fin */');
if (a < 0 || b < a) throw new Error('marqueurs vignettes-solo absents de src/style.css');
writeFileSync(fichier, texte.slice(0, a) + css + texte.slice(b + '/* vignettes-solo:fin */'.length));
console.log('vignettes-solo : ' + Object.entries(ARTS).map(([n, s]) => n + ' ' + uri(s).length + ' o').join(', '));
