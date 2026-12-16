// Le calcul de référence et le jeu utilisent la même plateforme, avec des sources complètes indépendantes.
// Le runtime et la dynamique viennent de la distribution verrouillée. L’adaptateur de chaque témoin est archivé.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { gunzipSync } from 'node:zlib';
const sha = v => createHash('sha256').update(v).digest('hex');
const archives = {
  p65: ['2c9540b','c1b1e4f69ae13288f51f04d064a49ccdc69aa739b3983233b53777d138bcedb7'],
  p64: ['ccb386f','40534e44526373780a45951bd740d069dca118d0303d4288957ccc53d1067dc4'],
  p62: ['3c9089f','6c749bf92f612402aa99513d84687111b1513b7b97e89153a645308384205bd3'],
  p61: ['f6b2d9a','20d95d3e2606fc9b214901bdd9c665dcfaed9aff5705547da3746c5dd4515768'],
  p60: ['76e6c7c','d8e99540c445fa40fe7a3c8ca4f2a590f3c1dbc1746a95a6b769307e452700be'],
  p16: ['c38a28c','6e3aaa184f6900f37b873a99acc7c59b9294e9e6878bac86267a2674d100c6fa'],
  p57: ['da06e73','5a09bc8d43ba94f337bf376cd16c8e1f6f2c60c5f557cbce5793e993d94c3525'],
  p59: ['503afe8','46ee6932213ab3cdda7238c261f0193459baeaeb57d25187cded38d912f8028e'],
  p58: ['c8e0d1d','e129c36341f5a5018c9169715296064fdc3f68adb37d487aa5be411be9723749']
};
export function rejouerPhysiqueDeReference(physique) {
  const [commit, empreinte] = archives[physique];
  const contenu = gunzipSync(readFileSync(new URL('../fixtures/replay-physx-'+commit+'.json.gz', import.meta.url)));
  assert.equal(sha(contenu), empreinte);
  const reference = JSON.parse(contenu);
  const dossier = mkdtempSync(path.join(tmpdir(), 'bitume-replay-'));
  try {
    for (const [nom,source] of Object.entries(reference.sources)) {
      const cible = path.join(dossier,nom);
      mkdirSync(path.dirname(cible),{recursive:true}); writeFileSync(cible,source);
    }
    for (const [nom,empreinte] of Object.entries(reference.communs)) {
      const source = nom === 'src/ferro/physx.js'
        ? gunzipSync(readFileSync(new URL('../fixtures/physx-adaptateur-b273c4dd.js.gz', import.meta.url)))
        : readFileSync(new URL('../../'+nom, import.meta.url));
      assert.equal(sha(source),empreinte,nom+' diffère du canon du témoin '+reference.commit);
      const cible = path.join(dossier,nom);
      mkdirSync(path.dirname(cible),{recursive:true}); writeFileSync(cible,source);
    }
    const environnement = {...process.env};
    delete environnement.BITUME_PHYSX_ADAPTER;
    const sortie = execFileSync(process.execPath,['verifications/determinisme-simulation.test.mjs','--physx-worker'],
      {cwd:dossier,env:environnement,encoding:'utf8',maxBuffer:16*1024*1024});
    const debut = '@@BITUME_DETERMINISME_PHYSX@@';
    const ligne = sortie.split('\n').find(l => l.startsWith(debut));
    assert.ok(ligne,'le témoin du commit '+reference.commit+' a terminé son replay');
    return JSON.parse(ligne.slice(debut.length));
  } finally { rmSync(dossier,{recursive:true,force:true}); }
}
