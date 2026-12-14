import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom = 'poste-commissaire-a';
const source = readFileSync(new URL('../src/poste/poste-commissaire-a.js', import.meta.url), 'utf8');
const script = new vm.Script(source, { filename: 'src/poste/poste-commissaire-a.js' });
const matieres = new Set([1.125, 1.25, 7, 7.125, 7.25, 7.375, 16, 17, 18.125, 23, 26, 27, 28, 29.125]);
const graines = [0, 1, 33, 20261214, -17, 0xffffffff, 'commissaire', '', NaN, Infinity];
const saisons = ['printemps', 'ete', 'automne', 'hiver'];
const empreinte = v => createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub = (a,b) => a.map((v,i)=>v-b[i]);
const cross = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const dot = (a,b) => a.reduce((s,v,i)=>s+v*b[i],0);
const proche = (a,b) => assert.ok(Math.abs(a-b)<1e-8, `${a} != ${b}`);
function charger(){
  const interdit = () => { throw new Error('Dépendance interdite'); };
  const math = Object.create(Math);
  Object.defineProperty(math, 'random', { value: interdit });
  const temoin = Object.freeze({ intact: true });
  const c = vm.createContext({Math:Object.freeze(math), BITUME:{poste:{temoin},temoin}, Date:interdit,
    performance:{now:interdit},fetch:interdit,Image:interdit,require:interdit,document:undefined,
    XMLHttpRequest:interdit,WebSocket:interdit,setTimeout:interdit}, {codeGeneration:{strings:false,wasm:false}});
  script.runInContext(c,{timeout:1000});
  assert.equal(c.BITUME.temoin,temoin);
  assert.equal(c.BITUME.poste.temoin,temoin);
  return c.BITUME.poste[nom];
}
// Vérifie fermeture, orientation et volume signé de chaque composante indépendante.
function verifierVolumes(piece){
  const edges=new Map(), parent=piece.tri.map((_,i)=>i);
  function root(i){while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i];}return i;}
  const key=p=>p.map(x=>Math.round(x*1e11)).join(',');
  piece.tri.forEach((tri,i)=>{
    const v=tri.slice(0,3).map(key);
    for(let k=0;k<3;k++){
      const a=v[k],b=v[(k+1)%3],dir=a<b?1:-1,id=a<b?a+'|'+b:b+'|'+a;
      const voisins=edges.get(id)||[];
      if(voisins.length)parent[root(i)]=root(voisins[0][0]);
      voisins.push([i,dir]);edges.set(id,voisins);
    }
  });
  for(const voisins of edges.values()){
    assert.equal(voisins.length,2,`${piece.nom}: arête fermée`);
    assert.equal(voisins[0][1]+voisins[1][1],0,`${piece.nom}: arête orientée`);
  }
  const volumes=new Map();
  piece.tri.forEach((tri,i)=>{
    const k=root(i),o=volumes.get(k)||{p:tri[0],v:0};
    const [a,b,c]=tri.slice(0,3).map(p=>sub(p,o.p));
    o.v+=dot(a,cross(b,c))/6;volumes.set(k,o);
  });
  for(const o of volumes.values())assert.ok(o.v>0,`${piece.nom}: volume extérieur ${o.v}`);
}
function verifier(pieces,niveau){
  assert.ok(pieces.length>0&&pieces.length<=14);
  const noms=new Set(),min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
  let total=0,lisses=0;
  for(const p of pieces){
    assert.ok(p.nom.startsWith('poste-'+nom+'-')&&!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,nom);assert.ok(matieres.has(p.mat));
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(x=>Number.isFinite(x)&&x>=0&&x<=1));
    assert.ok(p.tri.length>0);total+=p.tri.length;
    for(const t of p.tri){
      assert.equal(t.length,6);
      for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      const n=cross(sub(t[1],t[0]),sub(t[2],t[0])),a=Math.hypot(...n);
      assert.ok(a>1e-12,`${p.nom}: triangle dégénéré`);
      for(const v of t.slice(3)){proche(Math.hypot(...v),1);assert.ok(dot(v,n)>0);if(dot(v,n)/a<.999)lisses++;}
      for(const v of t.slice(0,3))v.forEach((x,i)=>{min[i]=Math.min(min[i],x);max[i]=Math.max(max[i],x);});
    }
    verifierVolumes(p);
  }
  assert.equal(total,niveau===0?4256:552);assert.ok(total<=(niveau===0?4500:700));
  if(niveau===0)assert.ok(lisses>0,'biseaux lissés');
  [-1,0,-1].forEach((v,i)=>proche(min[i],v));[1,2.6,1].forEach((v,i)=>proche(max[i],v));
}
test('enveloppe, matériaux, placement et taille du module',()=>{
  const {placement,creer}=charger();assert.equal(typeof creer,'function');
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  assert.ok(placement.recul[0]>=0&&placement.recul[1]>=placement.recul[0]);
  assert.ok(placement.pas>0&&placement.rayon>=Math.SQRT2);
  assert.equal(placement.raccord,0);assert.equal(placement.souplesse,0);
});
test('maillages fermés, normales, cotes et budgets sur plusieurs graines',()=>{
  const {creer}=charger();for(const niveau of [0,1])for(const graine of graines)verifier(creer({niveau,graine}),niveau);
});
test('déterminisme, saisons neutres pour un bâtiment et indépendance des sorties',()=>{
  const a=charger(),b=charger();
  for(const niveau of [0,1]){
    const attendu=empreinte(a.creer({niveau,graine:33}));
    for(const saison of saisons)assert.equal(empreinte(b.creer({niveau,graine:33,saison,vent:1})),attendu);
    const v=a.creer({niveau,graine:33});v[0].couleur[0]=0;v[0].tri[0][0][0]=42;
    assert.equal(empreinte(a.creer({niveau,graine:33})),attendu);
  }
  assert.notEqual(empreinte(a.creer({graine:33})),empreinte(a.creer({graine:34})));
});
test('quatre niveaux de marche, accès ouvert et toit en pente aux deux LOD',()=>{
  for(const niveau of [0,1]){
    const pieces=charger().creer({niveau,graine:33});
    const tris=pieces.flatMap(p=>p.tri);
    for(let j=0;j<4;j++){
      const x=.36+.16*j,y=.64-.16*j;
      assert.ok(tris.some(t=>t.slice(0,3).every(v=>Math.abs(v[1]-y)<1e-8&&v[0]>=x-1e-8&&v[0]<=x+.16+1e-8)&&t.slice(3).every(n=>n[1]>.99)));
    }
    const haut=pieces.find(p=>p.nom.endsWith('-toiture')).tri.flatMap(t=>t.slice(0,3));
    assert.ok(Math.max(...haut.filter(p=>p[0]>.47).map(p=>p[1]))-Math.max(...haut.filter(p=>p[0]<-.99).map(p=>p[1]))>.29);
    assert.ok(!tris.some(t=>t.slice(0,3).every(v=>v[0]>.29&&v[0]<.39&&v[1]>.65&&v[1]<1.46&&Math.abs(v[2])<.28)));
  }
});
