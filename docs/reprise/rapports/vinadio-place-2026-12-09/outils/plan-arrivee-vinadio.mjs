// Plan de contrôle de l'arrivée de Vinadio (lot vinadio-place) : vue de dessus du secteur
// s 31400..32650 du parcours joué — chaussée, place, bâti BDTRE/OSM, église, fort,
// parkings, remparts, station, points d'intérêt, ligne d'arrivée neuve et ancienne.
// Sortie : docs/reprise/rapports/vinadio-place-2026-12-09/plan-arrivee-vinadio.svg
import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

const ici = dirname(fileURLToPath(import.meta.url));
const RACINE = resolve(ici, '..', '..', '..', '..', '..');
const require = createRequire(import.meta.url);
for (const f of ['circuit', 'couverts', 'larche-vinadio-data', 'larche-vinadio']) require(resolve(RACINE, 'src', f + '.js'));
const B = globalThis.BITUME;
const V = require(resolve(RACINE, 'src', 'vinadio-place-data.js'));
const c = B.larche.creer(210);

const S0 = 31400, S1 = 32650;
const xs = [], zs = [];
for (let i = Math.floor(S0 / c.pas); i <= Math.min(c.n - 1, Math.ceil(S1 / c.pas)); i++) { xs.push(c.x[i]); zs.push(c.z[i]); }
// le village dépasse la bande routière : les lieux bornent aussi le canevas
const borner = (x, z) => { xs.push(x); zs.push(z); };
for (const b of V.batiments) for (const q of b.cm) borner(b.x + q[0] / 100, b.z + q[1] / 100);
for (const q of V.place.cm) borner(V.place.x + q[0], V.place.z + q[1]);
for (const p of V.parkings) for (const q of p.cm) borner(p.x + q[0], p.z + q[1]);
for (const q of V.eglise.cm) borner(V.eglise.x + q[0] / 100, V.eglise.z + q[1] / 100);
for (const q of V.fort.cm) borner(V.fort.x + q[0] / 100, V.fort.z + q[1] / 100);
for (const r of V.remparts) for (const s of r.seg) { borner(s[0], s[1]); borner(s[2], s[3]); }
for (const p of V.pois) borner(p.x, p.z);
if (V.canope) for (const q of V.canope.cm) borner(V.canope.x + q[0] / 100, V.canope.z + q[1] / 100);
const x0 = Math.min(...xs) - 60, x1 = Math.max(...xs) + 60;
const z0 = Math.min(...zs) - 60, z1 = Math.max(...zs) + 60;
const E = 2.1;                                    // pixels par mètre
const LARG = Math.round((x1 - x0) * E), HAUT = Math.round((z1 - z0) * E);
const px = x => (x - x0) * E, pz = z => (z - z0) * E;

const pieces = [];
const texte = (x, y, ch, taille = 11, couleur = '#20242a', ancre = 'start') =>
  pieces.push(`<text x="${px(x).toFixed(1)}" y="${pz(y).toFixed(1)}" font-size="${taille}" fill="${couleur}" text-anchor="${ancre}" font-family="DejaVu Sans, sans-serif">${ch}</text>`);
const polygone = (pts, remplissage, bordure, epais = 1, opacite = 1) =>
  pieces.push(`<polygon points="${pts.map(p => `${px(p[0]).toFixed(1)},${pz(p[1]).toFixed(1)}`).join(' ')}" fill="${remplissage}" stroke="${bordure}" stroke-width="${epais}" opacity="${opacite}"/>`);
const ligne = (pts, couleur, epais = 1, tire = null) =>
  pieces.push(`<polyline points="${pts.map(p => `${px(p[0]).toFixed(1)},${pz(p[1]).toFixed(1)}`).join(' ')}" fill="none" stroke="${couleur}" stroke-width="${epais}"${tire ? ` stroke-dasharray="${tire}"` : ''}/>`);

// 1) chaussée jouée (bande de 11 m) et repères de chaînage
const bordG = [], bordD = [];
for (let i = Math.floor(S0 / c.pas); i <= Math.min(c.n - 1, Math.ceil(S1 / c.pas)); i++) {
  const rx = -Math.sin(c.cap[i]), rz = Math.cos(c.cap[i]);
  bordG.push([c.x[i] + rx * 5.5, c.z[i] + rz * 5.5]);
  bordD.push([c.x[i] - rx * 5.5, c.z[i] - rz * 5.5]);
}
polygone([...bordG, ...bordD.reverse()], '#3a3d42', '#22252a', 1);
for (let s = Math.ceil(S0 / 100) * 100; s <= S1; s += 100) {
  const i = Math.min(c.n - 1, Math.round(s / c.pas));
  const rx = -Math.sin(c.cap[i]), rz = Math.cos(c.cap[i]);
  ligne([[c.x[i] + rx * 9, c.z[i] + rz * 9], [c.x[i] - rx * 9, c.z[i] - rz * 9]], '#8a8f96', 1);
  texte(c.x[i] + rx * 12, c.z[i] + rz * 12, `${s / 1000} km`, 10, '#565b63');
}

// 2) remparts et cintes (OSM)
for (const r of V.remparts) ligne(r.seg.map(s => [s[0], s[1]]).concat(r.ferme ? [r.seg[0].slice(0, 2)] : []), '#7a6a52', 2.4);

// 3) parkings puis place (dalles drapées)
for (const p of V.parkings) polygone(p.cm.map(q => [p.x + q[0], p.z + q[1]]), '#5c5850', '#403d38', 1, .95);
polygone(V.place.cm.map(q => [V.place.x + q[0], V.place.z + q[1]]), '#4a4d52', '#2e3136', 1.4);

// 4) bâti : emprises BDTRE puis repli OSM, toits en trame
for (const b of V.batiments) {
  const monde = b.cm.map(q => [b.x + q[0] / 100, b.z + q[1] / 100]);
  polygone(monde, b.source === 'bdtre' ? '#8a6f52' : '#9b8a70', '#4c3d2c', 1);
}
if (V.canope) polygone(V.canope.cm.map(q => [V.canope.x + q[0] / 100, V.canope.z + q[1] / 100]), '#b9bcbf', '#6e7174', 1);

// 5) église et fort
polygone(V.eglise.cm.map(q => [V.eglise.x + q[0] / 100, V.eglise.z + q[1] / 100]), '#a89478', '#54432f', 1.4);
polygone(V.fort.cm.map(q => [V.fort.x + q[0] / 100, V.fort.z + q[1] / 100]), '#6d675c', '#3f3a33', 1.4);

// 6) points d'intérêt
for (const p of V.pois) {
  pieces.push(`<circle cx="${px(p.x).toFixed(1)}" cy="${pz(p.z).toFixed(1)}" r="3" fill="#c2452d" stroke="#fff" stroke-width="1"/>`);
  texte(p.x + 6, p.z - 5, `${p.role} · ${p.s} m`, 10, '#7a2417');
}

// 7) arrivées : neuve sur la place, ancienne sortie Via Roma
for (const [s, couleur] of [[c.arrivee, '#2e7d32'], [V.arrivee.ancienS, '#b3402a']]) {
  const etiq = s === c.arrivee ? `LIGNE D'ARRIVÉE ${s} m (place)` : `ancienne arrivée ${s} m (sortie Via Roma)`;
  const i = Math.min(c.n - 1, Math.round(s / c.pas));
  const rx = -Math.sin(c.cap[i]), rz = Math.cos(c.cap[i]);
  ligne([[c.x[i] + rx * 8, c.z[i] + rz * 8], [c.x[i] - rx * 8, c.z[i] - rz * 8]], couleur, 4);
  texte(c.x[i], c.z[i] - 14, etiq, 12, couleur, 'middle');
}

// 8) titres et légende
const entete = [
  `<svg xmlns="http://www.w3.org/2000/svg" width="${LARG + 260}" height="${HAUT + 150}" viewBox="0 0 ${LARG + 260} ${HAUT + 150}">`,
  `<rect width="100%" height="100%" fill="#e8e6e0"/>`,
  `<text x="20" y="30" font-size="19" fill="#20242a" font-family="DejaVu Sans, sans-serif">Vinadio — arrivée du parcours de Larche sur la place du village (Piazza Vittorio Veneto)</text>`,
  `<text x="20" y="50" font-size="12" fill="#565b63" font-family="DejaVu Sans, sans-serif">Lot vinadio-place, 9 décembre 2026 · secteur s 31,40..32,65 km du parcours joué (SS21, chaîne OSM 1:1) · vue de dessus, est à droite, sud vers le bas</text>`,
  `<g transform="translate(130,70)">`
].join('\n');
const pied = [
  `</g>`,
  `<text x="20" y="${HAUT + 100}" font-size="11" fill="#565b63" font-family="DejaVu Sans, sans-serif">Bâti : BDTRE Regione Piemonte / CSI Piemonte (CC BY 4.0) et OpenStreetMap (ODbL 1.0), collectés le 9 décembre 2026 ; alignement sur l'axe joué : translation (-23,258 ; +521,836) m, RMS 1,046 m, max 1,517 m sur 53 contrôles.</text>`,
  `<text x="20" y="${HAUT + 118}" font-size="11" fill="#565b63" font-family="DejaVu Sans, sans-serif">Légende : chaussée jouée (gris foncé) · place et parkings (gris) · bâti BDTRE (brun) et OSM (brun clair) · église San Fiorenzo · Forte Albertino · remparts (ocre) · points d'intérêt (rouge) · arrivées neuve (verte) et ancienne (rouge pointillée).</text>`,
  `</svg>`
].join('\n');
writeFileSync(resolve(ici, '..', 'plan-arrivee-vinadio.svg'), entete + pieces.join('\n') + pied);
console.log('plan écrit :', LARG + 260, 'x', HAUT + 150, 'px ;', pieces.length, 'éléments');