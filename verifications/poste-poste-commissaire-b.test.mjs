import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='poste-commissaire-b';
const source=readFileSync(new URL('../src/poste/poste-commissaire-b.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/poste-commissaire-b.js'});
const graines=[0,1,424,20261214,-17,0x7fffffff,0xffffffff,'commissaire','bois grisé',''];
const empreinte=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
function charger(){
  const interdit=()=>{throw Error('dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const ctx=vm.createContext({Math:Object.freeze(math),BITUME:{poste:{temoin},temoin},Date:interdit,
    fetch:interdit,Image:interdit,XMLHttpRequest:interdit,require:interdit,WebSocket:interdit},
    {codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});
  assert.equal(ctx.BITUME.temoin,temoin);assert.equal(ctx.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),[nom,'temoin']);
  return {module:ctx.BITUME.poste[nom],creer(options){ctx.o=options;
    try{return vm.runInContext("BITUME.poste['poste-commissaire-b'].creer(o)",ctx,{timeout:2000});}finally{delete ctx.o;}}};
}
function volumes(piece){
  const edges=new Map(),vertices=new Map(),parents=piece.tri.map((_,i)=>i);
  const root=i=>{while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;};
  const vertex=p=>{const k=JSON.stringify(p);if(!vertices.has(k))vertices.set(k,vertices.size);return vertices.get(k);};
  for(const [i,t] of piece.tri.entries()){
    const ids=t.slice(0,3).map(vertex);
    for(let j=0;j<3;j++){const a=ids[j],b=ids[(j+1)%3],k=Math.min(a,b)+','+Math.max(a,b);
      if(!edges.has(k))edges.set(k,[]);const e=edges.get(k);if(e.length)parents[root(i)]=root(e[0][0]);e.push([i,a<b?1:-1]);}
  }
  for(const e of edges.values()){assert.equal(e.length,2,piece.nom+' : arête fermée');assert.equal(e[0][1]+e[1][1],0,piece.nom+' : orientation');}
  const v=new Map();
  piece.tri.forEach((t,i)=>{const k=root(i);if(!v.has(k))v.set(k,{o:t[0],s:0});const q=v.get(k),[a,b,c]=t.slice(0,3).map(p=>sub(p,q.o));q.s+=dot(a,cross(b,c))/6;});
  for(const q of v.values())assert.ok(q.s>0,piece.nom+' : volume extérieur');
}
function verifier(pieces,niveau){
  assert.ok(pieces.length>0&&pieces.length<=14);
  const lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity],names=new Set(),marches=new Set();let nb=0,lisses=0;
  for(const p of pieces){assert.ok(p.nom.startsWith('poste-'+nom+'-'));assert.ok(!names.has(p.nom));names.add(p.nom);
    assert.equal(p.groupe,nom);assert.ok([26,1.125].includes(p.mat));assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));assert.ok(p.tri.length);
    nb+=p.tri.length;
    for(const t of p.tri){assert.equal(t.length,6);for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      const [a,b,c,...ns]=t,f=cross(sub(b,a),sub(c,a)),aire=Math.hypot(...f);assert.ok(aire>1e-12);
      for(const n of ns){assert.ok(Math.abs(Math.hypot(...n)-1)<1e-6);assert.ok(dot(f,n)/aire>1e-8);}
      if(ns[0].some((v,i)=>Math.abs(v-ns[1][i])>1e-6))lisses++;
      for(const v of [a,b,c])for(let i=0;i<3;i++){lo[i]=Math.min(lo[i],v[i]);hi[i]=Math.max(hi[i],v[i]);}
      if(p.mat===26&&f[1]/aire>.999&&[a,b,c].every(v=>v[0]>=.275-1e-8&&v[2]>=.13-1e-8&&v[2]<=.83+1e-8)){
        for(const y of [.145,.29,.435,.58])if([a,b,c].every(v=>Math.abs(v[1]-y)<1e-8))marches.add(y);
      }
    }volumes(p);
  }
  assert.ok(nb<=(niveau===0?4500:700));assert.ok(lisses>0);
  assert.ok(Math.abs(lo[0]+1)<1e-8&&Math.abs(hi[0]-1)<1e-8,'longueur 2 m');
  assert.ok(Math.abs(lo[2]+1)<1e-8&&Math.abs(hi[2]-1)<1e-8,'largeur 2 m');
  assert.ok(Math.abs(lo[1])<1e-8&&Math.abs(hi[1]-2.6)<1e-8,'sol et hauteur 2,6 m');
  assert.equal(marches.size,4,'quatre hauteurs de marche');return nb;
}
test('registre autonome, taille et placement',()=>{
  const {module:m,creer}=charger();assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  assert.doesNotMatch(source,/Math\.random|\bDate\b|\b(?:document|window|fetch|require|Image|XMLHttpRequest)\b/);
  assert.equal(typeof m.creer,'function');assert.ok(m.placement.recul[0]>=0&&m.placement.recul[1]>=m.placement.recul[0]);
  assert.ok(m.placement.pas>0&&m.placement.rayon>=Math.SQRT2&&m.placement.souplesse===0&&m.placement.raccord===0);
  assert.equal(empreinte(creer()),empreinte(creer({})));
});
for(const niveau of [0,1])test('géométrie fermée, normales, cotes, marches et budget LOD '+niveau,()=>{
  const {creer}=charger();for(const graine of graines)verifier(creer({graine,niveau}),niveau);
});
test('saisons et vent sans effet sur cette structure non végétale',()=>{
  const {creer}=charger();for(const niveau of [0,1]){const e=empreinte(creer({graine:424,niveau}));
    for(const saison of ['printemps','ete','automne','hiver'])assert.equal(empreinte(creer({graine:424,niveau,saison,vent:1})),e);}
});
test('déterminisme, diversité des graines, repli et isolation',()=>{
  const a=charger(),b=charger();for(const niveau of [0,1]){
    const h=new Set();for(const graine of graines){const o=Object.freeze({graine,niveau});const e=empreinte(a.creer(o));h.add(e);
      a.creer({graine:'intercalée',niveau:1-niveau});assert.equal(empreinte(a.creer(o)),e);assert.equal(empreinte(b.creer(o)),e);}
    assert.equal(h.size,graines.length);const o={graine:424,niveau},p=a.creer(o),q=a.creer(o),e=empreinte(q);
    p[0].couleur[0]=123;p[0].tri[0][0][0]=123;assert.equal(empreinte(q),e);assert.equal(empreinte(a.creer(o)),e);
  }const def=empreinte(a.creer());for(const graine of [null,undefined,NaN,Infinity,{},[]])assert.equal(empreinte(a.creer({graine})),def);
  assert.equal(empreinte(a.creer({niveau:'1'})),def);
});
