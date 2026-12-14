import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
const nom='diffuseur-arriere-e';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/'+nom+'.js'});
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
function charger(){
  const interdit=()=>{throw Error('dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin={};const ctx=vm.createContext({BITUME:{poste:{temoin}},Math:math,Date:interdit,fetch:interdit,Image:interdit,require:interdit},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});assert.equal(ctx.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),[nom,'temoin']);
  return ctx.BITUME.poste[nom];
}
// Vérifie chaque arête orientée, les volumes et le nombre de composantes.
function volumes(p){
  const ids=new Map(),edges=new Map(),parent=p.tri.map((_,i)=>i);
  const id=v=>{const k=JSON.stringify(v);if(!ids.has(k))ids.set(k,ids.size);return ids.get(k);};
  const root=i=>{while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i];}return i;};
  p.tri.forEach((tr,i)=>{
    const a=tr.slice(0,3).map(id);
    for(let j=0;j<3;j++){
      const x=a[j],y=a[(j+1)%3],key=Math.min(x,y)+','+Math.max(x,y),sens=x<y?1:-1;
      if(!edges.has(key))edges.set(key,[]);const e=edges.get(key);
      if(e.length)parent[root(i)]=root(e[0][0]);e.push([i,sens]);
    }
  });
  for(const e of edges.values()){assert.equal(e.length,2,p.nom);assert.equal(e[0][1]+e[1][1],0,p.nom);}
  const vs=new Map();p.tri.forEach((tr,i)=>{const r=root(i);vs.set(r,(vs.get(r)||0)+dot(tr[0],cross(tr[1],tr[2]))/6);});
  for(const v of vs.values())assert.ok(v>1e-12,p.nom+' : volume extérieur');
  return vs.size;
}
function verifier(pieces,niveau){
  assert.ok(pieces.length>0&&pieces.length<=14);
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];let n=0,lisses=0;
  const noms=new Set();
  for(const p of pieces){
    assert.ok(p.nom.startsWith('poste-'+nom+'-')&&!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,nom);assert.ok([7.125,7.375,16,17,1.125].includes(p.mat));
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    assert.ok(p.tri.length);n+=p.tri.length;
    for(const tr of p.tri){
      assert.equal(tr.length,6);for(const v of tr){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      const [a,b,c,...ns]=tr,f=cross(sub(b,a),sub(c,a)),aire=Math.hypot(...f);
      assert.ok(aire>1e-12,p.nom);
      for(const v of ns){assert.ok(Math.abs(Math.hypot(...v)-1)<1e-6);assert.ok(dot(f,v)/aire>1e-8,p.nom+' : normale extérieure');}
      if(ns[0].some((v,i)=>Math.abs(v-ns[2][i])>1e-6))lisses++;
      for(const v of [a,b,c])for(let i=0;i<3;i++){min[i]=Math.min(min[i],v[i]);max[i]=Math.max(max[i],v[i]);}
    }
    const composants=volumes(p);
    if(p.nom.endsWith('six-cloisons'))assert.equal(composants,6);
    if(p.nom.endsWith('lentille-rouge'))assert.equal(composants,1);
  }
  assert.ok(lisses>0);assert.ok(n<=(niveau===1?250:1750));
  assert.ok(Math.abs(max[2]-min[2]-1)<1e-9);assert.ok(Math.abs(min[1])<1e-9);
  assert.ok(max[1]<=.27&&max[1]>.25);assert.ok(max[0]-min[0]>.60&&max[0]-min[0]<.64);
  // Les six cloisons atteignent réellement la sortie et ne bouchent pas les veines.
  const fins=pieces.find(p=>p.nom.endsWith('six-cloisons'));
  const zs=[...new Set(fins.tri.flatMap(tr=>tr.slice(0,3)).filter(v=>Math.abs(v[0]+.3)<1e-9).map(v=>v[2]))].sort((a,b)=>a-b);
  const intervalles=[];for(const z of zs){const dernier=intervalles.at(-1);if(!dernier||z-dernier[1]>.02)intervalles.push([z,z]);else dernier[1]=z;}
  assert.equal(intervalles.length,6);
  for(let i=0;i<6;i++){assert.ok(intervalles[i][1]-intervalles[i][0]<=.0061);if(i)assert.ok(intervalles[i][0]-intervalles[i-1][1]>.17);}
  const feu=pieces.find(p=>p.nom.endsWith('lentille-rouge'));assert.ok(feu.couleur[0]>.35&&feu.couleur[1]<.05);assert.ok(feu.tri.flatMap(t=>t.slice(0,3)).every(v=>v[0]<-.30&&Math.abs(v[2])<.055));
  return n;
}
test('registre, taille, placement rigide et autonomie',()=>{
  const p=charger();assert.equal(p.placement.souplesse,0);assert.equal(p.placement.raccord,0);assert.ok(p.placement.rayon>=.583);
  assert.ok(Buffer.byteLength(source)<=14000);const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');
  assert.doesNotMatch(code,/\b(?:document|window|Date|fetch|Image|require|XMLHttpRequest|WebSocket)\b|Math\s*\.\s*random/);
});
for(const niveau of [0,1])test('géométrie fermée, cinq veines, feu, normales, cotes et demi-budget LOD '+niveau,()=>{
  const p=charger();for(const graine of [0,46,-17,'carbone',NaN,Infinity])verifier(p.creer({graine,niveau}),niveau);
});
test('déterminisme, saisons sans effet mécanique, vent et isolation des tableaux',()=>{
  const p=charger(),q=charger();for(const niveau of [0,1]){
    const o=Object.freeze({graine:'carbone',niveau}),a=p.creer(o),b=q.creer(o),h=hash(a);
    for(const saison of ['printemps','ete','automne','hiver'])assert.equal(hash(p.creer({...o,saison,vent:1})),h);
    p.creer({graine:17,niveau:1-niveau});assert.equal(hash(p.creer(o)),h);assert.equal(hash(b),h);
    assert.notEqual(hash(p.creer({...o,graine:17})),h);a[0].tri[0][0][0]=42;a[0].couleur[0]=42;assert.equal(hash(b),h);assert.equal(hash(p.creer(o)),h);
  }
  assert.equal(hash(p.creer()),hash(p.creer({graine:NaN})));assert.equal(hash(p.creer(null)),hash(p.creer({})));
});
