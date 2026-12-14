import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source=readFileSync(new URL('../src/poste/culasse-alu.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/culasse-alu.js'});
const graines=[0,1,46,20261214,-17,0x7fffffff,0xffffffff,'culasse','aluminium',''];
const saisons=['printemps','ete','automne','hiver'];
const empreinte=p=>createHash('sha256').update(JSON.stringify(p)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const proche=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,`${a} != ${b}`);
function charger(){
  const interdit=nom=>()=>{throw new Error('Dépendance interdite : '+nom);};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit('Math.random')});
  const temoin=Object.freeze({intact:true});
  const ctx=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit('Date'),
    performance:{now:interdit('performance.now')},crypto:{getRandomValues:interdit('crypto')},
    fetch:interdit('fetch'),XMLHttpRequest:interdit('XMLHttpRequest'),WebSocket:interdit('WebSocket'),
    Image:interdit('Image'),require:interdit('require'),setTimeout:interdit('setTimeout')},
    {codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});
  assert.equal(ctx.BITUME.temoin,temoin);assert.equal(ctx.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),['culasse-alu','temoin']);
  const poste=ctx.BITUME.poste['culasse-alu'];
  return {poste,creer(options){ctx.options=options;try{return vm.runInContext("BITUME.poste['culasse-alu'].creer(options)",ctx,{timeout:2000});}finally{delete ctx.options;}}};
}
// Vérifier les arêtes orientées, les composantes fermées et leur volume signé.
function volumes(piece){
  const edges=new Map(),vertices=new Map(),parents=piece.tri.map((_,i)=>i);
  const root=i=>{while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;};
  const id=p=>{const key=JSON.stringify(p);if(!vertices.has(key))vertices.set(key,vertices.size);return vertices.get(key);};
  piece.tri.forEach((tri,i)=>{
    const v=tri.slice(0,3).map(id);
    for(let j=0;j<3;j++){
      const a=v[j],b=v[(j+1)%3],k=Math.min(a,b)+','+Math.max(a,b);
      if(!edges.has(k))edges.set(k,[]);
      const e=edges.get(k);if(e.length)parents[root(i)]=root(e[0][0]);
      e.push([i,a<b?1:-1]);
    }
  });
  for(const [k,e] of edges){assert.equal(e.length,2,`${piece.nom}: arête ${k}`);assert.equal(e[0][1]+e[1][1],0,piece.nom);}
  const composants=new Map();
  piece.tri.forEach((tri,i)=>{
    const k=root(i);if(!composants.has(k))composants.set(k,{origine:tri[0],volume:0,tri:[]});
    const c=composants.get(k),[a,b,d]=tri.slice(0,3).map(v=>sub(v,c.origine));
    c.volume+=dot(a,cross(b,d))/6;c.tri.push(tri);
  });
  for(const c of composants.values())assert.ok(c.volume>0,`${piece.nom}: volume inversé`);
  return [...composants.values()];
}
function verifier(pieces,niveau){
  assert.ok(pieces.length>0&&pieces.length<=14);
  const noms=new Set(),min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
  let nb=0,lisses=0;
  for(const p of pieces){
    assert.match(p.nom,/^poste-culasse-alu-.+$/);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,'culasse-alu');assert.ok([7,1.125,1.25].includes(p.mat));
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    assert.ok(p.tri.length);nb+=p.tri.length;
    for(const t of p.tri){
      assert.equal(t.length,6);
      t.forEach((v,i)=>{assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));if(i<3){v.forEach((k,j)=>{min[j]=Math.min(k,min[j]);max[j]=Math.max(k,max[j]);});}else proche(Math.hypot(...v),1);});
      const [a,b,c,na,nb,nc]=t,f=cross(sub(b,a),sub(c,a)),aire=Math.hypot(...f);
      assert.ok(aire>1e-12,p.nom);for(const n of [na,nb,nc])assert.ok(dot(f,n)/aire>1e-8,p.nom);
      if(na.some((v,i)=>Math.abs(v-nb[i])>1e-5||Math.abs(v-nc[i])>1e-5))lisses++;
    }
    const comp=volumes(p);
    if(p.nom.endsWith('-guides')){
      assert.equal(comp.length,12);
      for(const c of comp){
        const v=c.tri.flatMap(t=>t.slice(0,3)),xs=v.map(a=>a[0]),zs=v.map(a=>a[2]);
        const x=(Math.min(...xs)+Math.max(...xs))/2,z=(Math.min(...zs)+Math.max(...zs))/2;
        assert.ok(Math.abs(Math.abs(z)-.051)<.003);
        assert.ok(Math.min(...Array.from({length:6},(_,i)=>Math.abs(x-(i-2.5)*.073)))<.003);
        const haut=Math.max(...v.map(a=>a[1]));
        // Aucun triangle ne traverse l'alésage supérieur au centre du guide.
        for(const t of c.tri.filter(t=>t.slice(0,3).every(a=>Math.abs(a[1]-haut)<1e-8))){
          const signs=t.slice(0,3).map((a,i)=>{const b=t[(i+1)%3];return (b[0]-a[0])*(z-a[2])-(b[2]-a[2])*(x-a[0]);});
          assert.ok(signs.some(a=>a>1e-12)&&signs.some(a=>a< -1e-12),'alésage obturé');
        }
      }
    }
    if(p.nom.endsWith('-assises')||p.nom.endsWith('-rondelles-cuivre'))assert.equal(comp.length,12);
  }
  assert.equal(nb,niveau===0?3784:444);assert.ok(nb<=(niveau===0?3800:450));assert.ok(lisses>0);
  proche(min[0],-.25);proche(max[0],.25);proche(min[2],-.125);proche(max[2],.125);proche(min[1],0);
  assert.ok(max[1]>=.08&&max[1]<=.095);
  assert.ok(noms.has('poste-culasse-alu-guides')&&noms.has('poste-culasse-alu-joint-cuivre'));
  if(niveau===0){assert.ok(noms.has('poste-culasse-alu-assises'));assert.ok(noms.has('poste-culasse-alu-plan-usine'));}
}
test('module autonome, taille et placement',()=>{
  const {poste,creer}=charger();
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');
  assert.doesNotMatch(code,/\b(?:Date|document|window|fetch|XMLHttpRequest|WebSocket|Image|require|importScripts)\b|\bMath\s*\.\s*random|\bimport\s*(?:\(|['"{*])|\bexport\s/);
  const p=poste.placement;assert.ok(p.recul[0]>=0&&p.recul[1]>=p.recul[0]&&p.pas>0&&p.rayon>=Math.hypot(.25,.125));assert.equal(p.souplesse,0);assert.equal(p.raccord,0);
  verifier(creer(),0);
});
for(const niveau of [0,1])test('géométrie, normales, volumes, alésages, budget LOD '+niveau,()=>{
  const {creer}=charger();for(const graine of graines)verifier(creer({graine,niveau}),niveau);
});
test('déterminisme, saisons sans effet mécanique, entrées invalides et vent',()=>{
  const a=charger(),b=charger();
  for(const niveau of [0,1])for(const graine of graines){
    const options=Object.freeze({graine,niveau}),attendu=empreinte(a.creer(options));
    for(const saison of saisons)assert.equal(empreinte(a.creer({...options,saison,vent:1})),attendu);
    a.creer({graine:999,niveau:1-niveau});assert.equal(empreinte(a.creer(options)),attendu);assert.equal(empreinte(b.creer(options)),attendu);
  }
  const defaut=empreinte(a.creer());
  for(const options of [null,false,0,'alu',{}, {graine:NaN},{graine:Infinity},{graine:[]},{niveau:NaN},{niveau:'1'}])assert.equal(empreinte(a.creer(options)),defaut);
  assert.notEqual(empreinte(a.creer({graine:1})),empreinte(a.creer({graine:2})));
});
test('aucun tableau mutable partagé entre créations',()=>{
  const {creer}=charger();for(const niveau of [0,1]){
    const a=creer({niveau}),b=creer({niveau}),h=empreinte(b);
    a[0].couleur[0]=123;a[0].tri[0][0][0]=123;a[0].tri[0][3][0]=123;
    assert.equal(empreinte(b),h);assert.equal(empreinte(creer({niveau})),h);
  }
});
