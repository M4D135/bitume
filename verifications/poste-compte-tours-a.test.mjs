import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='compte-tours-a';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source);
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const matieres=new Set([1.125,1.25,7,7.125,7.25,7.375,16,17,18.125,23,26,27,28,29.125]);
function charger(){
  const interdit=()=>{throw Error('dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const c=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,
    fetch:interdit,Image:interdit,XMLHttpRequest:interdit,WebSocket:interdit,require:interdit},
    {codeGeneration:{strings:false,wasm:false}});
  script.runInContext(c,{timeout:1000});
  assert.deepEqual(Object.keys(c.BITUME.poste).sort(),[nom,'temoin'].sort());
  assert.equal(c.BITUME.temoin,temoin);assert.equal(c.BITUME.poste.temoin,temoin);
  return c.BITUME.poste[nom];
}
function volumes(p){
  const ids=new Map(),edges=new Map(),parent=p.tri.map((_,i)=>i);
  function root(i){while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i];}return i;}
  p.tri.forEach((tr,i)=>{
    const v=tr.slice(0,3).map(a=>{const k=JSON.stringify(a);if(!ids.has(k))ids.set(k,ids.size);return ids.get(k);});
    for(let k=0;k<3;k++){
      const a=v[k],b=v[(k+1)%3],key=Math.min(a,b)+','+Math.max(a,b);
      if(!edges.has(key))edges.set(key,[]);
      const e=edges.get(key);if(e.length)parent[root(i)]=root(e[0][0]);e.push([i,a<b?1:-1]);
    }
  });
  for(const [k,e] of edges){assert.equal(e.length,2,p.nom+' arête fermée '+k);assert.equal(e[0][1]+e[1][1],0,p.nom+' arête orientée '+k);}
  const groupes=new Map();
  p.tri.forEach((tr,i)=>{
    const k=root(i);if(!groupes.has(k))groupes.set(k,{o:tr[0],v:0});
    const g=groupes.get(k),[a,b,c]=tr.slice(0,3).map(v=>sub(v,g.o));g.v+=dot(a,cross(b,c))/6;
  });
  for(const g of groupes.values())assert.ok(g.v>0,p.nom+' volume positif');
  return groupes.size;
}
function verifier(ps,niveau){
  assert.ok(ps.length<=14&&ps.length>=8);const noms=new Set(),min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
  let total=0,lisses=0,traits=0;
  for(const p of ps){
    assert.match(p.nom,/^poste-compte-tours-a-/);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,nom);assert.ok(matieres.has(p.mat));
    assert.ok(p.couleur.length===3&&p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    assert.ok(p.tri.length>0);total+=p.tri.length;
    for(const t of p.tri){
      assert.equal(t.length,6);
      t.forEach((v,i)=>{
        assert.equal(v.length,3);assert.ok(v.every(Number.isFinite),p.nom+' vecteur fini');
        if(i<3)for(let k=0;k<3;k++){min[k]=Math.min(min[k],v[k]);max[k]=Math.max(max[k],v[k]);}
        else assert.ok(Math.abs(Math.hypot(...v)-1)<1e-8,p.nom+' normale unitaire');
      });
      const f=cross(sub(t[1],t[0]),sub(t[2],t[0])),aire=Math.hypot(...f);
      assert.ok(aire>1e-12,p.nom+' triangle non dégénéré');
      for(const v of t.slice(3))assert.ok(dot(f,v)/aire>1e-8,p.nom+' normale extérieure');
      if(t[3].some((v,i)=>Math.abs(v-t[4][i])>1e-6))lisses++;
    }
    const nb=volumes(p);
    if(p.nom.includes('graduations'))traits+=nb;
    else assert.equal(nb,1,p.nom+' volume unique');
  }
  assert.equal(traits,50,'50 traits volumétriques dans les deux LOD');
  assert.ok(total<=(niveau===0?4500:700));assert.ok(lisses>0);
  assert.ok(Math.abs(min[1])<1e-9);assert.ok(Math.abs(max[1]-.11)<1e-9);
  assert.ok(Math.abs(max[2]-min[2]-.11)<1e-9);
  assert.ok(min[0]>=-.011&&max[0]<=.024);
  const find=s=>ps.find(p=>p.nom==='poste-'+nom+'-'+s);
  assert.equal(find('lunette').mat,1.25);assert.equal(find('fond').mat,7);
  assert.ok(find('aiguille').couleur[0]>find('aiguille').couleur[1]*4);
  const verre=find('verre');assert.ok(verre.alpha>0&&verre.alpha<.2);
  const xs=verre.tri.flatMap(t=>t.slice(0,3).map(v=>v[0]));
  assert.ok(Math.max(...xs)-Math.min(...xs)>.003,'verre bombé distinct');
  return total;
}
test('registre autonome, taille et placement',()=>{
  const p=charger(),a=p.placement;assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  assert.ok(a.recul.length===2&&a.recul.every(Number.isFinite));assert.equal(a.souplesse,0);assert.equal(a.raccord,0);assert.equal(a.rayon,.055);assert.ok(a.pas>=.11);
  assert.doesNotMatch(source,/\bMath\s*\.\s*random\b|\b(?:document|window|fetch|require|XMLHttpRequest|Date)\b/);
});
for(const niveau of [0,1])test('géométrie, cotes, normales et budget LOD '+niveau,()=>{
  const p=charger();for(const graine of [0,1,46,-17,0xffffffff,'bitume','',NaN,Infinity,null])verifier(p.creer({graine,niveau}),niveau);
});
test('déterminisme, valeurs limites, saisons neutres et LOD réduit',()=>{
  const a=charger(),b=charger();for(const niveau of [0,1]){
    const o=Object.freeze({graine:46,niveau}),h=hash(a.creer(o));
    assert.equal(h,hash(b.creer(o)));assert.notEqual(h,hash(a.creer({graine:1,niveau})));
    for(const saison of ['printemps','ete','automne','hiver'])assert.equal(h,hash(a.creer({...o,saison,vent:1})));
    for(const graine of [undefined,null,NaN,Infinity,{},[]])assert.equal(h,hash(a.creer({graine,niveau})));
    assert.equal(h,hash(a.creer(o)));const copie=a.creer(o);copie[0].tri[0][0][0]=42;copie[0].couleur[0]=42;assert.equal(h,hash(a.creer(o)));
  }
  assert.equal(hash(a.creer()),hash(a.creer({})));assert.equal(hash(a.creer()),hash(a.creer(null)));assert.equal(hash(a.creer()),hash(a.creer({niveau:'1'})));
  const compter=ps=>ps.reduce((s,p)=>s+p.tri.length,0);assert.ok(compter(a.creer({niveau:1}))<compter(a.creer()));
});
