#!/usr/bin/env node
/* BITUME natif — le tour du Vieux-Port (18 décembre 2026) : quai du Port, Panier, quai des Belges, Canebière,
   forts Saint-Jean et Saint-Nicolas, palais du Pharo, vus de la piste entre la grille et le Pharo.
   Complète src/marseille-bati-data.js, qui s'arrête à 250 m de l'axe. Le jeu Web garde ses volumes simples ;
   ce fichier n'est lu que par natif/macos/decor.cjs. Sources archivées, hors réseau, déterministe :
   - coeur.json : emprises OpenStreetMap (ODbL) du cœur et des monuments de l'horizon d'EMPRISE ;
   - sources/emprise-hauteurs-ign.json : hauteurs BD TOPO® appariées à ces emprises par EMPRISE ;
   - sources/bdtopo-bati-couloir-20261212.json : BD TOPO®, pour les monuments que le bâti du couloir contourne ou
     prend pour des bâtiments ordinaires ;
   - relief RGE ALTI® joué (src/marseille-relief-data.js), pour les escarpes du fort Saint-Nicolas.
   Seules restent les emprises qu'un œil placé sur la piste voit par-dessus les autres, sur un pixel au moins.
   Usage : node tools/preparer-marseille-rive-nord.mjs [--check] */
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { aireSignee, chargerJeu, dedans, indexAxe, simple, trianguler } from './preparer-marseille-bati.mjs';

const RACINE = new URL('../', import.meta.url).pathname, REF = 'docs/references/marseille-2026/';
const SOURCES = { coeur: REF + 'coeur.json', hauteurs: REF + 'sources/emprise-hauteurs-ign.json', couloir: REF + 'sources/bdtopo-bati-couloir-20261212.json' };
const SORTIE = 'natif/macos/rive-nord-data.json';
const PIXEL = .00087;           // 60° sur 1 200 lignes
const DEGAGEMENT = 10.2;        // aucune muraille à moins de 10,2 m de l'axe
const octets = Object.fromEntries(Object.entries(SOURCES).map(([k, f]) => [k, readFileSync(RACINE + f)]));
const coeur = JSON.parse(octets.coeur).donnees, ign = new Map(JSON.parse(octets.hauteurs).hauteurs);
const bdtopo = new Map(JSON.parse(octets.couloir).batiments.map(b => [b.id, b]));
const { B, c, sol } = chargerJeu(), { axe } = indexAxe(c);
const livre = JSON.parse(readFileSync(RACINE + 'src/marseille-bati-data.js', 'utf8').match(/Object\.freeze\((.*)\);\n\}\)/s)[1]).batiments;

const anneau = plat => { const p = []; for (let i = 0; i < plat.length; i += 2) p.push([plat[i], plat[i + 1]]); return p; };
const centroide = p => {
  const A = aireSignee(p); let x = 0, z = 0;
  p.forEach((a, i) => { const q = p[(i + 1) % p.length], k = a[0] * q[1] - q[0] * a[1]; x += (a[0] + q[0]) * k; z += (a[1] + q[1]) * k; });
  return [x / (6 * A), z / (6 * A)];
};
const quantile = (t, q) => t.slice().sort((a, b) => a - b)[Math.min(t.length - 1, Math.floor(q * t.length))];
const mediane = t => { const s = t.slice().sort((a, b) => a - b), n = s.length >> 1; return s.length % 2 ? s[n] : (s[n - 1] + s[n]) / 2; };
// Petit côté du plus petit rectangle qui contient l'emprise, aligné sur une de ses arêtes.
const largeur = p => {
  let aire = Infinity, petit = 0;
  p.forEach((a, i) => {
    const b = p[(i + 1) % p.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (l < .05) return;
    const u = [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
    const [du, dv] = [u, [-u[1], u[0]]].map(v => { const t = p.map(q => q[0] * v[0] + q[1] * v[1]); return Math.max(...t) - Math.min(...t); });
    if (du * dv < aire) { aire = du * dv; petit = Math.min(du, dv); }
  });
  return petit;
};
const segment = (p, a, b) => {
  const dx = b[0] - a[0], dz = b[1] - a[1], l = dx * dx + dz * dz || 1, t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / l));
  return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dz);
};
function alleger(p, eps) {
  const dp = q => {
    if (q.length < 3) return q.slice();
    let m = 0, k = 0;
    for (let i = 1; i < q.length - 1; i++) { const d = segment(q[i], q[0], q[q.length - 1]); if (d > m) { m = d; k = i; } }
    return m <= eps ? [q[0], q[q.length - 1]] : dp(q.slice(0, k + 1)).slice(0, -1).concat(dp(q.slice(k)));
  };
  let k = 0, m = -1;
  p.forEach((q, i) => { const d = Math.hypot(q[0] - p[0][0], q[1] - p[0][1]); if (d > m) { m = d; k = i; } });
  let r = dp(p.slice(0, k + 1)).slice(0, -1).concat(dp(p.slice(k).concat([p[0]])).slice(0, -1));
  for (let i = 0; r.length > 3 && i < r.length;) {
    const a = r[(i + r.length - 1) % r.length], b = r[i], d = r[(i + 1) % r.length];
    if (Math.abs((b[0] - a[0]) * (d[1] - a[1]) - (b[1] - a[1]) * (d[0] - a[0])) < .1) { r.splice(i, 1); i = 0; } else i++;
  }
  return r;
}
// Anneau propre, d'aire positive, en centimètres entiers autour de son centre ; null s'il est inutilisable.
const rejets = {};
function nettoyer(p, eps, nom) {
  const refus = m => { rejets[m] = (rejets[m] || 0) + 1; if (nom) throw Error(`${nom} : ${m}`); return null; };
  p = p.filter((q, i) => Math.hypot(q[0] - p[(i + 1) % p.length][0], q[1] - p[(i + 1) % p.length][1]) > .05);
  if (p.length < 3) return refus('anneau');
  if (aireSignee(p) < 0) p = p.slice().reverse();
  p = alleger(p, eps);
  if (p.length < 3) return refus('anneau');
  // La longueur d'un mur tient sur dix bits, au huitième de mètre : 127 m au plus.
  p = p.flatMap((a, i) => {
    const b = p[(i + 1) % p.length], n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 120);
    return Array.from({ length: n }, (_, k) => [a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n]);
  });
  const cc = centroide(p).map(v => Math.round(v * 100)), cm = p.map(q => [Math.round(q[0] * 100) - cc[0], Math.round(q[1] * 100) - cc[1]]);
  const monde = cm.map(q => [(cc[0] + q[0]) / 100, (cc[1] + q[1]) / 100]);
  if (!simple(monde)) return refus('anneau croisé');
  const t = trianguler(monde);
  if (!t || t.length !== monde.length - 2) return refus('triangulation');
  return { p: monde, cc, cm, aire: aireSignee(monde) };
}
const autour = p => [...p, ...p.map((q, i) => { const r = p[(i + 1) % p.length]; return [(q[0] + r[0]) / 2, (q[1] + r[1]) / 2]; })].map(q => sol(q[0], q[1]));
const batis = [];
// Immeuble courant : rez-de-chaussée calé par bati.cjs sur le terrain dessiné.
function immeuble(ref, plat, h, genre, eps = .35, estimee = false) {
  const r = nettoyer(plat, eps);
  if (!r) return;
  const y = [...autour(r.p), sol(r.cc[0] / 100, r.cc[1] / 100)];
  batis.push({ ref, ...r, h, genre, estimee, solCm: [0, .5, .999].map(q => Math.round(100 * quantile(y, q))), haut: quantile(y, .5) + h });
}
// Ouvrage de pierre : pied et sommet en altitude, pas d'étage.
function ouvrage(nom, plat, y0, y1, plus = {}, eps = .35) {
  const r = nettoyer(plat, eps, nom), y = autour(r.p);
  if (y0 === null) y0 = quantile(y, 0) - .8;
  batis.push({ ref: nom, monument: nom.split(' · ')[0], ...r, h: y1 - y0, genre: 'rempart', y0, y1, solCm: [0, .5, .999].map(q => Math.round(100 * quantile(y, q))), haut: y1, ...plus });
}

// ------------------------------------------------------------------ 1. cœur de la ville
const deja = livre.map(f => ({ c: [f.x / 100, f.z / 100], p: anneau(f.cm).map(q => [(f.x + q[0]) / 100, (f.z + q[1]) / 100]), haut: (f.solCm[1] + f.h) / 100 }));
const recouvre = (q, l) => l.some(o => Math.hypot(o.c[0] - q[0], o.c[1] - q[1]) < 90 && dedans(q, o.p));
const bruts = coeur.batiments.map((b, i) => {
  const p = anneau(b.points), q = [0, 1].map(k => p.reduce((s, a) => s + a[k], 0) / p.length);
  return { i, p, q, aire: Math.abs(aireSignee(p)), h: b.connue ? b.hauteur : ign.get(i) || 0 };
}).filter(b => (b.q[1] < 60 || b.q[0] > 60) && b.q[1] < 340 && b.aire >= 20);
const ACCOULES = [-387.2, -162.1];     // le clocher et sa flèche ont leur entrée plus bas
for (const b of bruts) {
  if (recouvre(b.q, deja) || Math.hypot(ACCOULES[0] - b.q[0], ACCOULES[1] - b.q[1]) < 7) continue;
  let h = b.h;
  const estimee = !(h > 2.2);
  if (estimee) {
    // Hauteur inconnue : médiane des voisins relevés à moins de 45 m, un peu plus bas. Jamais une tour : 24 m
    // au plus, le maximum de neuf relevés sur dix, et 12 m pour une bande de moins de 5 m de large.
    const v = bruts.filter(o => o.h > 2.2 && Math.hypot(o.q[0] - b.q[0], o.q[1] - b.q[1]) < 45).map(o => o.h);
    h = Math.min((v.length ? mediane(v) : 13) * (b.aire < 60 ? .6 : .92), largeur(b.p) < 5 ? 12 : 24);
  }
  const [x, z] = b.q;
  let genre;
  if (h >= 40) genre = 'residence';
  else if (b.aire > 2500 && x > 60 && h < 18) genre = 'hangar';
  else if (z > -105 && x < -130) genre = 'pierre';                                     // immeubles Pouillon, hôtel de ville
  else if (x < -200) genre = b.aire > 700 ? 'pierre' : h >= 16 ? 'rapport' : h >= 10 ? 'trois' : 'village';   // Panier, Hôtel-Dieu
  else genre = b.aire > 2500 ? 'pierre' : 'rapport';                                   // République, quai des Belges, Canebière
  immeuble('coeur:' + b.i, b.p, Math.max(3, Math.min(75, h)), genre, .35, estimee);
}
// ------------------------------------------------------------------ 2. Saint-Jean et la Tourette, hors du cœur
// Boîtes de simplification d'EMPRISE : centre, demi-longueur, demi-largeur, cap, hauteur relevée ou 0.
const L = coeur.lointain;
for (let i = 0; i < L.boites.length; i += 6) {
  const [x, z, a, b, cap, h] = L.boites.slice(i, i + 6);
  if (x < -835 || x > -606 || z < -420 || z > 60 || 4 * a * b < 60) continue;
  const co = Math.cos(cap), si = Math.sin(cap);
  const p = [[-a, -b], [a, -b], [a, b], [-a, b]].map(([u, v]) => [x + u * co - v * si, z + u * si + v * co]);
  const quai = z > -110, relevee = h > 2.2;
  // Pierre de taille des immeubles Pouillon : le front de mer et la tour de 55 m.
  immeuble('boite:' + i / 6, p, relevee ? h : quai ? 19 : 13, quai || h >= 24 ? 'pierre' : 'trois', .1, !relevee);
}
const loin = i => anneau(L.batiments[i].points);
immeuble('horizon:147', loin(147), 26, 'pierre', .35, true);
for (const i of [84, 85, 149]) immeuble('horizon:' + i, loin(i), 6, 'pierre', .35, true);

// ------------------------------------------------------------------ 3. monuments
// Calcaire rosé de La Couronne : forts Saint-Jean et Saint-Nicolas, église Saint-Laurent.
const ROSE = [.68, .49, .35], CALCAIRE = [.68, .55, .38];
// Fort Saint-Jean : chemises basses au ras de l'eau, rempart haut en anneau, tours du Fanal et du Roi René.
ouvrage('fort Saint-Jean · fausse-braie', loin(4), null, 7.2, { enduit: ROSE, fruit: 1 });
ouvrage('fort Saint-Jean · rempart', loin(5), null, 19.6, { enduit: ROSE, fruit: 1 });
ouvrage('tour du Roi René', loin(80), null, 31.2, { enduit: ROSE });
ouvrage('tour du Roi René · couronnement', loin(82), 28.8, 32.6, { enduit: ROSE });
ouvrage('tour du Fanal', loin(13), null, 31.5, { enduit: CALCAIRE });
ouvrage('tour du Fanal · galerie', loin(8), 27.6, 28.4, { enduit: CALCAIRE });
for (const i of [14, 15, 17, 18, 19, 65, 67, 68, 71, 73, 74, 78]) immeuble('horizon:' + i, loin(i), i === 15 ? 9 : 5.5, i === 15 ? 'pierre' : 'village', .35, true);
// Église Saint-Laurent : nefs romanes et clocher octogonal.
for (const i of [45, 51, 52, 55]) { const y = quantile(autour(loin(i)), .5); ouvrage('église Saint-Laurent · nef ' + i, loin(i), null, y + 12, { enduit: ROSE, tuiles: 1 }); }
{ const y = quantile(autour(loin(48)), .5); ouvrage('église Saint-Laurent · clocher', loin(48), null, y + 25, { enduit: ROSE, coiffe: 4, baies: 1 }); }
// Clocher des Accoules, flèche de pierre au-dessus du Panier.
{
  const [x, z] = ACCOULES, y = sol(x, z), carre = r => [[x - r, z - r], [x + r, z - r], [x + r, z + r], [x - r, z + r]];
  const octogone = r => Array.from({ length: 8 }, (_, k) => [x + r * Math.cos((k + .5) * Math.PI / 4), z + r * Math.sin((k + .5) * Math.PI / 4)]);
  ouvrage('clocher des Accoules · tour', carre(4.2), null, y + 22, { enduit: CALCAIRE, baies: 1 }, .05);
  ouvrage('clocher des Accoules · flèche', octogone(3.5), y + 20, y + 27, { enduit: CALCAIRE, coiffe: 12 }, .05);
}
// Cathédrale de la Major : volumes relevés, coupoles en coiffe, assises alternées vertes et blanches.
L.batiments.forEach((b, i) => {
  if (b.repere !== 0 || b.hauteur - b.base < 2.5) return;
  const p = anneau(b.points), r = nettoyer(p, .25);
  if (!r || r.aire < 18) return;
  const y = 14.5;
  ouvrage('cathédrale de la Major · ' + i, p, b.base > 1 ? y + b.base - .3 : null, y + b.hauteur, { enduit: [.62, .55, .43], raye: 1, ...(p.length === 8 && r.aire > 40 ? { dome: 1 } : {}) }, .25);
});
// Fort Saint-Nicolas. La BD TOPO donne la citadelle d'Entrecasteaux et le bas fort Ganteaume, que le bâti
// du couloir contourne (dégagement de la route, réserve du monument). Altitudes : sol relevé + hauteur.
// La porte et la caserne y figurent aussi, en bâtiments ordinaires : « remplace » les retire du dessin natif.
const relever = (id, nom, plus = {}, sommet) => {
  const b = bdtopo.get('BATIMENT0000000' + id), ordinaire = livre.find(f => f.ref === Number(id));
  if (!b) throw Error('Monument absent de la BD TOPO ' + id);
  ouvrage(nom, ecarter(b.p.slice(0, -1)), null, sommet ?? b.sol + b.h, { enduit: ROSE, fruit: 1, ...(ordinaire && { remplace: ordinaire.ref }), ...plus });
};
function ecarter(p) {
  // Une muraille ne mord jamais sur la chaussée : sommets et milieux d'arête repoussés à 10,2 m de l'axe.
  const d = p.flatMap((a, i) => { const b = p[(i + 1) % p.length], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 4)); return Array.from({ length: n }, (_, k) => [a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n]); });
  let bouge = false;
  const q = d.map(a => {
    const r = axe(a[0], a[1], DEGAGEMENT);
    if (!r) return a;
    bouge = true;
    const k = DEGAGEMENT / Math.max(r.dist, .01);
    return [r.px + (a[0] - r.px) * k, r.pz + (a[1] - r.pz) * k];
  });
  return bouge ? q : p;
}
relever('040646395', 'fort d’Entrecasteaux · citadelle', {}, 50);
relever('040646335', 'fort d’Entrecasteaux · bastion ouest', {}, 44);
relever('273394304', 'fort d’Entrecasteaux · corps de garde', { tuiles: 1 });
relever('273394977', 'fort Ganteaume', {}, 13.4);
relever('273394978', 'fort Ganteaume · caserne', { tuiles: 1 }, 14.2);
relever('273395022', 'fort Ganteaume · porte', {}, 12.6);
// Escarpe du boulevard Charles-Livon. Le relief joué garde un bandeau plat de 26 m de part et d'autre de la
// route, puis saute de 8 à 18 m d'un coup : le mur se dresse au pied de ce saut, deux bastions devant lui,
// et rejoint vers Saint-Victor la courbe de niveau. Sa terrasse passe sous la colline dès qu'elle la dépasse.
const piste = (s, d) => { const q = B.circuit.point(c, s, d); return [q[0], q[2]]; };
{
  const front = [[873, -66], [873, -25.6], [858, -25.6], [858, -21.5], [843, -17], [828, -21.5], [828, -25.6], [768, -25.6],
    [768, -21.5], [753, -16.5], [738, -21.5], [738, -25.6], [731, -25.6], [731, -48.5]].map(q => piste(...q));
  const flanc = [[-790, 501], [-790, 510.4], [-808.6, 548], [-801, 572], [-801.4, 584], [-818.7, 596], [-820.3, 612], [-814, 618]];
  ouvrage('fort Saint-Nicolas · escarpe basse', [...front, ...flanc, [-948, 618]], null, 23.4, { enduit: ROSE, fruit: 1 }, .05);
  const b = batis[batis.length - 1];
  b.vide = b.p.flatMap((a, i) => { const q = b.p[(i + 1) % b.p.length]; return a[1] > 500 && Math.min(a[0], q[0]) < -940 ? [i] : []; });
  // Échauguettes aux saillants.
  for (const [s, d] of [[843, -18.2], [753, -17.7]]) {
    const [x, z] = piste(s, d), tour = Array.from({ length: 8 }, (_, k) => [x + 1.35 * Math.cos((k + .5) * Math.PI / 4), z + 1.35 * Math.sin((k + .5) * Math.PI / 4)]);
    ouvrage('fort Saint-Nicolas · échauguette ' + s, tour, 21.4, 27.2, { enduit: ROSE, dome: 1, culot: 2.2 }, .02);
  }
}
// Plus haut, les remparts de la citadelle suivent la courbe de niveau à mi-pente.
function escarpe(nom, boite, niveau, sommet, eps, plus = {}) {
  const [x0, x1, z0, z1] = boite, PAS = 4, nx = Math.round((x1 - x0) / PAS), nz = Math.round((z1 - z0) / PAS), v = [];
  for (let j = -1; j <= nz + 1; j++) { const l = []; for (let i = -1; i <= nx + 1; i++) l.push(i < 0 || j < 0 || i > nx || j > nz ? -99 : sol(x0 + i * PAS, z0 + j * PAS)); v.push(l); }
  // Carrés de marche, colline à gauche du sens de parcours ; chaînage par point d'arête.
  const suivant = new Map(), cle = p => p.map(t => Math.round(t * 1000)).join();
  const point = (a, b) => { const va = v[a[1]][a[0]], vb = v[b[1]][b[0]], t = va < -50 || vb < -50 ? (va < -50 ? .999 : .001) : (niveau - va) / (vb - va); return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; };
  for (let j = 0; j < v.length - 1; j++) for (let i = 0; i < v[0].length - 1; i++) {
    const coins = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]], haut = coins.map(([a, b]) => v[b][a] >= niveau), entrees = [], sorties = [];
    for (let k = 0; k < 4; k++) {
      const a = coins[k], b = coins[(k + 1) % 4];
      if (haut[k] && !haut[(k + 1) % 4]) sorties.push(point(a, b)); else if (!haut[k] && haut[(k + 1) % 4]) entrees.push(point(b, a));
    }
    sorties.forEach((s, k) => suivant.set(cle(s), [s, entrees[entrees.length === 2 ? 1 - k : k]]));
  }
  const reste = new Map([...suivant].map(([k, q]) => [k, q])), boucles = [];
  while (reste.size) {
    const [depart] = reste.keys(), boucle = [];
    for (let k = depart; reste.has(k);) { const [a, b] = reste.get(k); reste.delete(k); boucle.push([x0 + (a[0] - 1) * PAS, z0 + (a[1] - 1) * PAS]); k = cle(b); }
    boucles.push(boucle);
  }
  const grande = boucles.sort((a, b) => Math.abs(aireSignee(b)) - Math.abs(aireSignee(a)))[0];
  ouvrage(nom, grande, null, sommet, { enduit: ROSE, fruit: 1, ...plus }, eps);
  // La colline continue au-delà de la boîte : aucun mur sur ses bords.
  const b = batis[batis.length - 1], bord = ([x, z]) => [x - x0 < .5 && 1, x1 - x < .5 && 2, z - z0 < .5 && 3, z1 - z < .5 && 4].filter(Boolean);
  b.vide = b.p.flatMap((a, i) => bord(a).some(k => bord(b.p[(i + 1) % b.p.length]).includes(k)) ? [i] : []);
}
escarpe('fort Saint-Nicolas · escarpe haute', [-956, -776, 480, 616], 33.5, 40.6, 2.2);
// Palais du Pharo : corps et ailes relevés, pierre claire et combles d'ardoise.
{
  const p = bdtopo.get('BATIMENT0000000273394896');
  immeuble('palais du Pharo', p.p.slice(0, -1), p.h, 'pierre');
  Object.assign(batis[batis.length - 1], { monument: 'palais du Pharo', ardoise: 1 });
}
// MuCEM et villa Méditerranée, sur le môle J4.
{
  const y = 1.6;
  ouvrage('MuCEM', loin(2), null, y + 19, { enduit: [.17, .175, .18], resille: 1 });
  ouvrage('villa Méditerranée', loin(1), null, y + 5, { enduit: [.60, .60, .58] });
  ouvrage('villa Méditerranée · porte-à-faux', loin(0), y + 14, y + 19, { enduit: [.62, .62, .60] });
}

// ------------------------------------------------------------------ 4. ce que voit la piste
const C = 40, grille = new Map(), ecrans = [...batis, ...deja];
for (const b of ecrans) {
  const X = b.p.map(q => Math.floor(q[0] / C)), Z = b.p.map(q => Math.floor(q[1] / C));
  for (let x = Math.min(...X); x <= Math.max(...X); x++) for (let z = Math.min(...Z); z <= Math.max(...Z); z++) { const k = x * 65536 + z; let l = grille.get(k); if (!l) grille.set(k, l = []); l.push(b); }
}
const yeux = [];
for (let s = 0; s <= 1400; s += 20) { const i = Math.round(s / c.pas); yeux.push([c.x[i], c.y[i] + 3.5, c.z[i]]); }
function coupe(a, b, p, q) {
  const rx = b[0] - a[0], rz = b[1] - a[1], sx = q[0] - p[0], sz = q[1] - p[1], n = rx * sz - rz * sx;
  if (Math.abs(n) < 1e-9) return 2;
  const t = ((p[0] - a[0]) * sz - (p[1] - a[1]) * sx) / n, u = ((p[0] - a[0]) * rz - (p[1] - a[1]) * rx) / n;
  return t > 0 && t < 1 && u >= 0 && u <= 1 ? t : 2;
}
// Part visible d'un bâti, en pixels : la plus haute tranche qui dépasse de tout ce qui le précède.
for (const b of batis) {
  b.vue = 0;
  const points = b.p.flatMap((q, i) => { const r = b.p[(i + 1) % b.p.length]; return [q, [(q[0] + r[0]) / 2, (q[1] + r[1]) / 2]]; });
  for (const o of yeux) for (const q of points) {
    const D = Math.hypot(q[0] - o[0], q[1] - o[2]), n = Math.max(1, Math.ceil(D / 20));
    if (D > 1200 || (b.haut - o[1]) / D < -.02) continue;
    let pente = -1;
    const vus = new Set();
    for (let k = 0; k <= n; k++) {
      const x = o[0] + (q[0] - o[0]) * k / n, z = o[2] + (q[1] - o[2]) * k / n;
      if (k && k < n - 1) pente = Math.max(pente, (sol(x, z) - o[1]) / (D * k / n));
      for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const t of grille.get((Math.floor(x / C) + i) * 65536 + Math.floor(z / C) + j) || []) {
        if (t === b || vus.has(t)) continue;
        vus.add(t);
        for (let e = 0; e < t.p.length; e++) { const w = coupe([o[0], o[2]], q, t.p[e], t.p[(e + 1) % t.p.length]); if (w < .998) pente = Math.max(pente, (t.haut - o[1]) / (D * w)); }
      }
    }
    b.vue = Math.max(b.vue, ((b.haut - o[1]) / D - pente) / PIXEL);
  }
}
const gardes = batis.filter(b => b.vue >= 1);

// ------------------------------------------------------------------ 5. façades sur rue
// Arêtes tournées vers la piste sans bâtiment entre elles et l'eau ou la rue : commerces et portes d'entrée.
for (const b of gardes) {
  b.rue = [];
  const a0 = axe(b.cc[0] / 100, b.cc[1] / 100, 1100);
  b.s = Math.round(a0.s); b.d = Math.round(a0.d);
  if (b.genre === 'rempart') continue;
  b.p.forEach((a, i) => {
    const q = b.p[(i + 1) % b.p.length], l = Math.hypot(q[0] - a[0], q[1] - a[1]);
    if (l < 3.5) return;
    const n = [(q[1] - a[1]) / l, -(q[0] - a[0]) / l], m = [(a[0] + q[0]) / 2 + .6 * n[0], (a[1] + q[1]) / 2 + .6 * n[1]];
    const r = axe(m[0], m[1], 1100), v = [r.px - m[0], r.pz - m[1]];
    if ((n[0] * v[0] + n[1] * v[1]) / r.dist < .45) return;
    const fin = [m[0] + v[0] * Math.min(1, 60 / r.dist), m[1] + v[1] * Math.min(1, 60 / r.dist)];
    if (gardes.some(t => t !== b && Math.hypot(t.cc[0] / 100 - m[0], t.cc[1] / 100 - m[1]) < 160 && t.p.some((e, k) => coupe(m, fin, e, t.p[(k + 1) % t.p.length]) < 1))) return;
    b.rue.push(i);
  });
}
gardes.sort((a, b) => a.s - b.s || (a.ref < b.ref ? -1 : a.ref > b.ref ? 1 : 0));
const sha = k => createHash('sha256').update(octets[k]).digest('hex');
const cent = x => Math.round(100 * x);
const donnees = {
  provenance: {
    lot: 'natif-vieux-port-2026-12-18', generateur: 'tools/preparer-marseille-rive-nord.mjs',
    sources: Object.entries(SOURCES).map(([k, fichier]) => ({ fichier, sha256: sha(k) })),
    attributions: ['© les contributeurs d’OpenStreetMap, ODbL', 'BD TOPO® et RGE ALTI® IGN, Licence Ouverte 2.0'],
    comptes: { examines: batis.length, gardes: gardes.length, monuments: gardes.filter(b => b.monument).length, rectangles: gardes.filter(b => b.ref.startsWith('boite:')).length, hauteursEstimees: gardes.filter(b => b.estimee).length, rejets },
    format: 'cm : sommets en cm autour de (x, z) ; h, solCm, y0, y1 en cm ; s, d en m sur l’axe joué ; rue : arêtes vues de la piste ; genre : style de bati.cjs ; remplace : bâtiment du couloir que l’ouvrage remplace'
  },
  batiments: gardes.map((b, num) => ({
    num, ref: b.ref, x: b.cc[0], z: b.cc[1], cm: b.cm.flat(), h: cent(b.h), solCm: b.solCm, s: b.s, d: b.d, u: 'R',
    toit: b.genre === 'residence' || b.genre === 'hangar' || (b.genre === 'rempart' && !b.tuiles) || b.aire > 2600 ? 'p' : 't', rue: b.rue, genre: b.genre,
    ...(b.y1 === undefined ? {} : { y0: cent(b.y0), y1: cent(b.y1) }), ...(b.monument ? { monument: b.monument } : {}),
    ...Object.fromEntries(['enduit', 'coiffe', 'dome', 'culot', 'fruit', 'baies', 'raye', 'resille', 'ardoise', 'vide', 'remplace'].filter(k => b[k] !== undefined).map(k => [k, b[k]]))
  }))
};
const texte = JSON.stringify(donnees).replace('"batiments":[', '"batiments":[\n').replace(/\},\{"num"/g, '},\n{"num"').replace(/\]\}$/, '\n]}\n');
JSON.parse(texte);
if (process.argv.includes('--check')) {
  let actuel = '';
  try { actuel = readFileSync(RACINE + SORTIE, 'utf8'); } catch (_) { /* absent */ }
  if (actuel !== texte) { console.error(`${SORTIE} n'est pas à jour : relancer node tools/preparer-marseille-rive-nord.mjs`); process.exit(1); }
  console.log(`${SORTIE} à jour (${gardes.length} bâtis).`);
} else {
  writeFileSync(RACINE + SORTIE, texte);
  console.log(JSON.stringify(donnees.provenance.comptes), `${texte.length} octets`);
  for (const b of batis.filter(b => b.monument)) console.log(`${b.vue >= 1 ? 'vu  ' : 'non '} ${b.ref} : ${b.p.length} sommets, aire ${b.aire.toFixed(0)} m², y ${(b.y0 ?? 0).toFixed(1)} → ${b.haut.toFixed(1)}, ${b.vue.toFixed(0)} px`);
}
