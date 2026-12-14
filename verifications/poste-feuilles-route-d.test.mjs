import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='feuilles-route-d';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/'+nom+'.js'});
const graines=[0,1,46,554,20261214,-17,0x7fffffff,0xffffffff,'érable',''];
const saisons=['printemps','ete','automne','hiver'];
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
function charger(){
  const interdit=()=>{throw Error('dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const c=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,fetch:interdit,Image:interdit,require:interdit,XMLHttpRequest:interdit,WebSocket:interdit},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(c,{timeout:1000});
  assert.equal(c.BITUME.temoin,temoin);assert.equal(c.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(c.BITUME.poste).sort(),[nom,'temoin']);
  return c.BITUME.poste[nom];
}
function composantes(tri){
  const aretes=new Map(),parents=tri.map((_,i)=>i),racine=i=>{while(parents[i]!==i)i=parents[i];return i;};
  tri.forEach((t,i)=>{
    const p=t.slice(0,3).map(v=>JSON.stringify(v));
    for(let j=0;j<3;j++){
      const a=p[j],b=p[(j+1)%3],cle=a<b?a+'|'+b:b+'|'+a,sens=a<b?1:-1;
      if(!aretes.has(cle))aretes.set(cle,[]);
      const v=aretes.get(cle);if(v.length)parents[racine(i)]=racine(v[0].i);v.push({i,sens});
    }
  });
  for(const a of aretes.values()){assert.equal(a.length,2,'volume fermé');assert.equal(a[0].sens+a[1].sens,0,'arête orientée');}
  const groupes=new Map();tri.forEach((t,i)=>{const r=racine(i);if(!groupes.has(r))groupes.set(r,[]);groupes.get(r).push(t);});
  return [...groupes.values()].map(g=>{
    const o=g[0][0];let volume=0;for(const t of g){const [a,b,c]=t.slice(0,3).map(p=>sub(p,o));volume+=dot(a,cross(b,c))/6;}
    assert.ok(volume>0,'volume orienté vers extérieur');return g.flatMap(t=>t.slice(0,3));
  });
}
function verifier(pieces,niveau){
  let total=0,lisse=false;const feuilles=[],noms=new Set();
  assert.ok(pieces.length>0&&pieces.length<=14);
  for(const p of pieces){
    assert.match(p.nom,/^poste-feuilles-route-d-.+/);assert.equal(p.groupe,nom);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.ok([26,27].includes(p.mat));assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    assert.ok(p.tri.length>0);total+=p.tri.length;
    for(const t of p.tri){
      assert.equal(t.length,6);for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      const [a,b,c]=t,n=cross(sub(b,a),sub(c,a)),aire=Math.hypot(...n);assert.ok(aire>1e-12);
      for(const v of t.slice(3)){assert.ok(Math.abs(Math.hypot(...v)-1)<1e-7);assert.ok(dot(v,n)/aire>0);}
      if(t[3].some((v,i)=>Math.abs(v-t[4][i])>1e-5))lisse=true;
      for(const [x,y,z] of t.slice(0,3)){assert.ok(y>=0&&y<.06);assert.ok(Math.hypot(x,z)<=1.04);}
    }
    const c=composantes(p.tri);
    if(p.nom.includes('-limbe-'))for(const v of c){
      let d=0;for(const a of v)for(const b of v)d=Math.max(d,Math.hypot(a[0]-b[0],a[2]-b[2]));
      const ys=v.map(p=>p[1]);assert.ok(d>=.08&&d<=.14,'limbe de 8 à 14 cm : '+d);
      assert.ok(Math.min(...ys)<=.000501&&Math.max(...ys)-Math.min(...ys)>.001,'contact et courbure');
      feuilles.push(v);
    }
  }
  assert.equal(feuilles.length,14);assert.ok(lisse);assert.equal(total,niveau===1?140:896);assert.ok(total<=(niveau===1?150:900));
  // Les boîtes englobantes des quatorze limbes sont disjointes au sol.
  const b=feuilles.map(v=>[Math.min(...v.map(p=>p[0])),Math.max(...v.map(p=>p[0])),Math.min(...v.map(p=>p[2])),Math.max(...v.map(p=>p[2]))]);
  for(let i=0;i<b.length;i++)for(let j=i+1;j<b.length;j++)assert.ok(b[i][1]<b[j][0]||b[j][1]<b[i][0]||b[i][3]<b[j][2]||b[j][3]<b[i][2],'feuilles isolées');
}
test('enveloppe autonome, placement routier et taille du fichier',()=>{
  const p=charger();assert.ok(Buffer.byteLength(source)<=14000);assert.equal(typeof p.creer,'function');
  assert.ok(p.placement.recul[0]<p.placement.recul[1]&&p.placement.recul[1]<0);
  assert.ok(p.placement.pas>0&&p.placement.rayon>=1.04);assert.equal(p.placement.raccord,0);assert.equal(p.placement.souplesse,0);
  assert.doesNotMatch(source,/\bMath\s*\.\s*random|\b(?:document|window|fetch|Date|Image|require)\b/);
});
for(const niveau of [0,1])test('géométrie, normales, volumes, cotes et budget LOD '+niveau,()=>{
  const p=charger();for(const graine of graines)for(const saison of saisons)verifier(p.creer({graine,niveau,saison}),niveau);
});
test('déterminisme, saisons, défauts et absence de mutation',()=>{
  const a=charger(),b=charger();for(const niveau of [0,1])for(const graine of graines){
    const o=Object.freeze({graine,niveau,saison:'automne'}),h=hash(a.creer(o));a.creer({graine:'autre',niveau:1-niveau});
    assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);
    const s=saisons.map(saison=>a.creer({...o,saison}));assert.equal(new Set(s.map(hash)).size,4);
    assert.equal(new Set(s.map(v=>hash(v.map(p=>p.tri)))).size,1,'géométrie stable entre saisons');
    const m=a.creer(o);m[0].couleur[0]=42;m[0].tri[0][0][0]=42;assert.equal(hash(a.creer(o)),h);
  }
  const h=hash(a.creer());for(const o of [null,undefined,{},false,{graine:NaN},{graine:Infinity},{saison:'inconnue'},{saison:'constructor'},{niveau:'1'}])assert.equal(hash(a.creer(o)),h);
  for(const niveau of [0,1])assert.equal(new Set(graines.map(graine=>hash(a.creer({graine,niveau})))).size,graines.length);
});
