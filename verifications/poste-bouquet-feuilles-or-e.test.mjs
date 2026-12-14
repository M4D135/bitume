import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
const nom='bouquet-feuilles-or-e';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source);
const graines=[0,1,46,20261214,-17,0x7fffffff,0xffffffff,'érable',''];
const saisons=['printemps','ete','automne','hiver'];
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
function charger(){
  const interdit=()=>{throw Error('dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const ctx=vm.createContext({BITUME:{poste:{temoin}},Math:Object.freeze(math),Date:interdit,fetch:interdit,require:interdit,Image:interdit,WebSocket:interdit},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});
  assert.equal(ctx.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),[nom,'temoin'].sort());
  return {placement:ctx.BITUME.poste[nom].placement,creer(o){ctx.options=o;return vm.runInContext('BITUME.poste["'+nom+'"].creer(options)',ctx,{timeout:2000});}};
}
function verifier(piece){
  const sommets=new Map(), aretes=new Map(), parent=piece.tri.map((_,i)=>i);
  const racine=i=>{while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i];}return i;};
  const id=p=>{const k=JSON.stringify(p);if(!sommets.has(k))sommets.set(k,sommets.size);return sommets.get(k);};
  let lisses=0;
  piece.tri.forEach((tri,i)=>{
    assert.equal(tri.length,6);
    for(const v of tri){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
    const [a,b,c,...ns]=tri, f=cross(sub(b,a),sub(c,a)), aire=Math.hypot(...f);
    assert.ok(aire>1e-12);
    for(const n of ns){assert.ok(Math.abs(Math.hypot(...n)-1)<1e-8);assert.ok(dot(f,n)/aire>0);}
    if(ns.some(n=>Math.hypot(...sub(n,ns[0]))>1e-5))lisses++;
    const ids=[a,b,c].map(id);
    for(let j=0;j<3;j++){
      const a=ids[j],b=ids[(j+1)%3], k=Math.min(a,b)+','+Math.max(a,b), s=a<b?1:-1;
      if(!aretes.has(k))aretes.set(k,[]);
      const es=aretes.get(k);if(es.length)parent[racine(i)]=racine(es[0][0]);es.push([i,s]);
    }
  });
  assert.ok(lisses>0);
  for(const es of aretes.values()){assert.equal(es.length,2,'volume fermé');assert.equal(es[0][1]+es[1][1],0,'orientation cohérente');}
  const groupes=new Map();
  piece.tri.forEach((t,i)=>{const k=racine(i);if(!groupes.has(k))groupes.set(k,[]);groupes.get(k).push(t);});
  for(const tris of groupes.values()){
    const o=tris[0][0];let volume=0;
    for(const t of tris){const [a,b,c]=t.slice(0,3).map(p=>sub(p,o));volume+=dot(a,cross(b,c))/6;}
    assert.ok(volume>0,'volume orienté vers extérieur');
    if(piece.mat===27){
      const pts=[...new Map(tris.flatMap(t=>t.slice(0,3)).map(p=>[JSON.stringify(p),p])).values()];
      let d=0;for(const a of pts)for(const b of pts)d=Math.max(d,Math.hypot(...sub(a,b)));
      assert.ok(d>=.06&&d<=.09,'limbe de 6 à 9 cm : '+d);
      const base=tris[0][2], tip=tris[tris.length/2===6?2:1][1];
      assert.ok(dot([base[0],0,base[2]],sub(tip,base))>0,'limbe orienté dehors');
      assert.ok([8,10,12].includes(tris.length),'limbe galbé à deux nappes');
    }
  }
  return groupes.size;
}
function verifierBouquet(pieces,niveau,saison){
  assert.equal(pieces.length,saison==='hiver'?1:5);
  assert.equal(new Set(pieces.map(p=>p.nom)).size,pieces.length);
  let total=0, feuilles=0;const min=[Infinity,Infinity,Infinity], max=[-Infinity,-Infinity,-Infinity];
  for(const p of pieces){
    assert.ok(p.nom.startsWith('poste-'+nom+'-'));assert.equal(p.groupe,nom);
    assert.ok([26,27].includes(p.mat));assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    total+=p.tri.length;const n=verifier(p);if(p.mat===27)feuilles+=n;
    for(const tri of p.tri)for(const v of tri.slice(0,3))for(let i=0;i<3;i++){min[i]=Math.min(min[i],v[i]);max[i]=Math.max(max[i],v[i]);}
  }
  assert.equal(total,saison==='hiver'?(niveau?28:94):(niveau?124:700));
  assert.equal(feuilles,saison==='hiver'?0:niveau?12:60);
  assert.ok(Math.abs(min[1])<1e-8);assert.ok(max[1]<.60);
  for(const axe of [0,2])assert.ok(max[axe]-min[axe]<=.95&&max[axe]-min[axe]>.49,'envergure '+axe);
}
test('enveloppe autonome, placement et limite de taille',()=>{
  const {placement,creer}=charger();assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  assert.ok(placement.recul[0]>=0&&placement.recul[1]>=placement.recul[0]);assert.ok(placement.pas>0&&placement.rayon>=.45&&placement.souplesse>=0&&placement.souplesse<=1);assert.equal(placement.raccord,0);
  assert.equal(hash(creer()),hash(creer({})));const code=source.replace(/\/\/[^\r\n]*/g,'');assert.doesNotMatch(code,/\b(?:document|window|fetch|Image|Date|require)\b|Math\s*\.\s*random/);
});
for(const niveau of [0,1])test('géométrie, saisons, normales, volumes, cotes et budget LOD '+niveau,()=>{
  const {creer}=charger();for(const graine of graines)for(const saison of saisons)verifierBouquet(creer({graine,niveau,saison}),niveau,saison);
});
test('déterminisme, vent, saisons et graines invalides',()=>{
  const a=charger(),b=charger();for(const niveau of [0,1]){
    const o=Object.freeze({graine:'érable',niveau,saison:'automne',vent:.5});const attendu=hash(a.creer(o));
    a.creer({graine:17,niveau:1-niveau});assert.equal(hash(a.creer(o)),attendu);assert.equal(hash(b.creer(o)),attendu);
    assert.notEqual(hash(a.creer({...o,vent:-.5})),attendu);assert.notEqual(hash(a.creer({...o,graine:18})),attendu);
    const couleurs=saisons.slice(0,3).map(saison=>hash(a.creer({...o,saison}).map(p=>p.couleur)));assert.equal(new Set(couleurs).size,3);
    for(const vent of [-1,1])verifierBouquet(a.creer({...o,vent}),niveau,'automne');
  }
  for(const graine of [NaN,Infinity,null,{},undefined])assert.equal(hash(a.creer({graine})),hash(a.creer()));
  for(const saison of [undefined,'constructor','__proto__',null])assert.equal(hash(a.creer({saison})),hash(a.creer()));
  const x=a.creer(),y=a.creer(),h=hash(y);x[0].tri[0][0][0]=42;x[0].couleur[0]=42;assert.equal(hash(y),h);assert.equal(hash(a.creer()),h);
});
