import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='petit-cadran-e';
const source=readFileSync(new URL('../src/poste/petit-cadran-e.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/petit-cadran-e.js'});
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const graines=[0,1,46,-17,0xffffffff,20261214,'cadran',''];
const saisons=['printemps','ete','automne','hiver'];
function charger(){
  const interdit=n=>()=>{throw Error('Dépendance interdite : '+n);};
  const math=Object.create(Math); Object.defineProperty(math,'random',{value:interdit('random')});
  const temoin=Object.freeze({intact:true});
  const contexte=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit('Date'),fetch:interdit('fetch'),require:interdit('require'),Image:interdit('Image'),performance:{now:interdit('performance.now')}},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(contexte,{timeout:1000});
  assert.equal(contexte.BITUME.temoin,temoin);
  assert.equal(contexte.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(),[nom,'temoin']);
  return contexte.BITUME.poste[nom];
}
function verifierSurface(p,plan){
  const aretes=new Map(); let volume=0;
  for(const t of p.tri){
    const [a,b,c,na,nb,nc]=t;
    assert.equal(t.length,6);
    for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
    const face=cross(sub(b,a),sub(c,a)),aire=Math.hypot(...face);
    assert.ok(aire>1e-12,p.nom+' : triangle dégénéré');
    for(const n of [na,nb,nc]){
      assert.ok(Math.abs(Math.hypot(...n)-1)<1e-8,p.nom+' : normale unitaire');
      assert.ok(dot(face,n)/aire>1e-8,p.nom+' : normale extérieure');
    }
    if(plan) assert.ok(face[0]<0&&Math.abs(face[1])+Math.abs(face[2])<1e-12,p.nom+' : marque vers le pilote');
    volume+=dot(a,cross(b,c))/6;
    for(let i=0;i<3;i++){
      const a=JSON.stringify(t[i]),b=JSON.stringify(t[(i+1)%3]),cle=a<b?a+'|'+b:b+'|'+a;
      const e=aretes.get(cle)||[0,0];e[0]++;e[1]+=a<b?1:-1;aretes.set(cle,e);
    }
  }
  if(!plan){
    for(const [n,s] of aretes.values()){assert.equal(n,2,p.nom+' : arête fermée');assert.equal(s,0,p.nom+' : arête orientée');}
    assert.ok(volume>0,p.nom+' : volume extérieur');
  } else {
    for(const [n,s] of aretes.values())assert.ok(n===1&&Math.abs(s)===1||n===2&&s===0);
  }
}
function verifier(pieces,niveau){
  assert.equal(pieces.length,6);
  const noms=new Set(),min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
  const matieres=new Set([1.125,1.25,7,17,18.125]);
  let total=0,marques=0,lisses=0;
  for(const p of pieces){
    assert.match(p.nom,/^poste-petit-cadran-e-/);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,nom);assert.ok(matieres.has(p.mat));
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    assert.ok(p.tri.length>0);total+=p.tri.length;
    const marque=p.nom.includes('graduations');
    verifierSurface(p,niveau===1&&marque);
    if(marque) marques+=p.tri.length/(niveau===1?2:12);
    for(const t of p.tri){
      for(const v of t.slice(0,3))for(let i=0;i<3;i++){min[i]=Math.min(min[i],v[i]);max[i]=Math.max(max[i],v[i]);}
      if(t[3].some((v,i)=>Math.abs(v-t[4][i])>1e-6))lisses++;
    }
  }
  assert.equal(marques,20,'20 graduations aux deux niveaux');
  assert.ok(lisses>0,'normales interpolées');
  assert.ok(total<=(niveau===1?225:1500),'demi-budget E');
  assert.equal(total,niveau===1?224:1256);
  assert.ok(Math.abs(min[1])<1e-10,'sol y=0');
  assert.ok(Math.abs(max[1]-.055)<1e-10,'diamètre vertical 55 mm');
  assert.ok(Math.abs(max[2]-min[2]-.055)<1e-10,'diamètre latéral 55 mm');
  assert.ok(Math.abs(min[0]+.0063)<1e-10&&Math.abs(max[0]-.0195)<1e-10,'profondeur 25,8 mm');
  assert.ok(noms.has('poste-petit-cadran-e-lunette-chromee')&&noms.has('poste-petit-cadran-e-aiguille-orange'));
}

test('petit cadran : registre isolé, placement et source autonome',()=>{
  const p=charger();assert.equal(typeof p.creer,'function');
  assert.deepEqual(JSON.parse(JSON.stringify(p.placement)),{recul:[0,0],pas:.055,souplesse:0,rayon:.0275,raccord:0});
  assert.ok(Buffer.byteLength(source)<=14000);
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');
  assert.doesNotMatch(code,/\b(?:Date|document|window|fetch|Image|require|XMLHttpRequest|WebSocket)\b|Math\s*\.\s*random/);
});
for(const niveau of [0,1]) test('petit cadran : cotes, normales, surfaces et budget LOD '+niveau,()=>{
  const p=charger();for(const graine of graines)verifier(p.creer({graine,niveau}),niveau);
});
test('petit cadran : saisons et vent sans effet mécanique, déterminisme entre VM',()=>{
  const a=charger(),b=charger();
  for(const niveau of [0,1]){
    const signatures=new Set();
    for(const graine of graines){
      const o=Object.freeze({graine,niveau}),h=hash(a.creer(o));signatures.add(h);
      for(const saison of saisons)assert.equal(hash(a.creer({...o,saison,vent:1})),h);
      a.creer({graine:'interruption',niveau:1-niveau});
      assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);
    }
    assert.ok(signatures.size>1,'la graine change la position de l’aiguille');
  }
});
test('petit cadran : valeurs hors domaine, butées et créations indépendantes',()=>{
  const p=charger(),defaut=hash(p.creer());
  for(const o of [undefined,null,0,false,'cadran',{}])assert.equal(hash(p.creer(o)),defaut);
  for(const graine of [undefined,null,NaN,Infinity,-Infinity,{},[]])assert.equal(hash(p.creer({graine})),defaut);
  for(const niveau of [undefined,null,0,-1,2,'1',NaN])assert.equal(hash(p.creer({niveau})),defaut);
  for(const niveau of [0,1]){
    for(const valeur of [NaN,Infinity,-Infinity])assert.equal(hash(p.creer({niveau,valeur})),hash(p.creer({niveau})));
    for(const [valeur,butée] of [[-1,0],[2,1]]){
      const a=p.creer({niveau,valeur});verifier(a,niveau);assert.equal(hash(a),hash(p.creer({niveau,valeur:butée})));
    }
    const a=p.creer({niveau}),b=p.creer({niveau}),h=hash(b);
    a[0].couleur[0]=42;a[0].tri[0][0][0]=42;a[0].tri[0][3][0]=42;
    assert.equal(hash(b),h);assert.equal(hash(p.creer({niveau})),h);
  }
});
