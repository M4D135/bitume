#!/usr/bin/env node
// node tools/qualification/regularite-matrice.mjs --reference AVANT.html --candidat APRES.html --sortie DOSSIER
// --phase reference|candidat exécute un seul côté ; la reprise vérifie les options et l'empreinte du HTML.
import {createHash} from 'node:crypto';
import {spawnSync} from 'node:child_process';
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {parseArgs} from 'node:util';
import {resolve,join} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {catalogueJeu} from './circuit-catalogue.mjs';
const {values:args}=parseArgs({options:{reference:{type:'string'},candidat:{type:'string'},sortie:{type:'string'},
  phase:{type:'string'},chrome:{type:'string'},duree:{type:'string',default:'4'},chauffe:{type:'string',default:'1'},taille:{type:'string',default:'960,540'}}});
const phases=args.phase?[args.phase]:['reference','candidat'];
if(!args.sortie || phases.some(k=>!['reference','candidat'].includes(k)||!args[k]))throw Error('Fournir les HTML des phases demandées et --sortie.');
const duree=Number(args.duree),chauffe=Number(args.chauffe);
if(!(duree>0 && chauffe>=0))throw Error('Durée ou chauffe invalide');
const dossier=resolve(args.sortie);
mkdirSync(dossier,{recursive:true});
const pages=Object.fromEntries(phases.map(k=>[k,{url:pathToFileURL(resolve(args[k])).href,
  sha256:createHash('sha256').update(readFileSync(args[k])).digest('hex')}]));
const banc=fileURLToPath(new URL('../banc-navigateur.mjs',import.meta.url));
const lots=[];
for(const c of catalogueJeu) {
  const serie=[];
  for(const voiture of ['f1','205'])for(const meteo of ['soleil','pluie','variable'])
    serie.push({circuit:c.id,voiture,meteo,saison:'ete',qualite:'medium',depart:c.id==='grand-huit'?160:320,chauffe,duree});
  lots.push({id:c.id,serie});
}
lots.push({id:'etalons',serie:[
  {circuit:'route-des-cimes',voiture:'205',meteo:'pluie',saison:'hiver',qualite:'medium',depart:2100},
  {circuit:'larche',voiture:'f1',meteo:'variable',saison:'ete',qualite:'low',depart:1800},
  {circuit:'sans-fin',voiture:'205',meteo:'soleil',saison:'ete',qualite:'low',depart:0},
  {circuit:'sans-fin',voiture:'f1',meteo:'soleil',saison:'ete',qualite:'medium',depart:0},
].map(o=>({...o,chauffe:2,duree:Math.max(15,duree)}))});
const lignes=[];
for(const [i,lot] of lots.entries()) for(const nom of i%2?[...phases].reverse():phases) {
  const page=pages[nom], sortie=join(dossier,nom+'-'+lot.id+'.json');
  let precedent;
  try{precedent=JSON.parse(readFileSync(sortie,'utf8'));}catch{}
  const valable=r=>r?.build?.sha256===page.sha256 && !r.fatal && !r.erreurs.length && !r.environnement.logiciel &&
    r.parametres.taille.join(',')===args.taille && JSON.stringify(r.regularite.map(e=>e.scenario))===JSON.stringify(lot.serie);
  if(!valable(precedent)){
    console.log(new Date().toISOString(),nom,lot.id);
    const param=[banc,'--mode','regularite','--angle','native','--fenetre','non','--taille',args.taille,'--attendre','120000',
      '--url',page.url,'--serie',JSON.stringify(lot.serie),'--sortie',sortie];
    if(args.chrome)param.push('--chrome',args.chrome);
    const run=spawnSync(process.execPath,param,{stdio:['ignore','ignore','inherit']});
    const rapport=JSON.parse(readFileSync(sortie,'utf8'));
    if(run.status!==0 || !valable(rapport))throw Error(lot.id+' / '+nom+' : '+(rapport.fatal||JSON.stringify(rapport.erreurs)));
    precedent=rapport;
  }
  for(const r of precedent.regularite) lignes.push({phase:nom,build:page.sha256,lot:lot.id,...r});
}
writeFileSync(join(dossier,'mesures-'+phases.join('-')+'.json'),JSON.stringify(lignes,null,2));
if(phases.length===2) {
  const parCas=new Map();
  for(const r of lignes) {
    const id=JSON.stringify(r.scenario);
    if(!parCas.has(id))parCas.set(id,{scenario:r.scenario});
    parCas.get(id)[r.phase]=r;
  }
  const comparaison=[...parCas.values()].map(({scenario,reference:a,candidat:b})=>{
    if(!a || !b)throw Error('Comparaison incomplète');
    const delta=(x,y)=>Math.round((y-x)*1000)/1000;
    const mesures=r=>({ips:r.ips,principal:r.principal,cpu:r.cpuBoucle,gpu:r.gpuPrincipal,
      parcours:r.finale.s-r.initiale.s,image:r.image});
    return {scenario,reference:mesures(a),candidat:mesures(b),delta:{
      p50:delta(a.principal.p50,b.principal.p50),p95:delta(a.principal.p95,b.principal.p95),
      p99:delta(a.principal.p99,b.principal.p99),max:delta(a.principal.max,b.principal.max),
      plus50:b.principal.plus50-a.principal.plus50,plus100:b.principal.plus100-a.principal.plus100,
      ips:delta(a.ips,b.ips),cpuP95:delta(a.cpuBoucle.p95,b.cpuBoucle.p95),
      gpuP95:a.gpuPrincipal && b.gpuPrincipal ? delta(a.gpuPrincipal.p95,b.gpuPrincipal.p95) : null}};
  });
  writeFileSync(join(dossier,'comparaison.json'),JSON.stringify(comparaison,null,2));
}
