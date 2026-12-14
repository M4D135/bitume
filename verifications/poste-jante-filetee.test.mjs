import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='jante-filetee';
const source=readFileSync(new URL('../src/poste/jante-filetee.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/jante-filetee.js'});
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const proche=(a,b)=>assert.ok(Math.abs(a-b)<1e-8, `${a} ≠ ${b}`);
const graines=[0,1,180,20261214,-17,0xffffffff,'jante',''];
function charger(){
  const interdit=()=>{throw new Error('Dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const ctx=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,
    fetch:interdit,require:interdit,Image:interdit,performance:{now:interdit},crypto:{getRandomValues:interdit}},
    {codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});
  assert.equal(ctx.BITUME.temoin,temoin);assert.equal(ctx.BITUME.poste.temoin,temoin);
  const registre=ctx.BITUME.poste[nom];
  return {ctx,registre,creer(o){ctx.options=o;try{return vm.runInContext("BITUME.poste['jante-filetee'].creer(options)",ctx,{timeout:2000});}finally{delete ctx.options;}}};
}
// Vérification topologique par coordonnées, y compris les plis à normales distinctes.
function ferme(piece){
  const edges=new Map(),vertices=new Map(),parents=piece.tri.map((_,i)=>i);
  const root=i=>{while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;};
  const id=p=>{const k=JSON.stringify(p);if(!vertices.has(k))vertices.set(k,vertices.size);return vertices.get(k);};
  piece.tri.forEach((t,i)=>{const v=t.slice(0,3).map(id);for(let k=0;k<3;k++){
    const a=v[k],b=v[(k+1)%3],key=Math.min(a,b)+','+Math.max(a,b);
    if(!edges.has(key))edges.set(key,[]);const e=edges.get(key);
    if(e.length)parents[root(i)]=root(e[0][0]);e.push([i,a<b?1:-1]);
  }});
  for(const e of edges.values()){assert.equal(e.length,2,piece.nom);assert.equal(e[0][1]+e[1][1],0,piece.nom);}
  const vols=new Map();piece.tri.forEach(([a,b,c],i)=>{const r=root(i);if(!vols.has(r))vols.set(r,{o:a,v:0});const x=vols.get(r);x.v+=dot(sub(a,x.o),cross(sub(b,x.o),sub(c,x.o)))/6;});
  for(const {v} of vols.values())assert.ok(v>0,piece.nom+' volume orienté');
  return vols.size;
}
function verifier(pieces,niveau){
  assert.equal(pieces.length,4);let total=0,lisses=0;
  const noms=new Set(),min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
  for(const p of pieces){
    assert.match(p.nom,/^poste-jante-filetee-/);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,nom);assert.ok([17,1.125].includes(p.mat));
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(x=>Number.isFinite(x)&&x>=0&&x<=1));
    total+=p.tri.length;assert.ok(p.tri.length);
    for(const t of p.tri){assert.equal(t.length,6);for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      const [a,b,c,...ns]=t,n=cross(sub(b,a),sub(c,a)),aire=Math.hypot(...n);assert.ok(aire>1e-12);
      for(const v of ns){proche(Math.hypot(...v),1);assert.ok(dot(v,n)/aire>1e-8);}
      if(ns[0].some((v,i)=>Math.abs(v-ns[1][i])>1e-6))lisses++;
      for(const v of [a,b,c])for(let i=0;i<3;i++){min[i]=Math.min(min[i],v[i]);max[i]=Math.max(max[i],v[i]);}
    }
    assert.equal(ferme(p),p.nom.endsWith('rayons')?5:1);
  }
  assert.ok(lisses>0);assert.ok(total<=(niveau===1?350:2800));assert.equal(total,niveau===1?348:2800);
  proche(min[0],-.25);proche(max[0],.25);proche(min[1],0);proche(max[1],.5);proche(min[2],-.15);proche(max[2],.15);
  return total;
}
test('registre autonome, taille et placement',()=>{
  const {ctx,registre,creer}=charger();assert.deepEqual(Object.keys(ctx.BITUME).sort(),['poste','temoin']);
  assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),[nom,'temoin']);
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  const p=registre.placement;assert.ok(p.recul[0]>=0&&p.recul[1]>=p.recul[0]&&p.pas>0&&p.rayon>=.25);assert.equal(p.souplesse,0);assert.equal(p.raccord,0);
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');
  assert.doesNotMatch(code,/\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require|Date)\b|Math\s*\.\s*random/);
  verifier(creer(),0);
});
for(const niveau of [0,1])test('géométrie, normales, volumes, cotes et budget LOD '+niveau,()=>{
  const {creer}=charger();for(const graine of graines)verifier(creer({graine,niveau}),niveau);
});
test('fût creux, métal brut et quatre stries circulaires réelles',()=>{
  const {creer}=charger();const p=creer({graine:180});const brut=p.find(x=>x.nom.endsWith('metal-use'));
  assert.equal(brut.mat,1.125);
  const rings=new Map();for(const t of brut.tri)for(const [x,y,z] of t.slice(0,3)){
    const r=Math.hypot(x,y-.25);if(Math.abs(r-.2248)<1e-9){if(!rings.has(z))rings.set(z,new Set());rings.get(z).add(x+','+y);}
    assert.ok(r>=.224-1e-8&&r<=.228+1e-8);
  }
  assert.equal(rings.size,4);for(const r of rings.values())assert.equal(r.size,40);
  const fut=p.find(x=>x.nom.endsWith('fut'));for(const t of fut.tri)for(const [x,y,z] of t.slice(0,3))assert.ok(Math.hypot(x,y-.25)>=.226-1e-8);
  const loin=creer({niveau:1});assert.equal(loin.find(x=>x.nom.endsWith('metal-use')).tri.length,96);
});
test('déterminisme, diversité des graines et saisons neutres pour une pièce mécanique',()=>{
  const a=charger(),b=charger();for(const niveau of [0,1]){
    const hashes=new Set();for(const graine of graines){const o=Object.freeze({graine,niveau}),h=hash(a.creer(o));hashes.add(h);
      a.creer({graine:999,niveau:1-niveau});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);
      for(const saison of ['printemps','ete','automne','hiver'])assert.equal(hash(a.creer({...o,saison,vent:.9})),h);
    }assert.equal(hashes.size,graines.length);
  }
});
test('replis NaN, options invalides et LOD numérique',()=>{
  const {creer}=charger(),h=hash(creer());for(const o of [null,false,0,'jante',{}])assert.equal(hash(creer(o)),h);
  for(const graine of [null,NaN,Infinity,-Infinity,{},[]])assert.equal(hash(creer({graine})),h);
  for(const niveau of [null,NaN,Infinity,-1,2,'1'])assert.equal(hash(creer({niveau})),h);
  assert.notEqual(hash(creer({niveau:1})),h);
});
test('aucun tableau mutable partagé entre créations',()=>{
  const {creer}=charger();for(const niveau of [0,1]){const a=creer({niveau}),b=creer({niveau}),h=hash(b);
    a[0].couleur[0]=99;a[0].tri[0][0][0]=99;a[0].tri[0][3][0]=99;assert.equal(hash(b),h);assert.equal(hash(creer({niveau})),h);}
});
