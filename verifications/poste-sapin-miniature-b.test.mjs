import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom = 'sapin-miniature-b';
const source = readFileSync(new URL('../src/poste/' + nom + '.js', import.meta.url), 'utf8');
const script = new vm.Script(source);
const hash = v => createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub = (a,b) => a.map((v,i)=>v-b[i]);
const dot = (a,b) => a.reduce((s,v,i)=>s+v*b[i],0);
const cross = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const graines = [0,1,46,20261214,-17,0x7fffffff,0xffffffff,'sapin','',...Array.from({length:20},(_,i)=>i*9179+21)];
const saisons = ['printemps','ete','automne','hiver'];
function charger() {
  const interdit = () => { throw Error('dépendance interdite'); };
  const math=Object.create(Math);
  Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const contexte=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,
    fetch:interdit,Image:interdit,XMLHttpRequest:interdit,WebSocket:interdit,require:interdit,
    performance:{now:interdit}}, {codeGeneration:{strings:false,wasm:false}});
  script.runInContext(contexte,{timeout:1000});
  assert.equal(contexte.BITUME.temoin,temoin);
  assert.equal(contexte.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(),[nom,'temoin']);
  return contexte.BITUME.poste[nom];
}
function volumes(piece) {
  const points=new Map(),edges=new Map(),parents=piece.tri.map((_,i)=>i);
  const racine=i=>{while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;};
  function id(p){const k=JSON.stringify(p);if(!points.has(k))points.set(k,points.size);return points.get(k);}
  for(const [i,t] of piece.tri.entries()) {
    const ids=t.slice(0,3).map(id);
    for(let j=0;j<3;j++) {
      const a=ids[j],b=ids[(j+1)%3],k=Math.min(a,b)+','+Math.max(a,b);
      if(!edges.has(k))edges.set(k,[]);
      const e=edges.get(k);if(e.length)parents[racine(i)]=racine(e[0][0]);
      e.push([i,a<b?1:-1]);
    }
  }
  for(const e of edges.values()){assert.equal(e.length,2,'volume fermé');assert.equal(e[0][1]+e[1][1],0,'orientation cohérente');}
  const comps=new Map();
  for(const [i,t] of piece.tri.entries()) {
    const k=racine(i);if(!comps.has(k))comps.set(k,{origine:t[0],v:0,n:0});
    const c=comps.get(k),[a,b,d]=t.slice(0,3).map(p=>sub(p,c.origine));
    c.v+=dot(a,cross(b,d))/6;c.n++;
  }
  for(const c of comps.values())assert.ok(c.v>0,'volume orienté vers extérieur');
  return [...comps.values()].map(c=>c.n);
}
function verifier(pieces,niveau,rayon) {
  assert.ok(Array.isArray(pieces)&&pieces.length>=3&&pieces.length<=14);
  const noms=new Set();let nb=0,min=Infinity,max=-Infinity,r=0,lisses=0,couronnes=0;
  for(const p of pieces) {
    assert.match(p.nom,/^poste-sapin-miniature-b-/);assert.equal(p.groupe,nom);
    assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.ok([26,27].includes(p.mat));assert.equal(p.couleur.length,3);
    assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));assert.ok(p.tri.length>0);
    nb+=p.tri.length;
    for(const t of p.tri) {
      assert.equal(t.length,6);
      for(const [i,v] of t.entries()) {
        assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));
        if(i<3){min=Math.min(min,v[1]);max=Math.max(max,v[1]);r=Math.max(r,Math.hypot(v[0],v[2]));}
        else assert.ok(Math.abs(Math.hypot(...v)-1)<1e-6,'normale unitaire');
      }
      const [a,b,c,na,nb,nc]=t,f=cross(sub(b,a),sub(c,a)),aire=Math.hypot(...f);
      assert.ok(aire>1e-12,'face non dégénérée');
      for(const n of [na,nb,nc])assert.ok(dot(f,n)/aire>1e-8,'normale extérieure');
      if(na.some((v,i)=>Math.abs(v-nb[i])>1e-5||Math.abs(v-nc[i])>1e-5))lisses++;
    }
    const comp=volumes(p);
    if(p.mat===27)couronnes+=comp.filter(n=>[16,20,24].includes(n)).length;
  }
  assert.ok(noms.has('poste-'+nom+'-tronc'));assert.equal(couronnes,7,'sept couronnes fermées');
  assert.equal(nb,niveau===0?894:142);assert.ok(nb<=(niveau===0?900:150));
  assert.ok(lisses>0);assert.equal(min,0);assert.ok(Math.abs(max-1.2)<1e-9,'hauteur exacte');
  assert.ok(r>.25&&r<=rayon,'rayon '+r+' <= '+rayon);
  return nb;
}
test('enveloppe autonome, taille et placement',()=>{
  const m=charger();assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');
  assert.doesNotMatch(code,/\b(?:document|window|fetch|Image|Date|require|XMLHttpRequest|WebSocket)\b|Math\s*\.\s*random/);
  const p=m.placement;assert.ok(p.recul[0]>=0&&p.recul[1]>=p.recul[0]);
  assert.ok(p.pas>=2*p.rayon&&p.souplesse>=0&&p.souplesse<=1);assert.equal(p.raccord,0);
});
for(const niveau of [0,1])test('géométrie, normales, volumes, cotes et budget LOD'+niveau,()=>{
  const m=charger();for(const graine of graines)for(const vent of [-1,0,1])verifier(m.creer({graine,niveau,vent}),niveau,m.placement.rayon);
});
test('quatre saisons, feuillage persistant et teintes distinctes',()=>{
  const m=charger();for(const niveau of [0,1]) {
    const variantes=saisons.map(saison=>m.creer({graine:46,niveau,saison}));
    assert.equal(new Set(variantes.map(hash)).size,4);
    for(const p of variantes){verifier(p,niveau,m.placement.rayon);assert.equal(hash(p.map(x=>x.tri)),hash(variantes[0].map(x=>x.tri)));}
    assert.equal(hash(m.creer({graine:46,niveau})),hash(variantes[2]));
  }
});
test('déterminisme, diversité des silhouettes, options non modifiées',()=>{
  const a=charger(),b=charger();for(const niveau of [0,1]){
    const hashes=new Set();for(const graine of graines){const o=Object.freeze({graine,niveau,saison:'automne',vent:.3});const h=hash(a.creer(o));
      a.creer({graine:888,niveau:1-niveau});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);hashes.add(h);}
    assert.equal(hashes.size,graines.length);
  }
});
test('repli déterministe et absence de partage mutable',()=>{
  const m=charger(),h=hash(m.creer());for(const o of [null,undefined,{},false,{graine:NaN},{graine:Infinity},{saison:'toString'},{vent:NaN},{niveau:'1'}])assert.equal(hash(m.creer(o)),h);
  const a=m.creer(),b=m.creer();a[0].couleur[0]=42;a[0].tri[0][0][0]=42;a[0].tri[0][3][0]=42;
  assert.equal(hash(b),h);assert.equal(hash(m.creer()),h);
});
