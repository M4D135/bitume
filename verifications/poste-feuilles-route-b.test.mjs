import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
const nom='feuilles-route-b';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/'+nom+'.js'});
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const graines=[0,1,46,368,20261214,-17,0x7fffffff,0xffffffff,'érable',''];
const saisons=['printemps','ete','automne','hiver'];
function charger(){
  const interdit=nom=>()=>{throw Error('Dépendance interdite : '+nom);};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit('Math.random')});
  const temoin=Object.freeze({intact:true});
  const ctx=vm.createContext({Math:Object.freeze(math),BITUME:{poste:{temoin},temoin},Date:interdit('Date'),fetch:interdit('fetch'),Image:interdit('Image'),require:interdit('require'),performance:{now:interdit('performance.now')}},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});
  assert.equal(ctx.BITUME.temoin,temoin);assert.equal(ctx.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),[nom,'temoin'].sort());
  return {poste:ctx.BITUME.poste[nom],creer(options){ctx.options=options;try{return vm.runInContext(`BITUME.poste['${nom}'].creer(options)`,ctx,{timeout:2000});}finally{delete ctx.options;}}};
}
function volumes(piece){
  const edges=new Map(),vertices=new Map(),parents=piece.tri.map((_,i)=>i);
  function root(i){while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;}
  function id(p){const k=JSON.stringify(p);if(!vertices.has(k))vertices.set(k,vertices.size);return vertices.get(k);}
  piece.tri.forEach((t,i)=>{const a=t.slice(0,3).map(id);for(let j=0;j<3;j++){
    const u=a[j],v=a[(j+1)%3],k=Math.min(u,v)+','+Math.max(u,v);if(!edges.has(k))edges.set(k,[]);
    const e=edges.get(k);if(e.length)parents[root(i)]=root(e[0][0]);e.push([i,u<v?1:-1]);
  }});
  for(const e of edges.values()){assert.equal(e.length,2,'volume fermé');assert.equal(e[0][1]+e[1][1],0,'arête orientée');}
  const sums=new Map();piece.tri.forEach((t,i)=>{const r=root(i);if(!sums.has(r))sums.set(r,{o:t[0],v:0});const e=sums.get(r),[a,b,c]=t.slice(0,3).map(p=>sub(p,e.o));e.v+=dot(a,cross(b,c))/6;});
  for(const e of sums.values())assert.ok(e.v>0,'volume orienté vers extérieur');
  return sums.size;
}
function verifier(pieces,niveau){
  let total=0,limbes=0,lisses=0,sol=Infinity,haut=0;
  const noms=new Set(),centres=[];
  assert.ok(pieces.length>0&&pieces.length<=14);
  for(const p of pieces){
    assert.match(p.nom,/^poste-feuilles-route-b-(limbe|nervures)-\d+$/);assert.equal(p.groupe,nom);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.ok([27,18.125].includes(p.mat));assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(x=>Number.isFinite(x)&&x>=0&&x<=1));
    total+=p.tri.length;
    for(const t of p.tri){
      assert.equal(t.length,6);
      for(let i=0;i<6;i++){
        assert.equal(t[i].length,3);assert.ok(t[i].every(Number.isFinite),'ni NaN ni infini');
        if(i>=3)assert.ok(Math.abs(Math.hypot(...t[i])-1)<1e-6,'normale unitaire');
        else{assert.ok(t[i][1]>=-1e-9&&t[i][1]<.075,'hauteur réaliste');assert.ok(Math.hypot(t[i][0],t[i][2])<=.77,'rayon déclaré');sol=Math.min(sol,t[i][1]);haut=Math.max(haut,t[i][1]);}
      }
      const n=cross(sub(t[1],t[0]),sub(t[2],t[0])),aire=Math.hypot(...n);assert.ok(aire>1e-12,'triangle non dégénéré');
      for(const v of t.slice(3))assert.ok(dot(v,n)/aire>1e-8,'normale vers extérieur');
      if(t[3].some((x,i)=>Math.abs(x-t[4][i])>1e-5))lisses++;
    }
    const nb=volumes(p);
    if(p.mat===27){
      limbes+=nb;const pas=niveau?10:40;assert.equal(p.tri.length,nb*pas);
      for(let i=0;i<p.tri.length;i+=pas){
        const v=Array.from(new Map(p.tri.slice(i,i+pas).flatMap(t=>t.slice(0,3)).map(q=>[JSON.stringify(q),q])).values());
        let d=0;for(const a of v)for(const b of v)d=Math.max(d,Math.hypot(...sub(a,b)));
        assert.ok(d>=.08-1e-8&&d<=.14+1e-8,'diamètre individuel de 8 à 14 cm');centres.push(v.reduce((a,b)=>a.map((x,j)=>x+b[j]/v.length),[0,0,0]));
      }
    }
  }
  assert.equal(limbes,14,'14 feuilles isolées aux deux niveaux');assert.equal(total,niveau?140:896);assert.ok(total<=(niveau?150:900));assert.ok(lisses>0);assert.ok(sol<1e-8&&haut>.008,'au sol, pointes relevées');
  for(let i=0;i<centres.length;i++)for(let j=i+1;j<centres.length;j++)assert.ok(Math.hypot(centres[i][0]-centres[j][0],centres[i][2]-centres[j][2])>.085,'feuilles espacées');
}
test('registre autonome, placement et source limitée',()=>{
  const {poste,creer}=charger();assert.equal(typeof poste.creer,'function');assert.ok(poste.placement.recul[0]<poste.placement.recul[1]&&poste.placement.recul[1]<=0);assert.equal(poste.placement.raccord,0);assert.equal(poste.placement.rayon,.77);assert.ok(poste.placement.pas>0&&poste.placement.souplesse===0);
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');assert.doesNotMatch(code,/\bMath\.random\b|\b(?:Date|document|window|fetch|Image|require)\b/);verifier(creer(),0);
});
for(const niveau of [0,1])test('géométrie, cotes, normales, volumes, budget LOD '+niveau,()=>{const {creer}=charger();for(const graine of graines)verifier(creer({graine,niveau}),niveau);});
test('saisons : quatre palettes et géométrie stable',()=>{const {creer}=charger();for(const niveau of [0,1]){const sorties=saisons.map(saison=>creer({graine:368,niveau,saison}));assert.equal(new Set(sorties.map(p=>hash(p.map(x=>x.couleur)))).size,4);assert.equal(new Set(sorties.map(p=>hash(p.map(x=>x.tri)))).size,1);for(const p of sorties)verifier(p,niveau);assert.equal(hash(creer({niveau})),hash(creer({niveau,saison:'automne'})));}});
test('graine et LOD déterministes, options intactes, repli sûr',()=>{const a=charger(),b=charger();for(const niveau of [0,1]){const empreintes=new Set();for(const graine of graines){const o=Object.freeze({graine,niveau,saison:'automne'}),h=hash(a.creer(o));a.creer({graine:999,niveau:1-niveau});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);empreintes.add(h);}assert.equal(empreintes.size,graines.length);}const h=hash(a.creer());for(const g of [undefined,null,NaN,Infinity,{},[]])assert.equal(hash(a.creer({graine:g})),h);for(const n of [undefined,null,-1,2,'1',NaN])assert.equal(hash(a.creer({niveau:n})),h);assert.equal(hash(a.creer({saison:'inconnue'})),h);});
test('créations indépendantes',()=>{const {creer}=charger();for(const niveau of [0,1]){const a=creer({niveau}),b=creer({niveau}),h=hash(b);a[0].couleur[0]=99;a[0].tri[0][0][0]=99;a[0].tri[0][3][0]=99;assert.equal(hash(b),h);assert.equal(hash(creer({niveau})),h);}});
