import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom = 'ligne-blanche-d';
const source = readFileSync(new URL('../src/poste/ligne-blanche-d.js', import.meta.url), 'utf8');
const script = new vm.Script(source, { filename: 'src/poste/ligne-blanche-d.js' });
const graines = [0,1,571,20261214,-17,0x7fffffff,0xffffffff,'route humide','ligne',''];
const saisons = ['printemps','ete','automne','hiver'];
const hash = a => createHash('sha256').update(JSON.stringify(a)).digest('hex');
const sub = (a,b) => a.map((v,i)=>v-b[i]);
const cross = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const dot = (a,b) => a.reduce((s,v,i)=>s+v*b[i],0);
const proche = (a,b,tol=1e-10) => assert.ok(Math.abs(a-b)<=tol,a+' != '+b);
function charger(){
  const interdit = n => () => { throw Error('Dépendance interdite : '+n); };
  const math=Object.create(Math);
  Object.defineProperty(math,'random',{value:interdit('random')});
  const temoin=Object.freeze({intact:true});
  const c=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),
    Date:interdit('Date'),fetch:interdit('fetch'),XMLHttpRequest:interdit('XHR'),
    Image:interdit('Image'),require:interdit('require'),performance:{now:interdit('now')}},
    {codeGeneration:{strings:false,wasm:false}});
  script.runInContext(c,{timeout:1000});
  assert.equal(c.BITUME.temoin,temoin);
  assert.equal(c.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(c.BITUME.poste).sort(),[nom,'temoin'].sort());
  return c.BITUME.poste[nom];
}
// Vérifie chaque arête orientée, y compris les plis à normales distinctes.
function ferme(piece){
  const aretes=new Map(), pts=new Map();
  const id=p=>{const k=JSON.stringify(p);if(!pts.has(k))pts.set(k,pts.size);return pts.get(k);};
  let volume=0;
  for(const [a,b,c] of piece.tri){
    const ids=[a,b,c].map(id);
    for(let i=0;i<3;i++){
      const a=ids[i], b=ids[(i+1)%3], k=Math.min(a,b)+','+Math.max(a,b);
      const r=aretes.get(k)||[0,0];r[0]++;r[1]+=a<b?1:-1;aretes.set(k,r);
    }
    volume+=dot(a,cross(b,c))/6;
  }
  for(const [compte,sens] of aretes.values()){assert.equal(compte,2);assert.equal(sens,0);}
  assert.ok(volume>0,piece.nom+' : volume extérieur');
}
function verifier(pieces,niveau){
  assert.ok(pieces.length>=2&&pieces.length<=14);
  const min=[Infinity,Infinity,Infinity], max=[-Infinity,-Infinity,-Infinity], noms=new Set();
  let total=0,lisses=0,grains=0;
  for(const p of pieces){
    assert.match(p.nom,/^poste-ligne-blanche-d-/);assert.equal(p.groupe,nom);
    assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.ok([23,18.125].includes(p.mat));
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    assert.ok(p.tri.length>0);total+=p.tri.length;if(p.mat===23)grains+=p.tri.length;
    for(const t of p.tri){
      assert.equal(t.length,6);
      for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      for(const v of t.slice(0,3))for(let j=0;j<3;j++){min[j]=Math.min(min[j],v[j]);max[j]=Math.max(max[j],v[j]);}
      const f=cross(sub(t[1],t[0]),sub(t[2],t[0])), aire=Math.hypot(...f);
      assert.ok(aire>1e-12,'triangle non dégénéré');
      for(const v of t.slice(3)){proche(Math.hypot(...v),1,1e-6);assert.ok(dot(v,f)/aire>1e-8,'normale extérieure');}
      if(Math.hypot(...sub(t[3],t[4]))>1e-5)lisses++;
    }
    ferme(p);
  }
  assert.ok(total<=(niveau===1?250:1800),total+' triangles');
  assert.ok(lisses>0);
  assert.ok(grains>0,'granulats visibles');
  for(const [j,a,b] of [[0,-2,2],[1,0,.003],[2,-.075,.075]]){proche(min[j],a);proche(max[j],b);}
  return total;
}
const profil = (p,x) => [...new Set(p.tri.flatMap(t=>t.slice(0,3)).filter(v=>v[0]===x).map(v=>JSON.stringify(v.slice(1))))].sort();

test('module autonome, taille et placement raccordable',()=>{
  const m=charger(), p=m.placement;
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  assert.equal(p.pas,4);assert.equal(p.raccord,4);assert.equal(p.souplesse,0);
  assert.ok(p.recul.length===2&&p.recul.every(Number.isFinite));assert.ok(p.rayon>=Math.hypot(2,.075));
  assert.doesNotMatch(source,/\bMath\s*\.\s*random|\bDate\b|\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require)\b/);
  assert.equal(hash(m.creer()),hash(m.creer({})));
});
for(const niveau of [0,1])test('géométrie, normales, cotes, volumes et budget LOD '+niveau,()=>{
  const m=charger();for(const graine of graines)verifier(m.creer({graine,niveau}),niveau);
});
test('raccord de 4 m : profil identique à droite et à gauche, entre graines et LOD',()=>{
  const m=charger(), reference=profil(m.creer()[0],-2);
  assert.equal(reference.length,6);
  for(const niveau of [0,1])for(const graine of graines){
    const p=m.creer({graine,niveau});assert.deepEqual(profil(p[0],-2),reference);assert.deepEqual(profil(p[0],2),reference);
    for(const q of p.slice(1))assert.ok(q.tri.every(t=>t.slice(0,3).every(v=>Math.abs(v[0])<1.999)));
  }
});
test('déterminisme, diversité des graines et niveaux',()=>{
  const a=charger(), b=charger();
  for(const niveau of [0,1]){
    const hs=new Set();for(const graine of graines){
      const o=Object.freeze({graine,niveau});const h=hash(a.creer(o));hs.add(h);
      a.creer({graine:999,niveau:1-niveau});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);
    }assert.equal(hs.size,graines.length);
  }
  assert.ok(verifier(a.creer({niveau:1}),1)<verifier(a.creer({niveau:0}),0));
});
test('non végétal : saisons et vent ne changent pas le film',()=>{
  const m=charger();for(const niveau of [0,1]){
    const h=hash(m.creer({niveau}));for(const saison of saisons)assert.equal(hash(m.creer({niveau,saison,vent:.9})),h);
  }
});
test('repli des valeurs invalides et absence de tableaux partagés entre créations',()=>{
  const m=charger(), h=hash(m.creer());
  for(const graine of [null,undefined,NaN,Infinity,{},[]])assert.equal(hash(m.creer({graine})),h);
  for(const niveau of [null,undefined,NaN,Infinity,2,'1'])assert.equal(hash(m.creer({niveau})),h);
  const a=m.creer(), b=m.creer();a[0].couleur[0]=42;a[0].tri[0][0][0]=42;
  assert.equal(hash(b),h);assert.equal(hash(m.creer()),h);
});
