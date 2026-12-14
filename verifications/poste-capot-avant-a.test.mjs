import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='capot-avant-a';
const source=readFileSync(new URL('../src/poste/capot-avant-a.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/capot-avant-a.js'});
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const graines=[0,46,-17,0xffffffff,'ferro',''];
const saisons=['printemps','ete','automne','hiver'];
function charger(){
  const interdit=()=>{throw Error('Dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const ctx=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),
    Date:interdit,performance:{now:interdit},fetch:interdit,XMLHttpRequest:interdit,
    Image:interdit,WebSocket:interdit,require:interdit,document:undefined},
    {codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});
  assert.equal(ctx.BITUME.temoin,temoin);assert.equal(ctx.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(ctx.BITUME).sort(),['poste','temoin']);
  assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),[nom,'temoin'].sort());
  const poste=ctx.BITUME.poste[nom];
  return {poste,creer(options){ctx.options=options;
    try{return vm.runInContext(`BITUME.poste['${nom}'].creer(options)`,ctx,{timeout:2000});}
    finally{delete ctx.options;}
  }};
}
// Vérifie chaque arête et chaque composante fermée avec volume positif.
function volumes(piece){
  const ids=new Map(),edges=new Map(),parents=piece.tri.map((_,i)=>i);
  const root=i=>{while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;};
  const id=p=>{const k=JSON.stringify(p);if(!ids.has(k))ids.set(k,ids.size);return ids.get(k);};
  for(const [i,t] of piece.tri.entries()){
    const v=t.slice(0,3).map(id);
    for(let k=0;k<3;k++){
      const a=v[k],b=v[(k+1)%3],cle=Math.min(a,b)+','+Math.max(a,b);
      if(!edges.has(cle))edges.set(cle,[]);
      const e=edges.get(cle);if(e.length)parents[root(i)]=root(e[0][0]);
      e.push([i,a<b?1:-1]);
    }
  }
  for(const e of edges.values()){
    assert.equal(e.length,2,piece.nom+' : arête fermée');
    assert.equal(e[0][1]+e[1][1],0,piece.nom+' : arête orientée');
  }
  const composants=new Map();
  for(const [i,t] of piece.tri.entries()){
    const r=root(i);if(!composants.has(r))composants.set(r,{origine:t[0],v:0});
    const c=composants.get(r),[a,b,d]=t.slice(0,3).map(p=>sub(p,c.origine));
    c.v+=dot(a,cross(b,d))/6;
  }
  for(const c of composants.values())assert.ok(c.v>0,piece.nom+' : volume extérieur');
  return composants.size;
}
function verifier(pieces,niveau){
  const matieres=new Set([1.125,1.25,7,7.125,7.25,7.375,16,17,18.125,23,26,27,28,29.125]);
  const noms=new Set(),min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
  let total=0,lisses=0;
  assert.ok(Array.isArray(pieces)&&pieces.length>0&&pieces.length<=14);
  for(const p of pieces){
    assert.ok(p.nom.startsWith('poste-'+nom+'-')&&!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,nom);assert.ok(matieres.has(p.mat));
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(x=>Number.isFinite(x)&&x>=0&&x<=1));
    assert.ok(p.tri.length>0);total+=p.tri.length;
    for(const t of p.tri){
      assert.equal(t.length,6);
      for(const [i,v] of t.entries()){
        assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));
        if(i<3)for(let k=0;k<3;k++){min[k]=Math.min(min[k],v[k]);max[k]=Math.max(max[k],v[k]);}
        else assert.ok(Math.abs(Math.hypot(...v)-1)<1e-6);
      }
      const f=cross(sub(t[1],t[0]),sub(t[2],t[0])),a=Math.hypot(...f);
      assert.ok(a>1e-12,p.nom+' : triangle non dégénéré');
      for(const n of t.slice(3))assert.ok(dot(f,n)/a>1e-8,p.nom+' : normale extérieure');
      if(t[3].some((v,i)=>Math.abs(v-t[4][i])>1e-5))lisses++;
    }
    const count=volumes(p);
    if(p.nom.endsWith('-attaches')||p.nom.endsWith('-semelles')||p.nom.endsWith('-fentes'))assert.equal(count,4);
  }
  assert.equal(total,niveau===1?740:4908);assert.ok(total<=(niveau===1?800:5000));
  assert.ok(lisses>0);assert.ok(Math.abs(max[0]-min[0]-1.1)<1e-8);
  assert.ok(Math.abs(min[1])<1e-8&&max[1]>.33&&max[1]<.37);
  assert.ok(Math.abs(max[2]-min[2]-.686)<1e-8);
  assert.equal(pieces.find(p=>p.nom.endsWith('-rouge')).mat,16);
  assert.equal(pieces.find(p=>p.nom.endsWith('-creme')).mat,16);
  assert.ok(noms.has('poste-'+nom+'-joint')&&noms.has('poste-'+nom+'-nez'));
}
test('module autonome, taille et placement',()=>{
  const {poste,creer}=charger();assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  assert.equal(typeof poste.creer,'function');assert.equal(poste.placement.souplesse,0);
  assert.ok(poste.placement.rayon>=Math.hypot(.55,.343));assert.equal(poste.placement.raccord,0);
  assert.deepEqual(Array.from(poste.placement.recul),[0,0]);
  verifier(creer(),0);
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');
  assert.doesNotMatch(code,/\b(?:Date|document|window|fetch|XMLHttpRequest|WebSocket|Image|require|import|export)\b|\bMath\s*\.\s*random/);
});
for(const niveau of [0,1])test('géométrie, volumes, normales, cotes et budget LOD '+niveau,()=>{
  const {creer}=charger();for(const graine of graines)verifier(creer({niveau,graine}),niveau);
});
test('déterminisme, saisons sans effet mécanique, vent et options invalides',()=>{
  const a=charger(),b=charger();
  for(const niveau of [0,1])for(const graine of graines){
    const options=Object.freeze({niveau,graine}),h=hash(a.creer(options));
    a.creer({graine:12,niveau:1-niveau});assert.equal(hash(a.creer(options)),h);
    assert.equal(hash(b.creer(options)),h);
    for(const saison of saisons)assert.equal(hash(a.creer({...options,saison,vent:1})),h);
  }
  const def=hash(a.creer());for(const o of [null,false,0,'',{}, {graine:NaN},{niveau:'1'},{graine:Infinity}])assert.equal(hash(a.creer(o)),def);
  assert.notEqual(hash(a.creer({graine:1})),hash(a.creer({graine:2})));
});
test('créations indépendantes et niveau simplifié',()=>{
  const {creer}=charger();for(const niveau of [0,1]){
    const options={graine:46,niveau};const a=creer(options),b=creer(options),h=hash(b);
    a[0].couleur[0]=99;a[0].tri[0][0][0]=99;a[0].tri[0][3][0]=99;
    assert.equal(hash(b),h);assert.equal(hash(creer(options)),h);
  }
});
