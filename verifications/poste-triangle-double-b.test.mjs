import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='triangle-double-b';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/'+nom+'.js'});
const graines=[0,1,46,20261214,-17,0x7fffffff,0xffffffff,'train-avant',''];
const saisons=['printemps','ete','automne','hiver'];
const matieres=new Set([1.125,1.25,7,7.125,7.25,7.375,16,17,18.125,23,26,27,28,29.125]);
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
function charger(){
  const interdit=n=>()=>{throw new Error('Dépendance interdite : '+n);};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit('Math.random')});
  const temoin=Object.freeze({intact:true});
  const contexte=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit('Date'),fetch:interdit('fetch'),Image:interdit('Image'),require:interdit('require'),performance:Object.freeze({now:interdit('performance.now')}),XMLHttpRequest:interdit('XMLHttpRequest'),WebSocket:interdit('WebSocket')},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(contexte,{timeout:1000});
  assert.equal(contexte.BITUME.temoin,temoin);assert.equal(contexte.BITUME.poste.temoin,temoin);
  const poste=contexte.BITUME.poste[nom];assert.equal(typeof poste.creer,'function');
  return {contexte,poste,creer(options){contexte.options=options;try{return vm.runInContext('BITUME.poste["'+nom+'"].creer(options)',contexte,{timeout:2000});}finally{delete contexte.options;}}};
}
// Vérifie chaque composante fermée par arêtes et volume signé, indépendamment des normales.
function volumes(piece){
  const sommets=new Map(),aretes=new Map(),parents=piece.tri.map((_,i)=>i);
  const root=i=>{while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;};
  const id=p=>{const cle=JSON.stringify(p);if(!sommets.has(cle))sommets.set(cle,sommets.size);return sommets.get(cle);};
  piece.tri.forEach((tri,i)=>{const ids=tri.slice(0,3).map(id);for(let j=0;j<3;j++){
    const a=ids[j],b=ids[(j+1)%3],cle=Math.min(a,b)+','+Math.max(a,b);
    if(!aretes.has(cle))aretes.set(cle,[]);const vois=aretes.get(cle);
    if(vois.length)parents[root(i)]=root(vois[0][0]);vois.push([i,a<b?1:-1]);
  }});
  for(const vois of aretes.values()){assert.equal(vois.length,2,piece.nom+' : arête fermée');assert.equal(vois[0][1]+vois[1][1],0,piece.nom+' : arête orientée');}
  const composantes=new Map();
  piece.tri.forEach((tri,i)=>{const k=root(i);if(!composantes.has(k))composantes.set(k,{o:tri[0],v:0});const c=composantes.get(k);const [a,b,d]=tri.slice(0,3).map(p=>sub(p,c.o));c.v+=dot(a,cross(b,d))/6;});
  for(const c of composantes.values())assert.ok(c.v>0,piece.nom+' : volume extérieur');
  return composantes.size;
}
function verifier(pieces,niveau){
  assert.ok(Array.isArray(pieces)&&pieces.length>0&&pieces.length<=14);
  const noms=new Set(),min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];let total=0,lisses=0;
  for(const p of pieces){
    assert.match(p.nom,/^poste-triangle-double-b-.+$/);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,nom);assert.ok(matieres.has(p.mat));assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    assert.ok(Array.isArray(p.tri)&&p.tri.length);total+=p.tri.length;
    for(const t of p.tri){
      assert.equal(t.length,6);for(let i=0;i<6;i++){
        assert.equal(t[i].length,3);assert.ok(t[i].every(Number.isFinite));
        if(i<3)for(let k=0;k<3;k++){min[k]=Math.min(min[k],t[i][k]);max[k]=Math.max(max[k],t[i][k]);}
        else assert.ok(Math.abs(Math.hypot(...t[i])-1)<1e-6,p.nom+' : normale unitaire');
      }
      const f=cross(sub(t[1],t[0]),sub(t[2],t[0])),aire=Math.hypot(...f);assert.ok(aire>1e-12,p.nom+' : triangle dégénéré');
      for(const n of t.slice(3))assert.ok(dot(f,n)/aire>1e-8,p.nom+' : normale extérieure');
      if(t[3].some((v,i)=>Math.abs(v-t[4][i])>1e-5||Math.abs(v-t[5][i])>1e-5))lisses++;
    }
    const nb=volumes(p);if(p.nom.endsWith('superieur')||p.nom.endsWith('inferieur'))assert.equal(nb,2,'deux bras par triangle');
  }
  for(const k of ['superieur','inferieur','poussee','rotules','pivot','moyeu','manchons'])assert.ok(noms.has('poste-'+nom+'-'+k));
  assert.ok(total<=(niveau===1?600:3800),'budget : '+total);assert.ok(lisses>0);
  assert.ok(Math.abs(min[2]+.375)<1e-9&&Math.abs(max[2]-.375)<1e-9,'envergure 0,75 m');
  assert.ok(Math.abs(min[1])<1e-9&&max[1]>.34&&max[1]<.39,'hauteur et origine');
  assert.ok(max[0]-min[0]>.49&&max[0]-min[0]<.60,'empattement des ancrages');
  return total;
}
test('registre autonome, taille et placement',()=>{
  const {contexte,poste,creer}=charger();assert.deepEqual(Object.keys(contexte.BITUME).sort(),['poste','temoin']);assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(),['temoin',nom].sort());
  const p=poste.placement;assert.equal(p.recul.length,2);assert.ok(p.recul.every(Number.isFinite)&&p.recul[0]<=p.recul[1]&&p.pas>0&&p.rayon>0&&p.souplesse===0&&p.raccord===0);
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');assert.doesNotMatch(code,/\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require|Date)\b|\bMath\s*\.\s*random|\bimport\s*\(/);
  verifier(creer(),0);
});
for(const niveau of [0,1])test('géométrie, normales, volumes, cotes et budget N'+niveau,()=>{const {creer}=charger();for(const graine of graines)verifier(creer({graine,niveau}),niveau);});
test('déterminisme, saisons sans effet sur la mécanique, LOD et graines',()=>{
  const a=charger(),b=charger();for(const niveau of [0,1]){
    const empreintes=new Set();for(const graine of graines){const o=Object.freeze({graine,niveau}),p=a.creer(o),h=hash(p);empreintes.add(h);
      a.creer({graine:'intercalée',niveau:1-niveau});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);
      for(const saison of saisons)assert.equal(hash(a.creer({...o,saison,vent:1})),h);
      assert.deepEqual(o,{graine,niveau});
    }assert.equal(empreintes.size,graines.length);
  }
  const compter=p=>p.reduce((s,v)=>s+v.tri.length,0);assert.ok(compter(a.creer({niveau:1}))<compter(a.creer({niveau:0})));
});
test('options invalides et créations indépendantes',()=>{
  const {creer}=charger(),h=hash(creer());for(const o of [undefined,null,false,0,'invalide',{}, {graine:NaN},{graine:Infinity},{graine:{}},{niveau:'1'},{niveau:2}])assert.equal(hash(creer(o)),h);
  for(const niveau of [0,1]){const a=creer({niveau}),b=creer({niveau}),avant=hash(b);a[0].couleur[0]=100;a[0].tri[0][0][0]=100;a[0].tri[0][3][0]=100;assert.equal(hash(b),avant);assert.equal(hash(creer({niveau})),avant);}
});
