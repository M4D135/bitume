import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='camera-bord-a';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source);
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const matieres=new Set([1.125,1.25,7,7.125,7.25,7.375,16,17,18.125,23,26,27,28,29.125]);
function charger(){
  const interdit=()=>{throw new Error('Dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const c=vm.createContext({BITUME:{poste:{temoin}},Math:Object.freeze(math),Date:interdit,fetch:interdit,Image:interdit,require:interdit,document:undefined},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(c,{timeout:1000});assert.equal(c.BITUME.poste.temoin,temoin);
  return c.BITUME.poste[nom];
}
function verifier(pieces,niveau,rayon){
  assert.ok(pieces.length>0&&pieces.length<=14);
  const noms=new Set();let nb=0,lisses=0,ymin=Infinity,ymax=-Infinity;
  for(const p of pieces){
    assert.match(p.nom,/^poste-camera-bord-a-/);assert.equal(p.groupe,nom);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.ok(matieres.has(p.mat));assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));assert.ok(p.tri.length);
    nb+=p.tri.length;const aretes=new Map();let volume=0;
    for(const t of p.tri){
      assert.equal(t.length,6);for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      for(const v of t.slice(0,3)){ymin=Math.min(ymin,v[1]);ymax=Math.max(ymax,v[1]);assert.ok(Math.hypot(v[0],v[2])<=rayon+1e-8);}
      const n=cross(sub(t[1],t[0]),sub(t[2],t[0])),aire=Math.hypot(...n);assert.ok(aire>1e-12,p.nom+' : triangle dégénéré');
      for(const v of t.slice(3)){assert.ok(Math.abs(Math.hypot(...v)-1)<1e-7);assert.ok(dot(v,n)/aire>1e-8,p.nom+' : normale inversée');}
      if(t[3].some((v,i)=>Math.abs(v-t[4][i])>1e-6))lisses++;
      volume+=dot(t[0],cross(t[1],t[2]))/6;
      for(let i=0;i<3;i++){const a=JSON.stringify(t[i]),b=JSON.stringify(t[(i+1)%3]),k=a<b?a+'|'+b:b+'|'+a;const e=aretes.get(k)||[0,0];e[0]++;e[1]+=a<b?1:-1;aretes.set(k,e);}
    }
    for(const e of aretes.values())assert.deepEqual(e,[2,0],p.nom+' : arête fermée et orientée');
    assert.ok(volume>0,p.nom+' : volume extérieur');
  }
  for(const suffixe of ['jambes','colliers','pieds','tete','corps','housse','objectif','pare-soleil','lentille','cable'])assert.ok(noms.has('poste-'+nom+'-'+suffixe));
  assert.ok(lisses>0);assert.ok(Math.abs(ymin)<1e-8);assert.ok(Math.abs(ymax-1.7)<.002);assert.ok(nb<=(niveau===1?500:3500));return nb;
}
test('registre autonome, taille et placement',()=>{
  const m=charger();assert.equal(typeof m.creer,'function');assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  assert.ok(m.placement.recul[0]>0&&m.placement.recul[1]>=m.placement.recul[0]);assert.ok(m.placement.pas>0&&m.placement.rayon>0);assert.equal(m.placement.raccord,0);assert.equal(m.placement.souplesse,0);
  assert.doesNotMatch(source,/\bMath\.random\b|\bDate\b|\bfetch\b|\bimport\b|\bexport\b/);
});
for(const niveau of [0,1])test('géométrie, volumes, normales, cotes et budget LOD '+niveau,()=>{
  const m=charger();for(const graine of [0,1,46,99,20261214,-17,0x7fffffff,0xffffffff,'abc','caméra',''])verifier(m.creer({graine,niveau}),niveau,m.placement.rayon);
});
test('déterminisme, saisons invariantes et repli hors domaine',()=>{
  const m=charger(),autre=charger();for(const niveau of [0,1]){
    const o=Object.freeze({graine:46,niveau});const ref=hash(m.creer(o));m.creer({graine:1,niveau:1-niveau});assert.equal(hash(autre.creer(o)),ref);assert.equal(hash(m.creer(o)),ref);
    for(const saison of ['printemps','ete','automne','hiver'])assert.equal(hash(m.creer({...o,saison})),ref);
    assert.notEqual(hash(m.creer({graine:47,niveau})),ref);
    for(const graine of [undefined,NaN,Infinity,-Infinity,null,{}])assert.equal(hash(m.creer({graine,niveau})),ref);
    const a=m.creer(o);a[0].tri[0][0][0]=42;a[0].couleur[0]=42;assert.equal(hash(m.creer(o)),ref);
  }
  assert.equal(hash(m.creer()),hash(m.creer({})));assert.equal(hash(m.creer()),hash(m.creer({niveau:'1'})));
  assert.ok(verifier(m.creer({niveau:1}),1,m.placement.rayon)<verifier(m.creer({niveau:0}),0,m.placement.rayon));
});
