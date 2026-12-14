import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='rocher-mousse-a';
const source=readFileSync(new URL('../src/poste/rocher-mousse-a.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/rocher-mousse-a.js'});
const graines=[0,1,46,20261214,-17,0x7fffffff,0xffffffff,'rocher','mousse','',...Array.from({length:64},(_,i)=>i*7919+2)];
const saisons=['printemps','ete','automne','hiver'];
const empreinte=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
function charger(){
  const interdit=n=>()=>{throw new Error('Dépendance interdite : '+n);};
  const math=Object.create(Math); Object.defineProperty(math,'random',{value:interdit('Math.random')});
  const temoin=Object.freeze({intact:true});
  const ctx=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit('Date'),fetch:interdit('fetch'),Image:interdit('Image'),require:interdit('require'),performance:{now:interdit('performance.now')}},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});
  assert.equal(ctx.BITUME.temoin,temoin); assert.equal(ctx.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),[nom,'temoin']);
  return {placement:ctx.BITUME.poste[nom].placement,creer(options){
    ctx.options=options;
    try{return vm.runInContext("BITUME.poste['rocher-mousse-a'].creer(options)",ctx,{timeout:2000});}
    finally{delete ctx.options;}
  }};
}
// La coque est continue même aux limites entre plusieurs matières.
// Les coussinets sont des composantes fermées distinctes.
function fermer(tris){
  const ids=new Map(),edges=new Map(),parents=tris.map((_,i)=>i);
  const root=i=>{while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;};
  const id=p=>{const key=JSON.stringify(p);if(!ids.has(key))ids.set(key,ids.size);return ids.get(key);};
  tris.forEach((tri,i)=>{
    const v=tri.slice(0,3).map(id);
    for(let j=0;j<3;j++){
      const a=v[j],b=v[(j+1)%3],key=Math.min(a,b)+','+Math.max(a,b);
      if(!edges.has(key))edges.set(key,[]);
      const e=edges.get(key);if(e.length)parents[root(i)]=root(e[0][0]);
      e.push([i,a<b?1:-1]);
    }
  });
  for(const [key,e] of edges){assert.equal(e.length,2,'arête fermée '+key);assert.equal(e[0][1]+e[1][1],0,'orientation '+key);}
  const volumes=new Map();
  tris.forEach((tri,i)=>{
    const k=root(i);if(!volumes.has(k))volumes.set(k,{o:tri[0],v:0});
    const t=volumes.get(k),[a,b,c]=tri.slice(0,3).map(p=>sub(p,t.o));t.v+=dot(a,cross(b,c))/6;
  });
  for(const {v} of volumes.values())assert.ok(v>0,'volume orienté vers extérieur');
  return volumes.size;
}
function verifier(pieces,niveau,graine){
  const contexte=`graine ${graine}, LOD ${niveau}`,noms=new Set(),coque=[],brins=[];
  assert.ok(pieces.length>0&&pieces.length<=14,contexte);
  let compte=0,lisses=0;const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
  for(const p of pieces){
    assert.match(p.nom,/^poste-rocher-mousse-a-.+$/);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,nom);assert.ok([23,27].includes(p.mat));
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(x=>Number.isFinite(x)&&x>=0&&x<=1));
    assert.ok(p.tri.length>0);compte+=p.tri.length;
    const cible=p.nom.includes('-brins-')?brins:coque;
    for(const t of p.tri){
      assert.equal(t.length,6);assert.ok(t.every(v=>v.length===3&&v.every(Number.isFinite)),contexte+' : NaN');
      const n=cross(sub(t[1],t[0]),sub(t[2],t[0])),aire=Math.hypot(...n);
      assert.ok(aire>1e-12,contexte+' : triangle dégénéré');
      for(let j=0;j<3;j++){
        assert.ok(Math.abs(Math.hypot(...t[j+3])-1)<1e-6,'normale unitaire');
        assert.ok(dot(n,t[j+3])/aire>0,'normale du côté extérieur');
        for(let i=0;i<3;i++){min[i]=Math.min(min[i],t[j][i]);max[i]=Math.max(max[i],t[j][i]);}
      }
      if(Math.hypot(...sub(t[3],t[4]))>1e-4)lisses++;
      cible.push(t);
    }
  }
  assert.ok(compte<=(niveau===1?400:2600),contexte+' : '+compte+' triangles');
  assert.ok(noms.has('poste-'+nom+'-pierre-3'),'fissures présentes');
  assert.ok(pieces.some(p=>p.mat===27)&&pieces.some(p=>p.mat===23));assert.ok(lisses>0);
  assert.equal(fermer(coque),1,'coque unique');assert.ok(fermer(brins)>0,'mousse en relief');
  const xs=coque.flatMap(t=>t.slice(0,3).map(p=>p[0]));
  assert.ok(Math.abs(Math.max(...xs)-Math.min(...xs)-1.4)<1e-9,'longueur de la roche');
  assert.ok(max[0]-min[0]<=1.46);assert.ok(max[2]-min[2]>.75&&max[2]-min[2]<1.32);
  assert.ok(min[1]<=-.50&&min[1]>=-.55&&max[1]>.43&&max[1]<.60,'demi-enterrée');
  return compte;
}
test('module autonome et placement',()=>{
  const {placement,creer}=charger();assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  assert.ok(placement.recul[0]>=0&&placement.recul[1]>=placement.recul[0]&&placement.pas>0&&placement.rayon>=.7);
  assert.equal(placement.raccord,0);assert.equal(placement.souplesse,0);
  assert.equal(empreinte(creer()),empreinte(creer({graine:46,saison:'automne'})));
  for(const o of [null,false,{}, {graine:NaN},{graine:Infinity},{saison:'inconnue'},{saison:'constructor'},{niveau:'1'}])assert.equal(empreinte(creer(o)),empreinte(creer()));
  assert.doesNotMatch(source,/\b(?:Math\.random|Date|document|window|fetch|Image|require)\b/);
});
for(const niveau of [0,1])test('géométrie, volumes, normales, cotes et budget LOD '+niveau,()=>{
  const {creer}=charger();let min=Infinity,max=0;
  for(const graine of graines){const c=verifier(creer({graine,niveau}),niveau,graine);min=Math.min(min,c);max=Math.max(max,c);}
  console.log(`LOD ${niveau} : ${min}–${max} triangles sur ${graines.length} graines`);
});
test('saisons : mousse teintée, géométrie et pierre inchangées',()=>{
  const {creer}=charger();for(const niveau of [0,1]){
    const ps=saisons.map(saison=>creer({graine:46,niveau,saison}));
    const geo=p=>empreinte(p.map(x=>[x.nom,x.tri]));
    const pierre=p=>empreinte(p.filter(x=>x.mat===23));
    assert.equal(new Set(ps.map(geo)).size,1);assert.equal(new Set(ps.map(pierre)).size,1);
    assert.equal(new Set(ps.map(empreinte)).size,4);
    for(const p of ps)verifier(p,niveau,46);
  }
});
test('déterminisme, diversité, indépendance du vent et des tableaux',()=>{
  const a=charger(),b=charger();for(const niveau of [0,1]){
    const variantes=new Set();for(const graine of graines.slice(0,10)){
      const o=Object.freeze({graine,niveau,saison:'ete'}),p=a.creer(o),e=empreinte(p);
      a.creer({graine:19,niveau:1-niveau});assert.equal(empreinte(a.creer(o)),e);
      assert.equal(empreinte(b.creer({...o,vent:1})),e);variantes.add(empreinte(p.map(x=>x.tri)));
      p[0].couleur[0]=10;p[0].tri[0][0][0]=10;p[0].tri[0][3][0]=10;
      assert.equal(empreinte(a.creer(o)),e);
    }assert.equal(variantes.size,10);
  }
});
