import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source=readFileSync(new URL('../src/poste/temple-ruine.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/temple-ruine.js'});
const nom='temple-ruine', saisons=['printemps','ete','automne','hiver'];
const graines=[0,1,140,20261214,-17,0xffffffff,'sanctuaire','ruïne',''];
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const total=p=>p.reduce((s,v)=>s+v.tri.length,0);
function charger(){
  const interdit=n=>()=>{throw Error('Dépendance interdite : '+n);};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit('Math.random')});
  const temoin=Object.freeze({intact:true});
  const ctx=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit('Date'),fetch:interdit('fetch'),XMLHttpRequest:interdit('XMLHttpRequest'),Image:interdit('Image'),require:interdit('require'),WebSocket:interdit('WebSocket'),performance:{now:interdit('performance.now')},crypto:{getRandomValues:interdit('crypto.getRandomValues')}},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});
  assert.equal(ctx.BITUME.temoin,temoin);assert.equal(ctx.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(ctx.BITUME).sort(),['poste','temoin']);
  assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),['temoin',nom]);
  return {placement:ctx.BITUME.poste[nom].placement,creer(options){ctx.options=options;try{return vm.runInContext("BITUME.poste['temple-ruine'].creer(options)",ctx,{timeout:3000});}finally{delete ctx.options;}}};
}
// Vérifier les arêtes géométriques et le volume orienté de chaque composante.
function volumes(piece){
  const vertices=new Map(),edges=new Map(),parent=piece.tri.map((_,i)=>i);
  const root=i=>{while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i];}return i;};
  const id=p=>{const k=JSON.stringify(p);if(!vertices.has(k))vertices.set(k,vertices.size);return vertices.get(k);};
  piece.tri.forEach((tri,i)=>{const a=tri.slice(0,3).map(id);for(let j=0;j<3;j++){const v=a[j],w=a[(j+1)%3],k=Math.min(v,w)+','+Math.max(v,w),sens=v<w?1:-1;const l=edges.get(k)||[];if(l.length)parent[root(i)]=root(l[0][0]);l.push([i,sens]);edges.set(k,l);}});
  for(const [k,l] of edges){assert.equal(l.length,2,piece.nom+' arête fermée '+k);assert.equal(l[0][1]+l[1][1],0,piece.nom+' winding '+k);}
  const comp=new Map();piece.tri.forEach((tri,i)=>{const k=root(i);if(!comp.has(k))comp.set(k,{o:tri[0],v:0});const q=comp.get(k),[a,b,c]=tri.slice(0,3).map(p=>sub(p,q.o));q.v+=dot(a,cross(b,c))/6;});
  for(const q of comp.values())assert.ok(q.v>0,piece.nom+' volume extérieur positif');
}
function verifier(pieces,niveau){
  assert.ok(Array.isArray(pieces)&&pieces.length>0&&pieces.length<=14);
  const names=new Set(),min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];let smooth=0;
  for(const p of pieces){assert.match(p.nom,/^poste-temple-ruine-/);assert.equal(p.groupe,nom);assert.ok(!names.has(p.nom));names.add(p.nom);
    assert.ok([23,26,27].includes(p.mat));assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));assert.ok(p.tri.length>0);
    for(const t of p.tri){assert.equal(t.length,6);for(let i=0;i<6;i++){assert.equal(t[i].length,3);assert.ok(t[i].every(Number.isFinite));if(i<3){for(let j=0;j<3;j++){min[j]=Math.min(min[j],t[i][j]);max[j]=Math.max(max[j],t[i][j]);}}else assert.ok(Math.abs(Math.hypot(...t[i])-1)<1e-6);}
      const n=cross(sub(t[1],t[0]),sub(t[2],t[0])),a=Math.hypot(...n);assert.ok(a>1e-12,p.nom+' triangle non dégénéré');for(const v of t.slice(3))assert.ok(dot(v,n)/a>1e-8,p.nom+' normale sortante');if(t[3].some((v,i)=>Math.abs(v-t[4][i])>1e-5))smooth++;
    }volumes(p);
  }
  assert.ok(smooth>0);for(const n of ['racines','lianes','mousse','feuille'])assert.ok(names.has('poste-'+nom+'-'+n));
  assert.ok(total(pieces)<=(niveau===1?1100:9000),'budget '+total(pieces));
  assert.ok(Math.abs(min[1])<1e-8);assert.ok(Math.abs(max[2]-min[2]-7)<1e-7,'largeur 7 m');
  assert.ok(min[0]>=-3.45&&max[0]<=3.45&&max[1]>=6.4&&max[1]<=6.8,'enveloppe '+min+' / '+max);
}
test('enveloppe autonome, placement et taille',()=>{const {placement,creer}=charger();assert.ok(Buffer.byteLength(source,'utf8')<=14000);assert.equal(placement.raccord,0);assert.ok(placement.recul[0]>=placement.rayon&&placement.recul[1]>=placement.recul[0]&&placement.pas>2*placement.rayon);assert.ok(placement.souplesse>=0&&placement.souplesse<=1);assert.equal(hash(creer()),hash(creer({})));});
for(const niveau of [0,1])test('géométrie fermée, normales, cotes, saisons et budget niveau '+niveau,()=>{const {creer}=charger();for(const graine of graines)for(const saison of saisons)verifier(creer({niveau,graine,saison}),niveau);});
test('saisons : architecture et racines invariantes, densité et teinte des lianes',()=>{const {creer}=charger();for(const niveau of [0,1]){const p=saisons.map(saison=>creer({graine:140,niveau,saison}));const structure=p=>p.filter(v=>v.mat!==27);assert.equal(new Set(p.map(v=>hash(structure(v)))).size,1);const feuilles=p=>p.filter(v=>v.nom.includes('-feuille'));assert.equal(new Set(p.map(v=>hash(feuilles(v)))).size,4);assert.ok(total(feuilles(p[3]))<total(feuilles(p[1])));assert.equal(hash(creer({niveau})),hash(creer({niveau,saison:'automne'})));}});
test('déterminisme, variantes, options immuables et isolation',()=>{const a=charger(),b=charger();for(const niveau of [0,1]){const hs=[];for(const graine of graines){const o=Object.freeze({graine,niveau,saison:'ete',vent:.5}),p=a.creer(o),h=hash(p);hs.push(h);a.creer({graine:9,niveau:1-niveau});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);p[0].tri[0][0][0]=42;p[0].couleur[0]=42;assert.equal(hash(a.creer(o)),h);}assert.equal(new Set(hs).size,graines.length);}});
test('valeurs non finies et options invalides',()=>{const {creer}=charger(),def=hash(creer());for(const o of [null,false,0,'temple',{}])assert.equal(hash(creer(o)),def);for(const graine of [null,NaN,Infinity,-Infinity,{},[]])assert.equal(hash(creer({graine})),def);for(const niveau of [null,NaN,Infinity,-1,2,'1'])assert.equal(hash(creer({niveau})),def);assert.equal(hash(creer({vent:NaN,saison:'inconnue'})),def);assert.notEqual(hash(creer({vent:1})),def);assert.ok(total(creer({niveau:1}))<total(creer({niveau:0})));});
