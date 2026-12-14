import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='bord-effrite-a', source=readFileSync(new URL('../src/poste/bord-effrite-a.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/bord-effrite-a.js'});
const graines=[0,1,46,20261214,-17,0x7fffffff,0xffffffff,'accotement','bord-érodé',''];
const saisons=['printemps','ete','automne','hiver'];
const empreinte=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
function charger(){
  const interdit=k=>()=>{throw Error('Dépendance interdite : '+k);};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit('random')});
  const temoin=Object.freeze({intact:true});
  const contexte=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),
    Date:interdit('Date'),fetch:interdit('fetch'),XMLHttpRequest:interdit('XMLHttpRequest'),
    WebSocket:interdit('WebSocket'),Image:interdit('Image'),require:interdit('require'),
    performance:{now:interdit('performance.now')},setTimeout:interdit('setTimeout')},
    {codeGeneration:{strings:false,wasm:false}});
  script.runInContext(contexte,{timeout:1000});assert.equal(contexte.BITUME.temoin,temoin);
  assert.equal(contexte.BITUME.poste.temoin,temoin);
  return {contexte,poste:contexte.BITUME.poste[nom],creer(options){
    contexte.options=options;try{return vm.runInContext("BITUME.poste['bord-effrite-a'].creer(options)",contexte,{timeout:3000});}
    finally{delete contexte.options;}}};
}
function volumes(piece){
  const ar=new Map(),vertices=new Map(),parents=piece.tri.map((_,i)=>i);
  const root=i=>{while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;};
  const id=p=>{const k=JSON.stringify(p);if(!vertices.has(k))vertices.set(k,vertices.size);return vertices.get(k);};
  piece.tri.forEach((t,i)=>{const a=t.slice(0,3).map(id);for(let j=0;j<3;j++){
    const u=a[j],v=a[(j+1)%3],k=Math.min(u,v)+','+Math.max(u,v),sens=u<v?1:-1;
    if(!ar.has(k))ar.set(k,[]);const vois=ar.get(k);if(vois.length)parents[root(i)]=root(vois[0][0]);vois.push([i,sens]);}});
  for(const vois of ar.values()){assert.equal(vois.length,2,piece.nom+' : arête fermée');assert.equal(vois[0][1]+vois[1][1],0,piece.nom+' : orientation');}
  const comps=new Map();piece.tri.forEach((t,i)=>{const r=root(i);if(!comps.has(r))comps.set(r,{o:t[0],v:0});
    const c=comps.get(r),[a,b,d]=t.slice(0,3).map(p=>sub(p,c.o));c.v+=dot(a,cross(b,d))/6;});
  for(const c of comps.values())assert.ok(c.v>0,piece.nom+' : volume extérieur');
  return comps.size;
}
function verifier(pieces,niveau){
  assert.ok(pieces.length>0&&pieces.length<=14);let total=0,lisses=0,fragments=0;
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity],noms=new Set();
  for(const p of pieces){assert.match(p.nom,/^poste-bord-effrite-a-.+$/);assert.equal(p.groupe,nom);
    assert.ok(!noms.has(p.nom));noms.add(p.nom);assert.ok([7,23,27].includes(p.mat));
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));assert.ok(p.tri.length>0);
    total+=p.tri.length;for(const t of p.tri){assert.equal(t.length,6);for(let i=0;i<6;i++){
      assert.equal(t[i].length,3);assert.ok(t[i].every(Number.isFinite));if(i<3){for(let j=0;j<3;j++){
        min[j]=Math.min(min[j],t[i][j]);max[j]=Math.max(max[j],t[i][j]);}}
      else assert.ok(Math.abs(Math.hypot(...t[i])-1)<1e-6);}
      const n=cross(sub(t[1],t[0]),sub(t[2],t[0])),a=Math.hypot(...n);assert.ok(a>1e-12,p.nom+' : face non dégénérée');
      for(const v of t.slice(3))assert.ok(dot(n,v)/a>0,p.nom+' : normale extérieure');
      if(t[3].some((v,i)=>Math.abs(v-t[4][i])>1e-5))lisses++;}
    const c=volumes(p);if(/-(cassure|eclat)$/.test(p.nom))fragments+=c;
  }
  assert.ok(total<=(niveau===0?2400:350));assert.equal(total,niveau===0?2398:346);
  assert.equal(min[0],-2);assert.equal(max[0],2);assert.equal(min[1],0);
  assert.ok(min[2]>=-.34-1e-9&&max[2]<=.62+1e-9);assert.ok(max[1]>.045&&max[1]<.11);
  assert.ok(lisses>0);assert.equal(fragments,niveau===0?38:4);
  assert.ok(noms.has('poste-'+nom+'-terre')&&noms.has('poste-'+nom+'-herbe0'));
}
function raccord(pieces,x){return pieces.filter(p=>/-(enrobe|terre)$/.test(p.nom)).map(p=>{
  const v=p.tri.flatMap(t=>t.slice(0,3)).filter(v=>v[0]===x).map(v=>JSON.stringify(v.slice(1)));
  return [p.nom,[...new Set(v)].sort()];});}

test('registre autonome, taille et placement',()=>{const {contexte,poste,creer}=charger();
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(),[nom,'temoin']);assert.ok(Buffer.byteLength(source)<=14000);
  assert.equal(poste.placement.pas,4);assert.equal(poste.placement.raccord,4);assert.ok(poste.placement.rayon>=Math.hypot(2,.62));
  assert.equal(empreinte(creer()),empreinte(creer({})));const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');
  assert.doesNotMatch(code,/\b(?:Date|document|window|fetch|XMLHttpRequest|WebSocket|Image|require|importScripts)\b|\bMath\s*\.\s*random|\bimport\s*(?:\(|['"{*])|\bexport\s/);
});
for(const niveau of [0,1])test('géométrie, normales, volumes, cotes et budget LOD '+niveau,()=>{
  const {creer}=charger();for(const graine of graines)verifier(creer({graine,niveau}),niveau);
});
test('raccord 4 m identique aux deux bouts, entre graines et LOD',()=>{const {creer}=charger();
  const ref=empreinte(raccord(creer({graine:0}),-2));for(const niveau of [0,1])for(const graine of graines){
    const p=creer({graine,niveau});assert.equal(empreinte(raccord(p,-2)),ref);assert.equal(empreinte(raccord(p,2)),ref);}
});
test('saisons : changement des seules teintes de l’herbe, défaut automne',()=>{const {creer}=charger();
  for(const niveau of [0,1]){const p=saisons.map(saison=>creer({niveau,saison,graine:46}));
    assert.equal(new Set(p.map(x=>empreinte(x))).size,4);assert.equal(new Set(p.map(x=>empreinte(x.map(q=>q.tri)))).size,1);
    assert.equal(new Set(p.map(x=>empreinte(x.filter(q=>q.mat!==27)))).size,1);
    assert.equal(empreinte(p[2]),empreinte(creer({niveau,graine:46})));}
});
test('déterminisme, variation des graines, entrées hors domaine et vent',()=>{const a=charger(),b=charger();
  for(const niveau of [0,1]){const hashes=[];for(const graine of graines){const o=Object.freeze({graine,niveau,saison:'ete'});
    const h=empreinte(a.creer(o));a.creer({graine:28,niveau:1-niveau});assert.equal(empreinte(a.creer(o)),h);assert.equal(empreinte(b.creer(o)),h);hashes.push(h);}
    assert.equal(new Set(hashes).size,graines.length);const def=empreinte(a.creer({niveau}));
    for(const graine of [null,NaN,Infinity,{},[]])assert.equal(empreinte(a.creer({niveau,graine})),def);
    const vent=a.creer({niveau,vent:1});verifier(vent,niveau);assert.notEqual(empreinte(vent),def);
    const x=a.creer({niveau}),y=a.creer({niveau});x[0].tri[0][0][0]=42;x[0].couleur[0]=42;
    assert.equal(empreinte(y),def);assert.equal(empreinte(a.creer({niveau})),def);
  }
});
