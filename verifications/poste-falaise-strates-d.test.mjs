import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='falaise-strates-d';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/'+nom+'.js'});
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const graines=[0,1,46,608,20261214,-17,0x7fffffff,0xffffffff,'calcaire','falaise','',...Array.from({length:24},(_,i)=>i+100)];
function charger(){
  const interdit=n=>()=>{throw new Error('Dépendance interdite : '+n);};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit('Math.random')});
  const temoin=Object.freeze({intact:true});
  const c=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit('Date'),fetch:interdit('fetch'),Image:interdit('Image'),require:interdit('require'),performance:{now:interdit('performance.now')}},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(c,{timeout:1000});
  assert.equal(c.BITUME.temoin,temoin);assert.equal(c.BITUME.poste.temoin,temoin);
  return {c,poste:c.BITUME.poste[nom],creer(o){c.options=o;try{return vm.runInContext("BITUME.poste['falaise-strates-d'].creer(options)",c,{timeout:2000});}finally{delete c.options;}}};
}
// Vérifie la fermeture et l'orientation de chaque composante, y compris les éclats.
function volumes(piece){
  const ids=new Map(),edges=new Map(),parent=piece.tri.map((_,i)=>i);
  function root(i){while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i];}return i;}
  function vertex(p){const k=JSON.stringify(p);if(!ids.has(k))ids.set(k,ids.size);return ids.get(k);}
  piece.tri.forEach((t,i)=>{const a=t.slice(0,3).map(vertex);for(let j=0;j<3;j++){
    const u=a[j],v=a[(j+1)%3],k=Math.min(u,v)+','+Math.max(u,v),sens=u<v?1:-1;
    if(!edges.has(k))edges.set(k,[]);const e=edges.get(k);if(e.length)parent[root(i)]=root(e[0][0]);e.push([i,sens]);
  }});
  for(const e of edges.values()){assert.equal(e.length,2,piece.nom+' : arête fermée');assert.equal(e[0][1]+e[1][1],0,piece.nom+' : arête orientée');}
  const comps=new Map();piece.tri.forEach((t,i)=>{const k=root(i);if(!comps.has(k))comps.set(k,{o:t[0],v:0});const c=comps.get(k),[a,b,d]=t.slice(0,3).map(p=>sub(p,c.o));c.v+=dot(a,cross(b,d))/6;});
  for(const c of comps.values())assert.ok(c.v>1e-12,piece.nom+' : volume extérieur positif');
  return comps.size;
}
function verifier(pieces,niveau){
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity],noms=new Set();let total=0,lisses=0,comps=0;
  assert.ok(pieces.length>=5&&pieces.length<=14);
  for(const p of pieces){assert.match(p.nom,/^poste-falaise-strates-d-.+$/);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,nom);assert.equal(p.mat,23);assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));assert.ok(p.tri.length);
    total+=p.tri.length;
    for(const t of p.tri){assert.equal(t.length,6);for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      for(const v of t.slice(0,3)){for(let j=0;j<3;j++){min[j]=Math.min(min[j],v[j]);max[j]=Math.max(max[j],v[j]);}assert.ok(Math.hypot(v[0],v[2])<=2.25+1e-8,'rayon');}
      const f=cross(sub(t[1],t[0]),sub(t[2],t[0])),aire=Math.hypot(...f);assert.ok(aire>1e-12,'triangle non dégénéré');
      for(const v of t.slice(3)){assert.ok(Math.abs(Math.hypot(...v)-1)<1e-8,'normale unitaire');assert.ok(dot(v,f)/aire>1e-8,'normale extérieure');}
      if(t[3].some((v,i)=>Math.abs(v-t[4][i])>1e-5))lisses++;
    }comps+=volumes(p);
  }
  assert.equal(total,niveau===0?3000:432);assert.ok(total<=(niveau===0?3000:450));assert.ok(lisses>0);
  assert.ok(Math.abs(min[0]+2)<1e-8&&Math.abs(max[0]-2)<1e-8,'longueur 4 m');
  assert.ok(Math.abs(min[1])<1e-8&&Math.abs(max[1]-2)<1e-8,'hauteur 2 m, sol y=0');
  assert.ok(min[2]>=-1.4&&max[2]<=1.4,'profondeur bornée');
  assert.equal(comps,niveau===0?67:19,'7 bancs et blocs indépendants');
  return total;
}
test('registre isolé, placement et source autonome',()=>{
  const {c,poste,creer}=charger();assert.deepEqual(Object.keys(c.BITUME).sort(),['poste','temoin']);assert.deepEqual(Object.keys(c.BITUME.poste).sort(),[nom,'temoin']);
  const p=poste.placement;assert.equal(p.recul.length,2);assert.ok(p.recul[0]>=0&&p.recul[1]>=p.recul[0]);assert.ok(p.pas>2*p.rayon);assert.equal(p.souplesse,0);assert.equal(p.raccord,0);
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');assert.doesNotMatch(code,/\b(?:Date|document|window|fetch|XMLHttpRequest|WebSocket|Image|require|import|export)\b|\bMath\s*\.\s*random/);
  assert.equal(hash(creer()),hash(creer({})));verifier(creer(),0);
});
for(const niveau of [0,1])test('géométrie, normales, cotes et budget LOD '+niveau,()=>{const {creer}=charger();for(const graine of graines)verifier(creer({graine,niveau}),niveau);});
test('déterminisme, diversité des graines et indépendance des instances',()=>{
  const a=charger(),b=charger();for(const niveau of [0,1]){const hs=new Set();for(const graine of graines){const o=Object.freeze({graine,niveau}),h=hash(a.creer(o));hs.add(h);a.creer({graine:'intercalée',niveau:1-niveau});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);}assert.equal(hs.size,graines.length);const o={graine:608,niveau},p=a.creer(o),q=a.creer(o),h=hash(q);p[0].couleur[0]=42;p[0].tri[0][0][0]=42;p[0].tri[0][3][0]=42;assert.equal(hash(q),h);assert.equal(hash(a.creer(o)),h);}
});
test('saisons et vent : roche inerte, options hors domaine déterministes',()=>{
  const {creer}=charger();for(const niveau of [0,1]){const base=hash(creer({graine:608,niveau}));for(const saison of ['printemps','ete','automne','hiver','inconnue'])assert.equal(hash(creer({graine:608,niveau,saison,vent:1})),base);}
  const h=hash(creer());for(const o of [undefined,null,0,false,'roche',{}])assert.equal(hash(creer(o)),h);for(const graine of [null,NaN,Infinity,-Infinity,{},[]])assert.equal(hash(creer({graine})),h);for(const niveau of [null,-1,2,'1',NaN])assert.equal(hash(creer({niveau})),h);
});
