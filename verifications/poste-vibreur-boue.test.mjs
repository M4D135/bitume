import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source=readFileSync(new URL('../src/poste/vibreur-boue.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/vibreur-boue.js'});
const nom='vibreur-boue', saisons=['printemps','ete','automne','hiver'];
const graines=[0,1,101,-17,0x7fffffff,0xffffffff,'route humide',''];
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const compter=p=>p.reduce((s,q)=>s+q.tri.length,0);
function charger() {
  const interdit=n=>()=>{throw new Error('Dépendance interdite : '+n);};
  const math=Object.create(Math);
  Object.defineProperty(math,'random',{value:interdit('Math.random')});
  const temoin=Object.freeze({intact:true});
  const contexte=vm.createContext({Math:Object.freeze(math),BITUME:{poste:{temoin},temoin},Date:interdit('Date'),fetch:interdit('fetch'),XMLHttpRequest:interdit('XMLHttpRequest'),WebSocket:interdit('WebSocket'),Image:interdit('Image'),require:interdit('require'),performance:Object.freeze({now:interdit('performance.now')}),setTimeout:interdit('setTimeout')},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(contexte,{timeout:1000});
  assert.equal(contexte.BITUME.temoin,temoin);
  assert.equal(contexte.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(),[ 'temoin',nom ]);
  const poste=contexte.BITUME.poste[nom];
  return {poste,creer(options){contexte.options=options;try{return vm.runInContext('BITUME.poste["vibreur-boue"].creer(options)',contexte,{timeout:2000});}finally{delete contexte.options;}}};
}
// Vérifie chaque composante fermée par arêtes et volume signé.
function volumes(piece) {
  const edges=new Map(), parent=piece.tri.map((_,i)=>i);
  function root(i){while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i];}return i;}
  piece.tri.forEach((tri,i)=>{
    const p=tri.slice(0,3).map(v=>JSON.stringify(v));
    for(let k=0;k<3;k++) {
      const a=p[k],b=p[(k+1)%3],key=a<b?a+'|'+b:b+'|'+a,sign=a<b?1:-1;
      const e=edges.get(key);
      if(e){e.count++;e.sign+=sign;parent[root(i)]=root(e.i);}else edges.set(key,{count:1,sign,i});
    }
  });
  for(const e of edges.values()){assert.equal(e.count,2,piece.nom+' : arête fermée');assert.equal(e.sign,0,piece.nom+' : orientation');}
  const sommes=new Map();
  piece.tri.forEach((tri,i)=>{
    const id=root(i), s=sommes.get(id)||{origine:tri[0],vol:0};
    const [a,b,c]=tri.slice(0,3).map(p=>sub(p,s.origine));
    s.vol+=dot(a,cross(b,c))/6;sommes.set(id,s);
  });
  for(const s of sommes.values()) assert.ok(s.vol>0,piece.nom+' : volume sortant');
}
function verifier(pieces,niveau) {
  assert.ok(pieces.length>0&&pieces.length<=14);
  assert.equal(new Set(pieces.map(p=>p.nom)).size,pieces.length);
  const min=[Infinity,Infinity,Infinity], max=[-Infinity,-Infinity,-Infinity];
  let lisses=0;
  for(const p of pieces) {
    assert.match(p.nom,/^poste-vibreur-boue-/);assert.equal(p.groupe,nom);
    assert.ok([18.125,23,7,7.25,27].includes(p.mat));
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    assert.ok(p.tri.length>0);
    for(const t of p.tri) {
      assert.equal(t.length,6);
      t.forEach((v,i)=>{
        assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));
        if(i<3) v.forEach((x,j)=>{min[j]=Math.min(min[j],x);max[j]=Math.max(max[j],x);});
        else assert.ok(Math.abs(Math.hypot(...v)-1)<1e-6);
      });
      const n=cross(sub(t[1],t[0]),sub(t[2],t[0])), a=Math.hypot(...n);
      assert.ok(a>1e-12,p.nom+' : triangle non dégénéré');
      t.slice(3).forEach(v=>assert.ok(dot(n,v)/a>1e-8,p.nom+' : normale sortante'));
      if(t[3].some((v,i)=>Math.abs(v-t[4][i])>1e-5||Math.abs(v-t[5][i])>1e-5))lisses++;
    }
    volumes(p);
  }
  assert.ok(lisses>0);assert.equal(compter(pieces),niveau===0?4352:448);
  assert.ok(compter(pieces)<=(niveau===0?4600:450));
  assert.equal(min[0],-2);assert.equal(max[0],2);assert.equal(min[1],0);
  assert.ok(max[1]>=.073&&max[1]<.16);assert.equal(min[2],-.34);assert.ok(max[2]>=.34&&max[2]<.40);
  for(const mat of [18.125,23,7,7.25,27]) assert.ok(pieces.some(p=>p.mat===mat));
}
function raccord(pieces,x){return [...new Set(pieces.flatMap(p=>p.tri.flatMap(t=>t.slice(0,3).filter(v=>v[0]===x).map(v=>JSON.stringify(v.slice(1))))))].sort().join(';');}

test('registre autonome, taille et placement',()=>{
  const {poste,creer}=charger();
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');
  assert.doesNotMatch(code,/\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require|Date)\b|Math\s*\.\s*random/);
  assert.deepEqual(JSON.parse(JSON.stringify(poste.placement)),{recul:[0,0],pas:4,souplesse:0,rayon:2.04,raccord:4});
  assert.equal(hash(creer()),hash(creer({})));verifier(creer(),0);
});
for(const niveau of [0,1])test('géométrie, normales, volumes, cotes, saisons : LOD '+niveau,()=>{
  const {creer}=charger();
  for(const graine of graines)for(const saison of saisons)verifier(creer({graine,niveau,saison}),niveau);
});
test('raccord exact de 4 m, mêmes extrémités entre graines et niveaux',()=>{
  const {creer}=charger();const p=creer({graine:101}), profil=raccord(p,-2);
  assert.ok(profil.length>0);assert.equal(raccord(p,2),profil);
  for(const niveau of [0,1])for(const graine of graines){const q=creer({graine,niveau});assert.equal(raccord(q,-2),profil);assert.equal(raccord(q,2),profil);}
});
test('déterminisme, diversité des graines, saisons, options invalides',()=>{
  const a=charger(),b=charger();
  for(const niveau of [0,1]){
    const hashes=new Set();
    for(const graine of graines){const o=Object.freeze({graine,niveau,saison:'ete'}),h=hash(a.creer(o));a.creer({graine:2,niveau:1-niveau});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);hashes.add(h);}
    assert.equal(hashes.size,graines.length);
    const couleurs=saisons.map(saison=>hash(a.creer({graine:101,niveau,saison})));assert.equal(new Set(couleurs).size,4);
    assert.equal(hash(a.creer({niveau})),hash(a.creer({niveau,saison:'automne'})));
  }
  const def=hash(a.creer());for(const graine of [null,NaN,Infinity,{},[]])assert.equal(hash(a.creer({graine})),def);
  assert.equal(hash(a.creer({saison:'inconnue',niveau:'1'})),def);
});
test('indépendance des tableaux mutables',()=>{
  const {creer}=charger();for(const niveau of [0,1]){const a=creer({niveau}),b=creer({niveau}),h=hash(b);a[0].tri[0][0][0]=42;a[0].tri[0][3][0]=42;a[0].couleur[0]=42;assert.equal(hash(b),h);assert.equal(hash(creer({niveau})),h);}
});
