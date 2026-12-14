import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source=readFileSync(new URL('../src/poste/pedale-frein.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/pedale-frein.js'});
const NOM='pedale-frein', graines=[0,1,46,20261214,-17,0xffffffff,'frein',''];
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((x,i)=>x-b[i]),dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const proche=(a,b,e=1e-8)=>Math.abs(a-b)<e;
function charger(){
  const interdit=()=>{throw Error('dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const ctx=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,
    fetch:interdit,Image:interdit,XMLHttpRequest:interdit,WebSocket:interdit,require:interdit,
    document:undefined,window:undefined,performance:{now:interdit}}, {codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});
  assert.equal(ctx.BITUME.temoin,temoin);assert.equal(ctx.BITUME.poste.temoin,temoin);
  return {ctx,poste:ctx.BITUME.poste[NOM],creer(options){ctx.options=options;
    try{return vm.runInContext("BITUME.poste['pedale-frein'].creer(options)",ctx,{timeout:2000});}finally{delete ctx.options;}}};
}
function verifierVolume(p){
  const edges=new Map();let volume=0;
  for(const [a,b,c] of p.tri){
    volume+=dot(a,cross(b,c))/6;
    const ids=[a,b,c].map(v=>JSON.stringify(v));
    for(let i=0;i<3;i++){
      const x=ids[i],y=ids[(i+1)%3],k=x<y?x+'|'+y:y+'|'+x;
      const e=edges.get(k)||[0,0];e[0]++;e[1]+=x<y?1:-1;edges.set(k,e);
    }
  }
  for(const [k,e] of edges){assert.equal(e[0],2,p.nom+' arête fermée '+k);assert.equal(e[1],0,p.nom+' orientation '+k);}
  assert.ok(volume>0,p.nom+' volume extérieur');
}
function verifier(pieces,niveau){
  assert.ok(Array.isArray(pieces)&&pieces.length>0&&pieces.length<=14);
  let n=0,lisses=0;const noms=new Set(),min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
  for(const p of pieces){
    assert.match(p.nom,/^poste-pedale-frein-/);assert.equal(p.groupe,NOM);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.ok([7,1.125,1.25].includes(p.mat));assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(x=>Number.isFinite(x)&&x>=0&&x<=1));
    assert.ok(p.tri.length);n+=p.tri.length;
    for(const t of p.tri){
      assert.equal(t.length,6);for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      const f=cross(sub(t[1],t[0]),sub(t[2],t[0])),aire=Math.hypot(...f);assert.ok(aire>1e-12,p.nom);
      for(let i=0;i<3;i++){
        assert.ok(proche(Math.hypot(...t[i+3]),1,1e-6));assert.ok(dot(f,t[i+3])/aire>1e-8,p.nom+' normale extérieure');
        for(let j=0;j<3;j++){min[j]=Math.min(min[j],t[i][j]);max[j]=Math.max(max[j],t[i][j]);}
      }
      if(t[3].some((x,i)=>!proche(x,t[4][i],1e-5)))lisses++;
    }
    verifierVolume(p);
  }
  assert.equal(n,niveau===1?500:1724);assert.ok(n<=(niveau===1?500:4500));assert.ok(lisses>0);
  assert.ok(proche(min[1],0));assert.ok(max[1]>.19&&max[1]<.21);assert.ok(proche(max[2]-min[2],.12));
  const semelle=pieces.find(p=>p.nom.endsWith('semelle-perforee'));
  const C=Math.sqrt(1-.32*.32),S=.32;
  const local=p=>[p[2],S*(p[0]-.065)+C*p[1],-C*(p[0]-.065)+S*p[1]];
  const v=semelle.tri.flatMap(t=>t.slice(0,3).map(local));
  for(const [i,d] of [[0,.12],[1,.08],[2,.0085]])assert.ok(proche(Math.max(...v.map(p=>p[i]))-Math.min(...v.map(p=>p[i])),d));
  // Sonde chaque ouverture à son centre : aucune des deux peaux ne doit la boucher.
  const projections=semelle.tri.map(t=>t.slice(0,3).map(local));
  function traverse(u,y){return projections.some(([a,b,c])=>{
    const det=(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);if(Math.abs(det)<1e-12)return false;
    const l=((u-a[0])*(c[1]-a[1])-(y-a[1])*(c[0]-a[0]))/det;
    const m=((b[0]-a[0])*(y-a[1])-(b[1]-a[1])*(u-a[0]))/det;
    return l>=-1e-8&&m>=-1e-8&&l+m<=1+1e-8;
  });}
  for(let i=0;i<4;i++)for(const y of [.025,.055])assert.equal(traverse(-.051+.102*(i+.5)/4,y),false,'trou traversant');
  assert.equal(traverse(0,.04),true,'pont central plein');
  for(const suffixe of ['bras-fonte','nervures','axe','double-goupille','bagues-acier','relief-antiderapant'])assert.ok(noms.has('poste-'+NOM+'-'+suffixe));
}
test('registre autonome, taille et placement',()=>{
  const {ctx,poste}=charger();assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),[NOM,'temoin']);
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);assert.equal(typeof poste.creer,'function');
  assert.equal(poste.placement.souplesse,0);assert.equal(poste.placement.raccord,0);assert.ok(poste.placement.rayon>=.12);
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');
  assert.doesNotMatch(code,/\b(?:document|window|fetch|Image|Date|require|WebSocket)\b|Math\s*\.\s*random/);
});
for(const niveau of [0,1])test('géométrie, normales, cotes, trous et budget LOD '+niveau,()=>{
  const {creer}=charger();for(const graine of graines)verifier(creer({niveau,graine}),niveau);
});
test('déterminisme, saisons inertes et graines distinctes',()=>{
  const a=charger(),b=charger();for(const niveau of [0,1]){
    const options=Object.freeze({niveau,graine:46}),h=hash(a.creer(options));
    for(const saison of ['printemps','ete','automne','hiver'])assert.equal(hash(a.creer({...options,saison,vent:1})),h);
    a.creer({niveau:1-niveau,graine:'autre'});assert.equal(hash(a.creer(options)),h);assert.equal(hash(b.creer(options)),h);
    assert.notEqual(hash(a.creer({niveau,graine:47})),h);
  }
});
test('repli des options invalides et absence de partage mutable',()=>{
  const {creer}=charger(),def=hash(creer());
  for(const graine of [undefined,null,NaN,Infinity,-Infinity,{},[]])assert.equal(hash(creer({graine})),def);
  for(const options of [null,undefined,false,0,'frein',{}])assert.equal(hash(creer(options)),def);
  for(const niveau of [undefined,null,0,-1,2,'1',NaN])assert.equal(hash(creer({niveau})),def);
  const a=creer(),b=creer();a[0].couleur[0]=42;a[0].tri[0][0][0]=42;a[0].tri[0][3][0]=42;
  assert.equal(hash(b),def);assert.equal(hash(creer()),def);
});
