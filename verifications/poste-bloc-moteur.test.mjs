import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source=readFileSync(new URL('../src/poste/bloc-moteur.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/bloc-moteur.js'});
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const graines=[0,1,46,20261214,-17,0xffffffff,'v12',''];
function charger(){
  const interdit=n=>()=>{throw new Error('Dépendance interdite : '+n);};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit('Math.random')});
  const temoin=Object.freeze({intact:true});
  const ctx=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit('Date'),fetch:interdit('fetch'),XMLHttpRequest:interdit('XMLHttpRequest'),WebSocket:interdit('WebSocket'),Image:interdit('Image'),require:interdit('require'),performance:Object.freeze({now:interdit('performance.now')})},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});
  assert.equal(ctx.BITUME.temoin,temoin);assert.equal(ctx.BITUME.poste.temoin,temoin);
  const module=ctx.BITUME.poste['bloc-moteur'];
  return {ctx,module,creer(options){ctx.options=options;try{return vm.runInContext("BITUME.poste['bloc-moteur'].creer(options)",ctx,{timeout:2000});}finally{delete ctx.options;}}};
}
function verifierBoucles(piece){
  const edges=new Map(),vertices=new Map();let volume=0;
  const key=p=>p.map(x=>Math.round(x*1e9)).join(',');
  for(const [a,b,c] of piece.tri){volume+=dot(a,cross(b,c))/6;const pts=[a,b,c].map(key);
    for(let i=0;i<3;i++){const u=pts[i],v=pts[(i+1)%3],k=u<v?u+'|'+v:v+'|'+u;
      const x=edges.get(k)||[0,0];x[0]++;x[1]+=u<v?1:-1;edges.set(k,x);
      if(!vertices.has(u))vertices.set(u,new Set());vertices.get(u).add(v);if(!vertices.has(v))vertices.set(v,new Set());vertices.get(v).add(u);}
  }
  for(const [n,sens] of edges.values()){assert.equal(n,2,'courroie fermée');assert.equal(sens,0,'arête orientée');}
  let composantes=0;const vus=new Set();for(const k of vertices.keys())if(!vus.has(k)){composantes++;const pile=[k];vus.add(k);while(pile.length)for(const v of vertices.get(pile.pop()))if(!vus.has(v)){vus.add(v);pile.push(v);}}
  assert.equal(composantes,2,'deux courroies distinctes');assert.ok(volume>0,'volume de courroie orienté');
}
function verifier(pieces,niveau){
  assert.ok(Array.isArray(pieces)&&pieces.length<=14&&pieces.length>0);
  const noms=new Set(),min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];let total=0,lisses=0;
  for(const p of pieces){
    assert.match(p.nom,/^poste-bloc-moteur-.+$/);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,'bloc-moteur');assert.ok([1.125,1.25,7,7.25].includes(p.mat));
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));assert.ok(p.tri.length>0);
    total+=p.tri.length;
    for(const t of p.tri){assert.equal(t.length,6);for(const q of t){assert.equal(q.length,3);assert.ok(q.every(Number.isFinite));}
      const [a,b,c,...ns]=t,f=cross(sub(b,a),sub(c,a)),aire=Math.hypot(...f);assert.ok(aire>1e-12,'triangle non dégénéré');
      for(const q of [a,b,c])q.forEach((v,i)=>{min[i]=Math.min(min[i],v);max[i]=Math.max(max[i],v);});
      for(const n of ns){assert.ok(Math.abs(Math.hypot(...n)-1)<1e-6,'normale unitaire');assert.ok(dot(f,n)/aire>1e-8,'normale vers la face');}
      if(ns[0].some((v,i)=>Math.abs(v-ns[1][i])>1e-5))lisses++;
    }
  }
  assert.ok(total<=(niveau===0?5200:600));assert.ok(lisses>0);
  assert.ok(Math.abs(max[0]-min[0]-.6)<1e-9);assert.ok(Math.abs(min[0]+.3)<1e-9);assert.ok(Math.abs(min[1])<1e-9);
  assert.ok(max[1]>.25&&max[1]<.29);assert.ok(max[2]-min[2]>.29&&max[2]-min[2]<.33);
  const fonds=pieces.find(p=>p.nom.endsWith('-fonds')),chemises=pieces.find(p=>p.nom.endsWith('-chemises'));
  const centres=new Map();for(const t of fonds.tri){const k=t[0].map(v=>Math.round(v*1e8)).join(',');centres.set(k,(centres.get(k)||0)+1);}
  assert.equal(centres.size,12,'douze chambres distinctes');for(const n of centres.values())assert.equal(n,niveau===0?20:4);
  for(const s of [-1,1]){const n=[0,Math.sqrt(3)/2,s*.5];
    const banc=fonds.tri.filter(t=>Math.sign(t[3][2])===s);assert.equal(banc.length,6*(niveau===0?20:4));
    for(const t of banc)assert.ok(dot(n,t[3])>1-1e-8,'angle V de 60 degrés');}
  assert.equal(chemises.tri.length,niveau===0?960:96,'parois internes des douze chemises');
  verifierBoucles(pieces.find(p=>p.nom.endsWith('-courroies')));
  return total;
}
test('module autonome, taille, registre et placement',()=>{
  const {ctx,module,creer}=charger();assert.deepEqual(Object.keys(ctx.BITUME).sort(),['poste','temoin']);assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),['bloc-moteur','temoin']);
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);const p=module.placement;assert.ok(p.recul[0]>=0&&p.recul[1]>=p.recul[0]&&p.pas>0&&p.rayon>=.34);assert.equal(p.souplesse,0);assert.equal(p.raccord,0);
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');assert.doesNotMatch(code,/\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require|Date)\b|\bMath\s*\.\s*random\b/);
  verifier(creer(),0);
});
for(const niveau of [0,1])test('géométrie, cotes, normales, douze chemises et budget LOD '+niveau,()=>{const {creer}=charger();for(const graine of graines)assert.equal(verifier(creer({graine,niveau}),niveau),niveau===0?5188:600);});
test('déterminisme, saisons neutres, options invalides et absence de mutation',()=>{
  const a=charger(),b=charger();
  for(const niveau of [0,1]){for(const graine of graines){const o=Object.freeze({graine,niveau}),h=hash(a.creer(o));a.creer({graine:'intercalée',niveau:1-niveau});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);for(const saison of ['printemps','ete','automne','hiver'])assert.equal(hash(a.creer({...o,saison,vent:1})),h);}
    assert.notEqual(hash(a.creer({graine:1,niveau})),hash(a.creer({graine:2,niveau})));
    const o={graine:46,niveau},p=a.creer(o),q=a.creer(o),h=hash(q);p[0].couleur[0]=42;p[0].tri[0][0][0]=42;assert.equal(hash(q),h);assert.equal(hash(a.creer(o)),h);
  }
  const h=hash(a.creer());for(const g of [undefined,null,NaN,Infinity,-Infinity,{},[]])assert.equal(hash(a.creer({graine:g})),h);
  for(const o of [null,false,0,'',{}, {niveau:'1'},{niveau:NaN}])assert.equal(hash(a.creer(o)),h);
});
