import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source = readFileSync(new URL('../src/poste/pneu-cloue.js', import.meta.url), 'utf8');
const script = new vm.Script(source, { filename:'src/poste/pneu-cloue.js' });
const graines = [0,1,46,20261214,-17,0x7fffffff,0xffffffff,'piste','crevaison',''];
const saisons = ['printemps','ete','automne','hiver'];
const hash = v => createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub = (a,b) => a.map((v,i)=>v-b[i]);
const dot = (a,b) => a.reduce((s,v,i)=>s+v*b[i],0);
const cross = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
function charger() {
  const interdit = nom => () => { throw new Error('Dépendance interdite : '+nom); };
  const math=Object.create(Math);
  Object.defineProperty(math,'random',{value:interdit('Math.random')});
  const temoin=Object.freeze({intact:true});
  const c=vm.createContext({Math:Object.freeze(math),BITUME:{poste:{temoin},temoin},Date:interdit('Date'),fetch:interdit('fetch'),XMLHttpRequest:interdit('XMLHttpRequest'),Image:interdit('Image'),WebSocket:interdit('WebSocket'),require:interdit('require'),performance:Object.freeze({now:interdit('performance.now')})},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(c,{timeout:1000});
  assert.equal(c.BITUME.temoin,temoin);
  assert.equal(c.BITUME.poste.temoin,temoin);
  return {c,creer(o){c.o=o;try{return vm.runInContext("BITUME.poste['pneu-cloue'].creer(o)",c,{timeout:2000});}finally{delete c.o;}}};
}
function volumes(piece) {
  const ids=new Map(),edges=new Map(),parents=piece.tri.map((_,i)=>i);
  const root=i=>{while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;};
  const id=p=>{const k=JSON.stringify(p);if(!ids.has(k))ids.set(k,ids.size);return ids.get(k);};
  piece.tri.forEach((tri,i)=>{
    const v=tri.slice(0,3).map(id);
    for(let k=0;k<3;k++){
      const a=v[k],b=v[(k+1)%3],key=Math.min(a,b)+','+Math.max(a,b);
      if(!edges.has(key))edges.set(key,[]);
      const e=edges.get(key);
      if(e.length)parents[root(i)]=root(e[0][0]);
      e.push([i,a<b?1:-1]);
    }
  });
  for(const e of edges.values()){
    assert.equal(e.length,2,piece.nom+' : arête fermée');
    assert.equal(e[0][1]+e[1][1],0,piece.nom+' : arête orientée');
  }
  const comp=new Map();
  piece.tri.forEach((t,i)=>{
    const r=root(i);if(!comp.has(r))comp.set(r,{o:t[0],v:0});
    const c=comp.get(r),[a,b,d]=t.slice(0,3).map(p=>sub(p,c.o));
    c.v+=dot(a,cross(b,d))/6;
  });
  for(const c of comp.values())assert.ok(c.v>0,piece.nom+' : volume extérieur positif');
}
function bornes(pieces) {
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
  for(const p of pieces)for(const t of p.tri)for(const v of t.slice(0,3))for(let i=0;i<3;i++){
    min[i]=Math.min(min[i],v[i]);max[i]=Math.max(max[i],v[i]);
  }
  return {min,max};
}
function verifier(pieces,niveau){
  assert.ok(Array.isArray(pieces)&&pieces.length>=4&&pieces.length<=14);
  const noms=new Set();let nb=0,lisses=0;
  for(const p of pieces){
    assert.match(p.nom,/^poste-pneu-cloue-.+$/);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,'pneu-cloue');assert.ok([7.25,1.125,1.25,17].includes(p.mat));
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    assert.ok(p.tri.length);nb+=p.tri.length;
    for(const t of p.tri){
      assert.equal(t.length,6);
      for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite),'NaN ou infini');}
      const face=cross(sub(t[1],t[0]),sub(t[2],t[0])),aire=Math.hypot(...face);
      assert.ok(aire>1e-12,p.nom+' : triangle non dégénéré');
      for(const n of t.slice(3)){
        assert.ok(Math.abs(Math.hypot(...n)-1)<1e-6,p.nom+' : normale unitaire');
        assert.ok(dot(face,n)/aire>1e-8,p.nom+' : normale extérieure');
      }
      if(t[3].some((v,i)=>Math.abs(v-t[4][i])>1e-5))lisses++;
    }
    volumes(p);
  }
  assert.ok(lisses>0);assert.equal(nb,niveau===1?276:2172);assert.ok(nb<=(niveau===1?280:2200));
  const trouver=s=>pieces.find(p=>p.nom==='poste-pneu-cloue-'+s);
  const roue=bornes([trouver('gomme')]),jante=bornes([trouver('jante-pliee')]),trace=bornes([trouver('trace')]);
  assert.ok(Math.abs(roue.min[1]-.001)<1e-8,'gomme aplatie au sol');
  assert.ok(Math.abs(jante.min[1])<1e-8,'jante au sol');
  assert.ok(Math.abs(roue.max[1]-.50)<.006,'axe abaissé de 100 mm pour rayon nominal de 300 mm');
  assert.ok(roue.max[0]-roue.min[0]>.58&&roue.max[0]-roue.min[0]<.64,'diamètre nominal');
  assert.ok(roue.max[2]-roue.min[2]>.21&&roue.max[2]-roue.min[2]<.34,'flanc évasé');
  assert.ok(jante.max[2]>.13,'rebord métallique plié');
  assert.ok(trace.min[0]<-.70&&trace.max[0]>-.08&&trace.max[1]<.002,'trace derrière roue');
  const b=bornes(pieces);assert.ok(b.min[1]>=-1e-9&&b.max[1]<.51);
  assert.ok(b.max[2]<.20&&b.min[2]>-.20&&b.min[0]>-.75&&b.max[0]<.32);
  if(!niveau){assert.ok(trouver('clou'));assert.ok(trouver('abrasion'));}
}
test('registre isolé, placement et source autonome',()=>{
  const {c,creer}=charger();assert.deepEqual(Object.keys(c.BITUME.poste).sort(),['pneu-cloue','temoin']);
  const p=c.BITUME.poste['pneu-cloue'].placement;
  assert.ok(p.recul[0]>=0&&p.recul[1]>=p.recul[0]&&p.pas>=2*p.rayon&&p.souplesse===0&&p.raccord===0);
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');
  assert.doesNotMatch(code,/\b(?:Date|document|window|fetch|XMLHttpRequest|WebSocket|Image|require)\b|\bMath\s*\.\s*random|\b(?:import|export)\s/);
  assert.equal(hash(creer()),hash(creer({})));
});
for(const niveau of [0,1])test('géométrie, normales, volumes, cotes et budget LOD '+niveau,()=>{
  const {creer}=charger();for(const graine of graines)verifier(creer({graine,niveau}),niveau);
});
test('déterminisme, saisons inertes (pièce mécanique), options invalides et isolation',()=>{
  const a=charger(),b=charger();
  for(const niveau of [0,1]){
    const h=new Set();
    for(const graine of graines){
      const o=Object.freeze({graine,niveau});const ref=hash(a.creer(o));h.add(ref);
      a.creer({graine:3,niveau:1-niveau});assert.equal(hash(a.creer(o)),ref);assert.equal(hash(b.creer(o)),ref);
      for(const saison of saisons)assert.equal(hash(a.creer({...o,saison,vent:.7})),ref);
    }
    assert.equal(h.size,graines.length);
  }
  const def=hash(a.creer());for(const graine of [null,NaN,Infinity,-Infinity,{},[]])assert.equal(hash(a.creer({graine})),def);
  for(const niveau of [null,NaN,Infinity,2,-1,'1'])assert.equal(hash(a.creer({niveau})),def);
  const p=a.creer();p[0].tri[0][0][0]=42;p[0].couleur[0]=42;assert.equal(hash(a.creer()),def);
});
