import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
const source=readFileSync(new URL('../src/poste/pedalier.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/pedalier.js'});
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
function charger(){
  const interdit=()=>{throw Error('API interdite');},math=Object.create(Math);
  Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const ctx=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,fetch:interdit,Image:interdit,require:interdit,performance:{now:interdit}},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});
  assert.equal(ctx.BITUME.temoin,temoin);assert.equal(ctx.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),['pedalier','temoin']);
  return ctx.BITUME.poste.pedalier;
}
function verifier(pieces,niveau){
  assert.ok(pieces.length>0&&pieces.length<=14);
  const noms=new Set(),min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];let total=0,lisses=0;
  for(const p of pieces){
    assert.match(p.nom,/^poste-pedalier-/);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,'pedalier');assert.ok([1.125,1.25,7.125,7.25,17].includes(p.mat));
    assert.ok(p.couleur.length===3&&p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    assert.ok(p.tri.length);total+=p.tri.length;
    const aretes=new Map(),cle=v=>v.map(x=>Math.round(x*1e9)).join(',');
    let volume=0;
    for(const t of p.tri){
      assert.equal(t.length,6);for(const v of t)assert.ok(v.length===3&&v.every(Number.isFinite));
      const [a,b,c,...ns]=t,f=cross(sub(b,a),sub(c,a)),aire=Math.hypot(...f);
      assert.ok(aire>1e-12,p.nom+' : triangle dégénéré');
      for(const n of ns){assert.ok(Math.abs(Math.hypot(...n)-1)<1e-7);assert.ok(dot(f,n)>aire*1e-8,p.nom+' : normale inversée');}
      if(ns[0].some((v,i)=>Math.abs(v-ns[1][i])>1e-6))lisses++;
      for(const v of [a,b,c])for(let i=0;i<3;i++){min[i]=Math.min(min[i],v[i]);max[i]=Math.max(max[i],v[i]);}
      const ids=[a,b,c].map(cle);
      for(let i=0;i<3;i++){const u=ids[i],v=ids[(i+1)%3],k=u<v?u+'|'+v:v+'|'+u,e=aretes.get(k)||[0,0];e[0]++;e[1]+=u<v?1:-1;aretes.set(k,e);}
      volume+=dot(a,cross(b,c))/6;
    }
    for(const [k,[nb,sens]] of aretes){assert.equal(nb,2,p.nom+' : arête '+k);assert.equal(sens,0,p.nom+' : arête orientée');}
    assert.ok(volume>0,p.nom+' : volume signé positif');
  }
  assert.ok(total<=(niveau===1?500:4600));assert.ok(lisses>0);
  assert.ok(Math.abs(min[1])<1e-9);assert.ok(max[1]<.36);
  assert.ok(min[0]>=-.22&&max[0]<.32&&min[2]>=-.25&&max[2]<=.25);
  return total;
}
const trouve=(p,nom)=>p.find(x=>x.nom==='poste-pedalier-'+nom);
const centre=p=>{const v=p.tri.flatMap(t=>t.slice(0,3));return [0,1,2].map(i=>v.reduce((s,a)=>s+a[i],0)/v.length);};
test('module autonome, placement et taille',()=>{
  const p=charger(),a=p.placement;assert.ok(Buffer.byteLength(source)<=14000);assert.ok(a.pas>0&&a.rayon>0&&a.souplesse===0&&a.raccord===0);
  assert.equal(hash(p.creer()),hash(p.creer({})));assert.equal(hash(p.creer(null)),hash(p.creer()));
});
for(const niveau of [0,1])test('géométrie fermée, normales, cotes, budget LOD '+niveau,()=>{
  const p=charger();for(const v of [0,.25,.5,.75,1,NaN,Infinity,-1,2])verifier(p.creer({niveau,gaz:v,frein:v,embrayage:v}),niveau);
});
test('trois commandes indépendantes et déplacement vers l’avant',()=>{
  const p=charger();for(const niveau of [0,1]){
    const a=p.creer({niveau});for(const nom of ['gaz','frein','embrayage']){
      const b=p.creer({niveau,[nom]:1});assert.ok(centre(trouve(b,nom))[0]>centre(trouve(a,nom))[0]+.02);
      for(const autre of ['gaz','frein','embrayage','repose-pied','bati'])if(autre!==nom)assert.equal(hash(trouve(a,autre)),hash(trouve(b,autre)));
      assert.notEqual(hash(trouve(a,nom+'-bras')),hash(trouve(b,nom+'-bras')));assert.notEqual(hash(trouve(a,'gaines')),hash(trouve(b,'gaines')));
      assert.equal(hash(b),hash(p.creer({niveau,[nom]:2})));
    }
  }
});
test('saisons sans effet mécanique, déterminisme et isolation',()=>{
  const a=charger(),b=charger();for(const niveau of [0,1]){
    const o=Object.freeze({niveau,graine:160,gaz:.3,frein:.7,embrayage:.4}),ref=hash(a.creer(o));
    for(const saison of ['printemps','ete','automne','hiver'])assert.equal(hash(a.creer({...o,saison})),ref);
    assert.equal(hash(b.creer(o)),ref);const mut=a.creer(o);mut[0].tri[0][0][0]=42;mut[0].couleur[0]=42;assert.equal(hash(a.creer(o)),ref);
  }
});
