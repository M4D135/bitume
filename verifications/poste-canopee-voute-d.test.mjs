import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='canopee-voute-d';
const source=readFileSync(new URL('../src/poste/canopee-voute-d.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/canopee-voute-d.js'});
const graines=[0,1,558,20261214,-17,0x7fffffff,0xffffffff,'futaie','automne doré',''];
const saisons=['printemps','ete','automne','hiver'];
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const total=p=>p.reduce((s,a)=>s+a.tri.length,0);
function charger(){const interdit=n=>()=>{throw Error('interdit '+n);};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit('random')});
  const temoin=Object.freeze({intact:true});
  const contexte=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit('Date'),fetch:interdit('fetch'),require:interdit('require'),Image:interdit('Image'),setTimeout:interdit('timer')},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(contexte,{timeout:1000});assert.equal(contexte.BITUME.temoin,temoin);assert.equal(contexte.BITUME.poste.temoin,temoin);
  const module=contexte.BITUME.poste[nom];assert.equal(typeof module.creer,'function');
  return {module,contexte,creer(options){contexte.options=options;try{return vm.runInContext('BITUME.poste["canopee-voute-d"].creer(options)',contexte,{timeout:3000});}finally{delete contexte.options;}}};
}
function volumes(piece){const ar=new Map(),parents=piece.tri.map((_,i)=>i),ids=new Map();
  const root=i=>{while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;};
  const id=p=>{const k=JSON.stringify(p);if(!ids.has(k))ids.set(k,ids.size);return ids.get(k);};
  piece.tri.forEach((tri,i)=>{const a=tri.slice(0,3).map(id);for(let j=0;j<3;j++){const v=a[j],w=a[(j+1)%3],cle=Math.min(v,w)+','+Math.max(v,w),s=v<w?1:-1;
    if(!ar.has(cle))ar.set(cle,[]);const vois=ar.get(cle);if(vois.length)parents[root(i)]=root(vois[0][0]);vois.push([i,s]);}});
  for(const a of ar.values()){assert.equal(a.length,2,'volume fermé');assert.equal(a[0][1]+a[1][1],0,'arête orientée');}
  const vols=new Map();piece.tri.forEach((tri,i)=>{const r=root(i);if(!vols.has(r))vols.set(r,{o:tri[0],v:0});const q=vols.get(r),[a,b,c]=tri.slice(0,3).map(v=>sub(v,q.o));q.v+=dot(a,cross(b,c))/6;});
  for(const a of vols.values())assert.ok(a.v>0,'volume orienté vers extérieur '+piece.nom+' '+a.v);
}
function verifier(p,niveau,saison){const min=[Infinity,Infinity,Infinity],max=min.map(v=>-v),noms=new Set();let lisses=0;
  assert.ok(Array.isArray(p)&&p.length>=3&&p.length<=14);assert.ok(total(p)<=(niveau?900:6000));
  for(const a of p){assert.ok(a.nom.startsWith('poste-'+nom+'-'));assert.ok(!noms.has(a.nom));noms.add(a.nom);assert.equal(a.groupe,nom);
    assert.ok([26,27].includes(a.mat));assert.equal(a.couleur.length,3);assert.ok(a.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));assert.ok(a.tri.length);
    for(const t of a.tri){assert.equal(t.length,6);for(let i=0;i<6;i++){const v=t[i];assert.equal(v.length,3);assert.ok(v.every(Number.isFinite),'NaN/infini');if(i<3){for(let j=0;j<3;j++){min[j]=Math.min(min[j],v[j]);max[j]=Math.max(max[j],v[j]);}}else assert.ok(Math.abs(Math.hypot(...v)-1)<1e-6,'normale unitaire');}
      const f=cross(sub(t[1],t[0]),sub(t[2],t[0])),aire=Math.hypot(...f);assert.ok(aire>1e-12,'triangle non dégénéré');for(const n of t.slice(3))assert.ok(dot(f,n)/aire>1e-8,'normale vers extérieur');
      if(t[3].some((v,i)=>Math.abs(v-t[4][i])>1e-5))lisses++;}
    volumes(a);
  }
  assert.ok(lisses>0);assert.ok(min[0]>=-3.5&&max[0]<=3.5&&max[0]-min[0]>6.2,'profondeur 7 m : '+[min[0],max[0]]);
  assert.ok(min[2]>=-5&&max[2]<=5&&max[2]-min[2]>9.6,'largeur 10 m : '+[min[2],max[2]]);
  assert.ok(min[1]>=5&&min[1]<5.18&&max[1]<=9&&max[1]>8.3,'hauteur 5–9 m : '+[min[1],max[1]]);
  if(saison!=='hiver')assert.ok(p.some(a=>a.mat===27));
}
// Rayons verticaux : lumière libre à travers au moins une partie de la trouée.
function touche(tri,x,z){const [a,b,c]=tri;const d=(b[2]-c[2])*(a[0]-c[0])+(c[0]-b[0])*(a[2]-c[2]);if(Math.abs(d)<1e-12)return false;
  const u=((b[2]-c[2])*(x-c[0])+(c[0]-b[0])*(z-c[2]))/d,v=((c[2]-a[2])*(x-c[0])+(a[0]-c[0])*(z-c[2]))/d;return u>=0&&v>=0&&u+v<=1;}
test('registre autonome, placement et taille',()=>{const {module,contexte,creer}=charger();assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(),[nom,'temoin']);assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  const p=module.placement;assert.equal(p.recul.length,2);assert.ok(p.recul[0]<=p.recul[1]&&p.pas>0&&p.souplesse>=0&&p.souplesse<=1&&p.rayon>=5&&p.raccord===0);
  assert.equal(hash(creer()),hash(creer({saison:'automne'})));});
for(const niveau of [0,1])test('géométrie, saisons, cotes, budget, volumes niveau '+niveau,()=>{const {creer}=charger();for(const graine of graines)for(const saison of saisons)verifier(creer({graine,niveau,saison,vent:.7}),niveau,saison);});
test('trouée et variations saisonnières réelles',()=>{const {creer}=charger();for(const niveau of [0,1])for(const graine of [0,558,20261214]){const p=creer({graine,niveau}),tri=p.flatMap(a=>a.tri);let libres=0;for(let x=-.4;x<=.5;x+=.15)for(let z=-.65;z<=.15;z+=.15)if(!tri.some(t=>touche(t,x,z)))libres++;assert.ok(libres>=5,'trouée éclairante');
  const saison=saisons.map(saison=>hash(creer({graine,niveau,saison})));assert.equal(new Set(saison).size,4);assert.ok(total(creer({graine,niveau,saison:'hiver'}))<total(p));}});
test('déterminisme, vent, LOD et absence de partage mutable',()=>{const a=charger(),b=charger();for(const niveau of [0,1]){const opts=Object.freeze({graine:'futaie',niveau,saison:'automne',vent:.4}),p=a.creer(opts),h=hash(p);a.creer({graine:42,niveau:1-niveau});assert.equal(hash(a.creer(opts)),h);assert.equal(hash(b.creer(opts)),h);assert.notEqual(hash(a.creer({...opts,vent:-.4})),h);assert.notEqual(hash(a.creer({...opts,graine:'autre'})),h);p[0].tri[0][0][0]=42;p[0].couleur[0]=42;assert.equal(hash(a.creer(opts)),h);}
  assert.ok(total(a.creer({niveau:1}))<total(a.creer({niveau:0})));assert.equal(hash(a.creer({graine:NaN,vent:Infinity,saison:'inconnue'})),hash(a.creer()));});
