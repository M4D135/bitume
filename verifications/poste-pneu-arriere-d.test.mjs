import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='pneu-arriere-d';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:nom+'.js'});
const graines=[0,1,46,20261214,-17,0xffffffff,'slick arrière',''];
const saisons=['printemps','ete','automne','hiver'];
const empreinte=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
function charger(){
  const interdit=()=>{throw new Error('Dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const contexte=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,
    fetch:interdit,require:interdit,Image:interdit,WebSocket:interdit,XMLHttpRequest:interdit},
    {codeGeneration:{strings:false,wasm:false}});
  script.runInContext(contexte,{timeout:1000});
  assert.equal(contexte.BITUME.temoin,temoin);assert.equal(contexte.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(),[nom,'temoin']);
  return {placement:contexte.BITUME.poste[nom].placement,creer(options){
    contexte.o=options;
    try{return vm.runInContext("BITUME.poste['pneu-arriere-d'].creer(o)",contexte,{timeout:2000});}
    finally{delete contexte.o;}
  }};
}
function verifier(pieces,niveau){
  assert.ok(pieces.length>0&&pieces.length<=14);
  const noms=new Set(),min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
  // La carcasse est répartie en matières contiguës, non dupliquées.
  // Le contrôle des arêtes porte sur le maillage complet, indépendamment des teintes.
  const aretes=new Map(),vertices=new Map();let total=0,volume=0,lisses=0;
  function id(p){const k=JSON.stringify(p);if(!vertices.has(k))vertices.set(k,vertices.size);return vertices.get(k);}
  for(const p of pieces){
    assert.match(p.nom,/^poste-pneu-arriere-d-.+$/);assert.equal(p.groupe,nom);
    assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.mat,7.25);assert.equal(p.couleur.length,3);
    assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));assert.ok(p.tri.length);
    total+=p.tri.length;
    for(const t of p.tri){
      assert.equal(t.length,6);
      for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      const [a,b,c,na,nb,nc]=t,f=cross(sub(b,a),sub(c,a)),aire=Math.hypot(...f);
      assert.ok(aire>1e-12);
      for(const n of [na,nb,nc]){
        assert.ok(Math.abs(Math.hypot(...n)-1)<1e-6);
        assert.ok(dot(f,n)/aire>1e-8, 'normale opposée : '+p.nom);
      }
      if(na.some((v,i)=>Math.abs(v-nb[i])>1e-5))lisses++;
      for(const v of [a,b,c]){
        for(let i=0;i<3;i++){min[i]=Math.min(min[i],v[i]);max[i]=Math.max(max[i],v[i]);}
        assert.ok(Math.hypot(v[0],v[1]-.34)>=.175,'alésage libre');
        assert.ok(Math.hypot(v[0],v[1]-.34)<=.341,'diamètre radial');
      }
      const ids=[a,b,c].map(id);
      for(let i=0;i<3;i++){
        const x=ids[i],y=ids[(i+1)%3],k=Math.min(x,y)+','+Math.max(x,y),sens=x<y?1:-1;
        const e=aretes.get(k)||[0,0];e[0]++;e[1]+=sens;aretes.set(k,e);
      }
      volume+=dot(a,cross(b,c))/6;
    }
  }
  for(const e of aretes.values())assert.deepEqual(e,[2,0],'arête fermée orientée');
  assert.ok(volume>.015&&volume<.080,'volume de gomme creux');assert.ok(lisses>0);
  assert.equal(total,niveau===0?5464:864);assert.ok(total<=(niveau===0?5500:900));
  assert.ok(Math.abs(min[0]+.34)<1e-8&&Math.abs(max[0]-.34)<1e-8,'diamètre 0,68 m');
  assert.ok(Math.abs(min[1])<1e-8&&Math.abs(max[1]-.68)<1e-8,'sol et hauteur');
  assert.ok(Math.abs(min[2]+.22)<1e-8&&Math.abs(max[2]-.22)<1e-8,'largeur 0,44 m');
  return total;
}
test('enveloppe autonome, placement et taille',()=>{
  const {placement,creer}=charger();assert.equal(Buffer.byteLength(source)<=14000,true);
  assert.deepEqual(JSON.parse(JSON.stringify(placement)),{recul:[0,0],pas:.68,souplesse:0,rayon:.34,raccord:0});
  assert.doesNotMatch(source,/\bMath\s*\.\s*random\b|\b(?:document|window|fetch|require|XMLHttpRequest|Date)\b/);
  assert.equal(empreinte(creer()),empreinte(creer({})));
});
for(const niveau of [0,1])test('géométrie, normales, cotes, topologie, budget LOD '+niveau,()=>{
  const {creer}=charger();for(const graine of graines)verifier(creer({graine,niveau}),niveau);
});
test('déterminisme, saisons sans effet sur la gomme, indépendance des instances',()=>{
  const a=charger(),b=charger();
  for(const niveau of [0,1]){
    const hashes=new Set();
    for(const graine of graines){
      const o=Object.freeze({graine,niveau}),p=a.creer(o),h=empreinte(p);hashes.add(h);
      a.creer({graine:112,niveau:1-niveau});
      assert.equal(empreinte(a.creer(o)),h);assert.equal(empreinte(b.creer(o)),h);
      for(const saison of saisons)assert.equal(empreinte(a.creer({...o,saison,vent:.9})),h);
      p[0].couleur[0]=1;p[0].tri[0][0][0]=42;
      assert.equal(empreinte(a.creer(o)),h);
    }
    assert.equal(hashes.size,graines.length);
  }
  for(const graine of [null,NaN,Infinity,-Infinity,{},[]])assert.equal(empreinte(a.creer({graine})),empreinte(a.creer()));
});
