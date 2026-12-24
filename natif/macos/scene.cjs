/* BITUME natif. Archive compressée personnages.btd : géométrie de chaque nom
   de B.sceneMetal.FORMES dans l'ordre, même format de sommets (20 octets) et
   même compression deflate brute que formes.btd (decor.cjs).
   En-tête : uint32 'BPER', 1, F, sommets, indices, puis F×(premier indice, nombre),
   puis sommets de 20 octets, puis indices uint32.

   node natif/macos/scene.cjs <dossier Resources> */
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const zlib = require('node:zlib');
const assert = require('node:assert/strict');

function encoderNormale(x, y, z) {
  const n = 511 / (Math.hypot(x, y, z) || 1);
  return ((Math.round(x * n) & 1023) | ((Math.round(y * n) & 1023) << 10) | ((Math.round(z * n) & 1023) << 20)) >>> 0;
}
function ecrire(dossier, formes, R) {
  assert(Array.isArray(formes) && formes.length > 0, 'Liste B.sceneMetal.FORMES absente');
  const lots = Buffer.alloc(formes.length * 8);
  const blocsSommets = [], blocsIndices = [];
  let totalSommets = 0, totalIndices = 0;
  for (let f = 0; f < formes.length; f++) {
    const nom = formes[f];
    const plage = R.ranges[nom];
    assert(plage && plage.count > 0 && plage.count % 3 === 0, 'Forme absente ou incomplète ' + nom);
    const ref = new Map(), uniques = [], indices = [];
    for (let i = plage.offset / 4; i < plage.offset / 4 + plage.count; i++) {
      const k = R.indices[i];
      const cle = Buffer.from(R.vertices.buffer, R.vertices.byteOffset + k * 24, 24).toString('latin1');
      let id = ref.get(cle);
      if (id === undefined) {
        id = uniques.length;
        ref.set(cle, id);
        uniques.push(R.vertices.subarray(k * 6, k * 6 + 6));
      }
      indices.push(id);
    }
    const s = Buffer.alloc(uniques.length * 20), ii = Buffer.alloc(indices.length * 4);
    for (let i = 0; i < uniques.length; i++) {
      const v = uniques[i], j = i * 20;
      for (let a = 0; a < 3; a++) {
        assert(Number.isFinite(Math.fround(v[a])));
        s.writeFloatLE(v[a], j + a * 4);
      }
      s.writeUInt32LE(encoderNormale(v[3], v[4], v[5]), j + 12);
      s.writeUInt32LE(0, j + 16);
    }
    for (let i = 0; i < indices.length; i++) {
      assert(indices[i] >= 0 && indices[i] < uniques.length);
      ii.writeUInt32LE(totalSommets + indices[i], i * 4);
    }
    lots.writeUInt32LE(totalIndices, f * 8);
    lots.writeUInt32LE(indices.length, f * 8 + 4);
    blocsSommets.push(s);
    blocsIndices.push(ii);
    totalSommets += uniques.length;
    totalIndices += indices.length;
  }
  const enTete = Buffer.alloc(20);
  enTete.writeUInt32LE(0x42504552, 0); // 'BPER'
  enTete.writeUInt32LE(1, 4);
  enTete.writeUInt32LE(formes.length, 8);
  enTete.writeUInt32LE(totalSommets, 12);
  enTete.writeUInt32LE(totalIndices, 16);
  const brut = Buffer.concat([enTete, lots, ...blocsSommets, ...blocsIndices]);
  const donnees = zlib.deflateRawSync(brut, { level: 6 });
  fs.mkdirSync(dossier, { recursive: true });
  fs.writeFileSync(path.join(dossier, 'personnages.btd'), donnees);
  console.log(JSON.stringify({ id: 'personnages', formes: formes.length, sommets: totalSommets,
    triangles: totalIndices / 3, octets: donnees.length }));
  return { formes: formes.length, sommets: totalSommets, indices: totalIndices, octets: donnees.length };
}
function chargerContexte() {
  const ctx = vm.createContext({ console, atob, btoa, performance, TextDecoder, TextEncoder });
  ctx.window = ctx;
  const racine = path.resolve(__dirname, '../../src');
  const lire = nom => fs.readFileSync(path.join(racine, nom + '.js'), 'utf8');
  for (const nom of [
    'moteur/renderer', 'world/ferro-human', 'pilote-anatomie', 'carene',
    'ferro/vehicle-dynamics', 'pneus', 'chaussee', 'conduite',
    'cockpit-matieres', 'main', 'voiture',
    'mouvements-stand-data', 'mouvements-stand', 'equipe-stands'
  ]) vm.runInContext(lire(nom), ctx, { filename: nom });
  vm.runInContext(fs.readFileSync(path.join(__dirname, 'physique/scene.js'), 'utf8'), ctx, { filename: 'physique/scene.js' });
  return ctx;
}
const CLES_CASQUE = ['pilote-casque', 'pilote-visiere', 'pilote-bande', 'pilote-joint', 'pilote-attaches'];
function descripteursCasque() {
  const ctx = chargerContexte();
  const F = ctx.BITUME.voiture.FORMES;
  const out = {};
  for (const cle of CLES_CASQUE) {
    const f = F[cle];
    assert(f && f.nom && Array.isArray(f.centre) && Array.isArray(f.taille), 'Forme casque absente ' + cle);
    out[cle] = { nom: f.nom, centre: f.centre.slice(), taille: f.taille.slice() };
  }
  return out;
}
module.exports = {
  descripteursCasque,
  ecrire(dossier) {
    const ctx = chargerContexte();
    return ecrire(dossier, ctx.BITUME.sceneMetal.FORMES, ctx.FRender.shared.geometry(false));
  }
};
if (require.main === module) {
  const dossier = process.argv[2];
  assert(dossier, 'node natif/macos/scene.cjs <dossier Resources>');
  module.exports.ecrire(path.resolve(dossier));
}
