// Sources exactes du témoin : le replay est indépendant de l'arbre de travail.
// Usage : node tools/qualification/archiver-physx.mjs p60 <commit-sources>
// La création exclusive interdit de remplacer une archive déjà qualifiée.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {writeFileSync} from 'node:fs';
import {gzipSync} from 'node:zlib';
import {fileURLToPath} from 'node:url';
const racine=fileURLToPath(new URL('../../',import.meta.url));
const [physique,revision]=process.argv.slice(2);
assert.match(physique||'',/^p\d+$/,'génération physique obligatoire');
assert.match(revision||'',/^[a-f0-9]{7,40}$/,'commit Git obligatoire');
const git=(...args)=>execFileSync('git',args,{cwd:racine,maxBuffer:32*1024*1024});
const commit=git('rev-parse',revision+'^{commit}').toString().trim();
const lire=nom=>git('show',commit+':'+nom);
const jeu=['baikal','batiments','bords','botanique','carene','chaussee','chronometrage','circuit','conduite',
  'contacts','course','couverts','decor','degats','ecologie','equipe-stands','jeu','lagon','lieux',
  'marseille-decor','meteo','mouvements-stand-data','mouvements-stand','obstacles','ovale-forges-decor',
  'physique','pneus','route-des-cimes-decor','route-des-cimes','saisons','solides-physx',
  'strategie-stands','usure-pneus','vegetation','virages'];
if(git('ls-tree','--name-only',commit,'src/world/ferro-botany.js').length)jeu.push('world/ferro-botany');
if(['p61','p62','p63','p64','p65'].includes(physique)) jeu.push('feu-moteur');
const banc=['determinisme-simulation.test.mjs','fixtures/circuits-historiques-cimes.json',
  'helpers/catalogue-historique.mjs','helpers/determinisme-physx.mjs','helpers/physx-runtime.mjs',
  'helpers/reference-physx.mjs','helpers/replay-physx-p16.mjs'];
const sources={},communs={};
for(const nom of [...jeu.map(n=>'src/'+n+'.js'),...banc.map(n=>'verifications/'+n),
  'src/moteur/renderer.js','src/ferro/render-shared.js','src/ferro/physx.js']) sources[nom]=lire(nom).toString('utf8');
assert.equal(sources['src/jeu.js'].match(/\bPHYSIQUE\s*=\s*['"](p\d+)['"]/)?.[1],physique,
  'le commit source doit déjà porter la génération demandée');
// Le WASM et la dynamique verrouillés restent mutualisés par empreinte. L'adaptateur
// est archivé avec les sources : il peut évoluer dans un prochain verrou FERRO.
for(const nom of ['src/ferro/physx-runtime.js','src/ferro/vehicle-dynamics.js'])
  communs[nom]=createHash('sha256').update(lire(nom)).digest('hex');
const contenu=Buffer.from(JSON.stringify({commit,sources,communs}));
const fichier='verifications/fixtures/replay-physx-'+commit.slice(0,7)+'.json.gz';
writeFileSync(new URL('../../'+fichier,import.meta.url),gzipSync(contenu,{level:9}),{flag:'wx'});
console.log(JSON.stringify({physique,commit,fichier,sources:Object.keys(sources).length,
  sha256:createHash('sha256').update(contenu).digest('hex')},null,2));
