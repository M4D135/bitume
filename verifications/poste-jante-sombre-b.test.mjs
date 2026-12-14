import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='jante-sombre-b';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/'+nom+'.js'});
const graines=[0,1,46,20261214,-17,0x7fffffff,0xffffffff,'ferro','jante',''];
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const total=p=>p.reduce((s,v)=>s+v.tri.length,0);
function charger(){
  const interdit=()=>{throw Error('dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const ctx=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,
    fetch:interdit,Image:interdit,WebSocket:interdit,XMLHttpRequest:interdit,require:interdit,
    performance:{now:interdit},crypto:{getRandomValues:interdit}}, {codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});
  assert.equal(ctx.BITUME.temoin,temoin);assert.equal(ctx.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),[nom,'temoin']);
  return ctx.BITUME.poste[nom];
}
// Vérification topologique par coordonnées, y compris les plis de normales.
function volumes(piece){
  const sommets=new Map(),aretes=new Map(),parents=piece.tri.map((_,i)=>i);
  const root=i=>{while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;};
  const id=p=>{const k=JSON.stringify(p);if(!sommets.has(k))sommets.set(k,sommets.size);return sommets.get(k);};
  piece.tri.forEach((tri,i)=>{
    const ids=tri.slice(0,3).map(id);
    for(let j=0;j<3;j++){
      const a=ids[j],b=ids[(j+1)%3],k=Math.min(a,b)+','+Math.max(a,b);
      if(!aretes.has(k))aretes.set(k,[]);
      const e=aretes.get(k);if(e.length)parents[root(i)]=root(e[0][0]);e.push([i,a<b?1:-1]);
    }
  });
  for(const e of aretes.values()){assert.equal(e.length,2,piece.nom+' fermé');assert.equal(e[0][1]+e[1][1],0,piece.nom+' orienté');}
  const v=new Map();
  piece.tri.forEach((tri,i)=>{const k=root(i);if(!v.has(k))v.set(k,{o:tri[0],v:0});const q=v.get(k);const [a,b,c]=tri.slice(0,3).map(p=>sub(p,q.o));q.v+=dot(a,cross(b,c))/6;});
  for(const q of v.values())assert.ok(q.v>0,piece.nom+' volume extérieur');
  return v.size;
}
function verifier(p,niveau){
  assert.ok(p.length>0&&p.length<=14);
  assert.equal(total(p),niveau?792:4864);assert.ok(total(p)<=(niveau?800:5000));
  const noms=new Set(),lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];let lisses=0;
  for(const piece of p){
    assert.ok(piece.nom.startsWith('poste-'+nom+'-'));assert.ok(!noms.has(piece.nom));noms.add(piece.nom);
    assert.equal(piece.groupe,nom);assert.ok([1.125,7,7.25].includes(piece.mat));
    assert.equal(piece.couleur.length,3);assert.ok(piece.couleur.every(x=>Number.isFinite(x)&&x>=0&&x<=1));
    for(const t of piece.tri){
      assert.equal(t.length,6);
      for(let j=0;j<6;j++){
        assert.equal(t[j].length,3);assert.ok(t[j].every(Number.isFinite));
        if(j<3){for(let k=0;k<3;k++){lo[k]=Math.min(lo[k],t[j][k]);hi[k]=Math.max(hi[k],t[j][k]);}}
        else assert.ok(Math.abs(Math.hypot(...t[j])-1)<1e-8);
      }
      const face=cross(sub(t[1],t[0]),sub(t[2],t[0])),aire=Math.hypot(...face);
      assert.ok(aire>1e-12,piece.nom+' triangle non dégénéré');
      for(let j=3;j<6;j++)assert.ok(dot(face,t[j])/aire>0,piece.nom+' normale extérieure');
      if(t[3].some((v,i)=>Math.abs(v-t[4][i])>1e-5))lisses++;
    }
    assert.equal(volumes(piece),piece.nom.endsWith('branches-forgees')?10:1);
  }
  assert.ok(lisses>0);
  assert.ok(Math.abs(lo[1])<1e-10);assert.ok(Math.abs(hi[1]-.36)<1e-10);
  assert.ok(Math.abs(hi[0]-lo[0]-.36)<1e-10);
  assert.ok(hi[2]-lo[2]>.23&&hi[2]-lo[2]<.25);
  for(const suffixe of ['tonneau','levre-usinee','branches-forgees','moyeu','ecrou-dore','axe','joint-valve','valve'])assert.ok(noms.has('poste-'+nom+'-'+suffixe));
  const avant=p.find(q=>q.nom.endsWith('levre-usinee')),moyeu=p.find(q=>q.nom.endsWith('moyeu'));
  const zmax=q=>Math.max(...q.tri.flatMap(t=>t.slice(0,3).map(v=>v[2])));
  assert.ok(zmax(avant)-zmax(moyeu)>.08,'déport profond');
}
test('enveloppe autonome, placement et taille',()=>{
  const p=charger();assert.equal(typeof p.creer,'function');assert.equal(p.placement.souplesse,0);assert.equal(p.placement.raccord,0);assert.equal(p.placement.rayon,.18);
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');
  assert.doesNotMatch(code,/\b(?:Date|document|window|fetch|XMLHttpRequest|WebSocket|Image|require|importScripts)\b|\bMath\s*\.\s*random|\bimport\s*\(/);
});
for(const niveau of [0,1])test('géométrie, normales, volumes, cotes et budget LOD'+niveau,()=>{
  const {creer}=charger();for(const graine of graines)verifier(creer({graine,niveau}),niveau);
});
test('déterminisme, indépendance des appels et diversité des graines',()=>{
  const a=charger(),b=charger();for(const niveau of [0,1]){
    const uniques=new Set();for(const graine of graines){const o=Object.freeze({graine,niveau}),h=hash(a.creer(o));uniques.add(h);
      a.creer({graine:17,niveau:1-niveau});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);
    }assert.equal(uniques.size,graines.length);
  }
});
test('saisons et vent sans effet mécanique; options invalides déterministes',()=>{
  const {creer}=charger(),def=hash(creer());
  for(const o of [null,undefined,{},false,0,'jante',{graine:NaN},{graine:Infinity},{graine:null},{niveau:2},{niveau:'1'}])assert.equal(hash(creer(o)),def);
  for(const niveau of [0,1])for(const saison of ['printemps','ete','automne','hiver'])assert.equal(hash(creer({niveau,saison,vent:1})),hash(creer({niveau})));
});
test('aucun partage mutable entre créations',()=>{
  const {creer}=charger();for(const niveau of [0,1]){const a=creer({niveau}),b=creer({niveau}),h=hash(b);a[0].couleur[0]=1;a[0].tri[0][0][0]=42;a[0].tri[0][3][0]=42;assert.equal(hash(b),h);assert.equal(hash(creer({niveau})),h);}
});
