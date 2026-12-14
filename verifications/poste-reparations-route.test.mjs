import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='reparations-route';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/'+nom+'.js'});
const graines=[0,1,99,20261214,-17,0x7fffffff,0xffffffff,'route humide','réparation',''];
const empreinte=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const sub=(a,b)=>a.map((x,i)=>x-b[i]);
const dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
function charger(){
  const interdit=()=>{throw new Error('Dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const contexte=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,performance:{now:interdit},crypto:{getRandomValues:interdit},fetch:interdit,XMLHttpRequest:interdit,WebSocket:interdit,Image:interdit,require:interdit},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(contexte,{timeout:1000});
  assert.equal(contexte.BITUME.temoin,temoin);assert.equal(contexte.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(),[nom,'temoin']);
  return {poste:contexte.BITUME.poste[nom],creer(options){contexte.options=options;try{return vm.runInContext('BITUME.poste["reparations-route"].creer(options)',contexte,{timeout:2000});}finally{delete contexte.options;}}};
}
function verifier(pieces,niveau,variante){
  assert.ok(pieces.length>=2&&pieces.length<=14);const noms=new Set();let nb=0,maxY=0,minY=Infinity,haut=0;
  for(const p of pieces){
    assert.match(p.nom,/^poste-reparations-route-/);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,nom);assert.ok([7,16,23].includes(p.mat));
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(x=>Number.isFinite(x)&&x>=0&&x<=1));
    assert.ok(p.tri.length);nb+=p.tri.length;const aretes=new Map();let volume=0;
    for(const t of p.tri){
      assert.equal(t.length,6);for(const q of t){assert.equal(q.length,3);assert.ok(q.every(Number.isFinite));}
      const [a,b,c,na,nb,nc]=t,f=cross(sub(b,a),sub(c,a)),aire=Math.hypot(...f);
      assert.ok(aire>1e-12,p.nom+' : triangle dégénéré');
      for(const n of [na,nb,nc]){assert.ok(Math.abs(Math.hypot(...n)-1)<1e-8);assert.ok(dot(f,n)/aire>1e-8,p.nom+' : normale tournée vers l’extérieur');}
      for(const q of [a,b,c]){assert.ok(q[1]===0||q[1]===.002);assert.ok(Math.hypot(q[0],q[2])<=1.35);minY=Math.min(minY,q[1]);maxY=Math.max(maxY,q[1]);}
      if(a[1]===.002&&b[1]===.002&&c[1]===.002){assert.ok(f[1]>0);haut+=aire/2;}
      volume+=dot(a,cross(b,c))/6;
      for(const [x,y] of [[a,b],[b,c],[c,a]]){const k=JSON.stringify(x),l=JSON.stringify(y),cle=k<l?k+'|'+l:l+'|'+k,entree=aretes.get(cle)||[0,0];entree[0]++;entree[1]+=k<l?1:-1;aretes.set(cle,entree);}
    }
    assert.ok(volume>0,p.nom+' : volume positif');
    for(const [n,s] of aretes.values()){assert.equal(n,2,p.nom+' : fermeture');assert.equal(s,0,p.nom+' : orientation');}
  }
  assert.equal(minY,0);assert.equal(maxY,.002);assert.ok(haut>.30&&haut<2.6);
  assert.ok(noms.has('poste-reparations-route-joint')&&noms.has('poste-reparations-route-enrobe'));
  assert.equal(pieces.find(p=>p.nom.endsWith('-joint')).mat,16);
  assert.ok(nb<=(niveau===1?200:1600));assert.equal(nb,niveau===1?(variante===3?144:120):1584);
  return nb;
}
test('module autonome, placement et taille',()=>{
  const {poste,creer}=charger();assert.equal(typeof poste.creer,'function');assert.equal(poste.placement.souplesse,0);assert.equal(poste.placement.raccord,0);assert.equal(poste.placement.rayon,1.35);assert.ok(poste.placement.pas>0&&poste.placement.recul[0]<poste.placement.recul[1]&&poste.placement.recul[1]<0);
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');assert.doesNotMatch(code,/\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require|Date)\b|\bMath\s*\.\s*random/);assert.equal(empreinte(creer()),empreinte(creer({})));
});
for(const niveau of [0,1])test('cinq formes : géométrie, normales, volumes, cotes et budget LOD '+niveau,()=>{
  const {creer}=charger();for(const graine of graines)for(let variante=0;variante<5;variante++)verifier(creer({graine,niveau,variante}),niveau,variante);
});
test('graines, formes, saisons, vent et isolation du registre',()=>{
  const a=charger(),b=charger();for(const niveau of [0,1])for(let variante=0;variante<5;variante++){
    const o=Object.freeze({graine:'réparation',niveau,variante}),h=empreinte(a.creer(o));a.creer({graine:17,niveau:1-niveau});assert.equal(empreinte(a.creer(o)),h);assert.equal(empreinte(b.creer(o)),h);
    for(const saison of ['printemps','ete','automne','hiver'])assert.equal(empreinte(a.creer({...o,saison,vent:1})),h);
    assert.equal(new Set(graines.map(graine=>empreinte(a.creer({...o,graine})))).size,graines.length);
  }
  for(const niveau of [0,1])assert.equal(new Set([0,1,2,3,4].map(variante=>empreinte(a.creer({graine:99,niveau,variante})))).size,5);
});
test('entrées hors domaine et tableaux indépendants',()=>{
  const {creer}=charger(),def=empreinte(creer());for(const o of [null,false,0,'route',{}])assert.equal(empreinte(creer(o)),def);for(const graine of [null,NaN,Infinity,-Infinity,{},[]])assert.equal(empreinte(creer({graine})),def);for(const niveau of [null,0,2,'1',NaN])assert.equal(empreinte(creer({niveau})),def);for(const variante of [null,-1,5,NaN,'2'])assert.equal(empreinte(creer({variante})),def);
  const x=creer(),y=creer();x[0].tri[0][0][0]=42;x[0].couleur[0]=42;assert.equal(empreinte(y),def);assert.equal(empreinte(creer()),def);
});
