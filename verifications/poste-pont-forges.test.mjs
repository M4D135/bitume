import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
const source=readFileSync(new URL('../src/poste/pont-forges.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/pont-forges.js'});
const hash=o=>createHash('sha256').update(JSON.stringify(o)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const close=(a,b)=>Math.abs(a-b)<1e-8;
const matieres=new Set([16,17,1.125,1.25,7,7.125,7.25,7.375,18.125,23,27,26,28,29.125]);
function charger(){
  const interdit=()=>{throw Error('dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin={};const c=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,fetch:interdit,Image:interdit,require:interdit,performance:{now:interdit}},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(c,{timeout:1000});assert.equal(c.BITUME.temoin,temoin);assert.equal(c.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(c.BITUME.poste).sort(),['pont-forges','temoin']);
  const poste=c.BITUME.poste['pont-forges'];return {poste,creer(o){c.o=o;try{return vm.runInContext('BITUME.poste["pont-forges"].creer(o)',c,{timeout:2000});}finally{delete c.o;}}};
}
function volumes(p){
  const ids=new Map(),edges=new Map(),parent=p.tri.map((_,i)=>i);
  const root=i=>{while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i];}return i;};
  const id=v=>{const k=JSON.stringify(v);if(!ids.has(k))ids.set(k,ids.size);return ids.get(k);};
  for(const [i,t] of p.tri.entries()){
    const v=t.slice(0,3).map(id);
    for(let j=0;j<3;j++){
      const a=v[j],b=v[(j+1)%3],k=Math.min(a,b)+','+Math.max(a,b);
      if(!edges.has(k))edges.set(k,[]);const e=edges.get(k);if(e.length)parent[root(i)]=root(e[0][0]);e.push([i,a<b?1:-1]);
    }
  }
  for(const [k,e] of edges){assert.equal(e.length,2,p.nom+' arête fermée '+k);assert.equal(e[0][1]+e[1][1],0,p.nom+' orientation '+k);}
  const parts=new Map();for(const [i,t] of p.tri.entries()){
    const r=root(i);if(!parts.has(r))parts.set(r,{o:t[0],v:0});const q=parts.get(r),[a,b,c]=t.slice(0,3).map(x=>sub(x,q.o));q.v+=dot(a,cross(b,c))/6;
  }
  for(const q of parts.values())assert.ok(q.v>0,p.nom+' volume extérieur');
}
function verifier(pieces,niveau){
  assert.ok(pieces.length>0&&pieces.length<=14);let compte=0,lisses=0;
  const noms=new Set(),min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
  let railG=false,railD=false,semelleG=false,semelleD=false;
  const socles=new Set();
  for(const p of pieces){
    assert.match(p.nom,/^poste-pont-forges-.+$/);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,'pont-forges');assert.ok(matieres.has(p.mat));
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));assert.ok(p.tri.length);compte+=p.tri.length;
    for(const t of p.tri){
      assert.equal(t.length,6);for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      const n=cross(sub(t[1],t[0]),sub(t[2],t[0])),a=Math.hypot(...n);assert.ok(a>1e-12,p.nom+' non dégénéré');
      for(const v of t.slice(3)){assert.ok(Math.abs(Math.hypot(...v)-1)<1e-8);assert.ok(dot(v,n)/a>1e-8,p.nom+' normale extérieure');}
      if(t[3].some((v,i)=>Math.abs(v-t[4][i])>1e-5))lisses++;
      for(const v of t.slice(0,3)){
        for(let i=0;i<3;i++){min[i]=Math.min(min[i],v[i]);max[i]=Math.max(max[i],v[i]);}
        if(Math.abs(v[2])<9-1e-8)assert.ok(v[1]>=6.5,'gabarit libre');
        if(p.nom.endsWith('-acier')&&v[1]>9&&v[1]<10.6){if(close(v[2],-9))semelleG=true;if(close(v[2],9))semelleD=true;}
        if(p.nom.endsWith('-usure')&&close(v[1],8.82)){if(close(Math.abs(v[2]+9),.075))railG=true;if(close(Math.abs(v[2]-9),.075))railD=true;}
        if(p.nom.endsWith('-pierre')&&close(v[1],0))socles.add(Math.sign(v[0])+','+Math.sign(v[2]));
      }
    }
    volumes(p);
  }
  assert.ok(compte<=(niveau===1?1100:9000));assert.ok(lisses>0);assert.ok(railG&&railD&&semelleG&&semelleD,'portée 18 m');assert.equal(socles.size,4);
  assert.ok(close(min[1],0));assert.ok(close(min[2],-10.775)&&close(max[2],10.775),'appuis centrés à ±10 m');
  assert.ok(min[0]>=-2.6&&max[0]<=2.6);assert.ok(max[1]>11&&max[1]<12);
  return compte;
}
test('enveloppe autonome, placement et taille',()=>{const {poste,creer}=charger();assert.ok(Buffer.byteLength(source)<=14000);assert.deepEqual(JSON.parse(JSON.stringify(poste.placement)),{recul:[0,0],pas:75,souplesse:0,rayon:11.5,raccord:0});assert.doesNotMatch(source.replace(/\/\/[^\n]*/g,''),/\b(?:document|window|fetch|Math\.random|Date|importScripts|require)\b/);assert.equal(hash(creer()),hash(creer({})));});
for(const niveau of [0,1])test('géométrie, volumes, normales, budgets et cotes LOD '+niveau,()=>{const {creer}=charger();for(const graine of [0,1,149,20261214,-17,0xffffffff,'forge',NaN])verifier(creer({graine,niveau}),niveau);});
test('déterminisme, saisons sans effet sur la charpente, diversité des graines',()=>{
  const a=charger(),b=charger();for(const niveau of [0,1]){
    const o=Object.freeze({graine:149,niveau}),h=hash(a.creer(o));
    for(const saison of ['printemps','ete','automne','hiver'])assert.equal(hash(a.creer({...o,saison,vent:1})),h);
    assert.notEqual(hash(a.creer({graine:150,niveau})),h);assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);
    const p=a.creer(o);p[0].tri[0][0][0]=999;p[0].couleur[0]=999;assert.equal(hash(a.creer(o)),h);
    assert.equal(hash(a.creer({niveau})),hash(a.creer({niveau,graine:NaN})));
  }
  assert.ok(verifier(a.creer({niveau:1}),1)<verifier(a.creer(),0));
});
