import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
const nom='pneu-avant-a';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source);
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const graines=[0,1,46,20261214,-17,0xffffffff,'slick',''];
function charger(){
  const interdit=()=>{throw Error('dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({});
  const ctx=vm.createContext({BITUME:{poste:{temoin}},Math:Object.freeze(math),Date:interdit,fetch:interdit,Image:interdit,require:interdit},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});assert.equal(ctx.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),[nom,'temoin'].sort());
  return ctx.BITUME.poste[nom];
}
function verifier(pieces,niveau){
  assert.equal(pieces.length,4);let compte=0;
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity],noms=new Set();
  for(const p of pieces){
    assert.ok(p.nom.startsWith('poste-'+nom+'-')&&!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,nom);assert.equal(p.mat,7.25);
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    const aretes=new Map();let volume=0;
    for(const t of p.tri){
      assert.equal(t.length,6);for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      const [a,b,c,...ns]=t,f=cross(sub(b,a),sub(c,a)),aire=Math.hypot(...f);
      assert.ok(aire>1e-12,p.nom+' : triangle dégénéré');
      for(const n of ns){assert.ok(Math.abs(Math.hypot(...n)-1)<1e-6);assert.ok(dot(f,n)/aire>1e-8,p.nom+' : normale retournée');}
      for(const v of [a,b,c]){
        for(let i=0;i<3;i++){min[i]=Math.min(min[i],v[i]);max[i]=Math.max(max[i],v[i]);}
        assert.ok(Math.hypot(v[0],v[1]-.31)<=.310000001);
        assert.ok(Math.hypot(v[0],v[1]-.31)>=.179999999,'alésage libre');
      }
      volume+=dot(a,cross(b,c))/6;
      for(let j=0;j<3;j++){
        const u=JSON.stringify(t[j]),v=JSON.stringify(t[(j+1)%3]),k=u<v?u+'|'+v:v+'|'+u;
        const e=aretes.get(k)||[0,0];e[0]++;e[1]+=u<v?1:-1;aretes.set(k,e);
      }
    }
    for(const e of aretes.values())assert.deepEqual(e,[2,0],p.nom+' : arête fermée orientée');
    assert.ok(volume>0,p.nom+' : volume positif');compte+=p.tri.length;
  }
  assert.equal(compte,niveau===0?5496:888);assert.ok(compte<=(niveau===0?5500:900));
  for(let i=0;i<3;i++)assert.ok(Math.abs((max[i]-min[i])-[.62,.62,.34][i])<1e-8,'cote '+i);
  assert.ok(Math.abs(min[1])<1e-8,'sol');
}
test('module autonome, placement et taille',()=>{
  const p=charger();assert.equal(typeof p.creer,'function');assert.equal(p.placement.rayon,.31);assert.equal(p.placement.souplesse,0);assert.equal(p.placement.raccord,0);
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  const code=source.replace(/\/\/[^\n]*/g,'');assert.doesNotMatch(code,/\b(?:document|window|fetch|Date|require|Image|XMLHttpRequest)\b|Math\.random/);
});
for(const niveau of [0,1])test('géométrie, normales, volumes, cotes et budget LOD '+niveau,()=>{
  const p=charger();for(const graine of graines)verifier(p.creer({niveau,graine}),niveau);
});
test('déterminisme, graines, saisons et options invalides',()=>{
  const p=charger(),q=charger();for(const niveau of [0,1]){
    const hashes=new Set();for(const graine of graines){
      const o=Object.freeze({graine,niveau});const h=hash(p.creer(o));hashes.add(h);
      p.creer({graine:99,niveau:1-niveau});assert.equal(hash(p.creer(o)),h);assert.equal(hash(q.creer(o)),h);
      for(const saison of ['printemps','ete','automne','hiver'])assert.equal(hash(p.creer({...o,saison,vent:1})),h);
    }
    assert.equal(hashes.size,graines.length);
  }
  const h=hash(p.creer());for(const o of [null,false,{},NaN,{graine:NaN},{niveau:NaN},{graine:Infinity}])assert.equal(hash(p.creer(o)),h);
  const a=p.creer(),b=p.creer();a[0].tri[0][0][0]=42;a[0].couleur[0]=1;assert.equal(hash(b),h);assert.equal(hash(p.creer()),h);
});
