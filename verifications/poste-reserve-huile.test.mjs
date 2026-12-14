import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source=readFileSync(new URL('../src/poste/reserve-huile.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/reserve-huile.js'});
const graines=[0,1,46,20261214,-17,0xffffffff,'huile',''];
const saisons=['printemps','ete','automne','hiver'];
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const proche=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,a+' != '+b);
function charger(){
  const interdit=nom=>()=>{throw new Error('Dépendance interdite : '+nom);};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit('Math.random')});
  const temoin=Object.freeze({intact:true});
  const c=vm.createContext({Math:Object.freeze(math),BITUME:{poste:{temoin},temoin},Date:interdit('Date'),fetch:interdit('fetch'),XMLHttpRequest:interdit('XHR'),Image:interdit('Image'),require:interdit('require'),performance:{now:interdit('performance.now')}},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(c,{timeout:1000});
  assert.equal(c.BITUME.temoin,temoin);assert.equal(c.BITUME.poste.temoin,temoin);
  const poste=c.BITUME.poste['reserve-huile'];
  return {c,poste,creer(options){c.options=options;try{return vm.runInContext("BITUME.poste['reserve-huile'].creer(options)",c,{timeout:2000});}finally{delete c.options;}}};
}
function bornes(pieces){
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
  for(const p of pieces)for(const t of p.tri)for(const v of t.slice(0,3))for(let j=0;j<3;j++){min[j]=Math.min(min[j],v[j]);max[j]=Math.max(max[j],v[j]);}
  return {min,max};
}
function volumes(p){
  const ids=new Map(),edges=new Map(),parents=p.tri.map((_,i)=>i);
  const root=i=>{while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;};
  const id=v=>{const k=JSON.stringify(v);if(!ids.has(k))ids.set(k,ids.size);return ids.get(k);};
  p.tri.forEach((t,i)=>{const a=t.slice(0,3).map(id);for(let j=0;j<3;j++){
    const u=a[j],v=a[(j+1)%3],k=Math.min(u,v)+','+Math.max(u,v),sens=u<v?1:-1;
    if(!edges.has(k))edges.set(k,[]);const e=edges.get(k);if(e.length)parents[root(i)]=root(e[0].i);e.push({i,sens});
  }});
  for(const e of edges.values()){assert.equal(e.length,2,p.nom+' arête fermée');assert.equal(e[0].sens+e[1].sens,0,p.nom+' arête orientée');}
  const comps=new Map();p.tri.forEach((t,i)=>{const k=root(i);if(!comps.has(k))comps.set(k,{o:t[0],v:0});const q=comps.get(k),[a,b,c]=t.slice(0,3).map(v=>sub(v,q.o));q.v+=dot(a,cross(b,c))/6;});
  for(const q of comps.values())assert.ok(q.v>0,p.nom+' volume positif');
  return comps.size;
}
function verifier(pieces,niveau){
  assert.ok(Array.isArray(pieces)&&pieces.length>=4&&pieces.length<=14);
  const noms=new Set();let total=0,lisses=0;
  for(const p of pieces){
    assert.match(p.nom,/^poste-reserve-huile-.+$/);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,'reserve-huile');assert.ok([1.125,1.25,17,7.25].includes(p.mat));
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(x=>Number.isFinite(x)&&x>=0&&x<=1));
    assert.ok(p.tri.length);total+=p.tri.length;
    for(const t of p.tri){
      assert.equal(t.length,6);for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      const [a,b,c,na,nb,nc]=t,f=cross(sub(b,a),sub(c,a)),aire=Math.hypot(...f);
      assert.ok(aire>1e-12,p.nom+' triangle non dégénéré');
      for(const n of [na,nb,nc]){proche(Math.hypot(...n),1);assert.ok(dot(f,n)/aire>1e-8,p.nom+' normale sortante');}
      if(Math.hypot(...sub(na,nb))>1e-5)lisses++;
    }
    const composants=volumes(p);if(p.nom.endsWith('durites-noires'))assert.equal(composants,2);
  }
  assert.ok(total<=(niveau===0?1200:160));assert.ok(lisses>0);
  const cuve=pieces.find(p=>p.nom.endsWith('-cuve'));assert.equal(cuve.mat,1.25);
  const b=bornes([cuve]);proche(b.min[1],0);proche(b.max[1],.3);proche(b.max[0]-b.min[0],.2);proche(b.max[2]-b.min[2],.2);
  const tout=bornes(pieces);assert.ok(tout.min[1]>=0&&tout.max[1]<=.34);assert.ok(tout.max[0]<=.18&&tout.min[0]>=-.18);
  const cap=pieces.find(p=>p.nom.endsWith('bouchon-orange'));assert.ok(cap.couleur[0]>.8&&cap.couleur[1]>.08&&cap.couleur[2]<.03);assert.ok(bornes([cap]).max[1]>.3);
  const jauge=pieces.find(p=>p.nom.endsWith('jauge-vissee'));assert.ok(bornes([jauge]).max[1]>.32);
  assert.equal(pieces.find(p=>p.nom.endsWith('durites-noires')).mat,7.25);
  return total;
}
test('registre autonome, placement et taille',()=>{
  const {c,poste,creer}=charger();assert.deepEqual(Object.keys(c.BITUME).sort(),['poste','temoin']);assert.deepEqual(Object.keys(c.BITUME.poste).sort(),['reserve-huile','temoin']);
  assert.ok(Buffer.byteLength(source)<=14000);const p=poste.placement;assert.equal(p.recul.length,2);assert.ok(p.recul[0]>=0&&p.recul[1]>=p.recul[0]&&p.pas>0&&p.rayon>=.18);assert.equal(p.souplesse,0);assert.equal(p.raccord,0);
  assert.equal(hash(creer()),hash(creer({})));const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');assert.doesNotMatch(code,/\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require|Date)\b|\bMath\s*\.\s*random|\b(?:import|export)\s/);
});
for(const niveau of [0,1])test('géométrie, normales, cotes, volumes et budget LOD '+niveau,()=>{const {creer}=charger();for(const graine of graines)verifier(creer({niveau,graine}),niveau);});
test('déterminisme, saisons et vent sans effet mécanique',()=>{
  const a=charger(),b=charger();for(const niveau of [0,1])for(const graine of graines){const o=Object.freeze({niveau,graine}),h=hash(a.creer(o));a.creer({niveau:1-niveau,graine:'autre'});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);for(const saison of saisons)assert.equal(hash(a.creer({...o,saison,vent:1})),h);}
});
test('replis hors domaine, graine et simplification',()=>{
  const {creer}=charger();const h=hash(creer());for(const o of [null,false,0,'huile',{}])assert.equal(hash(creer(o)),h);for(const graine of [null,NaN,Infinity,{},[]])assert.equal(hash(creer({graine})),h);for(const niveau of [null,-1,2,'1',NaN])assert.equal(hash(creer({niveau})),h);
  for(const niveau of [0,1])assert.notEqual(hash(creer({graine:1,niveau})),hash(creer({graine:20261214,niveau})));
  assert.ok(verifier(creer({niveau:1}),1)<verifier(creer({niveau:0}),0));
});
test('créations indépendantes',()=>{const {creer}=charger();for(const niveau of [0,1]){const a=creer({niveau}),b=creer({niveau}),h=hash(b);a[0].couleur[0]=5;a[0].tri[0][0][0]=5;a[0].tri[0][3][0]=5;assert.equal(hash(b),h);assert.equal(hash(creer({niveau})),h);}});
