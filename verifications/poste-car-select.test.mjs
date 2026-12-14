import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source=readFileSync(new URL('../src/poste/car-select.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/car-select.js'});
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const proche=(a,b,e=1e-8)=>Math.abs(a-b)<=e;
const matieres=new Set([1.125,1.25,7,7.125,7.25,7.375,16,17,18.125,23,27,26,28,29.125]);
function charger(){
  const interdit=()=>{throw Error('dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const ctx=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,performance:{now:interdit},fetch:interdit,Image:interdit,require:interdit,document:undefined,window:undefined},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});assert.equal(ctx.BITUME.temoin,temoin);assert.equal(ctx.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),['car-select','temoin']);
  return ctx.BITUME.poste['car-select'];
}
function volumes(piece){
  // Deux faces par arête et sens opposés, volume signé de chaque composante.
  const edges=new Map(),parents=piece.tri.map((_,i)=>i),ids=new Map();
  const racine=i=>{while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;};
  const sommet=p=>{const k=JSON.stringify(p);if(!ids.has(k))ids.set(k,ids.size);return ids.get(k);};
  piece.tri.forEach((t,i)=>{
    const v=t.slice(0,3).map(sommet);
    for(let j=0;j<3;j++){
      const a=v[j],b=v[(j+1)%3],k=Math.min(a,b)+','+Math.max(a,b);
      if(!edges.has(k))edges.set(k,[]);const e=edges.get(k);if(e.length)parents[racine(i)]=racine(e[0][0]);e.push([i,a<b?1:-1]);
    }
  });
  for(const e of edges.values()){assert.equal(e.length,2,piece.nom+' : arête non fermée');assert.equal(e[0][1]+e[1][1],0,piece.nom+' : sens');}
  const v=new Map();piece.tri.forEach((t,i)=>{const k=racine(i);if(!v.has(k))v.set(k,{o:t[0],s:0});const q=v.get(k),a=t.slice(0,3).map(p=>sub(p,q.o));q.s+=dot(a[0],cross(a[1],a[2]))/6;});
  for(const q of v.values())assert.ok(q.s>0,piece.nom+' : volume extérieur');
}
function verifier(m,niveau,selection,position){
  const pieces=m.creer({niveau,selection,position}), noms=new Set(), cotes=Array.from({length:8},()=>[Infinity,-Infinity,Infinity,-Infinity]);
  const silhouettes=Array.from({length:8},()=>[]);let total=0,lisse=0,minY=Infinity,repere=0;
  assert.ok(pieces.length>0&&pieces.length<=14);
  for(const p of pieces){
    assert.match(p.nom,/^poste-car-select-.+$/);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,'car-select');assert.ok(matieres.has(p.mat));assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));assert.ok(Number.isFinite(p.emissive)&&p.emissive>=0);assert.ok(p.tri.length>0);
    total+=p.tri.length;
    for(const t of p.tri){
      assert.equal(t.length,6);for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      const face=cross(sub(t[1],t[0]),sub(t[2],t[0])),aire=Math.hypot(...face);assert.ok(aire>1e-12,p.nom+' : dégénéré');
      for(const n of t.slice(3)){assert.ok(proche(Math.hypot(...n),1,1e-6));assert.ok(dot(face,n)/aire>1e-8,p.nom+' : normale tournée');}
      if(t[3].some((v,i)=>!proche(v,t[4][i])))lisse++;
      const ids=t.slice(0,3).map(v=>Math.round(v[2]/m.pas+position)||0);assert.ok(ids.every(i=>i===ids[0]&&i>=0&&i<8));
      const k=ids[0],centre=m.pas*(k-position);
      for(const [x,y,z] of t.slice(0,3)){
        minY=Math.min(minY,y);assert.ok(y>=-1e-9&&y<=.003);assert.ok(Math.abs(z-centre)<=.015+1e-9);
        assert.ok(Math.hypot(x,z)<=m.placement.rayon+1e-9);
        if(x<-.03-1e-9){assert.equal(k,selection);assert.equal(p.nom,'poste-car-select-traceActive');repere++;continue;}
        assert.ok(Math.abs(x)<=.03+1e-9);const c=cotes[k];c[0]=Math.min(c[0],x);c[1]=Math.max(c[1],x);c[2]=Math.min(c[2],z-centre);c[3]=Math.max(c[3],z-centre);
        if(p.nom==='poste-car-select-trace'||p.nom==='poste-car-select-traceActive')silhouettes[k].push([x,+(z-centre).toFixed(9)]);
      }
      if(p.nom==='poste-car-select-traceActive')assert.equal(k,selection);
      if(p.nom==='poste-car-select-trace')assert.notEqual(k,selection);
    }
    volumes(p);
  }
  assert.ok(lisse>0);assert.ok(repere>0);assert.equal(minY,0);assert.equal(total,niveau===0?3184:396);assert.ok(total<=(niveau===0?3200:400));
  for(const c of cotes){assert.ok(proche(c[0],-.03)&&proche(c[1],.03));assert.ok(proche(c[2],-.015)&&proche(c[3],.015));}
  assert.equal(new Set(silhouettes.map(hash)).size,8,'8 silhouettes distinctes');
}
test('module autonome, taille et placement',()=>{
  const m=charger();assert.ok(Buffer.byteLength(source,'utf8')<=14000);assert.equal(m.nombre,8);assert.equal(m.pas,.042);assert.equal(m.placement.souplesse,0);assert.equal(m.placement.raccord,0);
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');assert.doesNotMatch(code,/\b(?:document|window|fetch|Image|Date|require|XMLHttpRequest|WebSocket)\b|\bMath\s*\.\s*random|\bimport\s*(?:\(|['"{*])|\bexport\s/);
});
for(const niveau of [0,1])test('géométrie, normales, volumes, cotes et budget LOD '+niveau,()=>{
  const m=charger();for(let i=0;i<8;i++)verifier(m,niveau,i,i);verifier(m,niveau,4,3.37);
});
test('cran magnétique : inertie bornée, endpoints, continuité et monotonie',()=>{
  const m=charger();assert.equal(m.cible(3.49),3);assert.equal(m.cible(3.5),4);assert.equal(m.cible(3.1,8),4);assert.equal(m.cible(3.9,-8),3);assert.equal(m.cible(7,Infinity),7);assert.equal(m.cible(NaN,NaN),0);
  for(const depart of [0,1.4,3.5,6.9,7])for(let i=0;i<8;i++){
    assert.equal(m.aimant(depart,i,0),depart);assert.equal(m.aimant(depart,i,m.duree),i);assert.equal(m.aimant(depart,i,10),i);
    let p=depart;for(let j=1;j<=100;j++){const v=m.aimant(depart,i,j*m.duree/100);assert.ok(Number.isFinite(v));assert.ok(v>=Math.min(depart,i)-1e-12&&v<=Math.max(depart,i)+1e-12);assert.ok((i-depart)*(v-p)>=-1e-12);p=v;}
  }
  assert.ok(proche(m.decalage(2.5),-.105));assert.equal(m.aimant(NaN,NaN,NaN),0);assert.ok(proche(m.decalage(NaN),0));
});
test('déterminisme, saisons sans effet, options invalides et tableaux indépendants',()=>{
  const a=charger(),b=charger();
  for(const niveau of [0,1]){
    const o=Object.freeze({niveau,selection:5,position:4.7,graine:17}),h=hash(a.creer(o));
    for(const saison of ['printemps','ete','automne','hiver'])for(const graine of [0,17,-1,'car',NaN]){a.creer({selection:1});assert.equal(hash(a.creer({...o,saison,graine,vent:1})),h);}
    assert.equal(hash(b.creer(o)),h);const p=a.creer(o);p[0].tri[0][0][0]=42;p[0].tri[0][3][0]=42;p[0].couleur[0]=42;assert.equal(hash(a.creer(o)),h);
  }
  const d=hash(a.creer());for(const o of [undefined,null,false,0,'car',{}, {graine:NaN,selection:NaN,position:Infinity,niveau:NaN}])assert.equal(hash(a.creer(o)),d);
  assert.equal(hash(a.creer({selection:999})),hash(a.creer({selection:7})));assert.equal(hash(a.creer({selection:-99})),d);
});
