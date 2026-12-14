import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source=readFileSync(new URL('../src/poste/brake-temp.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/brake-temp.js'});
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const roues=['avg','avd','arg','ard'];
const compter=p=>p.reduce((s,x)=>s+x.tri.length,0);
const nom=(p,n)=>p.find(x=>x.nom==='poste-brake-temp-'+n);
function charger(){
  const interdit=()=>{throw new Error('Dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const ctx=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,
    performance:{now:interdit},crypto:{getRandomValues:interdit},fetch:interdit,Image:interdit,
    require:interdit,WebSocket:interdit,XMLHttpRequest:interdit},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});
  assert.equal(ctx.BITUME.temoin,temoin);assert.equal(ctx.BITUME.poste.temoin,temoin);
  return ctx.BITUME.poste['brake-temp'];
}
function verifier(pieces,niveau){
  assert.ok(pieces.length>=2&&pieces.length<=14);
  assert.ok(compter(pieces)<=(niveau?250:2000));
  assert.equal(new Set(pieces.map(p=>p.nom)).size,pieces.length);
  let minY=Infinity, lisses=0;
  for(const p of pieces){
    assert.match(p.nom,/^poste-brake-temp-.+$/);assert.equal(p.groupe,'brake-temp');
    assert.ok([1.125,7,17].includes(p.mat));
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    assert.ok(p.tri.length>0);
    const aretes=new Map();let volume=0;
    for(const tri of p.tri){
      assert.equal(tri.length,6);
      for(const v of tri){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      const [a,b,c,...ns]=tri,f=cross(sub(b,a),sub(c,a)),aire=Math.hypot(...f);
      assert.ok(aire>1e-15,p.nom+' : triangle dégénéré');
      volume+=dot(a,cross(b,c))/6;
      for(const n of ns){assert.ok(Math.abs(Math.hypot(...n)-1)<1e-6);assert.ok(dot(f,n)/aire>1e-8,p.nom+' : normale inversée');}
      if(ns[0].some((v,i)=>Math.abs(v-ns[1][i])>1e-5))lisses++;
      for(let i=0;i<3;i++){
        const v=tri[i];minY=Math.min(minY,v[1]);
        assert.ok(v[1]>=0&&v[1]<=.00132+1e-10);
        assert.ok(Math.hypot(v[0],v[2])<=.016+1e-10);
        const a=JSON.stringify(v),b=JSON.stringify(tri[(i+1)%3]),k=a<b?a+'|'+b:b+'|'+a;
        const e=aretes.get(k)||[0,0];e[0]++;e[1]+=a<b?1:-1;aretes.set(k,e);
      }
    }
    for(const [nb,sens] of aretes.values()){assert.equal(nb,2,p.nom+' : volume ouvert');assert.equal(sens,0,p.nom+' : arête inversée');}
    assert.ok(volume>0,p.nom+' : volume orienté');
  }
  assert.equal(minY,0);assert.ok(lisses>0);
  const corps=nom(pieces,'corps');
  for(let i=0;i<4;i++){
    const x=i<2?.0065:-.0065,z=i%2?.0065:-.0065;
    const points=corps.tri.flatMap(t=>t.slice(0,3)).filter(v=>Math.sign(v[0])===Math.sign(x)&&Math.sign(v[2])===Math.sign(z));
    for(const axe of [0,2])assert.ok(Math.abs(Math.max(...points.map(v=>v[axe]))-Math.min(...points.map(v=>v[axe]))-.01)<1e-9);
    assert.ok(Math.abs(Math.max(...points.map(v=>Math.hypot(v[0]-x,v[2]-z)))-.005)<1e-9);
  }
}
function rayon(p,i){
  const x=i<2?.0065:-.0065,z=i%2?.0065:-.0065;
  return Math.max(...p.tri.flatMap(t=>t.slice(0,3)).map(v=>Math.hypot(v[0]-x,v[2]-z)));
}
test('registre autonome, taille et placement',()=>{
  const b=charger();assert.equal(typeof b.creer,'function');assert.ok(Buffer.byteLength(source)<=14000);
  const p=b.placement;assert.equal(JSON.stringify(p.recul),'[0,0]');assert.equal(p.souplesse,0);assert.equal(p.raccord,0);assert.ok(p.pas>=2*p.rayon);
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');
  assert.doesNotMatch(code,/\b(?:document|window|Date|fetch|Image|require|WebSocket)\b|Math\s*\.\s*random/);
});
for(const niveau of [0,1]){
  test('géométrie, normales, cotes, budget et entrées extrêmes LOD '+niveau,()=>{
    const b=charger();for(const temperatures of [[0,0,0,0],[1,1,1,1],[.8,.800001,.1,.00001],[-1,NaN,Infinity,'0.5'],[1e-100,Number.MIN_VALUE,1e100,.5],undefined])
      verifier(b.creer({niveau,temperatures}),niveau);
    verifier(b.creer({niveau,temps:1e300,temperatures:[1,1,1,1]}),niveau);
    assert.equal(compter(b.creer({niveau,temperatures:[1,1,1,1]})),niveau?224:1944);
  });
  test('quatre canaux indépendants, aire radiale et halo strictement après 80 % LOD '+niveau,()=>{
    const b=charger(), a=b.creer({niveau,temperatures:[.25,.5,.8,1]});
    for(let i=0;i<4;i++){
      const f=nom(a,'remplissage-'+roues[i]);assert.ok(f);assert.ok(Math.abs(rayon(f,i)/.00428-Math.sqrt([.25,.5,.8,1][i]))<1e-9);
      if(i)assert.ok(f.couleur[1]<=nom(a,'remplissage-'+roues[i-1]).couleur[1]);
    }
    const halo=nom(a,'halo-externe');assert.ok(halo.tri.flatMap(t=>t.slice(0,3)).every(v=>v[0]<0&&v[2]>0));
    assert.equal(nom(b.creer({niveau,temperatures:[.8,.8,.8,.8]}),'halo-externe'),undefined);
    assert.ok(nom(b.creer({niveau,temperatures:[.800001,0,0,0]}),'halo-externe'));
    assert.equal(Boolean(nom(a,'halo-interne')),niveau===0);
    const change=b.creer({niveau,temperatures:[.7,.5,.8,1]});
    for(const r of roues.slice(1))assert.equal(hash(nom(a,'remplissage-'+r)),hash(nom(change,'remplissage-'+r)));
  });
  test('refroidissement exponentiel lent et disparition du halo LOD '+niveau,()=>{
    const b=charger(), options={niveau,temperatures:[1,1,1,1]}, r=t=>rayon(nom(b.creer({...options,temps:t}),'remplissage-avg'),0);
    assert.ok(r(1)<r(0)&&r(1)>r(0)*.98);assert.ok(Math.abs(r(35)/r(0)-Math.exp(-.5))<1e-9);
    assert.ok(nom(b.creer({...options,temps:7}),'halo-externe'));
    assert.equal(nom(b.creer({...options,temps:8}),'halo-externe'),undefined);
    assert.equal(hash(b.creer({...options,temps:-1})),hash(b.creer(options)));
  });
}
test('déterminisme, saisons neutres, options invalides et tableaux indépendants',()=>{
  const a=charger(),b=charger(),def=hash(a.creer());
  for(const o of [null,false,NaN,{},'x',{temperatures:null,temps:Infinity}])assert.equal(hash(a.creer(o)),def);
  for(const niveau of [0,1]){
    const options=Object.freeze({niveau,graine:46,temperatures:Object.freeze([.4,.6,.9,1]),temps:2});
    const p=a.creer(options),attendu=hash(p);
    for(const saison of ['printemps','ete','automne','hiver'])for(const graine of [0,46,-17,'frein'])
      assert.equal(hash(b.creer({...options,saison,graine,vent:1})),attendu);
    a.creer({niveau:1-niveau});assert.equal(hash(a.creer(options)),attendu);
    p[0].tri[0][0][0]=42;p[0].couleur[0]=42;assert.equal(hash(a.creer(options)),attendu);
  }
});
