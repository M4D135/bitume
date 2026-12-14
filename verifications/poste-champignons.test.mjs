import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source=readFileSync(new URL('../src/poste/champignons.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/champignons.js'});
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const graines=[0,1,75,20261214,-17,0x7fffffff,0xffffffff,'foret','automne',''];
const saisons=['printemps','ete','automne','hiver'];
function charger(){
  const interdit=nom=>()=>{throw Error('Interdit : '+nom);};
  const MathLocal=Object.create(Math);Object.defineProperty(MathLocal,'random',{value:interdit('random')});
  const temoin=Object.freeze({intact:true});
  const c=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(MathLocal),Date:interdit('Date'),fetch:interdit('fetch'),require:interdit('require'),Image:interdit('Image'),performance:{now:interdit('now')}},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(c,{timeout:1000});assert.equal(c.BITUME.temoin,temoin);assert.equal(c.BITUME.poste.temoin,temoin);
  return {c,creer(o){c.options=o;try{return vm.runInContext('BITUME.poste.champignons.creer(options)',c,{timeout:2000});}finally{delete c.options;}}};
}
function volumes(p){
  const edges=new Map(),vertices=new Map(),parent=p.tri.map((_,i)=>i);
  const root=i=>{while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i];}return i;};
  const id=v=>{const k=JSON.stringify(v);if(!vertices.has(k))vertices.set(k,vertices.size);return vertices.get(k);};
  p.tri.forEach((t,i)=>{const a=t.slice(0,3).map(id);for(let j=0;j<3;j++){
    const u=a[j],v=a[(j+1)%3],k=Math.min(u,v)+','+Math.max(u,v),d=u<v?1:-1;
    if(!edges.has(k))edges.set(k,[]);const e=edges.get(k);if(e.length)parent[root(i)]=root(e[0][0]);e.push([i,d]);
  }});
  for(const e of edges.values()){assert.equal(e.length,2,p.nom+' arête fermée');assert.equal(e[0][1]+e[1][1],0,p.nom+' orientation');}
  const components=new Map();p.tri.forEach((t,i)=>{const k=root(i);if(!components.has(k))components.set(k,{o:t[0],v:0});const r=components.get(k),[a,b,c]=t.slice(0,3).map(v=>sub(v,r.o));r.v+=dot(a,cross(b,c))/6;});
  for(const r of components.values())assert.ok(r.v>0,p.nom+' volume extérieur '+r.v);
}
function verifier(pieces,niveau,saison){
  assert.ok(pieces.length<=14&&pieces.length>=7);const noms=new Set();let nb=0,min=Infinity,max=0,rayon=0,lisses=0;
  for(const p of pieces){assert.match(p.nom,/^poste-champignons-/);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,'champignons');assert.ok([7,27].includes(p.mat));assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));assert.ok(p.tri.length);
    for(const t of p.tri){nb++;assert.equal(t.length,6);for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      const [a,b,c,na,nn,nc]=t,f=cross(sub(b,a),sub(c,a)),aire=Math.hypot(...f);assert.ok(aire>1e-12,p.nom+' aire');
      for(const n of [na,nn,nc]){assert.ok(Math.abs(Math.hypot(...n)-1)<1e-6);assert.ok(dot(f,n)/aire>1e-8,p.nom+' normale extérieure');}
      if(hash(na)!==hash(nn))lisses++;
      for(const v of [a,b,c]){min=Math.min(min,v[1]);max=Math.max(max,v[1]);rayon=Math.max(rayon,Math.hypot(v[0],v[2]));}
    }volumes(p);
  }
  assert.ok(lisses>0);for(const nom of ['cep','girolle','coprin','feuille0'])assert.ok(noms.has('poste-champignons-'+nom));
  assert.ok(nb<=(niveau===1?200:1800),String(nb));assert.equal(min,0);assert.ok(max<=.15&&max>=(saison==='hiver'?.075:.10),String(max));assert.ok(rayon<=.44,String(rayon));return nb;
}
test('registre autonome, placement et source bornée',()=>{
  const {c,creer}=charger();assert.deepEqual(Object.keys(c.BITUME).sort(),['poste','temoin']);assert.deepEqual(Object.keys(c.BITUME.poste).sort(),['champignons','temoin']);
  const p=c.BITUME.poste.champignons.placement;assert.ok(p.recul[0]>=0&&p.recul[1]>=p.recul[0]&&p.pas>0&&p.souplesse>=0&&p.souplesse<=1&&p.rayon===.44&&p.raccord===0);
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');assert.doesNotMatch(code,/\b(?:document|window|fetch|Image|Date|require|XMLHttpRequest|WebSocket)\b|Math\s*\.\s*random/);assert.equal(hash(creer()),hash(creer({})));
});
for(const niveau of [0,1])test('géométrie, volumes, normales, cotes, saisons, LOD '+niveau,()=>{
  const {creer}=charger();for(const graine of graines)for(const saison of saisons){const nb=verifier(creer({graine,niveau,saison}),niveau,saison);if(saison==='automne')assert.equal(nb,niveau===1?200:1796);}
});
test('saisons et variantes : défaut automne, hiver plus rare et plus petit',()=>{
  const {creer}=charger();for(const niveau of [0,1]){const a=creer({graine:75,niveau});assert.equal(hash(a),hash(creer({graine:75,niveau,saison:'automne'})));assert.equal(hash(a),hash(creer({graine:75,niveau,saison:'inconnue'})));
    assert.equal(new Set(saisons.map(saison=>hash(creer({graine:75,niveau,saison})))).size,4);assert.ok(creer({graine:75,niveau,saison:'hiver'}).reduce((s,p)=>s+p.tri.length,0)<=a.reduce((s,p)=>s+p.tri.length,0));
  }
});
test('déterminisme, graines invalides, options et absence de partage mutable',()=>{
  const a=charger(),b=charger();for(const niveau of [0,1]){const empreintes=new Set();for(const graine of graines){const o=Object.freeze({graine,niveau,saison:'automne'}),p=a.creer(o),h=hash(p);empreintes.add(h);a.creer({graine:'autre',niveau:1-niveau});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);p[0].tri[0][0][0]=42;p[0].couleur[0]=42;assert.equal(hash(a.creer(o)),h);}assert.equal(empreintes.size,graines.length);}
  for(const graine of [null,NaN,Infinity,-Infinity,{},[]])assert.equal(hash(a.creer({graine})),hash(a.creer()));
});
