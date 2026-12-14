import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='ponton-radiateur-e';
const source=readFileSync(new URL('../src/poste/ponton-radiateur-e.js',import.meta.url),'utf8');
const script=new vm.Script(source);
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const graines=[0,1,46,-17,0xffffffff,20261214,'ponton',''];
const matieres=new Set([1.125,1.25,7,7.125,7.25,7.375,16,17,18.125,23,27,26,28,29.125]);
function charger(){
  const interdit=()=>{throw new Error('dépendance interdite')};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const contexte=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,
    fetch:interdit,Image:interdit,require:interdit,XMLHttpRequest:interdit,WebSocket:interdit,
    performance:Object.freeze({now:interdit}),crypto:Object.freeze({getRandomValues:interdit})},
    {codeGeneration:{strings:false,wasm:false}});
  script.runInContext(contexte,{timeout:1000});
  assert.equal(contexte.BITUME.temoin,temoin);assert.equal(contexte.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(),[nom,'temoin'].sort());
  return contexte.BITUME.poste[nom];
}
function ferme(tris){
  const edges=new Map(),vertices=new Map();let volume=0;
  const id=p=>{const k=JSON.stringify(p);if(!vertices.has(k))vertices.set(k,vertices.size);return vertices.get(k);};
  for(const [a,b,c] of tris){
    volume+=dot(a,cross(b,c))/6;
    const ids=[a,b,c].map(id);
    for(let i=0;i<3;i++){
      const u=ids[i],v=ids[(i+1)%3],k=Math.min(u,v)+':'+Math.max(u,v);
      const e=edges.get(k)||[0,0];e[0]++;e[1]+=u<v?1:-1;edges.set(k,e);
    }
  }
  for(const [k,e] of edges){assert.equal(e[0],2,'arête fermée '+k);assert.equal(e[1],0,'orientation '+k);}
  assert.ok(volume>0,'volume orienté vers extérieur');
}
function verifier(pieces,niveau){
  assert.ok(pieces.length>0&&pieces.length<=14);let total=0,lisses=0;
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity],noms=new Set();
  const coque=[],interieur=[];
  for(const p of pieces){
    assert.match(p.nom,/^poste-ponton-radiateur-e-.+$/);assert.equal(p.groupe,nom);
    assert.ok(!noms.has(p.nom));noms.add(p.nom);assert.ok(matieres.has(p.mat));
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    assert.ok(p.tri.length);total+=p.tri.length;
    if(/-(rouge|creme|conduit|levre)$/.test(p.nom))coque.push(...p.tri);
    else {interieur.push(...p.tri);ferme(p.tri);}
    for(const t of p.tri){
      assert.equal(t.length,6);
      for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      for(const v of t.slice(0,3))for(let k=0;k<3;k++){min[k]=Math.min(min[k],v[k]);max[k]=Math.max(max[k],v[k]);}
      const [a,b,c,...ns]=t,f=cross(sub(b,a),sub(c,a)),aire=Math.hypot(...f);
      assert.ok(aire>1e-12,'triangle non dégénéré');
      for(const n of ns){assert.ok(Math.abs(Math.hypot(...n)-1)<1e-6);assert.ok(dot(f,n)/aire>1e-8);}
      if(ns[0].some((v,i)=>Math.abs(v-ns[1][i])>1e-5))lisses++;
    }
  }
  // La coque multicolore est un seul volume fermé, partagé entre matières.
  ferme(coque);assert.ok(lisses>0);
  for(const suffixe of ['rouge','creme','conduit','levre','cadre','faisceau','ailettes'])assert.ok(noms.has('poste-'+nom+'-'+suffixe));
  assert.equal(total,niveau===0?2104:372);assert.ok(total<=(niveau===0?2500:400));
  assert.ok(Math.abs(max[0]-min[0]-1.1)<1e-9);assert.ok(Math.abs(min[1])<1e-9);
  assert.ok(max[1]>=.33&&max[1]<.335);assert.ok(max[2]-min[2]>.44&&max[2]-min[2]<.49);
  for(const extremite of [-.55,.55]){
    const verts=coque.flatMap(t=>t.slice(0,3)).filter(p=>Math.abs(p[0]-extremite)<1e-9);
    const cy=extremite>0?.17:.12,cz=extremite>0?0:-.045;
    assert.ok(verts.length>20);assert.ok(verts.every(v=>Math.hypot(v[1]-cy,v[2]-cz)>.06),'bouche ouverte');
  }
  const fins=pieces.filter(p=>/ailettes/.test(p.nom)).flatMap(p=>p.tri);
  assert.equal(fins.length,(niveau===0?38:8)*12);
  assert.ok(fins.flatMap(t=>t.slice(0,3)).every(v=>v[0]>.24&&v[0]<.39),'radiateur en retrait');
  assert.ok(interieur.length>0);return total;
}
test('registre, taille et placement',()=>{
  const module=charger(),p=module.placement;
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  assert.deepEqual(Array.from(p.recul),[0,0]);assert.ok(p.pas>=1.1&&p.rayon>=.6);assert.equal(p.souplesse,0);assert.equal(p.raccord,0);
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');
  assert.doesNotMatch(code,/\b(?:document|window|fetch|Image|Date|require|XMLHttpRequest|WebSocket)\b|Math\s*\.\s*random|\bimport\s*\(/);
});
for(const niveau of [0,1])test('géométrie, normales, cotes, fermeture et budget LOD '+niveau,()=>{
  const m=charger();for(const graine of graines)verifier(m.creer({graine,niveau}),niveau);
});
test('déterminisme, saisons et appels intercalés',()=>{
  const a=charger(),b=charger();for(const niveau of [0,1]){
    for(const graine of graines){const o=Object.freeze({graine,niveau});const ref=hash(a.creer(o));
      a.creer({graine:999,niveau:1-niveau});assert.equal(hash(a.creer(o)),ref);assert.equal(hash(b.creer(o)),ref);
      for(const saison of ['printemps','ete','automne','hiver'])assert.equal(hash(a.creer({...o,saison,vent:1})),ref);
    }
    assert.notEqual(hash(a.creer({graine:1,niveau})),hash(a.creer({graine:2,niveau})));
  }
  const ref=hash(a.creer());for(const o of [undefined,null,{},false,0,{graine:NaN},{niveau:'1'},{graine:Infinity}])assert.equal(hash(a.creer(o)),ref);
});
test('créations indépendantes',()=>{
  const m=charger();for(const niveau of [0,1]){const a=m.creer({niveau}),b=m.creer({niveau}),ref=hash(b);a[0].couleur[0]=99;a[0].tri[0][0][0]=99;a[0].tri[0][3][0]=99;assert.equal(hash(b),ref);assert.equal(hash(m.creer({niveau})),ref);}
});
