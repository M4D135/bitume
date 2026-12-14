import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='compte-tours-d';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source);
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const graines=[0,1,588,-17,0xffffffff,'ferro',''];
const compter=p=>p.reduce((s,v)=>s+v.tri.length,0);
function charger(){
  const interdit=()=>{throw Error('dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin={};const c=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,fetch:interdit,Image:interdit,require:interdit},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(c,{timeout:1000});
  assert.equal(c.BITUME.temoin,temoin);assert.equal(c.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(c.BITUME.poste).sort(),[nom,'temoin']);
  return c.BITUME.poste[nom];
}
function volumes(p){
  const edges=new Map(),vertices=new Map(),par=p.tri.map((_,i)=>i);
  function root(i){while(par[i]!==i){par[i]=par[par[i]];i=par[i];}return i;}
  function id(v){const k=JSON.stringify(v);if(!vertices.has(k))vertices.set(k,vertices.size);return vertices.get(k);}
  p.tri.forEach((tr,i)=>{
    const v=tr.slice(0,3).map(id);
    for(let k=0;k<3;k++){
      const a=v[k],b=v[(k+1)%3],key=Math.min(a,b)+','+Math.max(a,b);
      if(!edges.has(key))edges.set(key,[]);
      const e=edges.get(key);if(e.length)par[root(i)]=root(e[0][0]);e.push([i,a<b?1:-1]);
    }
  });
  for(const e of edges.values()){assert.equal(e.length,2,p.nom);assert.equal(e[0][1]+e[1][1],0,p.nom);}
  const vol=new Map();p.tri.forEach(([a,b,c],i)=>{const k=root(i);if(!vol.has(k))vol.set(k,{o:a,v:0});const e=vol.get(k);e.v+=dot(sub(a,e.o),cross(sub(b,e.o),sub(c,e.o)))/6;});
  for(const e of vol.values())assert.ok(e.v>0,p.nom+' : volume sortant');
  return vol.size;
}
function verifier(pieces,niveau){
  assert.ok(pieces.length<=14);assert.equal(new Set(pieces.map(p=>p.nom)).size,pieces.length);
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];let traits=0,lisses=0;
  for(const p of pieces){
    assert.ok(p.nom.startsWith('poste-'+nom+'-'));assert.equal(p.groupe,nom);
    assert.ok([1.125,1.25,7.25,7.375,17,18.125].includes(p.mat));
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));assert.ok(p.tri.length>0);
    for(const tr of p.tri){
      assert.equal(tr.length,6);
      for(const v of tr){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      for(const v of tr.slice(0,3))for(let i=0;i<3;i++){min[i]=Math.min(min[i],v[i]);max[i]=Math.max(max[i],v[i]);}
      const [a,b,c,na,nb,nc]=tr,n=cross(sub(b,a),sub(c,a)),area=Math.hypot(...n);
      assert.ok(area>1e-12,p.nom);
      for(const v of [na,nb,nc]){assert.ok(Math.abs(Math.hypot(...v)-1)<1e-7,p.nom);assert.ok(dot(n,v)/area>0,p.nom);}
      if(na.some((v,i)=>Math.abs(v-nb[i])>1e-5))lisses++;
    }
    const c=volumes(p);if(p.nom.includes('-traits-'))traits+=c;
  }
  assert.equal(traits,50);assert.ok(lisses>0);
  assert.ok(compter(pieces)<=(niveau?700:4500));
  assert.ok(Math.abs(min[1])<1e-8);assert.ok(Math.abs(max[1]-.11)<1e-8);
  assert.ok(Math.abs(max[2]-min[2]-.11)<1e-8);
  assert.ok(min[0]>=-.00301&&max[0]<=.03001);
  const verre=pieces.find(p=>p.nom.endsWith('-verre'));assert.ok(verre.alpha>0&&verre.alpha<.2);
  const xCentre=Math.min(...verre.tri.flatMap(t=>t.slice(0,3)).filter(v=>Math.hypot(v[1]-.055,v[2])<1e-8).map(v=>v[0]));
  const xBord=Math.min(...verre.tri.flatMap(t=>t.slice(0,3)).filter(v=>Math.hypot(v[1]-.055,v[2])>.049).map(v=>v[0]));
  assert.ok(xCentre<xBord-.0025,'verre réellement bombé');
  for(const suffixe of ['lunette','fond','aiguille','moyeu','verre'])assert.ok(pieces.some(p=>p.nom.endsWith('-'+suffixe)));
}
test('registre autonome, taille et placement',()=>{
  const m=charger();assert.equal(typeof m.creer,'function');assert.ok(Buffer.byteLength(source)<=14000);
  assert.equal(m.placement.rayon,.055);assert.equal(m.placement.souplesse,0);assert.equal(m.placement.raccord,0);
  assert.ok(m.placement.pas>=.11);assert.equal(m.placement.recul.length,2);
  assert.doesNotMatch(source.replace(/\/\/[^\n]*/g,''),/\b(?:document|window|fetch|Image|require|Date)\b|Math\.random/);
});
for(const niveau of [0,1])test('géométrie fermée, normales, 50 traits, cotes et budget LOD '+niveau,()=>{
  const m=charger();for(const graine of graines)verifier(m.creer({graine,niveau}),niveau);
});
test('déterminisme, saisons et entrées hors domaine',()=>{
  const m=charger(),m2=charger();assert.equal(hash(m.creer()),hash(m.creer({})));
  for(const niveau of [0,1]){
    for(const graine of graines){const o=Object.freeze({graine,niveau}),ref=hash(m.creer(o));m.creer({graine:42,niveau:1-niveau});assert.equal(hash(m.creer(o)),ref);assert.equal(hash(m2.creer(o)),ref);}
    for(const saison of ['printemps','ete','automne','hiver'])assert.equal(hash(m.creer({niveau,saison})),hash(m.creer({niveau})));
    for(const graine of [null,NaN,Infinity,{},[]])assert.equal(hash(m.creer({niveau,graine})),hash(m.creer({niveau})));
    assert.notEqual(hash(m.creer({niveau,graine:1})),hash(m.creer({niveau,graine:2})));
    const a=m.creer({niveau}),b=m.creer({niveau}),ref=hash(b);a[0].tri[0][0][0]=42;a[0].couleur[0]=42;assert.equal(hash(b),ref);assert.equal(hash(m.creer({niveau})),ref);
  }
  assert.ok(compter(m.creer({niveau:1}))<compter(m.creer()));
});
