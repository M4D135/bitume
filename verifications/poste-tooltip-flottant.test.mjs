import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source=readFileSync(new URL('../src/poste/tooltip-flottant.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/tooltip-flottant.js'});
const nom='tooltip-flottant';
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const proche=(a,b,e=1e-8)=>assert.ok(Math.abs(a-b)<e,a+' ≠ '+b);
const compter=p=>p.reduce((s,v)=>s+v.tri.length,0);
function charger(){
  const interdit=n=>()=>{throw new Error('Dépendance interdite : '+n);};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit('Math.random')});
  const temoin=Object.freeze({intact:true});
  const contexte=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit('Date'),
    performance:{now:interdit('performance.now')},fetch:interdit('fetch'),XMLHttpRequest:interdit('XMLHttpRequest'),
    WebSocket:interdit('WebSocket'),Image:interdit('Image'),require:interdit('require'),setTimeout:interdit('setTimeout'),
    setInterval:interdit('setInterval'),crypto:{getRandomValues:interdit('crypto')}},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(contexte,{timeout:1000});
  assert.equal(contexte.BITUME.temoin,temoin);assert.equal(contexte.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(),['temoin',nom]);
  return contexte.BITUME.poste[nom];
}
function verifier(piece){
  assert.match(piece.nom,/^poste-tooltip-flottant-/);assert.equal(piece.groupe,nom);
  assert.ok([16,7].includes(piece.mat));assert.equal(piece.couleur.length,3);
  assert.ok(piece.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
  assert.equal(piece.fx,true);assert.ok(piece.alpha>0&&piece.alpha<1);assert.equal(piece.fog,0);
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity],aretes=new Map();let volume=0,lisses=0;
  for(const t of piece.tri){
    assert.equal(t.length,6);
    for(const [i,v] of t.entries()){
      assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));
      if(i<3)for(let k=0;k<3;k++){min[k]=Math.min(min[k],v[k]);max[k]=Math.max(max[k],v[k]);}
      else proche(Math.hypot(...v),1,1e-6);
    }
    const [a,b,c,na,nb,nc]=t,f=cross(sub(b,a),sub(c,a)),aire=Math.hypot(...f);
    assert.ok(aire>1e-13,'triangle non dégénéré');
    for(const n of [na,nb,nc])assert.ok(dot(f,n)/aire>1e-8,'normale sortante');
    if(na.some((v,i)=>Math.abs(v-nb[i])>1e-6||Math.abs(v-nc[i])>1e-6))lisses++;
    volume+=dot(a,cross(b,c))/6;
    for(let i=0;i<3;i++){
      const a=JSON.stringify(t[i]),b=JSON.stringify(t[(i+1)%3]),cle=a<b?a+'|'+b:b+'|'+a;
      const v=aretes.get(cle)||[0,0];v[0]++;v[1]+=a<b?1:-1;aretes.set(cle,v);
    }
  }
  for(const [n,sens] of aretes.values()){assert.equal(n,2,'volume fermé');assert.equal(sens,0,'arête orientée');}
  assert.ok(volume>0,'volume orienté vers extérieur');assert.ok(lisses>0,'normales interpolées');
  return {min,max};
}

test('registre autonome, taille et placement',()=>{
  const api=charger(),p=api.placement;
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  assert.equal(typeof api.creer,'function');assert.equal(typeof api.echelle,'function');
  assert.ok(p.recul.length===2&&p.recul[0]>=0&&p.recul[1]>=p.recul[0]);
  assert.ok(p.pas>0&&p.rayon>=.030&&p.souplesse===0&&p.raccord===0);
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');
  assert.doesNotMatch(code,/\b(?:Date|document|window|fetch|XMLHttpRequest|WebSocket|Image|require)\b|\bMath\s*\.\s*random|\bimport\s*(?:\(|['"{*])/);
});
for(const niveau of [0,1])test('géométrie, normales, volumes, cotes, pointe, budget N'+niveau,()=>{
  const {creer}=charger();
  for(const decalage of [0,-.018,.018,.006,NaN,Infinity,-Infinity,-1,1]){
    const pieces=creer({niveau,decalage});assert.ok(pieces.length<=14);
    assert.equal(new Set(pieces.map(p=>p.nom)).size,pieces.length);
    const verre=pieces.at(-1),ombres=pieces.slice(0,-1),limites=verifier(verre);
    assert.match(verre.nom,/-verre$/);assert.equal(verre.mat,16);assert.ok(verre.alpha>=.5&&verre.alpha<=.8);
    proche(limites.max[2]-limites.min[2],.06);proche(limites.max[1]-limites.min[1],.02);proche(limites.min[1],0);
    assert.ok(limites.max[0]-limites.min[0]>.002&&limites.max[0]-limites.min[0]<.004);
    const z=Number.isFinite(decalage)?Math.max(-.018,Math.min(.018,decalage)):0;
    const pointes=verre.tri.flatMap(t=>t.slice(0,3)).filter(p=>Math.abs(p[1])<1e-9);
    assert.ok(pointes.length>0&&pointes.every(p=>Math.abs(p[2]-z)<1e-9));
    assert.equal(ombres.length,niveau===0?4:1);
    for(const p of ombres){const l=verifier(p);assert.ok(l.max[0]<limites.min[0]&&p.alpha<=.15&&l.min[1]>=0);}
    assert.equal(compter(pieces),niveau===0?746:98);
    assert.ok(compter(pieces)<=(niveau===0?800:100));
  }
});
test('apparition : 120 ms, bornage, continuité et ancre fixe',()=>{
  const {creer,echelle}=charger();proche(echelle(0),.8);proche(echelle(120),1);proche(echelle(60),.975);
  proche(echelle(-50),.8);proche(echelle(500),1);proche(echelle(NaN),1);proche(echelle(undefined),1);
  let dernier=.8;
  for(let t=0;t<=120;t++){const s=echelle(t);assert.ok(s>=dernier&&s<=1);dernier=s;}
  for(const niveau of [0,1])for(const tempsMs of [0,30,60,120]){
    const decalage=.012,pieces=creer({niveau,tempsMs,decalage}),v=pieces.at(-1),l=verifier(v);
    for(const p of pieces.slice(0,-1))verifier(p);
    proche(l.max[2]-l.min[2],.06*echelle(tempsMs));proche(l.max[1]-l.min[1],.02*echelle(tempsMs));
    assert.ok(v.tri.flatMap(t=>t.slice(0,3)).filter(p=>Math.abs(p[1])<1e-9).every(p=>Math.abs(p[2]-decalage)<1e-9));
  }
});
test('déterminisme, saisons inertes (objet manufacturé), graines et entrées hors domaine',()=>{
  const a=charger(),b=charger();
  for(const niveau of [0,1]){
    const options=Object.freeze({niveau}),attendu=hash(a.creer(options));
    for(const saison of ['printemps','ete','automne','hiver',null])for(const graine of [0,1,-17,0xffffffff,'ferro',NaN,Infinity]){
      const o=Object.freeze({niveau,saison,graine,vent:Infinity});assert.equal(hash(a.creer(o)),attendu);
      assert.equal(hash(b.creer(o)),attendu);
    }
    a.creer({niveau:1-niveau,decalage:.01,tempsMs:3});assert.equal(hash(a.creer(options)),attendu);
  }
  const defaut=hash(a.creer());for(const o of [null,false,0,'x',{}, {niveau:NaN,tempsMs:Infinity,decalage:NaN}, {niveau:'1'}])assert.equal(hash(a.creer(o)),defaut);
});
test('deux générations indépendantes, tableaux non partagés',()=>{
  const {creer}=charger();const a=creer(),b=creer(),h=hash(b);
  a[0].tri[0][0][0]=42;a[0].tri[0][3][0]=42;a[0].couleur[0]=42;
  assert.equal(hash(b),h);assert.equal(hash(creer()),h);
});
