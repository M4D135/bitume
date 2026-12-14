import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
const nom='tronc-hetre-c';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source);
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const graines=[0,1,-17,456,20261214,0xffffffff,'futaie',''];
function charger(){
  const interdit=()=>{throw Error('dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const contexte=vm.createContext({BITUME:{poste:{temoin:1}},Math:math,Date:interdit,fetch:interdit,require:interdit},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(contexte,{timeout:1000});
  assert.equal(contexte.BITUME.poste.temoin,1);
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(),['temoin',nom].sort());
  const poste=contexte.BITUME.poste[nom];
  return {poste,creer:o=>poste.creer(o)};
}
function verifier(pieces,niveau){
  assert.ok(pieces.length>0&&pieces.length<=14);
  const noms=new Set(), aretes=new Map(), pts=new Map();
  let nb=0,volume=0,minY=Infinity,maxY=-Infinity,rayon=0,lisses=0,nbMousse=0;
  const id=p=>{const k=JSON.stringify(p);if(!pts.has(k))pts.set(k,pts.size);return pts.get(k);};
  for(const p of pieces){
    assert.ok(p.nom.startsWith('poste-'+nom+'-')&&!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,nom);assert.ok([26,27].includes(p.mat));
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(x=>Number.isFinite(x)&&x>=0&&x<=1));
    assert.ok(p.tri.length);nb+=p.tri.length;
    for(const t of p.tri){
      assert.equal(t.length,6);
      for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      const [a,b,c,na,nn,nc]=t,f=cross(sub(b,a),sub(c,a)),aire=Math.hypot(...f);
      assert.ok(aire>1e-12);
      for(const n of [na,nn,nc]){assert.ok(Math.abs(Math.hypot(...n)-1)<1e-6);assert.ok(dot(f,n)/aire>0);}
      if(Math.hypot(...sub(na,nn))>1e-5)lisses++;
      for(const v of [a,b,c]){
        minY=Math.min(minY,v[1]);maxY=Math.max(maxY,v[1]);rayon=Math.max(rayon,Math.hypot(v[0],v[2]));
        if(p.mat===27){assert.ok(v[0]>0&&v[1]<.7,'mousse au nord du pied');nbMousse++;}
      }
      volume+=dot(a,cross(b,c))/6;
      const ids=[a,b,c].map(id);
      for(let j=0;j<3;j++){const u=ids[j],v=ids[(j+1)%3],k=Math.min(u,v)+','+Math.max(u,v);const e=aretes.get(k)||[0,0];e[0]++;e[1]+=u<v?1:-1;aretes.set(k,e);}
    }
  }
  // La peau porte plusieurs pigments; fermeture vérifiée sur l'ensemble.
  for(const e of aretes.values())assert.deepEqual(e,[2,0]);
  assert.ok(volume>.7&&volume<1.6);assert.ok(nbMousse>0&&lisses>0);
  assert.equal(minY,0);assert.equal(maxY,5);assert.ok(rayon<.48&&rayon>.28);
  assert.equal(nb,niveau===1?380:2380);
  assert.ok(nb<=(niveau===1?400:2500));
  // Diamètre nominal à hauteur de poitrine (anneau y=1,3 m).
  const anneau=[...pts.keys()].map(JSON.parse).filter(v=>v[1]===1.3);
  const xs=anneau.map(v=>v[0]),zs=anneau.map(v=>v[2]);
  for(const d of [Math.max(...xs)-Math.min(...xs),Math.max(...zs)-Math.min(...zs)]) assert.ok(d>.50&&d<.59);
}
test('enveloppe, placement et source autonome',()=>{
  const {poste}=charger();assert.equal(poste.placement.souplesse,0);assert.equal(poste.placement.raccord,0);assert.equal(poste.placement.rayon,.48);
  assert.ok(poste.placement.recul[0]>=0&&poste.placement.recul[1]>=poste.placement.recul[0]&&poste.placement.pas>0);
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);assert.doesNotMatch(source,/Math\.random\s*\(|\bDate\s*\(|\b(?:fetch|require)\s*\(/);
});
for(const niveau of [0,1])test('géométrie et budget LOD '+niveau,()=>{
  const {creer}=charger();for(const graine of graines)verifier(creer({graine,niveau}),niveau);
});
test('saisons : mousse pérenne, pigments saisonniers, défaut automne',()=>{
  const {creer}=charger();for(const niveau of [0,1]){
    const s=['printemps','ete','automne','hiver'].map(saison=>creer({graine:456,niveau,saison}));
    assert.equal(new Set(s.map(hash)).size,4);assert.equal(new Set(s.map(p=>hash(p.map(x=>x.tri)))).size,1);
    assert.equal(hash(s[2]),hash(creer({graine:456,niveau})));assert.equal(hash(s[2]),hash(creer({graine:456,niveau,saison:'inconnue'})));
  }
});
test('déterminisme, graines, paramètres invalides et indépendance',()=>{
  const a=charger(),b=charger();for(const niveau of [0,1]){
    const signatures=[];for(const graine of graines){const o=Object.freeze({graine,niveau}),p=a.creer(o),h=hash(p);signatures.push(h);a.creer({graine:42,niveau:1-niveau});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);p[0].tri[0][0][0]=42;assert.equal(hash(a.creer(o)),h);}
    assert.equal(new Set(signatures).size,graines.length);
  }
  const h=hash(a.creer());for(const o of [null,false,{}, {graine:NaN},{graine:Infinity},{niveau:'1'},{niveau:NaN}])assert.equal(hash(a.creer(o)),h);
});
