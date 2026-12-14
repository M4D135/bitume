import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
const nom='casque-pilote-c';
const source=readFileSync(new URL('../src/poste/casque-pilote-c.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/casque-pilote-c.js'});
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const matieres=new Set([1.125,1.25,7,7.125,7.25,7.375,16,17,18.125,23,26,27,28,29.125]);
function charger(){
  const interdit=()=>{throw new Error('Dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const ctx=vm.createContext({Math:Object.freeze(math),BITUME:{poste:{temoin},temoin},Date:interdit,performance:{now:interdit},crypto:{getRandomValues:interdit},fetch:interdit,XMLHttpRequest:interdit,WebSocket:interdit,Image:interdit,require:interdit},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});
  assert.equal(ctx.BITUME.temoin,temoin);assert.equal(ctx.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),[nom,'temoin']);
  return ctx.BITUME.poste[nom];
}
function volumes(piece){
  const ar=new Map(),parents=piece.tri.map((_,i)=>i),ids=new Map();
  const racine=i=>{while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;};
  const sommet=p=>{const k=JSON.stringify(p);if(!ids.has(k))ids.set(k,ids.size);return ids.get(k);};
  piece.tri.forEach((tri,i)=>{
    const v=tri.slice(0,3).map(sommet);
    for(let j=0;j<3;j++){
      const a=v[j],b=v[(j+1)%3],k=Math.min(a,b)+','+Math.max(a,b);
      if(!ar.has(k))ar.set(k,[]);const l=ar.get(k);
      if(l.length)parents[racine(i)]=racine(l[0][0]);l.push([i,a<b?1:-1]);
    }
  });
  for(const [k,l] of ar){assert.equal(l.length,2,piece.nom+' arête fermée '+k);assert.equal(l[0][1]+l[1][1],0,piece.nom+' orientation '+k);}
  const composantes=new Map();
  piece.tri.forEach((tri,i)=>{const k=racine(i);if(!composantes.has(k))composantes.set(k,{origine:tri[0],v:0});const q=composantes.get(k);const [a,b,c]=tri.slice(0,3).map(p=>sub(p,q.origine));q.v+=dot(a,cross(b,c))/6;});
  for(const q of composantes.values())assert.ok(q.v>0,piece.nom+' volume extérieur');
  return composantes.size;
}
function verifier(pieces,niveau){
  assert.ok(Array.isArray(pieces)&&pieces.length<=14&&pieces.length>=7);
  const noms=new Set(),mini=[Infinity,Infinity,Infinity],maxi=[-Infinity,-Infinity,-Infinity];let total=0,lisses=0;
  for(const p of pieces){
    assert.match(p.nom,/^poste-casque-pilote-c-.+$/);assert.equal(p.groupe,nom);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.ok(matieres.has(p.mat));assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(x=>Number.isFinite(x)&&x>=0&&x<=1));assert.ok(p.tri.length>0);total+=p.tri.length;
    for(const t of p.tri){
      assert.equal(t.length,6);
      for(let j=0;j<6;j++){assert.equal(t[j].length,3);assert.ok(t[j].every(Number.isFinite));if(j<3){t[j].forEach((v,i)=>{mini[i]=Math.min(mini[i],v);maxi[i]=Math.max(maxi[i],v);});}else assert.ok(Math.abs(Math.hypot(...t[j])-1)<1e-6);}
      const face=cross(sub(t[1],t[0]),sub(t[2],t[0])),aire=Math.hypot(...face);assert.ok(aire>1e-12,p.nom+' triangle dégénéré');
      for(let j=3;j<6;j++)assert.ok(dot(face,t[j])/aire>1e-8,p.nom+' normale sortante');
      if(t[3].some((v,i)=>Math.abs(v-t[4][i])>1e-5))lisses++;
    }
    const n=volumes(p);
    if(p.nom.endsWith('-filets'))assert.equal(n,2,'deux filets indépendants');
    if(p.nom.endsWith('-axe'))assert.equal(n,2,'deux axes latéraux');
  }
  for(const k of ['coque','filets','visiere','joint','nuque','ouies','platine','axe'])assert.ok(noms.has('poste-'+nom+'-'+k));
  assert.ok(lisses>0);assert.ok(total<=(niveau===1?900:5500));assert.equal(total,niveau===1?896:5412);
  assert.ok(Math.abs(mini[1])<1e-8);assert.ok(maxi[1]>=.29&&maxi[1]<=.31);
  const dx=maxi[0]-mini[0],dz=maxi[2]-mini[2];assert.ok(dx>=.31&&dx<=.34);assert.ok(dz>=.26&&dz<=.30);
  assert.ok(maxi[0]>Math.abs(mini[0]),'mentonnière vers x positif');assert.ok(Math.abs(maxi[2]+mini[2])<1e-7,'symétrie latérale');
}
test('registre autonome, palette et placement',()=>{
  const p=charger();assert.equal(typeof p.creer,'function');assert.equal(p.placement.souplesse,0);assert.equal(p.placement.raccord,0);assert.ok(p.placement.rayon>=.18);assert.ok(p.placement.pas>=.32);assert.ok(p.placement.recul[0]<=p.placement.recul[1]);
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');assert.doesNotMatch(code,/\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require|Date)\b|Math\s*\.\s*random|\bimport\s|\bexport\s/);
});
for(const niveau of [0,1])test('géométrie, cotes, volumes et budget LOD '+niveau,()=>verifier(charger().creer({niveau}),niveau));
test('déterminisme, saisons sans effet pour une pièce industrielle, options invalides',()=>{
  const a=charger(),b=charger();
  for(const niveau of [0,1]){
    const attendu=hash(a.creer({niveau}));
    for(const saison of ['printemps','ete','automne','hiver'])for(const graine of [0,1,-17,0xffffffff,'casque',NaN]){
      const o=Object.freeze({niveau,saison,graine,vent:1});assert.equal(hash(a.creer(o)),attendu);assert.equal(hash(b.creer(o)),attendu);
    }
  }
  for(const o of [undefined,null,false,0,'1',{}, {niveau:'1'}, {niveau:NaN}])assert.equal(hash(a.creer(o)),hash(a.creer()));
});
test('créations indépendantes et LOD réduit',()=>{
  const p=charger(),a=p.creer(),b=p.creer(),h=hash(b);a[0].couleur[0]=123;a[0].tri[0][0][0]=123;a[0].tri[0][3][0]=123;
  assert.equal(hash(b),h);assert.equal(hash(p.creer()),h);assert.notEqual(hash(p.creer({niveau:1})),h);
});
