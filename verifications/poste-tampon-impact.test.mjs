import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source=readFileSync(new URL('../src/poste/tampon-impact.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/tampon-impact.js'});
const graines=[0,1,219,20261214,-17,0x7fffffff,0xffffffff,'choc','',NaN];
const empreinte=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
function charger(){
  const interdit=()=>{throw Error('dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const c=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,performance:{now:interdit},fetch:interdit,require:interdit,Image:interdit,WebSocket:interdit,XMLHttpRequest:interdit},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(c,{timeout:1000});
  assert.equal(c.BITUME.temoin,temoin);assert.equal(c.BITUME.poste.temoin,temoin);
  return {c,creer(o){c.o=o;try{return vm.runInContext("BITUME.poste['tampon-impact'].creer(o)",c,{timeout:2000});}finally{delete c.o;}}};
}
function volumes(p){
  const ids=new Map(),edges=new Map(),parents=p.tri.map((_,i)=>i);
  const root=i=>{while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;};
  const id=v=>{const k=JSON.stringify(v);if(!ids.has(k))ids.set(k,ids.size);return ids.get(k);};
  p.tri.forEach((t,i)=>{const a=t.slice(0,3).map(id);for(let j=0;j<3;j++){
    const u=a[j],v=a[(j+1)%3],k=Math.min(u,v)+','+Math.max(u,v),e=edges.get(k)||[];
    if(e.length)parents[root(i)]=root(e[0][0]);e.push([i,u<v?1:-1]);edges.set(k,e);
  }});
  for(const e of edges.values()){assert.equal(e.length,2,p.nom+' arête fermée');assert.equal(e[0][1]+e[1][1],0,p.nom+' orientation');}
  const comp=new Map();p.tri.forEach((t,i)=>{const k=root(i);if(!comp.has(k))comp.set(k,{o:t[0],v:0});const q=comp.get(k);const [a,b,c]=t.slice(0,3).map(v=>sub(v,q.o));q.v+=dot(a,cross(b,c))/6;});
  for(const q of comp.values())assert.ok(q.v>0,p.nom+' volume positif');
}
function verifier(ps,niveau){
  assert.ok(Array.isArray(ps)&&ps.length>0&&ps.length<=14);
  const noms=new Set(),mats=new Set(),min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];let total=0,lisses=0;
  for(const p of ps){
    assert.match(p.nom,/^poste-tampon-impact-/);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,'tampon-impact');assert.ok([1.125,1.25,7,7.125,7.375].includes(p.mat));mats.add(p.mat);
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(x=>Number.isFinite(x)&&x>=0&&x<=1));assert.ok(p.tri.length>0);total+=p.tri.length;
    for(const t of p.tri){
      assert.equal(t.length,6);for(const [i,v] of t.entries()){
        assert.equal(v.length,3);assert.ok(v.every(Number.isFinite),p.nom+' valeur finie');
        if(i<3)for(let k=0;k<3;k++){min[k]=Math.min(min[k],v[k]);max[k]=Math.max(max[k],v[k]);}
        else assert.ok(Math.abs(Math.hypot(...v)-1)<1e-6,p.nom+' normale unitaire');
      }
      const face=cross(sub(t[1],t[0]),sub(t[2],t[0])),a=Math.hypot(...face);assert.ok(a>1e-12,p.nom+' aire positive');
      for(const v of t.slice(3))assert.ok(dot(v,face)/a>1e-8,p.nom+' normale extérieure');
      if(t[3].some((v,i)=>Math.abs(v-t[4][i])>1e-6))lisses++;
    }
    volumes(p);
  }
  assert.ok(mats.has(1.125)&&mats.has(7.375)&&mats.has(7.125));assert.ok(lisses>0);
  assert.equal(total,niveau===1?92:800);assert.ok(total<=(niveau===1?100:800));
  assert.ok(Math.abs(max[2]-min[2]-.30)<1e-9);assert.ok(Math.abs(max[1]-.10)<1e-9);assert.ok(Math.abs(min[1])<1e-9);
  assert.ok(min[0]>=-.052&&max[0]<=.05&&max[0]-min[0]>.075);
}
test('registre isolé, placement et source autonome',()=>{
  const {c,creer}=charger();assert.deepEqual(Object.keys(c.BITUME).sort(),['poste','temoin']);assert.deepEqual(Object.keys(c.BITUME.poste).sort(),['tampon-impact','temoin']);
  const p=c.BITUME.poste['tampon-impact'].placement;assert.equal(p.raccord,0);assert.equal(p.souplesse,0);assert.ok(p.rayon>=.15&&p.pas>=.30);assert.equal(p.recul.length,2);
  assert.ok(Buffer.byteLength(source)<=14000);const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');assert.doesNotMatch(code,/\b(?:Date|document|window|fetch|XMLHttpRequest|WebSocket|Image|require)\b|\bMath\s*\.\s*random\b/);
  verifier(creer(),0);
});
for(const niveau of [0,1])test('géométrie, cotes, volumes et budget LOD '+niveau,()=>{
  const {creer}=charger();for(const graine of graines)for(const deformation of [0,.55,1])verifier(creer({graine,niveau,deformation}),niveau);
});
test('déterminisme, isolation et graines distinctes',()=>{
  const a=charger(),b=charger();for(const niveau of [0,1]){
    const hs=new Set();for(const graine of graines.slice(0,-1)){const o=Object.freeze({graine,niveau});const p=a.creer(o),h=empreinte(p);hs.add(h);a.creer({graine:17,niveau:1-niveau});assert.equal(empreinte(a.creer(o)),h);assert.equal(empreinte(b.creer(o)),h);p[0].tri[0][0][0]=42;p[0].couleur[0]=42;assert.equal(empreinte(a.creer(o)),h);}assert.equal(hs.size,graines.length-1);
  }
});
test('pièce non végétale : saisons et vent sans effet ; replis et déformation bornée',()=>{
  const {creer}=charger();for(const niveau of [0,1]){
    const h=empreinte(creer({niveau}));for(const saison of ['printemps','ete','automne','hiver'])assert.equal(empreinte(creer({niveau,saison,vent:1})),h);
    for(const graine of [undefined,null,NaN,Infinity,{},[]])assert.equal(empreinte(creer({niveau,graine})),h);
    for(const deformation of [undefined,null,NaN,Infinity,'1'])assert.equal(empreinte(creer({niveau,deformation})),h);
    assert.equal(empreinte(creer({niveau,deformation:-5})),empreinte(creer({niveau,deformation:0})));
    assert.equal(empreinte(creer({niveau,deformation:5})),empreinte(creer({niveau,deformation:1})));
    assert.notEqual(empreinte(creer({niveau,deformation:0})),empreinte(creer({niveau,deformation:1})));
  }
  for(const o of [undefined,null,false,0,'test',{}])assert.equal(empreinte(creer(o)),empreinte(creer()));
});
