import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='branche-or-e';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source);
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const graines=[0,1,24,27,46,99,20261214,-17,0xffffffff,'érable',''];
const saisons=['printemps','ete','automne','hiver'];
function charger(){
  const interdit=()=>{throw Error('dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const ctx=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,fetch:interdit,Image:interdit,require:interdit},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});
  assert.equal(ctx.BITUME.temoin,temoin);assert.equal(ctx.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),[nom,'temoin']);
  return ctx.BITUME.poste[nom];
}
function volumes(piece){
  const ids=new Map(),edges=new Map(),parents=piece.tri.map((_,i)=>i);
  const racine=i=>{while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;};
  const id=p=>{const k=JSON.stringify(p);if(!ids.has(k))ids.set(k,ids.size);return ids.get(k);};
  for(const [i,t] of piece.tri.entries()){
    const v=t.slice(0,3).map(id);
    for(let j=0;j<3;j++){
      const a=v[j],b=v[(j+1)%3],k=Math.min(a,b)+','+Math.max(a,b),sens=a<b?1:-1;
      if(!edges.has(k))edges.set(k,[]);const e=edges.get(k);
      if(e.length)parents[racine(i)]=racine(e[0][0]);e.push([i,sens]);
    }
  }
  for(const e of edges.values()){assert.equal(e.length,2,'arête fermée');assert.equal(e[0][1]+e[1][1],0,'orientation de l’arête');}
  const comp=new Map();
  for(const [i,t] of piece.tri.entries()){
    const r=racine(i);if(!comp.has(r))comp.set(r,{o:t[0],v:0});const c=comp.get(r);
    const [a,b,d]=t.slice(0,3).map(p=>sub(p,c.o));c.v+=dot(a,cross(b,d))/6;
  }
  for(const c of comp.values())assert.ok(c.v>0,'volume orienté vers extérieur');
  return comp.size;
}
function verifier(pieces,niveau,saison){
  assert.ok(pieces.length>0&&pieces.length<=14);
  const names=new Set(),min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];let n=0,feuilles=0,lisses=0;
  for(const p of pieces){
    assert.match(p.nom,/^poste-branche-or-e-/);assert.ok(!names.has(p.nom));names.add(p.nom);
    assert.equal(p.groupe,nom);assert.ok([26,27].includes(p.mat));
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    assert.ok(p.tri.length);n+=p.tri.length;
    for(const t of p.tri){
      assert.equal(t.length,6);
      for(const [i,v] of t.entries()){
        assert.equal(v.length,3);assert.ok(v.every(Number.isFinite),'NaN/infini');
        if(i<3)for(let j=0;j<3;j++){min[j]=Math.min(min[j],v[j]);max[j]=Math.max(max[j],v[j]);}
        else assert.ok(Math.abs(Math.hypot(...v)-1)<1e-6,'normale unitaire');
      }
      const f=cross(sub(t[1],t[0]),sub(t[2],t[0])),a=Math.hypot(...f);
      assert.ok(a>1e-12,'triangle non dégénéré');
      for(const q of t.slice(3))assert.ok(dot(f,q)/a>0,'normale extérieure');
      if(t[3].some((v,i)=>Math.abs(v-t[4][i])>1e-5))lisses++;
    }
    const c=volumes(p);if(p.nom.includes('-limbe-')){feuilles+=c;assert.equal(p.tri.length,c*(niveau===0?24:20));}
  }
  assert.ok(n<=(niveau===0?1500:250),'budget sobriété');assert.ok(lisses>0);
  assert.ok(Math.abs(min[0])<1e-8&&Math.abs(max[0]-2.6)<1e-8,'longueur 2,6 m');
  assert.ok(Math.abs(min[1])<1e-8&&max[1]>.2&&max[1]<1.1,'ancrage et hauteur');
  assert.ok(max[2]-min[2]<1.9,'largeur');
  assert.equal(feuilles,saison==='hiver'?0:niveau===0?45:9,'nombre de limbes individuels');
  return n;
}
test('enveloppe autonome, placement et source',()=>{
  const p=charger(),v=p.placement;assert.ok(v.recul[0]>=0&&v.recul[1]>=v.recul[0]&&v.pas>0&&v.rayon>0&&v.raccord===0&&v.souplesse>=0&&v.souplesse<=1);
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  assert.doesNotMatch(source,/\bMath\s*\.\s*random\b|\b(?:Date|document|window|fetch|Image|require)\b/);
  assert.equal(hash(p.creer()),hash(p.creer({})));assert.equal(hash(p.creer()),hash(p.creer({graine:NaN,saison:'inconnue'})));
});
for(const niveau of [0,1])test('géométrie, volumes, normales, cotes et saisons N'+niveau,()=>{
  const p=charger();for(const graine of graines)for(const saison of saisons)for(const vent of [-1,0,1])verifier(p.creer({graine,niveau,saison,vent}),niveau,saison);
});
test('saisons : or, verts, fleurs, samares, chute et bourgeons',()=>{
  const p=charger(),c=s=>p.creer({graine:46,saison:s});
  const pal=s=>hash(c(s).filter(q=>q.nom.includes('limbe')).map(q=>q.couleur));
  assert.equal(new Set(['automne','printemps','ete'].map(pal)).size,3);
  for(const [s,k] of [['printemps','fleurs'],['ete','samares'],['automne','samares'],['hiver','bourgeons']])assert.ok(c(s).some(q=>q.nom.endsWith(k)));
  assert.ok(!c('hiver').some(q=>q.nom.includes('limbe')));
});
test('déterminisme, diversité, indépendance et vent',()=>{
  const a=charger(),b=charger();
  for(const niveau of [0,1]){
    const hashes=new Set();for(const graine of graines){const o=Object.freeze({graine,niveau,saison:'automne',vent:.3});const h=hash(a.creer(o));hashes.add(h);a.creer({graine:99,niveau:1-niveau});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);}
    assert.equal(hashes.size,graines.length);
    const o={graine:46,niveau};const x=a.creer(o),y=a.creer(o),h=hash(y);x[0].tri[0][0][0]=42;x[0].couleur[0]=42;assert.equal(hash(y),h);assert.equal(hash(a.creer(o)),h);
    assert.notEqual(hash(a.creer({...o,vent:-1})),hash(a.creer({...o,vent:1})));
  }
});
