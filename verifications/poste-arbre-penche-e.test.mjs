import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='arbre-penche-e';
const source=readFileSync(new URL('../src/poste/arbre-penche-e.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/arbre-penche-e.js'});
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const graines=[0,1,46,20261214,-17,0x7fffffff,0xffffffff,'automne',''];
const saisons=['printemps','ete','automne','hiver'];
const budgets=[7000,1500,250];
const compter=p=>p.reduce((s,x)=>s+x.tri.length,0);
function charger(){
  const interdit=()=>{throw new Error('Dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const ctx=vm.createContext({BITUME:{poste:{temoin}},Math:Object.freeze(math),Date:interdit,fetch:interdit,Image:interdit,require:interdit,document:undefined,window:undefined,performance:{now:interdit},crypto:{getRandomValues:interdit}},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});
  assert.equal(ctx.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),[nom,'temoin'].sort());
  return {api:ctx.BITUME.poste[nom],creer(options){ctx.options=options;try{return vm.runInContext(`BITUME.poste['${nom}'].creer(options)`,ctx,{timeout:3000});}finally{delete ctx.options;}}};
}
function verifier(pieces,niveau,saison,placement){
  assert.ok(pieces.length>0&&pieces.length<=14);
  assert.equal(new Set(pieces.map(p=>p.nom)).size,pieces.length);
  assert.ok(pieces.some(p=>p.nom.includes('tronc')));
  assert.equal(pieces.some(p=>p.mat===27),saison!=='hiver');
  let minY=Infinity,maxY=-Infinity,rad=0,retombe=Infinity,hautTronc=-Infinity,zHaut=0,lisses=0;
  for(const p of pieces){
    assert.ok(p.nom.startsWith('poste-'+nom+'-'));assert.equal(p.groupe,nom);
    assert.ok([26,27].includes(p.mat));assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    assert.ok(p.tri.length>0);
    // Chaque volume est fermé et ses arêtes sont parcourues en sens opposés.
    const edges=new Map(),parents=p.tri.map((_,i)=>i);
    const root=i=>{while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;};
    p.tri.forEach((t,index)=>{
      assert.equal(t.length,6);for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      const [a,b,c,...ns]=t,f=cross(sub(b,a),sub(c,a)),area=Math.hypot(...f);
      assert.ok(area>1e-12);
      for(const n of ns){assert.ok(Math.abs(Math.hypot(...n)-1)<1e-6);assert.ok(dot(f,n)/area>1e-8);}
      if(ns[0].some((v,i)=>Math.abs(v-ns[1][i])>1e-5))lisses++;
      for(let j=0;j<3;j++){
        const v=t[j],a=JSON.stringify(v),b=JSON.stringify(t[(j+1)%3]),key=a<b?a+'|'+b:b+'|'+a,sign=a<b?1:-1;
        if(edges.has(key)){const e=edges.get(key);e.n++;e.s+=sign;parents[root(index)]=root(e.i);}else edges.set(key,{n:1,s:sign,i:index});
        minY=Math.min(minY,v[1]);maxY=Math.max(maxY,v[1]);rad=Math.max(rad,Math.hypot(v[0],v[2]));
        if(p.mat===26&&v[2]<-5)retombe=Math.min(retombe,v[1]);
        if(p.nom.endsWith('-tronc')&&v[1]>hautTronc){hautTronc=v[1];zHaut=v[2];}
      }
    });
    for(const e of edges.values()){assert.equal(e.n,2);assert.equal(e.s,0);}
    const volumes=new Map();p.tri.forEach((t,i)=>{const k=root(i);if(!volumes.has(k))volumes.set(k,{o:t[0],v:0});const q=volumes.get(k),[a,b,c]=t.slice(0,3).map(v=>sub(v,q.o));q.v+=dot(a,cross(b,c))/6;});
    for(const q of volumes.values())assert.ok(q.v>0,'volume orienté vers l’extérieur');
  }
  assert.ok(lisses>0);assert.ok(compter(pieces)<=budgets[niveau]);
  assert.ok(Math.abs(minY)<1e-8);assert.ok(maxY>=11.5&&maxY<=12.6);
  assert.ok(rad<=placement.rayon);assert.ok(zHaut<-2.9);assert.ok(retombe>=4.65&&retombe<=5.7);
}
test('module autonome, taille et placement',()=>{
  const {api,creer}=charger();assert.ok(Buffer.byteLength(source)<=14000);assert.equal(typeof api.creer,'function');
  const p=api.placement;assert.ok(p.recul[0]>0&&p.recul[0]<p.recul[1]&&p.pas>0&&p.rayon>0&&p.souplesse>=0&&p.souplesse<=1);assert.equal(p.raccord,0);
  assert.equal(hash(creer()),hash(creer({})));assert.equal(hash(creer()),hash(creer({saison:'automne'})));
  for(const graine of [null,NaN,Infinity,{},[]])assert.equal(hash(creer({graine})),hash(creer()));
  const code=source.replace(/\/\/[^\r\n]*/g,'');assert.doesNotMatch(code,/\b(?:Date|document|window|fetch|Image|require)\b|Math\s*\.\s*random|\b(?:import|export)\s/);
});
for(const niveau of [0,1,2])test(`LOD ${niveau} : normales, volumes, cotes et budgets`,()=>{
  const {api,creer}=charger();for(const graine of graines)verifier(creer({graine,niveau}),niveau,'automne',api.placement);
  for(const saison of saisons)verifier(creer({graine:46,niveau,saison}),niveau,saison,api.placement);
});
test('saisons : feuillage distinct, fleurs puis samares, tronc inchangé',()=>{
  const {creer}=charger();for(const niveau of [0,1,2]){const p=saisons.map(saison=>creer({graine:8,niveau,saison}));
    assert.equal(new Set(p.map(hash)).size,4);assert.equal(new Set(p.map(x=>hash(x.filter(q=>q.mat===26)))).size,1);
    if(niveau===0){assert.ok(p[0].some(q=>q.nom.endsWith('-fleurs')));assert.ok(p[1].some(q=>q.nom.endsWith('-samares')));assert.ok(p[2].some(q=>q.nom.endsWith('-samares')));}
    assert.ok(!p[3].some(q=>q.mat===27));}
});
test('déterminisme, diversité et absence de partage mutable',()=>{
  const a=charger(),b=charger();for(const niveau of [0,1,2]){const options=Object.freeze({graine:46,niveau,saison:'automne'}),p=a.creer(options),h=hash(p);a.creer({graine:99,niveau});assert.equal(hash(b.creer(options)),h);assert.equal(hash(a.creer(options)),h);
    assert.equal(new Set(graines.map(graine=>hash(a.creer({graine,niveau})))).size,graines.length);p[0].couleur[0]=5;p[0].tri[0][0][0]=42;assert.equal(hash(a.creer(options)),h);}
  const n=[0,1,2].map(niveau=>compter(a.creer({niveau})));assert.deepEqual(n,[6944,1496,244]);
});
