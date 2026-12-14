import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
const nom='racines-pied-d';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source);
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const graines=[0,1,46,20261214,-17,0x7fffffff,0xffffffff,'racines','forêt','',...Array.from({length:24},(_,i)=>i*761+5)];
const saisons=['printemps','ete','automne','hiver'];
function charger(){
  const interdit=()=>{throw Error('dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const ctx=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,performance:{now:interdit},fetch:interdit,Image:interdit,require:interdit,document:undefined,window:undefined},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});
  assert.equal(ctx.BITUME.temoin,temoin);assert.equal(ctx.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),[nom,'temoin']);
  return ctx.BITUME.poste[nom];
}
function volumes(piece){
  const edges=new Map(),vertices=new Map(),parents=piece.tri.map((_,i)=>i);
  const root=i=>{while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;};
  const id=p=>{const k=JSON.stringify(p);if(!vertices.has(k))vertices.set(k,vertices.size);return vertices.get(k);};
  piece.tri.forEach((tr,i)=>{const a=tr.slice(0,3).map(id);for(let j=0;j<3;j++){const v=a[j],w=a[(j+1)%3],k=Math.min(v,w)+','+Math.max(v,w),s=v<w?1:-1;
    if(!edges.has(k))edges.set(k,[]);const es=edges.get(k);if(es.length)parents[root(i)]=root(es[0][0]);es.push([i,s]);}});
  for(const es of edges.values()){assert.equal(es.length,2,'volume fermé');assert.equal(es[0][1]+es[1][1],0,'orientation arête');}
  const vol=new Map();piece.tri.forEach((tr,i)=>{const k=root(i);if(!vol.has(k))vol.set(k,{o:tr[0],v:0});const q=vol.get(k),[a,b,c]=tr.slice(0,3).map(p=>sub(p,q.o));q.v+=dot(a,cross(b,c))/6;});
  for(const q of vol.values())assert.ok(q.v>0,'volume orienté vers extérieur');
}
function verifier(pieces,niveau){
  assert.ok(Array.isArray(pieces)&&pieces.length>0&&pieces.length<=14);
  const noms=new Set();let nb=0,rayon=0,h=0,y=Infinity,lisses=0;
  for(const p of pieces){assert.match(p.nom,/^poste-racines-pied-d-/);assert.equal(p.groupe,nom);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.ok([26,27].includes(p.mat));assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));assert.ok(p.tri.length>0);nb+=p.tri.length;
    for(const tr of p.tri){assert.equal(tr.length,6);for(let j=0;j<6;j++){const v=tr[j];assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));if(j<3){rayon=Math.max(rayon,Math.hypot(v[0],v[2]));h=Math.max(h,v[1]);y=Math.min(y,v[1]);}else assert.ok(Math.abs(Math.hypot(...v)-1)<1e-6);}
      const [a,b,c,na,nn,nc]=tr,f=cross(sub(b,a),sub(c,a)),area=Math.hypot(...f);assert.ok(area>1e-12,'triangle non dégénéré');for(const n of [na,nn,nc])assert.ok(dot(f,n)/area>0,'normale extérieure');if(dot(na,nn)<.9999||dot(na,nc)<.9999)lisses++;}
    volumes(p);
  }
  assert.ok(pieces.some(p=>p.mat===26)&&pieces.some(p=>p.mat===27));assert.ok(lisses>0);
  assert.ok(nb<=(niveau===0?2200:350));assert.ok(rayon>=.72&&rayon<=.8,'envergure radiale');assert.ok(h>.085&&h<.24,'racines basses');assert.equal(y,0,'contact sol');
  return nb;
}
test('enveloppe autonome, placement et taille',()=>{const p=charger(),v=p.placement;assert.equal(typeof p.creer,'function');assert.equal(v.rayon,.8);assert.ok(v.recul[0]>=v.rayon&&v.recul[1]>=v.recul[0]);assert.ok(v.pas>=1.6);assert.equal(v.raccord,0);assert.equal(v.souplesse,0);assert.ok(Buffer.byteLength(source,'utf8')<=14000);});
for(const niveau of [0,1])test('géométrie, normales, volumes, cotes et budget LOD '+niveau,()=>{const p=charger();for(const graine of graines)verifier(p.creer({graine,niveau}),niveau);});
test('saisons : litière distincte, bois et géométrie stables',()=>{const p=charger();for(const niveau of [0,1]){const sorties=saisons.map(saison=>p.creer({graine:46,niveau,saison}));for(const q of sorties)verifier(q,niveau);assert.equal(new Set(sorties.map(q=>hash(q.filter(p=>p.mat===27).map(p=>p.couleur)))).size,4);assert.equal(new Set(sorties.map(q=>hash(q.map(p=>p.tri)))).size,1);assert.equal(hash(p.creer({graine:46,niveau})),hash(sorties[2]));}});
test('déterminisme, graines, appels intercalés, VM, valeurs invalides',()=>{const a=charger(),b=charger();for(const niveau of [0,1]){const variants=new Set();for(const graine of graines){const o=Object.freeze({graine,niveau,saison:'automne'}),h=hash(a.creer(o));a.creer({graine:'autre',niveau:1-niveau,saison:'hiver'});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);variants.add(h);}assert.equal(variants.size,graines.length);}const def=hash(a.creer());for(const o of [null,false,{},NaN,{graine:NaN},{niveau:'1'},{saison:'inconnue'}])assert.equal(hash(a.creer(o)),def);});
test('créations indépendantes et LOD allégé',()=>{const p=charger(),a=p.creer(),b=p.creer(),h=hash(b);a[0].tri[0][0][0]=42;a[0].couleur[0]=42;assert.equal(hash(b),h);assert.equal(hash(p.creer()),h);assert.ok(verifier(p.creer({niveau:1}),1)<verifier(b,0));});
