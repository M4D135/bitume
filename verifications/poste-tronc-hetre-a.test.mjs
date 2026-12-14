import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
const nom='tronc-hetre-a';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/'+nom+'.js'});
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const graines=[0,1,46,20261214,-17,0x7fffffff,0xffffffff,'hetre',''];
const saisons=['printemps','ete','automne','hiver'];
function charger(){
  const interdit=()=>{throw Error('dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const c=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,fetch:interdit,require:interdit,Image:interdit,document:undefined,window:undefined},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(c,{timeout:1000});assert.equal(c.BITUME.temoin,temoin);assert.equal(c.BITUME.poste.temoin,temoin);
  const poste=c.BITUME.poste[nom];assert.equal(typeof poste.creer,'function');
  return {poste,c,creer(o){c.options=o;try{return vm.runInContext('BITUME.poste["'+nom+'"].creer(options)',c,{timeout:2000});}finally{delete c.options;}}};
}
function verifierVolume(piece){
  const ids=new Map(),edges=new Map(),parent=piece.tri.map((_,i)=>i);
  const id=p=>{const k=JSON.stringify(p);if(!ids.has(k))ids.set(k,ids.size);return ids.get(k);};
  const root=i=>{while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i];}return i;};
  for(const [i,t] of piece.tri.entries()){
    const v=t.slice(0,3).map(id);
    for(let j=0;j<3;j++){const a=v[j],b=v[(j+1)%3],k=Math.min(a,b)+','+Math.max(a,b);
      if(!edges.has(k))edges.set(k,[]);const e=edges.get(k);if(e.length)parent[root(i)]=root(e[0][0]);e.push([i,a<b?1:-1]);}
  }
  for(const e of edges.values()){assert.equal(e.length,2,piece.nom+' fermé');assert.equal(e[0][1]+e[1][1],0,piece.nom+' orienté');}
  const vol=new Map();for(const [i,t] of piece.tri.entries()){const k=root(i);if(!vol.has(k))vol.set(k,{o:t[0],v:0});const q=vol.get(k),[a,b,c]=t.slice(0,3).map(p=>sub(p,q.o));q.v+=dot(a,cross(b,c))/6;}
  for(const q of vol.values())assert.ok(q.v>0,piece.nom+' extérieur');
}
function verifier(pieces,niveau){
  assert.ok(pieces.length>=4&&pieces.length<=14);let total=0,lisses=0;
  const names=new Set(),min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity],section=[];
  for(const p of pieces){assert.ok(p.nom.startsWith('poste-'+nom+'-'));assert.equal(p.groupe,nom);assert.ok(!names.has(p.nom));names.add(p.nom);
    assert.ok([26,27].includes(p.mat));assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));assert.ok(p.tri.length);total+=p.tri.length;
    for(const t of p.tri){assert.equal(t.length,6);for(let i=0;i<6;i++){const v=t[i];assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));if(i>=3)assert.ok(Math.abs(Math.hypot(...v)-1)<1e-6);else{for(let k=0;k<3;k++){min[k]=Math.min(min[k],v[k]);max[k]=Math.max(max[k],v[k]);}assert.ok(Math.hypot(v[0],v[2])<=.47);if(p.mat===27){assert.ok(v[1]<=.65);assert.ok(v[2]<0,'mousse au nord local');}}}
      const [a,b,c,na,nb,nc]=t,f=cross(sub(b,a),sub(c,a)),aire=Math.hypot(...f);assert.ok(aire>1e-12,p.nom+' triangle non dégénéré');for(const n of [na,nb,nc])assert.ok(dot(f,n)/aire>1e-8,p.nom+' normale sortante');if(na.some((v,i)=>Math.abs(v-nb[i])>1e-5))lisses++;
      if(p.nom.endsWith('-ecorce'))for(let i=0;i<3;i++){const a=t[i],b=t[(i+1)%3];if((a[1]<=1.3&&b[1]>=1.3)||(b[1]<=1.3&&a[1]>=1.3)){if(a[1]===b[1]){section.push(a,b);}else{const u=(1.3-a[1])/(b[1]-a[1]);section.push(a.map((v,k)=>v+u*(b[k]-v)));}}}
    }verifierVolume(p);
  }
  assert.ok(total<=(niveau===1?400:2500));assert.ok(lisses>0);assert.equal(min[1],0);assert.equal(max[1],5);
  assert.ok(section.length>0);for(const k of [0,2]){const v=section.map(p=>p[k]);const d=Math.max(...v)-Math.min(...v);assert.ok(d>=.50&&d<=.59,'diamètre à 1,3 m: '+d);}
  assert.ok(names.has('poste-'+nom+'-cicatrice'));assert.ok(pieces.some(p=>p.mat===27));return total;
}
test('registre autonome, placement et valeurs de repli',()=>{
  const {poste,c,creer}=charger();assert.equal(Object.keys(c.BITUME.poste).length,2);assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  const p=poste.placement;assert.ok(p.recul[0]>=0&&p.recul[1]>=p.recul[0]&&p.pas>0&&p.rayon>=.47);assert.equal(p.souplesse,0);assert.equal(p.raccord,0);
  const h=hash(creer());for(const o of [undefined,null,{},false,{graine:NaN},{graine:Infinity},{saison:'inconnue'},{niveau:'1'}])assert.equal(hash(creer(o)),h);
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');assert.doesNotMatch(code,/\b(?:Date|document|window|fetch|Image|require)\b|Math\s*\.\s*random/);
});
for(const niveau of [0,1])test('géométrie, cotes, normales, volumes, saisons et budget LOD '+niveau,()=>{const {creer}=charger();for(const graine of graines)for(const saison of saisons)verifier(creer({graine,niveau,saison}),niveau);});
test('déterminisme, diversité, indépendance et réduction LOD',()=>{
  const a=charger(),b=charger();for(const niveau of [0,1]){const hs=[];for(const graine of graines){const o=Object.freeze({graine,niveau});const x=a.creer(o),h=hash(x);a.creer({graine:'intercalée',niveau:1-niveau});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);hs.push(h);x[0].tri[0][0][0]=42;x[0].couleur[0]=42;assert.equal(hash(a.creer(o)),h);}
    assert.equal(new Set(hs).size,graines.length);const ps=saisons.map(saison=>a.creer({niveau,saison}));assert.equal(new Set(ps.map(hash)).size,4);assert.equal(new Set(ps.map(p=>hash(p.map(x=>x.tri)))).size,1);}
  assert.ok(verifier(a.creer({niveau:1}),1)<verifier(a.creer({niveau:0}),0));
});
