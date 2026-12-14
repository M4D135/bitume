import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
const nom='fougere-rousse-d';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source);
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const graines=[0,1,552,-17,0xffffffff,20261214,'lisiere',''];
const saisons=['printemps','ete','automne','hiver'];
function charger(){
  const interdit=()=>{throw Error('dépendance interdite');};
  const MathLocal=Object.create(Math);Object.defineProperty(MathLocal,'random',{value:interdit});
  const temoin={};const c=vm.createContext({BITUME:{poste:{temoin}},Math:MathLocal,Date:interdit,fetch:interdit,Image:interdit},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(c,{timeout:1000});assert.equal(c.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(c.BITUME.poste).sort(),[nom,'temoin']);
  return c.BITUME.poste[nom];
}
function volumes(piece){
  const ids=new Map(),edges=new Map(),parent=piece.tri.map((_,i)=>i);
  const root=i=>{while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i];}return i;};
  const id=p=>{const k=JSON.stringify(p);if(!ids.has(k))ids.set(k,ids.size);return ids.get(k);};
  for(const [i,t] of piece.tri.entries()){
    const v=t.slice(0,3).map(id);
    for(let j=0;j<3;j++){const a=v[j],b=v[(j+1)%3],k=Math.min(a,b)+','+Math.max(a,b),sens=a<b?1:-1;
      if(edges.has(k)){const e=edges.get(k);e.n++;e.s+=sens;parent[root(i)]=root(e.i);}else edges.set(k,{n:1,s:sens,i});}
  }
  for(const e of edges.values()){assert.equal(e.n,2,piece.nom+' arête fermée');assert.equal(e.s,0,piece.nom+' sens');}
  const vol=new Map();for(const [i,t] of piece.tri.entries()){const k=root(i);if(!vol.has(k))vol.set(k,{o:t[0],v:0});const e=vol.get(k),[a,b,c]=t.slice(0,3).map(p=>sub(p,e.o));e.v+=dot(a,cross(b,c))/6;}
  for(const e of vol.values())assert.ok(e.v>0,piece.nom+' volume extérieur');
  return vol.size;
}
function verifier(pieces,niveau){
  assert.ok(pieces.length>=4&&pieces.length<=14);let total=0,min=Infinity,max=0,radius=0,stems=0,lisses=0;const noms=new Set();
  for(const p of pieces){assert.ok(p.nom.startsWith('poste-'+nom+'-'));assert.equal(p.groupe,nom);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.ok([26,27].includes(p.mat));assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));assert.ok(p.tri.length);
    total+=p.tri.length;
    for(const t of p.tri){assert.equal(t.length,6);for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      const f=cross(sub(t[1],t[0]),sub(t[2],t[0])),a=Math.hypot(...f);assert.ok(a>1e-12,p.nom+' aire');
      for(const v of t.slice(3)){assert.ok(Math.abs(Math.hypot(...v)-1)<1e-6);assert.ok(dot(f,v)/a>0,p.nom+' normale extérieure');}
      if(t[3].some((v,i)=>Math.abs(v-t[4][i])>1e-5))lisses++;
      for(const [x,y,z] of t.slice(0,3)){min=Math.min(min,y);max=Math.max(max,y);radius=Math.max(radius,Math.hypot(x,z));}
    }
    const n=volumes(p);if(p.nom.endsWith('-rachis'))stems=n;
  }
  assert.equal(stems,niveau?22:11);assert.ok(lisses>0);assert.ok(total<=(niveau?350:2400));assert.equal(total,niveau?348:2332);
  assert.ok(Math.abs(min)<1e-8,'sol '+min);assert.ok(max>.65&&max<.88,'hauteur '+max);assert.ok(radius<.93,'rayon '+radius);
  return total;
}
test('enveloppe, placement et budget de source',()=>{
  const p=charger(),m=p.placement;assert.ok(Buffer.byteLength(source)<=14000);assert.ok(m.recul[0]>=0&&m.recul[1]>=m.recul[0]&&m.pas>0&&m.souplesse>=0&&m.souplesse<=1&&m.rayon>=.93&&m.raccord===0);
  assert.doesNotMatch(source,/\bMath\.random\b|\b(?:document|window|fetch|Date|require|XMLHttpRequest)\b/);
});
for(const niveau of [0,1])test('géométrie fermée, normales, cotes, saisons, vent et budget LOD '+niveau,()=>{
  const p=charger();for(const graine of graines)for(const saison of saisons)for(const vent of [-1,0,1])verifier(p.creer({graine,niveau,saison,vent}),niveau);
});
test('graines, saisons et vent modifient le rendu de façon déterministe',()=>{
  const a=charger(),b=charger();for(const niveau of [0,1]){
    const o=Object.freeze({graine:552,niveau,saison:'automne',vent:.3});const h=hash(a.creer(o));a.creer({graine:1,niveau:1-niveau});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);
    assert.equal(new Set(graines.map(graine=>hash(a.creer({...o,graine})))).size,graines.length);
    assert.equal(new Set(saisons.map(saison=>hash(a.creer({...o,saison})))).size,4);
    assert.notEqual(hash(a.creer({...o,vent:-.3})),h);
  }
});
test('replis hors domaine, automne par défaut et créations indépendantes',()=>{
  const p=charger(),h=hash(p.creer());for(const o of [null,undefined,{},false,{graine:NaN},{saison:'inconnue'},{vent:Infinity},{niveau:2}])assert.equal(hash(p.creer(o)),h);
  assert.equal(hash(p.creer({saison:'automne'})),h);const a=p.creer();a[0].tri[0][0][0]=42;a[0].couleur[0]=42;assert.equal(hash(p.creer()),h);
});
