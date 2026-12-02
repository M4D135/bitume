import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url),enregistrees=new Map();
globalThis.FRender={forme(nom,triangles){enregistrees.set(nom,triangles);}};
for(const f of ['circuit','couverts','larche-vinadio-data','larche-vinadio','larche-vinadio-decor'])require('../src/'+f+'.js');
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

const terrain={sol:(x,z)=>380+x*.025-z*.035},c=B.larche.creer(210);
function relever(id,qualiteArbres,neige=false){
  const arbres=[];
  B.larcheDecor.poser(c,{terrain,qualite:'low',qualiteArbres,neigeVolume:neige,saison:{id,neige},ajouter(){},
    ajouterArbre(proche,loin){
      const bois=proche[0],pied=bois.empriseFaune;
      assert.equal(pied.shape,'cylinder');assert(proche.every(o=>o.shape!=='cylinder'));
      assert.equal(proche.filter(o=>o.hauteurArbre>0).length,1);assert.equal(bois.hauteurArbre,bois.s[1]);
      assert(bois.p[1]-bois.s[1]*.5<=terrain.sol(bois.p[0],bois.p[2]));
      for(const o of [...proche,...loin]){
        assert(enregistrees.has(o.shape));assert(!o.solidePhysX&&!o.collision);
        assert.deepEqual(o.p,bois.p);assert.deepEqual(o.s,bois.s);assert.deepEqual(o.r,bois.r);
      }
      arbres.push({pied,bois,feuilles:proche.filter(o=>o.mat===27),loin});
    }});
  return arbres;
}

test('la pose réelle de Larche conserve les pieds au changement de saison et de réglage des arbres',()=>{
  const ete=relever('ete','high'),hiver=relever('hiver','high',true),automne=relever('automne','high'),leger=relever('ete','low');
  assert.equal(ete.length,hiver.length);assert.equal(ete.length,leger.length);
  assert(ete.some(a=>a.bois.essenceAlpine==='sapin')&&ete.some(a=>a.bois.essenceAlpine==='meleze'));
  for(let i=0;i<ete.length;i++){
    const e=ete[i],h=hiver[i],a=automne[i],l=leger[i];
    assert.deepEqual(e.pied,l.pied);assert.deepEqual(e.pied,h.pied);
    assert.deepEqual(e.bois.p,h.bois.p);assert.deepEqual(e.bois.s,h.bois.s);
    assert.equal(e.bois.shape,h.bois.shape);assert.equal(e.bois.shape,a.bois.shape);
    assert.equal(e.feuilles.length,e.bois.essenceAlpine==='sapin'?2:1);assert.equal(e.loin.length,2);assert.equal(e.bois.mat,26);
    if(e.bois.essenceAlpine==='meleze'){
      assert.equal(h.bois.essenceAlpine,'meleze-nu');assert.equal(h.feuilles.length,0);assert.equal(h.loin.length,1);
      assert(e.bois.shape.includes('-proche-'));assert(l.bois.shape.includes('-leger-'));
      assert(a.feuilles[0].color[0]>a.feuilles[0].color[1]);assert(e.feuilles[0].color[0]<e.feuilles[0].color[1]);
    }else{
      assert(e.bois.shape.startsWith('arbre-conifere-proche-high'));assert(l.bois.shape.startsWith('arbre-conifere-proche-low'));
      assert.equal(h.feuilles.length,2);assert.deepEqual(h.feuilles[0].color,e.feuilles[0].color);
      assert(h.feuilles[1].color[0]>.7);assert.deepEqual(h.bois.color,e.bois.color);
    }
  }
});

// Couverture de la seule matière végétale projetée de face, sur le carré de
// hauteur de l'arbre. Le bois ne peut pas faire passer un mélèze déplumé.
function couverture(triangles,azimut){
  const n=160,masque=new Uint8Array(n*n),ca=Math.cos(azimut),sa=Math.sin(azimut);
  const cote=(a,b,x,y)=>(b[0]-a[0])*(y-a[1])-(b[1]-a[1])*(x-a[0]);
  for(const face of triangles){
    const [a,b,c]=face.slice(0,3).map(p=>[(.5+p[0]*ca+p[2]*sa)*n,(.5-p[1])*n]);
    const sens=Math.sign(cote(a,b,c[0],c[1]));if(!sens)continue;
    for(let y=Math.max(0,Math.floor(Math.min(a[1],b[1],c[1])));y<Math.min(n,Math.ceil(Math.max(a[1],b[1],c[1])));y++)
      for(let x=Math.max(0,Math.floor(Math.min(a[0],b[0],c[0])));x<Math.min(n,Math.ceil(Math.max(a[0],b[0],c[0])));x++)
        if(sens*cote(a,b,x+.5,y+.5)>=0&&sens*cote(b,c,x+.5,y+.5)>=0&&sens*cote(c,a,x+.5,y+.5)>=0)masque[y*n+x]=1;
  }
  return masque.reduce((s,v)=>s+v,0)/masque.length;
}
test('les aiguilles fines couvrent la couronne estivale sous plusieurs orientations',()=>{
  for(let v=0;v<A.VARIANTES;v++)for(const niveau of ['proche','moyen','leger','loin']){
    const tri=enregistrees.get(A.nom(niveau,v,'toutes'));
    const couvertures=[0,.63,1.58].map(a=>couverture(tri,a));
    assert(Math.min(...couvertures)>=(niveau==='proche'?.15:.085),niveau+' v'+v+' '+couvertures);
    if(niveau!=='proche')continue;
    for(let i=0;i<tri.length;i+=4){
      const pied=tri[i][0],milieuG=tri[i][1],bout=tri[i][2],milieuD=tri[i+2][2];
      const l=Math.hypot(...bout.map((x,k)=>x-pied[k])),largeur=Math.hypot(...milieuG.map((x,k)=>x-milieuD[k]));
      assert(largeur<.22*l && l<.125,'chaque faisceau possède deux bords effilés');
    }
  }
});
