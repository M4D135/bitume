import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source = readFileSync(new URL('../src/poste/volant-dalle.js', import.meta.url), 'utf8');
const script = new vm.Script(source, { filename: 'src/poste/volant-dalle.js' });
const graines = [0, 1, 197, 20261214, -17, 0x7fffffff, 0xffffffff, 'pilote', ''];
const mats = new Set([7.125, 28, 29.125, 1.125, 7.375, 17]);
const hash = a => createHash('sha256').update(JSON.stringify(a)).digest('hex');
const sub = (a,b) => a.map((v,i)=>v-b[i]);
const dot = (a,b) => a.reduce((s,v,i)=>s+v*b[i],0);
const cross = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
function charger() {
  const interdit = () => { throw new Error('Dépendance interdite'); };
  const math=Object.create(Math);
  Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const ctx=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,
    fetch:interdit,Image:interdit,require:interdit,XMLHttpRequest:interdit,WebSocket:interdit,
    performance:{now:interdit},crypto:{getRandomValues:interdit}}, {codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});
  assert.equal(ctx.BITUME.temoin,temoin);
  assert.equal(ctx.BITUME.poste.temoin,temoin);
  const module=ctx.BITUME.poste['volant-dalle'];
  assert.equal(typeof module.creer,'function');
  return {ctx,module,creer(options) {
    ctx.optionsDeTest=options;
    try { return vm.runInContext("BITUME.poste['volant-dalle'].creer(optionsDeTest)",ctx,{timeout:2000}); }
    finally { delete ctx.optionsDeTest; }
  }};
}

// Contrôle topologique indépendant des normales : chaque arête est fermée
// et opposée à sa voisine. Volume signé positif par composante connexe.
function verifierVolumes(piece) {
  const aretes=new Map(), sommets=new Map(), parent=piece.tri.map((_,i)=>i);
  function root(i) { while(parent[i]!==i) {parent[i]=parent[parent[i]];i=parent[i];}return i; }
  function id(v) { const k=JSON.stringify(v);if(!sommets.has(k))sommets.set(k,sommets.size);return sommets.get(k); }
  piece.tri.forEach((tri,i)=>{
    const ids=tri.slice(0,3).map(id);
    for(let k=0;k<3;k++) {
      const a=ids[k],b=ids[(k+1)%3],cle=Math.min(a,b)+','+Math.max(a,b);
      if(!aretes.has(cle))aretes.set(cle,[]);
      const liste=aretes.get(cle);
      if(liste.length)parent[root(i)]=root(liste[0][0]);
      liste.push([i,a<b?1:-1]);
    }
  });
  for(const liste of aretes.values()) {
    assert.equal(liste.length,2,piece.nom+' : arête fermée');
    assert.equal(liste[0][1]+liste[1][1],0,piece.nom+' : orientation des arêtes');
  }
  const volumes=new Map();
  piece.tri.forEach((tri,i)=>{
    const k=root(i);
    if(!volumes.has(k))volumes.set(k,{o:tri[0],v:0});
    const c=volumes.get(k),[a,b,d]=tri.slice(0,3).map(v=>sub(v,c.o));
    c.v+=dot(a,cross(b,d))/6;
  });
  for(const c of volumes.values())assert.ok(c.v>0,piece.nom+' : volume extérieur');
}
function verifier(pieces,niveau) {
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
  const noms=new Set(), presentes=new Set();let total=0,lisses=0;
  assert.ok(Array.isArray(pieces)&&pieces.length>0&&pieces.length<=14);
  for(const p of pieces) {
    assert.match(p.nom,/^poste-volant-dalle-.+$/);
    assert.equal(p.groupe,'volant-dalle');assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.ok(mats.has(p.mat));presentes.add(p.mat);
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    assert.ok(Array.isArray(p.tri)&&p.tri.length>0);total+=p.tri.length;
    for(const t of p.tri) {
      assert.equal(t.length,6);
      for(let k=0;k<6;k++) {
        const v=t[k];assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));
        if(k<3)for(let j=0;j<3;j++){min[j]=Math.min(min[j],v[j]);max[j]=Math.max(max[j],v[j]);}
        else assert.ok(Math.abs(Math.hypot(...v)-1)<1e-6,'normale unitaire');
      }
      const f=cross(sub(t[1],t[0]),sub(t[2],t[0])),aire=Math.hypot(...f);
      assert.ok(aire>1e-12,'triangle non dégénéré');
      for(let k=3;k<6;k++)assert.ok(dot(f,t[k])/aire>1e-8,p.nom+' : normale extérieure');
      if(t[3].some((v,j)=>Math.abs(v-t[4][j])>1e-5||Math.abs(v-t[5][j])>1e-5))lisses++;
    }
    verifierVolumes(p);
  }
  assert.ok(total<=(niveau===1?200:1600));assert.equal(total,niveau===1?200:1584);
  assert.ok(lisses>0);for(const mat of [7.125,28,1.125,17])assert.ok(presentes.has(mat));
  assert.equal(presentes.has(29.125),niveau===0,'coutures seulement au LOD proche');
  assert.ok(Math.abs(min[1])<1e-8&&Math.abs(max[1]-.2)<1e-8,'hauteur et sol');
  assert.ok(Math.abs(min[2]+.15)<1e-8&&Math.abs(max[2]-.15)<1e-8,'largeur 30 cm');
  assert.ok(min[0]>=-.035&&max[0]<=.045&&max[0]>.04,'profondeur et moyeu');
  for(const nom of ['carbone','cuir','dalle','alu','rouge','bleu','jaune','vert'])assert.ok(noms.has('poste-volant-dalle-'+nom));
  return total;
}
test('volant-dalle : registre, autonomie, taille et placement',()=>{
  const {ctx,module,creer}=charger();
  assert.deepEqual(Object.keys(ctx.BITUME).sort(),['poste','temoin']);
  assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),['temoin','volant-dalle']);
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  const p=module.placement;
  assert.equal(p.recul.length,2);assert.ok(p.recul.every(Number.isFinite)&&p.recul[0]<=p.recul[1]);
  assert.ok(p.pas>0&&p.rayon>=.15&&p.souplesse===0&&p.raccord===0);
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');
  assert.doesNotMatch(code,/\b(?:Date|document|window|fetch|XMLHttpRequest|WebSocket|Image|require)\b|\bMath\s*\.\s*random|\bimport\s|\bexport\s/);
  verifier(creer(),0);
});
for(const niveau of [0,1])test('volant-dalle : géométrie fermée et budget LOD '+niveau,()=>{
  const {creer}=charger();for(const graine of graines)verifier(creer({graine,niveau}),niveau);
});
test('volant-dalle : déterminisme, saisons neutres, variantes et options intactes',()=>{
  const a=charger(),b=charger();
  for(const niveau of [0,1]) {
    const variantes=new Set();
    for(const graine of graines) {
      const o=Object.freeze({graine,niveau});const h=hash(a.creer(o));variantes.add(h);
      a.creer({graine:999,niveau:1-niveau});
      assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);
      for(const saison of ['printemps','ete','automne','hiver'])assert.equal(hash(a.creer({...o,saison,vent:1})),h);
      assert.deepEqual(o,{graine,niveau});
    }
    assert.ok(variantes.size>1);
  }
});
test('volant-dalle : défauts sûrs et absence de partage mutable',()=>{
  const {creer}=charger(),defaut=hash(creer());
  for(const o of [undefined,null,false,0,'volant',{}])assert.equal(hash(creer(o)),defaut);
  for(const graine of [undefined,null,NaN,Infinity,-Infinity,{},[]])assert.equal(hash(creer({graine})),defaut);
  for(const niveau of [undefined,null,0,-1,2,'1',NaN,Infinity])assert.equal(hash(creer({niveau})),defaut);
  for(const niveau of [0,1]) {
    const a=creer({niveau}),b=creer({niveau}),h=hash(b);
    a[0].couleur[0]=42;a[0].tri[0][0][0]=42;a[0].tri[0][3][0]=42;
    assert.equal(hash(b),h);assert.equal(hash(creer({niveau})),h);
  }
});
