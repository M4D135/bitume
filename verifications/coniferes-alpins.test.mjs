import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url),enregistrees=new Map();
globalThis.FRender={forme(nom,triangles){enregistrees.set(nom,triangles);}};
// Les mélèzes et sapins alpins restent au thème baikal après le retrait de Larche (13/12/2026).
for(const f of ['circuit','couverts','botanique','coniferes-alpins'])require('../src/'+f+'.js');
delete globalThis.FRender;
const B=globalThis.BITUME,A=B.coniferesAlpins;
test('mélèzes de trois ports, bois et aiguilles dans la même enveloppe à chaque distance',()=>{
  const signatures=new Set();
  for(let v=0;v<A.VARIANTES;v++){
    let reference;
    for(const [detail,max] of [['proche',16500],['moyen',6500],['leger',2500],['loin',550]]){
      const bois=enregistrees.get(A.nom(detail,v,'bois'));
      const feuillage=enregistrees.get(A.nom(detail,v,'toutes'));
      assert(bois.length>0&&feuillage.length>0&&bois.length+feuillage.length<=max);
      const b=[1,1,1,-1,-1,-1];
      for(const [a,d,c,...normales] of [...bois,...feuillage]){
        const u=d.map((x,k)=>x-a[k]),w=c.map((x,k)=>x-a[k]);
        const direction=[u[1]*w[2]-u[2]*w[1],u[2]*w[0]-u[0]*w[2],u[0]*w[1]-u[1]*w[0]];
        assert(Math.hypot(...direction)>1e-10);
        for(const n of normales){
          assert(Math.abs(Math.hypot(...n)-1)<1e-9);
          assert(n.reduce((s,x,k)=>s+x*direction[k],0)>0);
        }
        for(const p of [a,d,c])p.forEach((v,k)=>{assert(Math.abs(v)<=.500000001);b[k]=Math.min(b[k],v);b[k+3]=Math.max(b[k+3],v);});
      }
      assert.equal(b[1],-.5);assert.equal(b[4],.5);
      if(reference)b.forEach((x,k)=>assert(Math.abs(x-reference[k])<1e-9));else reference=b;
    }
    signatures.add(JSON.stringify(reference));
  }
  assert.equal(signatures.size,3);
});
