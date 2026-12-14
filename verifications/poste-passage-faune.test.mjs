import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source=readFileSync(new URL('../src/poste/passage-faune.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/passage-faune.js'});
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const graines=[0,1,106,20261214,-17,0xffffffff,'foret',''];
const saisons=['printemps','ete','automne','hiver'];
function charger(){
  const interdit=nom=>()=>{throw Error('Interdit : '+nom);};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit('random')});
  const temoin=Object.freeze({intact:true});
  const contexte=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit('Date'),fetch:interdit('fetch'),XMLHttpRequest:interdit('XHR'),Image:interdit('Image'),require:interdit('require'),performance:{now:interdit('now')}},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(contexte,{timeout:1000});
  assert.equal(contexte.BITUME.temoin,temoin);assert.equal(contexte.BITUME.poste.temoin,temoin);
  return {contexte,poste:contexte.BITUME.poste['passage-faune'],creer(o){contexte.options=o;try{return vm.runInContext("BITUME.poste['passage-faune'].creer(options)",contexte,{timeout:2000});}finally{delete contexte.options;}}};
}
// Vérifie chaque arête orientée et le volume signé de chaque composante fermée.
function volumes(piece){
  const ar=new Map(),parent=piece.tri.map((_,i)=>i),ids=new Map();
  function root(i){while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i];}return i;}
  const id=p=>{const k=JSON.stringify(p);if(!ids.has(k))ids.set(k,ids.size);return ids.get(k);};
  piece.tri.forEach((t,i)=>{const a=t.slice(0,3).map(id);for(let k=0;k<3;k++){
    const u=a[k],v=a[(k+1)%3],key=Math.min(u,v)+':'+Math.max(u,v);
    if(!ar.has(key))ar.set(key,[]);const e=ar.get(key);if(e.length)parent[root(i)]=root(e[0][0]);e.push([i,u<v?1:-1]);
  }});
  for(const e of ar.values()){assert.equal(e.length,2,piece.nom+' : arête non fermée');assert.equal(e[0][1]+e[1][1],0,piece.nom+' : orientation');}
  const comp=new Map();piece.tri.forEach((t,i)=>{const k=root(i);if(!comp.has(k))comp.set(k,{o:t[0],v:0});const q=comp.get(k);const [a,b,c]=t.slice(0,3).map(p=>sub(p,q.o));q.v+=dot(a,cross(b,c))/6;});
  for(const q of comp.values())assert.ok(q.v>0,piece.nom+' : volume extérieur');
}
function verifier(pieces,niveau){
  assert.ok(pieces.length>0&&pieces.length<=14);const noms=new Set(),mats=new Set([26,23,7,1.125,27]);
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];let total=0,lisses=0;
  for(const p of pieces){
    assert.match(p.nom,/^poste-passage-faune-.+$/);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,'passage-faune');assert.ok(mats.has(p.mat));assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));assert.ok(p.tri.length);total+=p.tri.length;
    for(const t of p.tri){
      assert.equal(t.length,6);for(let i=0;i<6;i++){
        assert.equal(t[i].length,3);assert.ok(t[i].every(Number.isFinite));if(i<3){const q=t[i];for(let j=0;j<3;j++){min[j]=Math.min(min[j],q[j]);max[j]=Math.max(max[j],q[j]);}
          if(Math.abs(q[2])<6.9)assert.ok(q[1]>=4.55,'gabarit libre sous la travée');assert.ok(Math.hypot(q[0],q[2])<=9.55);
        }else assert.ok(Math.abs(Math.hypot(...t[i])-1)<1e-8);
      }
      const [a,b,c,na,nb,nc]=t,f=cross(sub(b,a),sub(c,a)),aire=Math.hypot(...f);
      assert.ok(aire>1e-12);for(const n of [na,nb,nc])assert.ok(dot(f,n)/aire>1e-8);
      if(na.some((v,i)=>Math.abs(v-nb[i])>1e-5||Math.abs(v-nc[i])>1e-5))lisses++;
    }
    volumes(p);
  }
  assert.equal(total,niveau===1?900:7000);assert.ok(niveau===1||lisses>0);
  assert.equal(min[1],0);assert.ok(Math.abs(max[1]-6.62)<1e-8);assert.ok(Math.abs(min[2]+9.33)<1e-8&&Math.abs(max[2]-9.33)<1e-8);assert.ok(max[0]-min[0]>3.2&&max[0]-min[0]<3.4);
  const pieds=pieces.find(p=>p.nom.endsWith('-beton')).tri.flatMap(t=>t.slice(0,3));
  for(const z of [-9,9])for(const x of [-1.22,1.22]){
    const pts=pieds.filter(p=>Math.abs(p[0]-x)<.35&&Math.abs(p[2]-z)<.35);assert.ok(pts.length);
    for(const [axe,centre] of [[0,x],[2,z]])assert.ok(Math.abs((Math.min(...pts.map(p=>p[axe]))+Math.max(...pts.map(p=>p[axe])))/2-centre)<1e-8);
  }
  assert.ok(pieds.every(p=>Math.abs(p[2])>=8.67-1e-8));
  // Quatre appuis et les deux extrémités de la travée centrale sont conservés.
  const oss=pieces.find(p=>p.nom.endsWith('-ossature')).tri.flatMap(t=>t.slice(0,3));
  for(const z of [-7,7])assert.ok(oss.some(p=>Math.abs(Math.abs(p[2]-z)-.085)<1e-8&&p[1]>6.5));
  return total;
}
test('module autonome, placement et taille',()=>{
  const {contexte,poste,creer}=charger();assert.deepEqual(Object.keys(contexte.BITUME).sort(),['poste','temoin']);assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(),['passage-faune','temoin']);
  assert.equal(typeof poste.creer,'function');assert.equal(poste.placement.raccord,0);assert.equal(poste.placement.rayon,9.55);assert.equal(poste.placement.souplesse,0);assert.ok(poste.placement.pas>2*poste.placement.rayon);
  assert.ok(Buffer.byteLength(source)<=14000);const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');assert.doesNotMatch(code,/\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require|Date)\b|Math\s*\.\s*random|\bimport\s*\(/);
  assert.equal(hash(creer()),hash(creer({})));});
for(const niveau of [0,1])test('géométrie, cotes, normales, volumes, budget LOD '+niveau,()=>{const {creer}=charger();for(const graine of graines)verifier(creer({graine,niveau}),niveau);});
test('saisons : mousse seule, défaut automne',()=>{const {creer}=charger();for(const niveau of [0,1]){
  const a=saisons.map(saison=>creer({graine:106,niveau,saison}));const sansMousse=p=>p.filter(q=>q.mat!==27);assert.equal(new Set(a.map(p=>hash(sansMousse(p)))).size,1);assert.equal(new Set(a.map(p=>hash(p.find(q=>q.mat===27).couleur))).size,4);assert.equal(hash(a[2]),hash(creer({graine:106,niveau})));for(const p of a)verifier(p,niveau);
}});
test('déterminisme, variantes et entrées hors domaine',()=>{const a=charger(),b=charger();for(const niveau of [0,1]){
  const def=hash(a.creer({niveau}));for(const graine of [null,undefined,NaN,Infinity,-Infinity,{},[]])assert.equal(hash(a.creer({niveau,graine})),def);
  const variantes=graines.map(graine=>{const o=Object.freeze({graine,niveau});const h=hash(a.creer(o));a.creer({graine:99,niveau:1-niveau});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);return h;});assert.equal(new Set(variantes).size,graines.length);
}for(const niveau of [null,undefined,NaN,Infinity,-1,2,'1'])assert.equal(hash(a.creer({niveau})),hash(a.creer()));});
test('créations indépendantes et non mutables entre appels',()=>{const {creer}=charger();for(const niveau of [0,1]){const a=creer({niveau}),b=creer({niveau}),h=hash(b);a[0].couleur[0]=42;a[0].tri[0][0][0]=42;a[0].tri[0][3][0]=42;assert.equal(hash(b),h);assert.equal(hash(creer({niveau})),h);}});
