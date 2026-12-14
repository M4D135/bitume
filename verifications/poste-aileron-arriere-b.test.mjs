import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='aileron-arriere-b';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/'+nom+'.js'});
const graines=[0,1,392,20261214,-17,0x7fffffff,0xffffffff,'bitume','aileron',''];
const empreinte=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const somme=p=>p.reduce((s,v)=>s+v.tri.length,0);
const bornes=p=>{
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
  for(const t of p)for(const v of t.slice(0,3))for(let i=0;i<3;i++){min[i]=Math.min(min[i],v[i]);max[i]=Math.max(max[i],v[i]);}
  return {min,max};
};
function charger(){
  const interdit=()=>{throw new Error('Dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const contexte=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,
    fetch:interdit,Image:interdit,XMLHttpRequest:interdit,WebSocket:interdit,require:interdit,
    performance:Object.freeze({now:interdit})},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(contexte,{timeout:1000});
  assert.equal(contexte.BITUME.temoin,temoin);assert.equal(contexte.BITUME.poste.temoin,temoin);
  const poste=contexte.BITUME.poste[nom];
  return {poste,contexte,creer(o){contexte.options=o;try{return vm.runInContext('BITUME.poste["'+nom+'"].creer(options)',contexte,{timeout:2000});}finally{delete contexte.options;}}};
}
// Vérifie la fermeture et l’orientation de chaque composante, y compris les
// bouchons de profils, les faces de coupe du filet et les petits éclats.
function volumes(piece){
  const edges=new Map(),vertices=new Map(),parents=piece.tri.map((_,i)=>i);
  const root=i=>{while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;};
  const id=p=>{const k=JSON.stringify(p);if(!vertices.has(k))vertices.set(k,vertices.size);return vertices.get(k);};
  for(const [i,t] of piece.tri.entries()){
    const v=t.slice(0,3).map(id);
    for(let j=0;j<3;j++){
      const a=v[j],b=v[(j+1)%3],k=Math.min(a,b)+','+Math.max(a,b);
      if(!edges.has(k))edges.set(k,[]);
      const e=edges.get(k);if(e.length)parents[root(i)]=root(e[0][0]);e.push([i,a<b?1:-1]);
    }
  }
  for(const e of edges.values()){assert.equal(e.length,2,piece.nom+' : arête ouverte');assert.equal(e[0][1]+e[1][1],0,piece.nom+' : orientation');}
  const comp=new Map();
  for(const [i,t] of piece.tri.entries()){
    const r=root(i);if(!comp.has(r))comp.set(r,{origine:t[0],v:0});
    const c=comp.get(r),[a,b,d]=t.slice(0,3).map(p=>sub(p,c.origine));c.v+=dot(a,cross(b,d))/6;
  }
  for(const {v} of comp.values())assert.ok(v>1e-14,piece.nom+' : volume extérieur positif '+v);
  return comp.size;
}
function verifier(pieces,niveau){
  assert.ok(Array.isArray(pieces)&&pieces.length>=7&&pieces.length<=14);
  assert.equal(somme(pieces),niveau===0?4412:680);
  assert.ok(somme(pieces)<=(niveau===0?4500:700));
  const noms=new Set(),mats=new Set([16,17,1.125]);let lisses=0;
  for(const p of pieces){
    assert.match(p.nom,/^poste-aileron-arriere-b-.+$/);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,nom);assert.ok(mats.has(p.mat));
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    assert.ok(p.tri.length>0);
    for(const t of p.tri){
      assert.equal(t.length,6);
      for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      const f=cross(sub(t[1],t[0]),sub(t[2],t[0])),aire=Math.hypot(...f);
      assert.ok(aire>1e-12,p.nom+' : triangle dégénéré');
      for(const n of t.slice(3)){assert.ok(Math.abs(Math.hypot(...n)-1)<1e-6);assert.ok(dot(f,n)/aire>1e-8,p.nom+' : normale extérieure');}
      if(t[3].some((v,i)=>Math.abs(v-t[4][i])>1e-5))lisses++;
    }
    const n=volumes(p);if(p.nom.endsWith('-derives'))assert.equal(n,2);
  }
  assert.ok(lisses>20);
  const get=n=>pieces.find(p=>p.nom==='poste-'+nom+'-'+n);
  for(const n of ['plan-principal','volet','filet-rouge','derives','mat-central','platine','fixations'])assert.ok(get(n));
  assert.ok(get('plan-principal').couleur.every(v=>v>.48));
  assert.ok(get('filet-rouge').couleur[0]>.35&&get('filet-rouge').couleur[1]<.05);
  const {min,max}=bornes(pieces.flatMap(p=>p.tri));
  assert.ok(Math.abs(min[1])<1e-10&&max[1]>.55&&max[1]<.57);
  assert.ok(Math.abs(min[2]+.525)<1e-10&&Math.abs(max[2]-.525)<1e-10);
  assert.ok(max[0]-min[0]>.43&&max[0]-min[0]<=.451);
  for(const s of [-1,1]){
    const p=get('derives').tri.filter(t=>t[0][2]*s>0),b=bornes(p);
    assert.ok(b.max[0]-b.min[0]>.43&&b.max[0]-b.min[0]<=.45);
    assert.ok(b.max[1]-b.min[1]>.405&&b.max[1]-b.min[1]<=.421);
    assert.ok(b.max[2]-b.min[2]>.011&&b.max[2]-b.min[2]<.015);
  }
  const plan=bornes(get('plan-principal').tri),filet=bornes(get('filet-rouge').tri),volet=bornes(get('volet').tri);
  assert.ok(plan.max[0]-plan.min[0]>.29&&plan.max[0]-plan.min[0]<.31);
  assert.ok(filet.min[1]>plan.min[1]&&volet.max[1]>plan.max[1]+.09);
  // La peinture forme deux volumes accolés par une section commune exacte.
  const points=p=>new Set(p.tri.flatMap(t=>t.slice(0,3)).map(v=>JSON.stringify(v)));
  const a=points(get('filet-rouge')),b=points(get('volet'));
  assert.ok([...a].filter(v=>b.has(v)).length>=(niveau===0?34:8));
}

test('enregistrement isolé, placement fixe et fichier autonome',()=>{
  const {poste,contexte,creer}=charger();
  assert.deepEqual(Object.keys(contexte.BITUME).sort(),['poste','temoin']);
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(),[nom,'temoin']);
  const p=poste.placement;assert.deepEqual(Array.from(p.recul),[0,0]);assert.equal(p.raccord,0);assert.equal(p.souplesse,0);assert.ok(p.rayon>=.57&&p.pas>0);
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');
  assert.doesNotMatch(code,/\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require|Date)\b|\bMath\s*\.\s*random|\bimport\s|\bexport\s/);
  verifier(creer(),0);
});
for(const niveau of [0,1])test('géométrie, cotes, normales, volumes, budget LOD '+niveau,()=>{
  const {creer}=charger();for(const graine of graines)verifier(creer({graine,niveau}),niveau);
});
test('déterminisme inter-VM, options intactes et saisons neutres (pièce mécanique)',()=>{
  const a=charger(),b=charger();
  for(const niveau of [0,1]){
    const uniques=new Set();
    for(const graine of graines){
      const o=Object.freeze({graine,niveau}),h=empreinte(a.creer(o));uniques.add(h);
      a.creer({graine:'intercalée',niveau:1-niveau});assert.equal(empreinte(a.creer(o)),h);assert.equal(empreinte(b.creer(o)),h);
      for(const saison of ['printemps','ete','automne','hiver'])assert.equal(empreinte(a.creer({...o,saison,vent:1})),h);
    }
    assert.equal(uniques.size,graines.length);
  }
  const h=empreinte(a.creer());for(const o of [null,false,{}, {graine:NaN},{graine:Infinity},{graine:[]},{niveau:'1'},{niveau:2}])assert.equal(empreinte(a.creer(o)),h);
});
test('aucun partage mutable entre créations',()=>{
  const {creer}=charger();for(const niveau of [0,1]){const a=creer({niveau}),b=creer({niveau}),h=empreinte(b);a[0].couleur[0]=0;a[0].tri[0][0][0]=42;a[0].tri[0][3][0]=42;assert.equal(empreinte(b),h);assert.equal(empreinte(creer({niveau})),h);}
});
