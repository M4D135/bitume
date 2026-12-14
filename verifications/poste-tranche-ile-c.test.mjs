import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='tranche-ile-c',source=readFileSync(new URL('../src/poste/tranche-ile-c.js',import.meta.url),'utf8');
const script=new vm.Script(source),hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]),dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const seeds=[0,1,516,20261214,-17,0x7fffffff,0xffffffff,'ile','', 'schiste'];
function charger(){const interdit=()=>{throw Error('dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});const contexte=vm.createContext({Math:Object.freeze(math),Date:interdit,fetch:interdit,require:interdit,Image:interdit,XMLHttpRequest:interdit,BITUME:{poste:{temoin},temoin}},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(contexte,{timeout:1000});assert.equal(contexte.BITUME.temoin,temoin);assert.equal(contexte.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(),[ 'temoin',nom ]);
  const poste=contexte.BITUME.poste[nom];return {poste,creer:o=>poste.creer(o)};
}
function verifier(pieces,niveau){let count=0,lisses=0;const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity],names=new Set();
  assert.ok(pieces.length<=14&&pieces.length>=7);
  for(const p of pieces){assert.ok(p.nom.startsWith('poste-'+nom+'-'));assert.ok(!names.has(p.nom));names.add(p.nom);
    assert.equal(p.groupe,nom);assert.ok([18.125,23,1.125,26].includes(p.mat));assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));assert.ok(p.tri.length>0);
    count+=p.tri.length;const edges=new Map(),vertices=new Map(),parents=p.tri.map((_,i)=>i);
    const root=i=>{while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;};
    const id=v=>{const key=JSON.stringify(v);if(!vertices.has(key))vertices.set(key,vertices.size);return vertices.get(key);};
    for(const [i,t] of p.tri.entries()){
      assert.equal(t.length,6);for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      const [a,b,c,na,nb,nc]=t,f=cross(sub(b,a),sub(c,a)),area=Math.hypot(...f);assert.ok(area>1e-12,p.nom+' dégénéré '+i);
      for(const v of [na,nb,nc]){assert.ok(Math.abs(Math.hypot(...v)-1)<1e-6);assert.ok(dot(f,v)/area>1e-8,p.nom+' normale '+i);}
      if(Math.hypot(...sub(na,nb))>1e-5)lisses++;
      for(const v of [a,b,c])for(let k=0;k<3;k++){min[k]=Math.min(min[k],v[k]);max[k]=Math.max(max[k],v[k]);}
      const ids=[a,b,c].map(id);for(let j=0;j<3;j++){const u=ids[j],v=ids[(j+1)%3],key=Math.min(u,v)+','+Math.max(u,v),sens=u<v?1:-1;
        if(!edges.has(key))edges.set(key,[]);const es=edges.get(key);if(es.length)parents[root(i)]=root(es[0][0]);es.push([i,sens]);}
    }
    for(const [key,e] of edges){assert.equal(e.length,2,p.nom+' arête '+key);assert.equal(e[0][1]+e[1][1],0,p.nom+' orientation '+key);}
    const volumes=new Map();for(const [i,t] of p.tri.entries()){const k=root(i);if(!volumes.has(k))volumes.set(k,{origin:t[0],v:0});const q=volumes.get(k),[a,b,c]=t.slice(0,3).map(v=>sub(v,q.origin));q.v+=dot(a,cross(b,c))/6;}
    for(const q of volumes.values())assert.ok(q.v>0,p.nom+' volume extérieur');
  }
  assert.ok(count<=(niveau===1?500:3500));assert.ok(lisses>0);assert.equal(min[0],-2.5);assert.equal(max[0],2.5);assert.ok(max[1]===0);
  assert.ok(min[1]>=-1.08&&min[1]<=-.90);assert.ok(min[2]>=-1.18&&max[2]<=1.18);assert.ok(min[2]<-1&&max[2]>1);
  return count;
}
function seam(pieces,x){return pieces.filter(p=>p.mat!==26&&!p.nom.includes('eclats')).map(p=>{
  const set=new Set();for(const t of p.tri)for(let i=0;i<3;i++)if(t[i][0]===x){const n=t[i+3];if(Math.abs(n[0])<.99999)set.add(JSON.stringify([t[i].slice(1),n]));}
  return [p.nom,[...set].sort()];
});}
test('registre isolé, taille, placement et valeurs par défaut',()=>{const {poste,creer}=charger();assert.ok(Buffer.byteLength(source)<=14000);assert.equal(poste.placement.raccord,5);assert.equal(poste.placement.pas,5);assert.equal(poste.placement.souplesse,0);assert.ok(poste.placement.rayon>=2.7);
  const base=hash(creer());for(const o of [null,undefined,{},false,{graine:NaN},{niveau:'1'},{saison:'automne'}])assert.equal(hash(creer(o)),base);
  assert.doesNotMatch(source,/\bMath\.random\b|\bDate\b|\bdocument\b|\bfetch\b|\brequire\b/);
});
for(const niveau of [0,1])test('géométrie, normales, volumes, cotes et budget LOD '+niveau,()=>{const {creer}=charger();for(const graine of seeds)verifier(creer({niveau,graine}),niveau);});
test('raccord exact entre graines, extrémités et niveaux',()=>{const {creer}=charger();const a=seam(creer({graine:516}),-2.5);for(const niveau of [0,1])for(const graine of seeds){const p=creer({graine,niveau});assert.deepEqual(seam(p,-2.5),a);assert.deepEqual(seam(p,2.5),a);}});
test('déterminisme, diversité, indépendance et quatre saisons minérales',()=>{const a=charger(),b=charger();for(const niveau of [0,1]){const hashes=new Set();for(const graine of seeds){const o=Object.freeze({graine,niveau}),p=a.creer(o),h=hash(p);hashes.add(h);a.creer({graine:123,niveau:1-niveau});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);for(const saison of ['printemps','ete','automne','hiver'])assert.equal(hash(a.creer({...o,saison,vent:.9})),h);p[0].tri[0][0][0]=42;p[0].couleur[0]=42;assert.equal(hash(a.creer(o)),h);}assert.equal(hashes.size,seeds.length);}});
