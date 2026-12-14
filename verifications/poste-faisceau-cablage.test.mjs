import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='faisceau-cablage';
const source=readFileSync(new URL('../src/poste/faisceau-cablage.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/faisceau-cablage.js'});
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const graines=[0,1,256,-17,0xffffffff,20261214,'cablage','',NaN,Infinity];
const saisons=['printemps','ete','automne','hiver'];
const total=ps=>ps.reduce((s,p)=>s+p.tri.length,0);
function charger(){
  const interdit=()=>{throw Error('dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const ctx=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,fetch:interdit,Image:interdit,require:interdit,performance:{now:interdit}}, {codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});
  assert.equal(ctx.BITUME.temoin,temoin);assert.equal(ctx.BITUME.poste.temoin,temoin);
  const poste=ctx.BITUME.poste[nom];
  return {poste,creer(o){ctx.options=o;try{return vm.runInContext("BITUME.poste['faisceau-cablage'].creer(options)",ctx,{timeout:2000});}finally{delete ctx.options;}}};
}
function volumes(p){
  const ids=new Map(),edges=new Map(),parents=p.tri.map((_,i)=>i);
  function racine(i){while(i!==parents[i]){parents[i]=parents[parents[i]];i=parents[i];}return i;}
  const id=v=>{const k=JSON.stringify(v);if(!ids.has(k))ids.set(k,ids.size);return ids.get(k);};
  for(const [i,t] of p.tri.entries()){
    const vs=t.slice(0,3).map(id);
    for(let j=0;j<3;j++){
      const a=vs[j],b=vs[(j+1)%3],k=Math.min(a,b)+','+Math.max(a,b);
      if(!edges.has(k))edges.set(k,[]);
      const es=edges.get(k);if(es.length)parents[racine(i)]=racine(es[0][0]);es.push([i,a<b?1:-1]);
    }
  }
  for(const es of edges.values()){assert.equal(es.length,2,p.nom+' arête fermée');assert.equal(es[0][1]+es[1][1],0,p.nom+' arête orientée');}
  const comps=new Map();
  for(const [i,t] of p.tri.entries()){
    const r=racine(i);if(!comps.has(r))comps.set(r,{o:t[0],v:0});const q=comps.get(r);
    const [a,b,c]=t.slice(0,3).map(v=>sub(v,q.o));q.v+=dot(a,cross(b,c))/6;
  }
  for(const {v} of comps.values())assert.ok(v>0,p.nom+' volume positif');
  return comps.size;
}
function bornes(p){
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
  for(const t of p.tri)for(const v of t.slice(0,3))for(let i=0;i<3;i++){min[i]=Math.min(min[i],v[i]);max[i]=Math.max(max[i],v[i]);}
  return {min,max};
}
function verifier(ps,niveau){
  assert.equal(ps.length,8);assert.ok(ps.length<=14);assert.equal(total(ps),niveau?492:4480);assert.ok(total(ps)<=(niveau?500:4500));
  const noms=new Set();let lisses=0;
  for(const p of ps){
    assert.match(p.nom,/^poste-faisceau-cablage-/);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,nom);assert.ok([7,7.375,17].includes(p.mat));assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    for(const t of p.tri){
      assert.equal(t.length,6);for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      const [a,b,c,...ns]=t,f=cross(sub(b,a),sub(c,a)),aire=Math.hypot(...f);
      assert.ok(aire>1e-12,p.nom+' aire');
      for(const n of ns){assert.ok(Math.abs(Math.hypot(...n)-1)<1e-9);assert.ok(dot(f,n)/aire>1e-6,p.nom+' normale sortante');}
      if(Math.hypot(...sub(ns[0],ns[1]))>1e-5)lisses++;
    }
    const nb=volumes(p);
    const b=bornes(p);
    assert.ok(b.min[1]>=-1e-9&&b.max[1]<.016,p.nom+' hauteur');
    assert.ok(Math.max(Math.abs(b.min[0]),Math.abs(b.max[0]))<.22);assert.ok(Math.max(Math.abs(b.min[2]),Math.abs(b.max[2]))<.025);
    if(p.nom.includes('fil-')){
      assert.equal(nb,1);assert.ok(Math.abs(b.max[1]-b.min[1]-.003)<1e-9,'diamètre fil 3 mm');
      // Les centres des deux bouchons du tube sont présents ; la somme des
      // distances entre centres d’anneaux mesure la longueur curviligne.
      const n=niveau?6:8,segments=niveau?6:18,centres=[];
      for(let i=0;i<segments;i++){
        const ring=p.tri.slice(i*2*n,(i+1)*2*n).filter((_,j)=>!(j%2)).map(t=>t[0]);
        centres.push([0,1,2].map(j=>ring.reduce((s,v)=>s+v[j],0)/n));
      }
      centres.push(p.tri[p.tri.length-1][0]);
      const l=centres.slice(1).reduce((s,v,i)=>s+Math.hypot(...sub(v,centres[i])),0);
      assert.ok(Math.abs(l-.4)<.002,'longueur 400 mm : '+l);
    }
    if(p.nom.endsWith('gaine-annelee'))assert.equal(nb,1,'gaine creuse fermée');
    if(p.nom.endsWith('connecteur-embase')||p.nom.endsWith('connecteur-fiche'))assert.equal(nb,2,'connecteur à chaque extrémité');
    if(p.nom.endsWith('serflex'))assert.equal(nb,niveau?6:9,'trois attaches avec têtes');
  }
  assert.ok(lisses>0);assert.ok(ps.some(p=>Math.abs(bornes(p).min[1])<1e-9),'sol y=0');
}

test('registre isolé, placement, taille et autonomie',()=>{
  const {poste,creer}=charger();assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  assert.deepEqual(JSON.parse(JSON.stringify(poste.placement)),{recul:[0,0],pas:.46,souplesse:0,rayon:.23,raccord:0});
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');
  assert.doesNotMatch(code,/\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require|Date|importScripts)\b|\bMath\s*\.\s*random\b/);
  assert.equal(hash(creer()),hash(creer({})));verifier(creer(),0);
});
for(const niveau of [0,1])test('géométrie, cotes, normales et budget LOD '+niveau,()=>{
  const {creer}=charger();for(const graine of graines)verifier(creer({niveau,graine}),niveau);
});
test('déterminisme, saisons sans effet sur la pièce mécanique, vent sans effet',()=>{
  const a=charger(),b=charger();
  for(const niveau of [0,1]){
    const empreintes=[];
    for(const graine of [0,1,256,-17,'cablage','']){
      const o=Object.freeze({graine,niveau});const ref=hash(a.creer(o));empreintes.push(ref);
      a.creer({graine:10,niveau:1-niveau});assert.equal(hash(a.creer(o)),ref);assert.equal(hash(b.creer(o)),ref);
      for(const saison of saisons)assert.equal(hash(a.creer({...o,saison,vent:1})),ref);
    }
    assert.equal(new Set(empreintes).size,empreintes.length);
  }
});
test('repli des options invalides et absence de partage mutable',()=>{
  const {creer}=charger(),ref=hash(creer());
  for(const o of [null,false,2,'invalide',{graine:NaN},{graine:Infinity},{graine:{}},{niveau:'1'},{niveau:NaN}])assert.equal(hash(creer(o)),ref);
  for(const niveau of [0,1]){
    const a=creer({niveau}),b=creer({niveau}),ref=hash(b);a[0].couleur[0]=99;a[0].tri[0][0][0]=99;a[0].tri[0][3][0]=99;
    assert.equal(hash(b),ref);assert.equal(hash(creer({niveau})),ref);
  }
});
