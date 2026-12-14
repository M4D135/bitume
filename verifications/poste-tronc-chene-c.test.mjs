import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='tronc-chene-c';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source);
const graines=[0,1,455,20261214,-17,0x7fffffff,0xffffffff,'chêne','',NaN];
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
function charger(){
  const interdit=()=>{throw Error('dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const c=vm.createContext({BITUME:{poste:{temoin}},Math:Object.freeze(math),Date:interdit,fetch:interdit,Image:interdit,require:interdit,performance:{now:interdit}}, {codeGeneration:{strings:false,wasm:false}});
  script.runInContext(c,{timeout:1000});
  assert.equal(c.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(c.BITUME.poste).sort(),[ 'temoin',nom]);
  return c.BITUME.poste[nom];
}
function verifier(pieces,niveau){
  assert.ok(pieces.length>0&&pieces.length<=14);
  const noms=new Set(),edges=new Map(),inter=[];
  let triangles=0,volume=0,min=Infinity,max=-Infinity,rayon=0,lisses=0;
  for(const p of pieces){
    assert.ok(p.nom.startsWith('poste-'+nom+'-')&&!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,nom);assert.equal(p.mat,26);
    assert.ok(p.couleur.length===3&&p.couleur.every(x=>Number.isFinite(x)&&x>=0&&x<=1));
    assert.ok(p.tri.length>0);
    for(const t of p.tri){
      triangles++;assert.equal(t.length,6);
      for(const v of t)assert.ok(v.length===3&&v.every(Number.isFinite));
      const [a,b,c,...ns]=t, f=cross(sub(b,a),sub(c,a)),l=Math.hypot(...f);
      assert.ok(l>1e-10,'triangle non dégénéré');
      for(const n of ns){assert.ok(Math.abs(Math.hypot(...n)-1)<1e-8);assert.ok(dot(f,n)/l>0,'normale extérieure');}
      if(ns[0].some((v,i)=>Math.abs(v-ns[1][i])>1e-5))lisses++;
      volume+=dot(a,cross(b,c))/6;
      for(let j=0;j<3;j++){
        const u=t[j],v=t[(j+1)%3];min=Math.min(min,u[1]);max=Math.max(max,u[1]);rayon=Math.max(rayon,Math.hypot(u[0],u[2]));
        const k1=JSON.stringify(u),k2=JSON.stringify(v),key=k1<k2?k1+'|'+k2:k2+'|'+k1;
        const e=edges.get(key)||[0,0];e[0]++;e[1]+=k1<k2?1:-1;edges.set(key,e);
        if((u[1]<1.3)!==(v[1]<1.3)){const h=(1.3-u[1])/(v[1]-u[1]);inter.push([u[0]+h*(v[0]-u[0]),u[2]+h*(v[2]-u[2])]);}
      }
    }
  }
  // Les six teintes sont des sous-maillages d'une même enveloppe fermée.
  for(const [nb,sens] of edges.values()){assert.equal(nb,2,'arête fermée');assert.equal(sens,0,'arête orientée');}
  assert.ok(volume>0&&lisses>0);
  assert.equal(min,0);assert.equal(max,5);assert.ok(rayon>.5&&rayon<=1.10,'empattement');
  for(let i=0;i<2;i++){const c=inter.map(v=>v[i]);const d=Math.max(...c)-Math.min(...c);assert.ok(d>=.62&&d<=.82,'diamètre à 1,3 m : '+d);}
  assert.equal(triangles,niveau===0?3360:560);assert.ok(triangles<=(niveau===0?3500:600));
}
test('module autonome, taille et placement',()=>{
  const p=charger();assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  assert.ok(p.placement.recul[0]>=p.placement.rayon&&p.placement.recul[1]>=p.placement.recul[0]);
  assert.equal(p.placement.souplesse,0);assert.equal(p.placement.raccord,0);assert.ok(p.placement.pas>2*p.placement.rayon);
  assert.doesNotMatch(source,/\bMath\s*\.\s*random\b|\b(?:Date|document|window|fetch|require|Image|import|export)\b/);
});
for(const niveau of [0,1])test('géométrie, normales, cotes, enveloppe et budget '+niveau,()=>{
  const p=charger();for(const graine of graines)verifier(p.creer({graine,niveau}),niveau);
});
test('déterminisme, saisons du bois nu et indépendance',()=>{
  const p=charger(),q=charger();
  for(const niveau of [0,1]){
    const o=Object.freeze({graine:455,niveau});const ref=p.creer(o),h=hash(ref);
    for(const saison of ['printemps','ete','automne','hiver'])assert.equal(hash(p.creer({...o,saison,vent:.9})),h);
    assert.notEqual(hash(p.creer({graine:456,niveau})),h);assert.equal(hash(q.creer(o)),h);
    ref[0].tri[0][0][0]=42;ref[0].couleur[0]=42;assert.equal(hash(p.creer(o)),h);
  }
  assert.equal(hash(p.creer()),hash(p.creer({graine:NaN})));assert.equal(hash(p.creer()),hash(p.creer({niveau:'1'})));
});
