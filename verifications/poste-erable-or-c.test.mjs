import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='erable-or-c';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source);
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const graines=[0,1,449,20261214,-17,0x7fffffff,0xffffffff,'érable',''];
const budgets=[14000,3000,500];
function charger(){
  const interdit=()=>{throw new Error('Dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const c=vm.createContext({BITUME:{poste:{temoin}},Math:Object.freeze(math),Date:interdit,fetch:interdit,Image:interdit,document:undefined,require:interdit},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(c,{timeout:1000});assert.equal(c.BITUME.poste.temoin,temoin);
  return c.BITUME.poste[nom];
}
function volumes(piece){
  const edges=new Map(),vertices=new Map(),parent=piece.tri.map((_,i)=>i);
  const root=i=>{while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i];}return i;};
  const id=p=>{const k=JSON.stringify(p);if(!vertices.has(k))vertices.set(k,vertices.size);return vertices.get(k);};
  piece.tri.forEach((tri,i)=>{const a=tri.slice(0,3).map(id);for(let j=0;j<3;j++){
    const u=a[j],v=a[(j+1)%3],k=Math.min(u,v)+','+Math.max(u,v),sens=u<v?1:-1;
    if(edges.has(k)){const e=edges.get(k);parent[root(i)]=root(e.i);e.n++;e.s+=sens;}
    else edges.set(k,{i,n:1,s:sens});
  }});
  for(const e of edges.values()){assert.equal(e.n,2,'volume fermé');assert.equal(e.s,0,'orientation cohérente');}
  const vs=new Map();piece.tri.forEach(([a,b,c],i)=>{const k=root(i);if(!vs.has(k))vs.set(k,{p:a,v:0});const q=vs.get(k);q.v+=dot(sub(a,q.p),cross(sub(b,q.p),sub(c,q.p)))/6;});
  for(const q of vs.values())assert.ok(q.v>0,'volume orienté vers extérieur '+piece.nom+' '+q.v);
}
function verifier(p,niv,rayon){
  assert.ok(p.length>=2&&p.length<=14);let total=0,min=Infinity,max=-Infinity,lisses=0;const noms=new Set();
  assert.ok(p.some(x=>x.nom.includes('tronc')));
  for(const x of p){assert.ok(x.nom.startsWith('poste-'+nom+'-'));assert.equal(x.groupe,nom);assert.ok(!noms.has(x.nom));noms.add(x.nom);
    assert.ok([26,27].includes(x.mat));assert.equal(x.couleur.length,3);assert.ok(x.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));assert.ok(x.tri.length>0);
    total+=x.tri.length;for(const t of x.tri){assert.equal(t.length,6);for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      for(const v of t.slice(0,3)){min=Math.min(min,v[1]);max=Math.max(max,v[1]);assert.ok(Math.hypot(v[0],v[2])<=rayon,'encombrement');}
      const face=cross(sub(t[1],t[0]),sub(t[2],t[0]));assert.ok(Math.hypot(...face)>1e-12);
      for(const v of t.slice(3)){assert.ok(Math.abs(Math.hypot(...v)-1)<1e-6);assert.ok(dot(v,face)>0,'normale extérieure');}
      if(t[3].some((v,i)=>Math.abs(v-t[4][i])>1e-5))lisses++;
    }volumes(x);
  }
  assert.ok(lisses>0);assert.ok(total<=budgets[niv]);assert.equal(min,0);assert.ok(max>=13.95&&max<=14.55,'hauteur '+max);return total;
}
test('enveloppe autonome, placement et taille',()=>{const p=charger();assert.ok(Buffer.byteLength(source)<=14000);assert.ok(p.placement.recul[0]>=0&&p.placement.recul[1]>=p.placement.recul[0]);assert.ok(p.placement.pas>0&&p.placement.rayon>0);assert.ok(p.placement.souplesse>=0&&p.placement.souplesse<=1);assert.equal(p.placement.raccord,0);assert.doesNotMatch(source,/\bMath\.random\s*\(|\bDate\s*\(|\bfetch\s*\(/);});
for(const niveau of [0,1,2])test('géométrie, volumes, normales, cotes et budget LOD '+niveau,()=>{const p=charger();for(const graine of graines)verifier(p.creer({graine,niveau}),niveau,p.placement.rayon);});
test('saisons : tronc invariant, palettes et reproduction saisonnières',()=>{const p=charger();for(const niveau of [0,1,2]){const results=['printemps','ete','automne','hiver'].map(saison=>p.creer({graine:449,niveau,saison}));for(const x of results)verifier(x,niveau,p.placement.rayon);assert.equal(new Set(results.map(hash)).size,4);for(const x of results)assert.equal(hash(x.filter(y=>y.mat===26)),hash(results[0].filter(y=>y.mat===26)));assert.ok(results[3].every(y=>y.mat===26));assert.ok(results.slice(0,3).every(x=>x.some(y=>y.mat===27)));if(niveau===0){assert.ok(results[0].some(y=>y.nom.endsWith('fleurs')));assert.ok(results[1].some(y=>y.nom.endsWith('samares')));}}});
test('déterminisme, valeurs hors domaine, vent, indépendance et diversité',()=>{const p=charger(),q=charger();for(const niveau of [0,1,2]){const o=Object.freeze({graine:'érable',niveau,saison:'automne',vent:.5});const a=p.creer(o),h=hash(a);p.creer({graine:44,niveau,vent:-1});assert.equal(hash(p.creer(o)),h);assert.equal(hash(q.creer(o)),h);a[0].tri[0][0][0]=42;assert.equal(hash(p.creer(o)),h);assert.notEqual(hash(p.creer({...o,graine:17})),h);assert.notEqual(hash(p.creer({...o,vent:-.5})),h);assert.equal(hash(p.creer({niveau,graine:NaN,vent:Infinity,saison:'inconnue'})),hash(p.creer({niveau})));}assert.equal(hash(p.creer(null)),hash(p.creer({})));});
