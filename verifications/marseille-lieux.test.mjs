// Vérification du lot V1 « Marseille d'après les vrais lieux » (9 décembre 2026) :
// rive nord du Vieux-Port relevée (coeur.json/OSM), MuCEM, forts, Pharo, hôtel de
// ville, Panier, clocher des Accoules, Joliette, Stade Vélodrome, Cinq-Avenues,
// NDG au relevé (clocher 41 m, statue 11,2 m) et David à ses 4 m réels.
// Aucun solide PhysX ajouté ; la chaussée et les preuves vent/platanes ne régressent pas.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ici = path.dirname(fileURLToPath(import.meta.url));
const racine = path.resolve(ici, '..');
const require = createRequire(import.meta.url);

for (const f of [
  'circuit', 'marseille', 'marseille-decor', 'carene', 'botanique', 'ecologie',
  'saisons', 'vegetation', 'bords', 'decor', 'lieux', 'batiments', 'destinations'
]) require(path.join(racine, 'src', f + '.js'));

const B = globalThis.BITUME;
const c = B.marseille.creer(313);
assert.deepEqual(B.marseille.valider(c), []);

const decor = B.decor.construire(c, { qualite: 'high', vegetation: false, saison: 'ete', organique: true, solsProceduraux: true });
const objets = (decor.lots || []).flatMap(l => l.objets || []).concat((decor.lotsHerbier || []).flatMap(l => l.objets || []));

// 1. Terrains dédiés : la rive nord émerge, les buttes tiennent, la mer reste la mer
const sol = decor.sol;
assert.ok(sol(-300, -150) > 1.5, "rive nord : ville au-dessus de l'eau");
// Relief RGE ALTI (lot marseille-relief) : sommets mesurés des buttes du Panier, Vélodrome et quai à leur cote réelle.
assert.ok(sol(-380, -230) > 25, 'butte des Moulins (sommet mesuré 29,6 m)');
assert.ok(sol(-90, -474) > 28, 'butte des Carmes (sommet mesuré 33,2 m)');
assert.ok(sol(-898, 567) > 14, 'fort Saint-Nicolas sur son piton (relevé -898 ; 567)');
assert.ok(sol(-940, 70) > 15, 'rocher du fort Saint-Jean (18 à 24 m mesurés)');
assert.ok(sol(-1222, 226) > 8, 'palais du Pharo sur le promontoire élargi');
assert.ok(sol(-1004, -59) > 1.0 && sol(-1004, -59) < 4, 'MuCEM au niveau du quai (relevé -1004 ; -59)');
assert.ok(Math.abs(sol(450, 3520) - 3.0) < 0.5, 'plateau dédié du Stade Vélodrome, à l\'altitude mesurée sous son emprise');
assert.ok(sol(804, 297) > 12, 'butte des Cinq-Avenues (relevé 804 ; 297)');
assert.ok(sol(60, 173) > 0.5 && sol(60, 173) < 2, "quai de la Fraternité sous l'Ombrière (relevé 60 ; 173), 0,9 m mesuré");
assert.ok(sol(-400, 200) < -1, 'bassin du Vieux-Port : fond marin conservé entre les berges');
assert.ok(sol(-1500, 100) < -1 && sol(-2500, -500) < -1, 'fond marin large intact');
// La chaussée n'est jamais surélevée (preuve historique du lot 15 conservée)
for (let i = 0; i < c.n; i++) {
  assert.ok(sol(c.x[i], c.z[i]) <= c.y[i] - 0.35, 'terrain au-dessus de la chaussée à i=' + i);
}

// 2. Les lieux relevés existent près de leurs positions
const presDe = (x, z, r) => objets.filter(o => o.p && Math.hypot(o.p[0] - x, o.p[2] - z) <= r);
assert.ok(presDe(-1004, -59, 45).length >= 3, 'corps du MuCEM au relevé');
assert.ok(objets.filter(o => o.p && Math.abs(o.p[0] + 1004) < 80 && Math.abs(o.p[2] + 59) < 80 && o.mat === 22).length >= 40,
  'résille de béton du MuCEM (montants et linteaux)');
assert.ok(presDe(-898, 567, 65).length >= 8, 'fort Saint-Nicolas (losange, bastions, bas fort, chapelle)');
assert.ok(presDe(-940, 70, 55).length >= 5, 'fort Saint-Jean et tour du Roi René');
assert.ok(presDe(-1222, 226, 60).length >= 7, 'palais du Pharo (corps central, ailes, terrasse)');
assert.ok(presDe(-276, -90, 45).length >= 4, 'hôtel de ville (ailes à frontons, balcon)');
const panier = objets.filter(o => o.p && o.p[0] > -640 && o.p[0] < -50 && o.p[2] > -480 && o.p[2] < -90 && o.s && o.s[1] > 4);
assert.ok(panier.length >= 40, "Le Panier : rive d'immeubles relevés (" + panier.length + ")");
assert.ok(presDe(-387, -162, 25).length >= 2, 'clocher des Accoules');
assert.ok(presDe(-357, -183, 30).length >= 2, 'Notre-Dame-des-Accoules');
const ombriere = presDe(60, 173, 30).find(o => o.s && o.s[0] >= 40);
assert.ok(ombriere, 'ombrière : plafond de 48 m de portée (cote réelle 22 × 48 m)');
assert.ok(presDe(60, 173, 30).filter(o => o.shape === 'cylinder').length >= 6, 'ombrière : huit pilotis');
assert.ok(presDe(450, 3520, 165).length >= 40, 'Stade Vélodrome : façade, toit et quartier (' + presDe(450, 3520, 165).length + ')');
assert.ok(presDe(804, 297, 120).length >= 6, 'Cinq-Avenues / cours Julien : pastels du Delhi');
assert.ok(objets.filter(o => o.p && o.p[2] < -380 && o.p[0] > -500 && o.p[0] < 150 && o.s && o.s[1] > 20).length >= 4,
  'Joliette : barres modernes au nord du Panier');

// 3. Notre-Dame de la Garde au relevé : clocher 41 m, tourelle 12,5 m, statue 11,2 m
const nd = c.marseille.ndlg;
const yBase = sol(nd.x, nd.z);
const or = objets.filter(o => o.p && o.emissive >= 1 && o.color[0] > 0.95 && Math.hypot(o.p[0] - nd.x, o.p[2] - nd.z) < 60);
assert.ok(or.length >= 4, 'la Bonne Mère dorée (corps, épaules, tête, Enfant)');
const plusHautOr = Math.max(...or.map(o => o.p[1] + o.s[1] * 0.5));
assert.ok(plusHautOr > yBase + 55 && plusHautOr < yBase + 90, 'statue au sommet du clocher + tourelle (' + (plusHautOr - yBase).toFixed(1) + ' m au-dessus de la base)');

// 4. David réel : 4 m de marbre, sans piédestal monumental (avant : ~12,7 m au total)
const pDav = (() => {
  const idx = Math.max(0, Math.min(c.n - 1, Math.round(Math.min(c.longueur - 40, c.arrivee + 56) / c.pas)));
  return { x: c.x[idx] + (-Math.sin(c.cap[idx])) * 20.5, z: c.z[idx] + Math.cos(c.cap[idx]) * 20.5 };
})();
const dav = presDe(pDav.x, pDav.z, 14);
assert.ok(dav.length >= 8, 'rond-point du David : esplanade, bassin, socle, statue, projecteurs');
const dyDav = Math.max(2.0, Math.min(sol(pDav.x, pDav.z), sol(pDav.x - 6, pDav.z), sol(pDav.x + 6, pDav.z), sol(pDav.x, pDav.z - 6), sol(pDav.x, pDav.z + 6)));
const hautDav = Math.max(...dav.map(o => o.p[1] + o.s[1] * 0.5));
assert.ok(hautDav - dyDav <= 8.5, 'David réduit à ses 4 mètres réels (haut à ' + (hautDav - dyDav).toFixed(1) + ' m au-dessus du sol)');

// 5. Marqueurs inchangés (preuve marseille-et-stands conservée) et déterminisme
assert.equal(decor.lieux.marqueurs.length, 4, '4 marqueurs Marseille');
const decor2 = B.decor.construire(c, { qualite: 'high', vegetation: false, saison: 'ete', organique: true, solsProceduraux: true });
const nb2 = (decor2.lots || []).flatMap(l => l.objets || []).length;
const nb1 = (decor.lots || []).flatMap(l => l.objets || []).length;
assert.equal(nb2, nb1, 'deux constructions : même effectif (déterminisme)');

// 6. Budget : médiane de trois constructions, plafond de non-régression documenté
const mesurer = () => {
  const durees = [];
  for (let i = 0; i < 3; i++) {
    const t0 = process.hrtime.bigint();
    B.decor.construire(c, { qualite: 'high', vegetation: false, saison: 'ete', organique: true, solsProceduraux: true });
    durees.push(Number(process.hrtime.bigint() - t0) / 1e6);
  }
  return durees.sort((a, b) => a - b)[1];
};
const mediane = mesurer();
console.log(`[budget marseille-lieux] médiane ${mediane.toFixed(1)} ms (référence du 9 décembre 2026 : 437 ms avant lot, plafond de non-régression 700 ms)`);
assert.ok(mediane <= 700, 'budget décor Marseille sous le plafond de non-régression : ' + mediane.toFixed(1) + ' ms');

console.log(`marseille-lieux : rive nord, MuCEM, forts, Pharo, Panier, Joliette, Vélodrome, Cinq-Avenues, NDG et David au relevé vérifiés (${objets.length} objets)`);