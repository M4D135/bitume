import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='buisson-lisiere-a';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:nom+'.js'});
const graines=[0,1,46,20261214,-17,0x7fffffff,0xffffffff,'lisière',''];
const saisons=['printemps','ete','automne','hiver'];
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const total=p=>p.reduce((s,x)=>s+x.tri.length,0);
function charger(){
  const interdit=()=>{throw Error('dépendance interdite');},math=Object.create(Math);
  Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const ctx=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,fetch:interdit,Image:interdit,require:interdit,document:undefined,window:undefined},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});
  assert.equal(ctx.BITUME.temoin,temoin);assert.equal(ctx.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),[nom,'temoin'].sort());
  const modele=ctx.BITUME.poste[nom];
  return {modele,creer(o){ctx.options=o;try{return vm.runInContext("BITUME.poste['buisson-lisiere-a'].creer(options)",ctx,{timeout:2000});}finally{delete ctx.options;}}};
}
function volumes(piece){
  const pts=new Map(),edges=new Map(),parents=piece.tri.map((_,i)=>i);
  const root=i=>{while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;};
  const id=p=>{const k=JSON.stringify(p);if(!pts.has(k))pts.set(k,pts.size);return pts.get(k);};
  piece.tri.forEach((t,i)=>{const a=t.slice(0,3).map(id);for(let j=0;j<3;j++){const x=a[j],y=a[(j+1)%3],k=Math.min(x,y)+','+Math.max(x,y);if(!edges.has(k))edges.set(k,[]);const e=edges.get(k);if(e.length)parents[root(i)]=root(e[0][0]);e.push([i,x<y?1:-1]);}});
  for(const e of edges.values()){assert.equal(e.length,2,'volume fermé');assert.equal(e[0][1]+e[1][1],0,'arête orientée');}
  const vs=new Map();piece.tri.forEach((t,i)=>{const k=root(i);if(!vs.has(k))vs.set(k,{o:t[0],v:0});const q=vs.get(k),[a,b,c]=t.slice(0,3).map(p=>sub(p,q.o));q.v+=dot(a,cross(b,c))/6;});
  for(const q of vs.values())assert.ok(q.v>0,'volume orienté vers extérieur');
}
function verifier(pieces,niveau,saison,placement){
  assert.ok(pieces.length>0&&pieces.length<=14);assert.ok(total(pieces)<=(niveau?500:3500));
  let min=Infinity,max=-Infinity,rayon=0,lisses=0,feuilles=0;const noms=new Set();
  for(const p of pieces){assert.match(p.nom,/^poste-buisson-lisiere-a-/);assert.equal(p.groupe,nom);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.ok([26,27].includes(p.mat));assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));assert.ok(p.tri.length);
    for(const t of p.tri){assert.equal(t.length,6);for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite),'NaN ou infini');}
      const [a,b,c,na,nb,nc]=t,f=cross(sub(b,a),sub(c,a)),aire=Math.hypot(...f);assert.ok(aire>1e-12,'triangle dégénéré');
      for(const n of [na,nb,nc]){assert.ok(Math.abs(Math.hypot(...n)-1)<1e-6,'normale unitaire');assert.ok(dot(f,n)/aire>1e-8,'normale vers extérieur');}
      if(Math.hypot(...sub(na,nb))>1e-5)lisses++;
      for(const v of [a,b,c]){min=Math.min(min,v[1]);max=Math.max(max,v[1]);rayon=Math.max(rayon,Math.hypot(v[0],v[2]));if(p.nom.includes('-limbe-')){assert.ok(v[1]>.22,'base ouverte');feuilles++;}}
    }volumes(p);
  }
  assert.ok(noms.has('poste-'+nom+'-tiges'));assert.ok(feuilles>0&&lisses>0);
  assert.equal(min,0,'ancrage sol');assert.ok(max>=1.43&&max<=1.83,'hauteur '+max);assert.ok(rayon<=placement.rayon,'rayon '+rayon);
}
test('module autonome, placement et taille',()=>{const {modele,creer}=charger();assert.ok(Buffer.byteLength(source,'utf8')<=14000);assert.ok(modele.placement.recul[0]>=0&&modele.placement.recul[1]>=modele.placement.recul[0]);assert.ok(modele.placement.pas>0&&modele.placement.rayon>0);assert.ok(modele.placement.souplesse>=0&&modele.placement.souplesse<=1);assert.equal(modele.placement.raccord,0);assert.equal(hash(creer()),hash(creer({})));});
for(const niveau of [0,1])test('géométrie, normales, volumes, cotes et saisons LOD '+niveau,()=>{const {modele,creer}=charger();for(const graine of graines)for(const saison of saisons)for(const vent of [-1,0,1])verifier(creer({graine,niveau,saison,vent}),niveau,saison,modele.placement);});
test('saisons, LOD et diversité',()=>{const {creer}=charger();for(const niveau of [0,1]){const p=saisons.map(saison=>creer({niveau,saison}));assert.equal(new Set(p.map(hash)).size,4);assert.ok(total(p[3])<total(p[2]));assert.equal(hash(p[2]),hash(creer({niveau})));assert.equal(new Set(graines.map(graine=>hash(creer({graine,niveau})))).size,graines.length);}assert.ok(total(creer({niveau:1}))<total(creer({niveau:0})));assert.notEqual(hash(creer({vent:1})),hash(creer({vent:-1})));});
test('déterminisme, valeurs invalides et isolation',()=>{const a=charger(),b=charger();for(const niveau of [0,1])for(const graine of graines){const o=Object.freeze({niveau,graine,saison:'automne',vent:.4});const p=a.creer(o),h=hash(p);a.creer({graine:'autre',saison:'hiver'});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);p[0].tri[0][0][0]=999;p[0].couleur[0]=999;assert.equal(hash(a.creer(o)),h);}const def=hash(a.creer());for(const o of [null,false,{}, {graine:NaN,vent:Infinity,niveau:NaN,saison:'inconnue'},{graine:Infinity,vent:NaN}])assert.equal(hash(a.creer(o)),def);});
