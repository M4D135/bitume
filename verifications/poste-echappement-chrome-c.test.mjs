import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='echappement-chrome-c';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source);
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const graines=[0,1,507,-17,0xffffffff,'ferro',''];
function charger(){
  const interdit=()=>{throw Error('dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin={intact:true};const contexte=vm.createContext({BITUME:{poste:{temoin}},Math:math,Date:interdit,
    fetch:interdit,Image:interdit,document:undefined,require:interdit},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(contexte,{timeout:1000});assert.equal(contexte.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(),[nom,'temoin'].sort());
  return contexte.BITUME.poste[nom];
}
function volumes(piece){
  const sommets=new Map(),edges=new Map(),parents=piece.tri.map((_,i)=>i);
  const root=i=>{while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;};
  function id(p){const k=JSON.stringify(p);if(!sommets.has(k))sommets.set(k,sommets.size);return sommets.get(k);}
  piece.tri.forEach((tri,i)=>{const a=tri.slice(0,3).map(id);for(let j=0;j<3;j++){
    const u=a[j],v=a[(j+1)%3],k=Math.min(u,v)+':'+Math.max(u,v),sens=u<v?1:-1;
    if(!edges.has(k))edges.set(k,[]);const e=edges.get(k);if(e.length)parents[root(i)]=root(e[0][0]);e.push([i,sens]);
  }});
  for(const e of edges.values()){assert.equal(e.length,2,piece.nom+' arête fermée');assert.equal(e[0][1]+e[1][1],0,piece.nom+' orientation');}
  const vs=new Map();piece.tri.forEach((tri,i)=>{const k=root(i);if(!vs.has(k))vs.set(k,{o:tri[0],v:0});
    const c=vs.get(k),[a,b,d]=tri.slice(0,3).map(p=>sub(p,c.o));c.v+=dot(a,cross(b,d))/6;});
  for(const c of vs.values())assert.ok(c.v>0,piece.nom+' volume positif');
}
function verifier(pieces,niveau){
  assert.ok(pieces.length>0&&pieces.length<=14);
  const noms=new Set(),min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];let total=0,lisses=0;
  for(const p of pieces){assert.ok(p.nom.startsWith('poste-'+nom+'-'));assert.equal(p.groupe,nom);
    assert.ok(!noms.has(p.nom));noms.add(p.nom);assert.ok([1.125,1.25,7].includes(p.mat));
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    total+=p.tri.length;assert.ok(p.tri.length>0);
    for(const t of p.tri){assert.equal(t.length,6);for(let i=0;i<6;i++){
      assert.equal(t[i].length,3);assert.ok(t[i].every(Number.isFinite));
      if(i<3){for(let j=0;j<3;j++){min[j]=Math.min(min[j],t[i][j]);max[j]=Math.max(max[j],t[i][j]);}}
      else assert.ok(Math.abs(Math.hypot(...t[i])-1)<1e-6);
    }const f=cross(sub(t[1],t[0]),sub(t[2],t[0])),a=Math.hypot(...f);assert.ok(a>1e-12);
      for(const n of t.slice(3))assert.ok(dot(f,n)/a>1e-8,p.nom+' normale sortante');
      if(t[3].some((v,j)=>Math.abs(v-t[4][j])>1e-5))lisses++;
    }volumes(p);
  }
  assert.ok(total<=(niveau===1?700:4500));assert.ok(lisses>0);
  assert.ok(Math.abs(min[0]+.3)<1e-8&&Math.abs(max[0]-.3)<1e-8,'longueur 0,60 m');
  assert.ok(Math.abs(min[1])<1e-8&&max[1]<.14,'ancrage et hauteur');
  assert.ok(min[2]>-.15&&max[2]<.15&&max[2]-min[2]>.26,'deux conduits séparés');
  for(const t of ['chrome','bleu','collier','suie'])assert.ok(noms.has('poste-'+nom+'-'+t));
  if(niveau===0)for(const t of ['violet','paille','soudure','vis'])assert.ok(noms.has('poste-'+nom+'-'+t));
  return total;
}
test('enveloppe autonome, taille et placement',()=>{
  const p=charger(),r=p.placement;assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  assert.ok(r.recul.length===2&&r.recul.every(Number.isFinite)&&r.pas>0&&r.rayon>=.33&&r.souplesse===0&&r.raccord===0);
  assert.equal(typeof p.creer,'function');assert.equal(hash(p.creer()),hash(p.creer({})));});
for(const niveau of [0,1])test('géométrie fermée, cotes, normales et budget niveau '+niveau,()=>{
  const {creer}=charger();for(const graine of graines)verifier(creer({graine,niveau}),niveau);});
test('déterminisme, saisons sans effet sur le métal, options et tableaux indépendants',()=>{
  const a=charger(),b=charger();for(const niveau of [0,1])for(const graine of graines){
    const o=Object.freeze({graine,niveau}),p=a.creer(o),h=hash(p);
    a.creer({graine:12,niveau:1-niveau});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);
    for(const saison of ['printemps','ete','automne','hiver'])assert.equal(hash(a.creer({...o,saison,vent:.9})),h);
    p[0].couleur[0]=42;p[0].tri[0][0][0]=42;assert.equal(hash(a.creer(o)),h);
  }assert.notEqual(hash(a.creer({graine:1})),hash(a.creer({graine:2})));
  for(const graine of [NaN,Infinity,null,{}])assert.equal(hash(a.creer({graine})),hash(a.creer()));
  assert.ok(verifier(a.creer({niveau:1}),1)<verifier(a.creer({niveau:0}),0));
});
