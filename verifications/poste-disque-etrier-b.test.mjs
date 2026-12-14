import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
const nom='disque-etrier-b';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source);
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const graines=[0,1,46,20261214,-17,0xffffffff,'frein',''];
function charger(){
  const interdit=()=>{throw Error('dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const c=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,fetch:interdit,Image:interdit,require:interdit,WebSocket:interdit,performance:{now:interdit}},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(c,{timeout:1000});
  assert.equal(c.BITUME.temoin,temoin);assert.equal(c.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(c.BITUME.poste).sort(),[nom,'temoin'].sort());
  return c.BITUME.poste[nom];
}
function verifier(pieces,niveau){
  const budget=niveau===0?4500:700, noms=new Set(), matieres=new Set([1.125,1.25,7,7.375,17]);
  let total=0,lisses=0,mini=Infinity,maxi=-Infinity;
  assert.ok(pieces.length<=14&&pieces.length>=7);
  for(const p of pieces){
    assert.ok(p.nom.startsWith('poste-'+nom+'-')&&!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,nom);assert.ok(matieres.has(p.mat));assert.equal(p.couleur.length,3);
    assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));assert.ok(p.tri.length>0);total+=p.tri.length;
    const aretes=new Map(), cle=v=>v.map(x=>Math.round(x*1e10)).join(',');
    let volume=0;
    for(const t of p.tri){
      assert.equal(t.length,6);for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      const [a,b,c,...ns]=t,n=cross(sub(b,a),sub(c,a)),aire=Math.hypot(...n);
      assert.ok(aire>1e-12,p.nom+' dégénérescence');
      for(const m of ns){assert.ok(Math.abs(Math.hypot(...m)-1)<1e-7);assert.ok(dot(m,n)/aire>1e-8,p.nom+' normale inversée');}
      if(ns[0].some((v,i)=>Math.abs(v-ns[1][i])>1e-5))lisses++;
      for(const v of [a,b,c]){mini=Math.min(mini,v[1]);maxi=Math.max(maxi,v[1]);assert.ok(Math.abs(v[0])<.28&&Math.abs(v[2])<.1);}
      volume+=dot(a,cross(b,c))/6;
      for(let j=0;j<3;j++){const u=cle(t[j]),v=cle(t[(j+1)%3]),k=u<v?u+'|'+v:v+'|'+u,info=aretes.get(k)||[0,0];info[0]++;info[1]+=u<v?1:-1;aretes.set(k,info);}
    }
    for(const [k,[n,s]] of aretes){assert.equal(n,2,p.nom+' arête '+k);assert.equal(s,0,p.nom+' orientation '+k);}
    assert.ok(volume>0,p.nom+' volume extérieur');
  }
  assert.ok(total<=budget,'budget '+total+'/'+budget);assert.ok(lisses>0);assert.ok(Math.abs(mini)<1e-8&&maxi<.36);
  const rotor=pieces.find(p=>p.nom.endsWith('-pistes'));const radii=rotor.tri.flatMap(t=>t.slice(0,3).map(v=>Math.hypot(v[0],v[1]-.14)));
  assert.ok(Math.abs(Math.max(...radii)-.14)<1e-9);assert.ok(Math.min(...radii)>=.083-1e-9);
  const zs=new Set(rotor.tri.flatMap(t=>t.slice(0,3).map(v=>v[2])));
  for(const z of [-.014,-.008,.008,.014])assert.ok(zs.has(z));
  assert.ok(rotor.tri.every(t=>t.slice(0,3).every(v=>v[2]<=-.008||v[2]>=.008)));
  if(niveau===0){assert.ok(zs.has(.014-.0017)&&zs.has(-.014+.0017));assert.ok(noms.has('poste-'+nom+'-tresse'));}
  return total;
}
test('registre autonome, taille et placement',()=>{
  const p=charger();assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  assert.doesNotMatch(source.replace(/\/\*[^]*?\*\/|\/\/[^\n]*/g,''),/\b(?:document|window|fetch|Image|require|Date)\b|Math\.random/);
  assert.equal(p.placement.souplesse,0);assert.equal(p.placement.raccord,0);assert.ok(p.placement.rayon>0&&p.placement.pas>0);
  assert.equal(hash(p.creer()),hash(p.creer({})));verifier(p.creer(),0);
});
for(const niveau of [0,1])test('géométrie fermée, normales, cotes, budget LOD '+niveau,()=>{
  const p=charger();const mesures=graines.map(graine=>verifier(p.creer({graine,niveau}),niveau));assert.equal(new Set(mesures).size,1);console.log('LOD',niveau,mesures[0]);
});
test('déterminisme, saisons inertes, options et absence de partage',()=>{
  const p=charger(),q=charger();
  for(const niveau of [0,1])for(const graine of graines){
    const opts=Object.freeze({graine,niveau}),a=p.creer(opts),h=hash(a);
    p.creer({graine:99,niveau:1-niveau});assert.equal(hash(p.creer(opts)),h);assert.equal(hash(q.creer(opts)),h);
    for(const saison of ['printemps','ete','automne','hiver'])assert.equal(hash(p.creer({...opts,saison,vent:.8})),h);
    a[0].couleur[0]=9;a[0].tri[0][0][0]=9;assert.equal(hash(p.creer(opts)),h);
  }
  for(const graine of [null,undefined,NaN,Infinity,{}])assert.equal(hash(p.creer({graine})),hash(p.creer()));
  assert.notEqual(hash(p.creer({graine:1})),hash(p.creer({graine:2})));
});
