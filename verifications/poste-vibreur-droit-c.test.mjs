import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='vibreur-droit-c';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/'+nom+'.js'});
const graines=[0,1,472,20261214,-17,0x7fffffff,0xffffffff,'bitume','béton',''];
const saisons=['printemps','ete','automne','hiver'];
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const count=p=>p.reduce((s,x)=>s+x.tri.length,0);
function charger(){
  const interdit=nom=>()=>{throw new Error('Dépendance interdite : '+nom);};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit('Math.random')});
  const temoin=Object.freeze({intact:true});
  const c=vm.createContext({Math:Object.freeze(math),BITUME:{poste:{temoin},temoin},Date:interdit('Date'),
    performance:{now:interdit('performance.now')},crypto:{getRandomValues:interdit('crypto')},
    fetch:interdit('fetch'),XMLHttpRequest:interdit('XMLHttpRequest'),WebSocket:interdit('WebSocket'),
    Image:interdit('Image'),require:interdit('require'),setTimeout:interdit('setTimeout')},
    {codeGeneration:{strings:false,wasm:false}});
  script.runInContext(c,{timeout:1000});
  assert.equal(c.BITUME.temoin,temoin);assert.equal(c.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(c.BITUME.poste).sort(),['temoin',nom].sort());
  return {placement:c.BITUME.poste[nom].placement,creer(o){c.o=o;try{return vm.runInContext('BITUME.poste["'+nom+'"].creer(o)',c,{timeout:2000});}finally{delete c.o;}}};
}
// Vérifie chaque composante fermée avec les coordonnées, indépendamment des
// discontinuités de normales aux caps et aux arêtes de peinture.
function volumes(piece){
  const ids=new Map(),edges=new Map(),parents=piece.tri.map((_,i)=>i);
  const root=i=>{while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;};
  const id=p=>{const k=JSON.stringify(p);if(!ids.has(k))ids.set(k,ids.size);return ids.get(k);};
  piece.tri.forEach((tri,i)=>{const v=tri.slice(0,3).map(id);for(let j=0;j<3;j++){
    const a=v[j],b=v[(j+1)%3],k=Math.min(a,b)+','+Math.max(a,b),sens=a<b?1:-1;
    if(!edges.has(k))edges.set(k,[]);const e=edges.get(k);if(e.length)parents[root(i)]=root(e[0][0]);e.push([i,sens]);
  }});
  for(const [k,e] of edges){assert.equal(e.length,2,piece.nom+' arête '+k);assert.equal(e[0][1]+e[1][1],0,piece.nom+' orientation '+k);}
  const comps=new Map();piece.tri.forEach((tri,i)=>{const r=root(i);if(!comps.has(r))comps.set(r,{o:tri[0],v:0});
    const c=comps.get(r),[a,b,d]=tri.slice(0,3).map(p=>sub(p,c.o));c.v+=dot(a,cross(b,d))/6;});
  for(const c of comps.values())assert.ok(c.v>0,piece.nom+' volume positif');
}
function verifier(p,niveau){
  assert.ok(Array.isArray(p)&&p.length>=3&&p.length<=14);assert.equal(new Set(p.map(x=>x.nom)).size,p.length);
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];let lisses=0,route=0,exterieur=0;
  for(const piece of p){
    assert.match(piece.nom,/^poste-vibreur-droit-c-.+$/);assert.equal(piece.groupe,nom);
    assert.ok([7,7.25,18.125,23].includes(piece.mat));assert.equal(piece.couleur.length,3);
    assert.ok(piece.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));assert.ok(piece.tri.length);
    for(const t of piece.tri){assert.equal(t.length,6);for(let i=0;i<6;i++){
      const v=t[i];assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));
      if(i<3){for(let j=0;j<3;j++){min[j]=Math.min(min[j],v[j]);max[j]=Math.max(max[j],v[j]);}
        if(piece.mat===18.125){if(v[2]<-.40)route=Math.max(route,v[1]);if(v[2]>.40)exterieur=Math.max(exterieur,v[1]);}
      }else assert.ok(Math.abs(Math.hypot(...v)-1)<1e-6);
    }
    const [a,b,c,na,nb,nc]=t,f=cross(sub(b,a),sub(c,a)),aire=Math.hypot(...f);
    assert.ok(aire>1e-12,piece.nom+' aire');for(const n of [na,nb,nc])assert.ok(dot(f,n)/aire>1e-8,piece.nom+' normale extérieure');
    if(na.some((v,i)=>Math.abs(v-nb[i])>1e-5||Math.abs(v-nc[i])>1e-5))lisses++;
    }volumes(piece);
  }
  assert.equal(count(p),niveau===1?496:3460);assert.ok(count(p)<=(niveau===1?500:3500));assert.ok(lisses>0);
  assert.ok(Math.abs(min[0]+2)<1e-9&&Math.abs(max[0]-2)<1e-9);
  assert.ok(Math.abs(min[2]+.45)<1e-9&&Math.abs(max[2]-.45)<1e-9);
  assert.equal(min[1],0);assert.ok(max[1]>.075&&max[1]<.12);assert.ok(exterieur-route>.035);
  assert.ok(p.some(x=>x.nom.endsWith('-rouge'))&&p.some(x=>x.nom.endsWith('-ivoire')));
  if(niveau===0)assert.ok(p.some(x=>x.mat===23)&&p.some(x=>x.mat===7.25));
}
function section(p,x){return [...new Set(p.flatMap(a=>a.tri.flatMap(t=>t.slice(0,3).filter(v=>v[0]===x).map(v=>JSON.stringify(v.slice(1))))))].sort().join(';');}

test('registre autonome, taille et placement raccordable',()=>{
  const {placement,creer}=charger();assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  assert.equal(placement.raccord,4);assert.equal(placement.pas,4);assert.equal(placement.souplesse,0);
  assert.deepEqual(Array.from(placement.recul),[.45,.45]);assert.ok(placement.rayon>=Math.hypot(2,.45));
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');
  assert.doesNotMatch(code,/\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require|Date)\b|\bMath\s*\.\s*random|\bimport\s*(?:\(|['"{*])|\bexport\s/);
  assert.equal(hash(creer()),hash(creer({})));
});
for(const niveau of [0,1])test('géométrie, cotes, normales, volumes, budget LOD '+niveau,()=>{
  const {creer}=charger();for(const graine of graines)verifier(creer({graine,niveau}),niveau);
});
test('raccord : mêmes sections aux deux abouts, toutes graines et LOD',()=>{
  const {creer}=charger(),s=section(creer({}),-2);assert.ok(s.length>20);
  for(const niveau of [0,1])for(const graine of graines){const p=creer({graine,niveau});assert.equal(section(p,-2),s);assert.equal(section(p,2),s);}
});
test('déterminisme, diversité des graines, saisons et vent inertes sur le béton',()=>{
  const a=charger(),b=charger();for(const niveau of [0,1]){
    const empreintes=new Set();for(const graine of graines){const o=Object.freeze({graine,niveau});const h=hash(a.creer(o));empreintes.add(h);
      a.creer({graine:472,niveau:1-niveau});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);
      for(const saison of saisons)assert.equal(hash(a.creer({...o,saison,vent:.9})),h);
    }assert.equal(empreintes.size,graines.length);
  }
});
test('repli des options invalides et aucune mutation partagée entre créations',()=>{
  const {creer}=charger(),h=hash(creer());for(const o of [null,false,0,'x',{}, {graine:NaN},{graine:Infinity},{graine:{}},{niveau:'1'},{niveau:NaN}])assert.equal(hash(creer(o)),h);
  const a=creer(),b=creer();a[0].couleur[0]=123;a[0].tri[0][0][0]=123;a[0].tri[0][3][0]=123;assert.equal(hash(b),h);assert.equal(hash(creer()),h);
});
