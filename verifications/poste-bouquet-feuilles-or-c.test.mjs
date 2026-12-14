import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='bouquet-feuilles-or-c';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source);
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const graines=[0,1,7,46,448,-17,0xffffffff,20261214,'or','érable',''];
function charger(){
  const interdit=()=>{throw new Error('dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const ctx=vm.createContext({Math:Object.freeze(math),Date:interdit,fetch:interdit,require:interdit,Image:interdit,BITUME:{poste:{temoin},temoin}},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});
  assert.equal(ctx.BITUME.temoin,temoin);assert.equal(ctx.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),[nom,'temoin']);
  const poste=ctx.BITUME.poste[nom];
  return {poste,creer(o){ctx.options=o;try{return vm.runInContext('BITUME.poste["'+nom+'"].creer(options)',ctx,{timeout:2000});}finally{delete ctx.options;}}};
}
function verifier(pieces,niveau,saison,vent=0){
  let total=0,feuilles=0,lisses=0,bas=Infinity,haut=-Infinity,rayon=0;
  const noms=new Set(),pts=[];
  assert.ok(pieces.length>0&&pieces.length<=14);
  for(const p of pieces){
    assert.ok(p.nom.startsWith('poste-'+nom+'-')&&!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,nom);assert.ok([26,27].includes(p.mat));
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(x=>Number.isFinite(x)&&x>=0&&x<=1));
    assert.ok(p.tri.length);total+=p.tri.length;
    const aretes=new Map(),parents=p.tri.map((_,i)=>i),ids=new Map();
    const racine=i=>{while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;};
    const sommet=a=>{const k=JSON.stringify(a);if(!ids.has(k))ids.set(k,ids.size);return ids.get(k);};
    for(const [i,t] of p.tri.entries()){
      assert.equal(t.length,6);for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      const f=cross(sub(t[1],t[0]),sub(t[2],t[0])),aire=Math.hypot(...f);
      assert.ok(aire>1e-12);
      for(const n of t.slice(3)){assert.ok(Math.abs(Math.hypot(...n)-1)<1e-6);assert.ok(dot(f,n)/aire>1e-8);}
      if(t[3].some((x,j)=>Math.abs(x-t[4][j])>1e-5))lisses++;
      for(const v of t.slice(0,3)){bas=Math.min(bas,v[1]);haut=Math.max(haut,v[1]);rayon=Math.max(rayon,Math.hypot(v[0],v[2]));if(p.mat===27)pts.push(v);}
      const is=t.slice(0,3).map(sommet);
      for(let j=0;j<3;j++){
        const a=is[j],b=is[(j+1)%3],k=Math.min(a,b)+','+Math.max(a,b);
        if(!aretes.has(k))aretes.set(k,[]);const es=aretes.get(k);
        if(es.length)parents[racine(i)]=racine(es[0].i);es.push({i,s:a<b?1:-1});
      }
    }
    for(const es of aretes.values()){assert.equal(es.length,2,'volume fermé');assert.equal(es[0].s+es[1].s,0,'arête orientée');}
    const comps=new Map();
    for(const [i,t] of p.tri.entries()){
      const k=racine(i);if(!comps.has(k))comps.set(k,{o:t[0],vol:0,tri:[]});const c=comps.get(k);
      const [a,b,d]=t.slice(0,3).map(v=>sub(v,c.o));c.vol+=dot(a,cross(b,d))/6;c.tri.push(t);
    }
    for(const c of comps.values()){
      assert.ok(c.vol>0,'volume orienté vers extérieur');
      if(p.mat!==27)continue;
      feuilles++;const n=niveau===1?4:10;assert.equal(c.tri.length,2*n);
      // Chaque limbe : deux nappes jointes à un anneau, avec une nervure en relief.
      const a=c.tri[0][1],b=c.tri[n/2][1],l=Math.hypot(...sub(a,b));
      assert.ok(l>=.05999&&l<=.09001,'limbe 6–9 cm : '+l);
      const ep=Math.hypot(...sub(c.tri[0][0],c.tri[n][0]));assert.ok(ep>.001&&ep<.003,'épaisseur réelle');
      assert.ok(dot(sub(b,a),[a[0],0,a[2]])>-.003,'orientation extérieure');
    }
  }
  assert.equal(total,saison==='hiver'?(niveau===1?120:208):(niveau===1?248:1376));
  assert.equal(feuilles,saison==='hiver'?0:niveau===1?20:60);
  assert.ok(Math.abs(bas)<1e-8&&haut>.12&&haut<.65&&rayon<.61);assert.ok(lisses>0);
  if(pts.length){
    const ext=[0,2].map(j=>Math.max(...pts.map(v=>v[j]))-Math.min(...pts.map(v=>v[j])));
    assert.ok(Math.max(...ext)>.69&&Math.max(...ext)<1.02+Math.abs(vent)*.08,'envergure proche de 0,9 m');
    assert.equal(pieces.filter(p=>p.mat===27).length,4);
  }
}
test('registre autonome, taille et placement',()=>{
  const {poste,creer}=charger();assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  const p=poste.placement;assert.ok(p.recul[0]>=0&&p.recul[1]>=p.recul[0]&&p.pas>0&&p.rayon>0&&p.souplesse>=0&&p.souplesse<=1&&p.raccord===0);
  assert.doesNotMatch(source,/\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require)\b|\bMath\.random\b|\bDate\b/);
  verifier(creer(),0,'automne');
});
for(const niveau of [0,1])test('géométrie, normales, cotes, saisons, budgets LOD '+niveau,()=>{
  const {creer}=charger();for(const graine of graines)for(const saison of ['automne','printemps','ete','hiver'])verifier(creer({graine,niveau,saison}),niveau,saison);
  for(const vent of [-1,1])for(const graine of graines)verifier(creer({graine,niveau,vent}),niveau,'automne',vent);
});
test('saisons : trois ors et olive, printemps et été distincts, hiver sans feuilles',()=>{
  const {creer}=charger();const a=creer({graine:448});const palette=x=>x.filter(p=>p.mat===27).map(p=>p.couleur);
  assert.equal(hash(palette(a)),hash(palette(creer({saison:'automne'}))));
  for(const saison of ['printemps','ete']){const b=creer({saison});assert.notEqual(hash(palette(a)),hash(palette(b)));assert.equal(hash(a.map(p=>p.tri)),hash(b.map(p=>p.tri)));}
  assert.ok(creer({saison:'hiver'}).every(p=>p.mat===26));
});
test('déterminisme, diversification, repli et absence de partage mutable',()=>{
  const a=charger(),b=charger(),def=hash(a.creer());
  for(const o of [undefined,null,0,false,{}, {graine:NaN},{graine:Infinity},{saison:'inconnue'},{vent:NaN},{niveau:'1'}])assert.equal(hash(a.creer(o)),def);
  for(const niveau of [0,1]){const hs=new Set();for(const graine of graines){const o=Object.freeze({graine,niveau}),x=a.creer(o),h=hash(x);hs.add(h);a.creer({graine:'intercalée'});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);x[0].couleur[0]=42;x[0].tri[0][0][0]=42;assert.equal(hash(a.creer(o)),h);}assert.equal(hs.size,graines.length);}
  assert.notEqual(hash(a.creer({vent:1})),def);
});
