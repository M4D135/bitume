import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='banderole-dechiree';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/'+nom+'.js'});
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const graines=[0,1,10,-17,0xffffffff,20261214,'tempête',''];
const matieres=new Set([1.125,7,29.125]);
function charger() {
  const interdit=nom=>()=>{throw Error('Interdit : '+nom);};
  const math=Object.create(Math);
  Object.defineProperty(math,'random',{value:interdit('random')});
  const temoin=Object.freeze({intact:true});
  const ctx=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),
    Date:interdit('Date'),fetch:interdit('fetch'),XMLHttpRequest:interdit('XHR'),
    WebSocket:interdit('WebSocket'),Image:interdit('Image'),require:interdit('require'),
    performance:Object.freeze({now:interdit('now')}),crypto:Object.freeze({getRandomValues:interdit('crypto')})},
    {codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});
  assert.equal(ctx.BITUME.temoin,temoin);
  assert.equal(ctx.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),[nom,'temoin']);
  const poste=ctx.BITUME.poste[nom];
  return {placement:poste.placement,creer(options){
    ctx.options=options;
    try{return vm.runInContext("BITUME.poste['banderole-dechiree'].creer(options)",ctx,{timeout:2000});}
    finally{delete ctx.options;}
  }};
}
// Vérifie chaque arête et chaque composante fermée, même aux plis à normales dures.
function volumes(piece) {
  const edges=new Map(),vertices=new Map(),parent=piece.tri.map((_,i)=>i);
  const root=i=>{while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i];}return i;};
  const id=p=>{const k=JSON.stringify(p);if(!vertices.has(k))vertices.set(k,vertices.size);return vertices.get(k);};
  piece.tri.forEach((tri,i)=>{
    const ids=tri.slice(0,3).map(id);
    for(let j=0;j<3;j++) {
      const a=ids[j],b=ids[(j+1)%3],k=Math.min(a,b)+','+Math.max(a,b);
      if(!edges.has(k))edges.set(k,[]);
      const e=edges.get(k);
      if(e.length)parent[root(i)]=root(e[0][0]);
      e.push([i,a<b?1:-1]);
    }
  });
  for(const [k,e] of edges){assert.equal(e.length,2,piece.nom+' arête '+k);assert.equal(e[0][1]+e[1][1],0,piece.nom+' orientation');}
  const composants=new Map();
  piece.tri.forEach((tri,i)=>{
    const j=root(i);
    if(!composants.has(j))composants.set(j,{o:tri[0],v:0});
    const c=composants.get(j),[a,b,d]=tri.slice(0,3).map(p=>sub(p,c.o));
    c.v+=dot(a,cross(b,d))/6;
  });
  for(const c of composants.values())assert.ok(c.v>0,piece.nom+' volume extérieur');
  return composants.size;
}
function verifier(pieces,niveau) {
  assert.ok(pieces.length>0&&pieces.length<=14);
  const names=new Set(),min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
  let count=0,lisses=0;
  for(const p of pieces) {
    assert.match(p.nom,/^poste-banderole-dechiree-/);assert.equal(p.groupe,nom);
    assert.ok(!names.has(p.nom));names.add(p.nom);
    assert.ok(matieres.has(p.mat));assert.equal(p.couleur.length,3);
    assert.ok(p.couleur.every(c=>Number.isFinite(c)&&c>=0&&c<=1));
    assert.ok(p.tri.length>0);count+=p.tri.length;
    for(const t of p.tri) {
      assert.equal(t.length,6);
      for(let j=0;j<6;j++) {
        const v=t[j];assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));
        if(j>=3)assert.ok(Math.abs(Math.hypot(...v)-1)<1e-6);
        else for(let i=0;i<3;i++){min[i]=Math.min(min[i],v[i]);max[i]=Math.max(max[i],v[i]);}
      }
      const face=cross(sub(t[1],t[0]),sub(t[2],t[0])),aire=Math.hypot(...face);
      assert.ok(aire>1e-12,p.nom+' triangle dégénéré');
      for(const n of t.slice(3))assert.ok(dot(face,n)/aire>1e-8,p.nom+' normale extérieure');
      if(t[3].some((v,i)=>Math.abs(v-t[4][i])>1e-5))lisses++;
    }
    const n=volumes(p);
    if(p.nom.endsWith('-toile'))assert.equal(n,niveau===0?5:4,'lambeaux séparés');
    if(p.nom.endsWith('-poteaux'))assert.equal(n,2,'deux poteaux');
  }
  assert.ok(lisses>0);
  assert.equal(count,niveau===0?2188:284);
  assert.ok(count<=(niveau===0?2200:300));
  assert.ok(Math.abs(min[1])<1e-9,'sol y=0');
  assert.ok(max[1]>2.4&&max[1]<2.5,'hauteur');
  assert.ok(max[0]-min[0]>5&&max[0]-min[0]<5.2,'largeur');
  assert.ok(Math.max(Math.abs(min[2]),Math.abs(max[2]))<1.6,'profondeur');
  return count;
}

test('module autonome et placement',()=>{
  const {placement,creer}=charger();
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  assert.ok(placement.recul[0]>=0&&placement.recul[1]>=placement.recul[0]);
  assert.ok(placement.pas>2*placement.rayon&&placement.rayon>=2.6);
  assert.ok(placement.souplesse>=0&&placement.souplesse<=1);assert.equal(placement.raccord,0);
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');
  assert.doesNotMatch(code,/\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require|Date)\b|\bMath\s*\.\s*random|\b(?:import|export)\s/);
  verifier(creer(),0);
});
for(const niveau of [0,1])test('géométrie, normales, volumes, cotes et budget LOD '+niveau,()=>{
  const {creer}=charger();
  for(const graine of graines)for(const vent of [0,.5,1])for(const phase of [0,.7,3.8])verifier(creer({niveau,graine,vent,phase}),niveau);
});

test('vent et phase modulent seulement la toile et les fils ; vent borné',()=>{
  const {creer}=charger();
  for(const niveau of [0,1]) {
    const make=(vent,phase=0)=>creer({graine:10,niveau,vent,phase});
    const calme=make(0),fort=make(1),autre=make(1,1.8);
    const toile=p=>p.find(x=>x.nom.endsWith('-toile')).tri;
    const moyenne=(ts,i)=>ts.reduce((s,t)=>s+t[0][i]+t[1][i]+t[2][i],0)/(3*ts.length);
    assert.ok(moyenne(toile(fort),2)>moyenne(toile(calme),2)+.18);
    assert.ok(moyenne(toile(fort),1)>moyenne(toile(calme),1)+.08);
    assert.notEqual(hash(toile(fort)),hash(toile(autre)));
    for(const p of calme.filter(x=>/poteaux|cable|douilles|ourlets/.test(x.nom)))assert.equal(hash(p),hash(autre.find(x=>x.nom===p.nom)));
    assert.equal(hash(make(-10)),hash(calme));assert.equal(hash(make(20)),hash(fort));
  }
});

test('déterminisme, saisons neutres, options invalides et tableaux indépendants',()=>{
  const a=charger(),b=charger();
  for(const niveau of [0,1]) {
    const opts=Object.freeze({graine:'tempête',vent:.83,phase:-.8,niveau});
    const premier=a.creer(opts),h=hash(premier);
    a.creer({graine:17,niveau:1-niveau});
    assert.equal(hash(a.creer(opts)),h);assert.equal(hash(b.creer(opts)),h);
    for(const saison of ['printemps','ete','automne','hiver'])assert.equal(hash(a.creer({...opts,saison})),h);
    premier[0].couleur[0]=0;premier[0].tri[0][0][0]=900;
    assert.equal(hash(a.creer(opts)),h);
    assert.equal(hash(a.creer({niveau,graine:NaN,vent:Infinity,phase:NaN})),hash(a.creer({niveau})));
    assert.equal(new Set(graines.map(graine=>hash(a.creer({niveau,graine})))).size,graines.length);
  }
  assert.equal(hash(a.creer(null)),hash(a.creer()));
});
