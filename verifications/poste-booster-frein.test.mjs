import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source=readFileSync(new URL('../src/poste/booster-frein.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/booster-frein.js'});
const graines=[0,1,46,20261214,-17,0xffffffff,'atelier','',NaN,Infinity];
const saisons=['printemps','ete','automne','hiver'];
const matieres=new Set([1.125,1.25,7,7.125,7.25,7.375,16,17,18.125,23,26,27,28,29.125]);
const empreinte=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
function charger() {
  const interdit=nom=>()=>{throw new Error('Dépendance interdite : '+nom);};
  const math=Object.create(Math);
  Object.defineProperty(math,'random',{value:interdit('Math.random')});
  const temoin=Object.freeze({intact:true});
  const contexte=vm.createContext({Math:Object.freeze(math),BITUME:{poste:{temoin},temoin},
    Date:interdit('Date'),performance:{now:interdit('performance.now')},
    fetch:interdit('fetch'),XMLHttpRequest:interdit('XHR'),Image:interdit('Image'),
    require:interdit('require'),setTimeout:interdit('setTimeout')},
    {codeGeneration:{strings:false,wasm:false}});
  script.runInContext(contexte,{timeout:1000});
  assert.equal(contexte.BITUME.temoin,temoin);
  assert.equal(contexte.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(),['booster-frein','temoin']);
  const module=contexte.BITUME.poste['booster-frein'];
  return {module,creer(options){
    contexte.optionsDeTest=options;
    try{return vm.runInContext("BITUME.poste['booster-frein'].creer(optionsDeTest)",contexte,{timeout:2000});}
    finally{delete contexte.optionsDeTest;}
  }};
}
// Vérifier les arêtes indépendamment des normales aux plis et le volume de
// chaque composante : détecte les trous, les faces inversées et les doublons.
function verifierVolumes(p) {
  const edges=new Map(),parents=p.tri.map((_,i)=>i);
  const root=i=>{while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;};
  p.tri.forEach((t,i)=>{
    const v=t.slice(0,3).map(x=>JSON.stringify(x));
    for(let j=0;j<3;j++) {
      const a=v[j],b=v[(j+1)%3],sens=a<b?1:-1,k=a<b?a+'|'+b:b+'|'+a;
      if(!edges.has(k))edges.set(k,[]);
      const e=edges.get(k);
      if(e.length)parents[root(i)]=root(e[0].i);
      e.push({i,sens});
    }
  });
  for(const e of edges.values()) {
    assert.equal(e.length,2,p.nom+' : arête fermée');
    assert.equal(e[0].sens+e[1].sens,0,p.nom+' : orientation');
  }
  const volumes=new Map();
  p.tri.forEach((t,i)=>{
    const k=root(i);
    if(!volumes.has(k))volumes.set(k,{o:t[0],v:0});
    const v=volumes.get(k),[a,b,c]=t.slice(0,3).map(x=>sub(x,v.o));
    v.v+=dot(a,cross(b,c))/6;
  });
  for(const {v} of volumes.values())assert.ok(v>0,p.nom+' : volume orienté');
}
function verifier(pieces,niveau) {
  assert.ok(Array.isArray(pieces)&&pieces.length>0&&pieces.length<=14);
  const noms=new Set(),min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
  let triangles=0,lisses=0;
  for(const p of pieces) {
    assert.match(p.nom,/^poste-booster-frein-.+$/);
    assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,'booster-frein');assert.ok(matieres.has(p.mat));
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(x=>Number.isFinite(x)&&x>=0&&x<=1));
    assert.ok(p.tri.length>0);triangles+=p.tri.length;
    for(const t of p.tri) {
      assert.equal(t.length,6);
      for(const [i,v] of t.entries()) {
        assert.ok(Array.isArray(v)&&v.length===3&&v.every(Number.isFinite),p.nom+' : vecteur fini');
        if(i<3)for(let k=0;k<3;k++){min[k]=Math.min(min[k],v[k]);max[k]=Math.max(max[k],v[k]);}
        else assert.ok(Math.abs(Math.hypot(...v)-1)<1e-6,p.nom+' : normale unitaire');
      }
      const [a,b,c,...ns]=t,f=cross(sub(b,a),sub(c,a)),aire=Math.hypot(...f);
      assert.ok(aire>1e-12,p.nom+' : triangle non dégénéré');
      for(const n of ns)assert.ok(dot(f,n)/aire>1e-8,p.nom+' : normale extérieure');
      if(ns[0].some((v,i)=>Math.abs(v-ns[1][i])>1e-5))lisses++;
    }
    verifierVolumes(p);
  }
  assert.equal(triangles,niveau===0?900:120);
  assert.ok(lisses>0);
  for(const nom of ['coquilles','membrane','commande',...(niveau===0?['came','durite','raccord','suintement']:[])])
    assert.ok(noms.has('poste-booster-frein-'+nom),nom+' présent');
  assert.ok(Math.abs(min[1])<1e-9,'sol y=0');
  assert.ok(Math.abs(max[1]-.25)<1e-9,'diamètre vertical 250 mm');
  assert.ok(Math.abs(max[2]-min[2]-.25)<1e-9,'diamètre transversal 250 mm');
  assert.ok(min[0]>=-.13&&max[0]<=.11&&max[0]-min[0]>=.15,'enveloppe axiale');
  const membrane=pieces.find(p=>p.nom.endsWith('-membrane'));
  assert.equal(membrane.mat,7.25);
  assert.ok(membrane.tri.every(t=>t.slice(0,3).every(v=>Math.abs(v[0])<=.002000001)),'membrane interne de 4 mm');
}

test('module autonome, placement et limite du fichier',()=>{
  const {module,creer}=charger(),p=module.placement;
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  assert.ok(p.recul.length===2&&p.recul.every(Number.isFinite)&&p.recul[0]>=0&&p.recul[0]<=p.recul[1]);
  assert.ok(p.pas>0&&p.rayon>=.125&&p.souplesse===0&&p.raccord===0);
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');
  assert.doesNotMatch(code,/\bMath\s*\.\s*random|\b(?:Date|document|window|fetch|XMLHttpRequest|Image|require)\b/);
  verifier(creer(),0);
});
for(const niveau of [0,1])test('géométrie, normales, budget et cotes LOD '+niveau,()=>{
  const {creer}=charger();
  for(const graine of graines)verifier(creer({graine,niveau}),niveau);
});
test('déterminisme, saisons neutres, repli et absence de tableaux partagés',()=>{
  const a=charger(),b=charger();
  for(const niveau of [0,1])for(const graine of graines) {
    const o=Object.freeze({niveau,graine}),attendu=empreinte(a.creer(o));
    a.creer({graine:'intercalée',niveau:1-niveau});
    assert.equal(empreinte(b.creer(o)),attendu);
    for(const saison of saisons)assert.equal(empreinte(a.creer({...o,saison,vent:1})),attendu);
    const copie=a.creer(o);copie[0].couleur[0]=42;copie[0].tri[0][0][0]=42;
    assert.equal(empreinte(a.creer(o)),attendu);
  }
  assert.equal(empreinte(a.creer(null)),empreinte(a.creer({graine:NaN,niveau:'1'})));
  assert.notEqual(empreinte(a.creer({graine:1})),empreinte(a.creer({graine:2})));
});
