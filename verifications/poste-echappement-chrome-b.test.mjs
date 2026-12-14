import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
const nom='echappement-chrome-b';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source);
const graines=[0,1,46,20261214,-17,0x7fffffff,0xffffffff,'bitume','',NaN];
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
function charger(){
  const interdit=()=>{throw Error('API interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const ctx=vm.createContext({Math:Object.freeze(math),BITUME:{poste:{temoin},temoin},Date:interdit,fetch:interdit,
    Image:interdit,require:interdit,XMLHttpRequest:interdit,WebSocket:interdit,document:undefined},
    {codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});assert.equal(ctx.BITUME.temoin,temoin);assert.equal(ctx.BITUME.poste.temoin,temoin);
  const poste=ctx.BITUME.poste[nom];
  return {poste,ctx,creer(o){ctx.o=o;try{return vm.runInContext('BITUME.poste["'+nom+'"].creer(o)',ctx,{timeout:2000});}finally{delete ctx.o;}}};
}
// Les teintes d'un même tube partagent leurs sommets de frontière : le
// contrôle de fermeture se fait sur l'ensemble, pas sur chaque bande de couleur.
function verifier(ps,niveau){
  assert.ok(ps.length>0&&ps.length<=14);const noms=new Set(),mats=new Set(),aretes=new Map(),vertices=new Map();
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity],parents=[],faces=[];let lisse=0;
  const racine=i=>{while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;};
  const sommet=v=>{const k=JSON.stringify(v);if(!vertices.has(k))vertices.set(k,vertices.size);return vertices.get(k);};
  for(const p of ps){assert.ok(p.nom.startsWith('poste-'+nom+'-'));assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,nom);assert.ok([1.125,1.25,7].includes(p.mat));mats.add(p.mat);
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));assert.ok(p.tri.length);
    for(const tr of p.tri){assert.equal(tr.length,6);const [a,b,c,...ns]=tr;
      for(const v of tr){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      for(const v of [a,b,c])for(let k=0;k<3;k++){min[k]=Math.min(min[k],v[k]);max[k]=Math.max(max[k],v[k]);}
      const f=cross(sub(b,a),sub(c,a)),aire=Math.hypot(...f);assert.ok(aire>1e-12);
      for(const n of ns){assert.ok(Math.abs(Math.hypot(...n)-1)<1e-7);assert.ok(dot(f,n)/aire>1e-7,'normale extérieure '+p.nom);}
      if(ns[0].some((v,i)=>Math.abs(v-ns[1][i])>1e-5))lisse++;
      const i=faces.length;parents.push(i);faces.push(tr);const ids=[a,b,c].map(sommet);
      for(let j=0;j<3;j++){const u=ids[j],v=ids[(j+1)%3],k=Math.min(u,v)+','+Math.max(u,v),sens=u<v?1:-1;
        if(!aretes.has(k))aretes.set(k,[]);const es=aretes.get(k);if(es.length)parents[racine(i)]=racine(es[0].i);es.push({i,sens});}
    }
  }
  for(const es of aretes.values()){assert.equal(es.length,2,'surface fermée');assert.equal(es[0].sens+es[1].sens,0,'orientation cohérente');}
  const volumes=new Map();faces.forEach(([a,b,c],i)=>{const k=racine(i);volumes.set(k,(volumes.get(k)||0)+dot(a,cross(b,c))/6);});
  for(const v of volumes.values())assert.ok(v>0,'volume orienté vers extérieur');
  assert.equal(volumes.size,niveau===0?12:6,'deux tubes, colliers, fixations et cordons');
  assert.equal(mats.size,3);assert.ok(lisse>100);assert.ok(noms.has('poste-'+nom+'-suie'));
  assert.ok(noms.has('poste-'+nom+'-bleu'));assert.ok(noms.has('poste-'+nom+'-collier'));
  assert.ok(faces.length<=(niveau===0?4500:700));assert.equal(faces.length,niveau===0?4432:688);
  assert.ok(max[0]-min[0]>=.58&&max[0]-min[0]<=.63,'longueur environ 60 cm');
  assert.ok(max[2]-min[2]>=.28&&max[2]-min[2]<=.36,'largeur deux conduits');
  assert.ok(Math.abs(min[1])<1e-10&&max[1]>.10&&max[1]<.16,'sol et hauteur');
  return faces.length;
}
test('registre, placement et autonomie',()=>{
  const {poste,ctx,creer}=charger();assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),[nom,'temoin'].sort());
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);const p=poste.placement;
  assert.equal(p.recul.length,2);assert.ok(p.recul[0]>=0&&p.recul[1]>=p.recul[0]);assert.ok(p.pas>0&&p.rayon>0);
  assert.equal(p.souplesse,0);assert.equal(p.raccord,0);assert.equal(hash(creer()),hash(creer({})));
});
for(const niveau of [0,1])test('géométrie, cotes, normales et budget niveau '+niveau,()=>{
  const {creer}=charger();for(const graine of graines)verifier(creer({graine,niveau}),niveau);
});
test('graine déterministe, saisons invariantes, LOD stable, appels indépendants',()=>{
  const a=charger(),b=charger();for(const niveau of [0,1]){
    const signatures=new Set();for(const graine of graines.slice(0,-1)){
      const o=Object.freeze({graine,niveau}),ps=a.creer(o),h=hash(ps);signatures.add(h);
      a.creer({graine:'intercalaire',niveau:1-niveau});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);
      for(const saison of ['printemps','ete','automne','hiver'])assert.equal(hash(a.creer({...o,saison,vent:1})),h);
      ps[0].couleur[0]=0;ps[0].tri[0][0][0]=42;assert.equal(hash(a.creer(o)),h);
    }assert.equal(signatures.size,graines.length-1);
  }
  assert.equal(hash(a.creer({graine:NaN})),hash(a.creer()));
});
