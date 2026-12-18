'use strict';
// Export natif unique. Les tables du décor sont décompressées au paquetage.
// Le chargeur Direct3D lit directement les mêmes octets que le chargeur Metal.
const fs=require('node:fs'),path=require('node:path'),zlib=require('node:zlib'),crypto=require('node:crypto'),{execFileSync}=require('node:child_process');
const mac=path.resolve(__dirname,'../macos'),root=path.resolve(mac,'../..');
const out=path.resolve(process.argv[2]),src=path.resolve(process.argv[3]||path.resolve(out,'../../export'));
if(src===out)throw Error('Les dossiers d’export et de jeu doivent être distincts.');
const copier=(de,a)=>{fs.mkdirSync(path.dirname(a),{recursive:true});fs.copyFileSync(de,a)};
if(!process.argv[3]){
 fs.mkdirSync(src,{recursive:true});
 for(const script of ['export.cjs','physique/export.cjs','route/civils.cjs','decor.cjs'])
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
for(const f of index)for(const e of ['bin','ia','btd','faune','saisons']){
 const nom=f+'.'+e;
 if(e!=='saisons'||fs.existsSync(path.join(src,nom)))noms.push(nom);
}
for(const f of ['circuit','route-sans-fin','route-sans-fin-fenetre','route-sans-fin-seance','pont'])noms.push('route/'+f+'.js');
const empreintes={};
for(const n of noms){
 const brut=fs.readFileSync(path.join(src,n)),data=/\.(btd|faune|saisons)$/.test(n)?zlib.inflateRawSync(brut,{maxOutputLength:200000000}):brut;
 fs.mkdirSync(path.dirname(path.join(out,n)),{recursive:true});
 fs.writeFileSync(path.join(out,n),data);
 empreintes[n]=crypto.createHash('sha256').update(data).digest('hex');
}
fs.writeFileSync(path.join(out,'ressources.json'),JSON.stringify(empreintes,null,2)+'\n');
copier(path.join(__dirname,'physique.cjs'),path.join(out,'physique.cjs'));
console.log(noms.length,'ressources natives pour',index.length,'circuits');
