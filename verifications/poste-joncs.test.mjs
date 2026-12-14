import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source=readFileSync(new URL('../src/poste/joncs.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/joncs.js'});
const saisons=['printemps','ete','automne','hiver'];
const graines=[0,1,64,20261214,-17,0x7fffffff,0xffffffff,'fossé','joncs',''];
const empreinte=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const compter=p=>p.reduce((s,v)=>s+v.tri.length,0);
function charger(){
  const interdit=n=>()=>{throw Error('Dépendance interdite : '+n);};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit('Math.random')});
  const temoin=Object.freeze({intact:true});
  const c=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit('Date'),fetch:interdit('fetch'),Image:interdit('Image'),require:interdit('require'),performance:{now:interdit('performance.now')}},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(c,{timeout:1000});
  assert.equal(c.BITUME.temoin,temoin);assert.equal(c.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(c.BITUME.poste).sort(),['joncs','temoin']);
  return {placement:c.BITUME.poste.joncs.placement,creer(o){c.options=o;try{return vm.runInContext('BITUME.poste.joncs.creer(options)',c,{timeout:2000});}finally{delete c.options;}}};
}
// Vérifier les arêtes orientées et le volume de chaque composante fermée.
function volumes(piece){
  const sommets=new Map(),aretes=new Map(),parents=piece.tri.map((_,i)=>i);
  const racine=i=>{while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;};
  const sommet=p=>{const cle=JSON.stringify(p);if(!sommets.has(cle))sommets.set(cle,sommets.size);return sommets.get(cle);};
  piece.tri.forEach((tri,i)=>{
    const ids=tri.slice(0,3).map(sommet);
    for(let j=0;j<3;j++){
      const a=ids[j],b=ids[(j+1)%3],cle=Math.min(a,b)+','+Math.max(a,b),sens=a<b?1:-1;
      if(!aretes.has(cle))aretes.set(cle,[]);const voisines=aretes.get(cle);
      if(voisines.length)parents[racine(i)]=racine(voisines[0][0]);voisines.push([i,sens]);
    }
  });
  for(const a of aretes.values()){assert.equal(a.length,2,piece.nom+' : arête fermée');assert.equal(a[0][1]+a[1][1],0,piece.nom+' : orientation');}
  const comp=new Map();
  piece.tri.forEach((tri,i)=>{const id=racine(i);if(!comp.has(id))comp.set(id,{origine:tri[0],v:0});const q=comp.get(id),[a,b,c]=tri.slice(0,3).map(p=>sub(p,q.origine));q.v+=dot(a,cross(b,c))/6;});
  for(const q of comp.values())assert.ok(q.v>0,piece.nom+' : volume extérieur');
}
function verifier(pieces,niveau,saison,placement){
  assert.ok(pieces.length>0&&pieces.length<=14);const noms=new Set();let minY=Infinity,maxY=-Infinity,lisses=0;
  for(const p of pieces){
    assert.match(p.nom,/^poste-joncs-.+$/);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,'joncs');assert.equal(p.mat,27);assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));assert.ok(p.tri.length>0);
    for(const t of p.tri){
      assert.equal(t.length,6);for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      for(const v of t.slice(0,3)){minY=Math.min(minY,v[1]);maxY=Math.max(maxY,v[1]);assert.ok(Math.hypot(v[0],v[2])<=placement.rayon+1e-8);}
      const f=cross(sub(t[1],t[0]),sub(t[2],t[0])),aire=Math.hypot(...f);assert.ok(aire>1e-12);
      for(const n of t.slice(3)){assert.ok(Math.abs(Math.hypot(...n)-1)<1e-6);assert.ok(dot(f,n)/aire>1e-8,p.nom+' : normale extérieure');}
      if(t[3].some((v,i)=>Math.abs(v-t[4][i])>1e-5))lisses++;
    }
    volumes(p);
  }
  assert.equal(minY,0);assert.ok(Math.abs(maxY-.9)<1e-8);assert.ok(lisses>0);
  assert.equal(compter(pieces),niveau===1?216:((saison==='ete'||saison==='automne')?2196:2124));
  assert.ok(compter(pieces)<=(niveau===1?220:2200));
  assert.ok([...noms].some(n=>/-(sec0|paille)$/.test(n)));assert.ok([...noms].some(n=>/-vert\d$/.test(n)));
}
test('joncs : module autonome, placement et taille',()=>{
  const {placement,creer}=charger();assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  assert.equal(placement.recul.length,2);assert.ok(placement.recul[0]>=0&&placement.recul[1]>=placement.recul[0]);assert.ok(placement.pas>0&&placement.rayon>0);assert.ok(placement.souplesse>=0&&placement.souplesse<=1);assert.equal(placement.raccord,0);
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');assert.doesNotMatch(code,/\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require|Date)\b|Math\s*\.\s*random/);
  verifier(creer(),0,'automne',placement);
});
for(const niveau of [0,1])test('joncs : géométrie, saisons, vent, budget et normales niveau '+niveau,()=>{
  const {creer,placement}=charger();for(const graine of graines)for(const saison of saisons)for(const vent of [-1,0,1])verifier(creer({graine,niveau,saison,vent}),niveau,saison,placement);
});
test('joncs : déterminisme, saisons distinctes et vent borné',()=>{
  const a=charger(),b=charger();for(const niveau of [0,1]){
    for(const graine of graines){const o=Object.freeze({graine,niveau,saison:'automne',vent:.3});const h=empreinte(a.creer(o));a.creer({graine:'intercalé',niveau:1-niveau});assert.equal(empreinte(a.creer(o)),h);assert.equal(empreinte(b.creer(o)),h);}
    assert.equal(new Set(saisons.map(saison=>empreinte(a.creer({niveau,saison})))).size,4);
    assert.equal(new Set(graines.map(graine=>empreinte(a.creer({graine,niveau})))).size,graines.length);
    assert.notEqual(empreinte(a.creer({niveau,vent:-1})),empreinte(a.creer({niveau,vent:1})));
    assert.equal(empreinte(a.creer({niveau,vent:42})),empreinte(a.creer({niveau,vent:1})));
  }
  const defaut=empreinte(a.creer());for(const o of [undefined,null,{},false,{graine:NaN},{saison:'inconnue'},{niveau:'1'},{vent:NaN}])assert.equal(empreinte(a.creer(o)),defaut);
  const p=a.creer(),q=a.creer(),h=empreinte(q);p[0].couleur[0]=42;p[0].tri[0][0][0]=42;assert.equal(empreinte(q),h);assert.equal(empreinte(a.creer()),h);
});
