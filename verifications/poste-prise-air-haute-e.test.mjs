import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='prise-air-haute-e';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/'+nom+'.js'});
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
function charger(){
  const interdit=()=>{throw new Error('Dépendance interdite');};
  const math=Object.create(Math); Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const ctx=vm.createContext({BITUME:{poste:{temoin}},Math:Object.freeze(math),Date:interdit,fetch:interdit,Image:interdit,require:interdit,document:undefined,performance:{now:interdit}},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});
  assert.equal(ctx.BITUME.poste.temoin,temoin);
  return ctx.BITUME.poste[nom];
}
function verifier(piece){
  const points=new Map(),edges=new Map();let volume=0;
  const id=p=>{const key=JSON.stringify(p);if(!points.has(key))points.set(key,points.size);return points.get(key);};
  for(const tri of piece.tri){
    assert.equal(tri.length,6);
    for(const v of tri){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
    const [a,b,c,...ns]=tri, f=cross(sub(b,a),sub(c,a)),aire=Math.hypot(...f);
    assert.ok(aire>1e-10,'triangle non dégénéré');
    for(const n of ns){assert.ok(Math.abs(Math.hypot(...n)-1)<1e-9);assert.ok(dot(f,n)/aire>0.25,'normale extérieure');}
    volume+=dot(a,cross(b,c))/6;
    const ids=[a,b,c].map(id);
    for(let i=0;i<3;i++){
      const x=ids[i],y=ids[(i+1)%3],key=Math.min(x,y)+','+Math.max(x,y);
      const e=edges.get(key)||[0,0];e[0]++;e[1]+=x<y?1:-1;edges.set(key,e);
    }
  }
  for(const e of edges.values()){assert.equal(e[0],2,'arête fermée');assert.equal(e[1],0,'orientation cohérente');}
  assert.ok(volume>0,'volume orienté vers extérieur');
  // Un tore topologique est une paroi tubulaire fermée, avec deux bouches libres.
  assert.equal(points.size-edges.size+piece.tri.length,piece.nom.endsWith('-conduit')?0:2);
}
test('enveloppe, taille et placement',()=>{
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  const p=charger().placement;
  assert.ok(p.recul[0]<=p.recul[1]&&p.pas>0&&p.rayon>=.25);
  assert.equal(p.souplesse,0);assert.equal(p.raccord,0);
});
for(const niveau of [0,1])test('géométrie et demi-budget N'+niveau,()=>{
  const pieces=charger().creer({niveau,graine:46}),n=pieces.reduce((s,p)=>s+p.tri.length,0);
  assert.equal(n,niveau?224:1376);assert.ok(n<=(niveau?225:1500));
  assert.ok(pieces.length<=14);assert.equal(new Set(pieces.map(p=>p.nom)).size,pieces.length);
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
  for(const p of pieces){
    assert.ok(p.nom.startsWith('poste-'+nom+'-'));assert.equal(p.groupe,nom);assert.equal(p.mat,7.125);
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    verifier(p);
    for(const t of p.tri)for(const v of t.slice(0,3))for(let k=0;k<3;k++){min[k]=Math.min(min[k],v[k]);max[k]=Math.max(max[k],v[k]);}
  }
  assert.ok(Math.abs(max[0]-min[0]-.5)<1e-9);assert.equal(min[1],0);
  assert.ok(max[1]>=.27&&max[1]<=.29);assert.ok(Math.abs(max[2]-min[2]-.28)<1e-9);
  const tube=pieces.find(p=>p.nom.endsWith('-conduit'));
  // Entrée inclinée, de largeur et hauteur distinctes, sans face de fermeture.
  const bouche=tube.tri.flatMap(t=>t.slice(0,3)).filter(v=>Math.abs(v[0]-.238-.012*(v[1]-.190)/.083)<1e-9&&Math.abs(((v[1]-.190)/.083)**2+(v[2]/.123)**2-1)<1e-8);
  assert.ok(bouche.length>=12);assert.ok(Math.max(...bouche.map(v=>v[2]))>=.12);
  assert.ok(Math.max(...bouche.map(v=>v[1]))-Math.min(...bouche.map(v=>v[1]))>.16);
});
test('déterminisme, saisons et entrées limites : pièce inerte',()=>{
  const p=charger(),q=charger();
  for(const niveau of [0,1]){
    const reference=JSON.stringify(p.creer({niveau}));
    for(const graine of [0,46,-17,0xffffffff,'carbone',NaN,Infinity,null])for(const saison of ['printemps','ete','automne','hiver',null]){
      assert.equal(JSON.stringify(q.creer({niveau,graine,saison,vent:1})),reference);
    }
  }
  assert.equal(JSON.stringify(p.creer()),JSON.stringify(p.creer(null)));
});
