import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='pneu-arriere-e';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/'+nom+'.js'});
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const graines=[0,1,-17,678,20261214,0xffffffff,0x7fffffff,'slick','',NaN,Infinity];
function charger(){
  const interdit=()=>{throw Error('dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin={intact:true};
  const ctx=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,
    fetch:interdit,Image:interdit,require:interdit,XMLHttpRequest:interdit,WebSocket:interdit},
    {codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});
  assert.equal(ctx.BITUME.temoin,temoin);assert.equal(ctx.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),[nom,'temoin'].sort());
  return ctx.BITUME.poste[nom];
}
// Vérifier fermeture, arêtes opposées et volume signé de chaque composante.
function volumes(piece){
  const edges=new Map(),vertices=new Map(),parents=piece.tri.map((_,i)=>i);
  const find=i=>{while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;};
  const id=p=>{const k=JSON.stringify(p);if(!vertices.has(k))vertices.set(k,vertices.size);return vertices.get(k);};
  piece.tri.forEach((tri,i)=>{
    const v=tri.slice(0,3).map(id);
    for(let j=0;j<3;j++){
      const a=v[j],b=v[(j+1)%3],k=Math.min(a,b)+','+Math.max(a,b);
      if(!edges.has(k))edges.set(k,[]);
      const list=edges.get(k);if(list.length)parents[find(i)]=find(list[0][0]);list.push([i,a<b?1:-1]);
    }
  });
  for(const list of edges.values()){assert.equal(list.length,2,piece.nom);assert.equal(list[0][1]+list[1][1],0,piece.nom);}
  const parts=new Map();
  piece.tri.forEach((t,i)=>{
    const k=find(i);if(!parts.has(k))parts.set(k,{origin:t[0],v:0});
    const p=parts.get(k),[a,b,c]=t.slice(0,3).map(x=>sub(x,p.origin));p.v+=dot(a,cross(b,c))/6;
  });
  for(const p of parts.values())assert.ok(p.v>0,piece.nom+' : volume signé');
}
function verifier(pieces,niveau){
  assert.ok(pieces.length>0&&pieces.length<=14);
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity],names=new Set();
  let total=0,lisse=0;
  for(const piece of pieces){
    assert.match(piece.nom,/^poste-pneu-arriere-e-.+$/);assert.ok(!names.has(piece.nom));names.add(piece.nom);
    assert.equal(piece.groupe,nom);assert.equal(piece.mat,7.25);
    assert.equal(piece.couleur.length,3);assert.ok(piece.couleur.every(x=>Number.isFinite(x)&&x>=0&&x<=1));
    assert.ok(piece.tri.length);total+=piece.tri.length;
    for(const t of piece.tri){
      assert.equal(t.length,6);
      for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      const [a,b,c,na,nb,nc]=t,f=cross(sub(b,a),sub(c,a)),area=Math.hypot(...f);
      assert.ok(area>1e-12);
      for(const n of [na,nb,nc]){assert.ok(Math.abs(Math.hypot(...n)-1)<1e-8);assert.ok(dot(f,n)/area>0);}
      if(Math.hypot(...sub(na,nb))>1e-5)lisse++;
      for(const p of [a,b,c]){
        assert.ok(Math.hypot(p[0],p[1]-.34)>=.1699,'alésage libre');
        assert.ok(Math.hypot(p[0],p[2])<=.39,'rayon de placement');
        p.forEach((v,i)=>{min[i]=Math.min(min[i],v);max[i]=Math.max(max[i],v);});
      }
    }
    volumes(piece);
  }
  assert.ok(lisse>0);
  assert.equal(total,niveau===0?2744:400);
  assert.ok(total<=(niveau===0?2750:450),'direction E : demi-budget');
  for(let i=0;i<3;i++){
    assert.ok(Math.abs(min[i]-[-.34,0,-.22][i])<1e-8,'cote min '+i);
    assert.ok(Math.abs(max[i]-[.34,.68,.22][i])<1e-8,'cote max '+i);
  }
  return total;
}
test('module autonome, taille et placement',()=>{
  const p=charger(),q=p.placement;assert.equal(typeof p.creer,'function');assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  assert.equal(q.recul.length,2);assert.ok(q.recul.every(Number.isFinite));assert.equal(q.souplesse,0);assert.equal(q.raccord,0);assert.ok(q.pas>0&&q.rayon>=.38);
  assert.doesNotMatch(source.replace(/\/\/[^\n]*/g,''),/\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require|Date)\b|Math\s*\.\s*random/);
});
for(const niveau of [0,1])test('géométrie, normales, volumes, cotes et budget LOD '+niveau,()=>{
  const p=charger();for(const graine of graines)verifier(p.creer({graine,niveau}),niveau);
});
test('saisons et vent sans effet sur la gomme, déterminisme entre VM',()=>{
  const a=charger(),b=charger();for(const niveau of [0,1])for(const graine of [0,-17,'slick',678]){
    const o=Object.freeze({graine,niveau}),h=hash(a.creer(o));a.creer({niveau:1-niveau,graine:'autre'});
    for(const saison of ['printemps','ete','automne','hiver'])assert.equal(hash(a.creer({...o,saison,vent:1})),h);
    assert.equal(hash(b.creer(o)),h);
  }
});
test('valeurs limites, diversité de la microgéométrie et isolation des appels',()=>{
  const p=charger(),h=hash(p.creer());for(const o of [undefined,null,{},0,'',false,{graine:NaN},{niveau:NaN}])assert.equal(hash(p.creer(o)),h);
  assert.notEqual(hash(p.creer({graine:1})),hash(p.creer({graine:2})));
  const a=p.creer(),b=p.creer();a[0].tri[0][0][0]=42;a[0].couleur[0]=42;assert.equal(hash(b),h);assert.equal(hash(p.creer()),h);
});
