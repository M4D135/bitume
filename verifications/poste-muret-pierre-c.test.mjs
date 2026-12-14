import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

const nom='muret-pierre-c';
const src=readFileSync(new URL('../src/poste/muret-pierre-c.js',import.meta.url),'utf8');
const ctx=vm.createContext({});
vm.runInContext(src,ctx);
const poste=ctx.BITUME.poste[nom];
const creer=(graine,niveau,saison='automne')=>poste.creer({graine,niveau,saison});
const json=x=>JSON.stringify(x);
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const proche=(a,b)=>Math.abs(a-b)<1e-8;

// Chaque composante de pierre est fermée, même si plusieurs volumes partagent
// une pièce de rendu (même pigment et matière). Les arêtes doivent être
// parcourues une fois dans chaque sens; le volume signé doit être positif.
function verifierVolumes(tri){
  const ids=new Map(),edges=new Map(),adj=tri.map(()=>[]);
  function id(p){const k=p.join(',');if(!ids.has(k))ids.set(k,ids.size);return ids.get(k);}
  tri.forEach((t,i)=>{
    const v=t.slice(0,3).map(id);
    for(let j=0;j<3;j++){
      const a=v[j],b=v[(j+1)%3],k=Math.min(a,b)+':'+Math.max(a,b);
      if(!edges.has(k))edges.set(k,[]);
      edges.get(k).push([i,a<b?1:-1]);
    }
  });
  for(const a of edges.values()){
    assert.equal(a.length,2,'arête ouverte/non-manifold');
    assert.equal(a[0][1]+a[1][1],0,'orientation de l’arête');
    adj[a[0][0]].push(a[1][0]);adj[a[1][0]].push(a[0][0]);
  }
  const visites=new Set();let nb=0;
  for(let i=0;i<tri.length;i++)if(!visites.has(i)){
    nb++;let volume=0;const pile=[i];visites.add(i);const origine=tri[i][0];
    while(pile.length){
      const j=pile.pop(),[a,b,c]=tri[j];
      volume+=dot(sub(a,origine),cross(sub(b,origine),sub(c,origine)))/6;
      for(const k of adj[j])if(!visites.has(k)){visites.add(k);pile.push(k);}
    }
    assert.ok(volume>1e-7,'volume orienté positivement');
  }
  return nb;
}
function verifier(pieces,niveau){
  assert.ok(pieces.length<=14&&pieces.length>=3);
  const noms=new Set();let n=0,blocs=0;
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
  for(const p of pieces){
    assert.match(p.nom,/^poste-muret-pierre-c-/);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,nom);assert.equal(p.mat,23);
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    assert.ok(p.tri.length>0);n+=p.tri.length;
    for(const t of p.tri){
      assert.equal(t.length,6);
      for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      const f=cross(sub(t[1],t[0]),sub(t[2],t[0])),l=Math.hypot(...f);
      assert.ok(l>1e-10,'triangle non dégénéré');
      for(let j=3;j<6;j++){
        assert.ok(proche(Math.hypot(...t[j]),1),'normale unitaire');
        assert.ok(dot(f,t[j])>0,'normale vers l’extérieur');
      }
      for(const v of t.slice(0,3))for(let k=0;k<3;k++){
        min[k]=Math.min(min[k],v[k]);max[k]=Math.max(max[k],v[k]);
      }
    }
    const compte=verifierVolumes(p.tri);blocs+=compte;
    if(p.nom.includes('-tombee-')){
      assert.equal(compte,1);
      const v=p.tri.flatMap(t=>t.slice(0,3));
      assert.ok(proche(Math.min(...v.map(q=>q[1])),0));
      assert.ok(Math.max(...v.map(q=>q[1]))<.20);
      assert.ok(Math.max(...v.map(q=>q[2]))<-.30,'pierre tombée hors du mur');
    }
  }
  assert.equal(blocs,35);assert.equal([...noms].filter(n=>n.includes('-tombee-')).length,2);
  assert.equal(n,niveau===0?3500:420);
  assert.ok(n<=(niveau===0?3500:500));
  assert.ok(proche(min[0],-1.5)&&proche(max[0],1.5));
  assert.ok(proche(min[1],0)&&proche(max[1],.9));
  assert.ok(min[2]>-.82&&max[2]<.31);
  assert.ok(Math.hypot(Math.max(-min[0],max[0]),Math.max(-min[2],max[2]))<poste.placement.rayon);
}

test('enveloppe autonome, registre et placement raccordable',()=>{
  assert.ok(Buffer.byteLength(src,'utf8')<=14000);
  assert.doesNotMatch(src,/\b(?:Math\.random|Date|document|fetch|require|import)\b/);
  assert.equal(poste.placement.pas,3);assert.equal(poste.placement.raccord,3);
  assert.equal(poste.placement.souplesse,0);assert.ok(poste.placement.recul[0]>0);
  assert.equal(typeof poste.creer,'function');
});
test('LOD 0 et 1 : budget, normales, volumes, cotes, deux pierres tombées',()=>{
  for(const g of [0,1,2,7,23,482,999,-1,4294967295,'calcaire'])
    for(const n of [0,1])verifier(creer(g,n),n);
});
test('déterminisme, graines variées et quatre saisons sans effet sur la roche',()=>{
  for(const n of [0,1]){
    const base=json(creer(482,n));
    assert.equal(base,json(creer(482,n)));
    assert.notEqual(base,json(creer(483,n)));
    for(const saison of ['printemps','ete','automne','hiver'])assert.equal(base,json(creer(482,n,saison)));
    assert.equal(base,json(poste.creer({graine:482,niveau:n})));
    const a=creer(482,n);a[0].tri[0][0][0]=42;assert.equal(base,json(creer(482,n)));
  }
});
test('options absentes ou invalides sans NaN',()=>{
  for(const o of [undefined,null,{}, {graine:NaN,niveau:NaN}, {graine:Infinity,saison:'inconnue'}]){
    assert.equal(json(poste.creer(o)),json(creer(482,0)));
  }
});
