import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='helicoptere-fin-b';
const source=readFileSync(new URL('../src/poste/helicoptere-fin-b.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/helicoptere-fin-b.js'});
const graines=[0,1,428,20261214,-17,0xffffffff,'helico',''];
const saisons=['printemps','ete','automne','hiver'];
const matieres=new Set([1.125,1.25,7,7.125,7.25,7.375,16,17,18.125,23,26,27,28,29.125]);
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const total=p=>p.reduce((s,q)=>s+q.tri.length,0);
function charger(){
  const interdit=n=>()=>{throw new Error('Dépendance interdite : '+n);};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit('Math.random')});
  const temoin=Object.freeze({intact:true});
  const contexte=vm.createContext({Math:Object.freeze(math),BITUME:{poste:{temoin},temoin},Date:interdit('Date'),fetch:interdit('fetch'),XMLHttpRequest:interdit('XHR'),WebSocket:interdit('WebSocket'),Image:interdit('Image'),require:interdit('require'),setTimeout:interdit('setTimeout')},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(contexte,{timeout:1000});
  assert.equal(contexte.BITUME.temoin,temoin);assert.equal(contexte.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(),[nom,'temoin']);
  const poste=contexte.BITUME.poste[nom];
  return {poste,creer(options){contexte.options=options;try{return vm.runInContext('BITUME.poste["helicoptere-fin-b"].creer(options)',contexte,{timeout:3000});}finally{delete contexte.options;}}};
}
// Vérification topologique par arêtes et volumes signés, même aux plis de normales.
function verifierVolumes(piece){
  const sommets=new Map(),aretes=new Map(),parents=piece.tri.map((_,i)=>i);
  const racine=i=>{while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;};
  const sommet=p=>{const cle=JSON.stringify(p);if(!sommets.has(cle))sommets.set(cle,sommets.size);return sommets.get(cle);};
  piece.tri.forEach((tri,i)=>{const ids=tri.slice(0,3).map(sommet);for(let j=0;j<3;j++){
    const a=ids[j],b=ids[(j+1)%3],cle=Math.min(a,b)+','+Math.max(a,b),sens=a<b?1:-1;
    if(!aretes.has(cle))aretes.set(cle,[]);const v=aretes.get(cle);if(v.length)parents[racine(i)]=racine(v[0].i);v.push({i,sens});
  }});
  for(const [cle,v] of aretes){assert.equal(v.length,2,piece.nom+' : arête fermée '+cle);assert.equal(v[0].sens+v[1].sens,0,piece.nom+' : arête orientée '+cle);}
  const volumes=new Map();piece.tri.forEach((tri,i)=>{const r=racine(i);if(!volumes.has(r))volumes.set(r,{origine:tri[0],v:0});const q=volumes.get(r);const [a,b,c]=tri.slice(0,3).map(p=>sub(p,q.origine));q.v+=dot(a,cross(b,c))/6;});
  for(const q of volumes.values())assert.ok(q.v>0,piece.nom+' : volume orienté vers extérieur');
}
function verifier(pieces,niveau,placement){
  assert.ok(Array.isArray(pieces)&&pieces.length>0&&pieces.length<=14);
  const noms=new Set(),min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];let lisses=0;
  for(const p of pieces){assert.match(p.nom,/^poste-helicoptere-fin-b-.+$/);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.ok(matieres.has(p.mat));assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    assert.ok([nom,nom+'-rotor',nom+'-anticouple'].includes(p.groupe));assert.ok(p.tri.length>0);
    for(const t of p.tri){assert.equal(t.length,6);for(let i=0;i<6;i++){
      assert.equal(t[i].length,3);assert.ok(t[i].every(Number.isFinite),p.nom+' : vecteur fini');
      if(i<3){for(let j=0;j<3;j++){min[j]=Math.min(min[j],t[i][j]);max[j]=Math.max(max[j],t[i][j]);}
        assert.ok(Math.hypot(t[i][0],t[i][2])<=placement.rayon+1e-8,'rayon de placement');}
      else assert.ok(Math.abs(Math.hypot(...t[i])-1)<1e-6,p.nom+' : normale unitaire');
    }
      const [a,b,c,na,nb,nc]=t,f=cross(sub(b,a),sub(c,a)),aire=Math.hypot(...f);
      assert.ok(aire>1e-12,p.nom+' : triangle dégénéré');for(const n of [na,nb,nc])assert.ok(dot(f,n)/aire>1e-8,p.nom+' : normale extérieure');
      if(na.some((x,i)=>Math.abs(x-nb[i])>1e-5))lisses++;
    }
    verifierVolumes(p);
  }
  assert.ok(lisses>0);assert.ok(total(pieces)<=(niveau?1100:7000),'budget '+total(pieces));
  assert.ok(Math.abs(max[0]-min[0]-9)<.025,'longueur 9 m');assert.ok(Math.abs(min[1])<1e-8,'patins au sol');
  assert.ok(max[1]>2.6&&max[1]<3.2);assert.ok(max[2]-min[2]>6.8&&max[2]-min[2]<8.5);
  for(const suffixe of ['bulle-vitree','laque-rouge','laque-ivoire','treillis','patins','rotor-principal','rotor-anticouple'])assert.ok(noms.has('poste-'+nom+'-'+suffixe),suffixe);
  const fixe=pieces.filter(p=>p.groupe===nom),rotor=pieces.filter(p=>p.groupe===nom+'-rotor'),queue=pieces.filter(p=>p.groupe===nom+'-anticouple');
  assert.ok(fixe.length>0&&rotor.length===2&&queue.length===2);
}
test('module autonome, taille et placement',()=>{const {poste,creer}=charger();assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');assert.doesNotMatch(code,/\bMath\s*\.\s*random|\b(?:Date|document|window|fetch|XMLHttpRequest|WebSocket|Image|require|importScripts)\b/);
  assert.doesNotMatch(code,/\bimport\s*(?:\(|['"{*])|\bexport\s/);
  const p=poste.placement;assert.ok(p.recul[0]>=p.rayon&&p.recul[1]>=p.recul[0]);assert.ok(p.pas>2*p.rayon);assert.equal(p.raccord,0);assert.equal(p.souplesse,0);
  assert.equal(hash(creer()),hash(creer({})));});
for(const niveau of [0,1])test('géométrie, cotes, normales, volumes, budget LOD '+niveau,()=>{const {poste,creer}=charger();for(const graine of graines)verifier(creer({graine,niveau}),niveau,poste.placement);});
test('déterminisme, saisons sans effet, variantes et LOD',()=>{const a=charger(),b=charger();for(const niveau of [0,1]){const variantes=[];for(const graine of graines){const o=Object.freeze({graine,niveau}),h=hash(a.creer(o));variantes.push(h);a.creer({graine:'intercalé',niveau:1-niveau});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);for(const saison of saisons)assert.equal(hash(a.creer({...o,saison,vent:.9})),h);assert.deepEqual(o,{graine,niveau});}assert.equal(new Set(variantes).size,graines.length);}
  assert.ok(total(a.creer({niveau:1}))<total(a.creer({niveau:0})));});
test('options invalides et absence de tableaux partagés',()=>{const {creer}=charger();const h=hash(creer());for(const graine of [undefined,null,NaN,Infinity,-Infinity,{},[]])assert.equal(hash(creer({graine})),h);
  for(const options of [null,false,0,'helico',{}])assert.equal(hash(creer(options)),h);
  for(const niveau of [undefined,null,-1,2,'1',NaN])assert.equal(hash(creer({niveau})),h);
  for(const niveau of [0,1]){const a=creer({niveau}),b=creer({niveau}),h=hash(b);a[0].couleur[0]=123;a[0].tri[0][0][0]=123;a[0].tri[0][3][0]=123;assert.equal(hash(b),h);assert.equal(hash(creer({niveau})),h);}});
