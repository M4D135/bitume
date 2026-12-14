import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='tableau-bord-d';
const source=readFileSync(new URL('../src/poste/tableau-bord-d.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/tableau-bord-d.js'});
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const graines=[0,1,46,20261214,-17,0x7fffffff,0xffffffff,'cockpit','', 'émaillé'];
const saisons=['printemps','ete','automne','hiver'];
const matieres=new Set([1.125,7,7.25,7.375,18.125]);
function charger(){
  const interdit=n=>()=>{throw Error('Dépendance interdite : '+n);};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit('Math.random')});
  const temoin=Object.freeze({intact:true});
  const ctx=vm.createContext({Math:Object.freeze(math),BITUME:{poste:{temoin},temoin},Date:interdit('Date'),fetch:interdit('fetch'),XMLHttpRequest:interdit('XHR'),Image:interdit('Image'),require:interdit('require'),performance:Object.freeze({now:interdit('performance.now')})},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});
  assert.equal(ctx.BITUME.temoin,temoin);assert.equal(ctx.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),[nom,'temoin'].sort());
  return {poste:ctx.BITUME.poste[nom],creer(options){ctx.options=options;try{return vm.runInContext("BITUME.poste['tableau-bord-d'].creer(options)",ctx,{timeout:2000});}finally{delete ctx.options;}}};
}
// Vérifie les volumes fermés par arêtes et leurs composantes orientées.
function volumes(p){
  const aretes=new Map(),parent=p.tri.map((_,i)=>i),ids=new Map();
  const root=i=>{while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i];}return i;};
  const id=v=>{const k=JSON.stringify(v);if(!ids.has(k))ids.set(k,ids.size);return ids.get(k);};
  p.tri.forEach((t,i)=>{const a=t.slice(0,3).map(id);for(let j=0;j<3;j++){
    const u=a[j],v=a[(j+1)%3],k=Math.min(u,v)+','+Math.max(u,v),sens=u<v?1:-1;
    if(!aretes.has(k))aretes.set(k,[]);const e=aretes.get(k);if(e.length)parent[root(i)]=root(e[0][0]);e.push([i,sens]);
  }});
  for(const e of aretes.values()){assert.equal(e.length,2,p.nom+' arête fermée');assert.equal(e[0][1]+e[1][1],0,p.nom+' orientation');}
  const comps=new Map();p.tri.forEach((t,i)=>{const k=root(i);if(!comps.has(k))comps.set(k,{o:t[0],v:0});const q=comps.get(k),[a,b,c]=t.slice(0,3).map(v=>sub(v,q.o));q.v+=dot(a,cross(b,c))/6;});
  for(const q of comps.values())assert.ok(q.v>0,p.nom+' volume positif');
  return comps.size;
}
function croiseRayon(p,y,z){
  // Projection sur yz : le rayon parallèle à x doit être libre dans chaque alésage.
  for(const [a,b,c] of p.tri){
    const den=(b[1]-c[1])*(a[2]-c[2])+(c[2]-b[2])*(a[1]-c[1]);if(Math.abs(den)<1e-14)continue;
    const u=((b[1]-c[1])*(z-c[2])+(c[2]-b[2])*(y-c[1]))/den;
    const v=((c[1]-a[1])*(z-c[2])+(a[2]-c[2])*(y-c[1]))/den;
    if(u>=-1e-9&&v>=-1e-9&&u+v<=1+1e-9)return true;
  }return false;
}
function verifier(pieces,niveau){
  const noms=new Set(),min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity],comps=new Map();let total=0,lisses=0;
  assert.ok(pieces.length>0&&pieces.length<=14);
  for(const p of pieces){
    assert.match(p.nom,/^poste-tableau-bord-d-.+$/);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,nom);assert.ok(matieres.has(p.mat));assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    assert.ok(p.tri.length);total+=p.tri.length;
    for(const t of p.tri){assert.equal(t.length,6);for(let i=0;i<6;i++){
      assert.equal(t[i].length,3);assert.ok(t[i].every(Number.isFinite));
      if(i<3)for(let k=0;k<3;k++){min[k]=Math.min(min[k],t[i][k]);max[k]=Math.max(max[k],t[i][k]);}
      else assert.ok(Math.abs(Math.hypot(...t[i])-1)<1e-7);
    }
      const f=cross(sub(t[1],t[0]),sub(t[2],t[0])),aire=Math.hypot(...f);assert.ok(aire>1e-12);
      for(const n of t.slice(3))assert.ok(dot(f,n)/aire>1e-8,p.nom+' normale extérieure');
      if(t[3].some((v,i)=>Math.abs(v-t[4][i])>1e-5))lisses++;
    }
    comps.set(p.nom.slice(('poste-'+nom+'-').length),volumes(p));
  }
  assert.ok(total<=(niveau===0?4500:700));assert.ok(lisses>0);
  assert.ok(Math.abs(max[2]-min[2]-.55)<.001);assert.ok(Math.abs(min[1])<1e-8);
  assert.ok(max[1]>.19&&max[1]<.22);assert.ok(max[0]-min[0]<.045);
  assert.equal(comps.get('email'),1);assert.equal(comps.get('roule'),1);assert.equal(comps.get('vis'),8);
  for(const k of ['ecrous','soufflets','leviers'])assert.equal(comps.get(k),2);
  const panneau=pieces.find(p=>p.nom.endsWith('-email'));
  const dy=niveau===1?-.000214:0;
  for(const [z,y,r] of [[-.153,.108,.028],[0,.112,.0555],[.153,.108,.028]]){
    for(let i=0;i<12;i++){const a=i*Math.PI/6;
      assert.equal(croiseRayon(panneau,y+dy+.88*r*Math.sin(a),z+.88*r*Math.cos(a)),false,'alésage libre');
      assert.equal(croiseRayon(panneau,y+dy+1.04*r*Math.sin(a),z+1.04*r*Math.cos(a)),true,'bord plein');
    }
  }
  return total;
}
test('enveloppe autonome, registre et placement',()=>{
  const {poste,creer}=charger();assert.equal(typeof poste.creer,'function');assert.equal(poste.placement.souplesse,0);assert.equal(poste.placement.raccord,0);assert.equal(poste.placement.recul.length,2);assert.ok(poste.placement.rayon>=.275);assert.ok(poste.placement.pas>0);
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');assert.doesNotMatch(code,/\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require|Date)\b|\bMath\s*\.\s*random|\bimport\s*(?:\(|['"{*])|\bexport\s/);
  assert.equal(hash(creer()),hash(creer({})));
});
for(const niveau of [0,1])test('géométrie, normales, volumes, alésages, cotes et budget LOD '+niveau,()=>{
  const {creer}=charger();for(const graine of graines)verifier(creer({graine,niveau}),niveau);
});
test('déterminisme, saisons invariantes, graines et repli',()=>{
  const a=charger(),b=charger();for(const niveau of [0,1]){
    const hashes=new Set();for(const graine of graines){const o=Object.freeze({graine,niveau}),h=hash(a.creer(o));a.creer({graine:123,niveau:1-niveau});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);hashes.add(h);for(const saison of saisons)assert.equal(hash(a.creer({...o,saison,vent:1})),h);}
    assert.equal(hashes.size,graines.length);
  }
  const h=hash(a.creer());for(const graine of [null,NaN,Infinity,-Infinity,{},[]])assert.equal(hash(a.creer({graine})),h);
  for(const niveau of [undefined,null,0,-1,2,'1',NaN])assert.equal(hash(a.creer({niveau})),h);
  assert.ok(verifier(a.creer({niveau:1}),1)<verifier(a.creer(),0));
});
test('aucun tableau mutable partagé entre créations',()=>{
  const {creer}=charger(),a=creer(),b=creer(),h=hash(b);a[0].couleur[0]=1;a[0].tri[0][0][0]=42;a[0].tri[0][3][0]=42;assert.equal(hash(b),h);assert.equal(hash(creer()),h);
});
