import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='tableau-bord-c';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/'+nom+'.js'});
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const graines=[0,1,46,20261214,-17,0x7fffffff,0xffffffff,'cockpit','',NaN];
function charger(){
  const interdit=()=>{throw new Error('Dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const contexte=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,
    performance:{now:interdit},crypto:{getRandomValues:interdit},fetch:interdit,Image:interdit,
    XMLHttpRequest:interdit,WebSocket:interdit,require:interdit,document:undefined,window:undefined},
    {codeGeneration:{strings:false,wasm:false}});
  script.runInContext(contexte,{timeout:1000});
  assert.equal(contexte.BITUME.temoin,temoin);assert.equal(contexte.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(),[nom,'temoin'].sort());
  return {placement:contexte.BITUME.poste[nom].placement,creer(options){
    contexte.o=options;try{return vm.runInContext("BITUME.poste['"+nom+"'].creer(o)",contexte,{timeout:2000});}
    finally{delete contexte.o;}
  }};
}
function volumes(piece){
  const sommets=new Map(),edges=new Map(),parents=piece.tri.map((_,i)=>i);
  const racine=i=>{while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;};
  const id=p=>{const k=JSON.stringify(p);if(!sommets.has(k))sommets.set(k,sommets.size);return sommets.get(k);};
  piece.tri.forEach((t,i)=>{const a=t.slice(0,3).map(id);for(let j=0;j<3;j++){
    const u=a[j],v=a[(j+1)%3],k=Math.min(u,v)+','+Math.max(u,v),sens=u<v?1:-1;
    if(!edges.has(k))edges.set(k,[]);const e=edges.get(k);if(e.length)parents[racine(i)]=racine(e[0][0]);e.push([i,sens]);
  }});
  for(const e of edges.values()){assert.equal(e.length,2,piece.nom+' : arête fermée');assert.equal(e[0][1]+e[1][1],0,piece.nom+' : orientation');}
  const v=new Map();piece.tri.forEach((t,i)=>{const k=racine(i);if(!v.has(k))v.set(k,{o:t[0],v:0});
    const c=v.get(k),[a,b,d]=t.slice(0,3).map(p=>sub(p,c.o));c.v+=dot(a,cross(b,d))/6;});
  for(const c of v.values())assert.ok(c.v>0,piece.nom+' : volume extérieur');
  return {composantes:v.size,euler:sommets.size-edges.size+piece.tri.length};
}
function rayons(piece,z,y){
  return piece.tri.filter(([a,b,c])=>{
    const d=(b[1]-a[1])*(c[2]-a[2])-(b[2]-a[2])*(c[1]-a[1]);if(Math.abs(d)<1e-12)return false;
    const u=((y-a[1])*(c[2]-a[2])-(z-a[2])*(c[1]-a[1]))/d;
    const v=((b[1]-a[1])*(z-a[2])-(b[2]-a[2])*(y-a[1]))/d;return u>=-1e-9&&v>=-1e-9&&u+v<=1+1e-9;
  }).length;
}
function verifier(pieces,niveau){
  assert.ok(pieces.length<=14);assert.equal(pieces.length,5);
  const noms=new Set(),min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];let n=0,lisses=0;
  const compte=[1,8,2,2,2];
  for(const [i,p] of pieces.entries()){
    assert.match(p.nom,/^poste-tableau-bord-c-.+$/);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,nom);assert.ok([7,1.125,1.25,7.375].includes(p.mat));
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));n+=p.tri.length;
    for(const t of p.tri){assert.equal(t.length,6);for(const [k,v] of t.entries()){
      assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));if(k<3)v.forEach((x,j)=>{min[j]=Math.min(min[j],x);max[j]=Math.max(max[j],x);});
      else assert.ok(Math.abs(Math.hypot(...v)-1)<1e-6);
    }
      const f=cross(sub(t[1],t[0]),sub(t[2],t[0])),a=Math.hypot(...f);assert.ok(a>1e-12,p.nom+' : triangle dégénéré');
      for(const nr of t.slice(3))assert.ok(dot(f,nr)/a>1e-8,p.nom+' : normale extérieure');
      if(t[3].some((x,j)=>Math.abs(x-t[4][j])>1e-5))lisses++;
    }
    const v=volumes(p);assert.equal(v.composantes,compte[i]);assert.equal(v.euler,i===0?-4:2*compte[i]);
  }
  assert.equal(n,niveau===0?4464:656);assert.ok(n<=(niveau===0?4500:700));assert.ok(lisses>0);
  assert.ok(Math.abs(max[2]-min[2]-.55)<.0002);assert.ok(Math.abs(min[1])<1e-8);
  assert.ok(max[1]>.19&&max[1]<.21);assert.ok(max[0]-min[0]<.07);
  for(const [z,r] of [[-.112,.0275],[0,.055],[.112,.0275]]){
    assert.equal(rayons(pieces[0],z,.105),0,'centre traversant');
    for(let i=0;i<8;i++){const a=i*Math.PI/4+.13;
      assert.equal(rayons(pieces[0],z+.9*r*Math.cos(a),.105+.9*r*Math.sin(a)),0,'diamètre utile libre');
      assert.ok(rayons(pieces[0],z+1.09*r*Math.cos(a),.105+1.09*r*Math.sin(a))>=2,'tôle autour du trou');
    }
  }
}
test('enveloppe autonome, taille et placement',()=>{
  const {placement,creer}=charger();assert.ok(Buffer.byteLength(source)<=14000);
  assert.equal(placement.souplesse,0);assert.equal(placement.raccord,0);assert.ok(placement.rayon>=.275);
  assert.equal(hash(creer()),hash(creer({})));assert.equal(hash(creer()),hash(creer({graine:NaN,niveau:NaN})));
  assert.doesNotMatch(source,/\bMath\s*\.\s*random\b|\bDate\b|\b(?:document|window|fetch|require|XMLHttpRequest)\b/);
});
for(const niveau of [0,1])test('géométrie, cotes, trois perçages et budget LOD '+niveau,()=>{
  const {creer}=charger();for(const graine of graines)verifier(creer({graine,niveau}),niveau);
});
test('déterminisme, indépendance de la saison et du vent, diversité des graines',()=>{
  const a=charger(),b=charger();for(const niveau of [0,1]){
    const options=Object.freeze({graine:46,niveau}),h=hash(a.creer(options));
    for(const saison of ['printemps','ete','automne','hiver'])assert.equal(hash(a.creer({...options,saison,vent:1})),h);
    assert.notEqual(hash(a.creer({graine:47,niveau})),h);assert.equal(hash(b.creer(options)),h);
    const p=a.creer(options);p[0].tri[0][0][0]=42;p[0].couleur[0]=1;assert.equal(hash(a.creer(options)),h);
  }
});
