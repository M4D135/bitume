import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='amortisseur-gaz';
const source=readFileSync(new URL('../src/poste/amortisseur-gaz.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/amortisseur-gaz.js'});
const graines=[0,1,46,20261214,-17,0xffffffff,'ferro',''];
const saisons=['printemps','ete','automne','hiver'];
const empreinte=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const proche=(a,b,t=1e-8)=>assert.ok(Math.abs(a-b)<=t,a+' ≠ '+b+' (tolérance '+t+')');
const points=p=>p.tri.flatMap(t=>t.slice(0,3));
const etendue=(pts,k)=>Math.max(...pts.map(p=>p[k]))-Math.min(...pts.map(p=>p[k]));
const matieres=new Set([1.125,1.25,7,7.125,7.25,7.375,16,17,18.125,23,26,27,28,29.125]);
function charger(){
  const interdit=n=>()=>{throw new Error('Dépendance interdite : '+n);};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit('Math.random')});
  const temoin=Object.freeze({intact:true});
  const c=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit('Date'),performance:{now:interdit('performance.now')},crypto:{getRandomValues:interdit('crypto')},fetch:interdit('fetch'),XMLHttpRequest:interdit('XHR'),WebSocket:interdit('WebSocket'),Image:interdit('Image'),require:interdit('require'),setTimeout:interdit('setTimeout')},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(c,{timeout:1000});
  assert.equal(c.BITUME.temoin,temoin);assert.equal(c.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(c.BITUME).sort(),['poste','temoin']);
  assert.deepEqual(Object.keys(c.BITUME.poste).sort(),[nom,'temoin']);
  return c.BITUME.poste[nom];
}
// Vérifie chaque arête orientée et le volume signé de chaque composante fermée.
function verifierVolume(p){
  const ids=new Map(),edges=new Map(),parents=p.tri.map((_,i)=>i);
  const root=i=>{while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;};
  const id=v=>{const k=JSON.stringify(v);if(!ids.has(k))ids.set(k,ids.size);return ids.get(k);};
  p.tri.forEach((t,i)=>{
    const a=t.slice(0,3).map(id);
    for(let j=0;j<3;j++){
      const u=a[j],v=a[(j+1)%3],k=Math.min(u,v)+','+Math.max(u,v),sens=u<v?1:-1;
      if(!edges.has(k))edges.set(k,[]);
      const e=edges.get(k);if(e.length)parents[root(i)]=root(e[0][0]);e.push([i,sens]);
    }
  });
  for(const e of edges.values()){assert.equal(e.length,2,p.nom+' arête fermée');assert.equal(e[0][1]+e[1][1],0,p.nom+' arête orientée');}
  const volumes=new Map();p.tri.forEach((t,i)=>{const k=root(i);if(!volumes.has(k))volumes.set(k,{o:t[0],v:0});const q=volumes.get(k),[a,b,c]=t.slice(0,3).map(v=>sub(v,q.o));q.v+=dot(a,cross(b,c))/6;});
  for(const q of volumes.values())assert.ok(q.v>0,p.nom+' volume extérieur positif');
}
function verifier(pieces,niveau){
  assert.ok(Array.isArray(pieces)&&pieces.length>0&&pieces.length<=14);
  const noms=new Set();let nb=0,lisses=0;const tous=[];
  for(const p of pieces){
    assert.match(p.nom,/^poste-amortisseur-gaz-.+$/);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,nom);assert.ok(matieres.has(p.mat));
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    assert.ok(p.tri.length>0);nb+=p.tri.length;
    for(const t of p.tri){
      assert.equal(t.length,6);for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      const [a,b,c,...ns]=t;const f=cross(sub(b,a),sub(c,a)),aire=Math.hypot(...f);
      assert.ok(aire>1e-12,p.nom+' triangle non dégénéré');
      for(const n of ns){proche(Math.hypot(...n),1,1e-6);assert.ok(dot(f,n)/aire>1e-8,p.nom+' normale extérieure');}
      if(Math.hypot(...sub(ns[0],ns[1]))>1e-5)lisses++;
      tous.push(a,b,c);
    }
    verifierVolume(p);
  }
  assert.equal(nb,niveau===0?1794:216);assert.ok(nb<=(niveau===0?1800:220));assert.ok(lisses>0);
  proche(Math.min(...tous.map(p=>p[1])),0);proche(etendue(tous,1),.35);
  assert.ok(tous.every(p=>Math.hypot(p[0],p[2])<=.05+1e-8));
  const piece=s=>pieces.find(p=>p.nom==='poste-amortisseur-gaz-'+s);
  const corps=piece('corps'),ressort=piece('ressort'),gaz=piece('gaz');
  assert.equal(corps.mat,1.25);proche(etendue(points(corps),0),.05);
  assert.equal(ressort.mat,16);assert.ok(ressort.couleur[0]>ressort.couleur[1]*10);
  proche(etendue(points(ressort),1),.2,.003);assert.ok(points(ressort).every(p=>Math.hypot(p[0],p[2])>.025));
  assert.ok(gaz.couleur[1]>gaz.couleur[0]*3&&gaz.couleur[1]>gaz.couleur[2]*3);
  assert.ok(piece('oeillets')&&piece('coupelles')&&piece('tige'));assert.equal(Boolean(piece('filet')),niveau===0);
  // Passage axial de chaque œillet : aucun triangle n'occupe le centre du perçage.
  for(const t of piece('oeillets').tri){const h=t[0][1]<.175?.018:.332;assert.ok(t.slice(0,3).every(p=>Math.hypot(p[0],p[1]-h)>=.008-1e-8));}
}
test('amortisseur-gaz : module autonome, placement et limite de taille',()=>{
  const p=charger(),r=p.placement;assert.equal(typeof p.creer,'function');assert.equal(r.souplesse,0);assert.equal(r.raccord,0);assert.equal(r.rayon,.05);assert.ok(r.pas>0&&r.recul[0]>=0&&r.recul[1]>=r.recul[0]);
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');
  assert.doesNotMatch(code,/\bMath\s*\.\s*random|\b(?:Date|document|window|fetch|XMLHttpRequest|WebSocket|Image|require)\b|\bimport\s*(?:\(|['"{*])|\bexport\s/);
});
for(const niveau of [0,1])test('amortisseur-gaz : géométrie, normales, cotes et budget LOD '+niveau,()=>{
  const p=charger();for(const graine of graines)verifier(p.creer({graine,niveau}),niveau);
});
test('amortisseur-gaz : déterminisme, saisons inertes, graines et repli',()=>{
  const a=charger(),b=charger();
  for(const niveau of [0,1]){
    const vus=new Set();for(const graine of graines){
      const o=Object.freeze({graine,niveau}),h=empreinte(a.creer(o));vus.add(h);
      a.creer({graine:99,niveau:1-niveau});assert.equal(empreinte(a.creer(o)),h);assert.equal(empreinte(b.creer(o)),h);
      for(const saison of saisons)assert.equal(empreinte(a.creer({...o,saison,vent:1})),h);
    }assert.equal(vus.size,graines.length);
  }
  const d=empreinte(a.creer());for(const o of [null,undefined,false,0,'',{}])assert.equal(empreinte(a.creer(o)),d);
  for(const graine of [undefined,null,NaN,Infinity,-Infinity,{},[]])assert.equal(empreinte(a.creer({graine})),d);
  for(const niveau of [NaN,Infinity,2,-1,'1'])assert.equal(empreinte(a.creer({niveau})),d);
});
test('amortisseur-gaz : créations indépendantes',()=>{
  const p=charger();for(const niveau of [0,1]){const a=p.creer({niveau}),b=p.creer({niveau}),h=empreinte(b);a[0].couleur[0]=42;a[0].tri[0][0][0]=42;a[0].tri[0][3][0]=42;assert.equal(empreinte(b),h);assert.equal(empreinte(p.creer({niveau})),h);}
});
