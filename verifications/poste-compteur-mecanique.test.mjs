import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom = 'compteur-mecanique';
const source = readFileSync(new URL('../src/poste/compteur-mecanique.js', import.meta.url), 'utf8');
const script = new vm.Script(source, { filename: 'src/poste/compteur-mecanique.js' });
const matieres = new Set([1.125,1.25,7,7.125,7.25,7.375,16,17,18.125,23,26,27,28,29.125]);
const hash = a => createHash('sha256').update(JSON.stringify(a)).digest('hex');
const sub = (a,b) => a.map((v,i)=>v-b[i]);
const dot = (a,b) => a.reduce((s,v,i)=>s+v*b[i],0);
const cross = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
function charger() {
  const interdit = () => { throw new Error('dépendance interdite'); };
  const math=Object.create(Math);
  Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const contexte=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,
    performance:{now:interdit},fetch:interdit,Image:interdit,XMLHttpRequest:interdit,WebSocket:interdit,
    require:interdit,crypto:{getRandomValues:interdit},setTimeout:interdit},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(contexte,{timeout:1000});
  assert.equal(contexte.BITUME.temoin,temoin);
  assert.equal(contexte.BITUME.poste.temoin,temoin);
  return {contexte,poste:contexte.BITUME.poste[nom],creer(options){
    contexte.options=options;
    try {return vm.runInContext(`BITUME.poste['${nom}'].creer(options)`,contexte,{timeout:2000});}
    finally {delete contexte.options;}
  }};
}
const compter = p => p.reduce((n,x)=>n+x.tri.length,0);
const chercher=(p,s)=>p.find(x=>x.nom===`poste-${nom}-${s}`);
// Les fonds pigmentés du niveau 0 font partie des mêmes solides que les tambours.
function verifierVolume(tri, lieu) {
  const ids=new Map(), aretes=new Map(), parents=tri.map((_,i)=>i);
  const racine=i=>{while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;};
  const sommet=p=>{const k=JSON.stringify(p);if(!ids.has(k))ids.set(k,ids.size);return ids.get(k);};
  for(const [i,t] of tri.entries()) {
    const a=t.slice(0,3).map(sommet);
    for(let j=0;j<3;j++) {
      const x=a[j],y=a[(j+1)%3], k=`${Math.min(x,y)},${Math.max(x,y)}`;
      if(!aretes.has(k))aretes.set(k,[]);
      const e=aretes.get(k);if(e.length)parents[racine(i)]=racine(e[0][0]);
      e.push([i,x<y?1:-1]);
    }
  }
  for(const [k,e] of aretes){assert.equal(e.length,2,`${lieu}: arête ${k} fermée`);assert.equal(e[0][1]+e[1][1],0,`${lieu}: orientation ${k}`);}
  const volumes=new Map();
  for(const [i,t] of tri.entries()){
    const k=racine(i);if(!volumes.has(k))volumes.set(k,{o:t[0],v:0});
    const v=volumes.get(k),[a,b,c]=t.slice(0,3).map(p=>sub(p,v.o));v.v+=dot(a,cross(b,c))/6;
  }
  for(const {v} of volumes.values())assert.ok(v>0,`${lieu}: volume positif`);
}
function verifier(pieces,niveau) {
  const lieu=`LOD${niveau}`;
  assert.ok(Array.isArray(pieces)&&pieces.length<=14&&pieces.length>=9);
  const noms=new Set(), min=[Infinity,Infinity,Infinity], max=[-Infinity,-Infinity,-Infinity];let lisses=0;
  for(const p of pieces) {
    assert.match(p.nom,/^poste-compteur-mecanique-.+$/);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,nom);assert.ok(matieres.has(p.mat));
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    assert.ok(p.tri.length>0);
    for(const [i,t] of p.tri.entries()) {
      const desc=`${lieu}/${p.nom}/${i}`;assert.equal(t.length,6,desc);
      for(let j=0;j<6;j++) {
        const v=t[j];assert.equal(v.length,3,desc);assert.ok(v.every(Number.isFinite),desc);
        if(j<3)for(let k=0;k<3;k++){min[k]=Math.min(min[k],v[k]);max[k]=Math.max(max[k],v[k]);}
        else assert.ok(Math.abs(Math.hypot(...v)-1)<1e-8,desc);
      }
      const [a,b,c,...ns]=t,f=cross(sub(b,a),sub(c,a)),aire=Math.hypot(...f);
      assert.ok(aire>1e-13,`${desc}: triangle non dégénéré`);
      for(const n of ns)assert.ok(dot(f,n)/aire>1e-7,`${desc}: normale extérieure`);
      if(ns[0].some((v,j)=>Math.abs(v-ns[1][j])>1e-6||Math.abs(v-ns[2][j])>1e-6))lisses++;
    }
    if(!p.nom.includes('gravure-')&&!p.nom.includes('rouleau-')&&!p.nom.endsWith('-chanfrein')&&!p.nom.endsWith('-boitier'))verifierVolume(p.tri,p.nom);
  }
  verifierVolume(chercher(pieces,'boitier').tri.concat(chercher(pieces,'chanfrein')?.tri||[]),'boitier');
  assert.ok(lisses>0);assert.ok(compter(pieces)<=(niveau?400:3200),`${lieu}: ${compter(pieces)} triangles`);
  assert.ok(Math.abs(min[1])<1e-10);assert.ok(Math.abs(max[1]-.025)<1e-10);
  assert.ok(Math.abs(min[2]+.020)<1e-10);assert.ok(Math.abs(max[2]-.020)<1e-10);
  assert.ok(min[0]>=-.013&&max[0]<=.009);
  const vitre=chercher(pieces,'verre');assert.ok(vitre.alpha>0&&vitre.alpha<.5&&vitre.fx);assert.equal(vitre.ior,1.52);
  for(let i=0;i<3;i++) {
    const r=chercher(pieces,`rouleau-${i}`),g=chercher(pieces,`gravure-${i}`);
    verifierVolume(niveau?r.tri:r.tri.concat(g.tri),`tambour ${i}`);
    if(!niveau)for(const t of g.tri)for(const p of t.slice(0,3))assert.ok(Math.abs(Math.hypot(p[0]+.003,p[1]-.0125)-(.0081-.00026))<1e-10,'fond gravé sous la surface');
  }
}

test('registre isolé, taille, placement et autonomie',()=>{
  const {contexte,poste,creer}=charger();
  assert.deepEqual(Object.keys(contexte.BITUME).sort(),['poste','temoin']);
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(),[nom,'temoin']);
  assert.ok(Buffer.byteLength(source)<=14000);assert.equal(typeof poste.creer,'function');
  assert.equal(poste.placement.souplesse,0);assert.equal(poste.placement.raccord,0);
  assert.ok(poste.placement.rayon>=.020&&poste.placement.pas>=.040);
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');
  assert.doesNotMatch(code,/\b(?:Date|document|window|fetch|Image|XMLHttpRequest|WebSocket|require|importScripts)\b|\bMath\s*\.\s*random|\bimport\s|\bexport\s/);
  assert.equal(hash(creer()),hash(creer({})));
});
for(const niveau of [0,1])test(`maillage LOD${niveau}, cotes, normales, volumes, budget`,()=>{
  const {creer}=charger();for(const valeur of [0,1.25,9.999,10,87.6,99.5,123,888,999.999,-.25])verifier(creer({niveau,valeur}),niveau);
});
test('budget LOD1 sur chaque chiffre et toutes les retenues',()=>{
  const {creer}=charger();let max=0;
  for(let v=0;v<1000;v+=1)for(const f of [0,.02,.5,.98])max=Math.max(max,compter(creer({niveau:1,valeur:v+f})));
  assert.ok(max<=400,`maximum ${max}`);
});
test('rotation continue, retenue et période, sans état',()=>{
  const {creer}=charger();const r=(v,i)=>chercher(creer({valeur:v}),`rouleau-${i}`).tri;
  assert.equal(hash(r(12,0)),hash(r(12.5,0)));assert.equal(hash(r(12,1)),hash(r(12.5,1)));
  assert.notEqual(hash(r(12,2)),hash(r(12.5,2)));assert.notEqual(hash(r(19,1)),hash(r(19.5,1)));
  assert.notEqual(hash(r(99,0)),hash(r(99.5,0)));assert.equal(hash(creer({valeur:17})),hash(creer({valeur:1017})));
  assert.equal(hash(creer({valeur:17.5})),hash(creer({valeur:17,temps:.25,vitesse:2})));
  for(const v of [10,100,1000])for(let i=0;i<3;i++) {
    const a=r(v-1e-5,i),b=r(v+1e-5,i);
    for(let k=0;k<a.length;k++)for(let j=0;j<3;j++)assert.ok(Math.hypot(...sub(a[k][j],b[k][j]))<1e-6,'continuité de retenue');
  }
});
test('déterminisme, valeurs extrêmes, saisons sans effet sur la mécanique',()=>{
  const a=charger(),b=charger();
  for(const niveau of [0,1])for(const graine of [0,1,-17,0xffffffff,'ferro',null,NaN]){
    const o=Object.freeze({graine,niveau,valeur:91.375}), h=hash(a.creer(o));
    a.creer({valeur:999,niveau:1-niveau});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);
    for(const saison of ['printemps','ete','automne','hiver'])assert.equal(hash(a.creer({...o,saison,vent:1})),h);
    assert.equal(hash(a.creer({...o,temps:Infinity,vitesse:NaN})),h);
  }
  verifier(a.creer({temps:1e308,vitesse:1e308,valeur:NaN}),0);
  assert.notEqual(hash(a.creer({graine:1})),hash(a.creer({graine:2})));
  const p=a.creer(),q=a.creer(),h=hash(q);p[0].couleur[0]=0;p[0].tri[0][0][0]=42;
  assert.equal(hash(q),h);assert.equal(hash(a.creer()),h);
});
