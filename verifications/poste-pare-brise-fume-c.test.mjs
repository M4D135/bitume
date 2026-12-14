import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='pare-brise-fume-c';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/'+nom+'.js'});
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const graines=[0,1,486,20261214,-17,0x7fffffff,0xffffffff,'cockpit','fumé',''];
function charger(){
  const interdit=()=>{throw Error('Dependance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const ctx=vm.createContext({Math:Object.freeze(math),BITUME:{poste:{temoin},temoin},Date:interdit,
    fetch:interdit,Image:interdit,XMLHttpRequest:interdit,WebSocket:interdit,require:interdit,
    performance:Object.freeze({now:interdit}),crypto:Object.freeze({getRandomValues:interdit})},
    {codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});
  assert.equal(ctx.BITUME.temoin,temoin);assert.equal(ctx.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(ctx.BITUME).sort(),['poste','temoin']);
  assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),[nom,'temoin'].sort());
  return {poste:ctx.BITUME.poste[nom],creer(options){ctx.options=options;
    try{return vm.runInContext('BITUME.poste["'+nom+'"].creer(options)',ctx,{timeout:2000});}
    finally{delete ctx.options;}}};
}
// Tous les volumes doivent etre fermes, orientes et separes ; sept tetes de vis.
function volumes(piece){
  const ids=new Map(),edges=new Map(),parent=piece.tri.map((_,i)=>i);
  const root=i=>{while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i];}return i;};
  const id=p=>{const k=JSON.stringify(p);if(!ids.has(k))ids.set(k,ids.size);return ids.get(k);};
  piece.tri.forEach((t,i)=>{
    const v=t.slice(0,3).map(id);
    for(let k=0;k<3;k++){
      const a=v[k],b=v[(k+1)%3],key=Math.min(a,b)+','+Math.max(a,b);
      if(!edges.has(key))edges.set(key,[]);
      const e=edges.get(key);if(e.length)parent[root(i)]=root(e[0][0]);e.push([i,a<b?1:-1]);
    }
  });
  for(const e of edges.values()){assert.equal(e.length,2,'arete fermee');assert.equal(e[0][1]+e[1][1],0,'arete orientee');}
  const comps=new Map();
  piece.tri.forEach((t,i)=>{const r=root(i);if(!comps.has(r))comps.set(r,{p:t[0],v:0});
    const c=comps.get(r),[a,b,d]=t.slice(0,3).map(p=>sub(p,c.p));c.v+=dot(a,cross(b,d))/6;});
  for(const c of comps.values())assert.ok(c.v>0,'volume exterieur');
  return comps.size;
}
function verifier(pieces,niveau){
  assert.ok(Array.isArray(pieces)&&pieces.length===3&&pieces.length<=14);
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
  const noms=new Set(),mats=new Set([16,7.25,1.125]);let tris=0,lisses=0;
  for(const p of pieces){
    assert.match(p.nom,/^poste-pare-brise-fume-c-(ecran|joint|vis)$/);
    assert.ok(!noms.has(p.nom));noms.add(p.nom);assert.equal(p.groupe,nom);
    assert.ok(mats.has(p.mat));mats.delete(p.mat);
    assert.ok(Array.isArray(p.couleur)&&p.couleur.length===3&&p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    assert.ok(p.tri.length>0);tris+=p.tri.length;
    for(const t of p.tri){
      assert.equal(t.length,6);
      for(let j=0;j<6;j++){
        assert.ok(Array.isArray(t[j])&&t[j].length===3&&t[j].every(Number.isFinite));
        if(j<3)for(let k=0;k<3;k++){min[k]=Math.min(min[k],t[j][k]);max[k]=Math.max(max[k],t[j][k]);}
        else assert.ok(Math.abs(Math.hypot(...t[j])-1)<1e-6,'normale unitaire');
      }
      const f=cross(sub(t[1],t[0]),sub(t[2],t[0])),aire=Math.hypot(...f);
      assert.ok(aire>1e-12,'triangle non degenere');
      for(const n of t.slice(3))assert.ok(dot(f,n)/aire>1e-8,'normale exterieure');
      if(Math.hypot(...sub(t[3],t[4]))>1e-5)lisses++;
    }
    assert.equal(volumes(p),p.nom.endsWith('-vis')?7:1);
  }
  assert.equal(mats.size,0);assert.ok(lisses>0);
  assert.ok(tris<=(niveau===1?350:2200));
  assert.ok(Math.abs(max[2]-min[2]-.55)<1e-8,'largeur');
  assert.ok(Math.abs(max[1]-.14)<1e-8,'hauteur');
  assert.ok(Math.abs(min[1])<1e-8,'sol');
  assert.ok(max[0]-min[0]>.20&&max[0]-min[0]<.25,'courbure enveloppante');
  const e=pieces.find(p=>p.nom.endsWith('-ecran'));
  const v=e.tri.flatMap(t=>t.slice(0,3));
  const sommet=v.filter(p=>Math.abs(p[2])<1e-8&&p[1]>.1399);
  assert.ok(sommet.length&&sommet[0][0]<.09,'inclinaison vers le cockpit');
  return tris;
}
test('saute-vent : registre, contrat, placement et autonomie',()=>{
  const {poste,creer}=charger();assert.equal(typeof poste.creer,'function');
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  assert.deepEqual(JSON.parse(JSON.stringify(poste.placement)),{recul:[0,0],pas:.55,souplesse:0,rayon:.29,raccord:0});
  assert.doesNotMatch(source.replace(/\/\/[^\n]*/g,''),/\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require|Date)\b|Math\s*\.\s*random/);
  verifier(creer(),0);
});
for(const niveau of [0,1])test('saute-vent : normales, volumes, sept vis, cotes, budget LOD '+niveau,()=>{
  const {creer}=charger();for(const graine of graines)assert.equal(verifier(creer({graine,niveau}),niveau),niveau?348:2068);
});
test('saute-vent : graines, saisons, vent et determinisme entre VM',()=>{
  const a=charger(),b=charger();
  for(const niveau of [0,1])for(const graine of graines){
    const o=Object.freeze({graine,niveau}),h=hash(a.creer(o));
    for(const saison of ['printemps','ete','automne','hiver'])assert.equal(hash(a.creer({...o,saison,vent:1})),h);
    assert.equal(hash(b.creer(o)),h);assert.equal(hash(a.creer(o)),h);
  }
  for(const niveau of [0,1])assert.notEqual(hash(a.creer({graine:1,niveau})),hash(a.creer({graine:2,niveau})));
});
test('saute-vent : options invalides, valeurs par defaut et aucune mutation partagee',()=>{
  const {creer}=charger(),h=hash(creer());
  for(const o of [undefined,null,false,0,'',{}, {graine:NaN},{graine:Infinity},{niveau:'1'},{niveau:NaN}])assert.equal(hash(creer(o)),h);
  for(const niveau of [0,1]){
    const a=creer({niveau}),b=creer({niveau}),h=hash(b);a[0].tri[0][0][0]=42;a[0].couleur[0]=42;
    assert.equal(hash(b),h);assert.equal(hash(creer({niveau})),h);
  }
});
