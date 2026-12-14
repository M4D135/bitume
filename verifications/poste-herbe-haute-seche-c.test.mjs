import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='herbe-haute-seche-c';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source);
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const graines=[0,1,463,-17,0xffffffff,20261214,'paille',''];
const saisons=['printemps','ete','automne','hiver'];
function charger(){
  const interdit=()=>{throw Error('dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const c=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,fetch:interdit,Image:interdit,require:interdit},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(c,{timeout:1000});
  assert.equal(c.BITUME.temoin,temoin);assert.equal(c.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(c.BITUME.poste).sort(),[nom,'temoin']);
  return c.BITUME.poste[nom];
}
function verifier(pieces,niveau,rayon){
  assert.ok(pieces.length>0&&pieces.length<=14);
  const noms=new Set();let total=0,minY=Infinity,maxY=-Infinity,lisses=0;
  for(const p of pieces){
    assert.ok(p.nom.startsWith('poste-'+nom+'-')&&!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,nom);assert.equal(p.mat,27);
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    assert.ok(p.tri.length);total+=p.tri.length;
    const aretes=new Map(),sommets=new Map(),parents=p.tri.map((_,i)=>i);
    const racine=i=>{while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;};
    const sommet=v=>{const cle=JSON.stringify(v);if(!sommets.has(cle))sommets.set(cle,sommets.size);return sommets.get(cle);};
    p.tri.forEach((tri,i)=>{
      assert.equal(tri.length,6);
      for(const v of tri){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      const [a,b,c,...ns]=tri,f=cross(sub(b,a),sub(c,a)),aire=Math.hypot(...f);
      assert.ok(aire>1e-12);
      for(const n of ns){assert.ok(Math.abs(Math.hypot(...n)-1)<1e-6);assert.ok(dot(f,n)/aire>1e-8);}
      if(ns[0].some((v,j)=>Math.abs(v-ns[1][j])>1e-5))lisses++;
      for(const v of [a,b,c]){
        minY=Math.min(minY,v[1]);maxY=Math.max(maxY,v[1]);assert.ok(Math.hypot(v[0],v[2])<=rayon);
      }
      const ids=[a,b,c].map(sommet);
      for(let j=0;j<3;j++){
        const x=ids[j],y=ids[(j+1)%3],cle=Math.min(x,y)+','+Math.max(x,y),sens=x<y?1:-1;
        if(!aretes.has(cle))aretes.set(cle,[]);
        const e=aretes.get(cle);if(e.length)parents[racine(i)]=racine(e[0][0]);e.push([i,sens]);
      }
    });
    for(const e of aretes.values()){assert.equal(e.length,2,'volume fermé');assert.equal(e[0][1]+e[1][1],0,'orientation cohérente');}
    const volumes=new Map();
    p.tri.forEach((t,i)=>{const k=racine(i);if(!volumes.has(k))volumes.set(k,{o:t[0],v:0});const q=volumes.get(k),[a,b,c]=t.slice(0,3).map(v=>sub(v,q.o));q.v+=dot(a,cross(b,c))/6;});
    for(const q of volumes.values())assert.ok(q.v>0,'volume orienté vers extérieur');
  }
  assert.ok(lisses>0);assert.equal(minY,0);assert.ok(maxY>=.86&&maxY<=.93);
  assert.equal(total,niveau===1?280:2356);assert.ok(total<=(niveau===1?300:2400));
}
test('enveloppe autonome, placement et source bornée',()=>{
  const p=charger(),m=p.placement;
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);assert.doesNotMatch(source,/Math\.random|\bDate\b|\b(?:document|window|fetch|Image|require)\b/);
  assert.ok(m.recul[0]>=0&&m.recul[1]>=m.recul[0]);assert.ok(m.pas>0&&m.rayon>0&&m.souplesse>=0&&m.souplesse<=1);assert.equal(m.raccord,0);
  assert.equal(hash(p.creer()),hash(p.creer({})));assert.equal(hash(p.creer()),hash(p.creer({saison:'automne'})));
});
for(const niveau of [0,1])test('volumes, cotes, normales, budget et saisons LOD '+niveau,()=>{
  const p=charger();for(const graine of graines)for(const saison of saisons)for(const vent of [-1,0,1])verifier(p.creer({graine,niveau,saison,vent}),niveau,p.placement.rayon);
});
test('déterminisme, vent, saison et isolation des tableaux',()=>{
  const a=charger(),b=charger();
  for(const niveau of [0,1])for(const graine of graines){
    const o=Object.freeze({graine,niveau,saison:'automne',vent:.5}),x=a.creer(o),h=hash(x);
    a.creer({graine:'autre',niveau:1-niveau});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);
    assert.notEqual(hash(a.creer({...o,vent:-.5})),h);
    assert.equal(new Set(saisons.map(saison=>hash(a.creer({...o,saison})))).size,4);
    x[0].couleur[0]=42;x[0].tri[0][0][0]=42;assert.equal(hash(a.creer(o)),h);
  }
  for(const niveau of [0,1])assert.equal(new Set(graines.map(graine=>hash(a.creer({graine,niveau})))).size,graines.length);
  for(const graine of [null,NaN,Infinity,{},[]])assert.equal(hash(a.creer({graine})),hash(a.creer()));
});
