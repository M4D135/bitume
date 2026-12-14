import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='glissiere-courbe-e';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source);
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const interdit=()=>{throw Error('dépendance interdite');};
function charger(){
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const contexte=vm.createContext({BITUME:{poste:{temoin}},Math:Object.freeze(math),Date:interdit,fetch:interdit,Image:interdit,require:interdit},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(contexte,{timeout:1000});
  assert.equal(contexte.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(),[nom,'temoin']);
  return contexte.BITUME.poste[nom];
}
function verifier(piece){
  const aretes=new Map(),parents=piece.tri.map((_,i)=>i),racine=i=>{while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;};
  let lisses=0;
  for(const [i,t] of piece.tri.entries()){
    assert.equal(t.length,6);for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
    const f=cross(sub(t[1],t[0]),sub(t[2],t[0])),aire=Math.hypot(...f);assert.ok(aire>1e-12,piece.nom);
    for(const n of t.slice(3)){assert.ok(Math.abs(Math.hypot(...n)-1)<1e-6);assert.ok(dot(f,n)/aire>1e-8);}
    if(t.slice(4).some(n=>Math.hypot(...sub(n,t[3]))>1e-5))lisses++;
    for(let j=0;j<3;j++){
      const a=JSON.stringify(t[j]),b=JSON.stringify(t[(j+1)%3]),cle=a<b?a+'|'+b:b+'|'+a;
      if(!aretes.has(cle))aretes.set(cle,[]);const es=aretes.get(cle);
      if(es.length)parents[racine(i)]=racine(es[0][0]);es.push([i,a<b?1:-1]);
    }
  }
  for(const es of aretes.values()){assert.equal(es.length,2,piece.nom+' : arête fermée');assert.equal(es[0][1]+es[1][1],0,piece.nom+' : orientation');}
  const volumes=new Map();for(const [i,t] of piece.tri.entries()){
    const id=racine(i);if(!volumes.has(id))volumes.set(id,{o:t[0],v:0});const vol=volumes.get(id),[a,b,c]=t.slice(0,3).map(p=>sub(p,vol.o));vol.v+=dot(a,cross(b,c))/6;
  }
  for(const {v} of volumes.values())assert.ok(v>0,piece.nom+' : volume extérieur');
  return lisses;
}
const graines=[0,1,-17,0xffffffff,661,'courbe','',NaN];
test('enveloppe autonome, placement et taille',()=>{
  const {placement:p}=charger();assert.equal(p.raccord,8);assert.equal(p.pas,8);assert.equal(p.souplesse,0);assert.ok(p.recul[0]>=0&&p.recul[1]>=p.recul[0]);assert.ok(p.rayon>=4.1);
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');assert.doesNotMatch(code,/\b(?:document|window|fetch|Image|Date|require|import|export)\b|Math\s*\.\s*random/);
});
for(const niveau of [0,1])test('géométrie, cotes, rayon et budget LOD '+niveau,()=>{
  const poste=charger();for(const graine of graines){
    const ps=poste.creer({graine,niveau});assert.ok(ps.length<=14&&ps.length>=4);assert.equal(new Set(ps.map(p=>p.nom)).size,ps.length);
    let n=0,l=0;const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
    for(const p of ps){assert.match(p.nom,/^poste-glissiere-courbe-e-/);assert.equal(p.groupe,nom);assert.equal(p.mat,1.125);assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));n+=p.tri.length;l+=verifier(p);
      for(const t of p.tri)for(const v of t.slice(0,3))for(let k=0;k<3;k++){min[k]=Math.min(min[k],v[k]);max[k]=Math.max(max[k],v[k]);}
      if(p.nom.includes('lisse')){
        const v=p.tri.flatMap(t=>t.slice(0,3));const r=v.map(([x,y,z])=>Math.hypot(x,25-z));assert.ok(Math.min(...r)>24.95&&Math.max(...r)<25.09);
        assert.ok(v.some(([x,y,z])=>Math.abs(y-.556)<1e-8&&Math.hypot(x,25-z)>25.055));assert.ok(v.some(([x,y,z])=>Math.abs(y-.744)<1e-8&&Math.hypot(x,25-z)>25.055));
      }
    }
    assert.equal(n,niveau===0?1648:232);assert.ok(n<=(niveau===0?1750:250));assert.ok(l>0);assert.equal(min[1],0);assert.equal(max[1],.815);assert.ok(max[0]-min[0]>8.1&&max[0]-min[0]<8.3);assert.ok(max[2]-min[2]>.35&&max[2]-min[2]<.7);
  }
});
test('déterminisme, saisons neutres, niveaux et options immuables',()=>{
  const a=charger(),b=charger();for(const niveau of [0,1])for(const graine of graines){
    const o=Object.freeze({graine,niveau}),h=hash(a.creer(o));a.creer({graine:22,niveau:1-niveau});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);
    for(const saison of ['printemps','ete','automne','hiver'])assert.equal(hash(a.creer({...o,saison,vent:.9})),h);
    const p=a.creer(o);p[0].couleur[0]=1;p[0].tri[0][0][0]=42;assert.equal(hash(a.creer(o)),h);
  }
  assert.equal(hash(a.creer()),hash(a.creer(null)));assert.notEqual(hash(a.creer({graine:0})),hash(a.creer({graine:1})));assert.notEqual(hash(a.creer({niveau:0})),hash(a.creer({niveau:1})));
});
