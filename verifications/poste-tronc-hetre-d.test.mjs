import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='tronc-hetre-d';
const source=readFileSync(new URL('../src/poste/tronc-hetre-d.js',import.meta.url),'utf8');
const script=new vm.Script(source);
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const graines=[0,1,46,549,-17,0xffffffff,20261214,'hêtre',''];
const saisons=['printemps','ete','automne','hiver'];
function charger(){
  const interdit=()=>{throw Error('dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin={};const c=vm.createContext({BITUME:{poste:{temoin}},Math:Object.freeze(math),Date:interdit,fetch:interdit,Image:interdit,require:interdit},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(c,{timeout:1000});assert.equal(c.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(c.BITUME.poste).sort(),['temoin',nom]);
  return {poste:c.BITUME.poste[nom],creer(o){c.o=o;try{return vm.runInContext('BITUME.poste["tronc-hetre-d"].creer(o)',c,{timeout:2000});}finally{delete c.o;}}};
}
function verifier(pieces,niveau){
  assert.ok(pieces.length>0&&pieces.length<=14);let total=0,minY=Infinity,maxY=-Infinity;
  const noms=new Set();let lisses=0;
  for(const p of pieces){
    assert.match(p.nom,/^poste-tronc-hetre-d-/);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,nom);assert.ok([26,27,18.125].includes(p.mat));
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(x=>Number.isFinite(x)&&x>=0&&x<=1));
    assert.ok(p.tri.length);total+=p.tri.length;
    const aretes=new Map(),orig=p.tri[0][0];let volume=0;
    for(const t of p.tri){
      assert.equal(t.length,6);assert.ok(t.every(v=>v.length===3&&v.every(Number.isFinite)));
      const [a,b,c,...ns]=t,f=cross(sub(b,a),sub(c,a)),aire=Math.hypot(...f);
      assert.ok(aire>1e-12);for(const n of ns){assert.ok(Math.abs(Math.hypot(...n)-1)<1e-6);assert.ok(dot(f,n)/aire>1e-8);}
      if(ns[0].some((v,i)=>Math.abs(v-ns[1][i])>1e-5))lisses++;
      for(const [x,y,z] of [a,b,c]){
        minY=Math.min(minY,y);maxY=Math.max(maxY,y);assert.ok(Math.hypot(x,z)<=.43);
        if(p.mat===27){assert.ok(z<0);assert.ok(y<.45);}
      }
      volume+=dot(sub(a,orig),cross(sub(b,orig),sub(c,orig)))/6;
      const ids=[a,b,c].map(x=>JSON.stringify(x));
      for(let j=0;j<3;j++){const v=ids[j],w=ids[(j+1)%3],k=v<w?v+'|'+w:w+'|'+v;
        const e=aretes.get(k)||[0,0];e[0]++;e[1]+=v<w?1:-1;aretes.set(k,e);}
    }
    for(const [n,sens] of aretes.values()){assert.equal(n,2,p.nom);assert.equal(sens,0,p.nom);}
    assert.ok(volume>0,p.nom+' : volume orienté');
  }
  assert.ok(lisses>0);assert.equal(minY,0);assert.equal(maxY,5);assert.ok(total<=(niveau===0?2500:400));
  assert.ok(noms.has('poste-tronc-hetre-d-ecorce'));assert.ok(noms.has('poste-tronc-hetre-d-cicatrices'));assert.ok(noms.has('poste-tronc-hetre-d-mousse-nord'));
  const pts=pieces[0].tri.flatMap(t=>t.slice(0,3)).filter(p=>Math.abs(p[1]-1.3)<.24);
  assert.ok(pts.length>0);for(const axe of [0,2]){const v=pts.map(p=>p[axe]),d=Math.max(...v)-Math.min(...v);assert.ok(d>=.49&&d<=.62,'diamètre nominal à 1,3 m : '+d);}
  return total;
}
test('registre, placement et autonomie',()=>{
  const {poste,creer}=charger();assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  const p=poste.placement;assert.equal(p.raccord,0);assert.ok(p.recul[0]>=0&&p.recul[1]>=p.recul[0]);assert.ok(p.pas>2*p.rayon&&p.souplesse===0);
  const defaut=hash(creer());assert.equal(defaut,hash(creer({})));for(const graine of [null,NaN,Infinity,{},[]])assert.equal(defaut,hash(creer({graine})));
  assert.equal(defaut,hash(creer({saison:'automne'})));assert.equal(defaut,hash(creer({saison:'inconnue',niveau:2})));
  assert.doesNotMatch(source,/\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require)\b|\bMath\s*\.\s*random|\bDate\b/);
});
for(const niveau of [0,1])test('géométrie, cotes, normales, volumes, budget et saisons LOD '+niveau,()=>{
  const {creer}=charger();for(const graine of graines)for(const saison of saisons)verifier(creer({graine,niveau,saison}),niveau);
});
test('déterminisme, diversité, indépendance et mousse saisonnière',()=>{
  const a=charger(),b=charger();for(const niveau of [0,1]){
    const empreintes=new Set();for(const graine of graines){const o=Object.freeze({graine,niveau});const p=a.creer(o),h=hash(p);empreintes.add(h);
      a.creer({graine:777,niveau:1-niveau});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);p[0].tri[0][0][0]=42;p[0].couleur[0]=42;assert.equal(hash(a.creer(o)),h);}
    assert.equal(empreintes.size,graines.length);
    const variantes=saisons.map(saison=>a.creer({graine:549,niveau,saison}));
    assert.equal(new Set(variantes.map(p=>hash(p.filter(x=>x.mat===27).map(x=>x.couleur)))).size,4);
    assert.equal(new Set(variantes.map(p=>hash(p.filter(x=>x.mat!==27)))).size,1);
  }
});
