import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
const nom='fougere-rousse-b';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:nom+'.js'});
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const graines=[0,1,366,20261214,-17,0x7fffffff,0xffffffff,'lisière','', 'vent'];
const saisons=['printemps','ete','automne','hiver'];
function charger(){
  const interdit=nom=>()=>{throw Error('interdit '+nom);};
  const math=Object.create(Math); Object.defineProperty(math,'random',{value:interdit('random')});
  const temoin=Object.freeze({intact:true});
  const c=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit('Date'),fetch:interdit('fetch'),require:interdit('require'),Image:interdit('Image'),performance:{now:interdit('now')}},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(c,{timeout:1000});
  assert.equal(c.BITUME.temoin,temoin); assert.equal(c.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(c.BITUME.poste).sort(),[nom,'temoin'].sort());
  return c.BITUME.poste[nom];
}
function verifier(piece){
  const ids=new Map(), edges=new Map(), parents=piece.tri.map((_,i)=>i);
  function id(p){const k=JSON.stringify(p);if(!ids.has(k))ids.set(k,ids.size);return ids.get(k);}
  function root(i){while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;}
  for(const [i,t] of piece.tri.entries()){
    const v=t.slice(0,3).map(id);
    for(let j=0;j<3;j++){
      const a=v[j],b=v[(j+1)%3], k=Math.min(a,b)+','+Math.max(a,b);
      if(!edges.has(k))edges.set(k,[]);
      const e=edges.get(k);if(e.length)parents[root(i)]=root(e[0][0]); e.push([i,a<b?1:-1]);
    }
  }
  for(const e of edges.values()){assert.equal(e.length,2,piece.nom+' arête fermée');assert.equal(e[0][1]+e[1][1],0,piece.nom+' sens');}
  const volumes=new Map();
  piece.tri.forEach((t,i)=>{const k=root(i);if(!volumes.has(k))volumes.set(k,{o:t[0],v:0});const q=volumes.get(k);const [a,b,c]=t.slice(0,3).map(p=>sub(p,q.o));q.v+=dot(a,cross(b,c))/6;});
  for(const q of volumes.values())assert.ok(q.v>0,piece.nom+' volume '+q.v);
  return volumes.size;
}
function examiner(pieces,niveau,saison,placement){
  assert.ok(pieces.length>0&&pieces.length<=14);
  const noms=new Set(), hauteurs={automne:.8,printemps:.67,ete:.78,hiver:.46};
  let count=0,ymin=Infinity,ymax=-Infinity,lisses=0,frondes=0;
  for(const p of pieces){
    assert.match(p.nom,/^poste-fougere-rousse-b-/);assert.equal(p.groupe,nom);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.ok([26,27].includes(p.mat)); assert.equal(p.couleur.length,3); assert.ok(p.couleur.every(x=>Number.isFinite(x)&&x>=0&&x<=1));
    assert.ok(p.tri.length);count+=p.tri.length;
    for(const [i,t] of p.tri.entries()){
      assert.equal(t.length,6);
      for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      for(const v of t.slice(0,3)){ymin=Math.min(ymin,v[1]);ymax=Math.max(ymax,v[1]);assert.ok(Math.hypot(v[0],v[2])<=placement.rayon+1e-8,'rayon '+Math.hypot(v[0],v[2]));}
      const f=cross(sub(t[1],t[0]),sub(t[2],t[0])), a=Math.hypot(...f);
      assert.ok(a>1e-12,p.nom+' aire '+i);
      for(const n of t.slice(3)){assert.ok(Math.abs(Math.hypot(...n)-1)<1e-7);assert.ok(dot(f,n)/a>1e-8,p.nom+' normale '+i+' '+dot(f,n)/a);}
      if(t[3].some((v,j)=>Math.abs(v-t[4][j])>1e-6))lisses++;
    }
    const composants=verifier(p);if(p.nom.endsWith('-rachis'))frondes=composants;
  }
  assert.equal(frondes,10); assert.ok(lisses>0);assert.ok(count<=(niveau===0?2400:350));
  assert.ok(Math.abs(ymin)<1e-8);assert.ok(Math.abs(ymax-hauteurs[saison])<1e-8);
  return count;
}
test('enveloppe autonome, registre et placement',()=>{
  const p=charger(),r=p.placement;
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);assert.ok(r.recul[0]>=0&&r.recul[1]>=r.recul[0]);assert.ok(r.pas>0&&r.rayon>0&&r.souplesse>=0&&r.souplesse<=1&&r.raccord===0);
  assert.doesNotMatch(source,/\bMath\s*\.\s*random|\b(?:Date|document|window|fetch|require|XMLHttpRequest)\b/);
  assert.equal(hash(p.creer()),hash(p.creer({})));assert.equal(hash(p.creer({saison:'inconnue',niveau:2,graine:NaN,vent:Infinity})),hash(p.creer()));
});
for(const niveau of [0,1])test('géométrie fermée, normales, cotes, saisons, vent et budget LOD '+niveau,()=>{
  const p=charger();let min=Infinity,max=0;
  for(const graine of graines)for(const saison of saisons)for(const vent of [-1,0,1]){
    const n=examiner(p.creer({graine,niveau,saison,vent}),niveau,saison,p.placement);min=Math.min(min,n);max=Math.max(max,n);
  }
  assert.ok(min>0);console.log('LOD',niveau,'triangles',min,max);
});
test('saisons : vert au coeur, roux au bout, changement de palette et de port',()=>{
  const p=charger();for(const niveau of [0,1]){
    const a=p.creer({graine:366,niveau,saison:'automne'});const vert=a.find(x=>x.nom.includes('coeur')),roux=a.find(x=>x.nom.includes('roux')||x.nom.includes('cuivre'));
    assert.ok(vert.couleur[1]>vert.couleur[0]&&roux.couleur[0]>roux.couleur[1]);
    assert.equal(new Set(saisons.map(saison=>hash(p.creer({graine:366,niveau,saison})))).size,4);
  }
});
test('déterminisme, diversité, indépendance entre VM et tableaux',()=>{
  const a=charger(),b=charger();for(const niveau of [0,1]){
    assert.equal(new Set(graines.map(graine=>hash(a.creer({graine,niveau})))).size,graines.length);
    for(const graine of graines){const o=Object.freeze({graine,niveau,saison:'automne',vent:.4});const p=a.creer(o),h=hash(p);a.creer({graine:7,niveau:1-niveau});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);p[0].tri[0][0][0]=42;p[0].couleur[0]=42;assert.equal(hash(a.creer(o)),h);}
  }
});
