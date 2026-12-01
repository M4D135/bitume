import {spawnSync} from 'node:child_process';
import {mkdirSync,writeFileSync} from 'node:fs';
import {cpus,release} from 'node:os';
// Usage : node tools/qualification/comparer-decor-froid.mjs <checkout-401> <checkout-402> <sortie>
// Mesures locales ciblées des deux budgets historiques ; aucun seuil n’est modifié.
const [avant,apres,sortie]=process.argv.slice(2);
if(!avant||!apres||!sortie)throw new Error('Deux checkouts et un dossier de sortie sont requis');
const repertoires={'401':avant,'402':apres};
mkdirSync(sortie,{recursive:true});
const resultat={machine:{node:process.version,cpu:cpus()[0].model,cpus:cpus().length,plateforme:process.platform,architecture:process.arch,kernel:release()},mesures:[],tests:[]};
for(let repetition=0;repetition<5;repetition++){
 for(const version of repetition%2?['402','401']:['401','402']){
  const cwd=repertoires[version];
  const p=spawnSync(process.execPath,['tools/qualification/temps-decor.mjs'],{cwd,encoding:'utf8'});
  writeFileSync(sortie+'/'+version+'-'+repetition+'-temps.log',p.stdout+p.stderr);
  const ligne={version,repetition,code:p.status,...JSON.parse(p.stdout)};
  resultat.mesures.push(ligne);console.log(JSON.stringify(ligne));
 }
}
for(let repetition=0;repetition<3;repetition++){
 for(const test of ['decor-allocation','decor'])for(const version of repetition%2?['402','401']:['401','402']){
  const p=spawnSync(process.execPath,['verifications/'+test+'.test.mjs'],{cwd:repertoires[version],encoding:'utf8'});
  writeFileSync(sortie+'/'+version+'-'+repetition+'-'+test+'.log',p.stdout+p.stderr);
  const ligne={version,repetition,test,code:p.status,sortie:p.stdout+p.stderr};resultat.tests.push(ligne);console.log(JSON.stringify(ligne));
 }
}
writeFileSync(sortie+'/comparaison.json',JSON.stringify(resultat,null,2)+'\n');
