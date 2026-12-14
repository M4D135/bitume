import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='champignons-a';
const source=readFileSync(new URL('../src/poste/champignons-a.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/champignons-a.js'});
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const graines=[0,1,46,20261214,-17,0x7fffffff,0xffffffff,'foret','champignon',''];
const saisons=['printemps','ete','automne','hiver'];
function charger(){
  const interdit=n=>()=>{throw new Error('Dépendance interdite : '+n);};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit('Math.random')});
  const temoin=Object.freeze({intact:true});
  const c=vm.createContext({Math:Object.freeze(math),BITUME:{poste:{temoin},temoin},
    Date:interdit('Date'),fetch:interdit('fetch'),XMLHttpRequest:interdit('XHR'),Image:interdit('Image'),
    WebSocket:interdit('WebSocket'),require:interdit('require'),setTimeout:interdit('setTimeout')},
    {codeGeneration:{strings:false,wasm:false}});
  script.runInContext(c,{timeout:1000});
  assert.equal(c.BITUME.temoin,temoin);assert.equal(c.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(c.BITUME.poste).sort(),[nom,'temoin']);
  return {poste:c.BITUME.poste[nom],creer(options){c.options=options;
    try{return vm.runInContext("BITUME.poste['champignons-a'].creer(options)",c,{timeout:2000});}
    finally{delete c.options;}}};
}
// Vérifie chaque composante fermée par incidence, sens des arêtes et volume signé.
function volumes(piece){
  const ids=new Map(),edges=new Map(),parent=piece.tri.map((_,i)=>i);
  const root=i=>{while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i];}return i;};
  const id=p=>{const k=JSON.stringify(p);if(!ids.has(k))ids.set(k,ids.size);return ids.get(k);};
  piece.tri.forEach((tri,i)=>{
    const v=tri.slice(0,3).map(id);
    for(let j=0;j<3;j++){
      const a=v[j],b=v[(j+1)%3],k=Math.min(a,b)+','+Math.max(a,b);
      if(!edges.has(k))edges.set(k,[]);
      const e=edges.get(k);if(e.length)parent[root(i)]=root(e[0][0]);e.push([i,a<b?1:-1]);
    }
  });
  for(const e of edges.values()){assert.equal(e.length,2,piece.nom+' : arête fermée');assert.equal(e[0][1]+e[1][1],0,piece.nom+' : orientation');}
  const comp=new Map();
  piece.tri.forEach((tri,i)=>{
    const k=root(i);if(!comp.has(k))comp.set(k,{origine:tri[0],volume:0,points:[]});
    const c=comp.get(k),[a,b,d]=tri.slice(0,3).map(p=>sub(p,c.origine));
    c.volume+=dot(a,cross(b,d))/6;c.points.push(...tri.slice(0,3));
  });
  for(const c of comp.values())assert.ok(c.volume>0,piece.nom+' : volume extérieur');
  return [...comp.values()];
}
function verifier(pieces,niveau){
  assert.ok(pieces.length<=14&&pieces.length>=8);const noms=new Set();let count=0,caps=0,pieds=0,lisses=0;
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
  for(const p of pieces){
    assert.match(p.nom,/^poste-champignons-a-.+$/);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,nom);assert.ok([17,18.125,27].includes(p.mat));
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    count+=p.tri.length;assert.ok(p.tri.length>0);
    for(const tri of p.tri){
      assert.equal(tri.length,6);
      for(let j=0;j<6;j++){
        const v=tri[j];assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));
        if(j>=3)assert.ok(Math.abs(Math.hypot(...v)-1)<1e-6);
        else for(let k=0;k<3;k++){min[k]=Math.min(min[k],v[k]);max[k]=Math.max(max[k],v[k]);}
      }
      const face=cross(sub(tri[1],tri[0]),sub(tri[2],tri[0])),aire=Math.hypot(...face);
      assert.ok(aire>1e-12,p.nom+' : triangle dégénéré');
      for(let j=3;j<6;j++)assert.ok(dot(face,tri[j])/aire>0,p.nom+' : normale extérieure');
      if(tri[3].some((v,i)=>Math.abs(v-tri[4][i])>1e-5))lisses++;
    }
    const comp=volumes(p);
    if(p.nom.includes('chapeau')){caps+=comp.length;for(const c of comp){
      const h=Math.max(...c.points.map(v=>v[1]));assert.ok(h>=.04-1e-9&&h<=.10+1e-9);
      const largeur=Math.max(...c.points.map(v=>v[0]))-Math.min(...c.points.map(v=>v[0]));
      assert.ok(largeur>=.020&&largeur<=.077);
    }}
    if(p.nom.includes('pied')){pieds+=comp.length;for(const c of comp)assert.equal(Math.min(...c.points.map(v=>v[1])),0);}
  }
  assert.equal(caps,9);assert.equal(pieds,9);assert.ok(lisses>0);
  assert.equal(count,niveau===0?1998:300);assert.ok(count<=(niveau===0?2000:300));
  assert.equal(min[1],0);assert.ok(Math.abs(max[1]-.1)<1e-9);
  assert.ok(min[0]>=-.22&&max[0]<=.22&&min[2]>=-.22&&max[2]<=.22);
  assert.ok(pieces.every(p=>p.tri.every(t=>t.slice(0,3).every(v=>Math.hypot(v[0],v[2])<=.22))));
}
test('module autonome, placement et taille',()=>{
  const {poste,creer}=charger();assert.equal(typeof poste.creer,'function');
  const p=poste.placement;assert.ok(p.recul[0]>=0&&p.recul[1]>=p.recul[0]&&p.pas>0&&p.rayon===.22);
  assert.ok(p.souplesse>=0&&p.souplesse<=1);assert.equal(p.raccord,0);
  assert.ok(Buffer.byteLength(source)<=14000);const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');
  assert.doesNotMatch(code,/\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require|Date)\b|\bMath\s*\.\s*random/);
  verifier(creer(),0);assert.equal(hash(creer()),hash(creer({})));
});
for(const niveau of [0,1])test('géométrie, neuf individus, cotes, normales et budget LOD '+niveau,()=>{
  const {creer}=charger();for(const graine of graines)for(const saison of saisons)verifier(creer({graine,niveau,saison}),niveau);
});
test('saisons : litière variable, champignons et géométrie conservés',()=>{
  const {creer}=charger();for(const niveau of [0,1]){
    const v=saisons.map(saison=>creer({graine:46,niveau,saison}));
    assert.equal(new Set(v.map(hash)).size,4);
    assert.equal(new Set(v.map(p=>hash(p.map(x=>x.tri)))).size,1);
    assert.equal(new Set(v.map(p=>hash(p.filter(x=>!x.nom.includes('feuille'))))).size,1);
    assert.equal(hash(creer({niveau})),hash(v[2]));
  }
});
test('déterminisme inter-VM, options invalides, variantes et isolation',()=>{
  const a=charger(),b=charger();for(const niveau of [0,1]){
    const h=[];for(const graine of graines){const o=Object.freeze({graine,niveau,saison:'hiver'}),p=a.creer(o),attendu=hash(p);h.push(attendu);
      a.creer({graine:123,niveau:1-niveau});assert.equal(hash(a.creer(o)),attendu);assert.equal(hash(b.creer(o)),attendu);
      p[0].tri[0][0][0]=42;p[0].couleur[0]=42;assert.equal(hash(a.creer(o)),attendu);
    }assert.equal(new Set(h).size,graines.length);
  }
  for(const o of [null,false,NaN,{}, {graine:NaN,saison:'inconnue',niveau:'1'}, {graine:Infinity,saison:'toString'}])assert.equal(hash(a.creer(o)),hash(a.creer()));
});
