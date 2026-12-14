import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source=readFileSync(new URL('../src/poste/erable-or-a.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/erable-or-a.js'});
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const budgets=[14000,3000,500], saisons=['printemps','ete','automne','hiver'];
const graines=[0,1,46,-17,0xffffffff,20261214,'lisière',''];
const matieres=new Set([26,27]);
function charger(){
  const interdit=nom=>()=>{throw Error('Dépendance interdite : '+nom);};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit('random')});
  const temoin=Object.freeze({intact:true});
  const contexte=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit('Date'),fetch:interdit('fetch'),Image:interdit('Image'),require:interdit('require'),performance:{now:interdit('performance.now')}},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(contexte,{timeout:1000});
  assert.equal(contexte.BITUME.temoin,temoin);assert.equal(contexte.BITUME.poste.temoin,temoin);
  assert.equal(typeof contexte.BITUME.poste['erable-or-a'].creer,'function');
  return {contexte,placement:contexte.BITUME.poste['erable-or-a'].placement,creer(o){contexte.options=o;try{return vm.runInContext("BITUME.poste['erable-or-a'].creer(options)",contexte,{timeout:5000});}finally{delete contexte.options;}}};
}
// Vérifie chaque arête et le volume signé de chaque primitive indépendante.
function ferme(piece){
  const ids=new Map(),edges=new Map(),parent=piece.tri.map((_,i)=>i);
  const racine=i=>{while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i];}return i;};
  const id=p=>{const s=JSON.stringify(p);if(!ids.has(s))ids.set(s,ids.size);return ids.get(s);};
  piece.tri.forEach((t,i)=>{const a=t.slice(0,3).map(id);for(let j=0;j<3;j++){
    const u=a[j],v=a[(j+1)%3],k=Math.min(u,v)+','+Math.max(u,v),sens=u<v?1:-1;
    if(!edges.has(k))edges.set(k,[]);const e=edges.get(k);if(e.length)parent[racine(i)]=racine(e[0][0]);e.push([i,sens]);
  }});
  for(const e of edges.values()){assert.equal(e.length,2,piece.nom+' : arête fermée');assert.equal(e[0][1]+e[1][1],0,piece.nom+' : arête orientée');}
  const volumes=new Map();piece.tri.forEach((t,i)=>{const k=racine(i);if(!volumes.has(k))volumes.set(k,{origin:t[0],v:0});const q=volumes.get(k),[a,b,c]=t.slice(0,3).map(p=>sub(p,q.origin));q.v+=dot(a,cross(b,c))/6;});
  for(const q of volumes.values())assert.ok(q.v>0,piece.nom+' : volume extérieur positif '+q.v);
}
function verifier(pieces,niveau,saison,placement){
  assert.ok(pieces.length>0&&pieces.length<=14);let total=0,min=Infinity,max=-Infinity,rad=0,lisses=0;
  const noms=new Set();
  for(const p of pieces){assert.match(p.nom,/^poste-erable-or-a-.+$/);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,'erable-or-a');assert.ok(matieres.has(p.mat));assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));assert.ok(p.tri.length>0);
    total+=p.tri.length;for(const t of p.tri){assert.equal(t.length,6);for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      const [a,b,c,...ns]=t,n=cross(sub(b,a),sub(c,a)),area=Math.hypot(...n);assert.ok(area>1e-12,p.nom+' : triangle non dégénéré');
      for(const q of ns){assert.ok(Math.abs(Math.hypot(...q)-1)<1e-6);assert.ok(dot(q,n)/area>0,p.nom+' : normale extérieure');}
      if(ns[0].some((v,i)=>Math.abs(v-ns[1][i])>1e-6))lisses++;
      for(const v of [a,b,c]){min=Math.min(min,v[1]);max=Math.max(max,v[1]);rad=Math.max(rad,Math.hypot(v[0],v[2]));}
    }ferme(p);
  }
  assert.ok(total<=budgets[niveau]);assert.ok(Math.abs(min)<1e-8,'sol y=0');assert.ok(max>=13.99&&max<=14.05,'14 m : '+max);assert.ok(rad<=placement.rayon,'rayon annoncé : '+rad);assert.ok(lisses>0);
  assert.ok(pieces.some(p=>p.nom.includes('tronc')&&p.mat===26));assert.ok(pieces.some(p=>p.nom.includes('charpente')));
  assert.equal(pieces.some(p=>p.mat===27),saison!=='hiver');return total;
}
test('enveloppe autonome, placement et limite de taille',()=>{const {contexte,placement,creer}=charger();assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(),['erable-or-a','temoin']);assert.ok(Buffer.byteLength(source,'utf8')<=14000);assert.ok(placement.recul[0]>=0&&placement.recul[1]>=placement.recul[0]);assert.ok(placement.pas>0&&placement.rayon>0&&placement.souplesse>=0&&placement.souplesse<=1);assert.equal(placement.raccord,0);assert.equal(hash(creer()),hash(creer({graine:46,niveau:0,saison:'automne'})));});
for(const niveau of [0,1,2])test('géométrie, volumes, normales, cotes et budget LOD '+niveau,()=>{const {creer,placement}=charger();for(const graine of graines)verifier(creer({graine,niveau}),niveau,'automne',placement);});
test('quatre saisons, fleurs, samares, défeuillaison et charpente conservée',()=>{const {creer,placement}=charger();for(const niveau of [0,1,2]){const results=saisons.map(saison=>{const p=creer({graine:46,niveau,saison});verifier(p,niveau,saison,placement);return p;});assert.equal(new Set(results.map(hash)).size,4);const bois=p=>p.filter(q=>q.mat===26);for(const p of results)assert.equal(hash(bois(p)),hash(bois(results[0])));if(!niveau){assert.ok(results[0].some(p=>p.nom.endsWith('fleurs')));assert.ok(results[1].some(p=>p.nom.endsWith('samares')));assert.ok(results[2].some(p=>p.nom.endsWith('samares')));}}});
test('déterminisme, vent borné, repli sur options invalides et indépendance',()=>{const a=charger(),b=charger();for(const niveau of [0,1,2]){const o=Object.freeze({graine:'lisière',niveau,saison:'ete',vent:.7});const h=hash(a.creer(o));a.creer({graine:0,niveau:2});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);assert.notEqual(hash(a.creer({...o,graine:'autre'})),h);assert.notEqual(hash(a.creer({...o,vent:-.7})),h);const x=a.creer(o);x[0].tri[0][0][0]=42;x[0].couleur[0]=42;assert.equal(hash(a.creer(o)),h);assert.equal(hash(a.creer({...o,vent:Infinity})),hash(a.creer({...o,vent:0})));}const h=hash(a.creer());for(const o of [null,false,NaN,'x',{graine:NaN,saison:'x',niveau:9}])assert.equal(hash(a.creer(o)),h);});
