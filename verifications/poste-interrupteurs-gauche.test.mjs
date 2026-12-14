import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='interrupteurs-gauche';
const source=readFileSync(new URL('../src/poste/interrupteurs-gauche.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/interrupteurs-gauche.js'});
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const proches=(a,b,t=1e-10)=>assert.ok(Math.abs(a-b)<t,`${a} != ${b}`);
const saisons=['printemps','ete','automne','hiver'];
function charger(){
  const interdit=()=>{throw new Error('Dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const contexte=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,
    fetch:interdit,Image:interdit,XMLHttpRequest:interdit,WebSocket:interdit,require:interdit,
    setTimeout:interdit,setInterval:interdit,performance:Object.freeze({now:interdit})},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(contexte,{timeout:1000});
  assert.equal(contexte.BITUME.temoin,temoin);assert.equal(contexte.BITUME.poste.temoin,temoin);
  return contexte.BITUME.poste[nom];
}
function volumes(piece){
  // Arêtes géométriques : une arête de volume doit apparaître deux fois en sens contraire.
  const ids=new Map(),edges=new Map(),parents=piece.tri.map((_,i)=>i);
  const root=i=>{while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;};
  const id=p=>{const k=JSON.stringify(p);if(!ids.has(k))ids.set(k,ids.size);return ids.get(k);};
  piece.tri.forEach((t,i)=>{
    const v=t.slice(0,3).map(id);
    for(let j=0;j<3;j++){
      const a=v[j],b=v[(j+1)%3],k=Math.min(a,b)+','+Math.max(a,b);
      if(!edges.has(k))edges.set(k,[]);
      const es=edges.get(k);if(es.length)parents[root(i)]=root(es[0][0]);es.push([i,a<b?1:-1]);
    }
  });
  for(const es of edges.values()){assert.equal(es.length,2,piece.nom);assert.equal(es[0][1]+es[1][1],0,piece.nom);}
  const comp=new Map();
  piece.tri.forEach((t,i)=>{
    const k=root(i);if(!comp.has(k))comp.set(k,{o:t[0],v:0});
    const c=comp.get(k),[a,b,d]=t.slice(0,3).map(p=>sub(p,c.o));c.v+=dot(a,cross(b,d))/6;
  });
  for(const c of comp.values())assert.ok(c.v>0,piece.nom+' : volume sortant');
  return comp.size;
}
function verifier(pieces,niveau){
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity],noms=new Set();
  let nb=0;
  assert.ok(pieces.length>0&&pieces.length<=14);
  for(const p of pieces){
    assert.match(p.nom,/^poste-interrupteurs-gauche-.+$/);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,nom);assert.ok([17,1.125,1.25,7.375].includes(p.mat));
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    assert.ok(p.tri.length);nb+=p.tri.length;
    for(const t of p.tri){
      assert.equal(t.length,6);for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      const face=cross(sub(t[1],t[0]),sub(t[2],t[0])),norme=Math.hypot(...face);assert.ok(norme>1e-12,p.nom);
      for(const n of t.slice(3)) {proches(Math.hypot(...n),1);assert.ok(dot(face,n)>-1e-12,p.nom+' : normale retournée');}
      for(const v of t.slice(0,3))v.forEach((a,i)=>{min[i]=Math.min(min[i],a);max[i]=Math.max(max[i],a);});
    }
    const composants=volumes(p);
    if(p.nom.endsWith('leviers-chromes'))assert.equal(composants,4);
  }
  assert.equal(nb,niveau===1?464:4480);assert.ok(nb<=(niveau===1?500:4500));
  proches(min[1],0);proches(max[1],.032);proches(min[2],-.038);proches(max[2],.038);proches(max[0],.004);
  assert.ok(min[0]<-.013&&min[0]>-.016);
  return nb;
}
test('enveloppe, placement et fichier inférieur à 14 Ko',()=>{
  const p=charger(),m=p.placement;assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  assert.equal(typeof p.creer,'function');assert.equal(typeof p.clic,'function');
  assert.ok(m.recul[0]>=0&&m.recul[1]>=m.recul[0]&&m.pas>0&&m.rayon>=Math.hypot(.038,.016));
  assert.equal(m.souplesse,0);assert.equal(m.raccord,0);
});
test('LOD 0 et 1 : triangles, normales, volumes, cotes et matériaux',()=>{
  const p=charger();for(const niveau of [0,1])for(const graine of [0,1,46,-17,'atelier',NaN])verifier(p.creer({graine,niveau}),niveau);
});
test('quatre leviers de 12 mm et deux crans à ±26 degrés, sans intermédiaire',()=>{
  const p=charger();for(const niveau of [0,1])for(const positions of [[1,-1,1,-1],[-1,1,-1,1]]){
    const l=p.creer({niveau,positions}).find(q=>q.nom.endsWith('leviers-chromes'));
    for(let i=0;i<4;i++){
      const z=(-24+16*i)*.001,o=[-.0034,.016,z],a=positions[i]*26*Math.PI/180,w=[-Math.cos(a),Math.sin(a),0];
      const points=l.tri.flatMap(t=>t.slice(0,3)).filter(v=>Math.abs(v[2]-z)<.004);
      const projection=points.map(v=>dot(sub(v,o),w));proches(Math.min(...projection),0);proches(Math.max(...projection),.012);
    }
  }
});
test('déterminisme, saisons et vent inopérants sur le métal',()=>{
  const a=charger(),b=charger();for(const niveau of [0,1]){
    const o={graine:'atelier',niveau,positions:[true,false,1,-1]};const h=hash(a.creer(o));
    assert.equal(hash(b.creer(o)),h);
    for(const saison of saisons)assert.equal(hash(a.creer({...o,saison,vent:1})),h);
    assert.notEqual(hash(a.creer({...o,positions:[false,true,-1,1]})),h);
    assert.notEqual(hash(a.creer({...o,graine:99})),h);
  }
  verifier(a.creer(null),0);verifier(a.creer({niveau:1,positions:[NaN,Infinity,null,{}]}),1);
});
test('clic synthétisé : déterministe, stéréo, sans DC, sans NaN, crête sous 0,9',()=>{
  const a=charger();for(const taux of [8000,44100,48000,96000])for(const force of [0,.5,1,NaN]){
    const o={taux,force,graine:'cran'},s=a.clic(o);assert.equal(Object.prototype.toString.call(s.gauche),'[object Float32Array]');
    assert.equal(Object.prototype.toString.call(s.droite),'[object Float32Array]');
    assert.equal(s.gauche.length,Math.ceil(.032*taux));assert.equal(s.droite.length,s.gauche.length);
    assert.equal(hash(s),hash(charger().clic(o)));assert.equal(hash(s.gauche),hash(s.droite));
    assert.ok(s.gauche.every(Number.isFinite));assert.equal(s.gauche[0],0);assert.equal(s.gauche.at(-1),0);
    assert.ok(Math.abs(s.gauche.reduce((t,v)=>t+v,0)/s.gauche.length)<1e-7);
    proches(Math.max(...s.gauche.map(Math.abs)),.72*(Number.isFinite(force)?force:1),1e-6);
  }
});
