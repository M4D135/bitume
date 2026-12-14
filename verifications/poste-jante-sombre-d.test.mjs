import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom = 'jante-sombre-d';
const source = readFileSync(new URL('../src/poste/jante-sombre-d.js', import.meta.url), 'utf8');
const script = new vm.Script(source, { filename: 'src/poste/jante-sombre-d.js' });
const empreinte = a => createHash('sha256').update(JSON.stringify(a)).digest('hex');
const sub = (a,b) => a.map((v,i)=>v-b[i]);
const dot = (a,b) => a.reduce((s,v,i)=>s+v*b[i],0);
const cross = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const graines = [0,1,46,20261214,-17,0xffffffff,'atelier',''];
const matieres = new Set([1.125,7,7.25,7.375,18.125]);

function charger(){
  const interdit = () => { throw new Error('Dépendance interdite'); };
  const math=Object.create(Math); Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const ctx=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,
    fetch:interdit,Image:interdit,require:interdit,XMLHttpRequest:interdit,WebSocket:interdit,
    performance:{now:interdit},crypto:{getRandomValues:interdit}}, {codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});
  assert.equal(ctx.BITUME.temoin,temoin); assert.equal(ctx.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),[nom,'temoin'].sort());
  return {poste:ctx.BITUME.poste[nom],creer(options){
    ctx.options=options;
    try{return vm.runInContext("BITUME.poste['jante-sombre-d'].creer(options)",ctx,{timeout:2000});}
    finally{delete ctx.options;}
  }};
}

// Les arêtes géométriques doivent être partagées en sens opposés, même aux plis.
function volumes(piece){
  const edges=new Map(),vertices=new Map(),parent=piece.tri.map((_,i)=>i);
  const root=i=>{while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i];}return i;};
  const id=p=>{const k=JSON.stringify(p);if(!vertices.has(k))vertices.set(k,vertices.size);return vertices.get(k);};
  piece.tri.forEach((tri,i)=>{
    const v=tri.slice(0,3).map(id);
    for(let j=0;j<3;j++){
      const a=v[j],b=v[(j+1)%3],k=Math.min(a,b)+','+Math.max(a,b);
      if(!edges.has(k))edges.set(k,[]);
      const e=edges.get(k); if(e.length)parent[root(i)]=root(e[0][0]);
      e.push([i,a<b?1:-1]);
    }
  });
  for(const e of edges.values()){
    assert.equal(e.length,2,piece.nom+' : arête fermée');
    assert.equal(e[0][1]+e[1][1],0,piece.nom+' : orientation');
  }
  const composants=new Map();
  piece.tri.forEach((tri,i)=>{
    const k=root(i);if(!composants.has(k))composants.set(k,{o:tri[0],v:0});
    const c=composants.get(k),[a,b,d]=tri.slice(0,3).map(p=>sub(p,c.o));
    c.v+=dot(a,cross(b,d))/6;
  });
  for(const c of composants.values())assert.ok(c.v>0,piece.nom+' : volume extérieur');
  return composants.size;
}
function verifier(pieces,niveau){
  assert.ok(Array.isArray(pieces)&&pieces.length<=14&&pieces.length>=6);
  const noms=new Set(),min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
  let total=0,lisse=0;
  for(const p of pieces){
    assert.ok(p.nom.startsWith('poste-'+nom+'-')&&!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,nom);assert.ok(matieres.has(p.mat));
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(x=>Number.isFinite(x)&&x>=0&&x<=1));
    assert.ok(p.tri.length);total+=p.tri.length;
    for(const t of p.tri){
      assert.equal(t.length,6);
      for(const [i,v] of t.entries()){
        assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));
        if(i<3)for(let k=0;k<3;k++){min[k]=Math.min(min[k],v[k]);max[k]=Math.max(max[k],v[k]);}
        else assert.ok(Math.abs(Math.hypot(...v)-1)<1e-6,p.nom+' : normale unitaire');
      }
      const f=cross(sub(t[1],t[0]),sub(t[2],t[0])),aire=Math.hypot(...f);
      assert.ok(aire>1e-12,p.nom+' : triangle non dégénéré');
      for(const n of t.slice(3))assert.ok(dot(f,n)/aire>1e-8,p.nom+' : normale extérieure');
      if(t[3].some((x,i)=>Math.abs(x-t[4][i])>1e-5))lisse++;
    }
    const nb=volumes(p);
    if(p.nom.endsWith('-branches'))assert.equal(nb,10,'cinq doubles branches indépendantes');
  }
  for(const s of ['fut','branches','moyeu','ecrou','valve','fond-axe'])assert.ok(noms.has('poste-'+nom+'-'+s));
  assert.ok(lisse>0);
  assert.ok(total<=(niveau===1?800:5000));
  assert.ok(Math.abs(min[1])<1e-8&&Math.abs(max[1]-.36)<1e-8);
  assert.ok(Math.abs(min[0]+.18)<1e-8&&Math.abs(max[0]-.18)<1e-8);
  assert.ok(max[2]-min[2]>.22&&max[2]-min[2]<.25);
  const zmax=p=>Math.max(...p.tri.flatMap(t=>t.slice(0,3).map(v=>v[2])));
  assert.ok(zmax(pieces[0])-zmax(pieces.find(p=>p.nom.endsWith('-ecrou')))>.07,'déport profond');
  return total;
}

test('module autonome, placement et taille',()=>{
  const {poste,creer}=charger();assert.equal(typeof poste.creer,'function');
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  const p=poste.placement;assert.equal(p.souplesse,0);assert.equal(p.raccord,0);
  assert.ok(p.recul.length===2&&p.recul[0]<=p.recul[1]&&p.pas>0&&p.rayon>=.18);
  assert.equal(empreinte(creer()),empreinte(creer({})));
});
for(const niveau of [0,1])test('géométrie, cotes, normales, volumes, budget LOD '+niveau,()=>{
  const {creer}=charger();for(const graine of graines)verifier(creer({graine,niveau}),niveau);
});
test('déterminisme, saisons inertes, vent et options invalides',()=>{
  const a=charger(),b=charger();
  for(const niveau of [0,1]){
    const opts=Object.freeze({graine:'atelier',niveau});const hash=empreinte(a.creer(opts));
    for(const saison of ['printemps','ete','automne','hiver'])assert.equal(empreinte(a.creer({...opts,saison,vent:1})),hash);
    a.creer({graine:17,niveau:1-niveau});assert.equal(empreinte(a.creer(opts)),hash);assert.equal(empreinte(b.creer(opts)),hash);
    assert.notEqual(empreinte(a.creer({graine:17,niveau})),hash);
    const v=a.creer(opts);v[0].tri[0][0][0]=42;v[0].couleur[0]=42;assert.equal(empreinte(a.creer(opts)),hash);
  }
  const h=empreinte(a.creer());for(const graine of [null,undefined,NaN,Infinity,{},[]])assert.equal(empreinte(a.creer({graine})),h);
  for(const niveau of [null,undefined,NaN,Infinity,'1',2,-1])assert.equal(empreinte(a.creer({niveau})),h);
});
