import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
const nom='jante-sombre-a';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source);
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
function charger(){
  const interdit=()=>{throw new Error('Dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin={};const c=vm.createContext({BITUME:{poste:{temoin}},Math:math,Date:interdit,fetch:interdit,require:interdit,Image:interdit},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(c,{timeout:1000});assert.equal(c.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(c.BITUME.poste).sort(),[nom,'temoin']);
  return c.BITUME.poste[nom];
}
function verifier(pieces,niveau){
  assert.ok(pieces.length<=14&&pieces.length>=5);
  let total=0,lisses=0;const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity],noms=new Set();
  for(const p of pieces){
    assert.ok(p.nom.startsWith('poste-'+nom+'-'));assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,nom);assert.ok([1.125,7.375].includes(p.mat));
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    assert.ok(p.tri.length);total+=p.tri.length;
    const aretes=new Map();let volume=0;
    for(const t of p.tri){
      assert.equal(t.length,6);for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      const [a,b,c,...ns]=t,f=cross(sub(b,a),sub(c,a)),aire=Math.hypot(...f);
      assert.ok(aire>1e-12,p.nom+' : triangle dégénéré');
      for(const n of ns){assert.ok(Math.abs(Math.hypot(...n)-1)<1e-6);assert.ok(dot(f,n)/aire>1e-8,p.nom+' : normale inversée');}
      if(ns[0].some((v,i)=>Math.abs(v-ns[1][i])>1e-6))lisses++;
      for(const v of [a,b,c])for(let i=0;i<3;i++){min[i]=Math.min(min[i],v[i]);max[i]=Math.max(max[i],v[i]);}
      volume+=dot(a,cross(b,c))/6;
      for(let i=0;i<3;i++){
        const u=JSON.stringify(t[i]),v=JSON.stringify(t[(i+1)%3]),k=u<v?u+'|'+v:v+'|'+u;
        const e=aretes.get(k)||[0,0];e[0]++;e[1]+=u<v?1:-1;aretes.set(k,e);
      }
    }
    for(const e of aretes.values())assert.ok(e[0]===2&&e[1]===0,p.nom+' : arête ouverte ou inversée');
    assert.ok(volume>0,p.nom+' : volume signé');
  }
  assert.ok(lisses>0);assert.ok(total<=(niveau===0?5000:800),String(total));
  assert.ok(Math.abs(min[1])<1e-8);assert.ok(Math.abs(max[1]-.36)<1e-8);assert.ok(Math.abs(max[0]-min[0]-.36)<1e-8);
  assert.ok(min[2]>=-.113&&max[2]<=.087);assert.ok(Math.abs(max[2]-min[2]-.198)<1e-8);
  assert.ok(noms.has('poste-'+nom+'-ecrou-central-dore'));assert.ok(noms.has('poste-'+nom+'-valve'));
  // Dix branches indépendantes : vérifier les composantes via sommets communs.
  const branches=pieces.find(p=>p.nom.endsWith('cinq-doubles-branches')),parent=new Map();
  function root(k){if(!parent.has(k))parent.set(k,k);while(parent.get(k)!==k)k=parent.get(k);return k;}
  for(const t of branches.tri){const [a,b,c]=t.slice(0,3).map(JSON.stringify);parent.set(root(b),root(a));parent.set(root(c),root(a));}
  assert.equal(new Set([...parent.keys()].map(root)).size,10);
  return total;
}
test('registre autonome, taille et placement',()=>{
  const p=charger();assert.ok(Buffer.byteLength(source)<=14000);assert.equal(p.placement.souplesse,0);assert.equal(p.placement.rayon,.18);assert.equal(p.placement.raccord,0);
  assert.doesNotMatch(source,/\bMath\s*\.\s*random|\b(?:document|window|fetch|require|Date)\b/);
});
for(const niveau of [0,1])test('géométrie, normales, cotes, volumes et budget LOD '+niveau,()=>{
  const p=charger();for(const graine of [0,1,46,-17,0xffffffff,'ferro',NaN,Infinity])verifier(p.creer({graine,niveau}),niveau);
});
test('déterminisme, saisons neutres, indépendance des instances et LOD',()=>{
  const a=charger(),b=charger();for(const niveau of [0,1]){
    const o=Object.freeze({graine:46,niveau}),h=hash(a.creer(o));
    a.creer({graine:'autre',niveau:1-niveau});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);
    for(const saison of ['printemps','ete','automne','hiver'])assert.equal(hash(a.creer({...o,saison,vent:1})),h);
    const p=a.creer(o),q=a.creer(o);p[0].couleur[0]=1;p[0].tri[0][0][0]=42;assert.equal(hash(q),h);assert.equal(hash(a.creer(o)),h);
    assert.notEqual(hash(a.creer({graine:47,niveau})),h);
  }
  assert.equal(hash(a.creer()),hash(a.creer({})));assert.equal(hash(a.creer({niveau:'1'})),hash(a.creer()));
  assert.ok(a.creer({niveau:1}).reduce((s,p)=>s+p.tri.length,0)<a.creer().reduce((s,p)=>s+p.tri.length,0));
});
