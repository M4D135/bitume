/* BITUME Mac. Les deux carrosseries de la Route sans fin viennent directement
   du générateur de trafic. Les vitres sont rangées après la géométrie opaque. */
'use strict';
const fs=require('node:fs');
const path=require('node:path');
const assert=require('node:assert/strict');
const {abriter}=require('../Abri.cjs');
assert(process.argv.length===3,'node route/civils.cjs DOSSIER_RESSOURCES');
const dossier=path.resolve(process.argv[2]);
fs.mkdirSync(dossier,{recursive:true});
const formes=new Map();
globalThis.window={FRender:{forme(nom,triangles){formes.set(nom,triangles);}}};
require('../../../src/carene.js');
require('../../../src/trafic-civil.js');
const couleurs=[[.69,.28,.12],[.14,.20,.20],[.035,.038,.042],[.56,.55,.49],[.54,.58,.51],[.55,.027,.019]];
const matieres=[17.125,18,7.25,1,16,16];
const taille=[4.48,1.52,1.84],centre=[0,.76,0];
for(const type of ['compacte','break']){
    const tampon=[];
    for(const i of [0,2,3,4,5,1]){
        const triangles=formes.get('bitume-civil-'+type+'-'+i);
        assert(triangles?.length);
        for(const t of triangles)for(let k=0;k<3;k++){
            const p=t[k].map((x,j)=>x*taille[j]+centre[j]);
            const n=t[k+3].map((x,j)=>x/taille[j]),l=Math.hypot(...n);
            tampon.push(...p,...n.map(x=>x/l),...couleurs[i],i===1?.48:1,matieres[i],i===0?8:0);
        }
    }
    const b=Buffer.alloc(tampon.length*4);
    tampon.forEach((v,i)=>{assert(Number.isFinite(v));b.writeFloatLE(v,4*i);});
    abriter(b,{recoit:()=>true,portee:.7});
    fs.writeFileSync(path.join(dossier,type+'.bin'),b);
    console.log(type,tampon.length/36,'triangles');
}
