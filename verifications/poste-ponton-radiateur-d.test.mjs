import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='ponton-radiateur-d';
const source=readFileSync(new URL('../src/poste/ponton-radiateur-d.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/ponton-radiateur-d.js'});
const graines=[0,1,46,601,20261214,-17,0x7fffffff,0xffffffff,'ponton',''];
const matieres=new Set([1.125,1.25,7,7.125,7.25,7.375,16,17,18.125,23,27,26,28,29.125]);
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
function charger(){
  const interdit=n=>()=>{throw Error('Interdit : '+n);};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit('random')});
  const temoin=Object.freeze({intact:true});
  const ctx=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit('Date'),fetch:interdit('fetch'),require:interdit('require'),Image:interdit('Image'),performance:{now:interdit('performance.now')}},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});
  assert.equal(ctx.BITUME.temoin,temoin);assert.equal(ctx.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),[nom,'temoin']);
  const poste=ctx.BITUME.poste[nom];
  return {poste,creer(o){ctx.options=o;try{return vm.runInContext('BITUME.poste["ponton-radiateur-d"].creer(options)',ctx,{timeout:3000});}finally{delete ctx.options;}}};
}
function volumes(piece){
  const edges=new Map(),parent=piece.tri.map((_,i)=>i);
  const root=i=>{while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i];}return i;};
  piece.tri.forEach((t,k)=>{for(let i=0;i<3;i++){const a=JSON.stringify(t[i]),b=JSON.stringify(t[(i+1)%3]),key=a<b?a+'|'+b:b+'|'+a,sg=a<b?1:-1;
    if(!edges.has(key))edges.set(key,[]);const e=edges.get(key);if(e.length)parent[root(k)]=root(e[0][0]);e.push([k,sg]);}});
  for(const e of edges.values()){assert.equal(e.length,2,piece.nom+' : arête fermée');assert.equal(e[0][1]+e[1][1],0,piece.nom+' : orientation');}
  const v=new Map();piece.tri.forEach((t,i)=>{const k=root(i);if(!v.has(k))v.set(k,{o:t[0],s:0});const q=v.get(k),[a,b,c]=t.slice(0,3).map(p=>sub(p,q.o));q.s+=dot(a,cross(b,c))/6;});
  for(const q of v.values())assert.ok(q.s>0,piece.nom+' : volume extérieur positif');
}
function verifier(pieces,niveau){
  assert.ok(pieces.length<=14&&pieces.length>=6);
  let total=0,lisses=0;const noms=new Set(),min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
  for(const p of pieces){assert.match(p.nom,/^poste-ponton-radiateur-d-.+$/);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,nom);assert.ok(matieres.has(p.mat));assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));assert.ok(p.tri.length>0);total+=p.tri.length;
    for(const t of p.tri){assert.equal(t.length,6);for(let i=0;i<6;i++){const v=t[i];assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));if(i<3)for(let k=0;k<3;k++){min[k]=Math.min(min[k],v[k]);max[k]=Math.max(max[k],v[k]);}else assert.ok(Math.abs(Math.hypot(...v)-1)<1e-6);}
      const n=cross(sub(t[1],t[0]),sub(t[2],t[0])),aire=Math.hypot(...n);assert.ok(aire>1e-12,p.nom+' : triangle non dégénéré');for(const v of t.slice(3))assert.ok(dot(n,v)/aire>1e-8,p.nom+' : normale extérieure');if(t[3].some((v,i)=>Math.abs(v-t[4][i])>1e-5))lisses++;}
    volumes(p);
  }
  for(const k of ['rouge','ivoire','conduit','ailettes','tubes','cadre'])assert.ok(noms.has('poste-'+nom+'-'+k));
  assert.ok(lisses>0);assert.ok(total<=(niveau===1?800:5000));
  assert.ok(Math.abs(min[0]+.55)<1e-8&&Math.abs(max[0]-.55)<1e-8,'longueur 1,10 m');
  assert.ok(Math.abs(min[1])<1e-8&&max[1]>.32&&max[1]<.41,'sol et hauteur');
  assert.ok(max[2]-min[2]>.32&&max[2]-min[2]<.44,'largeur');
  return total;
}
// Rayon axial : à l'ouverture, aucune face de fermeture ne peut couper l'axe.
// La coque et le conduit doivent conserver un tunnel traversant distinct du radiateur.
function toucheAxe(t,y,z){
  const [a,b,c]=t;const u=sub(b,a),v=sub(c,a);const d=u[1]*v[2]-u[2]*v[1];if(Math.abs(d)<1e-12)return null;
  const s=((y-a[1])*v[2]-(z-a[2])*v[1])/d,q=(u[1]*(z-a[2])-u[2]*(y-a[1]))/d;
  return s>=0&&q>=0&&s+q<=1?a[0]+s*u[0]+q*v[0]:null;
}
test('registre autonome, placement et source bornée',()=>{const {poste}=charger();assert.equal(typeof poste.creer,'function');assert.equal(poste.placement.souplesse,0);assert.equal(poste.placement.raccord,0);assert.ok(poste.placement.rayon>=Math.hypot(.55,.21));assert.ok(poste.placement.pas>=1.1);assert.equal(poste.placement.recul.length,2);assert.ok(Buffer.byteLength(source,'utf8')<=14000);const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');assert.doesNotMatch(code,/\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require|Date)\b|\bMath\s*\.\s*random/);});
for(const niveau of [0,1])test('géométrie, volumes, normales, cotes, budget LOD '+niveau,()=>{const {creer}=charger();for(const graine of graines)verifier(creer({graine,niveau}),niveau);});
test('entrée et sortie réellement ouvertes, radiateur en retrait',()=>{const {creer}=charger();for(const niveau of [0,1]){const p=creer({graine:601,niveau});for(const k of ['rouge','conduit']){const q=p.find(v=>v.nom.endsWith('-'+k));for(const y of [.12,.15,.18])for(const z of [-.025,0,.025])assert.ok(q.tri.every(t=>toucheAxe(t,y,z)===null),'tunnel ouvert');}const f=p.find(v=>v.nom.endsWith('-ailettes'));assert.equal(f.tri.length/12,niveau===1?8:42);const xs=f.tri.flatMap(t=>t.slice(0,3).map(v=>v[0]));assert.ok(Math.max(...xs)<.51&&Math.min(...xs)>.29,'échangeur reculé derrière la lèvre');}});
test('déterminisme, saisons et vent sans effet mécanique',()=>{const a=charger(),b=charger();for(const niveau of [0,1])for(const graine of graines){const o=Object.freeze({graine,niveau});const ref=hash(a.creer(o));a.creer({graine:123,niveau:1-niveau});assert.equal(hash(a.creer(o)),ref);assert.equal(hash(b.creer(o)),ref);for(const saison of ['printemps','ete','automne','hiver'])assert.equal(hash(a.creer({...o,saison,vent:1})),ref);assert.deepEqual(o,{graine,niveau});}for(const niveau of [0,1])assert.notEqual(hash(a.creer({graine:1,niveau})),hash(a.creer({graine:2,niveau})));});
test('options invalides, valeurs par défaut et indépendance',()=>{const {creer}=charger(),ref=hash(creer());for(const o of [undefined,null,{},false,0,'ponton',{graine:NaN},{graine:Infinity},{graine:[]},{niveau:'1'},{niveau:NaN}])assert.equal(hash(creer(o)),ref);const a=creer(),b=creer();a[0].couleur[0]=0;a[0].tri[0][0][0]=42;assert.equal(hash(b),ref);assert.equal(hash(creer()),ref);});
