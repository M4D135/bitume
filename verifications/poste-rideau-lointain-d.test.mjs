import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='rideau-lointain-d';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/'+nom+'.js'});
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const graines=[0,1,559,20261214,-17,0x7fffffff,0xffffffff,'lisière',''];
const saisons=['printemps','ete','automne','hiver'];
function charger(){
  const interdit=()=>{throw Error('Dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const c=vm.createContext({Math:Object.freeze(math),BITUME:{poste:{temoin},temoin},Date:interdit,fetch:interdit,Image:interdit,require:interdit,XMLHttpRequest:interdit},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(c,{timeout:1000});assert.equal(c.BITUME.temoin,temoin);assert.equal(c.BITUME.poste.temoin,temoin);
  const poste=c.BITUME.poste[nom];assert.equal(typeof poste.creer,'function');
  return {poste,creer(o){c.options=o;try{return vm.runInContext('BITUME.poste["'+nom+'"].creer(options)',c,{timeout:2000});}finally{delete c.options;}}};
}
function verifier(pieces,niveau,saison){
  assert.ok(pieces.length>0&&pieces.length<=14);let total=0,lisses=0;
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity],noms=new Set();
  for(const p of pieces){
    assert.ok(p.nom.startsWith('poste-'+nom+'-')&&!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,nom);assert.ok([26,27].includes(p.mat));
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    assert.ok(p.tri.length);total+=p.tri.length;
    const edges=new Map();let volume=0;
    for(const t of p.tri){
      assert.equal(t.length,6);for(let i=0;i<6;i++){
        assert.equal(t[i].length,3);assert.ok(t[i].every(Number.isFinite));
        if(i<3)for(let k=0;k<3;k++){min[k]=Math.min(min[k],t[i][k]);max[k]=Math.max(max[k],t[i][k]);}
        else assert.ok(Math.abs(Math.hypot(...t[i])-1)<1e-6);
      }
      const [a,b,c,na,nb,nc]=t,f=cross(sub(b,a),sub(c,a)),aire=Math.hypot(...f);
      assert.ok(aire>1e-12);for(const n of [na,nb,nc])assert.ok(dot(f,n)/aire>1e-8);
      if(Math.hypot(...sub(na,nb))>1e-5)lisses++;
      volume+=dot(a,cross(b,c))/6;
      for(let j=0;j<3;j++){
        const a=JSON.stringify(t[j]),b=JSON.stringify(t[(j+1)%3]),key=a<b?a+'|'+b:b+'|'+a;
        const e=edges.get(key)||[0,0];e[0]++;e[1]+=a<b?1:-1;edges.set(key,e);
      }
    }
    assert.ok(volume>0,p.nom+' : volume extérieur');
    for(const [n,sens] of edges.values()){assert.equal(n,2,p.nom+' : arête fermée');assert.equal(sens,0,p.nom+' : arête orientée');}
  }
  assert.ok(total<=(niveau===0?3500:500));assert.ok(lisses>0);
  assert.ok(min[0]>=-15.5&&max[0]<=15.5&&max[0]-min[0]>=26);
  assert.ok(Math.abs(min[1])<1e-8&&max[1]>=13.98&&max[1]<=14.001);
  assert.ok(min[2]<-2.6&&max[2]>2.6&&max[2]-min[2]<=13);
  for(let i=0;i<3;i++)assert.ok(noms.has('poste-'+nom+'-tronc-'+i));
  assert.equal(pieces.some(p=>p.mat===27),saison!=='hiver');
  return total;
}
test('registre autonome, placement et taille',()=>{
  const {poste,creer}=charger();assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  const p=poste.placement;assert.ok(p.recul[0]<=80&&p.recul[1]>=80);assert.equal(p.pas,30);assert.equal(p.raccord,30);assert.ok(p.souplesse>=0&&p.souplesse<=1&&p.rayon>=15);
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');assert.doesNotMatch(code,/\b(?:document|window|fetch|Image|XMLHttpRequest|require|Date)\b|\bMath\s*\.\s*random\b/);
  assert.equal(hash(creer()),hash(creer({saison:'automne'})));
});
for(const niveau of [0,1])test('géométrie, normales, volumes, cotes, saisons et budget niveau '+niveau,()=>{
  const {creer}=charger();for(const graine of graines)for(const saison of saisons)verifier(creer({graine,niveau,saison,vent:.7}),niveau,saison);
});
test('déterminisme, saisons distinctes, LOD et paramètres invalides',()=>{
  const a=charger(),b=charger();for(const niveau of [0,1]){
    const uniques=new Set();for(const graine of graines){const o=Object.freeze({graine,niveau,saison:'automne',vent:-.5});const attendu=hash(a.creer(o));uniques.add(attendu);a.creer({graine:'autre',niveau:1-niveau});assert.equal(hash(a.creer(o)),attendu);assert.equal(hash(b.creer(o)),attendu);}
    assert.equal(uniques.size,graines.length);assert.equal(new Set(saisons.map(saison=>hash(a.creer({graine:559,niveau,saison})))).size,4);
    const p=a.creer({niveau}),q=a.creer({niveau});const avant=hash(q);p[0].couleur[0]=123;p[0].tri[0][0][0]=123;assert.equal(hash(q),avant);assert.equal(hash(a.creer({niveau})),avant);
  }
  assert.equal(hash(a.creer({graine:NaN,niveau:'1',vent:Infinity,saison:'inconnue'})),hash(a.creer()));
  for(const saison of saisons)assert.ok(verifier(a.creer({saison,niveau:1}),1,saison)<verifier(a.creer({saison,niveau:0}),0,saison));
});
