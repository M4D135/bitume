import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source=readFileSync(new URL('../src/poste/laurier-rose.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/laurier-rose.js'});
const graines=[0,1,48,-17,0xffffffff,20261214,'méditerranée',''];
const saisons=['printemps','ete','automne','hiver'];
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const norm=a=>Math.hypot(...a);
function charger(){
  const interdit=()=>{throw new Error('Dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const c=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,fetch:interdit,Image:interdit,XMLHttpRequest:interdit,WebSocket:interdit,require:interdit,setTimeout:interdit,performance:{now:interdit},crypto:{getRandomValues:interdit}},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(c,{timeout:1000});
  assert.equal(c.BITUME.temoin,temoin);assert.equal(c.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(c.BITUME.poste).sort(),['laurier-rose','temoin']);
  const poste=c.BITUME.poste['laurier-rose'];
  return {poste,creer(o){c.options=o;try{return vm.runInContext("BITUME.poste['laurier-rose'].creer(options)",c,{timeout:2500});}finally{delete c.options;}}};
}
function volumes(piece){
  const edges=new Map(),parents=piece.tri.map((_,i)=>i),ids=new Map();
  const root=i=>{while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;};
  const id=p=>{const k=JSON.stringify(p);if(!ids.has(k))ids.set(k,ids.size);return ids.get(k);};
  piece.tri.forEach((t,i)=>{const a=t.slice(0,3).map(id);for(let j=0;j<3;j++){
    const u=a[j],v=a[(j+1)%3],k=Math.min(u,v)+','+Math.max(u,v),sens=u<v?1:-1;
    if(!edges.has(k))edges.set(k,[]);const e=edges.get(k);if(e.length)parents[root(i)]=root(e[0][0]);e.push([i,sens]);
  }});
  for(const e of edges.values()){assert.equal(e.length,2,piece.nom+' : arête fermée');assert.equal(e[0][1]+e[1][1],0,piece.nom+' : arête orientée');}
  const v=new Map();piece.tri.forEach((t,i)=>{const k=root(i);if(!v.has(k))v.set(k,{o:t[0],s:0});const q=v.get(k),[a,b,c]=t.slice(0,3).map(p=>sub(p,q.o));q.s+=dot(a,cross(b,c))/6;});
  for(const q of v.values())assert.ok(q.s>0,piece.nom+' : volume extérieur');
}
function verifier(ps,niveau,saison,placement){
  assert.ok(ps.length>0&&ps.length<=14);const noms=new Set();let nb=0,lisse=0,min=Infinity,max=-Infinity,rayon=0;
  for(const p of ps){
    assert.match(p.nom,/^poste-laurier-rose-.+$/);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,'laurier-rose');assert.ok([26,27].includes(p.mat));
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(x=>Number.isFinite(x)&&x>=0&&x<=1));
    assert.ok(p.tri.length);nb+=p.tri.length;
    for(const t of p.tri){assert.equal(t.length,6);for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      const [a,b,c,na,nb,nc]=t,f=cross(sub(b,a),sub(c,a)),aire=norm(f);assert.ok(aire>1e-12);
      for(const n of [na,nb,nc]){assert.ok(Math.abs(norm(n)-1)<1e-6);assert.ok(dot(f,n)/aire>1e-8);}
      if(norm(sub(na,nb))>1e-5)lisse++;
      for(const v of [a,b,c]){min=Math.min(min,v[1]);max=Math.max(max,v[1]);rayon=Math.max(rayon,Math.hypot(v[0],v[2]));}
    }volumes(p);
  }
  assert.ok(nb<=(niveau===0?4000:450));assert.ok(lisse>0);
  assert.ok(Math.abs(min)<1e-8);assert.ok(max>=2.7&&max<=3.18,'hauteur '+max);
  assert.ok(rayon<=placement.rayon,'rayon '+rayon);
  assert.ok([...noms].some(x=>x.includes('feuille')));assert.equal([...noms].some(x=>x.includes('rose-rose')),saison!=='hiver');
  assert.equal(noms.has('poste-laurier-rose-gousse'),saison==='automne'||saison==='hiver');
  return nb;
}
test('laurier-rose : enveloppe, autonomie, implantation',()=>{
  const {poste,creer}=charger(),p=poste.placement;assert.ok(p.recul[0]>=0&&p.recul[1]>=p.recul[0]);assert.ok(p.pas>0&&p.rayon>0&&p.souplesse>=0&&p.souplesse<=1);assert.equal(p.raccord,0);
  assert.ok(Buffer.byteLength(source)<=14000);const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');assert.doesNotMatch(code,/\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require|Date)\b|\bMath\s*\.\s*random\b/);
  verifier(creer(),0,'automne',p);
});
for(const niveau of [0,1])test('laurier-rose : cotes, volumes, normales, saisons et budget LOD '+niveau,()=>{
  const {poste,creer}=charger();for(const saison of saisons)for(const graine of graines)for(const vent of [-1,0,1])verifier(creer({graine,niveau,saison,vent}),niveau,saison,poste.placement);
});
test('laurier-rose : déterminisme inter-VM, options immuables et variations',()=>{
  const a=charger(),b=charger();for(const niveau of [0,1]){const hs=new Set();for(const graine of graines){const o=Object.freeze({graine,niveau,saison:'ete',vent:.4});const h=hash(a.creer(o));hs.add(h);a.creer({graine:99,niveau:1-niveau});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);assert.notEqual(hash(a.creer({...o,vent:0})),h);}assert.equal(hs.size,graines.length);}
  for(const niveau of [0,1]){const hashes=saisons.map(saison=>hash(a.creer({niveau,saison})));assert.equal(new Set(hashes).size,4);}
  const h=hash(a.creer());for(const o of [null,undefined,{},false,{graine:NaN},{graine:Infinity},{saison:'invalide'},{vent:NaN},{niveau:'1'}])assert.equal(hash(a.creer(o)),h);
  const p=a.creer(),q=a.creer();p[0].couleur[0]=99;p[0].tri[0][0][0]=99;assert.equal(hash(q),h);assert.equal(hash(a.creer()),h);
});
