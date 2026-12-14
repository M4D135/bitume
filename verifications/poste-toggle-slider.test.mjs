import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source=readFileSync(new URL('../src/poste/toggle-slider.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/toggle-slider.js'});
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const proches=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,`${a} != ${b}`);
const saisons=['printemps','ete','automne','hiver'];
const graines=[0,46,-17,0xffffffff,'ferroview',''];
const matieres=new Set([7,7.25,7.375,16,17,1.125,1.25]);
function charger(){
  const interdit=nom=>()=>{throw new Error('Dépendance interdite : '+nom);};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit('Math.random')});
  const temoin=Object.freeze({intact:true});
  const c=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit('Date'),fetch:interdit('fetch'),require:interdit('require'),Image:interdit('Image'),setTimeout:interdit('setTimeout')},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(c,{timeout:1000});
  assert.equal(c.BITUME.temoin,temoin);assert.equal(c.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(c.BITUME.poste).sort(),['temoin','toggle-slider']);
  return c.BITUME.poste['toggle-slider'];
}
function bornes(pieces){
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
  for(const p of pieces)for(const t of p.tri)for(const v of t.slice(0,3))for(let i=0;i<3;i++){min[i]=Math.min(min[i],v[i]);max[i]=Math.max(max[i],v[i]);}
  return {min,max};
}
function composant(pieces,nom){return pieces.find(p=>p.nom==='poste-toggle-slider-'+nom);}
function verifier(pieces,niveau){
  assert.ok(pieces.length<=14&&pieces.length>=7);
  let compte=0,lisses=0;
  const noms=new Set();
  for(const p of pieces){
    assert.match(p.nom,/^poste-toggle-slider-/);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,'toggle-slider');assert.ok(matieres.has(p.mat));
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    assert.ok(p.tri.length);compte+=p.tri.length;
    const aretes=new Map();let volume=0;
    for(const t of p.tri){
      assert.equal(t.length,6);
      for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      const [a,b,c,...ns]=t,n=cross(sub(b,a),sub(c,a)),aire=Math.hypot(...n);
      assert.ok(aire>1e-12,p.nom+' : triangle dégénéré');
      for(const v of ns){proches(Math.hypot(...v),1);assert.ok(dot(v,n)>aire*1e-8,p.nom+' : normale intérieure');}
      if(ns[0].some((v,i)=>Math.abs(v-ns[1][i])>1e-5))lisses++;
      volume+=dot(a,cross(b,c))/6;
      const cle=[a,b,c].map(v=>JSON.stringify(v));
      for(let i=0;i<3;i++){const x=cle[i],y=cle[(i+1)%3],k=x<y?x+'|'+y:y+'|'+x;const [nombre,sens]=aretes.get(k)||[0,0];aretes.set(k,[nombre+1,sens+(x<y?1:-1)]);}
    }
    for(const [nombre,sens] of aretes.values()){assert.equal(nombre,2,p.nom+' : arête ouverte');assert.equal(sens,0,p.nom+' : orientation');}
    assert.ok(volume>0,p.nom+' : volume signé');
  }
  assert.ok(lisses>0);assert.equal(compte,niveau===1?216:2000);
  const {min,max}=bornes(pieces);proches(min[1],0);proches(max[2]-min[2],.100);
  assert.ok(min[0]>=-.00700001&&max[0]<=.00700001&&max[1]<.009);
  const g=bornes([composant(pieces,'verre-gauche')]),d=bornes([composant(pieces,'verre-droite')]);
  proches(g.max[2]-g.min[2],.012);proches(d.max[2]-d.min[2],.012);
  assert.ok(d.min[2]-g.max[2]>=.002-1e-8,'poignées séparées');
  const ambre=bornes([composant(pieces,'ambre')]);
  proches(ambre.min[2],(g.min[2]+g.max[2])/2);proches(ambre.max[2],(d.min[2]+d.max[2])/2);
}
test('module autonome, placement, taille et options par défaut',()=>{
  const m=charger();assert.equal(typeof m.creer,'function');assert.equal(m.placement.raccord,0);assert.equal(m.placement.souplesse,0);assert.ok(m.placement.rayon>=.05);assert.ok(m.placement.pas>=.1);
  assert.ok(Buffer.byteLength(source)<=14000);assert.doesNotMatch(source,/\b(?:Math\.random|Date|document|window|fetch|require|import)\b/);
  const h=hash(m.creer());for(const o of [null,undefined,{},false,{gauche:NaN,droite:Infinity},{niveau:'1'}])assert.equal(hash(m.creer(o)),h);
});
for(const niveau of [0,1]){
  test('maillages fermés, normales, cotes et budget LOD '+niveau,()=>{
    const m=charger();for(const [gauche,droite] of [[.25,.75],[0,1],[.5,.5],[1,0],[-100,100],[.91,.95],[.01,.04],[NaN,Infinity]])verifier(m.creer({niveau,gauche,droite}),niveau);
  });
  test('déplacement indépendant, surcourse et retour LOD '+niveau,()=>{
    const m=charger(),centre=(p,nom)=>{const b=bornes([composant(p,nom)]);return (b.min[2]+b.max[2])/2;};
    const a=m.creer({niveau,gauche:.2,droite:.8}),b=m.creer({niveau,gauche:.4,droite:.8});
    assert.ok(centre(b,'verre-gauche')>centre(a,'verre-gauche'));proches(centre(a,'verre-droite'),centre(b,'verre-droite'));
    const c=m.creer({niveau,gauche:.4,droite:.9});proches(centre(b,'verre-gauche'),centre(c,'verre-gauche'));assert.ok(centre(c,'verre-droite')>centre(b,'verre-droite'));
    const repos=m.creer({niveau,gauche:0,droite:1}),charge=m.creer({niveau,gauche:-.1,droite:1.1});
    proches(centre(charge,'verre-gauche'),-.0385);proches(centre(charge,'verre-droite'),.0385);
    const stop=p=>bornes([composant(p,'butees')]);proches(stop(repos).min[2],stop(charge).min[2]);proches(stop(repos).max[2],stop(charge).max[2]);
    assert.ok(hash(composant(repos,'butees'))!==hash(composant(charge,'butees')));
    assert.equal(hash(repos),hash(m.creer({niveau,gauche:0,droite:1})));
  });
  test('déterminisme, saisons et isolation des créations LOD '+niveau,()=>{
    const m=charger(),autre=charger(),o=Object.freeze({niveau,gauche:.12,droite:.68});const h=hash(m.creer(o));
    for(const saison of saisons)for(const graine of graines){const opts={...o,saison,graine,vent:1};assert.equal(hash(m.creer(opts)),h);assert.equal(hash(autre.creer(opts)),h);}
    const a=m.creer(o),b=m.creer(o);a[0].couleur[0]=123;a[0].tri[0][0][0]=123;a[0].tri[0][3][0]=123;assert.equal(hash(b),h);assert.equal(hash(m.creer(o)),h);
  });
}
