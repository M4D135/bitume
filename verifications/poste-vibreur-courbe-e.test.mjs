import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='vibreur-courbe-e';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source);
const hash=p=>createHash('sha256').update(JSON.stringify(p)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const graines=[0,1,657,20261214,-17,0x7fffffff,0xffffffff,'vibreur','béton',''];
function charger(){
  const interdit=()=>{throw Error('dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin={intact:true};
  const ctx=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,fetch:interdit,require:interdit,Image:interdit},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});
  assert.equal(ctx.BITUME.temoin,temoin);assert.equal(ctx.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),[nom,'temoin'].sort());
  return ctx.BITUME.poste[nom];
}
function verifier(pieces,niveau){
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity],noms=new Set();
  let total=0,lisses=0;
  assert.ok(pieces.length<=14&&pieces.length>=6);
  for(const p of pieces){
    assert.match(p.nom,/^poste-vibreur-courbe-e-/);assert.equal(p.groupe,nom);
    assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.ok([7,18.125,23].includes(p.mat));assert.equal(p.couleur.length,3);
    assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    assert.ok(p.tri.length);total+=p.tri.length;
    const aretes=new Map();let volume=0;
    for(const t of p.tri){
      assert.equal(t.length,6);
      for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      const [a,b,c,...ns]=t,n=cross(sub(b,a),sub(c,a)),aire=Math.hypot(...n);
      assert.ok(aire>1e-12,'triangle dégénéré');
      for(const v of ns){assert.ok(Math.abs(Math.hypot(...v)-1)<1e-6);assert.ok(dot(v,n)>aire*1e-8,'normale inversée');}
      if(ns[0].some((v,i)=>Math.abs(v-ns[1][i])>1e-5))lisses++;
      for(const v of [a,b,c]){
        // Coordonnées curvilignes : la corde n'est pas la longueur de 4 m.
        const coord=[12*Math.atan2(v[0],12-v[2]),v[1],12-Math.hypot(v[0],12-v[2])];
        for(let i=0;i<3;i++){min[i]=Math.min(min[i],coord[i]);max[i]=Math.max(max[i],coord[i]);}
      }
      volume+=dot(a,cross(b,c))/6;
      const ids=[a,b,c].map(v=>JSON.stringify(v));
      for(let i=0;i<3;i++){const u=ids[i],v=ids[(i+1)%3],cle=u<v?u+'|'+v:v+'|'+u,old=aretes.get(cle)||[0,0];old[0]++;old[1]+=u<v?1:-1;aretes.set(cle,old);}
    }
    for(const v of aretes.values()){assert.equal(v[0],2,'volume fermé');assert.equal(v[1],0,'arête orientée');}
    assert.ok(volume>0,'volume orienté vers extérieur');
  }
  assert.equal(total,niveau===0?2200:244);assert.ok(total<=(niveau===0?2250:350));assert.ok(lisses>0);
  assert.ok(Math.abs(min[0]+2)<1e-8&&Math.abs(max[0]-2)<1e-8);
  assert.ok(Math.abs(min[2]+.45)<1e-8&&Math.abs(max[2]-.45)<1e-8);
  assert.equal(min[1],0);assert.ok(max[1]>=.08&&max[1]<=.105);
  assert.ok(noms.has('poste-'+nom+'-rouge0')&&noms.has('poste-'+nom+'-blanc0'));
}
test('enveloppe, taille, placement',()=>{
  assert.ok(Buffer.byteLength(source)<=14000);const p=charger().placement;
  assert.equal(p.pas,4);assert.equal(p.raccord,4);assert.equal(p.souplesse,0);assert.ok(p.rayon>=2&&p.rayon<=2.2);assert.equal(p.recul[0],.45);
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');
  assert.doesNotMatch(code,/\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require|Date)\b|Math\s*\.\s*random/);
});
for(const niveau of [0,1])test('géométrie, cotes, budget et normales niveau '+niveau,()=>{
  const {creer}=charger();for(const graine of graines)verifier(creer({graine,niveau}),niveau);
});
test('déterminisme, saisons sans effet, vent sans effet, entrées hors domaine',()=>{
  const a=charger(),b=charger();
  for(const niveau of [0,1]){
    const variantes=new Set();
    for(const graine of graines){
      const o=Object.freeze({graine,niveau}),p=a.creer(o),h=hash(p);variantes.add(h);
      a.creer({graine:923,niveau:1-niveau});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);
      for(const saison of ['printemps','ete','automne','hiver'])assert.equal(hash(a.creer({...o,saison,vent:1})),h);
    }
    assert.equal(variantes.size,graines.length);
  }
  const h=hash(a.creer());for(const o of [null,undefined,{},false,{graine:NaN},{graine:Infinity},{niveau:'1'}])assert.equal(hash(a.creer(o)),h);
  const p=a.creer(),q=a.creer();p[0].couleur[0]=99;p[0].tri[0][0][0]=99;assert.equal(hash(q),h);assert.equal(hash(a.creer()),h);
});
