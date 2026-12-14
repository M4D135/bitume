import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='echappement-chrome-d';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/'+nom+'.js'});
const graines=[0,1,600,20261214,-17,0x7fffffff,0xffffffff,'ferro','',42];
const matieres=new Set([1.125,1.25,7,7.125,7.25,7.375,16,17,18.125,23,27,26,28,29.125]);
const empreinte=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
function charger(){
  const interdit=n=>()=>{throw Error('Dépendance interdite : '+n);};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit('Math.random')});
  const temoin=Object.freeze({intact:true});
  const c=vm.createContext({Math:Object.freeze(math),BITUME:{poste:{temoin},temoin},Date:interdit('Date'),fetch:interdit('fetch'),XMLHttpRequest:interdit('XMLHttpRequest'),WebSocket:interdit('WebSocket'),Image:interdit('Image'),require:interdit('require'),performance:Object.freeze({now:interdit('performance.now')}),crypto:Object.freeze({getRandomValues:interdit('crypto.getRandomValues')})},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(c,{timeout:1000});
  assert.equal(c.BITUME.temoin,temoin);assert.equal(c.BITUME.poste.temoin,temoin);
  assert.equal(typeof c.BITUME.poste[nom]?.creer,'function');
  return {c,creer(o){c.options=o;try{return vm.runInContext('BITUME.poste["'+nom+'"].creer(options)',c,{timeout:2000});}finally{delete c.options;}}};
}
// La coque creuse est répartie en matières. Vérifier le volume sur l'union
// des matières, sans les décalques géométriques superficiels de patine.
function verifierVolumes(tris,niveau){
  const edges=new Map(),parents=tris.map((_,i)=>i),ids=new Map();
  const root=i=>{while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;};
  const id=p=>{const k=JSON.stringify(p);if(!ids.has(k))ids.set(k,ids.size);return ids.get(k);};
  tris.forEach((tri,i)=>{
    const v=tri.slice(0,3).map(id);
    for(let j=0;j<3;j++){
      const a=v[j],b=v[(j+1)%3],k=Math.min(a,b)+','+Math.max(a,b);
      if(!edges.has(k))edges.set(k,[]);const e=edges.get(k);
      if(e.length)parents[root(i)]=root(e[0][0]);e.push([i,a<b?1:-1]);
    }
  });
  for(const e of edges.values()){assert.equal(e.length,2,'arête fermée');assert.equal(e[0][1]+e[1][1],0,'arête orientée');}
  const volumes=new Map();
  tris.forEach((tri,i)=>{const k=root(i);if(!volumes.has(k))volumes.set(k,{o:tri[0],v:0});const p=volumes.get(k),[a,b,c]=tri.slice(0,3).map(v=>sub(v,p.o));p.v+=dot(a,cross(b,c))/6;});
  assert.equal(volumes.size,niveau===0?6:2,'deux tubes, deux colliers et deux fixations au LOD0');
  for(const {v} of volumes.values())assert.ok(v>0,'volume orienté vers extérieur');
}
function verifier(pieces,niveau){
  assert.ok(Array.isArray(pieces)&&pieces.length>0&&pieces.length<=14);
  const noms=new Set(),min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity],vol=[];
  let total=0,lisses=0;
  for(const p of pieces){
    assert.match(p.nom,/^poste-echappement-chrome-d-.+$/);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,nom);assert.ok(matieres.has(p.mat));
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    assert.ok(Array.isArray(p.tri)&&p.tri.length>0);total+=p.tri.length;
    for(const t of p.tri){
      assert.equal(t.length,6);for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite),'ni NaN ni infini');}
      for(const v of t.slice(0,3))for(let i=0;i<3;i++){min[i]=Math.min(min[i],v[i]);max[i]=Math.max(max[i],v[i]);}
      const [a,b,c,...ns]=t,n=cross(sub(b,a),sub(c,a)),area=Math.hypot(...n);
      assert.ok(area>1e-12,'triangle non dégénéré');
      for(const v of ns){assert.ok(Math.abs(Math.hypot(...v)-1)<1e-6,'normale unitaire');assert.ok(dot(n,v)/area>1e-8,'normale côté extérieur : '+p.nom);}
      if(ns[0].some((v,i)=>Math.abs(v-ns[1][i])>1e-5))lisses++;
      if(!/-(rayure|poussiere)$/.test(p.nom))vol.push(t);
    }
  }
  assert.ok(total<=(niveau===0?4500:700));assert.ok(lisses>0);
  assert.ok(Math.abs(min[0]+.3)<1e-9&&Math.abs(max[0]-.3)<1e-9,'longueur 0,60 m');
  assert.ok(Math.abs(min[1])<1e-9&&max[1]>.14&&max[1]<.18,'ancrage et hauteur');
  assert.ok(min[2]>-.20&&max[2]<.20&&max[2]-min[2]>.34,'encombrement transversal');
  for(const k of ['chrome','bleu','suie','suieBord','levre','collier'])assert.ok(noms.has('poste-'+nom+'-'+k));
  if(!niveau)for(const k of ['soudure','fixation','poussiere','rayure'])assert.ok(noms.has('poste-'+nom+'-'+k));
  // Deux bouches annulaires à x=-.30 ; rayon extérieur 42 mm, aucune face au centre.
  const bouts=pieces.flatMap(p=>p.tri).filter(t=>t.slice(0,3).every(v=>Math.abs(v[0]+.30)<1e-9));
  assert.equal(bouts.length,4*(niveau===0?24:10));
  for(const t of bouts){const s=Math.sign(t[0][2]);for(const v of t.slice(0,3)){assert.equal(Math.sign(v[2]),s);const r=Math.hypot(v[1]-.042,v[2]-s*.119);assert.ok(r>.035&&r<=.042+1e-9);}for(const n of t.slice(3))assert.ok(n[0]<-.99999);}
  verifierVolumes(vol,niveau);return total;
}
test('registre isolé, enveloppe, taille et placement',()=>{
  const {c,creer}=charger();assert.deepEqual(Object.keys(c.BITUME).sort(),['poste','temoin']);assert.deepEqual(Object.keys(c.BITUME.poste).sort(),[nom,'temoin'].sort());
  const p=c.BITUME.poste[nom].placement;assert.equal(p.souplesse,0);assert.equal(p.raccord,0);assert.ok(p.rayon>=.34&&p.pas>=.6);assert.ok(p.recul.length===2&&p.recul.every(Number.isFinite));
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');
  assert.doesNotMatch(code,/\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require|importScripts|Date)\b|\bMath\s*\.\s*random|\bimport\s*\(|\bexport\s/);
  verifier(creer(),0);
});
for(const niveau of [0,1])test('géométrie, normales, cotes, bouches et budget LOD '+niveau,()=>{const {creer}=charger();for(const graine of graines)verifier(creer({graine,niveau}),niveau);});
test('déterminisme, saisons sans effet sur le métal, graines et repli',()=>{
  const a=charger(),b=charger();
  for(const niveau of [0,1]){
    const hashes=new Set();for(const graine of graines){const o=Object.freeze({graine,niveau}),h=empreinte(a.creer(o));hashes.add(h);a.creer({graine:3,niveau:1-niveau});assert.equal(empreinte(a.creer(o)),h);assert.equal(empreinte(b.creer(o)),h);for(const saison of ['printemps','ete','automne','hiver'])assert.equal(empreinte(a.creer({...o,saison,vent:.9})),h);}
    assert.equal(hashes.size,graines.length);
  }
  const h=empreinte(a.creer());for(const o of [undefined,null,false,0,'',{}])assert.equal(empreinte(a.creer(o)),h);
  for(const graine of [undefined,null,NaN,Infinity,-Infinity,{},[]])assert.equal(empreinte(a.creer({graine})),h);
  for(const niveau of [undefined,null,0,-1,2,'1',NaN,Infinity])assert.equal(empreinte(a.creer({niveau})),h);
});
test('LOD réduit, tableaux indépendants',()=>{const {creer}=charger();const a=creer({graine:600}),b=creer({graine:600}),h=empreinte(b);assert.ok(verifier(creer({niveau:1}),1)<verifier(b,0));a[0].tri[0][0][0]=42;a[0].couleur[0]=42;assert.equal(empreinte(b),h);assert.equal(empreinte(creer({graine:600})),h);});
