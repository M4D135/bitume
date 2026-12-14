import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source=readFileSync(new URL('../src/poste/mousse-roche.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/mousse-roche.js'});
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const graines=[0,1,74,20261214,-17,0x7fffffff,0xffffffff,'foret','mousse-roche',''];
const saisons=['printemps','ete','automne','hiver'];
function charger(){
  const interdit=nom=>()=>{throw Error('Dependance interdite : '+nom);};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit('Math.random')});
  const temoin=Object.freeze({intact:true});
  const ctx=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit('Date'),fetch:interdit('fetch'),XMLHttpRequest:interdit('XHR'),Image:interdit('Image'),require:interdit('require'),performance:Object.freeze({now:interdit('performance.now')}),crypto:Object.freeze({getRandomValues:interdit('crypto')})},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});
  const module=ctx.BITUME.poste['mousse-roche'];
  assert.equal(ctx.BITUME.temoin,temoin);assert.equal(ctx.BITUME.poste.temoin,temoin);
  return {ctx,module,creer(options){ctx.options=options;try{return vm.runInContext("BITUME.poste['mousse-roche'].creer(options)",ctx,{timeout:3000});}finally{delete ctx.options;}}};
}
function volumes(piece){
  const edges=new Map(),vertices=new Map(),parent=piece.tri.map((_,i)=>i);
  const id=p=>{const k=JSON.stringify(p);if(!vertices.has(k))vertices.set(k,vertices.size);return vertices.get(k);};
  const root=i=>{while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i];}return i;};
  piece.tri.forEach((tri,i)=>{const a=tri.slice(0,3).map(id);for(let j=0;j<3;j++){
    const u=a[j],v=a[(j+1)%3],k=Math.min(u,v)+','+Math.max(u,v),sens=u<v?1:-1;
    if(!edges.has(k))edges.set(k,[]);const e=edges.get(k);if(e.length)parent[root(i)]=root(e[0][0]);e.push([i,sens]);
  }});
  for(const [k,e] of edges){assert.equal(e.length,2,piece.nom+' arete '+k);assert.equal(e[0][1]+e[1][1],0,piece.nom+' orientation '+k);}
  const composantes=new Map();piece.tri.forEach((tri,i)=>{const r=root(i);if(!composantes.has(r))composantes.set(r,{o:tri[0],v:0});const q=composantes.get(r),[a,b,c]=tri.slice(0,3).map(p=>sub(p,q.o));q.v+=dot(a,cross(b,c))/6;});
  for(const q of composantes.values())assert.ok(q.v>0,piece.nom+' volume positif');
}
function verifier(pieces,niveau,placement){
  assert.ok(pieces.length>=7&&pieces.length<=14);let total=0,ymin=Infinity,ymax=-Infinity,rmax=0,lisses=0;
  const noms=new Set(),mats=new Set();
  for(const p of pieces){assert.match(p.nom,/^poste-mousse-roche-.+$/);assert.ok(!noms.has(p.nom));noms.add(p.nom);assert.equal(p.groupe,'mousse-roche');assert.ok([23,27,26,18.125].includes(p.mat));mats.add(p.mat);
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));assert.ok(p.tri.length>0);total+=p.tri.length;
    for(const t of p.tri){assert.equal(t.length,6);for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite),p.nom+' NaN/Inf');}
      for(const v of t.slice(0,3)){ymin=Math.min(ymin,v[1]);ymax=Math.max(ymax,v[1]);rmax=Math.max(rmax,Math.hypot(v[0],v[2]));}
      const f=cross(sub(t[1],t[0]),sub(t[2],t[0])),a=Math.hypot(...f);assert.ok(a>1e-12,p.nom+' triangle non degenere');
      for(const n of t.slice(3)){assert.ok(Math.abs(Math.hypot(...n)-1)<1e-6,p.nom+' normale unitaire');assert.ok(dot(f,n)/a>0,p.nom+' normale du cote de la face');}
      if(t[3].some((v,i)=>Math.abs(v-t[4][i])>1e-5))lisses++;
    }
    volumes(p);
  }
  assert.ok(mats.has(23)&&mats.has(27)&&mats.has(18.125));assert.ok([...noms].some(n=>n.includes('fougere')));assert.ok([...noms].some(n=>n.includes('lichen')));assert.ok(lisses>0);
  assert.equal(ymin,0);assert.ok(ymax>=1.10&&ymax<=1.24,'hauteur proche de 1,2 m : '+ymax);assert.ok(rmax<=placement.rayon,'rayon '+rmax);
  assert.equal(total,niveau===0?3388:376);assert.ok(total<=(niveau===0?3400:400));return total;
}
test('module autonome, taille et placement',()=>{
  const {ctx,module,creer}=charger();assert.deepEqual(Object.keys(ctx.BITUME).sort(),['poste','temoin']);assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),['mousse-roche','temoin']);
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);const p=module.placement;assert.ok(p.recul[0]>=0&&p.recul[1]>=p.recul[0]&&p.pas>0&&p.rayon>0);assert.ok(p.souplesse>=0&&p.souplesse<=1);assert.equal(p.raccord,0);
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');assert.doesNotMatch(code,/\bMath\s*\.\s*random|\b(?:Date|document|window|fetch|XMLHttpRequest|WebSocket|Image|require)\b/);
  verifier(creer(),0,p);
});
for(const niveau of [0,1])test('geometrie, volumes, cotes et saisons LOD '+niveau,()=>{
  const {module,creer}=charger();for(const graine of graines)for(const saison of saisons)verifier(creer({graine,niveau,saison}),niveau,module.placement);
});
test('determinisme, variation des graines et isolation des tableaux',()=>{
  const a=charger(),b=charger();for(const niveau of [0,1]){
    const h=new Set();for(const graine of graines){const o=Object.freeze({graine,niveau,saison:'automne'}),p=a.creer(o),e=hash(p);h.add(hash(p.map(x=>x.tri)));a.creer({graine:3,niveau:1-niveau});assert.equal(hash(a.creer(o)),e);assert.equal(hash(b.creer(o)),e);p[0].couleur[0]=2;p[0].tri[0][0][0]=42;assert.equal(hash(a.creer(o)),e);}assert.equal(h.size,graines.length);
  }
});
test('defauts, parametres invalides et evolution saisonniere',()=>{
  const {creer}=charger(),def=hash(creer());for(const o of [undefined,null,false,0,'',{}, {graine:NaN},{graine:Infinity},{graine:{}},{niveau:2},{niveau:'1'},{saison:'inconnue'},{saison:null},{saison:'automne'}])assert.equal(hash(creer(o)),def);
  for(const niveau of [0,1]){const p=saisons.map(saison=>creer({graine:74,niveau,saison}));const feuilles=p.map(ps=>hash(ps.filter(x=>x.mat===27).map(x=>x.couleur)));assert.equal(new Set(feuilles).size,4);assert.equal(new Set(p.map(ps=>hash(ps.find(x=>x.nom.endsWith('-roche'))))).size,1);const f=p.map(ps=>hash(ps.filter(x=>x.nom.includes('fougere')).map(x=>x.tri)));assert.notEqual(f[2],f[3]);}
});
