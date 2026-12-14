import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom = 'sortie-air-lateral';
const source = readFileSync(new URL('../src/poste/sortie-air-lateral.js', import.meta.url), 'utf8');
const script = new vm.Script(source, { filename: 'src/poste/sortie-air-lateral.js' });
const hash = v => createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub = (a,b) => a.map((v,i)=>v-b[i]);
const dot = (a,b) => a.reduce((s,v,i)=>s+v*b[i],0);
const cross = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const proche = (a,b) => assert.ok(Math.abs(a-b)<1e-8, `${a} != ${b}`);
const graines = [0,1,46,20261214,-17,0xffffffff,'freins',''];
const saisons = ['printemps','ete','automne','hiver'];
const count = p => p.reduce((n,x)=>n+x.tri.length,0);
function charger() {
  const interdit = () => { throw Error('dépendance interdite'); };
  const math=Object.create(Math); Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const ctx=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,fetch:interdit,
    Image:interdit,XMLHttpRequest:interdit,WebSocket:interdit,require:interdit,setTimeout:interdit,
    performance:{now:interdit},crypto:{getRandomValues:interdit}}, {codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});
  assert.equal(ctx.BITUME.temoin,temoin); assert.equal(ctx.BITUME.poste.temoin,temoin);
  return {ctx,poste:ctx.BITUME.poste[nom],creer(options){ctx.options=options;
    try{return vm.runInContext(`BITUME.poste['${nom}'].creer(options)`,ctx,{timeout:2000});}
    finally{delete ctx.options;}}};
}
// Vérifie chaque arête et chaque composante fermée indépendamment.
function volumes(piece) {
  const edges=new Map(),parents=piece.tri.map((_,i)=>i),ids=new Map();
  function root(i){while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;}
  function id(p){const k=JSON.stringify(p);if(!ids.has(k))ids.set(k,ids.size);return ids.get(k);}
  piece.tri.forEach((t,k)=>{
    const v=t.slice(0,3).map(id);
    for(let i=0;i<3;i++){
      const a=v[i],b=v[(i+1)%3],key=Math.min(a,b)+','+Math.max(a,b);
      if(!edges.has(key))edges.set(key,[]);
      const e=edges.get(key);if(e.length)parents[root(k)]=root(e[0][0]);
      e.push([k,a<b?1:-1]);
    }
  });
  for(const e of edges.values()){assert.equal(e.length,2,piece.nom);assert.equal(e[0][1]+e[1][1],0,piece.nom);}
  const c=new Map();
  piece.tri.forEach((t,k)=>{const r=root(k);if(!c.has(r))c.set(r,{o:t[0],v:0});const q=c.get(r);
    const [a,b,d]=t.slice(0,3).map(p=>sub(p,q.o));q.v+=dot(a,cross(b,d))/6;});
  for(const q of c.values())assert.ok(q.v>0,piece.nom+' : orientation extérieure');
  return c.size;
}
function verifier(pieces,niveau) {
  assert.equal(pieces.length,niveau===0?5:2); assert.ok(pieces.length<=14);
  assert.equal(new Set(pieces.map(p=>p.nom)).size,pieces.length);
  assert.equal(count(pieces),niveau===0?1600:192);
  let lisses=0;
  for(const p of pieces){
    assert.match(p.nom,/^poste-sortie-air-lateral-/); assert.equal(p.groupe,nom);
    assert.ok([1.125,1.25,7.375].includes(p.mat)); assert.equal(p.couleur.length,3);
    assert.ok(p.couleur.every(x=>Number.isFinite(x)&&x>=0&&x<=1));
    for(const t of p.tri){
      assert.equal(t.length,6);
      for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      const [a,b,c,...ns]=t,face=cross(sub(b,a),sub(c,a)),aire=Math.hypot(...face);
      assert.ok(aire>1e-12,p.nom+' : triangle dégénéré');
      for(const n of ns){proche(Math.hypot(...n),1);assert.ok(dot(face,n)/aire>1e-8,p.nom+' : normale extérieure');}
      if(ns[0].some((v,i)=>Math.abs(v-ns[1][i])>1e-5))lisses++;
      for(const v of [a,b,c]){assert.ok(v[1]>=-1e-9&&v[1]<=.100000001);assert.ok(Math.abs(v[2])<=.683);assert.ok(Math.hypot(v[0],v[2])<=1.01);}
    }
    const attendu=p.nom.endsWith('cadres')||p.nom.endsWith('conduits')?4:p.nom.endsWith('lamelles-inox')?(niveau===0?16:12):p.nom.endsWith('axes-inox')?32:8;
    assert.equal(volumes(p),attendu,p.nom+' : nombre de composantes');
  }
  assert.ok(lisses>0,'normales interpolées');
  const cadre=pieces.find(p=>p.nom.endsWith('cadres'));
  for(const cx of [-.65,.65])for(const s of [-1,1]){
    const pts=cadre.tri.flatMap(t=>t.slice(0,3)).filter(p=>Math.sign(p[0])===Math.sign(cx)&&Math.sign(p[2])===s);
    assert.ok(pts.length>0);
    proche(Math.min(...pts.map(p=>p[0])),cx-.075);proche(Math.max(...pts.map(p=>p[0])),cx+.075);
    proche(Math.min(...pts.map(p=>p[1])),0);proche(Math.max(...pts.map(p=>p[1])),.1);
    proche(Math.max(...pts.map(p=>s*p[2])),.681);
  }
  // Un rayon latéral entre deux lamelles doit traverser sans rencontrer de face.
  const y=niveau===0?.05:.0625;
  for(const cx of [-.65,.65])for(const s of [-1,1])for(const p of pieces)for(const t of p.tri){
    const [a,b,c]=t,ab=sub(b,a),ac=sub(c,a),d=ab[0]*ac[1]-ab[1]*ac[0];
    if(Math.abs(d)<1e-12)continue;
    const u=((cx-a[0])*ac[1]-(y-a[1])*ac[0])/d,v=(ab[0]*(y-a[1])-ab[1]*(cx-a[0]))/d;
    if(u>=0&&v>=0&&u+v<=1)assert.ok(s*(a[2]+u*ab[2]+v*ac[2])<0,'passage d’air libre');
  }
}

test('module autonome, placement et limite de 14 Ko',()=>{
  const {ctx,poste,creer}=charger();assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),[nom,'temoin'].sort());
  assert.equal(typeof poste.creer,'function');assert.equal(poste.placement.souplesse,0);assert.equal(poste.placement.raccord,0);
  assert.ok(poste.placement.rayon>=1);assert.ok(poste.placement.pas>0);assert.equal(poste.placement.recul.length,2);
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');
  assert.doesNotMatch(code,/\b(?:document|window|fetch|Image|XMLHttpRequest|WebSocket|require|Date)\b|Math\s*\.\s*random|\bimport\s|\bexport\s/);
  verifier(creer(),0);
});
for(const niveau of [0,1])test('géométrie, cotes, normales, volumes, budget et passage d’air LOD '+niveau,()=>{
  const {creer}=charger();for(const graine of graines)verifier(creer({niveau,graine}),niveau);
});
test('angles réglables, bornes, valeurs non finies et invariance des cadres',()=>{
  const {creer}=charger();for(const niveau of [0,1]){
    const ref=creer({niveau});const cadre=hash(ref[0]);
    for(const angle of [-90,-45,0,20,45,90,NaN,Infinity,-Infinity]){
      const p=creer({niveau,angle});verifier(p,niveau);assert.equal(hash(p[0]),cadre);
    }
    assert.notEqual(hash(creer({niveau,angle:0})[1]),hash(creer({niveau,angle:45})[1]));
    assert.equal(hash(creer({niveau,angle:90})),hash(creer({niveau,angle:45})));
    assert.equal(hash(creer({niveau,angle:-90})),hash(creer({niveau,angle:-45})));
    assert.equal(hash(creer({niveau,angle:NaN})),hash(ref));
  }
});
test('déterminisme, saisons sans effet sur métal, graines et repli',()=>{
  const a=charger(),b=charger();for(const niveau of [0,1]){
    for(const graine of graines){const o=Object.freeze({niveau,graine});const h=hash(a.creer(o));
      for(const saison of saisons)assert.equal(hash(a.creer({...o,saison,vent:1})),h);
      assert.equal(hash(b.creer(o)),h);assert.equal(hash(a.creer(o)),h);
    }
    assert.equal(new Set(graines.map(graine=>hash(a.creer({niveau,graine})))).size,graines.length);
  }
  const h=hash(a.creer());for(const o of [null,undefined,false,{},'x',{graine:NaN},{niveau:NaN},{graine:Infinity},{niveau:'1'}])assert.equal(hash(a.creer(o)),h);
});
test('aucun tableau mutable partagé entre créations',()=>{
  const {creer}=charger();for(const niveau of [0,1]){const a=creer({niveau}),b=creer({niveau}),h=hash(b);
    a[0].couleur[0]=99;a[0].tri[0][0][0]=99;a[0].tri[0][3][0]=99;
    assert.equal(hash(b),h);assert.equal(hash(creer({niveau})),h);
  }
});
