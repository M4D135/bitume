import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source=readFileSync(new URL('../src/poste/bras-train.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/bras-train.js'});
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const graines=[0,1,46,20261214,-17,0xffffffff,'alliage','',NaN,Infinity,null];
const saisons=['printemps','ete','automne','hiver'];
function charger(){
  const interdit=nom=>()=>{throw new Error('Dépendance interdite : '+nom);};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit('Math.random')});
  const temoin=Object.freeze({intact:true});
  const ctx=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit('Date'),fetch:interdit('fetch'),XMLHttpRequest:interdit('XMLHttpRequest'),Image:interdit('Image'),require:interdit('require'),WebSocket:interdit('WebSocket')},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});
  assert.equal(ctx.BITUME.temoin,temoin);assert.equal(ctx.BITUME.poste.temoin,temoin);
  return {ctx,poste:ctx.BITUME.poste['bras-train'],creer(options){ctx.options=options;try{return vm.runInContext("BITUME.poste['bras-train'].creer(options)",ctx,{timeout:2000});}finally{delete ctx.options;}}};
}
// Vérifie la fermeture de chaque composante, y compris les alésages :
// deux triangles par arête et des orientations opposées ; volume signé positif.
function verifierVolumes(piece){
  const ids=new Map(),edges=new Map(),parent=piece.tri.map((_,i)=>i);
  const root=i=>{while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i];}return i;};
  const id=p=>{const k=JSON.stringify(p);if(!ids.has(k))ids.set(k,ids.size);return ids.get(k);};
  for(const [i,t] of piece.tri.entries()){
    const v=t.slice(0,3).map(id);
    for(let j=0;j<3;j++){
      const a=v[j],b=v[(j+1)%3],k=Math.min(a,b)+','+Math.max(a,b);
      if(!edges.has(k))edges.set(k,[]);const e=edges.get(k);
      if(e.length)parent[root(i)]=root(e[0][0]);e.push([i,a<b?1:-1]);
    }
  }
  for(const e of edges.values()){assert.equal(e.length,2,piece.nom+' : arête fermée');assert.equal(e[0][1]+e[1][1],0,piece.nom+' : sens des arêtes');}
  const vols=new Map();
  for(const [i,t] of piece.tri.entries()){
    const r=root(i);if(!vols.has(r))vols.set(r,{origine:t[0],v:0});const q=vols.get(r);
    const [a,b,c]=t.slice(0,3).map(p=>sub(p,q.origine));q.v+=dot(a,cross(b,c))/6;
  }
  for(const q of vols.values())assert.ok(q.v>0,piece.nom+' : volume extérieur positif');
}
function verifier(pieces,niveau){
  assert.ok(Array.isArray(pieces)&&pieces.length>0&&pieces.length<=14);
  const noms=new Set(),mats=new Set(),min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];let triangles=0,lisses=0;
  for(const p of pieces){
    assert.match(p.nom,/^poste-bras-train-.+$/);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,'bras-train');assert.ok([1.125,1.25,7.375].includes(p.mat));mats.add(p.mat);
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    assert.ok(p.tri.length);triangles+=p.tri.length;
    for(const t of p.tri){
      assert.equal(t.length,6);
      for(const [i,v] of t.entries()){
        assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));
        if(i<3)for(let k=0;k<3;k++){min[k]=Math.min(min[k],v[k]);max[k]=Math.max(max[k],v[k]);}
        else assert.ok(Math.abs(Math.hypot(...v)-1)<1e-6,'normale unitaire');
      }
      const f=cross(sub(t[1],t[0]),sub(t[2],t[0])),a=Math.hypot(...f);
      assert.ok(a>1e-12,'triangle non dégénéré');for(const n of t.slice(3))assert.ok(dot(f,n)/a>1e-8,'normale extérieure');
      if(t[3].some((v,i)=>Math.abs(v-t[4][i])>1e-5))lisses++;
    }
    verifierVolumes(p);
  }
  assert.ok(triangles<=(niveau===1?260:2000));assert.ok(lisses>0);
  assert.ok(mats.has(1.125)&&mats.has(1.25)&&mats.has(7.375));
  assert.ok(Math.abs(min[0]+.225)<1e-8&&Math.abs(max[0]-.225)<1e-8,'longueur exacte 450 mm');
  assert.ok(Math.abs(min[1])<1e-8&&max[1]>=.06&&max[1]<=.07,'sol et hauteur du graisseur');
  assert.ok(max[2]-min[2]>.065&&max[2]-min[2]<.12,'encombrement transversal');
  // Un rayon vertical par le centre des deux rotules et du bras doit
  // traverser le maillage sans rencontrer de face, dans les deux LOD.
  for(const [x,z] of [[-.19,-.012],[.19,.012],[0,.006]]){
    for(const p of pieces)for(const t of p.tri){
      const [a,b,c]=t,ux=b[0]-a[0],uz=b[2]-a[2],vx=c[0]-a[0],vz=c[2]-a[2],d=ux*vz-uz*vx;
      if(Math.abs(d)<1e-14)continue;
      const w=((x-a[0])*vz-(z-a[2])*vx)/d,k=(ux*(z-a[2])-uz*(x-a[0]))/d;
      assert.ok(w< -1e-8||k< -1e-8||w+k>1+1e-8,p.nom+' : passage traversant obturé');
    }
  }
  assert.ok(noms.has('poste-bras-train-graisseur'));
  return triangles;
}
test('bras-train : module autonome et placement',()=>{
  const {ctx,poste,creer}=charger();assert.deepEqual(Object.keys(ctx.BITUME).sort(),['poste','temoin']);assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),['bras-train','temoin']);
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);const p=poste.placement;assert.equal(p.recul.length,2);assert.ok(p.recul.every(Number.isFinite)&&p.recul[0]>=0&&p.recul[1]>=p.recul[0]);assert.ok(p.pas>=.45&&p.rayon>=.225);assert.equal(p.raccord,0);assert.equal(p.souplesse,0);
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');assert.doesNotMatch(code,/\b(?:Date|document|window|fetch|XMLHttpRequest|WebSocket|Image|require)\b|Math\s*\.\s*random|\bimport\s*(?:\(|['"{*])|\bexport\s/);
  assert.equal(hash(creer()),hash(creer({})));verifier(creer(),0);
});
for(const niveau of [0,1])test('bras-train : cotes, volumes, normales, budget et saisons LOD '+niveau,()=>{
  const {creer}=charger();for(const graine of graines){const ref=creer({graine,niveau});verifier(ref,niveau);for(const saison of saisons)assert.equal(hash(creer({graine,niveau,saison,vent:1})),hash(ref),'pièce mécanique insensible aux saisons et au vent');}
});
test('bras-train : déterminisme inter-VM, options et tableaux indépendants',()=>{
  const a=charger(),b=charger();for(const niveau of [0,1])for(const graine of graines){const o=Object.freeze({graine,niveau}),p=a.creer(o),h=hash(p);a.creer({graine:999,niveau:1-niveau});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);p[0].couleur[0]=42;p[0].tri[0][0][0]=42;assert.equal(hash(a.creer(o)),h);}
  for(const o of [null,false,0,'bras',undefined])assert.equal(hash(a.creer(o)),hash(a.creer()));
  for(const niveau of [null,NaN,'1',2,Infinity])assert.equal(hash(a.creer({niveau})),hash(a.creer()));
  for(const graine of [null,NaN,Infinity,{},[]])assert.equal(hash(a.creer({graine})),hash(a.creer()));
  assert.notEqual(hash(a.creer({graine:1})),hash(a.creer({graine:2})));
});
