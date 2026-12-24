'use strict';
// Export natif unique. Le paquet Windows reçoit les mêmes données que l'application
// macOS : les tables du décor restent compressées (deflate brut) et le chargeur
// Direct3D les décompresse à la lecture (Inflate.hpp), comme le chargeur Metal.
// Les quatre modèles de voiture sont rangés sans perte par modeles.cjs.
const {ranger}=require('./modeles.cjs');
const fs=require('node:fs'),path=require('node:path'),zlib=require('node:zlib'),crypto=require('node:crypto'),{execFileSync}=require('node:child_process');
const mac=path.resolve(__dirname,'../macos'),root=path.resolve(mac,'../..');
const out=path.resolve(process.argv[2]),src=path.resolve(process.argv[3]||path.resolve(out,'../../export'));
if(src===out)throw Error('Les dossiers d’export et de jeu doivent être distincts.');
const copier=(de,a)=>{fs.mkdirSync(path.dirname(a),{recursive:true});fs.copyFileSync(de,a)};
if(!process.argv[3]){
 fs.mkdirSync(src,{recursive:true});
 for(const script of ['export.cjs','physique/export.cjs','route/civils.cjs','decor.cjs','scene.cjs'])
  execFileSync(process.execPath,[script,src],{cwd:mac,stdio:'inherit'});
 for(const f of ['circuit','route-sans-fin','route-sans-fin-fenetre','route-sans-fin-seance'])
  copier(path.join(root,'src',f+'.js'),path.join(src,'route',f+'.js'));
 copier(path.join(mac,'route/pont.js'),path.join(src,'route/pont.js'));
 const js=fs.readFileSync(path.join(root,'src/ferro/physx-runtime.js'),'utf8'),i=js.indexOf('NVIDIA'),fin=js.indexOf('*/',i);
 if(i<0||fin<=i||fin>30000)throw Error('Licence PhysX absente');
 fs.writeFileSync(path.join(src,'LICENCES-PhysX.txt'),js.slice(0,fin+2));
}
fs.mkdirSync(out,{recursive:true});
const index=fs.readFileSync(path.join(src,'index.txt'),'utf8').trim().split(/\r?\n/).map(x=>x.split('\t')[0]);
if(index.length!==9||index.some(n=>!/^[a-z0-9-]+$/.test(n)))throw Error('Catalogue natif invalide');
const noms=['index.txt','LICENCES-PhysX.txt','physique-p65.js','cockpit.bin','voiture.bin','compacte.bin','break.bin','echappements.bin','formes.btd'];
// Scènes animées (natif/macos/scene.cjs) : optionnelle si l'export est antérieur.
if(fs.existsSync(path.join(src,'personnages.btd')))noms.push('personnages.btd');
// « bati » : immeubles de Marseille (natif/macos/bati.cjs), absent des autres circuits.
for(const f of index)for(const e of ['bin','ia','rails','btd','faune','saisons','bati']){
 const nom=f+'.'+e;
 if((e!=='saisons'&&e!=='bati')||fs.existsSync(path.join(src,nom)))noms.push(nom);
}
for(const f of ['circuit','route-sans-fin','route-sans-fin-fenetre','route-sans-fin-seance','pont'])noms.push('route/'+f+'.js');
// Décors de fête (natif/macos/fetes.cjs) : une archive par saison concernée.
for(const f of index)for(const s of ['ete','hiver']){
 const nom=f+'-'+s+'.btd';
 if(fs.existsSync(path.join(src,nom)))noms.push(nom);
}
// Le geste de boîte du shader déplace le gant droit d'après son marquage. Un
// export antérieur laisserait la main sur la jante et la manche partir seule.
{
 const c=fs.readFileSync(path.join(src,'cockpit.bin'));
 let main=0,doigts=0,index=0;
 for(let i=44;i+4<=c.length;i+=48){const g=c.readFloatLE(i);main+=g===5.5;doigts+=g===5.625;index+=g===5.6875;}
 if(c.length%48||!main||!doigts||!index)
  throw Error('cockpit.bin sans gant droit marqué (5,5, 5,625 et 5,6875) : relancer natif/macos/export.cjs');
}
// Les voitures sont rangées sommets uniques et indices (modeles.cjs). Le reste
// garde les octets de l'export.
const modeles=['cockpit.bin','voiture.bin','compacte.bin','break.bin'];
const empreintes={};
for(const f of noms){
 const brut=fs.readFileSync(path.join(src,f)),modele=modeles.includes(f);
 const n=modele?f.replace(/bin$/,'modele'):f,data=modele?ranger(brut):brut;
 // Refuser au paquetage une table que le jeu ne saurait pas relire.
 if(/\.(btd|faune|saisons|bati)$/.test(n))zlib.inflateRawSync(data,{maxOutputLength:200000000});
 fs.mkdirSync(path.dirname(path.join(out,n)),{recursive:true});
 fs.writeFileSync(path.join(out,n),data);
 empreintes[n]=crypto.createHash('sha256').update(data).digest('hex');
}
// Dossier déjà rempli par un paquetage antérieur : retirer ce que sa liste
// nommait et qui n'en fait plus partie. Rien d'autre n'est effacé.
const liste=path.join(out,'ressources.json');
if(fs.existsSync(liste))for(const n of Object.keys(JSON.parse(fs.readFileSync(liste,'utf8'))))
 if(!(n in empreintes)&&/^(route\/)?[\w-]+(\.\w+)+$/.test(n))fs.rmSync(path.join(out,n),{force:true});
fs.writeFileSync(liste,JSON.stringify(empreintes,null,2)+'\n');
// Les deux hôtes de la simulation : processus Node (physique.cjs) et page du
// WebView2 de Windows (physique.html), autour du même protocole.
for(const f of ['physique.cjs','protocole.js','physique.html','physique-page.js'])
 copier(path.join(__dirname,f),path.join(out,f));
copier(path.join(__dirname,'../SOURCES.txt'),path.join(out,'SOURCES.txt'));
console.log(noms.length,'ressources natives pour',index.length,'circuits');
