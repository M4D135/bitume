import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source=readFileSync(new URL('../src/poste/eglantier.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/eglantier.js'});
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const saisons=['printemps','ete','automne','hiver'];
const graines=[0,1,46,20261214,-17,0xffffffff,'haie','églantier',''];
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
function charger(){
  const interdit=()=>{throw Error('Dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const c=vm.createContext({Math:Object.freeze(math),BITUME:{poste:{temoin},temoin},Date:interdit,fetch:interdit,Image:interdit,XMLHttpRequest:interdit,require:interdit,performance:{now:interdit}},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(c,{timeout:1000});assert.equal(c.BITUME.temoin,temoin);assert.equal(c.BITUME.poste.temoin,temoin);
  return {c,creer(o){c.options=o;try{return vm.runInContext('BITUME.poste.eglantier.creer(options)',c,{timeout:2000});}finally{delete c.options;}}};
}
function verifier(pieces,niveau,saison){
  assert.ok(pieces.length>0&&pieces.length<=14);let total=0,lisses=0,haut=0,bas=Infinity,rayon=0;
  const noms=new Set();
  for(const p of pieces){
    assert.match(p.nom,/^poste-eglantier-/);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,'eglantier');assert.ok([26,27].includes(p.mat));assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(x=>Number.isFinite(x)&&x>=0&&x<=1));assert.ok(p.tri.length);total+=p.tri.length;
    const edges=new Map(),vertices=new Map();let volume=0;
    const id=v=>{const key=JSON.stringify(v);if(!vertices.has(key))vertices.set(key,vertices.size);return vertices.get(key);};
    for(const t of p.tri){
      assert.equal(t.length,6);for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      const [a,b,c,...ns]=t,face=cross(sub(b,a),sub(c,a)),area=Math.hypot(...face);assert.ok(area>1e-12,p.nom+' : triangle dégénéré');
      for(const n of ns){assert.ok(Math.abs(Math.hypot(...n)-1)<1e-6);assert.ok(dot(face,n)/area>1e-8,p.nom+' : normale retournée');}
      if(ns[0].some((x,i)=>Math.abs(x-ns[1][i])>1e-5))lisses++;
      for(const v of [a,b,c]){bas=Math.min(bas,v[1]);haut=Math.max(haut,v[1]);rayon=Math.max(rayon,Math.hypot(v[0],v[2]));}
      const ids=[a,b,c].map(id);for(let i=0;i<3;i++){const j=ids[i],k=ids[(i+1)%3],key=Math.min(j,k)+','+Math.max(j,k),e=edges.get(key)||[0,0];e[0]++;e[1]+=j<k?1:-1;edges.set(key,e);}
      volume+=dot(a,cross(b,c))/6;
    }
    for(const [count,sens] of edges.values()){assert.equal(count,2,p.nom+' : volume ouvert');assert.equal(sens,0,p.nom+' : orientation des arêtes');}
    assert.ok(volume>0,p.nom+' : volume extérieur');
  }
  assert.ok(total<=(niveau===0?3600:400));assert.ok(lisses>0);assert.ok(Math.abs(bas)<1e-8);assert.ok(haut>=1.55&&haut<=2.15,'hauteur '+haut);assert.ok(rayon<=1.75,'rayon '+rayon);
  const has=x=>[...noms].some(n=>n.includes('-'+x));assert.ok(has('bois'));assert.equal(has('feuille'),saison!=='hiver');assert.equal(has('rose'),['printemps','ete'].includes(saison));assert.equal(has('fruit'),['automne','hiver'].includes(saison));if(niveau===0)assert.ok(has('aiguillons'));
  return total;
}
test('enveloppe autonome, limites de fichier et placement',()=>{
  const {c,creer}=charger(),p=c.BITUME.poste.eglantier.placement;
  assert.deepEqual(Object.keys(c.BITUME.poste).sort(),['eglantier','temoin']);assert.ok(Buffer.byteLength(source)<=14000);assert.ok(p.recul[0]>=0&&p.recul[1]>=p.recul[0]);assert.ok(p.pas>0&&p.rayon===1.75&&p.souplesse>=0&&p.souplesse<=1&&p.raccord===0);
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');assert.doesNotMatch(code,/\b(?:document|window|fetch|XMLHttpRequest|Image|Date|require)\b|Math\s*\.\s*random/);assert.equal(hash(creer()),hash(creer({saison:'automne'})));
});
for(const niveau of [0,1])test('géométrie, saisons, budgets et cotes LOD '+niveau,()=>{const {creer}=charger();for(const saison of saisons)for(const graine of graines)verifier(creer({graine,niveau,saison}),niveau,saison);});
test('déterminisme, diversité, indépendance entre VM et repli des entrées invalides',()=>{
  const a=charger(),b=charger();for(const niveau of [0,1])for(const saison of saisons){const hashes=new Set();for(const graine of graines){const o=Object.freeze({graine,niveau,saison}),h=hash(a.creer(o));a.creer({graine:999,niveau:1-niveau});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);hashes.add(h);}assert.equal(hashes.size,graines.length);}
  for(const graine of [undefined,null,NaN,Infinity,-Infinity,{},[]])assert.equal(hash(a.creer({graine})),hash(a.creer()));
  for(const saison of [undefined,null,'automne','invalide'])assert.equal(hash(a.creer({saison})),hash(a.creer()));
  const x=a.creer(),y=a.creer(),h=hash(y);x[0].couleur[0]=42;x[0].tri[0][0][0]=42;assert.equal(hash(y),h);assert.equal(hash(a.creer()),h);
  assert.notEqual(hash(a.creer({saison:'printemps'})),hash(a.creer({saison:'ete'})),'feuillage printanier distinct');
});
