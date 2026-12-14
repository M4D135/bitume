import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='silentbloc-usure';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/'+nom+'.js'});
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const near=(a,b,tol=1e-8)=>Math.abs(a-b)<tol;
const graines=[0,1,177,20261214,-17,0x7fffffff,0xffffffff,'silentbloc','',...Array.from({length:64},(_,i)=>i*7919)];
function charger(){
  const interdit=()=>{throw new Error('Dépendance interdite');};
  const math=Object.create(Math); Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const c=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,
    fetch:interdit,require:interdit,Image:interdit,XMLHttpRequest:interdit,WebSocket:interdit,
    performance:{now:interdit},crypto:{getRandomValues:interdit}}, {codeGeneration:{strings:false,wasm:false}});
  script.runInContext(c,{timeout:1000});
  assert.equal(c.BITUME.temoin,temoin); assert.equal(c.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(c.BITUME.poste).sort(),[nom,'temoin']);
  return c.BITUME.poste[nom];
}
// Vérifier l'assemblage entier, car gomme/fissure et métal/piqûres
// partagent des arêtes à travers les frontières de matières.
function verifier(pieces,niveau){
  assert.ok(pieces.length>=3&&pieces.length<=14);
  const noms=new Set(), aretes=new Map(), sommets=new Map(), parents=[], faces=[];
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
  const racine=i=>{while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;};
  const id=p=>{const k=JSON.stringify(p);if(!sommets.has(k))sommets.set(k,sommets.size);return sommets.get(k);};
  let lisses=0;
  for(const p of pieces){
    assert.match(p.nom,/^poste-silentbloc-usure-.+$/);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,nom); assert.ok([7,7.25,1.125].includes(p.mat));
    assert.equal(p.couleur.length,3); assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    assert.ok(p.tri.length>0);
    for(const t of p.tri){
      assert.equal(t.length,6);
      for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      const [a,b,c,...ns]=t, f=cross(sub(b,a),sub(c,a)), aire=Math.hypot(...f);
      assert.ok(aire>1e-12,'triangle non dégénéré');
      for(const n of ns){assert.ok(near(Math.hypot(...n),1,1e-6));assert.ok(dot(f,n)/aire>1e-8,'normale extérieure');}
      if(ns[0].some((v,i)=>!near(v,ns[1][i],1e-5)))lisses++;
      for(const v of [a,b,c])for(let i=0;i<3;i++){min[i]=Math.min(min[i],v[i]);max[i]=Math.max(max[i],v[i]);}
      const ids=[a,b,c].map(id), tId=faces.length; parents.push(tId); faces.push([a,b,c]);
      for(let i=0;i<3;i++){
        const u=ids[i],v=ids[(i+1)%3], k=Math.min(u,v)+','+Math.max(u,v),sens=u<v?1:-1;
        if(!aretes.has(k))aretes.set(k,[]);
        const l=aretes.get(k);if(l.length)parents[racine(tId)]=racine(l[0][0]);l.push([tId,sens]);
      }
    }
  }
  for(const l of aretes.values()){assert.equal(l.length,2,'arête fermée');assert.equal(l[0][1]+l[1][1],0,'orientation cohérente');}
  const volumes=new Map();
  faces.forEach(([a,b,c],i)=>{const r=racine(i);volumes.set(r,(volumes.get(r)||0)+dot(a,cross(b,c))/6);});
  for(const v of volumes.values())assert.ok(v>0,'volume orienté vers extérieur');
  assert.equal(volumes.size,niveau===0?3:1);
  assert.ok(lisses>0); assert.ok(faces.length<=(niveau===0?800:100));
  assert.ok(near(min[1],0)); assert.ok(near(max[1],.044));
  assert.ok(near(min[0],-.019)&&near(max[0],.019));
  assert.ok(min[2]>=-.02200001&&max[2]<=.02200001);
  const points=s=>pieces.filter(p=>s.some(n=>p.nom.endsWith('-'+n))).flatMap(p=>p.tri.flatMap(t=>t.slice(0,3)));
  const rayon=p=>Math.hypot(p[1]-.0235,p[2]+.0008);
  const gomme=points(['gomme','dechirure']),douille=points(['douille']);
  assert.ok(gomme.some(p=>near(rayon(p),.012)),'alésage gomme 24 mm');
  assert.ok(douille.some(p=>near(rayon(p),.009)),'douille 18 mm');
  assert.ok(near(.012-.009,.003),'jeu radial nominal 3 mm');
  assert.ok(gomme.some(p=>near(Math.hypot(p[1]-.022,p[2]),.020)),'gomme diamètre nominal 40 mm');
  if(niveau===0){
    assert.equal(pieces.find(p=>p.nom.endsWith('-oxydation')).tri.length,4,'quatre fonds de piqûres');
    assert.ok(points(['dechirure']).some(p=>p[0]>.005&&p[0]<.010),'fissure en creux');
  }
  return faces.length;
}
test('module autonome, format, placement et taille',()=>{
  const p=charger();assert.equal(typeof p.creer,'function');assert.equal(p.placement.souplesse,0);
  assert.ok(p.placement.rayon>=.022&&p.placement.pas>0&&p.placement.raccord===0);
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  assert.doesNotMatch(source.replace(/\/\/[^\n]*/g,''),/\b(?:Math\.random|Date|document|window|fetch|require|Image|XMLHttpRequest|WebSocket)\b/);
  assert.equal(hash(p.creer()),hash(p.creer({})));verifier(p.creer(),0);
});
for(const niveau of [0,1])test('géométrie, normales, cotes, fissures, volumes et budget LOD '+niveau,()=>{
  const p=charger();for(const graine of graines)verifier(p.creer({graine,niveau}),niveau);
});
test('déterminisme, saisons inertes, options invalides et variantes',()=>{
  const p=charger(),q=charger();
  for(const niveau of [0,1]){
    const o=Object.freeze({graine:'triangle',niveau}), attendu=hash(p.creer(o));
    for(const saison of ['printemps','ete','automne','hiver']){
      p.creer({graine:3,niveau:1-niveau});assert.equal(hash(p.creer({...o,saison,vent:.9})),attendu);
    }
    assert.equal(hash(q.creer(o)),attendu);
    assert.ok(new Set(graines.map(graine=>hash(p.creer({graine,niveau})))).size>1);
    const a=p.creer(o),b=p.creer(o);a[0].couleur[0]=42;a[0].tri[0][0][0]=42;
    assert.equal(hash(b),attendu);assert.equal(hash(p.creer(o)),attendu);
  }
  const defaut=hash(p.creer());
  for(const graine of [null,NaN,Infinity,-Infinity,{},[]])assert.equal(hash(p.creer({graine})),defaut);
  for(const options of [null,0,false,'x',undefined])assert.equal(hash(p.creer(options)),defaut);
  for(const niveau of [null,-1,2,'1',NaN,Infinity])assert.equal(hash(p.creer({niveau})),defaut);
});
