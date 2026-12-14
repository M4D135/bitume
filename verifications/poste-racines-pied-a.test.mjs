import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
const nom='racines-pied-a';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source);
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const graines=[0,1,271,20261214,-17,0xffffffff,'lisière','',NaN,Infinity];
const saisons=['printemps','ete','automne','hiver'];
function charger(){
  const interdit=()=>{throw Error('dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const ctx=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,fetch:interdit,Image:interdit,require:interdit},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});assert.equal(ctx.BITUME.temoin,temoin);assert.equal(ctx.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),[nom,'temoin'].sort());
  return ctx.BITUME.poste[nom];
}
function verifier(pieces,niveau){
  assert.ok(pieces.length>0&&pieces.length<=14);let total=0,lisses=0,rayon=0,minY=Infinity,maxY=-Infinity;
  const noms=new Set(),mats=new Set();
  for(const p of pieces){
    assert.ok(p.nom.startsWith('poste-'+nom+'-')&&!noms.has(p.nom));noms.add(p.nom);assert.equal(p.groupe,nom);
    assert.ok([26,27].includes(p.mat));mats.add(p.mat);assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    const edges=new Map(),vertices=new Map(),parents=p.tri.map((_,i)=>i);
    const root=i=>{while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;};
    const idx=v=>{const k=JSON.stringify(v);if(!vertices.has(k))vertices.set(k,vertices.size);return vertices.get(k);};
    for(const [i,t] of p.tri.entries()){
      assert.equal(t.length,6);for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      const [a,b,c,...ns]=t,f=cross(sub(b,a),sub(c,a)),area=Math.hypot(...f);assert.ok(area>1e-12,p.nom+' triangle dégénéré');
      for(const n of ns){assert.ok(Math.abs(Math.hypot(...n)-1)<1e-6);assert.ok(dot(f,n)/area>0,p.nom+' normale inverse');}
      if(ns[0].some((v,j)=>Math.abs(v-ns[1][j])>1e-5))lisses++;
      for(const v of [a,b,c]){rayon=Math.max(rayon,Math.hypot(v[0],v[2]));minY=Math.min(minY,v[1]);maxY=Math.max(maxY,v[1]);}
      const ids=[a,b,c].map(idx);for(let j=0;j<3;j++){const u=ids[j],v=ids[(j+1)%3],k=Math.min(u,v)+','+Math.max(u,v),sens=u<v?1:-1;
        if(!edges.has(k))edges.set(k,[]);const list=edges.get(k);if(list.length)parents[root(i)]=root(list[0][0]);list.push([i,sens]);}
    }
    for(const list of edges.values()){assert.equal(list.length,2,p.nom+' arête ouverte');assert.equal(list[0][1]+list[1][1],0,p.nom+' arête mal orientée');}
    const volumes=new Map();for(const [i,t] of p.tri.entries()){const k=root(i);if(!volumes.has(k))volumes.set(k,{o:t[0],v:0});const e=volumes.get(k),[a,b,c]=t.slice(0,3).map(v=>sub(v,e.o));e.v+=dot(a,cross(b,c))/6;}
    for(const e of volumes.values())assert.ok(e.v>0,p.nom+' volume inversé');
    total+=p.tri.length;
  }
  assert.ok(mats.has(26)&&mats.has(27));assert.ok(lisses>0);assert.ok(total<=(niveau===1?350:2200),'budget '+total);
  assert.ok(rayon>=.78&&rayon<=.83,'rayon '+rayon);assert.ok(minY<-.01&&minY>=-.06,'enfouissement '+minY);assert.ok(maxY>.12&&maxY<.25,'hauteur '+maxY);
  return total;
}
test('registre, placement, autonomie et taille',()=>{
  const a=charger(),p=a.placement;assert.equal(p.rayon,.8);assert.ok(p.recul[0]>=0&&p.recul[1]>=p.recul[0]);assert.ok(p.pas>=1.6);assert.equal(p.souplesse,0);assert.equal(p.raccord,0);
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);assert.doesNotMatch(source,/\bMath\s*\.\s*random\b|\b(?:document|window|fetch|require|Date)\b/);
  assert.equal(hash(a.creer()),hash(a.creer({graine:271,saison:'automne',niveau:0})));assert.equal(hash(a.creer(null)),hash(a.creer({})));});
for(const niveau of [0,1])test('géométrie, normales, volumes, cotes et saisons LOD '+niveau,()=>{
  const a=charger();for(const graine of graines)for(const saison of saisons)verifier(a.creer({graine,saison,niveau}),niveau);
});
test('déterminisme, saisons, vent nul, indépendance et réduction LOD',()=>{
  const a=charger(),b=charger();for(const niveau of [0,1]){
    const h=new Set();for(const graine of graines.slice(0,8)){const o=Object.freeze({graine,niveau});const p=a.creer(o),empreinte=hash(p);h.add(empreinte);a.creer({graine:4,niveau:1-niveau});assert.equal(hash(a.creer(o)),empreinte);assert.equal(hash(b.creer(o)),empreinte);assert.equal(hash(a.creer({...o,vent:1})),empreinte);p[0].couleur[0]=1;p[0].tri[0][0][0]=42;assert.equal(hash(a.creer(o)),empreinte);}
    assert.equal(h.size,8);const seasons=saisons.map(saison=>hash(a.creer({niveau,saison})));assert.ok(new Set(seasons).size>=3);
    const bois=saisons.map(saison=>hash(a.creer({niveau,saison}).filter(p=>p.mat===26)));assert.equal(new Set(bois).size,1);
  }
  assert.ok(verifier(a.creer({niveau:1}),1)<verifier(a.creer({niveau:0}),0));
});
