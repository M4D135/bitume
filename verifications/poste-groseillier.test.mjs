import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source=readFileSync(new URL('../src/poste/groseillier.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/groseillier.js'});
const graines=[0,1,39,20261214,-17,0x7fffffff,0xffffffff,'garrigue','groseille',''];
const saisons=['printemps','ete','automne','hiver'];
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
function charger(){
  const interdit=nom=>()=>{throw Error(nom);};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit('random')});
  const temoin=Object.freeze({intact:true});
  const contexte=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit('Date'),fetch:interdit('fetch'),Image:interdit('Image'),require:interdit('require'),performance:{now:interdit('now')}},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(contexte,{timeout:1000});
  assert.equal(contexte.BITUME.temoin,temoin);assert.equal(contexte.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(),['groseillier','temoin']);
  return {poste:contexte.BITUME.poste.groseillier,creer(options){contexte.options=options;try{return vm.runInContext('BITUME.poste.groseillier.creer(options)',contexte,{timeout:2000});}finally{delete contexte.options;}}};
}
function volumes(p){
  const edges=new Map(),vertices=new Map(),parent=p.tri.map((_,i)=>i);
  const root=i=>{while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i];}return i;};
  const id=v=>{const k=JSON.stringify(v);if(!vertices.has(k))vertices.set(k,vertices.size);return vertices.get(k);};
  p.tri.forEach((t,i)=>{const a=t.slice(0,3).map(id);for(let k=0;k<3;k++){
    const x=a[k],y=a[(k+1)%3],key=Math.min(x,y)+','+Math.max(x,y),e=edges.get(key)||[];
    if(e.length)parent[root(i)]=root(e[0][0]);e.push([i,x<y?1:-1]);edges.set(key,e);
  }});
  for(const e of edges.values()){assert.equal(e.length,2,p.nom+' arête fermée');assert.equal(e[0][1]+e[1][1],0,p.nom+' orientation');}
  const comp=new Map();p.tri.forEach((t,i)=>{const k=root(i);if(!comp.has(k))comp.set(k,{o:t[0],v:0});const c=comp.get(k);const [a,b,d]=t.slice(0,3).map(v=>sub(v,c.o));c.v+=dot(a,cross(b,d))/6;});
  for(const c of comp.values())assert.ok(c.v>0,p.nom+' volume positif');
}
function verifier(pieces,niveau,saison){
  assert.ok(pieces.length>0&&pieces.length<=14);let total=0,haut=0,bas=Infinity,rayon=0,lisses=0;
  const noms=new Set();for(const p of pieces){assert.match(p.nom,/^poste-groseillier-/);assert.equal(p.groupe,'groseillier');assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.ok([16,26,27].includes(p.mat));assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));assert.ok(p.tri.length);total+=p.tri.length;
    for(const t of p.tri){assert.equal(t.length,6);for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      for(const v of t.slice(0,3)){haut=Math.max(haut,v[1]);bas=Math.min(bas,v[1]);rayon=Math.max(rayon,Math.hypot(v[0],v[2]));}
      const f=cross(sub(t[1],t[0]),sub(t[2],t[0])),a=Math.hypot(...f);assert.ok(a>1e-12,p.nom+' aire');
      for(const n of t.slice(3)){assert.ok(Math.abs(Math.hypot(...n)-1)<1e-6);assert.ok(dot(f,n)/a>1e-8,p.nom+' normale sortante');}
      if(t[3].some((v,i)=>Math.abs(v-t[4][i])>1e-5))lisses++;
    }volumes(p);
  }
  assert.ok(total<=(niveau===0?3200:350));assert.ok(Math.abs(bas)<1e-8);assert.ok(haut>=1.12&&haut<=1.36,'hauteur '+haut);assert.ok(rayon<=.90,'rayon '+rayon);assert.ok(lisses>0);
  const a=prefix=>[...noms].some(n=>n.startsWith('poste-groseillier-'+prefix));
  assert.equal(a('feuille'),saison!=='hiver');assert.equal(a('fleur'),saison==='printemps');assert.equal(a('fruit'),saison==='ete'||saison==='automne');return total;
}
test('module autonome, taille et placement',()=>{const {poste,creer}=charger();assert.ok(Buffer.byteLength(source,'utf8')<=14000);assert.deepEqual(Array.from(poste.placement.recul),[.8,3.8]);assert.ok(poste.placement.pas>0&&poste.placement.souplesse>=0&&poste.placement.souplesse<=1&&poste.placement.rayon===.9);assert.equal(poste.placement.raccord,0);assert.equal(hash(creer()),hash(creer({saison:'automne'})));assert.doesNotMatch(source,/\bMath\s*\.\s*random\b|\bDate\s*\(|\b(?:document|window|fetch|Image|require)\b/);});
for(const niveau of [0,1])test('géométrie, saisons, cotes, normales et budget LOD '+niveau,()=>{const {creer}=charger();for(const saison of saisons)for(const graine of graines)verifier(creer({graine,niveau,saison}),niveau,saison);});
test('déterminisme, graines, vent et isolation',()=>{const a=charger(),b=charger();for(const niveau of [0,1])for(const saison of saisons){const options=Object.freeze({graine:39,niveau,saison,vent:.7});const p=a.creer(options),h=hash(p);verifier(p,niveau,saison);a.creer({graine:2,niveau:1-niveau});assert.equal(hash(a.creer(options)),h);assert.equal(hash(b.creer(options)),h);assert.notEqual(hash(a.creer({...options,graine:40})),h);assert.notEqual(hash(a.creer({...options,vent:0})),h);p[0].tri[0][0][0]=42;p[0].couleur[0]=42;assert.equal(hash(a.creer(options)),h);}});
test('repli des options invalides',()=>{const {creer}=charger();const h=hash(creer());for(const o of [null,false,{}, {graine:NaN,niveau:'1',saison:'?',vent:Infinity},{graine:[],vent:NaN}])assert.equal(hash(creer(o)),h);});
