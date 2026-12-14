import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source=readFileSync(new URL('../src/poste/tire-choice.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/tire-choice.js'});
const hash=v=>JSON.stringify(v);
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const proche=(a,b)=>assert.ok(Math.abs(a-b)<1e-9,`${a} != ${b}`);
const compte=p=>p.reduce((s,v)=>s+v.tri.length,0);
function charger(){
  const interdit=()=>{throw Error('dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin={intact:true}, contexte=vm.createContext({BITUME:{poste:{temoin}},Math:math,Date:interdit,fetch:interdit,Image:interdit,document:undefined,require:interdit},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(contexte,{timeout:1000});
  assert.equal(contexte.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(),['temoin','tire-choice']);
  return contexte.BITUME.poste['tire-choice'];
}
function ferme(p){
  const edges=new Map();let volume=0;
  for(const [a,b,c] of p.tri){
    volume+=dot(a,cross(b,c))/6;
    for(const [u,v] of [[a,b],[b,c],[c,a]]){
      const x=hash(u),y=hash(v),k=x<y?x+'|'+y:y+'|'+x;
      const e=edges.get(k)||[0,0];e[0]++;e[1]+=x<y?1:-1;edges.set(k,e);
    }
  }
  assert.ok(volume>0,p.nom);
  for(const e of edges.values())assert.deepEqual(e,[2,0],p.nom);
}
function verifier(pieces,niveau,selection){
  assert.ok(pieces.length<=14&&pieces.length>=8);
  assert.equal(new Set(pieces.map(p=>p.nom)).size,pieces.length);
  const anneaux=[2,3,4,3];
  for(const p of pieces){
    assert.match(p.nom,/^poste-tire-choice-(corps|durete|halo|ambre)-[0-3]$/);
    assert.equal(p.groupe,'tire-choice');assert.ok([7.25,16,17].includes(p.mat));
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    const i=Number(p.nom.at(-1)),z=(i-1.5)*.024;
    for(const t of p.tri){
      assert.equal(t.length,6);assert.ok(t.every(v=>v.length===3&&v.every(Number.isFinite)));
      const face=cross(sub(t[1],t[0]),sub(t[2],t[0])),aire=Math.hypot(...face);assert.ok(aire>1e-12,p.nom);
      for(const v of t.slice(3)){proche(Math.hypot(...v),1);assert.ok(dot(v,face)/aire>1e-8,p.nom);}
      for(const [x,y,zz] of t.slice(0,3)){
        assert.ok(x>=0&&x<=.004&&y>=-1e-9&&y<=.020+1e-9);
        assert.ok(Math.hypot(y-.010,zz-z)<=.010+1e-9);
      }
    }
    if(niveau===0||p.nom.includes('corps'))ferme(p);
    if(p.nom.includes('corps')){
      const v=p.tri.flatMap(t=>t.slice(0,3));
      proche(Math.max(...v.map(q=>q[1]))-Math.min(...v.map(q=>q[1])),.020);
      proche(Math.min(...v.map(q=>q[1])),0);
      proche(Math.max(...v.map(q=>q[2]))-Math.min(...v.map(q=>q[2])),.020);
    }
    if(p.nom.includes('durete'))assert.equal(p.tri.length,anneaux[i]*(niveau===0?108:12));
  }
  const ambre=pieces.filter(p=>p.nom.includes('ambre'));
  assert.equal(ambre.length,selection===null?0:1);
  if(ambre.length)assert.equal(ambre[0].nom,'poste-tire-choice-ambre-'+selection);
  assert.equal(compte(pieces),niveau===0?(selection===null?2064:2352):(selection===null?272:288));
  assert.ok(compte(pieces)<=(niveau===0?2400:300));
}
test('registre autonome, taille et placement',()=>{
  const poste=charger();assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  assert.doesNotMatch(source,/\bMath\.random\b|\bDate\b|\b(?:fetch|require|document|window|Image)\b/);
  assert.equal(poste.placement.souplesse,0);assert.equal(poste.placement.raccord,0);
  assert.ok(poste.placement.pas>=.092&&poste.placement.rayon>=.0472);
});
for(const niveau of [0,1])test('géométrie, normales, cotes et budget LOD '+niveau,()=>{
  const poste=charger();for(const selection of [0,1,2,3,null])verifier(poste.creer({niveau,selection}),niveau,selection);
});
test('déterminisme, valeurs invalides, saisons et indépendance',()=>{
  const p=charger(),q=charger();
  for(const niveau of [0,1]){
    const o=Object.freeze({niveau,selection:2,graine:46}), h=hash(p.creer(o));
    for(const saison of ['printemps','ete','automne','hiver'])for(const graine of [0,-1,'pneu',NaN,Infinity])
      assert.equal(hash(p.creer({...o,saison,graine})),h);
    assert.equal(hash(q.creer(o)),h);
    assert.equal(hash(p.creer({niveau,selection:NaN,refus:Infinity,temps:NaN})),h);
    const a=p.creer(o);a[0].tri[0][0][0]=42;a[0].couleur[0]=42;assert.equal(hash(p.creer(o)),h);
  }
  for(const o of [undefined,null,{},false,'1'])assert.equal(hash(p.creer(o)),hash(p.creer()));
});
test('refus : oscillation amortie, cible isolée, pas de dérive',()=>{
  const p=charger();assert.equal(p.decalageRefus(0),0);assert.equal(p.decalageRefus(.36),0);
  assert.equal(p.decalageRefus(NaN),0);
  const valeurs=Array.from({length:361},(_,i)=>p.decalageRefus(i/1000));
  assert.ok(Math.min(...valeurs)<0&&Math.max(...valeurs)>0);
  assert.ok(valeurs.every(v=>Math.abs(v)<=.0012));
  for(const niveau of [0,1]){
    const base=p.creer({niveau,selection:2}), temps=.025, delta=p.decalageRefus(temps);
    const bouge=p.creer({niveau,selection:2,refus:true,temps});assert.notEqual(delta,0);
    for(let i=0;i<base.length;i++){
      const b=base[i],a=bouge[i];
      if(!b.nom.endsWith('-2'))assert.equal(hash(a),hash(b));
      else for(let j=0;j<b.tri.length;j++)for(let k=0;k<6;k++){
        proche(a.tri[j][k][0],b.tri[j][k][0]);proche(a.tri[j][k][1],b.tri[j][k][1]);
        proche(a.tri[j][k][2]-b.tri[j][k][2],k<3?delta:0);
      }
    }
    assert.equal(hash(p.creer({niveau,selection:2,refus:true,temps:.4})),hash(base));
    assert.notEqual(hash(p.creer({niveau,selection:2,refus:0,temps})),hash(base));
  }
});
