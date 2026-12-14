import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='manche-combinaison-d';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/'+nom+'.js'});
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const graines=[0,1,46,20261214,-17,0x7fffffff,0xffffffff,'pilote','été',''];
function charger(){
  const interdit=n=>()=>{throw new Error('Dépendance interdite : '+n);};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit('random')});
  const temoin=Object.freeze({intact:true});
  const ctx=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit('Date'),performance:{now:interdit('now')},crypto:{getRandomValues:interdit('crypto')},fetch:interdit('fetch'),XMLHttpRequest:interdit('XHR'),WebSocket:interdit('WebSocket'),Image:interdit('Image'),require:interdit('require'),setTimeout:interdit('timer')},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});
  assert.equal(ctx.BITUME.temoin,temoin);assert.equal(ctx.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),[nom,'temoin']);
  const poste=ctx.BITUME.poste[nom];
  assert.equal(typeof poste.creer,'function');
  return {poste,creer(options){ctx.options=options;try{return vm.runInContext('BITUME.poste["'+nom+'"].creer(options)',ctx,{timeout:2000});}finally{delete ctx.options;}}};
}
// Vérifie chaque arête de chaque volume, et le volume orienté de chaque composante.
function ferme(piece){
  const ids=new Map(),edges=new Map(),parents=piece.tri.map((_,i)=>i);
  function sommet(p){const k=JSON.stringify(p);if(!ids.has(k))ids.set(k,ids.size);return ids.get(k);}
  function root(i){while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;}
  piece.tri.forEach((tri,i)=>{
    const s=tri.slice(0,3).map(sommet);
    for(let k=0;k<3;k++){
      const a=s[k],b=s[(k+1)%3],key=Math.min(a,b)+':'+Math.max(a,b);
      if(!edges.has(key))edges.set(key,[]);const e=edges.get(key);
      if(e.length)parents[root(i)]=root(e[0][0]);e.push([i,a<b?1:-1]);
    }
  });
  for(const [k,e] of edges){assert.equal(e.length,2,piece.nom+' arête '+k);assert.equal(e[0][1]+e[1][1],0,piece.nom+' orientation '+k);}
  const volumes=new Map();
  piece.tri.forEach((tri,i)=>{
    const r=root(i);if(!volumes.has(r))volumes.set(r,{o:tri[0],v:0});const q=volumes.get(r);
    const [a,b,c]=tri.slice(0,3).map(p=>sub(p,q.o));q.v+=dot(a,cross(b,c))/6;
  });
  for(const {v} of volumes.values())assert.ok(v>0,piece.nom+' volume '+v);
}
function verifier(pieces,niveau){
  assert.ok(Array.isArray(pieces)&&pieces.length>=3&&pieces.length<=14);
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity],noms=new Set();let total=0,lisses=0;
  for(const p of pieces){
    assert.match(p.nom,/^poste-manche-combinaison-d-.+$/);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,nom);assert.equal(p.mat,29.125);
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    assert.ok(Array.isArray(p.tri)&&p.tri.length);total+=p.tri.length;
    for(const t of p.tri){
      assert.equal(t.length,6);for(const v of t)assert.ok(Array.isArray(v)&&v.length===3&&v.every(Number.isFinite));
      const [a,b,c,...ns]=t,n=cross(sub(b,a),sub(c,a)),aire=Math.hypot(...n);
      assert.ok(aire>1e-12,p.nom+' triangle dégénéré');
      for(const q of ns){assert.ok(Math.abs(Math.hypot(...q)-1)<1e-6);assert.ok(dot(q,n)/aire>1e-8,p.nom+' normale inversée');}
      if(ns[0].some((v,i)=>Math.abs(v-ns[1][i])>1e-5))lisses++;
      for(const q of [a,b,c])for(let i=0;i<3;i++){min[i]=Math.min(min[i],q[i]);max[i]=Math.max(max[i],q[i]);}
    }
    ferme(p);
  }
  assert.ok(total<=(niveau===0?3500:500));assert.ok(lisses>0);
  assert.ok(Math.abs(min[0])<1e-8&&Math.abs(max[0]-.32)<1e-8,'longueur 32 cm, x avant');
  assert.ok(Math.abs(min[1])<1e-8&&max[1]>.10&&max[1]<.18,'sol et hauteur');
  assert.ok(max[2]-min[2]>.09&&max[2]-min[2]<.15,'largeur anatomique');
  assert.ok(noms.has('poste-'+nom+'-galon-rouge'));assert.ok(noms.has('poste-'+nom+'-couture-rabattue'));
  if(niveau===0){assert.ok(noms.has('poste-'+nom+'-points-cousus'));assert.ok(noms.has('poste-'+nom+'-patine-poussiere'));}
  return total;
}
test('enveloppe autonome, placement et taille',()=>{
  const {poste,creer}=charger();assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  assert.deepEqual(JSON.parse(JSON.stringify(poste.placement)),{recul:[0,0],pas:0,souplesse:0,rayon:.34,raccord:0});
  assert.doesNotMatch(source,/\b(?:Math\.random|Date|document|window|fetch|XMLHttpRequest|WebSocket|Image|require)\b/);
  assert.equal(hash(creer()),hash(creer({})));verifier(creer(),0);
});
for(const niveau of [0,1])test('géométrie, cotes, normales, volumes, budget LOD '+niveau,()=>{
  const {creer}=charger();for(const graine of graines)verifier(creer({graine,niveau}),niveau);
});
test('déterminisme, indépendance de la saison et du vent (textile non végétal)',()=>{
  const a=charger(),b=charger();
  for(const niveau of [0,1])for(const graine of graines){
    const o=Object.freeze({graine,niveau});const h=hash(a.creer(o));a.creer({graine:3,niveau:1-niveau});
    assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);
    for(const saison of ['printemps','ete','automne','hiver'])assert.equal(hash(a.creer({graine,niveau,saison,vent:.9})),h);
  }
});
test('entrées non finies et diversification',()=>{
  const {creer}=charger(),h=hash(creer());
  for(const graine of [null,undefined,NaN,Infinity,-Infinity,{},[]])assert.equal(hash(creer({graine})),h);
  for(const niveau of [null,undefined,NaN,Infinity,-1,2,'1'])assert.equal(hash(creer({niveau})),h);
  for(const niveau of [0,1])assert.equal(new Set(graines.map(graine=>hash(creer({graine,niveau})))).size,graines.length);
  assert.ok(verifier(creer({niveau:1}),1)<verifier(creer({niveau:0}),0));
});
test('pas de tableaux mutables partagés entre créations',()=>{
  const {creer}=charger(),a=creer(),b=creer(),h=hash(b);a[0].couleur[0]=9;a[0].tri[0][0][0]=9;a[0].tri[0][3][0]=9;
  assert.equal(hash(b),h);assert.equal(hash(creer()),h);
});
