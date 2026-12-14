import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='feuilles-route-a';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/'+nom+'.js'});
const graines=[0,1,46,20261214,-17,0x7fffffff,0xffffffff,'route','érable','',...Array.from({length:48},(_,i)=>i+100)];
const saisons=['printemps','ete','automne','hiver'];
const empreinte=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
function charger(){
  const interdit=n=>()=>{throw Error('Dépendance interdite : '+n);};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit('Math.random')});
  const temoin=Object.freeze({intact:true});
  const c=vm.createContext({Math:Object.freeze(math),BITUME:{poste:{temoin},temoin},Date:interdit('Date'),fetch:interdit('fetch'),XMLHttpRequest:interdit('XMLHttpRequest'),WebSocket:interdit('WebSocket'),Image:interdit('Image'),require:interdit('require'),performance:Object.freeze({now:interdit('performance.now')}),crypto:Object.freeze({getRandomValues:interdit('crypto.getRandomValues')})},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(c,{timeout:1000});
  assert.equal(c.BITUME.temoin,temoin);assert.equal(c.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(c.BITUME.poste).sort(),[nom,'temoin'].sort());
  const poste=c.BITUME.poste[nom];
  return {poste,creer(o){c.options=o;try{return vm.runInContext('BITUME.poste["'+nom+'"].creer(options)',c,{timeout:2000});}finally{delete c.options;}}};
}
// Vérifie chaque membrane fermée ou volume mince, arêtes orientées et volume positif.
function volume(tri){
  const ids=new Map(),edges=new Map(),points=[];
  function id(p){const k=JSON.stringify(p);if(!ids.has(k)){ids.set(k,points.length);points.push(p);}return ids.get(k);}
  let v=0;const o=tri[0][0];
  for(const t of tri){const a=t.slice(0,3).map(id);for(let i=0;i<3;i++){
    const u=a[i],w=a[(i+1)%3],k=Math.min(u,w)+','+Math.max(u,w),e=edges.get(k)||[0,0];e[0]++;e[1]+=u<w?1:-1;edges.set(k,e);
  }const [x,y,z]=t.slice(0,3).map(p=>sub(p,o));v+=dot(x,cross(y,z))/6;}
  for(const e of edges.values())assert.deepEqual(e,[2,0],'arête fermée orientée');
  assert.ok(v>1e-14,'volume extérieur positif');return points;
}
function verifier(pieces,niveau){
  assert.ok(pieces.length>0&&pieces.length<=14);
  const noms=new Set(),feuilles=[],tiges=[],veines=[];let total=0,lisses=0,haut=0;
  for(const p of pieces){
    assert.match(p.nom,/^poste-feuilles-route-a-(?:limbes-[0-5]|petioles|nervures-[0-5])$/);
    assert.equal(p.groupe,nom);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.mat,p.nom.endsWith('petioles')?26:27);
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    const limbe=p.nom.includes('limbes'),tige=p.nom.endsWith('petioles'),n=limbe?(niveau?10:52):tige?8:4;
    assert.ok(p.tri.length&&p.tri.length%n===0);total+=p.tri.length;
    for(const t of p.tri){
      assert.equal(t.length,6);for(const q of t){assert.equal(q.length,3);assert.ok(q.every(Number.isFinite));}
      const f=cross(sub(t[1],t[0]),sub(t[2],t[0])),aire=Math.hypot(...f);
      assert.ok(aire>1e-12,'triangle non dégénéré');
      for(const q of t.slice(3)){assert.ok(Math.abs(Math.hypot(...q)-1)<1e-6);assert.ok(dot(f,q)/aire>1e-8,'normale extérieure');}
      if(limbe&&Math.hypot(...sub(t[3],t[4]))>1e-5)lisses++;
      for(const q of t.slice(0,3)){assert.ok(q[1]>=0&&q[1]<.04,'aucun passage sous la route');haut=Math.max(haut,q[1]);assert.ok(Math.hypot(q[0],q[2])<=1.75,'rayon de placement');}
    }
    for(let i=0;i<p.tri.length;i+=n){const points=volume(p.tri.slice(i,i+n));(limbe?feuilles:tige?tiges:veines).push(points);}
  }
  assert.equal(total,niveau?140:896);assert.ok(total<=(niveau?150:900));assert.ok(lisses>0);assert.ok(haut>.007);
  assert.equal(feuilles.length,14);assert.equal(tiges.length,niveau?0:14);assert.equal(veines.length,niveau?0:14);
  const diametre=p=>Math.max(...p.flatMap(a=>p.map(b=>Math.hypot(...sub(a,b)))));
  const centres=feuilles.map(p=>p.reduce((a,b)=>a.map((v,i)=>v+b[i]/p.length),[0,0,0]));
  for(const [i,p] of feuilles.entries()){
    assert.ok(diametre(p)>=.08-1e-8&&diametre(p)<=.14,'limbe de 8 à 14 cm : '+diametre(p));
    assert.ok(Math.max(...p.map(v=>v[1]))-Math.min(...p.map(v=>v[1]))>.0015,'limbe recourbé');
    assert.ok(Math.min(...p.map(v=>v[1]))<.008,'contact proche de la chaussée');
    for(let j=0;j<i;j++)assert.ok(Math.hypot(centres[i][0]-centres[j][0],centres[i][2]-centres[j][2])>.12,'feuilles isolées');
    if(!niveau){const distance=t=>Math.min(...t.map(v=>Math.hypot(...sub(v,centres[i]))));const t=tiges.reduce((a,b)=>distance(a)<distance(b)?a:b);assert.ok(diametre([...p,...t])<=.14+1e-8,'cote avec pétiole');}
  }
  return total;
}
test('registre autonome, taille et placement sur la chaussée',()=>{
  const {poste,creer}=charger();assert.equal(typeof poste.creer,'function');assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  const p=poste.placement;assert.equal(p.recul.length,2);assert.ok(p.recul[0]<=p.recul[1]&&p.recul[1]<0);assert.ok(p.pas>2*p.rayon);assert.equal(p.souplesse,0);assert.equal(p.raccord,0);
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');assert.doesNotMatch(code,/\b(?:Date|document|window|fetch|XMLHttpRequest|WebSocket|Image|require|importScripts)\b|\bMath\s*\.\s*random|\b(?:import|export)\s/);
  verifier(creer(),0);
});
for(const niveau of [0,1])test('géométrie, normales, cotes, 14 feuilles et budget LOD '+niveau,()=>{
  const {creer}=charger();for(const graine of graines)verifier(creer({graine,niveau}),niveau);
});
test('les quatre saisons changent les teintes, sans déplacer les feuilles',()=>{
  const {creer}=charger();for(const niveau of [0,1]){
    const p=saisons.map(saison=>creer({graine:46,niveau,saison}));
    assert.equal(new Set(p.map(v=>empreinte(v.map(x=>x.couleur)))).size,4);
    assert.equal(new Set(p.map(v=>empreinte(v.map(x=>x.tri)))).size,1);
    for(const v of p)verifier(v,niveau);
    assert.equal(empreinte(p[2]),empreinte(creer({graine:46,niveau})));
  }
});
test('déterminisme, valeurs par défaut et variations de graines',()=>{
  const a=charger(),b=charger();for(const niveau of [0,1]){
    const h=[];for(const graine of graines.slice(0,10)){const o=Object.freeze({graine,niveau,saison:'automne'}),p=empreinte(a.creer(o));a.creer({graine:123,niveau:1-niveau});assert.equal(empreinte(a.creer(o)),p);assert.equal(empreinte(b.creer(o)),p);h.push(p);}assert.equal(new Set(h).size,h.length);
  }
  const d=empreinte(a.creer());for(const o of [undefined,null,false,0,'route',{}, {graine:NaN},{graine:Infinity},{niveau:'1'},{saison:'inconnue'},{saison:'toString'}])assert.equal(empreinte(a.creer(o)),d);
});
test('créations indépendantes, mêmes ancrages LOD et aucun effet du vent au sol',()=>{
  const {creer}=charger(),o={graine:46},a=creer(o),b=creer(o),h=empreinte(b);
  a[0].couleur[0]=123;a[0].tri[0][0][0]=123;a[0].tri[0][3][0]=123;assert.equal(empreinte(b),h);assert.equal(empreinte(creer({...o,vent:1})),h);
  const proche=creer(o),loin=creer({...o,niveau:1});
  for(const p of loin){const q=proche.find(x=>x.nom===p.nom),s=new Set(q.tri.flatMap(t=>t.slice(0,3).map(v=>JSON.stringify(v))));for(const t of p.tri)for(const v of t.slice(0,3))assert.ok(s.has(JSON.stringify(v)),'LOD reprend les sommets de la feuille');}
});
