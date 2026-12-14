import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='mat-drapeau-c';
const source=readFileSync(new URL('../src/poste/mat-drapeau-c.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/mat-drapeau-c.js'});
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const graines=[0,1,519,-17,0xffffffff,'mistral',''];
const matieres=new Set([1.125,1.25,7.375,23,29.125]);
function charger(){
  const interdit=()=>{throw Error('dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const contexte=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,fetch:interdit,Image:interdit,require:interdit,document:undefined,window:undefined},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(contexte,{timeout:1000});
  assert.equal(contexte.BITUME.temoin,temoin);
  assert.equal(contexte.BITUME.poste.temoin,temoin);
  return {contexte,poste:contexte.BITUME.poste[nom],creer(options){
    contexte.options=options;
    try{return vm.runInContext('BITUME.poste["mat-drapeau-c"].creer(options)',contexte,{timeout:2000});}
    finally{delete contexte.options;}
  }};
}
function volumes(piece){
  const ids=new Map(),edges=new Map(),parents=piece.tri.map((_,i)=>i);
  const root=i=>{while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;};
  const id=p=>{const k=JSON.stringify(p);if(!ids.has(k))ids.set(k,ids.size);return ids.get(k);};
  piece.tri.forEach((tri,i)=>{
    const v=tri.slice(0,3).map(id);
    for(let j=0;j<3;j++){
      const a=v[j],b=v[(j+1)%3],k=Math.min(a,b)+','+Math.max(a,b);
      if(!edges.has(k))edges.set(k,[]);
      const e=edges.get(k);if(e.length)parents[root(i)]=root(e[0][0]);e.push([i,a<b?1:-1]);
    }
  });
  for(const [k,e] of edges){assert.equal(e.length,2,piece.nom+' arête '+k);assert.equal(e[0][1]+e[1][1],0,piece.nom+' orientation');}
  const composants=new Map();
  piece.tri.forEach((tri,i)=>{
    const r=root(i);if(!composants.has(r))composants.set(r,{origine:tri[0],v:0});
    const obj=composants.get(r),[a,b,c]=tri.slice(0,3).map(p=>sub(p,obj.origine));
    obj.v+=dot(a,cross(b,c))/6;
  });
  for(const obj of composants.values())assert.ok(obj.v>0,piece.nom+' volume extérieur');
}
function verifier(pieces,niveau){
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity],noms=new Set();let total=0,lisses=0;
  assert.ok(pieces.length>0&&pieces.length<=14);
  for(const p of pieces){
    assert.match(p.nom,/^poste-mat-drapeau-c-.+$/);assert.equal(p.groupe,nom);
    assert.ok(!noms.has(p.nom));noms.add(p.nom);assert.ok(matieres.has(p.mat));
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    assert.ok(p.tri.length>0);total+=p.tri.length;
    for(const tri of p.tri){
      assert.equal(tri.length,6);
      for(let j=0;j<6;j++){
        assert.equal(tri[j].length,3);assert.ok(tri[j].every(Number.isFinite),p.nom+' NaN/Infini');
        if(j<3)for(let k=0;k<3;k++){min[k]=Math.min(min[k],tri[j][k]);max[k]=Math.max(max[k],tri[j][k]);}
        else assert.ok(Math.abs(Math.hypot(...tri[j])-1)<1e-6,p.nom+' normale unitaire');
      }
      const face=cross(sub(tri[1],tri[0]),sub(tri[2],tri[0])),aire=Math.hypot(...face);
      assert.ok(aire>1e-12,p.nom+' triangle non dégénéré');
      for(const n of tri.slice(3))assert.ok(dot(face,n)/aire>1e-8,p.nom+' normale orientée');
      if(tri[3].some((v,i)=>Math.abs(v-tri[4][i])>1e-5))lisses++;
    }
    volumes(p);
  }
  for(const suffixe of ['socle','mat','colliers','poulie','drisse','toile','ourlets'])assert.ok(noms.has('poste-'+nom+'-'+suffixe));
  assert.ok(lisses>0);assert.ok(total<=(niveau===0?2200:350));
  assert.ok(Math.abs(min[1])<1e-9&&Math.abs(max[1]-6)<1e-9,'mât de 6 m ancré');
  assert.ok(min[0]>=-.5&&max[0]<=.5&&min[2]>=-.25&&max[2]<=1.75,'encombrement');
  const t=pieces.find(p=>p.nom.endsWith('-toile')).tri,nu=niveau===0?20:6,nv=niveau===0?8:3,j=Math.floor(nv/2);
  let longueur=0;
  for(let i=0;i<nu;i++){const [a,b]=t[4*(j*nu+i)];longueur+=Math.hypot(...sub(b,a));}
  assert.ok(Math.abs(longueur-1.5)<(niveau===0?.08:.36),'développé médian '+longueur);
  const positions=t.flatMap(tri=>tri.slice(0,3));
  assert.ok(Math.max(...positions.map(p=>p[0]))-Math.min(...positions.map(p=>p[0]))>.06,'plis en volume');
  return total;
}
test('module autonome, placement et taille',()=>{
  const {contexte,poste,creer}=charger();
  assert.deepEqual(Object.keys(contexte.BITUME).sort(),['poste','temoin']);
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(),[nom,'temoin']);
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  const p=poste.placement;assert.ok(p.recul[0]>=0&&p.recul[1]>=p.recul[0]&&p.pas>0&&p.souplesse>=0&&p.souplesse<=1&&p.rayon>=1.5&&p.raccord===0);
  assert.equal(hash(creer()),hash(creer({})));
});
for(const niveau of [0,1])test('géométrie, normales, volumes, cotes et budget LOD '+niveau,()=>{
  const {creer}=charger();
  for(const graine of graines)for(const vent of [0,.38,.72,1])verifier(creer({graine,niveau,vent}),niveau);
});
test('déterminisme, vent, saison et graines',()=>{
  const a=charger(),b=charger();
  for(const niveau of [0,1]){
    const o=Object.freeze({graine:'mistral',niveau,vent:.72}),h=hash(a.creer(o));
    a.creer({graine:1,niveau:1-niveau,vent:0});
    assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);
    assert.notEqual(hash(a.creer({...o,vent:1})),h);
    assert.equal(new Set(graines.map(graine=>hash(a.creer({...o,graine})))).size,graines.length);
    for(const saison of ['printemps','ete','automne','hiver'])assert.equal(hash(a.creer({...o,saison})),h,'objet inerte');
    const x=a.creer(o);x[0].tri[0][0][0]=42;x[0].couleur[0]=42;assert.equal(hash(a.creer(o)),h);
  }
});
test('options non valides et niveaux stricts',()=>{
  const {creer}=charger(),h=hash(creer());
  for(const o of [null,undefined,false,0,'mât',{}])assert.equal(hash(creer(o)),h);
  for(const graine of [null,undefined,NaN,Infinity,{},[]])assert.equal(hash(creer({graine})),h);
  for(const vent of [null,undefined,NaN,Infinity,'0.5',{}])assert.equal(hash(creer({vent})),h);
  for(const niveau of [null,undefined,-1,2,'1',NaN])assert.equal(hash(creer({niveau})),h);
  assert.equal(hash(creer({vent:-1})),hash(creer({vent:0})));
  assert.equal(hash(creer({vent:2})),hash(creer({vent:1})));
});
