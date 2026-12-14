import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='pedale-embrayage';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source);
const hash=p=>createHash('sha256').update(JSON.stringify(p)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const matieres=new Set([1.125,1.25,7,7.125,7.25,7.375,16,17,18.125,23,27,28,29.125]);
function charger(){
  const interdit=()=>{throw Error('dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const c=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,fetch:interdit,Image:interdit,require:interdit},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(c,{timeout:1000});
  assert.equal(c.BITUME.temoin,temoin);assert.equal(c.BITUME.poste.temoin,temoin);
  assert.equal(Object.keys(c.BITUME.poste).length,2);
  return c.BITUME.poste[nom];
}
function bornes(pieces){
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
  for(const p of pieces)for(const t of p.tri)for(const v of t.slice(0,3))for(let i=0;i<3;i++){
    min[i]=Math.min(min[i],v[i]);max[i]=Math.max(max[i],v[i]);
  }
  return {min,max};
}
function verifier(pieces,niveau){
  assert.ok(pieces.length>0&&pieces.length<=14);
  const names=new Set();let lisses=0,triangles=0;
  for(const p of pieces){
    assert.match(p.nom,/^poste-pedale-embrayage-.+$/);assert.ok(!names.has(p.nom));names.add(p.nom);
    assert.equal(p.groupe,nom);assert.ok(matieres.has(p.mat));
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    assert.ok(p.tri.length);triangles+=p.tri.length;
    const aretes=new Map(),vertices=new Map(),parents=p.tri.map((_,i)=>i);
    const racine=i=>{while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;};
    const id=v=>{const k=JSON.stringify(v);if(!vertices.has(k))vertices.set(k,vertices.size);return vertices.get(k);};
    for(const [index,t] of p.tri.entries()){
      assert.equal(t.length,6);for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      const [a,b,c,...ns]=t,n=cross(sub(b,a),sub(c,a)),aire=Math.hypot(...n);
      assert.ok(aire>1e-12,p.nom+' : triangle dégénéré');
      for(const v of ns){assert.ok(Math.abs(Math.hypot(...v)-1)<1e-6);assert.ok(dot(v,n)/aire>1e-8,p.nom+' : normale inversée');}
      if(ns[0].some((v,i)=>Math.abs(v-ns[1][i])>1e-5))lisses++;
      const ids=t.slice(0,3).map(id);
      for(let i=0;i<3;i++){
        const a=ids[i],b=ids[(i+1)%3],k=Math.min(a,b)+','+Math.max(a,b);
        if(!aretes.has(k))aretes.set(k,[]);
        const e=aretes.get(k);if(e.length)parents[racine(index)]=racine(e[0][0]);e.push([index,a<b?1:-1]);
      }
    }
    for(const e of aretes.values()){assert.equal(e.length,2,p.nom+' : arête ouverte');assert.equal(e[0][1]+e[1][1],0,p.nom+' : arête orientée');}
    const volumes=new Map();
    p.tri.forEach((t,i)=>{const k=racine(i);if(!volumes.has(k))volumes.set(k,{o:t[0],v:0});const q=volumes.get(k);const [a,b,c]=t.slice(0,3).map(v=>sub(v,q.o));q.v+=dot(a,cross(b,c))/6;});
    for(const q of volumes.values())assert.ok(q.v>0,p.nom+' : volume orienté vers extérieur');
  }
  assert.ok(lisses>0);assert.ok(triangles<=(niveau===1?500:4500));
  const patin=pieces.find(p=>p.nom.endsWith('-patin'));assert.ok(patin);
  const {min,max}=bornes([patin]);assert.ok(Math.abs(max[1]-min[1]-.09)<1e-9);assert.ok(Math.abs(max[2]-min[2]-.07)<1e-9);
  const b=bornes(pieces);assert.ok(Math.abs(b.min[1])<1e-9);assert.ok(b.max[1]<.14&&b.max[0]<.10);
  for(const suffixe of ['ressort-helicoidal','ecrou-hexagonal','contact','usure-polie','axe'])assert.ok(names.has('poste-'+nom+'-'+suffixe));
  return triangles;
}
test('registre autonome, taille et placement',()=>{
  const p=charger();assert.equal(typeof p.creer,'function');assert.ok(Buffer.byteLength(source)<=14000);
  const {recul,pas,souplesse,rayon,raccord}=p.placement;
  assert.equal(recul.length,2);assert.ok(recul[0]>=0&&recul[1]>=recul[0]);assert.ok(pas>0&&souplesse===0&&rayon>0&&raccord===0);
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');
  assert.doesNotMatch(code,/\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require|Date)\b|\bMath\s*\.\s*random|\bimport\s*(?:\(|['"{*])/);
});
for(const niveau of [0,1])test('géométrie, normales, volumes, cotes et budget LOD '+niveau,()=>{
  const p=charger();for(const graine of [0,1,253,-17,0xffffffff,'embrayage','',NaN,Infinity])verifier(p.creer({graine,niveau}),niveau);
});
test('déterminisme, saisons neutres, repli et absence de partage mutable',()=>{
  const a=charger(),b=charger();
  for(const niveau of [0,1]){
    const o=Object.freeze({niveau,graine:253}),p=a.creer(o),h=hash(p);
    for(const saison of ['printemps','ete','automne','hiver'])assert.equal(hash(a.creer({...o,saison,vent:1})),h);
    assert.notEqual(hash(a.creer({...o,graine:1})),h);
    assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);
    p[0].tri[0][0][0]=42;p[0].couleur[0]=42;assert.equal(hash(a.creer(o)),h);
  }
  const def=hash(a.creer());for(const o of [null,false,0,{}, {graine:NaN},{graine:Infinity},{niveau:'1'}])assert.equal(hash(a.creer(o)),def);
  assert.ok(verifier(a.creer({niveau:1}),1)<verifier(a.creer({niveau:0}),0));
});
