import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='rideau-lointain-b';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/'+nom+'.js'});
const graines=[0,1,373,20261214,-17,0x7fffffff,0xffffffff,'lisière','',46,79,177];
const saisons=['printemps','ete','automne','hiver'];
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const total=p=>p.reduce((s,x)=>s+x.tri.length,0);
function charger(){
  const interdit=()=>{throw new Error('dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const ctx=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,fetch:interdit,Image:interdit,require:interdit,document:undefined},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});
  assert.equal(ctx.BITUME.temoin,temoin);assert.equal(ctx.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),[nom,'temoin'].sort());
  return {poste:ctx.BITUME.poste[nom],creer(options){ctx.opt=options;try{return vm.runInContext('BITUME.poste["'+nom+'"].creer(opt)',ctx,{timeout:2000});}finally{delete ctx.opt;}}};
}
function verifier(pieces,niveau,saison){
  assert.ok(pieces.length>0&&pieces.length<=14);
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity],noms=new Set();
  let lisses=0;
  for(const p of pieces){
    assert.match(p.nom,/^poste-rideau-lointain-b-p[012]-(tronc|feuille[012])$/);
    assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,nom);assert.equal(p.mat,p.nom.endsWith('tronc')?26:27);
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    assert.ok(p.tri.length>0);
    const edges=new Map();
    let volume=0;
    for(const t of p.tri){
      assert.equal(t.length,6);
      for(const [j,v] of t.entries()){
        assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));
        if(j>=3)assert.ok(Math.abs(Math.hypot(...v)-1)<1e-6);
        else for(let k=0;k<3;k++){min[k]=Math.min(min[k],v[k]);max[k]=Math.max(max[k],v[k]);}
      }
      const [a,b,c,na,nb,nc]=t,f=cross(sub(b,a),sub(c,a)),aire=Math.hypot(...f);
      assert.ok(aire>1e-10,'triangle non dégénéré');
      for(const n of [na,nb,nc])assert.ok(dot(f,n)/aire>0,'normale extérieure');
      if(Math.hypot(...sub(na,nb))>1e-5)lisses++;
      volume+=dot(a,cross(b,c))/6;
      for(let j=0;j<3;j++){
        const a=JSON.stringify(t[j]),b=JSON.stringify(t[(j+1)%3]),key=a<b?a+'|'+b:b+'|'+a;
        const e=edges.get(key)||[0,0];e[0]++;e[1]+=a<b?1:-1;edges.set(key,e);
      }
    }
    for(const [n,sens] of edges.values()){assert.equal(n,2,'volume fermé');assert.equal(sens,0,'arête orientée');}
    assert.ok(volume>0,'volume positif');
  }
  assert.ok(lisses>0);
  for(let i=0;i<3;i++){assert.ok(noms.has('poste-'+nom+'-p'+i+'-tronc'));assert.ok([...noms].some(n=>n.includes('-p'+i+'-feuille')));}
  assert.ok(total(pieces)<=(niveau?500:3500));
  assert.ok(min[0]>=-15.001&&max[0]<=15.001&&max[0]-min[0]>=27);
  assert.equal(min[1],0);assert.ok(Math.abs(max[1]-14)<1e-6);
  assert.ok(min[2]>=-9&&max[2]<=9&&max[2]-min[2]>=8);
  if(saison==='hiver')assert.ok(pieces.filter(p=>p.mat===27).reduce((s,p)=>s+p.tri.length,0)<(niveau?150:700));
}
test('enveloppe autonome, placement et taille',()=>{
  const {poste,creer}=charger();const p=poste.placement;
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  assert.ok(p.recul[0]<=80&&p.recul[1]>=80&&p.pas===30&&p.souplesse>=0&&p.souplesse<=1&&p.rayon>=15&&p.raccord===0);
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');
  assert.doesNotMatch(code,/\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require|Date)\b|Math\s*\.\s*random/);
  assert.equal(hash(creer()),hash(creer({graine:373,saison:'automne',niveau:0})));
});
for(const niveau of [0,1])test('géométrie, cotes, normales, saisons et budget LOD '+niveau,()=>{
  const {creer}=charger();
  for(const graine of graines)for(const saison of saisons)for(const vent of [0,.8,-1])verifier(creer({graine,niveau,saison,vent}),niveau,saison);
});
test('déterminisme, variantes et niveaux',()=>{
  const a=charger(),b=charger();
  for(const niveau of [0,1]){
    const options=Object.freeze({graine:373,niveau,saison:'automne',vent:.3});
    const attendu=hash(a.creer(options));a.creer({graine:18,niveau:1-niveau});
    assert.equal(hash(a.creer(options)),attendu);assert.equal(hash(b.creer(options)),attendu);
    assert.notEqual(hash(a.creer({...options,graine:374})),attendu);
    assert.notEqual(hash(a.creer({...options,vent:-.3})),attendu);
    assert.equal(new Set(saisons.map(saison=>hash(a.creer({...options,saison})))).size,4);
  }
  assert.ok(total(a.creer({niveau:1}))<total(a.creer({niveau:0})));
  assert.ok(total(a.creer({saison:'hiver'}))<total(a.creer({saison:'automne'})));
});
test('robustesse et absence de partage mutable',()=>{
  const {creer}=charger(),ref=hash(creer());
  for(const o of [null,false,0,'',{}, {graine:NaN,vent:Infinity,niveau:'1',saison:'inconnue'}])assert.equal(hash(creer(o)),ref);
  const a=creer(),b=creer();a[0].couleur[0]=123;a[0].tri[0][0][0]=123;a[0].tri[0][3][0]=123;
  assert.equal(hash(b),ref);assert.equal(hash(creer()),ref);
});
