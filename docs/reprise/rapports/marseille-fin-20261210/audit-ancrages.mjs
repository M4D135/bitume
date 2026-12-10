#!/usr/bin/env node
/* BITUME — lot marseille-fin (10 décembre 2026) : audit d'ancrage des repères du lot V1.
   Critère : pas de flottaison — le bas de chaque assise doit rester sous le terrain joué
   au-dessous de toute son empreinte. Mesure : enfouissement minimal = min(sol sur
   l'empreinte, 9 sondes : 4 coins + 4 milieux d'arête + centre) − bas de l'objet ;
   négatif = arête flottante (écart au-dessus du sol).
   Convention du dépôt pour les bâtiments (batimentDonne) : min des coins − 2,6 m ;
   pilotisélards : 0,6 m à leur propre pied. Ombrière : le plafond est surélevé de 6 m
   par conception (cote réelle relevée) — seuls les huit pilotis sont audités.
   Chaque assise est identifiée par ses dimensions exactes (aucune heuristique).
   Aucune mesure de performance ; déterminisme (mulberry32 à graine, zéro Math.random). */
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ici = path.dirname(fileURLToPath(import.meta.url));
const racine = path.resolve(ici, '../../../..');
const require = createRequire(import.meta.url);
for (const f of ['circuit', 'marseille', 'marseille-decor', 'carene', 'botanique', 'ecologie',
  'saisons', 'vegetation', 'bords', 'decor', 'lieux', 'batiments', 'destinations']) {
  require(path.join(racine, 'src', f + '.js'));
}
const B = globalThis.BITUME;
const c = B.marseille.creer(313);
const decor = B.decor.construire(c, { qualite: 'high', vegetation: false, saison: 'ete', organique: true, solsProceduraux: true });
const objets = (decor.lots || []).flatMap(l => l.objets || []);
const sol = decor.sol;

// [nom, x repère, z repère, forme, dimensions s attendues (± tolérance), yaw de l'assise]
const REPRES = [
  ['hôtel de ville (corps 56 × 20 × 22)', -276, -90, 'box', [56, 20, 22], 0],
  ['clocher des Accoules (8,5 × 18 × 8,5)', -387, -162, 'box', [8.5, 18, 8.5], 0],
  ['Notre-Dame-des-Accoules (nef 20 × 11 × 13)', -357, -183, 'box', [20, 11, 13], 0],
  ['palais du Pharo (corps central 44 × 16 × 18)', -1222, 226, 'box', [44, 16, 18], 0],
  ['MuCEM (corps 72 × 18 × 72)', -1004, -59, 'box', [72, 18, 72], 0],
  ['fort Saint-Nicolas (losange 46 × 12 × 46)', -898, 567, 'box', [46, 12, 46], Math.PI * 0.25],
  ['fort Saint-Jean (corps 48 × 10 × 38)', -856, 167, 'box', [48, 10, 38], 0.3],
  ['Stade Vélodrome (place 250 × 0,7 × 190)', 450, 3520, 'cylinder', [250, 0.7, 190], 0],
  ['Cinq-Avenues (place 34 × 0,5 × 34)', 804, 297, 'box', [34, 0.5, 34], 0],
  ['NDG (bastion 58 × 22 × 36)', -193, 1347, 'box', [58, 22, 36], -0.42],
  // Joliette (rangée V1) : barres posées sol − 3 m — vérifiées une à une
  // (tuple JOLIETTE = [x, z, largeur, hauteur, profondeur] ; s = [jw, jh + 3, jp]).
  ['Joliette barre 1 (30 × 45 × 18)', -420, -480, 'box', [30, 45, 18], 0],
  ['Joliette barre 2 (36 × 37 × 16)', -300, -520, 'box', [36, 37, 16], 0],
  ['Joliette barre 3 (28 × 41 × 15)', -160, -460, 'box', [28, 41, 15], 0],
  ['Joliette barre 4 (32 × 51 × 17)', -20, -540, 'box', [32, 51, 17], 0],
  ['Joliette barre 5 (26 × 33 × 14)', 90, -470, 'box', [26, 33, 14], 0],
  ['Joliette barre 6 (24 × 29 × 13)', -350, -420, 'box', [24, 29, 13], 0],
  // Quartier du Vélodrome (8 immeubles V1, même pose sol − 3 m) : vérifiés une à une.
  ['Vélodrome quartier 1 (30 × 21 × 22)', 240, 3350, 'box', [30, 21, 22], 0],
  ['Vélodrome quartier 2 (26 × 19 × 20)', 330, 3690, 'box', [26, 19, 20], 0],
  ['Vélodrome quartier 3 (34 × 23 × 24)', 560, 3660, 'box', [34, 23, 24], 0],
  ['Vélodrome quartier 4 (24 × 17 × 18)', 640, 3480, 'box', [24, 17, 18], 0],
  ['Vélodrome quartier 5 (28 × 20 × 21)', 520, 3330, 'box', [28, 20, 21], 0],
  ['Vélodrome quartier 6 (22 × 16 × 16)', 380, 3300, 'box', [22, 16, 16], 0],
  ['Vélodrome quartier 7 (30 × 21 × 22)', 660, 3600, 'box', [30, 21, 22], 0],
  ['Vélodrome quartier 8 (26 × 18 × 19)', 300, 3760, 'box', [26, 18, 19], 0],
];

// Esplanade du rond-point du David : position calculée comme le lot V1 (s = arrivee + 56, d = +20,5).
{
  const idx = Math.max(0, Math.min(c.n - 1, Math.round(Math.min(c.longueur - 40, c.arrivee + 56) / c.pas)));
  const dx = c.x[idx] + (-Math.sin(c.cap[idx])) * 20.5, dz = c.z[idx] + Math.cos(c.cap[idx]) * 20.5;
  REPRES.push(['rond-point du David (esplanade 16,5 × 1,8 × 16,5)', dx, dz, 'cylinder', [16.5, 1.8, 16.5], 0]);
}

function bas(o) { return o.p[1] - (o.s ? o.s[1] * 0.5 : 0); }
function minSolEmpreinte(x, z, s, yaw) {
  const dL = s[0] * 0.5, dP = s[2] * 0.5;
  const cos = Math.cos(yaw || 0), sin = Math.sin(yaw || 0);
  let m = Infinity;
  for (const [lx, lz] of [[-dL, -dP], [-dL, dP], [dL, -dP], [dL, dP], [-dL, 0], [dL, 0], [0, -dP], [0, dP], [0, 0]]) {
    const wx = x + cos * lx - sin * lz, wz = z + sin * lx + cos * lz;
    m = Math.min(m, sol(wx, wz));
  }
  return m;
}

let flottants = 0;
const lignes = [];
for (const [nom, x, z, forme, s, yaw] of REPRES) {
  const corps = objets.find(o => o.p && o.shape === forme && o.s
    && Math.abs(o.s[0] - s[0]) < 0.6 && Math.abs(o.s[1] - s[1]) < 0.6 && Math.abs(o.s[2] - s[2]) < 0.6
    && Math.hypot(o.p[0] - x, o.p[2] - z) <= Math.max(s[0], s[2]) * 0.5 + 2);
  if (!corps) { lignes.push([nom, 'OBJET INTROUVABLE', '-', '-', '-']); flottants++; continue; }
  const g = minSolEmpreinte(corps.p[0], corps.p[2], corps.s, yaw);
  const enf = g - bas(corps);
  // Le fort Saint-Nicolas est mesuré mais HORS PÉRIMÈTRE de correctif : le mandat du
  // lot marseille-fin (et celui du lot moteur marseille-grise) interdit de le toucher.
  const horsPerimetre = nom.startsWith('fort Saint-Nicolas');
  const etat = enf < -0.005 ? (horsPerimetre ? 'FLOTTANT (hors périmètre, mesuré)' : 'FLOTTANT') : 'ancré';
  if (enf < -0.005 && !horsPerimetre) flottants++;
  lignes.push([nom, 'sol min ' + g.toFixed(2), 'bas ' + bas(corps).toFixed(2),
    'enfouissement ' + enf.toFixed(2) + ' m', etat]);
}

// Ombrière : plafond surélevé d'office (cote réelle 6 m), huit pilotis audités à leur pied.
{
  const ox = 60, oz = 173;
  const pilotis = objets.filter(o => o.p && o.shape === 'cylinder' && o.s && Math.abs(o.s[0] - 0.3) < 0.05
    && Math.hypot(o.p[0] - ox, o.p[2] - oz) <= 20);
  let pire = 0, nb = 0;
  for (const p of pilotis) {
    const enf = sol(p.p[0], p.p[2]) - bas(p);
    if (enf < -0.005) { nb++; pire = Math.max(pire, -enf); }
  }
  lignes.push(["ombrière (8 pilotis ; plafond à 6 m d'office)", 'pilotis : ' + pilotis.length,
    'pieds flottants : ' + nb, 'pire écart ' + pire.toFixed(2) + ' m', nb ? 'FLOTTANT' : 'ancré']);
  if (nb) flottants++;
}

for (const l of lignes) console.log(l.join(' | '));
console.log('\nrepères à l écart : ' + flottants + ' / ' + lignes.length);
process.exitCode = flottants ? 1 : 0;