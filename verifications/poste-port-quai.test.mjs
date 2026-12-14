import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
const source=readFileSync(new URL('../src/poste/port-quai.js',import.meta.url),'utf8');
const script=new vm.Script(source);
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const graines=[0,1,46,-17,0xffffffff,'Atlantique',''];
const saisons=['printemps','ete','automne','hiver'];
const matieres=new Set([1.125,1.25,7,7.125,7.25,7.375,16,17,18.125,23,26,27,28,29.125]);
function charger(){const interdit=()=>{throw Error('dépendance interdite');};const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});const temoin={};const c=vm.createContext({BITUME:{poste:{temoin}},Math:math,Date:interdit,fetch:interdit,Image:interdit,require:interdit},{codeGeneration:{strings:false,wasm:false}});script.runInContext(c,{timeout:1000});assert.equal(c.BITUME.poste.temoin,temoin);assert.deepEqual(Object.keys(c.BITUME.poste).sort(),['port-quai','temoin']);return c.BITUME.poste['port-quai'];}
function verifier(ps,n){let count=0,min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];const noms=new Set();assert.ok(ps.length>0&&ps.length<=14);
  for(const p of ps){assert.match(p.nom,/^poste-port-quai-/);assert.equal(p.groupe,'port-quai');assert.ok(!noms.has(p.nom));noms.add(p.nom);assert.ok(matieres.has(p.mat));assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));assert.ok(p.tri.length);count+=p.tri.length;
    const edges=new Map();let volume=0;for(const t of p.tri){assert.equal(t.length,6);for(let i=0;i<6;i++){assert.equal(t[i].length,3);assert.ok(t[i].every(Number.isFinite));if(i<3)for(let k=0;k<3;k++){min[k]=Math.min(min[k],t[i][k]);max[k]=Math.max(max[k],t[i][k]);}else assert.ok(Math.abs(Math.hypot(...t[i])-1)<1e-6);}
      const [a,b,c,na,nb,nc]=t,f=cross(sub(b,a),sub(c,a));assert.ok(Math.hypot(...f)>1e-12,p.nom);for(const q of [na,nb,nc])assert.ok(dot(f,q)>1e-12,p.nom+' normale extérieure');volume+=dot(a,cross(b,c))/6;
      for(let i=0;i<3;i++){const u=JSON.stringify(t[i]),v=JSON.stringify(t[(i+1)%3]),key=u<v?u+'|'+v:v+'|'+u;const e=edges.get(key)||[0,0];e[0]++;e[1]+=u<v?1:-1;edges.set(key,e);}}
    assert.ok(volume>0,p.nom+' volume positif');for(const [nombre,sens] of edges.values()){assert.equal(nombre,2,p.nom+' arête fermée');assert.equal(sens,0,p.nom+' arête orientée');}}
  assert.ok(count<=(n?700:6400),String(count));for(const k of ['fer','bouee','algue','couronne','humide','corde'])assert.ok(noms.has('poste-port-quai-'+k));assert.ok(Math.abs(min[0]+4)<1e-8&&Math.abs(max[0]-4)<1e-8,'longueur 8 m');assert.ok(Math.abs(min[1])<1e-8&&max[1]<2.2&&max[1]>2,'cotes verticales');assert.ok(min[2]>=-1.66&&max[2]<=2.17,'largeur');return count;}
test('enveloppe, placement et autonomie',()=>{const p=charger();assert.equal(p.placement.raccord,8);assert.equal(p.placement.pas,8);assert.equal(p.placement.souplesse,0);assert.ok(p.placement.rayon>=4.5);assert.ok(Buffer.byteLength(source)<=14000);assert.doesNotMatch(source,/\bMath\s*\.\s*random|\bDate\b|\b(?:document|window|fetch|require|XMLHttpRequest)\b/);});
for(const niveau of [0,1])test('géométrie, normales, volumes, cotes et budgets LOD '+niveau,()=>{const p=charger();for(const graine of graines)for(const saison of saisons)verifier(p.creer({graine,niveau,saison}),niveau);});
test('déterminisme, saisons et replis',()=>{const p=charger(),q=charger();for(const niveau of [0,1]){const opt=Object.freeze({graine:46,niveau});const a=hash(p.creer(opt));assert.equal(a,hash(p.creer({...opt,saison:'automne'})));assert.notEqual(a,hash(p.creer({...opt,saison:'hiver'})));assert.notEqual(a,hash(p.creer({...opt,graine:47})));assert.equal(a,hash(q.creer(opt)));assert.equal(a,hash(p.creer(opt)));assert.equal(a,hash(p.creer({niveau,graine:NaN,saison:'invalide'})));}assert.equal(hash(p.creer()),hash(p.creer(null)));});
test('raccord : profil identique à x=-4 et x=4, entre graines',()=>{const p=charger();for(const niveau of [0,1]){const profil=(ps,x)=>Array.from(new Set(ps.flatMap(p=>p.tri.flatMap(t=>t.slice(0,3))).filter(v=>v[0]===x).map(v=>JSON.stringify(v.slice(1))))).sort();const a=p.creer({graine:1,niveau}),b=p.creer({graine:46,niveau});assert.deepEqual(profil(a,-4),profil(a,4));assert.deepEqual(profil(a,-4),profil(b,4));}});
