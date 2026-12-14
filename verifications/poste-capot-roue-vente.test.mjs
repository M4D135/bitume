import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='capot-roue-vente';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/'+nom+'.js'});
const hash=p=>createHash('sha256').update(JSON.stringify(p)).digest('hex');
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const graines=[0,1,168,20261214,-17,0xffffffff,'carbone',''];
function charger(){
  const interdit=()=>{throw new Error('Dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const ctx=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,
    fetch:interdit,Image:interdit,XMLHttpRequest:interdit,WebSocket:interdit,require:interdit,
    performance:Object.freeze({now:interdit}),crypto:Object.freeze({getRandomValues:interdit})},
    {codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});
  assert.equal(ctx.BITUME.temoin,temoin);assert.equal(ctx.BITUME.poste.temoin,temoin);
  const poste=ctx.BITUME.poste[nom];
  return {ctx,poste,creer(options){ctx.options=options;try{return vm.runInContext(
    "BITUME.poste['capot-roue-vente'].creer(options)",ctx,{timeout:2000});}finally{delete ctx.options;}}};
}
function volumes(piece){
  const ids=new Map(),edges=new Map(),parents=piece.tri.map((_,i)=>i);
  const root=i=>{while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;};
  const id=p=>{const key=JSON.stringify(p);if(!ids.has(key))ids.set(key,ids.size);return ids.get(key);};
  piece.tri.forEach((tri,i)=>{
    const v=tri.slice(0,3).map(id);
    for(let k=0;k<3;k++){
      const a=v[k],b=v[(k+1)%3],key=Math.min(a,b)+','+Math.max(a,b);
      if(!edges.has(key))edges.set(key,[]);
      const e=edges.get(key);if(e.length)parents[root(i)]=root(e[0][0]);
      e.push([i,a<b?1:-1]);
    }
  });
  for(const e of edges.values()){
    assert.equal(e.length,2,'volume fermé');assert.equal(e[0][1]+e[1][1],0,'arêtes opposées');
  }
  const vol=new Map();
  piece.tri.forEach((tri,i)=>{
    const k=root(i);if(!vol.has(k))vol.set(k,{origin:tri[0],value:0});
    const v=vol.get(k),[a,b,c]=tri.slice(0,3).map(p=>sub(p,v.origin));v.value+=dot(a,cross(b,c))/6;
  });
  for(const v of vol.values())assert.ok(v.value>0,'volume orienté vers extérieur');
  return vol.size;
}
// Plus petite distance à l'axe de roue dans le plan xy, sur chaque arête.
// Aucun triangle de cette arche ne contient l'origine de ce plan (voir test).
function distance(a,b){
  const dx=b[0]-a[0],dy=b[1]-a[1],d=dx*dx+dy*dy;
  const t=d?Math.max(0,Math.min(1,-(a[0]*dx+a[1]*dy)/d)):0;
  return Math.hypot(a[0]+t*dx,a[1]+t*dy);
}
function verifier(pieces,niveau){
  assert.equal(pieces.length,2);const noms=new Set();let nb=0,lisses=0,jeu=Infinity;
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
  for(const p of pieces){
    assert.match(p.nom,/^poste-capot-roue-vente-(coque|rivets)$/);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,nom);assert.ok(p.mat===(p.nom.endsWith('coque')?7.125:1.125));
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    assert.ok(p.tri.length>0);nb+=p.tri.length;
    for(const t of p.tri){
      assert.equal(t.length,6);
      t.forEach((v,i)=>{assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));
        if(i>=3)assert.ok(Math.abs(Math.hypot(...v)-1)<1e-6,'normale unitaire');
        else v.forEach((x,j)=>{min[j]=Math.min(min[j],x);max[j]=Math.max(max[j],x);});});
      const [a,b,c,na,nb,nc]=t,f=cross(sub(b,a),sub(c,a)),aire=Math.hypot(...f);
      assert.ok(aire>1e-12,'triangle non dégénéré');
      for(const n of [na,nb,nc])assert.ok(dot(f,n)/aire>1e-8,'normale de face extérieure');
      if(Math.hypot(...sub(na,nb))>1e-5||Math.hypot(...sub(na,nc))>1e-5)lisses++;
      if(p.mat===7.125){
        // Le triangle reste dans un secteur d'angle < PI, excluant l'origine.
        assert.ok(dot([a[0],a[1]],[b[0],b[1]])>0&&dot([a[0],a[1]],[c[0],c[1]])>0);
        jeu=Math.min(jeu,distance(a,b)-.190,distance(b,c)-.190,distance(c,a)-.190);
      }
    }
    assert.equal(volumes(p),p.mat===7.125?1:niveau===0?9:3);
  }
  assert.equal(nb,niveau===0?2166:272);assert.ok(nb<=(niveau===0?2200:280));assert.ok(lisses>0);
  assert.ok(Math.abs(min[0]+.250)<1e-9&&Math.abs(max[0]-.250)<1e-9,'portée 0,500 m');
  assert.equal(min[1],0);assert.ok(Math.abs(max[1]-.250)<1e-9,'hauteur locale');
  assert.ok(Math.abs(min[2]+.080)<1e-9&&Math.abs(max[2]-.080)<1e-9,'saillie 0,160 m');
  assert.ok(jeu>=.030-1e-9&&jeu<=.031,'jeu radial minimal réel de 30 mm : '+jeu);
}
test('enveloppe autonome, placement et taille',()=>{
  const {ctx,poste,creer}=charger();assert.deepEqual(Object.keys(ctx.BITUME).sort(),['poste','temoin']);
  assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),[nom,'temoin']);
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  const p=poste.placement;assert.equal(p.recul.length,2);assert.ok(p.recul[0]>=0&&p.recul[1]>=p.recul[0]);
  assert.ok(p.pas>0&&p.rayon>=.25);assert.equal(p.souplesse,0);assert.equal(p.raccord,0);
  verifier(creer(),0);
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');
  assert.doesNotMatch(code,/\b(?:document|window|fetch|Image|XMLHttpRequest|WebSocket|require|Date)\b|Math\s*\.\s*random|\bimport\s*\(/);
});
for(const niveau of [0,1])test('géométrie, cotes, normales, volumes, jeu et budget LOD '+niveau,()=>{
  const {creer}=charger();for(const graine of graines)verifier(creer({graine,niveau}),niveau);
});
test('déterminisme inter-VM, graines, saisons et vent sans effet mécanique',()=>{
  const a=charger(),b=charger();
  for(const niveau of [0,1]){
    const hashes=new Set();
    for(const graine of graines){
      const o=Object.freeze({graine,niveau}),h=hash(a.creer(o));hashes.add(h);
      a.creer({graine:999,niveau:1-niveau});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);
      for(const saison of ['printemps','ete','automne','hiver'])assert.equal(hash(a.creer({...o,saison,vent:1})),h);
    }
    assert.equal(hashes.size,graines.length);
  }
});
test('repli déterministe et créations indépendantes',()=>{
  const {creer}=charger(),h=hash(creer());
  for(const o of [undefined,null,false,0,'',{}])assert.equal(hash(creer(o)),h);
  for(const graine of [undefined,null,NaN,Infinity,-Infinity,{},[]])assert.equal(hash(creer({graine})),h);
  for(const niveau of [undefined,null,0,-1,2,'1',NaN,Infinity])assert.equal(hash(creer({niveau})),h);
  const a=creer();a[0].tri[0][0][0]=42;a[0].couleur[0]=42;assert.equal(hash(creer()),h);
});
