import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='branche-tombee-d';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source);
const graines=[0,1,561,20261214,-17,0xffffffff,'branche sèche',''];
const saisons=['printemps','ete','automne','hiver'];
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((x,i)=>x-b[i]), dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
function charger(){const interdit=()=>{throw Error('dépendance interdite');};const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});const temoin={};const c=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,fetch:interdit,Image:interdit,require:interdit},{codeGeneration:{strings:false,wasm:false}});script.runInContext(c,{timeout:1000});assert.equal(c.BITUME.temoin,temoin);assert.equal(c.BITUME.poste.temoin,temoin);assert.equal(Object.keys(c.BITUME.poste).length,2);return c.BITUME.poste[nom];}
function verifier(pieces,niveau){assert.ok(Array.isArray(pieces)&&pieces.length<=14&&pieces.length>0);const noms=new Set(), min=[Infinity,Infinity,Infinity], max=[-Infinity,-Infinity,-Infinity], edges=new Map();let total=0,lisses=0,volume=0;
  for(const p of pieces){assert.match(p.nom,/^poste-branche-tombee-d-.+$/);assert.equal(p.groupe,nom);assert.ok(!noms.has(p.nom));noms.add(p.nom);assert.ok([26,27].includes(p.mat));assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(x=>Number.isFinite(x)&&x>=0&&x<=1));assert.ok(p.tri.length);total+=p.tri.length;
    for(const t of p.tri){assert.equal(t.length,6);for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}const [a,b,c,...ns]=t,n=cross(sub(b,a),sub(c,a)),area=Math.hypot(...n);assert.ok(area>1e-12,'triangle non dégénéré');for(const v of ns){assert.ok(Math.abs(Math.hypot(...v)-1)<1e-6,'normale unitaire');assert.ok(dot(v,n)>0,'normale extérieure');}if(ns.some(v=>Math.hypot(...sub(v,ns[0]))>1e-5))lisses++;
      for(const v of [a,b,c])for(let i=0;i<3;i++){min[i]=Math.min(min[i],v[i]);max[i]=Math.max(max[i],v[i]);}
      // Les matériaux peuvent partager les arêtes d'un même volume.
      const ids=[a,b,c].map(x=>JSON.stringify(x));for(let i=0;i<3;i++){const u=ids[i],v=ids[(i+1)%3],k=u<v?u+'|'+v:v+'|'+u,sign=u<v?1:-1;const old=edges.get(k)||[0,0];edges.set(k,[old[0]+1,old[1]+sign]);}volume+=dot(a,cross(b,c))/6;
    }
  }
  for(const [count,sens] of edges.values()){assert.equal(count,2,'arête fermée');assert.equal(sens,0,'orientation cohérente');}assert.ok(volume>0);assert.ok(lisses>0);assert.ok(total<=(niveau===1?300:1800));assert.ok(noms.has('poste-'+nom+'-bois'));assert.ok(pieces.some(p=>p.mat===27));assert.ok(Math.abs(max[0]-min[0]-2.4)<1e-8);assert.ok(Math.abs(min[1])<1e-8);assert.ok(max[1]>.19&&max[1]<.55);assert.ok(max[2]-min[2]>.5&&max[2]-min[2]<1.4);return total;}
test('enveloppe autonome, taille et placement',()=>{const p=charger(),d=p.placement;assert.ok(Buffer.byteLength(source)<=14000);assert.ok(d.recul[0]>=0&&d.recul[1]>=d.recul[0]);assert.ok(d.pas>0&&d.rayon>=1.2&&d.raccord===0&&d.souplesse>=0&&d.souplesse<=1);const code=source.replace(/\/\/[^\r\n]*|\/\*[\s\S]*?\*\//g,'');assert.doesNotMatch(code,/\b(?:Math\.random|Date|document|window|fetch|Image|require)\b/);});
for(const niveau of [0,1])test('géométrie, normales, cotes et budgets LOD '+niveau,()=>{const {creer}=charger();for(const graine of graines)for(const saison of saisons)verifier(creer({graine,niveau,saison}),niveau);});
test('déterminisme, saisons, LOD et repli',()=>{const a=charger(),b=charger();for(const niveau of [0,1]){for(const graine of graines){const o=Object.freeze({graine,niveau,saison:'automne'});const h=hash(a.creer(o));a.creer({graine:17,niveau:1-niveau});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);const feuilles=saisons.map(saison=>hash(a.creer({...o,saison}).filter(p=>p.mat===27)));assert.equal(new Set(feuilles).size,4);assert.equal(hash(a.creer({graine,niveau})),h);}const def=hash(a.creer({niveau}));for(const graine of [null,undefined,NaN,Infinity,{},[]])assert.equal(hash(a.creer({niveau,graine})),def);assert.equal(new Set(graines.map(graine=>hash(a.creer({graine,niveau})))).size,graines.length);}assert.ok(verifier(a.creer({niveau:1}),1)<verifier(a.creer({niveau:0}),0));assert.equal(hash(a.creer()),hash(a.creer(null)));});
test('créations indépendantes',()=>{const {creer}=charger(),a=creer(),b=creer(),h=hash(b);a[0].couleur[0]=1;a[0].tri[0][0][0]=42;assert.equal(hash(b),h);assert.equal(hash(creer()),h);});
