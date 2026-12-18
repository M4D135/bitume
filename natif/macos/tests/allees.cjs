/* Contrôle de l'archive livrée, indépendamment des placements du moteur natif. */
'use strict';
const fs=require('node:fs'),path=require('node:path');
const assert=require('node:assert/strict');
const {inflateRawSync}=require('node:zlib');
const attentes={
  'forets-du-pacifique':38, marseille:0, 'karst-et-lagon':0, 'nord-atlantique':30,
  sierra:13,'route-des-cimes':44,baikal:13,'ovale-des-forges':0,'grand-huit':17
};
let coniferes=0,total=0;
for(const [id,nombre] of Object.entries(attentes)){
  const b=inflateRawSync(fs.readFileSync(path.join(process.argv[2],id+'.btd')));
  const u=k=>b.readUInt32LE(k),f=k=>b.readFloatLE(k);
  assert.equal(u(0),0x42445432,id);
  const lots=48+20*u(4)+4*u(8),poses=lots+36*u(12),pieds=new Set();
  for(let i=0;i<u(12);i++){
    const adresse=lots+36*i;
    const type=u(adresse+32),debut=u(adresse+24),fin=debut+u(adresse+28);
    if(type<4)continue;
    assert(fin<=u(16));
    if(type===8){
      assert.equal(i+1,u(12));
      assert.equal(u(adresse+20),0);
      assert.equal(fin,u(16));
    }
    for(let j=debut;j<fin;j++){
      const p=poses+48*j,matiere=(u(p+36)>>>24)/8;
      if(type!==8){
        // L'ancienne primitive foliage a 216 indices en matière 11.
        assert(!(type===4&&u(adresse+20)===216&&matiere===11),id+' conserve une ancienne couronne');
        continue;
      }
      const position=[f(p),f(p+4),f(p+8)];
      assert(position.every(Number.isFinite));
      assert(f(p+12)>f(p+20)&&f(p+20)>0&&f(p+16)>1.4);
      assert.equal(matiere,10);
      assert([0,1].includes(f(p+40)));
      coniferes+=f(p+40);
      const cle=position.join('/');
      assert(!pieds.has(cle),id+' possède deux troncs au même endroit');
      pieds.add(cle);
    }
  }
  assert.equal(pieds.size,nombre,id);
  total+=pieds.size;
}
assert.equal(coniferes,84);
console.log(total+' arbres de bord uniques dont '+coniferes+' conifères sur les neuf tracés');
