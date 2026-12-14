import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='feuillu-miniature-b';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source);
const graines=[0,1,421,20261214,-17,0x7fffffff,0xffffffff,'diorama','érable','',...Array.from({length:32},(_,i)=>Math.imul(i+1,0x9e3779b1))];
const saisons=['printemps','ete','automne','hiver'];
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
function charger(){const interdit=()=>{throw Error('Dépendance interdite');};const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true}),c=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,fetch:interdit,document:undefined,Image:interdit,require:interdit},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(c,{timeout:1000});assert.equal(c.BITUME.temoin,temoin);assert.equal(c.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(c.BITUME.poste).sort(),[nom,'temoin'].sort());
  return c.BITUME.poste[nom];}
function verifier(pieces,niveau,saison,placement){let count=0,ymin=Infinity,ymax=-Infinity,lisses=0,rayon=0;const noms=new Set();
  assert.ok(pieces.length>0&&pieces.length<=14);
  for(const p of pieces){assert.ok(p.nom.startsWith('poste-'+nom+'-'));assert.equal(p.groupe,nom);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.ok([26,27].includes(p.mat));assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));assert.ok(p.tri.length);count+=p.tri.length;
    const edges=new Map(),vertices=new Map(),parents=p.tri.map((_,i)=>i),volumes=new Map();
    const root=i=>{while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;};
    const id=v=>{const k=JSON.stringify(v);if(!vertices.has(k))vertices.set(k,vertices.size);return vertices.get(k);};
    p.tri.forEach((t,index)=>{assert.equal(t.length,6);for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      const [a,b,c,...ns]=t,f=cross(sub(b,a),sub(c,a)),area=Math.hypot(...f);assert.ok(area>1e-12);
      for(const n of ns){assert.ok(Math.abs(Math.hypot(...n)-1)<1e-6);assert.ok(dot(f,n)/area>1e-8,'normale extérieure');}
      if(ns[0].some((v,i)=>Math.abs(v-ns[1][i])>1e-5))lisses++;
      for(const v of [a,b,c]){ymin=Math.min(ymin,v[1]);ymax=Math.max(ymax,v[1]);rayon=Math.max(rayon,Math.hypot(v[0],v[2]));}
      const ids=[a,b,c].map(id);for(let j=0;j<3;j++){const u=ids[j],v=ids[(j+1)%3],k=Math.min(u,v)+','+Math.max(u,v),sens=u<v?1:-1;
        if(!edges.has(k))edges.set(k,[]);const es=edges.get(k);if(es.length)parents[root(index)]=root(es[0].index);es.push({index,sens});}
    });
    for(const es of edges.values()){assert.equal(es.length,2,'volume fermé');assert.equal(es[0].sens+es[1].sens,0,'arête orientée');}
    p.tri.forEach((t,i)=>{const k=root(i);if(!volumes.has(k))volumes.set(k,{o:t[0],v:0});const q=volumes.get(k),[a,b,c]=t.slice(0,3).map(v=>sub(v,q.o));q.v+=dot(a,cross(b,c))/6;});
    for(const q of volumes.values())assert.ok(q.v>0,'volume orienté vers extérieur');
  }
  assert.ok(noms.has('poste-'+nom+'-tronc'));assert.ok(lisses>0);assert.ok(count<=(niveau===0?900:150));assert.ok(Math.abs(ymin)<1e-9);assert.ok(rayon<=placement.rayon);
  if(saison==='hiver'){assert.ok(ymax>.83&&ymax<=1+1e-9);assert.ok(!pieces.some(p=>p.mat===27));}
  else{assert.ok(Math.abs(ymax-1)<1e-9);assert.ok(pieces.filter(p=>p.mat===27).length>=3);assert.equal(count,niveau===0?896:146);}
}
test('registre autonome, placement et source bornée',()=>{const a=charger(),p=a.placement;assert.ok(Buffer.byteLength(source,'utf8')<=14000);assert.ok(p.recul[0]>=0&&p.recul[1]>=p.recul[0]);assert.ok(p.pas>2*p.rayon&&p.souplesse>=0&&p.souplesse<=1);assert.equal(p.raccord,0);assert.equal(hash(a.creer()),hash(a.creer({})));});
for(const niveau of [0,1])test('géométrie, normales, volumes, cotes, saisons et budget niveau '+niveau,()=>{const a=charger();for(const graine of graines)for(const saison of saisons)verifier(a.creer({graine,niveau,saison}),niveau,saison,a.placement);});
test('déterminisme, diversité des graines et des saisons, indépendance des tableaux',()=>{const a=charger(),b=charger();for(const niveau of [0,1]){const variants=[];for(const graine of graines.slice(0,10)){const o=Object.freeze({graine,niveau}),p=a.creer(o),h=hash(p);a.creer({graine:17,niveau:1-niveau});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);variants.push(h);assert.equal(hash(a.creer({...o,saison:'automne'})),h);assert.equal(new Set(saisons.map(saison=>hash(a.creer({...o,saison})))).size,4);p[0].tri[0][0][0]=42;p[0].couleur[0]=42;assert.equal(hash(a.creer(o)),h);}assert.equal(new Set(variants).size,variants.length);}});
test('options invalides et valeurs par défaut',()=>{const a=charger(),h=hash(a.creer());for(const o of [null,false,0,'',{}, {graine:NaN},{graine:Infinity},{saison:'inconnue'},{niveau:'1'},{niveau:2}])assert.equal(hash(a.creer(o)),h);});
