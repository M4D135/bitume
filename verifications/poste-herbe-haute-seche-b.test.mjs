import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='herbe-haute-seche-b';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/'+nom+'.js'});
const hash=o=>createHash('sha256').update(JSON.stringify(o)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const graines=[0,1,42,370,20261214,-17,0xffffffff,'lisière',''];
const saisons=['printemps','ete','automne','hiver'];
function charger(){
  const interdit=()=>{throw new Error('Dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const ctx=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,
    fetch:interdit,Image:interdit,XMLHttpRequest:interdit,WebSocket:interdit,require:interdit,
    performance:Object.freeze({now:interdit}),crypto:Object.freeze({getRandomValues:interdit})},
    {codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});
  const creer=options=>{ctx.options=options;try{return vm.runInContext('BITUME.poste["'+nom+'"].creer(options)',ctx,{timeout:2000});}finally{delete ctx.options;}};
  return {ctx,creer,poste:ctx.BITUME.poste[nom],temoin};
}
function volumes(piece){
  const ids=new Map(),edges=new Map(),parent=piece.tri.map((_,i)=>i);
  function root(i){while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i];}return i;}
  const id=p=>{const k=JSON.stringify(p);if(!ids.has(k))ids.set(k,ids.size);return ids.get(k);};
  piece.tri.forEach((t,i)=>{
    const v=t.slice(0,3).map(id);
    for(let j=0;j<3;j++){
      const a=v[j],b=v[(j+1)%3],k=Math.min(a,b)+','+Math.max(a,b);
      if(!edges.has(k))edges.set(k,[]);
      const e=edges.get(k);if(e.length)parent[root(i)]=root(e[0][0]);e.push([i,a<b?1:-1]);
    }
  });
  for(const e of edges.values()){assert.equal(e.length,2,'volume fermé');assert.equal(e[0][1]+e[1][1],0,'arête orientée');}
  const comp=new Map();
  piece.tri.forEach((t,i)=>{
    const k=root(i);if(!comp.has(k))comp.set(k,{o:t[0],v:0});
    const c=comp.get(k),[a,b,d]=t.slice(0,3).map(p=>sub(p,c.o));c.v+=dot(a,cross(b,d))/6;
  });
  for(const c of comp.values())assert.ok(c.v>0,'volume orienté vers extérieur');
}
function verifier(pieces,niveau,rayon){
  let min=Infinity,max=-Infinity,total=0,lisses=0;
  const noms=new Set();assert.ok(pieces.length>=3&&pieces.length<=14);
  for(const p of pieces){
    assert.ok(p.nom.startsWith('poste-'+nom+'-'));assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,nom);assert.equal(p.mat,27);assert.equal(p.couleur.length,3);
    assert.ok(p.couleur.every(x=>Number.isFinite(x)&&x>=0&&x<=1));assert.ok(p.tri.length>0);
    total+=p.tri.length;
    for(const t of p.tri){
      assert.equal(t.length,6);
      for(let j=0;j<6;j++){
        const v=t[j];assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));
        if(j<3){min=Math.min(min,v[1]);max=Math.max(max,v[1]);assert.ok(Math.hypot(v[0],v[2])<=rayon);}
        else assert.ok(Math.abs(Math.hypot(...v)-1)<1e-6,'normale unitaire');
      }
      const f=cross(sub(t[1],t[0]),sub(t[2],t[0])),a=Math.hypot(...f);assert.ok(a>1e-12);
      for(const n of t.slice(3))assert.ok(dot(f,n)/a>0,'normale extérieure');
      if(t[3].some((x,i)=>Math.abs(x-t[4][i])>1e-5))lisses++;
    }
    volumes(p);
  }
  assert.equal(total,niveau===0?2392:290);assert.ok(total<=(niveau===0?2400:300));
  assert.ok(Math.abs(min)<1e-8,'sol y=0');assert.ok(max>=.84&&max<=.95,'hauteur voisine de 0,9 m');
  assert.ok(lisses>0);return total;
}
test('registre isolé, placement, taille et autonomie',()=>{
  const {ctx,poste,creer,temoin}=charger();assert.equal(ctx.BITUME.temoin,temoin);assert.equal(ctx.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),[nom,'temoin']);
  const p=poste.placement;assert.equal(p.recul.length,2);assert.ok(p.recul[0]>=0&&p.recul[1]>=p.recul[0]);
  assert.ok(p.pas>0&&p.rayon>0&&p.souplesse>=0&&p.souplesse<=1);assert.equal(p.raccord,0);
  assert.ok(Buffer.byteLength(source)<=14000);verifier(creer(),0,p.rayon);
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');
  assert.doesNotMatch(code,/\b(?:document|window|fetch|Image|require|Date|XMLHttpRequest|WebSocket)\b|\bMath\s*\.\s*random|\bimport\s*\(/);
});
for(const niveau of [0,1])test('géométrie fermée, cotes, normales et budget LOD '+niveau,()=>{
  const {creer,poste}=charger();for(const graine of graines)for(const vent of [-1,0,1])verifier(creer({graine,niveau,vent}),niveau,poste.placement.rayon);
});
test('saisons : teintes distinctes, ancrages secs conservés',()=>{
  const {creer,poste}=charger();for(const niveau of [0,1]){
    const p=saisons.map(saison=>creer({graine:370,niveau,saison}));
    for(const q of p)verifier(q,niveau,poste.placement.rayon);
    assert.equal(new Set(p.map(q=>hash(q.map(x=>x.couleur)))).size,4);
    assert.equal(new Set(p.map(q=>hash(q.map(x=>x.tri)))).size,1);
    assert.equal(hash(creer({graine:370,niveau})),hash(p[2]));
  }
});
test('déterminisme inter-VM, graines variées et vent',()=>{
  const a=charger(),b=charger();for(const niveau of [0,1]){
    const empreintes=new Set();for(const graine of graines){
      const o=Object.freeze({graine,niveau,saison:'hiver',vent:.4});const h=hash(a.creer(o));empreintes.add(h);
      a.creer({graine:'intercalé',niveau:1-niveau});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);
      assert.notEqual(hash(a.creer({...o,vent:-.4})),h);
    }assert.equal(empreintes.size,graines.length);
  }
});
test('repli des options invalides et absence de partage mutable',()=>{
  const {creer}=charger(),h=hash(creer());
  for(const x of [undefined,null,0,false,'',{}])assert.equal(hash(creer(x)),h);
  for(const graine of [null,NaN,Infinity,{},[]])assert.equal(hash(creer({graine})),h);
  for(const saison of [undefined,null,'inconnue','constructor'])assert.equal(hash(creer({saison})),h);
  for(const vent of [NaN,Infinity,null,'1'])assert.equal(hash(creer({vent})),h);
  for(const niveau of [null,-1,2,'1',NaN])assert.equal(hash(creer({niveau})),h);
  const a=creer();a[0].couleur[0]=10;a[0].tri[0][0][0]=42;assert.equal(hash(creer()),h);
});
