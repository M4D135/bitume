import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='pare-brise-fume-b';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source);
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const graines=[0,1,46,20261214,-17,0xffffffff,'cockpit','',NaN,Infinity];
const saisons=['printemps','ete','automne','hiver'];
const matieres=new Set([1.125,1.25,7,7.125,7.25,7.375,16,17,18.125,23,27,26,28,29.125]);
function charger(){
  const interdit=()=>{throw Error('dépendance interdite');};
  const math=Object.create(Math);
  Object.defineProperty(math,'random',{value:interdit});
  const temoin={intact:true};
  const c=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,fetch:interdit,
    Image:interdit,require:interdit,document:undefined,window:undefined}, {codeGeneration:{strings:false,wasm:false}});
  script.runInContext(c,{timeout:1000});
  assert.equal(c.BITUME.temoin,temoin);
  assert.equal(c.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(c.BITUME.poste).sort(),[nom,'temoin']);
  return {poste:c.BITUME.poste[nom],creer(options){
    c.options=options;
    try{return vm.runInContext(`BITUME.poste['${nom}'].creer(options)`,c,{timeout:2000});}
    finally{delete c.options;}
  }};
}
// Vérifie chaque arête, chaque composante fermée et son volume signé.
function volumes(piece){
  const pts=new Map(),edges=new Map(),parent=piece.tri.map((_,i)=>i);
  const root=i=>{while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i];}return i;};
  const id=p=>{const k=JSON.stringify(p);if(!pts.has(k))pts.set(k,pts.size);return pts.get(k);};
  piece.tri.forEach((tri,i)=>{
    const t=tri.slice(0,3).map(id);
    for(let j=0;j<3;j++){
      const a=t[j],b=t[(j+1)%3],k=Math.min(a,b)+','+Math.max(a,b),sens=a<b?1:-1;
      if(!edges.has(k))edges.set(k,[]);
      const e=edges.get(k);if(e.length)parent[root(i)]=root(e[0][0]);e.push([i,sens]);
    }
  });
  for(const e of edges.values()){
    assert.equal(e.length,2,piece.nom+' arête fermée');assert.equal(e[0][1]+e[1][1],0,piece.nom+' orientation');
  }
  const v=new Map();
  piece.tri.forEach((tri,i)=>{
    const k=root(i);if(!v.has(k))v.set(k,{o:tri[0],s:0});
    const q=v.get(k),[a,b,c]=tri.slice(0,3).map(p=>sub(p,q.o));q.s+=dot(a,cross(b,c))/6;
  });
  for(const q of v.values())assert.ok(q.s>0,piece.nom+' volume positif');
  return v.size;
}
function verifier(pieces,niveau){
  assert.ok(pieces.length>=4&&pieces.length<=14);
  const noms=new Set(),min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
  let total=0,lisses=0;
  for(const p of pieces){
    assert.ok(p.nom.startsWith('poste-'+nom+'-')&&!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,nom);assert.ok(matieres.has(p.mat));
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    assert.ok(p.tri.length);total+=p.tri.length;
    for(const t of p.tri){
      assert.equal(t.length,6);
      for(let j=0;j<6;j++){
        assert.equal(t[j].length,3);assert.ok(t[j].every(Number.isFinite));
        if(j<3)for(let k=0;k<3;k++){min[k]=Math.min(min[k],t[j][k]);max[k]=Math.max(max[k],t[j][k]);}
        else assert.ok(Math.abs(Math.hypot(...t[j])-1)<1e-6);
      }
      const f=cross(sub(t[1],t[0]),sub(t[2],t[0])),aire=Math.hypot(...f);
      assert.ok(aire>1e-12,p.nom+' triangle dégénéré');
      for(const n of t.slice(3))assert.ok(dot(f,n)/aire>1e-8,p.nom+' normale sortante');
      if(Math.hypot(...sub(t[3],t[4]))>1e-5)lisses++;
    }
    const attendu=/(sept-vis|rondelles|fentes)$/.test(p.nom)?7:1;
    assert.equal(volumes(p),attendu,p.nom+' composantes');
  }
  for(const suffixe of ['ecran-fume','chant-arrondi','joint-noir','sept-vis'])assert.ok(noms.has('poste-'+nom+'-'+suffixe));
  assert.ok(lisses>0);assert.ok(total<=(niveau===1?350:2200));
  assert.ok(Math.abs(min[1])<1e-9);assert.ok(Math.abs(max[1]-.14)<1e-7);
  assert.ok(Math.abs(max[2]-min[2]-.55)<1e-7);
  assert.ok(max[0]-min[0]>.20&&max[0]-min[0]<.26);
  return total;
}
test('enveloppe autonome, taille et placement',()=>{
  const {poste,creer}=charger();assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  const p=poste.placement;assert.equal(p.recul.length,2);assert.ok(p.recul[0]<=p.recul[1]);
  assert.equal(p.souplesse,0);assert.equal(p.raccord,0);assert.ok(p.rayon>=.275&&p.pas>0);
  verifier(creer(),0);assert.equal(hash(creer()),hash(creer({})));
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');
  assert.doesNotMatch(code,/\b(?:Math\s*\.\s*random|Date|document|window|fetch|Image|require)\b/);
});
for(const niveau of [0,1])test('géométrie, volumes, normales, cotes, budget LOD '+niveau,()=>{
  const {creer}=charger();for(const graine of graines)verifier(creer({graine,niveau}),niveau);
});
test('déterminisme, diversité, paramètres invalides et LOD',()=>{
  const a=charger(),b=charger();
  for(const niveau of [0,1]){
    const empreintes=new Set();
    for(const graine of graines.slice(0,8)){
      const o=Object.freeze({graine,niveau}),attendu=hash(a.creer(o));empreintes.add(attendu);
      a.creer({graine:77,niveau:1-niveau});assert.equal(hash(a.creer(o)),attendu);assert.equal(hash(b.creer(o)),attendu);
    }
    assert.equal(empreintes.size,8);
  }
  for(const graine of [null,NaN,Infinity,-Infinity,{},[]])assert.equal(hash(a.creer({graine})),hash(a.creer()));
  for(const o of [null,false,0,'cockpit'])assert.equal(hash(a.creer(o)),hash(a.creer()));
  assert.ok(verifier(a.creer({niveau:1}),1)<verifier(a.creer({niveau:0}),0));
});
test('saisons et vent invariants pour une pièce mécanique ; aucun état partagé',()=>{
  const {creer}=charger();
  for(const niveau of [0,1]){
    const o={graine:46,niveau};const ref=hash(creer(o));
    for(const saison of saisons)for(const vent of [0,1])assert.equal(hash(creer({...o,saison,vent})),ref);
    const a=creer(o),b=creer(o);a[0].couleur[0]=42;a[0].tri[0][0][0]=42;a[0].tri[0][3][0]=42;
    assert.equal(hash(b),ref);assert.equal(hash(creer(o)),ref);
  }
});
