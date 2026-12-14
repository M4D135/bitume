import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import test from 'node:test';
import vm from 'node:vm';
const nom='ligne-blanche-e', source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source), empreinte=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]), cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]], dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const graines=[0,1,664,-17,0xffffffff,20261214,'route','',NaN,Infinity];
function charger(){const interdit=()=>{throw Error('dépendance interdite');},math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});const contexte=vm.createContext({BITUME:{poste:{temoin:1}},Math:math,Date:interdit,fetch:interdit,Image:interdit,require:interdit},{codeGeneration:{strings:false,wasm:false}});script.runInContext(contexte);assert.equal(contexte.BITUME.poste.temoin,1);return contexte.BITUME.poste[nom];}
function verifier(pieces,niveau){
  let count=0,min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity],lisse=false;const noms=new Set();
  assert.ok(pieces.length>=2&&pieces.length<=14);
  for(const p of pieces){assert.ok(p.nom.startsWith('poste-'+nom+'-')&&!noms.has(p.nom));noms.add(p.nom);assert.equal(p.groupe,nom);assert.ok([18.125,23].includes(p.mat));assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    const edges=new Map();let volume=0;
    for(const t of p.tri){count++;assert.equal(t.length,6);for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}const [a,b,c,...ns]=t,f=cross(sub(b,a),sub(c,a)),aire=Math.hypot(...f);assert.ok(aire>1e-12);for(const n of ns){assert.ok(Math.abs(Math.hypot(...n)-1)<1e-8);assert.ok(dot(f,n)/aire>1e-8);}if(ns.some(n=>Math.hypot(...sub(n,ns[0]))>1e-5))lisse=true;
      volume+=dot(a,cross(b,c))/6;
      for(const v of [a,b,c])for(let i=0;i<3;i++){min[i]=Math.min(min[i],v[i]);max[i]=Math.max(max[i],v[i]);}
      for(const [u,v] of [[a,b],[b,c],[c,a]]){const x=JSON.stringify(u),y=JSON.stringify(v),key=x<y?x+'|'+y:y+'|'+x;const e=edges.get(key)||[0,0];e[0]++;e[1]+=x<y?1:-1;edges.set(key,e);}
    }assert.ok(volume>0,p.nom);for(const [n,s] of edges.values()){assert.equal(n,2,p.nom);assert.equal(s,0,p.nom);}
  }
  assert.equal(count,niveau===1?120:900);assert.ok(count<=(niveau===1?125:900));assert.ok(lisse);assert.deepEqual(min,[-2,0,-.075]);assert.deepEqual(max,[2,.003,.075]);return count;
}
test('registre isolé, taille et placement',()=>{const p=charger();assert.equal(typeof p.creer,'function');assert.ok(Buffer.byteLength(source)<=14000);assert.deepEqual(JSON.parse(JSON.stringify(p.placement)),{recul:[0,0],pas:4,souplesse:0,rayon:2.002,raccord:4});assert.doesNotMatch(source,/Math\.random|\bDate\b|\b(document|fetch|require|Image|import)\b/);});
for(const niveau of [0,1])test('géométrie fermée, normales, cotes et demi-budget LOD '+niveau,()=>{const p=charger();for(const graine of graines)verifier(p.creer({graine,niveau}),niveau);});
test('raccord exact entre graines et LOD',()=>{const p=charger();for(const graine of graines)for(const niveau of [0,1]){const blanc=p.creer({graine,niveau})[0];for(const x of [-2,2]){const profil=new Set(blanc.tri.flatMap(t=>t.slice(0,3)).filter(v=>v[0]===x).map(v=>JSON.stringify(v.slice(1))));assert.deepEqual([...profil].sort(),['[0,-0.075]','[0,0.075]','[0.003,-0.075]','[0.003,0.075]'].sort());}}});
test('déterminisme, diversité, saisons et absence de mutation',()=>{const p=charger(),q=charger();assert.equal(empreinte(p.creer()),empreinte(p.creer({graine:NaN})));for(const niveau of [0,1]){const hashes=new Set();for(const graine of graines.slice(0,8)){const o=Object.freeze({graine,niveau}),a=p.creer(o),h=empreinte(a);hashes.add(h);p.creer({graine:3,niveau:1-niveau});assert.equal(empreinte(q.creer(o)),h);for(const saison of ['printemps','ete','automne','hiver'])assert.equal(empreinte(p.creer({...o,saison,vent:1})),h);a[0].tri[0][0][0]=42;a[0].couleur[0]=42;assert.equal(empreinte(p.creer(o)),h);}assert.equal(hashes.size,8);}});
