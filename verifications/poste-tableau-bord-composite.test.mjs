import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
const nom='tableau-bord-composite';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/'+nom+'.js'});
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const graines=[0,1,46,-17,0xffffffff,20261214,'atelier',''];
function charger(){
  const interdit=()=>{throw new Error('Dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const ctx=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,performance:{now:interdit},fetch:interdit,Image:interdit,require:interdit,XMLHttpRequest:interdit,WebSocket:interdit,document:undefined,window:undefined},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});assert.equal(ctx.BITUME.temoin,temoin);assert.equal(ctx.BITUME.poste.temoin,temoin);
  return {ctx,poste:ctx.BITUME.poste[nom],creer(options){ctx.o=options;try{return vm.runInContext('BITUME.poste["'+nom+'"].creer(o)',ctx,{timeout:2000});}finally{delete ctx.o;}}};
}
function volumes(piece){
  const ids=new Map(),edges=new Map(),parents=piece.tri.map((_,i)=>i);
  const root=i=>{while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;};
  const id=p=>{const k=JSON.stringify(p);if(!ids.has(k))ids.set(k,ids.size);return ids.get(k);};
  for(const [i,t] of piece.tri.entries()){
    const v=t.slice(0,3).map(id);
    for(let j=0;j<3;j++){
      const a=v[j],b=v[(j+1)%3],k=Math.min(a,b)+','+Math.max(a,b);
      if(!edges.has(k))edges.set(k,[]);const e=edges.get(k);if(e.length)parents[root(i)]=root(e[0][0]);e.push([i,a<b?1:-1]);
    }
  }
  for(const [k,e] of edges){assert.equal(e.length,2,piece.nom+' arête fermée '+k);assert.equal(e[0][1]+e[1][1],0,piece.nom+' orientation '+k);}
  const components=new Map();
  piece.tri.forEach((t,i)=>{const r=root(i);if(!components.has(r))components.set(r,{o:t[0],v:0});const c=components.get(r),[a,b,d]=t.slice(0,3).map(p=>sub(p,c.o));c.v+=dot(a,cross(b,d))/6;});
  for(const {v} of components.values())assert.ok(v>1e-14,piece.nom+' volume extérieur '+v);
  return components.size;
}
function verifier(pieces,niveau){
  assert.ok(Array.isArray(pieces)&&pieces.length>0&&pieces.length<=14);
  const noms=new Set(),min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];let n=0,lisse=0;
  for(const p of pieces){
    assert.match(p.nom,/^poste-tableau-bord-composite-/);assert.ok(!noms.has(p.nom));noms.add(p.nom);assert.equal(p.groupe,nom);
    assert.ok([7.125,1.25].includes(p.mat));assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    assert.ok(p.tri.length);n+=p.tri.length;
    for(const t of p.tri){
      assert.equal(t.length,6);
      t.forEach((v,i)=>{assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));if(i<3){v.forEach((x,j)=>{min[j]=Math.min(min[j],x);max[j]=Math.max(max[j],x);});}else assert.ok(Math.abs(Math.hypot(...v)-1)<1e-6);});
      const face=cross(sub(t[1],t[0]),sub(t[2],t[0])),area=Math.hypot(...face);assert.ok(area>1e-12,p.nom+' dégénérescence');
      for(const normal of t.slice(3))assert.ok(dot(face,normal)/area>1e-8,p.nom+' normale extérieure');
      if(t[3].some((x,i)=>Math.abs(x-t[4][i])>1e-5||Math.abs(x-t[5][i])>1e-5))lisse++;
    }
    const c=volumes(p);
    if(p.nom.endsWith('vis-torx')){assert.equal(c,6);assert.equal(p.mat,1.25);}
    if(p.nom.endsWith('nervures-internes'))assert.equal(c,niveau===0?5:3);
  }
  assert.ok(n<=(niveau===0?4500:500));assert.ok(lisse>0);
  assert.ok(Math.abs(max[2]-min[2]-1.2)<1e-9);assert.ok(Math.abs(max[0]-min[0]-.35)<.004);
  assert.ok(Math.abs(min[1])<1e-9&&max[1]>.19&&max[1]<.25);
  assert.ok(noms.has('poste-'+nom+'-coque-carbone')&&noms.has('poste-'+nom+'-vis-torx'));
  assert.equal(noms.has('poste-'+nom+'-serge-trame'),niveau===0);
  return n;
}
test('registre isolé, placement et source autonome',()=>{
  const {ctx,poste}=charger();assert.deepEqual(Object.keys(ctx.BITUME).sort(),['poste','temoin']);assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),[nom,'temoin']);
  const p=poste.placement;assert.equal(p.recul.length,2);assert.ok(p.recul.every(Number.isFinite));assert.ok(p.recul[0]<=p.recul[1]&&p.pas>0&&p.rayon>=.6&&p.souplesse===0&&p.raccord===0);
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');assert.doesNotMatch(code,/\b(?:Date|document|window|fetch|XMLHttpRequest|WebSocket|Image|require)\b|\bMath\s*\.\s*random|\bimport\s*(?:\(|['"{*])|\bexport\s/);
});
for(const niveau of [0,1])test('géométrie fermée, cotes, normales et budget niveau '+niveau,()=>{const {creer}=charger();for(const graine of graines)verifier(creer({graine,niveau}),niveau);});
test('déterminisme, saisons neutres, niveaux et entrées invalides',()=>{
  const a=charger(),b=charger();for(const niveau of [0,1]){
    for(const graine of graines){const o=Object.freeze({graine,niveau}),h=hash(a.creer(o));a.creer({graine:999,niveau:1-niveau});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);for(const saison of ['printemps','ete','automne','hiver'])assert.equal(hash(a.creer({...o,saison,vent:1})),h);}
    assert.notEqual(hash(a.creer({graine:1,niveau})),hash(a.creer({graine:2,niveau})));
  }
  const defaut=hash(a.creer());for(const o of [null,undefined,false,0,'carbone',{}])assert.equal(hash(a.creer(o)),defaut);
  for(const graine of [NaN,Infinity,-Infinity,{},null,undefined])assert.equal(hash(a.creer({graine})),defaut);
  for(const niveau of [NaN,Infinity,2,-1,'1',null])assert.equal(hash(a.creer({niveau})),defaut);
});
test('aucun partage mutable et simplification réelle',()=>{
  const {creer}=charger();const a=creer({graine:1}),b=creer({graine:1}),h=hash(b);a[0].couleur[0]=1;a[0].tri[0][0][0]=42;a[0].tri[0][3][0]=42;assert.equal(hash(b),h);assert.equal(hash(creer({graine:1})),h);
  const compter=p=>p.reduce((s,x)=>s+x.tri.length,0);assert.ok(compter(creer({niveau:1}))<compter(b)/4);
});
