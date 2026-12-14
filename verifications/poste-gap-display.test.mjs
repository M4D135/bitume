import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source=readFileSync(new URL('../src/poste/gap-display.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/gap-display.js'});
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const count=p=>p.reduce((s,x)=>s+x.tri.length,0);
const find=(p,n)=>p.find(x=>x.nom==='poste-gap-display-'+n);
function charger(){
  const interdit=()=>{throw Error('dependance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const ctx=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,
    fetch:interdit,Image:interdit,require:interdit,document:undefined,window:undefined},
    {codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});
  assert.equal(ctx.BITUME.temoin,temoin);assert.equal(ctx.BITUME.poste.temoin,temoin);
  return {ctx,poste:ctx.BITUME.poste['gap-display'],creer(options){
    ctx.options=options;try{return vm.runInContext('BITUME.poste["gap-display"].creer(options)',ctx,{timeout:1500});}
    finally{delete ctx.options;}
  }};
}
function verifier(p,niveau){
  assert.ok(p.length>0&&p.length<=14);const noms=new Set();
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
  let lisses=0;
  for(const piece of p){
    assert.match(piece.nom,/^poste-gap-display-/);assert.equal(piece.groupe,'gap-display');
    assert.ok(!noms.has(piece.nom));noms.add(piece.nom);
    assert.ok([7,7.375,16,17,1.125].includes(piece.mat));
    assert.equal(piece.couleur.length,3);assert.ok(piece.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    assert.ok(piece.tri.length);const edges=new Map(),vertices=new Map();let volume=0;
    function id(v){const k=JSON.stringify(v);if(!vertices.has(k))vertices.set(k,vertices.size);return vertices.get(k);}
    for(const t of piece.tri){
      assert.equal(t.length,6);for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      const [a,b,c,...ns]=t,face=cross(sub(b,a),sub(c,a)),area=Math.hypot(...face);
      assert.ok(area>1e-12,piece.nom+' : triangle degenere');
      for(const v of ns){assert.ok(Math.abs(Math.hypot(...v)-1)<1e-7);assert.ok(dot(v,face)/area>1e-8,piece.nom+' : normale inversee');}
      if(ns[0].some((v,i)=>Math.abs(v-ns[1][i])>1e-5))lisses++;
      for(const v of [a,b,c])for(let i=0;i<3;i++){min[i]=Math.min(min[i],v[i]);max[i]=Math.max(max[i],v[i]);}
      volume+=dot(a,cross(b,c))/6;
      const ids=[a,b,c].map(id);
      for(let i=0;i<3;i++){
        const a=ids[i],b=ids[(i+1)%3],k=Math.min(a,b)+','+Math.max(a,b);
        const e=edges.get(k)||[0,0];e[0]++;e[1]+=a<b?1:-1;edges.set(k,e);
      }
    }
    for(const e of edges.values())assert.ok(e[0]===2&&e[1]===0,piece.nom+' : arete non fermee ou inversee '+e);
    assert.ok(volume>0,piece.nom+' : volume oriente');
  }
  assert.ok(count(p)<=(niveau?280:2200));if(!niveau)assert.ok(lisses>0);
  assert.ok(Math.abs(min[1])<1e-10&&Math.abs(max[1]-.026)<1e-10);
  assert.ok(Math.abs(max[2]-min[2]-.084)<1e-10);assert.ok(min[0]>0&&Math.abs(max[0]-.009)<1e-10);
  assert.ok(find(p,'rouleaux')&&find(p,'signe')&&find(p,'virgule')&&find(p,'unite'));
}
test('module autonome, placement, taille et valeur par defaut',()=>{
  const {ctx,poste,creer}=charger();assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),['gap-display','temoin']);
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);assert.equal(typeof poste.creer,'function');
  assert.deepEqual(JSON.parse(JSON.stringify(poste.placement)),{recul:[0,0],pas:.09,souplesse:0,rayon:.045,raccord:0});
  assert.equal(hash(creer()),hash(creer({ecart:1.234})));verifier(creer(),0);
  assert.doesNotMatch(source,/\bMath\s*\.\s*random\b|\b(?:Date|document|window|fetch|Image|require)\s*\(/);
});
for(const niveau of [0,1])test('geometrie, volumes, normales et budget LOD '+niveau,()=>{
  const {creer}=charger();
  for(const ecart of [0,-0,1.234,-1.234,8.888,-8.888,9.999,-9.999,0.001,-0.001,NaN,Infinity,-Infinity,1e100])verifier(creer({niveau,ecart}),niveau);
  for(let d=0;d<10;d++)verifier(creer({niveau,ecart:d*1.111}),niveau);
  assert.equal(count(creer({niveau,ecart:8.888})),niveau?276:2036);
});
test('chiffres, signe, virgule fixe et millisecondes plus petites',()=>{
  const {creer}=charger();for(const niveau of [0,1]){
    const a=creer({niveau,ecart:1.234}),b=creer({niveau,ecart:-1.234});
    assert.equal(hash(find(a,'chiffres')),hash(find(b,'chiffres')));
    assert.ok(find(a,'signe').tri.length>find(b,'signe').tri.length);
    assert.equal(hash(find(a,'virgule')),hash(find(b,'virgule')));
    assert.equal(hash(find(a,'virgule')),hash(find(creer({niveau,ecart:9.876}),'virgule')));
    assert.equal(hash(creer({niveau,ecart:1.2344})),hash(a));
    assert.equal(hash(creer({niveau,ecart:1.2346})),hash(creer({niveau,ecart:1.235})));
    assert.equal(hash(creer({niveau,ecart:9.999})),hash(creer({niveau,ecart:99})));
    assert.equal(hash(creer({niveau,ecart:-.0001})),hash(creer({niveau,ecart:0})));
    assert.equal(hash(creer({niveau,valeur:1.234})),hash(a));
    const verts=find(creer({niveau,ecart:8.888}),'chiffres').tri.flatMap(t=>t.slice(0,3));
    const hauteur=v=>Math.max(...v.map(p=>p[1]))-Math.min(...v.map(p=>p[1]));
    assert.ok(hauteur(verts.filter(p=>p[2]>.007))<.8*hauteur(verts.filter(p=>p[2]<.007)));
    const segments=[6,2,5,5,4,5,6,3,7,6];
    for(let d=0;d<10;d++)assert.equal(find(creer({niveau,ecart:d*1.111}),'chiffres').tri.length,4*segments[d]*(niveau?6:32));
  }
});
test('determinisme, saisons neutres, donnees invalides, pas de partage mutable',()=>{
  const a=charger(),b=charger();for(const niveau of [0,1]){
    const options=Object.freeze({niveau,ecart:-3.141,graine:42,saison:'automne',vent:0});
    const p=a.creer(options),h=hash(p);
    for(const saison of ['printemps','ete','automne','hiver'])assert.equal(hash(a.creer({...options,saison,graine:'autre',vent:2})),h);
    a.creer({niveau:1-niveau,ecart:8.888});assert.equal(hash(a.creer(options)),h);assert.equal(hash(b.creer(options)),h);
    p[0].tri[0][0][0]=42;p[0].couleur[0]=42;assert.equal(hash(a.creer(options)),h);
    for(const ecart of [undefined,null,NaN,Infinity,-Infinity,'2',{},[]])assert.equal(hash(a.creer({niveau,ecart})),hash(a.creer({niveau})));
  }
});
