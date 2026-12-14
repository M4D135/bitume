import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='hetre-futaie-b';
const source=readFileSync(new URL('../src/poste/hetre-futaie-b.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/hetre-futaie-b.js'});
const graines=[0,1,358,-17,0xffffffff,20261214,'futaie',''];
const saisons=['printemps','ete','automne','hiver'];
const budgets=[14000,3000,500];
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const compter=p=>p.reduce((s,x)=>s+x.tri.length,0);
function charger(){
  const interdit=()=>{throw new Error('Dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const ctx=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,
    performance:{now:interdit},fetch:interdit,Image:interdit,XMLHttpRequest:interdit,WebSocket:interdit,
    require:interdit,setTimeout:interdit},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});
  assert.equal(ctx.BITUME.temoin,temoin);assert.equal(ctx.BITUME.poste.temoin,temoin);
  const poste=ctx.BITUME.poste[nom];
  return {poste,ctx,creer(o){ctx.options=o;try{return vm.runInContext('BITUME.poste["hetre-futaie-b"].creer(options)',ctx,{timeout:5000});}finally{delete ctx.options;}}};
}
// Tous les volumes doivent être fermés, avec des arêtes orientées en sens opposés.
function verifier(piece){
  const ar=new Map(), pts=new Map();let volume=0;
  const id=p=>{const cle=JSON.stringify(p);if(!pts.has(cle))pts.set(cle,pts.size);return pts.get(cle);};
  for(const t of piece.tri){
    assert.equal(t.length,6);for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
    const [a,b,c,...ns]=t;const f=cross(sub(b,a),sub(c,a)),aire=Math.hypot(...f);
    assert.ok(aire>1e-12,piece.nom+' : triangle dégénéré');
    for(const n of ns){assert.ok(Math.abs(Math.hypot(...n)-1)<1e-6);assert.ok(dot(f,n)/aire>1e-8);}
    volume+=dot(a,cross(b,c))/6;
    const ids=[a,b,c].map(id);
    for(let i=0;i<3;i++){const a=ids[i],b=ids[(i+1)%3],k=Math.min(a,b)+','+Math.max(a,b);
      const p=ar.get(k)||[0,0];p[0]++;p[1]+=a<b?1:-1;ar.set(k,p);}
  }
  for(const [n,sens] of ar.values()){assert.equal(n,2,piece.nom+' : volume ouvert');assert.equal(sens,0,piece.nom+' : orientation');}
  assert.ok(volume>0,piece.nom+' : volume signé');
}
function verifierArbre(p,lod,placement){
  assert.ok(p.length>=2&&p.length<=14);assert.ok(compter(p)<=budgets[lod]);
  const noms=new Set();let minY=Infinity,maxY=-Infinity,rad=0,basCouronne=Infinity;
  for(const piece of p){assert.match(piece.nom,/^poste-hetre-futaie-b-/);assert.ok(!noms.has(piece.nom));noms.add(piece.nom);
    assert.equal(piece.groupe,nom);assert.ok([26,27].includes(piece.mat));assert.equal(piece.couleur.length,3);
    assert.ok(piece.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));assert.ok(piece.tri.length>0);verifier(piece);
    for(const t of piece.tri)for(const v of t.slice(0,3)){
      minY=Math.min(minY,v[1]);maxY=Math.max(maxY,v[1]);rad=Math.max(rad,Math.hypot(v[0],v[2]));
      if(!piece.nom.includes('tronc'))basCouronne=Math.min(basCouronne,v[1]);
    }
  }
  assert.ok(p.some(x=>x.nom.includes('tronc')&&x.mat===26));
  assert.ok(Math.abs(minY)<1e-8);assert.ok(maxY>=19.95&&maxY<=20.15,`hauteur ${maxY}`);
  assert.ok(basCouronne>=8.8,`fût nu : ${basCouronne}`);assert.ok(rad<=placement.rayon,`rayon ${rad}`);
}
test('enveloppe, registre, placement et taille',()=>{
  const {poste,ctx,creer}=charger();assert.deepEqual(Object.keys(ctx.BITUME).sort(),['poste','temoin']);
  assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),[nom,'temoin'].sort());
  const {recul,pas,souplesse,rayon,raccord}=poste.placement;
  assert.ok(recul[0]>=0&&recul[1]>=recul[0]&&pas>0&&rayon>0&&souplesse>=0&&souplesse<=1);assert.equal(raccord,0);
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);assert.equal(hash(creer()),hash(creer({})));
  for(const o of [null,false,NaN,{},''])assert.equal(hash(creer(o)),hash(creer()));
  assert.doesNotMatch(source,/\bMath\s*\.\s*random|\bDate\s*\(|\b(?:fetch|document|window|XMLHttpRequest|WebSocket|require)\s*\(/);
});
for(const lod of [0,1,2])test('géométrie et budget LOD '+lod,()=>{
  const {poste,creer}=charger();for(const graine of graines)for(const saison of saisons){
    verifierArbre(creer({graine,niveau:lod,saison,vent:.6}),lod,poste.placement);
  }
});
test('saisons : bois stable, palette et raréfaction du feuillage',()=>{
  const {creer}=charger();for(const niveau of [0,1,2]){
    const p=saisons.map(saison=>creer({graine:358,niveau,saison}));
    const bois=x=>hash(x.filter(q=>q.mat===26));assert.ok(p.every(x=>bois(x)===bois(p[0])));
    const feuilles=x=>x.filter(q=>q.nom.includes('limbe'));const palette=x=>hash(feuilles(x).map(q=>q.couleur));
    assert.equal(new Set(p.map(palette)).size,4);assert.ok(compter(feuilles(p[3]))<.35*compter(feuilles(p[2])));
    if(!niveau){assert.ok(p[0].some(q=>q.nom.endsWith('chatons')));assert.ok(p[2].some(q=>q.nom.endsWith('faines')));}
    assert.equal(hash(creer({graine:358,niveau})),hash(p[2]));
  }
});
test('déterminisme, vent, indépendance entre créations et diversité des graines',()=>{
  const a=charger(),b=charger();for(const niveau of [0,1,2]){
    const h=[];for(const graine of graines){const o=Object.freeze({graine,niveau,saison:'automne',vent:.4});
      const p=a.creer(o), empreinte=hash(p);h.push(empreinte);
      a.creer({graine:1,niveau:2,saison:'hiver'});assert.equal(hash(a.creer(o)),empreinte);assert.equal(hash(b.creer(o)),empreinte);
      p[0].couleur[0]=1;p[0].tri[0][0][0]=42;assert.equal(hash(a.creer(o)),empreinte);
      assert.notEqual(hash(a.creer({...o,vent:-.4})),empreinte);
    }assert.equal(new Set(h).size,graines.length);
  }
  for(const graine of [null,NaN,Infinity,-Infinity,{}])assert.equal(hash(a.creer({graine})),hash(a.creer()));
  const n=[0,1,2].map(niveau=>compter(a.creer({niveau})));assert.ok(n[0]>n[1]&&n[1]>n[2]);
});
