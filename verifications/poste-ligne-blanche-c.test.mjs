import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='ligne-blanche-c';
const source=readFileSync(new URL('../src/poste/ligne-blanche-c.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/ligne-blanche-c.js'});
const graines=[0,1,478,20261214,-17,0x7fffffff,0xffffffff,'bitume','ligne blanche',''];
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
function charger(){
  const interdit=k=>()=>{throw Error('Interdit : '+k);};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit('random')});
  const temoin=Object.freeze({intact:true});
  const ctx=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit('Date'),
    fetch:interdit('fetch'),XMLHttpRequest:interdit('XMLHttpRequest'),Image:interdit('Image'),
    WebSocket:interdit('WebSocket'),require:interdit('require'),performance:{now:interdit('performance.now')}},
    {codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});
  assert.equal(ctx.BITUME.temoin,temoin);assert.equal(ctx.BITUME.poste.temoin,temoin);
  const poste=ctx.BITUME.poste[nom];
  return {ctx,poste,creer(o){ctx.options=o;try{return vm.runInContext('BITUME.poste["ligne-blanche-c"].creer(options)',ctx,{timeout:2000});}finally{delete ctx.options;}}};
}
function volumes(piece){
  const ids=new Map(),edges=new Map(),parent=piece.tri.map((_,i)=>i);
  const root=i=>{while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i];}return i;};
  const id=p=>{const k=JSON.stringify(p);if(!ids.has(k))ids.set(k,ids.size);return ids.get(k);};
  for(const [i,t] of piece.tri.entries()){
    const v=t.slice(0,3).map(id);
    for(let j=0;j<3;j++){
      const a=v[j],b=v[(j+1)%3],k=Math.min(a,b)+','+Math.max(a,b);
      if(!edges.has(k))edges.set(k,[]);
      const e=edges.get(k);if(e.length)parent[root(i)]=root(e[0][0]);e.push([i,a<b?1:-1]);
    }
  }
  for(const e of edges.values()){assert.equal(e.length,2,'volume fermé');assert.equal(e[0][1]+e[1][1],0,'arête orientée');}
  const composantes=new Map();
  for(const [i,t] of piece.tri.entries()){
    const r=root(i);if(!composantes.has(r))composantes.set(r,{o:t[0],v:0});
    const c=composantes.get(r),[a,b,d]=t.slice(0,3).map(p=>sub(p,c.o));c.v+=dot(a,cross(b,d))/6;
  }
  for(const c of composantes.values())assert.ok(c.v>0,'volume orienté vers extérieur');
}
function verifier(pieces,niveau){
  assert.ok(Array.isArray(pieces)&&pieces.length>=2&&pieces.length<=14);
  const noms=new Set(),min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];let n=0,lisses=0;
  for(const p of pieces){
    assert.match(p.nom,/^poste-ligne-blanche-c-.+$/);assert.equal(p.groupe,nom);
    assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.ok([7,18.125,23].includes(p.mat));assert.equal(p.couleur.length,3);
    assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));assert.ok(p.tri.length>0);n+=p.tri.length;
    for(const t of p.tri){
      assert.equal(t.length,6);
      for(let j=0;j<6;j++){
        const v=t[j];assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));
        if(j<3)for(let k=0;k<3;k++){min[k]=Math.min(min[k],v[k]);max[k]=Math.max(max[k],v[k]);}
        else assert.ok(Math.abs(Math.hypot(...v)-1)<1e-7,'normale unitaire');
      }
      const [a,b,c,na,nb,nc]=t,f=cross(sub(b,a),sub(c,a)),aire=Math.hypot(...f);
      assert.ok(aire>1e-12,'triangle non dégénéré');for(const normal of [na,nb,nc])assert.ok(dot(f,normal)/aire>1e-8,'normale extérieure');
      if(na.some((v,i)=>Math.abs(v-nb[i])>1e-5||Math.abs(v-nc[i])>1e-5))lisses++;
    }
    volumes(p);
  }
  assert.equal(n,niveau===1?234:1782);assert.ok(n<=(niveau===1?250:1800));assert.ok(lisses>0);
  assert.deepEqual(min,[-2,0,-.075]);assert.deepEqual(max,[2,.003,.075]);
  assert.ok(pieces.some(p=>p.mat===23||p.mat===7),'granulats visibles');
  const peinture=pieces.find(p=>p.nom.endsWith('-peinture'));
  const bord=peinture.tri.flatMap(t=>t.slice(0,3)).filter(p=>Math.abs(p[0])<1.8&&p[1]===0);
  assert.ok(bord.some(p=>Math.abs(p[2])<.072),'bord usé');
  return n;
}
function joint(pieces,x){
  const p=pieces.find(p=>p.nom.endsWith('-peinture')),s=new Set();
  for(const t of p.tri)for(let j=0;j<3;j++)if(t[j][0]===x&&Math.abs(t[j+3][0])<1e-12)s.add(JSON.stringify([t[j].slice(1),t[j+3]]));
  return [...s].sort();
}
test('enveloppe autonome, placement et limite de fichier',()=>{
  const {ctx,poste,creer}=charger();assert.deepEqual(Object.keys(ctx.BITUME).sort(),['poste','temoin']);
  assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),[nom,'temoin']);
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);const p=poste.placement;
  assert.equal(p.pas,4);assert.equal(p.raccord,4);assert.equal(p.souplesse,0);assert.ok(p.rayon>=2&&p.rayon<2.01);assert.equal(p.recul.length,2);
  assert.doesNotMatch(source.replace(/\/\/[^\n]*|\/\*[\s\S]*?\*\//g,''),/Math\s*\.\s*random|\b(?:document|window|Date|fetch|require|import|export|Image|WebSocket)\b/);
  verifier(creer(),0);assert.equal(hash(creer()),hash(creer({})));
});
for(const niveau of [0,1])test('cotes, normales, volumes, budget LOD '+niveau,()=>{
  const {creer}=charger();for(const graine of graines)verifier(creer({niveau,graine}),niveau);
});
test('about raccordable dans les deux sens, entre graines et LOD',()=>{
  const {creer}=charger(),ref=joint(creer(),-2);assert.ok(ref.length>=7);
  for(const niveau of [0,1])for(const graine of graines){const p=creer({niveau,graine});assert.deepEqual(joint(p,-2),ref);assert.deepEqual(joint(p,2),ref);}
});
test('déterminisme, diversité, indépendance de la saison et des appels',()=>{
  const a=charger(),b=charger();
  for(const niveau of [0,1]){
    const h=new Set();for(const graine of graines){
      const o=Object.freeze({graine,niveau}),p=a.creer(o),k=hash(p);h.add(k);
      for(const saison of ['printemps','ete','automne','hiver'])assert.equal(hash(a.creer({...o,saison,vent:.8})),k);
      assert.equal(hash(b.creer(o)),k);p[0].couleur[0]=0;p[0].tri[0][0][0]=42;assert.equal(hash(a.creer(o)),k);
    }assert.equal(h.size,graines.length);
  }
  for(const graine of [null,NaN,Infinity,-Infinity,{},[]])assert.equal(hash(a.creer({graine})),hash(a.creer()));
  for(const niveau of [null,NaN,Infinity,-1,2,'1'])assert.equal(hash(a.creer({niveau})),hash(a.creer()));
});
