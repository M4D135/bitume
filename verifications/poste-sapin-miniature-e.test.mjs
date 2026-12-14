import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import vm from 'node:vm';
import test from 'node:test';
const nom='sapin-miniature-e';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const graines=[0,1,46,20261214,-17,0xffffffff,'sapin',''];
const saisons=['printemps','ete','automne','hiver'];
const compte=p=>p.reduce((s,v)=>s+v.tri.length,0);
function charger(){
  const interdit=()=>{throw Error('dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin={};const c=vm.createContext({BITUME:{poste:{temoin}},Math:math,Date:interdit,fetch:interdit,Image:interdit,require:interdit},{codeGeneration:{strings:false,wasm:false}});
  new vm.Script(source).runInContext(c,{timeout:1000});
  assert.equal(c.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(c.BITUME.poste).sort(),[nom,'temoin']);
  return c.BITUME.poste[nom];
}
function verifier(pieces,niveau,rayon){
  assert.ok(pieces.length>1&&pieces.length<=14);
  assert.equal(compte(pieces),niveau===1?70:430);
  assert.ok(compte(pieces)<=(niveau===1?75:450));
  const noms=new Set();let min=Infinity,max=-Infinity,lisses=0;
  for(const p of pieces){
    assert.ok(p.nom.startsWith('poste-'+nom+'-')&&!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,nom);assert.ok([26,27].includes(p.mat));
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    const aretes=new Map();let volume=0;
    for(const t of p.tri){
      assert.equal(t.length,6);for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      const [a,b,c,...ns]=t,f=cross(sub(b,a),sub(c,a)),aire=Math.hypot(...f);
      assert.ok(aire>1e-12);volume+=dot(a,cross(b,c))/6;
      for(const v of [a,b,c]){min=Math.min(min,v[1]);max=Math.max(max,v[1]);assert.ok(Math.hypot(v[0],v[2])<=rayon);}
      for(const n of ns){assert.ok(Math.abs(Math.hypot(...n)-1)<1e-6);assert.ok(dot(f,n)/aire>1e-8);}
      if(ns[0].some((v,i)=>Math.abs(v-ns[1][i])>1e-5))lisses++;
      for(let i=0;i<3;i++){
        const a=JSON.stringify(t[i]),b=JSON.stringify(t[(i+1)%3]),key=a<b?a+'|'+b:b+'|'+a;
        const v=aretes.get(key)||[0,0];v[0]++;v[1]+=a<b?1:-1;aretes.set(key,v);
      }
    }
    for(const [nb,sens] of aretes.values()){assert.equal(nb,2);assert.equal(sens,0);}
    assert.ok(volume>0);
  }
  assert.ok(lisses>0&&noms.has('poste-'+nom+'-tronc'));
  assert.equal(min,0);assert.ok(Math.abs(max-1.2)<1e-12);
}
test('enveloppe autonome, placement et taille',()=>{
  const p=charger(),v=p.placement;
  assert.ok(v.recul[0]>=v.rayon&&v.recul[1]>=v.recul[0]&&v.pas>=2*v.rayon);
  assert.ok(v.souplesse>=0&&v.souplesse<=1);assert.equal(v.raccord,0);
  assert.ok(Buffer.byteLength(source)<=14000);
  assert.doesNotMatch(source,/\b(?:Math\.random|Date|document|window|fetch|require|XMLHttpRequest)\b/);
});
for(const niveau of [0,1])test('géométrie, cotes, saisons, vent et budget '+niveau,()=>{
  const p=charger();for(const graine of graines)for(const saison of saisons)for(const vent of [-1,0,1])verifier(p.creer({graine,niveau,saison,vent}),niveau,p.placement.rayon);
});
test('déterminisme, graines, saisons persistantes et options invalides',()=>{
  const a=charger(),b=charger();
  for(const niveau of [0,1]){
    const hashes=new Set();for(const graine of graines){
      const o=Object.freeze({graine,niveau,saison:'automne',vent:.3});const h=hash(a.creer(o));hashes.add(h);
      a.creer({graine:17,niveau:1-niveau});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);
    }assert.equal(hashes.size,graines.length);
    const ps=saisons.map(saison=>a.creer({niveau,saison}));
    assert.equal(new Set(ps.map(hash)).size,4);assert.equal(new Set(ps.map(p=>hash(p.map(v=>v.tri)))).size,1);
    assert.equal(hash(a.creer({niveau})),hash(ps[2]));
    assert.equal(hash(a.creer({niveau,graine:NaN,vent:Infinity,saison:'inconnue'})),hash(ps[2]));
    const p=a.creer({niveau});p[0].tri[0][0][0]=42;p[0].couleur[0]=42;
    assert.equal(hash(a.creer({niveau})),hash(ps[2]));
  }
  assert.equal(hash(a.creer()),hash(a.creer({})));
});
