import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='arbre-penche-d';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source);
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const seeds=[0,1,545,-17,0xffffffff,20261214,'lisière',''];
const saisons=['printemps','ete','automne','hiver'];
const budgets=[14000,3000,500];
function charger(){
  const interdit=()=>{throw new Error('dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const c=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,fetch:interdit,Image:interdit,require:interdit,document:undefined,window:undefined},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(c,{timeout:1000});
  assert.equal(c.BITUME.temoin,temoin);assert.equal(c.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(c.BITUME.poste).sort(),[nom,'temoin']);
  return c.BITUME.poste[nom];
}
function verifier(pieces,niveau,saison,placement){
  assert.ok(pieces.length>0&&pieces.length<=14);
  const noms=new Set();let nb=0,lisses=0,haut=-Infinity,bas=Infinity,rayon=0;
  let sommetTronc=-Infinity,deport=0,retombee=Infinity,extension=0;
  for(const p of pieces){
    assert.match(p.nom,/^poste-arbre-penche-d-.+$/);assert.equal(p.groupe,nom);
    assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.ok([26,27].includes(p.mat));assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(x=>Number.isFinite(x)&&x>=0&&x<=1));
    assert.ok(p.tri.length);nb+=p.tri.length;
    const edges=new Map(),vertices=new Map(),parent=p.tri.map((_,i)=>i),volumes=new Map();
    const root=i=>{while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i];}return i;};
    const vid=v=>{const key=JSON.stringify(v);if(!vertices.has(key))vertices.set(key,vertices.size);return vertices.get(key);};
    p.tri.forEach((tri,i)=>{
      assert.equal(tri.length,6);
      for(const v of tri){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      const [a,b,c,...ns]=tri,f=cross(sub(b,a),sub(c,a)),area=Math.hypot(...f);
      assert.ok(area>1e-12,p.nom+' : triangle dégénéré');
      for(const n of ns){assert.ok(Math.abs(Math.hypot(...n)-1)<1e-6);assert.ok(dot(f,n)/area>1e-8,p.nom+' : normale retournée');}
      if(ns[0].some((v,j)=>Math.abs(v-ns[1][j])>1e-5))lisses++;
      for(const v of [a,b,c]){
        haut=Math.max(haut,v[1]);bas=Math.min(bas,v[1]);rayon=Math.max(rayon,Math.hypot(v[0],v[2]));
        if(p.nom.endsWith('-tronc')&&v[1]>sommetTronc){sommetTronc=v[1];deport=v[2];}
        if(p.mat===26&&v[2]<-5){retombee=Math.min(retombee,v[1]);extension=Math.min(extension,v[2]);}
      }
      const ids=[a,b,c].map(vid);
      for(let j=0;j<3;j++){const u=ids[j],v=ids[(j+1)%3],key=Math.min(u,v)+','+Math.max(u,v),sign=u<v?1:-1;
        if(edges.has(key)){const e=edges.get(key);e.n++;e.s+=sign;parent[root(i)]=root(e.i);}else edges.set(key,{n:1,s:sign,i});}
    });
    for(const e of edges.values()){assert.equal(e.n,2,p.nom+' : arête ouverte');assert.equal(e.s,0,p.nom+' : orientation');}
    p.tri.forEach((tri,i)=>{const k=root(i);if(!volumes.has(k))volumes.set(k,{origin:tri[0],v:0});const v=volumes.get(k),[a,b,c]=tri.slice(0,3).map(x=>sub(x,v.origin));v.v+=dot(a,cross(b,c))/6;});
    for(const v of volumes.values())assert.ok(v.v>0,p.nom+' : volume négatif');
  }
  assert.ok(nb<=budgets[niveau],String(nb));assert.ok(lisses>0);
  assert.ok(Math.abs(bas)<1e-8,'sol y=0');assert.ok(haut>=11.65&&haut<=12.20,'hauteur : '+haut);
  assert.ok(sommetTronc>11.65&&deport<-3.7,'fût penché vers -Z');
  assert.ok(extension<-5.5&&retombee>=4.90&&retombee<=5.8,'surplomb bois : '+retombee);
  assert.ok(rayon<=placement.rayon,'rayon : '+rayon);
  if(saison!=='hiver')assert.ok(pieces.some(p=>p.mat===27));
  return nb;
}
test('registre, placement, taille et options par défaut',()=>{
  const a=charger(),p=a.placement;assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  assert.ok(p.recul[0]>0&&p.recul[1]>=p.recul[0]&&p.pas>0&&p.rayon>0&&p.souplesse>=0&&p.souplesse<=1&&p.raccord===0);
  assert.equal(hash(a.creer()),hash(a.creer({graine:545,niveau:0,saison:'automne',vent:0})));
  for(const o of [null,undefined,{},false,{graine:NaN,niveau:Infinity,saison:'invalide',vent:NaN}])assert.equal(hash(a.creer(o)),hash(a.creer()));
});
for(const niveau of [0,1,2])test('géométrie, normales, volumes, cotes et budget LOD '+niveau,()=>{
  const a=charger();for(const graine of seeds)for(const saison of saisons)verifier(a.creer({graine,niveau,saison,vent:graine===1?1:-.7}),niveau,saison,a.placement);
});
test('saisons : palettes, floraison, fruits, perte des feuilles, charpente conservée',()=>{
  const a=charger();for(const niveau of [0,1,2]){
    const v=saisons.map(saison=>a.creer({graine:545,niveau,saison}));
    const bois=p=>hash(p.filter(x=>x.mat===26));const feu=p=>p.filter(x=>x.nom.includes('-feuille-'));
    assert.equal(new Set(v.map(bois)).size,1);assert.equal(new Set(v.map(p=>hash(feu(p).map(x=>x.couleur)))).size,4);
    const n=p=>feu(p).reduce((s,x)=>s+x.tri.length,0);assert.ok(n(v[3])<n(v[2])*.15);
    if(niveau===0){assert.ok(v[0].some(x=>x.nom.endsWith('chatons')));assert.ok(v[1].some(x=>x.nom.endsWith('fructifications')));assert.ok(!v[3].some(x=>/chatons|fructifications/.test(x.nom)));}
  }
});
test('déterminisme, vent, variation, absence de partage mutable, simplification',()=>{
  const a=charger(),b=charger();for(const niveau of [0,1,2]){
    const o=Object.freeze({graine:'lisière',niveau,saison:'automne',vent:.35}),x=a.creer(o),h=hash(x);
    a.creer({graine:3,niveau:2,saison:'hiver'});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);
    assert.notEqual(hash(a.creer({...o,graine:2})),h);assert.notEqual(hash(a.creer({...o,vent:-.5})),h);
    x[0].couleur[0]=42;x[0].tri[0][0][0]=42;assert.equal(hash(a.creer(o)),h);
  }
  const n=niveau=>a.creer({niveau}).reduce((s,x)=>s+x.tri.length,0);assert.ok(n(0)>n(1)&&n(1)>n(2));
});
