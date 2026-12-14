import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='souche-moussue-d';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:nom+'.js'});
const graines=[0,1,46,560,20261214,-17,0x7fffffff,0xffffffff,'souche humide',''];
const saisons=['printemps','ete','automne','hiver'];
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
function charger(){
  const interdit=()=>{throw new Error('Dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const c=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,
    fetch:interdit,Image:interdit,WebSocket:interdit,XMLHttpRequest:interdit,require:interdit},
    {codeGeneration:{strings:false,wasm:false}});
  script.runInContext(c,{timeout:1000});
  assert.equal(c.BITUME.temoin,temoin);assert.equal(c.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(c.BITUME.poste).sort(),[nom,'temoin']);
  return c.BITUME.poste[nom];
}
// La coque du tronc est multi-matière : fermeture et orientation sur l'ensemble,
// y compris les plaques et chaque coussinet de mousse, indépendants du fût.
function verifier(pieces,niveau){
  assert.ok(pieces.length>0&&pieces.length<=14);
  const noms=new Set(), vertices=new Map(), edges=new Map(), tris=[];
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
  const id=p=>{const k=JSON.stringify(p);if(!vertices.has(k))vertices.set(k,vertices.size);return vertices.get(k);};
  let lisses=0,rayon=0;
  for(const p of pieces){
    assert.match(p.nom,/^poste-souche-moussue-d-.+$/);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,nom);assert.ok([26,27].includes(p.mat));
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    assert.ok(p.tri.length>0);
    for(const t of p.tri){
      assert.equal(t.length,6);
      for(let j=0;j<6;j++){
        const v=t[j];assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));
        if(j>=3)assert.ok(Math.abs(Math.hypot(...v)-1)<1e-6);
        else{for(let a=0;a<3;a++){min[a]=Math.min(min[a],v[a]);max[a]=Math.max(max[a],v[a]);}rayon=Math.max(rayon,Math.hypot(v[0],v[2]));}
      }
      const [a,b,c,na,nb,nc]=t,f=cross(sub(b,a),sub(c,a)),aire=Math.hypot(...f);
      assert.ok(aire>1e-12,'triangle dégénéré '+p.nom);
      for(const n of [na,nb,nc])assert.ok(dot(f,n)/aire>1e-8,'normale inversée '+p.nom);
      if(Math.hypot(...sub(na,nb))>1e-5)lisses++;
      const indice=tris.length,ids=[a,b,c].map(id);tris.push([a,b,c]);
      for(let j=0;j<3;j++){
        const u=ids[j],v=ids[(j+1)%3],k=Math.min(u,v)+','+Math.max(u,v);
        if(!edges.has(k))edges.set(k,[]);edges.get(k).push([indice,u<v?1:-1]);
      }
    }
  }
  assert.ok(tris.length<=(niveau===0?2200:350));assert.ok(lisses>0);
  assert.ok(noms.has('poste-'+nom+'-fente')&&noms.has('poste-'+nom+'-mousse0'));
  if(niveau===0)assert.ok(noms.has('poste-'+nom+'-cerne'));
  assert.ok(Math.abs(min[1])<1e-8,'sol '+min[1]);assert.ok(max[1]>=.57&&max[1]<=.65,'hauteur '+max[1]);
  assert.ok(max[0]-min[0]>.46&&max[2]-min[2]>.40);assert.ok(rayon<=.59,'rayon '+rayon);
  const parents=tris.map((_,i)=>i),racine=i=>{while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;};
  for(const e of edges.values()){
    assert.equal(e.length,2,'arête non fermée');assert.equal(e[0][1]+e[1][1],0,'sens arête');
    parents[racine(e[0][0])]=racine(e[1][0]);
  }
  const volumes=new Map();
  tris.forEach((t,i)=>{const k=racine(i);if(!volumes.has(k))volumes.set(k,{o:t[0],v:0});const q=volumes.get(k),[a,b,c]=t.map(p=>sub(p,q.o));q.v+=dot(a,cross(b,c))/6;});
  for(const {v} of volumes.values())assert.ok(v>1e-12,'volume orienté '+v);
  return tris.length;
}
test('enveloppe autonome, placement et limite de taille',()=>{
  const p=charger(),q=p.placement;
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);assert.equal(typeof p.creer,'function');
  assert.ok(q.recul[0]>=0&&q.recul[1]>=q.recul[0]&&q.pas>0&&q.rayon===.59);
  assert.equal(q.souplesse,0);assert.equal(q.raccord,0);
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');
  assert.doesNotMatch(code,/\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|Date|require)\b|Math\s*\.\s*random/);
});
for(const niveau of [0,1])test('géométrie, normales, volumes, cotes et budget LOD '+niveau,()=>{
  const p=charger();for(const graine of graines)for(const saison of saisons)verifier(p.creer({graine,niveau,saison}),niveau);
});
test('déterminisme, diversité des graines, LOD et absence de mutation',()=>{
  const a=charger(),b=charger();
  for(const niveau of [0,1]){
    const signatures=new Set();
    for(const graine of graines){
      const o=Object.freeze({graine,niveau,saison:'automne',vent:1}),x=a.creer(o),h=hash(x);
      signatures.add(hash(x.map(p=>p.tri)));a.creer({graine:999,niveau:1-niveau});
      assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);
      const copie=b.creer(o);x[0].tri[0][0][0]=42;x[0].couleur[0]=42;
      assert.equal(hash(copie),h);assert.equal(hash(b.creer(o)),h);
    }
    assert.equal(signatures.size,graines.length);
  }
  assert.ok(verifier(a.creer({niveau:1}),1)<verifier(a.creer({niveau:0}),0));
});
test('quatre saisons : mousse seule, automne par défaut, entrées invalides',()=>{
  const p=charger();for(const niveau of [0,1]){
    const sorties=saisons.map(saison=>p.creer({niveau,saison}));
    assert.equal(new Set(sorties.map(hash)).size,4);
    assert.equal(new Set(sorties.map(x=>hash(x.map(p=>p.tri)))).size,1);
    assert.equal(new Set(sorties.map(x=>hash(x.filter(p=>p.mat===26)))).size,1);
    assert.equal(hash(p.creer({niveau})),hash(sorties[2]));
    assert.equal(hash(p.creer({niveau,saison:'inconnue',graine:NaN})),hash(sorties[2]));
  }
  for(const o of [undefined,null,0,false,{}])assert.equal(hash(p.creer(o)),hash(p.creer()));
});
