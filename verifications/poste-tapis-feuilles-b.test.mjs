import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='tapis-feuilles-b';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:nom+'.js'});
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const graines=[0,1,367,20261214,-17,0x7fffffff,0xffffffff,'lisière',''];
function charger(){
  const interdit=()=>{throw Error('dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const ctx=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,fetch:interdit,require:interdit,Image:interdit,document:undefined,window:undefined},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});
  assert.equal(ctx.BITUME.temoin,temoin);assert.equal(ctx.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),[nom,'temoin'].sort());
  return ctx.BITUME.poste[nom];
}
// Vérifie la fermeture et l'orientation de chaque feuille, même si plusieurs
// centaines de volumes indépendants partagent la même matière.
function volumes(piece){
  const sommets=new Map(), aretes=new Map(), parents=piece.tri.map((_,i)=>i);
  function racine(i){while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;}
  const sommet=p=>{const k=JSON.stringify(p);if(!sommets.has(k))sommets.set(k,sommets.size);return sommets.get(k);};
  piece.tri.forEach((t,i)=>{
    const ids=t.slice(0,3).map(sommet);
    for(let j=0;j<3;j++){
      const a=ids[j],b=ids[(j+1)%3],k=Math.min(a,b)+','+Math.max(a,b);
      if(!aretes.has(k))aretes.set(k,[]);const voisines=aretes.get(k);
      if(voisines.length)parents[racine(i)]=racine(voisines[0][0]);
      voisines.push([i,a<b?1:-1]);
    }
  });
  for(const a of aretes.values()){assert.equal(a.length,2,'volume fermé');assert.equal(a[0][1]+a[1][1],0,'arête orientée');}
  const comp=new Map();
  piece.tri.forEach((t,i)=>{const k=racine(i);if(!comp.has(k))comp.set(k,{o:t[0],v:0});const q=comp.get(k);const [a,b,c]=t.slice(0,3).map(p=>sub(p,q.o));q.v+=dot(a,cross(b,c))/6;});
  for(const q of comp.values())assert.ok(q.v>0,'volume orienté vers extérieur');
  return comp.size;
}
function verifier(pieces,niveau){
  let triangles=0, feuilles=0,lisses=0;const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity],noms=new Set();
  assert.ok(pieces.length>0&&pieces.length<=14);
  for(const p of pieces){
    assert.match(p.nom,/^poste-tapis-feuilles-b-limbe-\d+$/);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,nom);assert.equal(p.mat,27);assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    assert.ok(p.tri.length>0);triangles+=p.tri.length;
    for(const t of p.tri){
      assert.equal(t.length,6);
      t.forEach((v,i)=>{assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));if(i<3){v.forEach((c,j)=>{min[j]=Math.min(min[j],c);max[j]=Math.max(max[j],c);});}else assert.ok(Math.abs(Math.hypot(...v)-1)<1e-6);});
      const n=cross(sub(t[1],t[0]),sub(t[2],t[0])),a=Math.hypot(...n);assert.ok(a>1e-12);
      for(const v of t.slice(3))assert.ok(dot(v,n)/a>0,'normale extérieure');
      if(t[3].some((v,j)=>Math.abs(v-t[4][j])>1e-5))lisses++;
    }
    feuilles+=volumes(p);
  }
  assert.equal(triangles,niveau===1?500:3470);assert.ok(triangles<=(niveau===1?500:3500));
  assert.equal(feuilles,niveau===1?50:250);assert.ok(lisses>0);
  for(const a of [0,2]){assert.ok(Math.abs(min[a]+1)<1e-8);assert.ok(Math.abs(max[a]-1)<1e-8);}
  assert.ok(min[1]>=-1e-9&&min[1]<.002);assert.ok(max[1]>.02&&max[1]<.13);
}
test('registre autonome, taille et placement raccordable',()=>{
  const p=charger();assert.equal(typeof p.creer,'function');assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  assert.equal(p.placement.raccord,2);assert.equal(p.placement.pas,2);assert.ok(p.placement.rayon>=Math.SQRT2);
  assert.ok(p.placement.recul[0]>=0&&p.placement.recul[1]>=p.placement.recul[0]);assert.ok(p.placement.souplesse>=0&&p.placement.souplesse<=1);
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');assert.doesNotMatch(code,/\b(?:Date|document|window|fetch|require|Image|XMLHttpRequest)\b|\bMath\s*\.\s*random/);
});
for(const niveau of [0,1])test('normales, cotes, volumes, nombre de feuilles et budget LOD '+niveau,()=>{const p=charger();for(const graine of graines)verifier(p.creer({graine,niveau}),niveau);});
test('quatre saisons, pigments linéaires et géométrie stable',()=>{
  const p=charger();for(const niveau of [0,1]){
    const base=p.creer({graine:367,niveau});const empreintes=new Set();
    for(const saison of ['printemps','ete','automne','hiver']){const a=p.creer({graine:367,niveau,saison});verifier(a,niveau);assert.equal(hash(a.map(x=>x.tri)),hash(base.map(x=>x.tri)));empreintes.add(hash(a.map(x=>x.couleur)));}
    assert.equal(empreintes.size,4);assert.equal(hash(base),hash(p.creer({graine:367,niveau,saison:'inconnue'})));
  }
});
test('déterminisme, graines et absence de partage mutable',()=>{
  const p=charger(),q=charger();for(const niveau of [0,1]){
    const distinct=new Set();for(const graine of graines){const o=Object.freeze({graine,niveau}),a=p.creer(o),h=hash(a);distinct.add(h);p.creer({graine:29,niveau:1-niveau});assert.equal(hash(p.creer(o)),h);assert.equal(hash(q.creer(o)),h);a[0].tri[0][0][0]=42;a[0].couleur[0]=42;assert.equal(hash(p.creer(o)),h);}
    assert.equal(distinct.size,graines.length);
  }
  assert.equal(hash(p.creer()),hash(p.creer({graine:NaN,niveau:'1',saison:null})));
});
