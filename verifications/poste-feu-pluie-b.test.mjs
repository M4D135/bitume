import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import test from 'node:test';
import vm from 'node:vm';

const nom='feu-pluie-b';
const source=readFileSync(new URL('../src/poste/feu-pluie-b.js',import.meta.url),'utf8');
const script=new vm.Script(source);
const graines=[0,1,46,20261214,-17,0xffffffff,'pluie',''];
const saisons=['printemps','ete','automne','hiver'];
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
function charger(){
  const interdit=()=>{throw Error('dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const c=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,fetch:interdit,Image:interdit,require:interdit,WebSocket:interdit,document:undefined},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(c,{timeout:1000});
  assert.equal(c.BITUME.temoin,temoin);assert.equal(c.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(c.BITUME.poste).sort(),[nom,'temoin']);
  return c.BITUME.poste[nom];
}
function verifier(pieces,niveau){
  assert.ok(Array.isArray(pieces)&&pieces.length<=14);
  const noms=new Set(),min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
  let total=0,lisses=0;
  for(const p of pieces){
    assert.match(p.nom,/^poste-feu-pluie-b-.+$/);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,nom);assert.ok([1.125,7.25,7.375,16,17].includes(p.mat));
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    assert.ok(p.tri.length>0);total+=p.tri.length;
    const aretes=new Map();let volume=0;
    for(const t of p.tri){
      assert.equal(t.length,6);
      for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      const [a,b,c,na,nb,nc]=t,f=cross(sub(b,a),sub(c,a)),aire=Math.hypot(...f);
      assert.ok(aire>1e-12,p.nom+' : triangle dégénéré');
      for(const n of [na,nb,nc]){assert.ok(Math.abs(Math.hypot(...n)-1)<1e-8);assert.ok(dot(f,n)/aire>1e-8,p.nom+' : normale inversée');}
      if(na.some((v,i)=>Math.abs(v-nb[i])>1e-5))lisses++;
      for(const v of [a,b,c])for(let i=0;i<3;i++){min[i]=Math.min(min[i],v[i]);max[i]=Math.max(max[i],v[i]);}
      volume+=dot(a,cross(b,c))/6;
      for(let j=0;j<3;j++){
        const s=JSON.stringify(t[j]),e=JSON.stringify(t[(j+1)%3]),cle=s<e?s+'|'+e:e+'|'+s;
        const v=aretes.get(cle)||[0,0];v[0]++;v[1]+=s<e?1:-1;aretes.set(cle,v);
      }
    }
    for(const v of aretes.values())assert.deepEqual(v,[2,0],p.nom+' : arête ouverte ou inversée');
    assert.ok(volume>0,p.nom+' : volume extérieur');
  }
  assert.ok(lisses>0);assert.ok(total<=(niveau===1?250:1500));
  for(const s of ['boitier','joint','lentille','support','embase'])assert.ok(noms.has('poste-'+nom+'-'+s));
  assert.ok(Math.abs(max[2]-min[2]-.11)<1e-8,'largeur 110 mm');
  assert.ok(Math.abs(min[1])<1e-8&&max[1]>.070&&max[1]<.074,'appui à y=0, hauteur 73 mm');
  assert.ok(min[0]<-.032&&max[0]===.026&&max[0]-min[0]<.063,'épaisseur et orientation arrière');
  const l=pieces.find(p=>p.nom.endsWith('-lentille'));
  assert.equal(l.mat,16);assert.ok(l.couleur[0]>15*l.couleur[1]);
  const face=l.tri.flatMap(t=>t.slice(0,3)).filter(v=>v[0]<-.030);
  assert.ok(new Set(face.map(v=>v[0].toFixed(5))).size>10,'stries en volume');
  return total;
}
test('module autonome, taille et placement',()=>{
  const a=charger(),p=a.placement;assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  assert.equal(p.recul.length,2);assert.ok(p.recul[0]<=p.recul[1]&&p.pas>0&&p.rayon>=.055);assert.equal(p.souplesse,0);assert.equal(p.raccord,0);
  assert.doesNotMatch(source,/\bMath\s*\.\s*random|\b(?:Date|document|window|fetch|require|importScripts|XMLHttpRequest)\b/);
});
for(const niveau of [0,1])test('maillage fermé, normales, cotes et budget LOD '+niveau,()=>{
  const a=charger();for(const graine of graines)assert.equal(verifier(a.creer({graine,niveau}),niveau),niveau?224:1416);
});
test('déterminisme inter-VM, saisons sans effet mécanique, LOD distincts',()=>{
  const a=charger(),b=charger();
  for(const niveau of [0,1]){
    const variantes=new Set();for(const graine of graines){
      const o=Object.freeze({graine,niveau}),h=hash(a.creer(o));variantes.add(h);
      a.creer({graine:'intercalé',niveau:1-niveau});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);
      for(const saison of saisons)assert.equal(hash(a.creer({...o,saison,vent:.9})),h);
    }assert.equal(variantes.size,graines.length);
  }
  assert.notEqual(hash(a.creer({niveau:0})),hash(a.creer({niveau:1})));
});
test('replis et tableaux indépendants',()=>{
  const a=charger(),h=hash(a.creer());for(const o of [null,false,{},'feu',{graine:NaN},{graine:Infinity},{niveau:'1'},{niveau:2}])assert.equal(hash(a.creer(o)),h);
  const p=a.creer(),q=a.creer();p[0].couleur[0]=1;p[0].tri[0][0][0]=42;p[0].tri[0][3][0]=42;
  assert.equal(hash(q),h);assert.equal(hash(a.creer()),h);
});
