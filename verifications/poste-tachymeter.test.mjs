import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source=readFileSync(new URL('../src/poste/tachymeter.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/tachymeter.js'});
const matieres=new Set([16,17,1.125,1.25,7,7.125,7.25,7.375,18.125,23,27,26,28,29.125]);
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
function charger(){
  const interdit=()=>{throw new Error('Dépendance interdite');};
  const math=Object.create(Math); Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const ctx=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,
    fetch:interdit,require:interdit,Image:interdit,XMLHttpRequest:interdit,WebSocket:interdit},
    {codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});
  assert.equal(ctx.BITUME.temoin,temoin); assert.equal(ctx.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),['tachymeter','temoin']);
  return {placement:ctx.BITUME.poste.tachymeter.placement,creer(options){
    ctx.options=options;
    try{return vm.runInContext('BITUME.poste.tachymeter.creer(options)',ctx,{timeout:2000});}
    finally{delete ctx.options;}
  }};
}
function verifier(pieces,niveau){
  assert.ok(Array.isArray(pieces)&&pieces.length>0&&pieces.length<=14);
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity],noms=new Set();
  let total=0,lisses=0;
  for(const p of pieces){
    assert.match(p.nom,/^poste-tachymeter-.+$/); assert.ok(!noms.has(p.nom)); noms.add(p.nom);
    assert.equal(p.groupe,'tachymeter'); assert.ok(matieres.has(p.mat));
    assert.equal(p.couleur.length,3); assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    assert.ok(p.tri.length>0); total+=p.tri.length;
    const aretes=new Map(),parents=p.tri.map((_,i)=>i);
    const racine=i=>{while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;};
    p.tri.forEach((t,i)=>{
      assert.equal(t.length,6);
      t.forEach((v,j)=>{
        assert.equal(v.length,3); assert.ok(v.every(Number.isFinite));
        if(j>=3)assert.ok(Math.abs(Math.hypot(...v)-1)<1e-8);
        else{
          v.forEach((x,k)=>{min[k]=Math.min(min[k],x);max[k]=Math.max(max[k],x);});
          assert.ok(Math.hypot(v[1]-.045,v[2])<=.045+1e-10);
        }
      });
      const [a,b,c,...ns]=t,n=cross(sub(b,a),sub(c,a)),aire=Math.hypot(...n);
      assert.ok(aire>1e-12,p.nom+' : triangle non dégénéré');
      for(const v of ns)assert.ok(dot(v,n)/aire>1e-8,p.nom+' : normale extérieure');
      if(ns[0].some((v,j)=>Math.abs(v-ns[1][j])>1e-6||Math.abs(v-ns[2][j])>1e-6))lisses++;
      for(let j=0;j<3;j++){
        const a=JSON.stringify(t[j]),b=JSON.stringify(t[(j+1)%3]),cle=a<b?a+'|'+b:b+'|'+a;
        const adj=aretes.get(cle)||[];
        if(adj.length)parents[racine(i)]=racine(adj[0][0]);
        adj.push([i,a<b?1:-1]); aretes.set(cle,adj);
      }
    });
    for(const adj of aretes.values()){
      assert.equal(adj.length,2,p.nom+' : arête fermée'); assert.equal(adj[0][1]+adj[1][1],0,p.nom+' : arête orientée');
    }
    const volumes=new Map();
    p.tri.forEach((t,i)=>{
      const r=racine(i); if(!volumes.has(r))volumes.set(r,{origine:t[0],v:0});
      const vol=volumes.get(r),[a,b,c]=t.slice(0,3).map(v=>sub(v,vol.origine)); vol.v+=dot(a,cross(b,c))/6;
    });
    for(const vol of volumes.values())assert.ok(vol.v>0,p.nom+' : volume extérieur');
  }
  assert.ok(total<=(niveau===1?380:3200)); assert.ok(lisses>0);
  assert.ok(Math.abs(min[1])<1e-10&&Math.abs(max[1]-.09)<1e-10);
  assert.ok(Math.abs(min[2]+.045)<1e-10&&Math.abs(max[2]-.045)<1e-10);
  assert.ok(min[0]>=-.010-1e-10&&max[0]<=.008+1e-10);
  for(const nom of ['boitier','lunette','cadran','traits','rouge','aiguille','moyeu'])assert.ok(noms.has('poste-tachymeter-'+nom));
  return total;
}
test('module autonome, taille et placement',()=>{
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');
  assert.doesNotMatch(code,/\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require|Date)\b|Math\s*\.\s*random/);
  const {placement,creer}=charger();
  assert.deepEqual(JSON.parse(JSON.stringify(placement)),{recul:[0,0],pas:.10,souplesse:0,rayon:.045,raccord:0});
  assert.equal(hash(creer()),hash(creer({})));
});
for(const niveau of [0,1])test('géométrie fermée, normales, cotes et budget LOD '+niveau,()=>{
  const {creer}=charger();
  for(const regime of [0,.25,.58,1,-1,2,NaN,Infinity])verifier(creer({niveau,regime}),niveau);
});
test('graduations plus denses vers midi et zone rouge terminale',()=>{
  const {creer}=charger(); const p=creer({niveau:0});
  const traits=p.find(p=>p.nom.endsWith('-traits'));
  const angles=[];
  for(let i=0;i<traits.tri.length;i+=12){
    const [a,b,c]=traits.tri[i],v=[a,b,c].reduce((s,v)=>[s[0]+v[1]-.045,s[1]+v[2]],[0,0]);
    angles.push(Math.atan2(v[1],v[0])*180/Math.PI);
  }
  assert.ok(angles.filter(a=>Math.abs(a)<30).length>=angles.filter(a=>a<-75).length*2);
  const rouge=p.find(p=>p.nom.endsWith('-rouge'));
  for(const t of rouge.tri)for(const v of t.slice(0,3)){
    const a=Math.atan2(v[2],v[1]-.045)*180/Math.PI; assert.ok(a>=99&&a<=137);
  }
});
test('régime borné, pivot séparé, géométrie fixe hors aiguille',()=>{
  const {creer}=charger(),a=creer({regime:0}),b=creer({regime:1});
  assert.equal(hash(a.filter(p=>!p.nom.endsWith('-aiguille'))),hash(b.filter(p=>!p.nom.endsWith('-aiguille'))));
  for(const [pieces,angle] of [[a,-135],[b,135]]){
    const p=pieces.find(p=>p.nom.endsWith('-aiguille'));
    const pointe=p.tri.flatMap(t=>t.slice(0,3)).reduce((a,b)=>Math.hypot(a[1]-.045,a[2])>Math.hypot(b[1]-.045,b[2])?a:b);
    assert.ok(Math.abs(Math.atan2(pointe[2],pointe[1]-.045)*180/Math.PI-angle)<1e-8);
  }
  assert.equal(hash(creer({regime:-1})),hash(a)); assert.equal(hash(creer({regime:2})),hash(b));
  assert.equal(hash(creer({regime:NaN})),hash(creer()));
});
test('déterminisme, saisons sans effet, options non modifiées et tableaux isolés',()=>{
  const a=charger(),b=charger();
  for(const niveau of [0,1]){
    const options=Object.freeze({niveau,graine:65,regime:.73,saison:'automne',vent:1});
    const ref=hash(a.creer(options));
    for(const saison of ['printemps','ete','automne','hiver'])assert.equal(hash(a.creer({...options,saison,graine:'autre',vent:0})),ref);
    assert.equal(hash(b.creer(options)),ref);
    const x=a.creer(options),y=a.creer(options); x[0].couleur[0]=0; x[0].tri[0][0][0]=42;
    assert.equal(hash(y),ref); assert.equal(hash(a.creer(options)),ref);
  }
  assert.ok(verifier(a.creer({niveau:1}),1)<verifier(a.creer({niveau:0}),0));
});
