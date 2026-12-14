import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source=readFileSync(new URL('../src/poste/molinie.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/molinie.js'});
const graines=[0,1,61,20261214,-17,0x7fffffff,0xffffffff,'molinie','lande',''];
const saisons=['printemps','ete','automne','hiver'];
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
function charger(){
  const interdit=nom=>()=>{throw new Error('Dépendance interdite : '+nom);};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit('Math.random')});
  const temoin=Object.freeze({intact:true});
  const ctx=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit('Date'),fetch:interdit('fetch'),require:interdit('require'),Image:interdit('Image'),XMLHttpRequest:interdit('XMLHttpRequest'),WebSocket:interdit('WebSocket')},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});
  assert.equal(ctx.BITUME.temoin,temoin);assert.equal(ctx.BITUME.poste.temoin,temoin);
  const poste=ctx.BITUME.poste.molinie;
  return {ctx,poste,creer:o=>{ctx.options=o;try{return vm.runInContext('BITUME.poste.molinie.creer(options)',ctx,{timeout:2000});}finally{delete ctx.options;}}};
}
function verifierVolume(piece){
  const aretes=new Map(),parents=piece.tri.map((_,i)=>i),ids=new Map();
  function root(i){while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;}
  function id(p){const k=JSON.stringify(p);if(!ids.has(k))ids.set(k,ids.size);return ids.get(k);}
  piece.tri.forEach((t,i)=>{
    const v=t.slice(0,3).map(id);
    for(let j=0;j<3;j++){
      const a=v[j],b=v[(j+1)%3],cle=Math.min(a,b)+','+Math.max(a,b);
      if(!aretes.has(cle))aretes.set(cle,[]);
      const l=aretes.get(cle);if(l.length)parents[root(i)]=root(l[0].i);l.push({i,s:a<b?1:-1});
    }
  });
  for(const l of aretes.values()){assert.equal(l.length,2,'volume fermé');assert.equal(l[0].s+l[1].s,0,'arête orientée');}
  const volumes=new Map();
  piece.tri.forEach((t,i)=>{const k=root(i);if(!volumes.has(k))volumes.set(k,{o:t[0],v:0});const q=volumes.get(k),[a,b,c]=t.slice(0,3).map(p=>sub(p,q.o));q.v+=dot(a,cross(b,c))/6;});
  for(const {v} of volumes.values())assert.ok(v>0,'volume orienté vers extérieur');
}
function verifier(pieces,niveau,saison,placement){
  assert.ok(pieces.length>0&&pieces.length<=14);
  let total=0,minY=Infinity,maxY=-Infinity,rmax=0,lisses=0;const noms=new Set();
  for(const p of pieces){
    assert.match(p.nom,/^poste-molinie-.+$/);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,'molinie');assert.ok([27,18.125].includes(p.mat));
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    assert.ok(p.tri.length>0);total+=p.tri.length;
    for(const t of p.tri){
      assert.equal(t.length,6);for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite),'ni NaN ni infini');}
      const [a,b,c,na,nb,nc]=t,face=cross(sub(b,a),sub(c,a)),aire=Math.hypot(...face);
      assert.ok(aire>1e-12,'triangle non dégénéré');
      for(const n of [na,nb,nc]){assert.ok(Math.abs(Math.hypot(...n)-1)<1e-6,'normale unitaire');assert.ok(dot(face,n)/aire>0,'normale extérieure');}
      if(na.some((v,i)=>Math.abs(v-nb[i])>1e-5||Math.abs(v-nc[i])>1e-5))lisses++;
      for(const v of [a,b,c]){minY=Math.min(minY,v[1]);maxY=Math.max(maxY,v[1]);rmax=Math.max(rmax,Math.hypot(v[0],v[2]));}
    }
    verifierVolume(p);
  }
  assert.ok(lisses>0);assert.ok(total<=(niveau===0?2600:250),'budget '+total);
  assert.ok(Math.abs(minY)<1e-8,'sol y=0');assert.ok(rmax<=placement.rayon,'rayon déclaré');
  assert.ok(maxY<=1.43&&maxY>=(saison==='printemps'?.95:saison==='hiver'?1.25:1.35),'hauteur '+maxY);
  return total;
}
test('molinie : registre autonome, contrat placement et valeurs par défaut',()=>{
  const {ctx,poste,creer}=charger();assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),['molinie','temoin']);
  const p=poste.placement;assert.equal(p.recul.length,2);assert.ok(p.recul[0]>=0&&p.recul[1]>=p.recul[0]);assert.ok(p.pas>0&&p.rayon>0&&p.souplesse>=0&&p.souplesse<=1);assert.equal(p.raccord,0);
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);const defaut=hash(creer());
  for(const o of [null,{},false,0,{graine:NaN,niveau:NaN,saison:'inconnue',vent:Infinity},{graine:Infinity,vent:NaN},{saison:null}])assert.equal(hash(creer(o)),defaut);
  assert.doesNotMatch(source,/\bMath\.random\s*\(|\bDate\s*\(|\b(?:document|window|fetch|require|Image|XMLHttpRequest)\b/);
});
for(const niveau of [0,1])test('molinie : cotes, normales, volumes, budgets LOD '+niveau,()=>{
  const {poste,creer}=charger();for(const saison of saisons)for(const graine of graines)for(const vent of [-1,0,1])verifier(creer({graine,niveau,saison,vent}),niveau,saison,poste.placement);
});
test('molinie : saisons, or automnal et vent déterministe',()=>{
  const {creer}=charger();for(const niveau of [0,1]){
    const variantes=saisons.map(saison=>creer({graine:61,niveau,saison}));
    assert.equal(new Set(variantes.map(hash)).size,4);
    const feuille=p=>p.find(x=>x.nom==='poste-molinie-lames-or').couleur;
    assert.ok(feuille(variantes[0])[1]>feuille(variantes[0])[0]);assert.ok(feuille(variantes[2])[0]>feuille(variantes[2])[1]&&feuille(variantes[2])[1]>3*feuille(variantes[2])[2]);
    assert.ok(!variantes[0].some(p=>p.nom.endsWith('epillets')));
    assert.notEqual(hash(creer({niveau,vent:1})),hash(creer({niveau,vent:-1})));
  }
});
test('molinie : reproductibilité, variation et aucune mutation partagée',()=>{
  const a=charger(),b=charger();for(const niveau of [0,1]){
    const empreintes=new Set();for(const graine of graines){const o=Object.freeze({graine,niveau,saison:'automne',vent:.3});const p=a.creer(o),h=hash(p);empreintes.add(h);a.creer({graine:123,niveau:1-niveau});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);p[0].couleur[0]=123;p[0].tri[0][0][0]=123;assert.equal(hash(a.creer(o)),h);}
    assert.equal(empreintes.size,graines.length);
  }
});
