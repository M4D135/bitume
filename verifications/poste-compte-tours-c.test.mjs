import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='compte-tours-c', prefix='poste-'+nom+'-';
const source=readFileSync(new URL('../src/poste/compte-tours-c.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/compte-tours-c.js'});
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const matieres=new Set([1.25,7,7.25,7.375,17,18.125]);
const graines=[0,1,46,20261214,-17,0xffffffff,'cockpit',''];
function charger(){
  const interdit=nom=>()=>{throw new Error('Dépendance interdite : '+nom);};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit('random')});
  const temoin=Object.freeze({intact:true});
  const ctx=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit('Date'),fetch:interdit('fetch'),Image:interdit('Image'),require:interdit('require'),performance:{now:interdit('performance.now')},crypto:{getRandomValues:interdit('crypto')},setTimeout:interdit('setTimeout')},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});
  assert.equal(ctx.BITUME.temoin,temoin);assert.equal(ctx.BITUME.poste.temoin,temoin);
  return {ctx,poste:ctx.BITUME.poste[nom],creer(options){ctx.options=options;try{return vm.runInContext('BITUME.poste["compte-tours-c"].creer(options)',ctx,{timeout:2000});}finally{delete ctx.options;}}};
}
// Vérifie chaque arête, puis chaque composante fermée par volume signé.
function volumes(piece){
  const points=new Map(),edges=new Map(),parent=piece.tri.map((_,i)=>i);
  const root=i=>{while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i];}return i;};
  const id=p=>{const k=JSON.stringify(p);if(!points.has(k))points.set(k,points.size);return points.get(k);};
  piece.tri.forEach((t,i)=>{
    const ids=t.slice(0,3).map(id);
    for(let j=0;j<3;j++){
      const a=ids[j],b=ids[(j+1)%3],k=Math.min(a,b)+','+Math.max(a,b);
      if(!edges.has(k))edges.set(k,[]);
      const e=edges.get(k);if(e.length)parent[root(i)]=root(e[0][0]);e.push([i,a<b?1:-1]);
    }
  });
  for(const e of edges.values()){assert.equal(e.length,2,piece.nom+' : arête fermée');assert.equal(e[0][1]+e[1][1],0,piece.nom+' : orientation');}
  const comp=new Map();
  piece.tri.forEach((t,i)=>{
    const k=root(i);if(!comp.has(k))comp.set(k,{o:t[0],v:0});
    const c=comp.get(k),[a,b,d]=t.slice(0,3).map(p=>sub(p,c.o));c.v+=dot(a,cross(b,d))/6;
  });
  for(const c of comp.values())assert.ok(c.v>0,piece.nom+' : volume extérieur');
  return comp.size;
}
function verifier(ps,n){
  assert.equal(ps.length,9);const noms=new Set(),min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];let total=0,lisses=0,traits=0;
  for(const p of ps){
    assert.ok(p.nom.startsWith(prefix)&&!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,nom);assert.ok(matieres.has(p.mat));assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(x=>Number.isFinite(x)&&x>=0&&x<=1));
    total+=p.tri.length;assert.ok(p.tri.length>0);
    for(const t of p.tri){
      assert.equal(t.length,6);
      for(let j=0;j<6;j++){
        assert.equal(t[j].length,3);assert.ok(t[j].every(Number.isFinite),p.nom+' : NaN/Inf');
        if(j<3)for(let k=0;k<3;k++){min[k]=Math.min(min[k],t[j][k]);max[k]=Math.max(max[k],t[j][k]);}
        else assert.ok(Math.abs(Math.hypot(...t[j])-1)<1e-8,p.nom+' : normale unitaire');
      }
      const f=cross(sub(t[1],t[0]),sub(t[2],t[0])),a=Math.hypot(...f);assert.ok(a>1e-12,p.nom+' : face non dégénérée');
      for(const v of t.slice(3))assert.ok(dot(v,f)/a>1e-8,p.nom+' : normale extérieure');
      if(t[3].some((v,i)=>Math.abs(v-t[4][i])>1e-6))lisses++;
    }
    const c=volumes(p);
    if(p.nom.includes('graduations'))traits+=c;else assert.equal(c,1,p.nom+' : solide unique');
  }
  assert.equal(traits,50);assert.ok(lisses>0);assert.ok(total<=(n===0?4500:700));
  assert.ok(Math.abs(max[1]-.11)<1e-9&&Math.abs(min[1])<1e-9,'diamètre vertical et sol');
  assert.ok(Math.abs(max[2]-.055)<1e-9&&Math.abs(min[2]+.055)<1e-9,'diamètre transversal');
  assert.ok(Math.abs(max[0]-.026)<1e-9&&Math.abs(min[0]+.0058)<1e-9,'profondeur');
  const verre=ps.find(p=>p.nom===prefix+'verre');assert.equal(verre.fx,true);assert.ok(verre.alpha>0&&verre.alpha<.2);
  const v=verre.tri.flatMap(t=>t.slice(0,3));
  assert.ok(v.some(p=>Math.hypot(p[1]-.055,p[2])<1e-10&&Math.abs(p[0]+.0058)<1e-10));
  assert.ok(v.some(p=>Math.hypot(p[1]-.055,p[2])>.051&&p[0]>-.0042),'verre bombé');
  assert.equal(ps.find(p=>p.nom===prefix+'lunette').mat,1.25);
  return total;
}
test('enveloppe autonome, taille et placement',()=>{
  const {ctx,poste,creer}=charger();assert.deepEqual(Object.keys(ctx.BITUME).sort(),['poste','temoin']);assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),[nom,'temoin']);
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');assert.doesNotMatch(code,/\b(?:document|window|fetch|Image|Date|require|XMLHttpRequest|WebSocket)\b|Math\s*\.\s*random/);
  const p=poste.placement;assert.equal(p.rayon,.055);assert.equal(p.souplesse,0);assert.equal(p.raccord,0);assert.ok(p.recul[0]<=p.recul[1]&&p.pas>=.11);verifier(creer(),0);
});
for(const n of [0,1])test('LOD '+n+' : cotes, 50 traits, normales, volumes, budget',()=>{
  const {creer}=charger();for(const graine of graines)verifier(creer({niveau:n,graine}),n);
});
test('déterminisme, saisons sans effet pour un instrument, LOD distinct',()=>{
  const a=charger(),b=charger();
  for(const niveau of [0,1])for(const graine of graines){
    const o=Object.freeze({niveau,graine});const attendu=hash(a.creer(o));
    a.creer({niveau:1-niveau,graine:'intercalé'});assert.equal(hash(a.creer(o)),attendu);assert.equal(hash(b.creer(o)),attendu);
    for(const saison of ['printemps','ete','automne','hiver'])assert.equal(hash(a.creer({...o,saison,vent:.7})),attendu);
  }
  assert.notEqual(hash(a.creer({graine:0})),hash(a.creer({graine:1})));
  assert.ok(verifier(a.creer({niveau:1}),1)<verifier(a.creer({niveau:0}),0));
});
test('repli déterministe et pas de tableaux mutables partagés',()=>{
  const {creer}=charger();const attendu=hash(creer());
  for(const o of [undefined,null,0,false,'cadran',{}, {graine:NaN},{graine:Infinity},{graine:{}},{niveau:'1'},{niveau:NaN}])assert.equal(hash(creer(o)),attendu);
  const a=creer(),b=creer();a[0].tri[0][0][0]=42;a[0].tri[0][3][0]=42;a[0].couleur[0]=42;assert.equal(hash(b),attendu);assert.equal(hash(creer()),attendu);
});
