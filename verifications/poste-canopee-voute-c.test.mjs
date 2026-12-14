import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='canopee-voute-c';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/'+nom+'.js'});
const graines=[0,1,46,465,20261214,-17,0x7fffffff,0xffffffff,'voute',''];
const saisons=['printemps','ete','automne','hiver'];
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const compte=p=>p.reduce((s,q)=>s+q.tri.length,0);
function charger(){
  const interdit=()=>{throw new Error('dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const ctx=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,fetch:interdit,Image:interdit,require:interdit},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});
  assert.equal(ctx.BITUME.temoin,temoin);assert.equal(ctx.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),[nom,'temoin'].sort());
  return {poste:ctx.BITUME.poste[nom],creer(options){ctx.o=options;try{return vm.runInContext('BITUME.poste["'+nom+'"].creer(o)',ctx,{timeout:3000});}finally{delete ctx.o;}}};
}
function volumes(piece){
  const sommets=new Map(),aretes=new Map(),parent=piece.tri.map((_,i)=>i);
  const racine=i=>{while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i];}return i;};
  const id=p=>{const k=JSON.stringify(p);if(!sommets.has(k))sommets.set(k,sommets.size);return sommets.get(k);};
  piece.tri.forEach((t,i)=>{const v=t.slice(0,3).map(id);for(let j=0;j<3;j++){
    const a=v[j],b=v[(j+1)%3],k=Math.min(a,b)+','+Math.max(a,b),sens=a<b?1:-1;
    if(!aretes.has(k))aretes.set(k,[i,sens,1]);else{const e=aretes.get(k);parent[racine(i)]=racine(e[0]);e[1]+=sens;e[2]++;}
  }});
  for(const [,s,n] of aretes.values()){assert.equal(n,2,'arête fermée');assert.equal(s,0,'arête orientée');}
  const vs=new Map();piece.tri.forEach((t,i)=>{const r=racine(i);if(!vs.has(r))vs.set(r,[t[0],0]);const v=vs.get(r),[a,b,c]=t.slice(0,3).map(p=>sub(p,v[0]));v[1]+=dot(a,cross(b,c))/6;});
  for(const [,v] of vs.values())assert.ok(v>1e-12,piece.nom+' : volume extérieur positif '+v);
}
function verifier(p,niveau,saison){
  assert.ok(p.length>=3&&p.length<=14);assert.ok(compte(p)<=(niveau?900:6000));
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity],noms=new Set();let lisses=0,feuilles=0;
  for(const q of p){assert.ok(q.nom.startsWith('poste-'+nom+'-'));assert.equal(q.groupe,nom);assert.ok(!noms.has(q.nom));noms.add(q.nom);
    assert.ok([26,27].includes(q.mat));assert.equal(q.couleur.length,3);assert.ok(q.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));assert.ok(q.tri.length);
    if(q.mat===27)feuilles+=q.tri.length;
    for(const t of q.tri){assert.equal(t.length,6);for(let i=0;i<6;i++){
      assert.equal(t[i].length,3);assert.ok(t[i].every(Number.isFinite));
      if(i<3)for(let k=0;k<3;k++){min[k]=Math.min(min[k],t[i][k]);max[k]=Math.max(max[k],t[i][k]);}
      else assert.ok(Math.abs(Math.hypot(...t[i])-1)<1e-6,'normale unitaire');
    }
    const f=cross(sub(t[1],t[0]),sub(t[2],t[0])),aire=Math.hypot(...f);assert.ok(aire>1e-10,'triangle non dégénéré');
    for(const n of t.slice(3))assert.ok(dot(f,n)/aire>1e-8,'normale vers extérieur');
    if(Math.hypot(...sub(t[3],t[4]))>1e-5)lisses++;
    }volumes(q);
  }
  assert.ok(lisses>0&&feuilles>0);
  assert.ok(min[1]>=5&&max[1]<=9,'gabarit vertical');
  assert.ok(min[2]>=-5&&max[2]<=5&&max[2]-min[2]>=9.6,'largeur proche de 10 m');
  assert.ok(min[0]>=-3.5&&max[0]<=3.5&&max[0]-min[0]>=(saison==='hiver'?5.4:6.5),'profondeur nominale 7 m');
}
test('enveloppe autonome, placement et fichier inférieur à 14 Ko',()=>{
  const {poste,creer}=charger();assert.ok(Buffer.byteLength(source)<=14000);assert.equal(poste.placement.pas,7);assert.equal(poste.placement.rayon,5);assert.ok(poste.placement.souplesse>=0&&poste.placement.souplesse<=1);assert.equal(poste.placement.raccord,0);
  assert.equal(hash(creer()),hash(creer({graine:465,saison:'automne',niveau:0})));assert.equal(hash(creer({graine:NaN,vent:Infinity,saison:'inconnue'})),hash(creer()));
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');assert.doesNotMatch(code,/\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require|Date)\b|Math\s*\.\s*random/);
});
for(const niveau of [0,1])test('géométrie fermée, normales, cotes, saisons, budget niveau '+niveau,()=>{
  const {creer}=charger();for(const graine of graines)for(const saison of saisons)verifier(creer({graine,niveau,saison,vent:graine===0?-1:1}),niveau,saison);
});
test('saisons : palette, chute des feuilles et bois invariant',()=>{
  const {creer}=charger();for(const niveau of [0,1]){const p=saisons.map(saison=>creer({graine:465,niveau,saison}));
    assert.equal(new Set(p.map(hash)).size,4);assert.ok(compte(p[3])<compte(p[2])*.60);
    assert.equal(new Set(p.map(q=>hash(q.filter(r=>r.mat===26)))).size,1);}
});
test('déterminisme, vent, variation des graines et LOD',()=>{
  const a=charger(),b=charger();for(const niveau of [0,1]){
    const hs=new Set();for(const graine of graines){const o=Object.freeze({graine,niveau,saison:'automne',vent:.4});const h=hash(a.creer(o));hs.add(h);a.creer({graine:7,niveau:1-niveau});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);}
    assert.equal(hs.size,graines.length);assert.notEqual(hash(a.creer({niveau,vent:-1})),hash(a.creer({niveau,vent:1})));}
  assert.ok(compte(a.creer({niveau:1}))<compte(a.creer({niveau:0}))*.2);
});
