// Vérification du lot marseille-fin (10 décembre 2026) : les assises des repères du
// lot V1 sont ancrées sur le terrain joué — pas de flottaison. Convention mesurée :
// enfouissement = min(sol sous l'empreinte, 9 sondes) − bas de l'objet, ≥ 0 partout.
// Bâtiments : min des coins − 2,6 m (convention batimentDonne) ; rangée Joliette :
// −3 m ; pilotis de l'ombrière : −0,6 m à leur propre pied ; place des Cinq-Avenues :
// −0,5 m. Le fort Saint-Nicolas est HORS PÉRIMÈTRE (lot moteur marseille-grise,
// matière 23) : son état est tenu par marseille-bande-grise.test.mjs, pas ici.
// Aucun solide PhysX ajouté (p64 scellée) ; déterminisme mulberry32 à graine.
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
const objets = (decor.lots || []).flatMap(l => l.objets || []);
const sol = decor.sol;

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
function assise(nom, x, z, forme, s, yaw, minEnf) {
  const o = objets.find(q => q.p && q.shape === forme && q.s
    && Math.abs(q.s[0] - s[0]) < 0.6 && Math.abs(q.s[1] - s[1]) < 0.6 && Math.abs(q.s[2] - s[2]) < 0.6
    && Math.hypot(q.p[0] - x, q.p[2] - z) <= Math.max(s[0], s[2]) * 0.5 + 2);
  assert.ok(o, nom + ' : assise introuvable');
  const enf = minSolEmpreinte(o.p[0], o.p[2], o.s, yaw) - bas(o);
  assert.ok(enf >= minEnf, nom + ' : enfouissement ' + enf.toFixed(2) + ' m < ' + minEnf + ' m (flottaison)');
  return enf;
}

// 1. Les quatre monuments de la rive nord et du Pharo : enfouis 2,6 m sous le minimum
//    du sol de leur empreinte (avant le lot : −4,05 / −0,37 / −0,54 / −0,49 m).
const e1 = assise('hôtel de ville', -276, -90, 'box', [56, 20, 22], 0, 2.5);
const e2 = assise('clocher des Accoules', -387, -162, 'box', [8.5, 18, 8.5], 0, 2.5);
const e3 = assise('Notre-Dame-des-Accoules', -357, -183, 'box', [20, 11, 13], 0, 2.5);
const e4 = assise('palais du Pharo', -1222, 226, 'box', [44, 16, 18], 0, 2.5);

// 2. La rangée Joliette (6 barres) : enfouies 3 m au minimum de leur empreinte
//    (avant : la barre 4 flottait de 0,50 m sur la pente de la butte des Carmes).
const JOLIETTE = [[-420, -480, 30, 45, 18], [-300, -520, 36, 37, 16], [-160, -460, 28, 41, 15],
  [-20, -540, 32, 51, 17], [90, -470, 26, 33, 14], [-350, -420, 24, 29, 13]];
let e5 = Infinity;
for (const [jx, jz, jw, jh, jp] of JOLIETTE) {
  e5 = Math.min(e5, assise('Joliette (' + jx + ' ; ' + jz + ')', jx, jz, 'box', [jw, jh, jp], 0, 2.9));
}

// 3. L'ombrière : les huit pilotis descendent à leur propre pied, enfouis 0,6 m
//    (avant : trois pilotis d'ouest flottants, jusqu'à 2,97 m au-dessus du sol) ;
//    le plafond reste à 6 m du sol du quai — cote réelle conservée.
{
  const ox = 60, oz = 173;
  const pilotis = objets.filter(o => o.p && o.shape === 'cylinder' && o.s && Math.abs(o.s[0] - 0.3) < 0.05
    && Math.hypot(o.p[0] - ox, o.p[2] - oz) <= 20);
  assert.equal(pilotis.length, 8, 'huit pilotis sous l\'ombrière');
  const plafond = objets.find(o => o.p && o.shape === 'bevel' && o.s && Math.abs(o.s[0] - 48) < 0.6
    && Math.abs(o.s[2] - 22) < 0.6 && Math.hypot(o.p[0] - ox, o.p[2] - oz) <= 20);
  assert.ok(plafond, 'plafond de l\'ombrière présent');
  const oy = sol(ox, oz);
  assert.ok(Math.abs(plafond.p[1] - (oy + 6.0)) < 0.05, 'plafond à 6 m du sol du quai (cote réelle)');
  for (const p of pilotis) {
    const enf = sol(p.p[0], p.p[2]) - bas(p);
    assert.ok(enf >= 0.55, 'pilotis (' + p.p[0].toFixed(1) + ' ; ' + p.p[2].toFixed(1) + ') : pied enfoui ' + enf.toFixed(2) + ' m');
    assert.ok(Math.abs((p.p[1] + p.s[1] * 0.5) - (oy + 6.0)) < 0.05, 'pilotis soutenant le plafond à 6 m');
  }
}

// 4. La place des Cinq-Avenues : bord enterré 0,4 m (avant : 0,10 m au-dessus du terrain).
const e6 = assise('place des Cinq-Avenues', 804, 297, 'box', [34, 1.0, 34], 0, 0.3);

// 5. Les repères déjà ancrés du lot V1 ne régressent pas : MuCEM et fort Saint-Jean
//    affleurants sur leurs terrains dédiés plats, NDG profondément ancré, esplanade
//    du David enfouie (mesures du rapport marseille-fin ; Vélodrome retiré au lot marseille-relief).
const e7 = assise('MuCEM', -1004, -59, 'box', [72, 18, 72], 0, -0.05);
// Fort Saint-Jean sur son rocher mesuré (lot marseille-relief : -940 ; 70 au lieu de la pointe du môle).
const e8 = assise('fort Saint-Jean', -940, 70, 'box', [48, 10, 38], 0.3, -0.05);
const e9 = assise('NDG (bastion)', -193, 1347, 'box', [58, 22, 36], -0.42, 5);
{
  const idx = Math.max(0, Math.min(c.n - 1, Math.round(Math.min(c.longueur - 40, c.arrivee + 56) / c.pas)));
  const dx = c.x[idx] + (-Math.sin(c.cap[idx])) * 20.5, dz = c.z[idx] + Math.cos(c.cap[idx]) * 20.5;
  assise('esplanade du David', dx, dz, 'cylinder', [16.5, 1.8, 16.5], 0, 0.5);
}

// 6. Déterminisme : une seconde construction donne les mêmes assises.
const decor2 = B.decor.construire(c, { qualite: 'high', vegetation: false, saison: 'ete', organique: true, solsProceduraux: true });
const objets2 = (decor2.lots || []).flatMap(l => l.objets || []);
const hotelY = liste => {
  const q = liste.find(o => o.p && o.shape === 'box' && o.s && Math.abs(o.s[0] - 56) < 0.6
    && Math.abs(o.s[2] - 22) < 0.6 && Math.hypot(o.p[0] + 276, o.p[2] + 90) <= 30);
  assert.ok(q, 'hôtel de ville présent');
  return q.p[1];
};
assert.equal(hotelY(objets2), hotelY(objets), 'même assise d\'une construction à l\'autre (mulberry32 à graine)');

console.log(`marseille-ancrages : assises ancrées (hôtel de ville ${e1.toFixed(2)} m, clocher ${e2.toFixed(2)} m, NDAAccoules ${e3.toFixed(2)} m, Pharo ${e4.toFixed(2)} m, Joliette ≥ ${e5.toFixed(2)} m, Cinq-Avenues ${e6.toFixed(2)} m, MuCEM ${e7.toFixed(2)} m, fort Saint-Jean ${e8.toFixed(2)} m, NDG ${e9.toFixed(2)} m) ; ombrière : 8 pilotis enfouis 0,6 m ; fort Saint-Nicolas hors périmètre (lot moteur)`);